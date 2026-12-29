-- USEPT Full-Stack Exam Corpus Database Schema (SQLite3)
-- Designed for thousands of university/TOEFL-standard questions served via Express REST API.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  repo_id TEXT NOT NULL,
  url TEXT NOT NULL,
  license TEXT NOT NULL,
  use_case TEXT NOT NULL,
  item_count INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS passages (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  topic TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'standard' CHECK (difficulty IN ('standard', 'hard')),
  source_id TEXT NOT NULL REFERENCES sources(id),
  paragraphs_json TEXT NOT NULL,
  glossary_json TEXT NOT NULL DEFAULT '[]',
  word_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS audio_tracks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  part TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'standard' CHECK (difficulty IN ('standard', 'hard')),
  source_id TEXT NOT NULL REFERENCES sources(id),
  lines_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  section TEXT NOT NULL CHECK (section IN ('structure', 'written', 'listening', 'reading')),
  pattern_tag TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'standard' CHECK (difficulty IN ('standard', 'hard')),
  source_id TEXT NOT NULL REFERENCES sources(id),
  passage_id TEXT REFERENCES passages(id),
  track_id TEXT REFERENCES audio_tracks(id),
  prompt TEXT NOT NULL,
  options_json TEXT NOT NULL,
  answer TEXT NOT NULL CHECK (answer IN ('A', 'B', 'C', 'D', 'E')),
  translation TEXT NOT NULL DEFAULT '',
  quick_note TEXT NOT NULL DEFAULT '',
  vocab_json TEXT NOT NULL DEFAULT '[]',
  ai_explain_json TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS dictionary (
  word TEXT PRIMARY KEY,
  meaning TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Umum',
  source_id TEXT NOT NULL REFERENCES sources(id)
);

-- Persistent anonymous learner session stats (optional backend sync per client_id)
CREATE TABLE IF NOT EXISTS user_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id TEXT NOT NULL,
  question_id TEXT NOT NULL REFERENCES questions(id),
  selected_answer TEXT,
  is_correct INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_questions_section ON questions(section);
CREATE INDEX IF NOT EXISTS idx_questions_section_diff ON questions(section, difficulty);
CREATE INDEX IF NOT EXISTS idx_questions_source ON questions(source_id);
CREATE INDEX IF NOT EXISTS idx_questions_passage ON questions(passage_id);
CREATE INDEX IF NOT EXISTS idx_questions_track ON questions(track_id);
CREATE INDEX IF NOT EXISTS idx_attempts_client ON user_attempts(client_id, question_id);

CREATE VIEW IF NOT EXISTS v_corpus_summary AS
SELECT
  q.section,
  q.difficulty,
  s.name AS source_name,
  s.license,
  COUNT(*) AS total_questions
FROM questions q
JOIN sources s ON s.id = q.source_id
GROUP BY q.section, q.difficulty, s.name, s.license
ORDER BY q.section, q.difficulty, total_questions DESC;
