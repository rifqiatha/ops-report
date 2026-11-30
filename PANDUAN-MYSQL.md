# MySQL lokal untuk OPS Report

Simpan dahulu semua data Internet yang masih ada di browser ke SQLite:
jalankan server versi baru dengan `node server.js`, buka halaman Internet di
browser yang berisi data tersebut, dan tunggu pesan jumlah data tersimpan di
database lokal. Jangan hapus cache browser sebelum proses ini selesai.

Nyalakan MySQL melalui XAMPP. Gunakan akun MySQL yang berhak membuat database;
kata sandi tidak perlu dikirim melalui chat atau disimpan di kode sumber.
Pada PowerShell, jalankan perintah berikut dari folder proyek, dengan nilai
akun yang sesuai:

```powershell
npm install
$env:OPS_MYSQL_HOST = '127.0.0.1'
$env:OPS_MYSQL_PORT = '3306'
$env:OPS_MYSQL_USER = 'root'
$env:OPS_MYSQL_PASSWORD = Read-Host 'Kata sandi MySQL'
$env:OPS_MYSQL_DATABASE = 'ops_report'
node migrate-mysql.js
```

Migrasi membaca database SQLite tanpa mengubahnya. Database MySQL tujuan
harus kosong; migrasi akan berhenti jika sudah ada data, dan memverifikasi
salinan sebelum menyelesaikan transaksi. Data Internet yang hanya ada di
browser harus terlebih dahulu disimpan ke SQLite seperti langkah di atas.

Jika migrasi berhasil, hentikan server OPS Report lama lalu di PowerShell
yang sama jalankan:

```powershell
$env:OPS_DB_DRIVER = 'mysql'
node server.js
```

Variabel lingkungan berlaku hanya untuk terminal tersebut; atur kembali jika
terminal ditutup. Untuk kembali memakai SQLite, hapus variabel driver dalam
terminal dan jalankan server kembali. SQLite lama menjadi cadangan saat
migrasi, tetapi perubahan setelah menggunakan MySQL tidak otomatis disalin
kembali ke SQLite. Buat cadangan database MySQL secara berkala.
