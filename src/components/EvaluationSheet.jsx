import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpenText,
  ChevronDown,
  ChevronUp,
  Home,
  Printer,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { sectionLabel } from "../lib/quizBuilder.js";
import { buildQuestionBreakdown } from "../lib/questionBreakdown.js";
import { requestQuestionExplanation } from "../lib/api.js";
import RichText from "./RichText.jsx";
import MemeReaction from "./MemeReaction.jsx";
import GrammarFormulaBox from "./GrammarFormulaBox.jsx";
import AiTutorBox from "./AiTutorBox.jsx";
import AnswerExplanationFlow from "./AnswerExplanationFlow.jsx";

function buildAiContext(q, userAns, passage, track) {
  let contextSnippet = "";
  if (passage?.paragraphs?.length) {
    contextSnippet = passage.paragraphs.join(" ").slice(0, 900);
  } else if (track?.lines?.length) {
    contextSnippet = track.lines.map((l) => `${l.speaker}: ${l.text}`).join(" | ").slice(0, 900);
  }
  return {
    section: sectionLabel(q.section),
    patternTag: q.patternTag,
    prompt: q.prompt,
    options: q.options,
    answer: q.answer,
    userAnswer: userAns || null,
    quickNote: q.quickNote,
    contextSnippet
  };
}

