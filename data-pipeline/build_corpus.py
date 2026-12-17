"""
USEPT University-Standard Corpus Builder (High-Volume ETL Pipeline)
===================================================================
Builds a large, diverse, exam-grade SQLite corpus (`database/usept_corpus.db`)
targeting ~2,500–3,000+ rigorous B2–C1 questions across all 4 USEPT areas:
  - Reading Comprehension: RACE-C (college exam) + academic RACE-H (non-story filter)
  - Listening Comprehension: MuTual multi-turn reasoning dialogues (Part A/B)
                             + SciQ academic science mini-lectures (Part C)
  - Structure: Formal/complex academic sentences from CLOTH (14–32 words, grammar/collocation focus)
  - Written Expression: Clean 1-error formal sentences from JFLEG + Grammarly CoEdIT GEC
  - Plus 57 hand-curated Original USEPT questions & global academic English-Indonesian dictionary.

Uses concurrent batched HTTP requests against Hugging Face Datasets Server
with strict academic quality filtering & difficulty classification ('standard' | 'hard').
"""

import difflib
import hashlib
import json
import random
import re
import sqlite3
import subprocess
import time
from pathlib import Path
from datasets import load_dataset

from academic_dict import ACADEMIC_DICTIONARY

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "database" / "usept_corpus.db"
SCHEMA_PATH = ROOT / "database" / "schema.sql"
PUBLIC_CORPUS = ROOT / "public" / "corpus"

RNG = random.Random(20261216)

SOURCES_META = [
    {
        "id": "original",
        "name": "USEPT Curated Core (Original)",
        "repo_id": "local/usept-curated",
        "url": "https://github.com",
        "license": "MIT",
        "use_case": "Soal inti terkurasi (Structure, Written Expression, Listening, Reading) dengan terjemahan & pembahasan penuh"
    },
    {
        "id": "race_c",
        "name": "RACE-C (College-Level English Reading Exams)",
        "repo_id": "tasksource/race-c",
        "url": "https://huggingface.co/datasets/tasksource/race-c",
        "license": "Non-Commercial Research / Education",
        "use_case": "Bacaan akademik tingkat universitas (setara CET-6 / TOEFL) dengan 4 opsi A–D"
    },
    {
        "id": "race_high",
        "name": "RACE-H (Academic Expository Reading Subset)",
        "repo_id": "ehovy/race",
        "url": "https://huggingface.co/datasets/ehovy/race",
        "license": "Non-Commercial Research / Education",
        "use_case": "Artikel eksposisi & sains tingkat lanjut (disaring ketat dari cerita fiksi ringan)"
    },
    {
        "id": "mutual",
        "name": "MuTual (Multi-Turn Dialogue Reasoning Exams)",
        "repo_id": "tasksource/mutual",
        "url": "https://huggingface.co/datasets/tasksource/mutual",
        "license": "Academic / Non-Commercial",
        "use_case": "Listening Part A & B: dialog penalaran multi-giliran dengan 4 pilihan respons A–D"
    },
    {
        "id": "sciq",
        "name": "SciQ (Academic Science Mini-Lectures)",
        "repo_id": "allenai/sciq",
        "url": "https://huggingface.co/datasets/allenai/sciq",
        "license": "CC-BY-NC-3.0",
        "use_case": "Listening Part C: kuliah singkat sains (biologi, kimia, fisika, kebumian)"
    },
    {
        "id": "cloth",
        "name": "CLOTH (Formal Grammar & Cloze Exam Sentences)",
        "repo_id": "AndyChiang/cloth",
        "url": "https://huggingface.co/datasets/AndyChiang/cloth",
        "license": "MIT (Community Port) / Academic",
        "use_case": "Structure: kalimat formal kompleks buatan pengajar bahasa Inggris"
    },
    {
        "id": "jfleg",
        "name": "JFLEG (JHU Fluency-Extended GEC Corpus)",
        "repo_id": "jhu-clsp/jfleg",
        "url": "https://huggingface.co/datasets/jhu-clsp/jfleg",
        "license": "CC-BY-SA-4.0 / Research",
        "use_case": "Written Expression: kesalahan tata bahasa nyata pembelajar bahasa Inggris tingkat lanjut"
    },
    {
        "id": "coedit",
        "name": "Grammarly CoEdIT (Academic GEC Subset)",
        "repo_id": "grammarly/coedit",
        "url": "https://huggingface.co/datasets/grammarly/coedit",
        "license": "CC-BY-NC-SA-4.0",
        "use_case": "Written Expression: kalimat formal 1-kesalahan tata bahasa"
    },
    {
        "id": "nawl_curated",
        "name": "NGSL / NAWL Academic Vocabulary Core",
        "repo_id": "curated/ngsl-nawl-id",
        "url": "https://www.newgeneralservicelist.com/",
        "license": "CC-BY-SA-4.0",
        "use_case": "Kamus global Inggris → Indonesia untuk fitur klik-kata di seluruh teks & soal"
    }
]


# ================= Direct Hugging Face Parquet Loader (Zero 429 Rate Limits!) =================
def fetch_hf_rows(dataset: str, config: str, split: str, total_rows: int, start_offset: int = 0):
    cfg = None if (not config or config == "default") else config
    ds = load_dataset(dataset, cfg, split=split)
    end = min(len(ds), start_offset + total_rows)
    if start_offset >= end:
        return []
    sub = ds.select(range(start_offset, end))
    return [dict(row) for row in sub]


# ================= Text Cleaning & Exam-Rigor Classifiers =================
ACADEMIC_WORDS_SET = {w.lower() for w, _, _ in ACADEMIC_DICTIONARY if " " not in w and len(w) >= 5}

CASUAL_STORY_STARTERS = (
    "dear ", "hi ", "hello ", "once upon", "my mom", "my dad", "my mother", "my father",
    "my friend", "last sunday", "yesterday i", "one day, ", "one day ", "last week, i",
    "i was born", "i remember when", "when i was a", "when i was young", "tom was", "mary was", "john was"
)

