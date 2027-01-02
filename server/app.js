import fs from "fs";
import path from "path";
import crypto from "crypto";
import express from "express";
import cors from "cors";
import { loadEnvFile, ROOT_DIR } from "./env.js";
import {
  getDb,
  queryAll,
  queryOne,
  formatQuestionRow,
  formatPassageRow,
  formatTrackRow,
  appendAttempts
} from "./db.js";
import {
  getStorageMode,
  registerUser,
  loginUser,
  resolveSessionUser,
  syncUserState,
  logoutSession,
  getCachedExplanations,
  saveTestHistoryEntry,
  listTestHistory,
  getTestHistoryEntry,
  deleteTestHistoryEntry,
  clearTestHistory,
  migrateGuestHistoryToUser,
  getOwnerHistoryQuestionIds
} from "./userStore.js";
import {
  getAiConfigStatus,
  askAiTutor,
  evaluateRoundWithAi,
  generateQuestionExplanation
} from "./aiTutor.js";

loadEnvFile();

const app = express();

app.disable("x-powered-by");
app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Baseline security headers on all responses
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

// Prevent browser/proxy caching on auth, profile, AI, and health API endpoints
function noStore(_req, res, next) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");
  next();
}

function sendServerError(res, context, err) {
  console.error(`[useptin:${context}]`, err);
  return res.status(500).json({
    ok: false,
    error: "Terjadi gangguan sementara pada server. Silakan coba lagi sebentar."
  });
}

function extractClientIp(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return (fwd || String(req.socket?.remoteAddress || "")).slice(0, 64);
}

// Clean JSON 400 on malformed request body
app.use((err, _req, res, next) => {
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ ok: false, error: "Format JSON tidak valid" });
  }
  return next(err);
});

// ================= Helper: Hydrate passages & tracks for chosen questions =================
function hydrateBundle(db, questionRows) {
  const questions = questionRows.map(formatQuestionRow);

  const passageIds = [...new Set(questions.map((q) => q.passageId).filter(Boolean))];
  const trackIds = [...new Set(questions.map((q) => q.trackId).filter(Boolean))];

  const passages = {};
  if (passageIds.length > 0) {
    const ph = passageIds.map(() => "?").join(",");
    for (const row of queryAll(db, `SELECT * FROM passages WHERE id IN (${ph})`, passageIds)) {
      passages[row.id] = formatPassageRow(row);
    }
  }

  const tracks = {};
  if (trackIds.length > 0) {
    const ph = trackIds.map(() => "?").join(",");
    for (const row of queryAll(db, `SELECT * FROM audio_tracks WHERE id IN (${ph})`, trackIds)) {
      tracks[row.id] = formatTrackRow(row);
    }
  }

  return { questions, passages, tracks };
}

function shuffleArray(items) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickDiverseRows(rows, count) {
  if (count <= 0 || rows.length === 0) return [];
  const picked = [];
  const pickedIds = new Set();
  const usedTags = new Set();

  // Pass 1: maximize topic/pattern variety strictly within this pool
  for (const r of rows) {
    if (picked.length >= count) break;
    if (!usedTags.has(r.pattern_tag)) {
      picked.push(r);
      pickedIds.add(r.id);
      usedTags.add(r.pattern_tag);
    }
  }
  // Pass 2: fill remaining strictly from the SAME pool
  for (const r of rows) {
    if (picked.length >= count) break;
    if (!pickedIds.has(r.id)) {
      picked.push(r);
      pickedIds.add(r.id);
    }
  }
  return picked;
}

