# OPS Report (Lokal)

Aplikasi dijalankan melalui server lokal Node agar data tersimpan secara
persisten di SQLite `data/ops-report.db`, bukan hanya di browser.

```powershell
node server.js
```

Lalu buka `http://127.0.0.1:4173`. Jangan gunakan lagi `python -m http.server`,
karena server statis tersebut tidak menyediakan database maupun API sinkronisasi.
