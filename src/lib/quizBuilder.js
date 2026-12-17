function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function sortUnseenFirst(list, stats, preferUnseen) {
  if (!preferUnseen) return shuffle(list);
  const unseen = shuffle(list.filter((q) => !stats[q.id]));
  const seen = shuffle(list.filter((q) => Boolean(stats[q.id])));
  return unseen.concat(seen);
}

function filterBySource(questions, sourceFilter) {
  if (!sourceFilter || sourceFilter === "all") return questions;
  if (sourceFilter === "original") return questions.filter((q) => q.sourceId === "original");
  if (sourceFilter === "opensource") return questions.filter((q) => q.sourceId !== "original");
  return questions.filter((q) => q.sourceId === sourceFilter);
}

function pickDiverseItems(pool, count, stats, preferUnseen) {
  const ordered = sortUnseenFirst(pool, stats, preferUnseen);
  const chosen = [];
  const usedKey = new Set();

  // First pass: maximize distinct patternTag + sourceId combinations
  for (const q of ordered) {
    if (chosen.length >= count) break;
    const key = `${q.section}:${q.patternTag}:${q.sourceId}`;
    if (!usedKey.has(key)) {
      chosen.push(q);
      usedKey.add(key);
    }
  }
  // Second pass: fill remaining with unseen/shuffled items
  if (chosen.length < count) {
    for (const q of ordered) {
      if (chosen.length >= count) break;
      if (!chosen.includes(q)) chosen.push(q);
    }
  }
  return chosen;
}

export function buildQuestionSet({
  corpus,
  topic,
  count,
  stats,
  preferUnseen,
  sourceFilter = "all"
}) {
  const allQuestions = filterBySource(corpus.questions || [], sourceFilter);
  const wanted = count === "all" ? 999 : Number(count) || 5;

  if (topic === "wrong") {
    const wrongIds = new Set(Object.keys(stats).filter((id) => stats[id]?.lastCorrect === false));
    return (corpus.questions || []).filter((q) => wrongIds.has(q.id));
  }

  if (topic === "tryout") {
    // 5 Listening + 5 Structure/Written + 5 Reading (grouped from 1 coherent passage!)
    const listenPool = allQuestions.filter((q) => q.section === "listening");
    const listenQs = pickDiverseItems(listenPool, 5, stats, preferUnseen);

    const structPool = allQuestions.filter((q) => q.section === "structure" || q.section === "written");
    const structQs = pickDiverseItems(structPool, 5, stats, preferUnseen);

    const readPool = allQuestions.filter((q) => q.section === "reading" && q.passageId);
    const pIds = shuffle([...new Set(readPool.map((q) => q.passageId))]);
    if (preferUnseen) {
      pIds.sort((a, b) => {
        const uA = readPool.filter((q) => q.passageId === a && !stats[q.id]).length;
        const uB = readPool.filter((q) => q.passageId === b && !stats[q.id]).length;
        return uB - uA;
      });
    }
    const readQs = [];
    for (const pid of pIds) {
      if (readQs.length >= 5) break;
      const group = readPool.filter((q) => q.passageId === pid);
      for (const q of group) {
        if (readQs.length < 5) readQs.push(q);
      }
    }

    return [...listenQs, ...structQs, ...readQs];
  }

  if (topic === "mixed") {
    const sPool = allQuestions.filter((q) => q.section === "structure");
    const wPool = allQuestions.filter((q) => q.section === "written");
    const lPool = allQuestions.filter((q) => q.section === "listening");
    const rPool = allQuestions.filter((q) => q.section === "reading");

    if (wanted === 5) {
      const picks = [
        ...pickDiverseItems(sPool, 2, stats, preferUnseen),
        ...pickDiverseItems(wPool, 2, stats, preferUnseen),
        ...pickDiverseItems(lPool, 1, stats, preferUnseen)
      ];
      return picks.slice(0, 5);
    }

    // Balanced mix across sections (keep reading questions together at the end)
    const nStruct = Math.max(1, Math.round(wanted * 0.3));
    const nWritten = Math.max(1, Math.round(wanted * 0.25));
    const nListen = Math.max(1, Math.round(wanted * 0.2));
    const nRead = Math.max(0, wanted - nStruct - nWritten - nListen);

    const sPicks = pickDiverseItems(sPool, nStruct, stats, preferUnseen);
    const wPicks = pickDiverseItems(wPool, nWritten, stats, preferUnseen);
    const lPicks = pickDiverseItems(lPool, nListen, stats, preferUnseen);

    const pIds = shuffle([...new Set(rPool.map((q) => q.passageId).filter(Boolean))]);
    const rPicks = [];
    for (const pid of pIds) {
      if (rPicks.length >= nRead) break;
      for (const q of rPool.filter((x) => x.passageId === pid)) {
        if (rPicks.length < nRead) rPicks.push(q);
      }
    }

    const combined = [...shuffle([...sPicks, ...wPicks]), ...lPicks, ...rPicks];
    return combined.slice(0, Math.min(wanted, allQuestions.length));
  }

  if (topic === "reading") {
    const readPool = allQuestions.filter((q) => q.section === "reading" && q.passageId);
    const pIds = shuffle([...new Set(readPool.map((q) => q.passageId))]);
    if (preferUnseen) {
      pIds.sort((a, b) => {
        const uA = readPool.filter((q) => q.passageId === a && !stats[q.id]).length;
        const uB = readPool.filter((q) => q.passageId === b && !stats[q.id]).length;
        return uB - uA;
      });
    }
    const grouped = pIds.flatMap((pid) => readPool.filter((q) => q.passageId === pid));
    return grouped.slice(0, Math.min(wanted, grouped.length));
  }

  if (topic === "listening") {
    const listenPool = allQuestions.filter((q) => q.section === "listening" && q.trackId);
    const tIds = shuffle([...new Set(listenPool.map((q) => q.trackId))]);
    if (preferUnseen) {
      tIds.sort((a, b) => {
        const uA = listenPool.filter((q) => q.trackId === a && !stats[q.id]).length;
        const uB = listenPool.filter((q) => q.trackId === b && !stats[q.id]).length;
        return uB - uA;
      });
    }
    const grouped = tIds.flatMap((tid) => listenPool.filter((q) => q.trackId === tid));
    return grouped.slice(0, Math.min(wanted, grouped.length));
  }

  const pool = allQuestions.filter((q) => q.section === topic);
  return pickDiverseItems(pool, Math.min(wanted, pool.length), stats, preferUnseen);
}

export function sectionLabel(section) {
  if (section === "structure") return "Melengkapi Kalimat";
  if (section === "written") return "Cari Kata Salah";
  if (section === "listening") return "Mendengarkan";
  if (section === "reading") return "Bacaan";
  return "Latihan";
}

export function sectionPromptHint(section) {
  if (section === "structure") return "Pilih kata yang paling pas untuk melengkapi kalimat.";
  if (section === "written") return "Pilih satu kata bergaris bawah yang kurang tepat.";
  if (section === "listening") return "Dengarkan suaranya dulu, lalu pilih jawaban yang sesuai.";
  if (section === "reading") return "Jawab berdasarkan bacaan di sebelah kiri.";
  return "";
}
