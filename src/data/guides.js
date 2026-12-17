export const PDF_CORRECTIONS = [
  {
    file: "structure_usept.pdf",
    number: "No. 3",
    severity: "Kunci salah",
    question: "Neither Jane nor her brothers ___ a consent form for tomorrow's field trip.",
    pdfKey: "b. needs",
    correctKey: "a. need",
    reason: "Pada pola 'Neither A nor B', kata kerja ikut subjek terdekat ('her brothers' = jamak), jadi tidak pakai '-s'."
  },
  {
    file: "structure_usept.pdf",
    number: "No. 21",
    severity: "Typo cetak",
    question: "He gave ___",
    pdfKey: "b. the class a tough assignments",
    correctKey: "b. the class a tough assignment",
    reason: "Strukturnya sudah paling tepat, hanya kelebihan huruf '-s' di kata 'assignments' padahal di depannya ada 'a'."
  },
  {
    file: "structure, listening_usept.pdf",
    number: "No. 23",
    severity: "Kunci salah",
    question: "The necessary repairs will not be made ___ the contractor receives written approval.",
    pdfKey: "e. if",
    correctKey: "d. until (atau a. unless)",
    reason: "Artinya perbaikan tidak dilakukan SAMPAI persetujuan diterima. Memakai 'if' membalikkan logika kalimat."
  },
  {
    file: "structure, listening_usept.pdf",
    number: "No. 20",
    severity: "Kunci salah",
    question: "___ the official investigation revealing multiple safety violations, the final report failed to address accountability.",
    pdfKey: "e. After reviewing",
    correctKey: "Makna kontras: Despite ...",
    reason: "Investigasi menemukan pelanggaran, tapi laporan akhir tidak membahas tanggung jawab → hubungan kontras (meskipun)."
  },
  {
    file: "structure, listening_usept.pdf",
    number: "No. 28",
    severity: "Soal terpotong",
    question: "What concerned critics about the artist ___ controversial.",
    pdfKey: "c. refuse to explain what the artist did",
    correctKey: "Kalimat kehilangan kata kerja 'was'",
    reason: "Kalimat cetak aslinya rusak tanpa kata kerja penghubung utama. Jangan hafalkan bentuk ini."
  },
  {
    file: "structure, listening_usept.pdf",
    number: "No. 4",
    severity: "Typo cetak",
    question: "The project was delayed not only because of budget cuts but also ___ of poor planning.",
    pdfKey: "d. because of (dobel 'of')",
    correctKey: "not only because of ..., but also because of ...",
    reason: "Kata 'of' sudah tercetak di soal setelah garis kosong. Intinya pasangan bakunya adalah 'because of + frasa benda'."
  },
  {
    file: "structure, listening_usept.pdf",
    number: "No. 17 & 21",
    severity: "Posisi bergeser",
    question: "No. 17 (The manuscript...) & No. 21 (The families whose homes...)",
    pdfKey: "17: d. has accepted · 21: c. were devastated",
    correctKey: "Kunci benar jika posisi garis kosong diperbaiki",
    reason: "No. 17 seharusnya '...which no publisher so far ___, is considered...'. No. 21 seharusnya '...whose homes ___ by the earthquake received...'."
  },
  {
    file: "structure, listening_usept.pdf",
    number: "No. 35",
    severity: "Opsi kembar",
    question: "The research findings, ___ have been reviewed by multiple experts...",
    pdfKey: "Opsi b dan c sama-sama 'which'",
    correctKey: "Wajib 'which' (bukan 'that')",
    reason: "Hanya typo opsi kembar. Pegangan utamanya: setelah koma (,) untuk benda wajib pakai 'which'."
  }
];