CASUAL_PRONOUN_STARTS = (
    "he ", "she ", "they ", "it ", "him ", "her ", "but ", "and ", "so ", "or ",
    "then ", "later ", "that ", "this ", "these ", "those ", "i ", "we ", "you ",
    "my ", "our ", "his ", "her ", "their ", "yes,", "no,", "well,", "oh,"
)


def detokenize(text: str) -> str:
    if not text:
        return ""
    s = re.sub(r"\s+", " ", text).strip()
    s = re.sub(r"\s+([.,?!;:%\)\]])", r"\1", s)
    s = re.sub(r"([\(\[])\s+", r"\1", s)
    s = re.sub(r"\s+n['’]t\b", "n't", s, flags=re.I)
    s = re.sub(r"\s+['’](s|m|re|ve|ll|d)\b", r"'\1", s, flags=re.I)
    s = re.sub(r"\bi\b", "I", s)

    def cap_match(m):
        return m.group(1) + m.group(2).upper()

    s = re.sub(r"(^|[.!?]\s+)([a-z])", cap_match, s)
    if s and s[0].islower():
        s = s[0].upper() + s[1:]
    return s.strip()


def has_clean_text(text: str) -> bool:
    if not text:
        return False
    bad_markers = ["Ã", "â€", "\ufffd", "http://", "https://", "www.", "@", "Tel:", "FAX:", "Click here"]
    if any(b in text for b in bad_markers):
        return False
    non_ascii = sum(1 for c in text if ord(c) > 127 and c not in "‘’“”—–éèàüö°%")
    return non_ascii <= 3


def lexical_academic_score(text: str) -> float:
    words = re.findall(r"[A-Za-z]+", text.lower())
    if not words:
        return 0.0
    long_ratio = sum(1 for w in words if len(w) >= 7) / len(words)
    acad_hits = sum(1 for w in words if w in ACADEMIC_WORDS_SET) / len(words)
    return long_ratio + (acad_hits * 2.5)


def is_academic_passage(article: str) -> bool:
    low = article.strip().lower()
    if low.startswith(CASUAL_STORY_STARTERS):
        return False
    # Reject dialogue-heavy fiction stories (> 4 quotation marks)
    if article.count('"') > 4 or article.count("“") > 4:
        return False
    # Reject first-person personal diary essays
    words = re.findall(r"[A-Za-z]+", low)
    if not words:
        return False
    first_person = sum(1 for w in words if w in ("i", "me", "my", "myself")) / len(words)
    if first_person > 0.035:
        return False
    # Require substantive vocabulary density (B2/C1 university standard)
    return lexical_academic_score(article) >= 0.22


def guess_topic(text: str) -> str:
    low = text.lower()
    buckets = [
        ("Sains & Alam", ["species", "animal", "planet", "earth", "energy", "ocean", "climate", "forest", "cell", "brain", "water", "plant", "biology", "chemical", "gravity", "solar", "weather", "oxygen", "atom", "molecule", "dna", "evolution", "carbon"]),
        ("Teknologi", ["computer", "internet", "robot", "digital", "software", "machine", "technology", "phone", "screen", "online", "artificial", "device", "electric", "algorithm", "network", "data"]),
        ("Kesehatan & Psikologi", ["health", "medical", "doctor", "sleep", "stress", "memory", "exercise", "diet", "disease", "patient", "mental", "habit", "nutrition", "psychology", "cognitive", "therapy"]),
        ("Pendidikan", ["university", "college", "student", "school", "teacher", "professor", "exam", "study", "course", "library", "academic", "classroom", "degree", "research"]),
        ("Sejarah & Budaya", ["century", "history", "ancient", "museum", "tradition", "culture", "art", "music", "festival", "empire", "architecture", "heritage", "civilization", "archaeology"]),
        ("Ekonomi & Sosial", ["company", "business", "market", "economy", "price", "customer", "career", "income", "trade", "community", "government", "policy", "city", "industry", "global", "population"])
    ]
    best_topic, best_score = "Wawasan Umum", 0
    for name, kws in buckets:
        sc = sum(1 for kw in kws if kw in low)
        if sc > best_score:
            best_score = sc
            best_topic = name
    return best_topic


def make_title_from_passage(text: str, fallback: str) -> str:
    first_sent = re.split(r"(?<=[.!?])\s+", text.strip())[0]
    words = first_sent.split()
    if 3 <= len(words) <= 9:
        return first_sent.rstrip(".")
    return " ".join(words[:7]).rstrip(",;:") + "..." if len(words) > 7 else fallback


def classify_reading_question(q_text: str):
    low = q_text.lower()
    if any(k in low for k in ["main idea", "mainly about", "best title", "purpose of the passage", "mainly discuss", "topic of"]):
        return "Gagasan Utama", "hard"
    if any(k in low for k in ["closest in meaning", "word \"", "underlined word", "mean in paragraph", "refers to"]):
        return "Arti Kata & Rujukan", "standard"
    if any(k in low for k in ["except", "not true", "not mentioned", "which of the following is false"]):
        return "Cari yang Tidak Sesuai", "hard"
    if any(k in low for k in ["infer", "conclude", "imply", "suggest", "learn from", "attitude", "tone", "author's"]):
        return "Kesimpulan Bacaan", "hard"
    return "Info di Teks", "standard"


