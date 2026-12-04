import { initThemeToggle } from './theme.js';

initThemeToggle();

// ---------- Diagramas: <div class="diagram"><script type="application/json">{nodes, edges}</script></div> ----------
const SVG = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent?.appendChild(n);
  return n;
};

function anchor(a, b) {
  // ponto de saída de "a" em direção a "b": lateral se a distância horizontal domina, senão base/topo
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2;
  if (Math.abs(bx - ax) > Math.abs(by - ay)) {
    const s = Math.sign(bx - ax);
    return { p: [ax + (s * a.w) / 2, ay], q: [bx - (s * b.w) / 2, by], horiz: true };
  }
  const s = Math.sign(by - ay);
  return { p: [ax, ay + (s * a.h) / 2], q: [bx, by - (s * b.h) / 2], horiz: false };
}

function drawDiagram(host) {
  const { width, height, nodes, edges } = JSON.parse(host.querySelector('script').textContent);
  const byId = Object.fromEntries(nodes.map((n) => [n.id, { h: 64, ...n }]));
  const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': host.dataset.label || 'Diagrama de arquitetura' });
  const defs = el('defs', {}, svg);
  const m = el('marker', { id: `arw-${Math.random().toString(36).slice(2, 7)}`, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
  el('path', { d: 'M0 0L10 5L0 10z', class: 'dg-arrow' }, m);

  edges.forEach(([from, to, label, opts = {}], i) => {
    const { p, q, horiz } = anchor(byId[from], byId[to]);
    const k = horiz ? (q[0] - p[0]) / 2 : (q[1] - p[1]) / 2;
    const d = horiz
      ? `M${p[0]} ${p[1]} C${p[0] + k} ${p[1]} ${q[0] - k} ${q[1]} ${q[0]} ${q[1]}`
      : `M${p[0]} ${p[1]} C${p[0]} ${p[1] + k} ${q[0]} ${q[1] - k} ${q[0]} ${q[1]}`;
    el('path', { d, class: `dg-edge${opts.dashed ? ' dg-edge--dashed' : ''}`, 'marker-end': `url(#${m.id})` }, svg);
    if (!opts.dashed) el('path', { d, class: 'dg-flow', style: `animation-delay:${-i * 0.45}s` }, svg);
    if (label) {
      const t = el('text', { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2 - 8, class: 'dg-label', 'text-anchor': 'middle' }, svg);
      t.textContent = label;
    }
  });

  for (const n of Object.values(byId)) {
    const g = el('g', { class: `dg-node${n.accent ? ' dg-node--accent' : ''}` }, svg);
    el('rect', { x: n.x, y: n.y, width: n.w, height: n.h, rx: 12 }, g);
    const t = el('text', { x: n.x + n.w / 2, y: n.y + (n.s ? n.h / 2 - 4 : n.h / 2 + 5), 'text-anchor': 'middle', class: 'dg-title' }, g);
    t.textContent = n.t;
    if (n.s) {
      const s = el('text', { x: n.x + n.w / 2, y: n.y + n.h / 2 + 16, 'text-anchor': 'middle', class: 'dg-sub' }, g);
      s.textContent = n.s;
    }
  }
  host.appendChild(svg);
}
document.querySelectorAll('.diagram').forEach(drawDiagram);

// ---------- Revelação no scroll ----------
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
  { threshold: 0.12 }
);
document.querySelectorAll('[data-reveal]').forEach((n) => io.observe(n));
document.querySelectorAll('[data-year]').forEach((n) => (n.textContent = new Date().getFullYear()));
