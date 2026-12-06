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

## Jalur publikasi Play Store dan App Store

PWA di atas sudah cukup untuk pemasangan internal. Bila akan didistribusikan melalui toko aplikasi, bungkus PWA dengan Capacitor pada komputer pengembang:

```sh
npm install -D @capacitor/cli @capacitor/core
npx cap init "OPS Report" "site.sisops.opsreport" --web-dir dist
npx cap add android
npx cap add ios
npx cap sync
```

Gunakan URL HTTPS produksi yang sama saat membangun wrapper. Proyek iOS harus dibuka dan ditandatangani melalui Xcode pada macOS; Android dapat dibangun dengan Android Studio. Jangan memasukkan password MySQL, token Cloudflare, atau API key ke aplikasi mobile.
