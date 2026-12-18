window.onload = function () {
            try {
                if (typeof THREE === 'undefined') {
                    window.__showError('Gagal memuat Three.js dari CDN. Pastikan koneksi internet aktif lalu muat ulang halaman.');
                    return;
                }
                initDiorama();
            } catch (err) {
                console.error(err);
                window.__showError('Terjadi kesalahan saat merender 3D: ' + (err && err.message ? err.message : String(err)));
            }
        };

        /*
         * Rumput: "Free Pack - Stylized Grass" oleh PolyOne Studio
         * https://sketchfab.com/3d-models/free-pack-stylized-grass-94d59aa1c7414a4c9fa2ea1646ab1758
         * Lisensi CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
         * Geometri 9 varian diambil dari GLB (sudah dikonversi ke Y-up, skala meter, alas di y=0),
         * tekstur 1024x1024 dikompres WebP.
         */
        const GRASS_TUFTS = window.GRASS_DATA;
        const GRASS_TEX_URI = window.PETA_ASSETS.a0;
        
        function initDiorama() {
            // ==========================================
            // 1. INISIALISASI SCENE, KAMERA & RENDERER
            // ==========================================
            const container = document.getElementById('canvas-container');
            const scene = new THREE.Scene();
            scene.background = new THREE.Color(0x060918);
            scene.fog = new THREE.FogExp2(0x090d22, 0.018);

            const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 200);

            const renderer = new THREE.WebGLRenderer({ antialias: true, stencil: false, powerPreference: 'high-performance' });
            renderer.setSize(window.innerWidth, window.innerHeight);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            if (THREE.ACESFilmicToneMapping !== undefined) {
                renderer.toneMapping = THREE.ACESFilmicToneMapping;
                renderer.toneMappingExposure = 1.05;
            }
            if (THREE.sRGBEncoding !== undefined) {
                renderer.outputEncoding = THREE.sRGBEncoding;
            }
            container.appendChild(renderer.domElement);

            // ==========================================
            // 2. KONTROL KAMERA ORBIT (MOUSE & TOUCH)
            // ==========================================
            const orbit = {
                theta: 0.45,
                phi: 0.92,
                radius: 26,
                targetTheta: 0.45,
                targetPhi: 0.92,
                targetRadius: 26,
                target: new THREE.Vector3(0, 1.2, 0)
            };

            function updateCameraFromOrbit() {
                const sinPhi = Math.sin(orbit.phi);
                camera.position.set(
                    orbit.target.x + orbit.radius * sinPhi * Math.sin(orbit.theta),
                    orbit.target.y + orbit.radius * Math.cos(orbit.phi),
                    orbit.target.z + orbit.radius * sinPhi * Math.cos(orbit.theta)
                );
                camera.lookAt(orbit.target);
            }
            updateCameraFromOrbit();

            let isOrbitDragging = false;
            let lastPointerX = 0;
            let lastPointerY = 0;
            let lastPinchDist = 0;

            renderer.domElement.addEventListener('pointerdown', (e) => {
                if (e.button === 0 || e.pointerType === 'touch') {
                    isOrbitDragging = true;
                    lastPointerX = e.clientX;
                    lastPointerY = e.clientY;
                }
            });
            window.addEventListener('pointermove', (e) => {
                if (!isOrbitDragging) return;
                const dx = e.clientX - lastPointerX;
                const dy = e.clientY - lastPointerY;
                lastPointerX = e.clientX;
                lastPointerY = e.clientY;
                orbit.targetTheta -= dx * 0.0065;
                orbit.targetPhi = Math.max(0.38, Math.min(1.38, orbit.targetPhi - dy * 0.0065));
            });
            window.addEventListener('pointerup', () => { isOrbitDragging = false; });
            window.addEventListener('pointercancel', () => { isOrbitDragging = false; });

            renderer.domElement.addEventListener('wheel', (e) => {
                e.preventDefault();
                orbit.targetRadius = Math.max(8, Math.min(40, orbit.targetRadius + e.deltaY * 0.012));
            }, { passive: false });

            renderer.domElement.addEventListener('touchstart', (e) => {
                if (e.touches.length === 2) {
                    const dx = e.touches[0].clientX - e.touches[1].clientX;
                    const dy = e.touches[0].clientY - e.touches[1].clientY;
                    lastPinchDist = Math.hypot(dx, dy);
                }
            }, { passive: true });
            renderer.domElement.addEventListener('touchmove', (e) => {
                if (e.touches.length === 2) {
                    const dx = e.touches[0].clientX - e.touches[1].clientX;
                    const dy = e.touches[0].clientY - e.touches[1].clientY;
                    const dist = Math.hypot(dx, dy);
                    if (lastPinchDist > 0) {
                        orbit.targetRadius = Math.max(8, Math.min(40, orbit.targetRadius - (dist - lastPinchDist) * 0.04));
                    }
                    lastPinchDist = dist;
                }
            }, { passive: true });

            // ==========================================
            // 3. SKYBOX 360° NEBULA KOSMIK & BULAN (512x256 Ringan)
            // ==========================================
            function createCosmicMoonSkyboxTexture() {
                const W = 512;
                const H = 256;
                const canvas = document.createElement('canvas');
                canvas.width = W;
                canvas.height = H;
                const ctx = canvas.getContext('2d');

                // Seed deterministik agar tampilan langit konsisten & halus
                let seed = 90210;
                function rand() {
                    seed = (seed * 16807) % 2147483647;
                    return (seed - 1) / 2147483646;
                }

                // Helper menggambar horizontal wrap-around agar sambungan 360° mulus
                function drawWrapX(x, fn) {
                    fn(x);
                    fn(x - W);
                    fn(x + W);
                }

                // 1. Dasar langit midnight indigo/navy (#07091f -> #121238)
                const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
                skyGrad.addColorStop(0.0, '#07091f');
                skyGrad.addColorStop(0.35, '#0b0e29');
                skyGrad.addColorStop(0.68, '#121238');
                skyGrad.addColorStop(0.88, '#1a1b47');
                skyGrad.addColorStop(1.0, '#0e102e');
                ctx.fillStyle = skyGrad;
                ctx.fillRect(0, 0, W, H);

                // 2. Pusaran Nebula Kosmik diagonal (violet #6d47a8, rose/magenta #b45a8f, teal/cyan #3ea2a8)
                const nebulaBands = [
                    { x: 140, y: 128, rx: 110, ry: 34, rot: 0.28, col: '109, 71, 168', a: 0.38 },
                    { x: 245, y: 112, rx: 130, ry: 38, rot: -0.22, col: '180, 90, 143', a: 0.34 },
                    { x: 340, y: 136, rx: 115, ry: 32, rot: 0.24, col: '62, 162, 168', a: 0.28 },
                    { x: 65,  y: 142, rx: 95,  ry: 28, rot: -0.18, col: '180, 90, 143', a: 0.26 },
                    { x: 425, y: 118, rx: 105, ry: 34, rot: 0.16, col: '109, 71, 168', a: 0.32 }
                ];
                nebulaBands.forEach(function (n) {
                    drawWrapX(n.x, function (wx) {
                        ctx.save();
                        ctx.translate(wx, n.y);
                        ctx.rotate(n.rot);
                        ctx.scale(1, n.ry / n.rx);
                        const g = ctx.createRadialGradient(0, 0, 6, 0, 0, n.rx);
                        g.addColorStop(0.0, 'rgba(' + n.col + ', ' + n.a + ')');
                        g.addColorStop(0.55, 'rgba(' + n.col + ', ' + (n.a * 0.45).toFixed(2) + ')');
                        g.addColorStop(1.0, 'rgba(12, 14, 41, 0)');
                        ctx.fillStyle = g;
                        ctx.beginPath();
                        ctx.arc(0, 0, n.rx, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.restore();
                    });
                });

                // 3. Bintang-bintang halus berkilau di seluruh langit
                for (let i = 0; i < 240; i++) {
                    const sx = rand() * W;
                    const sy = rand() * (H * 0.78);
                    const sr = 0.4 + rand() * 1.1;
                    const alpha = 0.35 + rand() * 0.65;
                    ctx.fillStyle = i % 7 === 0
                        ? 'rgba(255, 224, 240, ' + alpha.toFixed(2) + ')'
                        : (i % 5 === 0 ? 'rgba(180, 232, 255, ' + alpha.toFixed(2) + ')' : 'rgba(255, 252, 245, ' + alpha.toFixed(2) + ')');
                    ctx.beginPath();
                    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
                    ctx.fill();
                }

                // 4. Bulan Purnama Bercahaya (atas-kanan) dengan halo lavender-pink & kawah halus
                const moonX = 330;
                const moonY = 58;
                const moonR = 26;

                // Halo luar lembut
                const haloGrad = ctx.createRadialGradient(moonX, moonY, moonR * 0.6, moonX, moonY, moonR * 2.8);
                haloGrad.addColorStop(0.0, 'rgba(250, 214, 255, 0.55)');
                haloGrad.addColorStop(0.45, 'rgba(196, 134, 228, 0.22)');
                haloGrad.addColorStop(1.0, 'rgba(120, 80, 180, 0)');
                ctx.fillStyle = haloGrad;
                ctx.beginPath();
                ctx.arc(moonX, moonY, moonR * 2.8, 0, Math.PI * 2);
                ctx.fill();

                // Permukaan bulan purnama
                ctx.save();
                ctx.beginPath();
                ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
                ctx.clip();

                const mGrad = ctx.createRadialGradient(moonX - 6, moonY - 6, 4, moonX, moonY, moonR);
                mGrad.addColorStop(0.0, '#fff7ff');
                mGrad.addColorStop(0.55, '#f2d4f7');
                mGrad.addColorStop(1.0, '#cfa0e0');
                ctx.fillStyle = mGrad;
                ctx.fillRect(moonX - moonR, moonY - moonR, moonR * 2, moonR * 2);

                // Kawah lembut
                const craters = [
                    [-8, -5, 6], [6, -7, 4.5], [9, 6, 7], [-5, 9, 5], [1, 2, 4], [-13, 3, 3.5]
                ];
                craters.forEach(function (c) {
                    ctx.fillStyle = 'rgba(154, 102, 178, 0.28)';
                    ctx.beginPath();
                    ctx.arc(moonX + c[0], moonY + c[1], c[2], 0, Math.PI * 2);
                    ctx.fill();
                });
                ctx.restore();

                // 5. Lapisan awan senja lembut di cakrawala bawah (indigo-blue, lavender, dusty pink)
                for (let i = 0; i < 36; i++) {
                    const cx = (i / 36) * W + (rand() - 0.5) * 24;
                    const cy = H - 18 - rand() * 34;
                    const cr = 22 + rand() * 32;
                    const pick = i % 3;
                    const col = pick === 0 ? '72, 78, 148' : (pick === 1 ? '122, 86, 152' : '168, 108, 142');
                    drawWrapX(cx, function (wx) {
                        const cGrad = ctx.createRadialGradient(wx, cy, 4, wx, cy, cr);
                        cGrad.addColorStop(0.0, 'rgba(' + col + ', 0.52)');
                        cGrad.addColorStop(0.65, 'rgba(' + col + ', 0.24)');
                        cGrad.addColorStop(1.0, 'rgba(18, 18, 56, 0)');
                        ctx.fillStyle = cGrad;
                        ctx.beginPath();
                        ctx.arc(wx, cy, cr, 0, Math.PI * 2);
                        ctx.fill();
                    });
                }

                const tex = new THREE.CanvasTexture(canvas);
                tex.wrapS = THREE.RepeatWrapping;
                tex.wrapT = THREE.ClampToEdgeWrapping;
                if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
                return tex;
            }

            const skyDome = new THREE.Mesh(
                new THREE.SphereGeometry(90, 32, 20),
                new THREE.MeshBasicMaterial({ map: createCosmicMoonSkyboxTexture(), side: THREE.BackSide, fog: false, depthWrite: false })
            );
            scene.add(skyDome);
            /** Tekstur semak rumput lebat 512x512 transparan dengan ujung helai magenta-lavender (sesuai 1000349625.png) */

            // Bintang berkelip lembut di sekeliling langit malam
            const starCount = 320;
            const starGeo = new THREE.BufferGeometry();
            const starPositions = new Float32Array(starCount * 3);
            for (let i = 0; i < starCount; i++) {
                const r = 46 + Math.random() * 28;
                const theta = Math.random() * Math.PI * 2;
                const phi = Math.random() * Math.PI * 0.58;
                starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
                starPositions[i * 3 + 1] = r * Math.cos(phi) + 2;
                starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
            }
            starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
            const starFieldMat = new THREE.PointsMaterial({
                color: 0xe8f1ff,
                size: 0.28,
                transparent: true,
                opacity: 0.85,
                depthWrite: false
            });
            const starField = new THREE.Points(starGeo, starFieldMat);
            scene.add(starField);

            // ==========================================
            // 4. PROCEDURAL CANVAS TEXTURES
            // ==========================================
            function makeTexSRGB(canvas, repeatX, repeatY) {
                const tex = new THREE.CanvasTexture(canvas);
                tex.wrapS = THREE.RepeatWrapping;
                tex.wrapT = THREE.RepeatWrapping;
                tex.repeat.set(repeatX || 1, repeatY || 1);
                if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
                return tex;
            }

            /** Tekstur rumput hand-painted seamless dengan bercak tanah zaitun-cokelat, rumpun rumput kipas, dan gugusan batu cobblestone */
            function createGrassTexture() {
                const size = 512;
                const canvas = document.createElement('canvas');
                canvas.width = size;
                canvas.height = size;
                const ctx = canvas.getContext('2d');

                // Seed deterministik agar pola rapi dan konsisten
                let seed = 48271;
                function rand() {
                    seed = (seed * 16807) % 2147483647;
                    return (seed - 1) / 2147483646;
                }

                // Helper menggambar secara seamless (wrap-around 3x3 di tepi tile)
                function drawWrapped(x, y, drawFn) {
                    for (let ox = -1; ox <= 1; ox++) {
                        for (let oy = -1; oy <= 1; oy++) {
                            drawFn(x + ox * size, y + oy * size);
                        }
                    }
                }

                // 1. Dasar rumput hijau lumut matte lembut (#5f7f38)
                ctx.fillStyle = '#5f7f38';
                ctx.fillRect(0, 0, size, size);

                // 2. Variasi sapuan lembut hijau lumut terang & gelap (#6d8f40, #537130)
                for (let i = 0; i < 65; i++) {
                    const x = rand() * size;
                    const y = rand() * size;
                    const r = 36 + rand() * 88;
                    const col = rand() > 0.48 ? '109, 143, 64' : '83, 113, 48';
                    drawWrapped(x, y, function (wx, wy) {
                        const grad = ctx.createRadialGradient(wx, wy, 4, wx, wy, r);
                        grad.addColorStop(0, 'rgba(' + col + ', 0.48)');
                        grad.addColorStop(1, 'rgba(' + col + ', 0)');
                        ctx.fillStyle = grad;
                        ctx.beginPath();
                        ctx.arc(wx, wy, r, 0, Math.PI * 2);
                        ctx.fill();
                    });
                }

                // 3. Bercak tanah hangat zaitun-cokelat organik (#8a7d4a, #7c7242)
                for (let i = 0; i < 36; i++) {
                    const x = rand() * size;
                    const y = rand() * size;
                    const rx = 28 + rand() * 62;
                    const ry = 20 + rand() * 44;
                    const angle = rand() * Math.PI;
                    const col = rand() > 0.45 ? '138, 125, 74' : '124, 114, 66';
                    drawWrapped(x, y, function (wx, wy) {
                        ctx.save();
                        ctx.translate(wx, wy);
                        ctx.rotate(angle);
                        ctx.scale(1, ry / rx);
                        const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
                        grad.addColorStop(0, 'rgba(' + col + ', 0.72)');
                        grad.addColorStop(0.65, 'rgba(' + col + ', 0.36)');
                        grad.addColorStop(1, 'rgba(' + col + ', 0)');
                        ctx.fillStyle = grad;
                        ctx.beginPath();
                        ctx.arc(0, 0, rx, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.restore();
                    });
                }

                // Helper menggambar batu cobblestone membulat bergaya hand-painted
                function drawRoundedStone(cx, cy, w, h, rot, fillCol) {
                    ctx.save();
                    ctx.translate(cx, cy);
                    ctx.rotate(rot);

                    const hw = w * 0.5;
                    const hh = h * 0.5;
                    const rad = Math.min(w, h) * 0.32;

                    function traceStone() {
                        ctx.beginPath();
                        ctx.moveTo(-hw + rad, -hh);
                        ctx.lineTo(hw - rad, -hh);
                        ctx.quadraticCurveTo(hw, -hh, hw, -hh + rad);
                        ctx.lineTo(hw, hh - rad);
                        ctx.quadraticCurveTo(hw, hh, hw - rad, hh);
                        ctx.lineTo(-hw + rad, hh);
                        ctx.quadraticCurveTo(-hw, hh, -hw, hh - rad);
                        ctx.lineTo(-hw, -hh + rad);
                        ctx.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
                        ctx.closePath();
                    }

                    // Celah gelap di bawah/sekeliling batu (#5b5944)
                    traceStone();
                    ctx.lineWidth = 5;
                    ctx.strokeStyle = 'rgba(91, 89, 68, 0.72)';
                    ctx.stroke();

                    // Warna utama batu (#8a886d / #79775e)
                    traceStone();
                    ctx.fillStyle = fillCol;
                    ctx.fill();

                    // Highlight lembut atas-kiri
                    ctx.fillStyle = 'rgba(182, 178, 148, 0.24)';
                    ctx.beginPath();
                    ctx.ellipse(-hw * 0.18, -hh * 0.2, hw * 0.48, hh * 0.26, -0.15, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.restore();
                }

                // 4. Gugusan batu cobblestone usang yang menyembul dari tanah & rumput
                const clusters = [
                    {
                        cx: 256, cy: 256,
                        stones: [
                            [-44, -36, 44, 38, -0.08], [2, -48, 42, 34, 0.06], [42, -30, 32, 30, 0.12],
                            [-48, 8, 40, 36, 0.05], [-4, 0, 44, 36, -0.04], [40, 12, 34, 32, -0.09],
                            [-30, 46, 36, 30, 0.1], [14, 42, 34, 28, -0.06]
                        ]
                    },
                    {
                        cx: 86, cy: 96,
                        stones: [
                            [-18, -12, 38, 30, -0.1], [22, -6, 32, 26, 0.08], [0, 22, 36, 28, 0.04]
                        ]
                    },
                    {
                        cx: 418, cy: 422,
                        stones: [
                            [-14, -10, 34, 28, 0.07], [22, 6, 36, 30, -0.08], [-6, 24, 30, 24, -0.04]
                        ]
                    }
                ];

                clusters.forEach(function (cl) {
                    // Dasar tanah lembut di bawah gugusan batu
                    drawWrapped(cl.cx, cl.cy, function (wx, wy) {
                        const g = ctx.createRadialGradient(wx, wy, 10, wx, wy, 82);
                        g.addColorStop(0, 'rgba(124, 114, 66, 0.65)');
                        g.addColorStop(1, 'rgba(124, 114, 66, 0)');
                        ctx.fillStyle = g;
                        ctx.beginPath();
                        ctx.arc(wx, wy, 82, 0, Math.PI * 2);
                        ctx.fill();
                    });

                    cl.stones.forEach(function (s) {
                        const fillCol = rand() > 0.45 ? '#8a886d' : '#79775e';
                        drawWrapped(cl.cx + s[0], cl.cy + s[1], function (wx, wy) {
                            drawRoundedStone(wx, wy, s[2], s[3], s[4], fillCol);
                        });
                    });
                });

                // 5. Rumpun rumput kipas (stylized fan-shaped tufts) di berbagai shade hijau
                for (let i = 0; i < 150; i++) {
                    const x = rand() * size;
                    const y = rand() * size;
                    const scale = 0.75 + rand() * 0.65;
                    const blades = 3 + Math.floor(rand() * 3);
                    const shadePick = rand();
                    const bladeCol = shadePick > 0.65 ? '#759a46' : (shadePick > 0.3 ? '#628439' : '#4d6b2d');

                    drawWrapped(x, y, function (wx, wy) {
                        ctx.fillStyle = bladeCol;
                        for (let b = 0; b < blades; b++) {
                            const t = blades === 1 ? 0 : (b / (blades - 1)) - 0.5;
                            const ang = t * 1.15 + (rand() - 0.5) * 0.12;
                            const len = (10 + (1 - Math.abs(t)) * 6) * scale;
                            const bw = 2.8 * scale;

                            ctx.save();
                            ctx.translate(wx, wy);
                            ctx.rotate(ang);
                            ctx.beginPath();
                            ctx.moveTo(-bw, 0);
                            ctx.quadraticCurveTo(-bw * 0.4, -len * 0.6, 0, -len);
                            ctx.quadraticCurveTo(bw * 0.4, -len * 0.6, bw, 0);
                            ctx.closePath();
                            ctx.fill();
                            ctx.restore();
                        }
                    });
                }

                return makeTexSRGB(canvas, 3, 3);
            }

            function createStoneTexture(baseHex, mossAmount) {
                const canvas = document.createElement('canvas');
                canvas.width = 256;
                canvas.height = 256;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = baseHex;
                ctx.fillRect(0, 0, 256, 256);

                for (let i = 0; i < 1200; i++) {
                    const x = Math.random() * 256;
                    const y = Math.random() * 256;
                    const s = 1 + Math.random() * 4;
                    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(38,34,28,0.12)';
                    ctx.fillRect(x, y, s, s);
                }

                ctx.strokeStyle = 'rgba(42, 38, 30, 0.22)';
                ctx.lineWidth = 1;
                for (let i = 0; i < 10; i++) {
                    let x = Math.random() * 256;
                    let y = Math.random() * 256;
                    ctx.beginPath();
                    ctx.moveTo(x, y);
                    for (let j = 0; j < 4; j++) {
                        x += (Math.random() - 0.5) * 35;
                        y += (Math.random() - 0.5) * 35;
                        ctx.lineTo(x, y);
                    }
                    ctx.stroke();
                }

                if (mossAmount > 0) {
                    for (let i = 0; i < 18 * mossAmount; i++) {
                        const x = Math.random() * 256;
                        const y = Math.random() * 256;
                        const r = 12 + Math.random() * 24;
                        const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
                        grad.addColorStop(0, 'rgba(92, 130, 60, 0.45)');
                        grad.addColorStop(1, 'rgba(92, 130, 60, 0)');
                        ctx.fillStyle = grad;
                        ctx.beginPath();
                        ctx.arc(x, y, r, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
                return makeTexSRGB(canvas, 1, 1);
            }

            /** Tekstur batu granit/basalt gelap matte dengan gradasi vertikal (#3a404c -> #525a6a), grain halus, dan retakan minimal */
            function createDarkBasaltTexture(topHex, bottomHex, crackCount, mossAmount) {
                const W = 256;
                const H = 256;
                const canvas = document.createElement('canvas');
                canvas.width = W;
                canvas.height = H;
                const ctx = canvas.getContext('2d');

                // Gradasi vertikal lembut (bawah lebih gelap untuk AO kontak tanah, atas menangkap cahaya bulan)
                const grad = ctx.createLinearGradient(0, 0, 0, H);
                grad.addColorStop(0.0, topHex || '#525a6a');
                grad.addColorStop(0.65, '#464d5c');
                grad.addColorStop(1.0, bottomHex || '#3a404c');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, W, H);

                // Seed deterministik agar pola batu konsisten & halus
                let seed = 7331 + (crackCount || 0) * 97;
                function rand() {
                    seed = (seed * 16807) % 2147483647;
                    return (seed - 1) / 2147483646;
                }

                // Grain / noise matte halus untuk tekstur batu organik
                for (let i = 0; i < 1600; i++) {
                    const x = rand() * W;
                    const y = rand() * H;
                    const s = 1 + rand() * 3;
                    ctx.fillStyle = rand() > 0.5 ? 'rgba(200, 212, 232, 0.045)' : 'rgba(18, 22, 30, 0.08)';
                    ctx.fillRect(x, y, s, s);
                }

                // Bercak variasi permukaan basalt yang sangat lembut
                for (let i = 0; i < 18; i++) {
                    const bx = rand() * W;
                    const by = rand() * H;
                    const br = 22 + rand() * 44;
                    const bGrad = ctx.createRadialGradient(bx, by, 2, bx, by, br);
                    bGrad.addColorStop(0, rand() > 0.5 ? 'rgba(98, 108, 128, 0.14)' : 'rgba(34, 38, 48, 0.18)');
                    bGrad.addColorStop(1, 'rgba(60, 66, 80, 0)');
                    ctx.fillStyle = bGrad;
                    ctx.beginPath();
                    ctx.arc(bx, by, br, 0, Math.PI * 2);
                    ctx.fill();
                }

                // Retakan tipis minimal (#262a33) tanpa outline kartun
                ctx.strokeStyle = 'rgba(38, 42, 51, 0.65)';
                ctx.lineWidth = 1.25;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                const totalCracks = crackCount !== undefined ? crackCount : 7;
                for (let c = 0; c < totalCracks; c++) {
                    let cx = rand() * W;
                    let cy = rand() * H;
                    ctx.beginPath();
                    ctx.moveTo(cx, cy);
                    const segs = 3 + Math.floor(rand() * 3);
                    for (let s = 0; s < segs; s++) {
                        cx += (rand() - 0.5) * 34;
                        cy += (rand() - 0.35) * 28;
                        ctx.lineTo(cx, cy);
                    }
                    ctx.stroke();
                }

                // Lumut malam gelap opsional yang sangat tipis di dekat dasar
                if (mossAmount && mossAmount > 0) {
                    for (let m = 0; m < 10 * mossAmount; m++) {
                        const mx = rand() * W;
                        const my = H * 0.6 + rand() * H * 0.4;
                        const mr = 10 + rand() * 20;
                        const mGrad = ctx.createRadialGradient(mx, my, 2, mx, my, mr);
                        mGrad.addColorStop(0, 'rgba(54, 78, 56, 0.28)');
                        mGrad.addColorStop(1, 'rgba(54, 78, 56, 0)');
                        ctx.fillStyle = mGrad;
                        ctx.beginPath();
                        ctx.arc(mx, my, mr, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }

                return makeTexSRGB(canvas, 1, 1);
            }

            /** Tekstur batu kapur kuno gaya illustrated/hand-drawn (krem-beige hangat, bayangan lavender-grey, outline tinta sepia) sesuai referensi 1000349587.png */
            function createIllustratedStoneTexture(repeatX, repeatY, isFlutedPillar, withTopMoss) {
                const W = 256;
                const H = 256;
                const canvas = document.createElement('canvas');
                canvas.width = W;
                canvas.height = H;
                const ctx = canvas.getContext('2d');

                // Warna dasar krem-beige hangat (#dfd5c6)
                const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
                bgGrad.addColorStop(0.0, '#e6ddd0');
                bgGrad.addColorStop(0.5, '#dfd5c6');
                bgGrad.addColorStop(0.85, '#cbbca8');
                bgGrad.addColorStop(1.0, '#a498a6');
                ctx.fillStyle = bgGrad;
                ctx.fillRect(0, 0, W, H);

                let seed = isFlutedPillar ? 9123 : 4271;
                function rand() {
                    seed = (seed * 16807) % 2147483647;
                    return (seed - 1) / 2147483646;
                }

                if (isFlutedPillar) {
                    // Alur vertikal (fluted) khas pilar kuno illustrated
                    const flutes = 10;
                    const fw = W / flutes;
                    for (let i = 0; i < flutes; i++) {
                        const x = i * fw;
                        const fGrad = ctx.createLinearGradient(x, 0, x + fw, 0);
                        fGrad.addColorStop(0.0, '#dfd5c6');
                        fGrad.addColorStop(0.28, '#ebe3d7');
                        fGrad.addColorStop(0.58, '#cbbca8');
                        fGrad.addColorStop(0.86, '#a498a6');
                        fGrad.addColorStop(1.0, '#8f8394');
                        ctx.fillStyle = fGrad;
                        ctx.fillRect(x, 0, fw, H);

                        ctx.strokeStyle = 'rgba(61, 53, 64, 0.52)';
                        ctx.lineWidth = 1.6;
                        ctx.beginPath();
                        ctx.moveTo(x, 0);
                        ctx.lineTo(x, H);
                        ctx.stroke();
                    }

                    // Garis sambungan cincin horizontal tipis
                    ctx.strokeStyle = '#3d3540';
                    ctx.lineWidth = 2.0;
                    [86, 172].forEach(function (hy) {
                        ctx.beginPath();
                        ctx.moveTo(0, hy);
                        ctx.lineTo(W, hy);
                        ctx.stroke();

                        ctx.fillStyle = 'rgba(143, 131, 148, 0.35)';
                        ctx.fillRect(0, hy + 2, W, 6);
                    });
                } else {
                    // Susunan blok batu besar bergaya cel-shaded illustrated
                    const rows = 4;
                    const rowH = H / rows;
                    for (let r = 0; r < rows; r++) {
                        const y = r * rowH;
                        let x = (r % 2 === 0) ? 0 : -34;
                        while (x < W) {
                            const bw = 64 + Math.floor(rand() * 44);
                            const isCoolShadow = rand() > 0.62;
                            const blockCol = isCoolShadow ? '#a498a6' : (rand() > 0.45 ? '#dfd5c6' : '#cbbca8');
                            ctx.fillStyle = blockCol;
                            ctx.fillRect(x + 1, y + 1, bw - 2, rowH - 2);

                            // Highlight bevel atas-kiri hangat
                            ctx.fillStyle = 'rgba(247, 241, 232, 0.65)';
                            ctx.fillRect(x + 2, y + 2, bw - 6, 4);

                            // Bayangan cel-shaded bawah-kanan lavender-grey
                            ctx.fillStyle = 'rgba(143, 131, 148, 0.48)';
                            ctx.fillRect(x + 2, y + rowH - 10, bw - 4, 8);
                            ctx.fillRect(x + bw - 8, y + 4, 6, rowH - 6);

                            // Outline tinta sepia tipis & sedikit tidak kaku
                            ctx.strokeStyle = '#3d3540';
                            ctx.lineWidth = 2.2;
                            ctx.strokeRect(x + 1, y + 1, bw - 2, rowH - 2);

                            // Cuilan / chip halus di tepi balok
                            if (rand() > 0.55) {
                                const cx = x + 12 + rand() * Math.max(10, bw - 24);
                                ctx.fillStyle = '#8f8394';
                                ctx.beginPath();
                                ctx.moveTo(cx, y + 1);
                                ctx.lineTo(cx + 9, y + 1);
                                ctx.lineTo(cx + 4, y + 8);
                                ctx.closePath();
                                ctx.fill();
                            }
                            x += bw;
                        }
                    }
                }

                // Retakan tangan tipis bergaya tinta (#3d3540)
                ctx.strokeStyle = 'rgba(61, 53, 64, 0.68)';
                ctx.lineWidth = 1.5;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                const crackCount = isFlutedPillar ? 6 : 8;
                for (let c = 0; c < crackCount; c++) {
                    let cx = rand() * W;
                    let cy = rand() * H;
                    ctx.beginPath();
                    ctx.moveTo(cx, cy);
                    const steps = 3 + Math.floor(rand() * 3);
                    for (let s = 0; s < steps; s++) {
                        cx += (rand() - 0.5) * 28;
                        cy += (rand() - 0.25) * 24;
                        ctx.lineTo(cx, cy);
                    }
                    ctx.stroke();
                }

                // Bercak lumut & rambat hijau lembut di tepi atas (opsional)
                if (withTopMoss) {
                    for (let m = 0; m < 22; m++) {
                        const mx = rand() * W;
                        const my = rand() * 18;
                        const mr = 7 + rand() * 12;
                        ctx.fillStyle = m % 3 === 0 ? '#3f6331' : (m % 2 === 0 ? '#5e8c4a' : '#7db362');
                        ctx.beginPath();
                        ctx.arc(mx, my, mr, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }

                return makeTexSRGB(canvas, repeatX || 1, repeatY || 1);
            }

            function createDirtTexture() {
                const canvas = document.createElement('canvas');
                canvas.width = 256;
                canvas.height = 256;
                const ctx = canvas.getContext('2d');
                const grad = ctx.createLinearGradient(0, 0, 0, 256);
                grad.addColorStop(0, '#7c5c41');
                grad.addColorStop(0.5, '#634731');
                grad.addColorStop(1, '#4a3322');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, 256, 256);

                for (let i = 0; i < 600; i++) {
                    const x = Math.random() * 256;
                    const y = Math.random() * 256;
                    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(138, 102, 72, 0.25)' : 'rgba(42, 28, 18, 0.28)';
                    ctx.fillRect(x, y, 4 + Math.random() * 14, 2 + Math.random() * 6);
                }
                return makeTexSRGB(canvas, 1, 1);
            }

            /** Lingkaran sihir emas altar tajam & tidak silau (antique gold #ffd466/#e6a82e) */
            function createMagicCircleTexture() {
                const canvas = document.createElement('canvas');
                canvas.width = 512;
                canvas.height = 512;
                const ctx = canvas.getContext('2d');
                const cx = 256;
                const cy = 256;
                ctx.clearRect(0, 0, 512, 512);

                const glow = ctx.createRadialGradient(cx, cy, 24, cx, cy, 228);
                glow.addColorStop(0, 'rgba(230, 168, 46, 0.14)');
                glow.addColorStop(0.55, 'rgba(196, 136, 28, 0.08)');
                glow.addColorStop(1, 'rgba(196, 136, 28, 0)');
                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(cx, cy, 228, 0, Math.PI * 2);
                ctx.fill();

                ctx.shadowColor = 'rgba(230, 168, 46, 0.45)';
                ctx.shadowBlur = 4;

                const ringSpecs = [
                    { r: 222, w: 4.5, c: '#e6a82e' },
                    { r: 206, w: 2.2, c: '#ffd466' },
                    { r: 176, w: 3.0, c: '#e6a82e' },
                    { r: 138, w: 2.4, c: '#ffd466' },
                    { r: 64,  w: 2.6, c: '#e6a82e' }
                ];
                ringSpecs.forEach(function (spec) {
                    ctx.strokeStyle = spec.c;
                    ctx.lineWidth = spec.w;
                    ctx.beginPath();
                    ctx.arc(cx, cy, spec.r, 0, Math.PI * 2);
                    ctx.stroke();
                });

                ctx.strokeStyle = '#ffd466';
                ctx.lineWidth = 2;
                const tickCount = 36;
                for (let i = 0; i < tickCount; i++) {
                    const a = (i / tickCount) * Math.PI * 2;
                    const rIn = i % 3 === 0 ? 182 : 188;
                    const rOut = i % 3 === 0 ? 201 : 197;
                    ctx.beginPath();
                    ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
                    ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
                    ctx.stroke();
                }

                ctx.strokeStyle = '#ffd466';
                ctx.lineWidth = 4.5;
                ctx.beginPath();
                for (let i = 0; i < 3; i++) {
                    const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
                    const x = cx + Math.cos(a) * 172;
                    const y = cy + Math.sin(a) * 172;
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.stroke();

                ctx.strokeStyle = '#e6a82e';
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                for (let i = 0; i < 3; i++) {
                    const a = (i * Math.PI * 2) / 3 + Math.PI / 6;
                    const x = cx + Math.cos(a) * 138;
                    const y = cy + Math.sin(a) * 138;
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.stroke();

                for (let i = 0; i < 3; i++) {
                    const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
                    const x = cx + Math.cos(a) * 138;
                    const y = cy + Math.sin(a) * 138;
                    ctx.fillStyle = 'rgba(230, 168, 46, 0.12)';
                    ctx.strokeStyle = '#ffd466';
                    ctx.lineWidth = 2.6;
                    ctx.beginPath();
                    ctx.arc(x, y, 28, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();

                    ctx.strokeStyle = '#e6a82e';
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.arc(x, y, 16, 0, Math.PI * 2);
                    ctx.stroke();
                }

                ctx.fillStyle = '#ffd466';
                ctx.beginPath();
                ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
                ctx.fill();

                const tex = new THREE.CanvasTexture(canvas);
                if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
                return tex;
            }

            /** Tekstur jubah krem bermotif spiral ungu tua untuk NPC bertanduk */
            function createHoodCloakTexture() {
                const canvas = document.createElement('canvas');
                canvas.width = 512;
                canvas.height = 512;
                const ctx = canvas.getContext('2d');

                const grad = ctx.createLinearGradient(0, 0, 0, 512);
                grad.addColorStop(0, '#ebe2de');
                grad.addColorStop(0.65, '#dcd0cc');
                grad.addColorStop(1, '#c4b3b8');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, 512, 512);

                function drawSpiral(cx, cy, maxR, turns, lineWidth, flip) {
                    ctx.save();
                    ctx.translate(cx, cy);
                    ctx.scale(flip, 1);
                    ctx.strokeStyle = '#4a2843';
                    ctx.lineWidth = lineWidth;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    for (let i = 0; i <= 50; i++) {
                        const t = i / 50;
                        const angle = t * Math.PI * 2 * turns;
                        const r = maxR * (1 - t * 0.85);
                        const x = Math.cos(angle) * r;
                        const y = Math.sin(angle) * r;
                        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                    }
                    ctx.stroke();
                    ctx.restore();
                }

                drawSpiral(110, 170, 32, 1.8, 10, 1);
                drawSpiral(395, 195, 34, 1.9, 10, -1);
                drawSpiral(255, 330, 38, 1.8, 11, 1);
                drawSpiral(95, 380, 28, 1.6, 9, -1);
                drawSpiral(425, 360, 26, 1.7, 9, 1);

                const tex = new THREE.CanvasTexture(canvas);
                tex.wrapS = THREE.RepeatWrapping;
                tex.wrapT = THREE.ClampToEdgeWrapping;
                if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
                return tex;
            }

            /** Tekstur jubah hitam bermotif spiral & salib merah untuk Penyihir Gothic */
            function createGothicRobeTexture() {
                const canvas = document.createElement('canvas');
                canvas.width = 512;
                canvas.height = 512;
                const ctx = canvas.getContext('2d');

                ctx.fillStyle = '#18161c';
                ctx.fillRect(0, 0, 512, 512);

                for (let i = 0; i < 16; i++) {
                    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.22)';
                    ctx.fillRect(i * 32, 0, 16, 512);
                }

                ctx.fillStyle = '#dc2626';
                ctx.fillRect(0, 466, 512, 10);
                ctx.fillStyle = '#991b1b';
                ctx.fillRect(0, 480, 512, 6);

                ctx.strokeStyle = '#ef4444';
                ctx.lineWidth = 6;
                ctx.lineCap = 'round';
                for (let s = 0; s < 8; s++) {
                    const cx = 32 + s * 64;
                    const cy = 434;
                    ctx.beginPath();
                    for (let i = 0; i <= 34; i++) {
                        const t = i / 34;
                        const a = t * Math.PI * 3.0;
                        const r = 20 * (1 - t * 0.8);
                        const x = cx + Math.cos(a) * r;
                        const y = cy + Math.sin(a) * r;
                        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                    }
                    ctx.stroke();
                }

                const midX = 256;
                ctx.strokeStyle = '#ef4444';
                ctx.lineWidth = 8;
                ctx.beginPath(); ctx.moveTo(midX, 95); ctx.lineTo(midX, 395); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(midX - 28, 165); ctx.lineTo(midX + 28, 165); ctx.stroke();
                ctx.lineWidth = 5;
                ctx.beginPath(); ctx.arc(midX, 165, 18, 0, Math.PI * 2); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(midX - 18, 350); ctx.lineTo(midX + 18, 350); ctx.stroke();

                const tex = new THREE.CanvasTexture(canvas);
                tex.wrapS = THREE.RepeatWrapping;
                tex.wrapT = THREE.ClampToEdgeWrapping;
                if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
                return tex;
            }

            /** Tekstur lingkaran rune sihir merah */
            function createRedRuneTexture() {
                const canvas = document.createElement('canvas');
                canvas.width = 512;
                canvas.height = 512;
                const ctx = canvas.getContext('2d');
                const cx = 256;
                const cy = 256;
                ctx.clearRect(0, 0, 512, 512);

                const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, 240);
                g.addColorStop(0, 'rgba(255, 190, 190, 0.85)');
                g.addColorStop(0.45, 'rgba(255, 42, 60, 0.45)');
                g.addColorStop(1, 'rgba(180, 10, 24, 0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(cx, cy, 240, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = '#ff6b78';
                ctx.shadowColor = '#ff1e34';
                ctx.shadowBlur = 14;
                [210, 185, 128, 66].forEach(function (r, idx) {
                    ctx.lineWidth = idx === 0 ? 7 : (idx === 2 ? 4 : 3);
                    ctx.beginPath();
                    ctx.arc(cx, cy, r, 0, Math.PI * 2);
                    ctx.stroke();
                });

                ctx.lineWidth = 4;
                for (let i = 0; i < 8; i++) {
                    const a = (i / 8) * Math.PI * 2;
                    ctx.beginPath();
                    ctx.moveTo(cx + Math.cos(a) * 66, cy + Math.sin(a) * 66);
                    ctx.lineTo(cx + Math.cos(a) * 210, cy + Math.sin(a) * 210);
                    ctx.stroke();
                }

                const tex = new THREE.CanvasTexture(canvas);
                if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
                return tex;
            }

            /** Tekstur mata crimson bercahaya dengan cincin konsentris untuk Lunara */
            function createLunaraEyeTexture() {
                const canvas = document.createElement('canvas');
                canvas.width = 128;
                canvas.height = 128;
                const ctx = canvas.getContext('2d');
                ctx.clearRect(0, 0, 128, 128);

                // Bentuk iris oval besar
                const grad = ctx.createRadialGradient(64, 62, 6, 64, 64, 54);
                grad.addColorStop(0.0, '#ffedd5');
                grad.addColorStop(0.22, '#ff3b30');
                grad.addColorStop(0.68, '#dc2626');
                grad.addColorStop(1.0, '#7f1d1d');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.ellipse(64, 64, 46, 54, 0, 0, Math.PI * 2);
                ctx.fill();

                // Cincin konsentris menyala di dalam iris
                ctx.strokeStyle = '#ff998a';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.ellipse(64, 64, 30, 36, 0, 0, Math.PI * 2);
                ctx.stroke();

                ctx.strokeStyle = '#fff5f5';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.ellipse(64, 64, 15, 19, 0, 0, Math.PI * 2);
                ctx.stroke();

                // Highlight kilau mata anime
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.ellipse(46, 42, 10, 13, -0.25, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(82, 84, 5, 0, Math.PI * 2);
                ctx.fill();

                const tex = new THREE.CanvasTexture(canvas);
                if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
                return tex;
            }

            /** Tekstur membran sayap kelelawar/iblis gothic gelap dengan urat merah menyala */
            function createDemonWingTexture() {
                const canvas = document.createElement('canvas');
                canvas.width = 512;
                canvas.height = 512;
                const ctx = canvas.getContext('2d');

                const bg = ctx.createLinearGradient(0, 0, 512, 512);
                bg.addColorStop(0, '#181217');
                bg.addColorStop(0.5, '#2b1d24');
                bg.addColorStop(1, '#3d2128');
                ctx.fillStyle = bg;
                ctx.fillRect(0, 0, 512, 512);

                ctx.strokeStyle = '#ff2a3c';
                ctx.shadowColor = '#ff1e34';
                ctx.shadowBlur = 14;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';

                const mainVeins = [
                    [[10, 260], [120, 220], [235, 175], [350, 125], [475, 70]],
                    [[10, 260], [135, 250], [260, 240], [390, 235], [485, 210]],
                    [[10, 260], [115, 305], [220, 355], [340, 410], [430, 470]],
                    [[120, 220], [185, 285], [240, 350]],
                    [[235, 175], [285, 235], [320, 300]],
                    [[135, 250], [190, 195], [220, 130]],
                    [[260, 240], [315, 185], [375, 155]],
                    [[220, 355], [295, 340], [365, 310]]
                ];
                mainVeins.forEach(function (pts, idx) {
                    ctx.lineWidth = idx < 3 ? 6 : 3.2;
                    ctx.beginPath();
                    pts.forEach(function (p, i) {
                        if (i === 0) ctx.moveTo(p[0], p[1]);
                        else ctx.lineTo(p[0], p[1]);
                    });
                    ctx.stroke();

                    if (idx < 3) {
                        ctx.strokeStyle = '#ff9ea8';
                        ctx.lineWidth = 1.8;
                        ctx.stroke();
                        ctx.strokeStyle = '#ff2a3c';
                    }
                });

                const tex = new THREE.CanvasTexture(canvas);
                if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
                return tex;
            }

            /** Tekstur bintang kilau merah (star flare) di ujung tongkat saat terbang */
            function createStarFlareTexture() {
                const canvas = document.createElement('canvas');
                canvas.width = 256;
                canvas.height = 256;
                const ctx = canvas.getContext('2d');
                const cx = 128;
                const cy = 128;
                ctx.clearRect(0, 0, 256, 256);

                const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 110);
                g.addColorStop(0, 'rgba(255, 245, 245, 1.0)');
                g.addColorStop(0.22, 'rgba(255, 65, 85, 0.88)');
                g.addColorStop(0.55, 'rgba(220, 20, 45, 0.28)');
                g.addColorStop(1, 'rgba(180, 10, 24, 0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(cx, cy, 110, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#fff5f7';
                ctx.shadowColor = '#ff2a3c';
                ctx.shadowBlur = 12;
                ctx.beginPath();
                for (let i = 0; i < 8; i++) {
                    const r = i % 2 === 0 ? 118 : 14;
                    const a = (i / 8) * Math.PI * 2;
                    const x = cx + Math.cos(a) * r;
                    const y = cy + Math.sin(a) * r;
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.fill();

                const tex = new THREE.CanvasTexture(canvas);
                if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
                return tex;
            }

            const mats = {
                grassTop: new THREE.MeshStandardMaterial({ map: createGrassTexture(), roughness: 0.95, metalness: 0.0 }),
                dirtSide: new THREE.MeshStandardMaterial({ map: createDirtTexture(), roughness: 0.96, metalness: 0.0 }),
                ruinStone: new THREE.MeshStandardMaterial({ map: createDarkBasaltTexture('#525a6a', '#3a404c', 8, 0.35), roughness: 0.96, metalness: 0.0 }),
                altarStone: new THREE.MeshStandardMaterial({ map: createDarkBasaltTexture('#4f5766', '#373d49', 6, 0.2), roughness: 0.95, metalness: 0.0 }),
                altarDeckStone: new THREE.MeshStandardMaterial({ map: createDarkBasaltTexture('#3d434f', '#2f343f', 2, 0.0), roughness: 0.98, metalness: 0.0 }),
                pillarStone: new THREE.MeshStandardMaterial({ map: createDarkBasaltTexture('#545d6d', '#383e4a', 9, 0.25), roughness: 0.95, metalness: 0.0 }),
                wellStone: new THREE.MeshStandardMaterial({ map: createDarkBasaltTexture('#4d5564', '#363c48', 7, 0.4), roughness: 0.96, metalness: 0.0 }),
                whiteRock: new THREE.MeshStandardMaterial({ color: 0xcdcfcc, roughness: 0.88, metalness: 0.0 }),
                chainMetal: new THREE.MeshStandardMaterial({ color: 0x3b3834, roughness: 0.55, metalness: 0.65 }),
                moss: new THREE.MeshStandardMaterial({ color: 0x5c803a, roughness: 0.9, metalness: 0.0 }),
                bushLight: new THREE.MeshStandardMaterial({ color: 0x769c47, roughness: 0.88, metalness: 0.0 }),
                bushDark: new THREE.MeshStandardMaterial({ color: 0x48692f, roughness: 0.92, metalness: 0.0 }),
                agave: new THREE.MeshStandardMaterial({ color: 0x5f8575, roughness: 0.78, metalness: 0.0 }),
                trunk: new THREE.MeshStandardMaterial({ color: 0x634b35, roughness: 0.95, metalness: 0.0 }),
                wellWater: new THREE.MeshStandardMaterial({ color: 0x2b6b7a, roughness: 0.25, metalness: 0.1 })
            };
            const magicTex = createMagicCircleTexture();
            const cloakTex = createHoodCloakTexture();
            const robeTex = createGothicRobeTexture();
            const lunaraEyeTex = createLunaraEyeTexture();
            const redRuneTex = createRedRuneTexture();
            const demonWingTex = createDemonWingTexture();
            const starFlareTex = createStarFlareTexture();

            /** Tekstur rune kuno biru elektrik / cyan menyala di permukaan tugu obsidian */
            function createObeliskRuneTexture() {
                const W = 256;
                const H = 512;
                const canvas = document.createElement('canvas');
                canvas.width = W;
                canvas.height = H;
                const ctx = canvas.getContext('2d');

                // Dasar transparan/gelap agar bisa dipakai sebagai emissiveMap maupun overlay di sisi depan
                ctx.clearRect(0, 0, W, H);

                // Retakan tipis samar di batu obsidian
                ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
                ctx.lineWidth = 1.6;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                const cracks = [
                    [[42, 90], [88, 128], [134, 152], [182, 196]],
                    [[214, 130], [176, 168], [132, 210]],
                    [[38, 286], [92, 314], [148, 338], [218, 372]],
                    [[205, 420], [156, 442], [108, 474]]
                ];
                cracks.forEach(function (pts) {
                    ctx.beginPath();
                    pts.forEach(function (p, i) {
                        if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
                    });
                    ctx.stroke();
                });

                // Deretan rune geometris kuno vertikal (cyan #3ef0ff / electric blue #00c8ff)
                ctx.strokeStyle = '#3ef0ff';
                ctx.shadowColor = '#00c8ff';
                ctx.shadowBlur = 12;
                ctx.lineWidth = 5;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';

                const cx = W / 2;
                const glyphs = [
                    // Glyph 1 (atas)
                    function (y) {
                        ctx.beginPath();
                        ctx.moveTo(cx - 22, y - 16); ctx.lineTo(cx + 22, y - 16);
                        ctx.lineTo(cx - 18, y + 18); ctx.lineTo(cx + 20, y + 18);
                        ctx.moveTo(cx, y - 22); ctx.lineTo(cx, y + 24);
                        ctx.stroke();
                    },
                    // Glyph 2
                    function (y) {
                        ctx.beginPath();
                        ctx.moveTo(cx - 20, y - 18); ctx.lineTo(cx + 22, y - 12);
                        ctx.lineTo(cx - 16, y + 14); ctx.lineTo(cx + 20, y + 20);
                        ctx.stroke();
                    },
                    // Glyph 3 (segitiga runcing)
                    function (y) {
                        ctx.beginPath();
                        ctx.moveTo(cx, y - 22); ctx.lineTo(cx + 24, y + 14);
                        ctx.lineTo(cx - 24, y + 14); ctx.closePath();
                        ctx.moveTo(cx - 14, y - 2); ctx.lineTo(cx + 14, y - 2);
                        ctx.stroke();
                    },
                    // Glyph 4
                    function (y) {
                        ctx.beginPath();
                        ctx.moveTo(cx - 22, y - 14); ctx.lineTo(cx + 22, y - 4);
                        ctx.moveTo(cx - 18, y + 4); ctx.lineTo(cx + 18, y - 18);
                        ctx.moveTo(cx - 14, y + 18); ctx.lineTo(cx + 20, y + 12);
                        ctx.stroke();
                    },
                    // Glyph 5 (diamond bersilang)
                    function (y) {
                        ctx.beginPath();
                        ctx.moveTo(cx, y - 22); ctx.lineTo(cx + 20, y);
                        ctx.lineTo(cx, y + 22); ctx.lineTo(cx - 20, y); ctx.closePath();
                        ctx.moveTo(cx - 12, y - 12); ctx.lineTo(cx + 12, y + 12);
                        ctx.stroke();
                    },
                    // Glyph 6 (lingkaran terbelah bawah)
                    function (y) {
                        ctx.beginPath();
                        ctx.arc(cx, y, 22, 0, Math.PI * 2);
                        ctx.moveTo(cx, y - 34); ctx.lineTo(cx, y + 36);
                        ctx.stroke();
                    }
                ];

                glyphs.forEach(function (drawFn, i) {
                    drawFn(76 + i * 68);
                });

                const tex = new THREE.CanvasTexture(canvas);
                if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
                return tex;
            }
            const obeliskRuneTex = createObeliskRuneTexture();

            function setShadow(obj, cast, receive) {
                obj.traverse(function (child) {
                    if (child.isMesh) {
                        child.castShadow = cast !== false;
                        child.receiveShadow = receive !== false;
                    }
                });
            }

            // ==========================================
            // 5. PENCAHAYAAN MALAM DRAMATIS
            // ==========================================
            scene.add(new THREE.AmbientLight(0x202e4d, 0.36));
            scene.add(new THREE.HemisphereLight(0x5272a8, 0x162030, 0.52));

            const moonLight = new THREE.DirectionalLight(0xa8c4f8, 0.68);
            moonLight.position.set(16, 28, 14);
            moonLight.castShadow = true;
            moonLight.shadow.mapSize.width = 1024;
            moonLight.shadow.mapSize.height = 1024;
            moonLight.shadow.camera.near = 5;
            moonLight.shadow.camera.far = 65;
            moonLight.shadow.camera.left = -14;
            moonLight.shadow.camera.right = 14;
            moonLight.shadow.camera.top = 14;
            moonLight.shadow.camera.bottom = -14;
            moonLight.shadow.bias = -0.0005;
            scene.add(moonLight);

            // Cahaya emas hangat lembut dari lingkaran sihir altar (tanpa white blowout)
            const magicLight = new THREE.PointLight(0xe6a82e, 0.55, 10, 1.8);
            magicLight.position.set(0, 2.0, 0);
            scene.add(magicLight);

            // ==========================================
            // 6. PEMBANGUNAN DIORAMA
            // ==========================================
            const diorama = new THREE.Group();
            scene.add(diorama);
            const hitTargets = [];

            // A. Pulau Tanah & Rumput
            function buildIslandBase() {
                const island = new THREE.Group();
                const size = 18;
                const dirtGeo = new THREE.BoxGeometry(size, 2.1, size, 10, 2, 10);
                const pos = dirtGeo.attributes.position;
                for (let i = 0; i < pos.count; i++) {
                    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
                    if (y < 0) {
                        x *= 0.92; z *= 0.92;
                        y += Math.sin(x * 0.9) * Math.cos(z * 0.9) * 0.35 - Math.abs(Math.sin(x * 0.5 + z * 0.4)) * 0.35;
                    } else if (Math.abs(x) > size / 2 - 0.5 || Math.abs(z) > size / 2 - 0.5) {
                        x += Math.sin(z * 1.3) * 0.14;
                        z += Math.cos(x * 1.3) * 0.14;
                    }
                    pos.setXYZ(i, x, y, z);
                }
                dirtGeo.computeVertexNormals();
                const dirtMesh = new THREE.Mesh(dirtGeo, mats.dirtSide);
                dirtMesh.position.y = -1.25;
                island.add(dirtMesh);

                const grassGeo = new THREE.BoxGeometry(size + 0.3, 0.45, size + 0.3, 12, 1, 12);
                const gPos = grassGeo.attributes.position;
                for (let i = 0; i < gPos.count; i++) {
                    let x = gPos.getX(i), y = gPos.getY(i), z = gPos.getZ(i);
                    if (Math.abs(x) > size / 2 - 0.3 || Math.abs(z) > size / 2 - 0.3) {
                        x += Math.sin(z * 1.4) * 0.16;
                        z += Math.cos(x * 1.4) * 0.16;
                        if (y < 0) y -= Math.abs(Math.sin(x * 1.8 + z * 1.5)) * 0.18;
                    }
                    gPos.setXYZ(i, x, y, z);
                }
                grassGeo.computeVertexNormals();
                const grassMesh = new THREE.Mesh(grassGeo, mats.grassTop);
                grassMesh.position.y = -0.15;
                island.add(grassMesh);

                setShadow(island, true, true);
                diorama.add(island);
            }

            // B. Altar Batu Bundar & 6 Pilar Berantai
            let magicCircleMesh = null;
            let magicRingOuter = null;
            function buildCentralAltar() {
                const altar = new THREE.Group();
                const stepRadii = [4.9, 4.45, 4.0, 3.55];
                const stepHeight = 0.28;
                stepRadii.forEach(function (r, i) {
                    const step = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.08, stepHeight, 36), mats.altarStone);
                    step.position.y = stepHeight / 2 + i * stepHeight;
                    altar.add(step);
                });

                const topY = stepRadii.length * stepHeight;
                const deck = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.2, 0.14, 36), mats.altarDeckStone);
                deck.position.y = topY + 0.05;
                altar.add(deck);

                magicCircleMesh = new THREE.Mesh(
                    new THREE.PlaneGeometry(4.4, 4.4),
                    new THREE.MeshBasicMaterial({ map: magicTex, transparent: true, depthWrite: false, blending: THREE.NormalBlending, opacity: 0.88 })
                );
                magicCircleMesh.rotation.x = -Math.PI / 2;
                magicCircleMesh.position.y = topY + 0.14;
                altar.add(magicCircleMesh);

                magicRingOuter = new THREE.Mesh(
                    new THREE.RingGeometry(2.1, 2.22, 48),
                    new THREE.MeshBasicMaterial({ color: 0xe6a82e, transparent: true, opacity: 0.42, side: THREE.DoubleSide, blending: THREE.NormalBlending })
                );
                magicRingOuter.rotation.x = -Math.PI / 2;
                magicRingOuter.position.y = topY + 0.13;
                altar.add(magicRingOuter);

                for (let i = 0; i < 6; i++) {
                    const angle = (i * Math.PI * 2) / 6 + Math.PI / 6;
                    const pillarGroup = new THREE.Group();
                    pillarGroup.position.set(Math.cos(angle) * 3.8, 0, Math.sin(angle) * 3.8);
                    pillarGroup.rotation.y = -angle;

                    const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.3, 1.15), mats.altarStone);
                    baseBlock.position.y = 0.65;
                    pillarGroup.add(baseBlock);

                    const baseCap = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.16, 1.28), mats.ruinStone);
                    baseCap.position.y = 1.36;
                    pillarGroup.add(baseCap);

                    const shaftH = 2.6;
                    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, shaftH, 10), mats.pillarStone);
                    shaft.position.y = 1.44 + shaftH / 2;
                    pillarGroup.add(shaft);

                    const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.95), mats.ruinStone);
                    topCap.position.y = 1.44 + shaftH + 0.11;
                    pillarGroup.add(topCap);

                    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 6, 14), mats.chainMetal);
                    ring.rotation.x = Math.PI / 2;
                    ring.position.y = 1.44 + shaftH * 0.62;
                    pillarGroup.add(ring);

                    altar.add(pillarGroup);
                }

                // Rantai penghubung melengkung antar 6 pilar altar
                for (let i = 0; i < 6; i++) {
                    const a1 = (i * Math.PI * 2) / 6 + Math.PI / 6;
                    const a2 = (((i + 1) % 6) * Math.PI * 2) / 6 + Math.PI / 6;
                    const p1 = new THREE.Vector3(Math.cos(a1) * 3.8, 3.05, Math.sin(a1) * 3.8);
                    const p2 = new THREE.Vector3(Math.cos(a2) * 3.8, 3.05, Math.sin(a2) * 3.8);
                    const mid = p1.clone().add(p2).multiplyScalar(0.5);
                    mid.y -= 0.55;
                    const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
                    const chain = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.04, 6, false), mats.chainMetal);
                    altar.add(chain);
                }

                setShadow(altar, true, true);
                diorama.add(altar);
                hitTargets.push(altar);
            }

            // C. Gerbang Lengkung Batu Kuno 3D Berlumut & Portal Sihir Merah
            function createRedPortalVortexTexture() {
                const size = 256;
                const canvas = document.createElement('canvas');
                canvas.width = size;
                canvas.height = size;
                const ctx = canvas.getContext('2d');
                const cx = size / 2;
                const cy = size / 2;
                ctx.clearRect(0, 0, size, size);

                // Inti pusaran merah tua -> terang
                const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 122);
                g.addColorStop(0.0, 'rgba(255, 224, 228, 0.95)');
                g.addColorStop(0.18, 'rgba(255, 38, 60, 0.9)');
                g.addColorStop(0.55, 'rgba(135, 12, 28, 0.82)');
                g.addColorStop(0.88, 'rgba(55, 4, 14, 0.55)');
                g.addColorStop(1.0, 'rgba(30, 0, 8, 0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(cx, cy, 122, 0, Math.PI * 2);
                ctx.fill();

                // Lengan spiral merah menyala
                for (let s = 0; s < 5; s++) {
                    const baseA = (s / 5) * Math.PI * 2;
                    ctx.strokeStyle = s % 2 === 0 ? 'rgba(255, 198, 206, 0.85)' : 'rgba(255, 48, 68, 0.72)';
                    ctx.lineWidth = s % 2 === 0 ? 7 : 4.5;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    for (let k = 0; k <= 34; k++) {
                        const t = k / 34;
                        const a = baseA + t * Math.PI * 2.4;
                        const r = 8 + t * 108;
                        const px = cx + Math.cos(a) * r;
                        const py = cy + Math.sin(a) * r;
                        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                    }
                    ctx.stroke();
                }

                // Tanda rune kecil melayang di sekitar pusaran
                ctx.fillStyle = 'rgba(255, 232, 236, 0.92)';
                for (let i = 0; i < 8; i++) {
                    const ra = (i / 8) * Math.PI * 2;
                    const rx = cx + Math.cos(ra) * 72;
                    const ry = cy + Math.sin(ra) * 72;
                    ctx.fillRect(rx - 2.5, ry - 6, 5, 12);
                    ctx.fillRect(rx - 6, ry - 1.5, 12, 3);
                }

                const tex = new THREE.CanvasTexture(canvas);
                if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
                return tex;
            }

            let portalGateGroup = null;
            let portalVortexOuter = null;
            let portalVortexInner = null;
            let portalRimMesh = null;
            let portalEmbers = null;
            const portalEmberCount = 24;
            const portalEmberSpeeds = [];
            const portalRuneMats = [];
            let portalLight = null;
            const portalWorldCenter = new THREE.Vector3(0, 0, -8);
            let portalToastCooldown = 0;
            let portalTravelling = false;
            let portalToastTimer = null;

            // State machine portal 3D halus: dormant -> active (fade & scale in + idle pulse)
            const portalState = {
                active: false,
                blend: 0 // 0 = dormant, 1 = active full
            };

            function triggerPortalOpen() {
                portalState.active = true;
            }

            function buildStoneArch() {
                const arch = new THREE.Group();
                arch.position.set(-7.4, 0.1, 7.4);
                arch.rotation.y = Math.atan2(0 - arch.position.x, 0 - arch.position.z); // hadap ke tengah pulau
                portalGateGroup = arch;

                const ivyDarkMat = new THREE.MeshStandardMaterial({ color: 0x264820, roughness: 0.92, metalness: 0.0 });
                const ivyMidMat = new THREE.MeshStandardMaterial({ color: 0x3b6830, roughness: 0.88, metalness: 0.0 });
                const ivyLightMat = new THREE.MeshStandardMaterial({ color: 0x52823d, roughness: 0.86, metalness: 0.0 });

                // 1. Tangga batu pipih & bongkahan batu berlumut di kanan-kiri ambang
                const steps = [
                    { w: 3.1, h: 0.14, d: 1.5, y: 0.07, z: 0.65 },
                    { w: 2.6, h: 0.14, d: 1.15, y: 0.21, z: 0.35 },
                    { w: 2.2, h: 0.12, d: 0.9, y: 0.34, z: 0.05 }
                ];
                steps.forEach(function (s) {
                    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), mats.ruinStone);
                    stepMesh.position.set(0, s.y, s.z);
                    arch.add(stepMesh);
                });

                const boulders = [
                    { x: -1.65, y: 0.24, z: 0.45, s: 0.42 },
                    { x: 1.75, y: 0.22, z: 0.52, s: 0.38 },
                    { x: -1.4, y: 0.16, z: 1.05, s: 0.28 },
                    { x: 1.48, y: 0.18, z: 1.02, s: 0.31 }
                ];
                boulders.forEach(function (b, idx) {
                    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(b.s, 0), mats.ruinStone);
                    rock.scale.set(1.2, 0.72, 1.0);
                    rock.position.set(b.x, b.y, b.z);
                    rock.rotation.set(0.2 * idx, 0.7 * idx, 0.1);
                    arch.add(rock);
                });

                // 2. Dua Pilar Kiri & Kanan dengan Plinth Base & Cornice Capital
                function addPillar(side) {
                    const px = side * 1.12;
                    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.32, 0.86), mats.altarStone);
                    plinth.position.set(px, 0.16, 0);
                    arch.add(plinth);

                    for (let i = 0; i < 4; i++) {
                        const bw = 0.68 + (i % 2) * 0.04;
                        const block = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.52, 0.68), mats.ruinStone);
                        block.position.set(px, 0.58 + i * 0.52, 0);
                        block.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.04;
                        arch.add(block);
                        hitTargets.push(block);
                    }

                    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.22, 0.86), mats.altarStone);
                    cap.position.set(px, 2.46, 0);
                    arch.add(cap);
                }
                addPillar(-1);
                addPillar(1);

                // 3. Cincin Lengkung Batu Voussoir + Aksen Rune Merah Terukir
                portalRuneMats.length = 0;
                const vCount = 9;
                const archCy = 2.48;
                const archR = 1.12;
                for (let i = 0; i < vCount; i++) {
                    // 0 -> Math.PI agar Math.sin(a) positif dan melengkung ke atas (∩)
                    const a = ((i + 0.5) / vCount) * Math.PI;
                    const vx = Math.cos(a) * archR;
                    const vy = archCy + Math.sin(a) * archR;

                    const voussoir = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.66), mats.ruinStone);
                    voussoir.position.set(vx, vy, 0);
                    voussoir.rotation.z = a - Math.PI / 2;
                    arch.add(voussoir);
                    hitTargets.push(voussoir);

                    // Rune merah kecil terukir di sisi dalam lengkungan
                    const runeMat = new THREE.MeshStandardMaterial({
                        color: 0x450a0a,
                        emissive: 0xff1e34,
                        emissiveIntensity: 0.08,
                        roughness: 0.4
                    });
                    portalRuneMats.push(runeMat);
                    const runeBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.05), runeMat);
                    runeBar.position.set(Math.cos(a) * (archR - 0.14), archCy + Math.sin(a) * (archR - 0.14), 0.34);
                    runeBar.rotation.z = a - Math.PI / 2;
                    arch.add(runeBar);
                }

                // 4. Dinding Batu Runtuh Asimetris di Sisi Kanan
                const rightWallBlocks = [
                    { x: 1.78, y: 0.62, z: -0.04, w: 0.68, h: 0.85, d: 0.62 },
                    { x: 1.86, y: 1.38, z: -0.02, w: 0.56, h: 0.72, d: 0.58 },
                    { x: 1.72, y: 2.02, z: -0.05, w: 0.62, h: 0.58, d: 0.54 },
                    { x: 2.28, y: 0.42, z: -0.08, w: 0.52, h: 0.68, d: 0.5 }
                ];
                rightWallBlocks.forEach(function (rb) {
                    const m = new THREE.Mesh(new THREE.BoxGeometry(rb.w, rb.h, rb.d), mats.ruinStone);
                    m.position.set(rb.x, rb.y, rb.z);
                    arch.add(m);
                    hitTargets.push(m);
                });

                // 5. Gugusan Tanaman Rambat Ivy Hijau 3D
                const ivyClusters = [
                    // Puncak lengkungan
                    [-0.85, 3.38, 0.34, 0.28], [-0.45, 3.68, 0.3, 0.32], [0.02, 3.82, 0.28, 0.36],
                    [0.48, 3.64, 0.32, 0.3], [0.88, 3.32, 0.28, 0.26],
                    // Merambat turun di pilar kiri
                    [-1.32, 2.75, 0.34, 0.26], [-1.38, 2.35, 0.32, 0.24], [-1.35, 1.92, 0.33, 0.25],
                    [-1.4, 1.48, 0.3, 0.22], [-1.36, 1.05, 0.32, 0.2],
                    // Merambat di dinding runtuh kanan
                    [1.76, 2.22, 0.32, 0.26], [1.94, 1.82, 0.3, 0.28], [2.02, 1.38, 0.28, 0.25],
                    [1.92, 0.92, 0.3, 0.22]
                ];
                ivyClusters.forEach(function (c, i) {
                    const mat = i % 3 === 0 ? ivyLightMat : (i % 2 === 0 ? ivyMidMat : ivyDarkMat);
                    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(c[3], 0), mat);
                    puff.scale.set(1.15, 0.85, 0.72);
                    puff.position.set(c[0], c[1], c[2]);
                    puff.rotation.set(i * 0.4, i * 0.9, i * 0.3);
                    arch.add(puff);
                });

                // 6. Portal Sihir Merah 3D Berlapis di Dalam Bukaan Gerbang
                const vortexTex = createRedPortalVortexTexture();
                portalVortexOuter = new THREE.Mesh(
                    new THREE.PlaneGeometry(1.88, 2.72),
                    new THREE.MeshBasicMaterial({
                        map: vortexTex,
                        transparent: true,
                        opacity: 0,
                        blending: THREE.AdditiveBlending,
                        depthWrite: false,
                        side: THREE.DoubleSide
                    })
                );
                portalVortexOuter.position.set(0, 1.72, 0);
                arch.add(portalVortexOuter);

                portalVortexInner = new THREE.Mesh(
                    new THREE.PlaneGeometry(1.42, 2.18),
                    new THREE.MeshBasicMaterial({
                        map: vortexTex,
                        color: 0xff9aa5,
                        transparent: true,
                        opacity: 0,
                        blending: THREE.AdditiveBlending,
                        depthWrite: false,
                        side: THREE.DoubleSide
                    })
                );
                portalVortexInner.position.set(0, 1.72, 0.03);
                arch.add(portalVortexInner);

                portalRimMesh = new THREE.Mesh(
                    new THREE.TorusGeometry(0.92, 0.045, 8, 36),
                    new THREE.MeshBasicMaterial({
                        color: 0xff2a3c,
                        transparent: true,
                        opacity: 0,
                        blending: THREE.AdditiveBlending,
                        depthWrite: false
                    })
                );
                portalRimMesh.scale.set(1.0, 1.44, 1.0);
                portalRimMesh.position.set(0, 1.72, 0.04);
                arch.add(portalRimMesh);

                // Partikel bara api merah naik di sekitar gerbang
                const peGeo = new THREE.BufferGeometry();
                const pePos = new Float32Array(portalEmberCount * 3);
                portalEmberSpeeds.length = 0;
                for (let i = 0; i < portalEmberCount; i++) {
                    pePos[i * 3] = (Math.random() - 0.5) * 2.1;
                    pePos[i * 3 + 1] = 0.4 + Math.random() * 2.8;
                    pePos[i * 3 + 2] = (Math.random() - 0.5) * 0.7;
                    portalEmberSpeeds.push(0.45 + Math.random() * 0.75);
                }
                peGeo.setAttribute('position', new THREE.BufferAttribute(pePos, 3));
                portalEmbers = new THREE.Points(
                    peGeo,
                    new THREE.PointsMaterial({
                        color: 0xff5c6f,
                        size: 0.14,
                        transparent: true,
                        opacity: 0,
                        blending: THREE.AdditiveBlending,
                        depthWrite: false
                    })
                );
                arch.add(portalEmbers);

                // Cahaya merah lembut memantul ke tangga batu
                portalLight = new THREE.PointLight(0xff2a3c, 0, 7.5, 1.6);
                portalLight.position.set(0, 1.55, 0.85);
                arch.add(portalLight);

                setShadow(arch, true, true);
                portalWorldCenter.set(arch.position.x, 1.35, arch.position.z);
                diorama.add(arch);
            }

            // D. Sumur Batu Kecil
            function buildStoneWell() {
                const well = new THREE.Group();
                well.position.set(0.4, 0.05, 6.2);

                const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.55, 0.1, 14), mats.ruinStone);
                base.position.y = 0.05;
                well.add(base);

                const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.0, 0.85, 16, 1, true), mats.wellStone);
                rim.position.y = 0.48;
                well.add(rim);

                const innerRim = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.78, 0.85, 16, 1, true), mats.altarDeckStone);
                innerRim.position.y = 0.48;
                well.add(innerRim);

                const topCap = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.14, 8, 24), mats.wellStone);
                topCap.rotation.x = Math.PI / 2;
                topCap.position.y = 0.88;
                well.add(topCap);

                const water = new THREE.Mesh(new THREE.CircleGeometry(0.76, 18), mats.wellWater);
                water.rotation.x = -Math.PI / 2;
                water.position.y = 0.62;
                well.add(water);

                setShadow(well, true, true);
                diorama.add(well);
                hitTargets.push(well);
            }

            // E. Dinding & Puing Reruntuhan Samping
            function buildRuins() {
                const ruins = new THREE.Group();

                const wallBlocks = [
                    { x: 5.8, y: 0.9, z: -3.2, w: 0.9, h: 1.8, d: 2.2, ry: 0.25 },
                    { x: 6.1, y: 0.55, z: -1.6, w: 0.85, h: 1.1, d: 1.2, ry: 0.12 },
                    { x: -6.4, y: 0.75, z: -2.4, w: 0.85, h: 1.5, d: 1.6, ry: -0.2 },
                    { x: -6.2, y: 0.45, z: -0.9, w: 0.75, h: 0.9, d: 0.9, ry: 0.15 },
                    { x: 3.4, y: 0.65, z: -6.2, w: 1.9, h: 1.3, d: 0.85, ry: -0.18 },
                    { x: -1.8, y: 0.48, z: -6.8, w: 1.3, h: 0.95, d: 0.8, ry: 0.1 }
                ];
                wallBlocks.forEach(function (b) {
                    const block = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mats.ruinStone);
                    block.position.set(b.x, b.y, b.z);
                    block.rotation.y = b.ry;
                    ruins.add(block);
                });

                const brokenPillars = [
                    { x: 5.2, z: 1.2, h: 1.45 },
                    { x: -5.4, z: 2.2, h: 1.1 }
                ];
                brokenPillars.forEach(function (p) {
                    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, p.h, 10), mats.pillarStone);
                    shaft.position.set(p.x, p.h / 2 + 0.05, p.z);
                    ruins.add(shaft);
                });

                setShadow(ruins, true, true);
                diorama.add(ruins);
                hitTargets.push(ruins);
            }

            // F. Tugu Obelisk Obsidian Kuno (Menggantikan Pohon Tua)
            let obeliskDebris = [];
            let obeliskLight = null;
            function buildObelisk() {
                const obelisk = new THREE.Group();
                obelisk.position.set(-5.8, 0.05, -6.0);
                // Hadapkan sisi depan ber-rune ke arah altar / kamera depan
                obelisk.rotation.y = Math.PI * 0.25;

                const obsidianMat = new THREE.MeshStandardMaterial({
                    color: 0x1b2030,
                    roughness: 0.78,
                    metalness: 0.22,
                    flatShading: true
                });
                const obsidianDarkMat = new THREE.MeshStandardMaterial({
                    color: 0x121622,
                    roughness: 0.85,
                    metalness: 0.18,
                    flatShading: true
                });

                // Badan utama tugu obsidian sedikit meruncing (faceted 4-sided shaft)
                const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.96, 4.9, 4), obsidianMat);
                shaft.position.y = 2.55;
                shaft.rotation.y = Math.PI / 4;
                obelisk.add(shaft);

                // Puncak piramida runcing (pyramidion)
                const pyramidion = new THREE.Mesh(new THREE.ConeGeometry(0.66, 1.35, 4), obsidianMat);
                pyramidion.position.y = 5.65;
                pyramidion.rotation.y = Math.PI / 4;
                obelisk.add(pyramidion);

                // Panel rune cyan menyala di sisi depan tugu (tajam & tidak silau)
                const runePlaneMat = new THREE.MeshStandardMaterial({
                    map: obeliskRuneTex,
                    emissive: 0x00c8ff,
                    emissiveMap: obeliskRuneTex,
                    emissiveIntensity: 1.05,
                    transparent: true,
                    alphaTest: 0.05,
                    depthWrite: false,
                    roughness: 0.4,
                    side: THREE.DoubleSide
                });
                const runeFront = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 4.15), runePlaneMat);
                runeFront.position.set(0, 2.7, 0.62);
                runeFront.rotation.x = -0.055;
                obelisk.add(runeFront);

                // Aksen rune lebih tipis di sisi samping
                const runeSide = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 3.6), runePlaneMat);
                runeSide.position.set(0.62, 2.6, 0);
                runeSide.rotation.y = Math.PI / 2;
                runeSide.rotation.z = 0.055;
                obelisk.add(runeSide);

                // Serpihan batu obsidian tajam & reruntuhan di sekitar dasar tugu
                const shards = [
                    { x: -1.15, y: 0.55, z: 0.35, sx: 0.48, sy: 1.5, sz: 0.38, rx: 0.15, rz: 0.42 },
                    { x: 1.2,   y: 0.48, z: -0.25, sx: 0.44, sy: 1.35, sz: 0.35, rx: -0.1, rz: -0.48 },
                    { x: -0.55, y: 0.25, z: 0.95, sx: 0.45, sy: 0.65, sz: 0.4, rx: 0.35, rz: 0.22 },
                    { x: 0.68,  y: 0.28, z: 0.82, sx: 0.38, sy: 0.72, sz: 0.34, rx: 0.25, rz: -0.3 },
                    { x: 0.1,   y: 0.22, z: -1.05, sx: 0.55, sy: 0.68, sz: 0.45, rx: -0.3, rz: 0.12 },
                    { x: -0.95, y: 0.2,  z: -0.65, sx: 0.42, sy: 0.55, sz: 0.36, rx: -0.22, rz: 0.35 }
                ];
                shards.forEach(function (s, idx) {
                    const shard = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 0), idx % 2 === 0 ? obsidianDarkMat : obsidianMat);
                    shard.scale.set(s.sx, s.sy, s.sz);
                    shard.position.set(s.x, s.y, s.z);
                    shard.rotation.set(s.rx, idx * 0.8, s.rz);
                    obelisk.add(shard);
                });

                // 6 serpihan batu obsidian kecil melayang & mengorbit di sekitar tugu
                obeliskDebris = [];
                for (let i = 0; i < 6; i++) {
                    const angle = (i / 6) * Math.PI * 2;
                    const radius = 1.45 + (i % 2) * 0.35;
                    const baseY = 1.35 + (i % 3) * 1.15;
                    const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + (i % 3) * 0.05, 0), obsidianDarkMat);
                    chunk.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
                    chunk.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
                    chunk.userData = {
                        angle: angle,
                        radius: radius,
                        baseY: baseY,
                        speed: 0.28 + (i % 3) * 0.09,
                        bobSpeed: 1.6 + (i % 2) * 0.7,
                        phase: i * 1.1
                    };
                    obelisk.add(chunk);
                    obeliskDebris.push(chunk);
                }

                // Cahaya cyan lembut di dekat rune obelisk
                obeliskLight = new THREE.PointLight(0x22d3ee, 0.8, 6, 1.6);
                obeliskLight.position.set(0.3, 2.8, 1.3);
                obelisk.add(obeliskLight);

                setShadow(obelisk, true, true);
                diorama.add(obelisk);
                hitTargets.push(shaft);
                hitTargets.push(pyramidion);
            }

            // Rumput GLB: 9 varian, di-instance per varian (maks. 9 draw call), tanpa bayangan (cutout)
            const grassTexImg = new Image();
            const grassTex = new THREE.Texture(grassTexImg);
            grassTex.flipY = false;
            if (THREE.sRGBEncoding !== undefined) grassTex.encoding = THREE.sRGBEncoding;
            grassTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
            grassTexImg.onload = function () { grassTex.needsUpdate = true; };
            grassTexImg.src = GRASS_TEX_URI;
            const grassMat = new THREE.MeshStandardMaterial({
                map: grassTex,
                alphaTest: 0.5,
                side: THREE.DoubleSide,
                roughness: 1.0,
                metalness: 0.0
            });

            function b64Buffer(b64) {
                const bin = atob(b64);
                const u8 = new Uint8Array(bin.length);
                for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
                return u8.buffer;
            }
            const grassGeos = GRASS_TUFTS.map(function (t) {
                const g = new THREE.BufferGeometry();
                g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b64Buffer(t.p)), 3));
                g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b64Buffer(t.n)), 3));
                g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b64Buffer(t.u)), 2));
                g.setIndex(new THREE.BufferAttribute(new Uint16Array(b64Buffer(t.i)), 1));
                g.computeBoundingSphere();
                return g;
            });

            function buildGrassTufts(spots) {
                let seed = 20260;
                const rand = function () {
                    seed = (seed * 1664525 + 1013904223) >>> 0;
                    return seed / 4294967296;
                };
                const perVariant = grassGeos.map(function () { return []; });
                const dummy = new THREE.Object3D();
                spots.forEach(function (sp) {
                    for (let k = 0; k < 4; k++) {
                        const v = Math.floor(rand() * grassGeos.length);
                        const ang = rand() * Math.PI * 2;
                        const rad = 0.1 + rand() * 0.5;
                        const sc = sp[2] * (1.0 + rand() * 0.6);
                        dummy.position.set(sp[0] + Math.cos(ang) * rad, 0.06, sp[1] + Math.sin(ang) * rad);
                        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
                        dummy.scale.set(sc, sc * (0.9 + rand() * 0.3), sc);
                        dummy.updateMatrix();
                        perVariant[v].push(dummy.matrix.clone());
                    }
                });
                const grassGroup = new THREE.Group();
                perVariant.forEach(function (mats, v) {
                    if (!mats.length) return;
                    const im = new THREE.InstancedMesh(grassGeos[v], grassMat, mats.length);
                    mats.forEach(function (m, i) { im.setMatrixAt(i, m); });
                    im.instanceMatrix.needsUpdate = true;
                    im.castShadow = false;
                    im.receiveShadow = true;
                    im.frustumCulled = false;
                    grassGroup.add(im);
                });
                diorama.add(grassGroup);
            }

            // G. Jalan Setapak & Semak
            function buildFoliageAndPath() {
                const group = new THREE.Group();
                const tiles = [
                    [-4.8, 7.2, 0.9, 0.65, 0.1], [-4.4, 6.2, 0.8, 0.7, -0.15],
                    [-3.6, 5.2, 0.75, 0.6, 0.2], [-2.5, 5.8, 0.8, 0.6, -0.1],
                    [2.8, 5.2, 0.85, 0.65, 0.3], [3.8, 4.5, 0.75, 0.55, -0.2],
                    [5.2, 3.2, 0.9, 0.7, 0.1], [5.8, 2.0, 0.7, 0.6, 0.4]
                ];
                tiles.forEach(function (t) {
                    const tile = new THREE.Mesh(new THREE.BoxGeometry(t[2], 0.1, t[3]), mats.ruinStone);
                    tile.position.set(t[0], 0.08, t[1]);
                    tile.rotation.y = t[4];
                    group.add(tile);
                });

                const bushes = [
                    [-6.2, 1.8, 0.9], [-6.6, 2.6, 0.65], [6.2, 4.8, 0.85],
                    [5.8, -5.5, 1.0], [3.5, -6.5, 0.8], [-3.2, -6.8, 0.75],
                    [2.6, 7.2, 0.7], [-2.8, 7.0, 0.65]
                ];
                // Rumput stylized (GLB PolyOne Studio, CC-BY 4.0): tiap titik = rumpun 4 tuft acak
                buildGrassTufts(bushes);

                const rocks = [
                    [-5.6, -1.5, 0.65], [-5.0, -1.1, 0.42], [5.5, -2.5, 0.7], [5.9, -1.8, 0.4]
                ];
                rocks.forEach(function (rData) {
                    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rData[2], 0), mats.whiteRock);
                    r.scale.set(1.2, 0.75, 1.0);
                    r.position.set(rData[0], rData[2] * 0.38, rData[1]);
                    group.add(r);
                });

                function addAgave(x, z, scale) {
                    const agave = new THREE.Group();
                    agave.position.set(x, 0.06, z);
                    agave.scale.setScalar(scale);
                    for (let i = 0; i < 8; i++) {
                        const a = (i / 8) * Math.PI * 2;
                        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.15, 4), mats.agave);
                        blade.position.set(Math.cos(a) * 0.3, 0.42, Math.sin(a) * 0.3);
                        blade.rotation.z = -Math.cos(a) * 0.65;
                        blade.rotation.x = Math.sin(a) * 0.65;
                        agave.add(blade);
                    }
                    group.add(agave);
                }
                addAgave(-6.5, 0.6, 0.9);
                addAgave(6.4, -3.5, 1.0);
                addAgave(4.8, 6.2, 0.75);

                setShadow(group, true, true);
                diorama.add(group);
            }

            // H. Partikel Sihir Emas di Atas Altar
            const particleCount = 46;
            const pGeo = new THREE.BufferGeometry();
            const pPositions = new Float32Array(particleCount * 3);
            const pSpeeds = [];
            for (let i = 0; i < particleCount; i++) {
                const a = Math.random() * Math.PI * 2;
                const r = Math.random() * 2.4;
                pPositions[i * 3] = Math.cos(a) * r;
                pPositions[i * 3 + 1] = 1.25 + Math.random() * 4.2;
                pPositions[i * 3 + 2] = Math.sin(a) * r;
                pSpeeds.push(0.35 + Math.random() * 0.55);
            }
            pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
            const magicParticles = new THREE.Points(
                pGeo,
                new THREE.PointsMaterial({ color: 0xffe07d, size: 0.16, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
            );
            diorama.add(magicParticles);

            // I. Karakter Pemain: Penyihir Gothic + Sayap Iblis + Laser Sihir Merah
            let playerGroup, playerBodyGroup, pLeftLeg, pRightLeg, pLeftArm, pRightArm, pCloak, pHalo;
            let attackGroup, atkCircleOuter, atkCircleInner, atkBeamCore, atkBeamGlow, atkLight, atkSparks;
            let flyFxGroup, flyGroundRing, flyOrbitRings, flyWingLeft, flyWingRight, flySparkles, flyLight, flyStaffFlare;
            const flySparkleCount = 34;
            const flySparkleSpeeds = [];
            const atkSparkCount = 32;
            const atkSparkVel = [];
            const playerState = {
                speed: 4.5,
                walkTime: 0,
                boundLimit: 60,
                isAttacking: false,
                attackTime: 0,
                attackDuration: 0.72,
                isFlying: false,
                flyBlend: 0,
                flyHeight: 1.55,
                hp: 100,
                maxHp: 100,
                mp: 100,
                maxMp: 100,
                stamina: 100,
                maxStamina: 100,
                isDodging: false,
                dodgeTime: 0,
                dodgeDuration: 0.24,
                dodgeDir: new THREE.Vector3(0, 0, 1)
            };

            function buildPlayer() {
                playerGroup = new THREE.Group();
                                const cameFromIndex = new URLSearchParams(location.search).get('from') === 'index';
                playerGroup.position.set(0, 1.3, cameFromIndex ? -3 : 12);
                playerGroup.scale.set(0.68, 0.68, 0.68);

                playerBodyGroup = new THREE.Group();
                playerGroup.add(playerBodyGroup);

                const robeMat = new THREE.MeshStandardMaterial({ map: robeTex, roughness: 0.85, side: THREE.DoubleSide });
                const blackClothMat = new THREE.MeshStandardMaterial({ color: 0x16131a, roughness: 0.88, side: THREE.DoubleSide });
                const charcoalMat = new THREE.MeshStandardMaterial({ color: 0x201c26, roughness: 0.84, side: THREE.DoubleSide });
                const hairMat = new THREE.MeshStandardMaterial({ color: 0x151118, roughness: 0.72, side: THREE.DoubleSide });
                const skinMat = new THREE.MeshStandardMaterial({ color: 0xf6e6e1, roughness: 0.68 });
                const redGlowMat = new THREE.MeshBasicMaterial({ color: 0xff1a1a });
                const redEmissiveMat = new THREE.MeshStandardMaterial({ color: 0xff1a1a, emissive: 0xcc1118, emissiveIntensity: 0.85, roughness: 0.35 });
                const redTrimMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55, emissive: 0x6b0c14, emissiveIntensity: 0.55 });
                const silverTrimMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.42, metalness: 0.65 });
                const darkStaffMat = new THREE.MeshStandardMaterial({ color: 0x1b1620, roughness: 0.45, metalness: 0.5 });
                const bootMat = new THREE.MeshStandardMaterial({ color: 0x17131a, roughness: 0.78 });
                const soleMat = new THREE.MeshStandardMaterial({ color: 0x0d0a0f, roughness: 0.9 });

                // 1. Kaki (Matte Black Stockings) & Chunky Ankle Boots dengan Tali Merah
                function createLeg(xOffset) {
                    const leg = new THREE.Group();
                    leg.position.set(xOffset, 0.46, 0);

                    const stocking = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.32, 10), blackClothMat);
                    stocking.position.y = -0.15;
                    leg.add(stocking);

                    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.076, 0.08, 10), bootMat);
                    cuff.position.y = -0.26;
                    leg.add(cuff);

                    const bootUpper = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.14, 0.21), bootMat);
                    bootUpper.position.set(0, -0.35, 0.03);
                    leg.add(bootUpper);

                    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.055, 0.235), soleMat);
                    bootSole.position.set(0, -0.43, 0.035);
                    leg.add(bootSole);

                    // Tali sepatu merah menyala (lacing)
                    for (let i = 0; i < 3; i++) {
                        const lace = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.016, 0.02), redEmissiveMat);
                        lace.position.set(0, -0.29 - i * 0.035, 0.132);
                        leg.add(lace);
                    }
                    return leg;
                }
                pLeftLeg = createLeg(-0.11);
                pRightLeg = createLeg(0.11);
                playerBodyGroup.add(pLeftLeg, pRightLeg);

                // 2. Gaun Gothic Berlapis (Bell-Shaped Flared Robe + Front Tabard Cross + Capelet)
                const innerSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.48, 0.72, 20, 1, true), blackClothMat);
                innerSkirt.position.y = 0.72;
                playerBodyGroup.add(innerSkirt);

                const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.56, 0.78, 24, 1, true), robeMat);
                skirt.position.y = 0.74;
                skirt.rotation.y = Math.PI;
                playerBodyGroup.add(skirt);
                pCloak = skirt;

                // Tabard hitam vertikal depan dengan emblem lingkaran-dan-salib merah menyala
                const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.66, 0.03), charcoalMat);
                tabard.position.set(0, 0.74, 0.31);
                tabard.rotation.x = -0.24;
                playerBodyGroup.add(tabard);

                const tabardRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.01, 6, 16), redEmissiveMat);
                tabardRing.position.set(0, 0.94, 0.27);
                playerBodyGroup.add(tabardRing);

                const tabardCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.34, 0.016), redEmissiveMat);
                tabardCrossV.position.set(0, 0.78, 0.315);
                tabardCrossV.rotation.x = -0.24;
                playerBodyGroup.add(tabardCrossV);

                const tabardCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.016), redEmissiveMat);
                tabardCrossH.position.set(0, 0.69, 0.34);
                tabardCrossH.rotation.x = -0.24;
                playerBodyGroup.add(tabardCrossH);

                // Shoulder Capelet dengan trim abu-abu perak gothic
                const capelet = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.39, 0.28, 18), charcoalMat);
                capelet.position.y = 1.06;
                playerBodyGroup.add(capelet);
                const capeSilverTrim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.018, 6, 20), silverTrimMat);
                capeSilverTrim.rotation.x = Math.PI / 2;
                capeSilverTrim.position.y = 0.93;
                playerBodyGroup.add(capeSilverTrim);
                const capeRedTrim = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.012, 6, 20), redTrimMat);
                capeRedTrim.rotation.x = Math.PI / 2;
                capeRedTrim.position.y = 0.95;
                playerBodyGroup.add(capeRedTrim);

                // 3. Lengan Lonceng Lebar (Bell Sleeves) & Signature Crosshair Staff di Tangan Kiri
                function createArm(xOffset, hasStaff) {
                    const arm = new THREE.Group();
                    arm.position.set(xOffset, 1.02, 0);

                    const sleeve = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.46, 12), robeMat);
                    sleeve.position.y = -0.21;
                    sleeve.rotation.z = xOffset < 0 ? -0.24 : 0.24;
                    arm.add(sleeve);

                    const sleeveTrim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.02, 6, 14), redTrimMat);
                    sleeveTrim.rotation.x = Math.PI / 2;
                    sleeveTrim.position.set(xOffset < 0 ? -0.055 : 0.055, -0.4, 0);
                    arm.add(sleeveTrim);

                    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), skinMat);
                    hand.position.set(xOffset < 0 ? -0.065 : 0.065, -0.44, 0.03);
                    arm.add(hand);

                    if (hasStaff) {
                        const staffGroup = new THREE.Group();
                        staffGroup.position.set(-0.11, -0.34, 0.12);
                        staffGroup.rotation.x = 0.08;

                        // Batang hitam panjang
                        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 2.15, 10), darkStaffMat);
                        pole.position.y = 0.28;
                        staffGroup.add(pole);

                        // Cincin ornamen bertingkat di batang
                        [-0.58, -0.46, 0.88, 1.0].forEach(function (cy, idx) {
                            const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.045 + (idx % 2) * 0.015, 0.038, 0.045, 8), idx % 2 === 0 ? darkStaffMat : redTrimMat);
                            collar.position.y = cy;
                            staffGroup.add(collar);
                        });

                        // Ujung tombak berlian merah di bawah
                        const bottomTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), redEmissiveMat);
                        bottomTip.scale.set(0.75, 2.2, 0.55);
                        bottomTip.position.y = -0.86;
                        staffGroup.add(bottomTip);

                        // Kepala tongkat crosshair merah menyala dengan 4 duri kardinal + tetesan energi
                        const headGroup = new THREE.Group();
                        headGroup.position.y = 1.38;
                        headGroup.add(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.026, 8, 24), redEmissiveMat));

                        const innerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), redGlowMat);
                        headGroup.add(innerCore);

                        const topSpike = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.36, 4), redEmissiveMat);
                        topSpike.position.y = 0.32;
                        headGroup.add(topSpike);

                        const leftSpike = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.24, 4), redEmissiveMat);
                        leftSpike.rotation.z = Math.PI / 2;
                        leftSpike.position.x = -0.26;
                        headGroup.add(leftSpike);

                        const rightSpike = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.24, 4), redEmissiveMat);
                        rightSpike.rotation.z = -Math.PI / 2;
                        rightSpike.position.x = 0.26;
                        headGroup.add(rightSpike);

                        const bottomSpike = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.16, 4), redEmissiveMat);
                        bottomSpike.rotation.z = Math.PI;
                        bottomSpike.position.y = -0.24;
                        headGroup.add(bottomSpike);

                        // Tetesan merah melayang di bawah kepala tongkat
                        [[-0.14, -0.28], [0.15, -0.24], [0.06, -0.36]].forEach(function (d) {
                            const drop = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.06, 5), redGlowMat);
                            drop.rotation.x = Math.PI;
                            drop.position.set(d[0], d[1], 0);
                            headGroup.add(drop);
                        });

                        staffGroup.add(headGroup);
                        arm.add(staffGroup);
                    }
                    return arm;
                }
                pLeftArm = createArm(-0.26, true);
                pRightArm = createArm(0.26, false);
                playerBodyGroup.add(pLeftArm, pRightArm);

                // 4. Kepala, Anting Merah Kecil, Scarf Tinggi (Mask Collar) dengan Gesper Perak
                const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 20, 18), skinMat);
                head.position.set(0, 1.35, 0.02);
                playerBodyGroup.add(head);

                [-0.22, 0.22].forEach(function (ex) {
                    const earring = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), redGlowMat);
                    earring.position.set(ex, 1.24, 0.04);
                    playerBodyGroup.add(earring);
                });

                // High Black Scarf / Mask Collar menutupi hidung, mulut & dagu
                const maskCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.248, 0.232, 0.2, 18), charcoalMat);
                maskCollar.position.set(0, 1.24, 0.03);
                playerBodyGroup.add(maskCollar);
                const collarTrim = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.012, 6, 18), silverTrimMat);
                collarTrim.rotation.x = Math.PI / 2;
                collarTrim.position.set(0, 1.33, 0.03);
                playerBodyGroup.add(collarTrim);
                // Gesper / buckle perak di sisi depan scarf
                [-0.08, 0.08].forEach(function (bx) {
                    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.026, 0.022), silverTrimMat);
                    buckle.position.set(bx, 1.23, 0.265);
                    playerBodyGroup.add(buckle);
                });

                // Mata merah bercahaya besar dengan tekstur cincin konsentris
                const eyeMat = new THREE.MeshBasicMaterial({ map: lunaraEyeTex, transparent: true, side: THREE.DoubleSide });
                const eyeL = new THREE.Mesh(new THREE.PlaneGeometry(0.095, 0.11), eyeMat);
                eyeL.position.set(-0.085, 1.385, 0.245);
                eyeL.rotation.y = -0.18;
                const eyeR = new THREE.Mesh(new THREE.PlaneGeometry(0.095, 0.11), eyeMat);
                eyeR.position.set(0.085, 1.385, 0.245);
                eyeR.rotation.y = 0.18;
                playerBodyGroup.add(eyeL, eyeR);

                // 5. Rambut Hitam Panjang Berlapis (Poni Depan, Side Locks, Back Hair Mengalir)
                const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.258, 20, 16), hairMat);
                hairTop.position.set(0, 1.39, -0.01);
                playerBodyGroup.add(hairTop);

                const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.13, 0.12), hairMat);
                bangs.position.set(0, 1.48, 0.18);
                playerBodyGroup.add(bangs);

                // Side locks membingkai wajah
                [-0.225, 0.225].forEach(function (sx) {
                    const sideHair = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.028, 0.68, 8), hairMat);
                    sideHair.position.set(sx, 1.13, 0.065);
                    sideHair.rotation.z = sx < 0 ? -0.12 : 0.12;
                    playerBodyGroup.add(sideHair);
                });

                // Rambut belakang berlapis panjang bergelombang
                const backHairCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.92, 12, 1, true, Math.PI * 0.62, Math.PI * 0.76), hairMat);
                backHairCenter.position.set(0, 1.0, -0.08);
                playerBodyGroup.add(backHairCenter);
                [-0.18, 0.18].forEach(function (bx, idx) {
                    const strand = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.85, 7), hairMat);
                    strand.rotation.x = Math.PI + 0.16;
                    strand.rotation.z = idx === 0 ? -0.18 : 0.18;
                    strand.position.set(bx, 0.96, -0.22);
                    playerBodyGroup.add(strand);
                });

                // 6. Dripping Red Halo (2 cincin konsentris merah + tetesan kerucut menggantung ke bawah)
                pHalo = new THREE.Group();
                pHalo.position.set(0, 1.9, 0);

                const haloOuter = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.028, 8, 32), redGlowMat);
                haloOuter.rotation.x = Math.PI / 2;
                pHalo.add(haloOuter);

                const haloInner = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 8, 24), redGlowMat);
                haloInner.rotation.x = Math.PI / 2;
                pHalo.add(haloInner);

                // Tetesan / drips di sekeliling cincin luar halo
                for (let i = 0; i < 6; i++) {
                    const a = (i / 6) * Math.PI * 2 + 0.3;
                    const dripLen = 0.06 + (i % 3) * 0.035;
                    const drip = new THREE.Mesh(new THREE.ConeGeometry(0.018, dripLen, 5), redGlowMat);
                    drip.rotation.x = Math.PI;
                    drip.position.set(Math.cos(a) * 0.3, -dripLen * 0.55, Math.sin(a) * 0.3);
                    pHalo.add(drip);
                }
                playerBodyGroup.add(pHalo);

                // Efek 3D Laser Sihir Merah Tunggal (mengikuti posisi tongkat di tangan kiri)
                attackGroup = new THREE.Group();
                attackGroup.position.set(-0.32, 1.25, 0.45);
                attackGroup.visible = false;

                atkCircleOuter = new THREE.Mesh(
                    new THREE.PlaneGeometry(1.15, 1.15),
                    new THREE.MeshBasicMaterial({ map: redRuneTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
                );
                attackGroup.add(atkCircleOuter);

                atkCircleInner = new THREE.Mesh(
                    new THREE.RingGeometry(0.18, 0.26, 24),
                    new THREE.MeshBasicMaterial({ color: 0xffd1d6, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
                );
                atkCircleInner.position.z = 0.05;
                attackGroup.add(atkCircleInner);

                const beamLen = 6.4;
                const coreGeo = new THREE.CylinderGeometry(0.065, 0.085, beamLen, 10);
                coreGeo.rotateX(Math.PI / 2);
                coreGeo.translate(0, 0, beamLen / 2);
                atkBeamCore = new THREE.Mesh(
                    coreGeo,
                    new THREE.MeshBasicMaterial({ color: 0xfff5d6, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
                );
                attackGroup.add(atkBeamCore);

                const glowGeo = new THREE.CylinderGeometry(0.2, 0.26, beamLen, 12);
                glowGeo.rotateX(Math.PI / 2);
                glowGeo.translate(0, 0, beamLen / 2);
                atkBeamGlow = new THREE.Mesh(
                    glowGeo,
                    new THREE.MeshBasicMaterial({ color: 0xff1e34, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
                );
                attackGroup.add(atkBeamGlow);

                const spGeo = new THREE.BufferGeometry();
                const spPos = new Float32Array(atkSparkCount * 3);
                for (let i = 0; i < atkSparkCount; i++) {
                    atkSparkVel.push({ x: 0, y: 0, z: 4 });
                }
                spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
                atkSparks = new THREE.Points(
                    spGeo,
                    new THREE.PointsMaterial({ color: 0xff6b78, size: 0.2, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
                );
                attackGroup.add(atkSparks);

                atkLight = new THREE.PointLight(0xff2a3c, 0, 8, 1.5);
                atkLight.position.set(0, 0, 0.6);
                attackGroup.add(atkLight);

                playerGroup.add(attackGroup);

                // Efek 3D Sihir Terbang (Sayap Kelelawar/Iblis Gothic Berurat Merah)
                flyFxGroup = new THREE.Group();
                flyFxGroup.visible = false;

                flyGroundRing = new THREE.Mesh(
                    new THREE.PlaneGeometry(1.9, 1.9),
                    new THREE.MeshBasicMaterial({ map: redRuneTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
                );
                flyGroundRing.rotation.x = -Math.PI / 2;
                flyGroundRing.position.y = -0.15;
                flyFxGroup.add(flyGroundRing);

                flyOrbitRings = new THREE.Group();
                const orbitRing1 = new THREE.Mesh(
                    new THREE.TorusGeometry(0.76, 0.028, 8, 40),
                    new THREE.MeshBasicMaterial({ color: 0xff2a3c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
                );
                orbitRing1.rotation.set(Math.PI / 2.35, 0.32, 0.1);
                orbitRing1.position.y = 0.72;
                flyOrbitRings.add(orbitRing1);

                const orbitRing2 = new THREE.Mesh(
                    new THREE.TorusGeometry(0.92, 0.02, 8, 40),
                    new THREE.MeshBasicMaterial({ color: 0xff7082, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
                );
                orbitRing2.rotation.set(Math.PI / 1.75, -0.45, 0.22);
                orbitRing2.position.y = 1.06;
                flyOrbitRings.add(orbitRing2);
                flyFxGroup.add(flyOrbitRings);

                function createGothicDemonWing(side) {
                    const wingPivot = new THREE.Group();
                    wingPivot.position.set(side * 0.14, 1.12, -0.22);

                    const wingShape = new THREE.Shape();
                    wingShape.moveTo(0, 0.04);
                    wingShape.quadraticCurveTo(side * 0.42, 0.46, side * 0.92, 0.62);
                    wingShape.lineTo(side * 1.18, 0.56);
                    wingShape.quadraticCurveTo(side * 0.98, 0.22, side * 0.95, 0.04);
                    wingShape.quadraticCurveTo(side * 0.82, 0.14, side * 0.74, -0.22);
                    wingShape.quadraticCurveTo(side * 0.6, -0.04, side * 0.5, -0.34);
                    wingShape.quadraticCurveTo(side * 0.34, -0.14, side * 0.22, -0.28);
                    wingShape.quadraticCurveTo(side * 0.1, -0.1, 0, -0.06);

                    const wingGeo = new THREE.ShapeGeometry(wingShape);
                    const uvs = wingGeo.attributes.uv;
                    const pos = wingGeo.attributes.position;
                    for (let i = 0; i < pos.count; i++) {
                        const u = Math.min(1, Math.max(0, Math.abs(pos.getX(i)) / 1.18));
                        const v = Math.min(1, Math.max(0, (pos.getY(i) + 0.36) / 1.0));
                        uvs.setXY(i, u, v);
                    }
                    uvs.needsUpdate = true;

                    const membraneMat = new THREE.MeshStandardMaterial({
                        map: demonWingTex,
                        emissive: 0x5c0c18,
                        emissiveMap: demonWingTex,
                        emissiveIntensity: 0.78,
                        roughness: 0.72,
                        metalness: 0.12,
                        transparent: true,
                        opacity: 0,
                        side: THREE.DoubleSide
                    });
                    wingPivot.add(new THREE.Mesh(wingGeo, membraneMat));

                    const boneMat = new THREE.MeshStandardMaterial({
                        color: 0x161116,
                        roughness: 0.55,
                        metalness: 0.35,
                        transparent: true,
                        opacity: 0
                    });
                    const topBoneCurve = new THREE.CatmullRomCurve3([
                        new THREE.Vector3(0, 0.04, 0.015),
                        new THREE.Vector3(side * 0.42, 0.42, 0.02),
                        new THREE.Vector3(side * 0.92, 0.6, 0.015),
                        new THREE.Vector3(side * 1.18, 0.55, 0.01)
                    ]);
                    wingPivot.add(new THREE.Mesh(new THREE.TubeGeometry(topBoneCurve, 12, 0.026, 6, false), boneMat));

                    [[side * 0.94, 0.04], [side * 0.74, -0.22], [side * 0.5, -0.34]].forEach(function (tip) {
                        const ribCurve = new THREE.CatmullRomCurve3([
                            new THREE.Vector3(side * 0.46, 0.36, 0.015),
                            new THREE.Vector3(tip[0], tip[1], 0.01)
                        ]);
                        wingPivot.add(new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 6, 0.014, 5, false), boneMat));
                    });

                    wingPivot.userData = { membraneMat: membraneMat, boneMat: boneMat };
                    return wingPivot;
                }
                flyWingLeft = createGothicDemonWing(-1);
                flyWingRight = createGothicDemonWing(1);
                flyFxGroup.add(flyWingLeft, flyWingRight);

                const fsGeo = new THREE.BufferGeometry();
                const fsPos = new Float32Array(flySparkleCount * 3);
                for (let i = 0; i < flySparkleCount; i++) {
                    if (i < 16) {
                        const s = i % 2 === 0 ? -1 : 1;
                        fsPos[i * 3] = s * (0.65 + Math.random() * 0.55);
                        fsPos[i * 3 + 1] = 0.8 + Math.random() * 0.85;
                        fsPos[i * 3 + 2] = -0.15 + (Math.random() - 0.5) * 0.25;
                        flySparkleSpeeds.push(-(0.55 + Math.random() * 0.65));
                    } else {
                        const a = Math.random() * Math.PI * 2;
                        const r = 0.3 + Math.random() * 0.8;
                        fsPos[i * 3] = Math.cos(a) * r;
                        fsPos[i * 3 + 1] = Math.random() * 1.9;
                        fsPos[i * 3 + 2] = Math.sin(a) * r;
                        flySparkleSpeeds.push(0.65 + Math.random() * 0.85);
                    }
                }
                fsGeo.setAttribute('position', new THREE.BufferAttribute(fsPos, 3));
                flySparkles = new THREE.Points(
                    fsGeo,
                    new THREE.PointsMaterial({ color: 0xff4d63, size: 0.14, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
                );
                flyFxGroup.add(flySparkles);

                flyStaffFlare = new THREE.Sprite(
                    new THREE.SpriteMaterial({ map: starFlareTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
                );
                flyStaffFlare.position.set(0.35, 1.88, 0.26);
                flyStaffFlare.scale.set(0.85, 0.85, 1);
                flyFxGroup.add(flyStaffFlare);

                flyLight = new THREE.PointLight(0xff2a3c, 0, 6.2, 1.5);
                flyLight.position.set(0, 0.95, 0);
                flyFxGroup.add(flyLight);

                playerGroup.add(flyFxGroup);

                setShadow(playerGroup, true, true);
                diorama.add(playerGroup);
            }

            // J. NPC Bertudung Bertanduk Merah
            let npcGroup, npcBodyGroup;
            const npcPos = new THREE.Vector3(1.9, 0.08, 5.4);
            let npcHitShakeTime = 0;

            function createCurvedHorn(side) {
                const curve = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(0, 0, 0),
                    new THREE.Vector3(side * 0.22, 0.08, 0.02),
                    new THREE.Vector3(side * 0.38, 0.28, -0.02),
                    new THREE.Vector3(side * 0.34, 0.52, -0.04),
                    new THREE.Vector3(side * 0.44, 0.68, -0.05)
                ]);
                const segments = 18;
                const radialSegments = 10;
                const geo = new THREE.TubeGeometry(curve, segments, 0.11, radialSegments, false);
                const pos = geo.attributes.position;
                const colors = [];
                const baseColor = new THREE.Color(0x4b464f);
                const midColor = new THREE.Color(0xdc2626);
                const tipColor = new THREE.Color(0xff2a2a);
                for (let i = 0; i <= segments; i++) {
                    const t = i / segments;
                    const center = curve.getPointAt(t);
                    const scale = Math.pow(1 - t, 0.78) * 0.96 + 0.04;
                    const col = t < 0.32 ? baseColor.clone().lerp(midColor, t / 0.32) : midColor.clone().lerp(tipColor, (t - 0.32) / 0.68);
                    for (let j = 0; j <= radialSegments; j++) {
                        const idx = i * (radialSegments + 1) + j;
                        pos.setXYZ(idx, center.x + (pos.getX(idx) - center.x) * scale, center.y + (pos.getY(idx) - center.y) * scale, center.z + (pos.getZ(idx) - center.z) * scale);
                        colors.push(col.r, col.g, col.b);
                    }
                }
                geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
                geo.computeVertexNormals();
                return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.08 }));
            }

            function buildNPC() {
                npcGroup = new THREE.Group();
                npcGroup.position.copy(npcPos);
                npcGroup.rotation.y = Math.PI * 0.35;
                npcGroup.scale.set(0.68, 0.68, 0.68);

                npcBodyGroup = new THREE.Group();
                npcGroup.add(npcBodyGroup);

                const cloakMat = new THREE.MeshStandardMaterial({ map: cloakTex, roughness: 0.85, side: THREE.DoubleSide });
                const voidBlackMat = new THREE.MeshBasicMaterial({ color: 0x0b090e });
                const eyeGlowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
                const pantsMat = new THREE.MeshStandardMaterial({ color: 0x4c4054, roughness: 0.88 });
                const cuffMat = new THREE.MeshStandardMaterial({ color: 0x8f748f, roughness: 0.82 });
                const footMat = new THREE.MeshStandardMaterial({ color: 0x16121b, roughness: 0.9 });
                const scarfRedMat = new THREE.MeshStandardMaterial({ color: 0xe11d2a, roughness: 0.72 });
                const scarfDarkMat = new THREE.MeshStandardMaterial({ color: 0x56394e, roughness: 0.82 });

                function createLeg(xOffset) {
                    const leg = new THREE.Group();
                    leg.position.set(xOffset, 0.36, 0);
                    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 10), pantsMat);
                    thigh.position.y = -0.08; leg.add(thigh);
                    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.115, 0.08, 10), cuffMat);
                    cuff.position.y = -0.2; leg.add(cuff);
                    const foot = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.18, 9), footMat);
                    foot.rotation.x = Math.PI; foot.position.y = -0.29; leg.add(foot);
                    return leg;
                }
                npcBodyGroup.add(createLeg(-0.17), createLeg(0.17));

                const cloakGeo = new THREE.CylinderGeometry(0.32, 0.62, 0.72, 24, 4, true);
                const cPos = cloakGeo.attributes.position;
                for (let i = 0; i < cPos.count; i++) {
                    const x = cPos.getX(i), z = cPos.getZ(i), y = cPos.getY(i);
                    const angle = Math.atan2(z, x);
                    if (y < 0) {
                        const t = Math.abs(y) / 0.36;
                        const wave = Math.sin(angle * 7) * 0.07 + Math.cos(angle * 5) * 0.05;
                        cPos.setX(i, x * (1 + wave * t));
                        cPos.setZ(i, z * (1 + wave * t));
                        if (t > 0.75) cPos.setY(i, y + Math.abs(Math.sin(angle * 6.5)) * 0.14);
                    }
                }
                cloakGeo.computeVertexNormals();
                const npcCloak = new THREE.Mesh(cloakGeo, cloakMat);
                npcCloak.position.y = 0.64;
                npcBodyGroup.add(npcCloak);

                const innerVoid = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 0.56, 12), voidBlackMat);
                innerVoid.position.y = 0.58;
                npcBodyGroup.add(innerVoid);

                const scarfGroup = new THREE.Group();
                scarfGroup.position.y = 0.96;
                for (let i = 0; i < 14; i++) {
                    const a = (i / 14) * Math.PI * 2;
                    const strand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), i % 2 === 0 ? scarfRedMat : scarfDarkMat);
                    strand.scale.set(1.3, 0.9, 1.0);
                    strand.position.set(Math.cos(a) * 0.33, Math.sin(a * 3) * 0.025, Math.sin(a) * 0.33);
                    strand.rotation.y = -a;
                    scarfGroup.add(strand);
                }
                npcBodyGroup.add(scarfGroup);

                const hoodGeo = new THREE.SphereGeometry(0.46, 20, 16);
                const hPos = hoodGeo.attributes.position;
                for (let i = 0; i < hPos.count; i++) {
                    let x = hPos.getX(i), y = hPos.getY(i), z = hPos.getZ(i);
                    if (y > 0.12) {
                        const tf = (y - 0.12) / 0.34;
                        x *= 1 - tf * 0.55;
                        y += tf * 0.24;
                        z -= tf * 0.14;
                    }
                    if (z > 0.25 && y < 0.25) z *= 0.85;
                    hPos.setXYZ(i, x, y, z);
                }
                hoodGeo.computeVertexNormals();
                const hoodMesh = new THREE.Mesh(hoodGeo, cloakMat);
                hoodMesh.position.set(0, 1.28, -0.02);
                npcBodyGroup.add(hoodMesh);

                const faceVoid = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 14), voidBlackMat);
                faceVoid.scale.set(1.06, 0.86, 0.55);
                faceVoid.position.set(0, 1.24, 0.25);
                npcBodyGroup.add(faceVoid);

                const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), eyeGlowMat);
                eyeL.scale.set(0.82, 1.28, 0.45); eyeL.position.set(-0.14, 1.24, 0.43);
                const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), eyeGlowMat);
                eyeR.scale.set(0.82, 1.28, 0.45); eyeR.position.set(0.14, 1.24, 0.43);
                npcBodyGroup.add(eyeL, eyeR);

                const hornLeft = createCurvedHorn(-1);
                hornLeft.position.set(-0.34, 1.38, -0.02); hornLeft.rotation.z = 0.22; hornLeft.scale.set(0.92, 0.92, 0.92);
                const hornRight = createCurvedHorn(1);
                hornRight.position.set(0.34, 1.4, -0.02); hornRight.rotation.z = -0.14; hornRight.scale.set(1.05, 1.08, 1.05);
                npcBodyGroup.add(hornLeft, hornRight);

                setShadow(npcGroup, true, true);
                diorama.add(npcGroup);
            }

            // K. Sistem Ledakan Sihir Merah
            const activeExplosions = [];
            const raycaster = new THREE.Raycaster();
            const beamOriginWorld = new THREE.Vector3();
            const beamDirWorld = new THREE.Vector3();
            let hasExplodedThisCast = false;

            let sharedExpLight = null;
            function getSharedExpLight() {
                if (!sharedExpLight) {
                    sharedExpLight = new THREE.PointLight(0xff3b2f, 0, 10, 1.5);
                    scene.add(sharedExpLight);
                }
                return sharedExpLight;
            }
            function spawnExplosion(hitPoint) {
                const expGroup = new THREE.Group();
                expGroup.position.copy(hitPoint);

                const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff7d6, transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending, depthWrite: false });
                const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), coreMat);
                expGroup.add(coreMesh);

                const outerCoreMat = new THREE.MeshBasicMaterial({ color: 0xff4d2e, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
                const outerCoreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 12), outerCoreMat);
                expGroup.add(outerCoreMesh);

                const ringMat1 = new THREE.MeshBasicMaterial({ color: 0xff6b57, transparent: true, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
                const ring1 = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.36, 28), ringMat1);
                ring1.rotation.x = -Math.PI / 2;
                expGroup.add(ring1);

                const ringMat2 = new THREE.MeshBasicMaterial({ color: 0xffd199, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
                const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.28, 28), ringMat2);
                ring2.rotation.set(Math.PI / 4, Math.PI / 6, 0);
                expGroup.add(ring2);

                const spikesGroup = new THREE.Group();
                const spikeMat = new THREE.MeshBasicMaterial({ color: 0xff2a3c, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
                for (let i = 0; i < 10; i++) {
                    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.95, 5), spikeMat);
                    const theta = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
                    const phi = (Math.random() - 0.5) * Math.PI * 0.8;
                    const dir = new THREE.Vector3(Math.cos(theta) * Math.cos(phi), Math.sin(phi), Math.sin(theta) * Math.cos(phi)).normalize();
                    spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
                    spike.position.copy(dir).multiplyScalar(0.32);
                    spikesGroup.add(spike);
                }
                expGroup.add(spikesGroup);

                const flashLight = getSharedExpLight();
                flashLight.position.copy(hitPoint).add(new THREE.Vector3(0, 1, 0));

                const emberCount = 26;
                const emberGeo = new THREE.BufferGeometry();
                const emberPos = new Float32Array(emberCount * 3);
                const emberVel = [];
                for (let i = 0; i < emberCount; i++) {
                    const speed = 2.0 + Math.random() * 4.5;
                    const theta = Math.random() * Math.PI * 2;
                    const elev = (Math.random() - 0.25) * Math.PI * 0.7;
                    emberVel.push({ x: Math.cos(theta) * Math.cos(elev) * speed, y: Math.sin(elev) * speed + 1.2, z: Math.sin(theta) * Math.cos(elev) * speed });
                }
                emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
                const emberMat = new THREE.PointsMaterial({ color: 0xff7b47, size: 0.22, transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending, depthWrite: false });
                const embers = new THREE.Points(emberGeo, emberMat);
                expGroup.add(embers);

                scene.add(expGroup);
                activeExplosions.push({
                    group: expGroup, coreMesh, coreMat, outerCoreMesh, outerCoreMat,
                    ring1, ringMat1, ring2, ringMat2, spikesGroup, spikeMat,
                    flashLight, embers, emberMat, emberVel, age: 0, duration: 0.65
                });
            }

            function getGroundHeight(x, z) {
                // Anak tangga turun dari plateau (z 20..26): tinggi tiap anak tangga 2.5, 2, 1.5, 1, 0.5
                if (Math.abs(x) < 3.75 && z > 20 && z < 26) {
                    const i = Math.floor((z - 20) / 1.1);
                    if (i >= 0 && i < 5) return 3 - 0.5 * (i + 1) + 0.05;
                }
                return z <= 20 ? 3.05 : 0.05;
            }

            // ===== Map 2: terrain asli Pulau Awan (plateau, reruntuhan, altar, gerbang) =====
            {
              const TAU = Math.PI * 2;
              let seed = 11;
              const rnd = () => {
                seed |= 0; seed = seed + 0x6D2B79F5 | 0;
                let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
                t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
                return ((t ^ t >>> 14) >>> 0) / 4294967296;
              };
              const R = (a, b) => a + (b - a) * rnd();
              /* ---------- Tekstur Prosedural Berdetail Tinggi (<=512px) ---------- */
              function createStoneTex(base, vars, rep, cracks = true) {
                const sz = 256, c = document.createElement('canvas'); c.width = c.height = sz;
                const g = c.getContext('2d');
                const vg = g.createLinearGradient(0, 0, 0, sz);
                vg.addColorStop(0, vars[0]); vg.addColorStop(1, base);
                g.fillStyle = vg; g.fillRect(0, 0, sz, sz);
                for (let i = 0; i < 200; i++) {
                  g.fillStyle = vars[i % vars.length]; g.globalAlpha = R(0.12, 0.35);
                  g.beginPath(); g.ellipse(R(0, sz), R(0, sz), R(4, 26), R(3, 16), R(0, 6), 0, TAU); g.fill();
                }
                if (cracks) {
                  g.globalAlpha = 0.32; g.strokeStyle = '#181a24'; g.lineWidth = 1.4;
                  for (let i = 0; i < 18; i++) {
                    g.beginPath(); let x = R(0, sz), y = R(0, sz); g.moveTo(x, y);
                    g.lineTo(x + R(-36, 36), y + R(-36, 36)); g.stroke();
                  }
                }
                const t = new THREE.CanvasTexture(c);
                t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
                t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
                return t;
              }

              // Tekstur tanah ungu, dipasang di MeshStandardMaterial lewat onBeforeCompile
              const groundTex = new THREE.TextureLoader().load(window.PETA_ASSETS.a1);
              groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
              groundTex.encoding = THREE.sRGBEncoding;
              groundTex.anisotropy = 4;

              const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 });
              groundMat.onBeforeCompile = shader => {
                shader.uniforms.uTileScale = { value: 1 / 16 }; // 1 tile tekstur = 16 unit dunia
                shader.vertexShader = shader.vertexShader
                  .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
                  .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
                shader.fragmentShader = shader.fragmentShader
                  .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform float uTileScale;')
                  .replace('#include <map_fragment>', `
                    vec2 wUV = vWPos.xz * uTileScale;
                    vec4 groundTex = texture2D(map, wUV);
                    diffuseColor *= groundTex;
                  `);
              };

              function createHillDirtTex() {
                const t = new THREE.TextureLoader().load(window.PETA_ASSETS.a2);
                t.wrapS = t.wrapT = THREE.RepeatWrapping;
                t.repeat.set(1/12, 1/12);
                t.encoding = THREE.sRGBEncoding;
                t.anisotropy = 4;
                return t;
              }

              function createBushTexture() {
                const sz = 256, c = document.createElement('canvas'); c.width = c.height = sz;
                const g = c.getContext('2d');
                g.clearRect(0, 0, sz, sz);
                const colors = ['#2e4d23', '#436e2f', '#5d8f3c', '#82b852'];
                for (let i = 0; i < 160; i++) {
                  const ang = R(-Math.PI, 0);
                  const rad = R(18, 92);
                  const x = 128 + Math.cos(ang) * rad * 0.9;
                  const y = 215 + Math.sin(ang) * rad * 0.85;
                  g.fillStyle = colors[Math.min(3, Math.floor((1 - y / 230) * 4))];
                  g.beginPath();
                  g.moveTo(x, y);
                  g.lineTo(x + R(-10, 10), y - R(18, 38));
                  g.lineTo(x + R(6, 14), y);
                  g.closePath();
                  g.fill();
                }
                const t = new THREE.CanvasTexture(c);
                t.encoding = THREE.sRGBEncoding;
                return t;
              }

              const M = o => new THREE.MeshStandardMaterial(o);
              const stone = M({ map: createStoneTex('#4c5263', ['#676e82', '#393e4c', '#7c8296'], 1), roughness: 0.92, flatShading: true });
              const rock = M({ map: createStoneTex('#3a3e4d', ['#4e5366', '#2a2d38', '#5e647a'], 1/10), roughness: 1, flatShading: true });
              const grass = groundMat;
              const hillSide = M({ map: createHillDirtTex(), roughness: 1, flatShading: true });
              const moss = groundMat;
              const paving = M({ map: createStoneTex('#787c8c', ['#9397a6', '#5e6170', '#a9adbd'], 2.5), roughness: 0.88 });
              const dark = new THREE.MeshBasicMaterial({ color: '#111218' });
              const cloudMat = new THREE.MeshLambertMaterial({ color: 0xdadfff, emissive: 0x5c68a3, emissiveIntensity: 0.35, transparent: true, opacity: 0.92 });
              const bushMat = new THREE.MeshLambertMaterial({ map: createBushTexture(), alphaTest: 0.35, side: THREE.DoubleSide });

              const boxG = new THREE.BoxGeometry(1, 1, 1);
              const top = new THREE.Group(); top.position.y = 3; scene.add(top);
              const low = new THREE.Group(); scene.add(low);

              function put(g, geo, mat, x, y, z, ry = 0, collidable = false) {
                const m = new THREE.Mesh(geo, mat);
                m.position.set(x, y, z); m.rotation.y = ry;
                m.castShadow = m.receiveShadow = true;
                g.add(m);
                if (collidable) hitTargets.push(m);
                return m;
              }
              function block(g, x, y, z, w, h, d, ry = 0, mossy = true) {
                const m = put(g, boxG, stone, x, y + h / 2, z, ry, true);
                m.scale.set(w, h, d);
                m.rotation.z = R(-0.025, 0.025);
                if (mossy) {
                  const c = put(g, boxG, moss, x, y + h + 0.25, z, ry);
                  c.scale.set(w * 0.96, 0.65, d * 0.96);
                }
                return m;
              }
              function strip(g, x1, z1, x2, z2, w) {
                const len = Math.hypot(x2 - x1, z2 - z1);
                const m = put(g, boxG, paving, (x1 + x2) / 2, 0.06, (z1 + z2) / 2, Math.atan2(x2 - x1, z2 - z1));
                m.scale.set(w, 0.12, len);
              }

              /* ---------- Pulau Melayang ---------- */
              const RX = 30, RZ = 43;
              const rr = a => 1 + 0.09 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7) + 0.04 * Math.sin(a * 13 + 2);
              const edge = (a, k = 1) => [Math.cos(a) * RX * rr(a) * k, Math.sin(a) * RZ * rr(a) * k];

              function slab(depth, clampZ) {
                const pts = [];
                for (let i = 0; i < 96; i++) {
                  const [x, z] = edge(i / 96 * TAU);
                  pts.push(new THREE.Vector2(x, Math.min(z, clampZ)));
                }
                const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth, bevelEnabled: false, curveSegments: 1 });
                geo.rotateX(Math.PI / 2);
                const m = new THREE.Mesh(geo, [grass, hillSide]);
                m.castShadow = m.receiveShadow = true;
                return m;
              }
              scene.add(slab(18, 99));
              const raised = slab(6, 20); raised.position.y = 3; scene.add(raised);

              const dode = new THREE.DodecahedronGeometry(1, 0);
              for (let i = 0; i < 46; i++) {
                const [x, z] = edge(i / 46 * TAU + R(-0.04, 0.04), 0.97);
                const m = put(scene, dode, rock, x, R(-12, 1.5), z, 0, true);
                m.scale.set(R(3, 6), R(3, 7), R(3, 6));
                m.rotation.set(R(0, 3), R(0, 3), 0);
              }
              for (const [x, z, r, h] of [[-12,-20,12,28],[10,-10,14,30],[-6,8,13,26],[12,22,10,22],[0,0,16,34],[-14,28,9,20]]) {
                const m = put(scene, new THREE.ConeGeometry(r, h, 7), rock, x, -17 - h/2 + 2, z);
                m.rotation.x = Math.PI;
              }

              /* ---------- Jalur, Plaza, Kolam & Portal Sihir ---------- */
              const ring = new THREE.Mesh(new THREE.RingGeometry(5.8, 11.8, 64), paving);
              ring.rotation.x = -Math.PI / 2; ring.scale.y = 0.86; ring.position.set(0, 0.07, -4);
              ring.receiveShadow = true; top.add(ring);
              strip(top, 0, -13, 0, -37, 5.6);
              strip(top, 0, 5, 0, 20, 6.8);
              strip(low, 0, 25, -1, 33, 7.2);
              put(low, new THREE.CylinderGeometry(6.2, 6.2, 0.12, 32), paving, -2, 0.06, 38).scale.set(1, 1, 1.1);

              const onPath = (x, z, m = 0) => (Math.abs(x) < 3.6 + m && z < -9) || ((x / (12 + m))**2 + ((z + 4) / (10 + m))**2 < 1) || (Math.abs(x) < 4.4 + m && z >= 0);
              for (let n = 0; n < 150; n++) {
                const x = R(-12, 12), z = R(-38, 20);
                if (!onPath(x, z, -0.7)) continue;
                put(top, boxG, paving, x, 0.15, z, R(0, 3)).scale.set(R(0.8, 2), 0.16, R(0.8, 2));
              }

              // Kolam sihir
              put(top, new THREE.CylinderGeometry(6, 6, 0.1, 40), moss, 0, 0.1, -4);
              const water = put(top, new THREE.CylinderGeometry(4.7, 4.7, 0.1, 40), M({ color: '#4fb4e0', roughness: 0.06, metalness: 0.15, emissive: '#10425e' }), 0, 0.2, -4);
              for (let i = 0; i < 16; i++) {
                const a = i / 16 * TAU;
                put(top, dode, stone, Math.cos(a)*5.2, 0.3, -4 + Math.sin(a)*5.2).scale.set(R(0.5, 1.1), R(0.4, 0.8), R(0.5, 1.1));
              }

              // Gerbang lengkung kuno (mengkubah ke atas ∩) + Pusaran Portal Merah
              block(top, -4.3, 0, -8, 1.9, 7.5, 2.3, 0.05);
              block(top, 4.3, 0, -8, 1.9, 7.5, 2.3, -0.05);
              const archGroup = new THREE.Group(); archGroup.position.set(0, 7.1, -8); top.add(archGroup);
              for (let i = 0; i <= 10; i++) {
                const a = (i / 10) * Math.PI;
                const vx = Math.cos(a) * 4.2, vy = Math.sin(a) * 4.2;
                const vBlock = put(archGroup, boxG, stone, vx, vy, 0, 0, true);
                vBlock.scale.set(1.25, 1.1, 2.1);
                vBlock.rotation.z = a - Math.PI / 2;
              }

              function createPortalTex() {
                const c = document.createElement('canvas'); c.width = c.height = 256;
                const g = c.getContext('2d');
                const gr = g.createRadialGradient(128, 128, 8, 128, 128, 124);
                gr.addColorStop(0, 'rgba(255, 210, 220, 0.95)');
                gr.addColorStop(0.35, 'rgba(235, 35, 70, 0.8)');
                gr.addColorStop(0.75, 'rgba(130, 10, 40, 0.35)');
                gr.addColorStop(1, 'rgba(0,0,0,0)');
                g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
                g.strokeStyle = 'rgba(255,140,160,0.65)'; g.lineWidth = 4;
                for (let i = 0; i < 6; i++) {
                  g.beginPath(); g.arc(128, 128, 22 + i * 16, i * 0.7, i * 0.7 + 2.2); g.stroke();
                }
                return new THREE.CanvasTexture(c);
              }
              const portalMesh = new THREE.Mesh(
                new THREE.PlaneGeometry(7.2, 8.2),
                new THREE.MeshBasicMaterial({ map: createPortalTex(), transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
              );
              portalMesh.position.set(0, 4.8, -8); top.add(portalMesh);
              const portalLight = new THREE.PointLight('#ff385c', 2.2, 22);
              portalLight.position.set(0, 4.8, -6.5); top.add(portalLight);


              /* ---------- Menara & Tebing Reruntuhan ---------- */
              block(top, -22, 0, -33, 6.5, 16, 13, 0.02);
              block(top, -9.2, 0, -33, 6, 13, 13, -0.03);
              block(top, -15.6, 9.5, -33, 7, 3.5, 13);
              block(top, -15.6, 0, -41, 15, 18, 2, 0, false);
              put(top, boxG, dark, -15.6, 4.7, -38.4).scale.set(6.4, 9.4, 0.3);
              block(top, -20, 16, -33, 3.5, 2.5, 6, 0.3);

              block(top, 9, 0, -33, 15, 19, 13);
              block(top, 15.4, 0, -38, 4.4, 24, 4.4);
              block(top, 3.2, 0, -36, 4, 10, 8);
              put(top, boxG, dark, 9, 3, -26.4).scale.set(4, 6, 0.4);
              const plate = put(top, boxG, M({ color: '#9aa8b8', roughness: 0.45, metalness: 0.5 }), 25, 8.5, -22);
              plate.scale.set(7, 0.3, 5); plate.rotation.set(-0.5, 0.5, 0.2);

              for (let i = 0; i < 17; i++) block(top, 22 + Math.sin(i*0.6)*1.5 + i*0.12, 0, -24 + i*2.3, R(4, 6.5), R(5, 12), R(4, 7), R(-0.4, 0.4));
              block(top, 19, 0, 6, 8, 13, 8, 0.2); block(top, 16, 0, 12, 7, 9, 6, -0.3); block(top, 21, 0, 0, 7, 11, 7, 0.1);
              for (let i = 0; i < 13; i++) block(top, -24 - Math.sin(i*0.5), 0, -22 + i*2.6, R(4, 6.5), R(5, 12), R(4, 6.5), R(-0.4, 0.4));
              block(top, -22, 0, 4, 6, 15, 6, 0.1); block(top, -17, 0, 9.5, 5, 11, 5, -0.2); block(top, -21, 0, 14, 5, 8, 5, 0.3);

              const free = (x, z) => !onPath(x, z, 1.2) && (x/26)**2 + ((z + 6)/28)**2 < 1;
              for (let n = 0, k = 0; n < 400 && k < 38; n++) {
                const x = R(-24, 24), z = R(-28, 19); if (!free(x, z)) continue; k++;
                block(top, x, 0, z, R(1, 3), R(0.6, 2), R(1, 3), R(0, 3), rnd() < 0.5);
              }

              /* ---------- Tangga Turun ---------- */
              for (let i = 0; i < 5; i++) {
                const h = 3 - 0.5 * (i + 1);
                put(low, boxG, paving, 0, h/2, 20.55 + 1.1*i).scale.set(7.5, h, 1.1);
              }
              for (const sx of [-1, 1]) {
                put(low, boxG, stone, sx*4.6, 2, 20.8, 0, true).scale.set(1.3, 4, 1.3);
                put(low, boxG, stone, sx*4.6, 0.8, 25.4, 0, true).scale.set(1.3, 1.6, 1.3);
              }

              /* ---------- Semak Rumput Lebat Cross-Plane ---------- */
              const bushPlaneG = new THREE.PlaneGeometry(1, 1);
              function lushBush(g, x, z, s, y = 0) {
                const grp = new THREE.Group(); grp.position.set(x, y + s * 0.45, z);
                for (let i = 0; i < 3; i++) {
                  const p = new THREE.Mesh(bushPlaneG, bushMat);
                  p.scale.set(s * 1.4, s * 1.15, 1);
                  p.rotation.y = (i / 3) * Math.PI;
                  p.castShadow = false; grp.add(p);
                }
                g.add(grp);
              }
              for (const [x, z, s] of [[-14,10,3.2],[12,-14,2.8],[-8,-19,2.6],[14,16,3.0],[-13,-8,2.6],[8,4,2.2],[-16,0,2.5]]) lushBush(top, x, z, s);
              for (let n = 0, k = 0; n < 400 && k < 28; n++) {
                const x = R(-24, 24), z = R(-30, 19); if (!free(x, z)) continue; k++;
                lushBush(top, x, z, R(1.2, 2.2));
              }
              for (const [x, z, s] of [[-12,30,2.2],[11,29,2.5],[-8,40,2.0],[10,38,2.2],[18,33,1.8]]) lushBush(low, x, z, s);

              /* ---------- Rumput prosedural (InstancedMesh, tanpa aset GLB) ---------- */
              function makeTuft(seed0) {
                let sd = seed0;
                const rr = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
                const pos = [], col = [];
                const greens = [[0.18, 0.36, 0.12], [0.26, 0.47, 0.16], [0.34, 0.56, 0.2], [0.42, 0.62, 0.22]];
                const blades = 9 + Math.floor(rr() * 6);
                for (let i = 0; i < blades; i++) {
                  const a = rr() * TAU, spread = 0.35 * rr();
                  const h = 0.55 + rr() * 0.6, w = 0.09 + rr() * 0.05;
                  const bx = Math.cos(a) * 0.12 * rr(), bz = Math.sin(a) * 0.12 * rr();
                  const tx = bx + Math.cos(a) * spread, tz = bz + Math.sin(a) * spread;
                  const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
                  const base = greens[Math.floor(rr() * greens.length)];
                  const tip = [base[0] * 1.35, base[1] * 1.25, base[2] * 1.3];
                  pos.push(bx + px, 0, bz + pz, bx - px, 0, bz - pz, tx, h, tz);
                  col.push(...base, ...base, ...tip);
                }
                const g = new THREE.BufferGeometry();
                g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
                g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
                g.computeVertexNormals();
                return g;
              }
              const tuftMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
              const tuftGeos = [makeTuft(11), makeTuft(29), makeTuft(47)];
              const tuftPlaces = [];
              const addTuft = (grp, x, z) => tuftPlaces.push({ grp, x, z, s: 2.4 * R(0.8, 1.3), ry: R(0, TAU), v: Math.floor(R(0, 3)) });
              for (let n = 0, k = 0; n < 600 && k < 90; n++) {
                const x = R(-24, 24), z = R(-30, 19);
                if (!free(x, z) || x * x + (z + 4) ** 2 < 49) continue;
                k++; addTuft(top, x, z);
              }
              for (let n = 0, k = 0; n < 300 && k < 30; n++) {
                const x = R(-22, 22), z = R(23, 40);
                if ((x / 24) ** 2 + ((z - 6) / 36) ** 2 >= 1 || onPath(x, z, 1)) continue;
                k++; addTuft(low, x, z);
              }
              const dummy = new THREE.Object3D();
              for (const grp of [top, low]) for (let v = 0; v < tuftGeos.length; v++) {
                const list = tuftPlaces.filter(t => t.grp === grp && t.v === v);
                if (!list.length) continue;
                const im = new THREE.InstancedMesh(tuftGeos[v], tuftMat, list.length);
                list.forEach((t, i) => {
                  dummy.position.set(t.x, 0, t.z); dummy.rotation.set(0, t.ry, 0);
                  dummy.scale.setScalar(t.s); dummy.updateMatrix();
                  im.setMatrixAt(i, dummy.matrix);
                });
                im.instanceMatrix.needsUpdate = true;
                im.receiveShadow = true;
                grp.add(im);
              }


                // Terrain statis: bekukan matriks supaya tidak dihitung ulang tiap frame
                [top, low].forEach(function (g) {
                    g.updateMatrixWorld(true);
                    g.traverse(function (o) { o.updateMatrix(); o.matrixAutoUpdate = false; });
                });
            }

            
            // Objek diorama yang tidak pernah bergerak: matriksnya dibekukan (hemat CPU tiap frame)
            (function freezeStaticWorld() {
                const dynamic = new Set();
                [magicCircleMesh, magicRingOuter, portalVortexOuter, portalVortexInner, portalRimMesh, portalEmbers, magicParticles]
                    .forEach(function (o) { if (o) dynamic.add(o); });
                obeliskDebris.forEach(function (o) { dynamic.add(o); });
                diorama.updateMatrixWorld(true);
                diorama.children.slice().forEach(function (root) {
                    if (dynamic.has(root)) return;
                    root.traverse(function (o) {
                        if (dynamic.has(o)) return;
                        o.updateMatrix();
                        o.matrixAutoUpdate = false;
                    });
                });
            })();

            // NPC 1 keliling (map 2) — jalan acak, berhenti sebentar, lalu jalan lagi
            let wanderNpc = null, wanderTarget = null, wanderWait = 0;
            const wanderLegs = [];
            const WANDER_X = 11, WANDER_Z_MIN = -30, WANDER_Z_MAX = 18;
            let wanderStuck = 0;
            function wanderSpotBad(x, z) {
                // kolam sihir (pusat 0,-4, radius ~6.6) + rintangan + batas pulau
                if (Math.hypot(x, (z + 4)) < 6.6) return true;
                try { return awanBlocked(x, z); } catch (e) { return false; }
            }
            function pickWanderTarget() {
                const from = wanderNpc ? wanderNpc.position : null;
                for (let i = 0; i < 30; i++) {
                    const x = (Math.random() * 2 - 1) * WANDER_X;
                    const z = WANDER_Z_MIN + Math.random() * (WANDER_Z_MAX - WANDER_Z_MIN);
                    if (wanderSpotBad(x, z)) continue;
                    if (from && Math.hypot(x - from.x, z - from.z) < 5) continue; // target jauh, biar benar-benar keliling
                    wanderTarget = new THREE.Vector3(x, 0, z);
                    wanderStuck = 0;
                    return;
                }
                wanderTarget = new THREE.Vector3(-2.5, 0, 6);
            }
            function buildWanderNpc() {
                if (!window.luminaNPC && window.initLumina) {
                    try { window.luminaNPC = window.initLumina(diorama); }
                    catch (err) { console.error('Lumina gagal dibuat:', err); }
                }
                if (!window.luminaNPC) return;
                wanderNpc = window.luminaNPC.root;
                wanderNpc.position.set(-2.5, 0, 6);
                wanderNpc.scale.setScalar(0.68); // sama dengan skala Lunara (playerGroup)
                pickWanderTarget();
            }
            function updateWanderNpc(delta, elapsed) {
                if (!wanderNpc) return;
                if (wanderWait > 0) {
                    wanderWait -= delta;
                } else {
                    const dx = wanderTarget.x - wanderNpc.position.x;
                    const dz = wanderTarget.z - wanderNpc.position.z;
                    const d = Math.hypot(dx, dz);
                    if (d < 0.15) {
                        wanderWait = 1 + Math.random() * 2;
                        pickWanderTarget();
                    } else {
                        const step = Math.min(d, 1.1 * delta);
                        const nx = wanderNpc.position.x + (dx / d) * step;
                        const nz = wanderNpc.position.z + (dz / d) * step;
                        if (wanderSpotBad(nx, nz)) {
                            // terhalang: cari tujuan lain (kalau macet lama, loncat ke titik bebas)
                            wanderStuck++;
                            pickWanderTarget();
                            if (wanderStuck > 20 || wanderSpotBad(wanderNpc.position.x, wanderNpc.position.z)) {
                                wanderNpc.position.set(-2.5, 0, 6); wanderStuck = 0;
                            }
                        } else {
                            wanderNpc.position.x = nx;
                            wanderNpc.position.z = nz;
                            wanderNpc.rotation.y = Math.atan2(dx, dz);
                        }
                    }
                }
                wanderNpc.position.y = getGroundHeight(wanderNpc.position.x, wanderNpc.position.z);
            }

            buildPlayer();
            buildWanderNpc();

            // Dodge 3D (lihat js/dodge-3d.js)
            const dodgeFx = createDodgeFx3D(playerGroup);

            // Sprite idle (16 frame, grid 4x4) menggantikan model 3D Lunara
            let idleSprite = null;
            (function buildIdleSprite() {
                const tex = new THREE.TextureLoader().load('lunara_idle.webp');
                tex.encoding = THREE.sRGBEncoding;
                tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
                tex.repeat.set(1 / 4, 1 / 4);
                const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, alphaTest: 0.02 });
                idleSprite = new THREE.Sprite(mat);
                idleSprite.center.set(0.5, 0);
                idleSprite.scale.set(3.4, 3.4, 1);
                playerGroup.add(idleSprite);
            })();

            // Sprite jalan: 8 frame x 4 arah (depan, belakang, kanan, kiri = cermin kanan)
            const WALK_ASPECT = 0.5046;
            let walkSprite = null, walkPrevX = 0, walkPrevZ = 0, walkTimer = 0;
            const walkCamDir = new THREE.Vector3();
            (function buildWalkSprite() {
                const tex = new THREE.TextureLoader().load('lunara_walk.webp');
                tex.encoding = THREE.sRGBEncoding;
                tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
                tex.repeat.set(1 / 8, 1 / 4);
                const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, alphaTest: 0.02 });
                walkSprite = new THREE.Sprite(mat);
                walkSprite.center.set(0.5, 0);
                walkSprite.scale.set(3.4 * WALK_ASPECT, 3.4, 1);
                walkSprite.visible = false;
                playerGroup.add(walkSprite);
                walkPrevX = playerGroup.position.x; walkPrevZ = playerGroup.position.z;
            })();

            // Sprite terbang: 8 frame (grid 4x2)
            const FLY_ASPECT = 0.8867;
            let flySprite = null;
            (function buildFlySprite() {
                const tex = new THREE.TextureLoader().load('lunara_fly.webp');
                tex.encoding = THREE.sRGBEncoding;
                tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
                tex.repeat.set(1 / 4, 1 / 2);
                const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, alphaTest: 0.02 });
                flySprite = new THREE.Sprite(mat);
                flySprite.center.set(0.5, 0);
                flySprite.scale.set(3.4 * FLY_ASPECT, 3.4, 1);
                flySprite.visible = false;
                playerGroup.add(flySprite);
            })();

            // ==========================================
            // 7. ANALOG JOYSTICK, KEYBOARD & UI
            // ==========================================
            const joyInput = { x: 0, y: 0 };
            const keysPressed = {};
            const joystickZone = document.getElementById('joystick-zone');
            const joystickKnob = document.getElementById('joystick-knob');
            let isJoystickDragging = false;
            let activeJoyPointerId = null;

            function updateJoystick(clientX, clientY) {
                const rect = joystickZone.getBoundingClientRect();
                const centerX = rect.left + rect.width / 2;
                const centerY = rect.top + rect.height / 2;
                const maxRadius = rect.width * 0.36;
                let dx = clientX - centerX;
                let dy = clientY - centerY;
                const dist = Math.hypot(dx, dy);
                if (dist > maxRadius) {
                    dx = (dx / dist) * maxRadius;
                    dy = (dy / dist) * maxRadius;
                }
                joystickKnob.style.transform = 'translate(' + dx + 'px, ' + dy + 'px)';
                joyInput.x = dx / maxRadius;
                joyInput.y = dy / maxRadius;
            }

            function resetJoystick() {
                isJoystickDragging = false;
                activeJoyPointerId = null;
                joystickKnob.style.transform = 'translate(0px, 0px)';
                joyInput.x = 0;
                joyInput.y = 0;
            }

            joystickZone.addEventListener('pointerdown', (e) => {
                e.stopPropagation();
                isJoystickDragging = true;
                activeJoyPointerId = e.pointerId;
                if (joystickZone.setPointerCapture) joystickZone.setPointerCapture(e.pointerId);
                updateJoystick(e.clientX, e.clientY);
            });
            joystickZone.addEventListener('pointermove', (e) => {
                if (!isJoystickDragging || e.pointerId !== activeJoyPointerId) return;
                e.stopPropagation();
                updateJoystick(e.clientX, e.clientY);
            });
            joystickZone.addEventListener('pointerup', (e) => { if (e.pointerId === activeJoyPointerId) resetJoystick(); });
            joystickZone.addEventListener('pointercancel', resetJoystick);

            const npcLines = [
                '"Selamat datang di Altar Reruntuhan Kuno, penyihir... Malam ini bintang-bintang bersinar sangat terang di atas pulau ini."',
                '"Rasakan energi keemasan dari lingkaran sihir di tengah altar. Cobalah menaiki tangganya dan lihat partikel sihir menari di sekitarmu."',
                '"Jika lelah menjelajah, duduklah sebentar di dekat sumur tua ini. Angin malam di sini selalu membawa ketenangan."'
            ];
            let currentLineIdx = 0;
            let isNearNpc = false;
            let isDialogOpen = false;

            const speechBubbleBtn = document.getElementById('speech-bubble-btn');
            const npcDialog = document.getElementById('npc-dialog');
            const npcDialogText = document.getElementById('npc-dialog-text');
            const btnCloseDialog = document.getElementById('btn-close-dialog');
            const btnNextDialog = document.getElementById('btn-next-dialog');
            const btnAttack = document.getElementById('btn-attack');
            const btnFly = document.getElementById('btn-fly');
            const btnSettings = document.getElementById('btn-settings');
            const settingsPopup = document.getElementById('settings-popup');
            const gfxLabel = document.getElementById('gfx-label');
            const gfxButtons = document.querySelectorAll('.gfx-btn');
            const hudHpFill = document.getElementById('hud-hp-fill');
            const hudMpFill = document.getElementById('hud-mp-fill');
            const hudStaminaFill = document.getElementById('hud-stamina-fill');
            const hudStaminaTrack = document.getElementById('hud-stamina-track');
            const portalToast = document.getElementById('portal-toast');

            const hudLast = { hp: '', mp: '', st: '' };
            const hudCoords = document.getElementById('hud-coords');
            let hudCoordsLast = '';
            function updateHudBars() {
                const hp = Math.max(0, Math.min(100, (playerState.hp / playerState.maxHp) * 100)).toFixed(1) + '%';
                const mp = Math.max(0, Math.min(100, (playerState.mp / playerState.maxMp) * 100)).toFixed(1) + '%';
                const st = Math.max(0, Math.min(100, (playerState.stamina / playerState.maxStamina) * 100)).toFixed(1) + '%';
                if (hudHpFill && hp !== hudLast.hp) { hudHpFill.style.width = hp; hudLast.hp = hp; }
                if (hudMpFill && mp !== hudLast.mp) { hudMpFill.style.width = mp; hudLast.mp = mp; }
                if (hudStaminaFill && st !== hudLast.st) { hudStaminaFill.style.width = st; hudLast.st = st; }
            }

            function showPortalToast() {
                if (!portalToast) return;
                portalToast.classList.remove('opacity-0', '-translate-y-3');
                portalToast.classList.add('opacity-100', 'translate-y-0');
                if (portalToastTimer) clearTimeout(portalToastTimer);
                portalToastTimer = setTimeout(function () {
                    portalToast.classList.remove('opacity-100', 'translate-y-0');
                    portalToast.classList.add('opacity-0', '-translate-y-3');
                }, 2600);
            }
            updateHudBars();

            function triggerDodge() {
                if (!playerGroup || playerState.isDodging || playerState.stamina < 30) return;
                playerState.stamina = Math.max(0, playerState.stamina - 30);
                playerState.isDodging = true;
                playerState.dodgeTime = 0;
                playerState.dodgeDir.set(0, 0, 1).applyQuaternion(playerGroup.quaternion).normalize();
                updateHudBars();
            }

            if (hudStaminaTrack) {
                hudStaminaTrack.addEventListener('click', (e) => {
                    e.stopPropagation();
                    triggerDodge();
                });
            }

            function toggleFly() {
                if (!playerGroup) return;
                if (!playerState.isFlying && playerState.mp < 5) return;
                playerState.isFlying = !playerState.isFlying;
                btnFly.classList.toggle('fly-active', playerState.isFlying);
                if (playerState.isFlying) flyFxGroup.visible = true;
            }

            btnFly.addEventListener('pointerdown', (e) => e.stopPropagation());
            btnFly.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleFly();
            });

            const graphicsPresets = {
                low:    { label: 'Low',    pixelRatio: 0.75, shadows: false, shadowType: THREE.BasicShadowMap,   shadowSize: 512,  exposure: 0.98, particles: false, stars: false },
                normal: { label: 'Normal', pixelRatio: 1.0,  shadows: true,  shadowType: THREE.BasicShadowMap,   shadowSize: 512,  exposure: 1.02, particles: true,  stars: true  },
                high:   { label: 'High',   pixelRatio: 1.5,  shadows: true,  shadowType: THREE.PCFSoftShadowMap, shadowSize: 1024, exposure: 1.05, particles: true,  stars: true  },
                ultra:  { label: 'Ultra',  pixelRatio: 2.0,  shadows: true,  shadowType: THREE.PCFSoftShadowMap, shadowSize: 2048, exposure: 1.12, particles: true,  stars: true  }
            };

            function applyGraphicsPreset(presetKey) {
                const cfg = graphicsPresets[presetKey];
                if (!cfg) return;
                renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.pixelRatio));
                renderer.shadowMap.enabled = cfg.shadows;
                renderer.shadowMap.type = cfg.shadowType;
                renderer.toneMappingExposure = cfg.exposure;
                if (moonLight.shadow.mapSize.width !== cfg.shadowSize) {
                    moonLight.shadow.mapSize.width = cfg.shadowSize;
                    moonLight.shadow.mapSize.height = cfg.shadowSize;
                    if (moonLight.shadow.map) {
                        moonLight.shadow.map.dispose();
                        moonLight.shadow.map = null;
                    }
                }
                if (magicParticles) magicParticles.visible = cfg.particles;
                if (starField) starField.visible = cfg.stars;
                if (gfxLabel) gfxLabel.textContent = cfg.label;
                gfxButtons.forEach(function (b) {
                    b.classList.toggle('active-gfx', b.dataset.gfx === presetKey);
                });
            }

            if (btnSettings && settingsPopup) {
                btnSettings.addEventListener('click', (e) => {
                    e.stopPropagation();
                    settingsPopup.classList.toggle('hidden-popup');
                });
                document.addEventListener('click', (e) => {
                    if (!settingsPopup.contains(e.target) && e.target !== btnSettings) {
                        settingsPopup.classList.add('hidden-popup');
                    }
                });
            }
            gfxButtons.forEach(function (b) {
                b.addEventListener('click', (e) => {
                    e.stopPropagation();
                    applyGraphicsPreset(b.dataset.gfx);
                });
            });

            // Deteksi tap/klik pada gerbang portal 3D untuk mengaktifkan portal
            const clickRaycaster = new THREE.Raycaster();
            const clickNdc = new THREE.Vector2();
            renderer.domElement.addEventListener('pointerdown', (e) => {
                if ((e.button === 0 || e.pointerType === 'touch') && portalGateGroup) {
                    clickNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
                    clickNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
                    clickRaycaster.setFromCamera(clickNdc, camera);
                    const gateHits = [];
                    if (gateHits.length > 0) {
                        triggerPortalOpen();
                    }
                }
            });

            function triggerAttack() {
                if (!playerGroup || playerState.isAttacking || playerState.mp < 15) return;
                playerState.mp = Math.max(0, playerState.mp - 15);
                updateHudBars();
                playerState.isAttacking = true;
                playerState.attackTime = 0;
                hasExplodedThisCast = false;
                attackGroup.visible = true;

                btnAttack.classList.add('attack-pressing', 'attack-cooldown');
                setTimeout(function () { btnAttack.classList.remove('attack-pressing'); }, 150);

                const sAttr = atkSparks.geometry.attributes.position;
                for (let i = 0; i < atkSparkCount; i++) {
                    sAttr.setXYZ(i, (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.35, Math.random() * 0.45);
                    atkSparkVel[i].x = (Math.random() - 0.5) * 2.4;
                    atkSparkVel[i].y = (Math.random() - 0.5) * 2.0;
                    atkSparkVel[i].z = 3.2 + Math.random() * 6.5;
                }
                sAttr.needsUpdate = true;
            }

            btnAttack.addEventListener('pointerdown', (e) => { e.stopPropagation(); triggerAttack(); });
            btnAttack.addEventListener('click', (e) => { e.stopPropagation(); triggerAttack(); });
            const btnDodge = document.getElementById('btn-dodge');
            btnDodge.addEventListener('pointerdown', (e) => { e.stopPropagation(); triggerDodge(); });

            function openDialog() {
                currentLineIdx = 0;
                npcDialogText.textContent = npcLines[currentLineIdx];
                btnNextDialog.textContent = npcLines.length > 1 ? 'Lanjut ▸' : 'Tutup';
                npcDialog.classList.remove('hidden-dialog');
                isDialogOpen = true;
            }

            function closeDialog() {
                npcDialog.classList.add('hidden-dialog');
                isDialogOpen = false;
            }

            speechBubbleBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (isDialogOpen) closeDialog(); else openDialog();
            });
            btnCloseDialog.addEventListener('click', closeDialog);
            btnNextDialog.addEventListener('click', () => {
                if (currentLineIdx < npcLines.length - 1) {
                    currentLineIdx++;
                    npcDialogText.textContent = npcLines[currentLineIdx];
                    btnNextDialog.textContent = currentLineIdx === npcLines.length - 1 ? 'Selesai' : 'Lanjut ▸';
                } else {
                    closeDialog();
                }
            });

            window.addEventListener('keydown', (e) => {
                const key = e.key.toLowerCase();
                keysPressed[key] = true;
                if (key === ' ' || key === 'j') {
                    e.preventDefault();
                    triggerAttack();
                } else if (key === 'f') {
                    e.preventDefault();
                    toggleFly();
                } else if (key === 'shift') {
                    e.preventDefault();
                    triggerDodge();
                } else if (key === 'e' && isNearNpc) {
                    e.preventDefault();
                    if (isDialogOpen) btnNextDialog.click(); else openDialog();
                }
                if (key === 'escape' && isDialogOpen) closeDialog();
            });
            window.addEventListener('keyup', (e) => { keysPressed[e.key.toLowerCase()] = false; });

            window.addEventListener('resize', () => {
                camera.aspect = window.innerWidth / window.innerHeight;
                camera.updateProjectionMatrix();
                renderer.setSize(window.innerWidth, window.innerHeight);
            });

            // ==========================================
            // 8. LOOP ANIMASI & PROYEKSI BUBBLE 2D
            // ==========================================
            const clock = new THREE.Clock();
            const bubbleWorldPos = new THREE.Vector3();
            const scratchForward = new THREE.Vector3();
            const scratchRight = new THREE.Vector3();
            const scratchMove = new THREE.Vector3();
            const scratchUp = new THREE.Vector3(0, 1, 0);

            // Awan senja melayang di bawah pulau (palet dusk, bergerak pelan)
            const underClouds = new THREE.Group();
            scene.add(underClouds);
            (function buildUnderClouds() {
                const palette = [0x4a4f94, 0x7a568f, 0xa86c8e];
                const cloudSphere = new THREE.SphereGeometry(1, 7, 5);
                [[-16, -7, -10, 9], [12, -10, -14, 11], [-8, -12, 12, 10],
                 [18, -8, 10, 8], [0, -15, -2, 13], [-22, -11, -2, 8]].forEach(function (c, i) {
                    const g = new THREE.Group();
                    const mat = new THREE.MeshLambertMaterial({
                        color: palette[i % palette.length], emissive: 0x2a2250, emissiveIntensity: 0.35
                    });
                    for (let k = 0; k < 6; k++) {
                        const m = new THREE.Mesh(cloudSphere, mat);
                        const a = k / 6 * Math.PI * 2 + i;
                        m.position.set(Math.cos(a) * c[3] * 0.45, Math.sin(k * 1.7) * 0.8, Math.sin(a) * c[3] * 0.3);
                        m.scale.setScalar(c[3] * (0.35 + 0.1 * (k % 3)));
                        m.castShadow = false; m.receiveShadow = false;
                        g.add(m);
                    }
                    g.position.set(c[0], c[1], c[2]);
                    g.userData.v = 0.35 + i * 0.07;
                    g.userData.baseY = c[1];
                    underClouds.add(g);
                });
            })();

            // ===== Tabrakan aset & batas bentuk pulau =====
            let awanBoxes = null;
            function awanInsideIsland(x, z) {
                return (x / 28.5) * (x / 28.5) + (z / 40.5) * (z / 40.5) <= 1;
            }
            function awanHitsObstacle(x, z) {
                if (!awanBoxes) awanBoxes = hitTargets.map(function (m) { return new THREE.Box3().setFromObject(m); });
                const feet = getGroundHeight(x, z);
                for (let i = 0; i < awanBoxes.length; i++) {
                    const b = awanBoxes[i];
                    if (b.max.y < feet + 0.5) continue;
                    if (b.min.y > feet + 1.6) continue; // lengkung di atas kepala tidak menghalangi
                    if (x > b.min.x - 0.55 && x < b.max.x + 0.55 && z > b.min.z - 0.55 && z < b.max.z + 0.55) return true;
                }
                return false;
            }
            function awanBlocked(x, z) {
                return !awanInsideIsland(x, z) || awanHitsObstacle(x, z);
            }
            // Geser sepanjang dinding: coba X saja, lalu Z saja, kalau tetap buntu kembali ke posisi awal
            function awanResolve(px, pz) {
                const x = playerGroup.position.x, z = playerGroup.position.z;
                if (!awanBlocked(x, z)) return;
                if (!awanBlocked(x, pz)) { playerGroup.position.z = pz; return; }
                if (!awanBlocked(px, z)) { playerGroup.position.x = px; return; }
                playerGroup.position.x = px; playerGroup.position.z = pz;
            }

            // Penghitung FPS (indikator performa)
            const dbgFpsEl = document.createElement('div');
            dbgFpsEl.style.cssText = 'position:fixed;bottom:8px;left:50%;transform:translateX(-50%);z-index:60;font:600 11px monospace;color:#9ef59e;background:rgba(0,0,0,0.55);padding:2px 8px;border-radius:6px;pointer-events:none';
            dbgFpsEl.textContent = 'FPS --';
            document.body.appendChild(dbgFpsEl);
            let dbgFrames = 0, dbgLast = performance.now();

            // Batas 30 FPS: frame yang terlalu cepat dilewati (clock tidak disentuh)
            const FPS_LIMIT = 30;
            const FRAME_MIN_MS = 1000 / FPS_LIMIT;
            let lastFrameMs = 0;
            function animate(now) {
                requestAnimationFrame(animate);
                if (now - lastFrameMs < FRAME_MIN_MS - 2) return;
                lastFrameMs = now;
                if (window.luminaNPC) window.luminaNPC.tick(now);
                dbgFrames++;
                const dbgNow = performance.now();
                if (dbgNow - dbgLast >= 500) {
                    const fps = Math.round(dbgFrames * 1000 / (dbgNow - dbgLast));
                    dbgFpsEl.textContent = 'FPS ' + fps;
                    dbgFpsEl.style.color = fps >= 50 ? '#9ef59e' : (fps >= 30 ? '#ffd84d' : '#ff6b85');
                    dbgFrames = 0; dbgLast = dbgNow;
                }
                const delta = Math.min(clock.getDelta(), 0.05);
                const elapsed = clock.getElapsedTime();
                underClouds.children.forEach(function (c) {
                    c.position.x += delta * c.userData.v;
                    if (c.position.x > 30) c.position.x = -30;
                    c.position.y = c.userData.baseY + Math.sin(elapsed * 0.6 + c.userData.v * 5) * 0.4;
                });

                // Kamera mengikuti pemain secara halus dalam perspektif isometrik
                if (playerGroup) {
                    orbit.target.x += (playerGroup.position.x - orbit.target.x) * 0.12;
                    orbit.target.y += (Math.max(1.0, playerGroup.position.y + 0.6) - orbit.target.y) * 0.06;
                    orbit.target.z += (playerGroup.position.z - orbit.target.z) * 0.12;
                }
                orbit.theta += (orbit.targetTheta - orbit.theta) * 0.08;
                orbit.phi += (orbit.targetPhi - orbit.phi) * 0.08;
                orbit.radius += (orbit.targetRadius - orbit.radius) * 0.08;
                updateCameraFromOrbit();

                starField.rotation.y = elapsed * 0.008;
                starFieldMat.opacity = 0.72 + Math.sin(elapsed * 1.4) * 0.18;
                skyDome.rotation.y = elapsed * 0.003;

                // Animasi lingkaran sihir emas altar (tajam tanpa silau)
                if (magicCircleMesh && magicRingOuter) {
                    magicCircleMesh.rotation.z += delta * 0.22;
                    magicCircleMesh.material.opacity = 0.84 + Math.sin(elapsed * 2.2) * 0.06;
                    magicRingOuter.material.opacity = 0.36 + Math.sin(elapsed * 2.2) * 0.08;
                    magicLight.intensity = 0.55 + Math.sin(elapsed * 2.2) * 0.1;
                }

                // Partikel emas altar
                const posAttr = magicParticles.geometry.attributes.position;
                for (let i = 0; i < particleCount; i++) {
                    let y = posAttr.getY(i) + pSpeeds[i] * delta;
                    let x = posAttr.getX(i) + Math.sin(elapsed + i) * 0.002;
                    let z = posAttr.getZ(i) + Math.cos(elapsed + i) * 0.002;
                    if (y > 5.4) {
                        const a = Math.random() * Math.PI * 2;
                        const r = Math.random() * 2.4;
                        x = Math.cos(a) * r;
                        z = Math.sin(a) * r;
                        y = 1.25;
                    }
                    posAttr.setXYZ(i, x, y, z);
                }
                posAttr.needsUpdate = true;

                // Animasi serpihan batu obsidian melayang & mengorbit tugu
                if (obeliskDebris.length > 0) {
                    obeliskDebris.forEach(function (chunk) {
                        const d = chunk.userData;
                        d.angle += d.speed * delta;
                        chunk.position.x = Math.cos(d.angle) * d.radius;
                        chunk.position.z = Math.sin(d.angle) * d.radius;
                        chunk.position.y = d.baseY + Math.sin(elapsed * d.bobSpeed + d.phase) * 0.22;
                        chunk.rotation.x += delta * 0.5;
                        chunk.rotation.y += delta * 0.35;
                    });
                }

                // Animasi & State Machine Portal 3D Halus (Dormant -> Active + Pulse & Embers)
                const targetPortalBlend = portalState.active ? 1 : 0;
                portalState.blend += (targetPortalBlend - portalState.blend) * Math.min(1, delta * 2.2);
                const pb = portalState.blend;

                if (portalVortexOuter && portalVortexInner && portalRimMesh) {
                    const pulse = 0.88 + Math.sin(elapsed * 3.2) * 0.12;
                    portalVortexOuter.rotation.z -= delta * 1.1;
                    portalVortexInner.rotation.z += delta * 1.85;
                    const vScale = Math.max(0.01, pb * (0.94 + pulse * 0.08));
                    portalVortexOuter.scale.set(vScale, vScale, 1);
                    portalVortexInner.scale.set(vScale, vScale, 1);
                    portalVortexOuter.material.opacity = pb * 0.86 * pulse;
                    portalVortexInner.material.opacity = pb * 0.72;
                    portalRimMesh.material.opacity = pb * 0.78 * pulse;
                }

                for (let i = 0; i < portalRuneMats.length; i++) {
                    portalRuneMats[i].emissiveIntensity = 0.08 + pb * (1.1 + Math.sin(elapsed * 3.0 + i * 0.4) * 0.25);
                }

                if (portalEmbers) {
                    portalEmbers.material.opacity = pb * 0.9;
                    if (pb > 0.02) {
                        const peAttr = portalEmbers.geometry.attributes.position;
                        for (let i = 0; i < portalEmberCount; i++) {
                            let ey = peAttr.getY(i) + portalEmberSpeeds[i] * delta;
                            if (ey > 3.4) ey = 0.35;
                            peAttr.setY(i, ey);
                        }
                        peAttr.needsUpdate = true;
                    }
                }

                if (portalLight) {
                    portalLight.intensity = pb * (1.6 + Math.sin(elapsed * 3.2) * 0.25);
                }

                // Cooldown notifikasi portal tersegel & aktivasi otomatis saat Lunara mendekat
                if (portalToastCooldown > 0) portalToastCooldown -= delta;
                if (playerGroup) {
                    const distToPortal = Math.hypot(
                        playerGroup.position.x - portalWorldCenter.x,
                        playerGroup.position.z - portalWorldCenter.z
                    );
                    if (distToPortal < 3.2 && !portalTravelling) {
                        portalTravelling = true;
                        window.location.href = 'index.html?from=awan';
                    }
                }

                if (npcBodyGroup) {
                    npcBodyGroup.position.y = Math.sin(elapsed * 2.6) * 0.04;
                    if (npcHitShakeTime > 0) {
                        npcHitShakeTime = Math.max(0, npcHitShakeTime - delta);
                        const shakeAmt = (npcHitShakeTime / 0.35) * 0.14;
                        npcBodyGroup.position.x = Math.sin(elapsed * 60) * shakeAmt;
                        npcBodyGroup.position.z = Math.cos(elapsed * 52) * shakeAmt;
                    } else {
                        npcBodyGroup.position.x = 0;
                        npcBodyGroup.position.z = 0;
                    }
                }

                if (pHalo) {
                    pHalo.rotation.y = elapsed * 1.4;
                    pHalo.position.y = 1.88 + Math.sin(elapsed * 3.0) * 0.045;
                }

                // Update ledakan sihir aktif
                for (let i = activeExplosions.length - 1; i >= 0; i--) {
                    const exp = activeExplosions[i];
                    exp.age += delta;
                    const p = exp.age / exp.duration;
                    if (p >= 1.0) {
                        scene.remove(exp.group);
                        exp.group.traverse(function (o) {
                            if (o.geometry) o.geometry.dispose();
                        });
                        exp.coreMat.dispose(); exp.outerCoreMat.dispose();
                        exp.ringMat1.dispose(); exp.ringMat2.dispose();
                        exp.spikeMat.dispose(); exp.emberMat.dispose();
                        activeExplosions.splice(i, 1);
                        continue;
                    }
                    const easeOut = 1 - Math.pow(1 - p, 3);
                    const fade = 1 - p;

                    exp.coreMesh.scale.setScalar(0.6 + easeOut * 2.4);
                    exp.coreMat.opacity = Math.max(0, 1 - p * 1.4);

                    exp.outerCoreMesh.scale.setScalar(0.7 + easeOut * 3.1);
                    exp.outerCoreMat.opacity = Math.max(0, fade * 0.85);

                    exp.ring1.scale.setScalar(0.8 + easeOut * 4.2);
                    exp.ringMat1.opacity = Math.max(0, fade * 0.95);

                    exp.ring2.scale.setScalar(0.7 + easeOut * 3.5);
                    exp.ring2.rotation.z += delta * 4.0;
                    exp.ringMat2.opacity = Math.max(0, fade * 0.9);

                    exp.spikesGroup.scale.setScalar(0.6 + easeOut * 2.2);
                    exp.spikeMat.opacity = Math.max(0, fade * 0.95);

                    exp.flashLight.intensity = Math.max(0, fade * fade * 8.5);

                    const eAttr = exp.embers.geometry.attributes.position;
                    for (let j = 0; j < exp.emberVel.length; j++) {
                        exp.emberVel[j].y -= 6.5 * delta;
                        eAttr.setXYZ(
                            j,
                            eAttr.getX(j) + exp.emberVel[j].x * delta,
                            eAttr.getY(j) + exp.emberVel[j].y * delta,
                            eAttr.getZ(j) + exp.emberVel[j].z * delta
                        );
                    }
                    eAttr.needsUpdate = true;
                    exp.emberMat.opacity = Math.max(0, fade);
                }

                // Regenerasi & Konsumsi MP / Stamina (HUD Lunara)
                if (playerState.isFlying) {
                    playerState.mp = Math.max(0, playerState.mp - 4 * delta);
                    if (playerState.mp <= 0) {
                        playerState.isFlying = false;
                        btnFly.classList.remove('fly-active');
                    }
                } else if (!playerState.isAttacking) {
                    playerState.mp = Math.min(playerState.maxMp, playerState.mp + 10 * delta);
                }

                if (!playerState.isDodging) {
                    playerState.stamina = Math.min(playerState.maxStamina, playerState.stamina + 18 * delta);
                }
                updateHudBars();

                if (playerGroup && hudCoords) {
                    const cs = 'X ' + playerGroup.position.x.toFixed(1) + '  Y ' + playerGroup.position.y.toFixed(1) + '  Z ' + playerGroup.position.z.toFixed(1);
                    if (cs !== hudCoordsLast) { hudCoords.textContent = cs; hudCoordsLast = cs; }
                }

                // Gerakan Dodge Dash
                if (playerState.isDodging && playerGroup) {
                    playerState.dodgeTime += delta;
                    const dashSpeed = 12.5;
                    const prevX = playerGroup.position.x, prevZ = playerGroup.position.z;
                    playerGroup.position.x = Math.max(-playerState.boundLimit, Math.min(playerState.boundLimit, playerGroup.position.x + playerState.dodgeDir.x * dashSpeed * delta));
                    playerGroup.position.z = Math.max(-playerState.boundLimit, Math.min(playerState.boundLimit, playerGroup.position.z + playerState.dodgeDir.z * dashSpeed * delta));
                    if (!playerState.isFlying) awanResolve(prevX, prevZ);
                    if (playerState.dodgeTime >= playerState.dodgeDuration) {
                        playerState.isDodging = false;
                    }
                }

                // Dodge 3D: update efek dan visibilitas tubuh
                updateDodgeFx3D(dodgeFx, playerBodyGroup, playerState);

                // Sprite idle (loop 16 frame)
                if (idleSprite && playerBodyGroup) {
                    const f = Math.floor(elapsed * 8) % 16;
                    idleSprite.material.map.offset.set((f % 4) / 4, 1 - (Math.floor(f / 4) + 1) / 4);
                }

                // Gerakan karakter pemain
                let moveX = joyInput.x;
                let moveY = joyInput.y;
                if (keysPressed['w'] || keysPressed['arrowup']) moveY -= 1;
                if (keysPressed['s'] || keysPressed['arrowdown']) moveY += 1;
                if (keysPressed['a'] || keysPressed['arrowleft']) moveX -= 1;
                if (keysPressed['d'] || keysPressed['arrowright']) moveX += 1;

                const targetFlyBlend = playerState.isFlying ? 1 : 0;
                playerState.flyBlend += (targetFlyBlend - playerState.flyBlend) * Math.min(1, delta * 5.0);
                const fb = playerState.flyBlend;

                const isMoving = Math.hypot(moveX, moveY) > 0.08;
                if (isMoving && playerGroup) {
                    const inputMag = Math.hypot(moveX, moveY);
                    const normX = moveX / Math.max(1, inputMag);
                    const normY = moveY / Math.max(1, inputMag);

                    const forward = scratchForward;
                    camera.getWorldDirection(forward);
                    forward.y = 0;
                    forward.normalize();

                    const right = scratchRight.crossVectors(forward, scratchUp).normalize();
                    const moveDir = scratchMove.set(0, 0, 0).addScaledVector(forward, -normY).addScaledVector(right, normX).normalize();

                    const currentSpeed = playerState.speed * (1 + fb * 0.25);
                    const prevX = playerGroup.position.x, prevZ = playerGroup.position.z;
                    playerGroup.position.x = Math.max(-playerState.boundLimit, Math.min(playerState.boundLimit, playerGroup.position.x + moveDir.x * currentSpeed * delta));
                    playerGroup.position.z = Math.max(-playerState.boundLimit, Math.min(playerState.boundLimit, playerGroup.position.z + moveDir.z * currentSpeed * delta));
                    if (!playerState.isFlying) awanResolve(prevX, prevZ);
                    playerGroup.rotation.y = Math.atan2(moveDir.x, moveDir.z);

                    if (fb < 0.35) {
                        playerState.walkTime += delta * 12;
                        const swing = Math.sin(playerState.walkTime) * 0.6 * (1 - fb);
                        pLeftLeg.rotation.x = swing;
                        pRightLeg.rotation.x = -swing;
                        if (!playerState.isAttacking) {
                            pLeftArm.rotation.x = -swing * 0.8;
                            pRightArm.rotation.x = swing * 0.8;
                        }
                        playerBodyGroup.position.y = Math.abs(Math.sin(playerState.walkTime)) * 0.08 * (1 - fb);
                        pCloak.rotation.x = 0.25 + Math.abs(Math.sin(playerState.walkTime)) * 0.14;
                        playerBodyGroup.rotation.x *= 0.85;
                    } else {
                        pLeftLeg.rotation.x = 0.38;
                        pRightLeg.rotation.x = 0.52;
                        if (!playerState.isAttacking) {
                            pLeftArm.rotation.x = 0.22;
                            pRightArm.rotation.x = -0.18;
                        }
                        playerBodyGroup.rotation.x += (0.28 - playerBodyGroup.rotation.x) * Math.min(1, delta * 8);
                        pCloak.rotation.x = 0.32 + Math.sin(elapsed * 5.0) * 0.06;
                    }
                } else if (playerGroup) {
                    if (fb < 0.35) {
                        pLeftLeg.rotation.x *= 0.82;
                        pRightLeg.rotation.x *= 0.82;
                        if (!playerState.isAttacking) {
                            pLeftArm.rotation.x *= 0.82;
                            pRightArm.rotation.x *= 0.82;
                        }
                        playerBodyGroup.position.y = Math.sin(elapsed * 2.5) * 0.025;
                        pCloak.rotation.x *= 0.85;
                        playerBodyGroup.rotation.x *= 0.85;
                    } else {
                        pLeftLeg.rotation.x = 0.28 + Math.sin(elapsed * 2.5) * 0.06;
                        pRightLeg.rotation.x = 0.42 - Math.sin(elapsed * 2.5) * 0.06;
                        if (!playerState.isAttacking) {
                            pLeftArm.rotation.x = 0.14;
                            pRightArm.rotation.x = -0.12;
                        }
                        playerBodyGroup.rotation.x *= 0.9;
                        pCloak.rotation.x = 0.18 + Math.sin(elapsed * 3.0) * 0.04;
                    }
                }

                // Pilih sprite jalan sesuai arah gerak terhadap kamera
                if (walkSprite && playerGroup) {
                    const wdx = playerGroup.position.x - walkPrevX, wdz = playerGroup.position.z - walkPrevZ;
                    walkPrevX = playerGroup.position.x; walkPrevZ = playerGroup.position.z;
                    const moving = Math.hypot(wdx, wdz) > 0.01 && !playerState.isDodging;
                    if (moving) {
                        camera.getWorldDirection(walkCamDir);
                        const fl = Math.hypot(walkCamDir.x, walkCamDir.z) || 1;
                        const fx = walkCamDir.x / fl, fz = walkCamDir.z / fl;   // arah pandang kamera di bidang tanah
                        const rx = -fz, rz = fx;                                 // arah kanan layar
                        const sideways = wdx * rx + wdz * rz;
                        const toward = wdx * fx + wdz * fz;
                        // baris atlas: 0 depan, 1 belakang, 2 kanan, 3 kiri
                        const row = Math.abs(toward) > Math.abs(sideways) ? (toward > 0 ? 1 : 0) : (sideways > 0 ? 2 : 3);
                        walkTimer += delta;
                        const f = Math.floor(walkTimer * 10) % 8;
                        walkSprite.material.map.offset.set(f / 8, 1 - (row + 1) / 4);
                        walkSprite.visible = true;
                        if (idleSprite) idleSprite.visible = false;
                    } else {
                        walkSprite.visible = false;
                        walkTimer = 0;
                    }
                }

                // Karakter kembali pakai model 3D Three.js (diam, jalan, terbang); sprite dodge hanya saat dash
                if (playerBodyGroup && idleSprite && walkSprite) {
                    idleSprite.visible = false;
                    walkSprite.visible = false;
                    if (flySprite) flySprite.visible = false;
                }

                // Ketinggian pemain (mengikuti tangga altar + offset terbang)
                if (playerGroup) {
                    const groundY = getGroundHeight(playerGroup.position.x, playerGroup.position.z);
                    const targetY = groundY + fb * (playerState.flyHeight + Math.sin(elapsed * 3.0) * 0.14);
                    playerGroup.position.y += (targetY - playerGroup.position.y) * Math.min(1, delta * 8.0);
                }

                // Efek sihir terbang (Sayap kelelawar/iblis gothic + aura & kilau tongkat)
                if (flyFxGroup) {
                    if (fb > 0.02) {
                        flyFxGroup.visible = true;
                        flyGroundRing.rotation.z += delta * 2.6;
                        flyGroundRing.scale.setScalar(0.65 + fb * 0.6);
                        flyGroundRing.material.opacity = fb * 0.85;

                        flyOrbitRings.rotation.y += delta * 2.4;
                        flyOrbitRings.children.forEach(function (ring, idx) {
                            ring.material.opacity = fb * (idx === 0 ? 0.78 : 0.62);
                        });

                        const flap = Math.sin(elapsed * 5.8) * 0.26 * fb;
                        const spreadZ = (1 - fb) * -0.55;
                        flyWingLeft.rotation.y = 0.22 + (1 - fb) * 0.85 + flap;
                        flyWingLeft.rotation.z = -spreadZ;
                        flyWingRight.rotation.y = -0.22 - (1 - fb) * 0.85 - flap;
                        flyWingRight.rotation.z = spreadZ;

                        const wingScale = 0.45 + fb * 0.68;
                        flyWingLeft.scale.setScalar(wingScale);
                        flyWingRight.scale.setScalar(wingScale);

                        flyWingLeft.userData.membraneMat.opacity = fb * 0.96;
                        flyWingLeft.userData.boneMat.opacity = fb * 0.98;
                        flyWingRight.userData.membraneMat.opacity = fb * 0.96;
                        flyWingRight.userData.boneMat.opacity = fb * 0.98;

                        flySparkles.material.opacity = fb * 0.92;
                        const fsAttr = flySparkles.geometry.attributes.position;
                        for (let i = 0; i < flySparkleCount; i++) {
                            let sy = fsAttr.getY(i) + flySparkleSpeeds[i] * delta;
                            if (flySparkleSpeeds[i] < 0) {
                                if (sy < 0.05) sy = 1.05 + Math.random() * 0.6;
                            } else if (sy > 2.1) {
                                sy = 0.0;
                            }
                            fsAttr.setY(i, sy);
                        }
                        fsAttr.needsUpdate = true;

                        const flarePulse = Math.max(0, Math.sin(elapsed * 2.8));
                        const flareIntensity = Math.pow(flarePulse, 3);
                        flyStaffFlare.material.opacity = fb * flareIntensity * 0.95;
                        const fsScale = 0.45 + flareIntensity * 0.95;
                        flyStaffFlare.scale.set(fsScale, fsScale, 1);

                        flyLight.intensity = fb * 3.8;
                    } else {
                        flyFxGroup.visible = false;
                        flyLight.intensity = 0;
                    }
                }

                // Serangan Laser Sihir Merah Tunggal
                if (playerState.isAttacking && playerGroup) {
                    playerState.attackTime += delta;
                    const t = playerState.attackTime / playerState.attackDuration;

                    if (t < 0.28) {
                        const p = t / 0.28;
                        pRightArm.rotation.x = -1.2 * p;
                        pLeftArm.rotation.x = -0.5 * p;
                        atkCircleOuter.scale.setScalar(0.35 + p * 0.85);
                        atkCircleOuter.rotation.z += delta * 6.5;
                        atkCircleOuter.material.opacity = p * 0.9;
                        atkCircleInner.scale.setScalar(0.4 + p * 0.7);
                        atkCircleInner.material.opacity = p * 0.85;
                        atkBeamCore.material.opacity = 0;
                        atkBeamGlow.material.opacity = 0;
                        atkSparks.material.opacity = 0;
                        atkLight.intensity = p * 4.0;
                    } else if (t < 0.72) {
                        const p = (t - 0.28) / 0.44;
                        pRightArm.rotation.x = -1.2 + p * 0.35;
                        pLeftArm.rotation.x = -0.5 + p * 0.25;
                        atkCircleOuter.rotation.z += delta * 10.0;
                        atkCircleOuter.scale.setScalar(1.2 + Math.sin(p * Math.PI) * 0.22);
                        atkCircleOuter.material.opacity = 0.95;
                        atkCircleInner.material.opacity = 0.9;

                        attackGroup.getWorldPosition(beamOriginWorld);
                        beamDirWorld.set(0, 0, 1).applyQuaternion(playerGroup.quaternion).normalize();
                        const allTargets = npcGroup ? hitTargets.concat([npcGroup]) : hitTargets;
                        raycaster.set(beamOriginWorld, beamDirWorld);
                        raycaster.far = 9.0;
                        const intersects = raycaster.intersectObjects(allTargets, true);

                        let beamWorldLen = 6.4 * 0.68;
                        if (intersects.length > 0) {
                            const hit = intersects[0];
                            beamWorldLen = Math.max(0.6, hit.distance);
                            if (!hasExplodedThisCast) {
                                hasExplodedThisCast = true;
                                spawnExplosion(hit.point);
                                let obj = hit.object;
                                while (obj) {
                                    if (obj === npcGroup) {
                                        npcHitShakeTime = 0.35;
                                        break;
                                    }
                                    obj = obj.parent;
                                }
                            }
                        }

                        const localScaleZ = Math.min(1.35, Math.max(0.18, beamWorldLen / (6.4 * 0.68)));
                        atkBeamCore.scale.set(1, 1, localScaleZ);
                        atkBeamGlow.scale.set(1, 1, localScaleZ);
                        atkBeamCore.material.opacity = 0.96;
                        atkBeamGlow.material.opacity = 0.72;
                        atkLight.intensity = 6.2;

                        atkSparks.material.opacity = 0.95;
                        const sAttr = atkSparks.geometry.attributes.position;
                        for (let i = 0; i < atkSparkCount; i++) {
                            sAttr.setXYZ(
                                i,
                                sAttr.getX(i) + atkSparkVel[i].x * delta,
                                sAttr.getY(i) + atkSparkVel[i].y * delta,
                                sAttr.getZ(i) + atkSparkVel[i].z * delta
                            );
                        }
                        sAttr.needsUpdate = true;
                    } else if (t < 1.0) {
                        const p = (t - 0.72) / 0.28;
                        const fade = 1 - p;
                        pRightArm.rotation.x = -0.85 * fade;
                        pLeftArm.rotation.x = -0.25 * fade;
                        atkCircleOuter.material.opacity = fade * 0.8;
                        atkCircleInner.material.opacity = fade * 0.7;
                        atkBeamCore.material.opacity = fade * 0.8;
                        atkBeamGlow.material.opacity = fade * 0.6;
                        atkSparks.material.opacity = fade * 0.7;
                        atkLight.intensity = fade * 4.5;
                    } else {
                        playerState.isAttacking = false;
                        attackGroup.visible = false;
                        atkLight.intensity = 0;
                        pRightArm.rotation.x = 0;
                        pLeftArm.rotation.x = 0;
                        btnAttack.classList.remove('attack-cooldown');
                    }
                }

                updateWanderNpc(delta, elapsed);

                // Deteksi jarak ke NPC & proyeksi bubble percakapan (...)
                if (playerGroup && npcGroup) {
                    const distToNpc = Math.hypot(
                        playerGroup.position.x - npcGroup.position.x,
                        playerGroup.position.z - npcGroup.position.z
                    );

                    if (distToNpc < 2.8) {
                        isNearNpc = true;
                        npcGroup.rotation.y = Math.atan2(
                            playerGroup.position.x - npcGroup.position.x,
                            playerGroup.position.z - npcGroup.position.z
                        );

                        bubbleWorldPos.set(
                            npcGroup.position.x,
                            npcGroup.position.y + 1.85 + Math.sin(elapsed * 3.0) * 0.08,
                            npcGroup.position.z
                        );
                        bubbleWorldPos.project(camera);

                        const screenX = (bubbleWorldPos.x * 0.5 + 0.5) * window.innerWidth;
                        const screenY = (-bubbleWorldPos.y * 0.5 + 0.5) * window.innerHeight;
                        speechBubbleBtn.style.left = screenX + 'px';
                        speechBubbleBtn.style.top = screenY + 'px';
                        speechBubbleBtn.classList.remove('hidden-bubble');
                    } else {
                        isNearNpc = false;
                        speechBubbleBtn.classList.add('hidden-bubble');
                        if (isDialogOpen && distToNpc > 3.5) {
                            closeDialog();
                        }
                    }
                }

                renderer.render(scene, camera);
                window.__hideLoader();
            }

            // Pre-compile shader untuk kondisi "ada 1 lampu ledakan" agar tidak patah (stutter) saat serangan pertama
            (function prewarmExplosionShader() {
                try {
                    getSharedExpLight();
                    renderer.compile(scene, camera);
                } catch (e) { console.warn('prewarm dilewati', e); }
            })();

            animate(performance.now());
        }
