import React, { useState } from "react";
import { ArrowRight, Check, Copy, Loader2, Plus, Sparkles, X } from "lucide-react";
import { sectionLabel } from "../lib/quizBuilder.js";
import { HighlightedSentence } from "./GrammarFormulaBox.jsx";
import { renderTutorInline } from "./TutorMarkdown.jsx";

/**
 * Unified, ordered 4-step answer explanation layout inspired directly by the learner's preferred
 * evaluation note style:
 *   1. Verdict & Correct Answer   (`No. 1 — Jawabanmu: [C] | Benar: [D. take] ✗`)
 *   2. Meaning & Key Vocabulary   (`Arti kalimat` + indented `Kosakata penting: word = arti`)
 *   3. Key to Understanding       (question-specific proof/comparison + pattern reason)
 *   4. Casual AI-Style Note       (left-bordered quote block "Catatan untuk ditulis" + 1-click copy)
 */
export default function AnswerExplanationFlow({
  question,
  breakdown,
  questionNumber = null,
  showVerdictHeader = false,
  enriching = false,
  onDeepEnrich,
  isWordSaved,
  onSaveWord,
  onCopyNote,
  copiedNote = false,
  onOpenFormula,
  onAskAiTranslate,
  onOpenTranscript
}) {
  const [localCopied, setLocalCopied] = useState(false);
  if (!question || !breakdown) return null;

  const {
    answerSummary,
    beforeAfter,
    wrongPickNote,
    understandingKey,
    casualAiNote,
    detectedVocab,
    indonesianTranslation
  } = breakdown;

  const isCopied = onCopyNote ? copiedNote : localCopied;

  function handleCopy() {
    if (onCopyNote) {
      onCopyNote();
      return;
    }
    const cleanText = String(casualAiNote || "")
      .replace(/`/g, "")
      .replace(/\*\*/g, "")
      .trim();
    if (!cleanText) return;
    navigator.clipboard?.writeText(cleanText).catch(() => {});
    setLocalCopied(true);
    setTimeout(() => setLocalCopied(false), 1500);
  }

  const hasMeaningOrVocab =
    Boolean(indonesianTranslation) ||
    (detectedVocab && detectedVocab.length > 0) ||
    Boolean(onAskAiTranslate) ||
    Boolean(onDeepEnrich) ||
    enriching;

  const showQuickNote =
    understandingKey?.whyText &&
    understandingKey.whyText.trim() !== String(casualAiNote || "").trim();

  return (
    <div className="space-y-4 text-[14.5px] leading-[1.75] text-[var(--ink)]">
      {/* 1. ORDERED VERDICT HEADER: Your answer -> Correct answer */}
      {showVerdictHeader && answerSummary && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-[var(--border)] pb-3 text-[14.5px] font-medium text-[var(--ink)]">
          {questionNumber != null && (
            <span className="font-display font-bold text-[var(--ink)]">
              No. {questionNumber} —
            </span>
          )}

          {answerSummary.userLetter ? (
            answerSummary.isRight ? (
              <>
                <span>Jawabanmu:</span>
                <code className="rounded-md border border-[var(--ok-border)] bg-[var(--ok-soft)] px-2 py-0.5 font-mono text-[13px] font-semibold text-[var(--ok)]">
                  {answerSummary.correctLetter}. {answerSummary.correctText}
                </code>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ok)]">
                  <Check className="h-4 w-4 stroke-[2.6]" />
                  <span>Benar</span>
                </span>
              </>
            ) : (
              <>
                <span>Jawabanmu:</span>
                <code className="rounded-md border border-[var(--err-border)] bg-[var(--err-soft)] px-2 py-0.5 font-mono text-[13px] font-semibold text-[var(--err)]">
                  {answerSummary.userLetter}
                </code>
                <span className="text-[var(--ink-faint)]">|</span>
                <span>Benar:</span>
                <code className="rounded-md border border-[var(--ok-border)] bg-[var(--ok-soft)] px-2 py-0.5 font-mono text-[13px] font-semibold text-[var(--ok)]">
                  {answerSummary.correctLetter}. {answerSummary.correctText}
                </code>
                <X className="h-4 w-4 stroke-[2.6] text-[var(--err)]" aria-label="Salah" />
              </>
            )
          ) : (
            <>
              <span>Jawaban benar:</span>
              <code className="rounded-md border border-[var(--ok-border)] bg-[var(--ok-soft)] px-2 py-0.5 font-mono text-[13px] font-semibold text-[var(--ok)]">
                {answerSummary.correctLetter}. {answerSummary.correctText}
              </code>
            </>
          )}
        </div>
      )}

      {/* ORDERED BULLET LIST FLOW (matches user's exact preferred note hierarchy) */}
      <div className="space-y-3.5">
        {/* 2. ARTI KALIMAT & KOSAKATA PENTING */}
        {hasMeaningOrVocab && (
          <div className="space-y-2.5">
            {indonesianTranslation ? (
              <div className="flex items-start gap-2.5">
                <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ink)]" />
                <p className="m-0">
                  <strong className="font-semibold text-[var(--ink)]">Arti kalimat:</strong>{" "}
                  <em className="italic text-[var(--ink-muted)]">&ldquo;{indonesianTranslation}&rdquo;</em>
                </p>
              </div>
            ) : enriching ? (
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--brand)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                <span>Sedang membedah khusus soal ini (arti, kosakata &amp; jebakan opsi)...</span>
              </div>
            ) : (
              (onDeepEnrich || onAskAiTranslate) && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ink)]" />
                  <strong className="font-semibold text-[var(--ink)]">Arti &amp; bedahan lengkap:</strong>
                  <button
                    type="button"
                    onClick={onDeepEnrich || onAskAiTranslate}
                    className="no-print inline-flex items-center gap-1 rounded-lg border border-[var(--brand-border)] bg-[var(--brand-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand)] hover:opacity-90 cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{onDeepEnrich ? "Bedah khusus soal ini (disimpan permanen)" : "Terjemahkan pakai Tutor AI"}</span>
                  </button>
                </div>
              )
            )}

            {detectedVocab && detectedVocab.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ink)]" />
                  <strong className="font-semibold text-[var(--ink)]">Kosakata penting:</strong>
                </div>
                <ul className="m-0 space-y-1.5 pl-6 list-none">
                  {detectedVocab.map((v, idx) => {
                    const saved = isWordSaved ? isWordSaved(v.word) : false;
                    return (
                      <li
                        key={idx}
                        className="flex flex-wrap items-center gap-1.5 text-[14px] leading-relaxed"
                      >
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full border border-[var(--ink-muted)]" />
                        <code className="rounded-md border border-[var(--border)] bg-[var(--bg-soft)] px-1.5 py-0.5 font-mono text-[12.5px] font-medium text-[var(--err)]">
                          {v.word}
                        </code>
                        <span className="text-[var(--ink-muted)]">= {v.meaning}</span>
                        {onSaveWord && (
                          <button
                            type="button"
                            disabled={saved}
                            onClick={() =>
                              onSaveWord(v.word, v.meaning, sectionLabel(question.section))
                            }
                            title={saved ? "Sudah di Buku Kosakata" : "Simpan ke Buku Kosakata"}
                            className={`no-print ml-0.5 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold transition-colors ${
                              saved
                                ? "bg-[var(--ok-soft)] text-[var(--ok)] cursor-default"
                                : "text-[var(--brand)] hover:bg-[var(--brand-soft)] cursor-pointer"
                            }`}
                          >
                            {saved ? (
                              <>
                                <Check className="h-3 w-3" />
                                <span>Tersimpan</span>
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3" />
                                <span>Simpan</span>
                              </>
                            )}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* 3. KUNCI MEMAHAMI TIPE SOAL INI */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ink)]" />
            <strong className="font-semibold text-[var(--ink)]">
              Kunci memahami tipe soal ini:
            </strong>
            {understandingKey?.shortLabel && (
              <span className="rounded-md bg-[var(--bg-soft)] px-2 py-0.5 text-[12px] font-semibold text-[var(--ink-muted)]">
                {understandingKey.shortLabel}
              </span>
            )}
          </div>

          <div className="space-y-2.5 pl-4">
            {/* Concrete Before -> After on THIS exact question (Structure & Written) */}
            {beforeAfter?.rightLine && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/55 p-3 space-y-1.5 text-[14px] leading-[1.65]">
                <div className="flex items-start gap-2">
                  <span className="mt-1 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[var(--ok-soft)] text-[var(--ok)]">
                    <Check className="h-3 w-3" />
                  </span>
                  <p className="m-0 text-[var(--ink)]">
                    <HighlightedSentence text={beforeAfter.rightLine} tone="ok" />
                  </p>
                </div>
                {beforeAfter.wrongLine && (
                  <div className="flex items-start gap-2">
                    <span className="mt-1 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[var(--err-soft)] text-[var(--err)]">
                      <X className="h-3 w-3" />
                    </span>
                    <p className="m-0 text-[var(--ink-muted)]">
                      <HighlightedSentence text={beforeAfter.wrongLine} tone="err" />
                    </p>
                  </div>
                )}
              </div>
            )}

            {wrongPickNote && (
              <p className="m-0 text-[14px] text-[var(--ink-muted)]">
                {renderTutorInline(wrongPickNote)}
              </p>
            )}

            {showQuickNote && (
              <p className="m-0 text-[14.5px] leading-[1.75] text-[var(--ink)]">
                {renderTutorInline(understandingKey.whyText)}
              </p>
            )}

            {(onOpenFormula || onOpenTranscript) && (
              <div className="no-print flex flex-wrap items-center gap-4 pt-0.5 text-xs">
                {onOpenFormula && (
                  <button
                    type="button"
                    onClick={onOpenFormula}
                    className="inline-flex items-center gap-1 font-semibold text-[var(--brand)] hover:underline cursor-pointer"
                  >
                    <span>Lihat detail rumus ({understandingKey?.typeLabel})</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
                {onOpenTranscript && (
                  <button
                    type="button"
                    onClick={onOpenTranscript}
                    className="inline-flex items-center gap-1 font-semibold text-[var(--ink-muted)] hover:text-[var(--brand)] cursor-pointer"
                  >
                    <span>Baca teks rekaman audio</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 4. CATATAN UNTUK DITULIS (Gaya santai ala Tutor AI — left-bordered blockquote!) */}
        {casualAiNote && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ink)]" />
                <strong className="font-semibold text-[var(--ink)]">
                  Catatan untuk ditulis:
                </strong>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="no-print inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11.5px] font-semibold text-[var(--brand)] hover:bg-[var(--brand-soft)] cursor-pointer"
              >
                {isCopied ? (
                  <>
                    <Check className="h-3 w-3" />
                    <span>{onCopyNote ? "Tersalin ke catatan" : "Tersalin"}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>{onCopyNote ? "Salin ke catatan" : "Salin"}</span>
                  </>
                )}
              </button>
            </div>

            <blockquote className="m-0 ml-3.5 border-l-[3px] border-[var(--border-strong)] bg-[var(--bg-soft)]/50 py-2.5 pr-4 pl-4 rounded-r-xl text-[14.5px] leading-[1.8] text-[var(--ink)]">
              {renderTutorInline(casualAiNote)}
            </blockquote>
          </div>
        )}
      </div>
    </div>
  );
}
