// ============================================================
// DODGE 3D (TANPA SPRITE) — mengikuti referensi:
// lingkaran rune di kaki -> tubuh mengecil & larut jadi partikel
// merah dengan pusaran rune -> tubuh muncul lagi dari partikel.
// Pemakaian (di main.js):
//   const dodgeFx = createDodgeFx3D(playerGroup);          // setelah buildPlayer()
//   updateDodgeFx3D(dodgeFx, playerBodyGroup, playerState); // tiap frame di animate()
// ============================================================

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
    const r = 200;
    g.save();
    g.translate(256 + Math.cos(a) * r, 256 + Math.sin(a) * r);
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
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function createDodgeFx3D(parentGroup) {
  const group = new THREE.Group();
  group.visible = false;
  parentGroup.add(group);

  const runeTex = makeDodgeRuneTexture();

  // 1. Lingkaran rune di bawah kaki
  const circleMat = new THREE.MeshBasicMaterial({
    map: runeTex, color: 0xff2a3a, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const circle = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), circleMat);
  circle.rotation.x = -Math.PI / 2;
  circle.position.y = 0.05;
  group.add(circle);

  // 2. Pilar cahaya merah
  const pillarMat = new THREE.MeshBasicMaterial({
    color: 0xff1122, transparent: true, opacity: 0, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.2, 3.4, 24, 1, true), pillarMat);
  pillar.position.y = 1.7;
  group.add(pillar);

  // 3. Dua pita rune berputar mengelilingi tubuh
  const ringMat = new THREE.MeshBasicMaterial({
    map: runeTex, color: 0xff4455, transparent: true, opacity: 0, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const rings = [];
  [[1.0, 0.9, 1], [1.5, 1.7, -1]].forEach(([y, r, dir]) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.9, 40, 1, true), ringMat);
    m.position.y = y;
    m.userData.dir = dir;
    group.add(m);
    rings.push(m);
  });

  // 4. Partikel merah yang larut dari tubuh
  const PART = 160;
  const partGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(PART * 3);
  const parts = [];
  for (let i = 0; i < PART; i++) {
    parts.push({
      a: Math.random() * Math.PI * 2,
      r: 0.2 + Math.random() * 0.9,
      h: Math.random() * 2.8,
      s: (Math.random() * 1.5 + 0.5) * (Math.random() < 0.5 ? -1 : 1)
    });
  }
  partGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const partMat = new THREE.PointsMaterial({
    color: 0xff3344, size: 0.12, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const points = new THREE.Points(partGeo, partMat);
  group.add(points);

  return { group, circle, circleMat, pillarMat, ringMat, rings, partMat, partGeo, parts, pos };
}

function updateDodgeFx3D(fx, body, state) {
  if (!state.isDodging) {
    fx.group.visible = false;
    body.visible = true;
    body.scale.setScalar(1);
    fx.partMat.opacity = 0;
    return;
  }

  fx.group.visible = true;
  const dur = state.dodgeDuration || 0.24;
  const t = Math.min(1, Math.max(0, (state.dodgeTime || 0) / dur));
  const time = performance.now() * 0.001;

  // Putar lingkaran dan pita
  fx.circle.rotation.z += 0.08;
  fx.rings.forEach((m) => { m.rotation.y += 0.14 * m.userData.dir; });

  let spread = 0;
  if (t < 0.3) {
    // Fase 1: lingkaran menyala, tubuh mengecil
    const p = t / 0.3;
    body.visible = true;
    body.scale.setScalar(1 - p * 0.45);
    fx.circle.scale.setScalar(0.6 + p * 0.6);
    fx.circleMat.opacity = 0.4 + p * 0.6;
    fx.pillarMat.opacity = p * 0.5;
    fx.ringMat.opacity = p * 0.9;
    fx.partMat.opacity = p * 0.5;
    spread = p * 0.4;
  } else if (t < 0.7) {
    // Fase 2: tubuh larut jadi partikel dan pusaran rune
    const p = (t - 0.3) / 0.4;
    const pulse = Math.sin(p * Math.PI);
    body.visible = false;
    fx.circle.scale.setScalar(1.2 - p * 0.2);
    fx.circleMat.opacity = 1 - p * 0.3;
    fx.pillarMat.opacity = 0.5 + pulse * 0.3;
    fx.ringMat.opacity = 0.95;
    fx.partMat.opacity = 1;
    spread = 0.4 + p * 0.8;
  } else {
    // Fase 3: partikel mengumpul kembali, tubuh muncul lagi
    const p = (t - 0.7) / 0.3;
    body.visible = true;
    body.scale.setScalar(0.55 + p * 0.45);
    fx.circleMat.opacity = (1 - p) * 0.9;
    fx.pillarMat.opacity = (1 - p) * 0.5;
    fx.ringMat.opacity = 1 - p;
    fx.partMat.opacity = (1 - p) * 0.9;
    spread = 1.2 * (1 - p) + 0.05;
  }

  // Gerakkan partikel: berputar dan naik, jarak ditentukan spread
  const arr = fx.pos;
  for (let i = 0; i < fx.parts.length; i++) {
    const q = fx.parts[i];
    const a = q.a + time * q.s;
    const r = q.r * (0.3 + spread);
    arr[i * 3] = Math.cos(a) * r;
    arr[i * 3 + 1] = q.h * (0.4 + spread * 0.6);
    arr[i * 3 + 2] = Math.sin(a) * r;
  }
  fx.partGeo.attributes.position.needsUpdate = true;
}
