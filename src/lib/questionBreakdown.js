/**
 * Question-Specific Ordered Breakdown & Casual AI-Style Notebook Engine.
 * Produces the exact 4-step study flow requested by learners:
 *   1. Answer Verdict (Your Answer vs Correct Answer)
 *   2. Meaning & Key Vocabulary (Arti kalimat + kosakata penting `word = arti`)
 *   3. Key to Understanding This Question Type (concrete proof/comparison + pattern key)
 *   4. Casual AI-Style Note for Writing ("Catatan untuk ditulis" in warm, relaxed Indonesian)
 */

import { resolveGrammarFormula } from "./grammarFormula.js";

function escapeRegExp(s) {
  return String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripWrittenMarkup(prompt) {
  return String(prompt || "")
    .replace(/\*\*([^*]+)\*\*\s*\([A-E]\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function extractRightWordFromNote(note) {
  const s = String(note || "");
  const m =
    s.match(/menjadi\s+"([^"]+)"/i) ||
    s.match(/seharusnya\s+"([^"]+)"/i) ||
    s.match(/adalah\s+"([^"]+)"/i) ||
    s.match(/→\s*"([^"]+)"/);
  return m ? m[1].trim() : "";
}

function extractWrittenCorrection(question) {
  const prompt = String(question?.prompt || "");
  const ans = question?.answer;
  const wrongWord = String(question?.options?.[ans] || "").trim();
  const plainPrompt = stripWrittenMarkup(prompt);
  const trans = String(question?.translation || "").trim();

  let rightWord = "";
  let isEnglishCorrection = false;
  if (trans && plainPrompt) {
    const pWords = plainPrompt.match(/[A-Za-z0-9'-]+/g) || [];
    const tWords = trans.match(/[A-Za-z0-9'-]+/g) || [];
    if (pWords.length >= 4 && Math.abs(pWords.length - tWords.length) <= 3) {
      let shared = 0;
      const pSet = new Set(pWords.map((w) => w.toLowerCase()));
      for (const w of tWords) {
        if (pSet.has(w.toLowerCase())) shared++;
      }
      if (shared / Math.max(1, pWords.length) >= 0.65) {
        isEnglishCorrection = true;
        let i = 0;
        while (i < pWords.length && i < tWords.length && pWords[i].toLowerCase() === tWords[i].toLowerCase()) {
          i++;
        }
        let j = 0;
        while (
          j < pWords.length - i &&
          j < tWords.length - i &&
          pWords[pWords.length - 1 - j].toLowerCase() === tWords[tWords.length - 1 - j].toLowerCase()
        ) {
          j++;
        }
        const replaced = tWords.slice(i, j > 0 ? tWords.length - j : tWords.length);
        if (replaced.length >= 1 && replaced.length <= 4) {
          rightWord = replaced.join(" ");
        }
      }
    }
  }

  if (!rightWord) {
    rightWord = extractRightWordFromNote(question?.quickNote);
  }

  const targetRe = new RegExp(`\\*\\*(${escapeRegExp(wrongWord)})\\*\\*\\s*\\(${escapeRegExp(ans)}\\)`);
  let wrongLine = "";
  let rightLine = "";

  if (wrongWord && targetRe.test(prompt)) {
    const withWrongMarked = prompt
      .replace(targetRe, `<<<MARK_WRONG>>>`)
      .replace(/\*\*([^*]+)\*\*\s*\([A-E]\)/g, "$1");
    wrongLine = withWrongMarked
      .replace("<<<MARK_WRONG>>>", `**${wrongWord}**`)
      .replace(/\s+/g, " ")
      .trim();
    if (rightWord && rightWord.toLowerCase() !== wrongWord.toLowerCase()) {
      rightLine = withWrongMarked
        .replace("<<<MARK_WRONG>>>", `**${rightWord}**`)
        .replace(/\s+/g, " ")
        .trim();
    } else if (isEnglishCorrection) {
      rightLine = trans;
    }
  }

  return {
    wrongWord,
    rightWord,
    wrongLine,
    rightLine,
    isEnglishCorrection
  };
}

function extractStructureComparison(question, userAnswer) {
  const prompt = String(question?.prompt || "");
  const ans = question?.answer;
  const correctOpt = String(question?.options?.[ans] || "").trim();
  const hasBlank = /_{2,}/.test(prompt);

  if (!hasBlank || !correctOpt) {
    return { rightLine: "", wrongLine: "", rightWord: correctOpt, wrongWord: "", collocation: "" };
  }

  const rightLine = prompt.replace(/_{2,}/, `**${correctOpt}**`);
  let wrongOpt = "";
  if (userAnswer && userAnswer !== ans && question?.options?.[userAnswer]) {
    wrongOpt = String(question.options[userAnswer]).trim();
  } else {
    const fallbackKey = ["A", "B", "C", "D", "E"].find(
      (k) => k !== ans && question?.options?.[k]
    );
    if (fallbackKey) wrongOpt = String(question.options[fallbackKey]).trim();
  }

  // Grab 1-word neighbors around the blank to show natural phrasing in casual notes
  const parts = prompt.split(/_{2,}/);
  const leftWord = ((parts[0] || "").trim().match(/([A-Za-z'-]+)$/) || [])[1] || "";
  const rightWordNeighbor = ((parts[1] || "").trim().match(/^([A-Za-z'-]+)/) || [])[1] || "";
  const collocation = [leftWord, correctOpt, rightWordNeighbor].filter(Boolean).join(" ").trim();

  const wrongLine = wrongOpt ? prompt.replace(/_{2,}/, `**${wrongOpt}**`) : "";
  return {
    rightLine,
    wrongLine,
    rightWord: correctOpt,
    wrongWord: wrongOpt,
    collocation
  };
}

function extractReadingEvidence(question, passage) {
  const note = String(question?.quickNote || "");
  const mPara = note.match(/Paragraf\s+(\d+)/i);
  const paraNum = mPara ? Number(mPara[1]) : null;
  const mQuote = note.match(/Paragraf\s+\d+[^"]*"([^"]{15,})"/i);
  const quoteFromNote = mQuote ? mQuote[1].trim() : "";

  if (paraNum && passage?.paragraphs?.[paraNum - 1]) {
    return {
      paragraphIndex: paraNum - 1,
      paragraphNumber: paraNum,
      label: `Bukti di Paragraf ${paraNum}`,
      quote: quoteFromNote || passage.paragraphs[paraNum - 1]
    };
  }

  if (passage?.paragraphs?.length > 0) {
    const rawTokens =
      `${question?.prompt || ""} ${question?.options?.[question?.answer] || ""}`
        .toLowerCase()
        .match(/[a-z]{4,}/g) || [];
    const tokens = [...new Set(rawTokens)];
    let bestIdx = 0;
    let bestScore = -1;
    passage.paragraphs.forEach((p, idx) => {
      const low = p.toLowerCase();
      let score = 0;
      for (const t of tokens) {
        if (low.includes(t)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    });
    return {
      paragraphIndex: bestIdx,
      paragraphNumber: bestIdx + 1,
      label: `Bagian terkait di Paragraf ${bestIdx + 1}`,
      quote: passage.paragraphs[bestIdx]
    };
  }

  return null;
}

function lookupDictWord(raw, globalDictMap) {
  if (!globalDictMap || globalDictMap.size === 0) return null;
  const low = String(raw || "").toLowerCase();
  if (low.length < 4) return null;
  return (
    globalDictMap.get(low) ||
    (low.endsWith("ies") ? globalDictMap.get(low.slice(0, -3) + "y") : null) ||
    (low.endsWith("es") ? globalDictMap.get(low.slice(0, -2)) : null) ||
    (low.endsWith("s") ? globalDictMap.get(low.slice(0, -1)) : null) ||
    (low.endsWith("ed") ? globalDictMap.get(low.slice(0, -2)) || globalDictMap.get(low.slice(0, -1)) : null) ||
    (low.endsWith("ing") ? globalDictMap.get(low.slice(0, -3)) || globalDictMap.get(low.slice(0, -3) + "e") : null)
  );
}

function detectUsefulVocab(question, globalDictMap, { userAnswer = null, evidence = null, passage = null } = {}) {
  const seen = new Set();
  const list = [];

  const pushVocab = (w, m) => {
    const word = String(w || "").trim();
    const meaning = String(m || "").trim();
    if (!word || !meaning) return;
    const key = word.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ word, meaning });
  };

  for (const v of question?.vocab || []) {
    pushVocab(v.word || v.w, v.meaning || v.m);
  }

  if (list.length < 4 && passage?.glossary?.length) {
    const scanLow = `${question?.prompt || ""} ${question?.options?.[question?.answer] || ""} ${evidence?.quote || ""}`.toLowerCase();
    for (const v of passage.glossary) {
      if (list.length >= 4) break;
      const w = String(v.word || v.w || "").trim();
      if (w && scanLow.includes(w.toLowerCase())) {
        pushVocab(w, v.meaning || v.m);
      }
    }
  }

  if (list.length < 4 && globalDictMap && globalDictMap.size > 0) {
    const pickedText = userAnswer && question?.options?.[userAnswer] ? question.options[userAnswer] : "";
    const scanSources = [
      question?.options?.[question?.answer] || "",
      stripWrittenMarkup(question?.prompt || ""),
      pickedText,
      evidence?.quote || ""
    ];
    for (const chunk of scanSources) {
      if (list.length >= 4) break;
      const words = String(chunk).match(/[A-Za-z][A-Za-z'-]{3,}/g) || [];
      for (const raw of words) {
        if (list.length >= 4) break;
        const hit = lookupDictWord(raw, globalDictMap);
        if (hit) pushVocab(hit.word, hit.meaning);
      }
    }
  }

  return list.slice(0, 5);
}

function isPlainEnglishSentenceCopy(question) {
  const trans = String(question?.translation || "").trim();
  if (!trans) return true;
  if (/^(Pilihan tepat:|Balasan yang tepat:|Jawaban sesuai audio:)/i.test(trans)) return true;

  const plainPrompt = stripWrittenMarkup(question?.prompt || "").replace(/_{2,}/g, "");
  const pWords = plainPrompt.toLowerCase().match(/[a-z]{3,}/g) || [];
  const tWords = trans.toLowerCase().match(/[a-z]{3,}/g) || [];
  if (pWords.length >= 4 && tWords.length >= 4) {
    const tSet = new Set(tWords);
    let overlap = 0;
    for (const w of pWords) {
      if (tSet.has(w)) overlap++;
    }
    if (overlap / pWords.length >= 0.6) return true;
  }
  return false;
}

function buildCasualAiNote({
  question,
  formula,
  writtenCorr = null,
  structCmp = null,
  evidence = null,
  detectedVocab = []
}) {
  const section = question?.section;
  const tag = String(question?.patternTag || "").toLowerCase();
  const note = String(question?.quickNote || "").trim();
  const ans = question?.answer || "";
  const correctOpt = String(question?.options?.[ans] || "").trim();

  // If this is a hand-crafted curated USEPT question (short id like S01, W04, R02, L01),
  // its quickNote is already written in warm conversational tutor style!
  const isHandcrafted = /^(S|W|L|R)\d{2,}$/.test(String(question?.id || ""));
  if (isHandcrafted && note) {
    return note;
  }

  if (section === "written") {
    const wrongW = writtenCorr?.wrongWord || correctOpt;
    const rightW = writtenCorr?.rightWord || "";
    const pairHint =
      rightW && rightW.toLowerCase() !== wrongW.toLowerCase()
        ? `\`${rightW}\`, bukan \`${wrongW}\``
        : `diperbaiki bagian \`${wrongW}\`-nya`;

    if (tag.includes("tunggal & jamak") || tag.includes("one of the") || tag.includes("tak bisa dihitung")) {
      const triggerMatch = note.match(/penanda jamak "([^"]+)"|penanda tunggal "([^"]+)"/i);
      const trigger = triggerMatch ? (triggerMatch[1] || triggerMatch[2]) : "";
      if (trigger) {
        return `Simpelnya gini: kalau di depan kata benda ada penanda \`${trigger}\`, bentuk bendanya wajib ikut menyesuaikan — jadi di kalimat ini yang benar ${pairHint}.`;
      }
      return `Trik cepat soal tunggal-jamak: cek dulu kata penunjuk jumlah di depannya (\`other\`, \`many\`, \`several\`, \`one of the\` butuh \`-s\`, sedangkan \`each\`, \`every\`, \`much\` tanpa \`-s\`). Jadi di sini pakainya ${pairHint}.`;
    }

    if (tag.includes("kesesuaian kata kerja") || tag.includes("along with") || tag.includes("neither")) {
      return `Kunci gampangnya: cari dulu subjek utamanya tunggal (1) atau jamak (lebih dari 1), terus abaikan kata selingan di tengah. Di kalimat ini kata kerja yang cocok sama subjeknya adalah ${pairHint}.`;
    }

    if (tag.includes("bentuk kata kerja") || tag.includes("me- vs di-") || tag.includes("wajib -ing")) {
      return `Biasain langsung intip 1 kata tepat di sebelah kiri kata kerja — kata bantu (\`to\`, \`can\`, \`have/has\`, \`is/was\`, atau kata depan) itulah yang nentuin bentuknya. Di soal ini bentuk yang pas adalah ${pairHint}.`;
    }

    if (tag.includes("kata depan") || tag.includes("preposisi")) {
      return `Kata depan (\`in / on / at / to / for / of\`) di bahasa Inggris itu sering sepaket dari sananya, jadi paling enak langsung dihafal bareng kata di sebelahnya. Untuk konteks ini pasangan alaminya pakai ${pairHint}.`;
    }

    if (tag.includes("kata ganti")) {
      return `Kalau ketemu kata ganti (\`he / she / it / they / its / their\`), langsung tarik garis mundur ke benda yang digantikan biar kelihatan tunggal atau jamaknya. Di kalimat ini yang nyambung adalah ${pairHint}.`;
    }

    if (tag.includes("kata sandang") || tag.includes("a/an/the")) {
      return `Buat soal \`a / an / the\`, ingat bedanya: \`a/an\` untuk benda umum yang baru disebut, sedangkan \`the\` untuk benda yang sudah jelas/spesifik. Di kalimat ini yang paling natural pakai ${pairHint}.`;
    }

    if (tag.includes("kata sifat") || tag.includes("keterangan") || tag.includes("kata benda vs")) {
      return `Biar nggak ketukar: kata sifat (**Adjective**) tugasnya nempel ke benda, sedangkan kata keterangan (**Adverb** biasanya \`-ly\`) nempel ke kata kerja atau kata sifat. Di posisi ini butuhnya ${pairHint}.`;
    }

    if (rightW && rightW.toLowerCase() !== wrongW.toLowerCase()) {
      return `Catat langsung perbaikannya biar nempel: di konteks kalimat ini pakai \`${rightW}\`, bukan \`${wrongW}\`. Coba baca ulang kalimat yang sudah dibetulkan supaya makin terbiasa sama polanya.`;
    }
    return `Kalau ketemu tipe *Cari Kata Salah*, cek pelan-pelan 4 bagian bergaris bawah dari pasangan kata di kiri-kanannya — bagian yang janggal di sini adalah \`${wrongW}\`.`;
  }

  if (section === "structure") {
    const coll = structCmp?.collocation;

    if (tag.includes("penghubung") && !tag.includes("who/which")) {
      return `Kalau titik-titiknya nyambungin dua bagian kalimat, baca dulu maknanya: sebab-akibat, pertentangan, atau syarat? Di kalimat ini kata sambung \`${correctOpt}\` yang bikin alurnya nyambung.`;
    }

    if (tag.includes("who/which") || tag.includes("relative")) {
      return `Cara cepatnya tinggal intip kata tepat di depan titik-titik: orang pakai \`who\`, benda/hal pakai \`which\`, tempat pakai \`where\`, waktu pakai \`when\`. Jadi di sini yang pas adalah \`${correctOpt}\`.`;
    }

    if (tag.includes("bentuk kata kerja") || tag.includes("aktif") || tag.includes("pasif") || tag.includes("kesesuaian")) {
      return `Begitu opsinya beda-beda bentuk kata kerja, langsung cek 2 hal: kata bantu di kiri titik-titik dan apakah subjeknya melakukan (**aktif**) atau dikenai (**pasif**). Makanya di kalimat ini bentuk tepatnya \`${correctOpt}\`.`;
    }

    if (tag.includes("kata depan") || tag.includes("preposisi") || tag.includes("pasangan kata")) {
      const phrase = coll ? `\`${coll}\`` : `\`${correctOpt}\``;
      return `Kata depan (\`in / on / at / for / to\`) paling gampang diingat lewat frasanya langsung. Catat aja sepaket ${phrase} — nanti kalau ketemu soal mirip, langsung kebayang pasangannya.`;
    }

    if (tag.includes("keterangan") || tag.includes("penguat")) {
      return `Kalau yang diterangkan itu kata kerja atau kata sifat, biasanya kita butuh kata keterangan (sering berakhiran \`-ly\`) atau kata penguat. Di konteks ini yang paling pas adalah \`${correctOpt}\`.`;
    }

    if (tag.includes("jumlah") || tag.includes("perbandingan")) {
      return `Untuk soal jumlah & perbandingan, cek dulu apakah bendanya bisa dihitung (\`many / fewer\`) atau tidak (\`much / less\`), dan cek pasangan perbandingannya (\`more ... than\`, \`as ... as\`). Di sini jawabannya \`${correctOpt}\`.`;
    }

    const vocabTip =
      detectedVocab.length > 0
        ? ` Ingat juga artinya: \`${detectedVocab[0].word}\` = ${detectedVocab[0].meaning}.`
        : "";
    if (coll && coll.split(" ").length >= 2) {
      return `Buat soal pilihan kata, jangan cuma nebak arti per kata — rasain juga pasangan kata di kiri-kanannya. Di kalimat ini rangkaian \`${coll}\` adalah yang paling alami dan cocok konteksnya.${vocabTip}`;
    }
    return `Kuncinya cocokkan makna keseluruhan kalimat sama pasangan kata di dekat titik-titik — di konteks ini yang paling klop adalah \`${correctOpt}\`.${vocabTip}`;
  }

  if (section === "reading") {
    const paraHint = evidence?.paragraphNumber ? ` di **Paragraf ${evidence.paragraphNumber}**` : "";

    if (tag.includes("gagasan") || tag.includes("ide utama") || tag.includes("main idea")) {
      return `Trik cepat soal gagasan utama: baca kalimat pertama tiap paragraf lalu cari payung besarnya. Hindari pilihan yang cuma bahas 1 contoh kecil — di teks ini yang merangkum keseluruhan bacaan adalah opsi \`${ans}\`.`;
    }

    if (tag.includes("tidak sesuai") || tag.includes("except")) {
      return `Hati-hati sama soal \`EXCEPT / NOT\`! Coret dulu opsi yang memang tertulis benar di teks — nah, 1 opsi yang bertentangan atau nggak disebut itulah jawabannya (di sini \`${ans}\`).`;
    }

    if (tag.includes("arti kata") || tag.includes("vocabulary")) {
      return `Kalau ditanya arti kata yang asing, jangan panik — coba ganti kata itu dengan tiap opsi ke dalam kalimat aslinya${paraHint}, lalu lihat mana yang paling masuk akal. Di konteks ini artinya paling dekat dengan \`${correctOpt}\`.`;
    }

    if (tag.includes("rujukan") || tag.includes("pronoun")) {
      return `Untuk soal rujukan kata ganti (\`it / they / this / those\`), mundur ke kata benda tepat di kalimat sebelumnya lalu cocokkan tunggal atau jamaknya. Di bacaan ini rujukannya mengarah ke \`${correctOpt}\`.`;
    }

    if (tag.includes("kesimpulan") || tag.includes("inference")) {
      return `Soal kesimpulan biasanya nggak nulis jawabannya mentah-mentah di teks, tapi ngasih petunjuk${paraHint}. Pilih kesimpulan yang paling aman & langsung didukung kalimat bukti tadi, tanpa mengarang di luar teks.`;
    }

    return `Trik hemat waktu di Reading: ambil 1–2 kata kunci dari pertanyaan, lalu cari posisinya${paraHint}. Jawaban USEPT hampir selalu pakai bahasa lain yang artinya sama (parafrasa), jadi fokus ke maknanya bukan cuma kata yang persis sama.`;
  }

  if (section === "listening") {
    if (tag.includes("percakapan")) {
      return `Di soal percakapan Listening, fokusin telinga ke **ucapan terakhir pembicara** — biasanya jawaban, respon, atau maksud aslinya muncul di situ. Hati-hati juga sama opsi jebakan yang bunyi katanya mirip tapi maknanya beda.`;
    }
    return `Untuk rekaman penjelasan/pengumuman, pasang telinga di **definisi istilah** (\`is called...\`, \`refers to...\`) dan **info terbaru** (\`instead of...\`). Begitu dengar kata kuncinya, langsung cocokkan sama inti pilihan \`${ans}\`.`;
  }

  return formula?.rule || note || `Jawaban yang paling pas untuk soal ini adalah \`${ans}. ${correctOpt}\`.`;
}

/**
 * Main entry point used by AnswerExplanationFlow, EvaluationSheet, QuizWorkspace,
 * MistakeNotebook, TutorChatView fallback, and GrammarFormulaBox.
 */
export function buildQuestionBreakdown(
  question,
  { userAnswer = null, passage = null, track = null, globalDictMap = null } = {}
) {
  if (!question) {
    return {
      isDeepAi: false,
      answerSummary: null,
      beforeAfter: null,
      evidence: null,
      wrongPickNote: "",
      understandingKey: null,
      casualAiNote: "",
      notebookPoints: [],
      detectedVocab: [],
      indonesianTranslation: ""
    };
  }

  const aiExplain =
    question.aiExplain && typeof question.aiExplain === "object" ? question.aiExplain : null;
  const isDeepAi = Boolean(aiExplain && (aiExplain.casualNote || aiExplain.keyInsight));

  const section = question.section;
  const ans = question.answer;
  const correctOpt = String(question.options?.[ans] || "").trim();
  const pickedOpt =
    userAnswer && question.options?.[userAnswer] ? String(question.options[userAnswer]).trim() : "";
  const isRight = Boolean(userAnswer && userAnswer === ans);
  const isWrong = Boolean(userAnswer && userAnswer !== ans);

  const formula = resolveGrammarFormula(question);
  let beforeAfter = null;
  let evidence = null;
  let wrongPickNote = "";
  let writtenCorr = null;
  let structCmp = null;

  const indonesianTranslation =
    (aiExplain?.translation && String(aiExplain.translation).trim()) ||
    (isPlainEnglishSentenceCopy(question) ? "" : String(question.translation || "").trim());

  if (section === "written") {
    writtenCorr = extractWrittenCorrection(question);
    if (writtenCorr.wrongLine && writtenCorr.rightLine) {
      beforeAfter = {
        wrongLine: writtenCorr.wrongLine,
        rightLine: writtenCorr.rightLine,
        wrongWord: writtenCorr.wrongWord,
        rightWord: writtenCorr.rightWord
      };
    }

    if (isWrong && pickedOpt) {
      wrongPickNote = writtenCorr.rightWord
        ? `Bagian ${userAnswer} ("${pickedOpt}") sebenarnya sudah benar di kalimat ini — yang keliru ada di ${ans} ("${writtenCorr.wrongWord}", seharusnya "${writtenCorr.rightWord}").`
        : `Bagian ${userAnswer} ("${pickedOpt}") sebenarnya sudah tepat di kalimat ini — yang keliru ada di ${ans} ("${writtenCorr.wrongWord}").`;
    }
  } else if (section === "structure") {
    structCmp = extractStructureComparison(question, userAnswer);
    if (structCmp.rightLine) {
      beforeAfter = {
        rightLine: structCmp.rightLine,
        wrongLine: structCmp.wrongLine,
        rightWord: structCmp.rightWord,
        wrongWord: structCmp.wrongWord,
        wrongIsUserPick: isWrong
      };
    }

    if (isWrong && pickedOpt) {
      wrongPickNote = `Pilihanmu ${userAnswer} ("${pickedOpt}") belum pas dengan pola/konteks kalimat ini — yang tepat adalah ${ans} ("${correctOpt}").`;
    }
  } else if (section === "reading") {
    evidence = extractReadingEvidence(question, passage);
    if (isWrong && pickedOpt) {
      wrongPickNote = `Pilihanmu ${userAnswer} ("${pickedOpt}") belum cocok dengan isi bacaan — yang didukung langsung oleh teks adalah ${ans} ("${correctOpt}").`;
    }
  } else if (section === "listening") {
    if (track?.lines?.length > 0) {
      const last = track.lines[track.lines.length - 1];
      evidence = {
        label: track.lines.length > 1 ? "Ucapan kunci di rekaman" : "Kutipan rekaman audio",
        quote: track.lines.length > 1 ? `${last.speaker}: ${last.text}` : last.text
      };
    }
    if (isWrong && pickedOpt) {
      wrongPickNote = `Pilihanmu ${userAnswer} ("${pickedOpt}") belum nyambung dengan maksud rekaman — yang tepat adalah ${ans} ("${correctOpt}").`;
    }
  }

  const detectedVocab = (() => {
    if (Array.isArray(aiExplain?.vocab) && aiExplain.vocab.length > 0) {
      const seen = new Set();
      const merged = [];
      for (const v of aiExplain.vocab) {
        const w = String(v?.word || "").trim();
        const m = String(v?.meaning || "").trim();
        if (!w || !m) continue;
        const k = w.toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        merged.push({ word: w, meaning: m });
      }
      return merged.slice(0, 5);
    }
    return detectUsefulVocab(question, globalDictMap, {
      userAnswer,
      evidence,
      passage
    });
  })();

  // If bespoke AI explanation includes exact reason why the user's clicked option is a trap, use it!
  if (isWrong && userAnswer && aiExplain?.optionTraps?.[userAnswer]) {
    wrongPickNote = `Kenapa pilihan ${userAnswer} keliru: ${aiExplain.optionTraps[userAnswer]}`;
  }

  const casualAiNote =
    (aiExplain?.casualNote && String(aiExplain.casualNote).trim()) ||
    buildCasualAiNote({
      question,
      formula,
      writtenCorr,
      structCmp,
      evidence,
      detectedVocab
    });

  const whyText =
    (aiExplain?.keyInsight && String(aiExplain.keyInsight).trim()) ||
    String(question.quickNote || "").trim();

  // Backward-compatible clean notebook points array (for clipboard copy & personal notes)
  const notebookPoints = [];
  if (casualAiNote) {
    notebookPoints.push(casualAiNote.replace(/`/g, "").replace(/\*\*/g, ""));
  }
  if (detectedVocab.length > 0) {
    const vocabStr = detectedVocab
      .slice(0, 3)
      .map((v) => `${v.word} = ${v.meaning}`)
      .join(" · ");
    notebookPoints.push(`Kosakata: ${vocabStr}`);
  }

  return {
    isDeepAi,
    answerSummary: {
      isRight,
      isWrong,
      userLetter: userAnswer,
      userText: pickedOpt,
      correctLetter: ans,
      correctText: correctOpt
    },
    beforeAfter,
    evidence,
    wrongPickNote,
    understandingKey: {
      typeLabel: formula?.title || question.patternTag || "Pola Soal",
      shortLabel: formula?.shortLabel || question.patternTag || "Pola",
      formulaRule: formula?.rule || "",
      whyText
    },
    casualAiNote,
    notebookPoints,
    detectedVocab,
    indonesianTranslation
  };
}
