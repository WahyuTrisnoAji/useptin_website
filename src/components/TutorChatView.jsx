import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  BookOpenText,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Loader2,
  NotebookPen,
  RotateCcw,
  Send,
  Sparkles,
  X
} from "lucide-react";
import {
  fetchAiStatus,
  fetchQuizBundle,
  requestAiRoundEvaluation,
  sendAiTutorMessage
} from "../lib/api.js";
import { sectionLabel } from "../lib/quizBuilder.js";
import { buildQuestionBreakdown } from "../lib/questionBreakdown.js";
import { stopSpeaking } from "../lib/speech.js";
import RichText from "./RichText.jsx";
import AudioBar from "./AudioBar.jsx";

const TOPIC_LABELS = {
  mixed: "Campuran",
  structure: "Structure",
  written: "Cari Kata Salah",
  reading: "Reading",
  listening: "Listening",
  wrong: "Ulangi yang Salah"
};

const QUICK_TOPICS = [
  { topic: "mixed", count: 5, label: "5 soal Campuran" },
  { topic: "structure", count: 5, label: "5 soal Structure" },
  { topic: "written", count: 5, label: "5 soal Cari Kata Salah" },
  { topic: "reading", count: 5, label: "5 soal Reading" },
  { topic: "listening", count: 5, label: "5 soal Listening" }
];

const LEVELS = [
  { id: "all", label: "Semua" },
  { id: "standard", label: "400+" },
  { id: "hard", label: "500+" }
];

/**
 * Parses quick chat-style answer strings like:
 *   "a, c, b, d, a"
 *   "1.a 2.c 3.b 4.d 5.a"
 *   "acbdd"
 *   "1. a\n2. b\n3. c"
 * Returns an answer map { [questionId]: "A".."E" } or null if message is normal conversation.
 */
export function parseTypedAnswers(rawText, questions) {
  if (!Array.isArray(questions) || questions.length === 0) return null;
  const text = String(rawText || "").trim();
  if (!text || text.length > 140) return null;

  // Compact letters only, e.g. "acbda" matching exact count
  const compact = text.replace(/[\s,.\-;/]+/g, "");
  if (compact.length === questions.length && /^[a-eA-E]+$/.test(compact)) {
    const out = {};
    for (let i = 0; i < questions.length; i++) {
      const letter = compact[i].toUpperCase();
      if (questions[i].options?.[letter] !== undefined) out[questions[i].id] = letter;
    }
    return Object.keys(out).length > 0 ? out : null;
  }

  // Numbered pattern: "1.a 2.b 3.c" or "1 a, 2 b"
  const numberedMatches = [...text.matchAll(/(?:^|[\s,;])(\d{1,2})\s*[.):=\-]?\s*([a-eA-E])(?=$|[\s,;])/g)];
  if (numberedMatches.length >= 2) {
    const out = {};
    for (const m of numberedMatches) {
      const idx = Number(m[1]) - 1;
      const letter = m[2].toUpperCase();
      if (idx >= 0 && idx < questions.length && questions[idx].options?.[letter] !== undefined) {
        out[questions[idx].id] = letter;
      }
    }
    if (Object.keys(out).length >= 2) return out;
  }

  // Delimited single letters: "a, b, c, d, a" or "a b c d a"
  const tokens = text
    .split(/[\s,;\n]+/)
    .map((t) => t.replace(/^\d+[.):\-]\s*/, "").replace(/[.,;]$/, "").trim())
    .filter(Boolean);

  if (tokens.length >= 2 && tokens.length <= questions.length && tokens.every((t) => /^[a-eA-E]$/.test(t))) {
    const out = {};
    for (let i = 0; i < tokens.length; i++) {
      const letter = tokens[i].toUpperCase();
      if (questions[i].options?.[letter] !== undefined) out[questions[i].id] = letter;
    }
    return Object.keys(out).length >= 2 ? out : null;
  }

  return null;
}

/**
 * Detects natural Indonesian requests for a new quiz round inside chat,
 * e.g. "buatkan 5 soal structure", "kasih reading susah", "lanjut", "lagi dong".
 */
