import React, { useState } from "react";
import { Check, ChevronDown, ChevronUp, X } from "lucide-react";
import {
  CORE_EIGHT_TERM_KEYS,
  GRAMMAR_TERMS,
  resolveGrammarFormula
} from "../lib/grammarFormula.js";

/**
 * Renders an example sentence where **highlighted** words get a clean subtle
 * green or red pill so the eye catches the difference in half a second.
 */
function HighlightedExample({ text, tone }) {
  const parts = String(text || "").split(/(\*\*.*?\*\*)/g);
  const pillClass =
    tone === "ok"
      ? "rounded-md bg-[var(--ok-soft)] px-1.5 py-0.5 font-bold text-[var(--ok)]"
      : "rounded-md bg-[var(--err-soft)] px-1.5 py-0.5 font-bold text-[var(--err)] line-through decoration-1";

  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <span key={i} className={pillClass}>
              {part.slice(2, -2)}
            </span>
          );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </>
  );
}

/**
 * Clean, calm, spacious Formula & "Verb dan teman-temannya" view.
 * - Zero cramped 12px monospace walls
 * - Zero nested boxes inside boxes
 * - Visual formula token blocks + click-on-demand term definitions
 *
 * Modes:
 * - mode="inline": rendered directly inside the "Rumus" tab in QuizWorkspace (no outer box!)
 * - mode="collapsible": clean 1-line teaser strip + expandable detail for EvaluationSheet / MistakeNotebook
 */
