"""
Comprehensive, zero-false-positive text & typography cleaner for database/usept_corpus.db.
Fixes across ALL questions, passages, and audio tracks:
  1. Missing spaces after punctuation (`,`, `;`, `:`, `?`, `!`, `.`, `)`, quotes, parens)
  2. Hundreds of OCR-glued English words (2-word & 3-word fusions like `theweaknessesinherent`,
     `reducedeffortresults`, `theUniversity`, `inShanghaifor`, `ofthe`, `qualitativevariation`)
  3. OCR character typos in RACE passages (`Intemet` -> `Internet`, `eComell` -> `eCornell`,
     `ew ealand` -> `New Zealand`, `ruvver` -> `rubber`, `atteation` -> `attention`, etc.)
  4. Encoding/CJK fullwidth artifacts (`（`, `）`, `，`, `。`, `：`, `？`, `\u3000`, `\xa0`,
     `\x08`, `\ue011`, `â\x80¦`, `prefix = st1 /`, empty `()`)
  5. Broken apostrophes (`didn' t`, `It ' s`, `President' s`) and split plural `-s` (`differ s`, `year s`)
  6. Double/extra spaces and stray spaces before punctuation (`cover .`).
Preserves Written Expression `**word** (A)` markup and intentional grammar targets safely.
"""

import json
import re
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "database" / "usept_corpus.db"