function selectBySection(db, section, count, difficulty, excludeSet) {
  const diffClause = difficulty && difficulty !== "all" ? "AND difficulty = ?" : "";
  const params = difficulty && difficulty !== "all" ? [section, difficulty] : [section];

  // Fetch ALL rows for this section/level (never pre-LIMIT before excluding seen!)
  const allRows = shuffleArray(
    queryAll(db, `SELECT * FROM questions WHERE section = ? ${diffClause}`, params)
  );

  const unseen = allRows.filter((r) => !excludeSet.has(r.id));
  const seen = allRows.filter((r) => excludeSet.has(r.id));

  // STRICT ZERO-REPEAT: Exhaust 100% of unseen questions BEFORE ever touching seen!
  const picked = pickDiverseRows(unseen, count);
  let cycleReset = false;
  if (picked.length < count && seen.length > 0) {
    cycleReset = true;
    const needed = count - picked.length;
    const seenPick = pickDiverseRows(seen, needed);
    picked.push(...seenPick);
  }
  return { rows: picked, unseenLeft: Math.max(0, unseen.length - picked.length), totalPool: allRows.length, cycleReset };
}

function selectReadingGrouped(db, count, difficulty, excludeSet) {
  const diffClause = difficulty && difficulty !== "all" ? "WHERE difficulty = ?" : "";
  const params = difficulty && difficulty !== "all" ? [difficulty] : [];
  const pRows = shuffleArray(queryAll(db, `SELECT id FROM passages ${diffClause}`, params));

  const fullUnseenGroups = [];
  const partialUnseenGroups = [];
  const fullySeenGroups = [];
  let totalPool = 0;
  let totalUnseen = 0;

  for (const p of pRows) {
    const qs = queryAll(db, "SELECT * FROM questions WHERE passage_id = ? ORDER BY id", [p.id]);
    if (qs.length === 0) continue;
    totalPool += qs.length;
    const unseenQs = qs.filter((q) => !excludeSet.has(q.id));
    totalUnseen += unseenQs.length;

    if (unseenQs.length === qs.length) {
      fullUnseenGroups.push(unseenQs);
    } else if (unseenQs.length > 0) {
      // Only take the UNSEEN questions from partially completed passages (zero repeats!)
      partialUnseenGroups.push(unseenQs);
    } else {
      fullySeenGroups.push(qs);
    }
  }

  const picked = [];
  for (const group of fullUnseenGroups.concat(partialUnseenGroups)) {
    if (picked.length >= count) break;
    for (const q of group) {
      if (picked.length < count) picked.push(q);
    }
  }

  let cycleReset = false;
  if (picked.length < count && fullySeenGroups.length > 0) {
    cycleReset = true;
    for (const group of fullySeenGroups) {
      if (picked.length >= count) break;
      for (const q of group) {
        if (picked.length < count) picked.push(q);
      }
    }
  }
  return { rows: picked, unseenLeft: Math.max(0, totalUnseen - picked.length), totalPool, cycleReset };
}

function selectListeningBalanced(db, count, difficulty, excludeSet) {
  const diffClause = difficulty && difficulty !== "all" ? "WHERE difficulty = ?" : "";
  const params = difficulty && difficulty !== "all" ? [difficulty] : [];
  const tRows = queryAll(db, `SELECT id, part FROM audio_tracks ${diffClause}`, params);

  const dialogues = shuffleArray(tRows.filter((t) => t.part !== "Part C"));
  const lectures = shuffleArray(tRows.filter((t) => t.part === "Part C"));

  const interleaved = [];
  let di = 0;
  let li = 0;
  while (di < dialogues.length || li < lectures.length) {
    if (di < dialogues.length) interleaved.push(dialogues[di++]);
    if (di < dialogues.length) interleaved.push(dialogues[di++]);
    if (li < lectures.length) interleaved.push(lectures[li++]);
  }

  const fullUnseenGroups = [];
  const partialUnseenGroups = [];
  const fullySeenGroups = [];
  let totalPool = 0;
  let totalUnseen = 0;

  for (const t of interleaved) {
    const qs = queryAll(db, "SELECT * FROM questions WHERE track_id = ? ORDER BY id", [t.id]);
    if (qs.length === 0) continue;
    totalPool += qs.length;
    const unseenQs = qs.filter((q) => !excludeSet.has(q.id));
    totalUnseen += unseenQs.length;

    if (unseenQs.length === qs.length) {
      fullUnseenGroups.push(unseenQs);
    } else if (unseenQs.length > 0) {
      partialUnseenGroups.push(unseenQs);
    } else {
      fullySeenGroups.push(qs);
    }
  }

  const picked = [];
  for (const group of fullUnseenGroups.concat(partialUnseenGroups)) {
    if (picked.length >= count) break;
    for (const q of group) {
      if (picked.length < count) picked.push(q);
    }
  }

  let cycleReset = false;
  if (picked.length < count && fullySeenGroups.length > 0) {
    cycleReset = true;
    for (const group of fullySeenGroups) {
      if (picked.length >= count) break;
      for (const q of group) {
        if (picked.length < count) picked.push(q);
      }
    }
  }
  return { rows: picked, unseenLeft: Math.max(0, totalUnseen - picked.length), totalPool, cycleReset };
}

