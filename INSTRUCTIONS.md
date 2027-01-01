# INSTRUCTIONS — Modul Scratch Level 1

Panduan menyiapkan backend **Google Sheets**, menghubungkannya ke `index.html`, dan meng-host situs di GitHub Pages.

---

## 1. Cara Kerja Singkat

```text
Siswa buka index.html
        │
        ├─ Tab "Murid"
        │     ├─ Login (email/username + password, tombol mata)  →  Masuk
        │     ├─ Register (email, nama, kelas, absen, password)  →  Masuk
        │     └─ Setelah masuk:
        │           ├─ Dashboard (ringkasan progres + ranking)
        │           ├─ Ranking (peringkat belajar dari Google Sheets)
        │           ├─ Pengaturan Akun (ubah profil, ganti password)
        │           └─ Daftar Materi (materi + progres belajar)
        │
        └─ Tab "Guru"
              ├─ Register (email, nama, password, tombol mata)
              └─ Login  →  Dashboard Guru
                            ├─ Kelas Saya (buat kelas + pilih kelas 7A–9K)
                            ├─ Murid Saya (pilih kelas, filter nama/email, tambah murid lewat tombol +)
                            ├─ Aktivitas Murid (rekaman aktivitas belajar)
                            ├─ Ranking (peringkat murid dan guru dari Google Sheets)
                            └─ Pengaturan Akun (ubah nama, ganti password)
                    │
                    ▼
        Progres belajar (checklist, kuis, catatan, rubrik)
        disimpan otomatis ke Google Sheets lewat Google Apps Script
```

- Tidak ada lagi penyimpanan `localStorage`, ekspor, atau impor file JSON.
- Semua data guru, kelas, siswa, aktivitas, dan progres berada di satu Google Spreadsheet.
- Password tidak pernah disimpan dalam bentuk teks biasa: selalu di-hash dengan SHA-256 + salt acak (`sha256$<salt>$<hash>`) sebelum disimpan ke Google Sheets.
- Sesi login disimpan di `sessionStorage` (key: `modul-scratch-session`), jadi pengguna perlu login ulang saat menutup browser.

---

## 2. Menyiapkan Google Sheets (Sekali Saja)

### 2.1 Buat Spreadsheet

