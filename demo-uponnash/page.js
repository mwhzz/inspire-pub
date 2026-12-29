import { startLanding } from '../assets/js/landing.js';

startLanding();

// the sky gets lighter on the way down
const order = document.getElementById('order'), dock = document.querySelector('.dock');
const sky = () => {
  const top = order.getBoundingClientRect().top;
  const done = scrollY / Math.max(1, scrollY + top - innerHeight * .8);
  document.documentElement.style.setProperty('--dawn', `${Math.round(Math.min(1, Math.max(0, done)) * 100)}%`);
  dock.classList.toggle('on', scrollY > innerHeight * .6 && top > innerHeight * .7);
};
addEventListener('scroll', sky, { passive: true });
addEventListener('resize', sky);
sky();
