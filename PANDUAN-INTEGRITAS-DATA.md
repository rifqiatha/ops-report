# Tampilan, penarikan spreadsheet dan penyimpanan data (r63)

Panel Penanda tanggal pada Absensi, filter Laporan Pekerjaan, dan pengaturan
cetak suhu memakai susunan yang dapat membungkus sesuai lebar kartu. Ukuran
kontrol tidak lagi memaksa kartu menjadi lebih lebar daripada ruang halaman
setelah dikurangi sidebar. Tombol tetap terlihat di dalam batas kartu tanpa
menyembunyikan bagian yang melewati batas dengan pemotongan CSS.

Uji `tests/container-bounds.cjs` memeriksa batas input, pilihan, dan tombol pada
sebelas modul di sepuluh lebar layar (320–1920 piksel), termasuk panel sinkronisasi
yang dibuka. Uji juga menerapkan rentang izin dan memverifikasi penyimpanannya.
Uji ini disertakan dalam suite regresi.

## Login dan susunan tindakan halaman

HTML awal sekarang memakai form login yang sama dengan aplikasi aktif. Akun
diisi setelah inisialisasi; password tidak diisi otomatis pada HTML. Logout
menghapus sesi dan password serta menampilkan form yang sudah siap tanpa
memuat ulang halaman. Pilihan logout tetap dihormati ketika tab dimuat ulang.
Media background yang diunggah tetap digunakan, dan tombol AI disembunyikan
selama tampilan login aktif.

Tindakan halaman dikelompokkan dalam satu area dengan ukuran, jarak, dan
perataan yang konsisten. Tombol penambahan, unggah, dan penghapusan mempertahankan
handler serta data masing-masing. Tata letak menyesuaikan lebar layar; notifikasi
ditampilkan di atas tombol AI agar tidak saling menutupi. Pengaturan presentasi
bersama berada di `dist/auth-workspace.css` dan `dist/workspace-layout.js`.

Uji `tests/logout-layout.cjs` mencakup HTML sebelum JavaScript dimuat, logout,
login kembali, serta posisi tombol di delapan modul pada tiga lebar layar.
Uji ini otomatis dijalankan oleh `tests/regression-suite.cjs`.

## Penarikan dan arsip

Tombol tarik Suhu Server dan Laporan Pekerjaan sekarang melewati alur backend
yang sama: simpan perubahan tertunda, tarik sumber, baca arsip server terbaru,
perbarui tampilan beserta snapshot penyimpanan. Snapshot disalin terpisah dari
baris yang sedang diedit. Handler JSONP lama yang mengambil alih tombol sudah
dihapus. Endpoint, token, dan jadwal suhu tersimpan dipertahankan saat membuka form.

Penarikan Checklist/Speedtest Internet menggunakan `/api/internet/sync` dan
arsip tersendiri, dengan perlindungan terhadap penyimpanan bersamaan. Respons
HTML login Google dilaporkan sebagai kesalahan deployment, bukan dianggap data.
Kegagalan salah satu sumber suhu tidak menghapus ruangan yang masih tersimpan.
Permintaan browser dibatasi 65 detik; penarikan Google di server 25 detik.
Kegagalan simpan ditampilkan di header dan perubahan dapat dicoba simpan kembali.

Angka lampiran adalah jumlah berkas asli, bukan jumlah baris spreadsheet. Panel
lampiran kosong tidak lagi ditampilkan pada Absensi. Data absensi dilihat dari
jumlah arsip dan tabel, termasuk periode yang dipilih. Parser juga mengenali
kolom `Employee Name`, `Nama Karyawan`, `Check In`, dan `Check Out`.

Impor Absensi dan Unggah File pada halaman Absensi menerima CSV, XLS, XLSX.
Semua lembar di setiap workbook diproses. Nama depan dan belakang digabung,
tanggal dinormalisasi, detik jam serta alasan izin dipertahankan. Impor berikutnya
digabung dengan arsip. Unggahan ulang nama/tanggal yang sama tidak menggandakan
baris; jam masuk paling awal dan jam pulang paling akhir dipertahankan.
Untuk koreksi jam lama yang salah, gunakan Edit, bukan impor ulang.

Satu batch gagal dibaca tidak mengubah data. Pemrosesan dibatasi 30 file,
10 MB per file, dilakukan bergantian agar penggunaan memori lebih terkendali.
Pesan berhasil muncul setelah server mengonfirmasi penyimpanan. Jika jaringan
gagal saat menyimpan, perubahan tetap di memori/cache browser dan pesan gagal
ditampilkan; jangan tutup tab sebelum mencoba penyimpanan kembali.

Unggah File pada modul lain menyimpan berkas asli di server (maksimal 5 MB per
file), dengan daftar Lampiran tersimpan yang dapat dibuka dan diunduh kembali.
Menyimpan lampiran tidak otomatis mengekstrak tabel dari PDF/gambar. Metadata
unggahan versi lama tidak dapat memulihkan berkas yang dahulu belum disimpan.

## Arsip dan beberapa perangkat

Browser mengirim perubahan dibandingkan snapshot terakhir, agar penyimpanan
dari perangkat berbeda mempertahankan baris lain. Konflik pada perubahan baris
yang sama ditolak dengan HTTP 409. Muat ulang lalu periksa data terbaru sebelum
mengubah baris itu lagi. Klien lama tanpa snapshot masih kompatibel, namun
sebaiknya semua perangkat memuat ulang setelah deploy untuk memakai perlindungan ini.

