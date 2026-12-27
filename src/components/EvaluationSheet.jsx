import React, { useEffect, useState } from "react";
import { ArrowLeft, Check, Home, Plus, Printer, RotateCcw, CheckCircle2, AlertCircle } from "lucide-react";
import { sectionLabel } from "../lib/quizBuilder.js";
import RichText from "./RichText.jsx";
import MemeReaction from "./MemeReaction.jsx";
import GrammarFormulaBox from "./GrammarFormulaBox.jsx";

export default function EvaluationSheet({
  result,
  tracks,
  globalDictMap,
  targetScore = 400,
  loadingQuiz = false,
  personalNotes,
  onSavePersonalNote,
  isWordSaved,
  onSaveWord,
  onBackToSummary,
  onPlayAgain,
  onNewSession
}) {
  const [filter, setFilter] = useState("all");
  const { label, questions, answers, correctCount, estScore, focusQuestionId } = result;
  const total = questions.length;
  const pct = Math.round((correctCount / Math.max(1, total)) * 100);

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

          {/* WA Typographic Meme Sticker */}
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
        <div className="space-y-4">
          {visibleItems.map(({ q, num, userAns }) => {
            const isRight = userAns === q.answer;
            const track = q.trackId ? tracks[q.trackId] : null;
            const isDialogue = track && track.lines.length > 1;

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

                <div className="mb-3 text-[16px] font-medium leading-relaxed text-[var(--ink)]">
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

                {track && (
                  <div className="mb-4 rounded-xl bg-[var(--bg-soft)] p-3.5 text-xs leading-relaxed">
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
                      <p className="m-0 text-[var(--ink)]">{track.lines.map((l) => l.text).join(" ")}</p>
                    )}
                  </div>
                )}

                <div className="space-y-2 border-t border-[var(--border)] pt-3.5 text-[15px] leading-[1.75]">
                  <p className="m-0 text-[var(--ink)]">{q.quickNote}</p>
                  {q.translation && (
                    <p className="m-0 text-[13.5px] text-[var(--ink-muted)]">{q.translation}</p>
                  )}
                </div>

                <div className="mt-3.5">
                  <GrammarFormulaBox question={q} mode="collapsible" defaultExpanded={false} />
                </div>

                {q.vocab?.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {q.vocab.map((v, i) => {
                      const saved = isWordSaved(v.word);
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => onSaveWord(v.word, v.meaning, sectionLabel(q.section))}
                          disabled={saved}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs cursor-pointer ${
                            saved
                              ? "border-[var(--ok-border)] bg-[var(--ok-soft)] text-[var(--ok)]"
                              : "border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--ink)] hover:border-[var(--brand)]"
                          }`}
                        >
                          <span className="font-semibold">{v.word}</span>
                          <span className="text-[var(--ink-muted)]">= {v.meaning}</span>
                          {saved ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3 text-[var(--brand)]" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="mt-3.5">
                  <textarea
                    value={personalNotes[q.id] || ""}
                    onChange={(e) => onSavePersonalNote(q.id, e.target.value)}
                    rows={1}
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
