# P1 — Eksplorasi Ide Aplikasi

**Mata Kuliah:** Rekayasa Perangkat Lunak (Ganjil 2026)  
**Target P1:** Menyusun minimal 3 alternatif tema aplikasi berdasarkan masalah nyata di lingkungan kampus, membandingkannya, dan menentukan tema yang paling layak untuk dikembangkan pada siklus SDLC P1–P16.

---

## 1. Alternatif Tema 1 (Terpilih): CampusFind — Sistem Informasi *Lost & Found* Kampus

- **Deskripsi Singkat:** Aplikasi web terpusat untuk melaporkan, mencari, memverifikasi, dan mencatat serah terima barang hilang maupun barang temuan di lingkungan kampus.
- **Masalah Nyata:** Informasi barang hilang dan ditemukan selama ini tersebar di grup WhatsApp, Instagram, atau pengumuman lisan sehingga laporan cepat tenggelam, sulit dicari kembali, tidak jelas statusnya, dan rawan klaim palsu maupun kebocoran data pribadi.
- **Target Pengguna:**
  - **Mahasiswa (Civitas Akademika):** melapor barang hilang/ditemukan, mencari barang, mengajukan klaim atau informasi penemuan, dan memantau status.
  - **Admin / Petugas Kampus:** memoderasi laporan, memverifikasi bukti kepemilikan secara privat, dan mencatat serah terima fisik (*handover*).
- **Gambaran Fitur Utama:**
  - Pelaporan barang hilang (`LOST`) dan barang ditemukan (`FOUND`) lengkap dengan foto, kategori, lokasi, dan tanggal kejadian.
  - Pencarian kata kunci dan filter multi-kriteria (tipe, kategori, status, pengurutan).
  - Pengajuan klaim kepemilikan terverifikasi dan pencatatan serah terima resmi oleh Admin.
- **Kelebihan:** Masalah sangat dekat dengan keseharian mahasiswa, alur bisnis (*pelaporan → moderasi → pencarian → klaim → serah terima*) jelas, ruang lingkup fokus pada 2 role utama sehingga realistis tuntas dalam 1 semester, dan mudah diuji langsung (UAT).
- **Tantangan:** Menjaga privasi informasi sensitif pelapor/penemu serta mencegah klaim palsu dan laporan spam.

---

## 2. Alternatif Tema 2: LabBook — Sistem Peminjaman Ruang & Alat Laboratorium Kampus

- **Deskripsi Singkat:** Aplikasi penjadwalan dan peminjaman ruang kelas, proyektor, serta peralatan praktikum laboratorium di kampus.
- **Masalah Nyata:** Peminjaman ruang dan alat praktikum masih dicatat manual di buku log atau chat ke laboran, sehingga sering terjadi bentrok jadwal dan keterlambatan pengembalian alat yang tidak terpantau.
- **Target Pengguna:** Mahasiswa, Dosen, dan Laboran / Admin Sarpras.
- **Gambaran Fitur Utama:**
  - Katalog ketersediaan ruangan dan alat laboratorium beserta jadwal pemakaian.
  - Pengajuan peminjaman berbasis tanggal dan jam dengan deteksi bentrok jadwal otomatis.
  - Persetujuan laboran dan pencatatan kondisi alat saat pengambilan maupun pengembalian.
- **Kelebihan:** Bermanfaat langsung untuk kegiatan praktikum dan organisasi kemahasiswaan.
- **Tantangan:** Aturan penjadwalan lintas fakultas/prodi dan kebijakan peminjaman alat bernilai tinggi cukup kompleks dan berbeda-beda di setiap unit.

---

## 3. Alternatif Tema 3: CampusCare — Sistem Pelaporan Kerusakan Fasilitas Kampus

- **Deskripsi Singkat:** Sistem tiket (*ticketing*) untuk melaporkan dan memantau perbaikan kerusakan fasilitas kampus seperti AC, lampu kelas, proyektor, atau saluran air.
- **Masalah Nyata:** Kerusakan fasilitas sering hanya dibicarakan di grup kelas tanpa tiket laporan resmi, sehingga bagian sarpras lambat menerima informasi dan mahasiswa tidak mengetahui progres perbaikannya.
- **Target Pengguna:** Mahasiswa/Dosen (pelapor), Admin Sarpras, dan Teknisi Lapangan.
- **Gambaran Fitur Utama:**
  - Formulir laporan kerusakan dengan foto, lokasi gedung/ruangan, dan tingkat urgensi.
  - Pelacakan status tiket (*Dilaporkan → Dijadwalkan → Dalam Perbaikan → Selesai*).
  - Rekap statistik fasilitas yang paling sering mengalami gangguan.
- **Kelebihan:** Meningkatkan transparansi pemeliharaan gedung dan mempercepat tindak lanjut sarpras.
- **Tantangan:** Membutuhkan banyak peran (*pelapor, admin, teknisi*) dan alur eskalasi biaya atau pengadaan suku cadang yang bergantung pada birokrasi internal kampus.

---

## 4. Matriks Perbandingan & Pemilihan Tema

| Kriteria Penilaian | Alternatif 1: CampusFind (*Lost & Found*) | Alternatif 2: LabBook (Peminjaman Lab) | Alternatif 3: CampusCare (Lapor Fasilitas) |
| :--- | :---: | :---: | :---: |
| **Urgensi masalah bagi mahasiswa** | Tinggi (sering terjadi harian) | Sedang–Tinggi | Sedang |
| **Kejelasan alur bisnis & role** | Sangat jelas (2 role: Mahasiswa & Admin) | Cukup kompleks (3 role + jadwal) | Kompleks (3 role + eskalasi teknisi) |
| **Kelayakan selesai dalam 1 semester (P1–P16)** | **Sangat layak** | Layak dengan pembatasan ketat | Cukup berat untuk UAT nyata |
| **Kemudahan demo & pengujian (UAT)** | **Sangat mudah disimulasikan** | Sedang | Sedang |

---

## 5. Keputusan Akhir (Transisi ke P2)

Tema yang dipilih untuk dilanjutkan ke tahap **P2 (Penentuan Tema & Spesifikasi)** pada [TugasRPL.md](./TugasRPL.md) adalah **Alternatif 1: CampusFind — Sistem Informasi *Lost & Found* Kampus**, dengan pertimbangan:

1. Menyelesaikan masalah nyata yang dialami seluruh civitas kampus hampir setiap hari.
2. Memiliki ruang lingkup yang fokus, terukur, dan realistis untuk diselesaikan sepanjang siklus SDLC P1–P16.
3. Memiliki alur transaksi end-to-end yang kuat (*Pelaporan → Moderasi Admin → Pencarian & Matching → Klaim/Temuan → Serah Terima*), sehingga cocok untuk pengujian unit test, CI/CD, dan demonstrasi langsung.
