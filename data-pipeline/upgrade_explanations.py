"""
Upgrades bulk-imported explanations (`quick_note` and redundant English `translation`)
across database/usept_corpus.db so EVERY question gives:
  - Reading (race_c, race_high): exact Paragraph # + matched proof sentence from the passage
    (eliminating confusing "di bacaan sebelah kiri" boilerplate completely).
  - Written Expression (coedit, jfleg): exact wrong -> right correction citing the real
    trigger word from THIS sentence (e.g. `other` + plural noun -> `other alternatives`).
  - Structure (cloth): real contextual grammar/collocation/connector reasoning from the
    exact phrase surrounding the blank, with Indonesian meaning.
  - Listening (mutual, sciq): exact key cue line quoted from the audio transcript.

Hand-crafted explanations in `original` (57 Qs) and `usept_cbt_5opt` (71 Qs) are preserved untouched.
"""

import json
import math
import re
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "database" / "usept_corpus.db"

STOPWORDS = {
    "the", "a", "an", "of", "to", "in", "on", "at", "for", "by", "with", "from",
    "as", "is", "are", "was", "were", "be", "been", "being", "am", "it", "its",
    "this", "that", "these", "those", "he", "she", "they", "them", "their", "his",
    "her", "we", "us", "our", "you", "your", "i", "my", "me", "and", "or", "but",
    "if", "not", "no", "so", "do", "does", "did", "have", "has", "had", "can",
    "could", "will", "would", "shall", "should", "may", "might", "must", "which",
    "who", "whom", "whose", "what", "when", "where", "why", "how", "than", "then",
    "there", "here", "into", "about", "over", "under", "between", "through", "up",
    "down", "out", "off", "all", "some", "any", "most", "more", "very", "just",
    "also", "only", "even", "such", "many", "much", "other", "one", "two",
    "according", "passage", "author", "following", "true", "false", "except",
    "paragraph", "infer", "inferred", "learn", "know", "text", "best", "title",
    "main", "idea", "probably", "mainly", "says", "said", "does", "mean", "word",
}

PLURAL_TRIGGERS = {
    "other": "other (lainnya)",
    "many": "many (banyak)",
    "several": "several (beberapa)",
    "few": "few (sedikit/beberapa)",
    "various": "various (berbagai)",
    "numerous": "numerous (banyak sekali)",
    "multiple": "multiple (banyak/ganda)",
    "different": "different (beragam)",
    "both": "both (keduanya)",
    "these": "these (ini — jamak)",
    "those": "those (itu — jamak)",
    "some": "some (beberapa)",
    "all": "all (semua)",
    "most": "most (sebagian besar)",
    "two": "two (dua)",
    "three": "three (tiga)",
    "four": "four (empat)",
    "five": "five (lima)",
    "ten": "ten (sepuluh)",
    "hundreds": "hundreds of (ratusan)",
    "thousands": "thousands of (ribuan)",
    "millions": "millions of (jutaan)",
    "among": "among (di antara banyak)",
    "between": "between (di antara)",
}

SINGULAR_TRIGGERS = {
    "a": "a (sebuah/satu)",
    "an": "an (sebuah/satu)",
    "one": "one (satu)",
    "every": "every (setiap)",
    "each": "each (masing-masing)",
    "this": "this (ini — tunggal)",
    "that": "that (itu — tunggal)",
    "another": "another (satu lagi)",
    "single": "single (tunggal)",
    "much": "much (banyak — tak terhitung)",
    "little": "little (sedikit — tak terhitung)",
}

UNCOUNTABLE_NOUNS = {
    "information", "advice", "equipment", "research", "furniture", "knowledge",
    "evidence", "progress", "work", "science", "traffic", "music", "news",
    "weather", "software", "hardware", "water", "money", "time", "space",
    "health", "education", "energy", "pollution", "technology", "feedback",
    "staff", "luggage", "baggage", "homework", "behavior", "behaviour",
    "transport", "transportation", "electricity", "food", "air", "damage",
    "help", "access", "data", "media", "poverty", "violence", "wealth",
    "freedom", "safety", "security", "training", "learning", "understanding",
    "communication", "experience", "employment", "unemployment", "attention",
    "importance", "significance", "growth", "development", "population",
}

MODALS = {"can", "could", "will", "would", "shall", "should", "may", "might", "must"}
PREPOSITIONS = {
    "in", "on", "at", "to", "for", "of", "with", "by", "from", "about", "into",
    "onto", "through", "across", "between", "among", "during", "without", "within",
    "under", "over", "after", "before", "against", "toward", "towards", "upon",
    "beyond", "around", "along", "behind", "beside", "besides", "despite", "until",
}
DETERMINERS = {
    "the", "a", "an", "my", "your", "his", "her", "its", "our", "their",
    "this", "that", "these", "those", "some", "any", "no", "every", "each",
}

