# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Mahasiswa dan sivitas akademika kampus yang kehilangan barang pribadi di area kampus atau menemukan barang milik orang lain, serta moderator/administrator kampus yang memverifikasi laporan, memproses klaim kepemilikan, meninjau pengajuan temuan, dan mencatat serah terima fisik.

## Product Purpose

CampusFind menjadi ruang terverifikasi bagi komunitas kampus untuk melaporkan barang hilang atau temuan, menelusuri katalog publik yang akurat, mengajukan klaim kepemilikan atau informasi penemuan secara aman, serta memantau proses pengembalian hingga serah terima fisik benar-benar tercatat. Keberhasilan berarti barang yang hilang dapat ditemukan kembali dan diserahkan kepada pemilik yang sah tanpa kebocoran data sensitif.

## Positioning

Berbeda dari papan pengumuman kampus yang tidak terstruktur atau grup chat yang penuh spam dan rawan penyalahgunaan identitas, setiap laporan di CampusFind dimoderasi terlebih dahulu sebelum tampil publik, bukti kepemilikan dan data kontak penemu disimpan secara privat, serta status barang hanya berubah menjadi `RETURNED` setelah serah terima fisik dicatat oleh moderator.

## Operating Context

Digunakan dari ponsel maupun laptop oleh mahasiswa di ruang kelas, perpustakaan, kantin, parkiran, atau saat baru menyadari barang tertinggal, serta oleh moderator kampus di desktop untuk meninjau antrean laporan `PENDING`, klaim `PENDING`, pengajuan temuan, dan audit log. Seluruh antarmuka berbahasa Indonesia.

## Capabilities and Constraints

- **Cakupan redesign:** Seluruh halaman web CampusFind — publik (Beranda, Katalog Cari Barang, Detail Laporan, Aktivitas Komunitas), autentikasi (Login, Register), formulir mahasiswa (Buat Laporan, Edit Laporan + tambah/hapus foto, Laporan Saya), serta dashboard operasional (Student Dashboard, Admin Dashboard + modal detail/moderasi/audit log).
- **Integritas bisnis & API:** Seluruh fungsi, routing, validasi, autentikasi, kontrak API backend, dan data nyata dari database wajib dipertahankan utuh tanpa data dummy atau perubahan skema database/Production.
- **Alur status wajib utuh:** Laporan `PENDING` → `OPEN` / `REJECTED`; klaim `PENDING` → `APPROVED` / `REJECTED` / `CANCELLED` → `COMPLETED`; pengajuan temuan ("Saya Menemukan Barang Ini") pada `LOST`+`OPEN` mengubah laporan ke `MATCHED` saat disetujui dan `RETURNED` hanya saat serah terima fisik dicatat.
- **Privasi & kejujuran visual:** Bukti kepemilikan, kontak penemu, lokasi detail temuan, dan catatan internal moderator tidak boleh bocor ke publik. Barang tanpa foto asli wajib memakai ilustrasi dengan label jelas `"Ilustrasi"` agar tidak disalahpahami sebagai foto bukti, dan foto asli selalu diprioritaskan.
- **Sorotan Komunitas:** Card sorotan di Beranda memuat laporan publik terverifikasi dari API dan berganti otomatis setiap 10 detik secara melingkar dengan pembersihan timer yang aman.

## Brand Commitments

- Nama resmi produk: **CampusFind** (tetap dipertahankan).
- Bahasa utama antarmuka: **Bahasa Indonesia** yang jelas, hangat, dan mudah dipahami mahasiswa maupun staf kampus.
- Tidak ada komitmen mempertahankan gaya visual lama; desain visual bebas diperbarui secara menyeluruh selama identitas CampusFind, keterpercayaan moderasi kampus, dan label `"Ilustrasi"` pada barang tanpa foto tetap terjaga.

## Evidence on Hand

- Data langsung dari API publik CampusFind: statistik aktif (`OpenLostReports`, `OpenFoundReports`, `CompletedHandovers`), katalog laporan terverifikasi lengkap dengan foto asli dari Supabase Storage maupun 12 aset ilustrasi SVG kategori/barang di `src/assets/illustrations/`, serta linimasa Aktivitas Komunitas tersaring (`/api/reports/activities`).
- Tidak ada testimoni fiktif, klaim komersial, atau metrik buatan; semua angka dan kartu laporan berasal dari API nyata.

## Product Principles

1. **Verifikasi menumbuhkan rasa aman:** Tunjukkan alur moderasi dan perlindungan privasi secara nyata tanpa mempersulit pelaporan cepat.
2. **Kecepatan temu di momen panik:** Pencarian, filter, dan pelaporan barang hilang/temuan harus langsung terasa jelas sejak layar pertama.
3. **Kejujuran bukti visual:** Foto asli selalu diutamakan; ilustrasi selalu ditandai jelas sebagai ilustrasi dan tidak pernah menyamar sebagai bukti.
4. **Kejelasan status dari awal hingga serah terima:** Setiap peran langsung memahami posisi laporan, klaim, atau temuan tanpa tebak-tebakan.

## Accessibility & Inclusion

Kontras teks yang mudah dibaca di dalam ruangan maupun luar ruang kampus (layar ponsel di bawah cahaya terang), dukungan navigasi keyboard (ARIA dialog/listbox, focus-visible), dan responsif bersih dari 320px hingga desktop lebar tanpa horizontal overflow.
