import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

/**
 * Minimal zero-dependency .env loader (does not overwrite existing process.env).
 */
export function loadEnvFile() {
  const envPath = path.join(ROOT_DIR, ".env");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && !process.env[key]) {
      process.env[key] = val;
    }
  }
}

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

const DAILY_LIMIT = Math.max(5, Math.min(200, Number(process.env.AI_DAILY_LIMIT) || 25));

// In-memory daily quota tracker keyed by "YYYY-MM-DD::actorKey"
const quotaMap = new Map();

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function getQuotaStatus(actorKey) {
  const bucket = `${todayKey()}::${actorKey || "anon"}`;
  const used = quotaMap.get(bucket) || 0;
  return {
    used,
    limit: DAILY_LIMIT,
    remaining: Math.max(0, DAILY_LIMIT - used)
  };
}

function consumeQuota(actorKey) {
  const day = todayKey();
  // Opportunistic cleanup of old days
  for (const k of quotaMap.keys()) {
    if (!k.startsWith(day + "::")) quotaMap.delete(k);
  }
  const bucket = `${day}::${actorKey || "anon"}`;
  const used = (quotaMap.get(bucket) || 0) + 1;
  quotaMap.set(bucket, used);
  return {
    used,
    limit: DAILY_LIMIT,
    remaining: Math.max(0, DAILY_LIMIT - used)
  };
}

export function getAiConfigStatus(actorKey = "anon") {
  loadEnvFile();
  const hasKey = Boolean((process.env.GEMINI_API_KEY || "").trim());
  return {
    configured: hasKey,
    provider: "Google Gemini",
    model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
    quota: getQuotaStatus(actorKey)
  };
}

function buildSystemInstruction(questionContext) {
  const baseRules = [
    "Kamu adalah Tutor Bahasa Inggris & USEPT (setara TOEFL ITP) yang sabar, ringkas, dan menjelaskan dengan bahasa Indonesia sehari-hari yang mudah dipahami mahasiswa pemula.",
    "Aturan gaya jawaban:",
    "1. Jawab singkat dan langsung ke inti (maksimal 3–5 kalimat pendek atau poin ringkas, jangan membuat tembok teks).",
    "2. Jika menyebut istilah grammar (Verb, Subject, Noun, Adjective, Adverb, V1/V2/V3/V-ing), selalu sertakan arti sederhananya dalam tanda kurung.",
    "3. Gunakan **tebal** hanya pada kata kunci pembeda agar mata mudah memindai.",
    "4. BATAS TOPIK KETAT: Kamu HANYA membantu belajar bahasa Inggris, kosakata, tata bahasa, bacaan, listening, dan strategi skor USEPT/TOEFL. Jika pengguna bertanya di luar topik (coding, matematika, curhat, politik, tugas mata kuliah lain), tolak singkat dengan sopan dan ajak kembali ke latihan bahasa Inggris."
  ];

  if (questionContext && questionContext.prompt) {
    const opts = questionContext.options || {};
    const optStr = ["A", "B", "C", "D"]
      .filter((k) => opts[k])
      .map((k) => `${k}. ${opts[k]}`)
      .join(" | ");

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
        ? `- Cuplikan teks/rekaman: ${String(questionContext.contextSnippet).slice(0, 900)}`
        : ""
    );
  }

  return baseRules.filter(Boolean).join("\n");
}

async function callGeminiModel(apiKey, modelName, systemText, contents) {
  const encodedModel = encodeURIComponent(modelName);
  const encodedKey = encodeURIComponent(apiKey);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent?key=${encodedKey}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(18000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 1600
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

export async function askAiTutor({ actorKey, message, history = [], questionContext = null }) {
  loadEnvFile();
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return {
      status: 503,
      error:
        "Tutor AI belum diaktifkan oleh admin (GEMINI_API_KEY belum diisi di file .env server)."
    };
  }

  const cleanMsg = String(message || "").trim();
  if (!cleanMsg) {
    return { status: 400, error: "Tulis pertanyaanmu terlebih dahulu." };
  }
  if (cleanMsg.length > 600) {
    return { status: 400, error: "Pertanyaan terlalu panjang (maksimal 600 karakter)." };
  }

  const beforeQuota = getQuotaStatus(actorKey);
  if (beforeQuota.remaining <= 0) {
    return {
      status: 429,
      error: `Batas tanya Tutor AI hari ini (${beforeQuota.limit}x/hari) sudah tercapai. Lanjutkan besok ya!`,
      quota: beforeQuota
    };
  }

  const trimmedHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .filter((m) => m && (m.role === "user" || m.role === "model") && String(m.text || "").trim())
        .map((m) => ({
          role: m.role,
          parts: [{ text: String(m.text).slice(0, 800) }]
        }))
    : [];

  const contents = [...trimmedHistory, { role: "user", parts: [{ text: cleanMsg }] }];
  const systemText = buildSystemInstruction(questionContext);

  const preferred = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const candidates = [preferred, ...FALLBACK_MODELS].filter(
    (v, i, arr) => Boolean(v) && arr.indexOf(v) === i
  );

  let lastErr = "Gagal menghubungi layanan Gemini.";
  let lastStatus = 502;

  for (const modelName of candidates) {
    const resp = await callGeminiModel(apiKey, modelName, systemText, contents);
    if (resp.ok) {
      const reply =
        resp.data?.candidates?.[0]?.content?.parts
          ?.filter((p) => !p.thought && typeof p.text === "string")
          .map((p) => p.text)
          .join("")
          .trim() || "";

      if (!reply) {
        return {
          status: 502,
          error: "Tutor AI tidak mengembalikan jawaban. Coba ulangi pertanyaanmu."
        };
      }

      const afterQuota = consumeQuota(actorKey);
      return {
        status: 200,
        data: {
          ok: true,
          reply,
          model: modelName,
          quota: afterQuota
        }
      };
    }

    lastStatus = resp.status;
    lastErr = resp.data?.error?.message || `Gemini HTTP ${resp.status}`;

    // Cascade to next model on unsupported/not-found (404/400), high demand (503), or timeout (504)
    if (resp.status !== 404 && resp.status !== 400 && resp.status !== 503 && resp.status !== 504) {
      break;
    }
  }

  if (lastStatus === 429) {
    return {
      status: 429,
      error: "Server Gemini sedang sibuk / batas menit tercapai. Tunggu beberapa detik lalu coba lagi."
    };
  }
  if (lastStatus === 401 || lastStatus === 403) {
    return {
      status: 502,
      error: "GEMINI_API_KEY di server tidak valid atau ditolak. Periksa kembali key di .env."
    };
  }

  return { status: 502, error: `Tutor AI sementara tidak tersedia (${lastErr}).` };
}
