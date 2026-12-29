import { startLanding } from '../assets/js/landing.js';

startLanding();

const stage = document.querySelector('.stage');
const canvas = document.querySelector('.scene');
const dock = document.querySelector('.dock');
const beats = [...document.querySelectorAll('.beat')].map((el) => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
const live = document.documentElement.classList.contains('live');
let scene = null;

function progress() {
  const r = stage.getBoundingClientRect();
  return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
}

function onScroll() {
  const t = progress();
  if (live) {
    beats.forEach((b) => b.el.classList.toggle('on', t >= b.from && t < b.to));
    scene?.progress(t);
  }
  const order = document.getElementById('order').getBoundingClientRect();
  dock.classList.toggle('on', scrollY > innerHeight * 0.6 && order.top > innerHeight * 0.7 && !(live && t > 0.89));
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', () => { scene?.resize(); onScroll(); });
onScroll();

async function startScene() {
  try {
    const { createScene } = await import('./scene.js');
    scene = await createScene(canvas, { lite: matchMedia('(pointer: coarse)').matches });
  } catch (e) {
    console.warn('3D scene unavailable, showing the picture instead', e);
    return;
  }
  scene.progress(progress(), true);
  const point = (e) => { const r = canvas.getBoundingClientRect(); scene.pointer((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  const pin = canvas.parentElement;
  pin.addEventListener('pointermove', point, { passive: true });
  pin.addEventListener('pointerdown', point, { passive: true });
  pin.addEventListener('pointerleave', () => scene.release());
  pin.addEventListener('pointercancel', () => scene.release());
  let visible = false;
  const sync = () => (visible && !document.hidden ? scene.start() : scene.stop());
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(pin);
  document.addEventListener('visibilitychange', sync);
  canvas.classList.add('ready');
}

// the picture is on screen first; the 3D library waits until the page has finished loading
if (live) {
  const go = () => ('requestIdleCallback' in window ? requestIdleCallback(startScene, { timeout: 1500 }) : setTimeout(startScene, 200));
  document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true });
}
