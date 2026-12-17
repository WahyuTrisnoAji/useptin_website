import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB = ROOT / "database" / "usept_corpus.db"

conn = sqlite3.connect(str(DB))
total = conn.execute("SELECT COUNT(*) FROM questions").fetchone()[0]
broken = conn.execute(
    "SELECT COUNT(*) FROM questions WHERE answer NOT IN ('A','B','C','D') OR length(prompt) < 10"
).fetchone()[0]
bad_ref = conn.execute(
    "SELECT COUNT(*) FROM questions WHERE section='reading' AND passage_id NOT IN (SELECT id FROM passages)"
).fetchone()[0]
bad_trk = conn.execute(
    "SELECT COUNT(*) FROM questions WHERE section='listening' AND track_id NOT IN (SELECT id FROM audio_tracks)"
).fetchone()[0]
bal = dict(conn.execute("SELECT answer, COUNT(*) FROM questions GROUP BY answer").fetchall())
by_sec = dict(conn.execute("SELECT section, COUNT(*) FROM questions GROUP BY section").fetchall())
by_diff = dict(conn.execute("SELECT difficulty, COUNT(*) FROM questions GROUP BY difficulty").fetchall())
passages_n = conn.execute("SELECT COUNT(*) FROM passages").fetchone()[0]
tracks_n = conn.execute("SELECT COUNT(*) FROM audio_tracks").fetchone()[0]
dict_n = conn.execute("SELECT COUNT(*) FROM dictionary").fetchone()[0]

print(f"TOTAL QUESTIONS : {total}")
print(f"BY SECTION      : {by_sec}")
print(f"BY DIFFICULTY   : {by_diff}")
print(f"ANSWER BALANCE  : {bal}")
print(f"PASSAGES        : {passages_n} | AUDIO TRACKS: {tracks_n} | DICTIONARY: {dict_n}")
print(f"DB SIZE         : {DB.stat().st_size / (1024 * 1024):.2f} MB")

assert total >= 2000, f"Expected >= 2000 questions, got {total}"
assert broken == 0, f"Found {broken} broken questions"
assert bad_ref == 0, f"Found {bad_ref} dangling passage references"
assert bad_trk == 0, f"Found {bad_trk} dangling audio track references"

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