// ================= API Routes =================
app.get("/api/health", noStore, async (_req, res) => {
  try {
    const db = await getDb();
    const totalQuestions = queryOne(db, "SELECT COUNT(*) AS c FROM questions")?.c || 0;
    res.json({
      ok: true,
      app: "useptin",
      totalQuestions,
      storageMode: getStorageMode(),
      aiConfigured: Boolean((process.env.GEMINI_API_KEY || "").trim())
    });
  } catch (err) {
    sendServerError(res, "health", err);
  }
});

app.get("/api/meta", async (_req, res) => {
  try {
    const db = await getDb();
    const secRows = queryAll(db, "SELECT section, COUNT(*) AS c FROM questions GROUP BY section");
    const diffRows = queryAll(db, "SELECT difficulty, COUNT(*) AS c FROM questions GROUP BY difficulty");
    const counts = { structure: 0, written: 0, listening: 0, reading: 0 };
    for (const r of secRows) counts[r.section] = r.c;

    const difficultyCounts = { standard: 0, hard: 0 };
    for (const r of diffRows) difficultyCounts[r.difficulty] = r.c;

    const totalQuestions = Object.values(counts).reduce((a, b) => a + b, 0);
    const totalPassages = queryOne(db, "SELECT COUNT(*) AS c FROM passages")?.c || 0;
    const totalTracks = queryOne(db, "SELECT COUNT(*) AS c FROM audio_tracks")?.c || 0;
    const dictionarySize = queryOne(db, "SELECT COUNT(*) AS c FROM dictionary")?.c || 0;
    const sources = queryAll(
      db,
      "SELECT id, name, repo_id, url, license, use_case, item_count AS itemCount FROM sources ORDER BY item_count DESC"
    );

    res.json({
      totalQuestions,
      counts,
      difficultyCounts,
      totalPassages,
      totalTracks,
      dictionarySize,
      sources
    });
  } catch (err) {
    sendServerError(res, "meta", err);
  }
});

app.get("/api/dictionary", async (_req, res) => {
  try {
    const db = await getDb();
    const entries = queryAll(db, "SELECT word, meaning, category FROM dictionary ORDER BY word");
    res.json({ entries });
  } catch (err) {
    sendServerError(res, "dictionary", err);
  }
});

async function attachCachedExplanations(bundle) {
  const qs = bundle?.questions || [];
  const missingIds = qs.filter((q) => !q.aiExplain).map((q) => q.id);
  if (missingIds.length === 0) return bundle;
  try {
    const cachedMap = await getCachedExplanations(missingIds);
    for (const q of qs) {
      if (!q.aiExplain && cachedMap[q.id]) {
        q.aiExplain = cachedMap[q.id];
      }
    }
  } catch (err) {
    console.error("[useptin:merge-explain-cache]", err?.message || err);
  }
  return bundle;
}

