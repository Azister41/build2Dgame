// ============================================================
// DODGE 3D -> KUBAH PELINDUNG MERAH (TANPA SPRITE)
// Karakter diam. Urutan (mengikuti sprite referensi):
//  1. halo merah muncul + dua cincin rune berputar di sekeliling tubuh
//  2. cincin mengembang -> rangka kubah (garis lintang/bujur + segel rune)
//  3. kubah terisi, solid-transparan merah
//  4. kubah bertahan (berdenyut pelan, berputar pelan)
//  5. retak -> pecah jadi pecahan yang melayang keluar
//  6. pecahan memudar, halo hilang
// Pemakaian (tetap sama seperti sebelumnya):
//   const dodgeFx = createDodgeFx3D(playerGroup);           // setelah buildPlayer()
//   updateDodgeFx3D(dodgeFx, playerBodyGroup, playerState);  // tiap frame di animate()
// Durasi = playerState.dodgeDuration (disarankan 2.4 detik).
// ============================================================

const DOME_CFG = { rx: 1.5, ry: 1.85, cy: 0.33, thetaMax: Math.PI * 100 / 180, haloY: 1.98 };

function _dClamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function _dRamp(t, a, b) { return _dClamp((t - a) / (b - a), 0, 1); }
function _dEaseOut(p) { return 1 - Math.pow(1 - p, 3); }
function _dEaseBack(p) { const c = 1.70158; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); }

// Tekstur rune lingkaran (dipakai cincin & lingkaran tanah)
function makeDodgeRuneTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 512);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.shadowColor = '#ff2a3a';
  g.shadowBlur = 18;
  g.beginPath(); g.arc(256, 256, 230, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(256, 256, 170, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    g.save();
    g.translate(256 + Math.cos(a) * 200, 256 + Math.sin(a) * 200);
    g.rotate(a + Math.PI / 2);
    g.beginPath();
    const n = 2 + (i % 3);
    for (let k = 0; k < n; k++) {
      const off = ((i * 7 + k * 3) % 5 - 2) * 3;
      g.moveTo(-14, -12 + k * 12);
      g.lineTo(14, -12 + k * 12 + off);
    }
    g.stroke();
    g.restore();
  }
  return new THREE.CanvasTexture(c);
}