CONNECTOR_MEANINGS = {
    "although": "meskipun (menunjukkan pertentangan dua klausa)",
    "though": "walaupun / meskipun (menunjukkan kontras)",
    "even though": "meskipun (kontras kuat antara dua klausa)",
    "however": "namun / akan tetapi (membalik arah kalimat sebelumnya)",
    "nevertheless": "meskipun demikian (kontras terhadap pernyataan sebelumnya)",
    "nonetheless": "walaupun begitu (kontras formal)",
    "but": "tetapi (menghubungkan dua hal yang berlawanan)",
    "yet": "namun / tetapi (menyatakan hal yang kontras)",
    "while": "sementara / sedangkan (dua hal bersamaan atau kontras)",
    "whereas": "sedangkan (membandingkan dua hal yang bertolak belakang)",
    "because": "karena (diikuti klausa alasan: Subjek + Verb)",
    "since": "karena / sejak (menunjukkan alasan atau titik waktu awal)",
    "as": "karena / ketika / sebagai (menghubungkan alasan atau waktu)",
    "therefore": "oleh karena itu (menunjukkan kesimpulan / akibat)",
    "thus": "dengan demikian (menunjukkan akibat logis)",
    "so": "sehingga / jadi (menunjukkan akibat langsung)",
    "consequently": "akibatnya (hasil dari sebab sebelumnya)",
    "moreover": "selain itu / terlebih lagi (menambah argumen searah)",
    "furthermore": "lebih lanjut / selain itu (menambah informasi pendukung)",
    "besides": "selain itu (menambahkan alasan tambahan)",
    "instead": "sebagai gantinya / malah (menunjukkan pengganti)",
    "otherwise": "jika tidak / kalau tidak (menunjukkan konsekuensi sebaliknya)",
    "unless": "kecuali jika (= if not, syarat negatif)",
    "until": "sampai / hingga (batas waktu terjadinya sesuatu)",
    "before": "sebelum (urutan waktu lebih awal)",
    "after": "setelah (urutan waktu sesudahnya)",
    "when": "ketika / saat (menunjukkan waktu kejadian)",
    "if": "jika / apabila (kalimat pengandaian / syarat)",
    "whether": "apakah (memperkenalkan pilihan / ketidakpastian)",
    "despite": "meskipun (kata depan, diikuti Kata Benda atau V-ing)",
    "and": "dan (menggabungkan dua unsur yang sejajar)",
    "or": "atau (menyatakan pilihan)",
    "nor": "maupun tidak (pasangan neither ... nor)",
    "than": "daripada (pasangan perbandingan more/-er ... than)",
}

PREP_MEANINGS = {
    "in": "di dalam / pada (bulan, tahun, bidang, kondisi)",
    "on": "di atas / pada (hari, tanggal, topik tertentu)",
    "at": "di / pada (titik lokasi spesifik, jam, tingkat)",
    "for": "untuk / selama (tujuan atau durasi waktu)",
    "to": "ke / kepada / untuk (arah, penerima, atau diikuti V1 polos)",
    "of": "dari / milik (menunjukkan bagian atau kepemilikan)",
    "with": "dengan / bersama (alat, penyerta, atau ciri)",
    "without": "tanpa (ketiadaan sesuatu)",
    "by": "oleh / dengan cara / sebelum batas waktu",
    "from": "dari (asal sumber, tempat, atau rentang awal)",
    "about": "tentang / sekitar (topik atau perkiraan)",
    "into": "ke dalam / menjadi (gerakan masuk atau perubahan bentuk)",
    "through": "melalui / melewati (menembus proses atau kesulitan)",
    "across": "melintasi / di seberang",
    "between": "di antara dua hal",
    "among": "di antara banyak hal (lebih dari dua)",
    "during": "selama (diikuti Kata Benda periode waktu)",
    "under": "di bawah (posisi atau kondisi tekanan/aturan)",
    "over": "di atas / lebih dari / selama rentang waktu",
    "against": "melawan / menentang / bersandar pada",
    "toward": "menuju / terhadap",
    "towards": "menuju / terhadap",
    "upon": "pada / di atas (bentuk formal dari on)",
    "beyond": "melampaui / di luar batas",
    "within": "di dalam batas (waktu atau ruang)",
    "around": "di sekitar / kira-kira",
    "along": "sepanjang / bersama",
}

PHRASAL_HINTS = {
    ("get", "through"): "berhasil melewati (masa sulit / ujian)",
    ("got", "through"): "berhasil melewati (masa sulit / ujian)",
    ("go", "through"): "mengalami / melewati suatu proses",
    ("went", "through"): "mengalami / melewati suatu proses",
    ("look", "for"): "mencari",
    ("looked", "for"): "mencari",
    ("look", "after"): "merawat / menjaga",
    ("look", "into"): "menyelidiki / memeriksa",
    ("look", "up"): "mencari informasi / membaik",
    ("look", "forward"): "menantikan dengan antusias",
    ("give", "up"): "menyerah / berhenti",
    ("gave", "up"): "menyerah / berhenti",
    ("find", "out"): "menemukan fakta / mengetahui",
    ("found", "out"): "menemukan fakta / mengetahui",
    ("carry", "out"): "melaksanakan / menjalankan",
    ("carried", "out"): "melaksanakan / menjalankan",
    ("turn", "out"): "ternyata / berakhir menjadi",
    ("turned", "out"): "ternyata / berakhir menjadi",
    ("turn", "down"): "menolak / mengecilkan",
    ("turn", "into"): "berubah menjadi",
    ("take", "off"): "lepas landas / melepas / mulai melejit",
    ("took", "off"): "lepas landas / melepas / mulai melejit",
    ("take", "up"): "mulai menekuni / memakan (ruang/waktu)",
    ("take", "over"): "mengambil alih",
    ("take", "part"): "ikut serta / berpartisipasi",
    ("take", "place"): "terjadi / berlangsung",
    ("make", "up"): "membentuk / mengarang / berdamai",
    ("made", "up"): "terdiri dari / membentuk",
    ("come", "up"): "muncul / mengajukan ide",
    ("came", "up"): "muncul / mengajukan ide",
    ("come", "across"): "menemukan secara kebetulan",
    ("came", "across"): "menemukan secara kebetulan",
    ("put", "off"): "menunda",
    ("put", "up"): "mendirikan / menampung / bertahan",
    ("set", "up"): "mendirikan / menyiapkan",
    ("bring", "about"): "menyebabkan / memicu terjadinya",
    ("brought", "about"): "menyebabkan / memicu terjadinya",
    ("point", "out"): "menunjukkan / menekankan",
    ("work", "out"): "berhasil / memecahkan / berolahraga",
    ("figure", "out"): "memahami / menemukan jawaban",
    ("run", "out"): "kehabisan",
    ("ran", "out"): "kehabisan",
    ("end", "up"): "akhirnya menjadi / berujung pada",
    ("ended", "up"): "akhirnya menjadi / berujung pada",
    ("depend", "on"): "bergantung pada",
    ("depends", "on"): "bergantung pada",
    ("rely", "on"): "mengandalkan",
    ("focus", "on"): "berfokus pada",
    ("based", "on"): "berdasarkan pada",
    ("belong", "to"): "milik / termasuk ke dalam",
    ("lead", "to"): "mengarah pada / menyebabkan",
    ("led", "to"): "mengarah pada / menyebabkan",
    ("result", "in"): "mengakibatkan / berujung pada",
    ("result", "from"): "disebabkan oleh",
    ("deal", "with"): "menangani / berurusan dengan",
    ("cope", "with"): "mengatasi / menghadapi",
    ("agree", "with"): "setuju dengan",
    ("interested", "in"): "tertarik pada",
    ("responsible", "for"): "bertanggung jawab atas",
    ("similar", "to"): "mirip dengan",
    ("different", "from"): "berbeda dari",
    ("aware", "of"): "sadar akan",
    ("capable", "of"): "mampu melakukan",
    ("full", "of"): "penuh dengan",
    ("proud", "of"): "bangga terhadap",
    ("afraid", "of"): "takut akan",
    ("tired", "of"): "lelah / bosan dengan",
    ("used", "to"): "terbiasa / dulu sering",
    ("known", "for"): "dikenal karena",
    ("known", "as"): "dikenal sebagai",
    ("good", "at"): "mahir dalam",
    ("attend", "school"): "menghadiri / bersekolah (tanpa kata depan 'to')",
    ("make", "sense"): "masuk akal",
    ("pay", "attention"): "memperhatikan",
}