export function detectQuizRequest(rawText, { lastTopic = "mixed", lastCount = 5, currentDiff = "all" } = {}) {
  const text = String(rawText || "").trim();
  const low = text.toLowerCase();
  if (!low || low.length > 90) return null;

  // Don't hijack genuine explanations/questions like "kenapa nomor 2 salah?"
  if (/^(kenapa|mengapa|apa |bagaimana|jelas|arti |terjemah|bedanya|nomor \d|no\.?\s*\d)/i.test(low)) {
    return null;
  }

  const wantsContinue = /^(lanjut|lanjutkan|lagi|soal lagi|ronde baru|ronde berikutnya|next|gas|coba lagi|mulai lagi)\b/.test(low);
  const wantsMake = /\b(buat|buatkan|bikinin|bikin|kasih|beri|berikan|minta|mau latihan|latihan|mulai|coba|ulangi)\b/.test(low) &&
    /\b(soal|ronde|structure|struktur|written|cari kata|error|reading|bacaan|listening|dengar|audio|campuran|mix|salah|grammar)\b/.test(low);

  if (!wantsContinue && !wantsMake) return null;

  let topic = lastTopic;
  if (/\b(salah|keliru|ulangi)\b/.test(low)) topic = "wrong";
  else if (/\b(reading|bacaan|teks)\b/.test(low)) topic = "reading";
  else if (/\b(listening|dengar|audio)\b/.test(low)) topic = "listening";
  else if (/\b(written|cari kata|error|kata salah)\b/.test(low)) topic = "written";
  else if (/\b(structure|struktur|grammar|kalimat)\b/.test(low)) topic = "structure";
  else if (/\b(campur|campuran|mix|acak)\b/.test(low)) topic = "mixed";

  const mNum = low.match(/\b([1-9]|10)\b/);
  const count = mNum ? Math.max(1, Math.min(10, Number(mNum[1]))) : lastCount;

  let difficulty = currentDiff;
  if (/\b(susah|sulit|hard|500|menantang|berat)\b/.test(low)) difficulty = "hard";
  else if (/\b(standar|mudah|dasar|400|pemula)\b/.test(low)) difficulty = "standard";

  return { topic, count, difficulty };
}

function buildRoundContextPayload(questions, answers, passages, tracks) {
  return (questions || []).map((q, idx) => {
    let contextSnippet = "";
    const p = q.passageId ? passages?.[q.passageId] : null;
    const t = q.trackId ? tracks?.[q.trackId] : null;
    if (p?.paragraphs?.length) {
      contextSnippet = p.paragraphs.join(" ").slice(0, 950);
    } else if (t?.lines?.length) {
      contextSnippet = t.lines.map((l) => `${l.speaker}: ${l.text}`).join(" | ").slice(0, 950);
    }
    return {
      number: idx + 1,
      section: sectionLabel(q.section),
      patternTag: q.patternTag,
      prompt: q.prompt,
      options: q.options,
      answer: q.answer,
      userAnswer: answers?.[q.id] || null,
      contextSnippet
    };
  });
}

function buildFallbackEvaluationMarkdown(questions, answers, passages, tracks, globalDictMap) {
  const correctCount = questions.filter((q) => answers[q.id] === q.answer).length;
  const lines = [
    `Skor ronde ini: **${correctCount} dari ${questions.length} benar** *(mode ringkas lokal — Tutor AI sedang sibuk/kuota habis)*.`,
    ""
  ];
  questions.forEach((q, idx) => {
    const uAns = answers[q.id] || null;
    const ok = uAns === q.answer;
    const p = q.passageId ? passages?.[q.passageId] : null;
    const t = q.trackId ? tracks?.[q.trackId] : null;
    const bd = buildQuestionBreakdown(q, { userAnswer: uAns, passage: p, track: t, globalDictMap });

    if (ok) {
      lines.push(`- **No. ${idx + 1}** · Benar (**${q.answer}**) — ${q.quickNote}`);
    } else {
      lines.push(`**No. ${idx + 1}** · Jawabanmu ${uAns || "kosong"}, seharusnya **${q.answer}** (${q.options[q.answer]})`);
      if (bd.wrongPickNote) lines.push(bd.wrongPickNote);
      lines.push(q.quickNote);
      if (bd.notebookPoints[0]) lines.push(`Catat di buku: ${bd.notebookPoints[0]}`);
      lines.push("");
    }
  });
  return lines.join("\n");
}

