# SimpanKu untuk Windows

Cangkang Electron untuk membuka SimpanKu dan, nantinya, mencetak kwitansi langsung ke printer kasir. Tampilan, aturan bisnis, izin, dan data tetap berada di server.

Status: tahap awal, belum siap dipakai.

## Menjalankan

Butuh Node.js 22.12 atau lebih baru.

```bash
npm ci
SIMPANKU_CHANNEL=testing SIMPANKU_ORIGIN=http://localhost:8000 npm start
npm test
```

`SIMPANKU_ORIGIN` adalah alamat server tanpa jalur. Selain `localhost` di channel `testing`, alamat harus memakai `https`.

## Repo ini publik

Jangan menyimpan token, alamat server testing, nama koperasi, atau data anggota di kode, issue, maupun log.