RELATIVE_HINTS = {
    "who": 'untuk merujuk ORANG sebagai subjek ("yang ...")',
    "whom": 'untuk merujuk ORANG sebagai objek',
    "whose": 'untuk menyatakan KEPEMILIKAN ("yang ...-nya")',
    "which": 'untuk merujuk BENDA atau HAL ("yang ...")',
    "where": 'untuk merujuk TEMPAT ("di mana ...")',
    "when": 'untuk merujuk WAKTU ("ketika / saat ...")',
    "that": 'penghubung untuk orang/benda atau penjelas klausa ("bahwa / yang")',
    "what": 'berarti "apa yang ..." (klausa benda tanpa kata benda di depannya)',
}


def tokenize_content(text: str) -> list[str]:
    words = re.findall(r"[a-z0-9]+", text.lower())
    return [w for w in words if len(w) >= 3 and w not in STOPWORDS]


def split_sentences(paragraph: str) -> list[str]:
    clean = re.sub(r"\s+", " ", paragraph or "").strip()
    if not clean:
        return []
    parts = re.split(r'(?<=[.!?])\s+(?=[A-Z"\'\(])', clean)
    return [p.strip() for p in parts if len(p.strip()) >= 12]


def trim_quote(text: str, max_len: int = 230) -> str:
    s = re.sub(r"\s+", " ", text or "").strip()
    if len(s) <= max_len:
        return s
    cut = s[: max_len - 1]
    sp = cut.rfind(" ")
    if sp > max_len * 0.65:
        cut = cut[:sp]
    return cut.rstrip(",;:") + "..."


def find_best_evidence(paragraphs: list[str], prompt: str, answer_text: str):
    """Returns (para_idx_1based, evidence_sentence, score)."""
    if not paragraphs:
        return None, "", 0.0

    # Check explicit paragraph mention in prompt
    prompt_low = prompt.lower()
    explicit_para = None
    m_num = re.search(r"paragraph\s*(\d+)", prompt_low)
    if m_num:
        idx = int(m_num.group(1))
        if 1 <= idx <= len(paragraphs):
            explicit_para = idx
    elif "first paragraph" in prompt_low:
        explicit_para = 1
    elif "second paragraph" in prompt_low and len(paragraphs) >= 2:
        explicit_para = 2
    elif "third paragraph" in prompt_low and len(paragraphs) >= 3:
        explicit_para = 3
    elif "fourth paragraph" in prompt_low and len(paragraphs) >= 4:
        explicit_para = 4
    elif "last paragraph" in prompt_low or "final paragraph" in prompt_low:
        explicit_para = len(paragraphs)

    # Check quoted target word in prompt (e.g. `the word "crucible"`)
    quoted_terms = [
        q.strip().lower()
        for q in re.findall(r'["“]([^"”]{2,40})["”]', prompt)
        if q.strip()
    ]

    all_sents = []
    df = {}
    for pi, para in enumerate(paragraphs, start=1):
        sents = split_sentences(para)
        for si, sent in enumerate(sents):
            toks = set(tokenize_content(sent))
            for t in toks:
                df[t] = df.get(t, 0) + 1
            all_sents.append((pi, si, sent, toks, sents))

    if not all_sents:
        return 1, trim_quote(paragraphs[0]), 0.0

    n_docs = len(all_sents)
    prompt_toks = set(tokenize_content(prompt))
    ans_toks = set(tokenize_content(answer_text))
    # Simple stem matching (prefix >= 5 chars) catches weaken/weakening, fail/failing, etc.
    def stem_set(toks):
        return {t[:5] for t in toks if len(t) >= 5}

    prompt_stems = stem_set(prompt_toks)
    ans_stems = stem_set(ans_toks)

    best = (1, all_sents[0][2], -1.0)
    for pi, si, sent, s_toks, para_sents in all_sents:
        sent_low = sent.lower()
        score = 0.0

        # Exact quoted phrase match gets huge boost
        for qt in quoted_terms:
            if qt in sent_low:
                score += 12.0

        # Paragraph hint boost
        if explicit_para is not None:
            score += 5.0 if pi == explicit_para else -2.0

        # Exact token IDF match
        for t in prompt_toks & s_toks:
            score += 1.6 * (1.0 + math.log((n_docs + 1) / (df.get(t, 1) + 1)))
        for t in ans_toks & s_toks:
            score += 1.35 * (1.0 + math.log((n_docs + 1) / (df.get(t, 1) + 1)))

        # Stem match bonus
        s_stems = stem_set(s_toks)
        score += 0.65 * len((prompt_stems - s_toks) & s_stems)
        score += 0.55 * len((ans_stems - s_toks) & s_stems)

        # Combine with adjacent sentence if current sentence is very short or starts with "These/This/It/They/However"
        candidate_sent = sent
        if si + 1 < len(para_sents) and (
            len(sent) < 75 or re.match(r"^(These|This|It|They|He|She|However|But)\b", para_sents[si + 1])
        ):
            nxt_toks = set(tokenize_content(para_sents[si + 1]))
            if (ans_toks & nxt_toks) or (prompt_stems & stem_set(nxt_toks)):
                candidate_sent = sent + " " + para_sents[si + 1]
                score += 1.2 * len(ans_toks & nxt_toks)
        elif si > 0 and re.match(r"^(These|This|It|They|He|She)\b", sent):
            candidate_sent = para_sents[si - 1] + " " + sent

        if score > best[2]:
            best = (pi, candidate_sent, score)

    return best[0], trim_quote(best[1], 240), best[2]


