import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

/**
 * Renders inline markdown (**bold**, *italic*, `code`) with crisp, screenshot-inspired
 * soft code pills so English trigger words stand out cleanly without visual clutter.
 */
export function renderTutorInline(str) {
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
            className="mx-0.5 rounded-md border border-[var(--border)] bg-[var(--bg-soft)] px-1.5 py-0.5 font-mono text-[12.5px] font-medium text-[var(--err)]"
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

/**
 * Structured markdown renderer shared by TutorChatView and AiTutorBox.
 * Supports:
 *  - Verdict headers (`**No. 1** — Jawabanmu: `C` | Benar: `D. take` ❌`)
 *  - Top-level bullets (`- ...`) AND nested sub-bullets (`  - `dean` = dekan`)
 *  - Left-bordered `>` blockquotes ("Catatan untuk ditulis") with 1-click Copy
 *  - Legacy `Catat di buku:` lines with 1-click Copy
 */
export default function TutorMarkdown({ text }) {
  const [copiedKey, setCopiedKey] = useState(null);
  const rawLines = String(text || "").split(/\r?\n/);

  // Group consecutive `> ...` blockquote lines into a single clean quote block
  const blocks = [];
  let i = 0;
  while (i < rawLines.length) {
    const raw = rawLines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      blocks.push({ type: "spacer", key: i });
      i++;
      continue;
    }

    if (/^>/.test(trimmed)) {
      const quoteLines = [];
      const startKey = i;
      while (i < rawLines.length && /^>/.test(rawLines[i].trim())) {
        quoteLines.push(rawLines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "quote", lines: quoteLines, key: startKey });
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      blocks.push({ type: "hr", key: i });
      i++;
      continue;
    }

    if (/^(?:[-•*]\s+)?(?:\*\*)?Catat di buku(?:\*\*)?\s*:/i.test(trimmed)) {
      blocks.push({
        type: "quote",
        lines: [trimmed.replace(/^[-•*]\s+/, "")],
        key: i
      });
      i++;
      continue;
    }

    if (/^#{1,3}\s+/.test(trimmed)) {
      blocks.push({ type: "heading", text: trimmed.replace(/^#{1,3}\s+/, ""), key: i });
      i++;
      continue;
    }

    // Nested bullet (indented by 2+ spaces or tab before `-`, `*`, `•`)
    if (/^(?:\s{2,}|\t+)[-•*]\s+/.test(raw)) {
      blocks.push({
        type: "subbullet",
        text: trimmed.replace(/^[-•*]\s+/, ""),
        key: i
      });
      i++;
      continue;
    }

    if (/^[-•*]\s+/.test(trimmed)) {
      blocks.push({
        type: "bullet",
        text: trimmed.replace(/^[-•*]\s+/, ""),
        key: i
      });
      i++;
      continue;
    }

    blocks.push({ type: "p", text: trimmed, key: i });
    i++;
  }

  function copyQuoteText(lines, key) {
    const clean = lines
      .join(" ")
      .replace(/`/g, "")
      .replace(/\*\*/g, "")
      .replace(/^Catat di buku:\s*/i, "")
      .trim();
    navigator.clipboard?.writeText(clean).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1500);
  }

  return (
    <div className="space-y-2 text-[14.5px] leading-[1.75] text-[var(--ink)]">
      {blocks.map((blk) => {
        if (blk.type === "spacer") {
          return <div key={blk.key} className="h-0.5" />;
        }
        if (blk.type === "hr") {
          return <hr key={blk.key} className="my-3 border-[var(--border)]" />;
        }
        if (blk.type === "heading") {
          return (
            <h4 key={blk.key} className="font-display pt-1 mb-0 text-[15px] font-bold text-[var(--ink)]">
              {renderTutorInline(blk.text)}
            </h4>
          );
        }
        if (blk.type === "quote") {
          return (
            <div
              key={blk.key}
              className="group relative my-1.5 flex items-start justify-between gap-3 border-l-[3px] border-[var(--brand)]/65 bg-[var(--bg-soft)]/55 py-2 pr-2.5 pl-3.5 rounded-r-xl text-[14px] leading-[1.75] text-[var(--ink)]"
            >
              <div className="space-y-1">
                {blk.lines.map((ln, idx) => (
                  <p key={idx} className="m-0">
                    {renderTutorInline(ln)}
                  </p>
                ))}
              </div>
              <button
                type="button"
                onClick={() => copyQuoteText(blk.lines, blk.key)}
                title="Salin catatan ini"
                className="shrink-0 inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold text-[var(--brand)] hover:bg-[var(--bg-card)] cursor-pointer"
              >
                {copiedKey === blk.key ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Salin</span>
                  </>
                )}
              </button>
            </div>
          );
        }
        if (blk.type === "subbullet") {
          return (
            <div key={blk.key} className="flex items-start gap-2 pl-6 text-[14px] leading-relaxed">
              <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full border border-[var(--ink-muted)]" />
              <span>{renderTutorInline(blk.text)}</span>
            </div>
          );
        }
        if (blk.type === "bullet") {
          return (
            <div key={blk.key} className="flex items-start gap-2 pl-1">
              <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ink)]" />
              <span>{renderTutorInline(blk.text)}</span>
            </div>
          );
        }
        return (
          <p key={blk.key} className="m-0">
            {renderTutorInline(blk.text)}
          </p>
        );
      })}
    </div>
  );
}
