window.initLumina = function (embedParent) {
      'use strict';
      const EMBED = !!embedParent;

      if (typeof THREE === 'undefined') {
        document.getElementById(EMBED ? 'lumina-error-banner' : 'error-banner').style.display = 'flex';
        return;
      }

      const container = document.getElementById(EMBED ? 'lumina-canvas-container' : 'canvas-container');
      let width = container.clientWidth || window.innerWidth;
      let height = container.clientHeight || window.innerHeight;

      // Scene setup
      let scene;
      if (EMBED) { scene = new THREE.Group(); embedParent.add(scene); } else { scene = new THREE.Scene(); }
      scene.background = new THREE.Color(0xf9fbff);
      scene.fog = new THREE.Fog(0xf9fbff, 12, 26);

      // Camera — pulled back so full fox ears + ground wisps fit cleanly
      const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
      const defaultCamState = {
        theta: 0,
        phi: Math.PI * 0.48,
        radius: 7.35,
        targetY: 1.72
      };
      const camState = { ...defaultCamState };
      let targetCamState = { ...defaultCamState };

      function updateCameraFromState(state) {
        const x = state.radius * Math.sin(state.phi) * Math.sin(state.theta);
        const y = state.targetY + state.radius * Math.cos(state.phi);
        const z = state.radius * Math.sin(state.phi) * Math.cos(state.theta);
        camera.position.set(x, y, z);
        camera.lookAt(0, state.targetY, 0);
      }
      updateCameraFromState(camState);

      // Renderer
      let renderer = null;
      if (!EMBED) {
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      } catch (e) {
        document.getElementById(EMBED ? 'lumina-error-banner' : 'error-banner').style.display = 'flex';
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);
      }

      // Balanced studio lighting (prevents clipping white cloak into background)
      const ambientLight = new THREE.AmbientLight(0xdce6f2, 0.62);
      if (!EMBED) scene.add(ambientLight);

      const hemiLight = new THREE.HemisphereLight(0xf1f5f9, 0x64748b, 0.35);
      hemiLight.position.set(0, 6, 0);
      if (!EMBED) scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xffffff, 0.56);
      keyLight.position.set(2.8, 5.4, 4.5);
      keyLight.castShadow = !EMBED;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 16;
      keyLight.shadow.camera.left = -3.4;
      keyLight.shadow.camera.right = 3.4;
      keyLight.shadow.camera.top = 4.6;
      keyLight.shadow.camera.bottom = -1.5;
      keyLight.shadow.bias = -0.0005;
      if (!EMBED) scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.42);
      rimLight.position.set(-3.2, 3.0, -3.5);
      if (!EMBED) scene.add(rimLight);

      const underGlow = new THREE.PointLight(0x38bdf8, 0.35, 5.0);
      underGlow.position.set(0, 0.6, 0.4);
      if (!EMBED) scene.add(underGlow);

      // Track materials for wireframe toggle
      const wireframeMaterials = [];
      function registerMat(mat) {
        wireframeMaterials.push(mat);
        return mat;
      }

      // Subtle anime outline material so white cloak pops cleanly on white bg
      const outlineMat = new THREE.MeshBasicMaterial({
        color: 0x334155,
        side: THREE.BackSide
      });

      function addOutline(mesh, scaleFactor) {
        const s = scaleFactor || 1.028;
        const out = new THREE.Mesh(mesh.geometry, outlineMat);
        out.scale.multiplyScalar(s);
        mesh.add(out);
        return out;
      }

      // Procedural Canvas Textures
      function createCloakTexture() {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext('2d');

        // Soft cool-white anime fabric gradient
        const g = ctx.createLinearGradient(0, 0, 0, 512);
        g.addColorStop(0, '#eef3fb');
        g.addColorStop(0.55, '#e2e9f5');
        g.addColorStop(1, '#cfd9ea');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 512, 512);

        // Vertical soft cel-shaded fold bands
        for (let i = 0; i < 6; i++) {
          const x = i * (512 / 6);
          const fg = ctx.createLinearGradient(x, 0, x + 512 / 6, 0);
          fg.addColorStop(0, 'rgba(148, 163, 196, 0)');
          fg.addColorStop(0.5, 'rgba(118, 138, 178, 0.24)');
          fg.addColorStop(1, 'rgba(148, 163, 196, 0)');
          ctx.fillStyle = fg;
          ctx.fillRect(x, 0, 512 / 6, 512);
        }

        // Subtle dark frayed hem edge
        ctx.fillStyle = '#263245';
        ctx.fillRect(0, 502, 512, 10);

        return new THREE.CanvasTexture(c);
      }

      function createFaceTexture(closed) {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext('2d');

        ctx.fillStyle = '#eef3fa';
        ctx.fillRect(0, 0, 512, 512);

        // Soft cool blush
        const drawBlush = (cx, cy) => {
          const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 52);
          g.addColorStop(0, 'rgba(165, 196, 232, 0.55)');
          g.addColorStop(1, 'rgba(165, 196, 232, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 52, 26, 0, 0, Math.PI * 2);
          ctx.fill();
        };
        drawBlush(150, 344);
        drawBlush(362, 344);

        const drawEye = (cx, cy, isLeft) => {
          ctx.save();
          if (closed) {
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 10;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - 46, cy + 6);
            ctx.quadraticCurveTo(cx, cy + 20, cx + 46, cy + 6);
            ctx.stroke();
            ctx.restore();
            return;
          }

          // Sclera
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(cx, cy, 46, 30, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.beginPath();
          ctx.ellipse(cx, cy, 46, 30, 0, 0, Math.PI * 2);
          ctx.clip();

          // Iris
          const ig = ctx.createLinearGradient(cx, cy - 30, cx, cy + 32);
          ig.addColorStop(0, '#2a4a7a');
          ig.addColorStop(0.45, '#5b9bd5');
          ig.addColorStop(1, '#bce6ff');
          ctx.fillStyle = ig;
          ctx.beginPath();
          ctx.ellipse(cx, cy + 2, 30, 30, 0, 0, Math.PI * 2);
          ctx.fill();

          // Pupil
          ctx.fillStyle = '#1b3152';
          ctx.beginPath();
          ctx.ellipse(cx, cy + 1, 11, 14, 0, 0, Math.PI * 2);
          ctx.fill();

          // Highlights
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(cx - 11, cy - 10, 8, 6, -0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(cx + 13, cy + 10, 3.8, 0, Math.PI * 2);
          ctx.fill();

          // Upper lid shadow
          const lg = ctx.createLinearGradient(cx, cy - 32, cx, cy + 6);
          lg.addColorStop(0, 'rgba(15, 23, 42, 0.4)');
          lg.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx.fillStyle = lg;
          ctx.fillRect(cx - 54, cy - 34, 108, 42);
          ctx.restore();

          // Upper lash line
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 10;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx - 50, cy - 2);
          ctx.quadraticCurveTo(cx, cy - 28, cx + 50, cy - 2);
          ctx.stroke();

          // Outer flick
          ctx.lineWidth = 6;
          ctx.beginPath();
          if (isLeft) {
            ctx.moveTo(cx - 48, cy - 2);
            ctx.lineTo(cx - 58, cy - 9);
          } else {
            ctx.moveTo(cx + 48, cy - 2);
            ctx.lineTo(cx + 58, cy - 9);
          }
          ctx.stroke();

          // Lower subtle lash
          ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(cx - 30, cy + 27);
          ctx.quadraticCurveTo(cx, cy + 32, cx + 30, cy + 27);
          ctx.stroke();

          ctx.restore();
        };

        drawEye(172, 294, true);
        drawEye(340, 294, false);

        // Eyebrows
        ctx.strokeStyle = 'rgba(71, 118, 168, 0.72)';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(142, 244);
        ctx.quadraticCurveTo(172, 236, 202, 242);
        ctx.moveTo(310, 242);
        ctx.quadraticCurveTo(340, 236, 370, 244);
        ctx.stroke();

        // Calm mouth
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(244, 384);
        ctx.quadraticCurveTo(256, 388, 268, 384);
        ctx.stroke();

        return new THREE.CanvasTexture(c);
      }

      function createLegTexture() {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 512;
        const ctx = c.getContext('2d');

        ctx.fillStyle = '#0c111a';
        ctx.fillRect(0, 0, 256, 512);

        for (let i = 0; i < 9; i++) {
          const x = 16 + i * 28;
          const h = 155 + (i % 3) * 60;
          const g = ctx.createLinearGradient(x, 512, x, 512 - h);
          g.addColorStop(0, 'rgba(56, 189, 248, 0.92)');
          g.addColorStop(0.45, 'rgba(29, 107, 179, 0.58)');
          g.addColorStop(1, 'rgba(12, 17, 26, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(x - 16, 512);
          ctx.bezierCurveTo(x - 26, 430, x + 20, 380, x, 512 - h);
          ctx.bezierCurveTo(x + 24, 410, x + 10, 455, x + 18, 512);
          ctx.closePath();
          ctx.fill();
        }
        return new THREE.CanvasTexture(c);
      }

      function createShadowDiscTexture() {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
        g.addColorStop(0, 'rgba(30, 41, 59, 0.36)');
        g.addColorStop(0.5, 'rgba(100, 116, 139, 0.14)');
        g.addColorStop(1, 'rgba(148, 163, 184, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);
        return new THREE.CanvasTexture(c);
      }

      const cloakTex = createCloakTexture();
      const faceOpenTex = createFaceTexture(false);
      const faceClosedTex = createFaceTexture(true);
      const legTex = createLegTexture();
      const shadowTex = createShadowDiscTexture();

      // Materials
      const cloakOuterMat = registerMat(new THREE.MeshStandardMaterial({
        map: cloakTex,
        color: 0xffffff,
        roughness: 0.85,
        metalness: 0.01,
        side: THREE.FrontSide
      }));

      const cloakDoubleMat = registerMat(new THREE.MeshStandardMaterial({
        color: 0xe3eaf5,
        roughness: 0.82,
        metalness: 0.01,
        side: THREE.DoubleSide
      }));

      const cloakInnerMat = registerMat(new THREE.MeshStandardMaterial({
        color: 0x0d1b30,
        emissive: 0x08203a,
        emissiveIntensity: 0.5,
        roughness: 0.88,
        side: THREE.BackSide
      }));

      const cloakInnerAccentMat = registerMat(new THREE.MeshStandardMaterial({
        color: 0x1d4b7a,
        emissive: 0x0c345c,
        emissiveIntensity: 0.45,
        roughness: 0.72,
        side: THREE.DoubleSide
      }));

      const earOuterMat = registerMat(new THREE.MeshStandardMaterial({
        color: 0xe2eaf5,
        roughness: 0.78,
        metalness: 0.02
      }));

      const earDarkMat = registerMat(new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.88
      }));

      const earBlueFurMat = registerMat(new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.6,
        roughness: 0.62
      }));

      const hairMat = registerMat(new THREE.MeshStandardMaterial({
        color: 0x8cc6f2,
        roughness: 0.62,
        metalness: 0.03,
        side: THREE.DoubleSide
      }));

      const hairDarkMat = registerMat(new THREE.MeshStandardMaterial({
        color: 0x6ea9dc,
        roughness: 0.66,
        side: THREE.DoubleSide
      }));

      const skinMat = registerMat(new THREE.MeshStandardMaterial({
        color: 0xeef3fa,
        roughness: 0.78,
        metalness: 0.0
      }));

      const faceFrontMat = registerMat(new THREE.MeshBasicMaterial({
        map: faceOpenTex
      }));

      const blackBodyMat = registerMat(new THREE.MeshStandardMaterial({
        color: 0x0c111a,
        roughness: 0.86,
        metalness: 0.04
      }));

      const legMat = registerMat(new THREE.MeshStandardMaterial({
        map: legTex,
        emissive: 0x0ea5e9,
        emissiveMap: legTex,
        emissiveIntensity: 0.42,
        roughness: 0.82
      }));

      const ribbonMat = registerMat(new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.68,
        side: THREE.DoubleSide
      }));

      const wispBodyMat = registerMat(new THREE.MeshStandardMaterial({
        color: 0x111824,
        roughness: 0.88,
        metalness: 0.04
      }));

      const wispEyeMat = registerMat(new THREE.MeshBasicMaterial({
        color: 0x7dd3fc
      }));

      const mistSpiritMat = registerMat(new THREE.MeshStandardMaterial({
        color: 0x8ea4c0,
        roughness: 0.92,
        transparent: true,
        opacity: 0.74
      }));

      const mistEyeMat = registerMat(new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.92
      }));

      const bubbleRingMat = registerMat(new THREE.MeshBasicMaterial({
        color: 0x64748b,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide
      }));

      // Ground shadow disc
      const groundShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(4.0, 4.0),
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false
        })
      );
      groundShadow.rotation.x = -Math.PI / 2;
      groundShadow.position.y = 0.005;
      scene.add(groundShadow);

      // Character Root Group
      const characterGroup = new THREE.Group();
      scene.add(characterGroup);

      // Scalloped Bell Cloak
      function createCloakGeometry(innerOffset) {
        const radialSegs = 64;
        const heightSegs = 24;
        const geo = new THREE.BufferGeometry();
        const positions = [];
        const indices = [];
        const uvs = [];

        const topY = 1.98;
        const botY = 0.84;

        for (let h = 0; h <= heightSegs; h++) {
          const v = h / heightSegs;
          for (let r = 0; r <= radialSegs; r++) {
            const u = r / radialSegs;
            const angle = u * Math.PI * 2;

            let radius = 0.25 + Math.pow(v, 0.88) * 0.59 + innerOffset;
            const foldFreq1 = Math.sin(angle * 5 - 0.4) * 0.048 * Math.pow(v, 1.2);
            const foldFreq2 = Math.cos(angle * 9 + 0.8) * 0.024 * Math.pow(v, 1.5);
            const sideFlare = Math.pow(Math.sin(angle), 2) * 0.075 * v;
            radius += foldFreq1 + foldFreq2 + sideFlare;

            const hemWave = (
              Math.sin(angle * 6) * 0.048 +
              Math.cos(angle * 11 + 1.2) * 0.025 +
              Math.sin(angle * 3 - 0.5) * 0.032
            ) * Math.pow(v, 3.0);

            const y = THREE.MathUtils.lerp(topY, botY, v) + hemWave;
            const x = Math.sin(angle) * radius;
            const z = Math.cos(angle) * radius * 0.84;

            positions.push(x, y, z);
            uvs.push(u, 1 - v);
          }
        }

        const stride = radialSegs + 1;
        for (let h = 0; h < heightSegs; h++) {
          for (let r = 0; r < radialSegs; r++) {
            const a = h * stride + r;
            const b = a + 1;
            const c = a + stride;
            const d = c + 1;
            indices.push(a, c, b);
            indices.push(b, c, d);
          }
        }

        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
      }

      // Unified upper-body pivot at waist (y=0.96) so cloak, collar, neck, arms & head stay seamlessly connected
      const upperBodyPivot = new THREE.Group();
      upperBodyPivot.position.set(0, 0.96, 0);
      characterGroup.add(upperBodyPivot);

      const cloakGroup = new THREE.Group();
      cloakGroup.position.set(0, -0.96, 0);
      upperBodyPivot.add(cloakGroup);

      const cloakOuter = new THREE.Mesh(createCloakGeometry(0), cloakOuterMat);
      cloakOuter.castShadow = true;
      cloakOuter.receiveShadow = true;
      cloakGroup.add(cloakOuter);

      // Subtle silhouette edge on cloak
      const cloakEdge = new THREE.Mesh(createCloakGeometry(0.014), outlineMat);
      cloakGroup.add(cloakEdge);

      const cloakInner = new THREE.Mesh(createCloakGeometry(-0.012), cloakInnerMat);
      cloakGroup.add(cloakInner);

      // Decorative jagged blue lining shards inside hem
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2;
        const shardGeo = new THREE.ConeGeometry(0.115 + (i % 3) * 0.025, 0.36, 4);
        const shard = new THREE.Mesh(shardGeo, i % 2 === 0 ? cloakInnerAccentMat : blackBodyMat);
        const rad = 0.44 + (i % 2) * 0.06;
        shard.position.set(Math.sin(ang) * rad, 0.90, Math.cos(ang) * rad * 0.78);
        shard.rotation.z = -Math.sin(ang) * 0.24;
        shard.rotation.x = Math.cos(ang) * 0.2 + Math.PI;
        cloakGroup.add(shard);
      }

      // Shoulder collar wrap
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.082, 16, 40), cloakDoubleMat);
      collar.rotation.x = Math.PI / 2;
      collar.scale.set(1.08, 0.95, 0.72);
      collar.position.y = 1.98;
      collar.castShadow = true;
      addOutline(collar, 1.032);
      cloakGroup.add(collar);

      // Solid dark neck spanning cleanly from inside collar up into base of head
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, 0.34, 20), blackBodyMat);
      neck.position.set(0, 2.09, 0.02);
      cloakGroup.add(neck);

      // Black Ribbon Bow
      const ribbonGroup = new THREE.Group();
      ribbonGroup.position.set(0, 1.95, 0.34);
      cloakGroup.add(ribbonGroup);

      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 12), ribbonMat);
      ribbonGroup.add(knot);

      [-1, 1].forEach((dir) => {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.019, 10, 20), ribbonMat);
        loop.position.set(dir * 0.076, 0.01, -0.004);
        loop.scale.set(1.18, 0.56, 0.68);
        loop.rotation.z = dir * 0.22;
        ribbonGroup.add(loop);

        const tailCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(dir * 0.018, -0.01, 0),
          new THREE.Vector3(dir * 0.06, -0.18, 0.06),
          new THREE.Vector3(dir * 0.095, -0.37, 0.125),
          new THREE.Vector3(dir * 0.115, -0.54, 0.17)
        ]);
        const tailGeo = new THREE.TubeGeometry(tailCurve, 18, 0.021, 6, false);
        tailGeo.scale(1.0, 1.0, 0.38);
        const tail = new THREE.Mesh(tailGeo, ribbonMat);
        ribbonGroup.add(tail);
      });

      // Both shadowy hands peeking beneath cloak hem (matches 4-way walk sheet)
      const armPivots = [];
      [-1, 1].forEach((side) => {
        const shoulderPivot = new THREE.Group();
        shoulderPivot.position.set(side * 0.50, 0.50, 0.04);
        upperBodyPivot.add(shoulderPivot);

        const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.56, 12), blackBodyMat);
        armMesh.position.set(side * 0.12, -0.28, 0.02);
        armMesh.rotation.z = side * 0.34;
        shoulderPivot.add(armMesh);

        const palm = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 12), blackBodyMat);
        palm.scale.set(0.95, 1.22, 0.62);
        palm.position.set(side * 0.22, -0.54, 0.03);
        palm.rotation.z = side * 0.24;
        shoulderPivot.add(palm);

        for (let f = 0; f < 4; f++) {
          const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.006, 0.08, 8), blackBodyMat);
          finger.position.set(side * 0.22 + (f - 1.5) * 0.017, -0.60, 0.036);
          finger.rotation.z = side * 0.22 + (f - 1.5) * 0.12;
          finger.rotation.x = 0.16;
          shoulderPivot.add(finger);
        }

        armPivots.push({ side, pivot: shoulderPivot });
      });

      // Articulated Legs & Bare Feet (Hip -> Knee -> Ankle pivots for walk cycle)
      const legsGroup = new THREE.Group();
      characterGroup.add(legsGroup);
      const legJoints = [];

      [-1, 1].forEach((side) => {
        const hipPivot = new THREE.Group();
        hipPivot.position.set(side * 0.16, 0.96, 0);

        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.056, 0.48, 18), blackBodyMat);
        thigh.position.set(0, -0.24, 0);
        thigh.castShadow = true;
        hipPivot.add(thigh);

        const kneePivot = new THREE.Group();
        kneePivot.position.set(0, -0.47, 0);
        hipPivot.add(kneePivot);

        const knee = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 14), blackBodyMat);
        kneePivot.add(knee);

        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.038, 0.44, 18), legMat);
        shin.position.set(0, -0.22, 0);
        shin.castShadow = true;
        kneePivot.add(shin);

        const anklePivot = new THREE.Group();
        anklePivot.position.set(0, -0.435, 0);
        kneePivot.add(anklePivot);

        const ankle = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), blackBodyMat);
        anklePivot.add(ankle);

        const foot = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 14), blackBodyMat);
        foot.scale.set(0.95, 0.62, 1.85);
        foot.position.set(0, -0.025, 0.055);
        foot.castShadow = true;
        anklePivot.add(foot);

        for (let t = 0; t < 4; t++) {
          const toe = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), blackBodyMat);
          toe.position.set((t - 1.5) * 0.017, -0.036, 0.13);
          anklePivot.add(toe);
        }

        legsGroup.add(hipPivot);
        legJoints.push({ side, hip: hipPivot, knee: kneePivot, ankle: anklePivot });
      });

      // Head, Hair & Hood Group attached directly to neck pivot inside upperBodyPivot
      const headPivot = new THREE.Group();
      headPivot.position.set(0, 1.18, 0.03); // world y=2.14 (neck joint)
      upperBodyPivot.add(headPivot);

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.20, 0.01); // world y=2.34 (head center)
      headPivot.add(headGroup);

      // Base head sphere
      const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.29, 32, 32), skinMat);
      headMesh.scale.set(1.03, 0.96, 0.95);
      headGroup.add(headMesh);

      // Front face curved patch — in Three.js SphereGeometry, phi=PI/2 faces directly +Z!
      const faceFrontGeo = new THREE.SphereGeometry(
        0.298, 32, 24,
        Math.PI * 0.5 - Math.PI * 0.28,
        Math.PI * 0.56,
        Math.PI * 0.24,
        Math.PI * 0.52
      );
      const faceFront = new THREE.Mesh(faceFrontGeo, faceFrontMat);
      faceFront.scale.set(1.03, 0.96, 0.96);
      headGroup.add(faceFront);

      // Small ears
      [-1, 1].forEach((side) => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 12), skinMat);
        ear.scale.set(0.55, 1.0, 0.72);
        ear.position.set(side * 0.285, -0.02, -0.01);
        headGroup.add(ear);
      });

      // Light blue hair crown
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.31, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hairMat
      );
      hairCap.position.y = 0.025;
      hairCap.scale.set(1.04, 1.0, 0.98);
      headGroup.add(hairCap);

      // Layered bangs resting just above the eyes
      for (let i = -4; i <= 4; i++) {
        const t = i / 4;
        const bangGeo = new THREE.ConeGeometry(0.066 - Math.abs(t) * 0.012, 0.17 - Math.abs(t) * 0.02, 8);
        bangGeo.scale(1.0, 1.0, 0.34);
        const bang = new THREE.Mesh(bangGeo, i % 2 === 0 ? hairMat : hairDarkMat);
        bang.position.set(t * 0.19, 0.195, 0.268 - Math.abs(t) * 0.055);
        bang.rotation.x = Math.PI + 0.18;
        bang.rotation.y = t * 0.38;
        bang.rotation.z = t * -0.08;
        headGroup.add(bang);
      }

      // Side hair framing locks
      [-1, 1].forEach((side) => {
        const lockCurve1 = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.24, 0.16, 0.13),
          new THREE.Vector3(side * 0.30, -0.06, 0.13),
          new THREE.Vector3(side * 0.27, -0.28, 0.17),
          new THREE.Vector3(side * 0.23, -0.46, 0.21)
        ]);
        const lock1 = new THREE.Mesh(new THREE.TubeGeometry(lockCurve1, 18, 0.044, 8, false), hairMat);
        headGroup.add(lock1);

        const lockCurve2 = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.29, 0.10, 0.02),
          new THREE.Vector3(side * 0.34, -0.14, 0.03),
          new THREE.Vector3(side * 0.31, -0.38, 0.09),
          new THREE.Vector3(side * 0.28, -0.54, 0.14)
        ]);
        const lock2 = new THREE.Mesh(new THREE.TubeGeometry(lockCurve2, 18, 0.034, 8, false), hairDarkMat);
        headGroup.add(lock2);
      });

      // Back hair inside hood
      const backHair = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.34, 0.56, 20, 1, false, Math.PI * 0.65, Math.PI * 0.7),
        hairDarkMat
      );
      backHair.position.set(0, -0.12, -0.05);
      headGroup.add(backHair);

      // Oversized White Hood
      const hoodGroup = new THREE.Group();
      hoodGroup.position.set(0, 0.05, -0.05);
      headGroup.add(hoodGroup);

      // Open side centered on -Z (back of head) so +Z (front face) is completely open!
      const hoodArcStart = Math.PI * 0.5 + Math.PI * 0.36;
      const hoodArcLen = Math.PI * 2 - Math.PI * 0.72;

      const hoodOuter = new THREE.Mesh(
        new THREE.SphereGeometry(0.465, 36, 28, hoodArcStart, hoodArcLen, Math.PI * 0.04, Math.PI * 0.8),
        cloakDoubleMat
      );
      hoodOuter.scale.set(1.06, 1.08, 1.06);
      hoodOuter.castShadow = true;
      addOutline(hoodOuter, 1.028);
      hoodGroup.add(hoodOuter);

      const hoodInner = new THREE.Mesh(
        new THREE.SphereGeometry(0.445, 32, 24, hoodArcStart, hoodArcLen, Math.PI * 0.04, Math.PI * 0.8),
        cloakInnerMat
      );
      hoodInner.scale.set(1.06, 1.08, 1.06);
      hoodGroup.add(hoodInner);

      // Thick framed hood rim arch around face
      const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.435, 0.068, 16, 40, Math.PI * 1.38), cloakDoubleMat);
      hoodRim.position.set(0, -0.02, 0.14);
      hoodRim.rotation.z = -Math.PI * 0.19;
      hoodRim.scale.set(1.02, 1.08, 1.18);
      hoodRim.castShadow = true;
      addOutline(hoodRim, 1.03);
      hoodGroup.add(hoodRim);

      // Tall Pointed Fox Ears on Hood
      [-1, 1].forEach((side) => {
        const earUnit = new THREE.Group();
        earUnit.position.set(side * 0.255, 0.43, 0.07);
        earUnit.rotation.z = side * -0.16;
        earUnit.rotation.x = 0.05;

        const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.188, 0.66, 4), earOuterMat);
        outerEar.scale.set(0.95, 1.0, 0.46);
        outerEar.rotation.y = Math.PI / 4;
        outerEar.position.y = 0.29;
        outerEar.castShadow = true;
        addOutline(outerEar, 1.045);
        earUnit.add(outerEar);

        const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.52, 4), earDarkMat);
        innerEar.scale.set(0.92, 1.0, 0.28);
        innerEar.rotation.y = Math.PI / 4;
        innerEar.position.set(0, 0.25, 0.048);
        earUnit.add(innerEar);

        for (let k = -1; k <= 1; k++) {
          const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.2 + (k === 0 ? 0.05 : 0), 5), earBlueFurMat);
          tuft.position.set(k * 0.052, 0.10 + (k === 0 ? 0.03 : 0), 0.088);
          tuft.rotation.z = k * -0.44;
          tuft.rotation.x = 0.28;
          earUnit.add(tuft);
        }

        hoodGroup.add(earUnit);
      });

      // Spirits / Arwah Group
      const spiritsGroup = new THREE.Group();
      scene.add(spiritsGroup);

      const animatedWisps = [];

      // Helper for tapered flame-like wisp tail
      function createTaperedFlameTail(scale) {
        const segs = 18;
        const radial = 10;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.08 * scale, -0.01 * scale),
          new THREE.Vector3(0.09 * scale, 0.26 * scale, -0.02 * scale),
          new THREE.Vector3(-0.08 * scale, 0.48 * scale, 0.01 * scale),
          new THREE.Vector3(0.03 * scale, 0.68 * scale, 0)
        ]);
        const geo = new THREE.BufferGeometry();
        const positions = [];
        const indices = [];

        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const pt = curve.getPoint(t);
          const radius = (1 - Math.pow(t, 0.78)) * 0.155 * scale + 0.004 * scale;
          for (let j = 0; j <= radial; j++) {
            const ang = (j / radial) * Math.PI * 2;
            positions.push(
              pt.x + Math.cos(ang) * radius,
              pt.y,
              pt.z + Math.sin(ang) * radius * 0.85
            );
          }
        }
        const stride = radial + 1;
        for (let i = 0; i < segs; i++) {
          for (let j = 0; j < radial; j++) {
            const a = i * stride + j;
            const b = a + 1;
            const c = a + stride;
            const d = c + 1;
            indices.push(a, c, b);
            indices.push(b, c, d);
          }
        }
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
      }

      function createBlackWisp(x, y, z, scale, phase, hasGroundTail) {
        const g = new THREE.Group();
        g.position.set(x, y, z);

        const body = new THREE.Mesh(new THREE.SphereGeometry(0.21 * scale, 22, 20), wispBodyMat);
        body.scale.set(0.95, 1.08, 0.88);
        body.castShadow = true;
        g.add(body);

        // Glowing blue vertical oval eyes
        const eyeGeo = new THREE.SphereGeometry(0.044 * scale, 12, 12);
        [-1, 1].forEach((side) => {
          const eye = new THREE.Mesh(eyeGeo, wispEyeMat);
          eye.scale.set(0.68, 1.48, 0.45);
          eye.position.set(side * 0.072 * scale, -0.02 * scale, 0.178 * scale);
          g.add(eye);
        });

        // Smooth tapered flame tail
        const tail = new THREE.Mesh(createTaperedFlameTail(scale), wispBodyMat);
        g.add(tail);

        // Secondary curling wisp ember
        const drop = new THREE.Mesh(new THREE.SphereGeometry(0.042 * scale, 10, 10), wispBodyMat);
        drop.position.set(-0.22 * scale, 0.18 * scale, 0);
        g.add(drop);

        if (hasGroundTail) {
          const base = new THREE.Mesh(new THREE.ConeGeometry(0.21 * scale, 0.30 * scale, 14), wispBodyMat);
          base.rotation.x = Math.PI;
          base.position.set(0, -0.20 * scale, -0.02 * scale);
          g.add(base);
        }

        spiritsGroup.add(g);
        animatedWisps.push({ group: g, baseY: y, baseX: x, phase, amp: 0.07, speed: 1.55 });
      }

      createBlackWisp(-1.32, 2.52, -0.26, 0.96, 0.0, false);
      createBlackWisp(-1.46, 1.44, 0.12, 0.74, 1.4, false);
      createBlackWisp(1.28, 1.72, -0.18, 1.04, 2.7, false);
      createBlackWisp(-0.88, 0.36, 0.38, 0.98, 0.8, true);
      createBlackWisp(0.95, 0.40, 0.34, 1.0, 3.6, true);
      createBlackWisp(0.18, 2.15, -1.25, 0.62, 4.5, false);

      // Soft Blue-Grey Misty Round Spirits near ground
      function createMistSpirit(x, y, z, scale, phase) {
        const g = new THREE.Group();
        g.position.set(x, y, z);

        const body = new THREE.Mesh(new THREE.SphereGeometry(0.24 * scale, 18, 16), mistSpiritMat);
        body.scale.set(1.0, 1.08, 0.85);
        g.add(body);

        [-1, 1].forEach((side) => {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028 * scale, 8, 8), mistEyeMat);
          eye.scale.set(0.65, 1.9, 0.4);
          eye.position.set(side * 0.068 * scale, 0.02 * scale, 0.20 * scale);
          g.add(eye);
        });

        spiritsGroup.add(g);
        animatedWisps.push({ group: g, baseY: y, baseX: x, phase, amp: 0.04, speed: 1.1 });
      }

      createMistSpirit(-1.58, 0.34, -0.45, 1.1, 0.5);
      createMistSpirit(-1.22, 0.86, -0.68, 0.64, 1.9);
      createMistSpirit(-1.02, 0.56, -0.52, 0.68, 3.1);
      createMistSpirit(1.58, 0.66, -0.55, 1.16, 2.2);
      createMistSpirit(1.18, 0.26, -0.35, 0.72, 4.0);
      createMistSpirit(-0.48, 0.24, -0.78, 0.58, 1.2);
      createMistSpirit(0.46, 0.28, -0.85, 0.66, 2.8);

      // Soft ground mist puffs
      [
        [-1.34, 0.14, -0.25, 0.34],
        [-0.95, 0.10, -0.10, 0.26],
        [1.18, 0.16, -0.25, 0.38],
        [1.52, 0.22, -0.38, 0.30],
        [0.72, 0.09, -0.42, 0.25],
        [-0.62, 0.08, -0.55, 0.22]
      ].forEach(([x, y, z, r]) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mistSpiritMat);
        puff.scale.set(1.3, 0.72, 1.0);
        puff.position.set(x, y, z);
        spiritsGroup.add(puff);
      });

      // Outline floating bubbles near head
      [
        [-0.78, 2.58, 0.08, 0.088],
        [-0.70, 2.44, 0.10, 0.042],
        [-0.61, 2.34, 0.11, 0.022],
        [0.66, 2.52, 0.08, 0.048],
        [0.76, 2.64, 0.05, 0.032],
        [0.84, 2.74, 0.03, 0.019]
      ].forEach(([x, y, z, r], i) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.009, 8, 24), bubbleRingMat);
        ring.position.set(x, y, z);
        spiritsGroup.add(ring);
        animatedWisps.push({ group: ring, baseY: y, baseX: x, phase: i * 0.9, amp: 0.035, speed: 1.8 });
      });

      // Interactive Controls State
      let animMode = 'walk'; // 'idle' | 'float' | 'walk'
      let walkSpeed = 1.0;
      let autoRotate = false;
      let showSpirits = true;
      let isWireframe = false;

      // Custom Smooth Orbit Controls
      let isDragging = false;
      let prevX = 0;
      let prevY = 0;
      let initialPinchDist = null;
      let initialPinchRadius = defaultCamState.radius;

      container.addEventListener('pointerdown', (e) => {
        isDragging = true;
        prevX = e.clientX;
        prevY = e.clientY;
        container.setPointerCapture(e.pointerId);
      });

      container.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        prevX = e.clientX;
        prevY = e.clientY;
        targetCamState.theta -= dx * 0.0075;
        targetCamState.phi = THREE.MathUtils.clamp(targetCamState.phi - dy * 0.0065, 0.22, Math.PI * 0.62);
      });

      function endDrag(e) {
        isDragging = false;
        if (e && e.pointerId !== undefined) {
          try { container.releasePointerCapture(e.pointerId); } catch (_) {}
        }
      }
      container.addEventListener('pointerup', endDrag);
      container.addEventListener('pointercancel', endDrag);

      container.addEventListener('wheel', (e) => {
        e.preventDefault();
        targetCamState.radius = THREE.MathUtils.clamp(targetCamState.radius + e.deltaY * 0.004, 3.0, 12.5);
      }, { passive: false });

      container.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2) {
          isDragging = false;
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          initialPinchDist = Math.hypot(dx, dy);
          initialPinchRadius = targetCamState.radius;
        }
      }, { passive: true });

      container.addEventListener('touchmove', (e) => {
        if (e.touches.length === 2 && initialPinchDist) {
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const dist = Math.hypot(dx, dy);
          targetCamState.radius = THREE.MathUtils.clamp(initialPinchRadius * (initialPinchDist / dist), 3.0, 12.5);
        }
      }, { passive: true });

      container.addEventListener('touchend', () => {
        initialPinchDist = null;
      }, { passive: true });

      container.addEventListener('dblclick', () => {
        targetCamState = { ...defaultCamState };
      });

      // UI Events
      const panel = document.getElementById('control-panel');
      const togglePanelBtn = document.getElementById('btn-toggle-panel');
      if (window.innerWidth < 520) {
        panel.classList.add('collapsed');
      }
      togglePanelBtn.addEventListener('click', () => {
        panel.classList.toggle('collapsed');
      });

      const bgButtons = document.querySelectorAll('[data-bg]');
      bgButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          bgButtons.forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          const mode = btn.getAttribute('data-bg');
          if (mode === 'white') {
            scene.background.setHex(0xf9fbff);
            scene.fog.color.setHex(0xf9fbff);
            document.body.classList.remove('theme-dark');
            ambientLight.intensity = 0.62;
            keyLight.intensity = 0.56;
            outlineMat.color.setHex(0x334155);
            underGlow.intensity = 0.35;
          } else if (mode === 'mist') {
            scene.background.setHex(0xdce6f2);
            scene.fog.color.setHex(0xdce6f2);
            document.body.classList.remove('theme-dark');
            ambientLight.intensity = 0.68;
            keyLight.intensity = 0.6;
            outlineMat.color.setHex(0x334155);
            underGlow.intensity = 0.5;
          } else {
            scene.background.setHex(0x0b1220);
            scene.fog.color.setHex(0x0b1220);
            document.body.classList.add('theme-dark');
            ambientLight.intensity = 0.45;
            keyLight.intensity = 0.52;
            outlineMat.color.setHex(0x0f172a);
            underGlow.intensity = 1.25;
          }
        });
      });

      document.querySelectorAll('[data-cam]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const preset = btn.getAttribute('data-cam');
          if (preset === 'front' || preset === 'reset') {
            targetCamState = { ...defaultCamState };
          } else if (preset === 'side') {
            targetCamState = { theta: Math.PI / 2, phi: Math.PI * 0.48, radius: 7.35, targetY: 1.72 };
          } else if (preset === 'back') {
            targetCamState = { theta: Math.PI, phi: Math.PI * 0.48, radius: 7.35, targetY: 1.72 };
          }
        });
      });

      function bindSwitch(id, onToggle) {
        const row = document.getElementById(id);
        const sw = row.querySelector('.switch');
        const handler = () => {
          const active = !sw.classList.contains('on');
          sw.classList.toggle('on', active);
          onToggle(active);
        };
        row.addEventListener('click', handler);
        row.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handler();
          }
        });
      }

      bindSwitch('opt-spirits', (on) => {
        showSpirits = on;
        spiritsGroup.visible = on;
      });

      function resetPose() {
        characterGroup.position.y = 0;
        upperBodyPivot.rotation.set(0, 0, 0);
        cloakGroup.rotation.set(0, 0, 0);
        headPivot.rotation.set(0, 0, 0);
        headGroup.rotation.set(0, 0, 0);
        ribbonGroup.rotation.set(0, 0, 0);
        armPivots.forEach((a) => a.pivot.rotation.set(0, 0, 0));
        legJoints.forEach((l) => {
          l.hip.rotation.set(0, 0, 0);
          l.knee.rotation.set(0, 0, 0);
          l.ankle.rotation.set(0, 0, 0);
        });
        faceFrontMat.map = faceOpenTex;
        faceFrontMat.needsUpdate = true;
        animatedWisps.forEach((w) => {
          w.group.position.y = w.baseY;
          w.group.position.x = w.baseX;
        });
      }

      const animButtons = document.querySelectorAll('[data-anim]');
      const speedWrap = document.getElementById('speed-wrap');
      animButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          animButtons.forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          animMode = btn.getAttribute('data-anim');
          speedWrap.style.opacity = animMode === 'walk' ? '1' : '0.45';
          if (animMode === 'idle') {
            resetPose();
          } else {
            legJoints.forEach((l) => {
              l.hip.rotation.set(0, 0, 0);
              l.knee.rotation.set(0, 0, 0);
              l.ankle.rotation.set(0, 0, 0);
            });
            armPivots.forEach((a) => a.pivot.rotation.set(0, 0, 0));
          }
        });
      });

      const walkSlider = document.getElementById('walk-speed');
      const speedVal = document.getElementById('speed-val');
      walkSlider.addEventListener('input', () => {
        walkSpeed = parseFloat(walkSlider.value) || 1.0;
        speedVal.textContent = walkSpeed.toFixed(1) + '×';
      });

      bindSwitch('opt-autorotate', (on) => {
        autoRotate = on;
      });

      bindSwitch('opt-wireframe', (on) => {
        isWireframe = on;
        wireframeMaterials.forEach((m) => {
          m.wireframe = isWireframe;
        });
        outlineMat.visible = !isWireframe;
      });

      if (!EMBED) window.addEventListener('resize', () => {
        width = container.clientWidth || window.innerWidth;
        height = container.clientHeight || window.innerHeight;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
      });

      let lastTime = performance.now();
      let elapsed = 0;
      let isBlinking = false;
      let blinkTimer = 3.2;

      function animate(now) {
        if (!EMBED) requestAnimationFrame(animate);
        if (typeof now !== 'number' || !isFinite(now)) now = performance.now();
        let dt = (now - lastTime) * 0.001;
        if (!(dt > 0)) dt = 0;
        dt = Math.min(dt, 0.05);
        lastTime = now;

        if (autoRotate && !isDragging) {
          targetCamState.theta += dt * 0.42;
        }

        const lerpRate = Math.min(1, dt * 8);
        camState.theta = THREE.MathUtils.lerp(camState.theta, targetCamState.theta, lerpRate);
        camState.phi = THREE.MathUtils.lerp(camState.phi, targetCamState.phi, lerpRate);
        camState.radius = THREE.MathUtils.lerp(camState.radius, targetCamState.radius, lerpRate);
        camState.targetY = THREE.MathUtils.lerp(camState.targetY, targetCamState.targetY, lerpRate);
        if (!EMBED) updateCameraFromState(camState);

        if (animMode !== 'idle') {
          elapsed += dt;

          if (animMode === 'walk') {
            const w = elapsed * 4.4 * walkSpeed;
            // Double-frequency walk bounce (highest at passing pose, lowest at contact)
            characterGroup.position.y = Math.abs(Math.sin(w)) * 0.05;
            // Unified upper body tilt & twist from waist — keeps cloak, collar, neck & head locked together
            upperBodyPivot.rotation.x = 0.035 + Math.cos(w * 2) * 0.015;
            upperBodyPivot.rotation.z = Math.sin(w) * 0.025;
            upperBodyPivot.rotation.y = Math.sin(w) * 0.05;
            // Gentle counter-stabilization around neck joint so head stays upright & smooth
            headPivot.rotation.z = -Math.sin(w) * 0.014;
            headPivot.rotation.x = -0.02 + Math.sin(w * 2) * 0.012;
            headPivot.rotation.y = -Math.sin(w) * 0.025;
            ribbonGroup.rotation.x = 0.10 + Math.abs(Math.sin(w)) * 0.06;
            ribbonGroup.rotation.z = Math.sin(w) * 0.05;

            // Articulated leg stride: hip swing, natural trailing knee bend, heel-toe ankle pitch
            legJoints.forEach((l) => {
              const phase = l.side < 0 ? w : w + Math.PI;
              const stride = Math.sin(phase);
              const lift = Math.max(0, Math.sin(phase - 0.55));
              l.hip.rotation.x = -stride * 0.48;
              l.knee.rotation.x = lift * 0.72 + Math.max(0, -stride) * 0.08;
              l.ankle.rotation.x = stride * 0.22 - lift * 0.28;
            });

            // Arms swing opposite to legs
            armPivots.forEach((a) => {
              const phase = a.side < 0 ? w + Math.PI : w;
              a.pivot.rotation.x = -Math.sin(phase) * 0.36;
              a.pivot.rotation.z = a.side * (0.04 + Math.abs(Math.sin(phase)) * 0.06);
            });

            // Subtle trailing bob for floating wisps
            animatedWisps.forEach((wp) => {
              wp.group.position.y = wp.baseY + Math.sin(elapsed * wp.speed * 1.2 + wp.phase) * wp.amp * 1.15;
              wp.group.position.x = wp.baseX + Math.cos(elapsed * wp.speed * 0.7 + wp.phase) * wp.amp * 0.5;
            });
          } else {
            // Gentle float / idle animation (connected hierarchy)
            characterGroup.position.y = Math.sin(elapsed * 1.45) * 0.025;
            upperBodyPivot.rotation.set(0, 0, Math.sin(elapsed * 1.1) * 0.01);
            headPivot.rotation.set(Math.sin(elapsed * 0.9) * 0.01, 0, Math.sin(elapsed * 0.85 + 0.4) * 0.012);
            ribbonGroup.rotation.set(Math.sin(elapsed * 1.9) * 0.045, 0, 0);
            armPivots.forEach((a) => {
              a.pivot.rotation.x = Math.sin(elapsed * 1.3 + a.side) * 0.04;
              a.pivot.rotation.z = a.side * Math.sin(elapsed * 1.6) * 0.03;
            });
            animatedWisps.forEach((wp) => {
              wp.group.position.y = wp.baseY + Math.sin(elapsed * wp.speed + wp.phase) * wp.amp;
              wp.group.position.x = wp.baseX + Math.cos(elapsed * (wp.speed * 0.65) + wp.phase) * (wp.amp * 0.45);
            });
          }

          // Gentle blink
          blinkTimer -= dt;
          if (!isBlinking && blinkTimer <= 0) {
            isBlinking = true;
            blinkTimer = 0.14;
            faceFrontMat.map = faceClosedTex;
            faceFrontMat.needsUpdate = true;
          } else if (isBlinking && blinkTimer <= 0) {
            isBlinking = false;
            blinkTimer = 3.1 + Math.random() * 2.4;
            faceFrontMat.map = faceOpenTex;
            faceFrontMat.needsUpdate = true;
          }
        }

        if (renderer) renderer.render(scene, camera);
      }

      if (!EMBED) requestAnimationFrame(animate);
      return { root: scene, tick: animate };
    };
