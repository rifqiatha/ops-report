# OPS Report Mobile — Aplikasi Android Terhubung ke https://sisops-bsi.site

Aplikasi mobile **OPS Report (Bangun Tjipta)** berbasis **React Native + Expo SDK 58 (TypeScript)** yang tersinkronisasi langsung dengan API produksi `https://sisops-bsi.site`.

## Menu & Fitur Utama

Bottom navigation menampilkan 5 tab utama agar rapi dan tidak padat, sementara modul operasional tambahan diakses melalui **Menu**:

- **Beranda**: Ringkasan metrik operasional (Hadir, Terlambat, Izin/Alpa, Laporan), kartu suhu server aktif (R.610 & Lantai 5), akses cepat modul, dan aktivitas terbaru.
- **Absensi**: Daftar kehadiran dengan pencarian, filter status (`Semua`, `Hadir`, `Terlambat`, `Izin`, `Tidak hadir`), serta halaman detail.
- **Laporan**: Daftar laporan pekerjaan terurut terbaru dengan filter kategori, pencarian, dan halaman detail multi-baris.
- **Suhu**: Pemantauan suhu & kelembaban R.610 dan Lantai 5, filter ruangan, riwayat paginasi yang dapat digulir penuh, pull-to-refresh, serta tombol muat ulang dan tarik ulang Google Sheet dari server.
- **Menu**: Akses modul **Reimbursement**, **Pengajuan Barang**, **Cek Internet**, sinkronisasi manual, buka versi web, dan keluar akun.

## Sinkronisasi Real-Time & API

Endpoint yang digunakan (`services/api.ts` dan `store/state.ts`):
- `GET /api/health`
- `GET /api/state?_ts=...` (cache-busting & `Cache-Control: no-store`)
- `GET /api/internet/state?_ts=...`
- `POST /api/temperature/sync`
- `POST /api/work/sync`

Aplikasi juga otomatis menyegarkan data saat dibuka, ketika kembali ke foreground (`AppState`), serta berkala setiap 60 detik saat aktif.

## Pengembangan & Build Android

```sh
cd ops-report-mobile
npm ci
npm exec -- tsc --noEmit
```

Build APK rilis otomatis dijalankan oleh workflow GitHub Actions [ops-report-android.yml](../.github/workflows/ops-report-android.yml) pada setiap `push` ke branch `main` maupun `workflow_dispatch`, lalu mengunggah APK ke artifact workflow dan release tag `android-latest`.

Untuk build lokal di Linux/macOS:
```sh
cd ops-report-mobile/android
./gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a
```

Untuk build lokal di Windows (menghindari batas path 260 karakter CMake/Ninja):
```powershell
cd ops-report-mobile\android
$env:CMAKE_STAGING_DIR = 'C:/b'
.\gradlew.bat app:assembleRelease -PreactNativeArchitectures=arm64-v8a
```
