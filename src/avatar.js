import * as THREE from 'three';

// Avatar ilustrado (toon): sombreamento em faixas + contorno, cabelo cacheado, óculos, fones com fio,
// atrás de um notebook com a tela iluminando o rosto na cor de destaque.
export function createAvatar(canvas, { reduced = false } = {}) {
  const accentCss = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ff5a1f';
  const accent = new THREE.Color(accentCss);

  const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !touch, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 0.8, 0.1, 50);
  camera.position.set(0, 1.1, 10.6);
  camera.lookAt(0, 0.35, 0);

  const key = new THREE.DirectionalLight(0xffffff, 3);
  key.position.set(3, 4, 5);
  const rim = new THREE.DirectionalLight(accent, 3.2);
  rim.position.set(-4, 3, -4);
  const rim2 = new THREE.DirectionalLight(0xffffff, 1.2);
  rim2.position.set(4, 2, -3);
  const screenGlow = new THREE.PointLight(accent, 1.4, 2.6, 2);
  screenGlow.position.set(0, -1.1, 1.6);
  scene.add(key, rim, rim2, screenGlow, new THREE.AmbientLight(0xffffff, 0.35));

  // Sombreamento em 3 faixas
  const ramp = new THREE.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, THREE.RedFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap: ramp });
  const M = {
    skin: toon(0xbdbdbd),
    hair: toon(0x232323),
    tee: toon(0x2e2e2e),
    dark: toon(0x111111),
    white: toon(0xf4f4f4),
    shell: toon(0xd2d2d2),
    lens: new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.12 }),
  };
  const lineMat = new THREE.MeshBasicMaterial({ color: 0x050505, side: THREE.BackSide });
  const outlines = [];

  const avatar = new THREE.Group();
  scene.add(avatar);

  // cria a peça + contorno (casco invertido)
  function add(parent, geo, mat, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0], line = 0.05) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...p);
    m.scale.set(...s);
    m.rotation.set(...r);
    parent.add(m);
    if (line) {
      const o = new THREE.Mesh(geo, lineMat);
      o.scale.setScalar(1 + line);
      m.add(o);
      outlines.push(o);
    }
    return m;
  }
  const sphere = (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h);
  const capsule = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);

  // ---------- Corpo ----------
  add(avatar, capsule(0.95, 0.5), M.tee, [0, -1.25, -0.1], [1.4, 1, 0.8], [0, 0, 0], 0.04);
  add(avatar, new THREE.CylinderGeometry(0.33, 0.38, 0.6, 18), M.skin, [0, -0.05, -0.05], [1, 1, 1], [0, 0, 0], 0.06);
  add(avatar, new THREE.TorusGeometry(0.38, 0.07, 10, 28), M.tee, [0, -0.32, 0], [1, 1, 0.8], [Math.PI / 2, 0, 0], 0.08); // gola
  const arms = [-1, 1].map((sx) => {
    const arm = add(avatar, capsule(0.24, 1.1), M.tee, [sx * 1.15, -1.45, 0.45], [1, 1, 1], [1.05, 0, sx * 0.35], 0.06);
    arm.userData.base = arm.rotation.x;
    return arm;
  });

  // ---------- Cabeça ----------
  const head = new THREE.Group();
  head.position.set(0, 0.95, 0);
  avatar.add(head);
  add(head, sphere(1), M.skin, [0, 0, 0], [0.9, 1, 0.92]);
  add(head, sphere(0.62), M.skin, [0, -0.45, 0.14], [1.18, 0.8, 1.05], [0, 0, 0], 0); // mandíbula, sem contorno p/ não marcar a junção
  for (const sx of [-1, 1]) add(head, sphere(0.17), M.skin, [sx * 0.9, -0.02, 0], [0.5, 1, 0.8], [0, 0, 0], 0.1); // orelhas

  // olhos com íris que seguem o cursor
  const blinkers = [];
  const pupils = [];
  for (const sx of [-1, 1]) {
    const eye = add(head, sphere(0.15), M.white, [sx * 0.31, 0.08, 0.8], [1, 0.85, 0.5], [0, 0, 0], 0.08);
    const pupil = add(head, sphere(0.075, 16, 12), M.dark, [sx * 0.31, 0.07, 0.88], [1, 1, 0.5], [0, 0, 0], 0);
    pupil.userData.base = pupil.position.clone();
    pupils.push(pupil);
    blinkers.push(eye, pupil);
    add(head, capsule(0.04, 0.24), M.hair, [sx * 0.31, 0.33, 0.86], [1, 1, 1], [0, 0, Math.PI / 2 + sx * -0.12], 0.08); // sobrancelhas
  }
  blinkers.forEach((b) => (b.userData.sy = b.scale.y));
  add(head, sphere(0.1), M.skin, [0, -0.08, 0.93], [0.85, 1, 1], [0, 0, 0], 0.08); // nariz
  add(head, new THREE.TorusGeometry(0.17, 0.028, 8, 20, Math.PI), M.dark, [0, -0.3, 0.84], [1, 0.75, 1], [0.25, 0, Math.PI], 0); // sorriso
  add(head, capsule(0.035, 0.26), M.hair, [0, -0.18, 0.9], [1, 1, 1], [0, 0, Math.PI / 2], 0.1); // bigode
  add(head, sphere(0.13), M.hair, [0, -0.7, 0.62], [1.7, 0.8, 0.55], [0, 0, 0], 0.08); // cavanhaque

  // óculos retangulares
  const glasses = new THREE.Group();
  glasses.position.set(0, 0.08, 0.98);
  head.add(glasses);
  const W = 0.46, H = 0.32, T = 0.045;
  for (const sx of [-1, 1]) {
    const g = new THREE.Group();
    g.position.x = sx * 0.31;
    glasses.add(g);
    add(g, new THREE.BoxGeometry(W, T, T), M.dark, [0, H / 2, 0], [1, 1, 1], [0, 0, 0], 0);
    add(g, new THREE.BoxGeometry(W, T, T), M.dark, [0, -H / 2, 0], [1, 1, 1], [0, 0, 0], 0);
    add(g, new THREE.BoxGeometry(T, H, T), M.dark, [W / 2, 0, 0], [1, 1, 1], [0, 0, 0], 0);
    add(g, new THREE.BoxGeometry(T, H, T), M.dark, [-W / 2, 0, 0], [1, 1, 1], [0, 0, 0], 0);
    add(g, new THREE.PlaneGeometry(W, H), M.lens, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0);
    add(glasses, new THREE.BoxGeometry(T, T, 0.9), M.dark, [sx * 0.54, 0.1, -0.46], [1, 1, 1], [0, sx * 0.1, 0], 0);
  }
  add(glasses, new THREE.BoxGeometry(0.16, T, T), M.dark, [0, 0.06, 0], [1, 1, 1], [0, 0, 0], 0);

  // fones com fio (como na foto)
  for (const sx of [-1, 1]) {
    add(head, capsule(0.06, 0.06), M.white, [sx * 0.95, -0.06, 0.1], [1, 1, 1], [0, 0, 0], 0.15);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.95, -0.12, 0.1), new THREE.Vector3(sx * 0.82, -0.7, 0.35),
      new THREE.Vector3(sx * 0.45, -1.5, 0.62), new THREE.Vector3(0, -2.05, 0.72),
    ]);
    add(head, new THREE.TubeGeometry(curve, 40, 0.016, 6), M.white, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0);
  }

  // cabelo cacheado: calota + anéis, com franja curta na testa
  add(head, sphere(1), M.hair, [0, 0.38, -0.08], [0.98, 0.72, 0.98], [0, 0, 0], 0.03);
  const spots = [];
  for (let i = 0; spots.length < 320 && i < 8000; i++) {
    const v = new THREE.Vector3().randomDirection();
    if (v.y < 0.05) continue;
    const front = v.z > 0.45 && v.y < 0.6;
    if (front && (v.y < 0.4 || Math.abs(v.x) > 0.55)) continue;
    spots.push(v);
  }
  const curlGeo = new THREE.TorusGeometry(0.14, 0.06, 8, 14);
  const curls = new THREE.InstancedMesh(curlGeo, M.hair, spots.length);
  const curlLines = new THREE.InstancedMesh(curlGeo, lineMat, spots.length);
  const d = new THREE.Object3D();
  spots.forEach((v, i) => {
    const lift = 1 + Math.max(v.y, 0) * 0.38;
    d.position.set(v.x * 0.95 * lift, v.y * 1.02 * lift + 0.12, v.z * 0.97 * lift);
    d.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    const sc = 0.85 + Math.random() * 0.6;
    d.scale.setScalar(sc);
    d.updateMatrix();
    curls.setMatrixAt(i, d.matrix);
    d.scale.setScalar(sc * 1.18);
    d.updateMatrix();
    curlLines.setMatrixAt(i, d.matrix);
  });
  head.add(curlLines, curls);
  outlines.push(curlLines);

  // ---------- Notebook: a tampa fica de frente pra câmera, com o logo ----------
  const laptop = new THREE.Group();
  laptop.position.set(0, -1.95, 1.4);
  avatar.add(laptop);
  add(laptop, new THREE.BoxGeometry(2.1, 0.09, 1.35), M.shell, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0.03);
  const lid = new THREE.Group();
  lid.position.set(0, 0.05, 0.66);
  lid.rotation.x = 0.28;
  laptop.add(lid);
  add(lid, new THREE.BoxGeometry(2.1, 1.38, 0.07), M.shell, [0, 0.69, 0], [1, 1, 1], [0, 0, 0], 0.03);
  const logoCvs = document.createElement('canvas');
  logoCvs.width = 256; logoCvs.height = 128;
  const lc = logoCvs.getContext('2d');
  const logoTex = new THREE.CanvasTexture(logoCvs);
  logoTex.colorSpace = THREE.SRGBColorSpace;
  const drawLogo = () => {
    lc.clearRect(0, 0, 256, 128);
    lc.fillStyle = accentCss;
    lc.font = '700 96px "Geist Mono", monospace';
    lc.textAlign = 'center';
    lc.textBaseline = 'middle';
    lc.fillText('</>', 128, 68);
    logoTex.needsUpdate = true;
  };
  drawLogo();
  document.fonts?.ready.then(drawLogo);
  add(lid, new THREE.PlaneGeometry(0.7, 0.35), new THREE.MeshBasicMaterial({ map: logoTex, transparent: true }), [0, 0.72, 0.04], [1, 1, 1], [0, 0, 0], 0);

  // ---------- Holograma no hover ----------
  const allMats = Object.values(M);
  const setHolo = (on) => {
    allMats.forEach((m) => (m.wireframe = on));
    outlines.forEach((o) => (o.visible = !on));
  };
  canvas.parentElement.addEventListener('pointerenter', () => setHolo(true));
  canvas.parentElement.addEventListener('pointerleave', () => setHolo(false));

  // ---------- Loop ----------
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => {
    mouse.tx = (e.clientX / innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.9 ? 30 : 27; // card quadrado no celular
    camera.updateProjectionMatrix();
  }).observe(canvas);

  let visible = false;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) requestAnimationFrame(tick);
  }).observe(canvas);

  const clock = new THREE.Clock();
  let nextBlink = 2;
  function tick() {
    if (!visible) return; // pausa fora da tela
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const k = 1 - Math.pow(0.002, dt);
    mouse.x += (mouse.tx - mouse.x) * k;
    mouse.y += (mouse.ty - mouse.y) * k;

    head.rotation.y = mouse.x * 0.5;
    head.rotation.x = mouse.y * 0.25 + 0.06;
    avatar.rotation.y = mouse.x * 0.12;
    pupils.forEach((p) => p.position.set(p.userData.base.x + mouse.x * 0.035, p.userData.base.y - mouse.y * 0.025, p.userData.base.z));

    if (!reduced) {
      avatar.position.y = Math.sin(t * 1.4) * 0.03; // respiração
      arms.forEach((a, i) => (a.rotation.x = a.userData.base + Math.abs(Math.sin(t * 9 + i * 1.7)) * 0.04)); // digitando
      screenGlow.intensity = 1.3 + Math.sin(t * 13) * 0.1 + Math.sin(t * 3.1) * 0.15;
      if (t > nextBlink) {
        const p = (t - nextBlink) / 0.16;
        const f = p < 1 ? Math.max(0.08, Math.abs(1 - 2 * p)) : 1;
        blinkers.forEach((b) => (b.scale.y = b.userData.sy * f));
        if (p >= 1) nextBlink = t + 2.5 + Math.random() * 3;
      }
    }
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
}
