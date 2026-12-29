"""
Resumable Batch AI Deep-Explanation Enricher for database/usept_corpus.db.

Solves and dissects each question individually with Gemini (10 questions per API call)
and permanently stores bespoke, non-template explanations in `questions.ai_explain_json`:
  - `translation` : Natural Indonesian translation of the exact sentence / question + proof
  - `vocab`       : 3-4 essential context-specific vocabulary pairs (`word` + `meaning`)
  - `keyInsight`  : Exact trigger word / proof / logic on THIS specific question
  - `optionTraps` : Specific 1-sentence reason why EACH wrong option (A-E) is a trap
  - `casualNote`  : Warm, relaxed AI-tutor notebook takeaway ready to copy by hand

100% resumable: commits after EVERY batch. Stop anytime with Ctrl+C and re-run later.
Usage:
  python data-pipeline/enrich_explanations_ai.py --stats
  python data-pipeline/enrich_explanations_ai.py --limit 150 --batch-size 10
  python data-pipeline/enrich_explanations_ai.py --sections structure,written --limit 300
"""

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import os
import re
import sqlite3
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "database" / "usept_corpus.db"
ENV_PATH = ROOT / ".env"

FALLBACK_MODELS = [
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.8-flash",
    "gemini-4-neon",
    "gemini-4-hydrogen",
]

SYSTEM_PROMPT = """Kamu adalah Tutor Bahasa Inggris & USEPT (setara TOEFL ITP) yang benar-benar membaca dan mengerjakan setiap soal dari sudut pandang siswa terlebih dahulu, lalu membedah KHUSUS setiap soal secara mendalam, natural, bervariasi, dan TIDAK PERNAH memakai kalimat template generik.

Kamu akan menerima daftar soal dalam format JSON array.
Balas HANYA dengan 1 JSON array valid berisi 1 objek untuk setiap soal (dengan `id` yang sama persis):
[
  {
    "id": "ID_SOAL",
    "translation": "Terjemahan bahasa Indonesia natural dan utuh dari kalimat soal (Structure/Written: versi kalimat utuh setelah benar; Reading/Listening: pertanyaan + inti kalimat buktinya).",
    "vocab": [
      { "word": "kata/frasa Inggris penting di soal ini", "meaning": "arti bahasa Indonesia ringkas" }
    ],
    "keyInsight": "1-2 kalimat spesifik tentang kata pemicu / bukti nyata / makna pada soal INI yang membuat kunci jawaban menang. Bila menyebut istilah grammar (Verb, Subject, Noun, Adjective, Adverb, V1/V3), selalu beri arti sederhananya dalam kurung.",
    "optionTraps": {
      "A": "1 kalimat spesifik kenapa opsi ini keliru/jebakan pada kalimat/teks INI"
    },
    "casualNote": "1-2 kalimat gaya ngobrol santai ala tutor AI yang lagi ngajarin teman, siap langsung ditulis tangan di buku. Pakai tanda backtick (`kata`) pada kata kunci Inggrisnya dan **tebal** pada inti aturan. Contoh gaya: Kalau ada kata saran/perintah (`recommend, suggest`) lalu `that` + **orang**, kata kerja setelahnya **selalu bentuk dasar polos** (`take`, bukan `takes` dan bukan `to take`)."
  }
]

ATURAN KETAT:
1. `vocab` wajib berisi 3 sampai 4 kata/frasa Inggris yang BENAR-BENAR muncul di soal/teks/opsi tersebut.
2. `optionTraps` HANYA memuat huruf opsi yang SALAH (jangan masukkan huruf `answer`).
3. DILARANG memakai kalimat template berulang antar soal (misalnya 'ambil 1-2 kata kunci', 'bacaan sebelah kiri', atau aturan generik yang bisa ditempel ke soal lain). Setiap soal wajib merujuk langsung kata/konteks unik di soal itu sendiri.
4. Pastikan JSON valid 100% tanpa komentar atau teks di luar JSON array."""


def load_env() -> dict:
    env = {}
    if ENV_PATH.exists():
        for raw in ENV_PATH.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k:
                env[k] = v
    return env


