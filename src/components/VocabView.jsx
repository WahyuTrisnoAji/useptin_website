import React, { useState, useEffect, useMemo, useCallback } from "react";
import { motion } from "motion/react";
import {
  Volume2,
  Check,
  Bookmark,
  BookmarkCheck,
  Plus,
  Trash2,
  RotateCw,
  ArrowRight,
  RotateCcw,
  Search,
  Zap,
  Layers,
  BookMarked,
  X
} from "lucide-react";
import { speakWord, stopSpeaking, isSpeechSupported } from "../lib/speech.js";
import { SlidingNumber, TransitionPanel } from "./ui/MotionPrimitives.jsx";

const QUIZ_LENGTH = 10;

const CATEGORY_FILTERS = [
  { id: "all", label: "Semua" },
  { id: "Reading", label: "Reading" },
  { id: "Structure", label: "Structure" },
  { id: "Listening", label: "Listening" },
  { id: "Written", label: "Written" },
  { id: "saved", label: "Tersimpan" }
];

function normalizeCategory(cat) {
  const s = String(cat || "");
  if (/reading/i.test(s)) return "Reading";
  if (/structure/i.test(s)) return "Structure";
  if (/listening/i.test(s)) return "Listening";
  if (/written/i.test(s)) return "Written";
  return "Umum";
}

