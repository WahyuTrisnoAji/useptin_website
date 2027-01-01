/**
 * Visual Grammar Formula & Interactive Term Engine.
 * Built for effortless 3-second scanning:
 * - Visual token blocks (no cramped 12px monospace walls)
 * - Highlighted right/wrong diffs (**keyword**)
 * - Clickable grammar terms ("Verb & teman-temannya") on demand
 */

export const GRAMMAR_TERMS = {
  subject: {
    key: "subject",
    name: "Subject (S)",
    indo: "Pelaku / Pokok Kalimat",
    role: "Siapa atau apa yang dibicarakan di awal kalimat, sebelum kata kerja utama.",
    examples: "she, the researcher, climate change, studying"
  },
  verb: {
    key: "verb",
    name: "Verb (V)",
    indo: "Kata Kerja / Aksi",
    role: "Tindakan atau keadaan utama kalimat. Setiap kalimat utuh wajib punya minimal 1 Verb.",
    examples: "study / studies / studied · is / are / was / were"
  },
  v1: {
    key: "v1",
    name: "V1 Polos",
    indo: "Kata Kerja Dasar",
    role: "Bentuk asli kata kerja tanpa imbuhan -s, -ed, atau -ing. Wajib dipakai setelah modal (can/will/must) dan 'to'.",
    examples: "go, write, finish, analyze, be"
  },
  v3: {
    key: "v3",
    name: "V3 (Past Participle)",
    indo: "Bentuk Ketiga (Sudah / Di-)",
    role: "Dipakai setelah have/has/had (artinya sudah) atau setelah be/is/was (artinya pasif: di-).",
    examples: "written, done, analyzed, built, taken"
  },
  ving: {
    key: "ving",
    name: "V-ing",
    indo: "Sedang Me- / Gerund",
    role: "Setelah is/are/was artinya 'sedang melakukan'. Setelah kata depan (before/in/of/for), V-ing berfungsi seperti kata benda.",
    examples: "writing, studying, analyzing, submitting"
  },
  modal: {
    key: "modal",
    name: "Modal",
    indo: "Kata Bantu",
    role: "Kata bantu sebelum Verb utama. Setelah modal, Verb selalu kembali ke V1 polos (tanpa -s/-ed/-ing).",
    examples: "can, could, will, would, may, might, must, should"
  },
  noun: {
    key: "noun",
    name: "Noun (N)",
    indo: "Kata Benda",
    role: "Nama orang, benda, tempat, atau konsep. Bisa tunggal (book) atau jamak (books), atau tak terhitung (water, information).",
    examples: "student, research, decision, development, reason"
  },
  adj: {
    key: "adj",
    name: "Adjective (Adj)",
    indo: "Kata Sifat",
    role: "Menerangkan keadaan benda (Noun). Letaknya di depan Noun atau setelah is/are/was/seems/becomes.",
    examples: "important, rapid, clear, disciplinary, accurate"
  },
  adv: {
    key: "adv",
    name: "Adverb (Adv)",
    indo: "Kata Keterangan",
    role: "Menerangkan cara kerja Verb atau tingkat Adjective. Ciri paling umum berakhiran -ly.",
    examples: "quickly, carefully, clearly, significantly, very"
  },
  pronoun: {
    key: "pronoun",
    name: "Pronoun",
    indo: "Kata Ganti",
    role: "Menggantikan Noun agar tidak diulang. Harus cocok tunggal/jamak dan posisinya (subjek vs objek).",
    examples: "I/me/my · he/him/his · they/them/their · it/its"
  },
  prep: {
    key: "prep",
    name: "Preposition",
    indo: "Kata Depan",
    role: "Penunjuk tempat, waktu, atau hubungan. Wajib diikuti Noun atau V-ing — bukan V1 polos dan bukan kalimat utuh.",
    examples: "in, on, at, of, for, by, with, before, after, because of"
  },
  conj: {
    key: "conj",
    name: "Conjunction",
    indo: "Kata Penghubung",
    role: "Menyambung dua bagian kalimat (S + V dengan S + V) atau dua unsur yang setara.",
    examples: "and, but, because, although, while, unless, who, which"
  }
};

export const CORE_EIGHT_TERM_KEYS = [
  "subject",
  "verb",
  "noun",
  "adj",
  "adv",
  "pronoun",
  "prep",
  "conj"
];