def ensure_column(conn: sqlite3.Connection) -> None:
    cols = {r[1] for r in conn.execute("PRAGMA table_info(questions)").fetchall()}
    if "ai_explain_json" not in cols:
        conn.execute("ALTER TABLE questions ADD COLUMN ai_explain_json TEXT NOT NULL DEFAULT ''")
        conn.commit()


def print_stats(conn: sqlite3.Connection) -> None:
    rows = conn.execute(
        """
        SELECT section,
               COUNT(*) AS total,
               SUM(CASE WHEN ai_explain_json != '' THEN 1 ELSE 0 END) AS done
        FROM questions
        GROUP BY section
        ORDER BY section
        """
    ).fetchall()
    tot_all = sum(r[1] for r in rows)
    done_all = sum(r[2] for r in rows)
    pct = (done_all / tot_all * 100.0) if tot_all else 0.0
    print(f"Deep AI Explanation Coverage: {done_all}/{tot_all} ({pct:.1f}%)")
    for sec, tot, done in rows:
        sp = (done / tot * 100.0) if tot else 0.0
        print(f"  - {sec:<10}: {done:>4} / {tot:<4} ({sp:.1f}%)")


def extract_best_passage_excerpt(paragraphs: list, quick_note: str, prompt: str, ans_text: str) -> str:
    if not paragraphs:
        return ""
    m = re.search(r"Paragraf\s+(\d+)", quick_note or "", re.I)
    if m:
        idx = int(m.group(1)) - 1
        if 0 <= idx < len(paragraphs):
            parts = [f"[Paragraf {idx + 1}] {paragraphs[idx]}"]
            if idx != 0:
                parts.insert(0, f"[Paragraf 1] {paragraphs[0][:380]}")
            return "\n".join(parts)[:1400]
    # Fallback token overlap
    tokens = set(re.findall(r"[a-z]{4,}", f"{prompt} {ans_text}".lower()))
    scored = []
    for i, p in enumerate(paragraphs):
        low = p.lower()
        score = sum(1 for t in tokens if t in low)
        scored.append((score, i, p))
    scored.sort(key=lambda x: (-x[0], x[1]))
    top = sorted(scored[:2], key=lambda x: x[1])
    return "\n".join(f"[Paragraf {i + 1}] {p[:650]}" for _, i, p in top)[:1400]


def fetch_pending_questions(conn: sqlite3.Connection, sections: list[str] | None, limit: int) -> list[dict]:
    passages_map = {
        pid: (title, json.loads(pjson))
        for pid, title, pjson in conn.execute("SELECT id, title, paragraphs_json FROM passages").fetchall()
    }
    tracks_map = {
        tid: (title, json.loads(ljson))
        for tid, title, ljson in conn.execute("SELECT id, title, lines_json FROM audio_tracks").fetchall()
    }

    where = ["ai_explain_json = ''"]
    params: list = []
    if sections:
        ph = ",".join("?" for _ in sections)
        where.append(f"section IN ({ph})")
        params.extend(sections)

    sql = f"""
        SELECT id, section, pattern_tag, difficulty, passage_id, track_id, prompt, options_json, answer, quick_note
        FROM questions
        WHERE {' AND '.join(where)}
        ORDER BY
          CASE
            WHEN id LIKE 'Q_CBT_%' THEN 0
            WHEN id GLOB '[SWLR][0-9][0-9]*' THEN 1
            WHEN section IN ('structure', 'written') AND difficulty = 'hard' THEN 2
            WHEN section IN ('structure', 'written') THEN 3
            WHEN section = 'reading' AND difficulty = 'hard' THEN 4
            WHEN section = 'listening' AND difficulty = 'hard' THEN 5
            ELSE 6
          END,
          id
        LIMIT ?
    """
    params.append(limit)
    rows = conn.execute(sql, params).fetchall()

    out = []
    for r in rows:
        qid, sec, tag, diff, pid, tid, prompt, opts_raw, ans, qnote = r
        opts = json.loads(opts_raw)
        item = {
            "id": qid,
            "section": sec,
            "patternTag": tag,
            "prompt": prompt,
            "options": opts,
            "answer": ans,
        }
        if qnote:
            item["hint"] = qnote[:320]
        if pid and pid in passages_map:
            ptitle, paras = passages_map[pid]
            item["passageTitle"] = ptitle
            item["passageExcerpt"] = extract_best_passage_excerpt(paras, qnote, prompt, opts.get(ans, ""))
        elif tid and tid in tracks_map:
            ttitle, lines = tracks_map[tid]
            item["audioTitle"] = ttitle
            item["audioTranscript"] = "\n".join(
                f"{ln.get('speaker', 'Speaker')}: {ln.get('text', '')}" if isinstance(ln, dict) else str(ln)
                for ln in lines
            )[:1100]
        out.append(item)
    return out


