import fs from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import { createClient } from "@libsql/client/web";
import { ROOT_DIR, loadEnvFile } from "./env.js";
import { getSqlJs } from "./db.js";

loadEnvFile();

const SESSION_TTL_DAYS = 90;
const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,23}$/;
const PIN_RE = /^\d{4,6}$/;

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    pin_salt TEXT NOT NULL,
    pin_hash TEXT NOT NULL,
    state_json TEXT NOT NULL DEFAULT '{}',
    revision INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS user_sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON user_sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS ai_daily_usage (
    bucket TEXT PRIMARY KEY,
    used INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS login_attempts (
    key TEXT PRIMARY KEY,
    failures INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS question_explanations (
    question_id TEXT PRIMARY KEY,
    payload_json TEXT NOT NULL,
    model TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`
];

const MAX_USER_LOGIN_FAILURES = 6;
const MAX_IP_LOGIN_FAILURES = 15;
const LOGIN_LOCKOUT_MS = 10 * 60 * 1000; // 10 minutes

let storePromise = null;

function resolveLocalUsersDbPath() {
  if (process.env.USERS_DB_PATH) return process.env.USERS_DB_PATH;
  if (process.env.VERCEL || process.env.READ_ONLY_FS === "1") {
    return path.join(os.tmpdir(), "useptin-users.db");
  }
  return path.join(ROOT_DIR, "database", "users.db");
}

export function getStorageMode() {
  loadEnvFile();
  if ((process.env.TURSO_DATABASE_URL || "").trim()) return "turso";
  if (process.env.VERCEL || process.env.READ_ONLY_FS === "1") return "ephemeral-tmp";
  return "local-sqlite";
}

function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function createTursoAdapter() {
  const url = (process.env.TURSO_DATABASE_URL || "").trim();
  const authToken = (process.env.TURSO_AUTH_TOKEN || "").trim() || undefined;
  const client = createClient({ url, authToken });

  return {
    mode: "turso",
    async init() {
      for (const sql of SCHEMA_STATEMENTS) {
        await client.execute(sql);
      }
    },
    async queryAll(sql, params = []) {
      const res = await client.execute({ sql, args: params });
      return (res.rows || []).map((row) => ({ ...row }));
    },
    async queryOne(sql, params = []) {
      const rows = await this.queryAll(sql, params);
      return rows[0] || null;
    },
    async run(sql, params = []) {
      await client.execute({ sql, args: params });
    },
    async persist() {
      // Turso persists remotely on every execute
    }
  };
}

function createLocalSqliteAdapter() {
  const dbPath = resolveLocalUsersDbPath();
  const mode = process.env.VERCEL || process.env.READ_ONLY_FS === "1" ? "ephemeral-tmp" : "local-sqlite";
  let db = null;

  function persistSync() {
    ensureDir(dbPath);
    const data = db.export();
    const tmpPath = `${dbPath}.tmp`;
    fs.writeFileSync(tmpPath, Buffer.from(data));
    fs.renameSync(tmpPath, dbPath);
  }

  return {
    mode,
    async init() {
      const SQL = await getSqlJs();
      ensureDir(dbPath);
      if (fs.existsSync(dbPath)) {
        const buf = fs.readFileSync(dbPath);
        db = new SQL.Database(buf);
      } else {
        db = new SQL.Database();
      }
      db.run("PRAGMA foreign_keys = ON;");
      for (const sql of SCHEMA_STATEMENTS) {
        db.run(sql);
      }
      if (!fs.existsSync(dbPath)) {
        persistSync();
      }
    },
    async queryAll(sql, params = []) {
      const stmt = db.prepare(sql);
      stmt.bind(params);
      const rows = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject());
      }
      stmt.free();
      return rows;
    },
    async queryOne(sql, params = []) {
      const rows = await this.queryAll(sql, params);
      return rows[0] || null;
    },
    async run(sql, params = []) {
      db.run(sql, params);
    },
    async persist() {
      persistSync();
    }
  };
}

export async function getUsersDb() {
  if (!storePromise) {
    loadEnvFile();
    const adapter = (process.env.TURSO_DATABASE_URL || "").trim()
      ? createTursoAdapter()
      : createLocalSqliteAdapter();

    storePromise = adapter
      .init()
      .then(() => adapter)
      .catch((err) => {
        storePromise = null;
        throw err;
      });
  }
  return storePromise;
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

async function createSessionToken(store, userId) {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = sha256(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  // Clean expired sessions opportunistically
  await store.run("DELETE FROM user_sessions WHERE expires_at < ?", [now.toISOString()]);
  await store.run(
    "INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    [tokenHash, userId, now.toISOString(), expires.toISOString()]
  );

  return { token: rawToken, expiresAt: expires.toISOString() };
}

function sanitizeStatePayload(rawState) {
  if (!rawState || typeof rawState !== "object" || Array.isArray(rawState)) {
    return {};
  }
  return {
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
}

function isUniqueConstraintError(err) {
  const msg = String(err?.message || "");
  const code = String(err?.code || "");
  return /UNIQUE/i.test(msg) || /SQLITE_CONSTRAINT/i.test(code);
}

export async function registerUser({ username: rawUsername, pin: rawPin, initialState }) {
  const check = validateCredentials(rawUsername, rawPin);
  if (!check.ok) return { status: 400, error: check.error };

  const store = await getUsersDb();
  const existing = await store.queryOne("SELECT id FROM users WHERE username = ?", [check.username]);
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

  try {
    await store.run(
      `INSERT INTO users (id, username, display_name, pin_salt, pin_hash, state_json, revision, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [userId, check.username, check.username, salt, hash, JSON.stringify(stateObj), now, now]
    );
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return {
        status: 409,
        error: `Username "@${check.username}" sudah dipakai. Pilih nama lain atau pindah ke tab Masuk.`
      };
    }
    throw err;
  }

  const session = await createSessionToken(store, userId);
  await store.persist();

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

async function checkLoginLockout(store, keys) {
  const nowMs = Date.now();
  for (const key of keys) {
    if (!key) continue;
    const row = await store.queryOne(
      "SELECT failures, locked_until FROM login_attempts WHERE key = ?",
      [key]
    );
    if (row?.locked_until) {
      const untilMs = Date.parse(String(row.locked_until));
      if (Number.isFinite(untilMs) && untilMs > nowMs) {
        const waitMin = Math.max(1, Math.ceil((untilMs - nowMs) / 60000));
        return {
          locked: true,
          error: `Terlalu banyak percobaan PIN salah. Tunggu ${waitMin} menit lalu coba lagi.`
        };
      }
    }
  }
  return { locked: false };
}

async function recordLoginFailure(store, key, maxFailures) {
  if (!key) return { locked: false, remaining: maxFailures };
  const now = new Date();
  const nowIso = now.toISOString();
  const cutoffIso = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

  await store.run("DELETE FROM login_attempts WHERE updated_at < ?", [cutoffIso]);

  const row = await store.queryOne(
    "SELECT failures, locked_until FROM login_attempts WHERE key = ?",
    [key]
  );

  // If a prior lockout already expired, restart failure counter cleanly
  let prevFailures = Number(row?.failures) || 0;
  if (row?.locked_until && Date.parse(String(row.locked_until)) <= now.getTime()) {
    prevFailures = 0;
  }

  const nextFailures = prevFailures + 1;
  const lockedUntil =
    nextFailures >= maxFailures
      ? new Date(now.getTime() + LOGIN_LOCKOUT_MS).toISOString()
      : null;

  await store.run(
    `INSERT INTO login_attempts (key, failures, locked_until, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       failures = excluded.failures,
       locked_until = excluded.locked_until,
       updated_at = excluded.updated_at`,
    [key, nextFailures, lockedUntil, nowIso]
  );

  return {
    locked: Boolean(lockedUntil),
    remaining: Math.max(0, maxFailures - nextFailures)
  };
}

async function clearLoginFailures(store, key) {
  if (!key) return;
  await store.run("DELETE FROM login_attempts WHERE key = ?", [key]);
}

export async function loginUser({ username: rawUsername, pin: rawPin, clientIp = "" }) {
  const check = validateCredentials(rawUsername, rawPin);
  if (!check.ok) return { status: 400, error: check.error };

  const store = await getUsersDb();
  const userKey = `user:${check.username}`;
  const cleanIp = String(clientIp || "").trim().slice(0, 64);
  const ipKey = cleanIp ? `ip:${cleanIp}` : "";

  const lockState = await checkLoginLockout(store, [userKey, ipKey]);
  if (lockState.locked) {
    return { status: 429, error: lockState.error };
  }

  const row = await store.queryOne("SELECT * FROM users WHERE username = ?", [check.username]);
  if (!row) {
    if (ipKey) {
      await recordLoginFailure(store, ipKey, MAX_IP_LOGIN_FAILURES);
      await store.persist();
    }
    return {
      status: 404,
      error: `Username "@${check.username}" belum terdaftar. Buat profil baru dulu di tab Buat Profil.`
    };
  }

  if (!verifyPin(check.pin, String(row.pin_salt), String(row.pin_hash))) {
    const userFail = await recordLoginFailure(store, userKey, MAX_USER_LOGIN_FAILURES);
    if (ipKey) await recordLoginFailure(store, ipKey, MAX_IP_LOGIN_FAILURES);
    await store.persist();

    if (userFail.locked) {
      return {
        status: 429,
        error: "Terlalu banyak percobaan PIN salah. Akun dikunci sementara selama 10 menit."
      };
    }
    return {
      status: 401,
      error: `PIN salah untuk akun "@${check.username}" (sisa ${userFail.remaining} percobaan sebelum jeda 10 menit).`
    };
  }

  await clearLoginFailures(store, userKey);
  const session = await createSessionToken(store, String(row.id));
  await store.persist();

  let parsedState = {};
  try {
    parsedState = JSON.parse(String(row.state_json || "{}"));
  } catch {
    parsedState = {};
  }

  return {
    status: 200,
    data: {
      token: session.token,
      expiresAt: session.expiresAt,
      user: {
        id: String(row.id),
        username: String(row.username),
        revision: Number(row.revision) || 1,
        updatedAt: String(row.updated_at || "")
      },
      state: parsedState
    }
  };
}

export async function resolveSessionUser(rawToken) {
  const token = String(rawToken || "").trim();
  if (!token) return null;

  const store = await getUsersDb();
  const tokenHash = sha256(token);
  const now = new Date().toISOString();

  const row = await store.queryOne(
    `SELECT u.id, u.username, u.state_json, u.revision, u.updated_at, s.expires_at
     FROM user_sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
    [tokenHash, now]
  );

  if (!row) return null;

  let parsedState = {};
  try {
    parsedState = JSON.parse(String(row.state_json || "{}"));
  } catch {
    parsedState = {};
  }

  return {
    user: {
      id: String(row.id),
      username: String(row.username),
      revision: Number(row.revision) || 1,
      updatedAt: String(row.updated_at || "")
    },
    state: parsedState
  };
}

export async function syncUserState(rawToken, nextState) {
  const resolved = await resolveSessionUser(rawToken);
  if (!resolved) return { status: 401, error: "Sesi tidak valid atau sudah berakhir." };

  const store = await getUsersDb();
  const cleanState = sanitizeStatePayload(nextState);
  const now = new Date().toISOString();
  const nextRev = (resolved.user.revision || 1) + 1;

  await store.run(
    "UPDATE users SET state_json = ?, revision = ?, updated_at = ? WHERE id = ?",
    [JSON.stringify(cleanState), nextRev, now, resolved.user.id]
  );
  await store.persist();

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
  const store = await getUsersDb();
  await store.run("DELETE FROM user_sessions WHERE token_hash = ?", [sha256(token)]);
  await store.persist();
  return { ok: true };
}

// ================= Persistent AI Daily Quota Helpers =================
export async function getStoredAiUsage(bucket) {
  const store = await getUsersDb();
  const row = await store.queryOne("SELECT used FROM ai_daily_usage WHERE bucket = ?", [bucket]);
  return Number(row?.used) || 0;
}

export async function incrementStoredAiUsage(bucket, dayPrefix) {
  const store = await getUsersDb();
  const now = new Date().toISOString();
  await store.run("DELETE FROM ai_daily_usage WHERE bucket < ?", [dayPrefix]);
  await store.run(
    `INSERT INTO ai_daily_usage (bucket, used, updated_at)
     VALUES (?, 1, ?)
     ON CONFLICT(bucket) DO UPDATE SET used = used + 1, updated_at = excluded.updated_at`,
    [bucket, now]
  );
  const row = await store.queryOne("SELECT used FROM ai_daily_usage WHERE bucket = ?", [bucket]);
  await store.persist();
  return Number(row?.used) || 1;
}

// ================= Permanent Per-Question Bespoke Explanation Cache (Turso / SQLite) =================
export async function getCachedExplanation(questionId) {
  const id = String(questionId || "").trim();
  if (!id) return null;
  const store = await getUsersDb();
  const row = await store.queryOne(
    "SELECT payload_json, model FROM question_explanations WHERE question_id = ?",
    [id]
  );
  if (!row?.payload_json) return null;
  try {
    const parsed = JSON.parse(String(row.payload_json));
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export async function getCachedExplanations(questionIds = []) {
  const cleanIds = [...new Set((questionIds || []).map((x) => String(x || "").trim()).filter(Boolean))];
  if (cleanIds.length === 0) return {};
  const store = await getUsersDb();
  const out = {};

  // Chunk into batches of 80 to stay safely within SQLite parameter limits
  for (let i = 0; i < cleanIds.length; i += 80) {
    const chunk = cleanIds.slice(i, i + 80);
    const ph = chunk.map(() => "?").join(",");
    const rows = await store.queryAll(
      `SELECT question_id, payload_json FROM question_explanations WHERE question_id IN (${ph})`,
      chunk
    );
    for (const r of rows) {
      try {
        const parsed = JSON.parse(String(r.payload_json || ""));
        if (parsed && typeof parsed === "object") {
          out[String(r.question_id)] = parsed;
        }
      } catch {
        // Ignore malformed cache entry
      }
    }
  }
  return out;
}

export async function saveCachedExplanation(questionId, payload, model = "") {
  const id = String(questionId || "").trim();
  if (!id || !payload || typeof payload !== "object") return false;
  const store = await getUsersDb();
  const now = new Date().toISOString();
  await store.run(
    `INSERT INTO question_explanations (question_id, payload_json, model, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(question_id) DO UPDATE SET
       payload_json = excluded.payload_json,
       model = excluded.model,
       created_at = excluded.created_at`,
    [id, JSON.stringify(payload), String(model || "").slice(0, 64), now]
  );
  await store.persist();
  return true;
}
