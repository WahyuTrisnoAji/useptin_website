import {
  LISTENING_TRACKS as FALLBACK_TRACKS,
  READING_PASSAGES as FALLBACK_PASSAGES,
  QUESTIONS as FALLBACK_QUESTIONS
} from "../data/questions.js";
import { STARTER_VOCAB } from "../data/starterVocab.js";
import { buildQuestionSet } from "./quizBuilder.js";

async function apiJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function getFallbackMeta() {
  return {
    backendOnline: false,
    totalQuestions: FALLBACK_QUESTIONS.length,
    counts: {
      structure: FALLBACK_QUESTIONS.filter((q) => q.section === "structure").length,
      written: FALLBACK_QUESTIONS.filter((q) => q.section === "written").length,
      listening: FALLBACK_QUESTIONS.filter((q) => q.section === "listening").length,
      reading: FALLBACK_QUESTIONS.filter((q) => q.section === "reading").length
    },
    difficultyCounts: { standard: FALLBACK_QUESTIONS.length, hard: 0 },
    totalPassages: Object.keys(FALLBACK_PASSAGES).length,
    totalTracks: Object.keys(FALLBACK_TRACKS).length,
    dictionarySize: STARTER_VOCAB.length,
    sources: []
  };
}

export async function fetchMeta() {
  try {
    const data = await apiJson("/api/meta");
    return { ...data, backendOnline: true };
  } catch {
    return getFallbackMeta();
  }
}

export async function fetchDictionary() {
  try {
    const data = await apiJson("/api/dictionary");
    return data.entries || [];
  } catch {
    return STARTER_VOCAB.map((v) => ({ word: v.word, meaning: v.meaning, category: v.category }));
  }
}

export async function fetchQuizBundle({
  topic,
  count,
  difficulty = "all",
  excludeIds = [],
  includeIds = [],
  stats = {},
  token = null,
  clientId = null
}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const payload = JSON.stringify({ topic, count, difficulty, excludeIds, includeIds, clientId });

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const data = await apiJson("/api/quiz", {
        method: "POST",
        cache: "no-store",
        headers,
        body: payload
      });
      if (Array.isArray(data.questions)) {
        return { ...data, isOfflineFallback: false };
      }
    } catch {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 450));
      }
    }
  }

  // Graceful offline fallback using built-in curated questions only after retry fails
  const questions = buildQuestionSet({
    corpus: { questions: FALLBACK_QUESTIONS, tracks: FALLBACK_TRACKS, passages: FALLBACK_PASSAGES },
    topic,
    count,
    stats,
    preferUnseen: true
  });
  return {
    questions,
    tracks: FALLBACK_TRACKS,
    passages: FALLBACK_PASSAGES,
    cycleReset: false,
    isOfflineFallback: true
  };
}

export async function fetchQuestionsByIds(ids) {
  if (!Array.isArray(ids) || ids.length === 0) {
    return { questions: [], tracks: {}, passages: {} };
  }
  try {
    return await apiJson("/api/questions/by-ids", {
      method: "POST",
      body: JSON.stringify({ ids })
    });
  } catch {
    const set = new Set(ids);
    return {
      questions: FALLBACK_QUESTIONS.filter((q) => set.has(q.id)),
      tracks: FALLBACK_TRACKS,
      passages: FALLBACK_PASSAGES
    };
  }
}

export function sendAttempts(clientId, attempts) {
  fetch("/api/attempts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId, attempts })
  }).catch(() => {});
}

// ================= User Profile Auth & Sync =================
async function authJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) {
    const err = new Error(data.error || `Gagal menghubungi server (HTTP ${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function registerProfile({ username, pin, initialState, clientId }) {
  return authJson("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ username, pin, initialState, clientId })
  });
}

export async function loginProfile({ username, pin, clientId }) {
  return authJson("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, pin, clientId })
  });
}

export async function fetchMyProfile(token) {
  return authJson("/api/profile/me", {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` }
  });
}

export async function syncProfileState(token, state) {
  return authJson("/api/profile/sync", {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ state })
  });
}