# ================= 1. Load Curated Original 57 Questions =================
def load_original_curated():
    js_path = ROOT / "src" / "data" / "questions.js"
    if not js_path.exists():
        return {}, {}, []
    node_code = (
        "import * as m from './src/data/questions.js'; "
        "console.log(JSON.stringify({tracks: m.LISTENING_TRACKS, passages: m.READING_PASSAGES, questions: m.QUESTIONS}));"
    )
    res = subprocess.run(
        ["node", "--input-type=module", "-e", node_code],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True
    )
    data = json.loads(res.stdout)
    tracks = {}
    for tid, t in data["tracks"].items():
        clean_title = re.sub(r"^Track \d+\s*—\s*", "", t["title"])
        tracks[tid] = {**t, "title": clean_title, "sourceId": "original", "difficulty": "standard"}
    passages = {pid: {**p, "sourceId": "original", "difficulty": "standard"} for pid, p in data["passages"].items()}
    questions = [{**q, "sourceId": "original", "difficulty": "standard"} for q in data["questions"]]
    return tracks, passages, questions


# ================= 2. College-Level Reading (RACE-C + Academic RACE-H) =================
def build_college_reading(target_passages_c=140, target_passages_h=80):
    passages_out = {}
    questions_out = []
    seen_hashes = set()

    def process_race(rows, source_id, prefix, target_passages, is_race_c=False):
        grouped = {}
        for r in rows:
            art = (r.get("article") or "").strip()
            if not has_clean_text(art):
                continue
            words = art.split()
            if not (190 <= len(words) <= 460):
                continue
            if not is_academic_passage(art):
                continue
            key = hashlib.md5(art[:250].encode("utf-8")).hexdigest()[:12]
            if key in seen_hashes:
                continue
            grouped.setdefault(key, {"article": art, "items": []})["items"].append(r)

        picked = 0
        # Sort by higher academic vocabulary richness first!
        ordered_groups = sorted(
            grouped.items(),
            key=lambda kv: lexical_academic_score(kv[1]["article"]),
            reverse=True
        )

        for key, grp in ordered_groups:
            if picked >= target_passages:
                break
            valid_qs = []
            for r in grp["items"]:
                qtxt = (r.get("question") or "").strip()
                opts = r.get("option") if is_race_c else r.get("options")
                if not qtxt or not isinstance(opts, list) or len(opts) != 4:
                    continue
                if not all(isinstance(o, str) and 2 <= len(o.strip()) <= 200 and has_clean_text(o) for o in opts):
                    continue
                if is_race_c:
                    lbl = r.get("label")
                    if lbl not in (0, 1, 2, 3):
                        continue
                    ans = ["A", "B", "C", "D"][lbl]
                else:
                    ans = str(r.get("answer") or "").strip().upper()
                    if ans not in ("A", "B", "C", "D"):
                        continue

                qtxt_clean = re.sub(r"\s*_{1,}\s*", " _____ ", qtxt).strip()
                qtxt_clean = re.sub(r"\s+([.,?!])", r"\1", qtxt_clean)
                valid_qs.append((qtxt_clean, [o.strip() for o in opts], ans))

            if len(valid_qs) < 3:
                continue

            seen_hashes.add(key)
            valid_qs = valid_qs[:5]
            picked += 1
            pid = f"{prefix}_{picked:03d}"

            raw_paras = [p.strip() for p in re.split(r"\n+", grp["article"]) if p.strip()]
            if len(raw_paras) == 1:
                sents = re.split(r"(?<=[.!?])\s+", raw_paras[0])
                if len(sents) >= 6:
                    m1, m2 = len(sents) // 3, (2 * len(sents)) // 3
                    raw_paras = [" ".join(sents[:m1]), " ".join(sents[m1:m2]), " ".join(sents[m2:])]

            lex = lexical_academic_score(grp["article"])
            p_diff = "hard" if (is_race_c and lex >= 0.34) or lex >= 0.38 else "standard"
            topic = guess_topic(grp["article"])
            title = make_title_from_passage(raw_paras[0], f"Bacaan Akademik #{picked}")

            passages_out[pid] = {
                "id": pid,
                "title": title,
                "topic": topic,
                "difficulty": p_diff,
                "sourceId": source_id,
                "paragraphs": raw_paras,
                "glossary": [],
                "wordCount": len(grp["article"].split())
            }

            for idx, (qtxt, opts, ans) in enumerate(valid_qs, 1):
                opt_dict = {"A": opts[0], "B": opts[1], "C": opts[2], "D": opts[3]}
                tag, q_diff = classify_reading_question(qtxt)
                diff = "hard" if (p_diff == "hard" or q_diff == "hard") else "standard"

                if tag == "Gagasan Utama":
                    note = f"Jawabannya {ans}. Untuk soal gagasan utama, cek kalimat pertama di setiap paragraf agar langsung menangkap topik besar bacaan."
                elif tag == "Cari yang Tidak Sesuai":
                    note = f"Jawabannya {ans}. Tiga pilihan lain tertulis jelas di teks, sedangkan pilihan {ans} bertentangan atau tidak disebut."
                elif tag == "Kesimpulan Bacaan":
                    note = f"Jawabannya {ans}. Hubungkan petunjuk tersirat di paragraf terkait untuk menarik kesimpulan yang paling logis."
                else:
                    note = f"Jawabannya {ans}. Cari kata kunci pertanyaan di bacaan sebelah kiri lalu cocokkan maknanya dengan pilihan {ans}."

                questions_out.append({
                    "id": f"Q_{pid}_{idx}",
                    "section": "reading",
                    "patternTag": tag,
                    "difficulty": diff,
                    "sourceId": source_id,
                    "passageId": pid,
                    "trackId": None,
                    "prompt": qtxt,
                    "options": opt_dict,
                    "answer": ans,
                    "translation": f"Pilihan tepat: \"{opt_dict[ans]}\"",
                    "quickNote": note,
                    "vocab": []
                })

    print("Fetching tasksource/race-c (train + test + validation)...")
    race_c_rows = (
        fetch_hf_rows("tasksource/race-c", "default", "test", 708)
        + fetch_hf_rows("tasksource/race-c", "default", "validation", 712)
        + fetch_hf_rows("tasksource/race-c", "default", "train", 2400)
    )
    process_race(race_c_rows, "race_c", "RC", target_passages_c, is_race_c=True)

    print("Fetching ehovy/race (high/test + high/validation)...")
    race_h_rows = (
        fetch_hf_rows("ehovy/race", "high", "test", 1400)
        + fetch_hf_rows("ehovy/race", "high", "validation", 1200)
    )
    process_race(race_h_rows, "race_high", "RH", target_passages_h, is_race_c=False)

    return passages_out, questions_out


