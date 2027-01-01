import { loadEnvFile } from "./env.js";
import {
  getStoredAiUsage,
  incrementStoredAiUsage,
  getCachedExplanation,
  saveCachedExplanation
} from "./userStore.js";

loadEnvFile();

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const FAST_FLASH_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest"
];
const FALLBACK_MODELS = [
  DEFAULT_MODEL,
  ...FAST_FLASH_MODELS,
  "gemini-3.8-flash"
].filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i);

// Fast-only chain for per-question explanations & 5-question round evaluations (never hangs on heavy reasoning models!)
const FAST_EXPLAIN_MODELS = [...FAST_FLASH_MODELS];

const DAILY_LIMIT = Math.max(5, Math.min(200, Number(process.env.AI_DAILY_LIMIT) || 40));

// In-memory fallback quota tracker keyed by "YYYY-MM-DD::actorKey"
const quotaMap = new Map();

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export async function getQuotaStatus(actorKey) {
  const day = todayKey();
  const bucket = `${day}::${actorKey || "anon"}`;
  let used = quotaMap.get(bucket) || 0;
  try {
    const stored = await getStoredAiUsage(bucket);
    used = Math.max(used, stored);
    quotaMap.set(bucket, used);
  } catch {
    // Graceful fallback to in-memory counter
  }
  return {
    used,
    limit: DAILY_LIMIT,
    remaining: Math.max(0, DAILY_LIMIT - used)
  };
}

async function consumeQuota(actorKey) {
  const day = todayKey();
  for (const k of quotaMap.keys()) {
    if (!k.startsWith(day + "::")) quotaMap.delete(k);
  }
  const bucket = `${day}::${actorKey || "anon"}`;
  let used = (quotaMap.get(bucket) || 0) + 1;
  try {
    used = await incrementStoredAiUsage(bucket, `${day}::`);
  } catch {
    // Graceful fallback to in-memory counter
  }
  quotaMap.set(bucket, used);
  return {
    used,
    limit: DAILY_LIMIT,
    remaining: Math.max(0, DAILY_LIMIT - used)
  };
}

export async function getAiConfigStatus(actorKey = "anon") {
  loadEnvFile(true);
  const hasKey = Boolean((process.env.GEMINI_API_KEY || "").trim());
  return {
    configured: hasKey,
    provider: "Google Gemini",
    model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
    quota: await getQuotaStatus(actorKey)
  };
}

function formatOptionsInline(options) {
  const opts = options || {};
  return ["A", "B", "C", "D", "E"]
    .filter((k) => opts[k])
    .map((k) => `${k}. ${opts[k]}`)
    .join(" | ");
}

function formatRoundBlock(items) {
  if (!Array.isArray(items) || items.length === 0) return "";
  const lines = ["", "KONTEKS RONDE LATIHAN YANG SEDANG DIBAHAS:"];
  const seenSnippets = new Set();

  for (const raw of items.slice(0, 10)) {
    if (!raw || !raw.prompt) continue;
    const num = raw.number || "?";
    const opts = raw.options || {};
    const optStr = formatOptionsInline(opts).slice(0, 520);
    const ans = raw.answer || "-";
    const uAns = raw.userAnswer || null;
    const status = uAns ? (uAns === ans ? "BENAR" : `SALAH (pilih ${uAns})`) : "BELUM DIJAWAB";

    lines.push(
      `[Soal #${num} · ${raw.section || "-"} · ${status}]`,
      `  Soal: ${String(raw.prompt).slice(0, 420)}`,
      `  Opsi: ${optStr}`,
      `  Kunci: ${ans} (${opts[ans] || ""})`,
      uAns && uAns !== ans ? `  Pilihan user: ${uAns} (${opts[uAns] || ""})` : ""
    );

    const snip = String(raw.contextSnippet || "").trim();
    if (snip) {
      const key = snip.slice(0, 80);
      if (!seenSnippets.has(key)) {
        seenSnippets.add(key);
        lines.push(`  Teks/Audio terkait: ${snip.slice(0, 950)}`);
      }
    }
  }

  return lines.filter(Boolean).join("\n");
}