export default function EvaluationSheet({
  result,
  tracks = {},
  passages = {},
  globalDictMap,
  authToken = null,
  clientId = "anon",
  targetScore = 400,
  loadingQuiz = false,
  personalNotes,
  onSavePersonalNote,
  isWordSaved,
  onSaveWord,
  onBackToSummary,
  onPlayAgain,
  onNewSession,
  onReviewWrongInTutor
}) {
  const [filter, setFilter] = useState("all");
  const [openPassages, setOpenPassages] = useState({});
  const [openAiCards, setOpenAiCards] = useState({});
  const [aiAutoPrompts, setAiAutoPrompts] = useState({});
  const [copiedId, setCopiedId] = useState(null);
  const [deepExplains, setDeepExplains] = useState({});
  const [enrichingIds, setEnrichingIds] = useState({});

  const { label, questions, answers, correctCount, estScore, focusQuestionId } = result;
  const total = questions.length;
  const pct = Math.round((correctCount / Math.max(1, total)) * 100);

  async function enrichSingleQuestion(qid) {
    if (!qid || enrichingIds[qid] || deepExplains[qid]) return;
    setEnrichingIds((prev) => ({ ...prev, [qid]: true }));
    try {
      const res = await requestQuestionExplanation({ token: authToken, clientId, questionId: qid });
      if (res?.aiExplain) {
        setDeepExplains((prev) => ({ ...prev, [qid]: res.aiExplain }));
      }
    } catch {
      // Non-fatal fallback
    } finally {
      setEnrichingIds((prev) => {
        const next = { ...prev };
        delete next[qid];
        return next;
      });
    }
  }

  // Smoothly auto-enrich up to 5 uncached wrong questions on small sessions (never floods on 140-Q tryout)
  useEffect(() => {
    const uncachedWrong = questions
      .filter((q) => answers[q.id] !== q.answer && !q.aiExplain && !deepExplains[q.id])
      .slice(0, 5);
    if (uncachedWrong.length === 0) return;

    let cancelled = false;
    (async () => {
      for (const q of uncachedWrong) {
        if (cancelled) break;
        await enrichSingleQuestion(q.id);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  useEffect(() => {
    if (!focusQuestionId) return;
    setFilter("all");
    const timer = setTimeout(() => {
      const el = document.getElementById(`eval-q-${focusQuestionId}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
    return () => clearTimeout(timer);
  }, [focusQuestionId]);

  const visibleItems = questions
    .map((q, idx) => ({ q, num: idx + 1, userAns: answers[q.id] || null }))
    .filter((item) => filter === "all" || item.userAns !== item.q.answer);

  function togglePassage(qid) {
    setOpenPassages((prev) => ({ ...prev, [qid]: !prev[qid] }));
  }

  function toggleAi(qid) {
    setOpenAiCards((prev) => ({ ...prev, [qid]: !prev[qid] }));
  }

  function handleCopyPointsToNote(q, points) {
    const joined = points.map((p) => `- ${p}`).join("\n");
    const existing = String(personalNotes[q.id] || "").trim();
    const nextVal = existing ? `${existing}\n${joined}` : joined;
    onSavePersonalNote(q.id, nextVal);
    setCopiedId(q.id);
    setTimeout(() => setCopiedId((cur) => (cur === q.id ? null : cur)), 1600);
  }

  function handleAskAiTranslate(q, userAns, isRight) {
    setOpenAiCards((prev) => ({ ...prev, [q.id]: true }));
    setAiAutoPrompts((prev) => ({
      ...prev,
      [q.id]:
        !isRight && userAns
          ? `Bedah soal ini dengan urutan: jawaban benar (${q.answer}), arti kalimat & kosakata penting, kunci memahami tipe soalnya (kenapa bukan ${userAns}), lalu catatan santai untuk ditulis di buku.`
          : `Berikan arti kalimat & kosakata penting soal ini, kunci memahami tipe soalnya, lalu catatan santai untuk ditulis di buku.`
    }));
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Navigation back to Closing Screen or Home */}
      <div className="no-print mb-4 flex items-center justify-between gap-2 text-xs">
        {onBackToSummary ? (
          <button
            type="button"
            onClick={onBackToSummary}
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-muted)] hover:text-[var(--brand)] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Penutup &amp; Stiker</span>
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={onNewSession}
          className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-faint)] hover:text-[var(--ink)] cursor-pointer"
        >
          <Home className="h-3.5 w-3.5" />
          <span>Beranda</span>
        </button>
      </div>

      {/* Score Summary + Authentic WA Sticker Side-by-Side */}
      <header className="coss-card mb-8 rounded-2xl p-5 sm:p-7">
        <div className="flex flex-col-reverse gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <div className="text-xs font-semibold text-[var(--brand)]">{label}</div>
            <h1 className="font-display mt-1 mb-0 text-4xl font-extrabold tracking-tight text-[var(--ink)]">
              {correctCount} / {total}{" "}
              <span className="text-xl font-bold text-[var(--brand)]">({pct}%)</span>
            </h1>

            {estScore && (
              <p className="mt-2 mb-0 text-sm text-[var(--ink)]">
                Perkiraan skor USEPT:{" "}
                <strong className="font-display text-base text-[var(--brand)]">{estScore}</strong>{" "}
                <span className="text-[var(--ink-muted)]">
                  {estScore >= targetScore
                    ? `(masuk target ${targetScore})`
                    : `(targetmu ${targetScore})`}
                </span>
              </p>
            )}

            <div className="no-print mt-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={loadingQuiz}
                onClick={onPlayAgain || onNewSession}
                className="coss-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{loadingQuiz ? "Menyiapkan..." : "Lanjut Ronde Baru"}</span>
              </button>
              {total - correctCount > 0 && onReviewWrongInTutor && (
                <button
                  type="button"
                  onClick={() => {
                    const wrongQs = questions.filter((q) => answers[q.id] !== q.answer).slice(0, 6);
                    onReviewWrongInTutor({
                      questions: wrongQs,
                      answers,
                      passages,
                      tracks,
                      label: `Bedah ${wrongQs.length} Soal Salah · ${label}`
                    });
                  }}
                  className="coss-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-[var(--brand)] cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Bahas yang Salah di Tutor Chat</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="coss-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Cetak Evaluasi</span>
              </button>
            </div>
          </div>

          <MemeReaction pct={pct} correctCount={correctCount} total={total} />
        </div>

        <div className="no-print mt-6 flex items-center gap-2 border-t border-[var(--border)] pt-4 text-xs">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
              filter === "all"
                ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                : "text-[var(--ink-muted)] hover:bg-[var(--bg-soft)]"
            }`}
          >
            Semua soal ({total})
          </button>
          <button
            type="button"
            onClick={() => setFilter("wrong")}
            className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
              filter === "wrong"
                ? "bg-[var(--err-soft)] text-[var(--err)]"
                : "text-[var(--ink-muted)] hover:bg-[var(--bg-soft)]"
            }`}
          >
            Yang masih salah ({total - correctCount})
          </button>
        </div>
      </header>

      {/* Clean Review Cards */}
      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-[var(--ok-border)] bg-[var(--ok-soft)] p-6 text-center text-sm font-semibold text-[var(--ok)]">
          Semua soal di sesi ini sudah kamu jawab dengan benar!
        </div>
      ) : (
        <div className="space-y-5">
          {visibleItems.map(({ q, num, userAns }) => {
            const isRight = userAns === q.answer;
            const track = q.trackId ? tracks[q.trackId] : null;
            const passage = q.passageId ? passages[q.passageId] : null;
            const isDialogue = track && track.lines.length > 1;
            const passageExpanded = Boolean(openPassages[q.id]);
            const aiOpen = Boolean(openAiCards[q.id]);

            const enrichedQ =
              !q.aiExplain && deepExplains[q.id] ? { ...q, aiExplain: deepExplains[q.id] } : q;
            const breakdown = buildQuestionBreakdown(enrichedQ, {
              userAnswer: userAns,
              passage,
              track,
              globalDictMap
            });

            const aiQuickPrompts = [
              !isRight && userAns
                ? `Jelaskan pelan-pelan kenapa jawabannya ${q.answer}, bukan ${userAns}`
                : `Jelaskan pelan-pelan kenapa jawabannya ${q.answer}`,
              "Apa 2 poin paling penting yang harus saya catat di buku dari soal ini?",
              "Terjemahkan kalimat & pilihan penting soal ini ke bahasa Indonesia"
            ];

            return (
              <article
                key={q.id}
                id={`eval-q-${q.id}`}
                className={`rounded-2xl border bg-[var(--bg-card)] p-5 sm:p-6 shadow-xs break-inside-avoid transition-colors ${
                  focusQuestionId === q.id
                    ? "border-[var(--brand)] ring-2 ring-[var(--brand-soft)]"
                    : "border-[var(--border)]"
                }`}
              >
                {/* Header */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--ink-muted)]">
                    No. {num} · {sectionLabel(q.section)} · {q.patternTag}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      isRight ? "text-[var(--ok)]" : "text-[var(--err)]"
                    }`}
                  >
                    {isRight ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Benar ({q.answer})</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="h-3.5 w-3.5" />
                        <span>
                          Jawabanmu: {userAns || "kosong"} · Benar: {q.answer}
                        </span>
                      </>
                    )}
                  </span>
                </div>

                {/* Question Prompt */}
                <div className="mb-3.5 text-[16px] font-medium leading-relaxed text-[var(--ink)]">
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

                {/* Answer Options (Dynamic 4 or 5 options A-E) */}
                <div className="mb-4 grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2">
                  {["A", "B", "C", "D", "E"]
                    .filter((letter) => q.options?.[letter] !== undefined)
                    .map((letter) => {
                      const correctOpt = letter === q.answer;
                      const wrongPick = letter === userAns && !correctOpt;
                      return (
                        <div
                          key={letter}
                          className={`rounded-xl px-3 py-2 ${
                            correctOpt
                              ? "bg-[var(--ok-soft)] font-semibold text-[var(--ok)]"
                              : wrongPick
                              ? "bg-[var(--err-soft)] text-[var(--err)] line-through"
                              : "bg-[var(--bg-soft)] text-[var(--ink-muted)]"
                          }`}
                        >
                          <span className="mr-1.5 font-bold">{letter}.</span>
                          {q.options[letter]}
                        </div>
                      );
                    })}
                </div>

                {/* READING PASSAGE EVIDENCE + FULL TEXT TOGGLE (fixes "bacaan sebelah kiri"!) */}
                {passage && (
                  <div className="mb-4 rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/65 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                        <BookOpenText className="h-3.5 w-3.5 text-[var(--brand)]" />
                        <span>
                          {breakdown.evidence?.label || "Teks Bacaan"} · {passage.title}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => togglePassage(q.id)}
                        className="no-print inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)] hover:underline cursor-pointer"
                      >
                        <span>
                          {passageExpanded
                            ? "Ringkas bacaan"
                            : `Baca teks lengkap (${passage.paragraphs.length} paragraf)`}
                        </span>
                        {passageExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    {!passageExpanded && breakdown.evidence?.quote && (
                      <p className="font-reading mt-2.5 mb-0 rounded-lg border-l-2 border-[var(--brand)] bg-[var(--bg-card)] px-3 py-2 text-[14px] leading-[1.7] text-[var(--ink)]">
                        <RichText
                          text={breakdown.evidence.quote}
                          glossary={passage.glossary}
                          globalDictMap={globalDictMap}
                          interactive
                          isWordSaved={isWordSaved}
                          onSaveWord={onSaveWord}
                          category="Bacaan"
                        />
                      </p>
                    )}

                    {passageExpanded && (
                      <div className="font-reading mt-3 space-y-3 border-t border-[var(--border)] pt-3 text-[14.5px] leading-[1.75] text-[var(--ink)]">
                        {passage.paragraphs.map((para, pIdx) => {
                          const isProofPara = breakdown.evidence?.paragraphIndex === pIdx;
                          return (
                            <p
                              key={pIdx}
                              className={`m-0 rounded-lg px-3 py-2 ${
                                isProofPara
                                  ? "border-l-2 border-[var(--brand)] bg-[var(--bg-card)]"
                                  : ""
                              }`}
                            >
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
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* LISTENING TRANSCRIPT */}
                {track && (
                  <div className="mb-4 rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/65 p-3.5 text-xs leading-relaxed">
                    <div className="mb-2 font-semibold text-[var(--ink-muted)]">Teks rekaman</div>
                    {isDialogue ? (
                      <div className="space-y-1.5">
                        {track.lines.map((l, i) => (
                          <p key={i} className="m-0 text-[var(--ink)]">
                            <strong className="text-[var(--brand)]">{l.speaker}:</strong> {l.text}
                          </p>
                        ))}
                      </div>
                    ) : (
                      <p className="m-0 text-[var(--ink)]">
                        {track.lines.map((l) => l.text).join(" ")}
                      </p>
                    )}
                  </div>
                )}

                {/* ORDERED 4-STEP EXPLANATION FLOW (Verdict -> Arti & Kosakata -> Kunci Soal -> Catatan Santai) */}
                <div className="border-t border-[var(--border)] pt-4">
                  <AnswerExplanationFlow
                    question={enrichedQ}
                    breakdown={breakdown}
                    questionNumber={num}
                    showVerdictHeader
                    enriching={Boolean(enrichingIds[q.id])}
                    onDeepEnrich={!breakdown.isDeepAi ? () => enrichSingleQuestion(q.id) : undefined}
                    isWordSaved={isWordSaved}
                    onSaveWord={onSaveWord}
                    onCopyNote={() => handleCopyPointsToNote(q, breakdown.notebookPoints)}
                    copiedNote={copiedId === q.id}
                    onAskAiTranslate={() => handleAskAiTranslate(q, userAns, isRight)}
                  />
                </div>

                {/* COLLAPSIBLE GENERAL RULE & GRAMMAR TERMS */}
                <div className="mt-4">
                  <GrammarFormulaBox
                    question={q}
                    userAnswer={userAns}
                    passage={passage}
                    track={track}
                    mode="collapsible"
                    defaultExpanded={false}
                  />
                </div>

                {/* 1-CLICK AI TUTOR INSIDE EVALUATION SHEET */}
                <div className="no-print mt-3 border-t border-[var(--border)] pt-3">
                  <button
                    type="button"
                    onClick={() => toggleAi(q.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand)] hover:underline cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {aiOpen
                        ? "Tutup Tutor AI"
                        : "Masih bingung? Bedah soal ini dengan Tutor AI"}
                    </span>
                  </button>

                  {aiOpen && (
                    <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] p-3.5">
                      <AiTutorBox
                        key={`eval-ai-${q.id}`}
                        authToken={authToken}
                        clientId={clientId}
                        compact
                        questionContext={buildAiContext(q, userAns, passage, track)}
                        quickPrompts={aiQuickPrompts}
                        autoPrompt={aiAutoPrompts[q.id] || null}
                        onConsumedAutoPrompt={() =>
                          setAiAutoPrompts((prev) => ({ ...prev, [q.id]: null }))
                        }
                        placeholder="Tanya bagian mana yang masih bikin bingung..."
                      />
                    </div>
                  )}
                </div>

                {/* PERSONAL NOTE */}
                <div className="mt-3.5">
                  <textarea
                    value={personalNotes[q.id] || ""}
                    onChange={(e) => onSavePersonalNote(q.id, e.target.value)}
                    rows={personalNotes[q.id]?.includes("\n") ? 3 : 1}
                    placeholder="Tulis catatan pribadimu untuk soal ini..."
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:border-[var(--brand)] focus:bg-[var(--bg-card)] focus:outline-none resize-y"
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