# ================= 3. Rigorous Listening (MuTual Reasoning + SciQ Academic Mini-Lectures) =================
def parse_mutual_dialogue(raw_article: str):
    tokens = re.split(r"\b([mf])\s*:\s*", raw_article.strip(), flags=re.I)
    lines = []
    i = 1
    while i + 1 < len(tokens):
        sp_code = tokens[i].lower()
        text = detokenize(tokens[i + 1])
        if text:
            lines.append({
                "speaker": "Woman" if sp_code == "f" else "Man",
                "pitch": 1.15 if sp_code == "f" else 0.85,
                "text": text
            })
        i += 2
    return lines


def clean_mutual_option(opt: str) -> str:
    cleaned = re.sub(r"^\s*[mf]\s*:\s*", "", opt.strip(), flags=re.I)
    return detokenize(cleaned)


def build_listening_corpus(target_mutual=350, target_sciq=300):
    tracks_out = {}
    questions_out = []
    seen_sigs = set()

    print("Fetching tasksource/mutual (validation + train)...")
    mut_rows = (
        fetch_hf_rows("tasksource/mutual", "default", "validation", 886)
        + fetch_hf_rows("tasksource/mutual", "default", "train", 1600)
    )
    picked_m = 0
    for r in mut_rows:
        if picked_m >= target_mutual:
            break
        art = r.get("article") or ""
        opts = r.get("options") or []
        ans = str(r.get("answers") or "").strip().upper()
        if ans not in ("A", "B", "C", "D") or len(opts) != 4:
            continue
        if not has_clean_text(art):
            continue
        lines = parse_mutual_dialogue(art)
        # Require substantive multi-turn reasoning dialogues (at least 3 turns, 40+ words)
        if not (3 <= len(lines) <= 10):
            continue
        word_total = sum(len(l["text"].split()) for l in lines)
        if not (40 <= word_total <= 185):
            continue
        clean_opts = [clean_mutual_option(o) for o in opts]
        if not all(10 <= len(o) <= 185 and has_clean_text(o) and not o.endswith(",") for o in clean_opts):
            continue
        if len(set(o.lower() for o in clean_opts)) < 4:
            continue

        sig = hashlib.md5(art[:160].encode("utf-8")).hexdigest()[:10]
        if sig in seen_sigs:
            continue
        seen_sigs.add(sig)

        picked_m += 1
        tid = f"LM_{picked_m:03d}"
        part = "Part A" if len(lines) <= 4 else "Part B"
        diff = "hard" if len(lines) >= 6 or word_total >= 95 else "standard"
        next_speaker = "Man" if lines[-1]["speaker"] == "Woman" else "Woman"

        tracks_out[tid] = {
            "id": tid,
            "title": f"Percakapan #{picked_m}",
            "part": part,
            "difficulty": diff,
            "sourceId": "mutual",
            "lines": lines
        }
        opt_dict = {"A": clean_opts[0], "B": clean_opts[1], "C": clean_opts[2], "D": clean_opts[3]}
        questions_out.append({
            "id": f"Q_{tid}",
            "section": "listening",
            "patternTag": "Percakapan Panjang" if part == "Part B" else "Percakapan Singkat",
            "difficulty": diff,
            "sourceId": "mutual",
            "passageId": None,
            "trackId": tid,
            "prompt": f"Which response by the {next_speaker.lower()} best continues the conversation?",
            "options": opt_dict,
            "answer": ans,
            "translation": f"Balasan yang tepat: \"{opt_dict[ans]}\"",
            "quickNote": f"Balasan yang paling nyambung adalah pilihan {ans}. Cek detail angka, jadwal, atau koreksi kecil pada ucapan terakhir di teks rekaman.",
            "vocab": []
        })

    print("Fetching allenai/sciq (test + validation + train)...")
    sciq_rows = (
        fetch_hf_rows("allenai/sciq", "default", "test", 1000)
        + fetch_hf_rows("allenai/sciq", "default", "validation", 1000)
        + fetch_hf_rows("allenai/sciq", "default", "train", 1200)
    )
    picked_s = 0
    for r in sciq_rows:
        if picked_s >= target_sciq:
            break
        support = (r.get("support") or "").strip()
        qtxt = (r.get("question") or "").strip()
        correct = (r.get("correct_answer") or "").strip()
        dists = [str(r.get(f"distractor{i}") or "").strip() for i in (1, 2, 3)]
        if not support or not qtxt or not correct or not all(dists):
            continue
        if not has_clean_text(support) or not has_clean_text(qtxt):
            continue
        words = support.split()
        # Require full academic mini-lecture length (65–175 words, at least 3 sentences)
        if not (65 <= len(words) <= 175):
            continue
        if len(re.findall(r"[.!?]", support)) < 3:
            continue
        if any(len(w) > 22 for w in words):
            continue
        all_opts = [correct] + dists
        if len(set(o.lower() for o in all_opts)) < 4:
            continue
        if not all(2 <= len(o) <= 95 and has_clean_text(o) for o in all_opts):
            continue

        sig = hashlib.md5(support[:150].encode("utf-8")).hexdigest()[:10]
        if sig in seen_sigs:
            continue
        seen_sigs.add(sig)

        picked_s += 1
        tid = f"LS_{picked_s:03d}"
        topic = guess_topic(support)
        diff = "hard" if lexical_academic_score(support) >= 0.36 or len(words) >= 115 else "standard"

        tracks_out[tid] = {
            "id": tid,
            "title": f"Penjelasan Singkat #{picked_s} — {topic}",
            "part": "Part C",
            "difficulty": diff,
            "sourceId": "sciq",
            "lines": [{"speaker": "Lecturer", "pitch": 0.92, "text": detokenize(support)}]
        }

        shuffled = all_opts[:]
        RNG.shuffle(shuffled)
        ans_letter = ["A", "B", "C", "D"][shuffled.index(correct)]
        opt_dict = {"A": shuffled[0], "B": shuffled[1], "C": shuffled[2], "D": shuffled[3]}
        questions_out.append({
            "id": f"Q_{tid}",
            "section": "listening",
            "patternTag": f"Penjelasan Singkat ({topic})",
            "difficulty": diff,
            "sourceId": "sciq",
            "passageId": None,
            "trackId": tid,
            "prompt": detokenize(qtxt),
            "options": opt_dict,
            "answer": ans_letter,
            "translation": f"Jawaban sesuai audio: \"{correct}\"",
            "quickNote": f"Jawabannya \"{correct}\". Dengarkan istilah kunci dan definisi yang dijelaskan pembicara, lalu cocokkan pada teks rekaman di bawah.",
            "vocab": []
        })

    return tracks_out, questions_out


