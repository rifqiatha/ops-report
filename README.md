# OPS Report (Lokal)

Aplikasi dijalankan melalui server lokal Node agar data operasional tersimpan
persisten di database, bukan hanya di browser. Untuk instalasi CasaOS,
penyimpanan utama adalah MySQL pada volume Docker `mysql_data`; volume tersebut
tetap ada ketika container aplikasi dibangun ulang atau dibuat ulang.

```powershell
node server.js
```

Lalu buka `http://127.0.0.1:4173`. Jangan gunakan lagi `python -m http.server`,
karena server statis tersebut tidak menyediakan database maupun API sinkronisasi.

## CasaOS: pemeriksaan dan pemulihan aman

Setelah deploy, tunggu status `healthy`, lalu periksa API:

```sh
docker compose -p ops-report -f casaos/compose.yaml ps
curl -fsS http://127.0.0.1:4173/api/health
```

Pada database MySQL baru, aplikasi kini membuat struktur state kosong secara
otomatis dan menunggu MySQL hingga 30 detik sehingga container tidak berhenti
hanya karena database masih memulai. Buka
aplikasi terlebih dahulu dari perangkat yang memiliki data operasional lengkap;
aplikasi akan menyinkronkannya ke server pada pembukaan pertama.

Jangan menjalankan `docker compose down -v`, `docker volume prune`, atau
menghapus volume `ops-report_mysql_data` tanpa backup karena tindakan tersebut
menghapus database MySQL. Untuk melihat penyebab container tidak sehat gunakan:

```sh
docker compose -p ops-report -f casaos/compose.yaml logs --tail=100 ops-report mysql
```