def upgrade_reading(conn: sqlite3.Connection) -> int:
    passages = {}
    for pid, pjson in conn.execute("SELECT id, paragraphs_json FROM passages"):
        try:
            passages[pid] = json.loads(pjson)
        except Exception:
            passages[pid] = []

    rows = conn.execute(
        """
        SELECT id, passage_id, pattern_tag, prompt, options_json, answer
        FROM questions
        WHERE source_id IN ('race_c', 'race_high')
        """
    ).fetchall()

    updated = 0
    for qid, pid, tag, prompt, opts_raw, ans in rows:
        opts = json.loads(opts_raw)
        ans_text = str(opts.get(ans, "")).strip()
        paras = passages.get(pid, [])
        pi, quote, score = find_best_evidence(paras, prompt, ans_text)

        tag_low = (tag or "").lower()
        prompt_low = (prompt or "").lower()

        if "tidak sesuai" in tag_low or "not true" in prompt_low or "except" in prompt_low or "not mentioned" in prompt_low:
            if quote and score >= 1.5:
                note = (
                    f'Soal ini mencari pernyataan yang TIDAK sesuai (pengecualian). '
                    f'Pilihan lain terbukti di bacaan (mis. Paragraf {pi}: "{quote}"), '
                    f'sedangkan pilihan {ans} tidak sesuai dengan isi teks.'
                )
            else:
                note = (
                    f'Soal ini mencari pengecualian (NOT/EXCEPT). Bandingkan tiap opsi dengan teks bacaan di atas — '
                    f'pilihan {ans} adalah satu-satunya yang bertentangan atau tidak disebut di teks.'
                )
        elif "gagasan utama" in tag_low or "best title" in prompt_low or "mainly about" in prompt_low or "main idea" in prompt_low:
            lead = trim_quote(split_sentences(paras[0])[0] if paras and split_sentences(paras[0]) else (paras[0] if paras else ""), 180)
            note = (
                f'Untuk ide utama/judul, gabungkan topik pembuka Paragraf 1 ("{lead}") dengan keseluruhan isi bacaan. '
                f'Pilihan {ans} paling mewakili gagasan besar seluruh teks, bukan sekadar detail kecil.'
            )
        elif "arti kata" in tag_low or "rujukan" in tag_low or "refer to" in prompt_low or "closest in meaning" in prompt_low or "means" in prompt_low:
            if quote and score >= 1.0:
                note = (
                    f'Cek kalimat konteks di Paragraf {pi}: "{quote}". '
                    f'Dari alur kalimat tersebut, makna atau rujukan yang paling tepat adalah pilihan {ans}.'
                )
            else:
                note = f'Baca kembali kalimat sebelum dan sesudah kata yang ditanyakan di teks bacaan — makna/rujukan paling pas adalah pilihan {ans}.'
        elif "kesimpulan" in tag_low or "infer" in prompt_low or "conclude" in prompt_low or "attitude" in prompt_low:
            if quote and score >= 1.5:
                note = (
                    f'Petunjuk utamanya ada di Paragraf {pi}: "{quote}". '
                    f'Dari pernyataan tersebut dapat disimpulkan bahwa pilihan {ans} adalah yang paling logis dan didukung teks.'
                )
            else:
                note = f'Hubungkan petunjuk tersirat di teks bacaan di atas — pilihan {ans} adalah simpulan yang paling didukung tanpa menambah asumsi di luar teks.'
        else:
            if quote and score >= 1.2:
                note = (
                    f'Bukti ada di Paragraf {pi}: "{quote}". '
                    f'Pernyataan tersebut paling sesuai maknanya dengan pilihan {ans}.'
                )
            else:
                note = f'Cocokkan kata kunci pertanyaan dengan isi bacaan di atas — pilihan {ans} yang paling sesuai dengan informasi teks.'

        conn.execute(
            "UPDATE questions SET quick_note = ?, translation = '' WHERE id = ?",
            (note, qid),
        )
        updated += 1
    return updated