const FORMULAS = {
  verbForm: {
    shortLabel: "Bentuk Verb",
    title: "Bentuk Kata Kerja (Verb)",
    preview: [
      { text: "Modal", role: "guide" },
      { text: "+", role: "op" },
      { text: "V1 polos", role: "key" }
    ],
    patterns: [
      {
        label: "Setelah modal (can / will / must) atau to",
        tokens: [
          { text: "Modal / to", role: "guide" },
          { text: "+", role: "op" },
          { text: "V1 polos", role: "key", termKey: "v1" }
        ]
      },
      {
        label: "Sudah terjadi (Perfect)",
        tokens: [
          { text: "have / has / had", role: "guide" },
          { text: "+", role: "op" },
          { text: "V3", role: "key", termKey: "v3" }
        ]
      },
      {
        label: "Sedang (aktif) vs Di- (pasif)",
        tokens: [
          { text: "is / are / was", role: "guide" },
          { text: "+", role: "op" },
          { text: "V-ing", role: "key", termKey: "ving" },
          { text: "atau", role: "op" },
          { text: "V3", role: "key", termKey: "v3" }
        ]
      }
    ],
    rule: "Selalu intip 1 kata tepat di sebelah kiri kata kerja. Kata bantu di kiri itulah yang menentukan bentuk Verb-nya.",
    exampleRight: "The report was **written** by the team.",
    exampleWrong: "The report was **write** by the team.",
    termKeys: ["verb", "v1", "v3", "modal"]
  },

  passiveVoice: {
    shortLabel: "Aktif vs Pasif",
    title: "Kalimat Aktif (ME-) vs Pasif (DI-)",
    preview: [
      { text: "be (is/was)", role: "guide" },
      { text: "+", role: "op" },
      { text: "V3 (di-...)", role: "key" }
    ],
    patterns: [
      {
        label: "Pasif (subjek dikenai aksi)",
        tokens: [
          { text: "Subject", role: "guide", termKey: "subject" },
          { text: "+", role: "op" },
          { text: "is / are / was / were", role: "guide" },
          { text: "+", role: "op" },
          { text: "V3", role: "key", termKey: "v3" }
        ]
      },
      {
        label: "Sedang di-...",
        tokens: [
          { text: "is / are", role: "guide" },
          { text: "+", role: "op" },
          { text: "being + V3", role: "key", termKey: "v3" }
        ]
      }
    ],
    rule: "Tanyakan dulu: subjeknya melakukan sendiri atau dikenai tindakan? Benda mati (data, buku, laporan) biasanya pakai Pasif (be + V3).",
    exampleRight: "The samples are currently being **analyzed**.",
    exampleWrong: "The samples are currently **analyzing**.",
    termKeys: ["subject", "verb", "v3", "ving"]
  },

  svAgreement: {
    shortLabel: "Subjek + Verb",
    title: "Kesesuaian Subjek & Kata Kerja",
    preview: [
      { text: "1 Subjek", role: "guide" },
      { text: "+", role: "op" },
      { text: "Verb-s / is / has", role: "key" }
    ],
    patterns: [
      {
        label: "Subjek tunggal (1 benda / he / she / it)",
        tokens: [
          { text: "Subject tunggal", role: "guide", termKey: "subject" },
          { text: "+", role: "op" },
          { text: "Verb-s / is / was / has", role: "key", termKey: "verb" }
        ]
      },
      {
        label: "Subjek jamak (>1 benda / they / we)",
        tokens: [
          { text: "Subject jamak", role: "guide", termKey: "subject" },
          { text: "+", role: "op" },
          { text: "Verb polos / are / have", role: "key", termKey: "verb" }
        ]
      }
    ],
    rule: "Abaikan selingan di tengah kalimat (seperti 'along with...' atau 'of the...'). Fokus ke subjek intinya saja. Khusus 'neither ... nor', ikuti subjek yang paling dekat dengan Verb.",
    exampleRight: "The professor, along with her students, **attends** the seminar.",
    exampleWrong: "The professor, along with her students, **attend** the seminar.",
    termKeys: ["subject", "verb", "noun"]
  },

  singularPlural: {
    shortLabel: "Tunggal & Jamak",
    title: "Kata Benda Tunggal vs Jamak",
    preview: [
      { text: "other / many / several", role: "guide" },
      { text: "+", role: "op" },
      { text: "Noun + s", role: "key" }
    ],
    patterns: [
      {
        label: "Benda jamak (bisa dihitung)",
        tokens: [
          { text: "other / many / several / one of the", role: "guide" },
          { text: "+", role: "op" },
          { text: "Noun jamak (-s)", role: "key", termKey: "noun" }
        ]
      },
      {
        label: "Benda tunggal / tak terhitung",
        tokens: [
          { text: "each / every / much", role: "guide" },
          { text: "+", role: "op" },
          { text: "Noun tanpa -s", role: "key", termKey: "noun" }
        ]
      }
    ],
    rule: "Cek kata penunjuk jumlah di depan benda. Kata tak terhitung seperti information, equipment, advice, dan research tidak boleh ditambah -s.",
    exampleRight: "One of the main **reasons** is limited funding.",
    exampleWrong: "One of the main **reason** is limited funding.",
    termKeys: ["noun", "subject"]
  },

  adjAdv: {
    shortLabel: "Adj vs Adv",
    title: "Kata Sifat (Adj) vs Keterangan (Adv -ly)",
    preview: [
      { text: "Adj + Noun", role: "guide" },
      { text: "|", role: "op" },
      { text: "Verb + Adv (-ly)", role: "key" }
    ],
    patterns: [
      {
        label: "Menerangkan benda",
        tokens: [
          { text: "Adjective", role: "key", termKey: "adj" },
          { text: "+", role: "op" },
          { text: "Noun", role: "guide", termKey: "noun" }
        ]
      },
      {
        label: "Menerangkan cara kerja atau sifat",
        tokens: [
          { text: "Verb", role: "guide", termKey: "verb" },
          { text: "+", role: "op" },
          { text: "Adverb (-ly)", role: "key", termKey: "adv" }
        ]
      }
    ],
    rule: "Kalau menerangkan benda (atau muncul setelah is/was/seems/becomes) → pakai Adjective. Kalau menerangkan cara kerja Verb → pakai Adverb (-ly).",
    exampleRight: "The team solved the problem **quickly**.",
    exampleWrong: "The team solved the problem **quick**.",
    termKeys: ["adj", "adv", "verb", "noun"]
  },

  nounVsAdj: {
    shortLabel: "Noun vs Adj",
    title: "Kata Benda (Noun) vs Kata Sifat (Adjective)",
    preview: [
      { text: "the / a", role: "guide" },
      { text: "+", role: "op" },
      { text: "Adjective", role: "key" },
      { text: "+", role: "op" },
      { text: "Noun", role: "guide" }
    ],
    patterns: [
      {
        label: "Di depan kata benda lain",
        tokens: [
          { text: "Adjective (-al/-ive/-ary)", role: "key", termKey: "adj" },
          { text: "+", role: "op" },
          { text: "Noun", role: "guide", termKey: "noun" }
        ]
      }
    ],
    rule: "Kalau tepat di belakangnya masih ada kata benda utama (seperti '... action'), kata di depannya bertugas menerangkan → wajib Adjective, bukan Noun.",
    exampleRight: "The committee took **disciplinary** action.",
    exampleWrong: "The committee took **discipline** action.",
    termKeys: ["adj", "noun"]
  },

  preposition: {
    shortLabel: "Preposisi",
    title: "Kata Depan (Preposition) & V-ing",
    preview: [
      { text: "before / in / of / for", role: "guide" },
      { text: "+", role: "op" },
      { text: "Noun / V-ing", role: "key" }
    ],
    patterns: [
      {
        label: "Diikuti kata kerja",
        tokens: [
          { text: "Preposition (before/in/by/for)", role: "guide", termKey: "prep" },
          { text: "+", role: "op" },
          { text: "V-ing", role: "key", termKey: "ving" }
        ]
      },
      {
        label: "Penunjuk waktu & tempat",
        tokens: [
          { text: "at (jam/titik)", role: "key" },
          { text: "·", role: "op" },
          { text: "on (hari)", role: "key" },
          { text: "·", role: "op" },
          { text: "in (bulan/tahun)", role: "key" }
        ]
      }
    ],
    rule: "Setelah kata depan (before, after, in, of, for, by, without), kata kerja tidak boleh polos — wajib diubah ke V-ing.",
    exampleRight: "Before **submitting** the form, check your ID.",
    exampleWrong: "Before **submit** the form, check your ID.",
    termKeys: ["prep", "ving", "noun"]
  },

  conjunction: {
    shortLabel: "Penghubung",
    title: "Conjunction vs Preposition Sebab/Kontras",
    preview: [
      { text: "because / although", role: "guide" },
      { text: "+", role: "op" },
      { text: "S + V", role: "key" }
    ],
    patterns: [
      {
        label: "Diikuti kalimat lengkap (ada Verb)",
        tokens: [
          { text: "because / although / while", role: "key", termKey: "conj" },
          { text: "+", role: "op" },
          { text: "Subject + Verb", role: "guide", termKey: "verb" }
        ]
      },
      {
        label: "Diikuti benda saja (tanpa Verb)",
        tokens: [
          { text: "because of / despite / during", role: "key", termKey: "prep" },
          { text: "+", role: "op" },
          { text: "Noun / V-ing", role: "guide", termKey: "noun" }
        ]
      }
    ],
    rule: "Cek apakah setelah kata penghubung ada kata kerja (Verb). Ada S + V → pakai because/although. Hanya kata benda → pakai because of/despite.",
    exampleRight: "The match stopped **because of** the heavy rain.",
    exampleWrong: "The match stopped **because** the heavy rain.",
    termKeys: ["conj", "prep", "subject", "verb"]
  },

  relativeClause: {
    shortLabel: "who / which",
    title: "Penghubung Penjelas (who / which / where)",
    preview: [
      { text: "Orang → who", role: "key" },
      { text: "·", role: "op" },
      { text: "Benda → which", role: "key" }
    ],
    patterns: [
      {
        label: "Cocokkan kata benda di depannya",
        tokens: [
          { text: "Orang → who", role: "key" },
          { text: "·", role: "op" },
          { text: "Benda → which", role: "key" },
          { text: "·", role: "op" },
          { text: "Tempat → where", role: "key" }
        ]
      },
      {
        label: "Aturan koma di USEPT",
        tokens: [
          { text: "Tanda koma (,)", role: "guide" },
          { text: "+", role: "op" },
          { text: "pakai which / who (jangan that)", role: "key" }
        ]
      }
    ],
    rule: "Lihat benda tepat di depan titik-titik: orang pakai who, benda pakai which, tempat pakai where. Kalau ada tanda koma di depannya, langsung coret 'that'.",
    exampleRight: "The library, **which** opened in 2010, holds rare books.",
    exampleWrong: "The library, **that** opened in 2010, holds rare books.",
    termKeys: ["conj", "noun", "verb"]
  },

  pronoun: {
    shortLabel: "Kata Ganti",
    title: "Kata Ganti (Pronoun)",
    preview: [
      { text: "Subjek (he/they)", role: "guide" },
      { text: "·", role: "op" },
      { text: "Objek (him/them)", role: "key" }
    ],
    patterns: [
      {
        label: "Cocokkan posisi & jumlah benda aslinya",
        tokens: [
          { text: "Sebelum Verb → he / they", role: "guide" },
          { text: "·", role: "op" },
          { text: "Setelah Verb → him / them", role: "key", termKey: "pronoun" }
        ]
      },
      {
        label: "Kepemilikan di depan benda",
        tokens: [
          { text: "his / her / its / their", role: "key", termKey: "pronoun" },
          { text: "+", role: "op" },
          { text: "Noun", role: "guide", termKey: "noun" }
        ]
      }
    ],
    rule: "Cari dulu benda yang digantikan: kalau tunggal (each student, the company) → pakai his/her/its; kalau jamak → pakai they/them/their.",
    exampleRight: "The company updated **its** safety policy.",
    exampleWrong: "The company updated **their** safety policy.",
    termKeys: ["pronoun", "subject", "noun"]
  },

  article: {
    shortLabel: "a / an / the",
    title: "Kata Sandang (a / an / the)",
    preview: [
      { text: "a (konsonan)", role: "guide" },
      { text: "·", role: "op" },
      { text: "an (bunyi vokal)", role: "key" }
    ],
    patterns: [
      {
        label: "1 benda umum (ikut bunyi pengucapan)",
        tokens: [
          { text: "a + bunyi konsonan", role: "guide" },
          { text: "·", role: "op" },
          { text: "an + bunyi vokal", role: "key" }
        ]
      },
      {
        label: "Benda spesifik / unik / paling (-est)",
        tokens: [
          { text: "the", role: "key" },
          { text: "+", role: "op" },
          { text: "Noun spesifik", role: "guide", termKey: "noun" }
        ]
      }
    ],
    rule: "Patokan 'a' vs 'an' adalah bunyi saat diucapkan, bukan huruf depannya: 'an hour' (dibaca auer) dan 'a university' (dibaca yuniversiti).",
    exampleRight: "She waited for **an** hour at **a** university gate.",
    exampleWrong: "She waited for **a** hour at **an** university gate.",
    termKeys: ["noun"]
  },

  comparison: {
    shortLabel: "Perbandingan",
    title: "Pola Perbandingan & Kelipatan",
    preview: [
      { text: "as + Adj + as", role: "guide" },
      { text: "·", role: "op" },
      { text: "more / -er + than", role: "key" }
    ],
    patterns: [
      {
        label: "Setara & kelipatan",
        tokens: [
          { text: "(twice) as", role: "guide" },
          { text: "+", role: "op" },
          { text: "Adj / much / many", role: "key", termKey: "adj" },
          { text: "+", role: "op" },
          { text: "as", role: "guide" }
        ]
      },
      {
        label: "Lebih (2 hal) vs Paling (≥3 hal)",
        tokens: [
          { text: "-er / more ... than", role: "key" },
          { text: "·", role: "op" },
          { text: "the -est / the most", role: "key" }
        ]
      }
    ],
    rule: "Jangan gabungkan 'more' dan '-er' bersamaan (salah: more faster). Untuk kelipatan seperti 'twice', pasangannya selalu 'as ... as', bukan 'than'.",
    exampleRight: "This hall is twice **as large as** the old room.",
    exampleWrong: "This hall is twice **larger than** the old room.",
    termKeys: ["adj", "adv"]
  },

  parallel: {
    shortLabel: "Setara (Parallel)",
    title: "Struktur Setara (Parallelism)",
    preview: [
      { text: "A", role: "key" },
      { text: "+", role: "op" },
      { text: "and / or / but", role: "guide" },
      { text: "+", role: "op" },
      { text: "B (satu jenis)", role: "key" }
    ],
    patterns: [
      {
        label: "Kiri dan kanan wajib satu kelas kata",
        tokens: [
          { text: "Verb / V-ing / Noun", role: "key", termKey: "verb" },
          { text: "+", role: "op" },
          { text: "and / or / but / than", role: "guide", termKey: "conj" },
          { text: "+", role: "op" },
          { text: "bentuk yang sama", role: "key" }
        ]
      }
    ],
    rule: "Intip bentuk kata di sebelah kiri 'and / or / but / than', lalu samakan persis di sebelah kanan. Kiri V-ing → kanan wajib V-ing.",
    exampleRight: "The course trains reading, writing, and **speaking**.",
    exampleWrong: "The course trains reading, writing, and **to speak**.",
    termKeys: ["verb", "ving", "conj"]
  },

  subjunctive: {
    shortLabel: "Subjunctive (V1 / be)",
    title: "Subjunctive (Saran, Tuntutan, & Keharusan)",
    preview: [
      { text: "recommend / imperative + that + S", role: "guide" },
      { text: "+", role: "op" },
      { text: "V1 polos / be + V3", role: "key" }
    ],
    patterns: [
      {
        label: "Aktif (setelah suggest, recommend, require, essential, imperative)",
        tokens: [
          { text: "Verb/Adj pemicu + that + S", role: "guide", termKey: "subject" },
          { text: "+", role: "op" },
          { text: "V1 polos (tanpa -s / to)", role: "key", termKey: "v1" }
        ]
      },
      {
        label: "Pasif (di-...)",
        tokens: [
          { text: "that + Subject", role: "guide", termKey: "subject" },
          { text: "+", role: "op" },
          { text: "be + V3 (bukan is/was)", role: "key", termKey: "v3" }
        ]
      }
    ],
    rule: "Setelah kata saran/keharusan (recommend, suggest, insist, require, demand, essential, imperative, crucial) + that + subjek, kata kerjanya SELALU polos (V1 tanpa -s/-ed) atau 'be + V3' untuk pasif — walau subjeknya tunggal.",
    exampleRight: "It is imperative that every student **read** the rules (pasif: **be revised**).",
    exampleWrong: "It is imperative that every student **reads** the rules (pasif: **is revised**).",
    termKeys: ["v1", "v3", "subject", "verb"]
  },

  inversion: {
    shortLabel: "Inversion (Dibalik)",
    title: "Inversion (Kata Bantu Pindah ke Depan Subjek)",
    preview: [
      { text: "Only after / Hardly / Rarely / So + Adj", role: "guide" },
      { text: "+", role: "op" },
      { text: "Aux + S + Verb", role: "key" }
    ],
    patterns: [
      {
        label: "Pembatas negatif di awal (Only after, Not until, Rarely, Never)",
        tokens: [
          { text: "Only after / Not until / Rarely", role: "guide" },
          { text: "+", role: "op" },
          { text: "did / have / should + S + V1", role: "key", termKey: "verb" }
        ]
      },
      {
        label: "Pasangan tetap Hardly ... when / No sooner ... than / So + Adj",
        tokens: [
          { text: "Hardly had + S + V3 ... when", role: "key", termKey: "v3" },
          { text: "·", role: "op" },
          { text: "So + Adj + be + S + that", role: "key" }
        ]
      }
    ],
    rule: "Jika kalimat dibuka kata negatif/pembatas (Only after, Not until, Hardly, No sooner, Rarely, Under no circumstances, So + sifat), urutannya dibalik seperti kalimat tanya (kata bantu + Subject + Verb). Ingat: setelah 'did', Verb kembali ke V1 polos!",
    exampleRight: "Only after the test **did the team identify** the error.",
    exampleWrong: "Only after the test **the team identified** the error.",
    termKeys: ["verb", "v1", "v3", "subject"]
  },

  conditional: {
    shortLabel: "Pengandaian (If)",
    title: "Conditional (If), Wish, & Lest",
    preview: [
      { text: "Type 2: If + V2/were → would V1", role: "guide" },
      { text: "·", role: "op" },
      { text: "Type 3: If + had V3 → would have V3", role: "key" }
    ],
    patterns: [
      {
        label: "3 Tipe utama Conditional",
        tokens: [
          { text: "T1: V1 → will V1", role: "guide" },
          { text: "·", role: "op" },
          { text: "T2: V2/were → would V1", role: "key" },
          { text: "·", role: "op" },
          { text: "T3: had V3 → would have V3", role: "key", termKey: "v3" }
        ]
      },
      {
        label: "Bentuk dibalik tanpa 'If' & Lest",
        tokens: [
          { text: "Had + S + V3 (pengganti If)", role: "key" },
          { text: "·", role: "op" },
          { text: "lest + S + V1 / be", role: "key", termKey: "v1" }
        ]
      }
    ],
    rule: "Cocokkan pasangan waktunya: 'had + V3' selalu berpasangan dengan 'would have + V3' (pasif: would have been + V3). Untuk pengandaian formal, 'were' dipakai untuk semua subjek (If I were...).",
    exampleRight: "If the team had checked earlier, the error **would have been avoided**.",
    exampleWrong: "If the team had checked earlier, the error **would be avoided**.",
    termKeys: ["verb", "v3", "modal"]
  },

  nounClause: {
    shortLabel: "Indirect Question",
    title: "Noun Clause & Pertanyaan Tidak Langsung",
    preview: [
      { text: "asked / know + whether / where / why", role: "guide" },
      { text: "+", role: "op" },
      { text: "Subject + Verb (JANGAN dibalik)", role: "key" }
    ],
    patterns: [
      {
        label: "Susunan di dalam kalimat berita",
        tokens: [
          { text: "Question word / whether", role: "guide", termKey: "conj" },
          { text: "+", role: "op" },
          { text: "Subject", role: "key", termKey: "subject" },
          { text: "+", role: "op" },
          { text: "Verb", role: "key", termKey: "verb" }
        ]
      }
    ],
    rule: "Jika kata tanya (where, why, how, what, whether) berada di tengah kalimat pernyataan ('She asked where...'), susunannya HARUS normal Subject + Verb — jangan dibalik jadi 'was the laboratory'.",
    exampleRight: "She asked where **the laboratory was**.",
    exampleWrong: "She asked where **was the laboratory**.",
    termKeys: ["subject", "verb", "conj"]
  },

  participial: {
    shortLabel: "Frasa Pembuka",
    title: "Participial Phrase & Dangling Modifier",
    preview: [
      { text: "Having + V3 / V-ing / V3,", role: "guide" },
      { text: "+", role: "op" },
      { text: "Subject yang COCOK pelakunya", role: "key" }
    ],
    patterns: [
      {
        label: "Pelaku tepat setelah koma harus nyambung!",
        tokens: [
          { text: "Having + V3 / V-ing (aktif)", role: "guide", termKey: "ving" },
          { text: "+", role: "op" },
          { text: "Orang/pelaku + Verb", role: "key", termKey: "subject" }
        ]
      },
      {
        label: "Pembuka pasif (di-...)",
        tokens: [
          { text: "V3 (Exposed to heat,)", role: "guide", termKey: "v3" },
          { text: "+", role: "op" },
          { text: "Benda yang dikenai aksi", role: "key", termKey: "subject" }
        ]
      }
    ],
    rule: "Cek kata tepat setelah tanda koma: dialah pelaku frasa pembuka! 'Having completed the observations, the students...' (masuk akal — mahasiswa yang menyelesaikan), BUKAN '...the data were entered' (data tidak bisa menyelesaikan observasi).",
    exampleRight: "Having completed the observations, **the students entered** the data.",
    exampleWrong: "Having completed the observations, **the data were entered**.",
    termKeys: ["subject", "ving", "v3"]
  },

  wordChoice: {
    shortLabel: "Posisi S + V + O",
    title: "Membaca Posisi Kata dalam Kalimat",
    preview: [
      { text: "Subject (Noun)", role: "guide" },
      { text: "+", role: "op" },
      { text: "Verb", role: "key" },
      { text: "+", role: "op" },
      { text: "Object", role: "guide" }
    ],
    patterns: [
      {
        label: "Susunan dasar kalimat Inggris",
        tokens: [
          { text: "Subject (Noun)", role: "guide", termKey: "subject" },
          { text: "+", role: "op" },
          { text: "Verb", role: "key", termKey: "verb" },
          { text: "+", role: "op" },
          { text: "Object (Noun)", role: "guide", termKey: "noun" }
        ]
      },
      {
        label: "Penambah keterangan",
        tokens: [
          { text: "Adj + Noun", role: "guide", termKey: "adj" },
          { text: "·", role: "op" },
          { text: "Verb + Adv (-ly)", role: "key", termKey: "adv" }
        ]
      }
    ],
    rule: "Cek dulu posisi titik-titik: apakah butuh benda (Noun), aksi (Verb), sifat (Adjective), atau cara (Adverb)? Setelah jenisnya pas, baru pilih arti yang paling cocok.",
    exampleRight: "Clear evidence **supports** the argument strongly.",
    exampleWrong: "Memilih arti yang mirip tapi kelas katanya salah posisi.",
    termKeys: ["subject", "verb", "noun", "adj", "adv"]
  },

  listeningDialogue: {
    shortLabel: "Pola Percakapan",
    title: "Cara Tangkap Inti Percakapan",
    preview: [
      { text: "Ucapan terakhir", role: "guide" },
      { text: "+", role: "op" },
      { text: "Parafrase / Sinonim", role: "key" }
    ],
    patterns: [
      {
        label: "Kunci jawaban di Listening Part A & B",
        tokens: [
          { text: "Fokus pembicara akhir", role: "guide" },
          { text: "+", role: "op" },
          { text: "Cari makna sama (sinonim)", role: "key" }
        ]
      }
    ],
    rule: "Waspada kata berbelok seperti 'but', 'actually', atau 'instead'. Pilihan yang bunyinya persis sama dengan audio sering kali justru pengecoh.",
    exampleRight: "'It couldn't have gone better!' → artinya berjalan **sangat baik**.",
    exampleWrong: "Langsung pilih kata yang sama persis di audio tanpa cek maksudnya.",
    termKeys: ["verb", "conj"]
  },

  listeningLecture: {
    shortLabel: "Pola Kuliah",
    title: "Cara Tangkap Materi Kuliah & Pengumuman",
    preview: [
      { text: "Kata tanya", role: "guide" },
      { text: "→", role: "op" },
      { text: "Penanda definisi / sebab", role: "key" }
    ],
    patterns: [
      {
        label: "Sinyal jawaban yang sering muncul",
        tokens: [
          { text: "Why → due to / because", role: "key" },
          { text: "·", role: "op" },
          { text: "Ubah jadwal → instead of", role: "key" }
        ]
      }
    ],
    rule: "Tangkap definisi istilah utama ('is called...', 'refers to...') untuk materi sains, dan selalu ambil info/angka terbaru untuk pengumuman.",
    exampleRight: "'Platform **6** instead of Platform 3' → yang berlaku Peron 6.",
    exampleWrong: "Mengambil angka lama yang disebut lebih dulu di awal rekaman.",
    termKeys: ["conj", "prep"]
  },

  readingMainIdea: {
    shortLabel: "Gagasan Utama",
    title: "Cara Cepat Cari Gagasan Utama",
    preview: [
      { text: "Kalimat awal tiap paragraf", role: "guide" },
      { text: "→", role: "op" },
      { text: "Payung besar teks", role: "key" }
    ],
    patterns: [
      {
        label: "Langkah scan 15 detik",
        tokens: [
          { text: "Baca kalimat 1 paragraf 1", role: "guide" },
          { text: "+", role: "op" },
          { text: "Gabung ide tiap paragraf", role: "key" }
        ]
      }
    ],
    rule: "Gagasan utama harus merangkum keseluruhan bacaan — hindari jawaban yang cuma membahas 1 contoh kecil di tengah paragraf.",
    exampleRight: "Pilih opsi yang merangkum topik inti **seluruh** paragraf.",
    exampleWrong: "Memilih detail kecil yang hanya disebut sekali di akhir teks.",
    termKeys: ["subject", "noun"]
  },

  readingDetail: {
    shortLabel: "Detail Bacaan",
    title: "Cara Cari Detail & Soal EXCEPT",
    preview: [
      { text: "Kata kunci soal", role: "guide" },
      { text: "→", role: "op" },
      { text: "Cari kalimat bukti di teks", role: "key" }
    ],
    patterns: [
      {
        label: "Detail tersurat & kesimpulan",
        tokens: [
          { text: "Cari nama / tahun / istilah unik", role: "guide" },
          { text: "→", role: "op" },
          { text: "Cocokkan sinonimnya", role: "key" }
        ]
      }
    ],
    rule: "Untuk soal EXCEPT/NOT, coret 3 opsi yang tertulis jelas di teks; sisa 1 opsi yang salah atau tidak disebut itulah jawabannya.",
    exampleRight: "Cocokkan makna kalimat teks dengan **parafrase** di pilihan.",
    exampleWrong: "Menjawab berdasarkan asumsi pribadi di luar isi bacaan.",
    termKeys: ["noun", "verb"]
  },

  readingVocabRef: {
    shortLabel: "Konteks & Rujukan",
    title: "Arti Kata dari Konteks & Rujukan (it/they)",
    preview: [
      { text: "it → 1 benda", role: "guide" },
      { text: "·", role: "op" },
      { text: "they → benda jamak", role: "key" }
    ],
    patterns: [
      {
        label: "Rujukan kata ganti (Reference)",
        tokens: [
          { text: "Mundur ke Noun sebelumnya", role: "guide", termKey: "noun" },
          { text: "→", role: "op" },
          { text: "Cocokkan tunggal / jamak", role: "key", termKey: "pronoun" }
        ]
      }
    ],
    rule: "Untuk arti kata, masukkan opsi jawaban ke dalam kalimat teks lalu cek mana yang paling masuk akal dengan petunjuk kata di sekitarnya.",
    exampleRight: "'large **vessels** reaching inland ports' → kapal (ships).",
    exampleWrong: "Menebak arti terlepas dari konteks kalimat bacaan.",
    termKeys: ["pronoun", "noun"]
  }
};

