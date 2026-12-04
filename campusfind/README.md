# CampusFind

CampusFind adalah aplikasi full-stack untuk pelaporan, pencarian, dan pengelolaan barang hilang maupun ditemukan di lingkungan kampus.

**Stack utama:** React, TypeScript, Vite, Node.js, Express, Prisma, PostgreSQL, Supabase Storage, dan npm workspaces (monorepo).

## Prasyarat

- Node.js 22 dan npm
- Docker Desktop / Docker Engine untuk database lokal
- Kredensial Supabase untuk fitur penyimpanan foto

## Konfigurasi environment

1. Salin `.env.example` menjadi `.env` di folder ini:

   ```bash
   cp .env.example .env
   ```
2. Untuk menjalankan database lokal dari Docker Compose, atur `DATABASE_URL` dan `DIRECT_URL` menjadi:

   ```env
   DATABASE_URL="postgresql://campusfind:campusfind@localhost:5432/campusfind?schema=public"
   DIRECT_URL="postgresql://campusfind:campusfind@localhost:5432/campusfind?schema=public"
   ```

3. Isi `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` dengan kredensial server-side proyek Supabase untuk menggunakan Supabase Storage. Jangan menggunakan prefix `VITE_` untuk service-role key dan jangan commit file `.env`.

Untuk Production, aplikasi memakai Supabase PostgreSQL. `DATABASE_URL` menggunakan transaction pooler untuk runtime serverless, sedangkan `DIRECT_URL` digunakan Prisma CLI/migrasi.

## Instalasi dan menjalankan aplikasi

Jalankan dari folder `campusfind/`:

```bash
npm ci
npm run db:start
npm run db:migrate
npm run db:seed
npm run dev
```

Frontend dan backend akan dijalankan melalui npm workspaces. Untuk menghentikan database lokal:

```bash
npm run db:stop
```

## Perintah build dan test

```bash
npm test
npm run build
```

`npm run build` akan membangun paket shared terlebih dahulu, kemudian membangun seluruh workspace. `npm test` menjalankan suite test API dan frontend.

## Struktur dan arsitektur

CampusFind menggunakan monorepo agar frontend, backend API, dan kontrak bersama dikelola dalam satu repository tanpa mencampur tanggung jawabnya.

Lihat [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) untuk struktur folder, fungsi setiap lapisan, alur request, database, storage, dan alasan pemisahan kode.

## CI, branch, dan release

Pipeline GitHub Actions berada di [../.github/workflows/campusfind-ci.yml](../.github/workflows/campusfind-ci.yml). Pipeline menjalankan instalasi dependency, build shared, seluruh unit test, lalu build seluruh workspace. Tahap build bergantung pada keberhasilan unit test.

Catatan penyelesaian dan bukti P11/P12 tersedia pada [docs/P11_P12_FINALIZATION.md](docs/P11_P12_FINALIZATION.md).
