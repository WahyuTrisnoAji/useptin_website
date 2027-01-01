"""
Ingests 20 verified 5-option (A-E) Advanced Structure questions covering high-yield USEPT grammar:
SVA with intervening phrases, Inversion, Mandative Subjunctive (active & passive), A number of,
Prevent+from+passive gerund, Comparison pronouns (that/those), Neither...nor, Indirect questions,
Many of which, Conditional Type 3 passive, Parallelism, Despite+gerund, One of the + plural who,
Participial phrases / dangling modifiers, and Past Perfect Continuous.

Every question ships with pre-filled, 100% bespoke non-template `ai_explain_json`
(natural Indonesian translation, 3-4 vocab pairs, specific keyInsight, per-option optionTraps,
and warm casualNote ready to copy into a notebook).
Idempotent: safe to re-run without creating duplicates.
"""

import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "database" / "usept_corpus.db"
SOURCE_ID = "adv_structure_5opt"

SOURCE_META = (
    SOURCE_ID,
    "Latihan Mandiri Advanced Structure (5 Opsi A–E)",
    "local/adv-structure-5opt-curated",
    "https://github.com/WahyuTrisnoAji/useptin_website",
    "Educational / Curated",
    "20 soal Advanced Structure 5 opsi (A–E) mencakup SVA, Subjunctive, Inversion, Conditional, Indirect Question, & Participial Phrase",
    20,
)

EXTRA_DICT = [
    ("imperative", "sangat penting / wajib dilakukan", "Akademik"),
    ("protocol", "protokol / prosedur baku", "Akademik"),
    ("questionnaire", "kuesioner / angket", "Akademik"),
    ("insufficient", "tidak mencukupi / kurang", "Akademik"),
    ("inspection", "pemeriksaan / inspeksi", "Akademik"),
    ("spreadsheet", "lembar kerja tabel data", "Akademik"),
    ("veterinarian", "dokter hewan", "Sains"),
    ("measurement", "pengukuran", "Sains"),
    ("variation", "variasi / keragaman", "Akademik"),
    ("intake", "asupan / jumlah yang masuk", "Sains"),
    ("applicant", "pelamar / pendaftar", "Umum"),
    ("scholarship", "beasiswa", "Pendidikan"),
    ("supporting", "pendukung", "Umum"),
    ("emphasize", "menekankan / menggarisbawahi", "Akademik"),
    ("revise", "merevisi / memperbaiki", "Akademik"),
    ("avoid", "menghindari", "Umum"),
]

