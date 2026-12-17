# SimpanKu untuk Windows

Cangkang Electron untuk membuka SimpanKu dan mencetak kwitansi langsung ke printer kasir, tanpa dialog cetak. Tampilan, aturan bisnis, izin, dan data tetap berada di server.

Status: belum dirilis; menunggu uji di Windows dan printer thermal.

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

## Rilis

1. Naikkan `version` di `package.json` dan gabungkan ke `main`.
2. Pastikan variabel repo `SIMPANKU_ORIGIN_PRODUCTION` berisi alamat server production.
3. Push tag yang sama dengan versinya, misalnya `v1.0.0`. Workflow **Release** membangun installer dan menerbitkannya.

Rilis langsung terlihat publik, dan semua aplikasi yang terpasang mengunduhnya dalam 6 jam lalu memasangnya saat ditutup. Pembaruan tidak terpasang jika Windows dimatikan selagi aplikasi terbuka, jadi minta pengguna menutup aplikasi dulu. Jika sebuah rilis bermasalah, terbitkan versi yang lebih tinggi berisi kode lama.

## Di PC pengguna

Folder `%APPDATA%\SimpanKu` menyimpan `settings.json` (pilihan printer) dan `connection.log` (waktu, lama, dan kode putus koneksi). Cookie dan cache dihapus saat aplikasi dibuka dan ditutup.

## Repo ini publik

Jangan menyimpan token, alamat server testing, nama koperasi, atau data anggota di kode, issue, maupun log.
