import React from "react";
import { Printer, RotateCcw } from "lucide-react";
import { sectionLabel } from "../lib/quizBuilder.js";
import RichText from "./RichText.jsx";
import GrammarFormulaBox from "./GrammarFormulaBox.jsx";

export default function MistakeNotebook({
  questions,
  globalDictMap,
  questionStats,
  personalNotes,
  onSavePersonalNote,
  isWordSaved,
  onSaveWord,
  onRetryWrong
}) {
  const items = questions.filter((q) => {
    const st = questionStats[q.id];
    const hasNote = Boolean((personalNotes[q.id] || "").trim());
    return (st && st.lastCorrect === false) || hasNote;
  });

  const wrongCount = questions.filter((q) => questionStats[q.id]?.lastCorrect === false).length;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display m-0 text-3xl font-extrabold tracking-tight text-[var(--ink)]">Catatan Belajar</h1>
          <p className="mt-1 mb-0 text-sm text-[var(--ink-muted)]">
            Semua soal yang sempat salah dan catatan pribadimu otomatis terkumpul rapi di sini.
          </p>
        </div>

        <div className="no-print flex items-center gap-2">
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak</span>
            </button>
          )}
          {wrongCount > 0 && (
            <button
              type="button"
              onClick={onRetryWrong}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-hover)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Ulangi yang salah ({wrongCount})</span>
            </button>
          )}
        </div>
      </header>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-8 text-center">
          <p className="m-0 text-sm text-[var(--ink-muted)]">
            Belum ada catatan. Mulai latihan dulu — soal yang masih keliru atau kamu beri catatan akan otomatis tersimpan di halaman ini.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((q) => {
            const st = questionStats[q.id];
            const stillWrong = st?.lastCorrect === false;

            return (
              <article
                key={q.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-xs break-inside-avoid"
              >
                <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--ink-muted)]">
                    {sectionLabel(q.section)} · {q.patternTag}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold ${
                      stillWrong
                        ? "bg-[var(--err-soft)] text-[var(--err)]"
                        : "bg-[var(--ok-soft)] text-[var(--ok)]"
                    }`}
                  >
                    {stillWrong ? "Perlu diulang" : "Sudah benar"}
                  </span>
                </div>

                <div className="mb-2.5 text-[16px] font-medium leading-relaxed text-[var(--ink)]">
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

                <div className="mb-3 text-sm font-semibold text-[var(--ok)]">
                  Jawaban benar: {q.answer}. {q.options[q.answer]}
                </div>

                <div className="space-y-2 border-t border-[var(--border)] pt-3 text-[15px] leading-[1.75]">
                  <p className="m-0 text-[var(--ink)]">{q.quickNote}</p>
                  {q.translation && (
                    <p className="m-0 text-[13.5px] text-[var(--ink-muted)]">{q.translation}</p>
                  )}
                </div>

                <div className="mt-3.5">
                  <GrammarFormulaBox question={q} mode="collapsible" defaultExpanded={false} />
                </div>

                <div className="mt-3">
                  <textarea
                    value={personalNotes[q.id] || ""}
                    onChange={(e) => onSavePersonalNote(q.id, e.target.value)}
                    rows={2}
                    placeholder="Catatan pribadimu..."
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