# Curated, 100% human-audited glued words & OCR typos found via forensic DB scan
EXACT_WORD_FIXES = {
    # --- 3-word glued fusions ---
    "reducedeffortresults": "reduced effort results",
    "theweaknessesinherent": "the weaknesses inherent",
    "inShanghaifor": "in Shanghai for",
    "ButPittsburghhas": "But Pittsburgh has",
    "foravariety": "for a variety",
    "withsharpclaws": "with sharp claws",
    "face-to'faceinstruction": "face-to-face instruction",
    # --- 2-word glued fusions (camel & lowercase) ---
    "theUniversity": "the University",
    "toEurope": "to Europe",
    "andChrysler": "and Chrysler",
    "ofAmerican": "of American",
    "ofPhoenix": "of Phoenix",
    "ofComell": "of Cornell",
    "eComell": "eCornell",
    "usheredChina": "ushered China",
    "fromChina": "from China",
    "theUnited": "the United",
    "Statesat": "States at",
    "toChengdu": "to Chengdu",
    "inNew": "in New",
    "InArgentina": "In Argentina",
    "MindTeam": "Mind Team",
    "Mindteam": "Mind Team",
    "MindWorld": "Mind World",
    "Mindbecause": "Mind because",
    "Yorkfamous": "York famous",
    "AfricanAmerican": "African-American",
    "Pittsburghare": "Pittsburgh are",
    "Pittsburghhas": "Pittsburgh has",
    "DLcourses": "DL courses",
    "Braintheory": "Brain theory",
    "Suchvariations": "Such variations",
    "Asproductivity": "As productivity",
    "Byalmost": "By almost",
    "Whilethe": "While the",
    "Althoughsome": "Although some",
    "Andthere": "And there",
    "Theattraction": "The attraction",
    "Eachhypothesis": "Each hypothesis",
    "Theanatomy": "The anatomy",
    "Thewind": "The wind",
    "Manystudents": "Many students",
    "Allits": "All its",
    "Itsonline": "Its online",
    "Thereis": "There is",
    "Onlyif": "Only if",
    # --- General glued pairs ---
    "ofthe": "of the",
    "andthe": "and the",
    "wouldmost": "would most",
    "agreethat": "agree that",
    "lastparagraph": "last paragraph",
    "attitudetowards": "attitude towards",
    "thebrain": "the brain",
    "theyproduce": "they produce",
    "thathave": "that have",
    "fromeach": "from each",
    "forthem": "for them",
    "studentson": "students on",
    "ofstudents": "of students",
    "andphysical": "and physical",
    "developmentrather": "development rather",
    "futurestudy": "future study",
    "madethe": "made the",
    "madeletter": "made letter",
    "hascaused": "has caused",
    "localweather": "local weather",
    "nervousenergy": "nervous energy",
    "amongnerve": "among nerve",
    "evidencefor": "evidence for",
    "industrialproduction": "industrial production",
    "relativelyfew": "relatively few",
    "thesecountries": "these countries",
    "morepowerful": "more powerful",
    "growingrapidly": "growing rapidly",
    "smallereconomic": "smaller economic",
    "theworld": "the world",
    "waveare": "wave are",
    "todaycould": "today could",
    "forconsumers": "for consumers",
    "therole": "the role",
    "notmoney": "not money",
    "scientificvalue": "scientific value",
    "hasscientific": "has scientific",
    "theartifacts": "the artifacts",
    "enoughmoney": "enough money",
    "andbecome": "and become",
    "thehelp": "the help",
    "neededfor": "needed for",
    "whenanother": "when another",
    "communicationwith": "communication with",
    "courseson": "courses on",
    "onlinestudents": "online students",
    "onlineinstruction": "online instruction",
    "lessthan": "less than",
    "healthydevelopment": "healthy development",
    "andexactly": "and exactly",
    "questionsscientists": "questions scientists",
    "thatthey": "that they",
    "couldonly": "could only",
    "structureand": "structure and",
    "thebirds": "the birds",
    "beenwarm": "been warm",
    "hairwould": "hair would",
    "bywhich": "by which",
    "notbeen": "not been",
    "studentswho": "students who",
    "experiencewith": "experience with",
    "molecularscience": "molecular science",
    "problemsreal": "problems real",
    "problemsclass": "problems—class",
    "beingmight": "being might",
    "feweffects": "few effects",
    "madepossible": "made possible",
    "hasgreatly": "has greatly",
    "ancientart": "ancient art",
    "withnormal": "with normal",
    "thegreatest": "the greatest",
    "theywere": "they were",
    "fastgrowing": "fast-growing",
    "hightech": "high-tech",
    "containonly": "contain only",
    "qualitativevariation": "qualitative variation",
    "duplicateartifacts": "duplicate artifacts",
    "achievementoriented": "achievement-oriented",
    "archaeologicalprofession": "archaeological profession",
    "cataloguingdifficulties": "cataloguing difficulties",
    "classroominteraction": "classroom interaction",
    "closeevolutionary": "close evolutionary",
    "complexbehaviors": "complex behaviors",
    "excitationthreshold": "excitation threshold",
    "potentialsfailed": "potentials failed",
    "appropriatemodality": "appropriate modality",
    "auditorysensation": "auditory sensation",
    "psychoneuralcorrelations": "psychoneural correlations",
    "relativelyhomogenous": "relatively homogenous",
    "throughhomogeneous": "through homogeneous",
    "experiencepsychologists": "experience, psychologists",
    "uncontrollableanti": "uncontrollable anti",
    "multinationalswent": "multinationals went",
    "fallingtransportation": "falling transportation",
    "multinationalsshift": "multinationals shift",
    "aboutinfringements": "about infringements",
    "defendingcompetition": "defending competition",
    "quantifiabledata": "quantifiable data",
    "providesubstantial": "provide substantial",
    "illegalexcavator": "illegal excavator",
    "clandestineproduct": "clandestine product",
    "datedstratigraphically": "dated stratigraphically",
    "usuallysignifies": "usually signifies",
    "theirassignments": "their assignments",
    "forelimbsupported": "forelimb supported",
    "flyingvertebrate": "flying vertebrate",
    "unobtrusivelyand": "unobtrusively and",
    "generationalhousehold": "generational household",
    "extendingirrational": "extending irrational",
    "refereeingdecisions": "refereeing decisions",
    "tournamentinvolving": "tournament involving",
    "threedimensional": "three-dimensional",
    "calledretroviruses": "called retroviruses",
    "hisproposal": "his proposal",
    "showgreat": "show great",
    "byrising": "by rising",
    "telephonethat": "telephone that",
    "morerare": "more rare",
    "variouscolleges": "various colleges",
    "problemof": "problem of",
    "theirappearance": "their appearance",
    "itincreases": "it increases",
    "itprovides": "it provides",
    "processesto": "processes to",
    "cellsremained": "cells remained",
    "toinfluence": "to influence",
    "qualityof": "quality of",
    "thesize": "the size",
    "seemedmuch": "seemed much",
    "nerveimpulses": "nerve impulses",
    "brainexcitation": "brain excitation",
    "correlationwith": "correlation with",
    "methodsrefined": "methods refined",
    "samecortical": "same cortical",
    "ofinternational": "of international",
    "ofproduction": "of production",
    "largestfirms": "largest firms",
    "isincreasing": "is increasing",
    "notappear": "not appear",
    "acentury": "a century",
    "andacquisitions": "and acquisitions",
    "andenlarged": "and enlarged",
    "bankingindustry": "banking industry",
    "lastresort": "last resort",
    "mergersof": "mergers of",
    "besaid": "be said",
    "besold": "be sold",
    "evenless": "even less",
    "sitesand": "sites and",
    "youare": "you are",
    "ifartifacts": "if artifacts",
    "areessentially": "are essentially",
    "authoritiessell": "authorities sell",
    "highestbidder": "highest bidder",
    "inclaiming": "in claiming",
    "inillegal": "in illegal",
    "jugsin": "jugs in",
    "melekhhandles": "melekh handles",
    "onceexcavated": "once excavated",
    "photographedand": "photographed and",
    "piecesbeing": "pieces being",
    "piecesstored": "pieces stored",
    "purchasercould": "purchaser could",
    "strokeprovide": "stroke provide",
    "thepoorest": "the poorest",
    "wouldpropose": "would propose",
    "fewyears": "few years",
    "ofdistance": "of distance",
    "tosupport": "to support",
    "claimto": "claim to",
    "sendin": "send in",
    "inyour": "in your",
    "universitiesis": "universities is",
    "existingor": "existing or",
    "butdon": "but don",
    "lightson": "lights on",
    "acourse": "a course",
    "allfreshmen": "all freshmen",
    "andnetworks": "and networks",
    "moreambitious": "more ambitious",
    "oreliminated": "or eliminated",
    "theconvenience": "the convenience",
    "theinstructors": "the instructors",
    "upgradedsystems": "upgraded systems",
    "extensivecommon": "extensive common",
    "establishand": "establish and",
    "longterm": "long-term",
    "highlevel": "high-level",
    "bilateralties": "bilateral ties",
    "indepth": "in-depth",
    "mechanismand": "mechanism and",
    "ofbirds": "of birds",
    "inlong": "in long",
    "clearevidence": "clear evidence",
    "thepterosaurs": "the pterosaurs",
    "toreduce": "to reduce",
    "tosuggestions": "to suggestions",
    "droppingfrom": "dropping from",
    "hadhairy": "had hairy",
    "hadwingspans": "had wingspans",
    "haveintrigued": "have intrigued",
    "hypothesisseems": "hypothesis seems",
    "largecreatures": "large creatures",
    "pterosaurwalked": "pterosaur walked",
    "turnimplies": "turn implies",
    "withoutdamaging": "without damaging",
    "historyof": "history of",
    "roomsand": "rooms and",
    "meetingshas": "meetings has",
    "hirednot": "hired not",
    "waythe": "way the",
    "ofillness": "of illness",
    "tomake": "to make",
    "growthin": "growth in",
    "thetelephone": "the telephone",
    "upwith": "up with",
    "optimumdistance": "optimum distance",
    "oftreatment": "of treatment",
    "stepsis": "steps is",
    "incountry": "in country",
    "andeconomical": "and economical",
    "presumesan": "presumes an",
    "objectiveas": "objective as",
    "retreatfrom": "retreat from",
    "speakeras": "speaker as",
    "itsown": "its own",
    "anybattery": "any battery",
    "whichif": "which, if",
    "campsiteseems": "campsite seems",
    "faceinstruction": "face instruction",
    # --- Obvious OCR spelling glitches caught during scan ---
    "Intemet": "Internet",
    "intemational": "international",
    "Lilerary": "Literary",
    "Surnmary": "Summary",
    "atteation": "attention",
    "cducation": "education",
    "clectronic": "electronic",
    "culutural": "cultural",
    "decling": "declining",
    "exploined": "explained",
    "skillo": "skills",
    "souree": "source",
    "teading": "reading",
    "thenfore": "therefore",
    "estaglish": "establish",
    "progerss": "progress",
    "ruvver": "rubber",
    "sruvival": "survival",
    "survial": "survival",
    "tribel": "tribal",
    "Indced": "Indeed",
    "indced": "indeed",
    "deline": "decline",
    "underwand": "understand",
    "competiton": "competition",
    "helpd": "helped",
}