function renderInlineBold(str) {
  return String(str || "")
    .split(/(\*\*.*?\*\*|\*[^*\n]+?\*|`[^`\n]+`)/g)
    .map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={i} className="font-semibold text-[var(--ink)]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith("`") && part.endsWith("`")) {
        return (
          <code
            key={i}
            className="rounded bg-[var(--bg-soft)] px-1.5 py-0.5 text-[13px] font-medium text-[var(--ink)]"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
        return (
          <em key={i} className="italic text-[var(--ink-muted)]">
            {part.slice(1, -1)}
          </em>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
}

function ChatMarkdown({ text }) {
  const [copiedLine, setCopiedLine] = useState(null);
  const lines = String(text || "").split(/\r?\n/);

  function copyNotebookLine(rawLine, key) {
    const clean = rawLine
      .replace(/^[-•*]\s+/, "")
      .replace(/\*\*/g, "")
      .replace(/^Catat di buku:\s*/i, "")
      .trim();
    navigator.clipboard?.writeText(clean).catch(() => {});
    setCopiedLine(key);
    setTimeout(() => setCopiedLine((c) => (c === key ? null : c)), 1400);
  }

  return (
    <div className="space-y-2 text-[14.5px] leading-[1.75] text-[var(--ink)]">
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return <div key={idx} className="h-1" />;
        if (/^---+$/.test(line)) {
          return <hr key={idx} className="my-2 border-[var(--border)]" />;
        }

        // Highlight "Catat di buku:" callout lines so user can spot & copy immediately!
        if (/^(?:[-•*]\s+)?(?:\*\*)?Catat di buku(?:\*\*)?\s*:/i.test(line)) {
          const cleanDisplay = line.replace(/^[-•*]\s+/, "");
          return (
            <div
              key={idx}
              className="flex items-start justify-between gap-2 rounded-xl border border-[var(--brand-border)] bg-[var(--brand-soft)]/50 px-3 py-2 text-[13.5px] leading-relaxed"
            >
              <div className="flex items-start gap-2">
                <NotebookPen className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--brand)]" />
                <span>{renderInlineBold(cleanDisplay)}</span>
              </div>
              <button
                type="button"
                onClick={() => copyNotebookLine(line, idx)}
                title="Salin poin catatan ini"
                className="shrink-0 rounded-md p-1 text-[var(--brand)] hover:bg-[var(--bg-card)] cursor-pointer"
              >
                {copiedLine === idx ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          );
        }

        if (/^#{1,3}\s+/.test(line)) {
          return (
            <h4 key={idx} className="font-display pt-1 mb-0 text-[15px] font-bold text-[var(--ink)]">
              {renderInlineBold(line.replace(/^#{1,3}\s+/, ""))}
            </h4>
          );
        }

        if (/^[-•*]\s+/.test(line)) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand)]" />
              <span>{renderInlineBold(line.replace(/^[-•*]\s+/, ""))}</span>
            </div>
          );
        }

        return (
          <p key={idx} className="m-0">
            {renderInlineBold(line)}
          </p>
        );
      })}
    </div>
  );
}

function RoundMessageCard({
  msg,
  globalDictMap,
  isWordSaved,
  onSaveWord,
  onSelectAnswer,
  onSubmitRound,
  submitting
}) {
  const { questions, passages = {}, tracks = {}, answers = {}, submitted, label } = msg;
  const [collapsedPassages, setCollapsedPassages] = useState({});
  const [playCounts, setPlayCounts] = useState({});

  const answeredCount = questions.filter((q) => Boolean(answers[q.id])).length;
  const correctCount = submitted
    ? questions.filter((q) => answers[q.id] === q.answer).length
    : 0;

  // Track which passages have already been rendered above their first question in this round
  const renderedPassageIds = new Set();

  return (
    <div className="coss-card rounded-2xl p-4 sm:p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand)]">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <span className="font-display text-sm font-bold text-[var(--ink)]">{label}</span>
          <span className="text-xs text-[var(--ink-faint)]">· {questions.length} soal</span>
        </div>
        {submitted ? (
          <span className="rounded-lg bg-[var(--brand-soft)] px-2.5 py-1 text-xs font-bold tabular-nums text-[var(--brand)]">
            Skor {correctCount}/{questions.length}
          </span>
        ) : (
          <span className="text-xs font-medium tabular-nums text-[var(--ink-muted)]">
            Terjawab {answeredCount}/{questions.length}
          </span>
        )}
      </div>

      <div className="space-y-6">
        {questions.map((q, idx) => {
          const uAns = answers[q.id] || null;
          const passage = q.passageId ? passages[q.passageId] : null;
          const track = q.trackId ? tracks[q.trackId] : null;
          const showPassageHere = Boolean(passage && !renderedPassageIds.has(passage.id));
          if (showPassageHere) renderedPassageIds.add(passage.id);
          const isPassageCollapsed = Boolean(collapsedPassages[passage?.id]);

          return (
            <div key={q.id} className="space-y-3">
              {/* Embedded Reading Passage above its questions */}
              {showPassageHere && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/65 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                      <BookOpenText className="h-3.5 w-3.5 text-[var(--brand)]" />
                      <span>{passage.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedPassages((p) => ({ ...p, [passage.id]: !p[passage.id] }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)] hover:underline cursor-pointer"
                    >
                      <span>{isPassageCollapsed ? "Buka bacaan" : "Lipat bacaan"}</span>
                      {isPassageCollapsed ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronUp className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  {!isPassageCollapsed && (
                    <div className="font-reading mt-3 space-y-2.5 border-t border-[var(--border)] pt-3 text-[14.5px] leading-[1.8] text-[var(--ink)]">
                      {passage.paragraphs.map((para, pIdx) => (
                        <p key={pIdx} className="m-0">
                          <span className="mr-1.5 font-sans text-[11px] font-bold text-[var(--ink-faint)]">
                            [P{pIdx + 1}]
                          </span>
                          <RichText
                            text={para}
                            glossary={passage.glossary}
                            globalDictMap={globalDictMap}
                            interactive
                            isWordSaved={isWordSaved}
                            onSaveWord={onSaveWord}
                            category="Bacaan"
                          />
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Embedded Listening Audio Player */}
              {track && (
                <AudioBar
                  track={track}
                  allowTranscript={submitted}
                  playCount={playCounts[track.id] || 0}
                  onPlayed={() =>
                    setPlayCounts((p) => ({ ...p, [track.id]: (p[track.id] || 0) + 1 }))
                  }
                />
              )}

              {/* Question Number + Prompt */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-[11.5px] text-[var(--ink-faint)]">
                  <span className="font-semibold">
                    No. {idx + 1} · {sectionLabel(q.section)}
                  </span>
                  {submitted && (
                    <span
                      className={`font-semibold ${
                        uAns === q.answer ? "text-[var(--ok)]" : "text-[var(--err)]"
                      }`}
                    >
                      {uAns === q.answer
                        ? `Benar (${q.answer})`
                        : `Kamu: ${uAns || "-"} · Benar: ${q.answer}`}
                    </span>
                  )}
                </div>

                <div className="text-[15.5px] font-medium leading-relaxed text-[var(--ink)]">
                  <RichText
                    text={q.prompt}
                    isWritten={q.section === "written"}
                    glossary={q.vocab}
                    globalDictMap={globalDictMap}
                    interactive
                    isWordSaved={isWordSaved}
                    onSaveWord={onSaveWord}
                    category={sectionLabel(q.section)}
                  />
                </div>
              </div>

              {/* Options Grid (4 or 5 options A-E) */}
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {["A", "B", "C", "D", "E"]
                  .filter((letter) => q.options?.[letter] !== undefined)
                  .map((letter) => {
                    const isPicked = uAns === letter;
                    const isCorrectOpt = q.answer === letter;
                    let cls =
                      "border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--ink)] hover:border-[var(--brand)] hover:bg-[var(--brand-soft)]/45";
                    if (submitted) {
                      if (isCorrectOpt) {
                        cls = "border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)] font-semibold";
                      } else if (isPicked && !isCorrectOpt) {
                        cls = "border-[var(--err)] bg-[var(--err-soft)] text-[var(--err)] line-through";
                      } else {
                        cls = "border-[var(--border)] bg-[var(--bg-soft)]/60 text-[var(--ink-faint)]";
                      }
                    } else if (isPicked) {
                      cls = "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)] font-semibold";
                    }

                    return (
                      <button
                        key={letter}
                        type="button"
                        disabled={submitted}
                        onClick={() => onSelectAnswer(msg.id, q.id, letter)}
                        className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-left text-[13.5px] leading-snug transition-colors ${
                          submitted ? "cursor-default" : "cursor-pointer"
                        } ${cls}`}
                      >
                        <span className="font-bold shrink-0">{letter}.</span>
                        <span className="flex-1">{q.options[letter]}</span>
                        {submitted && isCorrectOpt && <Check className="mt-0.5 h-4 w-4 shrink-0" />}
                        {submitted && isPicked && !isCorrectOpt && <X className="mt-0.5 h-4 w-4 shrink-0" />}
                      </button>
                    );
                  })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Submit Bar (only while round is active) */}
      {!submitted && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
          <span className="text-xs text-[var(--ink-faint)]">
            Klik opsi di atas atau ketik langsung <code className="rounded bg-[var(--bg-soft)] px-1 py-0.5">a, b, c, d, a</code> di kotak chat.
          </span>
          <button
            type="button"
            disabled={submitting || answeredCount === 0}
            onClick={() => onSubmitRound(msg.id)}
            className="coss-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold disabled:opacity-45 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>
              {submitting
                ? "Tutor sedang mengevaluasi..."
                : `Kirim & Bahas Bareng AI (${answeredCount}/${questions.length})`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

export default function TutorChatView({
  isActive = true,
  meta,
  authToken,
  clientId,
  questionStats,
  wrongIds,
  globalDictMap,
  isWordSaved,
  onSaveWord,
  onRecordRoundResult,
  seedReviewBundle = null,
  onConsumedSeedReview
}) {
  const [difficulty, setDifficulty] = useState("all");
  const [aiStatus, setAiStatus] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      kind: "assistant",
      text:
        "Halo! Di sini kamu bisa belajar persis seperti ngobrol di chat AI — tapi pakai **2.964 soal asli USEPT** (lengkap dengan bacaan & audio Listening), dan semua progresmu tetap tersimpan.\n\nPilih topik cepat di bawah atau langsung ketik permintaanmu (misalnya **`5 soal structure`** atau **`5 soal reading susah`**)."
    }
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastConfig, setLastConfig] = useState({ topic: "mixed", count: 5 });
  const endRef = useRef(null);

  useEffect(() => () => stopSpeaking(), []);

  useEffect(() => {
    let alive = true;
    fetchAiStatus({ token: authToken, clientId }).then((s) => {
      if (alive) setAiStatus(s);
    });
    return () => {
      alive = false;
    };
  }, [authToken, clientId]);

  useEffect(() => {
    if (!isActive || messages.length <= 1) return;
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy, isActive]);

  // Active unsubmitted round (if any) + latest round (for AI follow-up context)
  const activeRound = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].kind === "round" && !messages[i].submitted) return messages[i];
    }
    return null;
  }, [messages]);

  const latestRound = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].kind === "round") return messages[i];
    }
    return null;
  }, [messages]);

  // Support 1-click "Bahas yang Salah di Tutor Chat" from EvaluationSheet!
  useEffect(() => {
    if (!seedReviewBundle || !seedReviewBundle.questions?.length) return;
    const { questions, answers, passages, tracks, label } = seedReviewBundle;
    onConsumedSeedReview?.();

    const roundId = `round_seed_${Date.now()}`;
    const roundMsg = {
      id: roundId,
      kind: "round",
      label: label || "Bedah Soal Salah",
      questions,
      passages: passages || {},
      tracks: tracks || {},
      answers: answers || {},
      submitted: true
    };
    setMessages((prev) => [
      ...prev,
      { id: `u_seed_${Date.now()}`, kind: "user", text: `Tolong bahas ${questions.length} soal yang salah dari sesi sebelumnya dong.` },
      roundMsg
    ]);
    runEvaluationForRound(roundMsg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedReviewBundle]);

  async function startNewRound({ topic = "mixed", count = 5, diffOverride = null, userEchoText = null }) {
    if (busy) return;
    const useDiff = diffOverride || difficulty;
    const roundLabel = `Ronde ${TOPIC_LABELS[topic] || "Latihan"}${
      useDiff === "hard" ? " · 500+" : useDiff === "standard" ? " · 400+" : ""
    }`;

    if (userEchoText) {
      setMessages((prev) => [...prev, { id: `u_${Date.now()}`, kind: "user", text: userEchoText }]);
    }

    setBusy(true);
    try {
      const excludeIds = Object.keys(questionStats || {});
      const bundle = await fetchQuizBundle({
        topic,
        count,
        difficulty: useDiff,
        excludeIds,
        includeIds: topic === "wrong" ? wrongIds : [],
        stats: questionStats || {}
      });

      if (!bundle.questions || bundle.questions.length === 0) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_empty_${Date.now()}`,
            kind: "assistant",
            text:
              topic === "wrong"
                ? "Semua soal salahmu sudah beres! Pilih topik lain di bawah untuk lanjut latihan soal baru."
                : "Soal untuk pilihan itu tidak ditemukan. Coba pilih topik lain ya."
          }
        ]);
        return;
      }

      setLastConfig({ topic: topic === "wrong" ? "mixed" : topic, count: bundle.questions.length });
      setMessages((prev) => [
        ...prev,
        {
          id: `round_${Date.now()}`,
          kind: "round",
          label: roundLabel,
          questions: bundle.questions,
          passages: bundle.passages || {},
          tracks: bundle.tracks || {},
          answers: {},
          submitted: false
        }
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a_err_${Date.now()}`,
          kind: "assistant",
          text: "Gagal mengambil soal dari server. Coba klik lagi sebentar ya."
        }
      ]);
    } finally {
      setBusy(false);
    }
  }

  function handleSelectAnswer(roundId, qid, letter) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === roundId && !m.submitted
          ? { ...m, answers: { ...m.answers, [qid]: letter } }
          : m
      )
    );
  }

  async function runEvaluationForRound(roundMsg) {
    setBusy(true);
    const itemsPayload = buildRoundContextPayload(
      roundMsg.questions,
      roundMsg.answers,
      roundMsg.passages,
      roundMsg.tracks
    );

    try {
      const res = await requestAiRoundEvaluation({
        token: authToken,
        clientId,
        items: itemsPayload,
        label: roundMsg.label
      });
      if (res.quota) {
        setAiStatus((prev) => ({ ...(prev || {}), configured: true, quota: res.quota }));
      }
      setMessages((prev) => [
        ...prev,
        { id: `eval_${Date.now()}`, kind: "assistant", text: res.reply, afterEval: true }
      ]);
    } catch (err) {
      const fallbackText = buildFallbackEvaluationMarkdown(
        roundMsg.questions,
        roundMsg.answers,
        roundMsg.passages,
        roundMsg.tracks,
        globalDictMap
      );
      const errNote = err?.message ? `\n\n*(Info Tutor AI: ${err.message})*` : "";
      if (err?.quota) {
        setAiStatus((prev) => ({ ...(prev || {}), quota: err.quota }));
      }
      setMessages((prev) => [
        ...prev,
        { id: `eval_fb_${Date.now()}`, kind: "assistant", text: fallbackText + errNote, afterEval: true }
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitRound(roundId, overrideAnswers = null) {
    const target = messages.find((m) => m.id === roundId);
    if (!target || target.submitted || busy) return;

    const finalAnswers = overrideAnswers ? { ...target.answers, ...overrideAnswers } : target.answers;
    const finalizedRound = { ...target, answers: finalAnswers, submitted: true };

    setMessages((prev) => prev.map((m) => (m.id === roundId ? finalizedRound : m)));

    // Record real stats & history into user profile + Turso sync!
    onRecordRoundResult?.({
      questions: finalizedRound.questions,
      answers: finalAnswers,
      label: `Tutor Chat · ${finalizedRound.label}`
    });

    await runEvaluationForRound(finalizedRound);
  }

  async function handleSendText(rawText) {
    const text = String(rawText || "").trim();
    if (!text || busy) return;
    setInput("");

    // 1. Check if user typed answers for the currently active round (e.g. "a, c, b, d, a")
    if (activeRound) {
      const parsed = parseTypedAnswers(text, activeRound.questions);
      if (parsed) {
        const pretty = activeRound.questions
          .map((q, i) => `${i + 1}.${parsed[q.id] || "-"}`)
          .join("  ");
        setMessages((prev) => [
          ...prev,
          { id: `u_ans_${Date.now()}`, kind: "user", text: `Jawaban saya: ${pretty}` }
        ]);
        await handleSubmitRound(activeRound.id, parsed);
        return;
      }
    }

    // 2. Check if user asked for a new round of questions (e.g. "buatkan 5 soal structure" / "lanjut")
    const req = detectQuizRequest(text, {
      lastTopic: lastConfig.topic,
      lastCount: lastConfig.count,
      currentDiff: difficulty
    });
    if (req) {
      if (req.difficulty !== difficulty) setDifficulty(req.difficulty);
      await startNewRound({
        topic: req.topic,
        count: req.count,
        diffOverride: req.difficulty,
        userEchoText: text
      });
      return;
    }

    // 3. Normal conversational follow-up with full active/latest round context!
    const history = messages
      .filter((m) => m.kind === "user" || (m.kind === "assistant" && m.id !== "welcome"))
      .slice(-8)
      .map((m) => ({
        role: m.kind === "user" ? "user" : "model",
        text: m.text
      }));

    const roundContext = latestRound
      ? buildRoundContextPayload(
          latestRound.questions,
          latestRound.answers,
          latestRound.passages,
          latestRound.tracks
        )
      : null;

    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, kind: "user", text }]);
    setBusy(true);
    try {
      const res = await sendAiTutorMessage({
        token: authToken,
        clientId,
        message: text,
        history,
        roundContext
      });
      if (res.quota) {
        setAiStatus((prev) => ({ ...(prev || {}), configured: true, quota: res.quota }));
      }
      setMessages((prev) => [...prev, { id: `a_${Date.now()}`, kind: "assistant", text: res.reply }]);
    } catch (err) {
      if (err?.quota) {
        setAiStatus((prev) => ({ ...(prev || {}), quota: err.quota }));
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a_err_${Date.now()}`,
          kind: "assistant",
          text: err?.message || "Maaf, Tutor AI sedang tidak bisa dihubungi. Coba ulangi sebentar ya."
        }
      ]);
    } finally {
      setBusy(false);
    }
  }

  function handleResetChat() {
    stopSpeaking();
    setMessages([
      {
        id: "welcome",
        kind: "assistant",
        text:
          "Obrolan baru siap! Pilih topik 5 soal di bawah atau ketik langsung permintaanmu (mis. **`5 soal structure`** atau **`5 soal reading`**)."
      }
    ]);
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col px-4 py-5 sm:px-6">
      {/* Compact Top Control Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand)]">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <div className="font-display text-sm font-bold text-[var(--ink)] leading-tight">
              Tutor Chat
            </div>
            <div className="text-[11px] text-[var(--ink-faint)]">
              {(meta?.totalQuestions || 2964).toLocaleString("id-ID")} soal asli · dibahas langsung oleh AI
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-soft)] p-0.5 text-[11px]">
            {LEVELS.map((lv) => (
              <button
                key={lv.id}
                type="button"
                onClick={() => setDifficulty(lv.id)}
                className={`rounded-md px-2 py-1 font-semibold transition-colors cursor-pointer ${
                  difficulty === lv.id
                    ? "bg-[var(--bg-card)] text-[var(--ink)] shadow-2xs"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {lv.label}
              </button>
            ))}
          </div>

          {aiStatus?.quota && (
            <span className="hidden rounded-md bg-[var(--bg-soft)] px-2 py-1 text-[11px] font-medium tabular-nums text-[var(--ink-muted)] sm:inline">
              AI {aiStatus.quota.remaining}/{aiStatus.quota.limit}
            </span>
          )}

          {messages.length > 1 && (
            <button
              type="button"
              disabled={busy}
              onClick={handleResetChat}
              className="coss-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
              title="Mulai obrolan baru"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Baru</span>
            </button>
          )}
        </div>
      </div>

      {/* Chat Thread */}
      <div className="space-y-4 pb-6">
        {messages.map((msg) => {
          if (msg.kind === "round") {
            return (
              <RoundMessageCard
                key={msg.id}
                msg={msg}
                globalDictMap={globalDictMap}
                isWordSaved={isWordSaved}
                onSaveWord={onSaveWord}
                onSelectAnswer={handleSelectAnswer}
                onSubmitRound={handleSubmitRound}
                submitting={busy && !msg.submitted}
              />
            );
          }

          if (msg.kind === "user") {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[var(--ink)] px-4 py-2.5 text-[14.5px] leading-relaxed text-[var(--bg-canvas)]">
                  {msg.text}
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex justify-start">
              <div className="w-full max-w-[96%] rounded-2xl rounded-bl-sm border border-[var(--border)] bg-[var(--bg-card)] px-4 py-3.5 sm:px-5 sm:py-4 shadow-2xs">
                <ChatMarkdown text={msg.text} />

                {/* 1-click starter chips on welcome message */}
                {msg.id === "welcome" && (
                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-3.5">
                    {QUICK_TOPICS.map((t) => (
                      <button
                        key={t.topic}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          startNewRound({
                            topic: t.topic,
                            count: t.count,
                            userEchoText: `Buatkan ${t.label.toLowerCase()}`
                          })
                        }
                        className="coss-btn-secondary rounded-xl px-3 py-1.5 text-xs font-semibold hover:border-[var(--brand)] hover:text-[var(--brand)] disabled:opacity-50 cursor-pointer"
                      >
                        {t.label}
                      </button>
                    ))}
                    {wrongIds?.length > 0 && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          startNewRound({
                            topic: "wrong",
                            count: Math.min(5, wrongIds.length),
                            userEchoText: "Ulangi 5 soal yang pernah salah"
                          })
                        }
                        className="coss-btn-secondary rounded-xl px-3 py-1.5 text-xs font-semibold text-[var(--err)] hover:border-[var(--err)] disabled:opacity-50 cursor-pointer"
                      >
                        Ulangi yang salah ({wrongIds.length})
                      </button>
                    )}
                  </div>
                )}

                {/* 1-click follow-up chips right below an AI evaluation */}
                {msg.afterEval && (
                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        startNewRound({
                          topic: lastConfig.topic,
                          count: lastConfig.count,
                          userEchoText: `Lanjut ${lastConfig.count} soal ${TOPIC_LABELS[lastConfig.topic] || "baru"} lagi`
                        })
                      }
                      className="coss-btn-primary rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      Lanjut {lastConfig.count} soal lagi
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleSendText("Ringkas 3 poin paling penting dari ronde tadi yang wajib saya catat di buku")
                      }
                      className="coss-btn-secondary rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      Ringkas catatan buku
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        startNewRound({
                          topic: lastConfig.topic === "reading" ? "structure" : "reading",
                          count: 5,
                          userEchoText:
                            lastConfig.topic === "reading"
                              ? "Ganti ke 5 soal structure"
                              : "Ganti ke 5 soal reading"
                        })
                      }
                      className="coss-btn-secondary rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      Ganti ke {lastConfig.topic === "reading" ? "Structure" : "Reading"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {busy && (
          <div className="flex items-center gap-2 px-1 text-xs text-[var(--ink-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--brand)]" />
            <span>Tutor sedang menyiapkan jawaban...</span>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Sticky Bottom Chat Composer */}
      <div className="sticky bottom-3 z-20 mt-auto">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendText(input);
          }}
          className="coss-card flex items-center gap-2 rounded-2xl p-2 shadow-lg"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={busy}
            maxLength={600}
            placeholder={
              activeRound
                ? 'Ketik jawaban cepat (mis. "a, c, b, d, a") atau tanya Tutor...'
                : 'Ketik "5 soal structure", "lanjut", atau tanya soal yang masih bingung...'
            }
            className="flex-1 bg-transparent px-3 py-2 text-[14.5px] text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Kirim pesan"
            className="coss-btn-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-xl disabled:opacity-45 cursor-pointer"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
          </button>
        </form>
      </div>
    </div>
  );
}
