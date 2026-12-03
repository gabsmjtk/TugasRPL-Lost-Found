# Laporan Akhir CampusFind — P10 sampai P13

**Tanggal laporan:** 3 Desember 2026  
**Repository:** [gabsmjtk/TugasRPL-Lost-Found](https://github.com/gabsmjtk/TugasRPL-Lost-Found)  
**Branch Production:** `P9-Deployment`  
**Versi aplikasi yang dirilis:** P13 / kandidat rilis v1.1

## 1. Ringkasan proyek

CampusFind adalah aplikasi web lost-and-found untuk membantu civitas kampus melaporkan, mencari, dan mengelola informasi barang hilang maupun ditemukan. Proyek dikembangkan sebagai aplikasi full-stack dengan frontend React/Vite, backend Express, Prisma ORM, dan PostgreSQL melalui Supabase.

**Production**
- Frontend: https://tugas-rpl-lost-found.vercel.app/
- Backend API: https://campusfind-api-one.vercel.app/api

Rilis P13 sudah digabungkan ke branch `P9-Deployment` melalui [PR #15](https://github.com/gabsmjtk/TugasRPL-Lost-Found/pull/15). Merge commit: `1c27ba1625e3a9d5676cd6df13f79b19adef79db`.

## 2. P10 — Perbaikan masalah hasil deployment

Fokus P10 adalah menindaklanjuti masalah yang ditemukan setelah aplikasi tersedia di lingkungan deployment.

Pekerjaan utama yang tercakup:
- Memperbaiki sejumlah masalah pada integrasi frontend dan backend serta alur pemanggilan API.
- Menangani normalisasi URL gambar agar gambar laporan dapat ditampilkan dari URL backend/storage.
- Mengintegrasikan Supabase Storage untuk penyimpanan foto laporan.
- Mengubah proses upload agar file ditangani melalui memory storage, lalu disimpan ke object storage.
- Menangani pembuatan signed URL untuk akses gambar dan penghapusan objek saat diperlukan.
- Menambahkan pengujian regresi pada layanan storage dan tampilan detail laporan.
- Menguji ulang alur upload; pemilik proyek mengonfirmasi foto laporan tetap tersedia setelah logout dan login kembali.

## 3. P11 — Unit testing dan CI

P11 menambahkan pipeline GitHub Actions agar perubahan diuji sebelum proses build dilanjutkan.

Alur CI:
1. Instalasi dependency.
2. Build package shared.
3. Menjalankan seluruh unit test.
4. Build workspace hanya jika seluruh test berhasil.

Pencapaian yang tercatat:
- Target 200 unit test tercapai dan seluruhnya lulus pada checkpoint P11.
- Pernah dilakukan demonstrasi test gagal secara sengaja untuk menunjukkan bahwa tahap build dilewati ketika test gagal.
- Test kemudian dipulihkan dan pipeline kembali hijau.
- Setelah tambahan pengujian P13, total menjadi **207/207 test lulus**:
  - API: **111/111**
  - Frontend: **96/96**
- Build seluruh workspace berhasil.

Bukti CI:
- [CI sukses — 200 test pada checkpoint P11](https://github.com/gabsmjtk/TugasRPL-Lost-Found/actions/runs/46950799347)
- [Demonstrasi CI gagal saat test gagal](https://github.com/gabsmjtk/TugasRPL-Lost-Found/actions/runs/46951619349)
- [CI sukses setelah test dipulihkan](https://github.com/gabsmjtk/TugasRPL-Lost-Found/actions/runs/46951789328)
- [CI P13 — pull request](https://github.com/gabsmjtk/TugasRPL-Lost-Found/actions/runs/46956810059)
- [CI P13 — push](https://github.com/gabsmjtk/TugasRPL-Lost-Found/actions/runs/46956792765)

## 4. P12 — Dokumentasi arsitektur folder

P12 mendokumentasikan struktur monorepo agar pembagian tanggung jawab setiap bagian proyek mudah dipahami.

Struktur utama:
- `apps/web`: aplikasi frontend React/Vite, halaman, komponen, dan utilitas antarmuka.
- `apps/api`: backend Express, controller/service, middleware, dan akses database melalui Prisma.
- `packages/shared`: tipe dan kode yang digunakan bersama oleh frontend dan backend.
- `docs`: dokumentasi teknis dan panduan proyek.

Dokumentasi arsitektur tersedia di [ARCHITECTURE.md](./ARCHITECTURE.md) dan ditautkan dari README proyek. Struktur yang sudah berjalan dipertahankan; P12 tidak melakukan refactor besar yang berisiko mengganggu fitur.

## 5. P13 — Penyempurnaan pengalaman pengguna

P13 berfokus pada kenyamanan penggunaan, aksesibilitas, dan perbaikan regresi antarmuka.

Perubahan utama:
- Dashboard siswa diperbarui dengan ringkasan aktivitas, metrik, laporan, klaim, empty state, serta opsi mencoba kembali saat pemuatan gagal.
- Navbar ditingkatkan untuk tampilan desktop/mobile, tautan sesuai role, penanda halaman aktif, dan aksesibilitas.
- Dashboard admin menampilkan tipe laporan, pelapor, dan lokasi pada dialog verifikasi agar admin dapat memeriksa konteks laporan sebelum memverifikasi.
- Pagination halaman laporan diperbaiki agar parameter halaman tetap tersimpan pada URL, nilai halaman tidak valid ditangani, dan pencarian tersinkron dengan URL.
- Ditambahkan regression test untuk dashboard siswa, navbar, dan pagination.

## 6. Hasil rilis Production

- PR [#15](https://github.com/gabsmjtk/TugasRPL-Lost-Found/pull/15) telah di-merge ke `P9-Deployment`.
- Commit rilis: `1c27ba1625e3a9d5676cd6df13f79b19adef79db`.
- Deployment Production Vercel berstatus **READY**.
- Halaman utama dan route SPA utama merespons HTTP 200.
- Asset JavaScript dan CSS rilis berhasil dimuat.
- Endpoint API health, categories, stats, dan reports merespons HTTP 200 saat pemeriksaan read-only.
- Tidak ada perubahan database Production dan tidak ada migration database yang dijalankan pada proses rilis P13.

Pemilik proyek kemudian mengonfirmasi bahwa pengujian lanjutan aplikasi Production berjalan dengan baik.

## 7. Kesimpulan

P10 menutup masalah deployment dan penyimpanan foto, P11 membangun quality gate berbasis unit test dan CI, P12 mendokumentasikan arsitektur, dan P13 menyempurnakan tampilan serta memperbaiki regresi antarmuka. Rilis Production telah dilakukan dan rangkaian test terakhir tercatat **207/207 lulus**.

**Catatan:** dokumen ini adalah laporan proyek dan bukan pengganti GitHub Release object. Pembuatan tag/release GitHub `v1.1` merupakan langkah administrasi rilis terpisah.