function buildSystemInstruction(questionContext, roundContext) {
  const baseRules = [
    "Kamu adalah Tutor Bahasa Inggris & USEPT (setara TOEFL ITP) yang hangat, sabar, dan menjelaskan dengan bahasa Indonesia sehari-hari yang santai seperti teman pintar / guru privat yang enak diajak ngobrol.",
    "Aturan gaya jawaban:",
    "1. Saat menjelaskan sebuah soal (apalagi kalau user salah menjawab atau minta bedah soal), WAJIB gunakan urutan yang rapi & terurut seperti ini:",
    "   - Baris 1 (Status & Jawaban Benar): `**No. X** — Jawabanmu: \`Y\` | Benar: \`Z. teks opsi\` ❌` (atau kalau benar: `**No. X** — Jawabanmu: \`Z. teks opsi\` ✅`; kalau tanpa nomor soal cukup tulis `Jawaban benar: \`Z. teks opsi\``).",
    "   - `- **Arti kalimat:** *\"terjemahan bahasa Indonesia yang natural\"*`",
    "   - `- **Kosakata penting:**` diikuti 2–4 sub-bullet `  - \`kata Inggris\` = arti Indonesia`",
    "   - `- **Kunci memahami soal ini:**` jelaskan santai & konkret kenapa jawaban Z benar (dan kenapa pilihan user salah kalau keliru) serta pola tipe soalnya. Setiap menyebut istilah grammar (Verb, Subject, Noun, Adjective, Adverb, V1/V2/V3/V-ing), selalu sertakan arti sederhananya dalam tanda kurung.",
    "   - `- **Catatan untuk ditulis:**` diikuti baris blockquote `> ...` berisi 1–2 kalimat gaya ngobrol santai ala tutor AI yang super gampang diingat & siap disalin tangan ke buku tulis (pakai tanda backtick `` `kata` `` untuk kata kunci Inggrisnya).",
    "2. Jika user hanya bertanya hal singkat (misalnya arti 1 kata atau perbedaan 2 kata), jawab langsung santai, ringkas, dan tutup dengan 1 baris blockquote `> ...` untuk catatan buku bila relevan.",
    "3. Jika user merujuk nomor soal (misalnya 'nomor 2', 'no 3', 'yang salah'), langsung jawab berdasarkan KONTEKS RONDE LATIHAN di bawah tanpa menyuruh user menyalin soal lagi.",
    "4. Jangan pernah menyebut 'di bacaan sebelah kiri' atau kode teknis/database apa pun.",
    "5. BATAS TOPIK KETAT: Kamu HANYA membantu belajar bahasa Inggris, kosakata, tata bahasa, bacaan, listening, dan strategi skor USEPT/TOEFL. Jika pengguna bertanya di luar topik (coding, matematika, politik, curhat, tugas mata kuliah lain), tolak singkat dengan sopan dan ajak kembali ke latihan bahasa Inggris."
  ];

  if (questionContext && questionContext.prompt) {
    const opts = questionContext.options || {};
    const optStr = formatOptionsInline(opts);

    baseRules.push(
      "",
      "KONTEKS SOAL YANG SEDANG DIBUKA PENGGUNA:",
      `- Bagian: ${questionContext.section || "-"} (${questionContext.patternTag || "-"})`,
      `- Soal: ${String(questionContext.prompt).slice(0, 700)}`,
      `- Pilihan: ${optStr.slice(0, 700)}`,
      `- Jawaban benar: ${questionContext.answer || "-"} (${opts[questionContext.answer] || ""})`,
      questionContext.userAnswer
        ? `- Pilihan pengguna: ${questionContext.userAnswer} (${opts[questionContext.userAnswer] || ""})`
        : "- Pengguna belum memilih jawaban.",
      questionContext.quickNote ? `- Catatan kunci: ${String(questionContext.quickNote).slice(0, 400)}` : "",
      questionContext.contextSnippet
        ? `- Cuplikan teks/rekaman: ${String(questionContext.contextSnippet).slice(0, 950)}`
        : ""
    );
  }

  if (Array.isArray(roundContext) && roundContext.length > 0) {
    baseRules.push(formatRoundBlock(roundContext));
  }

  return baseRules.filter(Boolean).join("\n");
}

