import { startLanding } from '../assets/js/landing.js';

startLanding();

const FACTS = {
  1: '১ মৌলিক সংখ্যাও না, যৌগিকও না। সে একাই এক দল।',
  2: '২ একমাত্র জোড় মৌলিক সংখ্যা।',
  3: 'কোনো সংখ্যার অঙ্কগুলোর যোগফল ৩ দিয়ে ভাগ গেলে, সংখ্যাটাও ৩ দিয়ে ভাগ যায়।',
  4: 'পাশাপাশি দুই দেশ এক রঙ না রেখে যেকোনো মানচিত্র রাঙাতে ৪টা রঙই যথেষ্ট।',
  5: 'সুষম ঘনবস্তু আছে মাত্র ৫ রকম।',
  6: '১ + ২ + ৩ = ৬, আবার ১ × ২ × ৩ = ৬।',
  7: '১ ÷ ৭ = ০.১৪২৮৫৭১৪২৮৫৭… এই ছয়টা অঙ্ক ঘুরতেই থাকে।',
  8: '২ × ২ × ২ = ৮। একটা ঘনকের কোণও ৮টা।',
  9: '৯-এর নামতার যেকোনো উত্তরের অঙ্কগুলো যোগ করতে থাকুন, শেষে ৯-ই আসবে।',
};
const show = document.querySelector('.show'), digit = show.querySelector('.digit'), fact = show.querySelector('.fact');
const buttons = [...document.querySelectorAll('[data-n]')];
buttons.forEach((b) => b.addEventListener('click', () => {
  buttons.forEach((x) => x.setAttribute('aria-pressed', x === b));
  digit.textContent = b.textContent;
  fact.textContent = FACTS[b.dataset.n];
  show.classList.remove('new'); void show.offsetWidth; show.classList.add('new');
}));

const order = document.getElementById('order'), dock = document.querySelector('.dock');
addEventListener('scroll', () => dock.classList.toggle('on', scrollY > innerHeight * .6 && order.getBoundingClientRect().top > innerHeight * .7), { passive: true });
