import React, { useState, useRef, useEffect, useMemo } from "react";
import { Check, Plus } from "lucide-react";

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildMatchedEntries(text, glossary = [], globalDictMap = null) {
  const map = new Map();

  // 1. Explicit question/passage glossary takes priority
  for (const item of glossary) {
    if (!item?.word || !item?.meaning) continue;
    const parts = item.word
      .split("/")
      .map((p) => p.replace(/\(.*?\)/g, "").trim())
      .filter(Boolean);
    for (const part of parts) {
      if (part.length >= 3) {
        map.set(part.toLowerCase(), { key: part.toLowerCase(), display: part, meaning: item.meaning });
      }
    }
  }

  // 2. Fast O(tokens) lookup from global academic dictionary (only words actually in text!)
  if (globalDictMap && globalDictMap.size > 0) {
    const wordsInText = String(text || "").match(/[A-Za-z]{4,}/g) || [];
    for (const rawWord of wordsInText) {
      const low = rawWord.toLowerCase();
      if (map.has(low)) continue;
      // Direct match or simple stem fallback (plural -s / past -ed / -ing)
      let hit = globalDictMap.get(low);
      if (!hit && low.endsWith("s") && low.length > 4) hit = globalDictMap.get(low.slice(0, -1));
      if (!hit && low.endsWith("es") && low.length > 5) hit = globalDictMap.get(low.slice(0, -2));
      if (!hit && low.endsWith("ed") && low.length > 5) {
        hit = globalDictMap.get(low.slice(0, -2)) || globalDictMap.get(low.slice(0, -1));
      }
      if (!hit && low.endsWith("ing") && low.length > 6) {
        hit = globalDictMap.get(low.slice(0, -3)) || globalDictMap.get(low.slice(0, -3) + "e");
      }
      if (hit) {
        map.set(low, { key: low, display: hit.word, meaning: hit.meaning });
      }
    }
  }

  const entries = Array.from(map.values());
  entries.sort((a, b) => b.key.length - a.key.length);
  return { entries, entryMap: map };
}

export default function RichText({
  text,
  isWritten = false,
  glossary = [],
  globalDictMap = null,
  interactive = false,
  isWordSaved,
  onSaveWord,
  category = "Reading"
}) {
  const [activePopover, setActivePopover] = useState(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!activePopover) return;
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setActivePopover(null);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [activePopover]);

  const { entryMap, lookupRegex } = useMemo(() => {
    if (!interactive) return { entryMap: new Map(), lookupRegex: null };
    const { entries, entryMap: map } = buildMatchedEntries(text, glossary, globalDictMap);
    if (entries.length === 0) return { entryMap: map, lookupRegex: null };
    const regex = new RegExp(`\\b(${entries.map((e) => escapeRegExp(e.key)).join("|")})\\b`, "gi");
    return { entryMap: map, lookupRegex: regex };
  }, [text, glossary, globalDictMap, interactive]);

  function renderPlainSegment(seg, keyPrefix) {
    if (!lookupRegex) return seg;
    const parts = seg.split(lookupRegex);
    return parts.map((part, idx) => {
      const hit = entryMap.get(part.toLowerCase());
      if (!hit) return <React.Fragment key={`${keyPrefix}-${idx}`}>{part}</React.Fragment>;
      const popKey = `${keyPrefix}-${idx}`;
      const isOpen = activePopover === popKey;
      const saved = isWordSaved?.(hit.display);

      return (
        <span key={popKey} className="relative inline">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActivePopover(isOpen ? null : popKey);
            }}
            className="vocab-dotted inline text-inherit font-inherit"
            title="Klik untuk melihat arti"
          >
            {part}
          </button>
          {isOpen && (
            <span
              onClick={(e) => e.stopPropagation()}
              className="absolute left-0 bottom-full z-30 mb-1.5 w-60 max-w-[calc(100vw-2.5rem)] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] p-3 text-left font-sans text-xs shadow-lg"
            >
              <span className="block font-bold text-[var(--ink)]">{hit.display}</span>
              <span className="mt-0.5 block text-[var(--ink-muted)] leading-snug">{hit.meaning}</span>
              {onSaveWord && (
                <button
                  type="button"
                  onClick={() => onSaveWord(hit.display, hit.meaning, category)}
                  disabled={saved}
                  className={`mt-2.5 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    saved
                      ? "bg-[var(--ok-soft)] text-[var(--ok)]"
                      : "bg-[var(--brand-soft)] text-[var(--brand)] hover:opacity-90"
                  }`}
                >
                  {saved ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                  <span>{saved ? "Sudah disimpan" : "Simpan kata"}</span>
                </button>
              )}
            </span>
          )}
        </span>
      );
    });
  }

  const boldParts = String(text || "").split(/(\*\*.*?\*\*)/g);

  return (
    <span ref={containerRef}>
      {boldParts.map((part, idx) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          const inner = part.slice(2, -2);
          return isWritten ? (
            <span key={idx} className="we-underline">
              {renderPlainSegment(inner, `b${idx}`)}
            </span>
          ) : (
            <strong key={idx} className="font-semibold text-[var(--ink)]">
              {renderPlainSegment(inner, `b${idx}`)}
            </strong>
          );
        }
        return <React.Fragment key={idx}>{renderPlainSegment(part, `p${idx}`)}</React.Fragment>;
      })}
    </span>
  );
}
