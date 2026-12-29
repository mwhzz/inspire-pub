// One Pixel per landing page, mirrored to the Conversions API through our Worker.
// Both copies of an event carry the same id, so Meta counts it once.

export const newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const getCookie = (n) => document.cookie.split('; ').find((c) => c.startsWith(n + '='))?.slice(n.length + 1) || '';
const setCookie = (n, v) => { document.cookie = `${n}=${v}; max-age=7776000; path=/; SameSite=Lax`; };

export function createTracker({ slug, pixelId, endpoint }) {
  const on = /^\d{6,20}$/.test(pixelId || '');
  if (!on) return { on, track() {}, browser() {}, ids: () => ({}) };

  // the Pixel would set these itself, but only after it loads; the first server event needs them now
  const click = new URLSearchParams(location.search).get('fbclid');
  if (click && !getCookie('_fbc').endsWith('.' + click)) setCookie('_fbc', `fb.1.${Date.now()}.${click}`);
  if (!getCookie('_fbp')) setCookie('_fbp', `fb.1.${Date.now()}.${Math.floor(1e9 + Math.random() * 9e9)}`);

  if (!window.fbq) {
    const q = (window.fbq = function () { q.callMethod ? q.callMethod.apply(q, arguments) : q.queue.push(arguments); });
    window._fbq = q; q.push = q; q.loaded = true; q.version = '2.0'; q.queue = [];
    const s = document.createElement('script');
    s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.append(s);
  }
  window.fbq('init', pixelId);

  const ids = () => ({ fbp: getCookie('_fbp'), fbc: getCookie('_fbc') });
  const browser = (name, data, id) => window.fbq('trackSingle', pixelId, name, data, { eventID: id });

  return {
    on, ids, browser,
    track(name, data = {}) {
      const id = newId();
      browser(name, data, id);
      if (!endpoint) return;
      fetch(endpoint + '/event', {
        method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ book: slug, name, id, url: location.href, data, ...ids() }),
      }).catch(() => {});
    },
  };
}
