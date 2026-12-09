/* Sprout Hollow 3D world renderer (three.js). Draws the same game state the 2D canvas does. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };

export function create(canvas, G) {
  const { W, H, T, PAD, PW, PH, PLOTS, STALLS, PATHS, POND, DECO, SEASONS, CROPS, CR, EXPAND, NPC, SKIN, HAIRC, CLOTH, mul } = G;
  const U = 1 / T;
  const mobile = (window.matchMedia && matchMedia('(pointer:coarse)').matches) || Math.min(innerWidth, innerHeight) < 620;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' }) } catch (e) { return null }
  if (!renderer || !renderer.getContext()) return null;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let pr = Math.min(window.devicePixelRatio || 1, mobile ? 1.6 : 2), VW = innerWidth, VH = innerHeight;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe8ff, 38, 190);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.3, 700);
  const CX = W * U / 2, CZ = H * U / 2;

  /* ---------- helpers ---------- */
  const col = c => new THREE.Color(c);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new V3(), _s = new V3();
  const rnd = mul(4242);
  function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
  function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v) }
  const GEO = {
    sph: new THREE.SphereGeometry(1, 14, 10), lo: new THREE.SphereGeometry(1, 8, 6), ico: new THREE.IcosahedronGeometry(1, 1), ico2: (() => { const g = new THREE.SphereGeometry(1, 14, 10); return g })(),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 10), cyl6: new THREE.CylinderGeometry(1, 1, 1, 6), box: new THREE.BoxGeometry(1, 1, 1),
    cone: new THREE.ConeGeometry(1, 1, 8), oct: new THREE.OctahedronGeometry(1, 0), cap: new THREE.CapsuleGeometry(1, 1, 3, 8),
    hemi: new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), tor: new THREE.TorusGeometry(1, 0.12, 6, 16),
    arc: new THREE.TorusGeometry(1, 0.22, 5, 8, Math.PI)
  };
  /* Builder: bakes coloured primitives into one geometry (one draw call). */
  class B {
    constructor() { this.parts = [] }
    add(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, shade = 0) {
      let g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute('uv');
      _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); g.applyMatrix4(_m);
      const c = col(color), n = g.attributes.position.count, a = new Float32Array(n * 3), pos = g.attributes.position;
      let y0 = Infinity, y1 = -Infinity; if (shade) for (let i = 0; i < n; i++) { const v = pos.getY(i); if (v < y0) y0 = v; if (v > y1) y1 = v }
      for (let i = 0; i < n; i++) { const k = shade ? 1 - shade + shade * ((pos.getY(i) - y0) / Math.max(1e-5, y1 - y0)) : 1; a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.parts.push(g); return this
    }
    put(geo, x = 0, y = 0, z = 0, sc = 1, ry = 0) { const g = geo.clone(); _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(sc, sc, sc)); g.applyMatrix4(_m); this.parts.push(g); return this }
    xform(sx, sy, sz, x = 0, y = 0, z = 0) { _m.compose(_p.set(x, y, z), _q.identity(), _s.set(sx, sy, sz)); for (const g of this.parts) g.applyMatrix4(_m); return this }
    geo() { if (!this.parts.length) this.add(GEO.box, '#000', 0, -5, 0, 0.001); const g = mergeGeometries(this.parts, false); g.computeBoundingSphere(); return g }
    mesh(material) { const m = new THREE.Mesh(this.geo(), material || VC); m.castShadow = true; m.receiveShadow = true; return m }
  }
  const VC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
  const VCflat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, flatShading: true });
  const VCgold = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.55, emissive: 0x6a4a00, emissiveIntensity: 0.6 });
  const VCglow = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.1, emissive: 0x555577, emissiveIntensity: 0.55 });
  const timeU = { value: 0 };
  function sway(mat, strength, pow2) {
    mat.customProgramCacheKey = () => 'sway' + strength + (pow2 ? 'p' : 'l') + mat.type;
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = timeU;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 wp_ = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #else
          vec3 wp_ = vec3(0.0);
        #endif
        float sw_ = sin(uTime * 1.6 + wp_.x * 0.9 + wp_.z * 0.7) * 0.6 + sin(uTime * 2.7 + wp_.x * 2.3 + wp_.z * 1.1) * 0.4;
        float hh_ = ${pow2 ? 'transformed.y * transformed.y' : 'max(0.0, transformed.y - 0.5)'};
        transformed.x += sw_ * ${strength.toFixed(4)} * hh_; transformed.z += cos(uTime * 1.3 + wp_.x) * ${(strength * 0.5).toFixed(4)} * hh_;`)
    }; return mat
  }

  /* ---------- lights & sky ---------- */
  const hemi = new THREE.HemisphereLight(0xdfefff, 0x5d7a3a, 1.0); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.castShadow = true; scene.add(sun); scene.add(sun.target);
  const SH = mobile ? 15 : 22;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 120 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
  const skyU = { top: { value: col('#3f8fe0') }, hor: { value: col('#cfe8ff') }, sunDir: { value: new V3(0, 1, 0) }, sunCol: { value: col('#fff6d8') }, night: { value: 0 }, uTime: timeU };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float night; uniform float uTime; varying vec3 vD;
      float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main(){ vec3 d = normalize(vD); float t = pow(clamp(d.y, 0.0, 1.0), 0.55); vec3 c = mix(hor, top, t);
        float sd = max(dot(d, normalize(sunDir)), 0.0); c += sunCol * (pow(sd, 900.0) * 3.0 + pow(sd, 12.0) * 0.22);
        if (night > 0.01 && d.y > 0.0) { vec3 g = floor(d * 170.0); float s = h3(g); float tw = 0.6 + 0.4 * sin(uTime * 2.0 + s * 90.0); c += vec3(step(0.9965, s)) * night * tw * smoothstep(0.0, 0.25, d.y); }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  /* ---------- ground ---------- */
  const GW = W * U, GH = H * U;
  const gcv = document.createElement('canvas'); gcv.width = mobile ? 1536 : 2048; gcv.height = Math.round(gcv.width * H / W);
  const gtex = new THREE.CanvasTexture(gcv); gtex.colorSpace = THREE.SRGBColorSpace; gtex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const groundMat = new THREE.MeshStandardMaterial({ map: gtex, roughness: 0.97, metalness: 0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH), groundMat); ground.rotation.x = -Math.PI / 2; ground.position.set(CX, 0, CZ); ground.receiveShadow = true; scene.add(ground);
  function paintGround(si) {
    const c = gcv.getContext('2d'), S_ = SEASONS[si], k = gcv.width / W, r = mul(99), cw = gcv.width, ch = gcv.height;
    c.setTransform(1, 0, 0, 1, 0, 0); c.shadowBlur = 0; c.globalAlpha = 1; c.fillStyle = S_.g; c.fillRect(0, 0, cw, ch); c.setTransform(k, 0, 0, k, 0, 0);
    const ell = (x, y, rx, ry, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill() };
    c.globalAlpha = 0.5; for (let i = 0; i < 240; i++) ell(r() * W, r() * H, 30 + r() * 90, 20 + r() * 60, i % 3 ? S_.g2 : S_.g3);
    c.globalAlpha = 0.16; for (let i = 0; i < 5000; i++) { const x = r() * W, y = r() * H; ell(x, y, 1.5 + r() * 3, 1 + r() * 2, r() < 0.5 ? '#1d4a14' : '#f3ffb0') }
    c.globalAlpha = 1;
    // worn earth around plots and in front of stalls
    c.filter = 'blur(10px)'; c.globalAlpha = 0.55;
    for (const [px, py] of PLOTS) { c.fillStyle = '#8f7a4a'; c.fillRect(px - 10, py - 10, PW * T + PAD * 2 + 20, PH * T + PAD * 2 + 26) }
    for (const s of STALLS) ell(s.x, s.y + 20, 96, 34, '#a08a58');
    c.globalAlpha = 1; c.filter = 'blur(5px)';
    for (const p of PATHS) { c.fillStyle = S_.path; c.beginPath(); if (c.roundRect) c.roundRect(p[0] - 2, p[1], p[2] + 4, p[3], 16); else c.rect(p[0], p[1], p[2], p[3]); c.fill() }
    c.filter = 'none';
    for (const p of PATHS) { const n = p[2] * p[3] / 130; for (let i = 0; i < n; i++) { const x = p[0] + r() * p[2], y = p[1] + 3 + r() * (p[3] - 6); ell(x, y, 1 + r() * 2.4, 0.8 + r() * 1.6, r() < 0.5 ? 'rgba(90,60,30,.22)' : 'rgba(255,240,210,.25)') } }
    c.filter = 'blur(6px)'; ell(POND.x, POND.y, POND.rx + 20, POND.ry + 18, '#c9b88a'); c.filter = 'blur(3px)'; ell(POND.x, POND.y, POND.rx + 4, POND.ry + 4, '#3d5f55'); c.filter = 'none';
    if (si === 3) { c.globalAlpha = 0.5; c.fillStyle = '#f4fbff'; c.fillRect(0, 0, W, H); c.globalAlpha = 0.8; for (let i = 0; i < 2500; i++) ell(r() * W, r() * H, 1 + r() * 3, 1 + r() * 2, '#ffffff'); c.globalAlpha = 1 }
    gtex.needsUpdate = true
  }
  // rolling hills outside the village
  const outerMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const outer = (() => {
    const g = new THREE.PlaneGeometry(520, 520, 110, 110); g.rotateX(-Math.PI / 2); const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + CX, z = p.getZ(i) + CZ; const y = hillY(x, z); p.setY(i, y); const k = 0.82 + vnoise(x * 0.15, z * 0.15) * 0.28 - Math.min(0.2, y * 0.01); c[i * 3] = k; c[i * 3 + 1] = k; c[i * 3 + 2] = k }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, outerMat); m.position.set(CX, 0, CZ); m.receiveShadow = true; scene.add(m); return m
  })();
  function hillY(x, z) { const dx = Math.max(-2 - x, 0, x - GW - 2), dz = Math.max(-2 - z, 0, z - GH - 2), d = Math.hypot(dx, dz); if (d <= 0) return -0.04;
    const a = sstep(2, 46, d); return -0.04 + a * (2 + vnoise(x * 0.035 + 7, z * 0.035) * 17 + vnoise(x * 0.11, z * 0.11 + 3) * 3.5) + sstep(70, 230, d) * 26 }

  /* ---------- blocked areas ---------- */
  function blocked(x, y, m) {
    for (const [px, py] of PLOTS) if (x > px - m && x < px + PW * T + PAD * 2 + m && y > py - m - 6 && y < py + PH * T + PAD * 2 + m + 10) return true;
    for (const p of PATHS) if (x > p[0] - m && x < p[0] + p[2] + m && y > p[1] - m && y < p[1] + p[3] + m) return true;
    for (const s of STALLS) if (Math.abs(x - s.x) < 92 + m && y > s.y - 70 - m && y < s.y + 46 + m) return true;
    return ((x - POND.x) / (POND.rx + m + 14)) ** 2 + ((y - POND.y) / (POND.ry + m + 12)) ** 2 < 1
  }

  /* ---------- grass ---------- */
  const grassN = mobile ? 14000 : 52000;
  const grassMat = sway(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true }), 2.2, true);
  { const f = grassMat.onBeforeCompile; grassMat.customProgramCacheKey = () => 'grassblades'; grassMat.onBeforeCompile = sh => { f(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);') } }
  const grass = (() => {
    const b = new B(); const blade = new THREE.BufferGeometry();
    blade.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.016, 0, 0, 0.016, 0, 0, -0.011, 0.11, 0, 0.016, 0, 0, 0.011, 0.11, 0, -0.011, 0.11, 0, -0.011, 0.11, 0, 0.011, 0.11, 0, 0, 0.24, 0]), 3));
    blade.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    for (let i = 0; i < 7; i++) b.add(blade, '#ffffff', (rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3, 1, 0.6 + rnd() * 0.7, 1, (rnd() - 0.5) * 0.7, rnd() * 6.3, (rnd() - 0.5) * 0.7, 0.38);
    const m = new THREE.InstancedMesh(b.geo(), grassMat, grassN); m.receiveShadow = true; m.frustumCulled = false;
    let n = 0, tries = 0; const r = mul(555);
    while (n < grassN && tries++ < grassN * 6) { const x = -160 + r() * (W + 320), y = -160 + r() * (H + 320); if (blocked(x, y, 4)) continue;
      const s = 0.7 + r() * 0.9; _m.compose(_p.set(x * U, hillY(x * U, y * U) + 0.03, y * U), _q.setFromEuler(_e.set(0, r() * 6.3, 0)), _s.set(s, s * (0.7 + r() * 0.7), s)); m.setMatrixAt(n, _m); n++ }
    m.count = n; m.userData.n = n; scene.add(m); return m
  })();
  function tintGrass(si) { const S_ = SEASONS[si], a = col(S_.g3), b = col(S_.g2), w = col('#e9f6ee'), r = mul(77), c = new THREE.Color();
    const g1 = col(S_.g); for (let i = 0; i < grass.userData.n; i++) { c.copy(a).lerp(b, r()).lerp(g1, 0.35).multiplyScalar(0.92 + r() * 0.3); if (si === 3) c.lerp(w, 0.55); grass.setColorAt(i, c) } grass.instanceColor.needsUpdate = true }

  /* ---------- flowers ---------- */
  const flowers = (() => { const b = new B(); b.add(GEO.cyl6, '#3f9e3a', 0, 0.11, 0, 0.008, 0.22, 0.008);
    for (let k = 0; k < 5; k++) b.add(GEO.lo, '#ffffff', Math.cos(k * 1.257) * 0.045, 0.23, Math.sin(k * 1.257) * 0.045, 0.035, 0.014, 0.035); b.add(GEO.lo, '#ffb000', 0, 0.24, 0, 0.026, 0.02, 0.026);
    const N = mobile ? 220 : 520, m = new THREE.InstancedMesh(b.geo(), sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), 0.6, true), N); m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false;
    const r = mul(31); let n = 0, t = 0; while (n < N && t++ < N * 8) { const x = 10 + r() * (W - 20), y = 40 + r() * (H - 50); if (blocked(x, y, 6)) continue; const s = 0.8 + r() * 0.7; _m.compose(_p.set(x * U, 0, y * U), _q.setFromEuler(_e.set(0, r() * 6, 0)), _s.set(s, s, s)); m.setMatrixAt(n++, _m) }
    m.count = n; m.userData.n = n; scene.add(m); return m })();
  function tintFlowers(si) { const S_ = SEASONS[si], cs = [S_.bloom, '#ffffff', '#ffd84d', '#c9a0ff', '#ff8fb8'].map(col); for (let i = 0; i < flowers.userData.n; i++) flowers.setColorAt(i, cs[i % 5]); flowers.instanceColor.needsUpdate = true; flowers.visible = si !== 3 }

  /* ---------- trees & bushes ---------- */
  function blob(b, color, x, y, z, r, seed) { // organic foliage lump
    const g = GEO.ico2.clone(), p = g.attributes.position, n0 = p.count, cc = new Float32Array(n0);
    for (let i = 0; i < n0; i++) { const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), n = 0.84 + vnoise(vx * 1.7 + seed, vy * 1.7 + seed * 3) * 0.16 + vnoise(vz * 1.7 + seed * 5, vy * 1.7 + vx) * 0.16 + vnoise(vx * 5 + seed, vz * 5 + vy * 5) * 0.08; p.setXYZ(i, vx * n, vy * n * 0.92, vz * n); cc[i] = n }
    g.computeVertexNormals(); const before = b.parts.length; b.add(g, color, x, y, z, r, r, r, 0, seed, 0, 0.55);
    const ng = b.parts[before], ca = ng.attributes.color, idx = g.index ? g.index.array : null; for (let i = 0; i < ca.count; i++) { const k = 0.8 + (cc[idx ? idx[i] : i] - 0.84) * 0.75; ca.setXYZ(i, ca.getX(i) * k, ca.getY(i) * k, ca.getZ(i) * k) } }
  const foliageMat = sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), 0.035, false);
  const trunkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const dotMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const outerTrees = []; { const r = mul(909), N = mobile ? 90 : 230; let t = 0; while (outerTrees.length < N && t++ < 5000) { const a = r() * 6.283, d = 6 + r() * r() * 120, x = CX + Math.cos(a) * (GW / 2 + d), z = CZ + Math.sin(a) * (GH / 2 + d); if (x > -3 && x < GW + 3 && z > -3 && z < GH + 3) continue; outerTrees.push({ x, z, y: hillY(x, z), v: r(), s: 1.2 + r() * 1.4 }) } }
  const treeSets = [0, 1, 2].map(vi => {
    const tb = new B(), fb = new B(), db = new B(), r = mul(100 + vi * 17);
    tb.add(new THREE.CylinderGeometry(0.1, 0.19, 1.15, 9), '#9a6b42', 0, 0.57, 0, 1, 1, 1, 0, 0, (r() - 0.5) * 0.12, 0.35);
    tb.add(GEO.cyl6, '#8a5f3a', 0.16, 0.95, 0, 0.035, 0.45, 0.035, 0, 0, -0.9); tb.add(GEO.cyl6, '#8a5f3a', -0.15, 0.85, 0.05, 0.035, 0.4, 0.035, 0, 0, 0.9);
    const bl = [[-0.44, 1.3, 0, 0.56], [0.44, 1.32, 0.05, 0.56], [0, 1.82, 0, 0.66], [0.05, 1.32, -0.36, 0.5], [-0.05, 1.28, 0.36, 0.5]];
    for (const [x, y, z, s] of bl) blob(fb, '#ffffff', x + (r() - 0.5) * 0.12, y + (r() - 0.5) * 0.1, z, s * (0.92 + r() * 0.2), r() * 20);
    for (let i = 0; i < 9; i++) { const a = r() * 6.283, e = 0.2 + r() * 1.2, rad = 0.74; db.add(GEO.lo, '#ffffff', Math.cos(a) * Math.cos(e) * rad, 1.5 + Math.sin(e) * 0.78, Math.sin(a) * Math.cos(e) * rad, 0.1, 0.06, 0.1) }
    const mine = DECO.filter((d, i) => d.k === 'tree' && Math.floor(d.v * 97) % 3 === vi).map(d => ({ x: d.x * U, z: d.y * U, y: 0, v: d.v, s: 1.05 + d.v * 0.45 })).concat(outerTrees.filter((d, i) => i % 3 === vi));
    const n = Math.max(1, mine.length), tr = new THREE.InstancedMesh(tb.geo(), trunkMat, n), fo = new THREE.InstancedMesh(fb.geo(), foliageMat, n), dots = new THREE.InstancedMesh(db.geo(), dotMat, n);
    mine.forEach((d, i) => { _m.compose(_p.set(d.x, d.y, d.z), _q.setFromEuler(_e.set(0, d.v * 40, 0)), _s.set(d.s, d.s, d.s)); tr.setMatrixAt(i, _m); fo.setMatrixAt(i, _m); dots.setMatrixAt(i, _m) });
    for (const m of [tr, fo, dots]) { m.count = mine.length; m.castShadow = m !== dots; m.receiveShadow = true; m.frustumCulled = false; scene.add(m) }
    return { mine, tr, fo, dots }
  });
  const bushSet = (() => { const fb = new B(); blob(fb, '#ffffff', -0.26, 0.26, 0, 0.34, 3); blob(fb, '#ffffff', 0.26, 0.27, 0.03, 0.34, 8); blob(fb, '#ffffff', 0, 0.42, 0, 0.4, 13);
    const mine = DECO.filter(d => d.k === 'bush'), m = new THREE.InstancedMesh(fb.geo(), foliageMat, mine.length);
    mine.forEach((d, i) => { const s = 0.95 + d.v * 0.4; _m.compose(_p.set(d.x * U, 0, d.y * U), _q.setFromEuler(_e.set(0, d.v * 30, 0)), _s.set(s, s, s)); m.setMatrixAt(i, _m) });
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return { mine, m } })();
  function tintTrees(si) { const S_ = SEASONS[si], a = col(S_.leaf), b = col(S_.leaf2), c = new THREE.Color(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const dc = col(si === 0 ? S_.bloom : si === 1 ? '#ff4f4f' : si === 2 ? '#ffcc33' : '#ffffff');
    for (const t of treeSets) { t.mine.forEach((d, i) => { c.copy(d.v < 0.5 ? a : b).multiplyScalar(0.85 + (d.v * 7 % 1) * 0.3); if (si === 3) c.lerp(col('#dfeee6'), 0.35); t.fo.setColorAt(i, c); t.dots.setColorAt(i, dc);
        const show = si !== 1 || d.v > 0.6, s = d.s; if (show) _m.compose(_p.set(d.x, d.y, d.z), _q.setFromEuler(_e.set(0, d.v * 40, 0)), _s.set(s, s, s)); t.dots.setMatrixAt(i, show ? _m : zero) });
      if (t.fo.instanceColor) t.fo.instanceColor.needsUpdate = true; if (t.dots.instanceColor) t.dots.instanceColor.needsUpdate = true; t.dots.instanceMatrix.needsUpdate = true }
    bushSet.mine.forEach((d, i) => { c.copy(d.v < 0.5 ? b : a).multiplyScalar(0.9 + (d.v * 5 % 1) * 0.25); if (si === 3) c.lerp(col('#e6f2ea'), 0.45); bushSet.m.setColorAt(i, c) }); bushSet.m.instanceColor.needsUpdate = true }

  /* ---------- pond ---------- */
  const waterU = { uTime: timeU, uSky: { value: col('#9fd0ff') }, uLight: { value: 1 }, uIce: { value: 0 }, uSun: { value: new V3(0, 1, 0) }, uBite: { value: new THREE.Vector4(0, 0, -99, 0) } };
  const water = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.ShaderMaterial({
    uniforms: waterU, transparent: true,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv * 2.0 - 1.0; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime; uniform vec3 uSky; uniform float uLight; uniform float uIce; uniform vec3 uSun; uniform vec4 uBite; varying vec2 vUv; varying vec3 vW;
      void main(){ float r = length(vUv); vec2 p = vW.xz;
        float w = sin(p.x * 3.1 + uTime * 1.3) * 0.5 + sin(p.y * 4.3 - uTime * 1.1) * 0.5 + sin((p.x + p.y) * 6.0 + uTime * 2.0) * 0.35;
        float rb = length(p - uBite.xy); float ring = uBite.z > -50.0 ? sin(rb * 14.0 - (uTime - uBite.z) * 9.0) * exp(-rb * 1.6) * uBite.w : 0.0; w += ring * 2.5;
        vec3 deep = vec3(0.03, 0.22, 0.4), shallow = vec3(0.16, 0.56, 0.7); vec3 c = mix(deep, shallow, smoothstep(0.35, 1.0, r));
        vec3 V = normalize(cameraPosition - vW); float fres = pow(1.0 - max(V.y, 0.0), 3.0); c = mix(c, uSky, 0.1 + fres * 0.55);
        vec3 N = normalize(vec3(cos(p.x * 3.1 + uTime * 1.3) * 0.12 + ring * 0.3, 1.0, cos(p.y * 4.3 - uTime * 1.1) * 0.12)); vec3 Hh = normalize(normalize(uSun) + V);
        c += vec3(1.0, 0.95, 0.8) * pow(max(dot(N, Hh), 0.0), 220.0) * 1.6; c += w * 0.035;
        c = mix(c, vec3(1.0), smoothstep(0.93, 1.0, r + w * 0.015) * 0.75);
        vec3 ice = mix(vec3(0.78, 0.9, 0.96), vec3(0.95, 0.98, 1.0), smoothstep(0.2, 1.0, r)) + step(0.985, fract(sin(dot(floor(p * 9.0), vec2(12.9, 78.2))) * 43758.5)) * 0.2;
        c = mix(c, ice, uIce); gl_FragColor = vec4(c * uLight, mix(0.9, 0.97, uIce));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })); water.rotation.x = -Math.PI / 2; water.scale.set(POND.rx * U, POND.ry * U, 1); water.position.set(POND.x * U, 0.025, POND.y * U); scene.add(water);
  const pondDeco = (() => { const b = new B(), r = mul(808);
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + r() * 0.15, s = 0.12 + r() * 0.2, k = 1.03 + r() * 0.08; if (Math.sin(a) > 0.75 && Math.abs(Math.cos(a)) < 0.35) continue;
      const g = GEO.ico.clone(), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const n = 0.75 + hash2(j + i, i * 3.3) * 0.5; p.setXYZ(j, p.getX(j) * n, p.getY(j) * n, p.getZ(j) * n) } g.computeVertexNormals();
      b.add(g, ['#8d8f8a', '#a3a49c', '#77797a'][i % 3], POND.x * U + Math.cos(a) * POND.rx * U * k, s * 0.35, POND.y * U + Math.sin(a) * POND.ry * U * k, s, s * 0.7, s * (0.8 + r() * 0.5), 0, r() * 6, 0, 0.3) }
    for (let i = 0; i < 16; i++) { const a = 2.6 + r() * 2.2 + (i % 2 ? 3.14 : 0), k = 0.9 + r() * 0.12, x = POND.x * U + Math.cos(a) * POND.rx * U * k, z = POND.y * U + Math.sin(a) * POND.ry * U * k, hgt = 0.7 + r() * 0.6;
      b.add(GEO.cyl6, '#5c9a3e', x, hgt / 2, z, 0.014, hgt, 0.014, (r() - 0.5) * 0.2, 0, (r() - 0.5) * 0.2); if (i % 2) b.add(GEO.cap, '#6b4423', x, hgt, z, 0.03, 0.08, 0.03) }
    const m = b.mesh(VCflat); scene.add(m);
    const lb = new B(); for (const [a, bb] of [[-60, 10], [40, -15], [70, 20], [-20, -22], [10, 26]]) { const x = (POND.x + a) * U, z = (POND.y + bb) * U; lb.add(GEO.cyl, '#3f9e3a', x, 0.04, z, 0.2, 0.012, 0.2); lb.add(GEO.lo, '#ffb3cf', x + 0.05, 0.08, z, 0.06, 0.05, 0.06); lb.add(GEO.lo, '#ffe680', x + 0.05, 0.11, z, 0.025) }
    const lil = lb.mesh(); lil.castShadow = false; scene.add(lil); return { m, lil } })();

  /* ---------- characters ---------- */
  function makeChar(L) {
    L = L || {}; const sk = SKIN[L.sk] || SKIN[1], hc = HAIRC[L.hc] || HAIRC[0], tc = CLOTH[L.tc] || CLOTH[0], bc = CLOTH[L.bc] || CLOTH[7], dress = L.ts === 2;
    const g = new THREE.Group(), legC = (L.bs === 0 && !dress) ? bc : sk, shoe = '#3a2a22';
    const leg = side => { const b = new B(); b.add(GEO.cap, legC, 0, -0.24, 0, 0.082, 0.3, 0.082); if (L.bs === 1 && !dress) b.add(GEO.cyl, bc, 0, -0.1, 0, 0.097, 0.2, 0.097);
      b.add(GEO.sph, shoe, 0, -0.47, 0.035, 0.1, 0.07, 0.15); const m = b.mesh(); m.position.set(side * 0.1, 0.52, 0); g.add(m); return m };
    const legL = leg(-1), legR = leg(1);
    const tb = new B();
    if (dress) { tb.add(new THREE.CylinderGeometry(0.16, 0.37, 0.62, 14), tc, 0, 0.7, 0, 1, 1, 1, 0, 0, 0, 0.18); tb.add(GEO.cyl, '#ffffff', 0, 0.82, 0, 0.205, 0.035, 0.205); tb.add(GEO.sph, tc, 0, 0.98, 0, 0.19, 0.1, 0.16) }
    else { tb.add(new THREE.CylinderGeometry(0.185, 0.2, 0.42, 14), tc, 0, 0.8, 0, 1, 1, 0.82, 0, 0, 0, 0.12); tb.add(GEO.sph, tc, 0, 1.0, 0, 0.19, 0.1, 0.155);
      if (L.bs === 2) tb.add(new THREE.CylinderGeometry(0.2, 0.33, 0.26, 14), bc, 0, 0.5, 0, 1, 1, 0.9); else tb.add(GEO.cyl, bc, 0, 0.57, 0, 0.2, 0.14, 0.168);
      if (L.ts === 3) { tb.add(GEO.box, bc, 0, 0.8, 0.155, 0.24, 0.24, 0.04); tb.add(GEO.box, bc, -0.09, 0.96, 0.15, 0.04, 0.14, 0.03); tb.add(GEO.box, bc, 0.09, 0.96, 0.15, 0.04, 0.14, 0.03); tb.add(GEO.lo, '#ffd84d', -0.09, 0.9, 0.175, 0.018); tb.add(GEO.lo, '#ffd84d', 0.09, 0.9, 0.175, 0.018) }
      if (L.ts === 1) { tb.add(GEO.sph, tc, 0, 1.05, -0.15, 0.15, 0.13, 0.1); tb.add(GEO.box, col(tc).multiplyScalar(0.85), 0, 0.72, 0.16, 0.2, 0.09, 0.02) }
      if (L.ts === 4) for (const y of [0.74, 0.86]) tb.add(GEO.cyl, col(tc).lerp(col('#ffffff'), 0.5), 0, y, 0, 0.199, 0.04, 0.166) }
    tb.add(GEO.cyl, sk, 0, 1.06, 0, 0.065, 0.1, 0.065);
    const torso = tb.mesh(); g.add(torso);
    const longSleeve = L.ts === 1 || L.ts === 4;
    const arm = side => { const b = new B(); b.add(GEO.cap, longSleeve ? tc : sk, 0, -0.2, 0, 0.058, 0.26, 0.058); if (!longSleeve) b.add(GEO.cyl, tc, 0, -0.07, 0, 0.074, 0.15, 0.074); b.add(GEO.sph, sk, 0, -0.41, 0, 0.062);
      const m = b.mesh(); m.position.set(side * 0.255, 0.99, 0); m.rotation.z = side * 0.13; g.add(m); return m };
    const armL = arm(-1), armR = arm(1);
    // head (face, hair, hat) in one mesh
    const hb = new B(), R = 0.255; hb.add(GEO.sph, sk, 0, 0, 0, R, R * 0.97, R * 0.95);
    for (const s of [-1, 1]) { hb.add(GEO.sph, '#2b1d1d', s * 0.092, 0.0, 0.222, 0.034, 0.05, 0.022); hb.add(GEO.lo, '#ffffff', s * 0.092 + 0.012, 0.018, 0.242, 0.012); hb.add(GEO.sph, L.g ? '#ff9cae' : '#f5a48f', s * 0.15, -0.075, 0.19, 0.045, 0.028, 0.02); hb.add(GEO.sph, sk, s * 0.25, -0.01, 0, 0.04, 0.055, 0.035)
      if (L.g) hb.add(GEO.box, '#2b1d1d', s * 0.13, 0.03, 0.212, 0.035, 0.008, 0.01, 0, 0, s * 0.5); else hb.add(GEO.box, '#2b1d1d', s * 0.092, 0.085, 0.23, 0.075, 0.014, 0.01, 0, 0, -s * 0.12) }
    hb.add(GEO.arc, '#8a2f2f', 0, -0.085, 0.228, 0.042, 0.042, 0.03, 0, 0, Math.PI); hb.add(GEO.lo, col(sk).multiplyScalar(0.93), 0, -0.03, 0.245, 0.02, 0.018, 0.02);
    const hs = L.hs | 0, HR = R * 1.07; hb.add(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hc, 0, 0.012, -0.012, HR, HR, HR, -0.32, 0, 0, 0.25);
    if (hs === 0) { hb.add(GEO.sph, hc, -0.08, 0.17, 0.14, 0.15, 0.07, 0.11, 0, 0, 0.2); hb.add(GEO.sph, hc, 0.09, 0.175, 0.13, 0.13, 0.065, 0.1, 0, 0, -0.2) }
    if (hs === 1) { hb.add(GEO.sph, hc, 0, 0.17, 0.13, 0.2, 0.07, 0.1); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; hb.add(GEO.cone, hc, Math.cos(a) * 0.12, 0.27, Math.sin(a) * 0.1 - 0.02, 0.07, 0.2, 0.07, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5) } hb.add(GEO.cone, hc, 0, 0.3, 0, 0.07, 0.22, 0.07) }
    if (hs === 2) { hb.add(GEO.sph, hc, -0.04, 0.19, 0.13, 0.22, 0.09, 0.13, 0, 0, -0.35); hb.add(GEO.sph, hc, 0.16, 0.1, 0.12, 0.08, 0.1, 0.09) }
    if (hs === 3) { for (let i = 0; i < 11; i++) { const a = Math.PI * (0.05 + i / 10 * 0.9) + Math.PI; hb.add(GEO.lo, hc, Math.cos(a) * 0.25, 0.06 - Math.sin(a) * 0.19, 0.03, 0.085) } for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; hb.add(GEO.lo, hc, Math.cos(a) * 0.19, 0.03 + (i % 2) * 0.1, -0.13 + Math.sin(a) * 0.1, 0.09) } hb.add(GEO.lo, hc, 0, 0.2, 0.15, 0.1, 0.07, 0.08) }
    if (hs === 4) { hb.add(GEO.sph, hc, 0, -0.17, -0.12, 0.26, 0.36, 0.14, 0, 0, 0, 0.2); hb.add(GEO.sph, hc, -0.06, 0.17, 0.14, 0.15, 0.07, 0.1, 0, 0, 0.25); hb.add(GEO.sph, hc, 0.08, 0.17, 0.14, 0.14, 0.07, 0.1, 0, 0, -0.25); for (const s of [-1, 1]) hb.add(GEO.sph, hc, s * 0.235, -0.12, 0.0, 0.06, 0.24, 0.09) }
    if (hs === 5) { hb.add(GEO.sph, hc, 0, 0.17, 0.14, 0.2, 0.07, 0.1); for (const s of [-1, 1]) { hb.add(GEO.sph, hc, s * 0.33, -0.05, -0.04, 0.12, 0.15, 0.12); hb.add(GEO.lo, '#ff5e8a', s * 0.26, 0.03, -0.03, 0.045) } }
    if (hs === 6) { hb.add(GEO.sph, hc, 0, 0.17, 0.14, 0.2, 0.07, 0.1); hb.add(GEO.sph, hc, 0, 0.31, -0.06, 0.12); hb.add(GEO.tor, '#ff5e8a', 0, 0.235, -0.05, 0.075, 0.075, 0.075, Math.PI / 2) }
    if (hs === 7) { hb.add(GEO.sph, hc, 0, -0.06, -0.06, 0.295, 0.24, 0.25); hb.add(GEO.sph, hc, 0, 0.175, 0.13, 0.22, 0.07, 0.11) }
    const ht = L.ht | 0, hc2 = CLOTH[((L.tc | 0) + 7) % 12];
    if (ht === 1) { hb.add(GEO.hemi, hc2, 0, 0.06, -0.01, HR * 1.05, HR * 1.0, HR * 1.05, -0.12); hb.add(GEO.cyl, hc2, 0, 0.1, 0.27, 0.17, 0.022, 0.15, 0.12); hb.add(GEO.lo, '#ffffff', 0, 0.335, -0.04, 0.028) }
    if (ht === 2) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; hb.add(GEO.lo, ['#ff8fb8', '#ffffff', '#ffd84d', '#c9a0ff'][i % 4], Math.cos(a) * 0.255, 0.15, Math.sin(a) * 0.245 - 0.01, 0.05, 0.04, 0.05); hb.add(GEO.lo, '#ffb000', Math.cos(a) * 0.27, 0.155, Math.sin(a) * 0.26 - 0.01, 0.022) }
    if (ht === 3) { hb.add(GEO.hemi, hc2, 0, 0.05, -0.01, HR * 1.07, HR * 1.12, HR * 1.07, -0.1); hb.add(GEO.tor, col(hc2).lerp(col('#ffffff'), 0.4), 0, 0.075, -0.01, HR * 1.06, HR * 1.06, 0.6, Math.PI / 2 - 0.1); hb.add(GEO.sph, '#ffffff', 0, 0.39, -0.05, 0.07) }
    if (ht === 4) { hb.add(GEO.cyl, '#e8c872', 0, 0.14, 0, 0.44, 0.02, 0.44, 0.06); hb.add(GEO.hemi, '#e8c872', 0, 0.13, 0, 0.25, 0.2, 0.25, 0.06); hb.add(GEO.cyl, '#ff6f8f', 0, 0.175, 0, 0.253, 0.045, 0.253, 0.06) }
    if (ht === 5) { for (const s of [-1, 1]) hb.add(GEO.cone, '#ff5e8a', 0.13 + s * 0.075, 0.27, 0.07, 0.065, 0.15, 0.035, 0, 0, s * Math.PI / 2); hb.add(GEO.sph, '#ff94b4', 0.13, 0.27, 0.07, 0.04) }
    const head = hb.mesh(); head.position.set(0, 1.3, 0); g.add(head);
    const rod = new THREE.Group(); { const b = new B(); b.add(GEO.cyl6, '#8b5a2b', 0, 0.75, 0, 0.014, 1.5, 0.01); const m = b.mesh(); m.rotation.x = 0.9; m.position.set(0.25, 0.62, 0.15); rod.add(m) } rod.visible = false; g.add(rod);
    g.userData = { legL, legR, armL, armR, head, torso, rod, a: 0 }; return g
  }
  function animChar(g, ph, moving, dt, heading, fishing) {
    const u = g.userData, sw = moving ? Math.sin(ph) : 0, k = Math.min(1, dt * 14);
    u.legL.rotation.x = lerp(u.legL.rotation.x, sw * 0.75, k); u.legR.rotation.x = lerp(u.legR.rotation.x, -sw * 0.75, k);
    u.armL.rotation.x = lerp(u.armL.rotation.x, -sw * 0.65, k); u.armR.rotation.x = lerp(u.armR.rotation.x, fishing ? -1.1 : sw * 0.65, k);
    const bob = moving ? Math.abs(Math.cos(ph)) * 0.045 : Math.sin(ph * 0.5) * 0.008; u.torso.position.y = bob; u.head.position.y = 1.3 + bob; u.head.rotation.z = moving ? sw * 0.03 : Math.sin(ph * 0.25) * 0.02;
    u.rod.visible = !!fishing;
    if (heading != null) { let d = heading - u.a; d = Math.atan2(Math.sin(d), Math.cos(d)); u.a += d * Math.min(1, dt * 11); g.rotation.y = u.a }
  }
  const DIRA = [0, Math.PI, -Math.PI / 2, Math.PI / 2];

  /* ---------- pets ---------- */
  const petGeo = {};
  function petMesh(id) {
    if (!petGeo[id]) { const b = new B();
      if (id === 'bunny') { b.add(GEO.sph, '#f6f1ea', 0, 0.16, 0, 0.17, 0.15, 0.22); b.add(GEO.sph, '#f6f1ea', 0, 0.3, 0.17, 0.13); for (const s of [-1, 1]) { b.add(GEO.sph, '#f6f1ea', s * 0.05, 0.5, 0.14, 0.035, 0.14, 0.03, -0.15); b.add(GEO.sph, '#ffb6c8', s * 0.05, 0.5, 0.157, 0.018, 0.1, 0.012, -0.15); b.add(GEO.lo, '#222222', s * 0.06, 0.33, 0.275, 0.018) } b.add(GEO.lo, '#ff8aa8', 0, 0.29, 0.3, 0.018); b.add(GEO.sph, '#ffffff', 0, 0.2, -0.21, 0.065) }
      else if (id === 'bee') { b.add(GEO.sph, '#ffcf33', 0, 0, 0, 0.13, 0.12, 0.18); for (const z of [-0.06, 0.04]) b.add(GEO.cyl, '#2b2b2b', 0, 0, z, 0.128, 0.04, 0.128, Math.PI / 2); b.add(GEO.sph, '#2b2b2b', 0, 0.02, 0.16, 0.085); for (const s of [-1, 1]) { b.add(GEO.sph, '#eef8ff', s * 0.12, 0.13, -0.02, 0.12, 0.012, 0.07, 0, 0, s * 0.5); b.add(GEO.lo, '#ffffff', s * 0.04, 0.05, 0.23, 0.02) } }
      else if (id === 'hedgehog') { b.add(GEO.sph, '#8a6242', 0, 0.14, -0.02, 0.17, 0.14, 0.22); for (let i = 0; i < 26; i++) { const a = (i % 7) / 6 * Math.PI - Math.PI / 2, e = Math.floor(i / 7) / 4 * 1.5 - 0.2, x = Math.sin(a) * 0.15, z = -0.05 - Math.cos(a) * 0.14 + e * 0.1, y = 0.18 + Math.cos(a) * 0.08; b.add(GEO.cone, '#5b3d28', x, y + 0.05, z, 0.03, 0.14, 0.03, -0.7 + e * 0.3, 0, -Math.sin(a) * 0.9) } b.add(GEO.sph, '#ecd0a8', 0, 0.12, 0.2, 0.09, 0.08, 0.1); b.add(GEO.lo, '#222222', 0, 0.12, 0.3, 0.025); for (const s of [-1, 1]) b.add(GEO.lo, '#222222', s * 0.05, 0.17, 0.25, 0.015) }
      else if (id === 'fox') { b.add(GEO.sph, '#f07a2a', 0, 0.2, 0, 0.13, 0.13, 0.24); b.add(GEO.sph, '#f07a2a', 0, 0.36, 0.2, 0.125); b.add(GEO.cone, '#ffffff', 0, 0.33, 0.33, 0.06, 0.12, 0.06, Math.PI / 2); b.add(GEO.lo, '#222222', 0, 0.33, 0.39, 0.02); for (const s of [-1, 1]) { b.add(GEO.cone, '#f07a2a', s * 0.07, 0.5, 0.18, 0.045, 0.12, 0.03); b.add(GEO.lo, '#222222', s * 0.05, 0.39, 0.3, 0.016); b.add(GEO.cyl6, '#3a2a22', s * 0.07, 0.06, 0.12, 0.03, 0.14, 0.03); b.add(GEO.cyl6, '#3a2a22', s * 0.07, 0.06, -0.12, 0.03, 0.14, 0.03) } b.add(GEO.sph, '#f07a2a', 0, 0.28, -0.3, 0.07, 0.07, 0.16, 0.5); b.add(GEO.sph, '#ffffff', 0, 0.36, -0.42, 0.055) }
      else if (id === 'owl') { b.add(GEO.sph, '#a58a6a', 0, 0, 0, 0.16, 0.2, 0.15); b.add(GEO.sph, '#ecdcbf', 0, -0.03, 0.08, 0.11, 0.14, 0.09); for (const s of [-1, 1]) { b.add(GEO.sph, '#ffffff', s * 0.065, 0.08, 0.125, 0.055, 0.055, 0.03); b.add(GEO.lo, '#222222', s * 0.065, 0.08, 0.15, 0.025); b.add(GEO.cone, '#a58a6a', s * 0.1, 0.2, 0, 0.04, 0.1, 0.04); b.add(GEO.sph, '#8d7355', s * 0.17, -0.02, 0, 0.04, 0.15, 0.1) } b.add(GEO.cone, '#f5a623', 0, 0.03, 0.16, 0.025, 0.05, 0.025, Math.PI / 2) }
      else { b.add(GEO.sph, '#6fd3a8', 0, 0, 0, 0.16, 0.15, 0.22); b.add(GEO.sph, '#e2f9cf', 0, -0.04, 0.05, 0.11, 0.1, 0.16); b.add(GEO.sph, '#6fd3a8', 0, 0.15, 0.22, 0.12); b.add(GEO.sph, '#6fd3a8', 0, 0.12, 0.33, 0.07, 0.06, 0.08); for (const s of [-1, 1]) { b.add(GEO.cone, '#fff3c4', s * 0.05, 0.28, 0.18, 0.025, 0.09, 0.025); b.add(GEO.lo, '#222222', s * 0.06, 0.19, 0.31, 0.02); b.add(GEO.cone, '#3fae7e', s * 0.24, 0.12, -0.02, 0.16, 0.3, 0.02, 0, 0, -s * 1.2) } b.add(GEO.cone, '#6fd3a8', 0, 0.02, -0.3, 0.06, 0.26, 0.06, -Math.PI / 2 - 0.3) }
      petGeo[id] = b.geo() }
    const m = new THREE.Mesh(petGeo[id], VC); m.castShadow = true; m.userData.id = id; m.userData.fly = id === 'bee' || id === 'owl' || id === 'dragon'; return m
  }

  /* ---------- crops ---------- */
  const cropCache = {}; const LF = '#3f9e3a', LF2 = '#5cbf48';
  const starGeo = (() => { const s = new THREE.Shape(); for (let k = 0; k < 10; k++) { const rad = k % 2 ? 0.42 : 1, an = -Math.PI / 2 + k * Math.PI / 5; k ? s.lineTo(Math.cos(an) * rad, Math.sin(an) * rad) : s.moveTo(Math.cos(an) * rad, Math.sin(an) * rad) } const g = new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false }); g.translate(0, 0, -0.2); return g })();
  function cropGeo(cr, st, gold) {
    const key = cr.id + st + (gold ? 'g' : ''); if (cropCache[key]) return cropCache[key];
    const b = new B(), c = gold ? '#ffd23f' : cr.c === 'rainbow' ? '#ff6fae' : cr.c, r = mul(cr.i * 31 + st * 7 + 3), ripe = st === 3;
    const leafAt = (x, y, z, l, w, ry, tilt, color) => b.add(GEO.lo, color || (r() < 0.5 ? LF : LF2), x, y, z, l, 0.018, w, 0, ry, tilt, 0.3);
    if (st === 0) { b.add(GEO.sph, '#6e4a2c', 0, 0.02, 0, 0.2, 0.07, 0.2); b.add(GEO.lo, '#f3e2b3', -0.05, 0.08, 0.02, 0.03, 0.02, 0.025); b.add(GEO.lo, '#f3e2b3', 0.06, 0.075, -0.03, 0.03, 0.02, 0.025) }
    else if (st === 1) { b.add(GEO.cyl6, LF, 0, 0.1, 0, 0.012, 0.2, 0.012); leafAt(-0.07, 0.2, 0, 0.09, 0.045, 0, 0.5, LF2); leafAt(0.07, 0.21, 0, 0.09, 0.045, 0, -0.5, LF2) }
    else {
      switch (cr.sh) {
        case 'root': for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + r(); b.add(GEO.lo, i % 2 ? LF : LF2, Math.cos(a) * 0.07, 0.2, Math.sin(a) * 0.07, 0.04, 0.2, 0.015, Math.sin(a) * 0.45, -a, -Math.cos(a) * 0.45, 0.3) } if (ripe) { b.add(GEO.sph, c, 0, 0.03, 0, 0.13, 0.1, 0.13); b.add(GEO.tor, col(c).multiplyScalar(0.8), 0, 0.07, 0, 0.09, 0.09, 0.05, Math.PI / 2) } break;
        case 'leafy': for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; b.add(GEO.lo, i % 2 ? LF : LF2, Math.cos(a) * 0.17, 0.09, Math.sin(a) * 0.17, 0.16, 0.03, 0.12, 0, -a, 0.45, 0.3) }
          if (ripe) { b.add(GEO.sph, c, 0, 0.17, 0, 0.21, 0.18, 0.21, 0, 0, 0, 0.25); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.4; b.add(GEO.lo, col(c).lerp(col('#ffffff'), 0.18), Math.cos(a) * 0.1, 0.24, Math.sin(a) * 0.1, 0.13, 0.11, 0.1, 0, -a, 0.3) } } else b.add(GEO.lo, LF2, 0, 0.12, 0, 0.12, 0.1, 0.12); break;
        case 'round': case 'berry': b.add(GEO.cyl6, '#4f7a34', 0, 0.12, 0, 0.02, 0.24, 0.02); blob(b, LF, 0, 0.36, 0, 0.23, 2 + cr.i); blob(b, LF2, -0.15, 0.24, 0.06, 0.17, 5 + cr.i); blob(b, LF2, 0.15, 0.25, -0.05, 0.17, 9 + cr.i);
          if (ripe) { const n = cr.sh === 'round' ? 5 : 11, fr = cr.sh === 'round' ? 0.075 : 0.042; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r(), y = 0.2 + r() * 0.26, rad = 0.2 + r() * 0.06; b.add(GEO.sph, c, Math.cos(a) * rad, y, Math.sin(a) * rad, fr, fr * (cr.id === 'eggplant' || cr.id === 'cucumber' || cr.id === 'zucchini' ? 1.9 : 1), fr) } } break;
        case 'stalk': b.add(GEO.cyl6, LF, 0, 0.48, 0, 0.03, 0.96, 0.03); for (let i = 0; i < 5; i++) { const a = i * 2.4, y = 0.25 + i * 0.15; b.add(GEO.lo, i % 2 ? LF : LF2, Math.cos(a) * 0.16, y, Math.sin(a) * 0.16, 0.22, 0.012, 0.045, 0, -a, 0.55, 0.2) }
          if (ripe) { if (cr.c === 'rainbow' && !gold) { const cs = ['#ff5e5e', '#ffa94d', '#ffd84d', '#7fd67a', '#5aa9f0', '#9b6cf0']; for (let i = 0; i < 6; i++) b.add(GEO.sph, cs[i], 0.09, 0.5 + i * 0.045, 0, 0.062 - Math.abs(i - 2.5) * 0.006, 0.035, 0.062 - Math.abs(i - 2.5) * 0.006) } else b.add(GEO.sph, c, 0.09, 0.62, 0, 0.065, 0.16, 0.065, 0, 0, -0.2); b.add(GEO.lo, LF2, 0.12, 0.56, 0.02, 0.03, 0.13, 0.05, 0, 0, -0.35) } break;
        case 'big': for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.3; b.add(GEO.lo, i % 2 ? LF : LF2, Math.cos(a) * 0.3, 0.06, Math.sin(a) * 0.3, 0.14, 0.015, 0.11, 0, -a, 0.15) } b.add(GEO.tor, LF, 0, 0.03, 0, 0.26, 0.26, 0.26, Math.PI / 2);
          if (ripe) { b.add(GEO.sph, c, 0, 0.23, 0, 0.3, 0.24, 0.3, 0, 0, 0, 0.3); if (cr.id === 'pumpkin' || cr.id === 'moonmelon') for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; b.add(GEO.sph, col(c).multiplyScalar(0.86), Math.cos(a) * 0.19, 0.23, Math.sin(a) * 0.19, 0.12, 0.225, 0.12) } if (cr.id === 'watermelon') for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; b.add(GEO.sph, '#1f5f24', Math.cos(a) * 0.205, 0.23, Math.sin(a) * 0.205, 0.1, 0.225, 0.1) } b.add(GEO.cyl6, '#6b4a2a', 0, 0.48, 0, 0.022, 0.08, 0.022) } else b.add(GEO.sph, LF2, 0, 0.1, 0, 0.12, 0.1, 0.12); break;
        case 'tree': b.add(new THREE.CylinderGeometry(0.035, 0.06, 0.62, 6), '#8b5a2b', 0, 0.31, 0); blob(b, LF, -0.19, 0.66, 0, 0.25, 1 + cr.i); blob(b, LF, 0.19, 0.67, 0.03, 0.25, 4 + cr.i); blob(b, LF2, 0, 0.88, 0, 0.3, 7 + cr.i); blob(b, LF2, 0, 0.66, 0.2, 0.22, 11 + cr.i);
          if (ripe) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + r(), y = 0.55 + r() * 0.4; b.add(GEO.sph, c, Math.cos(a) * 0.3, y, Math.sin(a) * 0.27, 0.062, cr.id === 'banana' ? 0.11 : cr.id === 'pear' || cr.id === 'avocado' || cr.id === 'papaya' ? 0.08 : 0.062, 0.062) } break;
        case 'spiky': for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; b.add(GEO.cone, i % 2 ? LF : LF2, Math.cos(a) * 0.12, 0.15, Math.sin(a) * 0.12, 0.035, 0.34, 0.035, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9) }
          if (ripe) { b.add(GEO.sph, c, 0, 0.32, 0, 0.13, 0.18, 0.13, 0, 0, 0, 0.25); for (let i = 0; i < 10; i++) { const a = i * 2.4, y = 0.2 + i * 0.024; b.add(GEO.cone, col(c).multiplyScalar(0.8), Math.cos(a) * 0.12, y + 0.02, Math.sin(a) * 0.12, 0.025, 0.05, 0.025, Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2) } for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.add(GEO.cone, LF2, Math.cos(a) * 0.03, 0.56, Math.sin(a) * 0.03, 0.025, 0.16, 0.025, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4) } } break;
        case 'vine': b.add(GEO.cyl6, '#8b5a2b', 0, 0.42, 0, 0.022, 0.84, 0.022); b.add(GEO.cyl6, '#8b5a2b', 0, 0.72, 0, 0.018, 0.5, 0.018, 0, 0, Math.PI / 2); blob(b, LF, -0.16, 0.66, 0, 0.17, 3 + cr.i); blob(b, LF2, 0.15, 0.56, 0.02, 0.17, 6 + cr.i); blob(b, LF, 0.05, 0.8, 0, 0.15, 12 + cr.i);
          if (ripe) for (const sx of [-0.14, 0.13]) for (let i = 0; i < 8; i++) b.add(GEO.sph, c, sx + ((i * 7) % 3 - 1) * 0.038, 0.5 - Math.floor(i / 3) * 0.058, ((i * 5) % 3 - 1) * 0.03 + 0.08, cr.id === 'kiwi' ? 0.05 : 0.038); break;
        case 'star': b.add(GEO.cyl6, LF, 0, 0.22, 0, 0.018, 0.44, 0.018); leafAt(-0.1, 0.16, 0, 0.13, 0.06, 0, 0.5); leafAt(0.1, 0.2, 0, 0.13, 0.06, 0, -0.5); if (ripe) b.add(starGeo, c, 0, 0.6, 0, 0.19, 0.19, 0.19); break;
        case 'crystal': leafAt(-0.1, 0.1, 0, 0.14, 0.07, 0, 0.3); leafAt(0.1, 0.12, 0, 0.14, 0.07, 0, -0.3); b.add(GEO.cyl6, LF, 0, 0.1, 0, 0.018, 0.2, 0.018); if (ripe) for (const [x, y, z, s] of [[-0.1, 0.3, 0, 0.09], [0.1, 0.38, 0.03, 0.11], [0, 0.22, -0.08, 0.07], [0.02, 0.3, 0.1, 0.06]]) b.add(GEO.oct, c, x, y, z, s, s * 1.9, s, 0.15, r() * 3, 0.1); break;
      }
      if (!ripe) b.xform(0.72, 0.72, 0.72)
    }
    return cropCache[key] = b.geo()
  }
  const sprGeo = (() => { const b = new B(); b.add(GEO.cyl, '#5b6670', 0, 0.03, 0, 0.14, 0.06, 0.14); b.add(GEO.cyl6, '#8a96a2', 0, 0.28, 0, 0.022, 0.5, 0.022); b.add(GEO.sph, '#c4ccd4', 0, 0.54, 0, 0.06); return b.geo() })();
  const sprayMat = new THREE.MeshBasicMaterial({ color: 0xa8e0ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
  const sprayGeo = new THREE.ConeGeometry(1.15, 0.45, 14, 1, true); sprayGeo.translate(0, -0.25, 0);

  /* ---------- plots ---------- */
  const tileGeo = new THREE.BoxGeometry(0.93, 0.06, 0.93), tileMat = new THREE.MeshStandardMaterial({ roughness: 1 }), DRY = col('#94673e'), WET = col('#5a3822');
  const furrowGeo = (() => { const b = new B(); for (const z of [-0.2, 0.12]) b.add(GEO.cyl6, '#ffffff', 0, 0.035, z, 0.035, 0.84, 0.035, 0, 0, Math.PI / 2); return b.geo() })();
  const plotObjs = {};
  function plotBase(slot, w, h) {
    const [px, py] = PLOTS[slot], b = new B(), X0 = px * U, Z0 = py * U, pw = (w * T + PAD * 2) * U, ph = (h * T + PAD * 2) * U;
    b.add(GEO.box, '#b98654', X0 + pw / 2, 0.03, Z0 + ph / 2, pw, 0.08, ph); b.add(GEO.box, '#8a5a30', X0 + pw / 2, 0.02, Z0 + ph / 2, pw + 0.1, 0.07, ph + 0.1);
    const post = (x, z) => { b.add(GEO.cyl6, '#a8723f', x, 0.32, z, 0.05, 0.64, 0.05, 0, 0, 0, 0.3); b.add(GEO.cone, '#8f5e31', x, 0.68, z, 0.06, 0.08, 0.06) };
    const rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0); for (const y of [0.24, 0.5]) b.add(GEO.box, '#c9965f', (x0 + x1) / 2, y, (z0 + z1) / 2, L, 0.06, 0.03, 0, -a, 0) };
    const side = (x0, z0, x1, z1, gate) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 1.15)); for (let i = 0; i <= n; i++) { const t = i / n; post(lerp(x0, x1, t), lerp(z0, z1, t)) }
      if (!gate) return rail(x0, z0, x1, z1); const g0 = Math.floor(n / 2) / n, g1 = (Math.floor(n / 2) + 1) / n; rail(x0, z0, lerp(x0, x1, g0), lerp(z0, z1, g0)); rail(lerp(x0, x1, g1), lerp(z0, z1, g1), x1, z1) };
    side(X0, Z0, X0 + pw, Z0); side(X0 + pw, Z0, X0 + pw, Z0 + ph); side(X0, Z0 + ph, X0 + pw, Z0 + ph, true); side(X0, Z0, X0, Z0 + ph);
    return b.mesh()
  }
  function syncPlot(p) {
    let o = plotObjs[p.slot];
    if (!o || o.w !== p.w || o.h !== p.h) { if (o) { scene.remove(o.g); o.base.geometry.dispose() }
      const g = new THREE.Group(), base = plotBase(p.slot, p.w, p.h); g.add(base);
      const tiles = new THREE.InstancedMesh(tileGeo, tileMat, p.w * p.h), fur = new THREE.InstancedMesh(furrowGeo, tileMat, p.w * p.h); tiles.receiveShadow = true; fur.receiveShadow = true;
      const [px, py] = PLOTS[p.slot]; let n = 0; for (let r = 0; r < p.h; r++) for (let k = 0; k < p.w; k++) { _m.makeTranslation((px + PAD + k * T + T / 2) * U, 0.065, (py + PAD + r * T + T / 2) * U); tiles.setMatrixAt(n, _m); fur.setMatrixAt(n, _m); tiles.setColorAt(n, DRY); fur.setColorAt(n, DRY); n++ }
      g.add(tiles); g.add(fur); scene.add(g); o = plotObjs[p.slot] = { g, base, tiles, fur, w: p.w, h: p.h, items: [], sig: [], wetSig: '' } }
    o.used = true; const [px, py] = PLOTS[p.slot]; let ws = '';
    for (let r = 0; r < p.h; r++) for (let k = 0; k < p.w; k++) ws += p.wet && p.wet[r * PW + k] ? '1' : '0';
    if (ws !== o.wetSig) { o.wetSig = ws; const c = new THREE.Color(); for (let i = 0; i < ws.length; i++) { c.copy(ws[i] === '1' ? WET : DRY); o.tiles.setColorAt(i, c); o.fur.setColorAt(i, c.multiplyScalar(0.82)) } o.tiles.instanceColor.needsUpdate = true; o.fur.instanceColor.needsUpdate = true }
    for (let i = 0; i < PW * PH; i++) { const t = p.tiles[i], k = i % PW, r = Math.floor(i / PW), ok = t && k < p.w && r < p.h, sig = !ok ? '' : t.spr ? 'S' : t.c + ':' + t.st + ':' + (t.g ? 1 : 0);
      if (sig === o.sig[i]) continue; o.sig[i] = sig; if (o.items[i]) { o.g.remove(o.items[i]); o.items[i] = null } if (!sig) continue;
      let m; if (t.spr) { m = new THREE.Mesh(sprGeo, VC); const sp = new THREE.Mesh(sprayGeo, sprayMat); sp.position.y = 0.55; sp.userData.spray = true; m.add(sp); sprays.push(sp) }
      else { const cr = CR[t.c]; if (!cr) continue; m = new THREE.Mesh(cropGeo(cr, t.st, t.g), t.g && t.st === 3 ? VCgold : (cr.rare && t.st === 3 ? VCglow : VC)); m.rotation.y = hash2(i, p.slot) * 6.283; m.userData.pop = 1 }
      m.castShadow = true; m.receiveShadow = true; m.position.set((px + PAD + k * T + T / 2) * U, 0.09, (py + PAD + r * T + T / 2) * U); o.g.add(m); o.items[i] = m }
  }
  let sprays = [];
  const freeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 });
  const freeObjs = PLOTS.map(([px, py]) => { const b = new B(), w = (5 * T + PAD * 2) * U, h = (4 * T + PAD * 2) * U, x = px * U, z = py * U;
    for (let i = 0; i < 12; i++) { const t = (i + 0.25) / 12; b.add(GEO.box, '#fff', x + w * t, 0.03, z, w / 24, 0.02, 0.05); b.add(GEO.box, '#fff', x + w * t, 0.03, z + h, w / 24, 0.02, 0.05) }
    for (let i = 0; i < 9; i++) { const t = (i + 0.25) / 9; b.add(GEO.box, '#fff', x, 0.03, z + h * t, 0.05, 0.02, h / 18); b.add(GEO.box, '#fff', x + w, 0.03, z + h * t, 0.05, 0.02, h / 18) }
    const m = new THREE.Mesh(b.geo(), freeMat); m.visible = false; scene.add(m); return m });
  const hoverMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.38, depthWrite: false })); hoverMesh.rotation.x = -Math.PI / 2; hoverMesh.visible = false; scene.add(hoverMesh);

  /* ---------- stalls ---------- */
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff1c0, emissive: 0xffc860, emissiveIntensity: 0, roughness: 0.5 });
  const lamps = [], stallBoxes = [], npcs = [];
  function signTex(text, bg) { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 512, 112); x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 6; x.strokeRect(8, 8, 496, 96);
    x.fillStyle = '#fff7e6'; x.font = '600 64px Fredoka, "Trebuchet MS", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 60); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
  const signs = [];
  for (const s of STALLS) {
    const g = new THREE.Group(); g.position.set(s.x * U, 0, s.y * U - 0.62); scene.add(g); const b = new B(), wood = '#a8723f', wood2 = '#c9965f', dark = '#7a5230';
    if (s.id === 'tasks') {
      for (const x of [-1.55, 1.55]) b.add(GEO.box, dark, x, 1.35, 0, 0.2, 2.7, 0.2, 0, 0, 0, 0.3);
      b.add(GEO.box, wood, 0, 1.75, 0, 3.7, 1.9, 0.12); b.add(GEO.box, '#d8ab74', 0, 1.75, 0.05, 3.4, 1.6, 0.06);
      for (let i = 0; i < 3; i++) { const px = -1.05 + i * 1.05, py = 1.8 - (i % 2) * 0.15; b.add(GEO.box, '#fffaf0', px, py, 0.1, 0.78, 0.98, 0.02, 0, 0, (i - 1) * 0.05); for (let l = 0; l < 4; l++) b.add(GEO.box, '#c9b8a0', px - (l % 2) * 0.07, py + 0.2 - l * 0.16, 0.115, 0.52 - (l % 2) * 0.14, 0.04, 0.01); b.add(GEO.lo, '#ff5e5e', px, py + 0.42, 0.13, 0.05) }
      b.add(GEO.box, dark, 0, 2.95, 0, 2.5, 0.12, 0.5, 0.3)
    } else {
      for (const x of [-2.35, 2.35]) { b.add(GEO.box, dark, x, 1.45, -0.55, 0.17, 2.9, 0.17, 0, 0, 0, 0.3); b.add(GEO.box, dark, x, 1.25, 0.55, 0.17, 2.5, 0.17, 0, 0, 0, 0.3) }
      b.add(GEO.box, wood, 0, 0.47, 0.2, 4.9, 0.94, 0.85, 0, 0, 0, 0.25); b.add(GEO.box, wood2, 0, 0.98, 0.2, 5.1, 0.09, 1.05); for (let i = 0; i < 9; i++) b.add(GEO.box, '#96622f', -2.2 + i * 0.55, 0.47, 0.63, 0.03, 0.9, 0.02);
      b.add(GEO.box, dark, 0, 2.52, 0.55, 4.9, 0.12, 0.12); b.add(GEO.box, dark, 0, 2.9, -0.55, 4.9, 0.12, 0.12);
      const tilt = Math.atan2(0.5, 1.75); for (let i = 0; i < 8; i++) { const cc = i % 2 ? '#fff7e6' : s.c, x = -2.31 + i * 0.66; b.add(GEO.box, cc, x, 2.82, 0.2, 0.66, 0.05, 1.95, tilt); b.add(GEO.sph, cc, x, 2.5, 1.13, 0.33, 0.2, 0.03) }
      if (s.id === 'seeds') for (let i = 0; i < 6; i++) { const cr = CROPS[[0, 5, 14, 15, 18, 22][i]], x = -1.9 + i * 0.75; b.add(GEO.box, '#f6e7c8', x, 1.26, 0.35, 0.36, 0.48, 0.07, -0.25); b.add(GEO.box, cr.c, x, 1.43, 0.31, 0.36, 0.13, 0.08, -0.25); b.add(GEO.sph, cr.c, x, 1.22, 0.4, 0.08, 0.08, 0.02) }
      if (s.id === 'sell') for (let i = 0; i < 3; i++) { const x = -1.45 + i * 1.45; b.add(GEO.box, '#8b5a2b', x, 1.17, 0.3, 1.0, 0.3, 0.6); b.add(GEO.box, '#6f4520', x, 1.3, 0.3, 0.9, 0.06, 0.5); const r = mul(i + 5); for (let k = 0; k < 9; k++) b.add(GEO.sph, ['#e8402f', '#f28c1c', '#ffd84d'][i], x - 0.34 + (k % 4) * 0.22 + r() * 0.04, 1.4 + (k > 5 ? 0.13 : 0), 0.14 + Math.floor(k / 4) % 2 * 0.24, 0.12) }
      if (s.id === 'tools') { b.add(GEO.cyl, '#4f9be8', -1.5, 1.24, 0.3, 0.2, 0.42, 0.2); b.add(GEO.cyl6, '#4f9be8', -1.15, 1.32, 0.3, 0.035, 0.5, 0.035, 0, 0, -0.9); b.add(GEO.tor, '#4f9be8', -1.72, 1.3, 0.3, 0.15, 0.15, 0.15); b.add(GEO.sph, '#4f9be8', -0.92, 1.48, 0.3, 0.07, 0.04, 0.07);
        b.add(GEO.cyl6, '#a0703c', 0, 1.6, 0.25, 0.03, 1.1, 0.03, 0, 0, 0.25); b.add(GEO.box, '#b8c2cc', 0.17, 1.12, 0.25, 0.26, 0.3, 0.03, 0, 0, 0.25); b.put(sprGeo, 1.5, 1.03, 0.3, 1.2);
        b.add(GEO.box, '#e8453c', 0.75, 1.18, 0.35, 0.16, 0.32, 0.2); b.add(GEO.box, '#e8453c', 0.75, 1.08, 0.45, 0.16, 0.12, 0.34) }
      if (s.id === 'pets') { b.put(petMesh('bunny').geometry, -1.4, 1.02, 0.3, 1.2); b.put(petMesh('hedgehog').geometry, 1.3, 1.02, 0.3, 1.2, -0.5); b.put(petMesh('bee').geometry, 0.5, 1.75, 0.35, 1.1); b.add(GEO.box, '#c98f5e', 0, 1.08, 0.2, 0.6, 0.14, 0.4); b.add(GEO.sph, '#ffb3cf', 0, 1.18, 0.2, 0.22, 0.06, 0.14) }
      b.add(GEO.cyl6, '#3a2a22', 2.0, 2.3, 0.62, 0.012, 0.34, 0.012); b.add(GEO.box, '#3a2a22', 2.0, 2.14, 0.62, 0.16, 0.03, 0.16); b.add(GEO.box, '#3a2a22', 2.0, 1.86, 0.62, 0.16, 0.03, 0.16);
      const lamp = new THREE.Mesh(GEO.sph, lampMat); lamp.scale.set(0.08, 0.11, 0.08); lamp.position.set(2.0, 2.0, 0.62); g.add(lamp);
      if (!mobile) { const pl = new THREE.PointLight(0xffb560, 0, 11, 1.8); pl.position.set(1.6, 2.0, 1.0); g.add(pl); lamps.push(pl) }
      const npc = makeChar(NPC[s.id]); npc.position.set(0, 0, -0.32); g.add(npc); npcs.push(npc)
    }
    g.add(b.mesh());
    const sg = new THREE.Mesh(new THREE.BoxGeometry(s.id === 'tasks' ? 2.3 : 3.3, 0.7, 0.1), [null, null, null, null, new THREE.MeshStandardMaterial({ map: signTex(s.n, '#6b3f1f'), roughness: 0.8 }), null].map(m => m || new THREE.MeshStandardMaterial({ color: 0x6b3f1f, roughness: 0.9 })));
    sg.position.set(0, s.id === 'tasks' ? 3.25 : 3.4, s.id === 'tasks' ? 0.05 : 0.3); sg.castShadow = true; g.add(sg); signs.push({ sg, s });
    stallBoxes.push({ id: s.id, box: new THREE.Box3(new V3(s.x * U - 2.6, 0, s.y * U - 1.4), new V3(s.x * U + 2.6, 3.6, s.y * U + 0.3)) })
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { for (const { sg, s } of signs) { sg.material[4].map.dispose(); sg.material[4].map = signTex(s.n, '#6b3f1f'); sg.material[4].needsUpdate = true } }).catch(() => {});

  /* ---------- treasure ---------- */
  const bagMesh = (() => { const b = new B(); b.add(GEO.sph, '#8e5bd6', 0, 0.24, 0, 0.26, 0.25, 0.26, 0, 0, 0, 0.3); b.add(GEO.cyl, '#7a48c0', 0, 0.5, 0, 0.09, 0.14, 0.09); b.add(GEO.sph, '#7a48c0', 0, 0.6, 0, 0.14, 0.06, 0.14); b.add(GEO.tor, '#ffd23f', 0, 0.46, 0, 0.11, 0.11, 0.2, Math.PI / 2); const m = b.mesh(); m.visible = false; scene.add(m); return m })();
  const giftMesh = (() => { const b = new B(); b.add(GEO.box, '#ff5e7a', 0, 0.21, 0, 0.5, 0.4, 0.5); b.add(GEO.box, '#ffd84d', 0, 0.21, 0, 0.11, 0.41, 0.51); b.add(GEO.box, '#ffd84d', 0, 0.21, 0, 0.51, 0.41, 0.11); for (const s of [-1, 1]) b.add(GEO.sph, '#ffd84d', s * 0.1, 0.47, 0, 0.11, 0.07, 0.06, 0, 0, s * 0.5); const m = b.mesh(); m.visible = false; scene.add(m); return m })();
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,240,170,.55)'); g.addColorStop(1, 'rgba(255,240,170,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })();
  const mkGlow = (color) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.visible = false; scene.add(s); return s };
  const bagGlow = mkGlow(0xc9a0ff), giftGlow = mkGlow(0xffe27a);
  // fishing
  const bobber = (() => { const b = new B(); b.add(GEO.sph, '#ff4040', 0, 0.03, 0, 0.07); b.add(GEO.hemi, '#ffffff', 0, 0.035, 0, 0.072); b.add(GEO.cyl6, '#333333', 0, 0.13, 0, 0.008, 0.1, 0.008); const m = b.mesh(); m.castShadow = false; m.visible = false; scene.add(m); return m })();
  const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(33), 3));
  const fishLine = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })); fishLine.frustumCulled = false; fishLine.visible = false; scene.add(fishLine);

  /* ---------- clouds, rain, fireflies ---------- */
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.94 });
  const clouds = []; { const r = mul(606); for (let i = 0; i < 14; i++) { const b = new B(), n = 4 + Math.floor(r() * 4); for (let k = 0; k < n; k++) b.add(GEO.sph, '#ffffff', (k - n / 2) * 2.2 + r() * 1.2, r() * 0.9, (r() - 0.5) * 3, 2 + r() * 1.6, 1.1 + r() * 0.8, 1.8 + r() * 1.4);
      const m = new THREE.Mesh(b.geo(), cloudMat); m.position.set(-120 + r() * 300, 24 + r() * 16, -80 + r() * 220); m.userData.v = 0.5 + r() * 0.8; m.scale.setScalar(1.2 + r() * 1.5); scene.add(m); clouds.push(m) } }
  const RN = mobile ? 500 : 1100, rainPos = new Float32Array(RN * 6), rainSeed = []; for (let i = 0; i < RN; i++) rainSeed.push([Math.random() * 34 - 17, Math.random() * 20, Math.random() * 34 - 17, 0.7 + Math.random() * 0.6]);
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xcfe2ff, transparent: true, opacity: 0.55 })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RN * 3), 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, map: glowTex, transparent: true, depthWrite: false, opacity: 0.95 })); snow.frustumCulled = false; snow.visible = false; scene.add(snow);
  const FN = 46, flyGeo = new THREE.BufferGeometry(); flyGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FN * 3), 3)); const flySeed = []; for (let i = 0; i < FN; i++) flySeed.push([Math.random() * 6.3, Math.random() * 6.3, 4 + Math.random() * 14, Math.random() * 6.3]);
  const flies = new THREE.Points(flyGeo, new THREE.PointsMaterial({ color: 0xfff27a, size: 0.22, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); flies.frustumCulled = false; flies.visible = false; scene.add(flies);

  /* ---------- dynamic actors ---------- */
  const actors = new Map(); // id -> {g, look, pets:[]}
  function actor(id, look) { let a = actors.get(id); const sig = JSON.stringify(look || {}); if (!a || a.sig !== sig) { const old = a; const g = makeChar(look); if (old) { g.position.copy(old.g.position); g.userData.a = old.g.userData.a; g.rotation.y = old.g.rotation.y; scene.remove(old.g) } scene.add(g); a = { g, sig, pets: old ? old.pets : [] }; actors.set(id, a) } a.used = true; return a }
  function syncPets(a, ids, x, z, tm, facing) { ids = ids || []; const sig = ids.join(); if (a.petSig !== sig) { for (const p of a.pets) scene.remove(p); a.pets = ids.map(petMesh); for (const p of a.pets) scene.add(p); a.petSig = sig }
    a.pets.forEach((p, k) => { const an = tm * 0.8 + k * 2.1, tx = x + Math.cos(an) * 0.85, tz = z + 0.25 + Math.sin(an) * 0.45, fly = p.userData.fly; const ox = p.position.x, oz = p.position.z;
      p.position.set(tx, fly ? 0.75 + Math.sin(tm * 4 + k) * 0.08 : Math.abs(Math.sin(tm * 7 + k)) * 0.06, tz); const dx = tx - ox, dz = tz - oz; if (dx * dx + dz * dz > 1e-7) p.rotation.y = Math.atan2(dx, dz) }) }

  /* ---------- season ---------- */
  let curSeason = -1;
  function setSeason(si) { curSeason = si; paintGround(si); tintGrass(si); tintFlowers(si); tintTrees(si); outerMat.color.set(SEASONS[si].g); if (si === 3) outerMat.color.lerp(col('#f4fbff'), 0.5); waterU.uIce.value = si === 3 ? 1 : 0; pondDeco.lil.visible = si !== 3;
    grass.count = si === 3 ? Math.floor(grass.userData.n * 0.45) : Math.floor(grass.userData.n * qGrass) }

  /* ---------- camera ---------- */
  const camT = new V3(CX, 1, CZ), camPos = new V3(); let camInit = false;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function setRay(cx, cy) { ndc.set(cx / VW * 2 - 1, -(cy / VH) * 2 + 1); ray.setFromCamera(ndc, camera) }
  function pick(cx, cy) { setRay(cx, cy); const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -0.02) return null; const t = -o.y / d.y; if (t > 400) return null; return [(o.x + d.x * t) / U, (o.z + d.z * t) / U] }
  function pickStall(cx, cy) { setRay(cx, cy); let best = null, bd = 1e9; const hit = new V3(); for (const s of stallBoxes) if (ray.ray.intersectBox(s.box, hit)) { const d = hit.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = s.id } } return best }
  const pv_ = new V3();
  function project(x, y, h) { pv_.set(x * U, (h || 0) * U, y * U).project(camera); return [(pv_.x * 0.5 + 0.5) * VW, (-pv_.y * 0.5 + 0.5) * VH, pv_.z > -1 && pv_.z < 1] }
  function resize(w, h) { VW = w; VH = h; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 56 : 46; camera.updateProjectionMatrix() }

  /* ---------- quality ---------- */
  let qStep = 0, qAcc = 0, qN = 0, qGrass = 1, qHold = 0;
  function quality(dt) { qAcc += dt; qN++; if (qAcc < 2.5) return; const avg = qAcc / qN; qAcc = 0; qN = 0; if (qHold-- > 0) return;
    if (avg > 0.036 && qStep < 5) { qStep++; qHold = 1;
      if (qStep === 1) pr = Math.max(1, pr * 0.8); else if (qStep === 2) { qGrass = 0.55; grass.count = Math.floor(grass.userData.n * qGrass) } else if (qStep === 3) pr = Math.max(0.8, pr * 0.8); else if (qStep === 4) { renderer.shadowMap.enabled = false; sun.castShadow = false; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true) }) } else { qGrass = 0.25; grass.count = Math.floor(grass.userData.n * qGrass); pr = Math.max(0.7, pr * 0.85) }
      renderer.setPixelRatio(pr); renderer.setSize(VW, VH, false) } }

  /* ---------- frame ---------- */
  const cTop = new THREE.Color(), cHor = new THREE.Color(), cTmp = new THREE.Color(), sunDir = new V3();
  const SKY = { dayT: col('#3a86dc'), dayH: col('#cfe6fb'), duskT: col('#3b4f96'), duskH: col('#ffb07a'), nightT: col('#070c22'), nightH: col('#1b2a55'), gray: col('#8f9aa8') };
  function render(st) {
    const dt = st.dt, tm = st.tm; timeU.value = tm; if (st.si !== curSeason) setSeason(st.si); quality(dt);
    // ---- time of day ----
    const h = st.hour, day = sstep(5.2, 7.4, h) * (1 - sstep(18.2, 20.8, h)), dusk = Math.max(0, 1 - Math.abs(h - 19) / 2.2, 1 - Math.abs(h - 6.2) / 1.6), night = 1 - day;
    const ang = (h >= 6 && h < 18.6) ? (h - 6) / 12.6 * Math.PI : ((h >= 18.6 ? h - 18.6 : h + 5.4) / 11.4) * Math.PI;
    sunDir.set(Math.cos(ang) * 0.85, Math.max(0.16, Math.sin(ang)), 0.42).normalize();
    const wxGray = st.wx === 'rain' ? 0.75 : st.wx === 'cloud' ? 0.4 : 0;
    cTop.copy(SKY.nightT).lerp(SKY.dayT, day).lerp(SKY.duskT, dusk * 0.6 * (1 - night * 0.5)); cHor.copy(SKY.nightH).lerp(SKY.dayH, day).lerp(SKY.duskH, dusk * 0.8);
    cTmp.copy(SKY.gray).multiplyScalar(0.25 + day * 0.75); cTop.lerp(cTmp, wxGray); cHor.lerp(cTmp, wxGray * 0.85);
    skyU.top.value.copy(cTop); skyU.hor.value.copy(cHor); skyU.sunDir.value.copy(sunDir); skyU.night.value = night * (1 - wxGray); skyU.sunCol.value.set(day > 0.5 ? '#fff3d0' : '#cdd8ff').multiplyScalar((day > 0.5 ? 1 : 0.5) * (1 - wxGray));
    scene.fog.color.copy(cHor); scene.fog.near = st.wx === 'rain' ? 22 : 38; scene.fog.far = st.wx === 'rain' ? 120 : 190;
    sun.color.set(day > 0.5 ? '#fff4e0' : '#9db4ff'); if (dusk > 0 && day > 0.05) sun.color.lerp(cTmp.set('#ff9a55'), Math.min(0.7, dusk * 0.7));
    sun.intensity = lerp(0.55, 2.9, day) * (1 - wxGray * 0.6); hemi.intensity = lerp(0.6, 1.05, day) * (1 - wxGray * 0.15); hemi.color.copy(cHor).lerp(cTmp.set('#ffffff'), 0.3); hemi.groundColor.set(SEASONS[st.si].g3).multiplyScalar(0.6 + day * 0.4);
    renderer.toneMappingExposure = lerp(0.95, 1.08, day);
    lampMat.emissiveIntensity = night * 2.6; for (const l of lamps) l.intensity = night * 14;
    waterU.uSky.value.copy(cHor).lerp(cTop, 0.5); waterU.uLight.value = lerp(0.38, 1, day) * (1 - wxGray * 0.3); waterU.uSun.value.copy(sunDir);
    cloudMat.color.setScalar(1).lerp(SKY.gray, wxGray).multiplyScalar(lerp(0.32, 1, day)); if (dusk > 0 && day > 0.05) cloudMat.color.lerp(cTmp.set('#ffb48a'), dusk * 0.45);
    const nC = st.wx === 'sun' ? 5 : st.wx === 'cloud' ? 10 : 14; clouds.forEach((c, i) => { c.visible = i < nC; c.position.x += c.userData.v * dt * 0.9; if (c.position.x > CX + 190) c.position.x = CX - 190 });
    // ---- plots ----
    for (const k in plotObjs) plotObjs[k].used = false; const usedSlots = new Set();
    for (const p of st.plots) { usedSlots.add(p.slot); syncPlot(p) }
    for (const k in plotObjs) if (!plotObjs[k].used) { scene.remove(plotObjs[k].g); plotObjs[k].base.geometry.dispose(); delete plotObjs[k] }
    freeObjs.forEach((m, i) => m.visible = !usedSlots.has(i));
    sprays = sprays.filter(s => s.parent && s.parent.parent); for (const s of sprays) { s.rotation.y = tm * 3; const k = 0.85 + Math.sin(tm * 5) * 0.15; s.scale.set(k, 1, k) }
    for (const k in plotObjs) for (const m of plotObjs[k].items) if (m && m.userData.pop) { m.userData.pop = Math.max(0, m.userData.pop - dt * 4); const e = 1 - m.userData.pop, s = e < 1 ? 0.6 + 0.4 * e + Math.sin(e * Math.PI) * 0.18 : 1; m.scale.setScalar(s); if (e >= 1) m.userData.pop = 0 }
    if (st.hover) { const [px, py] = PLOTS[st.hover.slot], i = st.hover.i; hoverMesh.visible = true; hoverMesh.position.set((px + PAD + (i % PW) * T + T / 2) * U, 0.125, (py + PAD + Math.floor(i / PW) * T + T / 2) * U); hoverMesh.material.opacity = 0.28 + Math.sin(tm * 5) * 0.1 } else hoverMesh.visible = false;
    // ---- actors ----
    for (const a of actors.values()) a.used = false;
    let tx = CX, tz = CZ;
    if (st.me) { const a = actor('me', st.me.look); a.g.position.set(st.me.x * U, 0, st.me.y * U); animChar(a.g, st.me.ph, st.me.mv, dt, st.me.a, !!st.fish); syncPets(a, st.me.pets, st.me.x * U, st.me.y * U, tm); tx = st.me.x * U; tz = st.me.y * U }
    for (const o of st.others) { const a = actor('o' + o.id, o.look), ox = a.g.position.x, oz = a.g.position.z; a.g.position.set(o.x * U, 0, o.y * U); const dx = o.x * U - ox, dz = o.y * U - oz; if (o.mv && dx * dx + dz * dz > 1e-6) a.head_ = Math.atan2(dx, dz); else if (a.head_ == null) a.head_ = DIRA[o.d | 0] || 0; animChar(a.g, o.ph, o.mv, dt, a.head_, false); syncPets(a, o.pets, o.x * U, o.y * U, tm) }
    for (const [id, a] of actors) if (!a.used) { scene.remove(a.g); for (const p of a.pets) scene.remove(p); actors.delete(id) }
    npcs.forEach((n, i) => animChar(n, tm * 2 + i, false, dt, null, false));
    // ---- treasure & fishing ----
    const put = (mesh, glow, o, hgt) => { mesh.visible = glow.visible = !!o; if (!o) return; mesh.position.set(o.x * U, 0.02 + Math.abs(Math.sin(tm * 2.2)) * 0.08, o.y * U); mesh.rotation.y = Math.sin(tm * 1.4) * 0.3; glow.position.set(o.x * U, hgt, o.y * U); const s = 1.1 + Math.sin(tm * 4) * 0.35; glow.scale.set(s, s, s) };
    put(bagMesh, bagGlow, st.bag, 0.5); put(giftMesh, giftGlow, st.gift, 0.45);
    if (st.fish && st.me) { const bx = st.fish.x * U, bz = st.fish.y * U, bite = st.fish.st === 'bite'; bobber.visible = fishLine.visible = true; bobber.position.set(bx, 0.03 + (bite ? Math.sin(tm * 26) * 0.045 - 0.03 : Math.sin(tm * 2.2) * 0.012), bz);
      const a = actors.get('me'), hd = a ? a.g.userData.a : 0, sx = st.me.x * U + Math.sin(hd) * 1.1 + Math.cos(hd) * 0.25, sz = st.me.y * U + Math.cos(hd) * 1.1 - Math.sin(hd) * 0.25, sy = 1.62, pa = lineGeo.attributes.position;
      for (let i = 0; i <= 10; i++) { const t = i / 10; pa.setXYZ(i, lerp(sx, bx, t), lerp(sy, bobber.position.y + 0.1, t) - Math.sin(t * Math.PI) * 0.35, lerp(sz, bz, t)) } pa.needsUpdate = true;
      if (bite) { if (waterU.uBite.value.w < 0.5) waterU.uBite.value.set(bx, bz, tm, 1) } else waterU.uBite.value.w = 0 }
    else { bobber.visible = fishLine.visible = false; waterU.uBite.value.w = 0 }
    // ---- camera ----
    let yaw = st.yaw, pitch = st.pitch, dist = clamp(11.5 / st.zoom, 3.2, 46), ty = 1.05;
    if (!st.me) { yaw = tm * 0.05; pitch = 0.42; dist = 30; tx = CX + Math.sin(tm * 0.07) * 9; tz = CZ - 4; ty = 1.5 }
    if (!camInit) { camT.set(tx, ty, tz); camInit = true } else { const k = 1 - Math.pow(0.0015, dt); camT.x += (tx - camT.x) * k; camT.y += (ty - camT.y) * k; camT.z += (tz - camT.z) * k }
    camPos.set(camT.x + Math.sin(yaw) * Math.cos(pitch) * dist, camT.y + Math.sin(pitch) * dist, camT.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    const minY = hillY(camPos.x, camPos.z) + 0.6; if (camPos.y < minY) camPos.y = minY;
    camera.position.copy(camPos); camera.lookAt(camT); sky.position.copy(camPos);
    sun.target.position.set(Math.round(camT.x), 0, Math.round(camT.z)); sun.position.copy(sun.target.position).addScaledVector(sunDir, 55);
    // ---- weather particles ----
    const snowing = st.wx === 'rain' && st.si === 3; rain.visible = st.wx === 'rain' && !snowing; snow.visible = snowing;
    if (rain.visible) { for (let i = 0; i < RN; i++) { const s = rainSeed[i]; s[1] -= dt * 19 * s[3]; if (s[1] < 0) { s[1] = 20; s[0] = Math.random() * 34 - 17; s[2] = Math.random() * 34 - 17 } const x = camT.x + s[0], z = camT.z + s[2]; rainPos[i * 6] = x; rainPos[i * 6 + 1] = s[1]; rainPos[i * 6 + 2] = z; rainPos[i * 6 + 3] = x + 0.06; rainPos[i * 6 + 4] = s[1] + 0.5; rainPos[i * 6 + 5] = z } rainGeo.attributes.position.needsUpdate = true }
    if (snowing) { const pa = snowGeo.attributes.position; for (let i = 0; i < RN; i++) { const s = rainSeed[i]; s[1] -= dt * 1.5 * s[3]; if (s[1] < 0) s[1] = 20; pa.setXYZ(i, camT.x + s[0] + Math.sin(tm + i) * 0.4, s[1], camT.z + s[2]) } pa.needsUpdate = true }
    flies.visible = night > 0.6 && st.wx !== 'rain' && st.si !== 3; if (flies.visible) { const pa = flyGeo.attributes.position; for (let i = 0; i < FN; i++) { const s = flySeed[i]; pa.setXYZ(i, camT.x + Math.cos(s[0] + tm * 0.13) * s[2] + Math.sin(tm * 0.7 + s[3]) * 0.6, 0.5 + Math.sin(tm * 0.9 + s[1]) * 0.35 + 0.4, camT.z + Math.sin(s[0] + tm * 0.11) * s[2] * 0.8) } pa.needsUpdate = true; flies.material.opacity = 0.55 + Math.sin(tm * 3) * 0.3 }
    renderer.render(scene, camera)
  }

  /* ---------- character preview (make-your-gardener screen) ---------- */
  let pv = null;
  function preview(look, t) {
    try {
      if (!pv) { const c = document.createElement('canvas'); c.width = 440; c.height = 560; const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true }); r.toneMapping = THREE.ACESFilmicToneMapping; r.setSize(440, 560, false);
        const s = new THREE.Scene(); s.add(new THREE.HemisphereLight(0xffffff, 0x8aa06a, 1.5)); const d = new THREE.DirectionalLight(0xfff2dd, 2.4); d.position.set(2, 4, 3); s.add(d);
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.1, 32), new THREE.MeshStandardMaterial({ color: 0x79cb58, roughness: 1 })); disc.position.y = -0.05; s.add(disc);
        const cam = new THREE.PerspectiveCamera(30, 440 / 560, 0.1, 50); cam.position.set(0, 1.25, 4.6); cam.lookAt(0, 0.82, 0); pv = { c, r, s, cam, g: null, sig: '' } }
      const sig = JSON.stringify(look); if (sig !== pv.sig) { if (pv.g) pv.s.remove(pv.g); pv.g = makeChar(look); pv.s.add(pv.g); pv.sig = sig }
      pv.g.rotation.y = Math.sin(t * 0.8) * 0.9; animChar(pv.g, t * 3, false, 0.016, null, false); pv.r.render(pv.s, pv.cam); return pv.c
    } catch (e) { return null }
  }

  resize(innerWidth, innerHeight);
  return { render, pick, pickStall, project, resize, preview, three: THREE, scene, camera, renderer }
}