def strip_written_markup(prompt: str) -> str:
    # Remove **word** (A) markers cleanly to plain sentence
    s = re.sub(r"\*\*([^*]+)\*\*\s*\([A-E]\)", r"\1", prompt)
    return re.sub(r"\s+", " ", s).strip()


def extract_written_diff(prompt: str, wrong_word: str, corrected_sentence: str):
    """Find the exact replacement word and immediate left/right context words."""
    plain = strip_written_markup(prompt)
    # Find the exact span of **wrong_word** (LETTER)
    m = re.search(r"\*\*(" + re.escape(wrong_word) + r")\*\*\s*\([A-E]\)", prompt)
    left_raw = ""
    right_raw = ""
    if m:
        left_raw = strip_written_markup(prompt[: m.start()])
        right_raw = strip_written_markup(prompt[m.end() :])

    left_tokens = re.findall(r"[A-Za-z0-9'-]+", left_raw)[-4:]
    right_tokens = re.findall(r"[A-Za-z0-9'-]+", right_raw)[:4]

    # Locate right_word by matching prefix/suffix words against corrected_sentence
    corr_clean = re.sub(r"\s+", " ", corrected_sentence or "").strip()
    right_word = ""
    if corr_clean and plain.lower() != corr_clean.lower():
        p_words = re.findall(r"[A-Za-z0-9'-]+", plain)
        c_words = re.findall(r"[A-Za-z0-9'-]+", corr_clean)
        # Find first mismatch index from left and right
        i = 0
        while i < len(p_words) and i < len(c_words) and p_words[i].lower() == c_words[i].lower():
            i += 1
        j = 0
        while (
            j < len(p_words) - i
            and j < len(c_words) - i
            and p_words[-1 - j].lower() == c_words[-1 - j].lower()
        ):
            j += 1
        replaced = c_words[i : len(c_words) - j if j > 0 else len(c_words)]
        if 1 <= len(replaced) <= 3:
            right_word = " ".join(replaced)

    return right_word, left_tokens, right_tokens


