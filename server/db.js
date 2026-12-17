import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import initSqlJs from "sql.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, "..");
export const DB_PATH = path.join(ROOT_DIR, "database", "usept_corpus.db");
export const ATTEMPTS_LOG_PATH = path.join(ROOT_DIR, "database", "attempts_log.jsonl");

let dbInstance = null;

export async function getDb() {
  if (dbInstance) return dbInstance;
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`Database SQLite tidak ditemukan di ${DB_PATH}. Jalankan: npm run corpus:build`);
  }
  const SQL = await initSqlJs();
  const buffer = fs.readFileSync(DB_PATH);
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
    vocab: JSON.parse(r.vocab_json || "[]")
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
}