function buildRoundEvalSystemInstruction() {
  return [
    "Kamu adalah Tutor Bahasa Inggris & USEPT pribadi yang sedang mengevaluasi hasil latihan siswa dalam format catatan evaluasi terurut yang hangat, santai, jernih, dan super enak dibaca serta disalin ke buku tulis.",
    "",
    "WAJIB IKUTI URUTAN & FORMAT PERSIS INI:",
    "1. Buka dengan 1 kalimat santai berisi skor (mis. 'Oke, ronde ini **3 dari 5 benar**! Yuk kita bedah satu per satu biar makin nempel:').",
    "2. Bahas soal secara berurutan dari No. 1 sampai soal terakhir. Pisahkan tiap nomor dengan garis `---`.",
    "3. Untuk setiap soal yang **SALAH** atau **KOSONG**, WAJIB gunakan urutan 4 tahap persis seperti ini:",
    "   **No. X** — Jawabanmu: `Y` | Benar: `Z. isi opsi benar` ❌",
    "   - **Arti kalimat:** *\"terjemahan bahasa Indonesia yang natural dari kalimat soal/pertanyaan + inti kalimat bukti (untuk Reading/Listening)\"*",
    "   - **Kosakata penting:**",
    "     - `kata penting 1` = arti Indonesia",
    "     - `kata penting 2` = arti Indonesia",
    "     - `kata penting 3` = arti Indonesia",
    "   - **Kunci memahami tipe soal ini:** jelaskan santai dalam 1–2 kalimat kenapa pilihan `Y` kurang pas dan apa kata pemicu/bukti nyata yang bikin `Z` benar (kalau pakai istilah seperti Verb/Noun/Adjective/V1/V3, selalu kasih artinya dalam kurung).",
    "   - **Catatan untuk ditulis:**",
    "   > Tulis 1–2 kalimat dengan bahasa ngobrol yang super santai ala tutor AI yang lagi ngajarin teman, siap langsung ditulis tangan di buku. Contoh gaya: Kalau ada kata saran/perintah/penting (`recommend, suggest, important`) lalu ada `that` + **orang**, kata kerja setelahnya **selalu bentuk dasar polos** (`take`, bukan `takes` dan bukan `to take`).",
    "4. Untuk setiap soal yang **BENAR**, tetap pakai urutan yang sama tapi lebih ringkas:",
    "   **No. X** — Jawabanmu: `Z. isi opsi benar` ✅",
    "   - **Arti singkat:** *\"terjemahan singkat kalimat soal\"* (plus 1–2 kata kunci seperti `word` = arti jika berguna)",
    "   - **Catatan untuk ditulis:**",
    "   > 1 kalimat santai tentang pola/kunci yang bikin jawaban ini tepat biar makin nempel.",
    "5. Tutup dengan 1 kalimat santai mengajak siswa tanya nomor yang masih bingung, atau ketik **lanjut** untuk 5 soal baru.",
    "6. Jangan pernah menyebut 'di bacaan sebelah kiri' atau kode teknis/database apa pun."
  ].join("\n");
}