Modul yang tidak disertakan tidak dikosongkan. Batas 10.000 baris per modul
ditolak secara eksplisit, bukan dipotong diam-diam. Simpan state tidak lagi
menghapus lampiran struk secara otomatis. Cadangan 20 state sebelumnya disimpan
di `data/state-backups/`, dan lampiran di `data/attachments/`. Pada CasaOS, host
directory-nya `casaos/data/`. Cadangkan folder ini bersama dump MySQL dan `.env`.
Cadangan memuat data internal; jangan commit atau bagikan ke GitHub.

Data yang hilang sebelum pembaruan hanya dapat dipulihkan dari backup,
perangkat yang masih menyimpan cache, atau file sumber; r60 tidak otomatis
menciptakan kembali data yang telah tertimpa.

## Deploy di CasaOS

SSH dari sesi pengembangan harus memiliki kredensial yang valid. Jika akses SSH
tidak tersedia, jalankan langkah berikut di Terminal CasaOS:

```bash
cd /DATA/AppData/ops-report-source
git status --short
```

Jika ada perubahan file source, periksa `git diff` terlebih dahulu. Jangan
menggunakan `reset --hard`. Setelah source bersih, ambil script dari branch main:

```bash
git fetch origin main
git show origin/main:casaos/deploy-safe.sh > /tmp/ops-report-deploy-safe.sh
bash /tmp/ops-report-deploy-safe.sh
```

Script menyimpan state, dump MySQL, `.env`, dan berkas aplikasi sebelum pull.
Jika kredensial MySQL tidak ada di `.env` root (misalnya instalasi awal memakai
env file CasaOS lain), script mengambil nilai yang sudah digunakan container
MySQL/OPS Report untuk proses deployment. Nilai tersebut tidak dicetak, tidak
ditulis ke GitHub, dan kedua file `.env` tetap dipertahankan. Script menolak
container dari project lain atau perubahan alamat/driver database.
Hanya container OPS Report dibangun ulang. Volume database tetap digunakan.
Setelah server hidup, jumlah baris sebelum/sesudah dibandingkan.
Selesaikan penyuntingan pada perangkat lain selama proses deploy.

Setelah sukses, muat ulang website (Ctrl+Shift+R), impor dua file berbeda secara
bergantian, periksa keduanya pada filter bulan masing-masing, lalu muat ulang.
Filter bulan hanya menampilkan periode terpilih; arsip bulan lain tetap tersimpan.

## Pengujian lokal

### Template cetak suhu r64

Cetak bulanan Lantai 5 dan R.610 Kaca memakai satu template `reference-v1`
di `dist/temperature-print.js` dan `dist/temperature-print.css`. Template mengikuti
gambar referensi: satu baris header, tanggal lengkap, Normal/Abnormal dengan
coretan pada pilihan yang tidak dipilih, lima catatan, area tanda tangan, nama,
dan tanggal persetujuan terpisah. Tidak ada legenda atau baris periode tambahan.

Ukuran kertas A4 portrait dengan lebar tabel 202 mm. Warna header abu-abu,
hari libur merah, izin/cuti kuning, serta header catatan putih ditetapkan pada
template agar hasilnya konsisten. Pengaturan warna cetak lama tetap tersimpan,
tetapi tidak digunakan untuk formulir ini. Tombol cetak di panel pemeriksaan,
pengaturan bulanan, dan pemanggilan cetak ruangan lama menuju template yang sama.

Jendela cetak dibuka langsung dari klik pengguna. CSS dimuat melalui aplikasi
dan disematkan ke pratinjau; paraf serta tanda tangan tersimpan ditunggu hingga
selesai dimuat sebelum dialog cetak dibuka. Jika template atau gambar gagal
dimuat, pratinjau menampilkan pesan untuk mencoba kembali. Tanda tangan tidak
dibuat otomatis dan data pemeriksaan tidak diubah oleh proses cetak.

`tests/temperature-reference.cjs` dijalankan oleh suite regresi. Uji memeriksa
kedua ruangan untuk bulan 28, 29, 30, dan 31 hari: delapan PDF satu halaman A4,
warna pada media cetak, proporsi tabel/header/footer, paraf, tanda tangan,
serta teks dan gambar yang tetap di dalam sel. Uji cache lama dijalankan melalui
`tests/temperature-print.cjs`. Hasil printer fisik perlu diperiksa setelah deploy.

Node 22+ dan Chrome diperlukan. `tests/data-integrity.cjs` memakai database
sementara, file CSV/XLSX sintetis, dan parser SheetJS asli. Unduh parser pengujian
ke file sementara `ops-test-xlsx.js` sebelum menjalankannya:

```powershell
Invoke-WebRequest 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js' -OutFile (Join-Path $env:TEMP 'ops-test-xlsx.js')
node tests/data-integrity.cjs
node tests/spreadsheet-sync.cjs
node tests/regression-suite.cjs
node tests/temperature-print.cjs
```

Uji spreadsheet memakai server nyata dan respons sumber simulasi melalui preload
khusus pengujian. Uji mencakup klik tombol, perubahan tertunda, edit sesudah tarik,
kegagalan parsial, respons HTML, simpan ulang sesudah gagal jaringan, dan reload.
Suite ini tidak memanggil spreadsheet produksi maupun FreeLLMAPI produksi.
Koneksi Google, MySQL CasaOS, dan model AI perlu diverifikasi pada host setelah deploy.