# ================= 4. Academic/Formal Structure from CLOTH =================
GRAMMAR_SIGNAL_WORDS = {
    "although", "though", "however", "therefore", "nevertheless", "moreover", "furthermore",
    "because", "unless", "until", "while", "whereas", "despite", "since", "whether", "before", "after",
    "when", "where", "which", "who", "whose", "whom", "that", "what",
    "in", "on", "at", "by", "for", "from", "into", "with", "without", "through", "across", "during", "between", "among", "against", "toward", "towards",
    "make", "made", "take", "took", "taken", "give", "gave", "given", "keep", "kept", "turn", "raise", "rise", "reach", "arrive",
    "has", "have", "had", "is", "are", "was", "were", "be", "been", "being", "would", "could", "should", "must", "might",
    "much", "many", "few", "little", "less", "more", "most", "another", "other", "others", "either", "neither", "both", "each", "every",
    "hardly", "barely", "rarely", "seldom", "never", "already", "yet", "still", "even", "rather", "otherwise", "instead"
}


def classify_cloth_pattern(options_list):
    lows = [o.lower() for o in options_list]
    if sum(1 for w in lows if w in {"although", "though", "however", "therefore", "because", "unless", "until", "while", "despite", "whereas", "whether", "since", "nevertheless", "moreover", "otherwise"}) >= 2:
        return "Kata Penghubung", "hard"
    if sum(1 for w in lows if w in {"in", "on", "at", "by", "for", "from", "into", "with", "without", "through", "during", "between", "among", "against", "across"}) >= 2:
        return "Kata Depan (in/on/at/for)", "standard"
    if sum(1 for w in lows if w in {"who", "whom", "whose", "which", "where", "when", "what"}) >= 2:
        return "Penghubung (who/which/where)", "standard"
    if sum(1 for w in lows if w in {"much", "many", "few", "little", "less", "more", "another", "other", "others", "either", "neither", "both", "each", "every"}) >= 2:
        return "Jumlah & Perbandingan", "standard"
    if all(w.endswith("ly") for w in lows):
        return "Kata Keterangan (-ly)", "hard"
    if all(w.endswith("ing") for w in lows) or all(w.endswith("ed") for w in lows):
        return "Bentuk Kata Kerja", "hard"
    if sum(1 for w in lows if w in {"very", "quite", "rather", "too", "so", "enough", "hardly", "barely", "still", "already", "yet"}) >= 2:
        return "Kata Penguat", "standard"
    return "Pilihan Kata Akademik", "hard"


def build_cloth_structure(target_count=700):
    print("Fetching AndyChiang/cloth (test + validation)...")
    rows = (
        fetch_hf_rows("AndyChiang/cloth", "default", "test", 8000)
        + fetch_hf_rows("AndyChiang/cloth", "default", "validation", 4000)
    )
    seen_sentences = set()
    candidates = []

    for r in rows:
        sent = (r.get("sentence") or "").strip()
        ans = (r.get("answer") or "").strip()
        dists = r.get("distractors") or []
        if not sent or not ans or len(dists) != 3:
            continue
        if sent.count("[MASK]") != 1:
            continue
        if not has_clean_text(sent):
            continue

        clean_sent = re.sub(r"\s*\[MASK\]\s*", " _____ ", sent).strip()
        clean_sent = re.sub(r"\s+", " ", clean_sent)
        clean_sent = re.sub(r"\s+([.,?!;:])", r"\1", clean_sent)

        words = clean_sent.split()
        # Require substantive formal/academic sentence length (13–32 words)
        if not (13 <= len(words) <= 32):
            continue
        if not (clean_sent[0].isupper() or clean_sent.startswith("_____")):
            continue
        if not clean_sent.endswith((".", "?")):
            continue
        if clean_sent.lower().startswith(CASUAL_PRONOUN_STARTS):
            continue
        if '"' in clean_sent or "''" in clean_sent or "“" in clean_sent or "!" in clean_sent:
            continue
        # Reject first-person personal stories ("my mom", "I felt")
        if re.search(r"\b(i|me|my|mom|dad|grandma|grandpa)\b", clean_sent, flags=re.I):
            continue

        all_opts = [ans] + [str(d).strip() for d in dists]
        if not all(o and o.isalpha() and len(o) <= 18 for o in all_opts):
            continue
        if len(set(o.lower() for o in all_opts)) < 4:
            continue

        norm_key = clean_sent.lower()
        if norm_key in seen_sentences:
            continue
        seen_sentences.add(norm_key)

        grammar_hits = sum(1 for o in all_opts if o.lower() in GRAMMAR_SIGNAL_WORDS)
        lex_score = lexical_academic_score(clean_sent)
        # Keep only grammar-focused OR high-academic-vocabulary sentences
        if grammar_hits == 0 and lex_score < 0.28:
            continue

        priority = grammar_hits * 2.0 + lex_score * 5.0
        candidates.append((priority, lex_score, clean_sent, ans, all_opts))

    candidates.sort(key=lambda x: x[0], reverse=True)
    selected = candidates[:target_count]
    RNG.shuffle(selected)

    questions_out = []
    for idx, (_, lex_score, clean_sent, ans, all_opts) in enumerate(selected, 1):
        shuffled = all_opts[:]
        RNG.shuffle(shuffled)
        ans_letter = ["A", "B", "C", "D"][shuffled.index(ans)]
        opt_dict = {"A": shuffled[0], "B": shuffled[1], "C": shuffled[2], "D": shuffled[3]}
        tag, base_diff = classify_cloth_pattern(all_opts)
        diff = "hard" if (base_diff == "hard" and lex_score >= 0.30) or lex_score >= 0.40 else "standard"
        completed = clean_sent.replace("_____", ans)
        questions_out.append({
            "id": f"SC_{idx:04d}",
            "section": "structure",
            "patternTag": tag,
            "difficulty": diff,
            "sourceId": "cloth",
            "passageId": None,
            "trackId": None,
            "prompt": clean_sent,
            "options": opt_dict,
            "answer": ans_letter,
            "translation": completed,
            "quickNote": f"Kata yang paling pas melengkapi kalimat ini adalah \"{ans}\". Coba baca kalimat lengkapnya di bawah agar terasa alurnya.",
            "vocab": []
        })

    return questions_out


