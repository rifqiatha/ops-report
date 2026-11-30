# Deploy Checklist Internet

Endpoint Internet harus memakai **project Apps Script terpisah** dari Suhu
Server dan Laporan Pekerjaan. Ketiganya sama-sama memiliki entry point
`doGet`, sehingga tidak boleh ditempel dalam project yang sama.

1. Buka spreadsheet Checklist Internet, lalu pilih **Extensions > Apps Script**.
2. Pastikan project tersebut terikat pada spreadsheet Internet yang benar.
3. Hapus kode contoh/versi lama pada project itu, lalu salin seluruh isi
   `checklist-internet-sync.gs` saja.
4. Simpan. Jalankan `testConnection` dari editor sekali untuk memberi izin
   Spreadsheet pada akun pemilik.
5. Pilih **Deploy > Manage deployments**, edit deployment Web App yang URL-nya
   berakhir `AKfycbwGlU1VaUS3_6XhpPOO4dMgAVYbEjtVsRs-gWG9ZUZuB5iYqoiC-npPR_AupbBDLkbW`.
6. Pada **Version**, pilih **New version**; **Execute as**: Me; **Who has
   access**: Anyone; lalu klik **Deploy** dan selesaikan otorisasi.
7. Gunakan URL `/exec` dari deployment yang baru di OPS Report. Jangan gunakan
   URL `/dev` karena hanya dapat diakses editor.

Tes setelah deploy:

`URL_EXEC?token=TOKEN_ANDA&callback=opsTest`

Respons sukses harus memuat `"ok":true`, `"service":"checklist_internet"`,
dan `"version":"2026-11-24"`. Jika tetap muncul `Fungsi skrip tidak
ditemukan: doGet`, deployment yang diedit bukan project yang berisi file ini,
atau version baru belum dipilih saat Deploy.
