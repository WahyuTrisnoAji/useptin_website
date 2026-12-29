import fs from "fs";
import path from "path";
import { createRequire } from "module";
import initSqlJs from "sql.js";
import { ROOT_DIR } from "./env.js";

const require = createRequire(import.meta.url);

export { ROOT_DIR };

function resolveCorpusPath() {
  const candidates = [
    path.join(ROOT_DIR, "database", "usept_corpus.db"),
    path.join(process.cwd(), "database", "usept_corpus.db")
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

export const DB_PATH = resolveCorpusPath();
export const ATTEMPTS_LOG_PATH = path.join(ROOT_DIR, "database", "attempts_log.jsonl");

let sqlJsPromise = null;
let dbInstance = null;

function loadSqlWasmBinary() {
  const candidates = [];
  try {
    candidates.push(require.resolve("sql.js/dist/sql-wasm.wasm"));
  } catch {
    // Fallback to explicit filesystem locations
  }
  candidates.push(
    path.join(ROOT_DIR, "node_modules", "sql.js", "dist", "sql-wasm.wasm"),
    path.join(process.cwd(), "node_modules", "sql.js", "dist", "sql-wasm.wasm")
  );
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return fs.readFileSync(p);
    }
  }
  return undefined;
}

export async function getSqlJs() {
  if (!sqlJsPromise) {
    const wasmBinary = loadSqlWasmBinary();
    sqlJsPromise = initSqlJs(wasmBinary ? { wasmBinary } : undefined);
  }
  return sqlJsPromise;
}

export async function getDb() {
  if (dbInstance) return dbInstance;
  const corpusPath = resolveCorpusPath();
  if (!fs.existsSync(corpusPath)) {
    throw new Error(`Database SQLite tidak ditemukan di ${corpusPath}. Jalankan: npm run corpus:build`);
  }
  const SQL = await getSqlJs();
  const buffer = fs.readFileSync(corpusPath);
  dbInstance = new SQL.Database(buffer);
  return dbInstance;
}

export function queryAll(db, sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

export function queryOne(db, sql, params = []) {
  const rows = queryAll(db, sql, params);
  return rows[0] || null;
}

export function formatQuestionRow(r) {
  let aiExplain = null;
  if (r.ai_explain_json && typeof r.ai_explain_json === "string") {
    try {
      const parsed = JSON.parse(r.ai_explain_json);
      if (parsed && typeof parsed === "object" && (parsed.casualNote || parsed.keyInsight)) {
        aiExplain = parsed;
      }
    } catch {
      aiExplain = null;
    }
  }
  return {
    id: r.id,
    section: r.section,
    patternTag: r.pattern_tag,
    difficulty: r.difficulty || "standard",
    sourceId: r.source_id,
    passageId: r.passage_id || null,
    trackId: r.track_id || null,
    prompt: r.prompt,
    options: JSON.parse(r.options_json),
    answer: r.answer,
    translation: r.translation || "",
    quickNote: r.quick_note || "",
    vocab: JSON.parse(r.vocab_json || "[]"),
    aiExplain
  };
}

export function formatPassageRow(r) {
  return {
    id: r.id,
    title: r.title,
    topic: r.topic,
    difficulty: r.difficulty || "standard",
    sourceId: r.source_id,
    paragraphs: JSON.parse(r.paragraphs_json),
    glossary: JSON.parse(r.glossary_json || "[]"),
    wordCount: r.word_count || 0
  };
}

export function formatTrackRow(r) {
  return {
    id: r.id,
    title: r.title,
    part: r.part,
    difficulty: r.difficulty || "standard",
    sourceId: r.source_id,
    lines: JSON.parse(r.lines_json)
  };
}

export function appendAttempts(clientId, attempts) {
  if (!Array.isArray(attempts) || attempts.length === 0) return;
  // Serverless filesystems (Vercel) are read-only; per-user progress lives in userStore.
  if (process.env.VERCEL || process.env.READ_ONLY_FS === "1") return;
  try {
    const now = new Date().toISOString();
    const lines = attempts
      .map((a) =>
        JSON.stringify({
          clientId: String(clientId || "anon").slice(0, 64),
          questionId: String(a.questionId || ""),
          selectedAnswer: a.selectedAnswer || null,
          isCorrect: Boolean(a.isCorrect),
          ts: now
        })
      )
      .join("\n");
    fs.appendFileSync(ATTEMPTS_LOG_PATH, lines + "\n", "utf8");
  } catch {
    // Non-fatal telemetry log error
  }
}
