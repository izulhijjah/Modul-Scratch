# Modul Scratch Level 1

Modul belajar **coding visual block** menggunakan Scratch untuk pemula.

Level 1 menawarkan pengenalan coding kepada siswa. Siswa akan belajar mengenal bagaimana suatu code dieksekusi secara **sekuensial**. Pelajaran di level ini juga mulai mengenalkan **Scratch** sebagai bahasa visual block coding.

---

## Daftar Konsep

| No | Konsep | Deskripsi | Folder |
|----|--------|-----------|--------|
| 01 | Intro | Pengenalan platform Code.org kepada siswa. Siswa akan dipandu membuat akun di Code.org. Sebelumnya siswa memerlukan email yang mana akan didaftarkan di Google Classroom. Pembuatan email juga akan dipandu oleh mentor kami. | [01-intro](./01-intro/materi.md) |
| 02 | Drag & Drop | Siswa diajarkan bagaimana meletakkan blok code. | [02-drag-drop](./02-drag-drop/materi.md) |
| 03 | Sequencing | Komputer hanya dapat mengenal instruksi code secara sekuensial. Siswa akan bermain sebagaimana suatu komputer membaca code. | [03-sequencing](./03-sequencing/materi.md) |
| 04 | Events | Bagaimana komputer akan bereaksi akan input dari manusia. | [04-events](./04-events/materi.md) |
| 05 | Scratch Intro | Mengenal bahasa coding Scratch. Siswa akan dipandu membuat akun di Scratch. | [05-scratch-intro](./05-scratch-intro/materi.md) |
| 06 | Scratch Sprite | Mengenal Sprite dalam Scratch untuk membuat karakter. | [06-scratch-sprite](./06-scratch-sprite/materi.md) |
| 07 | Scratch Code | Siswa belajar meletakkan instruksi blok dalam Scratch. | [07-scratch-code](./07-scratch-code/materi.md) |
| 08 | Scratch Looks | Instruksi untuk mengeluarkan prompt/say. | [08-scratch-looks](./08-scratch-looks/materi.md) |
| 09 | Scratch Motion | Instruksi dasar untuk menggerakkan Sprite ke sesuatu posisi. | [09-scratch-motion](./09-scratch-motion/materi.md) |
| 10 | Project | Proyek akhir untuk menggabungkan seluruh konsep Level 1. | [10-project](./10-project/materi.md) |

---

## Struktur Folder

```text
Modul-Scratch/
├── index.html                 # Situs GitHub Pages (materi + login + simpan ke Google Sheets)
├── google-apps-script.gs      # Backend Google Apps Script untuk Google Sheets
├── INSTRUCTIONS.md            # Panduan deploy & penggunaan
├── README.md                  # Daftar isi & ringkasan modul
├── panduan-mentor.md          # Panduan mengajar untuk mentor
├── 01-intro/
│   └── materi.md
├── 02-drag-drop/
│   └── materi.md
├── 03-sequencing/
│   └── materi.md
├── 04-events/
│   └── materi.md
├── 05-scratch-intro/
│   └── materi.md
├── 06-scratch-sprite/
│   └── materi.md
├── 07-scratch-code/
│   └── materi.md
├── 08-scratch-looks/
│   └── materi.md
├── 09-scratch-motion/
│   └── materi.md
└── 10-project/
    ├── materi.md
    └── rubrik-penilaian.md
```

---

## Tujuan Pembelajaran Level 1

Setelah menyelesaikan Level 1, siswa diharapkan mampu:

1. Membuat dan menggunakan akun Code.org serta Scratch.
2. Memahami konsep **drag & drop** blok code.
3. Menjelaskan bahwa komputer mengeksekusi instruksi secara **sekuensial**.
4. Memahami konsep **event** sebagai pemicu reaksi komputer terhadap input manusia.
5. Mengenal **Sprite** dan cara membuat karakter di Scratch.
6. Meletakkan blok instruksi di area script Scratch.
7. Menggunakan blok **Looks** untuk mengeluarkan prompt/say.
8. Menggunakan blok **Motion** untuk menggerakkan Sprite ke suatu posisi.
9. Membuat proyek sederhana yang menggabungkan konsep-konsep di atas.

---

## Cara Menggunakan Modul

1. Baca [panduan-mentor.md](./panduan-mentor.md) sebelum mengajar.
2. Ikuti materi secara berurutan dari `01-intro` sampai `10-project`.
3. Setiap materi memiliki bagian: **Tujuan Pembelajaran**, **Estimasi Waktu**, **Prasyarat**, **Materi**, **Aktivitas**, **Latihan**, **Latihan Literasi** (kuis pilihan ganda), **Praktek Langsung di Scratch**, dan **Checklist**.
4. Gunakan [rubrik-penilaian.md](./10-project/rubrik-penilaian.md) untuk menilai proyek akhir.

---

## Situs GitHub Pages & Data Siswa

`index.html` menyajikan seluruh modul dalam satu halaman. Data siswa dan progres belajar disimpan di **Google Sheets**:

- **Register** — email belum terdaftar: isi email, nama, kelas, absen, dan password (min. 6 karakter, dengan tombol mata untuk melihat password).
- **Login** — email sudah terdaftar di Google Sheets: masukkan email dan password (tombol mata tersedia), progres otomatis dimuat.
- **Password aman** — password di-hash SHA-256 + salt acak sebelum disimpan ke Google Sheets, tidak pernah disimpan sebagai teks biasa.
- **Akun Guru** — guru dapat membuat kelas (dengan pilihan kelas 7A–9K) dan akun murid; menu Murid Saya memakai dropdown pilih kelas, filter nama/email, daftar kartu murid, dan tombol biru + untuk menambah murid; murid login dengan akun dari guru; aktivitas murid terekam di akun guru.
- **Dashboard, Ranking & Pengaturan Akun** — siswa dan guru memiliki menu Dashboard, Ranking (peringkat seluruh murid dan guru dari Google Sheets dengan kartu profil saat hover dan Public Chat), dan Pengaturan Akun (foto profil, deskripsi, ubah profil, ganti password, serta hapus akun). Semua dropdown memakai komponen dropdown kustom beranimasi.
- **Public Chat** — tersedia di halaman Ranking untuk siswa dan guru. Riwayat chat otomatis dihapus setiap 30 hari. Siswa harus menyelesaikan materi Intro terlebih dahulu agar bisa ikut chat. Pesan dari akun yang dihapus tetap tersimpan dengan nama "Deleted Account".
- Progres (checklist, jawaban kuis, catatan, rubrik) tersimpan otomatis ke Google Sheets.

Langkah menyiapkan spreadsheet dan menghubungkannya ke `index.html` ada di [INSTRUCTIONS.md](./INSTRUCTIONS.md).

---

## Referensi

- [Code.org](https://code.org)
- [Scratch](https://scratch.mit.edu)
- [Scratch Editor](https://scratch.mit.edu/projects/editor/)