def upgrade_written(conn: sqlite3.Connection) -> int:
    rows = conn.execute(
        """
        SELECT id, pattern_tag, prompt, options_json, answer, translation, quick_note
        FROM questions
        WHERE source_id IN ('coedit', 'jfleg')
        """
    ).fetchall()

    updated = 0
    for qid, tag, prompt, opts_raw, ans, trans, old_note in rows:
        opts = json.loads(opts_raw)
        wrong = str(opts.get(ans, "")).strip()
        right, left_toks, right_toks = extract_written_diff(prompt, wrong, trans or "")

        # Fallback: extract right_word from old_note quotes if diff didn't isolate it
        if not right:
            m_old = re.search(r'menjadi\s+"([^"]+)"|adalah\s+"([^"]+)"|seharusnya\s+"([^"]+)"', old_note or "")
            if m_old:
                right = next(g for g in m_old.groups() if g)

        w_low = wrong.lower()
        r_low = right.lower()
        prev1 = left_toks[-1].lower() if left_toks else ""
        prev2 = " ".join(t.lower() for t in left_toks[-2:]) if len(left_toks) >= 2 else ""
        prev3 = " ".join(t.lower() for t in left_toks[-3:]) if len(left_toks) >= 3 else ""
        next1 = right_toks[0].lower() if right_toks else ""

        trailing_ok = right_toks[0] if (right_toks and right_toks[0].lower() not in {"to", "of", "in", "on", "at", "for", "by", "with", "from", "and", "or", "but", "that", "which", "who", "a", "an", "the"}) else ""
        phrase_fix = " ".join(x for x in [left_toks[-1] if left_toks else "", right, trailing_ok] if x).strip()

        note = ""
        if right and w_low != r_low:
            # 1. Singular <-> Plural check
            is_to_plural = (
                r_low == w_low + "s"
                or r_low == w_low + "es"
                or (w_low.endswith("y") and r_low == w_low[:-1] + "ies")
                or (w_low, r_low) in {("person", "people"), ("child", "children"), ("man", "men"), ("woman", "women"), ("foot", "feet"), ("tooth", "teeth")}
            )
            is_to_singular = (
                w_low == r_low + "s"
                or w_low == r_low + "es"
                or (r_low.endswith("y") and w_low == r_low[:-1] + "ies")
                or (w_low, r_low) in {("people", "person"), ("children", "child"), ("men", "man"), ("women", "woman")}
            )

            # Check verb agreement vs noun plural carefully!
            if (w_low, r_low) in {("is", "are"), ("was", "were"), ("has", "have"), ("does", "do")}:
                note = f'Subjek kalimat ini berbentuk jamak (lebih dari satu), jadi kata kerjanya harus jamak: ganti "{wrong}" menjadi "{right}".'
            elif (w_low, r_low) in {("are", "is"), ("were", "was"), ("have", "has"), ("do", "does")}:
                note = f'Subjek kalimat ini berbentuk tunggal, jadi kata kerjanya harus tunggal: ganti "{wrong}" menjadi "{right}".'
            elif (w_low, r_low) in {("had", "has"), ("had", "have")} and "since" in prompt.lower():
                note = f'Ada penanda waktu "since" (sejak dulu sampai sekarang) yang memakai Present Perfect: ganti "{wrong}" menjadi "{right}" ("{phrase_fix}").'
            elif (w_low, r_low) in {("was", "is"), ("were", "are"), ("had", "has"), ("had", "have"), ("did", "do"), ("did", "does")}:
                note = f'Konteks waktu kalimat ini membicarakan fakta/keadaan sekarang (Present), bukan lampau: ganti "{wrong}" menjadi "{right}".'
            elif (w_low, r_low) in {("is", "was"), ("are", "were"), ("has", "had"), ("have", "had"), ("do", "did"), ("does", "did")}:
                note = f'Konteks waktu kalimat ini sudah terjadi di masa lalu (Past): ganti "{wrong}" menjadi "{right}".'
            elif tag == "Tunggal & Jamak (-s)" or (is_to_plural and tag != "Kesesuaian Kata Kerja" and tag != "Bentuk Kata Kerja") or (is_to_singular and tag != "Kesesuaian Kata Kerja" and tag != "Bentuk Kata Kerja"):
                if is_to_plural:
                    trig = None
                    if prev3 == "one of the":
                        trig = "one of the (salah satu dari banyak)"
                    elif prev1 in PLURAL_TRIGGERS:
                        trig = PLURAL_TRIGGERS[prev1]
                    elif len(left_toks) >= 2 and left_toks[-2].lower() in PLURAL_TRIGGERS:
                        trig = PLURAL_TRIGGERS[left_toks[-2].lower()]
                    if trig:
                        note = f'Karena ada penanda jamak "{trig}" di depannya, kata benda wajib berbentuk jamak (-s): ganti "{wrong}" menjadi "{right}" ("{phrase_fix}").'
                    elif next1 in {"are", "were", "have", "do"}:
                        note = f'Kata kerja setelahnya ("{next1}") berbentuk jamak, sehingga kata benda "{wrong}" harus berbentuk jamak → ubah menjadi "{right}".'
                    else:
                        note = f'Dalam kalimat ini benda yang dimaksud lebih dari satu (jamak), jadi "{wrong}" wajib ditambah akhiran jamak menjadi "{right}" ("{phrase_fix}").'
                elif is_to_singular:
                    if r_low in UNCOUNTABLE_NOUNS:
                        note = f'Kata "{right}" termasuk kata benda tak bisa dihitung (uncountable), jadi tidak boleh ditambah -s: ubah "{wrong}" menjadi "{right}".'
                    elif prev1 in SINGULAR_TRIGGERS:
                        note = f'Karena ada penanda tunggal "{SINGULAR_TRIGGERS[prev1]}" di depannya, kata benda tidak boleh pakai -s: ubah "{wrong}" menjadi "{right}" ("{phrase_fix}").'
                    elif len(left_toks) >= 2 and left_toks[-2].lower() in SINGULAR_TRIGGERS:
                        note = f'Karena ada penanda tunggal "{SINGULAR_TRIGGERS[left_toks[-2].lower()]}" di depannya, hilangkan akhiran -s: ubah "{wrong}" menjadi "{right}".'
                    elif next1 in {"is", "was", "has", "does"}:
                        note = f'Kata kerja setelahnya ("{next1}") berbentuk tunggal, sehingga subjeknya harus tunggal tanpa -s: ubah "{wrong}" menjadi "{right}".'
                    else:
                        note = f'Kata "{wrong}" kelebihan akhiran -s di konteks kalimat ini → bentuk tunggal yang tepat adalah "{right}" ("{phrase_fix}").'
            elif w_low in PREPOSITIONS or r_low in PREPOSITIONS:
                anchor = left_toks[-1] if left_toks else (right_toks[0] if right_toks else "")
                if anchor:
                    note = f'Pasangan kata depan (preposisi) yang tepat bersama "{anchor}" di sini adalah "{right}", bukan "{wrong}" → "{phrase_fix}".'
                else:
                    note = f'Kata depan "{wrong}" kurang tepat di konteks ini — ganti menjadi "{right}" ("{phrase_fix}").'
            elif w_low in {"a", "an", "the"} and r_low in {"a", "an", "the"}:
                if {w_low, r_low} == {"a", "an"}:
                    note = f'Perhatikan bunyi awal kata "{next1}": gunakan "an" sebelum bunyi vokal (a/i/u/e/o) dan "a" sebelum bunyi konsonan → ubah "{wrong}" menjadi "{right} {next1}".'
                elif r_low == "the":
                    note = f'Benda "{next1}" sudah spesifik/tertentu di kalimat ini, jadi gunakan "the" — bukan "{wrong}" → "{right} {next1}".'
                else:
                    note = f'Benda "{next1}" disebut secara umum (belum spesifik), jadi gunakan "{right}" — bukan "{wrong}" → "{right} {next1}".'
            elif prev1 == "to" and not r_low.endswith("ing") and not r_low.endswith("ed"):
                note = f'Setelah "to", kata kerja kembali ke bentuk dasar polos (V1): ganti "{wrong}" menjadi "{right}" ("to {right}").'
            elif prev1 in MODALS:
                note = f'Setelah kata bantu (modal) "{prev1}", kata kerja wajib V1 polos tanpa imbuhan: ganti "{wrong}" menjadi "{right}" ("{prev1} {right}").'
            elif prev1 in {"have", "has", "had"}:
                note = f'Setelah "{prev1}", kata kerja wajib bentuk ke-3 (V3): ganti "{wrong}" menjadi "{right}" ("{prev1} {right}").'
            elif prev1 in {"is", "are", "was", "were", "be", "been", "being"}:
                if r_low.endswith("ed") or r_low.endswith("en"):
                    note = f'Setelah "{prev1}" untuk kalimat pasif (di-), pakai bentuk ke-3 (V3): ganti "{wrong}" menjadi "{right}" ("{prev1} {right}").'
                elif r_low.endswith("ing"):
                    note = f'Setelah "{prev1}" untuk aksi aktif yang sedang berlangsung, pakai V-ing: ganti "{wrong}" menjadi "{right}" ("{prev1} {right}").'
                else:
                    note = f'Bentuk kata setelah "{prev1}" kurang tepat: ganti "{wrong}" menjadi "{right}" ("{phrase_fix}").'
            elif prev1 in PREPOSITIONS and r_low.endswith("ing"):
                note = f'Setelah kata depan "{prev1}", kata kerja wajib berbentuk V-ing (Gerund): ganti "{wrong}" menjadi "{right}" ("{prev1} {right}").'
            elif prev1 in DETERMINERS and (w_low.endswith("ed") or w_low.endswith("ing")):
                note = f'Setelah "{prev1}", kalimat ini membutuhkan Kata Benda (Noun), bukan bentuk "{wrong}": ganti menjadi "{right}" ("{prev1} {right}").'
            elif r_low.endswith("ly") and not w_low.endswith("ly"):
                note = f'Kata ini menerangkan kata kerja/kata sifat, jadi butuh Kata Keterangan (-ly / Adverb): ganti "{wrong}" menjadi "{right}".'
            elif w_low.endswith("ly") and not r_low.endswith("ly"):
                note = f'Posisi ini menerangkan Kata Benda (butuh Adjective tanpa -ly): ganti "{wrong}" menjadi "{right}".'
            elif tag == "Kata Ganti":
                note = f'Kata ganti "{wrong}" tidak cocok dengan rujukan/posisinya di kalimat — ganti menjadi "{right}" ("{phrase_fix}").'
            elif tag == "Kesesuaian Kata Kerja":
                note = f'Bentuk kata kerja "{wrong}" belum cocok dengan subjek atau waktu kalimatnya — ubah menjadi "{right}" ("{phrase_fix}").'
            else:
                note = f'Bagian "{wrong}" kurang tepat susunan/bentuknya — perbaikan yang benar adalah "{right}" sehingga frasanya menjadi "{phrase_fix}".'

        if not note:
            note = f'Bagian {ans} ("{wrong}") adalah kata yang keliru di kalimat ini.'

        conn.execute("UPDATE questions SET quick_note = ? WHERE id = ?", (note, qid))
        updated += 1
    return updated


