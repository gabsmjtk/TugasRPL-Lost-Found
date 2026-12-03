# Panduan Presentasi dan Demo CampusFind — P10 sampai P13

Panduan ini dirancang untuk presentasi singkat sekitar 3–4 menit. Sesuaikan nama, kelas, dan durasi dengan kebutuhan tugas.

## A. Naskah presentasi

Selamat pagi/siang. Pada kesempatan ini saya akan menjelaskan hasil pengembangan CampusFind, yaitu aplikasi web untuk membantu pengguna melaporkan dan mencari barang hilang maupun barang yang ditemukan.

Pada tahap P10, fokus pekerjaan adalah memperbaiki masalah yang ditemukan setelah aplikasi di-deploy. Salah satu perbaikan penting adalah penyimpanan foto laporan menggunakan Supabase Storage. Dengan begitu, foto tidak hanya bergantung pada penyimpanan sementara server dan tetap dapat ditampilkan setelah pengguna masuk kembali.

Pada tahap P11, kami menambahkan unit testing dan GitHub Actions sebagai proses CI. Setiap perubahan akan melewati pengujian terlebih dahulu. Jika test gagal, proses build tidak dilanjutkan. Kami juga melakukan demonstrasi dengan membuat satu test gagal secara sengaja, lalu memulihkannya sampai pipeline kembali berhasil. Pada pengujian terakhir, terdapat 207 unit test yang lulus, terdiri dari 111 test API dan 96 test frontend.

Pada tahap P12, kami mendokumentasikan arsitektur folder proyek. Kode dibagi menjadi frontend, backend, shared package, dan dokumentasi. Pembagian ini membantu pengembang menemukan bagian kode yang perlu diubah dan memahami alur aplikasi.

Pada tahap P13, kami menyempurnakan dashboard siswa, navigasi desktop dan mobile, dialog verifikasi admin, serta pagination halaman laporan. Kami juga menambahkan regression test untuk memastikan perbaikan tersebut tetap berfungsi.

Versi terbaru sudah dirilis ke Production melalui Vercel. Pemeriksaan CI menunjukkan 207 dari 207 test berhasil dan build seluruh workspace berhasil. Dengan demikian, CampusFind telah melalui proses perbaikan, pengujian, dokumentasi, dan rilis.

Sekian penjelasan dari saya. Terima kasih.

## B. Urutan demo aplikasi

Gunakan akun demo yang sudah tersedia. Jangan menampilkan atau membagikan password pada rekaman presentasi.

1. Buka https://tugas-rpl-lost-found.vercel.app/.
2. Tunjukkan halaman utama dan tujuan aplikasi.
3. Login sebagai siswa.
4. Tunjukkan dashboard siswa dan daftar laporan.
5. Tunjukkan pencarian laporan.
6. Buka detail salah satu laporan dan tunjukkan foto.
7. Tunjukkan proses mengedit laporan milik sendiri bila waktu memungkinkan.
8. Logout, lalu login sebagai admin.
9. Buka dashboard admin dan tunjukkan informasi tipe laporan, pelapor, serta lokasi pada dialog verifikasi.
10. Tunjukkan GitHub Actions dengan status sukses dan jumlah 207 test.
11. Tunjukkan dokumen `ARCHITECTURE.md` untuk menjelaskan struktur folder.

## C. Bukti yang disarankan

- Screenshot halaman utama Production.
- Screenshot dashboard siswa.
- Screenshot laporan dengan foto.
- Screenshot dashboard/dialog verifikasi admin.
- Screenshot GitHub Actions yang menunjukkan test dan build berhasil.
- Screenshot struktur folder atau dokumen arsitektur.
- Tautan PR #15 sebagai bukti penggabungan rilis.

## D. Angka dan tautan yang dapat disebutkan

- Unit test terakhir: **207/207 lulus**.
- API: **111/111**.
- Frontend: **96/96**.
- Release PR: [#15](https://github.com/gabsmjtk/TugasRPL-Lost-Found/pull/15).
- Production: https://tugas-rpl-lost-found.vercel.app/
- Dokumentasi arsitektur: [ARCHITECTURE.md](./ARCHITECTURE.md).

## E. Tips saat demo

- Gunakan akun demo, bukan akun dengan data pribadi.
- Siapkan satu contoh laporan yang sudah memiliki foto.
- Jangan membuat atau menghapus data penting hanya untuk demo.
- Jangan mengubah database Production selama presentasi.
- Jika jaringan bermasalah, gunakan screenshot bukti yang sudah disiapkan.
