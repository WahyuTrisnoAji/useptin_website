import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import initSqlJs from "sql.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

// Stored in a dedicated SQLite file separate from usept_corpus.db
// so rebuilding the question bank can NEVER touch user profiles or progress.
export const USERS_DB_PATH =
  process.env.USERS_DB_PATH || path.join(ROOT_DIR, "database", "users.db");

const SESSION_TTL_DAYS = 90;
const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,23}$/;
const PIN_RE = /^\d{4,6}$/;

let usersDb = null;

function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function queryAll(db, sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function queryOne(db, sql, params = []) {
  return queryAll(db, sql, params)[0] || null;
}

function persistDb(db) {
  ensureDir(USERS_DB_PATH);
  const data = db.export();
  const tmpPath = `${USERS_DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, Buffer.from(data));
  fs.renameSync(tmpPath, USERS_DB_PATH);
}

export async function getUsersDb() {
  if (usersDb) return usersDb;
  const SQL = await initSqlJs();
  ensureDir(USERS_DB_PATH);

  if (fs.existsSync(USERS_DB_PATH)) {
    const buf = fs.readFileSync(USERS_DB_PATH);
    usersDb = new SQL.Database(buf);
  } else {
    usersDb = new SQL.Database();
  }

  usersDb.run(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      pin_salt TEXT NOT NULL,
      pin_hash TEXT NOT NULL,
      state_json TEXT NOT NULL DEFAULT '{}',
      revision INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON user_sessions(user_id);
  `);

  if (!fs.existsSync(USERS_DB_PATH)) {
    persistDb(usersDb);
  }

  return usersDb;
}

export function normalizeUsername(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^@+/, "");
}

export function validateCredentials(rawUsername, rawPin) {
  const username = normalizeUsername(rawUsername);
  const pin = String(rawPin || "").trim();

  if (!USERNAME_RE.test(username)) {
    return {
      ok: false,
      error: "Username harus 3–24 karakter (huruf kecil, angka, titik, atau garis bawah)."
    };
  }
  if (!PIN_RE.test(pin)) {
    return {
      ok: false,
      error: "PIN harus berupa 4 sampai 6 angka."
    };
  }
  return { ok: true, username, pin };
}

function hashPin(pin, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin, salt, 32).toString("hex");
  return { salt, hash: derived };
}

