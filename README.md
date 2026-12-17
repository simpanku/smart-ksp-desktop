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

Membangun installer Windows (bisa dari macOS atau Windows), hasilnya di `dist/`:

```bash
SIMPANKU_CHANNEL=testing SIMPANKU_ORIGIN=https://server.contoh npm run dist
```

Installer testing dibangun di komputer sendiri, bukan di GitHub Actions: artifact repo publik bisa diunduh orang lain, dan isinya memuat alamat server testing.

`SIMPANKU_ORIGIN` adalah alamat server tanpa jalur. Selain `localhost` di channel `testing`, alamat harus memakai `https`.

## Repo ini publik

Jangan menyimpan token, alamat server testing, nama koperasi, atau data anggota di kode, issue, maupun log.
