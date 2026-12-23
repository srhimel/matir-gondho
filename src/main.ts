import './ui/style.css';
import { Game } from './game.ts';

const load = document.getElementById('loading')!, bar = load.querySelector<HTMLElement>('i b')!, word = load.querySelector('p')!;
const paint = () => new Promise<void>((r) => { let d = false; const f = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 60); });
async function run() {
  await Promise.all(['60px Galada', '600 40px "Hind Siliguri"', '400 40px "Hind Siliguri"', '40px "Tiro Bangla"'].map((f) => document.fonts.load(f, 'মাটির গন্ধ'))).catch(() => {});
  const game = new Game(document.getElementById('stage') as HTMLCanvasElement, document.getElementById('ui')!);
  Object.assign(window, { game }); game.manual = new URLSearchParams(location.search).has('manual');
  await game.boot(async (p, w) => { bar.style.width = `${p * 100}%`; word.textContent = w; await paint(); });
  bar.style.width = '100%'; await paint(); load.style.opacity = '0'; setTimeout(() => load.remove(), 900); Object.assign(window, { READY: true });
}
run().catch((e) => { console.error(e); word.innerHTML = 'দুঃখিত, এই ব্রাউজারে গেমটা চালু করা গেল না। WebGL চালু আছে কি না দেখুন।<br>Sorry, the game could not start here. Please check that WebGL is enabled.'; });