function shuffleArr(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuickQuiz(pool, allEntries, count = QUIZ_LENGTH) {
  if (!pool || pool.length === 0) return [];
  const chosen = shuffleArr(pool).slice(0, Math.min(count, pool.length));
  const distractorBase = allEntries.length >= 4 ? allEntries : pool;

  return chosen.map((target) => {
    const targetKey = target.meaning.trim().toLowerCase();
    const wrongs = [];
    const seen = new Set([targetKey]);
    for (const cand of shuffleArr(distractorBase)) {
      if (wrongs.length >= 3) break;
      const mk = cand.meaning.trim().toLowerCase();
      if (mk && !seen.has(mk)) {
        seen.add(mk);
        wrongs.push(cand.meaning);
      }
    }
    const choices = shuffleArr([target.meaning, ...wrongs]);
    return {
      word: target.word,
      meaning: target.meaning,
      category: target.category,
      choices
    };
  });
}

export default function VocabView({
  vocab,
  dictionary = [],
  onAddWord,
  onToggleMastered,
  onDeleteWord
}) {
  const [tab, setTab] = useState("quiz"); // "quiz" | "flashcard" | "dict"
  const [quizScope, setQuizScope] = useState("all");
  const [quizItems, setQuizItems] = useState([]);
  const [qIdx, setQIdx] = useState(0);
  const [picked, setPicked] = useState(null);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizStreak, setQuizStreak] = useState(0);
  const [quizMissed, setQuizMissed] = useState([]);
  const [quizDone, setQuizDone] = useState(false);

  // Flashcard state
  const [fcScope, setFcScope] = useState("saved");
  const [fcIdx, setFcIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Dictionary explorer state
  const [dictCat, setDictCat] = useState("all");
  const [search, setSearch] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(40);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customWord, setCustomWord] = useState("");
  const [customMeaning, setCustomMeaning] = useState("");
  const [customCat, setCustomCat] = useState("Reading");

  const ttsOk = isSpeechSupported();

  useEffect(() => () => stopSpeaking(), []);

  // Saved word lookup map (case-insensitive)
  const savedMap = useMemo(() => {
    const m = new Map();
    for (const v of vocab) {
      m.set(v.word.trim().toLowerCase(), v);
    }
    return m;
  }, [vocab]);

  // Unified pool: 658 backend academic dictionary + any custom user saved words
  const allEntries = useMemo(() => {
    const seen = new Set();
    const list = [];

    for (const d of dictionary) {
      if (!d?.word || !d?.meaning) continue;
      const key = d.word.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        word: d.word.trim(),
        meaning: d.meaning.trim(),
        category: normalizeCategory(d.category)
      });
    }

    for (const v of vocab) {
      const key = v.word.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        word: v.word.trim(),
        meaning: v.meaning.trim(),
        category: normalizeCategory(v.category)
      });
    }

    return list;
  }, [dictionary, vocab]);

  const getScopedPool = useCallback(
    (scope) => {
      if (scope === "saved") {
        const unmastered = vocab.filter((v) => !v.mastered);
        return unmastered.length > 0 ? unmastered : vocab;
      }
      if (scope === "all") return allEntries;
      return allEntries.filter((e) => e.category === scope);
    },
    [allEntries, vocab]
  );

  const startQuiz = useCallback(
    (scope = quizScope) => {
      const pool = getScopedPool(scope);
      const effectivePool = pool.length >= 4 ? pool : allEntries;
      const items = buildQuickQuiz(effectivePool, allEntries, QUIZ_LENGTH);
      setQuizItems(items);
      setQIdx(0);
      setPicked(null);
      setQuizCorrect(0);
      setQuizStreak(0);
      setQuizMissed([]);
      setQuizDone(false);
    },
    [allEntries, getScopedPool, quizScope]
  );

  // Initialize first 10-word quick quiz as soon as dictionary arrives
  useEffect(() => {
    if (allEntries.length > 0 && quizItems.length === 0) {
      startQuiz(quizScope);
    }
  }, [allEntries.length, quizItems.length, quizScope, startQuiz]);

  const curQuiz = quizItems[qIdx] || null;

  function handleQuizPick(choice) {
    if (!curQuiz || picked !== null) return;
    setPicked(choice);
    const ok = choice === curQuiz.meaning;
    if (ok) {
      setQuizCorrect((c) => c + 1);
      setQuizStreak((s) => s + 1);
    } else {
      setQuizStreak(0);
      setQuizMissed((prev) => [...prev, curQuiz]);
    }
  }

  function handleNextQuiz() {
    stopSpeaking();
    if (qIdx + 1 >= quizItems.length) {
      setQuizDone(true);
    } else {
      setQIdx((i) => i + 1);
      setPicked(null);
    }
  }

  // Keyboard shortcuts for Quick Quiz (1-4 & Enter)
  useEffect(() => {
    if (tab !== "quiz" || quizDone || !curQuiz) return;
    function onKey(e) {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      const idxMap = { 1: 0, 2: 1, 3: 2, 4: 3 };
      if (idxMap[e.key] !== undefined && picked === null) {
        const ch = curQuiz.choices[idxMap[e.key]];
        if (ch) {
          e.preventDefault();
          handleQuizPick(ch);
        }
        return;
      }
      if (e.key === "Enter" && picked !== null) {
        e.preventDefault();
        handleNextQuiz();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, quizDone, curQuiz, picked, qIdx, quizItems.length]);

  // Flashcard deck
  const fcDeck = useMemo(() => {
    const pool = getScopedPool(fcScope);
    return pool.length > 0 ? pool : allEntries;
  }, [getScopedPool, fcScope, allEntries]);

  const currentCard = fcDeck.length > 0 ? fcDeck[fcIdx % fcDeck.length] : null;
  const currentCardSaved = currentCard ? savedMap.get(currentCard.word.trim().toLowerCase()) : null;

  useEffect(() => {
    if (tab !== "flashcard" || !currentCard) return;
    function onKey(e) {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (e.code === "Space") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setFlipped(false);
        setFcIdx((i) => i + 1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, currentCard]);

  // Filtered dictionary list
  const filteredDict = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base =
      dictCat === "saved"
        ? vocab.map((v) => ({
            word: v.word,
            meaning: v.meaning,
            category: normalizeCategory(v.category)
          }))
        : dictCat === "all"
        ? allEntries
        : allEntries.filter((e) => e.category === dictCat);

    if (!q) return base;
    return base.filter(
      (item) =>
        item.word.toLowerCase().includes(q) || item.meaning.toLowerCase().includes(q)
    );
  }, [allEntries, vocab, dictCat, search]);

  useEffect(() => {
    setVisibleLimit(40);
  }, [dictCat, search]);

  function handleSaveOrRemove(word, meaning, cat) {
    const existing = savedMap.get(word.trim().toLowerCase());
    if (existing) {
      onDeleteWord(existing.id);
    } else {
      onAddWord(word, meaning, cat || "Reading");
    }
  }

  function handleAddCustom(e) {
    e.preventDefault();
    if (!customWord.trim() || !customMeaning.trim()) return;
    const ok = onAddWord(customWord, customMeaning, customCat);
    if (ok) {
      setCustomWord("");
      setCustomMeaning("");
      setShowCustomForm(false);
    }
  }

  const masteredCount = vocab.filter((v) => v.mastered).length;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Header + Clean Gliding Mode Tabs */}
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display m-0 text-3xl font-bold tracking-tight text-[var(--ink)]">
            Kosakata USEPT
          </h1>
          <p className="mt-1 mb-0 text-sm text-[var(--ink-muted)]">
            <strong className="font-semibold text-[var(--ink)]">{allEntries.length}</strong> kata akademik siap latih ·{" "}
            <strong className="font-semibold text-[var(--ink)]">{vocab.length}</strong> tersimpan ({masteredCount} hafal)
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] p-1 text-xs font-semibold">
          {[
            { id: "quiz", label: "Tebak Cepat", icon: Zap },
            { id: "flashcard", label: "Kartu Hafalan", icon: Layers },
            { id: "dict", label: `Kamus (${allEntries.length})`, icon: BookMarked }
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setTab(t.id);
                }}
                className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                  active ? "text-[var(--ink)]" : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="vocab-mode-tab"
                    transition={{ type: "spring", stiffness: 450, damping: 34 }}
                    className="absolute inset-0 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] shadow-xs"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <TransitionPanel activeKey={tab}>
        {/* ================= TAB 1: TEBAK CEPAT 1 MENIT ================= */}
        {tab === "quiz" && (
          <div className="space-y-4">
            {/* Scope Filter Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {CATEGORY_FILTERS.map((c) => {
                  const active = quizScope === c.id;
                  const disabled = c.id === "saved" && vocab.length < 2;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setQuizScope(c.id);
                        startQuiz(c.id);
                      }}
                      className={`rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                        active
                          ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                          : "border border-[var(--border)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>

              {!quizDone && curQuiz && (
                <div className="flex items-center gap-2 text-xs font-semibold tabular-nums text-[var(--ink-muted)]">
                  {quizStreak >= 3 && (
                    <span className="rounded-md border border-[#dddddd] bg-[#f6f6f6] px-2 py-0.5 text-[11px] font-normal text-[#141414] [font-family:Arial,Helvetica,sans-serif]">
                      {quizStreak}x beruntun
                    </span>
                  )}
                  <span>
                    Kata <SlidingNumber value={qIdx + 1} className="text-[var(--ink)]" /> / {quizItems.length}
                  </span>
                </div>
              )}
            </div>

            {quizDone ? (
              /* Mini Closing Card for 1-Minute Vocab Sprint */
              <div className="coss-card mx-auto max-w-xl rounded-2xl p-6 sm:p-8">
                <div className="text-xs font-semibold text-[var(--brand)]">Tebak Cepat Selesai</div>
                <div className="mt-2 flex items-baseline gap-3">
                  <div className="font-display flex items-baseline text-5xl font-extrabold text-[var(--ink)]">
                    <SlidingNumber value={Math.round((quizCorrect / Math.max(1, quizItems.length)) * 100)} />
                    <span>%</span>
                  </div>
                  <span className="text-base font-semibold text-[var(--ink-muted)]">
                    {quizCorrect} dari {quizItems.length} tepat
                  </span>
                </div>

                {quizMissed.length > 0 ? (
                  <div className="mt-5 border-t border-[var(--border)] pt-4">
                    <div className="mb-2.5 text-xs font-semibold text-[var(--ink-faint)]">
                      Kata yang baru keliru (klik simpan untuk dilatih di Kartu Hafalan):
                    </div>
                    <div className="divide-y divide-[var(--border)]">
                      {quizMissed.map((m, idx) => {
                        const isSaved = savedMap.has(m.word.trim().toLowerCase());
                        return (
                          <div key={idx} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                            <div className="flex items-center gap-2 min-w-0">
                              {ttsOk && (
                                <button
                                  type="button"
                                  onClick={() => speakWord(m.word)}
                                  className="rounded-md p-1 text-[var(--ink-faint)] hover:bg-[var(--bg-soft)] hover:text-[var(--brand)] cursor-pointer"
                                  aria-label={`Dengarkan ${m.word}`}
                                >
                                  <Volume2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <span className="font-bold text-[var(--ink)]">{m.word}</span>
                              <span className="text-[var(--ink-muted)] truncate">— {m.meaning}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleSaveOrRemove(m.word, m.meaning, m.category)}
                              className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                                isSaved
                                  ? "bg-[var(--ok-soft)] text-[var(--ok)]"
                                  : "bg-[var(--brand-soft)] text-[var(--brand)] hover:bg-[var(--brand)] hover:text-white"
                              }`}
                            >
                              {isSaved ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                              <span>{isSaved ? "Tersimpan" : "Simpan"}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 mb-0 text-sm text-[var(--ok)] font-medium">
                    Sapu bersih semua 10 kata tanpa salah.
                  </p>
                )}

                <div className="mt-6 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => startQuiz(quizScope)}
                    className="coss-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Main 10 Kata Lagi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("dict")}
                    className="coss-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer"
                  >
                    <span>Lihat Kamus</span>
                  </button>
                </div>
              </div>
            ) : curQuiz ? (
              <div className="coss-card mx-auto max-w-xl rounded-2xl p-6 sm:p-8">
                {/* Word Prompt + Instant Audio Pronunciation */}
                <div className="mb-6 flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-block rounded-md bg-[var(--bg-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                      {curQuiz.category}
                    </span>
                    <div className="mt-2.5 flex items-center gap-3">
                      <h2 className="font-display m-0 text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl">
                        {curQuiz.word}
                      </h2>
                      {ttsOk && (
                        <button
                          type="button"
                          onClick={() => speakWord(curQuiz.word)}
                          className="coss-btn-secondary flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--ink-muted)] hover:text-[var(--brand)] cursor-pointer"
                          title="Dengarkan pengucapan"
                          aria-label={`Dengarkan pengucapan ${curQuiz.word}`}
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 mb-0 text-xs text-[var(--ink-faint)]">
                      Pilih arti bahasa Indonesia yang paling tepat:
                    </p>
                  </div>

                  {/* Quick Bookmark Button */}
                  <button
                    type="button"
                    onClick={() => handleSaveOrRemove(curQuiz.word, curQuiz.meaning, curQuiz.category)}
                    className={`rounded-lg p-2 transition-colors cursor-pointer ${
                      savedMap.has(curQuiz.word.trim().toLowerCase())
                        ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                        : "text-[var(--ink-faint)] hover:bg-[var(--bg-soft)] hover:text-[var(--ink)]"
                    }`}
                    title={
                      savedMap.has(curQuiz.word.trim().toLowerCase())
                        ? "Tersimpan di hafalanmu"
                        : "Simpan ke hafalan"
                    }
                  >
                    {savedMap.has(curQuiz.word.trim().toLowerCase()) ? (
                      <BookmarkCheck className="h-4.5 w-4.5" />
                    ) : (
                      <Bookmark className="h-4.5 w-4.5" />
                    )}
                  </button>
                </div>

                {/* 4 Clean Meaning Options */}
                <div className="space-y-2.5">
                  {curQuiz.choices.map((choice, ci) => {
                    const isCorrect = choice === curQuiz.meaning;
                    const isPicked = picked === choice;
                    let cls =
                      "border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--ink)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-soft)]";

                    if (picked !== null) {
                      if (isCorrect) {
                        cls = "border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ink)] font-semibold";
                      } else if (isPicked && !isCorrect) {
                        cls = "border-[var(--err)] bg-[var(--err-soft)] text-[var(--ink)]";
                      } else {
                        cls = "border-[var(--border)] opacity-45";
                      }
                    }

                    return (
                      <button
                        key={ci}
                        type="button"
                        disabled={picked !== null}
                        onClick={() => handleQuizPick(choice)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left text-[15px] leading-snug transition-all ${
                          picked !== null ? "cursor-default" : "cursor-pointer active:scale-[0.99]"
                        } ${cls}`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg-card)] text-xs font-bold text-[var(--ink-muted)]">
                            {ci + 1}
                          </span>
                          <span>{choice}</span>
                        </div>
                        {picked !== null && isCorrect && (
                          <Check className="h-4 w-4 shrink-0 text-[var(--ok)]" />
                        )}
                        {picked !== null && isPicked && !isCorrect && (
                          <X className="h-4 w-4 shrink-0 text-[var(--err)]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Next Bar */}
                {picked !== null && (
                  <div className="animate-fade-up mt-5 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                    <span
                      className={`text-sm font-semibold ${
                        picked === curQuiz.meaning ? "text-[var(--ok)]" : "text-[var(--err)]"
                      }`}
                    >
                      {picked === curQuiz.meaning ? "Tepat." : "Belum tepat — lihat yang hijau."}
                    </span>
                    <button
                      type="button"
                      onClick={handleNextQuiz}
                      className="coss-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
                    >
                      <span>{qIdx + 1 >= quizItems.length ? "Lihat Hasil" : "Lanjut"}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}

        {/* ================= TAB 2: KARTU HAFALAN (FLASHCARD) ================= */}
        {tab === "flashcard" && (
          <div className="mx-auto max-w-lg space-y-5">
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
              {[
                { id: "saved", label: `Tersimpan (${vocab.length})` },
                { id: "all", label: `Semua (${allEntries.length})` },
                { id: "Reading", label: "Reading" },
                { id: "Listening", label: "Listening" },
                { id: "Structure", label: "Structure" }
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setFcScope(s.id);
                    setFcIdx(0);
                    setFlipped(false);
                  }}
                  className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                    fcScope === s.id
                      ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                      : "border border-[var(--border)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {!currentCard ? (
              <p className="py-8 text-center text-sm text-[var(--ink-muted)]">
                Belum ada kosakata di kategori ini.
              </p>
            ) : (
              <div className="text-center">
                <div className="mb-3 text-xs text-[var(--ink-faint)] tabular-nums">
                  Kartu {(fcIdx % fcDeck.length) + 1} dari {fcDeck.length} · Ketuk kartu atau tekan Spasi
                </div>

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setFlipped((f) => !f)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setFlipped((f) => !f);
                    }
                  }}
                  className="coss-card-interactive relative flex min-h-[250px] w-full flex-col items-center justify-center rounded-2xl px-8 py-10 cursor-pointer"
                >
                  {ttsOk && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakWord(currentCard.word);
                      }}
                      className="coss-btn-secondary absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-xl text-[var(--ink-muted)] hover:text-[var(--brand)] cursor-pointer"
                      title="Dengarkan pengucapan"
                      aria-label={`Dengarkan ${currentCard.word}`}
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  )}

                  <span className="mb-3 rounded-md bg-[var(--bg-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand)]">
                    {flipped ? "Arti Bahasa Indonesia" : currentCard.category || "Bahasa Inggris"}
                  </span>
                  <span className="font-display text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl">
                    {flipped ? currentCard.meaning : currentCard.word}
                  </span>
                  {!flipped && (
                    <span className="mt-5 text-xs text-[var(--ink-faint)]">
                      Ketuk kartu untuk melihat artinya
                    </span>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setFlipped((f) => !f)}
                    className="coss-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Balik</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFlipped(false);
                      setFcIdx((i) => i + 1);
                    }}
                    className="coss-btn-secondary rounded-xl px-4 py-2.5 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    Lanjut →
                  </button>
                  {fcScope === "saved" && currentCardSaved ? (
                    <button
                      type="button"
                      onClick={() => {
                        const wasUnmastered = !currentCardSaved.mastered;
                        if (wasUnmastered) onToggleMastered(currentCardSaved.id);
                        setFlipped(false);
                        if (!wasUnmastered || fcDeck.length <= 1) {
                          setFcIdx((i) => i + 1);
                        }
                      }}
                      className="coss-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Sudah hafal!</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        handleSaveOrRemove(
                          currentCard.word,
                          currentCard.meaning,
                          currentCard.category
                        )
                      }
                      className="coss-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer"
                    >
                      {currentCardSaved ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      <span>{currentCardSaved ? "Tersimpan" : "Simpan ke Hafalan"}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: KAMUS 658 KATA AKADEMIK ================= */}
        {tab === "dict" && (
          <div className="space-y-4">
            {/* Search & Category Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {CATEGORY_FILTERS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setDictCat(c.id)}
                    className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                      dictCat === c.id
                        ? "bg-[var(--ink)] text-[var(--bg-canvas)]"
                        : "border border-[var(--border)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {c.id === "saved" ? `Tersimpan (${vocab.length})` : c.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-56">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-faint)]" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari kata atau arti..."
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-card)] py-2 pr-3 pl-8 text-xs text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:border-[var(--brand)] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowCustomForm((v) => !v)}
                  className="coss-btn-secondary inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Catat sendiri</span>
                </button>
              </div>
            </div>

            {/* Quiet Optional Manual Add Drawer (hidden by default!) */}
            {showCustomForm && (
              <form
                onSubmit={handleAddCustom}
                className="coss-card animate-fade-up grid grid-cols-1 gap-2 rounded-2xl p-4 sm:grid-cols-[1.1fr_1.4fr_auto_auto]"
              >
                <input
                  type="text"
                  value={customWord}
                  onChange={(e) => setCustomWord(e.target.value)}
                  placeholder="Kata bahasa Inggris..."
                  className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] px-3.5 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:border-[var(--brand)] focus:bg-[var(--bg-card)] focus:outline-none"
                  required
                />
                <input
                  type="text"
                  value={customMeaning}
                  onChange={(e) => setCustomMeaning(e.target.value)}
                  placeholder="Artinya dalam bahasa Indonesia..."
                  className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] px-3.5 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:border-[var(--brand)] focus:bg-[var(--bg-card)] focus:outline-none"
                  required
                />
                <select
                  value={customCat}
                  onChange={(e) => setCustomCat(e.target.value)}
                  aria-label="Kategori"
                  className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                >
                  <option value="Reading">Reading</option>
                  <option value="Listening">Listening</option>
                  <option value="Structure">Structure</option>
                  <option value="Written">Written</option>
                </select>
                <button
                  type="submit"
                  className="coss-btn-primary inline-flex items-center justify-center gap-1 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <span>Simpan</span>
                </button>
              </form>
            )}

            {/* Clean Scannable Dictionary Table */}
            {filteredDict.length === 0 ? (
              <p className="py-10 text-center text-sm text-[var(--ink-muted)]">
                Tidak ada kata yang cocok dengan pencarianmu.
              </p>
            ) : (
              <>
                <div className="coss-card divide-y divide-[var(--border)] rounded-2xl">
                  {filteredDict.slice(0, visibleLimit).map((item, idx) => {
                    const savedEntry = savedMap.get(item.word.trim().toLowerCase());
                    return (
                      <div
                        key={`${item.word}-${idx}`}
                        className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          {ttsOk && (
                            <button
                              type="button"
                              onClick={() => speakWord(item.word)}
                              className="mt-0.5 rounded-lg p-1.5 text-[var(--ink-faint)] hover:bg-[var(--bg-soft)] hover:text-[var(--brand)] cursor-pointer"
                              aria-label={`Dengarkan ${item.word}`}
                              title="Dengarkan pengucapan"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <div className="min-w-0">
                            <span
                              className={`text-[14.5px] font-bold ${
                                savedEntry?.mastered
                                  ? "text-[var(--ink-muted)] line-through"
                                  : "text-[var(--ink)]"
                              }`}
                            >
                              {item.word}
                            </span>
                            <span className="mx-2 text-[var(--border-strong)]">—</span>
                            <span className="text-[14px] text-[var(--ink-muted)]">
                              {item.meaning}
                            </span>
                            <span className="ml-2 inline-block rounded bg-[var(--bg-soft)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--ink-faint)]">
                              {item.category}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 pl-8 sm:pl-0 text-xs">
                          {savedEntry ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onToggleMastered(savedEntry.id)}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                                  savedEntry.mastered
                                    ? "bg-[var(--ok-soft)] text-[var(--ok)]"
                                    : "bg-[var(--bg-soft)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                                }`}
                              >
                                <Check className="h-3 w-3" />
                                <span>{savedEntry.mastered ? "Hafal" : "Tandai hafal"}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteWord(savedEntry.id)}
                                className="rounded-lg p-1.5 text-[var(--ink-faint)] hover:bg-[var(--err-soft)] hover:text-[var(--err)] cursor-pointer"
                                aria-label={`Hapus ${item.word}`}
                                title="Hapus dari daftar simpan"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onAddWord(item.word, item.meaning, item.category)}
                              className="coss-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold text-[var(--ink-muted)] hover:text-[var(--brand)] cursor-pointer"
                            >
                              <Bookmark className="h-3 w-3" />
                              <span>Simpan</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {filteredDict.length > visibleLimit && (
                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((n) => n + 60)}
                      className="coss-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
                    >
                      Muat lebih banyak ({filteredDict.length - visibleLimit} kata tersisa)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </TransitionPanel>
    </div>
  );
}
