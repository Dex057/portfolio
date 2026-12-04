import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createComputer } from './computer.js';

// Posição/escala/dispersão da composição 3D em cada seção. [x, y, z, escala, dispersão]
const STATES = {
  desktop: {
    hero: [3.1, -0.1, -0.5, 0.85, 1],
    about: [4.3, -0.1, -0.6, 1, 1.4], // em evidência ao lado do card
    stack: [-3.4, 0.4, -2, 0.8, 1.9],
    projects: [0, 0, -5, 1.2, 2.8],
    contact: [0, -0.3, -10, 1, 3.4],
  },
  mobile: {
    hero: [0, 1.7, -1.5, 0.7, 1],
    about: [0.6, 1.8, -3, 0.6, 1.6],
    stack: [-0.6, -1.6, -3, 0.6, 2],
    projects: [0, 0, -6, 1, 2.8],
    contact: [0, -0.5, -10, 0.8, 3.2],
  },
};

const lerp = (a, b, t) => a + (b - a) * t;

export function createScene(canvas, { reduced = false } = {}) {
  // telas de toque (celular/tablet): sem MSAA, que é o que mais custa na GPU móvel
  const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !touch, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x050505, 9, 22);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(4, 6, 5);
  scene.add(key, new THREE.AmbientLight(0xffffff, 0.15));

  const root = new THREE.Group();
  scene.add(root);

  // Computador retrô com terminal emulado (peça central)
  let section = 'hero';
  const computer = createComputer({ isActive: () => section === 'hero' && window.scrollY < innerHeight * 0.8, reduced });
  computer.group.position.set(0.4, 0.3, 0);
  computer.group.scale.setScalar(1.08);
  root.add(computer.group);

  // Cubos wireframe + um cubo de vidro
  const lineMat = new THREE.LineBasicMaterial({ color: 0xdedede, transparent: true, opacity: 0.75 });
  const cubes = [
    [-1.6, 0.2, 0.4, 1.0], [-0.6, -1.1, 0.8, 1.1], [-2.3, -1.2, -0.5, 0.8], [0.9, -1.4, -0.3, 0.75], [-1.2, 1.4, -0.8, 0.6],
  ].map(([x, y, z, s], i) => {
    const m = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s, s, s)), lineMat);
    m.userData = { base: new THREE.Vector3(x, y, z), spin: 0.15 + i * 0.05, phase: i * 1.3 };
    root.add(m);
    return m;
  });
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.45, 0.45),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.85, clearcoat: 1 })
  );
  glass.userData = { base: new THREE.Vector3(-0.9, -0.6, 1.2), spin: 0.4, phase: 2 };
  root.add(glass);
  cubes.push(glass);

  // empurra para fora do volume do computador, para não cobrir a tela
  const awayFromComputer = (v) => { if (Math.abs(v.x) < 2 && Math.abs(v.y) < 1.8 && v.z > -1.5) v.x += Math.sign(v.x || 1) * 2; return v; };
  cubes.forEach((c) => awayFromComputer(c.userData.base));

  // Partículas: cubinhos espalhados
  const small = innerWidth < 768;
  const COUNT = small ? 60 : 140;
  const bits = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.07, 0.07, 0.07),
    new THREE.MeshStandardMaterial({ color: 0xbdbdbd, metalness: 0.7, roughness: 0.3 }),
    COUNT
  );
  const bitData = Array.from({ length: COUNT }, () => ({
    p: awayFromComputer(new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4)),
    s: 0.4 + Math.random() * 1.4,
    r: Math.random() * Math.PI,
    f: 0.3 + Math.random() * 0.8,
  }));
  // ~12% dos cubinhos ganham a cor de destaque
  const accented = Array.from({ length: COUNT }, () => Math.random() < 0.12);
  root.add(bits);

  // Poeira de fundo para dar profundidade
  const dustGeo = new THREE.BufferGeometry();
  const DUST = small ? 600 : 1500;
  const dustPos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST * 3; i += 3) {
    dustPos[i] = (Math.random() - 0.5) * 40;
    dustPos[i + 1] = (Math.random() - 0.5) * 40;
    dustPos[i + 2] = -Math.random() * 25 + 2;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x9a9a9a, size: 0.035, sizeAttenuation: true, transparent: true, opacity: 0.7 }));
  scene.add(dust);

  // Tema claro/escuro: cores lidas do CSS, aplicadas ao vivo na troca
  function setTheme() {
    const light = document.documentElement.dataset.theme === 'light';
    const css = getComputedStyle(document.documentElement);
    const acc = new THREE.Color(css.getPropertyValue('--accent').trim() || '#ffffff');
    const base = new THREE.Color(light ? 0x2e2e2e : 0xffffff);
    scene.fog.color.set(light ? 0xecece9 : 0x050505);
    lineMat.color.set(light ? 0x2a2a2a : 0xdedede);
    lineMat.opacity = light ? 0.55 : 0.75;
    dust.material.color.set(light ? 0x6a6a6a : 0x9a9a9a);
    accented.forEach((a, i) => bits.setColorAt(i, a ? acc : base));
    bits.instanceColor.needsUpdate = true;
    computer.setAccent(css.getPropertyValue('--accent').trim());
  }
  setTheme();

  // Estado animado
  let layout = 'desktop';
  const cur = { x: 0, y: 0, z: 0, s: 1, spread: 1 };
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let scrollY = scrollY0();
  let lastScroll = scrollY;
  let tilt = 0;
  let rotY = 0;
  let started = false;
  let tStart = 0;
  let dollyDur = 2.2;
  // pose da câmera "dentro" da tela do monitor (loader) → pose normal da cena
  const sp = new THREE.Vector3(), sn = new THREE.Vector3(), ws = new THREE.Vector3(), sq = new THREE.Quaternion();
  const inside = new THREE.Vector3(), normalPos = new THREE.Vector3(), look = new THREE.Vector3();
  const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const dummy = new THREE.Object3D();
  const clock = new THREE.Clock();

  function scrollY0() { return window.scrollY || 0; }

  // Qualidade adaptativa: só depois da abertura (shaders/câmera pesam no início) e só com 2 janelas
  // lentas seguidas; nunca abaixo de 1 pixel por pixel de tela, senão a cena fica serrilhada/borrada
  let quality = 1, frames = 0, frameSum = 0, slow = 0;
  function adapt(dt, t) {
    if (t - tStart < 3) return;
    frames++; frameSum += dt;
    if (frames < 90) return;
    slow = frameSum / frames > 1 / 40 ? slow + 1 : 0;
    if (slow >= 2 && quality > 0.6) { quality -= 0.2; slow = 0; resize(); }
    frames = 0; frameSum = 0;
  }

  function resize() {
    const w = innerWidth, h = innerHeight;
    layout = w < 768 || w / h < 1.15 ? 'mobile' : 'desktop'; // celular e tablet em pé empilham computador + texto
    renderer.setPixelRatio(Math.max(Math.min(1, devicePixelRatio), Math.min(devicePixelRatio, touch ? 1.25 : 1.75) * quality));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize', resize);
  addEventListener('pointermove', (e) => {
    mouse.tx = (e.clientX / innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
  addEventListener('scroll', () => { scrollY = scrollY0(); }, { passive: true });

  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (started) adapt(dt, clock.elapsedTime);
    const t = clock.elapsedTime;
    const k = 1 - Math.pow(0.0025, dt); // suavização independente de FPS
    const idle = reduced ? 0 : 1;

    let [sx, ty, tz, ts, tsp] = STATES[layout][section];
    if (layout === 'mobile' && section === 'hero') {
      // computador ocupa a faixa do topo (abaixo da nav) e sobe junto com a página
      const H = innerHeight;
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (10 - tz);
      ts = Math.min((0.62 * halfH) / 3.9, (0.85 * halfH * camera.aspect) / 1.75);
      ty = halfH * (1 - (2 * (64 + 0.19 * H)) / H) + scrollY * ((2 * halfH) / H);
      sx = -0.4 * ts;
    }
    const tx = sx * THREE.MathUtils.clamp(camera.aspect / 1.6, 0.75, 1); // telas mais estreitas puxam a cena para o centro
    const target = { x: tx, y: ty, z: tz, s: ts, spread: tsp };
    for (const key of Object.keys(cur)) cur[key] = lerp(cur[key], target[key], k * 0.9);

    mouse.x = lerp(mouse.x, mouse.tx, k);
    mouse.y = lerp(mouse.y, mouse.ty, k);

    // Velocidade da rolagem inclina a composição
    const vel = scrollY - lastScroll;
    lastScroll = scrollY;
    tilt = lerp(tilt, THREE.MathUtils.clamp(vel * 0.004, -0.5, 0.5), k);

    root.position.set(cur.x, cur.y, cur.z);
    root.scale.setScalar(cur.s);
    // no Sobre o computador vira de frente para o card; fora dele, giro limitado pela rolagem (a tela nunca fica de costas)
    const rotTarget = section === 'about' && layout === 'desktop' ? -0.45 : Math.sin(scrollY * 0.0012) * 0.7;
    rotY = lerp(rotY, rotTarget, k * 0.6);
    root.rotation.y = rotY + mouse.x * 0.3;
    root.rotation.x = tilt + mouse.y * 0.2;

    computer.group.rotation.y = -0.35 + Math.sin(t * 0.4) * 0.06 * idle; // vira levemente para o texto
    computer.group.position.y = 0.3 + Math.sin(t * 0.8) * 0.08 * idle;
    computer.update(t, dt);

    for (const c of cubes) {
      const { base, spin, phase } = c.userData;
      c.position.copy(base).multiplyScalar(cur.spread);
      c.position.y += Math.sin(t * 0.7 + phase) * 0.15 * idle;
      c.rotation.x = t * spin * idle + phase;
      c.rotation.y = t * spin * 0.8 * idle + scrollY * 0.002;
    }

    bitData.forEach((b, i) => {
      dummy.position.copy(b.p).multiplyScalar(cur.spread * 0.9);
      dummy.position.y += Math.sin(t * b.f + i) * 0.2 * idle;
      dummy.rotation.set(b.r + t * b.f * idle, b.r + t * 0.5 * idle, 0);
      dummy.scale.setScalar(b.s);
      dummy.updateMatrix();
      bits.setMatrixAt(i, dummy.matrix);
    });
    bits.instanceMatrix.needsUpdate = true;

    dust.rotation.y = t * 0.01 * idle;
    dust.position.y = scrollY * 0.0015;

    // Abertura: a câmera começa dentro da tela do monitor e recua até a pose normal
    scene.updateMatrixWorld();
    computer.screen.getWorldPosition(sp);
    computer.screen.getWorldQuaternion(sq);
    computer.screen.getWorldScale(ws);
    sn.set(0, 0, 1).applyQuaternion(sq);
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.min((1.68 * ws.y) / 2 / tanH, (2.24 * ws.x) / 2 / (tanH * camera.aspect)) * 0.92 + 0.07;
    inside.copy(sp).addScaledVector(sn, dist);
    normalPos.set(mouse.x * 0.6, -mouse.y * 0.4, 10);
    const p = started ? easeInOut(Math.min((t - tStart) / Math.max(dollyDur, 0.001), 1)) : 0;
    camera.position.lerpVectors(inside, normalPos, p);
    look.copy(sp).multiplyScalar(1 - p);
    camera.lookAt(look);

    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  return {
    start(duration = 2.2) { started = true; tStart = clock.elapsedTime; dollyDur = duration; },
    setSection(name) { if (STATES.desktop[name]) section = name; },
    setTheme,
  };
}
