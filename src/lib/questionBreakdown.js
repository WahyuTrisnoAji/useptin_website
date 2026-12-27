/**
 * Question-Specific Breakdown & Notebook Takeaway Engine.
 * Builds concrete, ready-to-write explanations tied directly to THIS exact question:
 *  - Before -> After comparison using the actual question sentence (not random textbook examples)
 *  - Exact Reading paragraph / Listening cue proof
 *  - 1-3 crisp "Poin untuk dicatat di buku" bullets
 *  - Auto-detected vocabulary from globalDictMap + question.vocab
 */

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

  // Check whether `translation` is actually the corrected English sentence (as in CoEdIT / JFLEG)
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

  // Build exact wrong & right highlighted versions of THIS sentence
  const targetRe = new RegExp(`\\*\\*(${escapeRegExp(wrongWord)})\\*\\*\\s*\\(${escapeRegExp(ans)}\\)`);
  let wrongLine = "";
  let rightLine = "";

  if (wrongWord && targetRe.test(prompt)) {
    const withWrongMarked = prompt.replace(targetRe, `<<<MARK_WRONG>>>`).replace(/\*\*([^*]+)\*\*\s*\([A-E]\)/g, "$1");
    wrongLine = withWrongMarked.replace("<<<MARK_WRONG>>>", `**${wrongWord}**`).replace(/\s+/g, " ").trim();
    if (rightWord && rightWord.toLowerCase() !== wrongWord.toLowerCase()) {
      rightLine = withWrongMarked.replace("<<<MARK_WRONG>>>", `**${rightWord}**`).replace(/\s+/g, " ").trim();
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
    return { rightLine: "", wrongLine: "", rightWord: correctOpt, wrongWord: "" };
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

  const wrongLine = wrongOpt ? prompt.replace(/_{2,}/, `**${wrongOpt}**`) : "";
  return {
    rightLine,
    wrongLine,
    rightWord: correctOpt,
    wrongWord: wrongOpt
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
    // Fallback quick token overlap against passage paragraphs
    const rawTokens = `${question?.prompt || ""} ${question?.options?.[question?.answer] || ""}`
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

function detectUsefulVocab(question, globalDictMap) {
  const seen = new Set();
  const list = [];

  for (const v of question?.vocab || []) {
    const w = String(v.word || v.w || "").trim();
    const m = String(v.meaning || v.m || "").trim();
    if (!w || !m) continue;
    const key = w.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      list.push({ word: w, meaning: m });
    }
  }

  if (list.length < 4 && globalDictMap && globalDictMap.size > 0) {
    const scanText = `${stripWrittenMarkup(question?.prompt || "")} ${question?.options?.[question?.answer] || ""}`;
    const words = scanText.match(/[A-Za-z][A-Za-z'-]{3,}/g) || [];
    for (const raw of words) {
      if (list.length >= 4) break;
      const low = raw.toLowerCase();
      if (seen.has(low)) continue;
      const hit =
        globalDictMap.get(low) ||
        (low.endsWith("s") ? globalDictMap.get(low.slice(0, -1)) : null) ||
        (low.endsWith("ed") ? globalDictMap.get(low.slice(0, -2)) : null) ||
        (low.endsWith("ing") ? globalDictMap.get(low.slice(0, -3)) : null);
      if (hit && !seen.has(hit.word.toLowerCase())) {
        seen.add(hit.word.toLowerCase());
        list.push({ word: hit.word, meaning: hit.meaning });
      }
    }
  }

  return list.slice(0, 5);
}

function isPlainEnglishSentenceCopy(question) {
  const trans = String(question?.translation || "").trim();
  if (!trans) return true;
  if (/^(Pilihan tepat:|Balasan yang tepat:|Jawaban sesuai audio:)/i.test(trans)) return true;

  // Check if translation is just the English sentence with the blank filled (as in CLOTH/CoEdIT/JFLEG)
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

/**
 * Main entry point used by EvaluationSheet, QuizWorkspace, MistakeNotebook, and GrammarFormulaBox.
 */
export function buildQuestionBreakdown(
  question,
  { userAnswer = null, passage = null, track = null, globalDictMap = null } = {}
) {
  if (!question) {
    return {
      beforeAfter: null,
      evidence: null,
      wrongPickNote: "",
      notebookPoints: [],
      detectedVocab: [],
      indonesianTranslation: ""
    };
  }

  const section = question.section;
  const ans = question.answer;
  const correctOpt = String(question.options?.[ans] || "").trim();
  const pickedOpt = userAnswer && question.options?.[userAnswer] ? String(question.options[userAnswer]).trim() : "";
  const isWrong = Boolean(userAnswer && userAnswer !== ans);

  let beforeAfter = null;
  let evidence = null;
  let wrongPickNote = "";
  const notebookPoints = [];
  const detectedVocab = detectUsefulVocab(question, globalDictMap);
  const indonesianTranslation = isPlainEnglishSentenceCopy(question)
    ? ""
    : String(question.translation || "").trim();

  if (section === "written") {
    const corr = extractWrittenCorrection(question);
    if (corr.wrongLine && corr.rightLine) {
      beforeAfter = {
        wrongLine: corr.wrongLine,
        rightLine: corr.rightLine,
        wrongWord: corr.wrongWord,
        rightWord: corr.rightWord
      };
    }

    if (isWrong && pickedOpt) {
      wrongPickNote = corr.rightWord
        ? `Pilihanmu ${userAnswer} ("${pickedOpt}") sudah benar di kalimat ini — bagian yang salah ada di ${ans} ("${corr.wrongWord}" seharusnya "${corr.rightWord}").`
        : `Pilihanmu ${userAnswer} ("${pickedOpt}") sudah tepat di kalimat ini — bagian yang keliru ada di ${ans} ("${corr.wrongWord}").`;
    }

    if (corr.wrongWord && corr.rightWord && corr.wrongWord.toLowerCase() !== corr.rightWord.toLowerCase()) {
      notebookPoints.push(
        `Perbaikan: "${corr.wrongWord}" → "${corr.rightWord}" (${question.patternTag || "Tata bahasa"}).`
      );
    }
    if (question.quickNote) {
      notebookPoints.push(question.quickNote);
    }
  } else if (section === "structure") {
    const cmp = extractStructureComparison(question, userAnswer);
    if (cmp.rightLine) {
      beforeAfter = {
        rightLine: cmp.rightLine,
        wrongLine: cmp.wrongLine,
        rightWord: cmp.rightWord,
        wrongWord: cmp.wrongWord,
        wrongIsUserPick: isWrong
      };
    }

    if (isWrong && pickedOpt) {
      wrongPickNote = `Kamu memilih ${userAnswer} ("${pickedOpt}"), sedangkan yang tepat untuk melengkapi kalimat ini adalah ${ans} ("${correctOpt}").`;
    }

    if (question.quickNote) {
      notebookPoints.push(question.quickNote);
    }
    if (indonesianTranslation) {
      notebookPoints.push(`Arti kalimat: ${indonesianTranslation}`);
    }
  } else if (section === "reading") {
    evidence = extractReadingEvidence(question, passage);
    if (isWrong && pickedOpt) {
      wrongPickNote = `Pilihanmu ${userAnswer} ("${pickedOpt}") belum sesuai isi bacaan — yang didukung teks adalah ${ans} ("${correctOpt}").`;
    }

    if (evidence?.paragraphNumber) {
      notebookPoints.push(
        `Cek Paragraf ${evidence.paragraphNumber}: jawaban benar ${ans} ("${correctOpt}").`
      );
    } else {
      notebookPoints.push(`Jawaban benar: ${ans} ("${correctOpt}").`);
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
      wrongPickNote = `Pilihanmu ${userAnswer} belum sesuai maksud rekaman — yang tepat adalah ${ans} ("${correctOpt}").`;
    }
    notebookPoints.push(`Jawaban benar: ${ans} ("${correctOpt}").`);
  }

  // Always add vocabulary takeaway if helpful words exist (ideal for notebook writing!)
  if (detectedVocab.length > 0) {
    const vocabStr = detectedVocab
      .slice(0, 3)
      .map((v) => `${v.word} = ${v.meaning}`)
      .join(" · ");
    notebookPoints.push(`Kosakata penting: ${vocabStr}`);
  }

  // Deduplicate similar lines cleanly
  const uniquePoints = [];
  for (const pt of notebookPoints) {
    const clean = String(pt || "").trim();
    if (!clean) continue;
    if (!uniquePoints.some((u) => u === clean)) uniquePoints.push(clean);
  }

  return {
    beforeAfter,
    evidence,
    wrongPickNote,
    notebookPoints: uniquePoints.slice(0, 3),
    detectedVocab,
    indonesianTranslation
  };
}