async function resolveHistoryOwnerKey(req) {
  const token = extractBearerToken(req);
  if (token) {
    const resolved = await resolveSessionUser(token);
    if (resolved?.user?.id) return `user:${resolved.user.id}`;
  }
  const cid = String(req.body?.clientId || req.query?.clientId || "").trim().slice(0, 64);
  if (cid && /^[a-zA-Z0-9._-]{4,64}$/.test(cid)) {
    return `guest:${cid}`;
  }
  return null;
}

app.post("/api/quiz", async (req, res) => {
  try {
    const db = await getDb();
    const {
      topic = "mixed",
      count = 5,
      difficulty = "all",
      excludeIds = [],
      includeIds = []
    } = req.body || {};

    const excludeSet = new Set(Array.isArray(excludeIds) ? excludeIds.map((x) => String(x)) : []);

    // Also pull previously tested question IDs from Turso history so cross-session / cross-device repeats never happen!
    if (topic !== "wrong") {
      try {
        const ownerKey = await resolveHistoryOwnerKey(req);
        if (ownerKey) {
          const histIds = await getOwnerHistoryQuestionIds(ownerKey);
          for (const id of histIds) excludeSet.add(id);
        }
      } catch {
        // Non-fatal fallback to client excludeIds
      }
    }

    const wanted = Math.max(1, Math.min(140, Number(count) || 5));
    let selectedRows = [];
    let cycleReset = false;

    const collect = (resObj) => {
      if (resObj.cycleReset) cycleReset = true;
      return resObj.rows;
    };

    if (topic === "wrong") {
      const ids = Array.isArray(includeIds) ? includeIds.slice(0, 140) : [];
      if (ids.length > 0) {
        const ph = ids.map(() => "?").join(",");
        selectedRows = shuffleArray(queryAll(db, `SELECT * FROM questions WHERE id IN (${ph})`, ids));
      }
    } else if (topic === "tryout") {
      // Real USEPT full exam: exact 50 Listening + 40 Structure & Written (20+20) + 50 Reading = 140
      let nListen;
      let nStruct;
      let nWritten;
      let nRead;
      if (wanted >= 140) {
        nListen = 50;
        nStruct = 20;
        nWritten = 20;
        nRead = 50;
      } else {
        nListen = Math.max(4, Math.round((wanted * 50) / 140));
        const totalStruct = Math.max(4, Math.round((wanted * 40) / 140));
        nStruct = Math.ceil(totalStruct / 2);
        nWritten = totalStruct - nStruct;
        nRead = Math.max(3, wanted - nListen - nStruct - nWritten);
      }

      const lRows = collect(selectListeningBalanced(db, nListen, difficulty, excludeSet));
      const sRows = collect(selectBySection(db, "structure", nStruct, difficulty, excludeSet));
      const wRows = collect(selectBySection(db, "written", nWritten, difficulty, excludeSet));
      const rRows = collect(selectReadingGrouped(db, nRead, difficulty, excludeSet));
      selectedRows = [...lRows, ...sRows, ...wRows, ...rRows];
    } else if (topic === "mixed") {
      if (wanted <= 5) {
        const sRows = collect(selectBySection(db, "structure", 2, difficulty, excludeSet));
        const wRows = collect(selectBySection(db, "written", 2, difficulty, excludeSet));
        const lRows = collect(selectListeningBalanced(db, 1, difficulty, excludeSet));
        selectedRows = [...sRows, ...wRows, ...lRows];
      } else {
        const nStruct = Math.max(2, Math.round(wanted * 0.28));
        const nWritten = Math.max(2, Math.round(wanted * 0.24));
        const nListen = Math.max(2, Math.round(wanted * 0.22));
        const nRead = Math.max(2, wanted - nStruct - nWritten - nListen);

        const sRows = collect(selectBySection(db, "structure", nStruct, difficulty, excludeSet));
        const wRows = collect(selectBySection(db, "written", nWritten, difficulty, excludeSet));
        const lRows = collect(selectListeningBalanced(db, nListen, difficulty, excludeSet));
        const rRows = collect(selectReadingGrouped(db, nRead, difficulty, excludeSet));
        selectedRows = [...sRows, ...wRows, ...lRows, ...rRows];
      }
    } else if (topic === "reading") {
      selectedRows = collect(selectReadingGrouped(db, wanted, difficulty, excludeSet));
    } else if (topic === "listening") {
      selectedRows = collect(selectListeningBalanced(db, wanted, difficulty, excludeSet));
    } else if (topic === "structure" || topic === "written") {
      selectedRows = collect(selectBySection(db, topic, wanted, difficulty, excludeSet));
    }

    // Final duplicate-ID safeguard within the same test bundle
    const uniqueRows = [];
    const seenInBundle = new Set();
    for (const r of selectedRows) {
      if (!seenInBundle.has(r.id)) {
        seenInBundle.add(r.id);
        uniqueRows.push(r);
      }
    }

    const bundle = await attachCachedExplanations(hydrateBundle(db, uniqueRows));
    res.json({ ...bundle, cycleReset });
  } catch (err) {
    sendServerError(res, "quiz", err);
  }
});