def upgrade_structure_cloth(conn: sqlite3.Connection) -> int:
    # Load existing global dictionary for Indonesian word meanings
    dict_map = {}
    for w, m in conn.execute("SELECT word, meaning FROM dictionary"):
        w_clean = w.split("/")[0].strip().lower()
        if w_clean and w_clean not in dict_map:
            dict_map[w_clean] = m.strip()

    rows = conn.execute(
        """
        SELECT id, pattern_tag, prompt, options_json, answer
        FROM questions
        WHERE source_id = 'cloth'
        """
    ).fetchall()

    updated = 0
    for qid, tag, prompt, opts_raw, ans in rows:
        opts = json.loads(opts_raw)
        ans_word = str(opts.get(ans, "")).strip()
        a_low = ans_word.lower()

        parts = re.split(r"_{2,}", prompt, maxsplit=1)
        left_part = parts[0] if parts else ""
        right_part = parts[1] if len(parts) > 1 else ""

        left_toks = re.findall(r"[A-Za-z0-9'-]+", left_part)
        right_toks = re.findall(r"[A-Za-z0-9'-]+", right_part)
        prev1 = left_toks[-1].lower() if left_toks else ""
        next1 = right_toks[0].lower() if right_toks else ""
        prev_disp = left_toks[-1] if left_toks else ""
        next_disp = right_toks[0] if right_toks else ""

        formed = " ".join(x for x in [prev_disp, ans_word, next_disp] if x).strip()
        indo_mean = dict_map.get(a_low)

        note = ""
        # 1. Check phrasal verb / collocation with left or right neighbor
        if (prev1, a_low) in PHRASAL_HINTS:
            note = f'Pasangan frasa "{prev_disp} {ans_word}" berarti {PHRASAL_HINTS[(prev1, a_low)]} — paling cocok dengan alur kalimat ini.'
        elif (a_low, next1) in PHRASAL_HINTS:
            note = f'Pasangan frasa "{ans_word} {next_disp}" berarti {PHRASAL_HINTS[(a_low, next1)]} — paling tepat melengkapi kalimat ini.'
        # 2. Connector / conjunction
        elif a_low in CONNECTOR_MEANINGS and (tag == "Kata Penghubung" or a_low in {"although", "though", "however", "therefore", "moreover", "nevertheless", "whereas", "unless", "until", "because", "despite", "instead", "otherwise", "whether"}):
            note = f'Penghubung "{ans_word}" berarti {CONNECTOR_MEANINGS[a_low]}. Cocok untuk menyambung gagasan sebelum dan sesudah garis kosong ("{formed}").'
        # 3. Relative pronoun
        elif a_low in RELATIVE_HINTS and tag == "Penghubung (who/which/where)":
            note = f'Gunakan "{ans_word}" {RELATIVE_HINTS[a_low]} sehingga kalimatnya utuh menjadi "{formed}".'
        # 4. Preposition
        elif a_low in PREP_MEANINGS and tag == "Kata Depan (in/on/at/for)":
            note = f'Kata depan "{ans_word}" berarti {PREP_MEANINGS[a_low]}. Pasangan yang alami di kalimat ini adalah "{formed}".'
        # 5. Grammar slot before blank
        elif prev1 in MODALS:
            mean_part = f' (berarti "{indo_mean}")' if indo_mean else ""
            note = f'Setelah modal "{prev_disp}", kata kerja wajib V1 polos: pilih "{ans_word}"{mean_part} → "{prev_disp} {ans_word}".'
        elif prev1 == "to" and tag == "Bentuk Kata Kerja":
            mean_part = f' (berarti "{indo_mean}")' if indo_mean else ""
            note = f'Setelah "to", pakai kata kerja dasar (V1 polos) → "to {ans_word}"{mean_part}.'
        elif prev1 in {"have", "has", "had"} and tag == "Bentuk Kata Kerja":
            note = f'Setelah "{prev_disp}", kata kerja wajib bentuk ke-3 (V3) → "{prev_disp} {ans_word}".'
        elif prev1 in {"is", "are", "was", "were", "be", "been"} and a_low.endswith("ed"):
            mean_part = f' ("{indo_mean}")' if indo_mean else ""
            note = f'Setelah "{prev_disp}", bentuk V3/sifat "{ans_word}"{mean_part} membentuk makna pasif/keadaan yang pas → "{formed}".'
        elif prev1 in PREPOSITIONS and a_low.endswith("ing"):
            note = f'Setelah kata depan "{prev_disp}", kata kerja wajib berbentuk V-ing → "{prev_disp} {ans_word}".'
        elif a_low.endswith("ly") and len(a_low) > 4:
            mean_part = f' (= {indo_mean})' if indo_mean else ""
            note = f'Posisi ini membutuhkan Kata Keterangan (-ly / Adverb) untuk menerangkan aksi/keadaan → "{ans_word}"{mean_part} dalam "{formed}".'
        elif a_low in CONNECTOR_MEANINGS:
            note = f'Kata "{ans_word}" berarti {CONNECTOR_MEANINGS[a_low]} — paling cocok menyambung alur kalimat menjadi "{formed}".'
        elif a_low in PREP_MEANINGS:
            note = f'Kata depan "{ans_word}" ({PREP_MEANINGS[a_low]}) paling pas melengkapi frasa "{formed}".'
        elif indo_mean:
            note = f'Kata "{ans_word}" berarti "{indo_mean}". Dalam konteks ini, frasa "{formed}" adalah yang paling tepat maknanya dibanding opsi lain.'
        else:
            note = f'Pilihan paling pas untuk konteks kalimat ini adalah "{ans_word}" sehingga membentuk frasa alami "{formed}". Buka "Tanya AI" jika ingin terjemahan penuh dan beda tiap opsinya.'

        conn.execute("UPDATE questions SET quick_note = ? WHERE id = ?", (note, qid))
        updated += 1
    return updated


