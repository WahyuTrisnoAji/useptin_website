import React, { useState } from "react";
import {
  BookOpenText,
  Check,
  ChevronDown,
  ChevronUp,
  NotebookPen,
  Printer,
  RotateCcw,
  Sparkles,
  X
} from "lucide-react";
import { sectionLabel } from "../lib/quizBuilder.js";
import { buildQuestionBreakdown } from "../lib/questionBreakdown.js";
import RichText from "./RichText.jsx";
import GrammarFormulaBox, { HighlightedSentence } from "./GrammarFormulaBox.jsx";
import AiTutorBox from "./AiTutorBox.jsx";

export default function MistakeNotebook({
  questions,
  passages = {},
  tracks = {},
  globalDictMap,
  authToken = null,
  clientId = "anon",
  questionStats,
  personalNotes,
  onSavePersonalNote,
  isWordSaved,
  onSaveWord,
  onRetryWrong
}) {
  const [openPassages, setOpenPassages] = useState({});
  const [openAiCards, setOpenAiCards] = useState({});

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
          <h1 className="font-display m-0 text-3xl font-extrabold tracking-tight text-[var(--ink)]">
            Catatan Belajar
          </h1>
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
        <div className="space-y-5">
          {items.map((q) => {
            const st = questionStats[q.id];
            const stillWrong = st?.lastCorrect === false;
            const passage = q.passageId ? passages[q.passageId] : null;
            const track = q.trackId ? tracks[q.trackId] : null;
            const passageOpen = Boolean(openPassages[q.id]);
            const aiOpen = Boolean(openAiCards[q.id]);
            const breakdown = buildQuestionBreakdown(q, { passage, track, globalDictMap });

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

                {passage && (
                  <div className="mb-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/65 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                        <BookOpenText className="h-3.5 w-3.5 text-[var(--brand)]" />
                        <span>{breakdown.evidence?.label || "Teks Bacaan"} · {passage.title}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setOpenPassages((p) => ({ ...p, [q.id]: !p[q.id] }))}
                        className="no-print inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)] hover:underline cursor-pointer"
                      >
                        <span>{passageOpen ? "Ringkas" : `Baca lengkap (${passage.paragraphs.length} paragraf)`}</span>
                        {passageOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                    {!passageOpen && breakdown.evidence?.quote && (
                      <p className="font-reading mt-2 mb-0 rounded-lg border-l-2 border-[var(--brand)] bg-[var(--bg-card)] px-3 py-2 text-[13.5px] leading-[1.7] text-[var(--ink)]">
                        {breakdown.evidence.quote}
                      </p>
                    )}
                    {passageOpen && (
                      <div className="font-reading mt-2.5 space-y-2.5 border-t border-[var(--border)] pt-2.5 text-[14px] leading-[1.7] text-[var(--ink)]">
                        {passage.paragraphs.map((para, pIdx) => (
                          <p key={pIdx} className="m-0">
                            <span className="mr-1.5 font-sans text-[11px] font-bold text-[var(--ink-faint)]">[P{pIdx + 1}]</span>
                            {para}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {track && (
                  <div className="mb-3.5 rounded-xl bg-[var(--bg-soft)] p-3 text-xs leading-relaxed text-[var(--ink)]">
                    <div className="mb-1.5 font-semibold text-[var(--ink-muted)]">Teks rekaman</div>
                    {track.lines.map((l, i) => (
                      <p key={i} className="m-0">
                        <strong className="text-[var(--brand)]">{l.speaker}:</strong> {l.text}
                      </p>
                    ))}
                  </div>
                )}

                {breakdown.beforeAfter?.rightLine && (
                  <div className="mb-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/55 p-3 space-y-1.5 text-[14px] leading-[1.6]">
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

                <div className="space-y-2 border-t border-[var(--border)] pt-3 text-[15px] leading-[1.75]">
                  <p className="m-0 text-[var(--ink)]">{q.quickNote}</p>
                  {breakdown.indonesianTranslation && (
                    <p className="m-0 text-[13.5px] text-[var(--ink-muted)]">
                      Arti: {breakdown.indonesianTranslation}
                    </p>
                  )}
                </div>

                {breakdown.notebookPoints.length > 0 && (
                  <div className="mt-3.5 rounded-xl border border-[var(--brand-border)] bg-[var(--brand-soft)]/45 p-3">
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

                <div className="mt-3.5">
                  <GrammarFormulaBox
                    question={q}
                    passage={passage}
                    track={track}
                    mode="collapsible"
                    defaultExpanded={false}
                  />
                </div>

                <div className="no-print mt-3 border-t border-[var(--border)] pt-3">
                  <button
                    type="button"
                    onClick={() => setOpenAiCards((p) => ({ ...p, [q.id]: !p[q.id] }))}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand)] hover:underline cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{aiOpen ? "Tutup Tutor AI" : "Bedah soal ini dengan Tutor AI"}</span>
                  </button>
                  {aiOpen && (
                    <div className="mt-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] p-3.5">
                      <AiTutorBox
                        key={`note-ai-${q.id}`}
                        authToken={authToken}
                        clientId={clientId}
                        compact
                        questionContext={{
                          section: sectionLabel(q.section),
                          patternTag: q.patternTag,
                          prompt: q.prompt,
                          options: q.options,
                          answer: q.answer,
                          quickNote: q.quickNote,
                          contextSnippet: passage?.paragraphs?.join(" ").slice(0, 900) || track?.lines?.map((l) => `${l.speaker}: ${l.text}`).join(" | ").slice(0, 900) || ""
                        }}
                        quickPrompts={[
                          `Jelaskan pelan-pelan kenapa jawabannya ${q.answer}`,
                          "Apa 2 poin paling penting yang harus saya catat di buku dari soal ini?"
                        ]}
                        placeholder="Tanya apa saja soal ini..."
                      />
                    </div>
                  )}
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
