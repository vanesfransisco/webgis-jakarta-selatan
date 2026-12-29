WEBGIS PENDIDIKAN & TRANSPORTASI — JAKARTA SELATAN
Versi antarmuka interaktif — revisi logo dan simbolisasi asli

CARA MEMBUKA
1. Ekstrak seluruh ZIP terlebih dahulu.
2. Buka folder WebGIS, lalu klik dua kali index.html di Chrome atau Edge.
3. Pastikan app.css, app.js, folder layers, resources, dan webfonts tetap berada dalam folder yang sama.
4. Peta dasar ESRI/OpenStreetMap memerlukan koneksi internet. Pilih "Vektor" untuk tampilan lokal yang tidak membutuhkan internet.
5. Jika tile daring gagal, aplikasi akan beralih ke peta vektor lokal.

FITUR
- Logo DKI Jakarta asli (SVG lokal, dapat ditampilkan secara offline).
- Simbol dan bentuk asli QGIS dipertahankan pada semua skala: area/poligon sekolah, titik bulat stasiun, serta garis jalur rel dan batas administrasi. Warna dan legenda asli juga dipertahankan.
- Ringkasan 854 fitur sekolah, 26 titik stasiun, 60 fitur jalur rel, dan luas wilayah menurut atribut sumber.
- Pencarian: nama sekolah, stasiun, jalur, dan alamat apabila tersedia.
- Filter jenjang (SD, SMP, SMA, SMK, belum diketahui) dan pengelola.
- Layer on/off, pergantian basemap, zoom, kembali ke cakupan wilayah, ukur jarak, mode layar penuh, legenda.
- Klik sekolah: atribut utama, luas geometri, koordinat titik representatif, tiga stasiun terdekat dan seluruh atribut asli.
- Klik stasiun: moda, koordinat, metadata, tiga sekolah terdekat dan analisis radius.
- Klik jalur / garis batas: informasi dari atribut data, panjang atau luas sesuai jenis fitur.
- Analisis jangkauan stasiun 100–2.000 meter menggunakan jarak lurus ke geometri sekolah.
- Unduh CSV hasil filter sekolah dan CSV hasil analisis jangkauan.
- Tata letak responsif: panel dapat dibuka dan ditutup pada layar kecil.

CONTOH PENGGUNAAN
Cari "ASEAN" pada Jelajahi, klik hasil Stasiun MRT ASEAN, lalu klik Analisis jangkauan stasiun. Radius awal 500 m; terdapat 5 fitur sekolah pada data asli, berdasarkan perhitungan aplikasi. Geser radius dan klik Analisis jangkauan untuk menjalankan ulang.

CATATAN DATA
Logo DKI Jakarta: https://commons.wikimedia.org/wiki/File:Coat_of_arms_of_Jakarta.svg (file asli yang dirujuk halaman WebGIS awal, disertakan sebagai SVG lokal).
Tidak ada penggantian poligon sekolah menjadi titik centroid; koordinat representatif digunakan hanya untuk informasi dan ekspor. Sorotan hasil analisis dan seleksi tetap mengikuti geometri sumber.
Seluruh lima file sumber GeoJSON dalam layers tetap dipertahankan tanpa perubahan. Fitur sekolah tidak selalu mewakili institusi unik. Fitur dengan jenjang ganda terhitung pada setiap jenjang relevan. Lokasi dan atribut mengikuti data yang disediakan, bukan kondisi operasional terkini.
Jarak jangkauan menggunakan pendekatan jarak geodesik dari stasiun ke titik terdekat geometri sekolah; bukan jarak melalui jaringan jalan atau waktu tempuh. Luas sumber mengikuti LUASWH, bukan perhitungan luas baru.
index_original.html menyimpan halaman versi sebelumnya; skrip dan aset aslinya juga disertakan.

PEMELIHARAAN
index.html: struktur halaman.
app.css: desain dan responsivitas.
app.js: fungsi peta, pencarian, filter, atribut, pengukuran, analisis radius, ekspor.
layers/: data spasial sumber.

PENGUJIAN
Sintaks JavaScript telah diverifikasi. Seluruh fitur pada kelima layer dan fungsi style QGIS asli telah diuji pada tiga skala resolusi; seluruh geometri asli tetap digunakan oleh fungsi style. Stasiun tetap memakai simbol lingkaran dan sekolah tidak memakai simbol titik pengganti. Logika filter, pencarian, detail atribut, hasil radius (ASEAN 500 m: 5 fitur; 1.000 m: 24 fitur), dan toggle layer diuji menggunakan data serta geometri OpenLayers asli dengan simulasi DOM pada Node.js. Pengujian rendering browser secara langsung dan layanan tile daring belum dapat dilakukan karena browser pengujian tidak tersedia untuk file lokal.
