import React, { useState } from "react";
import { motion } from "motion/react";
import {
  Headphones,
  PenLine,
  SearchCheck,
  BookOpenText,
  ArrowRight,
  Clock,
  RotateCcw,
  SlidersHorizontal,
  Sparkles
} from "lucide-react";
import { computeTargetPlan } from "../lib/scoring.js";
import HeroStickerDeck from "./HeroStickerDeck.jsx";
import { SlidingNumber } from "./ui/MotionPrimitives.jsx";

const MODES = [
  { id: "learn", label: "Santai · Langsung bahas" },
  { id: "exam", label: "Serius · Pakai timer" }
];

const COUNTS = ["5", "10", "15"];

const LEVELS = [
  { id: "all", label: "Semua level" },
  { id: "standard", label: "Standar 400+" },
  { id: "hard", label: "Menantang 500+" }
];

const SKILL_CARDS = [
  {
    id: "listening",
    tag: "Listening",
    title: "Mendengarkan",
    desc: "Percakapan singkat & materi kuliah pakai audio. Transkrip bisa dibuka di mode santai.",
    icon: Headphones
  },
  {
    id: "structure",
    tag: "Structure",
    title: "Melengkapi Kalimat",
    desc: "Pola kalimat formal, kata kerja (Verb), penghubung, dan struktur yang sering keluar.",
    icon: PenLine
  },
  {
    id: "written",
    tag: "Written",
    title: "Cari Kata Salah",
    desc: "Temukan satu bagian bergaris bawah yang keliru bentuk atau susunannya di kalimat.",
    icon: SearchCheck
  },
  {
    id: "reading",
    tag: "Reading",
    title: "Pemahaman Bacaan",
    desc: "Teks bacaan di kiri, soal di kanan. Klik kata asing untuk langsung lihat artinya.",
    icon: BookOpenText
  }
];

