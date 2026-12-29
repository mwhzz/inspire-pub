// The stone-steps scene. The pointer is a torch; scrolling moves the camera and opens the book.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, BoxGeometry,
  MeshStandardMaterial, SpotLight, HemisphereLight, DirectionalLight, TextureLoader,
  Vector3, SRGBColorSpace, RepeatWrapping, PCFShadowMap, NeutralToneMapping,
  CanvasTexture, RoundedBoxGeometry,
} from '../assets/vendor/three.min.js';

const H = 2, W = 1.2, D = 0.34, T = 0.026; // book height, width, depth, board thickness
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

// t: scroll position · p: camera · l: look-at · yaw: book turn · open: cover · key: main light
const WIDE = [
  { t: 0.00, p: [-0.55, 1.25, 6.5], l: [-1.12, 0.92, 0], yaw: 0.30, open: 0, key: 1 },
  { t: 0.08, p: [-0.55, 1.25, 6.5], l: [-1.12, 0.92, 0], yaw: 0.30, open: 0, key: 1 },
  { t: 0.24, p: [0.40, 1.18, 3.3], l: [-0.62, 1.22, 0], yaw: 0.56, open: 0, key: 1.05 },
  { t: 0.34, p: [0.25, 1.30, 3.3], l: [-0.62, 1.26, 0], yaw: 0.48, open: 0, key: 1.05 },
  { t: 0.48, p: [-1.6, 2.7, 10.6], l: [-1.1, 1.05, 0], yaw: 0.30, open: 0, key: 0.85 },
  { t: 0.56, p: [-1.3, 2.5, 10.2], l: [-1.0, 1.05, 0], yaw: 0.30, open: 0, key: 0.85 },
  { t: 0.70, p: [-3.3, 0.55, 4.7], l: [-0.75, 1.18, -0.9], yaw: 0.22, open: 0, key: 0.16 },
  { t: 0.78, p: [-3.0, 0.60, 4.7], l: [-0.75, 1.18, -0.9], yaw: 0.22, open: 0, key: 0.16 },
  { t: 0.95, p: [0.40, 1.15, 6.7], l: [0.42, 1.0, 0], yaw: 0.10, open: 1, key: 0.95 },
  { t: 1.00, p: [0.40, 1.15, 6.7], l: [0.42, 1.0, 0], yaw: 0.10, open: 1, key: 0.95 },
];
const TALL = [
  { t: 0.00, p: [-0.35, 1.5, 9.2], l: [-0.02, 1.62, 0], yaw: 0.30, open: 0, key: 1 },
  { t: 0.08, p: [-0.35, 1.5, 9.2], l: [-0.02, 1.62, 0], yaw: 0.30, open: 0, key: 1 },
  { t: 0.24, p: [0.85, 1.2, 6.6], l: [0.05, 0.44, 0], yaw: 0.50, open: 0, key: 1.05 },
  { t: 0.34, p: [0.70, 1.3, 6.6], l: [0.05, 0.48, 0], yaw: 0.46, open: 0, key: 1.05 },
  { t: 0.48, p: [-1.4, 2.8, 13], l: [0.3, 0.5, 0], yaw: 0.30, open: 0, key: 0.85 },
  { t: 0.56, p: [-1.1, 2.6, 12.6], l: [0.3, 0.5, 0], yaw: 0.30, open: 0, key: 0.85 },
  { t: 0.70, p: [-3.2, 0.7, 6.8], l: [-0.1, 0.55, -0.9], yaw: 0.22, open: 0, key: 0.16 },
  { t: 0.78, p: [-2.9, 0.7, 6.8], l: [-0.1, 0.55, -0.9], yaw: 0.22, open: 0, key: 0.16 },
  { t: 0.95, p: [-0.35, 1.2, 9.6], l: [-0.35, 0.55, 0], yaw: 0.10, open: 1, key: 0.95 },
  { t: 1.00, p: [-0.35, 1.2, 9.6], l: [-0.35, 0.55, 0], yaw: 0.10, open: 1, key: 0.95 },
];

function sample(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1];
  const k = ease(clamp((t - a.t) / (b.t - a.t)));
  const v = (n) => a[n].map((x, j) => lerp(x, b[n][j], k));
  const s = (n) => lerp(a[n], b[n], k);
  return { p: v('p'), l: v('l'), yaw: s('yaw'), open: s('open'), key: s('key') };
}