# ================= 5. Formal Written Expression (JFLEG + Grammarly CoEdIT) =================
STOPWORDS = {
    "the", "and", "or", "but", "not", "it", "he", "she", "we", "they", "you", "i",
    "this", "that", "there", "here", "my", "your", "our", "so", "as", "if", "of"
}
PREPOSITIONS = {"in", "on", "at", "to", "for", "of", "with", "by", "from", "about", "into", "over", "under", "between", "among"}
BE_AUX = {"is", "are", "was", "were", "am", "be", "been", "being", "has", "have", "had", "do", "does", "did"}
ARTICLES = {"a", "an", "the"}
PRONOUNS = {"he", "him", "his", "she", "her", "they", "them", "their", "it", "its", "who", "whom", "whose", "which", "that"}

IRREGULAR_PAIRS = {
    frozenset(p) for p in [
        ("go", "went"), ("go", "gone"), ("went", "gone"), ("see", "saw"), ("see", "seen"), ("saw", "seen"),
        ("take", "took"), ("take", "taken"), ("took", "taken"), ("write", "wrote"), ("write", "written"),
        ("give", "gave"), ("give", "given"), ("make", "made"), ("build", "built"), ("find", "found"),
        ("choose", "chose"), ("choose", "chosen"), ("know", "knew"), ("know", "known"), ("grow", "grew"),
        ("grow", "grown"), ("begin", "began"), ("begin", "begun"), ("speak", "spoke"), ("speak", "spoken"),
        ("break", "broke"), ("break", "broken"), ("buy", "bought"), ("bring", "brought"), ("teach", "taught"),
        ("think", "thought"), ("feel", "felt"), ("keep", "kept"), ("leave", "left"), ("lose", "lost"),
        ("meet", "met"), ("pay", "paid"), ("say", "said"), ("sell", "sold"), ("send", "sent"),
        ("spend", "spent"), ("tell", "told"), ("understand", "understood"), ("win", "won"),
        ("much", "many"), ("less", "fewer"), ("good", "well"), ("bad", "badly"), ("other", "another"),
        ("since", "for"), ("during", "while"), ("although", "despite"), ("because", "since"),
        ("child", "children"), ("person", "people"), ("woman", "women"), ("man", "men"), ("life", "lives"),
        ("become", "became"), ("come", "came"), ("run", "ran"), ("fall", "fell"), ("fallen", "fell"),
        ("hold", "held"), ("lead", "led"), ("rise", "rose"), ("risen", "rose"), ("drive", "drove"), ("driven", "drove")
    ]
}


def explain_gec_pair(wrong: str, right: str):
    w, r = wrong.lower(), right.lower()
    if w in BE_AUX and r in BE_AUX:
        return "Kesesuaian Kata Kerja", f"Kata \"{wrong}\" kurang cocok dengan subjek atau waktu kalimatnya — seharusnya \"{right}\"."
    if w in PREPOSITIONS and r in PREPOSITIONS:
        return "Kata Depan (Preposisi)", f"Kata depan \"{wrong}\" kurang tepat di sini — pasangan yang benar adalah \"{right}\"."
    if w in ARTICLES and r in ARTICLES:
        return "Kata Sandang (a/an/the)", f"Kata \"{wrong}\" seharusnya diganti \"{right}\"."
    if w in PRONOUNS and r in PRONOUNS:
        return "Kata Ganti", f"Kata ganti \"{wrong}\" seharusnya \"{right}\" agar cocok dengan rujukannya."
    if w + "s" == r or w + "es" == r or (w.endswith("y") and w[:-1] + "ies" == r):
        return "Tunggal & Jamak (-s)", f"Kata \"{wrong}\" perlu bentuk jamak/tunggal menjadi \"{right}\"."
    if r + "s" == w or r + "es" == w or (r.endswith("y") and r[:-1] + "ies" == w):
        return "Tunggal & Jamak (-s)", f"Kata \"{wrong}\" kelebihan akhiran -s — seharusnya \"{right}\"."
    if (w + "ly" == r) or (r + "ly" == w):
        return "Kata Sifat & Keterangan (-ly)", f"Bentuk kata \"{wrong}\" seharusnya \"{right}\" agar sesuai fungsinya di kalimat."
    if (w.endswith("ed") != r.endswith("ed")) or (w.endswith("ing") != r.endswith("ing")):
        return "Bentuk Kata Kerja", f"Bentuk kata kerja \"{wrong}\" kurang tepat — seharusnya \"{right}\"."
    return "Pilihan Kata", f"Bagian \"{wrong}\" kurang tepat — seharusnya \"{right}\"."


