# Belajar USEPT — Full-Stack Web App (React + Express + SQLite)

Aplikasi web persiapan **USEPT / SULIET Universitas Sriwijaya** bergaya ramah, hangat, dan bebas jargon teknis — didukung **Backend REST API (Express + SQLite)** berisi **ribuan soal berstandar tes universitas (CEFR B2–C1)**.

## Arsitektur Full-Stack

```text
usept-prep-web/
├── database/
│   ├── schema.sql              # Skema SQLite3 (questions, passages, audio_tracks, dictionary, sources)
│   └── usept_corpus.db         # Database korpus soal standar tes universitas
├── data-pipeline/
│   ├── build_corpus.py         # ETL Python via Hugging Face Parquet (RACE-C, RACE-H, MuTual, SciQ, CLOTH, JFLEG, CoEdIT)
│   ├── academic_dict.py        # Kamus akademik Inggris → Indonesia
│   └── verify_corpus.py        # Pemeriksaan integritas & spot-check kualitas soal
├── server/
│   ├── db.js                   # Loader SQLite (sql.js) & log percobaan latihan
│   └── index.js                # Express REST API (/api/meta, /api/quiz, /api/dictionary, /api/questions/by-ids, /api/attempts)
└── src/                        # Frontend React 19 + Vite 6 + Tailwind CSS v4
```

## Fitur Utama

- **Backend Dinamis & Ringan:** Browser tidak mengunduh ribuan soal sekaligus — setiap sesi latihan meminta 5–40 soal acak terbaru langsung dari `database/usept_corpus.db` via `/api/quiz` (menghindari soal yang sudah pernah dikerjakan).
- **Standar Tes Universitas + Pilihan Level:** Pilih **Semua level**, **Standar (400+)**, atau **Menantang (500+)** di halaman utama.
- **Target Skor Fleksibel (330–650):** Ubah target lewat tombol `Target` di kanan atas — otomatis menghitung perkiraan jumlah jawaban benar per bagian + 3 strategi komposisi.
- **Mode Belajar vs Mode Ujian:** Langsung bahas per soal (dengan skrip percakapan bergaya chat & klik kata untuk arti) atau ujian pakai waktu (termasuk **Mini-Tryout 15 Soal** & **Simulasi Penuh 40 Soal**).
- **Reading Split-Screen, Buku Kosakata + Kartu Hafalan, Catatan Belajar siap cetak, & Panduan (Tips Cepat + Koreksi Kunci PDF).**

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Perintah `npm run dev` otomatis menyalakan:
- **Backend API:** `http://127.0.0.1:4000`
- **Frontend Web:** `http://127.0.0.1:5173` (buka alamat ini di browser)

## Build & Jalankan Mode Produksi (Satu Port — Siap Deploy ke Railway / Render / VPS)

```bash
npm run build
npm start
```

## Memperbarui Database Soal

```bash
npm run corpus:build
npm run corpus:verify
```
