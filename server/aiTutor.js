import { loadEnvFile } from "./env.js";
import { getStoredAiUsage, incrementStoredAiUsage } from "./userStore.js";

loadEnvFile();

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-4-hydrogen";
const FALLBACK_MODELS = [
  DEFAULT_MODEL,
  "gemini-4-hydrogen",
  "gemini-4-neon",
  "gemini-3.8-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-flash-latest"
].filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i);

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

async function callGeminiModel(apiKey, modelName, systemText, contents, { maxOutputTokens = 1600, timeoutMs = 18000 } = {}) {
  const encodedModel = encodeURIComponent(modelName);
  const encodedKey = encodeURIComponent(apiKey);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent?key=${encodedKey}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens
        }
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

async function runWithModelFallback({ apiKey, systemText, contents, maxOutputTokens, timeoutMs }) {
  const preferred = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const candidates = [preferred, ...FALLBACK_MODELS].filter(
    (v, i, arr) => Boolean(v) && arr.indexOf(v) === i
  );

  let lastErr = "Gagal menghubungi layanan Gemini.";
  let lastStatus = 502;

  for (const modelName of candidates) {
    const resp = await callGeminiModel(apiKey, modelName, systemText, contents, {
      maxOutputTokens,
      timeoutMs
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
    maxOutputTokens: 1800,
    timeoutMs: 20000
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
    maxOutputTokens: 4000,
    timeoutMs: 32000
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