export async function logoutProfile(token) {
  if (!token) return;
  await fetch("/api/auth/logout", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` }
  }).catch(() => {});
}

// ================= Contextual AI Tutor =================
export async function fetchAiStatus({ token, clientId } = {}) {
  try {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const qs = clientId ? `?clientId=${encodeURIComponent(clientId)}` : "";
    const res = await fetch(`/api/ai/status${qs}`, { headers });
    if (!res.ok) {
      return { configured: false, serverUnavailable: true, httpStatus: res.status };
    }
    const data = await res.json();
    if (typeof data.configured !== "boolean") {
      return { configured: false, serverUnavailable: true, httpStatus: res.status };
    }
    return data;
  } catch {
    return { configured: false, serverUnavailable: true, httpStatus: 0 };
  }
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetch(url, { ...options, signal: controller?.signal });
  } catch (err) {
    if (err?.name === "AbortError") {
      const te = new Error("Waktu tunggu server habis. Coba ulangi sebentar ya.");
      te.status = 504;
      throw te;
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function sendAiTutorMessage({
  token,
  clientId,
  message,
  history = [],
  questionContext = null,
  roundContext = null
}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchWithTimeout(
    "/api/ai/chat",
    {
      method: "POST",
      headers,
      body: JSON.stringify({ clientId, message, history, questionContext, roundContext })
    },
    25000
  );
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) {
    const err = new Error(data.error || `Gagal menghubungi Tutor AI (HTTP ${res.status})`);
    err.status = res.status;
    err.quota = data.quota;
    throw err;
  }
  return data;
}

export async function requestAiRoundEvaluation({ token, clientId, items = [], label = "Latihan" }) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchWithTimeout(
    "/api/ai/evaluate-round",
    {
      method: "POST",
      headers,
      body: JSON.stringify({ clientId, items, label })
    },
    28000
  );
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) {
    const err = new Error(data.error || `Gagal mengevaluasi ronde (HTTP ${res.status})`);
    err.status = res.status;
    err.quota = data.quota;
    throw err;
  }
  return data;
}

const clientExplainCache = new Map();

export async function requestQuestionExplanation({ token, clientId, questionId } = {}) {
  const id = String(questionId || "").trim();
  if (!id) throw new Error("ID soal tidak valid.");
  if (clientExplainCache.has(id)) {
    return { ok: true, questionId: id, aiExplain: clientExplainCache.get(id), cached: true };
  }

  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchWithTimeout(
    "/api/ai/explain-question",
    {
      method: "POST",
      headers,
      body: JSON.stringify({ clientId, questionId: id })
    },
    15000
  );
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok || !data?.aiExplain) {
    const err = new Error(data.error || `Gagal membedah soal (HTTP ${res.status})`);
    err.status = res.status;
    throw err;
  }
  clientExplainCache.set(id, data.aiExplain);
  return data;
}

// ================= Persistent Test History API (Turso / SQLite) =================
function buildOwnerHeaders(token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function fetchTestHistory({ token, clientId } = {}) {
  try {
    const qs = clientId ? `?clientId=${encodeURIComponent(clientId)}` : "";
    const res = await fetch(`/api/history${qs}`, {
      method: "GET",
      headers: buildOwnerHeaders(token)
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return null;
  }
}

export async function saveTestHistory({ token, clientId, entry } = {}) {
  try {
    const res = await fetch("/api/history", {
      method: "POST",
      headers: buildOwnerHeaders(token),
      body: JSON.stringify({ ...entry, clientId })
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.item || null;
  } catch {
    return null;
  }
}

export async function fetchTestHistoryDetail({ token, clientId, historyId } = {}) {
  const qs = clientId ? `?clientId=${encodeURIComponent(clientId)}` : "";
  const res = await fetch(`/api/history/${encodeURIComponent(historyId)}${qs}`, {
    method: "GET",
    headers: buildOwnerHeaders(token)
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok || !data?.evaluation) {
    throw new Error(data.error || "Gagal memuat detail riwayat tes.");
  }
  return data.evaluation;
}

export async function deleteTestHistoryItem({ token, clientId, historyId } = {}) {
  const qs = clientId ? `?clientId=${encodeURIComponent(clientId)}` : "";
  const res = await fetch(`/api/history/${encodeURIComponent(historyId)}${qs}`, {
    method: "DELETE",
    headers: buildOwnerHeaders(token)
  });
  if (!res.ok) throw new Error("Gagal menghapus riwayat tes.");
  return true;
}

export async function clearAllTestHistory({ token, clientId } = {}) {
  const qs = clientId ? `?clientId=${encodeURIComponent(clientId)}` : "";
  const res = await fetch(`/api/history${qs}`, {
    method: "DELETE",
    headers: buildOwnerHeaders(token)
  });
  if (!res.ok) throw new Error("Gagal menghapus semua riwayat tes.");
  return true;
}