function verifyPin(pin, salt, expectedHash) {
  const { hash } = hashPin(pin, salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function sha256(str) {
  return crypto.createHash("sha256").update(str).digest("hex");
}

function createSessionToken(db, userId) {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = sha256(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  // Clean expired sessions opportunistically
  db.run("DELETE FROM user_sessions WHERE expires_at < ?", [now.toISOString()]);
  db.run(
    "INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    [tokenHash, userId, now.toISOString(), expires.toISOString()]
  );

  return { token: rawToken, expiresAt: expires.toISOString() };
}

function sanitizeStatePayload(rawState) {
  if (!rawState || typeof rawState !== "object" || Array.isArray(rawState)) {
    return {};
  }
  const clean = {
    theme: rawState.theme === "dark" ? "dark" : "light",
    targetScore: Math.max(330, Math.min(650, Math.round(Number(rawState.targetScore) || 400))),
    questionStats:
      rawState.questionStats && typeof rawState.questionStats === "object"
        ? rawState.questionStats
        : {},
    personalNotes:
      rawState.personalNotes && typeof rawState.personalNotes === "object"
        ? rawState.personalNotes
        : {},
    history: Array.isArray(rawState.history) ? rawState.history.slice(-200) : [],
    vocab: Array.isArray(rawState.vocab) ? rawState.vocab.slice(0, 1500) : []
  };
  return clean;
}

export async function registerUser({ username: rawUsername, pin: rawPin, initialState }) {
  const check = validateCredentials(rawUsername, rawPin);
  if (!check.ok) return { status: 400, error: check.error };

  const db = await getUsersDb();
  const existing = queryOne(db, "SELECT id FROM users WHERE username = ?", [check.username]);
  if (existing) {
    return {
      status: 409,
      error: `Username "@${check.username}" sudah dipakai. Pilih nama lain atau pindah ke tab Masuk.`
    };
  }

  const userId = "usr_" + crypto.randomBytes(10).toString("hex");
  const { salt, hash } = hashPin(check.pin);
  const now = new Date().toISOString();
  const stateObj = sanitizeStatePayload(initialState);

  db.run(
    `INSERT INTO users (id, username, display_name, pin_salt, pin_hash, state_json, revision, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    [userId, check.username, check.username, salt, hash, JSON.stringify(stateObj), now, now]
  );

  const session = createSessionToken(db, userId);
  persistDb(db);

  return {
    status: 201,
    data: {
      token: session.token,
      expiresAt: session.expiresAt,
      user: {
        id: userId,
        username: check.username,
        revision: 1,
        updatedAt: now
      },
      state: stateObj
    }
  };
}

export async function loginUser({ username: rawUsername, pin: rawPin }) {
  const check = validateCredentials(rawUsername, rawPin);
  if (!check.ok) return { status: 400, error: check.error };

  const db = await getUsersDb();
  const row = queryOne(db, "SELECT * FROM users WHERE username = ?", [check.username]);
  if (!row) {
    return {
      status: 404,
      error: `Username "@${check.username}" belum terdaftar. Buat profil baru dulu di tab Buat Profil.`
    };
  }

  if (!verifyPin(check.pin, row.pin_salt, row.pin_hash)) {
    return {
      status: 401,
      error: `PIN salah untuk akun "@${check.username}".`
    };
  }

  const session = createSessionToken(db, row.id);
  persistDb(db);

  let parsedState = {};
  try {
    parsedState = JSON.parse(row.state_json || "{}");
  } catch {
    parsedState = {};
  }

  return {
    status: 200,
    data: {
      token: session.token,
      expiresAt: session.expiresAt,
      user: {
        id: row.id,
        username: row.username,
        revision: row.revision,
        updatedAt: row.updated_at
      },
      state: parsedState
    }
  };
}

export async function resolveSessionUser(rawToken) {
  const token = String(rawToken || "").trim();
  if (!token) return null;

  const db = await getUsersDb();
  const tokenHash = sha256(token);
  const now = new Date().toISOString();

  const row = queryOne(
    db,
    `SELECT u.id, u.username, u.state_json, u.revision, u.updated_at, s.expires_at
     FROM user_sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
    [tokenHash, now]
  );

  if (!row) return null;

  let parsedState = {};
  try {
    parsedState = JSON.parse(row.state_json || "{}");
  } catch {
    parsedState = {};
  }

  return {
    user: {
      id: row.id,
      username: row.username,
      revision: row.revision,
      updatedAt: row.updated_at
    },
    state: parsedState
  };
}

export async function syncUserState(rawToken, nextState) {
  const resolved = await resolveSessionUser(rawToken);
  if (!resolved) return { status: 401, error: "Sesi tidak valid atau sudah berakhir." };

  const db = await getUsersDb();
  const cleanState = sanitizeStatePayload(nextState);
  const now = new Date().toISOString();
  const nextRev = (resolved.user.revision || 1) + 1;

  db.run(
    "UPDATE users SET state_json = ?, revision = ?, updated_at = ? WHERE id = ?",
    [JSON.stringify(cleanState), nextRev, now, resolved.user.id]
  );
  persistDb(db);

  return {
    status: 200,
    data: {
      ok: true,
      revision: nextRev,
      updatedAt: now
    }
  };
}

export async function logoutSession(rawToken) {
  const token = String(rawToken || "").trim();
  if (!token) return { ok: true };
  const db = await getUsersDb();
  db.run("DELETE FROM user_sessions WHERE token_hash = ?", [sha256(token)]);
  persistDb(db);
  return { ok: true };
}
