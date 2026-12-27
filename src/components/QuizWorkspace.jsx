import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Plus, X, Clock, CheckCircle2, AlertCircle, NotebookPen } from "lucide-react";
import { sectionLabel, sectionPromptHint } from "../lib/quizBuilder.js";
import { resolveGrammarFormula } from "../lib/grammarFormula.js";
import { buildQuestionBreakdown } from "../lib/questionBreakdown.js";
import { stopSpeaking } from "../lib/speech.js";
import RichText from "./RichText.jsx";
import AudioBar from "./AudioBar.jsx";
import GrammarFormulaBox, { HighlightedSentence } from "./GrammarFormulaBox.jsx";
import AiTutorBox from "./AiTutorBox.jsx";
import { SlidingNumber, TransitionPanel } from "./ui/MotionPrimitives.jsx";

const RIGHT_QUIPS = [
  "Bener.",
  "Aman, lanjut.",
  "Masuk akal, benar.",
  "Tepat.",
  "Cakep, benar."
];

const WRONG_QUIPS = [
  (a) => `Kepleset, yang benar ${a}.`,
  (a) => `Bukan itu, harusnya ${a}.`,
  (a) => `Ketipu dikit, benarnya ${a}.`,
  (a) => `Keliru, jawabannya ${a}.`
];

function streakLabel(n) {
  if (n >= 5) return `${n}x · kasih understand`;
  if (n >= 3) return `${n}x · ayam jago minder`;
  return `${n}x benar`;
}

