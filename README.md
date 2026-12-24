# Laten Coffee Shop: menu digital & POS

Pelanggan scan QR di meja, memesan, dan membayar. Kasir menerima pesanan itu
secara langsung, juga bisa mencatat pesanan sendiri. Owner memantau penjualan.

Latar belakang bisnis dan prinsip produk ada di [CLAUDE.md](CLAUDE.md).

## Menjalankan

```bash
npm install
cp .env.example .env        # lalu isi nilainya
npx prisma migrate deploy   # membuat/memperbarui tabel
npx prisma generate
npm run dev
```

Data awal (akun, 10 meja, contoh menu) diisi dengan `npx prisma db seed`, yang
memerlukan [Bun](https://bun.sh). Ganti kata sandi akun contoh sebelum dipakai
(lingkaran inisial di kanan atas, lalu "Profil & kata sandi").

## Menjalankan di Cloudflare Workers & Pages

Aplikasi berjalan di Workers lewat [OpenNext](https://opennext.js.org/cloudflare);
database dan gambar tetap di Supabase. Pengaturannya ada di `wrangler.jsonc` dan
`open-next.config.ts`.

1. Di dashboard Cloudflare: **Workers & Pages > Create > Import a repository**,
   lalu pilih repo ini. Nama Worker harus `latencoffe`, sama dengan
   `wrangler.jsonc`.
2. Build command: `npx opennextjs-cloudflare build`
3. Deploy command: `npx opennextjs-cloudflare deploy`
4. Build variables: `SUPABASE_URL`. Tanpa ini foto menu tidak dikecilkan untuk HP.
5. Setelah Worker ada, isi **Settings > Variables and Secrets**. Jenis *Secret*:
   `DATABASE_URL`, `DIRECT_DATABASE_URL`, `AUTH_SECRET`,
   `SUPABASE_SERVICE_ROLE_KEY`. Jenis *Text*: `SUPABASE_URL`,
   `AUTH_TRUST_HOST` (`true`), `APP_URL` (alamat online). `NEXTAUTH_URL` sudah ada
   di `wrangler.jsonc`. Kunci berjenis *Text* akan tercetak di log deploy.
6. **Settings > Domains & Routes** untuk memasang domain sendiri.

Aplikasi dijalankan di dekat database (Seoul) lewat `placement` di
`wrangler.jsonc`. Kalau proyek Supabase pindah wilayah, ubah juga di sana.

Paket gratis membatasi 10 ms CPU per permintaan, sedangkan memeriksa kata sandi
saat login butuh sekitar 70 ms. Pakai paket Workers Paid.

Migrasi database tidak ikut berjalan saat deploy; jalankan
`npx prisma migrate deploy` sendiri sebelum merilis perubahan skema.

`npm run preview` mencoba versi Workers di komputer sendiri. Jangan deploy dari
komputer yang punya `.env`: isinya ikut tertanam di berkas Worker. Build di
Windows juga butuh Developer Mode atau WSL.
## Halaman

| Alamat | Untuk | Isi |
|---|---|---|
| `/meja/[token]` | Pelanggan | Katalog, detail produk, keranjang |
| `/meja/[token]/pesanan/[id]` | Pelanggan | Nomor antrian, QRIS, status |
| `/dashboard` | Kasir, owner | Ringkasan; grafik dan Excel khusus owner |
| `/dashboard/kasir` | Kasir, owner | POS, buka dan tutup kas |
| `/dashboard/orders` | Kasir, owner | Papan pesanan |
| `/dashboard/transaksi` | Kasir, owner | Riwayat; tanggal lampau dan refund khusus owner |
| `/dashboard/struk/[id]` | Kasir, owner | Struk siap cetak (58/80 mm) |
| `/dashboard/menu` | Kasir, owner | Kasir: tandai tersedia/habis; owner: tambah, ubah, hapus menu |
| `/dashboard/meja` | Kasir, owner | Meja dan QR |
| `/dashboard/pengaturan` | Owner | Unggah QRIS, isi struk |

## Struktur folder

```
prisma/              skema, migrasi, seed
public/sw.js         notifikasi sistem untuk HP
src/
  app/               hanya rute: halaman dan API
  features/          satu folder per bidang: aksi server, query, komponennya
    auth/  catalog/  menu/  orders/  pos/  reports/  settings/  tables/
  components/ui/     komponen dasar (shadcn)
  components/layout/ navigasi dashboard
  hooks/  lib/       dipakai lintas fitur
  proxy.ts           penjaga rute dashboard
```

## Aturan yang perlu diketahui

- **Penjualan** adalah pesanan yang sudah dibayar dan tidak dibatalkan, dihitung
  pada tanggal bayarnya (`src/features/reports/sales-filter.ts`).
- **Pesanan harus lunas** sebelum bisa diproses.
- **Tunai** hanya bisa diterima saat kas terbuka.
- Pesan kesalahan untuk pengguna dilempar sebagai `UserError` di dalam
  `runAction`. `Error` biasa disamarkan Next.js di production.
