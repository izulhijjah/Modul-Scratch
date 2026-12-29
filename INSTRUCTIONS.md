# INSTRUCTIONS — Modul Scratch Level 1

Panduan menyiapkan backend **Google Sheets**, menghubungkannya ke `index.html`, dan meng-host situs di GitHub Pages.

---

## 1. Cara Kerja Singkat

```text
Siswa buka index.html
        │
        ├─ Email belum ada di Google Sheets  →  form Register (email, nama, kelas, absen)
        └─ Email sudah ada di Google Sheets  →  form Login (cukup email)
                    │
                    ▼
        Progres belajar (checklist, kuis, catatan, rubrik)
        disimpan otomatis ke Google Sheets lewat Google Apps Script
```

- Tidak ada lagi penyimpanan `localStorage`, ekspor, atau impor file JSON.
- Semua data siswa dan progres berada di satu Google Spreadsheet.
- Sesi login disimpan di `sessionStorage` (key: `modul-scratch-session`), jadi siswa perlu login ulang saat menutup browser.

---

## 2. Menyiapkan Google Sheets (Sekali Saja)

### 2.1 Buat Spreadsheet

1. Buka [sheets.new](https://sheets.new) untuk membuat spreadsheet baru.
2. Beri nama, misalnya `Data Siswa Modul Scratch`.
3. Tidak perlu membuat sheet/kolom manual — sheet `Siswa` dan header dibuat otomatis oleh script.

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

## 3. Struktur Sheet `Siswa`

Sheet dibuat otomatis saat pertama kali dipakai:

| Kolom | Isi |
|-------|-----|
| A — `Email` | Email siswa (huruf kecil, unik) |
| B — `Nama` | Nama lengkap siswa |
| C — `Kelas` | Kelas siswa |
| D — `Absen` | Nomor absen siswa |
| E — `Progress` | JSON progres belajar (checklist, kuis, catatan, rubrik) |
| F — `TerakhirUpdate` | Waktu terakhir progres disimpan |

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

Anda juga bisa menambah baris langsung di spreadsheet (cukup isi kolom A–D). Siswa tersebut langsung bisa login dengan email yang diisi. Kolom `Progress` boleh dikosongkan.

---

## 4. Alur Login & Register

1. Saat halaman dibuka, muncul halaman utama dengan pilihan **Login** dan **Register**.
2. **Login** — siswa memasukkan email:
   - Jika email **sudah ada** di sheet `Siswa` → langsung masuk dan progresnya dimuat.
   - Jika email **belum ada** → otomatis diarahkan ke tab **Register** dengan email terisi.
3. **Register** — siswa mengisi email, nama, kelas, dan absen. Setelah berhasil, siswa langsung masuk.
4. Setelah masuk, nama siswa tampil di header bersama kelas dan absen, serta tombol **Keluar**.
5. Setiap perubahan (centang, jawaban kuis, catatan, skor rubrik) dikirim otomatis ke Google Sheets dengan jeda ±0,7 detik.

> Email bersifat unik: satu email hanya bisa terdaftar satu kali. Jika email sudah terdaftar, gunakan tab Login.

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
| Perubahan kode Apps Script tidak berlaku | **Deploy → Manage deployments → Edit → New version → Deploy** |
| Progres tidak tersimpan | Pastikan sudah login, lalu cek kolom `Progress` dan `TerakhirUpdate` di sheet `Siswa` |
| Halaman 404 di GitHub Pages | Cek Settings → Pages, pastikan branch `main` dan folder `/ (root)` |
| Perubahan tidak muncul | Lakukan hard refresh (`Ctrl + F5`) atau tunggu proses deploy GitHub Pages |
| Ingin mengeluarkan siswa | Hapus baris siswa di sheet `Siswa` |
