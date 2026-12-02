# Konfigurasi Vercel Preview API Proxy (Branch `p10-bugfix`)

Dokumen ini menjelaskan cara mengonfigurasi **Vercel Deployment Protection Automation Bypass** agar frontend Preview (`tugas-rpl-lost-found`) dapat berkomunikasi dengan backend Preview (`campusfind-api`) secara server-to-server melalui endpoint same-origin `/api/proxy/...` tanpa menonaktifkan Vercel SSO Protection.

## Arsitektur Singkat

```text
Browser
  -> Frontend Preview (tugas-rpl-lost-found-git-p10-bugfix-ariel-f746.vercel.app)
  -> /api/proxy/... (Vercel Serverless Function)
  -> Backend Preview (campusfind-api-git-p10-bugfix-ariel-f746.vercel.app) + header x-vercel-protection-bypass
```

- Secret **hanya** dibaca di server (`process.env.CAMPUSFIND_BACKEND_PREVIEW_BYPASS_SECRET`).
- Secret **tidak** menggunakan prefix `VITE_`, tidak dikirim ke browser, dan tidak disimpan di repository.
- Proxy **hanya** aktif saat `VERCEL_ENV === 'preview'` dan `VERCEL_GIT_COMMIT_REF === 'p10-bugfix'`.

## Langkah Konfigurasi di Vercel Dashboard

### 1. Buat Protection Bypass Secret pada Project Backend (`campusfind-api`)
1. Buka Vercel Dashboard dan pilih project **`campusfind-api`**.
2. Masuk ke **Settings** → **Deployment Protection**.
3. Gulir ke bagian **Protection Bypass for Automation**.
4. Klik **Generate Secret** (atau **Add Secret**) lalu salin nilai secret yang dibuat (jangan simpan di kode atau commit Git).

### 2. Tambahkan Secret ke Project Frontend (`tugas-rpl-lost-found`)
1. Buka Vercel Dashboard dan pilih project **`tugas-rpl-lost-found`**.
2. Masuk ke **Settings** → **Environment Variables**.
3. Tambahkan variabel baru:
   - **Key**: `CAMPUSFIND_BACKEND_PREVIEW_BYPASS_SECRET`
   - **Value**: *(tempelkan secret yang dibuat pada langkah 1)*
   - **Environments**: centang **Preview** saja (JANGAN centang Production atau Development).
   - **Git Branch**: isi `p10-bugfix` agar secret hanya berlaku untuk Preview branch `p10-bugfix`.
4. Klik **Save**.

### 3. Redeploy Frontend Preview
1. Masuk ke tab **Deployments** pada project **`tugas-rpl-lost-found`**.
2. Pilih deployment Preview terbaru dari branch `p10-bugfix`.
3. Klik menu **⋯** → **Redeploy** agar environment variable `CAMPUSFIND_BACKEND_PREVIEW_BYPASS_SECRET` terbaca oleh serverless function `/api/proxy/[...path].ts`.

## Verifikasi Singkat
- Jika secret belum diset di Preview, `/api/proxy/health` akan mengembalikan HTTP `503` (tidak pernah fallback ke backend Production).
- Setelah secret diset dan Preview di-redeploy, buka frontend Preview di browser yang sudah login Vercel SSO, lalu coba login: request pada tab Network harus mengarah ke `/api/proxy/auth/login` (same-origin, tanpa CORS error).
