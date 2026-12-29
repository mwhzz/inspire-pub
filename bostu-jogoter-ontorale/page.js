import { startLanding } from '../assets/js/landing.js';

startLanding();

// Scrolling turns the book. The frames were rendered at these scroll positions, closer together where it moves faster.
const AT = [0, .11, .133, .153, .173, .193, .213, .233, .26, .417, .427, .437, .447, .457, .463, .47, .477, .483, .49, .497, .503, .51, .517, .523, .53, .537, .543, .553, .563, .573, .583, .597, .74, .753, .763, .773, .783, .79, .797, .803, .81, .817, .823, .83, .837, .843, .85, .857, .863, .87, .877, .887, .897, .907, .917, .93, .953, 1];

const live = document.documentElement.classList.contains('live');
const stage = document.querySelector('.stage'), turn = stage.querySelector('.turn'), canvas = turn.querySelector('canvas');
const first = turn.querySelector('.rest--first'), last = turn.querySelector('.rest--last'), dock = document.querySelector('.dock');
const beats = [...stage.querySelectorAll('.beat')].map((el) => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
const paint = canvas.getContext('2d'), frames = [];
let t = 0, drawn = -1, raf = 0;

const target = () => { const r = stage.getBoundingClientRect(); return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight))); };

function draw() {
  let i = AT.findLastIndex((x) => x <= t + 1e-4);
  if (i < AT.length - 1 && AT[i + 1] - t < t - AT[i]) i++;
  if (i === AT.length - 2 && t > .94) i++;
  const end = i === AT.length - 1 && last.complete && last.naturalWidth;
  while (i > 0 && !frames[i]) i--; // still loading: the nearest earlier frame
  turn.style.setProperty('--o', Math.min(1, Math.max(0, (t - .74) / .2)));
  if (i === drawn && last.classList.contains('on') === Boolean(end)) return;
  drawn = i;
  if (frames[i]) { paint.clearRect(0, 0, canvas.width, canvas.height); paint.drawImage(frames[i], 0, 0, canvas.width, canvas.height); }
  // the two resting positions are shown as sharper still pictures
  first.classList.toggle('on', i === 0); last.classList.toggle('on', Boolean(end));
  turn.classList.toggle('go', i > 0 && !end);
}

function step() {
  const to = target();
  t += (to - t) * .16;
  if (Math.abs(to - t) < .0006) t = to;
  draw();
  raf = t === to ? 0 : requestAnimationFrame(step);
}

function onScroll() {
  const now = target();
  if (live) {
    beats.forEach((b) => b.el.classList.toggle('on', now >= b.from && now < b.to));
    raf ||= requestAnimationFrame(step);
  }
  const order = document.getElementById('order').getBoundingClientRect();
  dock.classList.toggle('on', scrollY > innerHeight * .6 && order.top > innerHeight * .7);
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
onScroll();

// the frames wait until the page itself is on screen; every fourth comes first so an early scroll already moves
if (live) {
  const load = async (i) => {
    const img = new Image();
    img.src = `img/turn/${String(i).padStart(2, '0')}.webp`;
    try { await img.decode(); frames[i] = img; drawn = -1; draw(); } catch { /* the neighbour frame stands in */ }
  };
  const order = [0, 1, 2, 3].flatMap((k) => AT.map((_, i) => i).filter((i) => i % 4 === [0, 2, 1, 3][k]));
  const go = () => { const next = async () => { while (order.length) await load(order.shift()); }; for (let n = 0; n < 6; n++) next(); };
  document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true });
}