def is_likely_grammar_diff(wrong: str, right: str) -> bool:
    w, r = wrong.lower(), right.lower()
    if w == r or not (w.isalpha() and r.isalpha()):
        return False
    if (w in BE_AUX and r in BE_AUX) or (w in PREPOSITIONS and r in PREPOSITIONS) or (w in ARTICLES and r in ARTICLES) or (w in PRONOUNS and r in PRONOUNS):
        return True
    if w.startswith(r) or r.startswith(w):
        diff_tail = w[len(r):] if len(w) > len(r) else r[len(w):]
        if diff_tail in ("s", "es", "ed", "d", "ing", "ly", "er", "est", "al", "ic", "ion", "tion", "ment", "ness", "ful"):
            return True
    if (w.endswith("y") and r == w[:-1] + "ies") or (r.endswith("y") and w == r[:-1] + "ies"):
        return True
    if (w.endswith("y") and r == w[:-1] + "ied") or (r.endswith("y") and w == r[:-1] + "ied"):
        return True
    if (w.endswith("e") and r == w[:-1] + "ing") or (r.endswith("e") and w == r[:-1] + "ing"):
        return True
    return frozenset((w, r)) in IRREGULAR_PAIRS


def sentence_pair_to_written_item(err_sent: str, cor_sent: str):
    err_clean = detokenize(err_sent)
    cor_clean = detokenize(cor_sent)
    if not has_clean_text(err_clean) or not has_clean_text(cor_clean):
        return None
    if not err_clean.endswith((".", "?")):
        return None
    if '"' in err_clean or "!" in err_clean:
        return None

    tok_re = re.compile(r"[A-Za-z]+(?:'[A-Za-z]+)?|[^\w\s]")
    err_toks = tok_re.findall(err_clean)
    cor_toks = tok_re.findall(cor_clean)
    word_count = sum(1 for t in err_toks if t[0].isalpha())
    if not (11 <= word_count <= 28):
        return None

    sm = difflib.SequenceMatcher(None, err_toks, cor_toks)
    diffs = [op for op in sm.get_opcodes() if op[0] != "equal"]
    if len(diffs) != 1:
        return None
    tag, i1, i2, j1, j2 = diffs[0]
    if tag != "replace" or (i2 - i1) != 1 or (j2 - j1) != 1:
        return None

    err_idx = i1
    wrong_word = err_toks[err_idx]
    right_word = cor_toks[j1]
    if not is_likely_grammar_diff(wrong_word, right_word):
        return None

    candidate_idxs = [
        i for i, t in enumerate(err_toks)
        if i != err_idx and t.isalpha() and len(t) >= 3 and t.lower() not in STOPWORDS and t.lower() != wrong_word.lower()
    ]
    if len(candidate_idxs) < 3:
        return None

    chosen_others = []
    step_buckets = [
        [i for i in candidate_idxs if i < len(err_toks) // 3],
        [i for i in candidate_idxs if len(err_toks) // 3 <= i < (2 * len(err_toks)) // 3],
        [i for i in candidate_idxs if i >= (2 * len(err_toks)) // 3],
    ]
    for b in step_buckets:
        if b:
            chosen_others.append(RNG.choice(b))
    for i in RNG.sample(candidate_idxs, len(candidate_idxs)):
        if len(chosen_others) >= 3:
            break
        if i not in chosen_others and all(abs(i - c) >= 2 for c in chosen_others + [err_idx]):
            chosen_others.append(i)
    for i in candidate_idxs:
        if len(chosen_others) >= 3:
            break
        if i not in chosen_others:
            chosen_others.append(i)
    if len(chosen_others) < 3:
        return None

    mark_idxs = sorted([err_idx] + chosen_others[:3])
    letters = ["A", "B", "C", "D"]
    idx_to_letter = {idx: letters[k] for k, idx in enumerate(mark_idxs)}
    ans_letter = idx_to_letter[err_idx]
    opt_dict = {letters[k]: err_toks[idx] for k, idx in enumerate(mark_idxs)}

    rebuilt = []
    for i, t in enumerate(err_toks):
        piece = f"**{t}** ({idx_to_letter[i]})" if i in idx_to_letter else t
        if i > 0 and t not in ".,?!;:)]" and err_toks[i - 1] not in "([":
            rebuilt.append(" " + piece)
        else:
            rebuilt.append(piece)
    prompt = "".join(rebuilt).strip()

    pat, note = explain_gec_pair(wrong_word, right_word)
    lex = lexical_academic_score(cor_clean)
    diff = "hard" if lex >= 0.30 or word_count >= 19 else "standard"
    return {
        "prompt": prompt,
        "options": opt_dict,
        "answer": ans_letter,
        "patternTag": pat,
        "difficulty": diff,
        "translation": cor_clean,
        "quickNote": note
    }


def build_written_corpus(target_jfleg=120, target_coedit=450):
    questions_out = []
    seen = set()

    print("Fetching jhu-clsp/jfleg (test + validation)...")
    jfleg_rows = (
        fetch_hf_rows("jhu-clsp/jfleg", "default", "test", 748)
        + fetch_hf_rows("jhu-clsp/jfleg", "default", "validation", 754)
    )
    picked_j = 0
    for r in jfleg_rows:
        if picked_j >= target_jfleg:
            break
        src = r.get("sentence") or ""
        for c in (r.get("corrections") or []):
            item = sentence_pair_to_written_item(src, c)
            if item and item["translation"].lower() not in seen:
                seen.add(item["translation"].lower())
                picked_j += 1
                questions_out.append({
                    "id": f"WJ_{picked_j:04d}",
                    "section": "written",
                    "sourceId": "jfleg",
                    "passageId": None,
                    "trackId": None,
                    "vocab": [],
                    **item
                })
                break

    print("Fetching grammarly/coedit (train)...")
    coedit_rows = fetch_hf_rows("grammarly/coedit", "default", "train", 15000)
    picked_c = 0
    for r in coedit_rows:
        if picked_c >= target_coedit:
            break
        if r.get("task") != "gec":
            continue
        raw_src = r.get("src") or ""
        tgt = r.get("tgt") or ""
        src = re.sub(r"^[^:]{5,60}:\s*", "", raw_src).strip()
        item = sentence_pair_to_written_item(src, tgt)
        if item and item["translation"].lower() not in seen:
            seen.add(item["translation"].lower())
            picked_c += 1
            questions_out.append({
                "id": f"WC_{picked_c:04d}",
                "section": "written",
                "sourceId": "coedit",
                "passageId": None,
                "trackId": None,
                "vocab": [],
                **item
            })

    return questions_out


# ================= 6. Save to SQLite DB (Primary Backend Source of Truth) =================
def save_to_sqlite(tracks, passages, questions):
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    if DB_PATH.exists():
        DB_PATH.unlink()

    conn = sqlite3.connect(str(DB_PATH))
    conn.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))

    source_counts = {}
    for q in questions:
        source_counts[q["sourceId"]] = source_counts.get(q["sourceId"], 0) + 1
    source_counts["nawl_curated"] = len(ACADEMIC_DICTIONARY)

    for s in SOURCES_META:
        conn.execute(
            "INSERT INTO sources (id, name, repo_id, url, license, use_case, item_count) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (s["id"], s["name"], s["repo_id"], s["url"], s["license"], s["use_case"], source_counts.get(s["id"], 0))
        )

    for p in passages.values():
        conn.execute(
            "INSERT INTO passages (id, title, topic, difficulty, source_id, paragraphs_json, glossary_json, word_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (
                p["id"], p["title"], p["topic"], p.get("difficulty", "standard"), p["sourceId"],
                json.dumps(p["paragraphs"], ensure_ascii=False),
                json.dumps(p.get("glossary", []), ensure_ascii=False),
                p.get("wordCount", sum(len(x.split()) for x in p["paragraphs"]))
            )
        )

    for t in tracks.values():
        conn.execute(
            "INSERT INTO audio_tracks (id, title, part, difficulty, source_id, lines_json) VALUES (?, ?, ?, ?, ?, ?)",
            (t["id"], t["title"], t["part"], t.get("difficulty", "standard"), t["sourceId"], json.dumps(t["lines"], ensure_ascii=False))
        )

    for q in questions:
        conn.execute(
            """INSERT INTO questions
               (id, section, pattern_tag, difficulty, source_id, passage_id, track_id, prompt, options_json, answer, translation, quick_note, vocab_json)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                q["id"], q["section"], q["patternTag"], q.get("difficulty", "standard"), q["sourceId"],
                q.get("passageId"), q.get("trackId"),
                q["prompt"], json.dumps(q["options"], ensure_ascii=False),
                q["answer"], q.get("translation", ""), q.get("quickNote", ""),
                json.dumps(q.get("vocab", []), ensure_ascii=False)
            )
        )

    dict_map = {}
    for w, m, cat in ACADEMIC_DICTIONARY:
        dict_map[w.lower()] = (w, m, cat, "nawl_curated")
    for q in questions:
        for v in q.get("vocab", []):
            k = v["word"].strip().lower()
            if k and k not in dict_map:
                dict_map[k] = (v["word"].strip(), v["meaning"].strip(), q["section"].title(), q["sourceId"])

    for w, m, cat, sid in dict_map.values():
        conn.execute(
            "INSERT OR IGNORE INTO dictionary (word, meaning, category, source_id) VALUES (?, ?, ?, ?)",
            (w, m, cat, sid)
        )

    conn.commit()

    # Keep small manifest in public/corpus only as metadata reference; actual quiz runs via Express Backend API!
    PUBLIC_CORPUS.mkdir(parents=True, exist_ok=True)
    by_sec = {}
    for sec, cnt in conn.execute("SELECT section, COUNT(*) FROM questions GROUP BY section"):
        by_sec[sec] = cnt
    by_diff = {}
    for d, cnt in conn.execute("SELECT difficulty, COUNT(*) FROM questions GROUP BY difficulty"):
        by_diff[d] = cnt

    print("\n=== UNIVERSITY-STANDARD DATABASE SUMMARY ===")
    for row in conn.execute("SELECT section, difficulty, source_name, total_questions FROM v_corpus_summary"):
        print(f"  {row[0]:10s} | {row[1]:8s} | {row[3]:4d} soal | {row[2]}")
    print(f"\nTOTAL: {len(questions)} soal | By section: {by_sec} | By difficulty: {by_diff}")
    print(f"Passages: {len(passages)} | Audio tracks: {len(tracks)} | Dictionary: {len(dict_map)}")
    print(f"SQLite DB: {DB_PATH} ({DB_PATH.stat().st_size / (1024*1024):.2f} MB)")
    conn.close()


def main():
    t0 = time.time()
    all_tracks, all_passages, all_questions = load_original_curated()

    race_passages, race_qs = build_college_reading(target_passages_c=140, target_passages_h=80)
    all_passages.update(race_passages)
    all_questions.extend(race_qs)

    listen_tracks, listen_qs = build_listening_corpus(target_mutual=350, target_sciq=300)
    all_tracks.update(listen_tracks)
    all_questions.extend(listen_qs)

    cloth_qs = build_cloth_structure(target_count=700)
    all_questions.extend(cloth_qs)

    written_qs = build_written_corpus(target_jfleg=120, target_coedit=450)
    all_questions.extend(written_qs)

    save_to_sqlite(all_tracks, all_passages, all_questions)
    print(f"Built in {time.time() - t0:.1f}s")


if __name__ == "__main__":
    main()
