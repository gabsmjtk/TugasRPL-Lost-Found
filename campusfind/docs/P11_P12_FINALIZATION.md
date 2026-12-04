# Penyelesaian P11 dan P12 — CampusFind

**Tanggal pencatatan:** 4 Desember 2026  
**Branch acuan aplikasi:** `P9-Deployment`

Dokumen ini mencatat bukti implementasi P11 (branching, unit test, CI/build, dan perilaku pipeline) serta P12 (arsitektur folder dan alasan pemisahan kode).

## P11 — Branching, unit test, dan CI

### Struktur branch

| Branch | Fungsi |
|---|---|
| `v1.0` | Baseline versi 1.0 setelah penyelesaian P10 |
| `v1.0_dev` | Pengembangan dan perbaikan yang diuji sebelum dipromosikan |
| `V1.1` | Jalur pengembangan untuk versi 1.1 |
| `P9-Deployment` | Branch aplikasi yang menjadi acuan deployment |

Perhatikan perbedaan huruf besar/kecil: `V1.1` adalah nama branch, sedangkan `v1.1` adalah tag dan GitHub Release yang sudah diterbitkan.

### Workflow CI

Workflow berada di `.github/workflows/campusfind-ci.yml`.

Pemicu yang dikonfigurasi:
- Push ke `v1.0_dev` atau `V1.1`.
- Pull request dengan target `v1.0` atau `P9-Deployment`.
- Pemicu manual melalui `workflow_dispatch`.

Urutan proses:
1. Checkout repository.
2. Menyiapkan Node.js 22 dan memasang dependency dengan `npm ci`.
3. Membangun `@campusfind/shared`.
4. Menjalankan seluruh unit test di workspace API dan frontend.
5. Menjalankan build seluruh workspace hanya setelah unit test berhasil.

Job `Build all workspaces` menggunakan dependency `needs: unit-tests`. Artinya, kegagalan unit test akan menghentikan pipeline sebelum build.

### Bukti unit test dan build

Pada workflow run #46, seluruh pengujian dan build berhasil:

| Bagian | Hasil |
|---|---:|
| API (Jest) | 158/158 lulus |
| Frontend (Vitest) | 148/148 lulus |
| **Total** | **306/306 lulus** |
| Build seluruh workspace | Berhasil |

Bukti run #46: https://github.com/gabsmjtk/TugasRPL-Lost-Found/actions/runs/47261411655

Workflow run #47 untuk pemeriksaan PR #21 juga menyelesaikan job unit test dan build dengan status sukses: https://github.com/gabsmjtk/TugasRPL-Lost-Found/actions/runs/47263554951

### Demonstrasi test gagal dan diperbaiki

Riwayat branch `v1.0_dev` memperlihatkan efek test terhadap pipeline:

- Run #9 gagal: https://github.com/gabsmjtk/TugasRPL-Lost-Found/actions/runs/46951619349
- Setelah perbaikan, run #10 berhasil: https://github.com/gabsmjtk/TugasRPL-Lost-Found/actions/runs/46951789328

Ini menunjukkan bahwa workflow mendeteksi kegagalan test dan kembali hijau setelah perbaikan diterapkan.

### Deployment

GitHub Actions bertanggung jawab atas quality gate test dan build. Vercel menangani deployment dari repository. Setelah perubahan digabung ke branch acuan, deployment Production dilakukan dengan target Production pada proyek frontend dan backend.

Rilis GitHub `v1.1` beserta tag `v1.1` sudah tersedia: https://github.com/gabsmjtk/TugasRPL-Lost-Found/releases/tag/v1.1

## P12 — Arsitektur folder dan alasan

Dokumentasi struktur teknis terperinci berada di [ARCHITECTURE.md](ARCHITECTURE.md).

Ringkasan pembagiannya:
- `apps/web`: antarmuka pengguna, halaman, komponen, state autentikasi, dan API client.
- `apps/api`: REST API, route, controller, service, middleware, Prisma schema/migration, dan pengujian backend.
- `packages/shared`: tipe, DTO, dan enum yang digunakan bersama frontend dan backend.
- `docs`: dokumentasi arsitektur, konfigurasi, dan catatan rilis.
- `scripts`: script pendukung.

Pemisahan tersebut dipilih agar tanggung jawab setiap modul jelas, mengurangi duplikasi, memudahkan pengujian, dan membuat perubahan fitur lebih terarah. Alur backend dibagi menjadi route → middleware → controller → service → Prisma/database.

## Status akhir

- Branch baseline dan development P11 tersedia di repository.
- Workflow CI otomatis menjalankan test sebelum build.
- Bukti lebih dari 200 unit test hijau tersedia (306 test pada run #46).
- Contoh run gagal dan run berhasil setelah perbaikan tersedia.
- Dokumen arsitektur P12 tersedia dan disesuaikan dengan PostgreSQL serta Supabase Storage yang digunakan saat ini.

Catatan ini mendokumentasikan bukti dari GitHub Actions dan konfigurasi repository; angka test mengacu pada run #46, bukan klaim bahwa setiap branch historis memiliki jumlah test yang sama.