// Tekstur kubah: kanal R = garis rangka + segel rune, kanal G = retakan
function makeDomeTexture() {
  const W = 1024, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  const yOfTheta = (deg) => (deg / 180) * H;

  // garis rangka (merah = kanal R)
  g.strokeStyle = 'rgb(255,0,0)';
  g.lineWidth = 3;
  [18, 38, 58, 78, 98].forEach((d) => {
    g.beginPath(); g.moveTo(0, yOfTheta(d)); g.lineTo(W, yOfTheta(d)); g.stroke();
  });
  for (let k = 0; k < 12; k++) {
    const x = (k / 12) * W;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, yOfTheta(104)); g.stroke();
  }

  // segel rune: elips dikoreksi supaya tampak bulat di permukaan kubah
  function seal(u, thetaDeg, rad, strong) {
    const cx = u * W, cy = yOfTheta(thetaDeg);
    const sinT = Math.max(0.35, Math.sin(thetaDeg * Math.PI / 180));
    const squash = (DOME_CFG.ry / (DOME_CFG.rx * sinT));    // tinggi / lebar
    g.lineWidth = strong ? 4 : 3;
    for (const dx of [0, -W, W]) {
      const x0 = cx + dx;
      if (x0 + rad * 2 < 0 || x0 - rad * 2 > W) continue;
      [1, 0.78, 0.5, 0.2].forEach((f) => {
        g.beginPath();
        g.ellipse(x0, cy, rad * f, rad * f * squash, 0, 0, Math.PI * 2);
        g.stroke();
      });
      g.beginPath();                                          // salib + berlian
      g.moveTo(x0 - rad, cy); g.lineTo(x0 + rad, cy);
      g.moveTo(x0, cy - rad * squash); g.lineTo(x0, cy + rad * squash);
      g.stroke();
      for (let i = 0; i < 12; i++) {                          // tanda rune di cincin luar
        const a = (i / 12) * Math.PI * 2;
        const rx = Math.cos(a), ry = Math.sin(a) * squash;
        g.beginPath();
        g.moveTo(x0 + rx * rad * 0.86, cy + ry * rad * 0.86);
        g.lineTo(x0 + rx * rad * 0.98, cy + ry * rad * 0.98);
        g.stroke();
      }
    }
  }
  for (let k = 0; k < 4; k++) seal(k / 4, 74, 62, true);
  for (let k = 0; k < 4; k++) seal(k / 4 + 0.125, 36, 40, false);
  seal(0, 6, 26, false);

  // retakan (hijau = kanal G): retakan bercabang acak, deterministik
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  g.strokeStyle = 'rgb(0,255,0)';
  g.lineWidth = 4;
  function crack(x, y, ang, len, depth) {
    g.beginPath(); g.moveTo(x, y);
    let cx = x, cy = y;
    const steps = 5 + Math.floor(rnd() * 4);
    for (let i = 0; i < steps; i++) {
      ang += (rnd() - 0.5) * 1.0;
      cx += Math.cos(ang) * len / steps * 1.0;
      cy += Math.sin(ang) * len / steps * 0.9;
      g.lineTo(cx, cy);
      if (depth > 0 && rnd() < 0.35) {
        g.stroke();
        crack(cx, cy, ang + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6), len * 0.55, depth - 1);
        g.beginPath(); g.moveTo(cx, cy);
      }
    }
    g.stroke();
  }
  for (let i = 0; i < 16; i++) {
    crack(rnd() * W, yOfTheta(10 + rnd() * 70), Math.PI / 2 + (rnd() - 0.5) * 1.4, 150 + rnd() * 110, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function makeHaloTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  g.shadowColor = '#ff2030'; g.shadowBlur = 14;
  g.strokeStyle = '#ff1a22';
  g.lineWidth = 20; g.beginPath(); g.arc(128, 128, 100, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 62, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 5; g.beginPath(); g.arc(128, 128, 30, 0, Math.PI * 2); g.stroke();
  return new THREE.CanvasTexture(c);
}

const DOME_VERT = `
varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main(){
  vUv = uv;
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const DOME_FRAG = `
uniform sampler2D uTex;
uniform float uFill, uLine, uCrack, uAlpha, uTime;
varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main(){
  vec4 t = texture2D(uTex, vUv);
  float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
  float r = clamp((vUv.y - 0.44) / 0.56, 0.0, 1.0);            // 1 = puncak, 0 = dasar
  float reveal = smoothstep(1.0 - uCrack * 1.15 - 0.12, 1.0 - uCrack * 1.15, r);
  float crack = t.g * reveal;
  float shimmer = 0.85 + 0.15 * sin(uTime * 3.0 + vUv.x * 40.0 + vUv.y * 20.0);
  float body = (0.16 + 0.42 * fres) * uFill * shimmer;
  float lines = t.r * uLine * (0.55 + 0.45 * uFill);
  float a = body + lines * 0.85 + fres * 0.30 * uLine + crack * 1.2;
  vec3 col = mix(vec3(1.0, 0.13, 0.18), vec3(1.0, 0.82, 0.84), clamp(t.r * 0.55 + fres * 0.35 + crack, 0.0, 1.0));
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0) * uAlpha);
}`;

function createDodgeFx3D(parentGroup) {
  const group = new THREE.Group();
  group.visible = false;
  parentGroup.add(group);

  const runeTex = makeDodgeRuneTexture();

  // --- Lingkaran rune di tanah ---
  const groundMat = new THREE.MeshBasicMaterial({
    map: runeTex, color: 0xff2a3a, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 3.3), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.04;
  group.add(ground);

  // --- Dua cincin rune berputar di sekeliling tubuh (fase 1) ---
  const ringMat = new THREE.MeshBasicMaterial({
    map: runeTex, color: 0xff4455, transparent: true, opacity: 0, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const rings = [];
  [[0.75, 2.6, 1, 0.16], [1.25, 3.4, -1, -0.12]].forEach(([y, size, dir, tilt]) => {
    const holder = new THREE.Group();
    holder.position.y = y;
    holder.rotation.x = tilt;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), ringMat);
    m.rotation.x = -Math.PI / 2;
    m.userData.dir = dir;
    holder.add(m);
    group.add(holder);
    rings.push({ holder, mesh: m, size });
  });

  // --- Halo di atas kepala ---
  const haloGroup = new THREE.Group();
  haloGroup.position.y = DOME_CFG.haloY;
  group.add(haloGroup);
  const haloMat = new THREE.MeshBasicMaterial({
    map: makeHaloTexture(), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), haloMat);
  halo.rotation.x = -Math.PI / 2 + 0.22;
  haloGroup.add(halo);
  const dripMat = new THREE.MeshBasicMaterial({ color: 0xff1a22, transparent: true, opacity: 0, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const len = 0.10 + (i % 3) * 0.07;
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, len, 6), dripMat);
    d.position.set(Math.cos(a) * 0.47, -len / 2 - 0.02, Math.sin(a) * 0.47 * 0.9);
    haloGroup.add(d);
  }

  // --- Kubah ---
  const domeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: makeDomeTexture() },
      uFill: { value: 0 }, uLine: { value: 0 }, uCrack: { value: 0 },
      uAlpha: { value: 0 }, uTime: { value: 0 }
    },
    vertexShader: DOME_VERT, fragmentShader: DOME_FRAG,
    transparent: true, side: THREE.DoubleSide, depthWrite: false
  });
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 40, 28, 0, Math.PI * 2, 0, DOME_CFG.thetaMax), domeMat);
  dome.scale.set(DOME_CFG.rx, DOME_CFG.ry, DOME_CFG.rx);
  dome.position.y = DOME_CFG.cy;
  dome.frustumCulled = false;
  group.add(dome);

  // --- Pecahan kubah ---
  const shardMat = new THREE.MeshBasicMaterial({
    color: 0xff4d5a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false
  });
  const shards = [];
  let seed = 31;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 30; i++) {
    const s = 0.16 + rnd() * 0.30;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      -s * (0.4 + rnd() * 0.4), -s * 0.5, 0,
      s * (0.4 + rnd() * 0.5), -s * (0.2 + rnd() * 0.4), 0,
      (rnd() - 0.5) * s * 0.6, s * (0.6 + rnd() * 0.5), 0
    ]), 3));
    const mesh = new THREE.Mesh(geo, shardMat);
    const theta = 0.15 + rnd() * 1.55;
    const phi = rnd() * Math.PI * 2;
    const nx = Math.sin(theta) * Math.cos(phi), ny = Math.cos(theta), nz = Math.sin(theta) * Math.sin(phi);
    const base = new THREE.Vector3(nx * DOME_CFG.rx, DOME_CFG.cy + ny * DOME_CFG.ry, nz * DOME_CFG.rx);
    const normal = new THREE.Vector3(nx, ny * 0.8, nz).normalize();
    mesh.position.copy(base);
    mesh.lookAt(base.clone().add(normal));
    mesh.visible = false;
    group.add(mesh);
    shards.push({
      mesh, base, normal,
      axis: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(),
      spin: (rnd() - 0.5) * 8, dist: 0.9 + rnd() * 1.4, delay: rnd() * 0.25,
      q0: mesh.quaternion.clone()
    });
  }

  // --- Serpihan kecil ---
  const PART = 70;
  const partGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(PART * 3);
  partGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const parts = [];
  for (let i = 0; i < PART; i++) {
    const a = rnd() * Math.PI * 2, e = rnd() * 1.3;
    parts.push({ d: new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e) + 0.1, Math.sin(a) * Math.cos(e)),
                 r: 0.6 + rnd() * 1.0, sp: 0.5 + rnd() });
  }
  const partMat = new THREE.PointsMaterial({
    color: 0xff4455, size: 0.1, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const points = new THREE.Points(partGeo, partMat);
  points.frustumCulled = false;
  group.add(points);

  return {
    group, active: false, ground, groundMat, rings, ringMat, haloGroup, haloMat, dripMat,
    dome, domeMat, shards, shardMat, parts, partGeo, partMat, pos, points
  };
}

const _dTmpQ = new THREE.Quaternion();

function updateDodgeFx3D(fx, body, state) {
  if (!state.isDodging) {
    if (fx.active) {
      fx.active = false;
      fx.group.visible = false;
      fx.shards.forEach((s) => { s.mesh.visible = false; });
      body.visible = true;
    }
    return;
  }

  fx.active = true;
  fx.group.visible = true;
  body.visible = true;                      // karakter tetap terlihat & diam di dalam kubah

  const dur = state.dodgeDuration || 2.4;
  const t = _dClamp((state.dodgeTime || 0) / dur, 0, 1);
  const time = performance.now() * 0.001;

  // --- jadwal fase (pecahan dari durasi) ---
  const haloA = _dRamp(t, 0.0, 0.08) * (1 - _dRamp(t, 0.93, 1.0));
  const ringsA = _dRamp(t, 0.0, 0.07) * (1 - _dRamp(t, 0.22, 0.32));
  const lineA = _dRamp(t, 0.09, 0.22);
  const fillA = _dRamp(t, 0.26, 0.38);
  const growP = _dEaseBack(_dRamp(t, 0.09, 0.30));
  const crackP = _dRamp(t, 0.76, 0.88);
  const shatterP = _dRamp(t, 0.88, 1.0);
  const domeAlpha = _dRamp(t, 0.09, 0.14) * (1 - _dRamp(t, 0.88, 0.92));
  const pulse = 0.5 + 0.5 * Math.sin(time * 5.0);

  // halo
  fx.haloMat.opacity = haloA;
  fx.dripMat.opacity = haloA * 0.9;
  fx.haloGroup.position.y = DOME_CFG.haloY + Math.sin(time * 2.2) * 0.025;
  fx.haloGroup.rotation.y += 0.01;

  // cincin rune berputar (fase 1) -> mengembang lalu hilang
  fx.ringMat.opacity = ringsA * 0.95;
  const ringGrow = 0.7 + 0.6 * _dEaseOut(_dRamp(t, 0.0, 0.3));
  fx.rings.forEach((r) => {
    r.mesh.rotation.z += 0.16 * r.mesh.userData.dir;
    r.holder.scale.setScalar(ringGrow);
    r.holder.position.y = (r.mesh.userData.dir > 0 ? 0.75 : 1.25) + _dRamp(t, 0.1, 0.3) * 0.15;
  });

  // lingkaran di tanah
  fx.groundMat.opacity = _dRamp(t, 0.06, 0.2) * (1 - _dRamp(t, 0.9, 1.0)) * (0.45 + 0.15 * pulse);
  fx.ground.rotation.z += 0.012;

  // kubah
  const U = fx.domeMat.uniforms;
  U.uFill.value = fillA * (0.9 + 0.1 * pulse);
  U.uLine.value = lineA * (1 + _dRamp(t, 0.86, 0.9) * 0.6);
  U.uCrack.value = crackP;
  let alpha = domeAlpha;
  if (crackP > 0 && shatterP < 0.05) alpha *= (Math.sin(time * 70) > 0.6) ? 0.78 : 1;   // berkedip saat retak
  U.uAlpha.value = alpha;
  U.uTime.value = time;
  fx.dome.visible = alpha > 0.003;
  fx.dome.rotation.y += 0.006;
  const sc = 0.55 + 0.45 * growP;
  fx.dome.scale.set(DOME_CFG.rx * sc, DOME_CFG.ry * sc, DOME_CFG.rx * sc);
  fx.dome.position.y = DOME_CFG.cy * sc;

  // pecahan
  if (shatterP > 0) {
    fx.shardMat.opacity = 0.9 * (1 - _dRamp(shatterP, 0.45, 1.0));
    fx.shards.forEach((s) => {
      const p = _dClamp((shatterP - s.delay * 0.4) / (1 - s.delay * 0.4), 0, 1);
      s.mesh.visible = fx.shardMat.opacity > 0.01;
      const e = _dEaseOut(p);
      s.mesh.position.copy(s.base).addScaledVector(s.normal, e * s.dist);
      s.mesh.position.y -= p * p * 0.9;
      _dTmpQ.setFromAxisAngle(s.axis, p * s.spin);
      s.mesh.quaternion.copy(s.q0).premultiply(_dTmpQ);
    });
    fx.partMat.opacity = 0.9 * (1 - shatterP);
    const arr = fx.pos;
    const k = _dEaseOut(shatterP);
    for (let i = 0; i < fx.parts.length; i++) {
      const q = fx.parts[i];
      arr[i * 3] = q.d.x * q.r * k * 1.4;
      arr[i * 3 + 1] = DOME_CFG.cy + 0.8 + q.d.y * q.r * k * 1.4 - shatterP * shatterP * 0.5 * q.sp;
      arr[i * 3 + 2] = q.d.z * q.r * k * 1.4;
    }
    fx.partGeo.attributes.position.needsUpdate = true;
  } else {
    fx.shards.forEach((s) => { s.mesh.visible = false; });
    fx.partMat.opacity = 0;
  }
}
