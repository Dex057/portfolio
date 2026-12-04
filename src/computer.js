import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Computador retrô 3D com um terminal emulado de verdade na tela (CanvasTexture).
const SCRIPT = [
  ['whoami', ['edson davi — desenvolvedor full stack', 'foco: IA integrada ao produto']],
  ['cat foco.txt', ['desenvolvimento integrado com IA:', 'LLMs · RAG · embeddings · automação']],
  ['python rag.py -q "férias"', ['[retriever] 128 chunks · top-3 ok', '[llm] resposta + citação da fonte ✓']],
  ['curl api.dex057.dev/health', ['{ "status": "ok", "latency": "38ms" }']],
];

const COMMANDS = {
  help: () => ['comandos disponíveis:', '  whoami   stack    projetos  contato', '  ia       rag      ls        clear', '  date     echo     exit'],
  whoami: () => ['edson davi — desenvolvedor full stack', 'foco em desenvolvimento integrado com IA'],
  sobre: () => COMMANDS.whoami(),
  stack: () => ['python · node.js · typescript · java', 'react · next.js · fastapi · express', 'postgresql · redis · celery · playwright', 'claude · openai · langchain · rag'],
  projetos: () => ['01 atendimento p/ cartórios  [saas]', '02 avaliação imobiliária    [dados]', '03 tokenmeter               [llm]', '04 adaptai                  [ia]', '05 gestão ótica             [saas]', '→ role a página para ver todos'],
  contato: () => ['email   martinsdavi057@gmail.com', 'github  github.com/Dex057', 'linkedin  /in/edson-davi-f-martins'],
  ia: () => ['full stack com IA integrada ao produto:', 'LLMs, RAG, embeddings e automação'],
  rag: () => ['[1/3] embeddings ........ ok', '[2/3] busca semântica ... top-k=3', '[3/3] llm + citação .... ✓'],
  ls: () => ['foco.txt  rag.py  stack.json  projetos/  contato.md'],
  date: () => [new Date().toLocaleString('pt-BR')],
  sudo: () => ['permissão negada. boa tentativa :)'],
};

// Linhas de boot: aparecem no loader (HTML) e na tela 3D, para a transição "sair de dentro do monitor" casar.
export const BOOT_LINES = [
  'DEX-OS 1.0 · tty1',
  'carregando three.js ...... ok',
  'montando avatar .......... ok',
  'iniciando terminal ....... ok',
  'conectando cena 3D ....... ok',
];

const W = 1024, H = 768, PAD = 44, LH = 44, COLS = 42;
const MAX_LINES = Math.floor((H - PAD * 2 - 60) / LH);

