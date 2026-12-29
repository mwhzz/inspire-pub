// Runs on every book landing page: reads book.json, starts tracking, runs the order form.
import { createTracker, newId } from './tracking.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const bn = (n) => Number(n).toLocaleString('bn-BD');
const taka = (n) => `৳${bn(n)}`;
const latin = (s) => s.replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d));

export function cleanPhone(raw) {
  const d = latin(raw).replace(/\D/g, '').replace(/^(00)?88(?=01)/, '');
  return /^01[3-9]\d{8}$/.test(d) ? d : '';
}

export function contactLinks(site, message = '') {
  const wa = latin(site.whatsapp || '').replace(/\D/g, '');
  return [
    wa && [`https://wa.me/${wa}${message ? `?text=${encodeURIComponent(message)}` : ''}`, 'হোয়াটসঅ্যাপ'],
    site.phone && [`tel:${latin(site.phone).replace(/[^\d+]/g, '')}`, site.phone],
    site.email && [`mailto:${site.email}`, site.email],
    site.facebook && [site.facebook, 'ফেসবুক'],
  ].filter(Boolean).map(([href, label]) => {
    const a = document.createElement('a');
    a.href = href; a.textContent = label;
    if (/^https/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
    return a;
  });
}

export async function startLanding() {
  const slug = document.body.dataset.book;
  const json = (u) => fetch(u, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const [book, site] = await Promise.all([json('book.json'), json('../assets/site.json')]);
  const endpoint = (site.endpoint || '').replace(/\/+$/, '');
  const price = Number(book.price) || 0;
  const demo = new URLSearchParams(location.search).has('demo'); // shows the form without sending anything
  const open = Boolean(endpoint && price) || demo;

  const tracker = createTracker({ slug: demo ? '' : slug, pixelId: demo ? '' : book.pixelId, endpoint });
  const content = (qty = 1) => ({
    content_ids: [slug], content_type: 'product', content_name: book.title,
    ...(price ? { value: price * qty, currency: 'BDT', num_items: qty } : {}),
  });
  tracker.track('PageView');
  tracker.track('ViewContent', content());

  // facts that are filled in book.json appear; empty ones never do
  const facts = [['লেখক', book.author], ...Object.entries(book.details || {})].filter(([, v]) => v);
  const dl = $('[data-facts]');
  if (dl) {
    dl.append(...facts.map(([k, v]) => {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k; dd.textContent = v; row.append(dt, dd); return row;
    }));
    dl.hidden = !facts.length;
  }
  $$('[data-price]').forEach((el) => { el.textContent = price ? taka(price) : ''; el.hidden = !price; });
  $$('[data-order-cta]').forEach((el) => { if (!open) el.textContent = 'অর্ডার কবে শুরু?'; });
  $$('[data-contact]').forEach((el) => {
    const links = contactLinks(site, `“${book.title}” বইটি অর্ডার করতে চাই।`);
    el.append(...links); el.hidden = !links.length;
  });

  const form = $('[data-order-form]');
  $('[data-order-closed]').hidden = open;
  form.hidden = !open;
  if (!open) return;

  // ---- delivery areas and total
  const areas = Array.isArray(book.delivery) ? book.delivery : [];
  const areaBox = $('[data-areas]', form);
  areaBox.hidden = !areas.length;
  areas.forEach((a, i) => {
    const l = document.createElement('label'), r = document.createElement('input'), s = document.createElement('span'), b = document.createElement('b');
    r.type = 'radio'; r.name = 'area'; r.value = i; r.checked = i === 0;
    s.textContent = a.label; b.textContent = taka(a.amount); l.append(r, s, b); areaBox.append(l);
  });
  const qty = $('[name=qty]', form), qtyOut = $('[data-qty]', form);
  const total = () => {
    const n = Number(qty.value), a = areas[Number(form.elements.area?.value ?? 0)];
    qtyOut.textContent = bn(n);
    $('[data-total]', form).parentElement.hidden = !price;
    $('[data-total]', form).textContent = price ? taka(price * n + (a ? Number(a.amount) : 0)) : '—';
  };
  $$('[data-step]', form).forEach((b) => b.addEventListener('click', () => {
    qty.value = Math.min(20, Math.max(1, Number(qty.value) + Number(b.dataset.step))); total();
  }));
  form.addEventListener('change', total);
  total();

  form.addEventListener('focusin', () => tracker.track('InitiateCheckout', content(Number(qty.value))), { once: true });

  // ---- submit
  const orderId = newId(); // one id per page view, so a retry can never become a second order
  const status = $('[data-status]', form), button = $('[type=submit]', form);
  const fail = (field, message) => {
    const el = form.elements[field];
    el.setAttribute('aria-invalid', 'true');
    $(`#${field}-error`).textContent = message;
    return el;
  };
  form.addEventListener('input', (e) => {
    if (e.target.getAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); $(`#${e.target.name}-error`).textContent = ''; }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = (n) => form.elements[n].value.trim();
    const phone = cleanPhone(v('phone'));
    const bad = [
      v('name').length < 2 && fail('name', 'আপনার নাম লিখুন।'),
      !phone && fail('phone', '১১ সংখ্যার মোবাইল নম্বর লিখুন, যেমন ০১৭XXXXXXXX।'),
      v('address').length < 8 && fail('address', 'গ্রাম/মহল্লা, থানা ও জেলা সহ ঠিকানা লিখুন।'),
    ].filter(Boolean);
    if (bad.length) { bad[0].focus(); return; }

    button.disabled = true; button.textContent = 'পাঠানো হচ্ছে…'; status.textContent = '';
    const n = Number(qty.value);
    try {
      if (!demo) {
        const res = await fetch(endpoint + '/order', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ book: slug, id: orderId, name: v('name'), phone, address: v('address'), qty: n, area: Number(form.elements.area?.value ?? 0), website: v('website'), url: location.href, ...tracker.ids() }),
        });
        const out = await res.json();
        if (!res.ok || !out.ok) throw new Error(out.error || res.status);
        // the Worker has already sent the server copy with this same id
        tracker.browser('Purchase', { ...content(n), value: out.total }, orderId);
      }
      const done = $('[data-order-done]');
      $('[data-order-code]', done).textContent = demo ? 'ডেমো, কিছুই পাঠানো হয়নি' : orderId.slice(0, 6).toUpperCase();
      form.hidden = true; done.hidden = false; done.focus();
    } catch {
      button.disabled = false; button.textContent = 'অর্ডার করুন';
      status.textContent = 'অর্ডারটি পৌঁছায়নি। ইন্টারনেট সংযোগ দেখে আবার চাপুন, আপনার লেখা মুছে যায়নি।';
    }
  });
}