app.post("/api/questions/by-ids", async (req, res) => {
  try {
    const db = await getDb();
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.slice(0, 200) : [];
    if (ids.length === 0) return res.json({ questions: [], passages: {}, tracks: {} });
    const ph = ids.map(() => "?").join(",");
    const rows = queryAll(db, `SELECT * FROM questions WHERE id IN (${ph})`, ids);
    const bundle = await attachCachedExplanations(hydrateBundle(db, rows));
    res.json(bundle);
  } catch (err) {
    sendServerError(res, "questions-by-ids", err);
  }
});

app.post("/api/attempts", (req, res) => {
  try {
    const { clientId, attempts } = req.body || {};
    appendAttempts(clientId, attempts);
    res.json({ ok: true });
  } catch (err) {
    sendServerError(res, "attempts", err);
  }
});

function extractBearerToken(req) {
  const auth = String(req.headers.authorization || "");
  if (auth.startsWith("Bearer ")) return auth.slice(7).trim();
  return "";
}

// ================= User Profile Auth & Sync Routes =================
app.post("/api/auth/register", noStore, async (req, res) => {
  try {
    const { username, pin, initialState, clientId } = req.body || {};
    const result = await registerUser({ username, pin, initialState });
    if (result.error) return res.status(result.status).json({ ok: false, error: result.error });
    if (clientId && result.data?.user?.id) {
      await migrateGuestHistoryToUser(clientId, result.data.user.id).catch(() => {});
    }
    res.status(result.status).json({ ok: true, ...result.data });
  } catch (err) {
    sendServerError(res, "auth-register", err);
  }
});

app.post("/api/auth/login", noStore, async (req, res) => {
  try {
    const { username, pin, clientId } = req.body || {};
    const result = await loginUser({ username, pin, clientIp: extractClientIp(req) });
    if (result.error) return res.status(result.status).json({ ok: false, error: result.error });
    if (clientId && result.data?.user?.id) {
      await migrateGuestHistoryToUser(clientId, result.data.user.id).catch(() => {});
    }
    res.status(result.status).json({ ok: true, ...result.data });
  } catch (err) {
    sendServerError(res, "auth-login", err);
  }
});

// ================= Persistent Test History Routes (Turso / SQLite) =================
app.get("/api/history", noStore, async (req, res) => {
  try {
    const ownerKey = await resolveHistoryOwnerKey(req);
    if (!ownerKey) return res.json({ ok: true, items: [] });
    const items = await listTestHistory(ownerKey, 100);
    res.json({ ok: true, items });
  } catch (err) {
    sendServerError(res, "history-list", err);
  }
});