export function createComputer({ isActive = () => true, reduced = false } = {}) {
  let accentCss = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ffffff';
  const accent = new THREE.Color(accentCss);
  const group = new THREE.Group();

  // ---------- Tela (terminal) ----------
  const cvs = document.createElement('canvas');
  cvs.width = W; cvs.height = H;
  const ctx = cvs.getContext('2d');
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  let lines = [];
  let input = '';
  let interactive = false;
  let dirty = true;
  let cursorOn = true;

  const wrap = (s) => (s.length <= COLS ? [s] : [s.slice(0, COLS), ...wrap('  ' + s.slice(COLS))]);
  const print = (s) => { lines.push(...wrap(s)); lines = lines.slice(-MAX_LINES); dirty = true; };
  const banner = () => { lines = []; print('DEX-OS 1.0 · tty1'); print('digite "help" para ver os comandos'); print(''); };
  BOOT_LINES.forEach(print);
  print('');
  print('digite "help" para ver os comandos');

  function draw() {
    ctx.fillStyle = '#060606';
    ctx.fillRect(0, 0, W, H);
    // barra de título
    ctx.fillStyle = '#d9d9d9';
    ctx.font = '500 22px "Geist Mono", monospace';
    ctx.fillText('edson@dex057: ~', PAD, PAD + 4);
    ctx.textAlign = 'right';
    ctx.fillText(interactive ? '● INTERATIVO' : '○ DEMO', W - PAD, PAD + 4);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#3a3a3a';
    ctx.fillRect(PAD, PAD + 20, W - PAD * 2, 2);

    ctx.font = '500 33px "Geist Mono", monospace';
    let y = PAD + 76;
    for (const l of lines) {
      ctx.fillStyle = l.startsWith('$') ? accentCss : '#a8a8a8';
      ctx.fillText(l, PAD, y);
      y += LH;
    }
    const prompt = '$ ' + input;
    ctx.fillStyle = accentCss;
    ctx.fillText(prompt.slice(-COLS), PAD, y);
    if (cursorOn) ctx.fillRect(PAD + ctx.measureText(prompt.slice(-COLS)).width + 4, y - 28, 18, 34);

    // scanlines + vinheta de CRT
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let s = 0; s < H; s += 4) ctx.fillRect(0, s, W, 2);
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.65)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    tex.needsUpdate = true;
  }

  // ---------- Corpo do computador ----------
  const shell = new THREE.MeshStandardMaterial({ color: 0xc4c4c4, roughness: 0.55, metalness: 0.05 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.6 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); group.add(m); return m; };

  add(new RoundedBoxGeometry(3, 2.5, 2.2, 4, 0.2), shell, 0, 0.35, 0);
  add(new RoundedBoxGeometry(2.3, 1.9, 1.4, 3, 0.2), shell, 0, 0.45, -1.4);
  add(new RoundedBoxGeometry(2.5, 1.9, 0.12, 2, 0.04), darkMat, 0, 0.47, 1.06);

  // tela levemente abaulada como um CRT
  const screenGeo = new THREE.PlaneGeometry(2.24, 1.68, 24, 18);
  const pos = screenGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / 1.12, y = pos.getY(i) / 0.84;
    pos.setZ(i, 0.07 * (1 - x * x) * (1 - y * y));
  }
  const screenMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const screen = add(screenGeo, screenMat, 0, 0.47, 1.13);

  add(new THREE.BoxGeometry(0.85, 0.05, 0.04), darkMat, 0.6, -0.68, 1.11); // entrada de disquete
  const led = add(new THREE.BoxGeometry(0.1, 0.05, 0.04), new THREE.MeshBasicMaterial({ color: accent }), -1.1, -0.68, 1.11);
  for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.04, 0.22, 0.03), darkMat, -0.6 + i * 0.09, -0.68, 1.11); // ventilação
  add(new RoundedBoxGeometry(1.5, 0.22, 1.5, 2, 0.06), shell, 0, -1.03, -0.1); // base

  // teclado com teclas que afundam
  const kb = new THREE.Group();
  kb.position.set(0, -1.12, 2.05);
  kb.rotation.x = 0.12;
  group.add(kb);
  kb.add(new THREE.Mesh(new RoundedBoxGeometry(3, 0.2, 1.15, 2, 0.06), shell));
  const ROWS = 4, KCOLS = 12, STEP = 0.225;
  const keys = new THREE.InstancedMesh(new RoundedBoxGeometry(0.19, 0.09, 0.19, 1, 0.03), new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.4 }), ROWS * KCOLS);
  const keyBase = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < KCOLS; c++) keyBase.push(new THREE.Vector3((c - (KCOLS - 1) / 2) * STEP + (r % 2) * 0.05, 0.14, (r - 1.9) * STEP));
  kb.add(keys);
  const space = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.09, 0.19, 1, 0.03), keys.material);
  space.position.set(0, 0.14, 2.3 * STEP);
  kb.add(space);
  const pressed = new Float32Array(ROWS * KCOLS + 1);

  const glow = new THREE.PointLight(accent.clone().lerp(new THREE.Color(0xffffff), 0.5), 2.5, 6);
  glow.position.set(0, 0.4, 2.2);
  group.add(glow);

  function pressKey(ch = '') {
    const i = ch === ' ' ? ROWS * KCOLS : ch ? ch.charCodeAt(0) % (ROWS * KCOLS) : (Math.random() * ROWS * KCOLS) | 0;
    pressed[i] = 0.12;
  }

  // ---------- Lógica do terminal ----------
  function run(cmdLine) {
    print('$ ' + cmdLine);
    const [cmd, ...args] = cmdLine.trim().split(/\s+/);
    if (!cmd) return;
    if (cmd === 'clear') return banner();
    if (cmd === 'echo') return print(args.join(' '));
    if (cmd === 'exit') { interactive = false; banner(); return demo(); }
    const fn = COMMANDS[cmd.toLowerCase()];
    (fn ? fn() : [`comando não encontrado: ${cmd} — digite help`]).forEach(print);
  }

  let demoToken = 0;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function demo() {
    const my = ++demoToken;
    const alive = () => my === demoToken;
    await wait(3200); // deixa o boot visível durante a saída da câmera
    while (alive()) {
      for (const [cmd, out] of SCRIPT) {
        for (const ch of cmd) {
          if (!alive()) return;
          input += ch; pressKey(ch); dirty = true;
          await wait(45 + Math.random() * 80);
        }
        await wait(300);
        if (!alive()) return;
        print('$ ' + input); input = '';
        for (const l of out) { await wait(140); if (!alive()) return; print(l); }
        await wait(1100);
      }
      await wait(2500);
      if (alive()) banner();
    }
  }
  if (!reduced) demo();
  else COMMANDS.whoami().forEach(print);

  let idleTimer;
  addEventListener('keydown', (e) => {
    if (!isActive() || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea')) return;
    const printable = e.key.length === 1;
    if (!printable && e.key !== 'Backspace' && e.key !== 'Enter') return;
    if (!interactive) {
      if (!printable || e.key === ' ') return; // espaço ainda rola a página até o usuário começar a digitar
      interactive = true; demoToken++; input = ''; banner();
    }
    e.preventDefault();
    if (e.key === 'Enter') { run(input); input = ''; }
    else if (e.key === 'Backspace') input = input.slice(0, -1);
    else input += e.key;
    pressKey(e.key);
    dirty = true;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { if (interactive) { interactive = false; input = ''; banner(); demo(); } }, 30000); // volta pra demo após 30s parado
  });

  let blink = 0;
  const dummy = new THREE.Object3D();
  function update(t, dt) {
    blink += dt;
    if (blink > 0.5) { blink = 0; cursorOn = !cursorOn; dirty = true; }
    if (dirty) { draw(); dirty = false; }
    screenMat.color.setScalar(reduced ? 1 : 0.94 + Math.random() * 0.06); // flicker leve
    led.material.color.copy(accent).multiplyScalar(Math.sin(t * 3) > 0 ? 1 : 0.25);
    glow.intensity = 2.2 + Math.sin(t * 40) * 0.08;
    keyBase.forEach((b, i) => {
      pressed[i] = Math.max(0, pressed[i] - dt);
      dummy.position.copy(b);
      dummy.position.y -= pressed[i] > 0 ? 0.05 : 0;
      dummy.updateMatrix();
      keys.setMatrixAt(i, dummy.matrix);
    });
    keys.instanceMatrix.needsUpdate = true;
    pressed[ROWS * KCOLS] = Math.max(0, pressed[ROWS * KCOLS] - dt);
    space.position.y = pressed[ROWS * KCOLS] > 0 ? 0.09 : 0.14;
  }

  // troca de tema: recolore terminal, LED e brilho
  function setAccent(css) {
    accentCss = css;
    accent.set(css);
    glow.color.copy(accent).lerp(new THREE.Color(0xffffff), 0.5);
    dirty = true;
  }

  return { group, update, screen, setAccent };
}
