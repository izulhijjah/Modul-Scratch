# INSTRUCTIONS — Modul Scratch Level 1

Panduan singkat untuk menjalankan, meng-host di GitHub Pages, dan menggunakan fitur penyimpanan data pada `index.html`.

---

## 1. Menjalankan Secara Lokal

Cukup buka file `index.html` di browser (klik dua kali). Tidak perlu server atau instalasi apa pun.

Jika ingin memakai server lokal:

```powershell
# Python 3
python -m http.server 8000
# lalu buka http://localhost:8000
```

---

## 2. Deploy ke GitHub Pages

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

## 3. Fitur Penyimpanan Data

Semua data disimpan **otomatis di browser** menggunakan `localStorage` (key: `modul-scratch-level1-v1`). Tidak ada server/database.

Data yang tersimpan:

| Data | Keterangan |
|------|------------|
| Nama siswa | Diisi di kolom header |
| Checklist Latihan | Per materi |
| Checklist Pemahaman | Per materi |
| Catatan | Per materi |
| Nilai rubrik proyek | 6 kriteria, skor 1–4 |
| Materi terakhir dibuka | Untuk melanjutkan sesi |

### Cara Kerja

- Setiap perubahan (centang, ketik catatan, pilih skor) langsung disimpan.
- Saat halaman dibuka kembali, data dipulihkan otomatis.
- Progres belajar dihitung dari jumlah checklist yang selesai dan ditampilkan di header.

### Ekspor & Impor Data

- **⬇️ Ekspor Data** — mengunduh file `progres-scratch-<nama>.json` berisi seluruh data.
- **⬆️ Impor Data** — memuat kembali file JSON tersebut (misalnya untuk pindah perangkat atau backup).
- **🗑️ Reset** — menghapus semua data tersimpan di browser (perlu konfirmasi).

> **Catatan:** Data `localStorage` terikat pada browser dan domain yang sama. Jika siswa membuka dari perangkat/browser berbeda, gunakan Ekspor/Impor untuk memindahkan data.

---

## 4. Struktur File

```text
Modul-Scratch/
├── index.html              # Situs GitHub Pages (semua materi + penyimpanan data)
├── INSTRUCTIONS.md         # Panduan ini
├── README.md               # Daftar isi modul (Markdown)
├── panduan-mentor.md       # Panduan mengajar mentor
├── 01-intro/materi.md
├── ...
└── 10-project/
    ├── materi.md
    └── rubrik-penilaian.md
```

`index.html` bersifat mandiri (self-contained): CSS dan JavaScript ada di dalam satu file, tanpa dependensi eksternal.

---

## 5. Mengubah Konten

Konten materi di `index.html` berada di dalam array `MODULES` pada bagian `<script>`. Setiap objek berisi:

- `id`, `num`, `color`, `title`, `short`, `duration`, `desc`
- `prerequisite`, `objectives`, `materi` (HTML), `activities`, `exercises`, `checklist`
- `rubric: true` untuk menampilkan rubrik penilaian (materi Project)

Jika menambah/menghapus item `exercises` atau `checklist`, data lama di `localStorage` tetap aman karena proses load bersifat defensif (item baru otomatis bernilai `false`).

---

## 6. Troubleshooting

| Masalah | Solusi |
|---------|--------|
| Data tidak tersimpan | Pastikan browser tidak dalam mode privat/incognito dan `localStorage` tidak diblokir |
| Halaman 404 di GitHub Pages | Cek Settings → Pages, pastikan branch `main` dan folder `/ (root)` |
| Perubahan tidak muncul | Lakukan hard refresh (`Ctrl + F5`) atau tunggu proses deploy GitHub Pages |
| Ingin mulai dari awal | Klik **Reset** atau hapus key `modul-scratch-level1-v1` di DevTools → Application → Local Storage |
