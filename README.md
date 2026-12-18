# Repo Game (Hutan Isometrik / Diorama)

## Susunan folder
```
repo/
├── index.html              # kerangka HTML + pemanggilan script
├── peta-awan.html          # halaman terpisah (belum diubah)
├── css/
│   └── style.css           # seluruh style (sebelumnya inline)
└── js/
    ├── boot.js             # error handler & helper awal
    ├── dodge-3d.js         # efek dodge 3D murni (createDodgeFx3D / updateDodgeFx3D)
    ├── main.js             # logika utama scene, karakter, animasi, input
    └── assets/
        ├── textures.js     # data base64 tekstur & sprite (window.ASSETS)
        └── grass.js        # data rumput (window.GRASS_DATA)
```

## Urutan load (penting)
1. three.js (CDN)
2. js/boot.js
3. js/assets/textures.js
4. js/assets/grass.js
5. js/dodge-3d.js
6. js/main.js

## Catatan
- Sprite dodge 2D lama dihapus, diganti dodge-3d.js.
- Data base64 dipindah ke js/assets sehingga main.js jauh lebih ringan.
- Animasi karakter (idle/jalan/terbang) masih ada di main.js dalam satu closure initDiorama().