function inferFromContext(question) {
  const prompt = String(question.prompt || "");
  const ansWord = String(question.options?.[question.answer] || "").trim().toLowerCase();
  const beforeBlank = (prompt.split(/_{2,}/)[0] || "").trim().toLowerCase();

  if (/\b(can|could|will|would|shall|should|may|might|must|did not|didn't|does not|doesn't|do not|don't|to)$/.test(beforeBlank)) {
    return FORMULAS.verbForm;
  }
  if (/\b(have|has|had)$/.test(beforeBlank)) {
    return FORMULAS.verbForm;
  }
  if (/\b(is|are|was|were|be|been|being)$/.test(beforeBlank)) {
    if (/(ed|en|wn|pt|lt|nt)$/.test(ansWord)) return FORMULAS.passiveVoice;
    if (/ing$/.test(ansWord)) return FORMULAS.verbForm;
    return FORMULAS.adjAdv;
  }
  if (/\b(in|on|at|of|for|by|with|without|from|before|after|about|into)$/.test(beforeBlank) && /ing$/.test(ansWord)) {
    return FORMULAS.preposition;
  }
  if (ansWord.endsWith("ly") && ansWord.length > 4) {
    return FORMULAS.adjAdv;
  }
  if (/\b(very|quite|extremely|more|most|less|too|so|rather)$/.test(beforeBlank)) {
    return FORMULAS.adjAdv;
  }
  if (/\b(because|although|though|while|whereas|unless|until|since|however|therefore|moreover|despite)\b/.test(ansWord)) {
    return FORMULAS.conjunction;
  }
  if (/\b(who|whom|whose|which|where|when|that)\b/.test(ansWord)) {
    return FORMULAS.relativeClause;
  }
  if (/\b(he|she|it|they|them|their|his|her|its|ourselves|themselves)\b/.test(ansWord)) {
    return FORMULAS.pronoun;
  }
  if (/\b(in|on|at|of|for|by|with|from|into|onto|between|among|through|during)\b/.test(ansWord)) {
    return FORMULAS.preposition;
  }
  return FORMULAS.wordChoice;
}

export function resolveGrammarFormula(question) {
  if (!question) return FORMULAS.wordChoice;
  const section = String(question.section || "").toLowerCase();
  const tag = String(question.patternTag || "").toLowerCase();

  if (section === "listening") {
    if (tag.includes("pengumuman") || tag.includes("penjelasan singkat") || tag.includes("part c")) {
      return FORMULAS.listeningLecture;
    }
    return FORMULAS.listeningDialogue;
  }

  if (section === "reading") {
    if (tag.includes("gagasan") || tag.includes("ide utama") || tag.includes("main idea")) {
      return FORMULAS.readingMainIdea;
    }
    if (tag.includes("arti kata") || tag.includes("rujukan") || tag.includes("vocabulary") || tag.includes("pronoun")) {
      return FORMULAS.readingVocabRef;
    }
    return FORMULAS.readingDetail;
  }

  if (tag.includes("subjunctive")) return FORMULAS.subjunctive;
  if (tag.includes("inversion") || tag.includes("dibalik") || tag.includes("only after") || tag.includes("hardly")) {
    return FORMULAS.inversion;
  }
  if (tag.includes("conditional") || tag.includes("pengandaian") || tag.includes("wish") || tag.includes("lest")) {
    return FORMULAS.conditional;
  }
  if (tag.includes("indirect") || tag.includes("noun clause") || tag.includes("pertanyaan tidak langsung")) {
    return FORMULAS.nounClause;
  }
  if (tag.includes("participial") || tag.includes("dangling") || tag.includes("frasa pembuka") || tag.includes("pelaku kegiatan")) {
    return FORMULAS.participial;
  }
  if (tag.includes("me- vs di-") || tag.includes("sedang di-")) return FORMULAS.passiveVoice;
  if (tag.includes("kesesuaian kata kerja") || tag.includes("along with") || tag.includes("together with") || tag.includes("neither") || tag.includes("a number of") || tag.includes("the number of")) {
    return FORMULAS.svAgreement;
  }
  if (tag.includes("bentuk kata kerja") || tag.includes("tense") || tag.includes("bersamaan di masa lalu")) return FORMULAS.verbForm;
  if (tag.includes("tunggal & jamak") || tag.includes("one of the") || tag.includes("tak bisa dihitung")) {
    return FORMULAS.singularPlural;
  }
  if (tag.includes("kata benda vs kata sifat")) return FORMULAS.nounVsAdj;
  if (tag.includes("kata keterangan") || tag.includes("kata sifat")) return FORMULAS.adjAdv;
  if (tag.includes("kata depan") || tag.includes("preposisi") || tag.includes("gerund") || tag.includes("pasangan kata tetap") || tag.includes("usia")) {
    return FORMULAS.preposition;
  }
  if (tag.includes("who/which") || tag.includes("many of which") || tag.includes("dilarang pakai 'that'")) return FORMULAS.relativeClause;
  if (tag.includes("penghubung") || tag.includes("because") || tag.includes("despite") || tag.includes("syarat") || tag.includes("penekanan waktu")) {
    return FORMULAS.conjunction;
  }
  if (tag.includes("kata ganti") || tag.includes("dua benda")) return FORMULAS.pronoun;
  if (tag.includes("kata sandang") || tag.includes("a/an/the")) return FORMULAS.article;
  if (tag.includes("perbandingan") || tag.includes("penguat") || tag.includes("peringkat") || tag.includes("that vs those")) return FORMULAS.comparison;
  if (tag.includes("seragam") || tag.includes("parallel") || tag.includes("not ... but") || tag.includes("lebih suka") || tag.includes("persetujuan") || tag.includes("apalagi")) {
    return FORMULAS.parallel;
  }

  return inferFromContext(question);
}