export const QUICK_NOTES = [
  {
    title: "Aktif (ME-) vs Pasif (DI-)",
    body: "Setelah is / are / was / were, kata kerja tidak boleh bentuk polos. Jika artinya 'di-...' (sering ada kata 'by ...' = oleh), wajib pakai -ed atau bentuk ke-3.",
    example: "were explain ✗ → were explained ✓  |  was build ✗ → was built ✓"
  },
  {
    title: "Jangan curiga pada akhiran -s saat ada are / were",
    body: "Kata benda jamak (-s) memang pasangan yang benar untuk are, were, dan have.",
    example: "The exam results are announced ✓  |  The new rules were explained ✓"
  },
  {
    title: "Saran / Penting + that + orang → kata kerja polos",
    body: "Setelah essential, crucial, important, suggest, atau recommend yang diikuti 'that + orang', kata kerjanya selalu polos (tanpa -s dan tanpa to).",
    example: "It is crucial that every student submit... ✓"
  },
  {
    title: "Because vs Because of · Although vs Despite",
    body: "Ada kata kerja di belakangnya (kalimat lengkap)? Pakai because / although. Hanya benda tanpa kata kerja? Pakai because of / despite.",
    example: "because of the heavy fog ✓  |  because the fog was heavy ✓"
  },
  {
    title: "Never / Rarely di awal kalimat → dibalik",
    body: "Jika kata pertama kalimat adalah Never, Rarely, atau Seldom, kata bantu (have / did / do) pindah ke depan orangnya.",
    example: "Rarely have scientists witnessed... ✓"
  },
  {
    title: "Koma + which · whose + benda · one of the + jamak",
    body: "Setelah koma pakai which (bukan that). Arti 'yang ...-nya' pakai whose + benda. Setelah 'one of the' kata bendanya wajib jamak (-s).",
    example: "Palembang, which... ✓  |  whose project... ✓  |  one of the largest cities ✓"
  },
  {
    title: "Pegangan cepat Listening",
    body: "Waspada idiom (put off = tunda, under the weather = kurang sehat, rain check = lain kali, couldn't agree more = sangat setuju). Di dialog panjang, baca opsi dulu lalu cocokkan subjek soal agar tidak tertipu kalimat sebelah.",
    example: "Platform 6 instead of Platform 3 → jawabannya 6  |  complimentary = gratis"
  },
  {
    title: "Pegangan cepat Reading",
    body: "Ide utama: cek kalimat pertama tiap paragraf. Rujukan kata (it/them/its): cari benda terdekat di kalimat yang sama/sebelumnya. Soal EXCEPT: coret 3 hal yang tertulis di teks.",
    example: "complimentary (I) = gratis  ≠  complementary (E) = pelengkap"
  }
];

export const ECFSAW_UNITS = [
  {
    group: "Unit 1–5 · Percakapan Dasar",
    topics: "Perkenalan, keluarga, arah lokasi (Do you know where it is?), janji temu, memesan makanan",
    useptLink: "Listening Part A dan pola pertanyaan tidak langsung (where she lives)"
  },
  {
    group: "Unit 6–10 · Situasi Harian & Kampus",
    topics: "Deskripsi kota, kesehatan (I don't feel very well), minta bantuan, wisata, ajakan & menolak halus",
    useptLink: "Listening Part A & B: keluhan, saran, idiom keseharian"
  },
  {
    group: "Unit 11–14 · Komunikasi Formal",
    topics: "Meminjam barang, telepon (I'll put you through), presentasi & tanya jawab, opini setuju/tidak setuju",
    useptLink: "Listening Part A & B: percakapan kantor/kampus dan ekspresi persetujuan"
  },
  {
    group: "Unit 15–17 · Struktur Paragraf",
    topics: "Preparing to Write, Paragraph Structure (kalimat utama & pendukung), Descriptive Paragraph",
    useptLink: "Reading: menemukan Main Idea dan Stated Detail lebih cepat"
  },
  {
    group: "Unit 18–21 · Teks Akademik Lanjutan",
    topics: "Process Paragraph, Comparison & Contrast, Problem & Solution, Opinion Essays",
    useptLink: "Reading (Inference, Organization) & Structure (kata penghubung: however, nevertheless, therefore)"
  }
];
