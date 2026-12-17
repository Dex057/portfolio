import { createScene } from './scene.js';
import { createAvatar } from './avatar.js';
import { initThemeToggle } from './theme.js';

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

// ---------- Abertura: a câmera sai de dentro da tela do monitor até revelar a página ----------
// Quem já viu nesta sessão recebe a versão rápida.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(r));
let seenIntro = false;
try { seenIntro = sessionStorage.getItem('dex-boot') === '1'; sessionStorage.setItem('dex-boot', '1'); } catch {}

(async function intro() {
  await Promise.race([document.fonts?.ready, sleep(800)]);
  // o primeiro quadro compila os shaders: espera passar para não engolir o começo do movimento
  await Promise.race([frame().then(frame).then(frame), sleep(800)]);
  document.body.classList.add('is-ready');
  document.body.classList.remove('is-loading');
  scene?.start(reduced ? 0 : seenIntro ? 1.1 : 2.2);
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

// ---------- Links para um projeto da lista (ex.: "Provas →") já abrem a linha ----------
const openProject = (hash) => { const d = hash.length > 1 && document.getElementById(hash.slice(1)); if (d?.tagName === 'DETAILS') d.open = true; };
$$('a[href^="#p-"]').forEach((a) => a.addEventListener('click', () => openProject(a.hash)));
openProject(location.hash);

// ---------- Tema claro/escuro ----------
initThemeToggle(() => scene?.setTheme());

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

// ---------- Contador de visitantes: cada navegador soma uma vez; se a API falhar, a linha não aparece ----------
(async function visits() {
  try {
    let counted = false;
    try { counted = localStorage.getItem('dex-visita') === '1'; } catch {}
    const res = await fetch('/api/visitas', { method: counted ? 'GET' : 'POST' });
    if (!res.ok) return;
    const { total } = await res.json();
    if (!total) return;
    try { localStorage.setItem('dex-visita', '1'); } catch {}
    const el = $('.hero__visits');
    const b = $('b', el);
    b.dataset.count = total;
    $('span', el).textContent = total === 1 ? 'visitante' : 'visitantes';
    el.classList.add('is-on');
    countUp(b);
  } catch {}
})();

$('[data-year]').textContent = new Date().getFullYear();
