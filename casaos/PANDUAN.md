# OPS Report di CasaOS

OPS Report saat ini hanya untuk akses lokal/tunnel SSH. Login aplikasi adalah
mode demo dan API belum memiliki autentikasi server; jangan publikasikan port
4173, MySQL, atau phpMyAdmin ke internet/LAN tanpa autentikasi server yang kuat.

## Penting sebelum mulai

- Gunakan folder ini sebagai panduan, tetapi jangan jalankan Compose baru
  sampai Anda memeriksa database dan Compose CasaOS yang sudah ada. `ops-report`
  sebelumnya sudah mempunyai layanan MySQL dan volume tersendiri. Proyek
  Compose yang berbeda bisa membuat volume baru sehingga tampak kosong.
- Pada PC lama, buka Internet dan pastikan data browser telah disimpan ke
  database SQLite; hentikan server sebelum menyalin seluruh folder data,
  termasuk file WAL/SHM jika ada. Jangan menghapus data sumber.
- `migrate-mysql.js` menolak tujuan dengan data dan tidak menggabungkan database.
  Ia memerlukan hak membuat database/tabel. Jangan jalankan ulang untuk
  menimpa data yang telah ada.

## Penyiapan setelah repositori tersedia di GitHub

1. Klon repo pada CasaOS: `git clone URL_REPOSITORI /DATA/AppData/ops-report-source`.
2. Dari folder repo, jalankan `cd casaos` dan salin `.env.example` ke `.env`.
   Isi password baru di `.env` dan batasi akses `chmod 600 .env`.
3. Salin database SQLite yang sudah dicadangkan ke `casaos/data/ops-report.db`
   berikut file WAL/SHM jika ada. Pastikan database sumber sudah ditutup.
4. Pastikan tidak ada layanan atau port yang bentrok dengan MySQL/port 3307,
   phpMyAdmin/port 9191, dan OPS Report/port 4173. Jika layanan lama harus
   dipakai, periksa volume dan konfigurasi terlebih dahulu; jangan `down -v`.
5. `docker compose -p ops-report up -d mysql phpmyadmin` dan tunggu MySQL siap.
6. Baca `MYSQL_ROOT_PASSWORD` secara privat di shell (tanpa menempelkannya ke
   riwayat), ekspor sebagai `OPS_MYSQL_PASSWORD`; jalankan:
   `docker compose -p ops-report run --rm -e OPS_MYSQL_USER=root -e OPS_MYSQL_PASSWORD ops-report node migrate-mysql.js`.
   Jalankan `unset OPS_MYSQL_PASSWORD` setelahnya. Pastikan migrasi sukses.
7. `docker compose -p ops-report up -d --build ops-report`.
8. Akses melalui SSH tunnel `ssh -L 4173:127.0.0.1:4173 -L 9191:127.0.0.1:9191 USER@IP_CASAOS`.
   Buka `http://127.0.0.1:4173` dan `http://127.0.0.1:9191` pada komputer Anda.
9. Bandingkan data dan filter dengan PC lama, tes cetak dan pencatatan pada
   data uji, lalu buat cadangan MySQL secara berkala.

Data disimpan pada volume MySQL `ops-report_mysql_data` jika nama proyek
Compose `ops-report`; pastikan volume itulah yang dipakai instalasi lama
sebelum melanjutkan. `.env` dipakai saat inisialisasi pertama MySQL dan tidak
mengubah password akun MySQL yang sudah ada. Jangan kirim `.env` ke GitHub.
File Apps Script publik berisi token placeholder; tetapkan token sendiri di
editor masing-masing sebelum deployment baru. Deployment aktif tidak berubah.

## Publikasi aman dengan domain Cloudflare dan CasaOS

Jangan membuka port `4173`, `3307`, atau `9191` pada router. OPS Report
menyimpan data internal dan token koneksi spreadsheet. Gunakan Cloudflare
Tunnel dan wajib lindungi hostname tersebut dengan Cloudflare Access sebelum
menyalakan tunnel.

Contoh hostname di bawah memakai `ops.kelas-15-26.online`. Ganti dengan
subdomain milik Anda sendiri. Jika nameserver domain sudah menunjuk ke
Cloudflare, perubahan DNS dilakukan di dasbor Cloudflare, bukan hPanel.

1. Pastikan layanan lokal sehat terlebih dahulu di CasaOS:
   `docker compose ps` lalu `curl http://127.0.0.1:4173/api/health`.
   Hasil yang benar berisi `"ok":true`. Jangan lanjutkan bila aplikasi atau
   migrasi MySQL belum normal.
2. Masuk ke Cloudflare Zero Trust, pilih/daftarkan organisasi, lalu buka
   **Networks > Tunnels > Create a tunnel > Cloudflared**. Beri nama
   `ops-report-casaos`.
3. Pilih Docker sebagai connector, salin **token tunnel** saja (nilai panjang
   setelah `--token`). Simpan token itu pada `CLOUDFLARE_TUNNEL_TOKEN=` di file
   `casaos/.env`, lalu jalankan `chmod 600 .env`.
4. Pada layar tunnel Cloudflare, tambahkan **Public hostname**:
   - Subdomain: `ops`
   - Domain: `kelas-15-26.online`
   - Service type: `HTTP`
   - URL: `http://127.0.0.1:4173`
   Cloudflare akan membuat record DNS CNAME tunnel secara otomatis. Tidak perlu
   membuat A record ke IP rumah atau port-forwarding router.
5. Buat pengunci akses sebelum tunnel dibuka: **Access > Applications > Add an
   application > Self-hosted**. Isi domain `ops.kelas-15-26.online`, lalu buat
   policy **Allow** hanya untuk email admin/staf yang diizinkan. Jangan membuat
   policy `Everyone`.
6. Nyalakan connector dari folder `casaos`:
   `docker compose --profile tunnel up -d cloudflared`
   Cek dengan `docker compose logs --tail 50 cloudflared`. Status tunnel pada
   dasbor Cloudflare harus **Healthy**.
7. Buka `https://ops.kelas-15-26.online` dari jaringan seluler/incognito.
   Halaman Cloudflare Access harus muncul lebih dulu; setelah login, aplikasi
   harus terbuka. Tes filter, cetak, tambah/edit/hapus satu data, dan sinkron
   suhu, pekerjaan, serta internet.

phpMyAdmin tetap hanya boleh diakses melalui SSH tunnel (`127.0.0.1:9191`),
bukan public hostname. Untuk menghentikan akses domain tanpa menghapus data:
`docker compose --profile tunnel stop cloudflared`.
