# Arsitektur Sistem CampusFind

Dokumen ini menjelaskan struktur folder dan alasan pemisahan kode yang digunakan pada branch `P9-Deployment`. CampusFind menggunakan monorepo npm workspaces dengan frontend React/Vite, backend Express/Prisma, PostgreSQL, serta Supabase Storage untuk foto laporan.

## 1. Gambaran struktur

```text
campusfind/
├── apps/
│   ├── web/                 # Frontend React + Vite
│   │   ├── api/              # Endpoint proxy serverless Vercel
│   │   └── src/
│   │       ├── pages/        # Halaman aplikasi
│   │       ├── components/   # Komponen UI reusable
│   │       ├── contexts/     # State lintas halaman, misalnya autentikasi
│   │       ├── services/     # API client dan komunikasi backend
│   │       └── utils/        # Validasi dan helper
│   └── api/                  # Backend REST API Express
│       ├── api/              # Entry point serverless Vercel
│       ├── prisma/           # Schema dan migration database
│       ├── src/
│       │   ├── routes/       # Definisi endpoint
│       │   ├── controllers/  # Penanganan HTTP request/response
│       │   ├── services/     # Logika bisnis dan integrasi
│       │   ├── middleware/   # Auth, upload, dan error handling
│       │   └── utils/        # Utilitas infrastruktur
│       └── test/             # Unit test backend
├── packages/
│   └── shared/              # DTO, enum, dan tipe yang digunakan bersama
├── docs/                    # Dokumentasi teknis
├── scripts/                 # Script pendukung
├── docker-compose.yml       # PostgreSQL 17 untuk development lokal
├── .env.example             # Contoh konfigurasi environment
└── package.json             # npm workspaces dan script root
```

Test frontend ditempatkan dekat modul yang diuji dengan akhiran `.test.ts` atau `.test.tsx`. Struktur aktual dapat bertambah seiring fitur, tetapi pembagian tanggung jawab utamanya tetap sama.

## 2. Tanggung jawab setiap bagian

### `apps/web` — Frontend

Frontend dibangun dengan React, TypeScript, dan Vite. Folder `src/pages` berisi halaman berdasarkan fitur, `components` menyimpan elemen UI yang dapat digunakan ulang, `contexts` menangani state lintas halaman seperti autentikasi, `services` memusatkan komunikasi API, dan `utils` berisi fungsi bantu yang dapat diuji terpisah.

Folder `apps/web/api` menyediakan endpoint proxy serverless untuk menghubungkan deployment Preview frontend dengan backend Preview yang sesuai.

### `apps/api` — Backend

Backend menyediakan REST API dengan Node.js dan Express. `routes` memetakan endpoint, `controllers` menangani detail HTTP, `services` menjalankan aturan bisnis, `middleware` menangani kebutuhan lintas endpoint, dan `utils` menyediakan fungsi infrastruktur seperti Prisma serta JWT. Folder `prisma` berisi schema dan migration. `apps/api/api` adalah entry point serverless Vercel.

### `packages/shared` — Kontrak bersama

Paket shared menyimpan DTO, enum, dan tipe yang digunakan frontend maupun backend. Satu sumber definisi membantu menjaga konsistensi nama field dan nilai status di kedua sisi aplikasi.

## 3. Database dan penyimpanan foto

Prisma menjadi lapisan akses database. Provider database aktif adalah **PostgreSQL**; Production menggunakan Supabase PostgreSQL. Runtime serverless memakai `DATABASE_URL` melalui transaction pooler, sedangkan Prisma CLI/migrasi memakai `DIRECT_URL`.

File foto laporan disimpan melalui **Supabase Storage**, bukan bergantung pada folder lokal sementara di lingkungan serverless. Backend mengelola upload, referensi objek, dan URL akses gambar.

Untuk development lokal, `docker-compose.yml` menyediakan PostgreSQL 17. Nilai `DATABASE_URL` dan `DIRECT_URL` lokal perlu diarahkan ke database Docker tersebut.

## 4. Alur request dan tanggung jawab lapisan

```mermaid
flowchart TD
    A[Pengguna] --> B[Frontend React]
    B --> C[API client]
    C --> D[Express route]
    D --> E[Middleware]
    E --> F[Controller]
    F --> G[Service]
    G --> H[Prisma]
    H --> I[(PostgreSQL)]
    G --> J[Supabase Storage bila menangani foto]
    F --> K[HTTP response]
    K --> B
```

Pembagian tanggung jawab:

1. **Route** menentukan endpoint dan middleware yang digunakan.
2. **Middleware** memeriksa hal umum seperti autentikasi, hak akses, dan upload.
3. **Controller** menangani detail HTTP dan meneruskan proses ke service.
4. **Service** menjalankan aturan bisnis dan mengakses kebutuhan data/infrastruktur.
5. **Prisma** menjadi lapisan akses database.
6. **API client frontend** memusatkan konfigurasi dan pengiriman request ke backend.

## 5. Alur build dan pengujian

Perintah utama dijalankan dari folder root `campusfind/`:

| Perintah | Fungsi |
|---|---|
| `npm ci` | Memasang dependency sesuai lockfile |
| `npm run build:shared` | Membangun paket shared |
| `npm test` | Menjalankan unit test workspace |
| `npm run build` | Membangun shared, frontend, dan backend |
| `npm run dev` | Menjalankan workspace dalam mode pengembangan |

Backend menggunakan Jest dan frontend menggunakan Vitest serta Testing Library. GitHub Actions menjalankan build shared dan seluruh unit test sebelum build seluruh workspace. Job build memiliki dependency pada job unit test sehingga build tidak dijalankan bila test gagal.

## 6. Alasan struktur ini dipilih

1. **Pemisahan tanggung jawab:** UI, HTTP, aturan bisnis, dan akses database tidak dicampur dalam satu file.
2. **Mudah dirawat:** perubahan satu lapisan lebih terisolasi selama kontrak API tetap konsisten.
3. **Mengurangi duplikasi:** tipe dan enum lintas aplikasi dikelola dari paket shared.
4. **Mudah diuji:** utilitas, service, middleware, dan halaman memiliki tempat test yang jelas.
5. **Build terarah:** setiap workspace memiliki script sendiri, sementara root mengoordinasikan proses monorepo.
6. **Mendukung deployment:** entry point serverless dan proxy Preview dipisahkan dari kode fitur utama.

## 7. Pedoman menambahkan fitur

- Tambahkan halaman baru di `apps/web/src/pages`.
- Pindahkan elemen UI reusable ke `apps/web/src/components`.
- Letakkan request di `apps/web/src/services`, bukan menyebarkan URL API ke banyak halaman.
- Tambahkan endpoint di `apps/api/src/routes`, handler HTTP di `controllers`, dan aturan bisnis di `services`.
- Gunakan middleware untuk kebutuhan lintas endpoint.
- Letakkan DTO, enum, atau tipe yang benar-benar digunakan bersama di `packages/shared`.
- Tambahkan regression test untuk perilaku baru atau bug yang diperbaiki.
- Simpan credential dan secret di environment variables, bukan di repository.

## 8. Kesimpulan

CampusFind menggunakan arsitektur monorepo dengan tiga bagian utama: frontend (`apps/web`), backend (`apps/api`), dan kontrak bersama (`packages/shared`). Lapisan route, controller, service, dan data access dipisahkan supaya alur mudah dipahami, diuji, dan dikembangkan. Struktur yang ada sudah memadai untuk kebutuhan proyek sehingga perubahan berikutnya sebaiknya dilakukan bertahap, bukan melalui refactor besar yang tidak diperlukan.
