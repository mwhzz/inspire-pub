// Home page: fills the hero with whatever pictures are in the banners/ folders.
//   multiple: a row of squares; banners/multiple/ fills it in file-name order and takes turns when there are more than three
//   single:   one big banner; banners/single/ is shuffled and shown one after another
// The file list itself (banners/list.json) is written by GitHub Pages on every push.
import { contactLinks } from './landing.js';

const query = new URLSearchParams(location.search);
const demo = query.has('demo'); // uses banners/demo-... instead, for showing how it looks when full
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = matchMedia('(max-width: 820px), (max-aspect-ratio: 9/10)');
const load = (u) => fetch(u).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));

const hero = document.querySelector('[data-hero]');
const multi = hero.querySelector('.multi'), single = hero.querySelector('.single');
const bn = (n) => n.toLocaleString('bn-BD');

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// "notun-boi-2.jpg" links to the page of the book in folder notun-boi/; "x-mobile.jpg" is the phone version of "x.jpg"
function banners(list, folder) {
  const paths = (list.banners || []).filter((p) => p.startsWith(`/banners/${demo ? 'demo-' : ''}${folder}/`));
  const url = (p) => p.slice(1).split('/').map(encodeURIComponent).join('/');
  const stem = (p) => p.replace(/\.[^.]+$/, '');
  const phone = new Map(paths.filter((p) => /-mobile$/i.test(stem(p))).map((p) => [stem(p).replace(/-mobile$/i, ''), url(p)]));
  const books = [...(list.books || [])].sort((a, b) => b.length - a.length);
  return paths.filter((p) => !/-mobile$/i.test(stem(p))).map((p) => {
    const name = stem(p).split('/').pop();
    return { src: url(p), phone: phone.get(stem(p)) || '', book: books.find((b) => name === b || name.startsWith(b + '-')) || '' };
  });
}

const titles = new Map();
async function build(b, usePhone) {
  if (b.book && !titles.has(b.book)) titles.set(b.book, load(`${b.book}/book.json`).then((x) => x.title || ''));
  const title = b.book ? await titles.get(b.book) : '';
  const el = document.createElement(b.book ? 'a' : 'div');
  el.className = 'banner';
  if (b.book) el.href = `${b.book}/`;
  const img = new Image();
  img.alt = title || 'ইন্সপায়ার পাবলিশিংয়ের ব্যানার';
  img.src = usePhone && b.phone ? b.phone : b.src;
  el.append(img);
  await img.decode(); // throws when the file is broken, and that banner is skipped
  return el;
}

function put(box, el) {
  const old = [...box.children];
  if (!calm) el.classList.add('in');
  box.append(el);
  const clear = () => old.forEach((o) => o.remove());
  calm ? clear() : el.addEventListener('animationend', clear, { once: true });
}

// ticks only while the visitor can see it and is not reading or pointing at it
function every(ms, box, step, show = () => {}) {
  let held = false, seen = true, left = ms;
  box.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') held = true; });
  box.addEventListener('pointerleave', () => { held = false; });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(box);
  const timer = {
    paused: calm,
    reset() { left = ms; show(0); },
  };
  setInterval(async () => {
    if (timer.paused || held || !seen || document.hidden || box.contains(document.activeElement) && document.activeElement.matches(':focus-visible')) return;
    left -= 250; show(1 - Math.max(0, left) / ms);
    if (left <= 0) { left = Infinity; await step(); timer.reset(); }
  }, 250);
  return timer;
}

async function runMultiple(all) {
  const slots = [...multi.querySelectorAll('[data-slot]')];
  const queue = [...all].sort((a, b) => a.src.localeCompare(b.src, 'en', { numeric: true }));
  const fill = async (slot) => {
    for (let tries = queue.length; tries > 0; tries--) {
      const b = queue.shift();
      try { put(slot, await build(b)); if (slot.banner) queue.push(slot.banner); slot.banner = b; return true; } catch { /* broken file: drop it */ }
    }
    return false;
  };
  const count = (n) => { multi.dataset.count = n; multi.hidden = !n; slots.forEach((s, i) => { s.hidden = i >= n; }); };
  count(Math.min(slots.length, queue.length)); // the row has its final shape before the pictures arrive
  const filled = await Promise.all(slots.filter((s) => !s.hidden).map(fill));
  if (filled.includes(false)) { slots.sort((a, b) => Boolean(b.banner) - Boolean(a.banner)); multi.append(...slots); count(filled.filter(Boolean).length); }
  let i = 0;
  if (queue.length) every(4500, multi, () => fill(slots[i++ % slots.length]));
}