def parse_json_array(raw: str) -> list:
    s = (raw or "").strip()
    s = re.sub(r"^```(?:json)?\s*", "", s, flags=re.I)
    s = re.sub(r"\s*```$", "", s)
    try:
        parsed = json.loads(s)
        if isinstance(parsed, list):
            return parsed
        if isinstance(parsed, dict):
            for k in ("items", "results", "explanations", "data"):
                if isinstance(parsed.get(k), list):
                    return parsed[k]
    except Exception:
        pass
    first = s.find("[")
    last = s.rfind("]")
    if first >= 0 and last > first:
        return json.loads(s[first : last + 1])
    raise ValueError("Model did not return a JSON array")


def normalize_item(raw_obj: dict, q: dict) -> dict | None:
    if not isinstance(raw_obj, dict):
        return None
    translation = str(raw_obj.get("translation") or "").strip()[:600]
    key_insight = str(raw_obj.get("keyInsight") or raw_obj.get("key_insight") or "").strip()[:900]
    casual_note = str(raw_obj.get("casualNote") or raw_obj.get("casual_note") or "").strip()[:700]
    if not key_insight or not casual_note:
        return None

    vocab = []
    seen = set()
    for v in raw_obj.get("vocab") or []:
        if not isinstance(v, dict):
            continue
        w = str(v.get("word") or v.get("w") or "").strip()[:60]
        m = str(v.get("meaning") or v.get("m") or "").strip()[:120]
        if not w or not m:
            continue
        lk = w.lower()
        if lk in seen:
            continue
        seen.add(lk)
        vocab.append({"word": w, "meaning": m})
        if len(vocab) >= 5:
            break

    ans = str(q.get("answer") or "").upper()
    opts = q.get("options") or {}
    raw_traps = raw_obj.get("optionTraps") or raw_obj.get("option_traps") or {}
    traps = {}
    if isinstance(raw_traps, dict):
        for letter in ("A", "B", "C", "D", "E"):
            if letter == ans or letter not in opts:
                continue
            reason = str(raw_traps.get(letter) or raw_traps.get(letter.lower()) or "").strip()
            if reason:
                traps[letter] = reason[:260]

    return {
        "translation": translation,
        "vocab": vocab,
        "keyInsight": key_insight,
        "optionTraps": traps,
        "casualNote": casual_note,
    }


def call_gemini_batch(api_key: str, models: list[str], batch: list[dict], timeout: int = 75) -> tuple[list, str]:
    user_payload = json.dumps(batch, ensure_ascii=False)
    body = json.dumps(
        {
            "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
            "contents": [{"role": "user", "parts": [{"text": user_payload}]}],
            "generationConfig": {
                "temperature": 0.35,
                "maxOutputTokens": 8192,
                "responseMimeType": "application/json",
            },
        }
    ).encode("utf-8")

    last_err = "Unknown Gemini error"
    for model_name in models:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{urllib.parse.quote(model_name, safe='')}:generateContent"
            f"?key={urllib.parse.quote(api_key, safe='')}"
        )
        for attempt in range(2):
            req = urllib.request.Request(
                url,
                data=body,
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=timeout) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
                text = "".join(p.get("text", "") for p in parts if not p.get("thought") and isinstance(p.get("text"), str)).strip()
                arr = parse_json_array(text)
                return arr, model_name
            except urllib.error.HTTPError as e:
                code = e.code
                try:
                    msg = json.loads(e.read().decode("utf-8", errors="ignore")).get("error", {}).get("message", f"HTTP {code}")
                except Exception:
                    msg = f"HTTP {code}"
                last_err = f"{model_name}: HTTP {code} ({msg})"
                if code == 429 and attempt == 0:
                    time.sleep(8)
                    continue
                if code in (404, 400, 503, 504, 429):
                    break  # Try next fallback model
                raise RuntimeError(last_err)
            except Exception as e:
                last_err = f"{model_name}: {e}"
                if attempt == 0:
                    time.sleep(3)
                    continue
                break
    raise RuntimeError(last_err)


