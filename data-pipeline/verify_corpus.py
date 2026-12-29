import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB = ROOT / "database" / "usept_corpus.db"

conn = sqlite3.connect(str(DB))
total = conn.execute("SELECT COUNT(*) FROM questions").fetchone()[0]
broken = conn.execute(
    "SELECT COUNT(*) FROM questions WHERE answer NOT IN ('A','B','C','D','E') OR length(prompt) < 10"
).fetchone()[0]
bad_ref = conn.execute(
    "SELECT COUNT(*) FROM questions WHERE section='reading' AND passage_id NOT IN (SELECT id FROM passages)"
).fetchone()[0]
bad_trk = conn.execute(
    "SELECT COUNT(*) FROM questions WHERE section='listening' AND track_id NOT IN (SELECT id FROM audio_tracks)"
).fetchone()[0]

# Deep check: every question has 4 or 5 distinct non-empty options and answer key exists in options
invalid_opts = []
opt_count_dist = {}
for qid, sec, opts_raw, ans in conn.execute("SELECT id, section, options_json, answer FROM questions"):
    opts = json.loads(opts_raw)
    keys = sorted(opts.keys())
    opt_count_dist[len(keys)] = opt_count_dist.get(len(keys), 0) + 1
    vals = [str(v).strip() for v in opts.values()]
    if keys not in (["A", "B", "C", "D"], ["A", "B", "C", "D", "E"]):
        invalid_opts.append((qid, f"unexpected keys {keys}"))
    elif ans not in opts:
        invalid_opts.append((qid, f"answer {ans} missing from options"))
    elif any(not v for v in vals):
        invalid_opts.append((qid, "empty option value"))
    elif sec != "written" and len(set(v.lower() for v in vals)) != len(vals):
        invalid_opts.append((qid, f"duplicate option values: {vals}"))

bal = dict(conn.execute("SELECT answer, COUNT(*) FROM questions GROUP BY answer").fetchall())
by_sec = dict(conn.execute("SELECT section, COUNT(*) FROM questions GROUP BY section").fetchall())
by_diff = dict(conn.execute("SELECT difficulty, COUNT(*) FROM questions GROUP BY difficulty").fetchall())
passages_n = conn.execute("SELECT COUNT(*) FROM passages").fetchone()[0]
tracks_n = conn.execute("SELECT COUNT(*) FROM audio_tracks").fetchone()[0]
dict_n = conn.execute("SELECT COUNT(*) FROM dictionary").fetchone()[0]
cols = {r[1] for r in conn.execute("PRAGMA table_info(questions)").fetchall()}
enriched_n = 0
bad_ai_json = 0
if "ai_explain_json" in cols:
    for (raw_ai,) in conn.execute("SELECT ai_explain_json FROM questions WHERE ai_explain_json != ''"):
        try:
            obj = json.loads(raw_ai)
            if isinstance(obj, dict) and obj.get("casualNote"):
                enriched_n += 1
            else:
                bad_ai_json += 1
        except Exception:
            bad_ai_json += 1

print(f"TOTAL QUESTIONS : {total}")
print(f"BY SECTION      : {by_sec}")
print(f"BY DIFFICULTY   : {by_diff}")
print(f"OPTION COUNTS   : {opt_count_dist}")
print(f"ANSWER BALANCE  : {bal}")
print(f"PASSAGES        : {passages_n} | AUDIO TRACKS: {tracks_n} | DICTIONARY: {dict_n}")
print(f"DEEP AI EXPLAINS: {enriched_n}/{total} (bad JSON: {bad_ai_json})")
print(f"DB SIZE         : {DB.stat().st_size / (1024 * 1024):.2f} MB")

assert total >= 2000, f"Expected >= 2000 questions, got {total}"
assert broken == 0, f"Found {broken} broken questions"
assert bad_ref == 0, f"Found {bad_ref} dangling passage references"
assert bad_trk == 0, f"Found {bad_trk} dangling audio track references"
assert len(invalid_opts) == 0, f"Found {len(invalid_opts)} invalid option rows: {invalid_opts[:5]}"
assert bad_ai_json == 0, f"Found {bad_ai_json} invalid ai_explain_json rows"

print("\n=== QUALITY SPOT-CHECK (1 random hard sample per section) ===")
for sec in ["structure", "written", "listening", "reading"]:
    row = conn.execute(
        "SELECT id, difficulty, pattern_tag, prompt, answer, quick_note FROM questions WHERE section=? AND difficulty='hard' ORDER BY RANDOM() LIMIT 1",
        (sec,)
    ).fetchone()
    if row:
        print(f"[{sec.upper()} · {row[1]} · {row[2]}] {row[0]}")
        print(f"  Q   : {row[3][:170]}")
        print(f"  Ans : {row[4]} | Note: {row[5][:130]}")

conn.close()
print("\nALL DATABASE INTEGRITY CHECKS PASSED!")