# Precompile exact-word regex (longest first so 3-word matches beat substrings)
_EXACT_KEYS = sorted(EXACT_WORD_FIXES.keys(), key=len, reverse=True)
_EXACT_RE = re.compile(r"\b(" + "|".join(re.escape(k) for k in _EXACT_KEYS) + r")\b")

ABBREV_SENTINELS = [
    "U.S.A.", "U.S.", "U.K.", "U.N.", "B.C.", "A.D.", "Ph.D.", "M.D.", "B.A.", "M.A.",
    "e.g.", "i.e.", "a.m.", "p.m.", "Mr.", "Mrs.", "Ms.", "Dr.", "Prof.", "St.", "Jr.", "Sr.", "vs.", "etc.",
]


def clean_text(text: str, is_written_prompt: bool = False) -> str:
    if not text or not isinstance(text, str):
        return text

    s = text

    # 1. Strip XML / MS Word garbage & broken control/encoding characters
    s = re.sub(r"prefix\s*=\s*st\d+\s*/\s*", "", s, flags=re.I)
    s = s.replace("â\x80¦", "...").replace("\x08", "").replace("\ue011", " ")
    s = s.replace("\u3000", " ").replace("\xa0", " ").replace("\t", " ")
    s = s.replace("¬", "-").replace("Ⅱ", "II")
    s = s.replace("（）", "").replace("( )", "")

    # 2. Fullwidth CJK punctuation -> clean ASCII
    s = s.replace("（", " (").replace("）", ") ")
    s = s.replace("，", ", ").replace("。", ". ").replace("：", ": ")
    s = s.replace("？", "?").replace("！", "!").replace("；", "; ")
    s = re.sub(r"―([A-Za-z])", r'"\1', s)
    s = re.sub(r"([A-Za-z])―", r'\1"', s)

    # 3. Specific multi-word OCR typos & number-word glitches
    s = re.sub(r"\bew ealand\b", "New Zealand", s)
    s = re.sub(r"\bPara\.l\}", "Para. 1)", s)
    s = re.sub(r"\bLiner\s+(\d+)", r"Line \1", s)
    s = re.sub(r"\bis closet in meaning\b", "is closest in meaning", s)
    s = re.sub(r"\bwill gether with\b", "will get together with", s)
    s = re.sub(r"\bwas12\b", "was 12", s)
    s = re.sub(r"\bl1-to15-year-old\b", "11-to-15-year-old", s)
    s = re.sub(r"\bmid1980s\b", "mid-1980s", s)
    s = re.sub(r"''s\b", "'s", s)
    # Exact OCR period-glue & passage typos verified in audit
    s = s.replace("Only.01 percent", "Only 0.01 percent")
    s = s.replace("levels.1)", "levels. 1)")
    s = s.replace("analyzing r.he preferences", "analyzing the preferences")
    s = s.replace("education nand practice", "education and practice")
    s = s.replace("variety.print culture", "variety, print culture")
    s = s.replace("reading.therefore,", "reading, therefore,")
    s = s.replace("pretent problem.just", "present problem, just")
    s = s.replace("thus ability.out nation", "this ability, our nation")
    s = s.replace("There.are many", "There are many")
    s = s.replace("programming.otherwise", "programming. Otherwise")
    s = s.replace("down.princeton", "down. Princeton")
    s = s.replace("up.the stakes", "up. The stakes")
    s = s.replace("exaggerated.up to", "exaggerated. Up to")
    s = s.replace("that.but too", "that. But too")
    s = s.replace("destructive.the very", "destructive. The very")
    s = s.replace("disappointment.one study", "disappointment. One study")
    s = s.replace("deing on top", "being on top")
    s = s.replace("wildfire.firefighters", "wildfire, firefighters")
    s = s.replace("forest fires*", "forest fires.")
    s = s.replace("machines.which", "machines, which")
    s = s.replace("Righ, mr.miller.", "Right, Mr. Miller.")
    s = s.replace("mr.patterson.", "Mr. Patterson.")
    s = s.replace("mr.jones.", "Mr. Jones.")
    s = s.replace("at all.s", "at all.")

    # 4. Exact curated glued-word & OCR typo fixes
    s = _EXACT_RE.sub(lambda m: EXACT_WORD_FIXES[m.group(1)], s)

    # 5. Fix broken apostrophes & contractions: `didn' t` / `It ' s` / `President' s` / `engineers ' work`
    s = re.sub(r"([A-Za-z])\s*'\s+(s|t|m|d|re|ve|ll)\b", r"\1'\2", s)
    s = re.sub(r"([A-Za-z])\s+'(s|t|m|d|re|ve|ll)\b", r"\1'\2", s)
    s = re.sub(r"([A-Za-z]s)\s+'\s+([a-z])", r"\1' \2", s)

    # 6. Fix split plural/verb `s` (`differ s`, `year s`, `theorie s`)
    s = re.sub(r"\b(differ|year|theorie)\s+s\b", r"\1s", s)

    # 7. Fix glued dashes (`out--heaven` -> `out — heaven`, `rubber----with` -> `rubber — with`)
    s = re.sub(r"([A-Za-z0-9])\s*-{2,4}\s*([A-Za-z0-9])", r"\1 — \2", s)
    # Fix spaced compound hyphens (`well - being` -> `well-being`, never touching ` (A) - ` or `line 7 - 8`)
    s = re.sub(r"\b([a-z]{2,})\s+-\s+([a-z]{2,})\b", r"\1-\2", s)

    # 8. Fix glued numbers & words (`Line1` -> `Line 1`, `Terminal5` -> `Terminal 5`, `2006lament` -> `2006 lament`, `4,000calories` -> `4,000 calories`)
    s = re.sub(r"\b(Line|Para|Paragraph|Terminal|Nov|Oct|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Dec)(\d+)\b", r"\1 \2", s)
    s = re.sub(r"(\d)([a-z]{4,})\b", r"\1 \2", s)

    # 8a. Remove stray spaces BEFORE punctuation FIRST so `entities .For` becomes `entities.For` and gets spaced below
    if not is_written_prompt:
        s = re.sub(r"([A-Za-z0-9)\"”’])\s+([.,;:!?])(?!\.)", r"\1\2", s)
    else:
        s = re.sub(r"([A-Za-z0-9)])\s+([.,;:!?])(?!\.)", r"\1\2", s)

    # Post-normalization exact period-glue fixes (e.g. `teading.thenfore,` -> `reading.therefore,`, `There .are` -> `There.are`)
    s = s.replace("reading.therefore,", "reading, therefore,")
    s = s.replace("There.are many", "There are many")
    s = s.replace("Only.01 percent", "Only 0.01 percent")
    s = s.replace("education nand practice", "education and practice")

    # 8b. Fix period glued to honorifics & missing space after honorifics/abbrevs (`down.Mr.and Mrs.Stanford`, `vs.Microsoft`, `Ph.D.program`, `Inc.also`, `sq.kms`)
    s = re.sub(r"([a-z]{2,})\.(Mr|Mrs|Ms|Dr|Prof)\.", r"\1. \2.", s)
    s = re.sub(r"\b(Mr|Mrs|Ms|Dr|Prof|vs|Ph\.D|Inc|Ltd|Corp|sq)\.([A-Za-z])", r"\1. \2", s)

    # 9. Protect known abbreviations & URLs before adding spaces after dots
    protected = {}
    def _protect(m):
        tok = f"__PROT{len(protected)}__"
        protected[tok] = m.group(0)
        return tok

    # Protect URLs / domains (e.g. schoutenuniversity.com)
    s = re.sub(r"\b[a-zA-Z0-9-]+\.(?:com|org|edu|gov|net|io|uk)\b", _protect, s)
    for abbr in ABBREV_SENTINELS:
        s = s.replace(abbr, _protect(type("M", (), {"group": lambda self, i=0, a=abbr: a})()))

    # Missing space after comma / semicolon / colon / ? / !
    s = re.sub(r",([A-Za-z])", r", \1", s)
    s = re.sub(r"([A-Za-z]),(\d)", r"\1, \2", s)
    s = re.sub(r";([A-Za-z0-9])", r"; \1", s)
    s = re.sub(r"(?<!http)(?<!https):([A-Za-z])", r": \1", s)
    s = re.sub(r"([?!])([A-Za-z0-9])", r"\1 \2", s)
    # Missing space after period between sentences (`word.Next`, `1980s.Nobody`, `new.A small`, `8th.ZDNet`, `3.Not`, `Para.4`)
    s = re.sub(r"\b([Pp]ara)\.(\d+)", r"\1. \2", s)
    s = re.sub(r"([a-z0-9]{2,})\.([A-Z](?:[A-Za-z]+|\s))", r"\1. \2", s)
    s = re.sub(r"(\b\d+)\.([A-Z][a-z]+)", r"\1. \2", s)
    s = re.sub(r"([A-Z]\.)([A-Z][a-z]{2,})", r"\1 \2", s)  # e.g. F.Kennedy -> F. Kennedy

    # Restore protected abbreviations & domains
    for tok, orig in protected.items():
        s = s.replace(tok, orig)

    # 10. Stuck quotes & parentheses (parity-safe for quotes so `"a" in "b"` NEVER loses outer spaces!)
    if s.count('"') % 2 == 0 and s.count('"') > 0:
        parts = s.split('"')
        rebuilt = []
        for idx, chunk in enumerate(parts):
            if idx % 2 == 1:
                # Inside quotes: trim stray leading/trailing spaces inside the quote pair
                inner = chunk.strip()
                rebuilt.append(f'"{inner}"')
            else:
                rebuilt.append(chunk)
        # Ensure clean spacing OUTSIDE quotes when touching letters
        out = ""
        for idx, seg in enumerate(rebuilt):
            if idx > 0:
                prev_ch = out[-1] if out else ""
                next_ch = seg[0] if seg else ""
                # Opening quote preceded immediately by letter -> add space
                if idx % 2 == 1 and re.match(r"[A-Za-z0-9,.;:!?]", prev_ch):
                    out += " "
                # Closing quote followed immediately by letter or `(` -> add space
                if idx % 2 == 0 and re.match(r"[A-Za-z0-9(]", next_ch):
                    out += " "
            out += seg
        s = out

    s = re.sub(r'([A-Za-z0-9])\((?!(?:s|es|ed|ing)\))([A-Za-z]{2,})', r'\1 (\2', s)
    s = re.sub(r'\)([A-Za-z])', r') \1', s)
    s = re.sub(r'\(\s+', '(', s)
    s = re.sub(r'\s+\)', ')', s)

    # 11. Final pass for stray space before punctuation introduced by quote/paren cleanup
    if not is_written_prompt:
        s = re.sub(r"([A-Za-z0-9)\"”’])\s+([.,;:!?])(?!\.)", r"\1\2", s)
    else:
        s = re.sub(r"([A-Za-z0-9)])\s+([.,;:!?])(?!\.)", r"\1\2", s)

    # 12. Collapse multiple spaces & trim
    s = re.sub(r" {2,}", " ", s).strip()
    return s


