/* Model 3D Amfiteater Kuno (dimuat index.html; butuh THREE). Gambar 2D: amfiteater_kuno_w14.png */
let BKT=null;
function bkStone(base = '#cfc4a8', seam = '#5e5544', mossChance = 0.25) {
          const c = document.createElement('canvas');
          c.width = 512; c.height = 512;
          const ctx = c.getContext('2d');

          ctx.fillStyle = base;
          ctx.fillRect(0, 0, 512, 512);

          const rows = 8;
          const rowH = 512 / rows;
          for (let r = 0; r < rows; r++) {
            const y = r * rowH;
            const offset = (r % 2) * 48;
            for (let x = -48; x < 512; x += 96) {
              const w = 96;
              const shade = (Math.random() - 0.5) * 20;
              const R = Math.min(255, Math.max(0, 204 + shade));
              const G = Math.min(255, Math.max(0, 192 + shade));
              const B = Math.min(255, Math.max(0, 162 + shade));
              ctx.fillStyle = `rgb(${R},${G},${B})`;
              ctx.fillRect(x + offset + 2, y + 2, w - 4, rowH - 4);

              ctx.strokeStyle = seam;
              ctx.lineWidth = 3;
              ctx.strokeRect(x + offset, y, w, rowH);

              if (Math.random() < 0.35) {
                ctx.beginPath();
                const cx = x + offset + 15 + Math.random() * 60;
                const cy = y + 10 + Math.random() * 40;
                ctx.moveTo(cx, cy);
                ctx.lineTo(cx + (Math.random() - 0.5) * 32, cy + (Math.random() - 0.5) * 24);
                ctx.strokeStyle = seam;
                ctx.lineWidth = 1.6;
                ctx.stroke();
              }
            }
          }

          for (let i = 0; i < 1000; i++) {
            const x = Math.random() * 512;
            const y = Math.random() * 512;
            const isMoss = Math.random() < mossChance;
            ctx.fillStyle = isMoss
              ? (Math.random() < 0.5 ? '#5c7838' : '#738f44')
              : (Math.random() < 0.5 ? '#b3a78b' : '#dfd6be');
            ctx.globalAlpha = isMoss ? 0.24 : 0.16;
            ctx.beginPath();
            ctx.arc(x, y, 1.5 + Math.random() * 5.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          const tex = new THREE.CanvasTexture(c);
          tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
          tex.colorSpace=THREE.SRGBColorSpace;return tex;
        }

        function bkArena() {
          const c = document.createElement('canvas');
          c.width = 512; c.height = 512;
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#c8bc9f';
          ctx.fillRect(0, 0, 512, 512);

          const grid = 12;
          const s = 512 / grid;
          for (let gx = 0; gx < grid; gx++) {
            for (let gy = 0; gy < grid; gy++) {
              const v = (Math.random() - 0.5) * 22;
              ctx.fillStyle = `rgb(${202 + v}, ${190 + v}, ${158 + v})`;
              ctx.fillRect(gx * s + 1.5, gy * s + 1.5, s - 3, s - 3);
              ctx.strokeStyle = '#625946';
              ctx.lineWidth = 2;
              ctx.strokeRect(gx * s, gy * s, s, s);
            }
          }

          for (let i = 0; i < 65; i++) {
            const rx = 40 + Math.random() * 432;
            const ry = 40 + Math.random() * 432;
            const rr = 6 + Math.random() * 24;
            ctx.fillStyle = Math.random() < 0.5 ? '#6d8a3f' : '#859c4d';
            ctx.globalAlpha = 0.38;
            ctx.beginPath();
            ctx.arc(rx, ry, rr, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          const t_=new THREE.CanvasTexture(c);t_.colorSpace=THREE.SRGBColorSpace;return t_;
        }

        
function bkTex(){return BKT??={stone:bkStone('#cfc4a8','#5c5342',.24),dark:bkStone('#b0a68d','#4c4538',.34),arena:bkArena()}}
function amfiteater(){let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
const _t=bkTex(),texStone=_t.stone,texDarkStone=_t.dark,texArena=_t.arena;

        const matStone = new THREE.MeshStandardMaterial({ map: texStone, roughness: 0.88, metalness: 0.04 });
        const matDarkStone = new THREE.MeshStandardMaterial({ map: texDarkStone, roughness: 0.92, metalness: 0.04 });
        const matArena = new THREE.MeshStandardMaterial({ map: texArena, roughness: 0.9, metalness: 0.02 });
        const matMoss = new THREE.MeshStandardMaterial({ color: '#587836', roughness: 0.96 });
        const matBush = new THREE.MeshStandardMaterial({ color: '#46642b', roughness: 0.95 });
        const matVine = new THREE.MeshStandardMaterial({ color: '#3b5723', roughness: 0.95 });
        const matStatue = new THREE.MeshStandardMaterial({ color: '#c4ba9e', roughness: 0.78, metalness: 0.05 });

        const root = new THREE.Group();
        

        function addStoneBlock(w, h, d, x, y, z, rotY = 0, dark = false, parent = root) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), dark ? matDarkStone : matStone);
          m.position.set(x, y, z);
          m.rotation.y = rotY;
          parent.add(m);
          return m;
        }

        /* =========================================================
         * 5. BASIS / FONDASI SEGI DELAPAN & BLOK BATU KUNO
         * ========================================================= */
        const baseMain = new THREE.Mesh(new THREE.CylinderGeometry(13.2, 13.8, 1.4, 8), matDarkStone);
        baseMain.rotation.y = Math.PI / 8;
        baseMain.position.y = -0.7;
        root.add(baseMain);

        addStoneBlock(14.5, 1.4, 5.2, 0, -0.7, 7.6, 0, true);

        for (let x = -6.8; x <= 6.8; x += 1.7) {
          if (Math.abs(x) < 1.8) continue;
          const bh = 0.75 + rnd() * 0.28;
          addStoneBlock(1.55, bh, 0.9, x, bh / 2 - 0.1, 10.1, (rnd() - 0.5) * 0.06, rnd() < 0.35);
        }

        /* =========================================================
         * 6. ARENA TENGAH & LINGKARAN BATU PECAH
         * ========================================================= */
        const arenaFloor = new THREE.Mesh(new THREE.CylinderGeometry(6.9, 6.9, 0.22, 32), matArena);
        arenaFloor.position.set(0, 0.08, 0.2);
        root.add(arenaFloor);

        const centerRing = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.28, 8, 28, Math.PI * 1.78), matStone);
        centerRing.rotation.x = Math.PI / 2;
        centerRing.rotation.z = 0.5;
        centerRing.position.set(0, 0.26, 0.2);
        root.add(centerRing);

        const centerSlab = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.5, 0.14, 18), matDarkStone);
        centerSlab.position.set(0, 0.16, 0.2);
        root.add(centerSlab);

        for (let i = 0; i < 16; i++) {
          const ang = rnd() * Math.PI * 2;
          const rad = 2.0 + rnd() * 4.4;
          const m = new THREE.Mesh(new THREE.SphereGeometry(0.45 + rnd() * 0.45, 7, 5), matMoss);
          m.scale.set(1.5, 0.22, 1.2);
          m.position.set(Math.cos(ang) * rad, 0.18, 0.2 + Math.sin(ang) * rad);
          root.add(m);
        }

        /* =========================================================
         * 7. TRIBUN BERUNDAK (5 Tingkat Tapal Kuda) + Tangga Radial
         * ========================================================= */
        const tiers = 5;
        const seatGroup = new THREE.Group();
        root.add(seatGroup);

        const startAng = 0.16 * Math.PI;
        const endAng = 0.84 * Math.PI;

        for (let t = 0; t < tiers; t++) {
          const rIn = 6.3 + t * 0.82;
          const rOut = rIn + 0.86;
          const height = 0.65 + t * 0.62;

          const shape = new THREE.Shape();
          shape.absarc(0, 0, rOut, startAng, endAng, false);
          shape.absarc(0, 0, rIn, endAng, startAng, true);
          shape.closePath();

          const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 28 });
          const mesh = new THREE.Mesh(geo, t % 2 === 0 ? matStone : matDarkStone);
          mesh.rotation.x = -Math.PI / 2;
          mesh.position.y = 0.05;
          seatGroup.add(mesh);
        }

        const outerShape = new THREE.Shape();
        outerShape.absarc(0, 0, 11.1, 0.08 * Math.PI, 0.92 * Math.PI, false);
        outerShape.absarc(0, 0, 10.2, 0.92 * Math.PI, 0.08 * Math.PI, true);
        outerShape.closePath();
        const outerWallGeo = new THREE.ExtrudeGeometry(outerShape, { depth: 4.5, bevelEnabled: false, curveSegments: 32 });
        const outerWall = new THREE.Mesh(outerWallGeo, matStone);
        outerWall.rotation.x = -Math.PI / 2;
        outerWall.position.y = 0.05;
        root.add(outerWall);

        function addRadialStairs(angleRad) {
          const g = new THREE.Group();
          g.rotation.y = angleRad;
          for (let s = 0; s < 10; s++) {
            const dist = 6.1 + s * 0.44;
            const h = 0.35 + s * 0.32;
            const step = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 0.48), matDarkStone);
            step.position.set(0, h, -dist);
            g.add(step);
          }
          root.add(g);
        }
        addRadialStairs(0);
        addRadialStairs(0.62);
        addRadialStairs(-0.62);

        /* =========================================================
         * 8. MENARA PENGAWAS BELAKANG (UTARA)
         * ========================================================= */
        const tower = new THREE.Group();
        tower.position.set(0, 0, -9.8);
        root.add(tower);

        addStoneBlock(4.4, 8.2, 4.0, 0, 4.1, 0, 0, false, tower);
        addStoneBlock(4.75, 0.42, 4.35, 0, 4.8, 0, 0, true, tower);
        addStoneBlock(4.7, 0.38, 4.3, 0, 7.6, 0, 0, true, tower);

        const darkHoleMat = new THREE.MeshBasicMaterial({ color: '#1f1c18' });
        const tDoor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.9, 0.25), darkHoleMat);
        tDoor.position.set(0, 3.85, 1.98);
        tower.add(tDoor);
        const tDoorArch = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.26, 16), darkHoleMat);
        tDoorArch.rotation.x = Math.PI / 2;
        tDoorArch.position.set(0, 4.8, 1.98);
        tower.add(tDoorArch);

        const tWin = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.0, 0.25), darkHoleMat);
        tWin.position.set(0, 6.0, 1.98);
        tower.add(tWin);
        const tWinR = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.95, 0.65), darkHoleMat);
        tWinR.position.set(2.15, 6.0, 0.2);
        tower.add(tWinR);

        addStoneBlock(1.4, 1.6, 1.1, -1.5, 8.6, 1.4, 0, true, tower);
        addStoneBlock(1.3, 2.2, 1.2, -1.4, 8.9, -1.3, 0, false, tower);
        addStoneBlock(1.8, 1.1, 1.1, 1.2, 8.35, -1.3, 0, true, tower);
        addStoneBlock(1.1, 0.8, 1.2, 1.5, 8.2, 1.2, 0, false, tower);

        /* =========================================================
         * 9. ARKADE 4 KOLOM (KANAN-BELAKANG / TIMUR LAUT)
         * ========================================================= */
        const arcade = new THREE.Group();
        arcade.position.set(6.9, 4.0, -5.6);
        arcade.rotation.y = -0.78;
        root.add(arcade);

        const colX = [-3.0, -1.0, 1.0, 3.0];
        colX.forEach((x, idx) => {
          addStoneBlock(0.62, 3.1, 0.62, x, 1.55, 0, 0, idx % 2 === 1, arcade);
          addStoneBlock(0.82, 0.28, 0.82, x, 3.15, 0, 0, true, arcade);
          if (idx < colX.length - 1) {
            const arch = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.26, 7, 14, Math.PI), matStone);
            arch.position.set(x + 1.0, 3.0, 0);
            arcade.add(arch);
          }
        });
        addStoneBlock(5.2, 0.52, 0.82, -0.8, 4.05, 0, 0, false, arcade);
        addStoneBlock(1.9, 0.42, 0.78, 2.2, 3.98, 0, 0, true, arcade);

        /* =========================================================
         * 10. LENGKUNGAN GERBANG SAMPING (KIRI-BELAKANG / BARAT LAUT)
         * ========================================================= */
        const nwArchGroup = new THREE.Group();
        nwArchGroup.position.set(-8.6, 3.6, -4.4);
        nwArchGroup.rotation.y = 0.82;
        root.add(nwArchGroup);

        addStoneBlock(0.95, 2.7, 0.95, -1.25, 1.35, 0, 0, true, nwArchGroup);
        addStoneBlock(0.95, 2.7, 0.95, 1.25, 1.35, 0, 0, true, nwArchGroup);
        const nwArch = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.36, 8, 16, Math.PI), matStone);
        nwArch.position.set(0, 2.5, 0);
        nwArchGroup.add(nwArch);

        /* =========================================================
         * 11. GERBANG MASUK SELATAN (DEPAN), TANGGA, PATUNG, & TANGGA SAMPING
         * ========================================================= */
        const gate = new THREE.Group();
        gate.position.set(0, 0, 8.6);
        root.add(gate);

        addStoneBlock(1.75, 4.8, 1.65, -2.05, 2.4, 0, 0, false, gate);
        addStoneBlock(1.75, 4.8, 1.65, 2.05, 2.4, 0, 0, false, gate);
        addStoneBlock(2.05, 0.4, 1.95, -2.05, 4.9, 0, 0, true, gate);
        addStoneBlock(2.05, 0.4, 1.95, 2.05, 4.9, 0, 0, true, gate);

        const sArch = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.42, 8, 18, Math.PI), matStone);
        sArch.position.set(0, 2.75, 0);
        gate.add(sArch);

        addStoneBlock(5.2, 0.55, 1.45, 0, 4.35, 0, 0, true, gate);

        for (let i = 0; i < 6; i++) {
          const st = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.28, 0.65), i % 2 === 0 ? matStone : matDarkStone);
          st.position.set(0, -1.25 + i * 0.25, 2.6 - i * 0.48);
          gate.add(st);
        }
        addStoneBlock(0.55, 1.5, 3.2, -2.05, -0.55, 1.35, 0, true, gate);
        addStoneBlock(0.55, 1.5, 3.2, 2.05, -0.55, 1.35, 0, true, gate);

        // Patung batu di sebelah kanan bawah tangga
        const statue = new THREE.Group();
        statue.position.set(3.45, -1.3, 10.6);
        root.add(statue);

        addStoneBlock(1.45, 0.45, 1.45, 0, 0.22, 0, 0, true, statue);
        addStoneBlock(1.15, 0.9, 1.15, 0, 0.85, 0, 0, false, statue);
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 1.75, 10), matStatue);
        torso.position.y = 2.15;
        statue.add(torso);
        const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.5, 0.42), matStatue);
        shoulders.position.y = 2.7;
        statue.add(shoulders);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10), matStatue);
        head.position.y = 3.28;
        statue.add(head);

        // Tangga samping kecil di sebelah kiri
        const sideStairs = new THREE.Group();
        sideStairs.position.set(-10.8, -1.2, 4.2);
        sideStairs.rotation.y = 0.55;
        root.add(sideStairs);
        for (let i = 0; i < 6; i++) {
          const st = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.28, 0.52), matStone);
          st.position.set(-i * 0.42, i * 0.28, 0);
          sideStairs.add(st);
        }

        /* =========================================================
         * 12. DINDING DEPAN KIRI & KANAN YANG PECAH TIDAK RATA
         * ========================================================= */
        addStoneBlock(2.2, 4.2, 1.35, -7.2, 2.1, 7.2, -0.35, false);
        addStoneBlock(2.6, 2.4, 1.25, -5.0, 1.2, 8.2, -0.15, true);
        addStoneBlock(1.8, 1.6, 1.2, -3.4, 0.8, 8.5, 0, false);

        addStoneBlock(2.2, 3.6, 1.3, 7.1, 1.8, 7.3, 0.35, true);
        addStoneBlock(2.6, 2.1, 1.2, 5.0, 1.05, 8.2, 0.15, false);
        addStoneBlock(1.6, 2.8, 1.2, 3.4, 1.4, 8.5, 0, true);

        const rubble = [
          [-9.8, 0.3, 8.5, 0.9, 0.6, 0.7], [-8.6, 0.25, 9.6, 0.6, 0.45, 0.6],
          [-5.6, 0.25, 10.6, 0.75, 0.5, 0.65], [5.8, 0.25, 10.2, 0.8, 0.55, 0.6],
          [8.8, 0.25, 8.4, 0.7, 0.48, 0.7], [11.2, 0.25, 3.8, 0.85, 0.5, 0.7]
        ];
        rubble.forEach(([x, y, z, w, h, d]) => {
          addStoneBlock(w, h, d, x, y, z, rnd() * 1.5, rnd() < 0.5);
        });

        /* =========================================================
         * 13. VEGETASI, SEMAK, & SULUR TANAMAN MERAMBAT
         * ========================================================= */
        function addBush(x, y, z, s = 1, vine = false) {
          const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 * s, 0), vine ? matVine : matBush);
          m.position.set(x, y, z);
          m.scale.set(1.2, 0.75, 1.1);
          root.add(m);
        }

        addBush(-8.8, 4.4, -0.5, 1.1, true);
        addBush(-9.6, 3.8, 1.5, 1.3, false);
        addBush(8.8, 4.4, -0.8, 1.2, true);
        addBush(7.6, 3.9, 4.2, 1.0, false);
        addBush(-3.8, 1.8, 8.4, 0.9, false);
        addBush(4.2, 1.6, 8.2, 1.0, false);
        addBush(-1.8, 8.6, -9.2, 0.85, true);
        addBush(1.2, 8.1, -9.6, 0.7, true);
        addBush(-4.8, 3.8, -8.5, 1.25, true);
        addBush(4.8, 3.8, -8.2, 1.2, true);
        addBush(6.2, 7.9, -4.8, 0.9, true);
        addBush(8.2, 7.8, -6.8, 0.85, false);

        for (let i = 0; i < 8; i++) {
          const ang = 0.22 * Math.PI + (i / 7) * 0.56 * Math.PI;
          const r = 10.75;
          const vine = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.8 + rnd() * 1.4, 0.25), matVine);
          vine.position.set(Math.cos(ang) * r, 3.6, -Math.sin(ang) * r);
          vine.rotation.y = -ang;
          root.add(vine);
        }

        
try{return gabung(root)}catch(e){console.error('gabung gagal, pakai versi biasa',e);return root}}
function gabung(root){root.updateMatrixWorld(true);const by=new Map();
root.traverse(o=>{if(!o.isMesh)return;let g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);if(g.index)g=g.toNonIndexed();if(!by.has(o.material))by.set(o.material,[]);by.get(o.material).push(g);o.geometry.dispose()});
const out=new THREE.Group();
for(const [m,gs] of by){let n=0;for(const g of gs)n+=g.attributes.position.count;const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2);let k=0;
for(const g of gs){const c=g.attributes.position.count;P.set(g.attributes.position.array,k*3);N.set(g.attributes.normal.array,k*3);U.set(g.attributes.uv.array,k*2);k+=c;g.dispose()}
const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(P,3));G.setAttribute('normal',new THREE.BufferAttribute(N,3));G.setAttribute('uv',new THREE.BufferAttribute(U,2));out.add(new THREE.Mesh(G,m))}
return out}