def upgrade_listening(conn: sqlite3.Connection) -> int:
    tracks = {}
    for tid, ljson in conn.execute("SELECT id, lines_json FROM audio_tracks"):
        try:
            tracks[tid] = json.loads(ljson)
        except Exception:
            tracks[tid] = []

    rows = conn.execute(
        """
        SELECT id, source_id, track_id, prompt, options_json, answer
        FROM questions
        WHERE source_id IN ('mutual', 'sciq')
        """
    ).fetchall()

    updated = 0
    for qid, src, tid, prompt, opts_raw, ans in rows:
        opts = json.loads(opts_raw)
        ans_text = str(opts.get(ans, "")).strip()
        lines = tracks.get(tid, [])

        if src == "mutual" and lines:
            last = lines[-1]
            cue = trim_quote(f'{last.get("speaker", "Speaker")}: {last.get("text", "")}', 190)
            note = (
                f'Fokus pada ucapan terakhir di rekaman — "{cue}". '
                f'Balasan yang paling nyambung dengan detail dan maksud pembicara tersebut adalah pilihan {ans}.'
            )
        elif src == "sciq" and lines:
            full_text = " ".join(str(l.get("text", "")) for l in lines)
            _, quote, _ = find_best_evidence([full_text], prompt, ans_text)
            note = (
                f'Di rekaman dijelaskan: "{quote}". '
                f'Jadi istilah/jawaban yang tepat adalah {ans} ("{ans_text}").'
            )
        else:
            note = f'Cocokkan kata kunci pertanyaan dengan teks rekaman audio — jawaban paling tepat adalah pilihan {ans}.'

        conn.execute(
            "UPDATE questions SET quick_note = ?, translation = '' WHERE id = ?",
            (note, qid),
        )
        updated += 1
    return updated


def main() -> None:
    conn = sqlite3.connect(str(DB_PATH))
    conn.execute("BEGIN;")
    try:
        r_n = upgrade_reading(conn)
        w_n = upgrade_written(conn)
        s_n = upgrade_structure_cloth(conn)
        l_n = upgrade_listening(conn)
        conn.execute("COMMIT;")
        conn.execute("VACUUM;")
        print(f"Upgraded explanations -> Reading: {r_n} | Written: {w_n} | Structure: {s_n} | Listening: {l_n}")

        # Verify zero occurrences of "sebelah kiri" remain in DB
        left_count = conn.execute(
            "SELECT COUNT(*) FROM questions WHERE quick_note LIKE '%sebelah kiri%' OR translation LIKE '%sebelah kiri%'"
        ).fetchone()[0]
        print(f"Remaining 'sebelah kiri' references: {left_count}")
        assert left_count == 0, "Found leftover 'sebelah kiri' in DB!"

        # Spot-check the exact 2 questions from user's screenshots!
        for qid in ("Q_RH_026_3", "WC_0097"):
            row = conn.execute(
                "SELECT id, pattern_tag, prompt, answer, quick_note, translation FROM questions WHERE id = ?",
                (qid,),
            ).fetchone()
            print(f"\n[SPOT CHECK {qid}]")
            print("  Prompt :", row[2])
            print("  Answer :", row[3])
            print("  Note   :", row[4])
            print("  Trans  :", row[5])
    except Exception:
        conn.execute("ROLLBACK;")
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    main()
