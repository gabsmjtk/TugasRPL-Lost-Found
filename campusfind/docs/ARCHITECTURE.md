# Arsitektur Sistem CampusFind

Dokumen ini menjelaskan susunan folder, tanggung jawab setiap bagian, alur komunikasi, dan alasan pemisahan kode pada CampusFind. Struktur yang dijelaskan mengikuti implementasi pada branch `V1.1`.

## 1. Gambaran umum

CampusFind menggunakan pendekatan **monorepo berbasis npm workspaces**. Frontend, backend API, dan kode bersama berada dalam satu repository, tetapi masing-masing memiliki tanggung jawab dan konfigurasi build sendiri.

```text
campusfind/
├── apps/
│   ├── web/                 # Aplikasi frontend React + Vite
│   └── api/                 # Backend REST API Express + Prisma
├── packages/
│   └── shared/              # Tipe, DTO, enum yang dipakai bersama
├── docs/                    # Dokumentasi teknis proyek
├── scripts/                 # Script pendukung
├── .env.example             # Contoh konfigurasi backend
├── package.json             # Workspace dan perintah tingkat root
└── README.md                # Panduan setup dan penggunaan
```

## 2. Penjelasan direktori

### `apps/web` — Frontend

Frontend dibangun menggunakan React, TypeScript, dan Vite.

Bagian penting:

- `src/pages/`: halaman berdasarkan fitur, misalnya Home, Login, Register, Reports, ReportDetail, CreateReport, MyReports, dan AdminDashboard.
- `src/components/`: komponen antarmuka yang dapat digunakan ulang, seperti Navbar dan StatusBadge.
- `src/contexts/`: state lintas halaman, terutama autentikasi melalui AuthContext.
- `src/services/`: komunikasi dengan backend, termasuk konfigurasi API client.
- `src/utils/`: fungsi bantu yang dapat diuji terpisah, seperti validasi file, filter laporan, dan normalisasi URL gambar.
- `src/App.tsx` dan `src/main.tsx`: konfigurasi aplikasi dan titik masuk frontend.

Pengujian frontend diletakkan dekat dengan modul yang diuji menggunakan file berakhiran `.test.ts` atau `.test.tsx`.

### `apps/api` — Backend

Backend menyediakan REST API menggunakan Node.js dan Express.

Bagian penting:

- `src/routes/`: mendefinisikan endpoint dan menghubungkannya ke controller.
- `src/controllers/`: menerima request, membaca parameter/body, memanggil service, dan mengirim response.
- `src/services/`: tempat logika bisnis seperti autentikasi, pengelolaan laporan, pencarian, administrasi, serah terima, dan penyimpanan gambar.
- `src/middleware/`: proses lintas endpoint seperti autentikasi, penanganan error, dan upload.
- `src/utils/`: fungsi infrastruktur yang digunakan beberapa modul, termasuk Prisma, JWT, dan error.
- `src/app.ts`: konfigurasi Express, middleware global, dan pemasangan routes.
- `src/index.ts`: entry point untuk menjalankan server.
- `prisma/`: schema, migration, dan konfigurasi database.
- `test/`: pengujian backend.

### `packages/shared` — Kode bersama

Paket ini menyimpan definisi yang perlu konsisten antara frontend dan backend, seperti DTO, enum, dan model. Dengan memakai satu sumber definisi, risiko perbedaan nama field atau nilai status antar aplikasi dapat dikurangi.

Paket shared dibangun terlebih dahulu melalui perintah `npm run build:shared`, kemudian digunakan oleh workspace frontend dan backend.

### `docs` dan `scripts`

- `docs/` menyimpan dokumentasi teknis, termasuk panduan konfigurasi proxy Preview.
- `scripts/` menyimpan script pendukung yang tidak termasuk logika utama aplikasi.

## 3. Alur request dan tanggung jawab lapisan

Alur umum ketika pengguna membuka atau mengubah data laporan:

