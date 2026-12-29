import fs from "fs";
import path from "path";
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
  getCachedExplanations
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

function selectBySection(db, section, count, difficulty, excludeSet) {
  const diffClause = difficulty && difficulty !== "all" ? "AND difficulty = ?" : "";
  const params = difficulty && difficulty !== "all" ? [section, difficulty] : [section];

  const rows = queryAll(
    db,
    `SELECT * FROM questions WHERE section = ? ${diffClause} ORDER BY RANDOM() LIMIT 500`,
    params
  );

  const unseen = rows.filter((r) => !excludeSet.has(r.id));
  const seen = rows.filter((r) => excludeSet.has(r.id));
  const ordered = unseen.concat(seen);

  const picked = [];
  const usedTags = new Set();
  for (const r of ordered) {
    if (picked.length >= count) break;
    if (!usedTags.has(r.pattern_tag)) {
      picked.push(r);
      usedTags.add(r.pattern_tag);
    }
  }
  for (const r of ordered) {
    if (picked.length >= count) break;
    if (!picked.includes(r)) picked.push(r);
  }
  return picked;
}

function selectReadingGrouped(db, count, difficulty, excludeSet) {
  const diffClause = difficulty && difficulty !== "all" ? "WHERE difficulty = ?" : "";
  const params = difficulty && difficulty !== "all" ? [difficulty] : [];
  const pRows = queryAll(db, `SELECT id FROM passages ${diffClause} ORDER BY RANDOM() LIMIT 200`, params);

  const unseenPassages = [];
  const seenPassages = [];
  for (const p of pRows) {
    const qs = queryAll(db, "SELECT * FROM questions WHERE passage_id = ? ORDER BY id", [p.id]);
    if (qs.length === 0) continue;
    const hasUnseen = qs.some((q) => !excludeSet.has(q.id));
    if (hasUnseen) unseenPassages.push(qs);
    else seenPassages.push(qs);
  }

  const picked = [];
  for (const group of unseenPassages.concat(seenPassages)) {
    if (picked.length >= count) break;
    for (const q of group) {
      if (picked.length < count) picked.push(q);
    }
  }
  return picked;
}

function selectListeningBalanced(db, count, difficulty, excludeSet) {
  const diffClause = difficulty && difficulty !== "all" ? "WHERE difficulty = ?" : "";
  const params = difficulty && difficulty !== "all" ? [difficulty] : [];
  const tRows = queryAll(db, `SELECT id, part FROM audio_tracks ${diffClause} ORDER BY RANDOM() LIMIT 260`, params);

  const dialogues = tRows.filter((t) => t.part !== "Part C");
  const lectures = tRows.filter((t) => t.part === "Part C");

  const interleaved = [];
  let di = 0;
  let li = 0;
  while (di < dialogues.length || li < lectures.length) {
    if (di < dialogues.length) interleaved.push(dialogues[di++]);
    if (di < dialogues.length) interleaved.push(dialogues[di++]);
    if (li < lectures.length) interleaved.push(lectures[li++]);
  }

  const unseenGroups = [];
  const seenGroups = [];
  for (const t of interleaved) {
    const qs = queryAll(db, "SELECT * FROM questions WHERE track_id = ? ORDER BY id", [t.id]);
    if (qs.length === 0) continue;
    if (qs.some((q) => !excludeSet.has(q.id))) unseenGroups.push(qs);
    else seenGroups.push(qs);
  }

  const picked = [];
  for (const group of unseenGroups.concat(seenGroups)) {
    if (picked.length >= count) break;
    for (const q of group) {
      if (picked.length < count) picked.push(q);
    }
  }
  return picked;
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

    const excludeSet = new Set(Array.isArray(excludeIds) ? excludeIds : []);
    const wanted = Math.max(1, Math.min(140, Number(count) || 5));
    let selectedRows = [];

    if (topic === "wrong") {
      const ids = Array.isArray(includeIds) ? includeIds.slice(0, 140) : [];
      if (ids.length > 0) {
        const ph = ids.map(() => "?").join(",");
        selectedRows = queryAll(db, `SELECT * FROM questions WHERE id IN (${ph})`, ids);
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

      const lRows = selectListeningBalanced(db, nListen, difficulty, excludeSet);
      const sRows = selectBySection(db, "structure", nStruct, difficulty, excludeSet);
      const wRows = selectBySection(db, "written", nWritten, difficulty, excludeSet);
      const rRows = selectReadingGrouped(db, nRead, difficulty, excludeSet);
      selectedRows = [...lRows, ...sRows, ...wRows, ...rRows];
    } else if (topic === "mixed") {
      if (wanted <= 5) {
        const sRows = selectBySection(db, "structure", 2, difficulty, excludeSet);
        const wRows = selectBySection(db, "written", 2, difficulty, excludeSet);
        const lRows = selectListeningBalanced(db, 1, difficulty, excludeSet);
        selectedRows = [...sRows, ...wRows, ...lRows];
      } else {
        const nStruct = Math.max(2, Math.round(wanted * 0.28));
        const nWritten = Math.max(2, Math.round(wanted * 0.24));
        const nListen = Math.max(2, Math.round(wanted * 0.22));
        const nRead = Math.max(2, wanted - nStruct - nWritten - nListen);

        const sRows = selectBySection(db, "structure", nStruct, difficulty, excludeSet);
        const wRows = selectBySection(db, "written", nWritten, difficulty, excludeSet);
        const lRows = selectListeningBalanced(db, nListen, difficulty, excludeSet);
        const rRows = selectReadingGrouped(db, nRead, difficulty, excludeSet);
        selectedRows = [...sRows, ...wRows, ...lRows, ...rRows];
      }
    } else if (topic === "reading") {
      selectedRows = selectReadingGrouped(db, wanted, difficulty, excludeSet);
    } else if (topic === "listening") {
      selectedRows = selectListeningBalanced(db, wanted, difficulty, excludeSet);
    } else if (topic === "structure" || topic === "written") {
      selectedRows = selectBySection(db, topic, wanted, difficulty, excludeSet);
    }

    const bundle = await attachCachedExplanations(hydrateBundle(db, selectedRows));
    res.json(bundle);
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
    const { username, pin, initialState } = req.body || {};
    const result = await registerUser({ username, pin, initialState });
    if (result.error) return res.status(result.status).json({ ok: false, error: result.error });
    res.status(result.status).json({ ok: true, ...result.data });
  } catch (err) {
    sendServerError(res, "auth-register", err);
  }
});

app.post("/api/auth/login", noStore, async (req, res) => {
  try {
    const { username, pin } = req.body || {};
    const result = await loginUser({ username, pin, clientIp: extractClientIp(req) });
    if (result.error) return res.status(result.status).json({ ok: false, error: result.error });
    res.status(result.status).json({ ok: true, ...result.data });
  } catch (err) {
    sendServerError(res, "auth-login", err);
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
    const result = await syncUserState(extractBearerToken(req), req.body?.state);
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