QUESTIONS = [
    {
        "id": "Q_ADV_S01",
        "pattern_tag": "Kesesuaian Kata Kerja (together with)",
        "prompt": "The report, together with the supporting documents, _____ submitted to the dean yesterday.",
        "options": {"A": "were", "B": "was", "C": "have been", "D": "are", "E": "being"},
        "answer": "B",
        "translation": "Laporan itu, beserta dokumen pendukungnya, diserahkan kepada dekan kemarin.",
        "quick_note": "Subjek utamanya tunggal ('The report'); frasa penyela 'together with the supporting documents' tidak mengubah subjek. Karena ada 'yesterday' (lampau) dan makna pasif (diserahkan), pakai 'was'.",
        "ai_explain": {
            "translation": "Laporan itu, beserta dokumen pendukungnya, diserahkan kepada dekan kemarin.",
            "vocab": [
                {"word": "together with", "meaning": "bersama dengan / beserta"},
                {"word": "supporting documents", "meaning": "dokumen pendukung"},
                {"word": "submitted", "meaning": "diserahkan / diajukan"},
                {"word": "dean", "meaning": "dekan"}
            ],
            "keyInsight": "Tutup sementara frasa penyela di antara koma (`together with the supporting documents`) — tersisa subjek tunggal `The report`. Karena ada penanda lampau `yesterday` dan pasif `submitted` (V3), kata bantu yang pas adalah `was`.",
            "optionTraps": {
                "A": "`were` untuk subjek jamak — jangan terkecoh oleh kata `documents` yang ada di dalam frasa penyela koma.",
                "C": "`have been` untuk subjek jamak dan bentuk present perfect, tidak cocok dengan penanda lampau spesifik `yesterday`.",
                "D": "`are` untuk subjek jamak dan waktu sekarang (present), padahal ada `yesterday`.",
                "E": "`being` (V-ing) tidak bisa berdiri sendiri sebagai kata kerja utama tanpa `is/was`."
            },
            "casualNote": "Trik wajib di USEPT: kalau lihat koma + `together with` / `along with` / `as well as`, **tutup aja bagian di antara komanya**! Fokus ke subjek paling depan (`The report` = 1) + waktu `yesterday` → langsung ketemu `was`."
        },
    },
    {
        "id": "Q_ADV_S02",
        "pattern_tag": "Inversion (Only after)",
        "prompt": "Only after the final measurements _____ the source of the error.",
        "options": {
            "A": "the researchers identified",
            "B": "did the researchers identify",
            "C": "the researchers had identify",
            "D": "have the researchers identified",
            "E": "the researchers did identified"
        },
        "answer": "B",
        "translation": "Baru setelah pengukuran akhir para peneliti berhasil mengidentifikasi sumber kesalahannya.",
        "quick_note": "'Only after...' di awal kalimat memicu inversion (pembalikan urutan): kata bantu 'did' maju ke depan subjek lalu diikuti V1 polos 'identify'.",
        "ai_explain": {
            "translation": "Baru setelah pengukuran akhir para peneliti berhasil mengidentifikasi sumber kesalahannya.",
            "vocab": [
                {"word": "only after", "meaning": "baru setelah"},
                {"word": "measurements", "meaning": "pengukuran"},
                {"word": "source", "meaning": "sumber"},
                {"word": "identify", "meaning": "mengidentifikasi / mengenali"}
            ],
            "keyInsight": "Frasa pembatas `Only after...` yang ditaruh di awal kalimat memicu **inversion** (kata bantu pindah ke depan subjek): polanya `did + Subject + V1 polos` → `did the researchers identify`.",
            "optionTraps": {
                "A": "Susunannya masih biasa (`the researchers identified`), belum dibalik padahal kalimat dibuka `Only after`.",
                "C": "Selain belum dibalik, setelah `had` wajib V3 (`identified`), bukan V1 `identify`.",
                "D": "Present perfect (`have ... identified`) kurang pas dengan urutan kejadian selesai setelah pengukuran tertentu, dan di pola naratif past tense USEPT bentuk standarnya `did + S + V1`.",
                "E": "Selain belum dibalik, setelah `did` kata kerja wajib kembali polos (`identify`), bukan `identified`."
            },
            "casualNote": "Kalau awal kalimat dibuka `Only after`, `Not until`, atau `Rarely`, **urutannya dibalik kayak kalimat tanya** (`did + orang + V1 polos`). Dan ingat: begitu sudah ada `did`, verb-nya nggak boleh pakai `-ed` lagi (`identify`, bukan `identified`)."
        },
    },
    {
        "id": "Q_ADV_S03",
        "pattern_tag": "Subjunctive (imperative that)",
        "prompt": "It is imperative that each participant _____ the safety instructions before entering the laboratory.",
        "options": {"A": "reads", "B": "read", "C": "reading", "D": "has read", "E": "to read"},
        "answer": "B",
        "translation": "Sangat penting bagi setiap peserta untuk membaca petunjuk keselamatan sebelum memasuki laboratorium.",
        "quick_note": "'It is imperative that' memicu mandative subjunctive: setelah 'that + subjek', kata kerja selalu bentuk dasar polos (V1) 'read' meski subjeknya tunggal ('each participant').",
        "ai_explain": {
            "translation": "Sangat penting bagi setiap peserta untuk membaca petunjuk keselamatan sebelum memasuki laboratorium.",
            "vocab": [
                {"word": "imperative", "meaning": "sangat penting / wajib"},
                {"word": "participant", "meaning": "peserta"},
                {"word": "safety instructions", "meaning": "petunjuk keselamatan"},
                {"word": "laboratory", "meaning": "laboratorium"}
            ],
            "keyInsight": "Kata sifat keharusan `imperative` diikuti `that + each participant` memicu pola **Subjunctive** — kata kerja setelahnya wajib bentuk dasar polos (V1 tanpa `-s`): `read`.",
            "optionTraps": {
                "A": "`reads` jebakan paling sering! Walau `each participant` tunggal, di pola subjunctive `-s` wajib dibuang.",
                "C": "`reading` (V-ing) tidak bisa jadi kata kerja utama tanpa kata bantu `is/was`.",
                "D": "`has read` adalah present perfect, menyalahi aturan subjunctive yang wajib V1 polos.",
                "E": "`to read` salah karena setelah `that + subjek`, tidak boleh memakai `to`."
            },
            "casualNote": "Hafalin pemicu wajib ini: kalau ada `imperative`, `essential`, `important`, `crucial` + `that` + **orang**, kata kerjanya **selalu V1 polos tanpa -s dan tanpa to** (`read`, bukan `reads` dan bukan `to read`)."
        },
    },
    {
        "id": "Q_ADV_S04",
        "pattern_tag": "Kesesuaian Kata Kerja (A number of)",
        "prompt": "A number of factors _____ the variation in feed intake among the experimental groups.",
        "options": {"A": "influences", "B": "has influenced", "C": "influence", "D": "is influencing", "E": "was influenced"},
        "answer": "C",
        "translation": "Sejumlah faktor memengaruhi variasi asupan pakan di antara kelompok-kelompok percobaan.",
        "quick_note": "'A number of + benda jamak' berarti 'sejumlah / banyak' sehingga dianggap jamak → pakai kata kerja tanpa -s: 'influence' (beda dengan 'The number of' yang tunggal).",
        "ai_explain": {
            "translation": "Sejumlah faktor memengaruhi variasi asupan pakan di antara kelompok-kelompok percobaan.",
            "vocab": [
                {"word": "a number of", "meaning": "sejumlah / beberapa"},
                {"word": "variation", "meaning": "variasi / perbedaan"},
                {"word": "intake", "meaning": "asupan"},
                {"word": "experimental groups", "meaning": "kelompok percobaan"}
            ],
            "keyInsight": "Frasa `A number of factors` berarti 'banyak/sejumlah faktor' (jamak) dan aktif melakukan aksi memengaruhi, jadi butuh Verb (kata kerja) jamak polos tanpa `-s`: `influence`.",
            "optionTraps": {
                "A": "`influences` pakai `-s` untuk subjek tunggal — itu hanya cocok kalau depannya `The number of`.",
                "B": "`has influenced` memakai `has` (tunggal), padahal `A number of factors` itu jamak.",
                "D": "`is influencing` memakai `is` (tunggal), tidak cocok dengan subjek jamak.",
                "E": "`was influenced` selain tunggal (`was`), maknanya juga pasif ('dipengaruhi'), terbalik dari maksud kalimat."
            },
            "casualNote": "Jangan ketukar pasangan favorit USEPT ini: **`A number of`** = sejumlah/banyak → verb **jamak** (`influence` tanpa -s). **`The number of`** = jumlahnya → verb **tunggal** (`influences` pakai -s)."
        },
    },
    {
        "id": "Q_ADV_S05",
        "pattern_tag": "Kata Depan & Gerund (prevent ... from)",
        "prompt": "The technician prevented the samples from _____ during transportation.",
        "options": {"A": "damage", "B": "damaged", "C": "to damage", "D": "being damaged", "E": "be damaged"},
        "answer": "D",
        "translation": "Teknisi itu mencegah sampel-sampel tersebut rusak selama pengangkutan.",
        "quick_note": "Setelah kata depan 'from' wajib memakai V-ing (gerund). Karena sampel 'dirusak / mengalami kerusakan' (pasif), bentuk gerund pasifnya adalah 'being damaged'.",
        "ai_explain": {
            "translation": "Teknisi itu mencegah sampel-sampel tersebut rusak selama pengangkutan.",
            "vocab": [
                {"word": "technician", "meaning": "teknisi"},
                {"word": "prevent ... from", "meaning": "mencegah ... agar tidak"},
                {"word": "samples", "meaning": "sampel / contoh uji"},
                {"word": "transportation", "meaning": "pengangkutan / transportasi"}
            ],
            "keyInsight": "Pola bakunya adalah `prevent + objek + from + V-ing`. Karena `the samples` adalah benda mati yang dikenai kerusakan (**pasif**), kita butuh bentuk gerund pasif (`being + V3`) → `being damaged`.",
            "optionTraps": {
                "A": "`damage` adalah V1 polos — setelah preposisi `from` tidak boleh diikuti V1 polos.",
                "B": "`damaged` (V3 langsung) kehilangan bentuk `-ing` yang wajib muncul setelah `from`.",
                "C": "`to damage` salah karena preposisi `from` tidak boleh langsung diikuti `to + V1`.",
                "E": "`be damaged` bentuk pasif polos, belum diubah ke `-ing` (`being`) setelah `from`."
            },
            "casualNote": "Catat sepaket polanya: **`prevent + benda + from + V-ing`**. Kalau bendanya dikenai aksi (pasif, 'rusak/dirusak'), tinggal ubah jadi **`from being + V3`** (`from being damaged`)."
        },
    },
    {
        "id": "Q_ADV_S06",
        "pattern_tag": "Perbandingan (that vs those)",
        "prompt": "The method used in this study is more reliable than _____ employed in the previous experiment.",
        "options": {"A": "those", "B": "them", "C": "that", "D": "which", "E": "it"},
        "answer": "C",
        "translation": "Metode yang digunakan dalam penelitian ini lebih andal daripada metode yang digunakan pada percobaan sebelumnya.",
        "quick_note": "Dalam perbandingan, gunakan 'that' untuk menggantikan kata benda tunggal ('the method') agar tidak diulang, sedangkan 'those' untuk benda jamak.",
        "ai_explain": {
            "translation": "Metode yang digunakan dalam penelitian ini lebih andal daripada metode yang digunakan pada percobaan sebelumnya.",
            "vocab": [
                {"word": "reliable", "meaning": "andal / dapat dipercaya"},
                {"word": "employed", "meaning": "digunakan / diterapkan"},
                {"word": "previous", "meaning": "sebelumnya"},
                {"word": "experiment", "meaning": "percobaan / eksperimen"}
            ],
            "keyInsight": "Yang dibandingkan di sini adalah `The method` (kata benda tunggal). Untuk menghindari pengulangan kata `the method` setelah `than`, bahasa Inggris akademik memakai kata ganti penunjuk tunggal `that` (`than that employed...`).",
            "optionTraps": {
                "A": "`those` hanya untuk menggantikan benda jamak (misalnya `the methods`), sedangkan di sini tunggal (`the method`).",
                "B": "`them` adalah kata ganti objek jamak, tidak dipakai untuk merujuk ulang benda perbandingan sebelum `employed`.",
                "D": "`which` adalah penghubung klausa, tidak bisa berdiri sendiri menggantikan benda setelah `than`.",
                "E": "`it` tidak dapat diikuti frasa penjelas langsung seperti `employed in...` — dalam perbandingan baku wajib `that`."
            },
            "casualNote": "Trik cepat perbandingan: kalau setelah `than` ada penjelas (`employed in...`, `of sample B`), cek bendanya di depan — **tunggal pakai `that`**, **jamak pakai `those`** (bukan `it` dan bukan `them`)."
        },
    },
    {
        "id": "Q_ADV_S07",
        "pattern_tag": "Inversion (Hardly ... when)",
        "prompt": "Hardly _____ when the fire alarm began to ring.",
        "options": {
            "A": "the experiment had started",
            "B": "had the experiment started",
            "C": "did the experiment started",
            "D": "the experiment started",
            "E": "has the experiment started"
        },
        "answer": "B",
        "translation": "Percobaan itu baru saja dimulai ketika alarm kebakaran mulai berbunyi.",
        "quick_note": "Pasangan baku 'Hardly ... when' di awal kalimat selalu memicu inversion past perfect: 'Hardly + had + Subject + V3 + when'.",
        "ai_explain": {
            "translation": "Percobaan itu baru saja dimulai ketika alarm kebakaran mulai berbunyi.",
            "vocab": [
                {"word": "hardly ... when", "meaning": "baru saja ... ketika"},
                {"word": "fire alarm", "meaning": "alarm kebakaran"},
                {"word": "began to ring", "meaning": "mulai berbunyi"}
            ],
            "keyInsight": "Pola `Hardly` di awal kalimat berpasangan dengan `when` dan wajib memakai **inversion past perfect**: `Hardly + had + Subject + V3` → `Hardly had the experiment started`.",
            "optionTraps": {
                "A": "Urutannya belum dibalik (`the experiment had started`), padahal `Hardly` di awal wajib membalik `had` ke depan.",
                "C": "Setelah `did` tidak boleh V2/V3 `started` — seharusnya `start`, lagi pula pasangan klasiknya `had + S + V3`.",
                "D": "Tidak ada inversion sama sekali dan belum memakai bentuk past perfect.",
                "E": "`has` adalah present perfect, tidak selaras dengan waktu lampau `began to ring`."
            },
            "casualNote": "Catat 2 pasangan sakti ini barengan: **`Hardly had + S + V3 ... when`** dan **`No sooner had + S + V3 ... than`**. Keduanya selalu pakai `had` di depan subjek!"
        },
    },
    {
        "id": "Q_ADV_S08",
        "pattern_tag": "Kesesuaian Kata Kerja (Neither ... nor)",
        "prompt": "Neither the laboratory manager nor the assistants _____ available during the inspection.",
        "options": {"A": "was", "B": "is", "C": "has been", "D": "were", "E": "be"},
        "answer": "D",
        "translation": "Baik manajer laboratorium maupun para asistennya tidak tersedia selama inspeksi berlangsung.",
        "quick_note": "Pada pola 'Neither A nor B', kata kerja selalu mengikuti subjek yang paling dekat dengan garis kosong ('the assistants' = jamak) → pakai 'were'.",
        "ai_explain": {
            "translation": "Baik manajer laboratorium maupun para asistennya tidak tersedia selama inspeksi berlangsung.",
            "vocab": [
                {"word": "neither ... nor", "meaning": "baik ... maupun ... tidak"},
                {"word": "assistants", "meaning": "para asisten"},
                {"word": "available", "meaning": "tersedia / ada"},
                {"word": "inspection", "meaning": "pemeriksaan / inspeksi"}
            ],
            "keyInsight": "Aturan `Neither ... nor` mengikuti subjek yang **paling dekat** dengan kata kerja. Karena tepat sebelum titik-titik adalah `the assistants` (jamak), satu-satunya to be jamak di pilihan adalah `were`.",
            "optionTraps": {
                "A": "`was` hanya untuk subjek tunggal — salah karena yang terdekat adalah `the assistants` (jamak).",
                "B": "`is` adalah to be tunggal, tidak cocok dengan `the assistants`.",
                "C": "`has been` memakai `has` (tunggal), seharusnya `have been` jika ingin jamak.",
                "E": "`be` polos tidak bisa menjadi kata kerja utama tanpa modal (`will/can/must`)."
            },
            "casualNote": "Simpel banget buat `Neither ... nor` dan `Either ... or`: **lihat saja kata benda setelah `nor`/`or`** yang paling nempel sama titik-titik! Karena `assistants` jamak, langsung sikat `were`."
        },
    },
    {
        "id": "Q_ADV_S09",
        "pattern_tag": "Subjunctive Pasif (requested that ... be V3)",
        "prompt": "The committee requested that the revised protocol _____ before the next trial.",
        "options": {"A": "is approved", "B": "was approved", "C": "be approved", "D": "has approved", "E": "approving"},
        "answer": "C",
        "translation": "Komite meminta agar protokol yang telah direvisi tersebut disetujui sebelum uji coba berikutnya.",
        "quick_note": "Kata pemicu 'requested that' membutuhkan bentuk subjunctive. Karena protokol 'disetujui' (pasif), subjunctive pasifnya wajib 'be + V3' → 'be approved'.",
        "ai_explain": {
            "translation": "Komite meminta agar protokol yang telah direvisi tersebut disetujui sebelum uji coba berikutnya.",
            "vocab": [
                {"word": "committee", "meaning": "komite / panitia"},
                {"word": "requested", "meaning": "meminta"},
                {"word": "revised protocol", "meaning": "protokol yang telah direvisi"},
                {"word": "trial", "meaning": "uji coba"}
            ],
            "keyInsight": "Kata kerja permintaan `requested` + `that` memicu **Subjunctive**. Karena subjeknya benda mati (`the revised protocol`) yang dikenai aksi 'disetujui' (pasif), bentuk bakunya adalah `be + V3` → `be approved`.",
            "optionTraps": {
                "A": "`is approved` memakai `is` — di pola subjunctive, `is/are/was/were` wajib kembali ke `be` polos.",
                "B": "`was approved` jebakan tense lampau (terpengaruh `requested`), padahal subjunctive selalu polos `be`.",
                "D": "`has approved` bermakna aktif ('telah menyetujui'), padahal protokolnya yang disetujui.",
                "E": "`approving` (V-ing aktif) tidak bisa jadi kata kerja utama setelah `that + subjek`."
            },
            "casualNote": "Kalau ada `requested / suggested / demanded + that` dan bendanya pasif (di-...), jangan pakai `is` atau `was` ya — **selalu pakai `be + V3`** (`be approved`, `be revised`, `be calibrated`)."
        },
    },
    {
        "id": "Q_ADV_S10",
        "pattern_tag": "Indirect Question (Noun Clause)",
        "prompt": "The researcher asked the participants whether the questionnaire _____ completed.",
        "options": {"A": "has been", "B": "had been", "C": "was it", "D": "did", "E": "is being"},
        "answer": "B",
        "translation": "Peneliti menanyakan kepada para peserta apakah kuesioner tersebut sudah selesai diisi.",
        "quick_note": "Pada indirect question ('asked ... whether'), susunannya normal Subject + Verb (jangan dibalik). Karena induk kalimatnya lampau ('asked'), tenses-nya mundur ke past perfect passive: 'had been'.",
        "ai_explain": {
            "translation": "Peneliti menanyakan kepada para peserta apakah kuesioner tersebut sudah selesai diisi.",
            "vocab": [
                {"word": "researcher", "meaning": "peneliti"},
                {"word": "whether", "meaning": "apakah"},
                {"word": "questionnaire", "meaning": "kuesioner / angket"},
                {"word": "completed", "meaning": "diselesaikan / selesai diisi"}
            ],
            "keyInsight": "Induk kalimatnya lampau (`asked`) dan ini adalah **indirect question** (`whether + the questionnaire + Verb`, tidak dibalik). Untuk menyatakan 'sudah selesai diisi' sebelum waktu bertanya di masa lalu, bentuk pasifnya `had been` (+ `completed`).",
            "optionTraps": {
                "A": "`has been` adalah present perfect — kurang selaras dengan kata kerja lampau `asked` di depannya.",
                "C": "`was it` selain membalik urutan seperti kalimat tanya, juga bikin subjek dobel (`the questionnaire` + `it`).",
                "D": "`did` tidak bisa diikuti bentuk pasif `completed` (V3).",
                "E": "`is being` adalah waktu sekarang (present continuous), tidak cocok dengan konteks lampau `asked`."
            },
            "casualNote": "Dua aturan sekaligus yang enak diingat: setelah `asked ... whether/where/why`, **urutannya normal Subject + Verb (jangan dibalik!)**, dan karena `asked` lampau, tenses di belakangnya ikut mundur jadi `had been`."
        },
    },
    {
        "id": "Q_ADV_S11",
        "pattern_tag": "Penghubung Penjelas (many of which)",
        "prompt": "The samples, many of _____ were collected from local farms, were analyzed twice.",
        "options": {"A": "who", "B": "which", "C": "whose", "D": "whom", "E": "that"},
        "answer": "B",
        "translation": "Sampel-sampel tersebut, yang banyak di antaranya dikumpulkan dari peternakan lokal, dianalisis dua kali.",
        "quick_note": "Setelah kata depan 'of' dalam klausa penjelas, gunakan 'which' untuk benda ('the samples') dan 'whom' untuk orang — bukan 'that' dan bukan 'who'.",
        "ai_explain": {
            "translation": "Sampel-sampel tersebut, yang banyak di antaranya dikumpulkan dari peternakan lokal, dianalisis dua kali.",
            "vocab": [
                {"word": "many of which", "meaning": "yang banyak di antaranya (benda)"},
                {"word": "collected", "meaning": "dikumpulkan"},
                {"word": "local farms", "meaning": "peternakan lokal"},
                {"word": "analyzed twice", "meaning": "dianalisis dua kali"}
            ],
            "keyInsight": "Frasa `many of _____` merujuk kembali pada benda (`The samples`) tepat setelah kata depan `of` dan berada di antara koma. Pasangan baku untuk benda setelah `of` adalah `which` → `many of which`.",
            "optionTraps": {
                "A": "`who` hanya untuk orang dan tidak boleh muncul langsung setelah preposisi `of`.",
                "C": "`whose` menyatakan kepemilikan dan harus langsung diikuti kata benda (mis. `whose results`).",
                "D": "`whom` khusus untuk orang (`many of whom`), sedangkan `samples` adalah benda.",
                "E": "`that` dilarang dipakai setelah preposisi (`of that`) maupun dalam klausa berkoma."
            },
            "casualNote": "Pasangan wajib setelah `many of / some of / most of`: **benda pakai `which` (`many of which`)**, **orang pakai `whom` (`many of whom`)**. Jangan pernah pilih `that` atau `who` di sini!"
        },
    },
    {
        "id": "Q_ADV_S12",
        "pattern_tag": "Conditional Type 3 (Pengandaian Lampau)",
        "prompt": "If the team had checked the instruments earlier, the measurement error _____.",
        "options": {
            "A": "will be avoided",
            "B": "would be avoided",
            "C": "would have been avoided",
            "D": "had been avoided",
            "E": "will have avoided"
        },
        "answer": "C",
        "translation": "Seandainya tim telah memeriksa instrumen lebih awal, kesalahan pengukuran itu pasti sudah bisa dihindari.",
        "quick_note": "Conditional Type 3 ('If + had + V3') selalu berpasangan dengan 'would have + V3'. Karena error 'dihindari' (pasif), jadinya 'would have been avoided'.",
        "ai_explain": {
            "translation": "Seandainya tim telah memeriksa instrumen lebih awal, kesalahan pengukuran itu pasti sudah bisa dihindari.",
            "vocab": [
                {"word": "instruments", "meaning": "instrumen / alat ukur"},
                {"word": "earlier", "meaning": "lebih awal"},
                {"word": "measurement error", "meaning": "kesalahan pengukuran"},
                {"word": "avoided", "meaning": "dihindari"}
            ],
            "keyInsight": "Klausa `If` memakai `had checked` (`had + V3` = Conditional Type 3 untuk masa lalu). Pasangan wajibnya di klausa utama adalah `would have + V3` — karena `the measurement error` bersifat pasif ('dihindari'), bentuknya `would have been avoided`.",
            "optionTraps": {
                "A": "`will be avoided` adalah pasangan Conditional Type 1 (`If + V1`), bukan `had + V3`.",
                "B": "`would be avoided` adalah pasangan Conditional Type 2 (`If + V2`), bukan `had + V3`.",
                "D": "`had been avoided` tidak memiliki modal `would have` yang wajib ada di klausa hasil pengandaian.",
                "E": "`will have avoided` selain salah modal (`will` bukan `would`), bentuknya juga aktif bukan pasif."
            },
            "casualNote": "Cek rumus pasangan Conditional 3: begitu di depan kelihatan **`If + had + V3`**, mata langsung cari **`would have + V3`** (atau **`would have been + V3`** kalau pasif)!"
        },
    },
    {
        "id": "Q_ADV_S13",
        "pattern_tag": "Struktur Setara (Parallelism)",
        "prompt": "The professor emphasized the importance of collecting, recording, and _____ data accurately.",
        "options": {"A": "analyze", "B": "analyzed", "C": "to analyze", "D": "analyzing", "E": "analysis"},
        "answer": "D",
        "translation": "Profesor itu menekankan pentingnya mengumpulkan, mencatat, dan menganalisis data secara akurat.",
        "quick_note": "Unsur yang dirangkai 'and' harus seragam (parallel): 'collecting' (V-ing), 'recording' (V-ing), maka unsur ketiga wajib V-ing juga → 'analyzing'.",
        "ai_explain": {
            "translation": "Profesor itu menekankan pentingnya mengumpulkan, mencatat, dan menganalisis data secara akurat.",
            "vocab": [
                {"word": "emphasized", "meaning": "menekankan"},
                {"word": "importance", "meaning": "pentingnya"},
                {"word": "recording", "meaning": "mencatat / merekam"},
                {"word": "accurately", "meaning": "secara akurat / teliti"}
            ],
            "keyInsight": "Setelah preposisi `of`, ada deretan 3 kegiatan sejajar yang disambung `and`: `collecting` (V-ing), `recording` (V-ing), maka yang ketiga wajib sama-sama V-ing (dan bisa langsung diikuti objek `data`) yaitu `analyzing`.",
            "optionTraps": {
                "A": "`analyze` (V1 polos) tidak sejajar dengan `collecting` dan `recording`.",
                "B": "`analyzed` (V2/V3) mematahkan kesetaraan bentuk `-ing`.",
                "C": "`to analyze` (to-infinitive) tidak seragam dengan dua gerund sebelumnya.",
                "E": "`analysis` adalah kata benda murni yang tidak bisa langsung membawa objek `data` tanpa `of` (`analysis of data`), dan tidak sejajar dengan `collecting, recording`."
            },
            "casualNote": "Kalau lihat daftar pakai koma dan `and`, intip saja ekor kata-kata di kirinya: `collecting, recording, and ...` — kiri `-ing` semua, kanan **wajib `-ing` juga** (`analyzing`)."
        },
    },
    {
        "id": "Q_ADV_S14",
        "pattern_tag": "Kesesuaian Kata Kerja (Frasa 'of')",
        "prompt": "The concentration of minerals in sample B _____ lower than that in sample A.",
        "options": {"A": "are", "B": "were", "C": "is", "D": "have", "E": "being"},
        "answer": "C",
        "translation": "Konsentrasi mineral pada sampel B lebih rendah daripada konsentrasi pada sampel A.",
        "quick_note": "Subjek intinya adalah kata benda di depan 'of', yaitu 'The concentration' (tunggal), bukan 'minerals' → pakai to be tunggal 'is'.",
        "ai_explain": {
            "translation": "Konsentrasi mineral pada sampel B lebih rendah daripada konsentrasi pada sampel A.",
            "vocab": [
                {"word": "concentration", "meaning": "konsentrasi / kadar"},
                {"word": "minerals", "meaning": "mineral"},
                {"word": "lower than", "meaning": "lebih rendah daripada"}
            ],
            "keyInsight": "Pada frasa benda `The concentration of minerals in sample B`, subjek intinya adalah kata sebelum `of` yaitu `The concentration` (tunggal), bukan `minerals`. Karena diikuti kata sifat `lower` dan fakta perbandingan, to be yang tepat adalah `is`.",
            "optionTraps": {
                "A": "`are` jebakan jamak kalau kamu terkecoh melihat kata `minerals`.",
                "B": "`were` juga untuk subjek jamak.",
                "D": "`have` selain jamak, juga tidak bisa langsung diikuti kata sifat `lower` tanpa `been`.",
                "E": "`being` tidak bisa berdiri sendiri sebagai kata kerja utama kalimat."
            },
            "casualNote": "Jebakan klasik USEPT: kalau subjeknya berbentuk `X of Y` (`The concentration of minerals`), **kata kerjanya selalu ikut X yang di depan `of`**, bukan Y yang jamak di belakangnya! Jadi `concentration` (1) → `is`."
        },
    },
    {
        "id": "Q_ADV_S15",
        "pattern_tag": "Inversion (So + Adjective)",
        "prompt": "So difficult _____ that several students requested additional explanation.",
        "options": {
            "A": "the question was",
            "B": "was the question",
            "C": "the question had",
            "D": "did the question",
            "E": "the question is"
        },
        "answer": "B",
        "translation": "Begitu sulitnya pertanyaan itu sehingga beberapa mahasiswa meminta penjelasan tambahan.",
        "quick_note": "Pola penekanan 'So + Adjective' di awal kalimat memicu inversion (to be pindah ke depan subjek): 'So difficult was the question that...'.",
        "ai_explain": {
            "translation": "Begitu sulitnya pertanyaan itu sehingga beberapa mahasiswa meminta penjelasan tambahan.",
            "vocab": [
                {"word": "so difficult ... that", "meaning": "begitu sulit ... sehingga"},
                {"word": "several", "meaning": "beberapa"},
                {"word": "additional explanation", "meaning": "penjelasan tambahan"}
            ],
            "keyInsight": "Ketika `So + Adjective` (`So difficult`) dipindahkan ke awal kalimat untuk penekanan, urutannya wajib mengalami **inversion** (`be + Subject`), dan selaras dengan `requested` (lampau) → `was the question`.",
            "optionTraps": {
                "A": "`the question was` belum dibalik — urutan normal hanya dipakai kalau kalimatnya `The question was so difficult that...`.",
                "C": "`the question had` selain belum dibalik, kata sifat `difficult` butuh to be (`was`), bukan `had`.",
                "D": "`did the question` tidak bisa menyambung kata sifat `difficult` tanpa kata kerja dasar.",
                "E": "`the question is` selain belum dibalik, juga present (tidak selaras dengan `requested`)."
            },
            "casualNote": "Catat pola elegan ini: **`So + kata sifat + was/is + Subjek + that ...`**. Jadi kalau kalimat dibuka `So difficult...`, langsung cari yang to be-nya di depan subjek (`was the question`)!"
        },
    },
    {
        "id": "Q_ADV_S16",
        "pattern_tag": "Kata Penghubung (Despite + V-ing)",
        "prompt": "Despite _____ insufficient time, the researchers completed the analysis.",
        "options": {"A": "they had", "B": "having", "C": "although", "D": "were having", "E": "to have"},
        "answer": "B",
        "translation": "Meskipun memiliki waktu yang tidak mencukupi, para peneliti tetap menyelesaikan analisis tersebut.",
        "quick_note": "'Despite' adalah kata depan (preposition), jadi wajib langsung diikuti benda atau V-ing (gerund), bukan kalimat lengkap 'they had' → pilih 'having'.",
        "ai_explain": {
            "translation": "Meskipun memiliki waktu yang tidak mencukupi, para peneliti tetap menyelesaikan analisis tersebut.",
            "vocab": [
                {"word": "despite", "meaning": "meskipun / terlepas dari"},
                {"word": "insufficient", "meaning": "tidak mencukupi / kurang"},
                {"word": "completed", "meaning": "menyelesaikan"},
                {"word": "analysis", "meaning": "analisis"}
            ],
            "keyInsight": "`Despite` adalah preposisi (kata depan), sehingga tidak boleh diikuti `Subject + Verb` melainkan wajib diikuti kata benda atau **gerund (V-ing)**: `Despite having insufficient time`.",
            "optionTraps": {
                "A": "`they had` adalah klausa lengkap (`S + V`) — itu hanya boleh setelah `Although`, bukan `Despite`.",
                "C": "`although` membuat dua kata 'meskipun' bertumpuk (`Despite although`).",
                "D": "`were having` adalah kata kerja ber-auxiliary yang tidak boleh langsung jatuh setelah `Despite`.",
                "E": "`to have` salah karena setelah preposisi `Despite` wajib `V-ing`, bukan `to + V1`."
            },
            "casualNote": "Ingat beda emasnya: **`Although` + Subjek + Verb**, sedangkan **`Despite` + benda atau `V-ing`**. Begitu lihat `Despite` di depan titik-titik, langsung coret `they had` dan ambil `having`!"
        },
    },
    {
        "id": "Q_ADV_S17",
        "pattern_tag": "Kesesuaian Kata Kerja (One of the + jamak + who)",
        "prompt": "One of the students who _____ the international seminar has received a scholarship.",
        "options": {"A": "attends", "B": "attend", "C": "attending", "D": "has attended", "E": "is attending"},
        "answer": "B",
        "translation": "Salah satu dari mahasiswa yang menghadiri seminar internasional itu telah menerima beasiswa.",
        "quick_note": "Dalam pola 'one of the + benda jamak + who', kata 'who' merujuk pada benda jamaknya ('students'), sehingga kata kerja setelah 'who' berbentuk jamak: 'attend' (sedangkan kata kerja utamanya tetap tunggal 'has received').",
        "ai_explain": {
            "translation": "Salah satu dari mahasiswa yang menghadiri seminar internasional itu telah menerima beasiswa.",
            "vocab": [
                {"word": "attend", "meaning": "menghadiri"},
                {"word": "international seminar", "meaning": "seminar internasional"},
                {"word": "received", "meaning": "menerima"},
                {"word": "scholarship", "meaning": "beasiswa"}
            ],
            "keyInsight": "Perhatikan yang diterangkan oleh `who` adalah `the students` (jamak, bukan `One`). Maka verb di dalam klausa `who` wajib jamak (`attend`), sementara verb utama kalimat di belakang tetap tunggal (`has received` untuk `One`).",
            "optionTraps": {
                "A": "`attends` adalah jebakan klasik — banyak orang mengira `who` merujuk ke `One`, padahal merujuk ke `the students`.",
                "C": "`attending` (V-ing) tidak bisa jadi kata kerja lengkap tanpa to be setelah `who`.",
                "D": "`has attended` memakai `has` (tunggal), seharusnya `have attended` kalau mau bentuk perfect.",
                "E": "`is attending` memakai `is` (tunggal), tidak cocok dengan `the students`."
            },
            "casualNote": "Jebakan level 500+ nih! Pada pola **`One of the [jamak] who ...`**, kata kerja tepat setelah `who` **ikut kata benda jamaknya** (`students` → `attend`), sedangkan kata kerja utama di ujung belakang baru ikut `One` (`has received`)."
        },
    },
    {
        "id": "Q_ADV_S18",
        "pattern_tag": "Subjunctive (requires that)",
        "prompt": "The university requires that every applicant _____ proof of English proficiency.",
        "options": {"A": "provides", "B": "provided", "C": "provide", "D": "providing", "E": "has provided"},
        "answer": "C",
        "translation": "Universitas mengharuskan setiap pelamar menyertakan bukti kemahiran bahasa Inggris.",
        "quick_note": "'requires that' adalah kata kerja pemicu mandative subjunctive, sehingga kata kerja setelah 'every applicant' wajib V1 polos tanpa -s: 'provide'.",
        "ai_explain": {
            "translation": "Universitas mengharuskan setiap pelamar menyertakan bukti kemahiran bahasa Inggris.",
            "vocab": [
                {"word": "requires", "meaning": "mengharuskan / mensyaratkan"},
                {"word": "applicant", "meaning": "pelamar / pendaftar"},
                {"word": "proof", "meaning": "bukti"},
                {"word": "proficiency", "meaning": "kemahiran / kemampuan"}
            ],
            "keyInsight": "Kata kerja keharusan `requires` + `that` + `every applicant` mengaktifkan aturan **Mandative Subjunctive**: walau `every applicant` tunggal, verb setelahnya wajib tetap V1 polos tanpa `-s` → `provide`.",
            "optionTraps": {
                "A": "`provides` pakai `-s` adalah jebakan SVA biasa — di subjunctive `-s` wajib dilepas.",
                "B": "`provided` (V2 lampau) salah karena subjunctive selalu memakai bentuk dasar polos.",
                "D": "`providing` (V-ing) tidak bisa menjadi kata kerja utama setelah subjek `every applicant`.",
                "E": "`has provided` adalah present perfect, bukan bentuk subjunctive polos."
            },
            "casualNote": "Sama persis kayak `recommend that` dan `suggest that`: begitu ada **`requires that` + orang**, langsung pilih **V1 polos tanpa -s** (`provide`, jangan tergoda `provides`!)."
        },
    },
    {
        "id": "Q_ADV_S19",
        "pattern_tag": "Participial Phrase (Dangling Modifier)",
        "prompt": "Having completed the field observations, _____ the data in a spreadsheet.",
        "options": {
            "A": "the data were entered by the students",
            "B": "the students entered",
            "C": "the spreadsheet was prepared",
            "D": "the observations were analyzed",
            "E": "the results were presented"
        },
        "answer": "B",
        "translation": "Setelah menyelesaikan observasi lapangan, para mahasiswa memasukkan data ke dalam lembar kerja tabel.",
        "quick_note": "Subjek tepat setelah koma harus pelaku yang melakukan 'Having completed the field observations' (yaitu 'the students'), dan kalimat masih berlanjut dengan '...the data in a spreadsheet', jadi pilih 'the students entered'.",
        "ai_explain": {
            "translation": "Setelah menyelesaikan observasi lapangan, para mahasiswa memasukkan data ke dalam lembar kerja tabel.",
            "vocab": [
                {"word": "having completed", "meaning": "setelah menyelesaikan"},
                {"word": "field observations", "meaning": "observasi / pengamatan lapangan"},
                {"word": "entered", "meaning": "memasukkan (data)"},
                {"word": "spreadsheet", "meaning": "lembar kerja tabel data"}
            ],
            "keyInsight": "Frasa pembuka `Having completed the field observations,` menuntut subjek tepat setelah koma adalah **pelaku yang menyelesaikan observasi** (`the students`), sekaligus butuh kata kerja transitif (`entered`) yang menyambung ke objek `the data` di belakangnya.",
            "optionTraps": {
                "A": "Selain membuat `the data` seolah-olah yang melakukan observasi (dangling modifier), kata `the data` juga jadi dobel dengan `the data` setelah titik-titik.",
                "C": "`the spreadsheet` tidak bisa menyelesaikan observasi lapangan, dan kalimatnya tabrakan dengan `the data in a spreadsheet`.",
                "D": "`the observations` adalah benda mati, tidak bisa menjadi pelaku `completed`, dan tidak nyambung ke `the data`.",
                "E": "`the results` juga bukan pelaku observasi dan menabrak sisa kalimat `the data in a spreadsheet`."
            },
            "casualNote": "Trik jitu soal `Having + V3, ...`: tanya ke diri sendiri **'siapa yang ngelakuin aksi di depan koma?'** Yang nyelesaiin observasi itu **orang (`the students`)**, bukan data atau tabel — langsung ketemu B!"
        },
    },
    {
        "id": "Q_ADV_S20",
        "pattern_tag": "Bentuk Kata Kerja (Past Perfect Continuous)",
        "prompt": "By the time the veterinarian arrived, the farmer _____ the animal for more than an hour.",
        "options": {
            "A": "examines",
            "B": "has examined",
            "C": "had been examining",
            "D": "was examined",
            "E": "will examine"
        },
        "answer": "C",
        "translation": "Ketika dokter hewan itu tiba, peternak tersebut sudah sedang memeriksa hewan itu selama lebih dari satu jam.",
        "quick_note": "Kombinasi 'By the time + V2 (arrived)' dan durasi 'for more than an hour' menunjukkan aksi yang sudah berlangsung terus sebelum titik waktu lampau → Past Perfect Continuous ('had been examining').",
        "ai_explain": {
            "translation": "Ketika dokter hewan itu tiba, peternak tersebut sudah sedang memeriksa hewan itu selama lebih dari satu jam.",
            "vocab": [
                {"word": "by the time", "meaning": "pada saat / menjelang"},
                {"word": "veterinarian", "meaning": "dokter hewan"},
                {"word": "farmer", "meaning": "peternak / petani"},
                {"word": "examine", "meaning": "memeriksa"}
            ],
            "keyInsight": "Ada 2 sinyal waktu sekaligus: titik lampau `By the time the veterinarian arrived` (V2) dan durasi berlangsung `for more than an hour`. Kombinasi keduanya memakai **Past Perfect Continuous** (`had been + V-ing`) → `had been examining`.",
            "optionTraps": {
                "A": "`examines` adalah simple present (kebiasaan sekarang), bertabrakan dengan `arrived` (lampau).",
                "B": "`has examined` adalah present perfect (sampai sekarang), tidak cocok dengan batas lampau `arrived`.",
                "D": "`was examined` bermakna pasif ('peternaknya yang diperiksa') — aneh dan menabrak objek `the animal`.",
                "E": "`will examine` untuk masa depan, bertolak belakang dengan `arrived` yang sudah lampau."
            },
            "casualNote": "Begitu lihat kombinasi **`By the time + V2`** di depan dan **`for + durasi`** di belakang, itu sinyal langsung untuk **`had been + V-ing`** (sudah berlangsung sekian lama sebelum kejadian lampau itu)."
        },
    },
]