async function callGeminiModel(
  apiKey,
  modelName,
  systemText,
  contents,
  { maxOutputTokens = 1600, timeoutMs = 18000, responseMimeType = null } = {}
) {
  const encodedModel = encodeURIComponent(modelName);
  const encodedKey = encodeURIComponent(apiKey);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent?key=${encodedKey}`;

  const generationConfig = {
    temperature: responseMimeType ? 0.35 : 0.4,
    maxOutputTokens
  };
  if (responseMimeType) {
    generationConfig.responseMimeType = responseMimeType;
  }

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents,
        generationConfig
      })
    });

    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
    return {
      ok: false,
      status: isTimeout ? 504 : 502,
      data: { error: { message: isTimeout ? "Waktu tunggu model habis" : err?.message || "Koneksi internet gagal" } }
    };
  }
}

async function runWithModelFallback({
  apiKey,
  systemText,
  contents,
  maxOutputTokens,
  timeoutMs,
  totalBudgetMs = 24000,
  responseMimeType = null,
  modelList = null
}) {
  const preferred = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const candidates = (modelList || [preferred, ...FALLBACK_MODELS]).filter(
    (v, i, arr) => Boolean(v) && arr.indexOf(v) === i
  );

  let lastErr = "Gagal menghubungi layanan Gemini.";
  let lastStatus = 502;
  const deadline = Date.now() + totalBudgetMs;

  for (const modelName of candidates) {
    const remaining = deadline - Date.now();
    if (remaining < 2500) break;
    const attemptTimeout = Math.min(timeoutMs, remaining);

    const resp = await callGeminiModel(apiKey, modelName, systemText, contents, {
      maxOutputTokens,
      timeoutMs: attemptTimeout,
      responseMimeType
    });

    if (resp.ok) {
      const reply =
        resp.data?.candidates?.[0]?.content?.parts
          ?.filter((p) => !p.thought && typeof p.text === "string")
          .map((p) => p.text)
          .join("")
          .trim() || "";

      if (!reply) {
        return {
          ok: false,
          status: 502,
          error: "Tutor AI tidak mengembalikan jawaban. Coba ulangi sebentar."
        };
      }
      return { ok: true, reply, model: modelName };
    }

    lastStatus = resp.status;
    lastErr = resp.data?.error?.message || `Gemini HTTP ${resp.status}`;

    if (resp.status !== 404 && resp.status !== 400 && resp.status !== 503 && resp.status !== 504) {
      break;
    }
  }

  if (lastStatus === 429) {
    return {
      ok: false,
      status: 429,
      error: "Server Gemini sedang sibuk / batas menit tercapai. Tunggu beberapa detik lalu coba lagi."
    };
  }
  if (lastStatus === 401 || lastStatus === 403) {
    return {
      ok: false,
      status: 502,
      error: "GEMINI_API_KEY di server tidak valid atau ditolak. Periksa kembali key di Environment Variables / .env."
    };
  }
  return { ok: false, status: 502, error: `Tutor AI sementara tidak tersedia (${lastErr}).` };
}

export async function askAiTutor({
  actorKey,
  message,
  history = [],
  questionContext = null,
  roundContext = null
}) {
  loadEnvFile(true);
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return {
      status: 503,
      error:
        "Tutor AI belum diaktifkan oleh admin (GEMINI_API_KEY belum diisi di Environment Variables / file .env)."
    };
  }

  const cleanMsg = String(message || "").trim();
  if (!cleanMsg) {
    return { status: 400, error: "Tulis pertanyaanmu terlebih dahulu." };
  }
  if (cleanMsg.length > 600) {
    return { status: 400, error: "Pertanyaan terlalu panjang (maksimal 600 karakter)." };
  }

  const beforeQuota = await getQuotaStatus(actorKey);
  if (beforeQuota.remaining <= 0) {
    return {
      status: 429,
      error: `Batas tanya Tutor AI hari ini (${beforeQuota.limit}x/hari) sudah tercapai. Lanjutkan besok ya!`,
      quota: beforeQuota
    };
  }

  const trimmedHistory = Array.isArray(history)
    ? history
        .slice(-8)
        .filter((m) => m && (m.role === "user" || m.role === "model") && String(m.text || "").trim())
        .map((m) => ({
          role: m.role,
          parts: [{ text: String(m.text).slice(0, 1200) }]
        }))
    : [];

  const contents = [...trimmedHistory, { role: "user", parts: [{ text: cleanMsg }] }];
  const systemText = buildSystemInstruction(questionContext, roundContext);

  const out = await runWithModelFallback({
    apiKey,
    systemText,
    contents,
    maxOutputTokens: 1600,
    timeoutMs: 12000,
    totalBudgetMs: 22000,
    modelList: FAST_EXPLAIN_MODELS
  });

  if (!out.ok) {
    return { status: out.status, error: out.error };
  }

  const afterQuota = await consumeQuota(actorKey);
  return {
    status: 200,
    data: {
      ok: true,
      reply: out.reply,
      model: out.model,
      quota: afterQuota
    }
  };
}

export async function evaluateRoundWithAi({ actorKey, items = [], label = "Latihan" }) {
  loadEnvFile(true);
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return {
      status: 503,
      error:
        "Tutor AI belum diaktifkan oleh admin (GEMINI_API_KEY belum diisi di Environment Variables / file .env)."
    };
  }

  if (!Array.isArray(items) || items.length === 0) {
    return { status: 400, error: "Daftar soal untuk dievaluasi masih kosong." };
  }

  const beforeQuota = await getQuotaStatus(actorKey);
  if (beforeQuota.remaining <= 0) {
    return {
      status: 429,
      error: `Batas Tutor AI hari ini (${beforeQuota.limit}x/hari) sudah tercapai. Lanjutkan besok ya!`,
      quota: beforeQuota
    };
  }

  const sliced = items.slice(0, 8);
  const correctCount = sliced.filter((it) => it.userAnswer && it.userAnswer === it.answer).length;
  const userPrompt = [
    `Tolong evaluasi hasil ronde "${String(label || "Latihan").slice(0, 60)}" ini (${correctCount} dari ${sliced.length} benar).`,
    formatRoundBlock(sliced)
  ].join("\n");

  const out = await runWithModelFallback({
    apiKey,
    systemText: buildRoundEvalSystemInstruction(),
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    maxOutputTokens: 3200,
    timeoutMs: 16000,
    totalBudgetMs: 26000,
    modelList: FAST_EXPLAIN_MODELS
  });

  if (!out.ok) {
    return { status: out.status, error: out.error };
  }

  const afterQuota = await consumeQuota(actorKey);
  return {
    status: 200,
    data: {
      ok: true,
      reply: out.reply,
      model: out.model,
      quota: afterQuota
    }
  };
}

// ================= Per-Question Deep Bespoke Explanation (Generate Once -> Cache Forever) =================
const inflightExplainMap = new Map();
const explainHourHits = new Map();
const MAX_NEW_EXPLAINS_PER_HOUR = 45;

function allowNewExplainHit(actorKey) {
  const hourBucket = `${new Date().toISOString().slice(0, 13)}::${actorKey || "anon"}`;
  const prefix = new Date().toISOString().slice(0, 13) + "::";
  for (const k of explainHourHits.keys()) {
    if (!k.startsWith(prefix)) explainHourHits.delete(k);
  }
  const cur = explainHourHits.get(hourBucket) || 0;
  if (cur >= MAX_NEW_EXPLAINS_PER_HOUR) return false;
  explainHourHits.set(hourBucket, cur + 1);
  return true;
}

function parseJsonLoose(raw) {
  const cleaned = String(raw || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");
    if (first >= 0 && last > first) {
      return JSON.parse(cleaned.slice(first, last + 1));
    }
    throw new Error("Invalid JSON from model");
  }
}

export function normalizeAiExplainPayload(rawObj, question) {
  if (!rawObj || typeof rawObj !== "object") return null;
  const translation = String(rawObj.translation || "").trim().slice(0, 600);
  const keyInsight = String(rawObj.keyInsight || rawObj.key_insight || "").trim().slice(0, 900);
  const casualNote = String(rawObj.casualNote || rawObj.casual_note || "").trim().slice(0, 700);
  if (!keyInsight && !casualNote) return null;

  const vocab = [];
  const seen = new Set();
  if (Array.isArray(rawObj.vocab)) {
    for (const v of rawObj.vocab) {
      const word = String(v?.word || v?.w || "").trim().slice(0, 60);
      const meaning = String(v?.meaning || v?.m || "").trim().slice(0, 120);
      if (!word || !meaning) continue;
      const k = word.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      vocab.push({ word, meaning });
      if (vocab.length >= 5) break;
    }
  }

  const optionTraps = {};
  const rawTraps = rawObj.optionTraps || rawObj.option_traps || {};
  if (rawTraps && typeof rawTraps === "object") {
    const ans = String(question?.answer || "").toUpperCase();
    for (const letter of ["A", "B", "C", "D", "E"]) {
      if (letter === ans) continue;
      if (question?.options?.[letter] === undefined) continue;
      const reason = String(rawTraps[letter] || rawTraps[letter.toLowerCase()] || "").trim();
      if (reason) optionTraps[letter] = reason.slice(0, 260);
    }
  }

  return {
    translation,
    vocab,
    keyInsight,
    optionTraps,
    casualNote: casualNote || keyInsight
  };
}

function buildDeepQuestionSystemPrompt() {
  return [
    "Kamu adalah Tutor Bahasa Inggris & USEPT (setara TOEFL ITP) yang benar-benar membaca dan mengerjakan soal seperti siswa terlebih dahulu, lalu membedah KHUSUS soal itu secara mendalam, natural, dan TIDAK PERNAH memakai kalimat template generik.",
    "Output WAJIB berupa 1 objek JSON valid (tanpa markdown fence, tanpa komentar) dengan struktur persis berikut:",
    "{",
    '  "translation": "Terjemahan bahasa Indonesia yang natural dan utuh dari kalimat soal (jika Structure/Written: kalimat setelah benar; jika Reading/Listening: pertanyaan + inti kalimat buktinya).",',
    '  "vocab": [ { "word": "kata/frasa Inggris penting di soal ini", "meaning": "arti bahasa Indonesia ringkas" } ],',
    '  "keyInsight": "Penjelasan spesifik 1-2 kalimat tentang apa kata pemicu / bukti nyata / makna pada soal INI yang membuat jawaban benar menang. Bila menyebut istilah grammar (Verb, Subject, Noun, Adjective, V1/V3), sertakan arti sederhananya dalam kurung.",',
    '  "optionTraps": { "A": "Alasan spesifik 1 kalimat kenapa opsi ini keliru/jebakan pada kalimat/teks INI", "...": "..." },',
    '  "casualNote": "1-2 kalimat gaya ngobrol santai ala tutor AI (seperti ngajarin teman) yang super gampang diingat & siap ditulis tangan di buku. Pakai tanda backtick (`kata`) pada kata kunci bahasa Inggris dan **tebal** pada inti aturan. Contoh gaya: Kalau ada kata saran/perintah (`recommend, suggest`) lalu `that` + **orang**, kata kerja setelahnya **selalu bentuk dasar polos** (`take`, bukan `takes` dan bukan `to take`)."',
    "}",
    "Aturan ketat:",
    "- `vocab` wajib berisi 3 sampai 4 kata/frasa Inggris yang BENAR-BENAR muncul di soal/teks/opsi ini dan paling membantu pemula memahami artinya.",
    "- `optionTraps` HANYA berisi huruf opsi yang SALAH (jangan masukkan huruf kunci jawaban benar).",
    "- DILARANG menulis frasa generik/template seperti 'bacaan sebelah kiri', 'ambil kata kunci lalu cocokkan', atau penjelasan umum yang bisa ditempel ke soal lain — semua isi harus merujuk langsung kata/konteks unik di soal INI."
  ].join("\n");
}

function buildDeepQuestionUserPrompt(question, passage, track) {
  const opts = question?.options || {};
  const optLines = ["A", "B", "C", "D", "E"]
    .filter((k) => opts[k] !== undefined)
    .map((k) => `  ${k}. ${opts[k]}`)
    .join("\n");

  const blocks = [
    `Bagian: ${question.section} (${question.patternTag || "-"})`,
    `Soal: ${question.prompt}`,
    `Pilihan:\n${optLines}`,
    `Kunci Jawaban Benar: ${question.answer} (${opts[question.answer] || ""})`
  ];

  if (question.quickNote) {
    blocks.push(`Petunjuk awal (boleh diperdalam, jangan disalin kaku): ${question.quickNote}`);
  }
  if (passage?.paragraphs?.length) {
    const body = passage.paragraphs
      .map((p, idx) => `[Paragraf ${idx + 1}] ${p}`)
      .join("\n")
      .slice(0, 1600);
    blocks.push(`Teks Bacaan (${passage.title || ""}):\n${body}`);
  } else if (track?.lines?.length) {
    const body = track.lines
      .map((l) => `${l.speaker}: ${l.text}`)
      .join("\n")
      .slice(0, 1200);
    blocks.push(`Transkrip Audio (${track.title || ""}):\n${body}`);
  }

  return blocks.join("\n\n");
}

export async function generateQuestionExplanation({
  question,
  passage = null,
  track = null,
  actorKey = "anon"
}) {
  if (!question?.id) {
    return { status: 400, error: "ID soal tidak valid." };
  }

  // 1. Instant hit from pre-enriched corpus DB
  if (question.aiExplain && typeof question.aiExplain === "object") {
    return {
      status: 200,
      data: {
        ok: true,
        questionId: question.id,
        aiExplain: question.aiExplain,
        cached: true,
        source: "corpus"
      }
    };
  }

  // 2. Instant hit from permanent Turso / SQLite shared cache
  try {
    const cached = await getCachedExplanation(question.id);
    if (cached) {
      return {
        status: 200,
        data: {
          ok: true,
          questionId: question.id,
          aiExplain: cached,
          cached: true,
          source: "cache"
        }
      };
    }
  } catch {
    // Continue to live generation if cache read temporarily fails
  }

  loadEnvFile(true);
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return {
      status: 503,
      error: "Tutor AI belum dikonfigurasi di server."
    };
  }

  // 3. Coalesce concurrent requests for the same questionId
  if (inflightExplainMap.has(question.id)) {
    return inflightExplainMap.get(question.id);
  }

  if (!allowNewExplainHit(actorKey)) {
    return {
      status: 429,
      error: "Batas bedah soal baru per jam tercapai sementara. Coba lagi sebentar ya."
    };
  }

  const promise = (async () => {
    const out = await runWithModelFallback({
      apiKey,
      systemText: buildDeepQuestionSystemPrompt(),
      contents: [{ role: "user", parts: [{ text: buildDeepQuestionUserPrompt(question, passage, track) }] }],
      maxOutputTokens: 850,
      timeoutMs: 8500,
      totalBudgetMs: 14000,
      responseMimeType: "application/json",
      modelList: FAST_EXPLAIN_MODELS
    });

    if (!out.ok) {
      return { status: out.status, error: out.error };
    }

    let normalized = null;
    try {
      const parsed = parseJsonLoose(out.reply);
      normalized = normalizeAiExplainPayload(parsed, question);
    } catch {
      normalized = null;
    }

    if (!normalized) {
      return { status: 502, error: "Format bedahan AI tidak valid. Coba ulangi sebentar." };
    }

    // Save permanently to Turso / SQLite so EVERY future user gets it instantly at 0 API cost
    try {
      await saveCachedExplanation(question.id, normalized, out.model);
    } catch (err) {
      console.error("[useptin:save-explain-cache]", err);
    }

    return {
      status: 200,
      data: {
        ok: true,
        questionId: question.id,
        aiExplain: normalized,
        cached: false,
        source: "generated",
        model: out.model
      }
    };
  })();

  inflightExplainMap.set(question.id, promise);
  try {
    return await promise;
  } finally {
    inflightExplainMap.delete(question.id);
  }
}