def main() -> None:
    parser = argparse.ArgumentParser(description="Batch-enrich usept_corpus.db with bespoke non-template AI explanations.")
    parser.add_argument("--stats", action="store_true", help="Only print current coverage stats")
    parser.add_argument("--limit", type=int, default=100, help="Max questions to enrich in this run (default: 100)")
    parser.add_argument("--batch-size", type=int, default=10, help="Questions per Gemini call (default: 10)")
    parser.add_argument("--sections", type=str, default="", help="Comma-separated sections: structure,written,reading,listening")
    parser.add_argument("--model", type=str, default="", help="Preferred Gemini model override")
    parser.add_argument("--workers", type=int, default=3, help="Concurrent API workers (default: 3)")
    parser.add_argument("--delay", type=float, default=0.3, help="Seconds to sleep between sequential batches")
    args = parser.parse_args()

    conn = sqlite3.connect(str(DB_PATH))
    ensure_column(conn)

    if args.stats:
        print_stats(conn)
        conn.close()
        return

    env = load_env()
    api_key = (os.environ.get("GEMINI_API_KEY") or env.get("GEMINI_API_KEY") or "").strip()
    if not api_key:
        print("ERROR: GEMINI_API_KEY tidak ditemukan di .env atau environment.", file=sys.stderr)
        sys.exit(1)

    preferred = (args.model or FALLBACK_MODELS[0]).strip()
    models = []
    for m in [preferred, *FALLBACK_MODELS]:
        if m and m not in models:
            models.append(m)

    sections = [s.strip().lower() for s in args.sections.split(",") if s.strip()] or None
    pending = fetch_pending_questions(conn, sections, args.limit)
    if not pending:
        print("Semua soal yang diminta sudah memiliki bedahan mendalam!", flush=True)
        print_stats(conn)
        conn.close()
        return

    batch_size = max(1, min(15, args.batch_size))
    workers = max(1, min(6, args.workers))
    chunks = [pending[i : i + batch_size] for i in range(0, len(pending), batch_size)]
    total_batches = len(chunks)
    print(
        f"Starting batch enrichment: {len(pending)} questions in {total_batches} batches (batch_size={batch_size}, workers={workers})...",
        flush=True,
    )

    enriched_total = 0
    failed_batches = 0

    def _run_chunk(bi: int, chunk: list[dict]):
        t0 = time.time()
        arr, used_model = call_gemini_batch(api_key, models, chunk)
        return bi, chunk, arr, used_model, time.time() - t0

    try:
        with ThreadPoolExecutor(max_workers=workers) as pool:
            futs = [pool.submit(_run_chunk, bi, ch) for bi, ch in enumerate(chunks)]
            completed = 0
            for fut in as_completed(futs):
                completed += 1
                try:
                    bi, chunk, arr, used_model, dt = fut.result()
                    by_id = {q["id"]: q for q in chunk}
                    saved = 0
                    conn.execute("BEGIN;")
                    for obj in arr:
                        qid = str(obj.get("id") or "").strip()
                        if qid not in by_id:
                            continue
                        norm = normalize_item(obj, by_id[qid])
                        if not norm:
                            continue
                        conn.execute(
                            "UPDATE questions SET ai_explain_json = ? WHERE id = ?",
                            (json.dumps(norm, ensure_ascii=False), qid),
                        )
                        saved += 1
                    conn.execute("COMMIT;")
                    enriched_total += saved
                    print(
                        f"[{completed}/{total_batches}] batch#{bi + 1} +{saved}/{len(chunk)} saved "
                        f"(run total: {enriched_total}) · model={used_model} · {dt:.1f}s",
                        flush=True,
                    )
                except Exception as err:
                    if conn.in_transaction:
                        conn.execute("ROLLBACK;")
                    failed_batches += 1
                    print(f"[{completed}/{total_batches}] FAILED: {err}", file=sys.stderr, flush=True)
    finally:
        print()
        print_stats(conn)
        conn.close()


if __name__ == "__main__":
    main()
