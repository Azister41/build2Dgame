// ============================================================
// EFEK DODGE 3D MURNI (TANPA PNG / SPRITE) UNTUK THREE.JS
// File: dodge-3d.js
// ============================================================
// Cara pakai di js/main.js:
// 1. Panggil const dodgeFx = createDodgeFx3D(playerGroup);
//    (setelah pembuatan playerGroup & playerBodyGroup)
// 2. Di dalam fungsi animate(), panggil:
//    updateDodgeFx3D(dodgeFx, playerBodyGroup, playerState);
// 3. Hapus atau sembunyikan dodgeSprite (sprite 2D lama).
// ============================================================

function createDodgeFx3D(parentGroup) {
  const dodgeFx3D = new THREE.Group();
  dodgeFx3D.visible = false;
  parentGroup.add(dodgeFx3D);

  // 1. Lingkaran sihir merah di bawah kaki (Double Ring + Heksagon Rune)
  const dCircleOuter = new THREE.Mesh(
    new THREE.RingGeometry(1.05, 1.25, 32),
    new THREE.MeshBasicMaterial({
      color: 0xff1e2d,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  dCircleOuter.rotation.x = -Math.PI / 2;
  dCircleOuter.position.y = 0.05;
  dodgeFx3D.add(dCircleOuter);

  const dCircleInner = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.72, 6),
    new THREE.MeshBasicMaterial({
      color: 0xff6677,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  dCircleInner.rotation.x = -Math.PI / 2;
  dCircleInner.position.y = 0.06;
  dodgeFx3D.add(dCircleInner);

  // 2. Pilar cahaya merah menyelubungi tubuh
  const dPillarMat = new THREE.MeshBasicMaterial({
    color: 0xff1122,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const dPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 1.15, 3.3, 24, 1, true),
    dPillarMat
  );
  dPillar.position.y = 1.65;
  dodgeFx3D.add(dPillar);

  // 3. Dua pita orbit energi merah yang memutar tubuh
  const dRibbonMat = new THREE.MeshBasicMaterial({
    color: 0xff4455,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const dRibbon1 = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.04, 8, 48),
    dRibbonMat
  );
  dRibbon1.position.y = 1.0;
  dRibbon1.rotation.set(0.45, 0, 0.35);
  dodgeFx3D.add(dRibbon1);

  const dRibbon2 = new THREE.Mesh(
    new THREE.TorusGeometry(0.85, 0.035, 8, 48),
    dRibbonMat
  );
  dRibbon2.position.y = 1.9;
  dRibbon2.rotation.set(-0.5, 0.4, -0.25);
  dodgeFx3D.add(dRibbon2);

  // 4. Partikel merah (saat tubuh berubah jadi partikel)
  const dPartCount = 90;
  const dPartPos = new Float32Array(dPartCount * 3);
  for (let i = 0; i < dPartCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = 0.2 + Math.random() * 1.0;
    dPartPos[i * 3] = Math.cos(angle) * r;
    dPartPos[i * 3 + 1] = Math.random() * 3.0;
    dPartPos[i * 3 + 2] = Math.sin(angle) * r;
  }
  const dPartGeo = new THREE.BufferGeometry();
  dPartGeo.setAttribute('position', new THREE.BufferAttribute(dPartPos, 3));
  const dPartMat = new THREE.PointsMaterial({
    color: 0xff3344,
    size: 0.16,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const dParticles = new THREE.Points(dPartGeo, dPartMat);
  dodgeFx3D.add(dParticles);

  return {
    group: dodgeFx3D,
    dCircleOuter,
    dCircleInner,
    dPillar,
    dPillarMat,
    dRibbon1,
    dRibbon2,
    dRibbonMat,
    dParticles,
    dPartMat
  };
}

function updateDodgeFx3D(fx, playerBodyGroup, playerState) {
  if (playerState.isDodging) {
    fx.group.visible = true;

    // Sesuaikan nama timer/durasi jika di kodemu berbeda
    const duration = playerState.dodgeDuration || 0.5;
    const timer = playerState.dodgeTime || 0;
    const t = Math.min(1, Math.max(0, timer / duration));

    // Putar semua elemen 3D
    fx.dCircleOuter.rotation.z += 0.12;
    fx.dCircleInner.rotation.z -= 0.18;
    fx.dRibbon1.rotation.y += 0.22;
    fx.dRibbon2.rotation.y -= 0.26;
    fx.dParticles.rotation.y += 0.12;

    if (t < 0.3) {
      // Tahap 1: Lingkaran sihir aktif, karakter mengecil masuk ke cahaya
      const p = t / 0.3;
      playerBodyGroup.visible = true;
      playerBodyGroup.scale.setScalar(1 - p * 0.35);
      fx.dPillarMat.opacity = p * 0.55;
      fx.dPartMat.opacity = p * 0.9;
      fx.dRibbonMat.opacity = p;
    } else if (t < 0.65) {
      // Tahap 2: Menghilang sepenuhnya jadi partikel & pita rune merah
      const p = (t - 0.3) / 0.35;
      const pulse = Math.sin(p * Math.PI);
      playerBodyGroup.visible = false;
      fx.dPillarMat.opacity = 0.55 + pulse * 0.35;
      fx.dPartMat.opacity = 1.0;
      fx.dParticles.scale.setScalar(1 + pulse * 0.4);
      fx.dRibbonMat.opacity = 0.95;
    } else {
      // Tahap 3: Pilar cahaya mereda, karakter muncul kembali normal
      const p = (t - 0.65) / 0.35;
      playerBodyGroup.visible = true;
      playerBodyGroup.scale.setScalar(0.65 + p * 0.35);
      fx.dPillarMat.opacity = (1 - p) * 0.55;
      fx.dPartMat.opacity = (1 - p) * 0.9;
      fx.dRibbonMat.opacity = 1 - p;
    }
  } else {
    fx.group.visible = false;
    playerBodyGroup.visible = true;
    playerBodyGroup.scale.setScalar(1);
  }
}

// Contoh integrasi cepat di dalam js/main.js:
// ------------------------------------------------------------
// // Di bagian setup karakter (setelah playerBodyGroup dibuat):
// const dodgeFx = createDodgeFx3D(playerGroup);
//
// // Di dalam fungsi animate():
// updateDodgeFx3D(dodgeFx, playerBodyGroup, playerState);
// ------------------------------------------------------------
