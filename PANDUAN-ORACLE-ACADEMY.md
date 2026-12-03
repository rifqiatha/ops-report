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