export default function QuizWorkspace({
  session,
  tracks,
  passages,
  globalDictMap,
  authToken,
  clientId,
  personalNotes,
  onSavePersonalNote,
  isWordSaved,
  onSaveWord,
  onAnswer,
  onChangeIndex,
  onTrackPlayed,
  onFinish,
  onExit
}) {
  const { studyMode, label, questions, answers, index, trackPlays, remainingSec } = session;
  const q = questions[index];
  const total = questions.length;
  const userAns = answers[q.id] || null;
  const isLearn = studyMode === "learn";
  const showFeedback = isLearn && Boolean(userAns);
  const isRight = userAns === q.answer;
  const isReading = q.section === "reading" && q.passageId && passages[q.passageId];
  const isListening = q.section === "listening" && q.trackId && tracks[q.trackId];

  const [confirmExit, setConfirmExit] = useState(false);
  const [fbTab, setFbTab] = useState("core");

  // Calculate current correct streak in Mode Belajar
  let streak = 0;
  if (isLearn) {
    for (let i = index; i >= 0; i--) {
      const item = questions[i];
      const a = answers[item.id];
      if (!a) continue;
      if (a === item.answer) streak++;
      else break;
    }
  }

  useEffect(() => {
    setFbTab("core");
  }, [q.id]);

  useEffect(() => () => stopSpeaking(), []);

  useEffect(() => {
    function onKeyDown(e) {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "textarea" || tag === "input" || tag === "select") return;

      const key = e.key.toLowerCase();
      const map = { a: "A", b: "B", c: "C", d: "D", e: "E", 1: "A", 2: "B", 3: "C", 4: "D", 5: "E" };

      if (map[key] && q.options?.[map[key]] !== undefined) {
        if (!isLearn || !userAns) {
          e.preventDefault();
          onAnswer(q.id, map[key]);
        }
        return;
      }

      if (e.key === "ArrowRight") {
        if (index < total - 1) {
          e.preventDefault();
          onChangeIndex(index + 1);
        }
        return;
      }

      if (e.key === "Enter" && (!isLearn || userAns)) {
        e.preventDefault();
        if (index < total - 1) onChangeIndex(index + 1);
        else onFinish();
        return;
      }

      if (e.key === "ArrowLeft" && index > 0) {
        e.preventDefault();
        onChangeIndex(index - 1);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [q.id, isLearn, userAns, index, total, onAnswer, onChangeIndex, onFinish]);

  const passage = isReading ? passages[q.passageId] : null;
  const track = isListening ? tracks[q.trackId] : null;
  const answeredCount = Object.keys(answers).length;

  function renderFeedbackCard() {
    if (!showFeedback) return null;
    const isDialogue = track && track.lines.length > 1;
    const formulaInfo = resolveGrammarFormula(q);
    const breakdown = buildQuestionBreakdown(q, {
      userAnswer: userAns,
      passage,
      track,
      globalDictMap
    });
    const hasDetailsTab = Boolean(
      breakdown.indonesianTranslation || track || breakdown.detectedVocab.length > 0
    );
    const hasNote = Boolean((personalNotes[q.id] || "").trim());

    const tabs = [
      { id: "core", label: "Inti" },
      { id: "formula", label: "Rumus" },
      ...(hasDetailsTab
        ? [{ id: "details", label: track ? "Rekaman & Kata" : "Arti & Kata" }]
        : []),
      { id: "ai", label: "Tanya AI" },
      { id: "note", label: "Catatan", dot: hasNote }
    ];

    const aiQuestionContext = {
      section: sectionLabel(q.section),
      patternTag: q.patternTag,
      prompt: q.prompt,
      options: q.options,
      answer: q.answer,
      userAnswer: userAns,
      quickNote: q.quickNote,
      contextSnippet: passage
        ? passage.paragraphs.join(" ").slice(0, 850)
        : track
        ? track.lines.map((l) => `${l.speaker}: ${l.text}`).join(" | ").slice(0, 850)
        : ""
    };

    const aiQuickPrompts = isRight
      ? [
          "Kenapa pilihan lainnya salah?",
          "Apa poin penting yang layak dicatat di buku?",
          "Terjemahkan kalimat & kata penting soal ini"
        ]
      : [
          `Kenapa bukan pilihan ${userAns}?`,
          "Apa 2 poin paling penting yang harus saya catat di buku?",
          "Jelasin pakai bahasa yang lebih sederhana"
        ];

    return (
      <div
        key={`fb-${q.id}`}
        className={`coss-card rounded-2xl p-6 sm:p-7 ${
          isRight ? "animate-pop" : "animate-wiggle"
        }`}
      >
        {/* Clean, Scannable Verdict Header */}
        <div className="mb-4">
          <div
            className={`flex items-center gap-2 font-display text-[17px] font-bold ${
              isRight ? "text-[var(--ok)]" : "text-[var(--err)]"
            }`}
          >
            {isRight ? (
              <CheckCircle2 className="h-5 w-5 shrink-0" />
            ) : (
              <AlertCircle className="h-5 w-5 shrink-0" />
            )}
            <span>
              {isRight
                ? RIGHT_QUIPS[index % RIGHT_QUIPS.length]
                : WRONG_QUIPS[index % WRONG_QUIPS.length](q.answer)}
            </span>
          </div>

          {!isRight && userAns && (
            <p className="mt-1.5 mb-0 text-[14px] leading-relaxed text-[var(--ink-muted)]">
              Kamu pilih{" "}
              <span className="font-semibold text-[var(--err)]">
                {userAns} ({q.options[userAns]})
              </span>{" "}
              · seharusnya{" "}
              <span className="font-semibold text-[var(--ok)]">
                {q.answer} ({q.options[q.answer]})
              </span>
              .
            </p>
          )}
        </div>

        {/* Clean Minimal Tab Bar with Motion Primitives gliding underline */}
        <div
          className="flex flex-wrap items-center gap-1 border-b border-[var(--border)]"
          role="tablist"
        >
          {tabs.map((t) => {
            const active = fbTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFbTab(t.id)}
                className={`relative inline-flex items-center gap-1.5 px-3 py-2.5 text-[13.5px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "text-[var(--brand)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                <span>{t.label}</span>
                {t.dot && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand)]" aria-hidden="true" />
                )}
                {active && (
                  <motion.span
                    layoutId={`fb-tab-underline-${q.id}`}
                    transition={{ type: "spring", stiffness: 460, damping: 34 }}
                    className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[var(--brand)]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Spacious Tab Content with TransitionPanel micro-blur morph */}
        <div className="pt-5">
          <TransitionPanel activeKey={`${q.id}-${fbTab}`}>
          {fbTab === "core" && (
            <div className="space-y-4">
              {/* Direct Before -> After comparison of THIS exact question */}
              {breakdown.beforeAfter?.rightLine && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/55 p-3.5 space-y-1.5 text-[14.5px] leading-[1.65]">
                  <div className="flex items-start gap-2">
                    <span className="mt-1 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[var(--ok-soft)] text-[var(--ok)]">
                      <Check className="h-3 w-3" />
                    </span>
                    <p className="m-0 text-[var(--ink)]">
                      <HighlightedSentence text={breakdown.beforeAfter.rightLine} tone="ok" />
                    </p>
                  </div>
                  {breakdown.beforeAfter.wrongLine && (
                    <div className="flex items-start gap-2">
                      <span className="mt-1 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[var(--err-soft)] text-[var(--err)]">
                        <X className="h-3 w-3" />
                      </span>
                      <p className="m-0 text-[var(--ink-muted)]">
                        <HighlightedSentence text={breakdown.beforeAfter.wrongLine} tone="err" />
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Main explanation: generous 15.5px comfortable prose */}
              <p className="m-0 text-[15.5px] leading-[1.8] text-[var(--ink)]">
                {q.quickNote}
              </p>

              {/* Ready-to-write notebook takeaway */}
              {breakdown.notebookPoints.length > 0 && (
                <div className="rounded-xl border border-[var(--brand-border)] bg-[var(--brand-soft)]/45 p-3.5">
                  <div className="mb-1 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand)]">
                    <NotebookPen className="h-3.5 w-3.5" />
                    <span>Poin untuk dicatat di buku</span>
                  </div>
                  <ul className="m-0 list-disc space-y-1 pl-4 text-[13.5px] leading-relaxed text-[var(--ink)]">
                    {breakdown.notebookPoints.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 1-Line Formula Curiosity Strip — invites 1-click dive into "Rumus" tab */}
              {formulaInfo && (
                <button
                  type="button"
                  onClick={() => setFbTab("formula")}
                  className="group flex w-full flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border)] pt-4 text-left cursor-pointer"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-[var(--ink-faint)]">Aturan umum:</span>
                    <span className="rounded-md bg-[var(--bg-soft)] px-2.5 py-0.5 text-[13px] font-semibold text-[var(--ink)]">
                      {formulaInfo.title}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)] group-hover:underline">
                    <span>Bedah rumus</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              )}

              {/* Quick jump to Listening transcript when applicable */}
              {track && (
                <button
                  type="button"
                  onClick={() => setFbTab("details")}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--brand)] cursor-pointer"
                >
                  <span>Baca teks rekaman audio</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {fbTab === "formula" && (
            <div>
              <GrammarFormulaBox
                key={`formula-${q.id}`}
                question={q}
                userAnswer={userAns}
                passage={passage}
                track={track}
                mode="inline"
              />
            </div>
          )}

          {fbTab === "details" && (
            <div className="space-y-5">
              {breakdown.indonesianTranslation && (
                <div>
                  <div className="mb-1 text-xs font-medium text-[var(--ink-faint)]">
                    Terjemahan
                  </div>
                  <p className="m-0 text-[15px] leading-[1.75] text-[var(--ink)]">
                    {breakdown.indonesianTranslation}
                  </p>
                </div>
              )}

              {track && (
                <div className={breakdown.indonesianTranslation ? "border-t border-[var(--border)] pt-4" : ""}>
                  <div className="mb-2.5 text-xs font-medium text-[var(--ink-faint)]">
                    Teks rekaman
                  </div>
                  {isDialogue ? (
                    <div className="space-y-2">
                      {track.lines.map((l, i) => {
                        const isSecond = /woman|student/i.test(l.speaker);
                        return (
                          <div key={i} className={`flex ${isSecond ? "justify-end" : "justify-start"}`}>
                            <div
                              className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed ${
                                isSecond
                                  ? "bg-[var(--brand-soft)] text-[var(--ink)] rounded-br-sm"
                                  : "bg-[var(--bg-soft)] text-[var(--ink)] rounded-bl-sm"
                              }`}
                            >
                              <strong className="block text-[11px] font-semibold text-[var(--ink-muted)]">
                                {l.speaker}
                              </strong>
                              {l.text}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="m-0 text-[14.5px] leading-[1.75] text-[var(--ink)]">
                      {track.lines.map((l) => l.text).join(" ")}
                    </p>
                  )}
                </div>
              )}

              {breakdown.detectedVocab.length > 0 && (
                <div className={breakdown.indonesianTranslation || track ? "border-t border-[var(--border)] pt-4" : ""}>
                  <div className="mb-2.5 text-xs font-medium text-[var(--ink-faint)]">
                    Kosakata penting (klik untuk simpan)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {breakdown.detectedVocab.map((v, idx) => {
                      const saved = isWordSaved(v.word);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onSaveWord(v.word, v.meaning, sectionLabel(q.section))}
                          disabled={saved}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] transition-colors cursor-pointer ${
                            saved
                              ? "border-[var(--ok-border)] bg-[var(--ok-soft)] text-[var(--ok)]"
                              : "border-[var(--border)] bg-[var(--bg-soft)] text-[var(--ink)] hover:border-[var(--brand)]"
                          }`}
                        >
                          <span className="font-semibold">{v.word}</span>
                          <span className="text-[var(--ink-muted)]">= {v.meaning}</span>
                          {saved ? (
                            <Check className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Plus className="h-3.5 w-3.5 shrink-0 text-[var(--brand)]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {fbTab === "ai" && (
            <div>
              <AiTutorBox
                key={`ai-${q.id}`}
                authToken={authToken}
                clientId={clientId}
                questionContext={aiQuestionContext}
                quickPrompts={aiQuickPrompts}
                placeholder="Tanya kenapa jawabannya ini..."
                compact
              />
            </div>
          )}

          {fbTab === "note" && (
            <div>
              <label
                htmlFor={`note-inline-${q.id}`}
                className="mb-2 block text-xs font-medium text-[var(--ink-faint)]"
              >
                Catatan pribadimu untuk soal ini (tersimpan otomatis)
              </label>
              <textarea
                id={`note-inline-${q.id}`}
                value={personalNotes[q.id] || ""}
                onChange={(e) => onSavePersonalNote(q.id, e.target.value)}
                rows={3}
                placeholder="Tulis pengingat singkat pakai bahasamu sendiri..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] px-3.5 py-2.5 text-[14.5px] leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:border-[var(--brand)] focus:bg-[var(--bg-card)] focus:outline-none resize-y"
              />
            </div>
          )}
          </TransitionPanel>
        </div>
      </div>
    );
  }

  function renderQuestionCard() {
    return (
      <div>
        {track && (
          <AudioBar
            track={track}
            allowTranscript={isLearn}
            playCount={trackPlays[track.id] || 0}
            onPlayed={onTrackPlayed}
          />
        )}

        <div
          key={`qcard-${q.id}`}
          className="coss-card animate-fade-up rounded-2xl p-6 sm:p-7"
        >
          <div className="mb-3 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--brand)]">{sectionLabel(q.section)}</span>
            <span className="text-[var(--ink-faint)]">{sectionPromptHint(q.section)}</span>
          </div>

          <div className="mb-6 text-[17px] sm:text-[18px] leading-[1.7] font-medium text-[var(--ink)]">
            <RichText
              text={q.prompt}
              isWritten={q.section === "written"}
              glossary={q.vocab}
              globalDictMap={globalDictMap}
              interactive={isLearn}
              isWordSaved={isWordSaved}
              onSaveWord={onSaveWord}
              category={sectionLabel(q.section)}
            />
          </div>

          <div className="space-y-2.5">
            {["A", "B", "C", "D", "E"]
              .filter((letter) => q.options?.[letter] !== undefined)
              .map((letter) => {
              const isSelected = userAns === letter;
              const isCorrectOpt = q.answer === letter;

              let rowStyle =
                "border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--ink)] hover:border-[var(--brand)] hover:bg-[var(--brand-soft)]/50";
              let circleStyle = "bg-[var(--bg-card)] border-[var(--border)] text-[var(--ink-muted)]";

              if (showFeedback) {
                if (isCorrectOpt) {
                  rowStyle = "border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ink)]";
                  circleStyle = "bg-[var(--ok)] border-[var(--ok)] text-white";
                } else if (isSelected && !isCorrectOpt) {
                  rowStyle = "border-[var(--err)] bg-[var(--err-soft)] text-[var(--ink)]";
                  circleStyle = "bg-[var(--err)] border-[var(--err)] text-white";
                } else {
                  rowStyle = "border-[var(--border)] opacity-50";
                }
              } else if (isSelected) {
                rowStyle = "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--ink)]";
                circleStyle = "bg-[var(--brand)] border-[var(--brand)] text-white";
              }

              return (
                <button
                  key={letter}
                  type="button"
                  disabled={showFeedback}
                  onClick={() => onAnswer(q.id, letter)}
                  className={`flex w-full items-start gap-3.5 rounded-xl border px-4 py-3.5 text-left text-[15px] leading-snug transition-all ${
                    showFeedback ? "cursor-default" : "cursor-pointer active:scale-[0.985]"
                  } ${rowStyle}`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${circleStyle}`}
                  >
                    {letter}
                  </span>
                  <span className="flex-1 pt-0.5">{q.options[letter]}</span>
                  {showFeedback && isCorrectOpt && (
                    <Check className="mt-1 h-4.5 w-4.5 shrink-0 text-[var(--ok)]" />
                  )}
                  {showFeedback && isSelected && !isCorrectOpt && (
                    <X className="mt-1 h-4.5 w-4.5 shrink-0 text-[var(--err)]" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => onChangeIndex(index - 1)}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--ink-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--ink)] disabled:opacity-35 cursor-pointer disabled:cursor-default"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Sebelumnya</span>
            </button>

            {index < total - 1 ? (
              <button
                type="button"
                onClick={() => onChangeIndex(index + 1)}
                className="coss-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer"
              >
                <span>Soal Berikutnya</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onFinish}
                className="coss-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer"
              >
                <span>{isLearn ? "Tutup Sesi & Lihat Hasil" : "Selesai & Lihat Hasil"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)]">
      {/* Clean Distraction-Free Top Bar */}
      <div className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--bg-card)]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 text-sm">
            {!confirmExit ? (
              <button
                type="button"
                onClick={() => setConfirmExit(true)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[var(--ink-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--ink)] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="font-medium">Kembali</span>
              </button>
            ) : (
              <span className="flex flex-wrap items-center gap-2 text-xs">
                {answeredCount > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={onFinish}
                      className="rounded-lg bg-[var(--brand)] px-2.5 py-1 font-semibold text-white hover:bg-[var(--brand-hover)] cursor-pointer"
                    >
                      Lihat hasil ({answeredCount}/{total})
                    </button>
                    <button
                      type="button"
                      onClick={onExit}
                      className="font-semibold text-[var(--err)] underline cursor-pointer"
                    >
                      Keluar tanpa simpan
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-[var(--ink-muted)]">Akhiri latihan?</span>
                    <button
                      type="button"
                      onClick={onExit}
                      className="font-semibold text-[var(--err)] underline cursor-pointer"
                    >
                      Ya, keluar
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmExit(false)}
                  className="text-[var(--ink-muted)] underline cursor-pointer"
                >
                  Batal
                </button>
              </span>
            )}
            <span className="hidden text-xs text-[var(--ink-faint)] sm:inline">· {label}</span>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {isLearn && streak >= 3 && (
              <span className="animate-pop hidden sm:inline-flex items-center rounded-md border border-[#dddddd] bg-[#f6f6f6] px-2.5 py-0.5 text-[11px] font-normal text-[#141414] [font-family:Arial,Helvetica,sans-serif]">
                {streakLabel(streak)}
              </span>
            )}

            <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-[var(--ink)]">
              <span>Soal</span>
              <SlidingNumber value={index + 1} />
              <span className="text-[var(--ink-faint)]">/ {total}</span>
            </span>

            {remainingSec !== null && (
              <span
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums ${
                  remainingSec <= 300
                    ? "border-[var(--err-border)] bg-[var(--err-soft)] text-[var(--err)]"
                    : "border-[var(--border)] bg-[var(--bg-soft)] text-[var(--ink)]"
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                <span className="inline-flex items-baseline">
                  {remainingSec >= 3600 && (
                    <>
                      <SlidingNumber value={Math.floor(Math.max(0, remainingSec) / 3600)} />
                      <span>:</span>
                    </>
                  )}
                  <SlidingNumber
                    value={Math.floor((Math.max(0, remainingSec) % 3600) / 60)}
                    padStart
                  />
                  <span>:</span>
                  <SlidingNumber value={Math.max(0, remainingSec) % 60} padStart />
                </span>
              </span>
            )}

            <button
              type="button"
              onClick={onFinish}
              className={`rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
                answeredCount === total
                  ? "coss-btn-primary"
                  : "coss-btn-secondary"
              }`}
            >
              {answeredCount === total ? `Tutup Sesi (${answeredCount}/${total})` : `Selesai (${answeredCount}/${total})`}
            </button>
          </div>
        </div>

        {/* Spring progress bar */}
        <div className="h-0.5 w-full bg-[var(--bg-soft)]">
          <motion.div
            className="h-full bg-[var(--brand)]"
            animate={{ width: `${((index + 1) / total) * 100}%` }}
            transition={{ type: "spring", stiffness: 240, damping: 28 }}
          />
        </div>
      </div>

      {/* Subtle Question Number Bar — compact 3-section navigator for full 140-question Tryout */}
      {total > 1 && total <= 25 && (
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-1.5 px-4 pt-4 sm:px-6">
          {questions.map((item, i) => {
            const ans = answers[item.id];
            const isCur = i === index;
            let pill = "bg-[var(--bg-card)] border border-[var(--border)] text-[var(--ink-muted)] hover:border-[var(--brand)]";
            if (isCur) {
              pill = "bg-[var(--brand)] text-white border border-[var(--brand)] font-bold";
            } else if (ans && isLearn) {
              pill =
                ans === item.answer
                  ? "bg-[var(--ok-soft)] border border-[var(--ok-border)] text-[var(--ok)] font-semibold"
                  : "bg-[var(--err-soft)] border border-[var(--err-border)] text-[var(--err)] font-semibold";
            } else if (ans) {
              pill = "bg-[var(--brand-soft)] border border-[var(--brand-border)] text-[var(--brand)] font-semibold";
            }
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeIndex(i)}
                className={`h-8 min-w-8 rounded-lg px-2 text-xs tabular-nums transition-colors cursor-pointer ${pill}`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      )}

      {total > 25 && (() => {
        const groups = [
          { id: "listening", label: "Listening", secs: ["listening"] },
          { id: "structure", label: "Structure", secs: ["structure", "written"] },
          { id: "reading", label: "Reading", secs: ["reading"] }
        ]
          .map((g) => {
            const items = questions
              .map((item, idx) => ({ item, idx }))
              .filter(({ item }) => g.secs.includes(item.section));
            const answered = items.filter(({ item }) => Boolean(answers[item.id])).length;
            return { ...g, items, answered };
          })
          .filter((g) => g.items.length > 0);

        const activeGroup =
          groups.find((g) => g.secs.includes(q.section)) || groups[0];

        return (
          <div className="mx-auto w-full max-w-6xl px-4 pt-3.5 sm:px-6">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3.5 py-2.5">
              {groups.length > 1 && (
                <div className="mb-2.5 flex flex-wrap items-center gap-1.5 border-b border-[var(--border)] pb-2">
                  {groups.map((g) => {
                    const isActive = g.id === activeGroup.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => onChangeIndex(g.items[0].idx)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                          isActive
                            ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                            : "bg-[var(--bg-soft)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                        }`}
                      >
                        <span>{g.label}</span>
                        <span
                          className={`tabular-nums ${
                            isActive ? "opacity-80" : "text-[var(--ink-faint)]"
                          }`}
                        >
                          {g.answered}/{g.items.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex max-h-[76px] flex-wrap items-center gap-1 overflow-y-auto pr-1">
                {activeGroup.items.map(({ item, idx }) => {
                  const ans = answers[item.id];
                  const isCur = idx === index;
                  let pill = "bg-[var(--bg-canvas)] border border-[var(--border)] text-[var(--ink-muted)] hover:border-[var(--brand)]";
                  if (isCur) {
                    pill = "bg-[var(--brand)] text-white border border-[var(--brand)] font-bold";
                  } else if (ans && isLearn) {
                    pill =
                      ans === item.answer
                        ? "bg-[var(--ok-soft)] border border-[var(--ok-border)] text-[var(--ok)] font-semibold"
                        : "bg-[var(--err-soft)] border border-[var(--err-border)] text-[var(--err)] font-semibold";
                  } else if (ans) {
                    pill = "bg-[var(--brand-soft)] border border-[var(--brand-border)] text-[var(--brand)] font-semibold";
                  }
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChangeIndex(idx)}
                      className={`h-7 min-w-8 rounded-md px-1.5 text-[11px] tabular-nums transition-colors cursor-pointer ${pill}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Main Stage */}
      <div className="flex-1">
        {isReading ? (
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:items-start">
            <article className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-6 shadow-xs lg:sticky lg:top-20 lg:max-h-[calc(100vh-6.5rem)] lg:overflow-y-auto">
              <div className="mb-1 flex items-center justify-between gap-2 text-xs text-[var(--ink-faint)]">
                <span className="font-semibold text-[var(--brand)]">{passage.topic}</span>
                {isLearn && <span>Klik kata bergaris titik untuk lihat arti</span>}
              </div>
              <h2 className="mt-1 mb-4 text-xl font-bold tracking-tight text-[var(--ink)]">
                {passage.title}
              </h2>
              <div className="font-reading space-y-4 text-[16px] leading-[1.85] text-[var(--ink)]">
                {passage.paragraphs.map((para, pIdx) => (
                  <p key={pIdx} className="m-0">
                    <RichText
                      text={para}
                      glossary={passage.glossary}
                      globalDictMap={globalDictMap}
                      interactive={isLearn}
                      isWordSaved={isWordSaved}
                      onSaveWord={onSaveWord}
                      category="Bacaan"
                    />
                  </p>
                ))}
              </div>
            </article>

            <div className="space-y-4">
              {renderQuestionCard()}
              {renderFeedbackCard()}
            </div>
          </div>
        ) : showFeedback ? (
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
            <div>{renderQuestionCard()}</div>
            <div>{renderFeedbackCard()}</div>
          </div>
        ) : (
          <div className="mx-auto max-w-2xl px-4 py-7 sm:px-6">{renderQuestionCard()}</div>
        )}
      </div>
    </div>
  );
}
