// Cloudflare Worker. Two jobs, both impossible on GitHub Pages because they need secrets:
//   POST /event  sends a browser event to that book's Pixel through the Conversions API
//   POST /order  writes the order to Google Sheets, then sends the Purchase event
//   GET  /check?book=<folder>  says which settings are in place (never their values)
//
// Pixel ID, price and delivery charges are read from <SITE_URL>/<book>/book.json,
// so a new book needs only its folder and one secret: CAPI_TOKEN_<FOLDER_IN_CAPITALS>.

const BROWSER_EVENTS = new Set(['PageView', 'ViewContent', 'InitiateCheckout']); // Purchase only comes from /order
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ID = /^[\w-]{8,64}$/;

const tokenName = (slug) => 'CAPI_TOKEN_' + slug.toUpperCase().replace(/-/g, '_');
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

async function sha256(text) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

async function getBook(env, slug) {
  if (typeof slug !== 'string' || slug.length > 80 || !SLUG.test(slug)) return null;
  const r = await fetch(`${env.SITE_URL}/${slug}/book.json`, { cf: { cacheTtl: 120, cacheEverything: true } });
  return r.ok ? r.json() : null;
}

async function sendToMeta(env, slug, book, event) {
  const token = env[tokenName(slug)];
  if (!token || !/^\d{6,20}$/.test(book.pixelId || '')) return;
  const body = { data: [event], access_token: token };
  if (env.TEST_EVENT_CODE) body.test_event_code = env.TEST_EVENT_CODE;
  try {
    const r = await fetch(`https://graph.facebook.com/${env.GRAPH_VERSION}/${book.pixelId}/events`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    if (!r.ok) console.error('CAPI', slug, event.event_name, r.status, await r.text());
  } catch (e) {
    console.error('CAPI', slug, event.event_name, String(e));
  }
}

function baseEvent(request, env, input, name) {
  const url = str(input.url, 1000);
  const user = {
    client_ip_address: request.headers.get('cf-connecting-ip') || undefined,
    client_user_agent: request.headers.get('user-agent') || undefined,
  };
  if (/^fb\.\d\.\d+\.\d+/.test(input.fbp || '')) user.fbp = str(input.fbp, 200);
  if (/^fb\.\d\.\d+\../.test(input.fbc || '')) user.fbc = str(input.fbc, 600);
  return {
    event_name: name,
    event_time: Math.floor(Date.now() / 1000),
    event_id: input.id,
    action_source: 'website',
    event_source_url: url.startsWith(env.SITE_URL) ? url : env.SITE_URL,
    user_data: user,
  };
}

async function handleEvent(request, env, ctx, input, reply) {
  if (!BROWSER_EVENTS.has(input.name) || !ID.test(input.id || '')) return reply(400, { ok: false, error: 'bad event' });
  const book = await getBook(env, input.book);
  if (!book) return reply(404, { ok: false, error: 'unknown book' });
  const event = baseEvent(request, env, input, input.name);
  if (input.name !== 'PageView') {
    const n = Math.min(20, Math.max(1, Math.round(Number(input.data?.num_items)) || 1));
    const price = Number(book.price) || 0;
    event.custom_data = {
      content_ids: [input.book], content_type: 'product', content_name: book.title,
      ...(price ? { value: price * n, currency: 'BDT', num_items: n } : {}),
    };
  }
  ctx.waitUntil(sendToMeta(env, input.book, book, event));
  return reply(202, { ok: true });
}

async function handleOrder(request, env, ctx, input, reply) {
  if (input.website) return reply(200, { ok: true, total: 0 }); // a hidden field only bots fill in
  const book = await getBook(env, input.book);
  if (!book) return reply(404, { ok: false, error: 'unknown book' });
  const price = Number(book.price) || 0;
  if (!price || !env.ORDER_WEBHOOK) return reply(503, { ok: false, error: 'orders are closed' });

  const name = str(input.name, 80), phone = str(input.phone, 11), address = str(input.address, 300);
  const qty = Number(input.qty), areas = Array.isArray(book.delivery) ? book.delivery : [];
  const area = areas.length && Number.isInteger(input.area) ? areas[input.area] : null;
  if (!ID.test(input.id || '') || name.length < 2 || !/^01[3-9]\d{8}$/.test(phone) || address.length < 8 ||
      !Number.isInteger(qty) || qty < 1 || qty > 20 || (areas.length && !area)) {
    return reply(400, { ok: false, error: 'bad order' });
  }
  // the total is worked out here from book.json, never taken from the browser
  const total = price * qty + (area ? Number(area.amount) || 0 : 0);

  let saved = false;
  try {
    const r = await fetch(env.ORDER_WEBHOOK, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key: env.ORDER_KEY, id: input.id, book: book.title, name, phone, address, area: area?.label || '', qty, total }),
    });
    saved = r.ok && (await r.json()).ok === true;
  } catch (e) {
    console.error('order webhook', String(e));
  }
  if (!saved) return reply(502, { ok: false, error: 'order was not saved' });

  const event = baseEvent(request, env, input, 'Purchase');
  const parts = name.toLowerCase().replace(/[.,]/g, ' ').split(/\s+/).filter(Boolean);
  event.user_data.ph = [await sha256('88' + phone)];
  if (parts[0]) event.user_data.fn = [await sha256(parts[0])];
  if (parts.length > 1) event.user_data.ln = [await sha256(parts.at(-1))];
  event.user_data.country = [await sha256('bd')];
  event.custom_data = {
    content_ids: [input.book], content_type: 'product', content_name: book.title,
    num_items: qty, value: total, currency: 'BDT', order_id: input.id,
  };
  ctx.waitUntil(sendToMeta(env, input.book, book, event));
  return reply(200, { ok: true, total });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get('origin') || '';
    const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).includes(origin);
    const headers = { 'content-type': 'application/json; charset=utf-8', vary: 'Origin' };
    if (allowed) Object.assign(headers, { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' });
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });

    if (request.method === 'GET' && url.pathname === '/check') {
      const slug = url.searchParams.get('book') || '';
      const book = await getBook(env, slug);
      return reply(book ? 200 : 404, {
        book: slug, bookJsonFound: Boolean(book), pixelId: Boolean(book?.pixelId), price: Boolean(book?.price),
        capiToken: Boolean(book && env[tokenName(slug)]), orderSheet: Boolean(env.ORDER_WEBHOOK && env.ORDER_KEY),
        testMode: Boolean(env.TEST_EVENT_CODE),
      });
    }

    if (request.method !== 'POST') return reply(404, { ok: false, error: 'not found' });
    if (!allowed) return reply(403, { ok: false, error: 'origin not allowed' });
    const text = await request.text();
    if (text.length > 8000) return reply(413, { ok: false, error: 'too large' });
    let input;
    try { input = JSON.parse(text); } catch { return reply(400, { ok: false, error: 'bad json' }); }
    if (!input || typeof input !== 'object') return reply(400, { ok: false, error: 'bad json' });

    if (url.pathname === '/event') return handleEvent(request, env, ctx, input, reply);
    if (url.pathname === '/order') return handleOrder(request, env, ctx, input, reply);
    return reply(404, { ok: false, error: 'not found' });
  },
};