1. Buka [sheets.new](https://sheets.new) untuk membuat spreadsheet baru.
2. Beri nama, misalnya `Data Siswa Modul Scratch`.
3. Tidak perlu membuat sheet/kolom manual — sheet `Siswa`, `Guru`, `Kelas`, dan `Aktivitas` beserta header-nya dibuat otomatis oleh script.

### 2.2 Pasang Apps Script

1. Di spreadsheet, buka menu **Extensions → Apps Script**.
2. Hapus isi `Code.gs` yang ada.
3. Salin seluruh isi file [`google-apps-script.gs`](./google-apps-script.gs) ke `Code.gs`.
4. Simpan (`Ctrl + S`).

### 2.3 Deploy sebagai Web App

1. Klik **Deploy → New deployment**.
2. Pilih jenis **Web app**.
3. Isi:
   - **Description**: `Modul Scratch API`
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
4. Klik **Deploy**, lalu **Authorize access** dan izinkan akses ke spreadsheet.
5. Salin **Web app URL** yang berakhiran `/exec`, contoh:

```text
https://script.google.com/macros/s/AKfycbx.../exec
```

> Jika nanti mengubah isi `Code.gs`, lakukan **Deploy → Manage deployments → Edit → Version: New version → Deploy** agar perubahan aktif.

### 2.4 Hubungkan ke `index.html`

Buka `index.html`, cari bagian:

```javascript
const SHEETS_API_URL = "GANTI_DENGAN_URL_WEB_APP_ANDA";
```

Ganti dengan URL Web App Anda:

```javascript
const SHEETS_API_URL = "https://script.google.com/macros/s/AKfycbx.../exec";
```

Simpan file. Jika URL belum diisi atau formatnya salah, halaman akan menampilkan pesan:

> `URL Google Sheets belum dikonfigurasi. Lihat INSTRUCTIONS.md.`

---

## 3. Struktur Sheet

Semua sheet dibuat otomatis saat pertama kali dipakai.

### `Siswa`

| Kolom | Isi |
|-------|-----|
| A — `Email` | Email siswa (register mandiri) atau username (akun buatan guru) |
| B — `Nama` | Nama lengkap siswa |
| C — `Kelas` | Nama kelas siswa |
| D — `Absen` | Nomor absen siswa |
| E — `Progress` | JSON progres belajar (checklist, kuis, catatan, rubrik) |
| F — `TerakhirUpdate` | Waktu terakhir progres disimpan |
| G — `Password` | Hash password (`sha256$<salt>$<hash>`). Wajib diisi saat register mandiri (min. 6 karakter) |
| H — `GuruEmail` | Email guru pemilik akun (kosong untuk register mandiri) |
| I — `KelasId` | ID kelas buatan guru |
| J — `AktivitasTerakhir` | Aksi aktivitas terakhir siswa (mis. `Login`, `Checklist`, `Kuis`) |
| K — `Token` | Token sesi aktif siswa |
| L — `Foto` | Foto profil (URL `http(s)` atau data URL `data:image/...`, maks. 45.000 karakter) |
| M — `Deskripsi` | Deskripsi profil siswa (maks. 300 karakter) |

### `Guru`

| Kolom | Isi |
|-------|-----|
| A — `Email` | Email guru (unik) |
| B — `Nama` | Nama guru |
| C — `Password` | Hash password (`sha256$<salt>$<hash>`) |
| D — `Token` | Token sesi aktif guru |
| E — `Dibuat` | Waktu pendaftaran |
| F — `TerakhirLogin` | Waktu login terakhir |
| G — `Foto` | Foto profil guru (URL `http(s)` atau data URL `data:image/...`, maks. 45.000 karakter) |
| H — `Deskripsi` | Deskripsi profil guru (maks. 300 karakter) |

### `Kelas`

| Kolom | Isi |
|-------|-----|
| A — `Id` | ID kelas (dibuat otomatis) |
| B — `Nama` | Nama kelas |
| C — `Deskripsi` | Deskripsi kelas |
| D — `GuruEmail` | Email guru pemilik kelas |
| E — `Dibuat` | Waktu pembuatan kelas |
| F — `Kelas` | Tingkat kelas (7A, 7B, 8A, 8B, 9A–9K) |

### `Aktivitas`

| Kolom | Isi |
|-------|-----|
| A — `Waktu` | Waktu kejadian |
| B — `Email` | Email/username siswa |
| C — `Nama` | Nama siswa |
| D — `GuruEmail` | Email guru pemilik siswa |
| E — `KelasId` | ID kelas siswa |
| F — `Aksi` | Jenis aktivitas (login, buka materi, centang latihan, jawab kuis, catatan, rubrik, dll.) |
| G — `Detail` | Keterangan tambahan |

> Sheet `Aktivitas` dibatasi maksimal 5.000 baris terbaru agar tidak membengkak.

### `Chat`

| Kolom | Isi |
|-------|-----|
| A — `Waktu` | Waktu pesan dikirim |
| B — `Email` | Email pengirim |
| C — `Nama` | Nama pengirim saat pesan dikirim |
| D — `Role` | `Siswa` atau `Guru` |
| E — `Pesan` | Isi pesan (maks. 1.000 karakter) |

> Public chat hanya menampilkan maksimal 200 pesan terbaru. Pesan yang lebih lama dari **30 hari** otomatis dihapus setiap kali chat dibuka atau pesan baru dikirim. Jika akun pengirim dihapus, pesannya tetap tampil dengan nama **Deleted Account** dan tanpa foto profil.

Data yang tersimpan di kolom `Progress`:

| Data | Keterangan |
|------|------------|
| Checklist Latihan | Per materi |
| Checklist Pemahaman | Per materi |
| Latihan Literasi | Jawaban kuis pilihan ganda per materi |
| Praktek Langsung | Checklist praktik Scratch per materi |
| Catatan | Catatan siswa per materi |
| Nilai rubrik proyek | 6 kriteria, skor 1–4 |
| Materi terakhir dibuka | Untuk melanjutkan sesi |

### Menambah siswa secara manual

Anda juga bisa menambah baris langsung di spreadsheet (cukup isi kolom A–D). Siswa tersebut langsung bisa login dengan email yang diisi. Kolom `Progress` boleh dikosongkan. Jika kolom `Password` kosong, siswa dapat login tanpa password lalu mengisi password baru melalui menu **Pengaturan Akun** (password akan otomatis di-hash dan disimpan).

---

## 4. Alur Login & Register

### 4.1 Akun Murid

1. Saat halaman dibuka, muncul halaman utama dengan pilihan tab **Murid** dan **Guru**.
2. Pada tab **Murid**:
   - **Login** — siswa memasukkan email/username dan password. Kolom password memiliki tombol mata untuk melihat/menyembunyikan password. Password boleh kosong hanya untuk akun lama yang belum punya password:
     - Jika akun **sudah ada** di sheet `Siswa` → masuk dan progresnya dimuat.
     - Jika akun **belum ada** → diarahkan ke tab **Register**.
   - **Register** — siswa mengisi email, nama, kelas (dropdown 7A–7B, 8A–8B, 9A–9K), absen, dan password (min. 6 karakter, dengan tombol mata). Password di-hash sebelum disimpan ke Google Sheets. Setelah berhasil, siswa langsung masuk.
3. Setelah masuk, nama siswa tampil di header bersama kelas dan absen, serta tombol **Keluar**. Klik nama di header untuk membuka **Pengaturan Akun**.
4. Menu siswa:
   - **Dashboard** — ringkasan progres belajar, materi berikutnya, dan peringkat.
   - **Ranking** — peringkat belajar seluruh siswa berdasarkan progres dan rubrik dari Google Sheets. Arahkan kursor ke nama akun untuk melihat kartu profil (foto, nama, email, role, deskripsi, status progres). Di halaman ini juga tersedia **Public Chat** untuk siswa dan guru; siswa baru bisa ikut chat setelah menyelesaikan materi **Intro** (semua latihan dan checklist).
   - **Pengaturan Akun** — ubah foto profil, nama, kelas, absen, deskripsi profil, dan ganti password. Tersedia tombol merah **Hapus Akun** yang meminta konfirmasi dan pengetikan ulang email sebelum akun dihapus permanen dari Google Sheets.
   - **Daftar Materi** — materi belajar beserta progres.
5. Setiap perubahan (centang, jawaban kuis, catatan, skor rubrik) dikirim otomatis ke Google Sheets dengan jeda ±0,7 detik dan tercatat di sheet `Aktivitas`.

### 4.2 Akun Guru

1. Pilih tab **Guru**, lalu **Register** (email, nama, password min. 6 karakter) atau **Login**. Kolom password memiliki tombol mata untuk melihat/menyembunyikan password.
2. Setelah masuk, guru melihat menu:
   - **Dashboard Guru** — ringkasan jumlah kelas, murid, dan aktivitas terbaru.
   - **Kelas Saya** — membuat kelas baru (nama, pilihan kelas 7A–9K, deskripsi) dan melihat daftar kelas.
   - **Murid Saya** — pilih kelas lewat dropdown, filter nama/email, lalu lihat daftar murid dalam kotak (foto profil, nama, kelas, deskripsi, role). Tombol biru **+** di kanan daftar untuk menambah murid ke kelas tersebut. Klik kartu murid untuk detail progres, reset password, atau hapus murid.
   - **Aktivitas Murid** — rekaman aktivitas belajar seluruh murid, bisa difilter per kelas.
   - **Ranking** — peringkat murid milik guru dan seluruh guru berdasarkan progres dan rubrik dari Google Sheets. Arahkan kursor ke nama untuk melihat kartu profil (foto, nama, email, role, deskripsi, progres).
   - **Pengaturan Akun** — ubah foto profil, nama, deskripsi profil, dan ganti password. Tersedia tombol merah **Hapus Akun** dengan konfirmasi email.
   - **Materi (lihat)** — guru dapat melihat materi dalam mode baca saja.
3. Akun murid yang dibuat guru langsung bisa dipakai login di tab **Murid** menggunakan username dan password yang ditampilkan.
4. Semua aktivitas murid (login, membuka materi, mengerjakan latihan/kuis, mengisi catatan, dll.) tercatat dan terlihat di akun guru.

> Email bersifat unik: satu email hanya bisa terdaftar satu kali. Jika email sudah terdaftar, gunakan tab Login.
>
> Password disimpan sebagai hash SHA-256 dengan salt acak (`sha256$<salt>$<hash>`). Hash lama (tanpa salt) otomatis di-upgrade saat pengguna berhasil login.

---

## 5. Menjalankan Secara Lokal

Cukup buka `index.html` di browser (klik dua kali). Tidak perlu server atau instalasi apa pun.

Jika ingin memakai server lokal:

```powershell
# Python 3
python -m http.server 8000
# lalu buka http://localhost:8000
```

> Koneksi ke Google Sheets tetap membutuhkan internet.

---

## 6. Deploy ke GitHub Pages

1. Pastikan `index.html` sudah ada di root repository (branch `main`).
2. Buka repository di GitHub → **Settings** → **Pages**.
3. Pada **Build and deployment**:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` dan folder `/ (root)`
4. Klik **Save**.
5. Tunggu 1–2 menit, lalu buka URL:
   `https://<username>.github.io/<nama-repo>/`

Contoh untuk repo ini: `https://izulhijjah.github.io/Modul-Scratch/`

> Tidak perlu build step. GitHub Pages otomatis menyajikan `index.html` sebagai halaman utama.

---

## 7. Struktur File

```text
Modul-Scratch/
├── index.html              # Situs GitHub Pages (materi + login + simpan ke Google Sheets)
├── google-apps-script.gs   # Backend Google Apps Script (tempel ke spreadsheet)
├── INSTRUCTIONS.md         # Panduan ini
├── README.md               # Daftar isi modul (Markdown)
├── panduan-mentor.md       # Panduan mengajar mentor
├── 01-intro/materi.md
├── ...
└── 10-project/
    ├── materi.md
    └── rubrik-penilaian.md
```

`index.html` bersifat mandiri (self-contained): CSS dan JavaScript ada di dalam satu file, tanpa dependensi eksternal. Satu-satunya koneksi eksternal adalah URL Web App Google Apps Script.

---

## 8. Mengubah Konten

Konten materi di `index.html` berada di dalam array `MODULES` pada bagian `<script>`. Setiap objek berisi:

- `id`, `num`, `color`, `title`, `short`, `duration`, `desc`
- `prerequisite`, `objectives`, `materi` (HTML), `activities`, `exercises`, `checklist`
- `literacy` (kuis pilihan ganda), `practice` (praktek Scratch)
- `rubric: true` untuk menampilkan rubrik penilaian (materi Project)

Jika menambah/menghapus item `exercises`, `checklist`, `literacy`, atau `practice`, data lama di Google Sheets tetap aman karena proses muat bersifat defensif (item baru otomatis bernilai kosong).

---

## 9. Troubleshooting

| Masalah | Solusi |
|---------|--------|
| `URL Google Sheets belum dikonfigurasi` | Isi `SHEETS_API_URL` di `index.html` dengan URL Web App berakhiran `/exec` |
| `Respons Google Sheets tidak valid` | Deploy ulang Web App dengan **Who has access: Anyone**, lalu pakai URL `/exec` (bukan `/dev`) |
| `Tidak dapat terhubung ke Google Sheets` | Periksa koneksi internet dan pastikan URL Web App benar |
| `Email sudah terdaftar` saat register | Gunakan tab **Login** dengan email tersebut |
| `Aksi tidak dikenal` saat register/login guru | Kode Apps Script di spreadsheet masih versi lama. Salin ulang [`google-apps-script.gs`](./google-apps-script.gs) ke `Code.gs`, lalu **Deploy → Manage deployments → Edit → Version: New version → Deploy** |
| `Password salah` saat login murid | Minta guru melakukan **Reset Password** di menu Murid Saya, atau siswa mengganti password di **Pengaturan Akun** |
| `Password minimal 6 karakter` | Gunakan password minimal 6 karakter saat register atau ganti password |
| Murid tidak muncul di akun guru | Pastikan akun dibuat lewat menu **Murid Saya** pada akun guru tersebut |
| Perubahan kode Apps Script tidak berlaku | **Deploy → Manage deployments → Edit → New version → Deploy** |
| Progres tidak tersimpan | Pastikan sudah login, lalu cek kolom `Progress` dan `TerakhirUpdate` di sheet `Siswa` |
| Halaman 404 di GitHub Pages | Cek Settings → Pages, pastikan branch `main` dan folder `/ (root)` |
| Perubahan tidak muncul | Lakukan hard refresh (`Ctrl + F5`) atau tunggu proses deploy GitHub Pages |
| Ingin mengeluarkan siswa | Hapus baris siswa di sheet `Siswa` |
