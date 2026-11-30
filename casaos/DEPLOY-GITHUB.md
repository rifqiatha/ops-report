# Deploy otomatis GitHub ke CasaOS

Mekanisme ini memeriksa branch `main` setiap lima menit. Jika ada commit baru,
aplikasi dibangun ulang, diuji melalui `/api/health`, lalu rollback ke commit
sebelumnya bila health check gagal. Layanan MySQL, phpMyAdmin, named volume
MySQL, dan data aplikasi tidak disentuh.

## 1. Publikasikan kode yang sudah diuji

Lakukan commit dan push dari PC pengembangan terlebih dahulu. Jangan masukkan
`.env`, folder `data`, token tunnel, atau kata sandi ke GitHub.

## 2. Buat checkout sumber di CasaOS

Jangan menghapus `/DATA/AppData/ops-report` yang sedang berjalan. Di CasaOS:

```bash
git clone https://github.com/rifqiatha/ops-report.git /DATA/AppData/ops-report-source
cp /DATA/AppData/ops-report/.env /DATA/AppData/ops-report-source/casaos/.env
chmod 600 /DATA/AppData/ops-report-source/casaos/.env
```

Apabila repo GitHub bersifat private, gunakan deploy key read-only atau GitHub
fine-grained token khusus read-only. Jangan menaruh token tersebut di remote URL
atau file yang akan dikirim ke Git.

## 3. Uji sekali sebelum otomatisasi

```bash
cd /DATA/AppData/ops-report-source
docker compose -p ops-report -f casaos/compose.yaml config
docker compose -p ops-report -f casaos/compose.yaml up -d --no-deps --build ops-report
curl -fsS http://127.0.0.1:4173/api/health
```

Perintah hanya merecreate `ops-report`; MySQL serta phpMyAdmin tidak dihentikan.

## 4. Aktifkan timer pembaruan

```bash
chmod 755 /DATA/AppData/ops-report-source/casaos/update-from-github.sh
cp /DATA/AppData/ops-report-source/casaos/systemd/ops-report-update.service /etc/systemd/system/
cp /DATA/AppData/ops-report-source/casaos/systemd/ops-report-update.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now ops-report-update.timer
systemctl list-timers ops-report-update.timer
```

Untuk menjalankan satu kali sekarang:

```bash
systemctl start ops-report-update.service
journalctl -u ops-report-update.service -n 80 --no-pager
```

Untuk menghentikan pembaruan otomatis tanpa menghentikan aplikasi:

```bash
systemctl disable --now ops-report-update.timer
```

## Cek MySQL tanpa mengeksposnya ke internet

phpMyAdmin tetap hanya ada di `127.0.0.1:9191`. Dari PC administrator buat SSH
tunnel, lalu buka `http://127.0.0.1:9191` di browser:

```bash
ssh -L 9191:127.0.0.1:9191 root@192.168.55.111
```

Atau cek langsung dari CasaOS (kata sandi akan diminta secara privat):

```bash
docker compose -p ops-report -f /DATA/AppData/ops-report-source/casaos/compose.yaml exec mysql mysql -u root -p ops_report
```

Di prompt MySQL:

```sql
SHOW TABLES;
SELECT updated_at FROM app_state WHERE id = 1;
SELECT updated_at FROM internet_state WHERE id = 1;
EXIT;
```