export default function GrammarFormulaBox({
  question,
  mode = "collapsible",
  defaultExpanded = false
}) {
  const info = resolveGrammarFormula(question);
  const [expanded, setExpanded] = useState(mode === "inline" ? true : defaultExpanded);
  const [activeTermKey, setActiveTermKey] = useState(null);
  const [showAllTerms, setShowAllTerms] = useState(false);

  if (!info) return null;

  const termKeys = info.termKeys || ["subject", "verb", "noun"];
  const activeTerm = activeTermKey ? GRAMMAR_TERMS[activeTermKey] : null;

  function toggleTerm(key) {
    setShowAllTerms(false);
    setActiveTermKey((cur) => (cur === key ? null : key));
  }

  function renderFormulaBody() {
    return (
      <div className="space-y-5">
        {/* Title */}
        <div>
          <h3 className="font-display m-0 text-[17px] font-bold tracking-tight text-[var(--ink)]">
            {info.title}
          </h3>
          <p className="mt-1.5 mb-0 text-[15px] leading-[1.7] text-[var(--ink-muted)]">
            {info.rule}
          </p>
        </div>

        {/* Visual Formula Token Blocks (spacious sans-serif, never cramped monospace!) */}
        <div className="space-y-3">
          {info.patterns.map((pat, idx) => (
            <div key={idx} className="space-y-1.5">
              <div className="text-xs font-medium text-[var(--ink-faint)]">{pat.label}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                {pat.tokens.map((tok, ti) => {
                  if (tok.role === "op") {
                    return (
                      <span
                        key={ti}
                        className="px-1 text-sm font-semibold text-[var(--ink-faint)]"
                      >
                        {tok.text}
                      </span>
                    );
                  }

                  const clickable = Boolean(tok.termKey && GRAMMAR_TERMS[tok.termKey]);
                  const isSelected = clickable && activeTermKey === tok.termKey;
                  const baseStyle =
                    tok.role === "key"
                      ? isSelected
                        ? "bg-[var(--brand)] text-white"
                        : "bg-[var(--brand-soft)] text-[var(--brand)] hover:bg-[var(--brand)] hover:text-white"
                      : isSelected
                      ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                      : "bg-[var(--bg-soft)] text-[var(--ink)]";

                  if (clickable) {
                    return (
                      <button
                        key={ti}
                        type="button"
                        onClick={() => toggleTerm(tok.termKey)}
                        title="Klik untuk lihat arti istilah ini"
                        className={`rounded-lg px-3 py-1.5 text-[14px] font-semibold transition-colors cursor-pointer ${baseStyle}`}
                      >
                        {tok.text}
                      </button>
                    );
                  }

                  return (
                    <span
                      key={ti}
                      className={`rounded-lg px-3 py-1.5 text-[14px] font-semibold ${baseStyle}`}
                    >
                      {tok.text}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Clean Side-by-Side / Stacked Right vs Wrong Contrast */}
        <div className="space-y-2 border-t border-[var(--border)] pt-4 text-[14.5px] leading-[1.65]">
          <div className="flex items-start gap-2.5">
            <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--ok-soft)] text-[var(--ok)]">
              <Check className="h-3.5 w-3.5" />
            </span>
            <p className="m-0 text-[var(--ink)]">
              <HighlightedExample text={info.exampleRight} tone="ok" />
            </p>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--err-soft)] text-[var(--err)]">
              <X className="h-3.5 w-3.5" />
            </span>
            <p className="m-0 text-[var(--ink-muted)]">
              <HighlightedExample text={info.exampleWrong} tone="err" />
            </p>
          </div>
        </div>

        {/* Curiosity-Driven Interactive Grammar Term Chips ("Verb & teman-temannya") */}
        <div className="no-print border-t border-[var(--border)] pt-3.5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="mr-1 font-medium text-[var(--ink-faint)]">Klik istilah:</span>
            {termKeys.map((k) => {
              const t = GRAMMAR_TERMS[k];
              if (!t) return null;
              const active = activeTermKey === k && !showAllTerms;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => toggleTerm(k)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--brand)] text-white"
                      : "bg-[var(--bg-soft)] text-[var(--ink-muted)] hover:text-[var(--brand)]"
                  }`}
                >
                  {t.name}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setActiveTermKey(null);
                setShowAllTerms((v) => !v);
              }}
              className="ml-auto text-xs font-semibold text-[var(--brand)] hover:underline cursor-pointer"
            >
              {showAllTerms ? "Tutup kamus" : "Semua 8 istilah"}
            </button>
          </div>

          {/* Single focused term card (opens on click — zero clutter!) */}
          {activeTerm && !showAllTerms && (
            <div className="animate-fade-up mt-3 rounded-xl bg-[var(--bg-band)] px-4 py-3 text-[14px] leading-[1.65]">
              <div className="flex items-baseline gap-2">
                <strong className="font-bold text-[var(--brand)]">{activeTerm.name}</strong>
                <span className="text-xs font-medium text-[var(--ink-muted)]">
                  — {activeTerm.indo}
                </span>
              </div>
              <p className="mt-1 mb-0 text-[var(--ink)]">{activeTerm.role}</p>
              <p className="mt-1 mb-0 text-xs text-[var(--ink-muted)]">
                Contoh: <span className="font-medium text-[var(--ink)]">{activeTerm.examples}</span>
              </p>
            </div>
          )}

          {/* Full 8-term pocket guide (only when user explicitly taps "Semua 8 istilah") */}
          {showAllTerms && (
            <div className="animate-fade-up mt-3 divide-y divide-[var(--border)] rounded-xl bg-[var(--bg-band)] px-4 py-1 text-[13.5px]">
              {CORE_EIGHT_TERM_KEYS.map((k) => {
                const t = GRAMMAR_TERMS[k];
                return (
                  <div key={k} className="py-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <strong className="font-bold text-[var(--brand)]">{t.name}</strong>
                      <span className="text-xs text-[var(--ink-muted)]">{t.indo}</span>
                    </div>
                    <p className="mt-0.5 mb-0 leading-relaxed text-[var(--ink)]">{t.role}</p>
                    <p className="mt-0.5 mb-0 text-xs text-[var(--ink-faint)]">
                      Contoh: {t.examples}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Inline mode: sits cleanly inside the "Rumus" tab with zero outer box!
  if (mode === "inline") {
    return renderFormulaBody();
  }

  // Collapsible mode (EvaluationSheet & MistakeNotebook): crisp 1-line teaser strip
  return (
    <div className="border-t border-[var(--border)] pt-3">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full flex-wrap items-center justify-between gap-2 text-left cursor-pointer group"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-[var(--ink-faint)]">Pola:</span>
          {info.preview.map((tok, i) =>
            tok.role === "op" ? (
              <span key={i} className="text-xs font-semibold text-[var(--ink-faint)]">
                {tok.text}
              </span>
            ) : (
              <span
                key={i}
                className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                  tok.role === "key"
                    ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                    : "bg-[var(--bg-soft)] text-[var(--ink)]"
                }`}
              >
                {tok.text}
              </span>
            )
          )}
        </div>

        <span className="no-print inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)] group-hover:underline">
          <span>{expanded ? "Tutup rumus" : "Lihat rumus"}</span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </span>
      </button>

      {expanded && <div className="mt-4">{renderFormulaBody()}</div>}
    </div>
  );
}
