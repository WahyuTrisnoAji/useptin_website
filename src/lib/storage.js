import { STARTER_VOCAB } from "../data/starterVocab.js";

const GUEST_STORAGE_KEY = "usept_workspace_v2";
const AUTH_SESSION_KEY = "usept_auth_session_v1";

function keyForUser(username) {
  const clean = String(username || "").trim().toLowerCase();
  return clean ? `${GUEST_STORAGE_KEY}::user::${clean}` : GUEST_STORAGE_KEY;
}

export function createDefaultState() {
  return {
    theme: "light",
    targetScore: 400,
    questionStats: {},
    personalNotes: {},
    history: [],
    vocab: STARTER_VOCAB.map((v, i) => ({
      id: `sv_${i}`,
      word: v.word,
      meaning: v.meaning,
      category: v.category || "Umum",
      mastered: Boolean(v.mastered)
    }))
  };
}

export function normalizeState(parsed) {
  const base = createDefaultState();
  if (!parsed || typeof parsed !== "object") return base;
  return {
    ...base,
    ...parsed,
    theme: parsed.theme === "dark" ? "dark" : "light",
    targetScore: Number(parsed.targetScore) || base.targetScore,
    questionStats: parsed.questionStats && typeof parsed.questionStats === "object" ? parsed.questionStats : {},
    personalNotes: parsed.personalNotes && typeof parsed.personalNotes === "object" ? parsed.personalNotes : {},
    history: Array.isArray(parsed.history) ? parsed.history : [],
    vocab: Array.isArray(parsed.vocab) && parsed.vocab.length > 0 ? parsed.vocab : base.vocab
  };
}

export function loadState(username = null) {
  try {
    const raw = localStorage.getItem(keyForUser(username));
    if (!raw) return createDefaultState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return createDefaultState();
  }
}

export function saveState(state, username = null) {
  try {
    localStorage.setItem(keyForUser(username), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAuthSession() {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.token || !parsed?.username) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveAuthSession(auth) {
  try {
    if (!auth) {
      localStorage.removeItem(AUTH_SESSION_KEY);
      return;
    }
    localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(auth));
  } catch {
    // Ignore storage errors
  }
}
