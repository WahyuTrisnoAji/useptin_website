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
    title: "Saran / Penting + that + orang → kata kerja polos (Subjunctive)",
    body: "Setelah essential, crucial, imperative, important, suggest, recommend, insist, atau require yang diikuti 'that + subjek', kata kerjanya SELALU polos (V1 tanpa -s dan tanpa to), atau 'be + V3' untuk kalimat pasif.",
    example: "It is imperative that every student read... ✓  |  requested that the report be revised ✓"
  },
  {
    title: "Frasa Penyela & The number of vs A number of",
    body: "Tutup dulu frasa penyela di antara koma (along with, together with, as well as, in addition to) — fokus ke subjek intinya saja. Ingat juga: 'The number of' = tunggal (is/has), 'A number of' = jamak (are/have).",
    example: "The report, together with the documents, was submitted ✓  |  A number of factors influence... ✓"
  },
  {
    title: "Because vs Because of · Although vs Despite",
    body: "Ada kata kerja di belakangnya (kalimat lengkap)? Pakai because / although. Hanya benda atau V-ing tanpa kalimat utuh? Pakai because of / despite.",
    example: "Despite having insufficient time, they finished ✓  |  Although they had little time... ✓"
  },
  {
    title: "Inversion: Never / Only after / Hardly / So + sifat di awal → dibalik",
    body: "Jika kalimat dibuka kata pembatas/negatif (Only after, Not until, Hardly, No sooner, Rarely, So difficult...), kata bantu (did / had / have / was) pindah ke depan subjek. Setelah 'did', kata kerja wajib kembali ke V1 polos.",
    example: "Only after the test did the team identify... ✓  |  Hardly had it started when... ✓  |  So difficult was the question that... ✓"
  },
  {
    title: "Pertanyaan Tidak Langsung (Indirect Question) — JANGAN dibalik",
    body: "Saat kata tanya (where, why, what, whether) berada di tengah kalimat pernyataan, susunannya normal Subject + Verb — jangan dibalik seperti kalimat tanya langsung.",
    example: "She asked where the laboratory was ✓  (bukan 'where was the laboratory' ✗)"
  },
  {
    title: "Conditional Type 1–3, Wish, & Frasa Pembuka (Having + V3)",
    body: "Pasangan Conditional 3 selalu 'If + had + V3 → would have (+ been) + V3'. Untuk frasa pembuka (Having completed..., Walking into...), kata tepat setelah koma WAJIB pelaku yang masuk akal melakukan aksi itu.",
    example: "Having completed the observations, the students entered... ✓  (bukan 'the data were entered' ✗)"
  },
  {
    title: "Pola Khusus V-ing & Perbandingan (that vs those · many of which)",
    body: "Catat pola wajib V-ing: prevent + objek + from + V-ing, look forward to + V-ing, be used to + V-ing. Di perbandingan, 'that' menggantikan benda tunggal dan 'those' untuk jamak. Setelah 'of', pakai whom (orang) dan which (benda).",
    example: "more reliable than that employed earlier ✓  |  The samples, many of which were collected... ✓"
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

export const FORMULA_CHEATSHEET = [
  { topic: "Subject-Verb Agreement (SVA)", rule: "Subjek tunggal → V1+s / is / was / has; subjek jamak → V1 / are / were / have. Abaikan frasa penyela di antara koma (together with, along with, as well as)." },
  { topic: "The number of vs A number of", rule: "The number of + jamak → verb tunggal (has/is); A number of + jamak → verb jamak (have/are)." },
  { topic: "Neither ... nor / Either ... or", rule: "Kata kerja selalu mengikuti subjek yang paling dekat dengan kata kerja." },
  { topic: "One of the + jamak + who/that", rule: "Verb di dalam klausa 'who/that' jamak (ikut benda jamaknya), sedangkan verb utama kalimat tetap tunggal (ikut 'One')." },
  { topic: "Indirect Question (Noun Clause)", rule: "Kata tanya / whether di tengah kalimat → wajib Subject + Verb (jangan dibalik)." },
  { topic: "Adjective Clause & Koma", rule: "Orang subjek = who; orang objek = whom; kepemilikan = whose; benda = which. Setelah koma (,) dilarang pakai 'that'. Setelah 'many of' → whom (orang) / which (benda)." },
  { topic: "Although vs Despite · Because vs Because of", rule: "Although / Because + Subject + Verb; Despite / Because of + Noun atau V-ing." },
  { topic: "Parallelism (Setara)", rule: "Unsur yang disambung and, or, both...and, not only...but also wajib seragam bentuknya (misal V-ing semua)." },
  { topic: "Comparison & that / those", rule: "The + lebih..., the + lebih...; gunakan 'that' untuk menggantikan benda tunggal dan 'those' untuk benda jamak agar tidak diulang." },
  { topic: "Inversion (Pembalikan)", rule: "Only after / Not until / Rarely / Under no circumstances di awal → auxiliary + S + V1. Hardly had + S + V3 + when; No sooner had + S + V3 + than; So + Adj + be + S + that." },
  { topic: "Subjunctive (Aktif & Pasif)", rule: "Recommend / insist / require / essential / imperative + that + S + V1 polos (pasif: that + S + be + V3)." },
  { topic: "Conditional Type 1, 2, 3", rule: "T1: If + V1 → will V1; T2: If + V2/were → would V1; T3: If + had V3 → would have (+ been) V3. Bisa dibalik tanpa If: Had + S + V3..." },
  { topic: "Wish, As if, & Lest", rule: "Wish sekarang → past (were/V2); penyesalan lampau → had + V3. Lest ('supaya tidak') → diikuti V1 polos / be." },
  { topic: "Gerund (V-ing) Khusus", rule: "Setelah preposisi wajib V-ing: prevent + obj + from + V-ing, look forward to + V-ing, be used to + V-ing (beda dengan 'used to + V1' = dulu terbiasa)." },
  { topic: "Passive Voice", rule: "be (is/was/has been/had been) + V3; modal + be + V3; pasif gerund: being + V3." },
  { topic: "Participial Phrase (Dangling Modifier)", rule: "Frasa pembuka (V-ing / Having + V3 / V3) di awal kalimat wajib diikuti subjek pelaku yang cocok tepat setelah koma." }
];

export const ACADEMIC_TRANSITIONS = [
  { word: "however", meaning: "namun / akan tetapi" },
  { word: "therefore", meaning: "oleh karena itu" },
  { word: "consequently", meaning: "akibatnya" },
  { word: "although / even though", meaning: "meskipun (+ S + V)" },
  { word: "despite / in spite of", meaning: "meskipun (+ benda / V-ing)" },
  { word: "moreover / furthermore", meaning: "selain itu / lebih lanjut" },
  { word: "whereas / while", meaning: "sedangkan (kontras)" },
  { word: "in contrast", meaning: "sebaliknya" },
  { word: "nevertheless / nonetheless", meaning: "meskipun demikian" },
  { word: "for instance / for example", meaning: "misalnya" },
  { word: "in addition", meaning: "sebagai tambahan" },
  { word: "due to / because of", meaning: "karena (+ benda)" }
];
