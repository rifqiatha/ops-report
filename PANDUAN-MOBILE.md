# OPS Report di Android dan iPhone

OPS Report dapat dipasang sebagai **Progressive Web App (PWA)**. Data tetap berada di server CasaOS/MySQL; aplikasi di ponsel tidak menyimpan salinan database.

## Prasyarat penting

PWA dan kamera pada iPhone/Android memerlukan alamat **HTTPS**. Gunakan domain Cloudflare Access/Cloudflare Tunnel OPS Report, bukan alamat `http://192.168.x.x`. Akses LAN HTTP tetap dapat dipakai lewat browser, tetapi tidak dapat dipasang sebagai aplikasi PWA dan tidak memakai cache offline.

## Android (Chrome)

1. Buka alamat HTTPS OPS Report dengan Chrome.
2. Masuk menggunakan akun yang berwenang.
3. Pilih menu Chrome **⋮** lalu **Install app** atau **Tambahkan ke layar utama**.
4. Ikon **OPS Report** akan muncul di layar utama dan terbuka tanpa bilah alamat browser.

## iPhone/iPad (Safari)

1. Buka alamat HTTPS OPS Report dengan Safari.
2. Tekan tombol **Bagikan**.
3. Pilih **Add to Home Screen / Tambah ke Layar Utama**.
4. Gunakan nama `OPS Report`, lalu tekan **Tambah**.

## Perilaku data dan keamanan

- Cache PWA hanya menyimpan antarmuka aplikasi agar pembukaan berikutnya lebih cepat.
- API, struk, dokumen Academy, dan data operasional tidak pernah dimasukkan ke cache PWA.
- Saat koneksi tersedia, aplikasi selalu meminta halaman terbaru dari server sehingga rilis baru tidak tertahan oleh cache lama.
- Jika ponsel offline, halaman terakhir dapat terbuka, tetapi penyimpanan dan sinkronisasi data memerlukan koneksi ke CasaOS.

## Proyek native Android Studio dan Xcode

Repositori ini juga berisi konfigurasi **Capacitor** dengan identitas aplikasi `site.sisops.opsreport`. Wrapper native memuat URL HTTPS OPS Report yang sama, sehingga Android, iOS, dan web memakai API CasaOS serta database MySQL yang sama.

### Menyiapkan Android Studio

Jalankan di komputer pengembang (bukan server CasaOS):

```sh
npm install
npm run mobile:sync
npm run mobile:android
```

Android Studio akan membuka folder `android`. Pilih perangkat/emulator lalu tekan **Run**. Untuk APK/AAB produksi, gunakan **Build → Generate Signed Bundle / APK** dan simpan keystore secara aman.

Gunakan Android Studio versi stabil dengan Android SDK yang direkomendasikan olehnya dan JDK bawaan Android Studio. Folder `android/` sudah tersedia di repositori, jadi jangan menjalankan `npx cap add android` lagi.

### Menyiapkan iPhone/iPad

Jalankan pada macOS dengan Xcode:

```sh
npm install
npm run mobile:sync
npm run mobile:ios
```

Atur *Signing & Capabilities* di Xcode dengan Apple Developer Team Anda, lalu build ke perangkat atau App Store Connect.
Folder `ios/` sudah tersedia di repositori, jadi cukup jalankan sinkronisasi dan buka proyeknya pada macOS.

### Menggunakan URL produksi yang berbeda

Secara default aplikasi native memakai `https://sisops-bsi.site`. Bila domain produksi berubah, tentukan URL sebelum sinkronisasi:

```sh
OPS_MOBILE_URL=https://domain-ops-anda.example npm run mobile:sync
```

Di PowerShell Windows:

```powershell
$env:OPS_MOBILE_URL='https://domain-ops-anda.example'
npm run mobile:sync
```

Gunakan HTTPS. Jangan memasukkan password MySQL, token Cloudflare, atau API key ke proyek Android/iOS. Semua rahasia tetap berada di CasaOS melalui `.env`.

## Alur pengembangan yang aman

1. Ubah antarmuka atau API pada proyek OPS Report.
2. Uji versi web melalui HTTPS terlebih dahulu.
3. Jalankan `npm run mobile:sync` untuk menyalin konfigurasi terbaru ke platform native.
4. Jalankan aplikasi dari Android Studio atau Xcode.
5. Build AAB untuk Google Play atau Archive untuk App Store hanya dari commit yang sudah diuji.

Jangan menyimpan data bisnis hanya di aplikasi mobile. Semua data penting—laporan, struk, media login, dan pengaturan—tetap diproses oleh API OPS Report dan disimpan di MySQL CasaOS.
