const SCALE_ANCHORS = {
  listening: [[0, 24], [5, 29], [10, 33], [15, 41], [20, 45], [25, 48], [30, 51], [35, 54], [40, 57], [45, 62], [50, 68]],
  structure: [[0, 20], [5, 26], [10, 33], [15, 40], [20, 44], [25, 49], [30, 54], [35, 60], [40, 68]],
  reading: [[0, 21], [5, 25], [10, 29], [15, 35], [20, 40], [25, 44], [30, 48], [35, 52], [40, 55], [45, 60], [50, 67]]
};

export const SECTION_MAX = {
  listening: 50,
  structure: 40,
  reading: 50
};

export function clampTargetScore(val) {
  const n = Math.round(Number(val) || 400);
  return Math.max(330, Math.min(650, n));
}

export function interpolateScale(raw, anchors) {
  if (raw <= anchors[0][0]) return anchors[0][1];
  const last = anchors[anchors.length - 1];
  if (raw >= last[0]) return last[1];
  for (let i = 0; i < anchors.length - 1; i++) {
    const [x1, y1] = anchors[i];
    const [x2, y2] = anchors[i + 1];
    if (raw >= x1 && raw <= x2) {
      const ratio = (raw - x1) / (x2 - x1);
      return Math.round(y1 + ratio * (y2 - y1));
    }
  }
  return 31;
}

export function calcUseptScore(rawL, rawS, rawR) {
  const sL = interpolateScale(rawL, SCALE_ANCHORS.listening);
  const sS = interpolateScale(rawS, SCALE_ANCHORS.structure);
  const sR = interpolateScale(rawR, SCALE_ANCHORS.reading);
  const total = Math.round(((sL + sS + sR) * 10) / 3);
  return { sL, sS, sR, total };
}

export function minRawForScale(targetScale, section) {
  const anchors = SCALE_ANCHORS[section];
  const maxRaw = SECTION_MAX[section];
  for (let r = 0; r <= maxRaw; r++) {
    if (interpolateScale(r, anchors) >= targetScale) return r;
  }
  return maxRaw;
}

function solveBalancedRaw(targetScore) {
  const neededSum = Math.ceil((targetScore * 3) / 10);
  const baseScale = Math.ceil(neededSum / 3);
  let rawL = minRawForScale(baseScale, "listening");
  let rawS = minRawForScale(baseScale, "structure");
  let rawR = minRawForScale(baseScale, "reading");

  // Fine-tune upward if rounding left total slightly under targetScore
  let guard = 0;
  while (calcUseptScore(rawL, rawS, rawR).total < targetScore && guard < 30) {
    guard++;
    if (rawS < SECTION_MAX.structure) rawS++;
    if (calcUseptScore(rawL, rawS, rawR).total >= targetScore) break;
    if (rawR < SECTION_MAX.reading) rawR++;
    if (calcUseptScore(rawL, rawS, rawR).total >= targetScore) break;
    if (rawL < SECTION_MAX.listening) rawL++;
  }

  return { rawL, rawS, rawR, ...calcUseptScore(rawL, rawS, rawR) };
}

function solveBiasedRaw(targetScore, bias) {
  const neededSum = Math.ceil((targetScore * 3) / 10);
  const avg = neededSum / 3;
  const clampScale = (s, minS, maxS) => Math.max(minS, Math.min(maxS, Math.round(s)));

  let rawL = minRawForScale(clampScale(avg + bias.l, 24, 68), "listening");
  let rawS = minRawForScale(clampScale(avg + bias.s, 20, 68), "structure");
  let rawR = minRawForScale(clampScale(avg + bias.r, 21, 67), "reading");

  let guard = 0;
  while (calcUseptScore(rawL, rawS, rawR).total < targetScore && guard < 40) {
    guard++;
    const order = bias.boostOrder || ["reading", "structure", "listening"];
    for (const sec of order) {
      if (calcUseptScore(rawL, rawS, rawR).total >= targetScore) break;
      if (sec === "listening" && rawL < SECTION_MAX.listening) rawL++;
      if (sec === "structure" && rawS < SECTION_MAX.structure) rawS++;
      if (sec === "reading" && rawR < SECTION_MAX.reading) rawR++;
    }
  }

  return { rawL, rawS, rawR, ...calcUseptScore(rawL, rawS, rawR) };
}

export function computeTargetPlan(rawTarget) {
  const targetScore = clampTargetScore(rawTarget);
  const safeTarget = Math.min(660, targetScore + 30);
  const neededScaleSum = Math.ceil((targetScore * 3) / 10);

  const minimum = solveBalancedRaw(targetScore);
  const safe = solveBalancedRaw(safeTarget);
  const scenarios = [
    {
      id: "balanced",
      label: "Seimbang di semua sesi",
      ...minimum
    },
    {
      id: "reading",
      label: "Andalkan Reading (jika Structure/Listening lebih rendah)",
      ...solveBiasedRaw(targetScore, { l: -3, s: -2, r: 5, boostOrder: ["reading", "structure", "listening"] })
    },
    {
      id: "structure",
      label: "Andalkan Structure (jika Listening terasa cepat)",
      ...solveBiasedRaw(targetScore, { l: -4, s: 4, r: 0, boostOrder: ["structure", "reading", "listening"] })
    }
  ];

  return {
    targetScore,
    safeTarget,
    neededScaleSum,
    minimum,
    safe,
    scenarios
  };
}

export function estimateScoreFromStats(questions, questionStats) {
  const doneIds = Object.keys(questionStats);
  if (doneIds.length === 0) return null;

  const bucketAcc = (sections, fallbackPct) => {
    let attempts = 0;
    let correct = 0;
    for (const q of questions) {
      if (!sections.includes(q.section)) continue;
      const st = questionStats[q.id];
      if (st && st.attempts > 0) {
        attempts += st.attempts;
        correct += st.correct;
      }
    }
    return attempts > 0 ? correct / attempts : fallbackPct;
  };

  const pL = bucketAcc(["listening"], 0.48);
  const pS = bucketAcc(["structure", "written"], 0.45);
  const pR = bucketAcc(["reading"], 0.55);

  return calcUseptScore(Math.round(pL * 50), Math.round(pS * 40), Math.round(pR * 50));
}