def main() -> None:
    conn = sqlite3.connect(str(DB_PATH))
    cur = conn.cursor()

    cols = {r[1] for r in cur.execute("PRAGMA table_info(questions)").fetchall()}
    if "ai_explain_json" not in cols:
        cur.execute("ALTER TABLE questions ADD COLUMN ai_explain_json TEXT NOT NULL DEFAULT ''")

    conn.execute("BEGIN;")
    try:
        cur.execute(
            """
            INSERT OR REPLACE INTO sources (id, name, repo_id, url, license, use_case, item_count)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            SOURCE_META,
        )

        inserted = 0
        for q in QUESTIONS:
            vocab_list = q["ai_explain"]["vocab"]
            cur.execute(
                """
                INSERT OR REPLACE INTO questions (
                  id, section, pattern_tag, difficulty, source_id,
                  passage_id, track_id, prompt, options_json, answer,
                  translation, quick_note, vocab_json, ai_explain_json
                ) VALUES (?, 'structure', ?, 'hard', ?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    q["id"],
                    q["pattern_tag"],
                    SOURCE_ID,
                    q["prompt"],
                    json.dumps(q["options"], ensure_ascii=False),
                    q["answer"],
                    q["translation"],
                    q["quick_note"],
                    json.dumps(vocab_list, ensure_ascii=False),
                    json.dumps(q["ai_explain"], ensure_ascii=False),
                ),
            )
            inserted += 1

        dict_added = 0
        for word, meaning, cat in EXTRA_DICT:
            cur.execute(
                """
                INSERT OR IGNORE INTO dictionary (word, meaning, category, source_id)
                VALUES (?, ?, ?, ?)
                """,
                (word, meaning, cat, SOURCE_ID),
            )
            dict_added += cur.rowcount

        conn.execute("COMMIT;")
        print(f"Upserted {inserted} 5-option Advanced Structure questions (source={SOURCE_ID}) | +{dict_added} dictionary entries.")
    except Exception:
        conn.execute("ROLLBACK;")
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    main()
