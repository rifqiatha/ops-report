# Oracle Academy di CasaOS

Materi Oracle Academy tidak dimasukkan ke Git atau image Docker. Folder sumber
berukuran lebih dari 6 GB; memasukkannya ke image membuat build lambat, memakai
ruang dua kali, dan berisiko gagal saat pembaruan aplikasi.

Salin folder ke server, misalnya ke:

`/DATA/Media/Oracle-Academy`

Kemudian, pada file `/DATA/AppData/ops-report-source/.env`, tambahkan:

```env
OPS_ACADEMY_PATH=/DATA/Media/Oracle-Academy
```

Setelah itu jalankan deploy Compose biasa. Folder dipasang sebagai volume
**read-only** di `/academy`; aplikasi hanya membuat katalog dan melakukan
streaming ketika pengguna membuka materi atau memutar video.

Konfigurasi `.env` tersebut diteruskan langsung ke container OPS Report. Jangan
menjalankan aplikasi dari folder lain atau memindahkan `.env` ke folder `casaos`.

Untuk subtitle, simpan berkas di folder yang sama dengan video:

```text
materi.mp4
materi.en.vtt
materi.id.vtt
```

Untuk pilihan kualitas, sediakan varian video yang namanya konsisten, misalnya
`materi-144p.mp4`, `materi-720p.mp4`, dan `materi-1080p.mp4`. Aplikasi tidak
melakukan transkode di server karena transkode 6 GB materi akan membuat CasaOS
berat dan membutuhkan proses video terpisah.

## Preview dan terjemahan

PDF, video, gambar, dan teks dipreview langsung di aplikasi. Berkas tanpa
ekstensi juga diperiksa dari isi berkasnya, sehingga PDF/video bernama `Sec 0`
tetap dapat dibuka. Untuk preview ringan, ekspor `.docx`, `.xlsx`, dan `.pptx`
menjadi PDF.

Terjemahan teks bersifat opsional. Aplikasi tidak mengirim isi materi ke pihak
ketiga sampai admin mengaktifkannya melalui `.env`:

```env
# Google Cloud Translation API (memerlukan API key/billing)
OPS_ACADEMY_TRANSLATE_PROVIDER=google
OPS_ACADEMY_TRANSLATE_KEY=isi_api_key_anda

# Alternatif gratis dan lebih privat: LibreTranslate internal.
# Compose menyediakan layanan di localhost dan hanya memuat model en/id.
OPS_ACADEMY_TRANSLATE_PROVIDER=libretranslate
OPS_ACADEMY_TRANSLATE_URL=http://127.0.0.1:5000/translate
```

Tombol terjemahan memproses maksimal 5.000 karakter per klik agar CasaOS tetap
ringan. Subtitle video tetap menggunakan `.id.vtt` atau `.en.vtt`; aplikasi
tidak mentranskode atau mentranskripsi video di CasaOS.