app.post("/api/history", noStore, async (req, res) => {
  try {
    const ownerKey = await resolveHistoryOwnerKey(req);
    if (!ownerKey) {
      return res.status(400).json({ ok: false, error: "Identitas perangkat/akun diperlukan." });
    }
    const item = await saveTestHistoryEntry(ownerKey, req.body || {});
    res.status(201).json({ ok: true, item });
  } catch (err) {
    sendServerError(res, "history-save", err);
  }
});

app.get("/api/history/:id", noStore, async (req, res) => {
  try {
    const ownerKey = await resolveHistoryOwnerKey(req);
    if (!ownerKey) {
      return res.status(401).json({ ok: false, error: "Identitas perangkat/akun diperlukan." });
    }
    const entry = await getTestHistoryEntry(ownerKey, req.params.id);
    if (!entry) {
      return res.status(404).json({ ok: false, error: "Riwayat tes tidak ditemukan." });
    }

    const db = await getDb();
    const ids = entry.questionIds || [];
    let orderedRows = [];
    if (ids.length > 0) {
      const ph = ids.map(() => "?").join(",");
      const rows = queryAll(db, `SELECT * FROM questions WHERE id IN (${ph})`, ids);
      const byId = new Map(rows.map((r) => [r.id, r]));
      orderedRows = ids.map((id) => byId.get(id)).filter(Boolean);
    }

    const bundle = await attachCachedExplanations(hydrateBundle(db, orderedRows));
    res.json({
      ok: true,
      evaluation: {
        historyId: entry.id,
        label: entry.label,
        topic: entry.topic,
        studyMode: entry.studyMode,
        difficulty: entry.difficulty,
        questions: bundle.questions,
        passages: bundle.passages,
        tracks: bundle.tracks,
        answers: entry.answers || {},
        correctCount: entry.correct,
        estScore: entry.estScore,
        sectionBreakdown: entry.sectionBreakdown || null,
        durationSec: entry.durationSec || 0,
        bestStreak: entry.bestStreak || 0,
        createdAt: entry.createdAt
      }
    });
  } catch (err) {
    sendServerError(res, "history-detail", err);
  }
});

app.delete("/api/history/:id", noStore, async (req, res) => {
  try {
    const ownerKey = await resolveHistoryOwnerKey(req);
    if (!ownerKey) {
      return res.status(401).json({ ok: false, error: "Identitas perangkat/akun diperlukan." });
    }
    await deleteTestHistoryEntry(ownerKey, req.params.id);
    res.json({ ok: true });
  } catch (err) {
    sendServerError(res, "history-delete", err);
  }
});

app.delete("/api/history", noStore, async (req, res) => {
  try {
    const ownerKey = await resolveHistoryOwnerKey(req);
    if (!ownerKey) {
      return res.status(401).json({ ok: false, error: "Identitas perangkat/akun diperlukan." });
    }
    await clearTestHistory(ownerKey);
    res.json({ ok: true });
  } catch (err) {
    sendServerError(res, "history-clear", err);
  }
});

app.post("/api/auth/logout", noStore, async (req, res) => {
  try {
    await logoutSession(extractBearerToken(req));
    res.json({ ok: true });
  } catch (err) {
    sendServerError(res, "auth-logout", err);
  }
});

app.get("/api/profile/me", noStore, async (req, res) => {
  try {
    const resolved = await resolveSessionUser(extractBearerToken(req));
    if (!resolved) {
      return res.status(401).json({ ok: false, error: "Sesi berakhir, silakan masuk kembali." });
    }
    res.json({ ok: true, ...resolved });
  } catch (err) {
    sendServerError(res, "profile-me", err);
  }
});

app.put("/api/profile/sync", noStore, async (req, res) => {
  try {
    if (!req.body?.state || typeof req.body.state !== "object" || Array.isArray(req.body.state)) {
      return res.status(400).json({ ok: false, error: "Payload state profil tidak valid." });
    }
    const result = await syncUserState(extractBearerToken(req), req.body.state);
    if (result.error) return res.status(result.status).json({ ok: false, error: result.error });
    res.json(result.data);
  } catch (err) {
    sendServerError(res, "profile-sync", err);
  }
});