```mermaid
flowchart TD
    A[Pengguna] --> B[Frontend React]
    B --> C[API client]
    C --> D[Express route]
    D --> E[Middleware]
    E --> F[Controller]
    F --> G[Service]
    G --> H[Prisma]
    H --> I[(Database)]
    G --> J[Supabase Storage bila menangani gambar]
    F --> K[HTTP response]
    K --> B
```

Pembagian tanggung jawab:

1. **Route** menentukan endpoint dan middleware yang digunakan.
2. **Middleware** memeriksa hal umum seperti autentikasi, hak akses, dan upload.
3. **Controller** menangani detail HTTP; controller tidak seharusnya menjadi tempat utama logika bisnis.
4. **Service** menjalankan aturan bisnis dan mengakses kebutuhan data/infrastruktur.
5. **Prisma** menjadi lapisan akses database.
6. **Frontend service/API client** mengirim request ke backend agar konfigurasi komunikasi tidak tersebar di setiap halaman.

Untuk gambar laporan, file dikirim melalui endpoint backend dan disimpan pada Supabase Storage. Backend mengelola referensi objek dan URL akses yang diperlukan; data gambar tidak seharusnya bergantung pada penyimpanan lokal sementara serverless.

## 4. Alur build dan pengujian

Perintah utama dari folder root:

| Perintah | Fungsi |
|---|---|
| `npm install` | Memasang dependency seluruh workspace |
| `npm run build:shared` | Membangun paket shared |
| `npm test` | Menjalankan pengujian workspace |
| `npm run build` | Membangun shared, frontend, dan backend |
| `npm run dev` | Menjalankan workspace dalam mode pengembangan |

Backend menggunakan Jest. Frontend menggunakan Vitest dan Testing Library. CI menjalankan instalasi dependency, build shared, seluruh unit test, lalu build seluruh workspace hanya jika tahap test berhasil.

## 5. Alasan struktur ini dipilih

1. **Pemisahan tanggung jawab:** halaman UI, endpoint HTTP, aturan bisnis, dan akses database tidak dicampur dalam satu file.
2. **Mudah dirawat:** perubahan pada halaman frontend umumnya dapat dilakukan tanpa mengubah service backend, selama kontrak API tetap sama.
3. **Mengurangi duplikasi:** tipe dan enum yang dipakai bersama diletakkan di paket shared.
4. **Mudah diuji:** fungsi utilitas, service, middleware, dan halaman memiliki tempat pengujian yang jelas.
5. **Build terarah:** setiap workspace dapat memiliki script dan dependency sendiri, sementara perintah root mengoordinasikan proses keseluruhan.
6. **Siap dikembangkan:** fitur baru dapat ditambahkan pada lapisan yang sesuai tanpa harus merombak seluruh struktur.

## 6. Pedoman penambahan fitur

- Tambahkan halaman atau tampilan baru di `apps/web/src/pages`.
- Pindahkan elemen UI yang digunakan berulang ke `apps/web/src/components`.
- Letakkan request backend di `apps/web/src/services`, bukan menyebarkan konfigurasi URL di banyak halaman.
- Tambahkan endpoint di `apps/api/src/routes`, handler HTTP di `controllers`, dan aturan bisnis di `services`.
- Tambahkan middleware hanya untuk kebutuhan lintas endpoint.
- Letakkan tipe/DTO/enum yang benar-benar digunakan bersama di `packages/shared`.
- Tambahkan regression test untuk perilaku baru dan bug yang diperbaiki.
- Jangan menyimpan credential atau secret di repository; gunakan environment variables.

## 7. Kesimpulan

Struktur CampusFind merupakan monorepo dengan tiga bagian utama: frontend (`apps/web`), backend (`apps/api`), dan kontrak bersama (`packages/shared`). Pemisahan ini membuat alur aplikasi lebih mudah dipahami, diuji, dan dikembangkan. Struktur yang sudah ada cukup jelas untuk kebutuhan proyek; karena itu, tahap ini berfokus pada dokumentasi dan konsistensi, bukan refactor besar yang berisiko mengganggu fitur yang telah berjalan.