export async function createScene(canvas, { base = 'img/', lite = false } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.setClearColor(0x0b0c0f, 1);

  const loader = new TextureLoader();
  const tex = async (name, srgb, repeat) => {
    const t = await loader.loadAsync(base + name);
    if (srgb) t.colorSpace = SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  const [front, spine, back, title, end, stone, stoneBump, wall, wallAo] = await Promise.all([
    tex('front.webp', true), tex('spine.webp', true), tex('back.webp', true), tex('title.webp', true),
    tex('end.webp', true), tex('stone.webp', true, true), tex('stone-bump.webp', false, true), tex('wall.webp', true, true), tex('wall-ao.webp', false, true),
  ]);

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 60);

  // ---- room
  const stoneMat = new MeshStandardMaterial({ map: stone, bumpMap: stoneBump, bumpScale: 2.4, color: 0xd6d6da, roughness: 0.74, metalness: 0.05 });
  const slab = (x0, x1, y0, y1, z0, z1) => {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const g = new RoundedBoxGeometry(w, h, d, 2, 0.022);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    // map the stone in world units so every slab shows the same grain size
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, s = 0.42;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + cx, y = pos.getY(i) + cy, z = pos.getZ(i) + cz;
      const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
      if (ay >= ax && ay >= az) uv.setXY(i, x * s, z * s);
      else if (ax >= az) uv.setXY(i, z * s + 0.37, y * s);
      else uv.setXY(i, x * s + 0.61, y * s + 0.2);
    }
    const m = new Mesh(g, stoneMat);
    m.position.set(cx, cy, cz);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const steps = new Group();
  steps.add(
    slab(-1.7, 6, -0.34, 0, -1.6, 1.5),
    slab(-3.5, 6, -0.8, -0.34, -1.6, 2.3),
    slab(1.05, 7, 0, 0.46, -2.2, 0.55),
    slab(1.75, 7, 0.46, 0.9, -2.2, 0.05),
    slab(2.45, 7, 0.9, 1.75, -2.2, -0.5),
  );
  steps.rotation.y = -0.2;
  scene.add(steps);

  const floorTex = stone.clone(), floorBump = stoneBump.clone();
  floorTex.repeat.set(9, 9); floorBump.repeat.set(9, 9);
  const floor = new Mesh(new PlaneGeometry(30, 30), new MeshStandardMaterial({ map: floorTex, bumpMap: floorBump, bumpScale: 2.4, color: 0x9a9ca3, roughness: 0.66 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.8; floor.receiveShadow = true;
  scene.add(floor);

  // the wall carries the cover's lattice; it stays dark until light lands on it
  const wallBump = stoneBump.clone(); wallBump.repeat.set(5, 3);
  wall.repeat.set(1.6, 1.6); wallAo.repeat.set(1.6, 1.6);
  const wallMesh = new Mesh(new PlaneGeometry(26, 16.25), new MeshStandardMaterial({ map: wall, aoMap: wallAo, bumpMap: wallBump, bumpScale: 1.4, roughness: 0.72, metalness: 0.15 }));
  wallMesh.material.color.setScalar(1.75);
  wallMesh.position.set(0, 5.2, -3.1); wallMesh.receiveShadow = true;
  scene.add(wallMesh);

  // ---- book
  const cloth = (map) => new MeshStandardMaterial({ map, roughness: 0.58 });
  const red = new MeshStandardMaterial({ color: 0xa02c20, roughness: 0.6 });
  const pc = document.createElement('canvas'); pc.width = 64; pc.height = 256;
  const c2 = pc.getContext('2d'); c2.fillStyle = '#efe3cb'; c2.fillRect(0, 0, 64, 256);
  for (let x = 0; x < 64; x += 2) { c2.fillStyle = `rgba(110,82,50,${0.1 + ((x * 37) % 17) / 70})`; c2.fillRect(x, 0, 1, 256); }
  const edgeV = new CanvasTexture(pc); edgeV.colorSpace = SRGBColorSpace;
  const edgeH = new CanvasTexture(pc); edgeH.colorSpace = SRGBColorSpace; edgeH.rotation = Math.PI / 2; edgeH.wrapS = edgeH.wrapT = RepeatWrapping;
  const paper = (map) => new MeshStandardMaterial({ map, roughness: 0.92 });
  const blank = new MeshStandardMaterial({ color: 0xf1e6cf, roughness: 0.92, side: 2 });

  const book = new Group();
  const put = (geo, mat, x, y, z, parent = book) => {
    const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  const inD = D - 2 * T;
  put(new BoxGeometry(W - 0.05, H - 0.06, inD - 0.006), [paper(edgeV), blank, paper(edgeH), paper(edgeH), paper(title), blank], -0.012, H / 2, 0);
  put(new BoxGeometry(W, H, T), [red, red, red, red, cloth(end), cloth(back)], 0, H / 2, -D / 2 + T / 2);
  put(new BoxGeometry(T, H, D), [red, cloth(spine), red, red, red, red], -W / 2 + T / 2, H / 2, 0);

  const hinge = new Group(); hinge.position.set(-W / 2, H / 2, D / 2 - T);
  put(new BoxGeometry(W, H, T), [red, red, red, red, cloth(front), cloth(end)], W / 2, 0, T / 2, hinge);
  book.add(hinge);
  const leaves = [0.975, 0.94].map((k, i) => {
    const g = new Group(); g.position.set(-W / 2 + T, H / 2, D / 2 - T - 0.002 - i * 0.002);
    put(new PlaneGeometry(W - 0.06, H - 0.06, 1, 1), blank, (W - 0.06) / 2, 0, 0, g);
    g.userData.k = k; g.children[0].receiveShadow = g.children[0].castShadow = false; book.add(g); return g;
  });
  scene.add(book);

  // ---- light
  scene.add(new HemisphereLight(0xd9dce4, 0x2a2624, 0.95));
  const rim = new DirectionalLight(0xd9dbe0, 0.45); rim.position.set(5, 5, -2.4); scene.add(rim);
  // steep on purpose: it lifts the steps and the open pages without touching the wall
  const fill = new SpotLight(0xfff3e4, 1, 0, 0.42, 1, 0); fill.position.set(2.6, 7, 5.2); fill.target.position.set(0.2, 0, 0.4); scene.add(fill, fill.target);

  const key = new SpotLight(0xfff4e8, 120, 0, 0.36, 1, 2);
  key.position.set(-2.6, 4.4, 6.2); key.target.position.set(0.15, 0.7, 0);
  key.castShadow = true; key.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
  key.shadow.camera.near = 3; key.shadow.camera.far = 14; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 4;
  scene.add(key, key.target);

  const torch = new SpotLight(0xffe7cc, 260, 0, 0.2, 1, 0);
  torch.castShadow = !lite; torch.shadow.mapSize.set(1024, 1024);
  torch.shadow.camera.near = 2; torch.shadow.camera.far = 18; torch.shadow.bias = -0.0004; torch.shadow.normalBias = 0.015; torch.shadow.radius = 5;
  scene.add(torch, torch.target);

  // ---- state
  const s = { t: 0, tt: 0, mx: 0.2, my: 0.35, tx: 0.2, ty: 0.35, w: 0, h: 0, dpr: Math.min(devicePixelRatio || 1, lite ? 1.5 : 2), held: false };
  const look = new Vector3(), ray = new Vector3();
  let running = false, raf = 0, last = 0, slow = 0, frames = 0;

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    s.w = w; s.h = h;
    renderer.setPixelRatio(s.dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function draw() {
    const tall = s.w / s.h < 0.9;
    const k = sample(tall ? TALL : WIDE, s.t);
    // on squarish windows step back so the book is never cropped
    const fit = tall ? clamp(0.52 / camera.aspect, 0.92, 1.35) : clamp(1.5 / camera.aspect, 1, 1.5);
    look.set(...k.l);
    camera.position.set(...k.p).sub(look).multiplyScalar(fit).add(look);
    camera.position.x += (s.mx - 0.5) * 0.24;
    camera.position.y += (0.5 - s.my) * 0.14;
    camera.lookAt(look);
    camera.updateMatrixWorld();

    book.rotation.y = k.yaw;
    const swing = -2.12 * k.open;
    hinge.rotation.y = swing;
    leaves.forEach((g) => { g.rotation.y = swing * g.userData.k * ease(clamp(k.open * 1.15 - 0.1)); });

    // torch: from beside the camera, aimed through the pointer onto the wall
    ray.set(s.mx * 2 - 1, 1 - s.my * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    const far = (wallMesh.position.z - camera.position.z) / ray.z;
    if (far > 0) torch.target.position.copy(camera.position).addScaledVector(ray, Math.min(far, 18));
    torch.position.copy(camera.position); torch.position.x -= 1.7; torch.position.y += 0.9;
    const dist = torch.position.distanceTo(torch.target.position);
    torch.intensity = 2;
    torch.angle = clamp((tall ? 1.9 : 2.9) / dist, tall ? 0.12 : 0.2, 0.52);
    key.intensity = 165 * k.key;
    fill.intensity = 0.8 * k.key + 0.8 * k.open;
    renderer.render(scene, camera);
  }

  function tick(now) {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(50, now - last || 16); last = now;
    // no pointer to follow: let the light wander across the wall by itself
    if (!s.held) { s.tx = 0.5 + 0.36 * Math.sin(now / 3100); s.ty = 0.32 + 0.16 * Math.sin(now / 2300 + 1); }
    const a = 1 - Math.exp(-dt / 140), b = 1 - Math.exp(-dt / 110);
    s.mx += (s.tx - s.mx) * a; s.my += (s.ty - s.my) * a; s.t += (s.tt - s.t) * b;
    draw();
    // drop resolution when the device cannot keep up
    if (++frames > 20) { slow += dt > 30 ? 1 : -0.5; if (slow < 0) slow = 0; if (slow > 24 && s.dpr > 0.8) { s.dpr = Math.max(0.75, s.dpr * 0.75); slow = 0; frames = 0; resize(); } }
  }

  resize();
  return {
    resize() { resize(); if (!running) draw(); },
    pointer(x, y) { s.held = true; s.tx = clamp(x); s.ty = clamp(y); },
    release() { s.held = false; },
    progress(t, now) { s.tt = clamp(t); if (now) { s.t = s.tt; } },
    start() { if (!running) { running = true; last = 0; raf = requestAnimationFrame(tick); } },
    stop() { running = false; cancelAnimationFrame(raf); },
    still(t, x, y) { s.t = s.tt = t; s.mx = s.tx = x; s.my = s.ty = y; draw(); },
  };
}