// ================= Contextual AI Tutor Routes =================
async function resolveAiActorKey(req) {
  const token = extractBearerToken(req);
  if (token) {
    const resolved = await resolveSessionUser(token);
    if (resolved?.user?.username) return `user:${resolved.user.username}`;
  }
  const cid = String(req.body?.clientId || req.query?.clientId || "").trim().slice(0, 48);
  const ip = extractClientIp(req) || "local";
  return cid ? `cid:${cid}` : `ip:${ip}`;
}

app.get("/api/ai/status", noStore, async (req, res) => {
  try {
    const actorKey = await resolveAiActorKey(req);
    const status = await getAiConfigStatus(actorKey);
    res.json({ ok: true, ...status });
  } catch (err) {
    sendServerError(res, "ai-status", err);
  }
});

app.post("/api/ai/chat", noStore, async (req, res) => {
  try {
    const actorKey = await resolveAiActorKey(req);
    const { message, history, questionContext, roundContext } = req.body || {};
    const result = await askAiTutor({ actorKey, message, history, questionContext, roundContext });
    if (result.error) {
      return res.status(result.status).json({
        ok: false,
        error: result.error,
        quota: result.quota
      });
    }
    res.json(result.data);
  } catch (err) {
    sendServerError(res, "ai-chat", err);
  }
});

app.post("/api/ai/evaluate-round", noStore, async (req, res) => {
  try {
    const actorKey = await resolveAiActorKey(req);
    const { items, label } = req.body || {};
    const result = await evaluateRoundWithAi({ actorKey, items, label });
    if (result.error) {
      return res.status(result.status).json({
        ok: false,
        error: result.error,
        quota: result.quota
      });
    }
    res.json(result.data);
  } catch (err) {
    sendServerError(res, "ai-evaluate-round", err);
  }
});

app.post("/api/ai/explain-question", noStore, async (req, res) => {
  try {
    const questionId = String(req.body?.questionId || "").trim();
    if (!questionId) {
      return res.status(400).json({ ok: false, error: "questionId wajib diisi." });
    }
    const db = await getDb();
    const qRow = queryOne(db, "SELECT * FROM questions WHERE id = ?", [questionId]);
    if (!qRow) {
      return res.status(404).json({ ok: false, error: "Soal tidak ditemukan." });
    }
    const question = formatQuestionRow(qRow);
    const passage = question.passageId
      ? (() => {
          const pr = queryOne(db, "SELECT * FROM passages WHERE id = ?", [question.passageId]);
          return pr ? formatPassageRow(pr) : null;
        })()
      : null;
    const track = question.trackId
      ? (() => {
          const tr = queryOne(db, "SELECT * FROM audio_tracks WHERE id = ?", [question.trackId]);
          return tr ? formatTrackRow(tr) : null;
        })()
      : null;

    const actorKey = await resolveAiActorKey(req);
    const result = await generateQuestionExplanation({ question, passage, track, actorKey });
    if (result.error) {
      return res.status(result.status).json({ ok: false, error: result.error });
    }
    res.json(result.data);
  } catch (err) {
    sendServerError(res, "ai-explain-question", err);
  }
});

// Explicit 404 JSON for unknown /api routes before SPA fallback
app.use("/api", (_req, res) => {
  res.status(404).json({ ok: false, error: "Endpoint API tidak ditemukan" });
});

// ================= Serve Production Frontend Build (non-Vercel standalone Node) =================
if (!process.env.VERCEL) {
  const distDir = path.join(ROOT_DIR, "dist");
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api")) return next();
      res.sendFile(path.join(distDir, "index.html"));
    });
  }
}

export default app;
