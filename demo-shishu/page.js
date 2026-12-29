import { startLanding } from '../assets/js/landing.js';

startLanding();

const ride = document.querySelector('.ride'), bike = ride.querySelector('.bike'), line = ride.querySelector('ol');
const order = document.getElementById('order'), dock = document.querySelector('.dock');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let x = 0, raf = 0;

// from the left end of the line when it comes into view, to the right end when it leaves at the top
function goal() {
  const y = bike.getBoundingClientRect().bottom, room = line.clientWidth - bike.clientWidth;
  return room * Math.min(1, Math.max(0, (innerHeight * .96 - y) / (innerHeight * .8)));
}
function step() {
  const to = goal();
  x += (to - x) * .09;
  if (Math.abs(to - x) < .3) x = to;
  bike.style.setProperty('--x', `${x}px`);
  bike.style.setProperty('--turn', `${(x / (bike.clientWidth * 46 / 260)) * (180 / Math.PI)}deg`); // the wheels roll, they do not slide
  raf = x === to ? 0 : requestAnimationFrame(step);
}
const move = () => {
  if (!calm) raf ||= requestAnimationFrame(step);
  dock.classList.toggle('on', scrollY > innerHeight * .6 && order.getBoundingClientRect().top > innerHeight * .7);
};
addEventListener('scroll', move, { passive: true });
addEventListener('resize', move);
move();
