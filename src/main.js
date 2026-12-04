import { createScene } from './scene.js';
import { createAvatar } from './avatar.js';
import { BOOT_LINES } from './computer.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// ---------- 3D ----------
let scene = null;
try {
  scene = createScene($('.webgl'), { reduced });
} catch (err) {
  console.warn('WebGL indisponível, seguindo sem a cena 3D.', err);
}

try {
  createAvatar($('.about__avatar'), { reduced });
} catch (err) {
  console.warn('Avatar 3D indisponível.', err);
}

// ---------- Texto dividido em letras ----------
$$('[data-split]').forEach((el) => {
  let i = 0;
  $$(':scope > span', el).forEach((line) => {
    line.innerHTML = line.textContent
      .split(' ')
      .map((word) => `<span class="w">${[...word].map((ch) => `<span class="c" style="--i:${i++}">${ch}</span>`).join('')}</span>`)
      .join(' ');
  });
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
});

// ---------- Efeito scramble nos títulos ----------
const GLYPHS = '█▓▒░<>/\\_-=+*#01';
function scramble(el) {
  const final = el.dataset.text || (el.dataset.text = el.textContent);
  if (reduced) return;
  let frame = 0;
  const total = 26;
  const run = () => {
    el.textContent = [...final]
      .map((ch, i) => (ch === ' ' || frame / total > i / final.length ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0]))
      .join('');
    if (++frame <= total) requestAnimationFrame(run);
    else el.textContent = final;
  };
  run();
}

// ---------- Contadores ----------
function countUp(el) {
  const end = +el.dataset.count;
  if (reduced) return (el.textContent = end);
  const start = end > 1000 ? end - 30 : 0;
  const t0 = performance.now();
  const step = (now) => {
    const p = Math.min((now - t0) / 1600, 1);
    el.textContent = Math.round(start + (end - start) * (1 - Math.pow(1 - p, 4)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---------- Revelações no scroll ----------
const revealIO = new IntersectionObserver(
  (entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      el.classList.add('in');
      if (el.hasAttribute('data-scramble')) scramble(el);
      $$('[data-count]', el).forEach(countUp);
      revealIO.unobserve(el);
    });
  },
  { threshold: 0.15, rootMargin: '0px 0px -5% 0px' }
);

// Escalona elementos irmãos para entrarem em cascata
$$('[data-reveal]').forEach((el) => {
  const siblings = $$(':scope > [data-reveal]', el.parentElement);
  el.style.setProperty('--d', `${(siblings.indexOf(el) % 6) * 0.08}s`);
});

function startReveals() {
  $$('[data-reveal], [data-split], [data-scramble]').forEach((el) => revealIO.observe(el));
}

// ---------- Seção ativa -> estado da cena 3D ----------
const sectionIO = new IntersectionObserver(
  (entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    document.body.dataset.scene = e.target.dataset.scene;
    scene?.setSection(e.target.dataset.scene);
  }),
  { rootMargin: '-45% 0px -45% 0px' }
);
$$('[data-scene]').forEach((s) => sectionIO.observe(s));

// ---------- Loader: boot do terminal → câmera sai de dentro do monitor ----------
// Regras: curto (~1s de boot) e quem já viu nesta sessão recebe a versão rápida.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let seenBoot = false;
try { seenBoot = sessionStorage.getItem('dex-boot') === '1'; sessionStorage.setItem('dex-boot', '1'); } catch {}
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const fmt = (l) => esc(l).replace(/ ok$/, ' <b>ok</b>');

(async function boot() {
  const log = $('.boot__log');
  await Promise.race([document.fonts?.ready, sleep(1200)]);
  if (reduced || seenBoot) {
    log.innerHTML = BOOT_LINES.map(fmt).join('\n');
    await sleep(reduced ? 0 : 200);
  } else {
    let done = '';
    for (const line of BOOT_LINES) {
      for (let i = 1; i <= line.length; i += 3) {
        log.innerHTML = done + esc(line.slice(0, i)) + '<i></i>';
        await sleep(12);
      }
      done += fmt(line) + '\n';
      log.innerHTML = done + '<i></i>';
      await sleep(70);
    }
    await sleep(250);
  }
  document.body.classList.add('is-ready');
  document.body.classList.remove('is-loading');
  scene?.start(reduced ? 0 : seenBoot ? 1.1 : 2.2);
  startReveals();
})();

// ---------- Menu ----------
const menuBtn = $('.nav__menu');
const menu = $('#menu');
function toggleMenu(open = !document.body.classList.contains('menu-open')) {
  document.body.classList.toggle('menu-open', open);
  menuBtn.setAttribute('aria-expanded', open);
  menu.setAttribute('aria-hidden', !open);
  $('.nav__menu-label').textContent = open ? 'FECHAR' : 'MENU';
}
menuBtn.addEventListener('click', () => toggleMenu());
$$('a', menu).forEach((a) => a.addEventListener('click', () => toggleMenu(false)));
addEventListener('keydown', (e) => e.key === 'Escape' && toggleMenu(false));

// ---------- Tema claro/escuro ----------
$('.nav__theme').addEventListener('click', () => {
  const root = document.documentElement;
  const light = root.dataset.theme !== 'light';
  root.classList.add('theme-anim');
  if (light) root.dataset.theme = 'light'; else delete root.dataset.theme;
  try { localStorage.setItem('dex-theme', light ? 'light' : 'dark'); } catch {}
  scene?.setTheme();
  setTimeout(() => root.classList.remove('theme-anim'), 700);
});

// ---------- Tilt 3D + spotlight ----------
if (fine && !reduced) {
  $$('[data-tilt]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      el.style.transform = `rotateX(${(0.5 - y) * 8}deg) rotateY(${(x - 0.5) * 10}deg) translateZ(0)`;
      el.style.setProperty('--mx', `${x * 100}%`);
      el.style.setProperty('--my', `${y * 100}%`);
    });
    el.addEventListener('pointerleave', () => (el.style.transform = ''));
  });

  // ---------- Cursor ----------
  const cursor = $('.cursor');
  let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy;
  addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
  (function follow() {
    cx += (tx - cx) * 0.18;
    cy += (ty - cy) * 0.18;
    cursor.style.transform = `translate(${cx}px, ${cy}px)`;
    requestAnimationFrame(follow);
  })();
  document.addEventListener('pointerover', (e) => cursor.classList.toggle('is-hover', !!e.target.closest('a, button')));
}

$('[data-year]').textContent = new Date().getFullYear();
