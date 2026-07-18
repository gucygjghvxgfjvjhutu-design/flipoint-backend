# FLIPOINT Backend

Backend API untuk platform FLIPOINT — citizen science pelaporan satwa laut terdampar (Penyu, Paus, Lumba-lumba) di Bali.

Tech stack: **Express.js + Prisma ORM + PostgreSQL**.

> ⚠️ Catatan penting: kode ini dibuat dan divalidasi sintaksnya di lingkungan sandbox yang **tidak punya akses internet penuh**, sehingga `npx prisma generate` belum bisa dijalankan di sini (butuh mengunduh query engine dari `binaries.prisma.sh`, domain yang diblokir di sandbox ini). Struktur server & routing sudah diuji jalan dengan Prisma di-mock. Jalankan langkah di bawah ini di komputer/server Anda sendiri (yang punya akses internet penuh) sebelum benar-benar dipakai.

## 1. Setup Lokal

```bash
cd flipoint-backend
npm install
cp .env.example .env
# edit .env: isi DATABASE_URL dengan koneksi Postgres Anda, dan JWT_SECRET

npx prisma generate
npx prisma migrate dev --name init
npm run seed      # membuat 1 akun admin default + achievement + contoh QR

npm run dev        # jalan di http://localhost:4000
```

**Akun admin default setelah seed:**
- Email: `admin@tcec.flipoint.org`
- Password: `admin12345`
(Segera ganti password ini setelah deploy ke produksi.)

## 2. Struktur Folder

```
flipoint-backend/
├── prisma/
│   ├── schema.prisma      # skema database (User, Report, AdminUser, Learn, Gamifikasi, QR)
│   └── seed.js            # data awal
├── src/
│   ├── index.js           # entry point Express
│   ├── lib/prisma.js       # Prisma client singleton
│   ├── middleware/auth.js  # JWT auth (user & admin)
│   └── routes/
│       ├── auth.js         # register, login, admin-login
│       ├── reports.js      # create/list/detail/update-status laporan
│       └── users.js        # profil & leaderboard
├── package.json
└── .env.example
```

## 3. Endpoint API

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| GET | `/api/health` | - | Cek server hidup |
| POST | `/api/auth/register` | - | Daftar akun (nama, WA, email, asal, umur, jenis kelamin, password) |
| POST | `/api/auth/login` | - | Login user, dapat JWT |
| POST | `/api/auth/admin-login` | - | Login staf TCEC |
| POST | `/api/reports` | opsional | Kirim laporan (bisa anonim; jika login, poin otomatis tersimpan) |
| GET | `/api/reports` | Admin | Daftar laporan (filter `?status=` `?species=`) |
| GET | `/api/reports/:id` | - | Detail laporan + histori status (dipakai progress tracker frontend) |
| PATCH | `/api/reports/:id/status` | Admin | Ubah status laporan (RECEIVED → ... → COMPLETED), otomatis beri poin |
| GET | `/api/users/me` | User | Profil + riwayat laporan + achievement |
| GET | `/api/users/leaderboard` | - | Top pelapor berdasarkan poin |

Field `photo` pada `POST /api/reports` menerima **base64 data URL** langsung dari kamera/upload di frontend (`report.html`). Untuk skala produksi, sebaiknya diarahkan ke object storage (S3/Cloudinary) alih-alih disimpan penuh di kolom database.

## 4. Menghubungkan ke Frontend

Di `report.html`, ubah baris berikut sesuai domain backend Anda setelah deploy:

```js
const API_BASE_URL = window.FLIPOINT_API_BASE || 'http://localhost:4000/api';
```

Atau set `window.FLIPOINT_API_BASE = "https://api.flipoint-anda.com/api"` sebelum script report dimuat.

## 5. Deploy ke Dokploy

1. Push folder `flipoint-backend` ini ke repo Git (GitHub/GitLab).
2. Di Dokploy, buat **Application** baru dari repo tersebut, tipe **Node.js**.
   - Build command: `npm install && npx prisma generate`
   - Start command: `npm run prisma:deploy && npm start`
     (`prisma migrate deploy` menjalankan migration tanpa prompt interaktif, aman untuk CI/CD)
3. Tambahkan **Database** Postgres terpisah di Dokploy, lalu salin connection string-nya ke environment variable `DATABASE_URL` pada Application.
4. Set environment variables lain: `JWT_SECRET`, `FRONTEND_ORIGIN` (domain frontend Anda), `PORT` (biasanya otomatis di-mapping Dokploy).
5. Setelah deploy pertama berhasil, jalankan seed sekali via Dokploy console/terminal: `npm run seed`.
6. Update `API_BASE_URL` di frontend agar mengarah ke domain backend yang baru dideploy.

## 6. Langkah Selanjutnya (belum termasuk di MVP ini)
- Autentikasi refresh token / logout (saat ini JWT sederhana, expire 7 hari untuk user, 1 hari untuk admin)
- Upload foto ke object storage, bukan base64 di DB
- Endpoint AI Species Recognition (saat ini field `aiSpeciesGuess`/`aiConfidence` sudah tersedia di schema, tinggal diisi hasil model AI)
- Endpoint Learn/Quiz CRUD untuk admin
- Rate limiting & validasi input yang lebih ketat (mis. dengan `zod`)
