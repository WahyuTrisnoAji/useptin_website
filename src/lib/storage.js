import { STARTER_VOCAB } from "../data/starterVocab.js";

const GUEST_STORAGE_KEY = "usept_workspace_v2";
const AUTH_SESSION_KEY = "usept_auth_session_v1";
const TUTOR_CHAT_KEY = "usept_tutor_chat_v1";

function keyForUser(username) {
  const clean = String(username || "").trim().toLowerCase();
  return clean ? `${GUEST_STORAGE_KEY}::user::${clean}` : GUEST_STORAGE_KEY;
}

function chatKeyForUser(username) {
  const clean = String(username || "").trim().toLowerCase();
  return clean ? `${TUTOR_CHAT_KEY}::user::${clean}` : TUTOR_CHAT_KEY;
}

export function createDefaultState() {
  return {
    theme: "light",
    targetScore: 400,
    questionStats: {},
    seenIds: [],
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
  const questionStats =
    parsed.questionStats && typeof parsed.questionStats === "object" ? parsed.questionStats : {};
  const rawSeen = Array.isArray(parsed.seenIds) ? parsed.seenIds : [];
  const mergedSeen = [...new Set([...Object.keys(questionStats), ...rawSeen.map((x) => String(x || "").trim()).filter(Boolean)])];

  return {
    ...base,
    ...parsed,
    theme: parsed.theme === "dark" ? "dark" : "light",
    targetScore: Number(parsed.targetScore) || base.targetScore,
    questionStats,
    seenIds: mergedSeen,
    personalNotes: parsed.personalNotes && typeof parsed.personalNotes === "object" ? parsed.personalNotes : {},
    history: Array.isArray(parsed.history) ? parsed.history : [],
    vocab: Array.isArray(parsed.vocab) && parsed.vocab.length > 0 ? parsed.vocab : base.vocab
  };
}

/**
 * Safely merges local cached state with server state so finishing a test and immediately
 * closing the tab before debounced sync NEVER loses newly recorded answers/stats.
 */
export function mergeProfileStates(localRaw, serverRaw) {
  const local = normalizeState(localRaw);
  const server = normalizeState(serverRaw);

  const mergedStats = { ...server.questionStats };
  for (const [qid, lSt] of Object.entries(local.questionStats || {})) {
    const sSt = mergedStats[qid];
    if (!sSt || (Number(lSt?.attempts) || 0) > (Number(sSt?.attempts) || 0)) {
      mergedStats[qid] = lSt;
    }
  }

  const mergedNotes = { ...server.personalNotes };
  for (const [qid, txt] of Object.entries(local.personalNotes || {})) {
    if (String(txt || "").trim() && !String(mergedNotes[qid] || "").trim()) {
      mergedNotes[qid] = txt;
    }
  }

  const mergedSeen = [
    ...new Set([
      ...Object.keys(mergedStats),
      ...(server.seenIds || []),
      ...(local.seenIds || [])
    ])
  ];

  // Merge vocab by lowercase word
  const vocabMap = new Map();
  for (const v of [...(server.vocab || []), ...(local.vocab || [])]) {
    const key = String(v?.word || "").trim().toLowerCase();
    if (!key) continue;
    if (!vocabMap.has(key)) vocabMap.set(key, v);
  }

  // Prefer longer history array (deduped by label+date+correct+total)
  const histSeen = new Set();
  const mergedHistory = [];
  for (const h of [...(server.history || []), ...(local.history || [])]) {
    const sig = `${h?.label}|${h?.date}|${h?.correct}/${h?.total}`;
    if (!histSeen.has(sig)) {
      histSeen.add(sig);
      mergedHistory.push(h);
    }
  }

  return normalizeState({
    ...server,
    questionStats: mergedStats,
    seenIds: mergedSeen,
    personalNotes: mergedNotes,
    vocab: Array.from(vocabMap.values()),
    history: mergedHistory.slice(-200)
  });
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

export function loadTutorChat(username = null) {
  try {
    const raw = localStorage.getItem(chatKeyForUser(username));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveTutorChat(messages, username = null) {
  try {
    if (!Array.isArray(messages) || messages.length === 0) {
      localStorage.removeItem(chatKeyForUser(username));
      return;
    }
    // Keep last 20 messages cleanly within localStorage quota
    localStorage.setItem(chatKeyForUser(username), JSON.stringify(messages.slice(-20)));
  } catch {
    // Ignore storage quota errors
  }
}
