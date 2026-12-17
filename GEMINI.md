# GEMINI.md — Konteks Project Belajar USEPT (Full-Stack v3)

## 1. Tujuan & Standar Produk
Aplikasi web belajar mandiri **USEPT / SULIET Universitas Sriwijaya** yang ramah untuk mahasiswa umum (bukan anak IT) dan siap dibagikan ke teman-teman kampus.
- **Arsitektur:** Full-stack **React 19 + Vite 6 + Tailwind CSS v4** + **Express REST API** + **SQLite (`database/usept_corpus.db`)**.
- **Standar Soal:** Level tes universitas (CEFR B2–C1), ribuan soal bervariasi dengan label tingkat kesulitan (`standard` vs `hard`), tanpa cerita ringan/anak-anak.

## 2. Prinsip UI/UX (Wajib Dijaga)
- **Ramah mahasiswa umum (NOL jargon IT di layar belajar):** Jangan pernah menampilkan kata *"korpus"*, nama dataset (*CLOTH, JFLEG, CoEdIT, RACE-C, MuTual, SciQ*), atau path database pada halaman latihan. Kredit sumber hanya tampil sopan di **Panduan → Modul & Sumber**.
- **Tenang & fokus (*Hick's Law* + *Progressive Disclosure*):** Top bar lega, latar krem kertas (`#FAFAF7`), aksen teal hangat (`#0F766E`), 1 tombol mulai utama, jendela modal khusus untuk mengatur Target Skor fleksibel (`330–650`), dan catatan pribadi yang terlipat sampai diklik.
- **2 Mode jelas:** Langsung bahas per soal vs Ujian pakai waktu, Reading *split-screen* kiri–kanan, klik kata bergaris titik untuk lihat arti & simpan, transkrip Listening bergaya balon percakapan.
- **Bahasa penjelasan tanpa jargon grammar rumit:** Penjelasan singkat, lugas, dan membumi dalam bahasa Indonesia sehari-hari.
