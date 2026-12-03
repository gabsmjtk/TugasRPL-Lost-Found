# CampusFind v1.1 — Release Notes

**Status aplikasi:** sudah dirilis ke Production melalui Vercel  
**Production application commit:** `1c27ba1625e3a9d5676cd6df13f79b19adef79db`  
**Release source branch:** `P9-Deployment`  
**Feature release PR:** [#15 — release P13 to P9-Deployment](https://github.com/gabsmjtk/TugasRPL-Lost-Found/pull/15)

## Highlights

### Penyimpanan foto yang lebih andal
- Foto laporan disimpan di Supabase Storage.
- Alur upload dan akses gambar menggunakan integrasi storage dan signed URL.
- URL gambar dinormalisasi agar gambar dapat ditampilkan secara konsisten.

### Kualitas dan CI
- GitHub Actions menjalankan unit test sebelum build.
- Build hanya berjalan ketika test lulus.
- Pemeriksaan terbaru: 207/207 unit test lulus (API 111/111, frontend 96/96).
- Build seluruh workspace berhasil.

### Struktur proyek
- Dokumentasi arsitektur monorepo ditambahkan.
- Pembagian frontend, backend, shared package, dan dokumentasi dijelaskan.

### Penyempurnaan antarmuka
- Dashboard siswa menampilkan ringkasan dan aktivitas laporan.
- Navigasi desktop/mobile ditingkatkan.
- Dialog verifikasi admin memperlihatkan tipe laporan, pelapor, dan lokasi.
- Pagination dan sinkronisasi parameter URL diperbaiki.

## Deployment

- Frontend Production: https://tugas-rpl-lost-found.vercel.app/
- Backend API: https://campusfind-api-one.vercel.app/api
- Branch Production: `P9-Deployment`

Rilis P13 tidak menjalankan migrasi atau perubahan skema database Production.

## Known notes

- Dependensi proyek masih memiliki sejumlah peringatan audit/deprecation yang perlu ditinjau terpisah; peringatan tersebut tidak menggagalkan build rilis ini.
- Alur akun tetap perlu diuji kembali bila ada perubahan autentikasi, otorisasi, atau integrasi backend di masa mendatang.

## Test evidence

- API: 111/111 lulus.
- Frontend: 96/96 lulus.
- Total: **207/207 lulus**.
- Build seluruh workspace: berhasil.

## Release metadata

GitHub Actions publishes the `v1.1` tag and GitHub Release from the release merge commit on `P9-Deployment`. The release workflow is gated to the dedicated merge commit title `chore(release): publish CampusFind v1.1`.