async function runSingle(all) {
  const view = single.querySelector('.view'), pause = single.querySelector('[data-pause]');
  const line = single.querySelector('.turns i'), count = single.querySelector('[data-count-now]');
  const order = shuffle(all);
  const phones = order.every((b) => b.phone); // tall frame on phones only when every banner has a phone version
  view.classList.toggle('tall', phones);
  let at = -1, busy = false;
  const go = async (dir) => {
    if (busy) return;
    busy = true;
    while (order.length) {
      const next = (at + dir + order.length) % order.length;
      try {
        const el = await build(order[next], phones && narrow.matches);
        const img = el.firstChild, frame = view.clientWidth / view.clientHeight;
        el.classList.toggle('fit', Math.abs(img.naturalWidth / img.naturalHeight / frame - 1) > 0.25); // odd shapes are shown whole, not cropped
        put(view, el); at = next; break;
      } catch { order.splice(next, 1); if (dir > 0) at = next - 1; else at = next; }
    }
    count.textContent = `${bn(at + 1)} / ${bn(order.length)}`;
    single.classList.toggle('one', order.length < 2);
    busy = false;
  };
  await go(1);
  if (order.length < 2) return order.length;
  const timer = every(5500, single, () => go(1), (x) => { line.style.transform = `scaleX(${x})`; });
  const mark = () => {
    single.classList.toggle('paused', timer.paused);
    pause.setAttribute('aria-label', timer.paused ? 'ব্যানার বদলানো চালু করুন' : 'ব্যানার বদলানো থামান');
  };
  mark();
  pause.addEventListener('click', () => { timer.paused = !timer.paused; timer.reset(); mark(); });
  single.querySelector('[data-prev]').addEventListener('click', () => { timer.reset(); go(-1); });
  single.querySelector('[data-next]').addEventListener('click', () => { timer.reset(); go(1); });
  let x0 = null;
  view.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  view.addEventListener('touchend', (e) => { const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 45) { timer.reset(); go(d < 0 ? 1 : -1); } }, { passive: true });
  return order.length;
}

const ready = () => hero.classList.add('ready');
const slow = setTimeout(ready, 2500); // never leave the frame empty if the lists do not arrive
const [site, list] = await Promise.all([load('assets/site.json'), load('banners/list.json')]);
const wanted = query.get('hero') || site.hero;
const big = banners(list, 'single');
clearTimeout(slow);

const format = (name) => { document.documentElement.dataset.format = name; multi.hidden = name === 'single'; single.hidden = name !== 'single'; };
format(wanted === 'single' && big.length ? 'single' : 'multiple');
ready();
if (single.hidden || !(await runSingle(big))) { // no single banner, or every file was broken
  format('multiple');
  await runMultiple(banners(list, 'multiple'));
}

// the other books, straight from their folders; demo books only with ?demo
const others = (list.books || []).filter((b) => b !== 'bostu-jogoter-ontorale' && b.startsWith('demo-') === demo);
const row = document.querySelector('[data-row]');
for (const folder of others) {
  const book = await load(`${folder}/book.json`);
  if (!book.title) continue;
  const a = document.createElement('a'), img = new Image(), h = document.createElement('h3'), p = document.createElement('p');
  a.href = `${folder}/`; img.loading = 'lazy'; img.alt = ''; img.src = `${folder}/img/hero.webp`; h.textContent = book.title;
  p.textContent = book.price ? `৳${bn(Number(book.price))}` : '';
  a.append(img, h, p); row.append(a); row.hidden = false;
}

if (demo) {
  const bar = document.createElement('nav');
  bar.className = 'try'; bar.setAttribute('aria-label', 'ডেমো');
  const now = wanted === 'single' ? 'single' : 'multiple';
  const links = [['?demo&hero=multiple', 'মাল্টিপল ব্যানার', now === 'multiple'], ['?demo&hero=single', 'সিঙ্গেল ব্যানার', now === 'single'],
    ...(await Promise.all((list.books || []).filter((b) => b.startsWith('demo-')).map(async (b) => [`${b}/`, (await load(`${b}/book.json`)).title || b])))];
  bar.append('ডেমো:', ...links.map(([href, text, on]) => { const a = document.createElement('a'); a.href = href; a.textContent = text; if (on) a.setAttribute('aria-current', 'page'); return a; }));
  document.body.prepend(bar);
}

const links = contactLinks(site), box = document.querySelector('[data-contact]');
box.append(...links); box.hidden = !links.length;
