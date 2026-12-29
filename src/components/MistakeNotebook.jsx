import React, { useState } from "react";
import {
  BookOpenText,
  ChevronDown,
  ChevronUp,
  Printer,
  RotateCcw,
  Sparkles
} from "lucide-react";
import { sectionLabel } from "../lib/quizBuilder.js";
import { buildQuestionBreakdown } from "../lib/questionBreakdown.js";
import { requestQuestionExplanation } from "../lib/api.js";
import RichText from "./RichText.jsx";
import GrammarFormulaBox from "./GrammarFormulaBox.jsx";
import AiTutorBox from "./AiTutorBox.jsx";
import AnswerExplanationFlow from "./AnswerExplanationFlow.jsx";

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
  const [aiAutoPrompts, setAiAutoPrompts] = useState({});
  const [copiedId, setCopiedId] = useState(null);
  const [deepExplains, setDeepExplains] = useState({});
  const [enrichingIds, setEnrichingIds] = useState({});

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

  function handleCopyPoints(q, points) {
    const joined = points.map((p) => `- ${p}`).join("\n");
    const existing = String(personalNotes[q.id] || "").trim();
    const nextVal = existing ? `${existing}\n${joined}` : joined;
    onSavePersonalNote(q.id, nextVal);
    setCopiedId(q.id);
    setTimeout(() => setCopiedId((cur) => (cur === q.id ? null : cur)), 1600);
  }

  function handleAskAiTranslate(q) {
    setOpenAiCards((p) => ({ ...p, [q.id]: true }));
    setAiAutoPrompts((p) => ({
      ...p,
      [q.id]: `Bedah soal ini dengan urutan: jawaban benar (${q.answer}), arti kalimat & kosakata penting, kunci memahami tipe soalnya, lalu catatan santai untuk ditulis di buku.`
    }));
  }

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
            const enrichedQ =
              !q.aiExplain && deepExplains[q.id] ? { ...q, aiExplain: deepExplains[q.id] } : q;
            const breakdown = buildQuestionBreakdown(enrichedQ, { passage, track, globalDictMap });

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

                <div className="border-t border-[var(--border)] pt-3.5">
                  <AnswerExplanationFlow
                    question={enrichedQ}
                    breakdown={breakdown}
                    showVerdictHeader
                    enriching={Boolean(enrichingIds[q.id])}
                    onDeepEnrich={!breakdown.isDeepAi ? () => enrichSingleQuestion(q.id) : undefined}
                    isWordSaved={isWordSaved}
                    onSaveWord={onSaveWord}
                    onCopyNote={() => handleCopyPoints(q, breakdown.notebookPoints)}
                    copiedNote={copiedId === q.id}
                    onAskAiTranslate={() => handleAskAiTranslate(q)}
                  />
                </div>

                <div className="mt-4">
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
                          `Bedah soal ini secara berurutan: jawaban benar (${q.answer}), arti & kosakata, kunci soalnya, dan catatan santai untuk buku`,
                          "Apa 2 poin paling penting yang harus saya catat di buku dari soal ini?"
                        ]}
                        autoPrompt={aiAutoPrompts[q.id] || null}
                        onConsumedAutoPrompt={() =>
                          setAiAutoPrompts((p) => ({ ...p, [q.id]: null }))
                        }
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