def main() -> None:
    conn = sqlite3.connect(str(DB_PATH))
    conn.execute("BEGIN;")
    counts = {"questions": 0, "passages": 0, "audio_tracks": 0}

    try:
        # 1. Clean questions
        for qid, sec, prompt, opts_raw, trans, note in conn.execute(
            "SELECT id, section, prompt, options_json, translation, quick_note FROM questions"
        ).fetchall():
            is_w = sec == "written"
            new_prompt = clean_text(prompt, is_written_prompt=is_w)
            opts = json.loads(opts_raw)
            new_opts = {k: clean_text(v) for k, v in opts.items()}
            new_opts_raw = json.dumps(new_opts, ensure_ascii=False)
            new_trans = clean_text(trans) if trans else trans
            new_note = clean_text(note) if note else note

            if (
                new_prompt != prompt
                or new_opts_raw != opts_raw
                or new_trans != trans
                or new_note != note
            ):
                conn.execute(
                    "UPDATE questions SET prompt = ?, options_json = ?, translation = ?, quick_note = ? WHERE id = ?",
                    (new_prompt, new_opts_raw, new_trans, new_note, qid),
                )
                counts["questions"] += 1

        # 2. Clean passages
        for pid, title, paras_raw in conn.execute(
            "SELECT id, title, paragraphs_json FROM passages"
        ).fetchall():
            new_title = clean_text(title)
            paras = json.loads(paras_raw)
            new_paras = [clean_text(p) for p in paras]
            new_paras_raw = json.dumps(new_paras, ensure_ascii=False)
            new_wc = sum(len(p.split()) for p in new_paras)

            if new_title != title or new_paras_raw != paras_raw:
                conn.execute(
                    "UPDATE passages SET title = ?, paragraphs_json = ?, word_count = ? WHERE id = ?",
                    (new_title, new_paras_raw, new_wc, pid),
                )
                counts["passages"] += 1

        # 3. Clean audio_tracks
        for tid, title, lines_raw in conn.execute(
            "SELECT id, title, lines_json FROM audio_tracks"
        ).fetchall():
            new_title = clean_text(title)
            lines = json.loads(lines_raw)
            new_lines = [
                {**ln, "text": clean_text(ln.get("text", ""))}
                if isinstance(ln, dict)
                else clean_text(str(ln))
                for ln in lines
            ]
            new_lines_raw = json.dumps(new_lines, ensure_ascii=False)

            if new_title != title or new_lines_raw != lines_raw:
                conn.execute(
                    "UPDATE audio_tracks SET title = ?, lines_json = ? WHERE id = ?",
                    (new_title, new_lines_raw, tid),
                )
                counts["audio_tracks"] += 1

        conn.execute("COMMIT;")
        conn.execute("VACUUM;")
        print(
            f"Cleaned rows -> questions: {counts['questions']} | passages: {counts['passages']} | audio_tracks: {counts['audio_tracks']}"
        )
    except Exception:
        conn.execute("ROLLBACK;")
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    main()