function SegmentedControl({ layoutId, options, value, onChange, suffix }) {
  return (
    <div className="inline-flex items-center rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] p-1 text-xs">
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`relative rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
              active ? "text-[var(--ink)]" : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: "spring", stiffness: 450, damping: 34 }}
                className="absolute inset-0 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] shadow-xs"
              />
            )}
            <span className="relative z-10 tabular-nums">{opt.label}</span>
          </button>
        );
      })}
      {suffix && (
        <span className="px-2 text-[11.5px] font-medium text-[var(--ink-faint)]">{suffix}</span>
      )}
    </div>
  );
}

export default function PracticeHome({
  meta,
  doneCount,
  estScore,
  targetScore,
  wrongCount,
  history,
  loadingQuiz,
  onOpenTargetModal,
  onOpenTutorChat,
  onStart
}) {
  const [studyMode, setStudyMode] = useState("learn");
  const [count, setCount] = useState("5");
  const [difficulty, setDifficulty] = useState("all");
  const plan = computeTargetPlan(targetScore);
  const totalQuestions = meta?.totalQuestions || 0;

  function launch(topicId, overrideMode, overrideCount) {
    if (loadingQuiz) return;
    onStart({
      studyMode: overrideMode || studyMode,
      topic: topicId,
      count: Number(overrideCount || count),
      difficulty
    });
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      {/* ================= HERO WORKSPACE (coss ui clean container + Skiper Swipe Deck) ================= */}
      <section className="coss-card rounded-2xl p-6 sm:p-9">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <h1 className="font-display m-0 text-4xl font-extrabold tracking-tight leading-[1.08] text-[var(--ink)] sm:text-[50px]">
              usept<span className="text-[var(--brand)]">in</span>.
            </h1>

            <p className="mt-3.5 max-w-lg text-[15px] leading-[1.7] text-[var(--ink-muted)]">
              {doneCount > 0 ? (
                <>
                  Sudah kerjain{" "}
                  <strong className="font-semibold text-[var(--ink)]">{doneCount} soal</strong> dari{" "}
                  <strong className="font-semibold text-[var(--ink)]">
                    {totalQuestions.toLocaleString("id-ID")}
                  </strong>{" "}
                  soal standar tes universitas
                  {estScore ? (
                    <>
                      {" "}— perkiraan skor{" "}
                      <strong className="font-semibold text-[var(--brand)]">{estScore}</strong>
                    </>
                  ) : null}
                  .
                </>
              ) : (
                <>
                  <strong className="font-semibold text-[var(--ink)]">
                    {totalQuestions.toLocaleString("id-ID")} soal
                  </strong>{" "}
                  standar tes universitas yang selalu diacak. Klik kata asing untuk lihat arti, lengkap dengan rumus pola kalimat.
                </>
              )}
            </p>

            {/* Tactile Motion Primitives Segmented Controls */}
            <div className="mt-6 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <SegmentedControl
                  layoutId="home-mode-pill"
                  options={MODES}
                  value={studyMode}
                  onChange={setStudyMode}
                />
                <SegmentedControl
                  layoutId="home-count-pill"
                  options={COUNTS.map((n) => ({ id: n, label: n }))}
                  value={count}
                  onChange={setCount}
                  suffix="soal"
                />
              </div>

              <div>
                <SegmentedControl
                  layoutId="home-level-pill"
                  options={LEVELS}
                  value={difficulty}
                  onChange={setDifficulty}
                />
              </div>
            </div>

            {/* Primary & Secondary Tactile Buttons */}
            <div className="mt-7 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={loadingQuiz}
                onClick={() => launch("mixed")}
                className="coss-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                <span>{loadingQuiz ? "Menyiapkan soal..." : "Mulai Latihan Campuran"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              {onOpenTutorChat && (
                <button
                  type="button"
                  onClick={onOpenTutorChat}
                  className="coss-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 text-[var(--brand)]" />
                  <span>Belajar lewat Tutor Chat</span>
                </button>
              )}

              {wrongCount > 0 && (
                <button
                  type="button"
                  disabled={loadingQuiz}
                  onClick={() => launch("wrong", "learn", "20")}
                  className="coss-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-3 text-sm font-semibold text-[var(--err)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Ulangi yang salah ({wrongCount})</span>
                </button>
              )}
            </div>
          </div>

          {/* Right: Draggable / Swipeable WA Typographic Sticker Deck */}
          <div className="flex justify-center">
            <HeroStickerDeck />
          </div>
        </div>
      </section>

      {/* ================= BENTO ROW: TARGET SCORE + TIMED TRYOUT (Tailark / coss rhythm) ================= */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        {/* Target Score Card with SlidingNumber rolling counters */}
        <div className="coss-card flex flex-col justify-between rounded-2xl p-6">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[var(--ink-faint)]">Target skor USEPT</div>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <SlidingNumber
                    value={plan.targetScore}
                    className="font-display text-3xl font-extrabold tracking-tight text-[var(--ink)]"
                  />
                  <span className="text-xs font-medium text-[var(--ink-muted)]">
                    (aman di {plan.safeTarget})
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenTargetModal}
                className="coss-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                <span>Ubah target</span>
              </button>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              {[
                { label: "Listening", val: plan.minimum.rawL, max: 50 },
                { label: "Structure", val: plan.minimum.rawS, max: 40 },
                { label: "Reading", val: plan.minimum.rawR, max: 50 }
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/70 px-3.5 py-3"
                >
                  <div className="text-xs font-medium text-[var(--ink-muted)]">{s.label}</div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <SlidingNumber
                      value={s.val}
                      className="font-display text-2xl font-bold text-[var(--ink)]"
                    />
                    <span className="text-xs text-[var(--ink-faint)]">/ {s.max}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="mt-4 mb-0 text-xs leading-relaxed text-[var(--ink-muted)]">
            Kejar patokan benar di atas untuk masuk <strong className="text-[var(--ink)]">{plan.targetScore}</strong>. Nilai akhir adalah gabungan ketiga bagian.
          </p>
        </div>

        {/* Simulasi Timer Card */}
        <div className="coss-card flex flex-col justify-between rounded-2xl p-6">
          <div>
            <h2 className="font-display m-0 text-lg font-bold tracking-tight text-[var(--ink)]">
              Simulasi pakai timer
            </h2>
            <p className="mt-1 mb-0 text-[13.5px] leading-relaxed text-[var(--ink-muted)]">
              Tanpa klik-arti dan pakai hitung mundur supaya terbiasa dengan ritme ujian asli.
            </p>
          </div>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              disabled={loadingQuiz}
              onClick={() => launch("tryout", "exam", "15")}
              className="coss-btn-secondary group flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-soft)] text-[var(--ink)] group-hover:bg-[var(--brand-soft)] group-hover:text-[var(--brand)] transition-colors">
                  <Clock className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-[var(--ink)]">Mini-Tryout · 15 Soal</div>
                  <div className="text-xs text-[var(--ink-muted)]">15 menit · langsung keluar perkiraan skor</div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[var(--ink-faint)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--brand)]" />
            </button>

            <button
              type="button"
              disabled={loadingQuiz}
              onClick={() => launch("tryout", "exam", "140")}
              className="coss-btn-secondary group flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-soft)] text-[var(--ink)] group-hover:bg-[var(--brand-soft)] group-hover:text-[var(--brand)] transition-colors">
                  <Clock className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-[var(--ink)]">Simulasi USEPT Asli · 140 Soal</div>
                  <div className="text-xs text-[var(--ink-muted)]">115 menit · 50 Listening · 40 Structure · 50 Reading</div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[var(--ink-faint)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--brand)]" />
            </button>
          </div>
        </div>
      </section>

      {/* ================= FOCUS BY SKILL (Clean 2x2 coss interactive cards) ================= */}
      <section>
        <div className="mb-3.5 flex items-baseline justify-between gap-2">
          <h2 className="font-display m-0 text-lg font-bold tracking-tight text-[var(--ink)]">
            Latih per bagian
          </h2>
          <span className="text-xs text-[var(--ink-faint)]">
            Otomatis ambil {count} soal baru
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {SKILL_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                disabled={loadingQuiz}
                onClick={() => launch(card.id)}
                className="coss-card-interactive group flex flex-col justify-between rounded-2xl p-5 text-left cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] text-[var(--ink)] group-hover:border-[var(--brand-border)] group-hover:bg-[var(--brand-soft)] group-hover:text-[var(--brand)] transition-colors">
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <span className="rounded-md bg-[var(--bg-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                      {card.tag}
                    </span>
                  </div>
                  <h3 className="font-display mt-3.5 mb-0 text-[16.5px] font-bold text-[var(--ink)]">
                    {card.title}
                  </h3>
                  <p className="mt-1 mb-0 text-[13.5px] leading-relaxed text-[var(--ink-muted)]">
                    {card.desc}
                  </p>
                </div>

                <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)]">
                  <span>Mulai {count} soal</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ================= RECENT SESSIONS (Clean coss hairline list) ================= */}
      {history.length > 0 && (
        <section className="coss-card rounded-2xl px-5 py-4">
          <div className="mb-2 text-xs font-semibold text-[var(--ink-faint)]">Latihan terakhir</div>
          <div className="divide-y divide-[var(--border)]">
            {history
              .slice()
              .reverse()
              .slice(0, 4)
              .map((h, i) => (
                <div key={i} className="flex items-center justify-between py-2.5 text-[13px]">
                  <span className="text-[var(--ink-muted)]">
                    <strong className="font-semibold text-[var(--ink)]">{h.label}</strong>
                    <span className="mx-1.5 text-[var(--border-strong)]">·</span>
                    <span>{h.date}</span>
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--ink)]">
                    {h.correct}/{h.total}
                    {h.estScore ? (
                      <span className="ml-1.5 text-[var(--brand)]">~{h.estScore}</span>
                    ) : null}
                  </span>
                </div>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
