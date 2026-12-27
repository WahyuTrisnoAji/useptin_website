import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Download,
  Home,
  ImageDown,
  RotateCcw,
  Shuffle,
  Clock,
  Zap,
  Target
} from "lucide-react";
import {
  renderStickerToPng,
  renderReportCardToPng
} from "./MemeSticker.jsx";
import { SlidingNumber, StickerSwipeDeck } from "./ui/MotionPrimitives.jsx";

const CLOSING_STICKERS = {
  perfect: [
    "ayam jago\naja minder\nliat\nkejagoan lo",
    "kasih\nunderstand\nking biar\npeople\npeople know",
    "gampang ini\nmah, sambil\nmerem juga\ngue tidur",
    "di puji tidak\nterbang, tp\nskor emg\nbagus sih"
  ],
  high: [
    "kasih\nunderstand\nking biar\npeople\npeople know",
    "di puji tidak\nterbang, tp\nskor emg\nbagus sih",
    "let's be\nmature,\nmature\nnuwun",
    "ayam jago\naja minder\nliat\nkejagoan lo"
  ],
  mid: [
    "gws\n(gue will\nsurvive)",
    "kebetulan\nbisa, tp nnti\ndiulang lagi\nbiar aman",
    "jgn ikutin\nsaya, saya\naja ikut\nikutan",
    "Gak\ndendam\ntapi gw\nscreenshot"
  ],
  low: [
    "i did, did\ntolongin\ndid",
    "fisik bisa di\nrubah\ngrammar cari\ndi pembahasan",
    "di hina tidak\ntumbang, di\npuji tidak\npantas",
    "hidup itu emg\nbanyak\nmasalah, nah\nmasalahnya\ngua ngantuk"
  ],
  zero: [
    "i did, did\ntolongin\ndid",
    "gampang ini\nmah, sambil\nmerem juga\ngue tidur",
    "ini pada\nngejar\napasih di\ndunia ini",
    "di hina tidak\ntumbang, di\nuji grammar\ntumbang"
  ]
};

function formatDuration(sec) {
  const s = Math.max(1, Math.round(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h} jam ${String(m).padStart(2, "0")} mnt`;
  if (m === 0) return `${rem} dtk`;
  return `${m} mnt ${String(rem).padStart(2, "0")} dtk`;
}

export default function SessionClosing({
  result,
  globalEstScore,
  targetScore = 400,
  loadingQuiz = false,
  onOpenReview,
  onPlayAgain,
  onRetryMistakes,
  onGoHome
}) {
  const {
    label,
    questions = [],
    answers = {},
    correctCount = 0,
    estScore = null,
    sectionBreakdown = null,
    durationSec = 0,
    bestStreak = 0
  } = result;

  const total = Math.max(1, questions.length);
  const pct = Math.round((correctCount / total) * 100);
  const wrongQuestions = useMemo(
    () => questions.filter((q) => answers[q.id] !== q.answer),
    [questions, answers]
  );
  const wrongCount = wrongQuestions.length;

  const topWeak = useMemo(() => {
    const counts = new Map();
    for (const q of wrongQuestions) {
      const tag = q.patternTag || "Pola soal";
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
    let bestTag = null;
    let bestCount = 0;
    for (const [tag, c] of counts.entries()) {
      if (c > bestCount) {
        bestTag = tag;
        bestCount = c;
      }
    }
    return bestTag ? { tag: bestTag, count: bestCount } : null;
  }, [wrongQuestions]);

  // Trigger odometer roll cleanly on mount
  const [shownPct, setShownPct] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setShownPct(pct), 90);
    return () => clearTimeout(t);
  }, [pct]);

  const tierKey =
    pct === 100
      ? "perfect"
      : pct >= 75
      ? "high"
      : pct >= 45
      ? "mid"
      : pct > 0
      ? "low"
      : "zero";

  const pool = CLOSING_STICKERS[tierKey];
  const [stickerIdx, setStickerIdx] = useState(0);

  const curPos = (correctCount + total + stickerIdx) % pool.length;
  const curSticker = pool[curPos];
  const handleNextSticker = () => setStickerIdx((i) => i + 1);

  const displayEst = estScore || globalEstScore;
  const durationText = formatDuration(durationSec);

  function handleDownloadSticker() {
    renderStickerToPng(curSticker, `useptin · ${correctCount}/${total} (${pct}%)`);
  }

  function handleDownloadReport() {
    renderReportCardToPng({
      stickerText: curSticker,
      label,
      correctCount,
      total,
      pct,
      durationText,
      estScore: displayEst,
      targetScore
    });
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[var(--bg-canvas)] px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <div className="coss-card rounded-2xl p-6 sm:p-9">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
            {/* Left: Odometer Score Reveal + Answer Strip + Direct Actions */}
            <div className="animate-fade-up">
              <div className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-muted)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand)]" />
                <span>Sesi selesai</span>
                <span className="text-[var(--border-strong)]">·</span>
                <span className="text-[var(--ink)]">{label}</span>
              </div>

              <div className="mt-4 flex items-baseline gap-3">
                <h1 className="font-display m-0 flex items-baseline text-5xl font-extrabold tracking-tight text-[var(--ink)] sm:text-6xl">
                  <SlidingNumber value={shownPct} />
                  <span>%</span>
                </h1>
                <span className="font-display text-lg font-bold tabular-nums text-[var(--brand)]">
                  {correctCount} dari {total} benar
                </span>
              </div>

              {/* Staggered Q1..Qn clickable strip */}
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between text-xs text-[var(--ink-faint)]">
                  <span>Klik nomor untuk langsung bahas</span>
                  <span>
                    {correctCount} benar · {wrongCount} salah
                  </span>
                </div>
                <div
                  className={`flex flex-wrap gap-1.5 ${
                    total > 35 ? "max-h-40 overflow-y-auto pr-1" : ""
                  }`}
                >
                  {questions.map((q, idx) => {
                    const ans = answers[q.id];
                    const ok = ans === q.answer;
                    const skipped = !ans;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => onOpenReview(q.id)}
                        style={{ animationDelay: `${Math.min(idx, 20) * 45}ms` }}
                        title={`Soal ${idx + 1}: ${ok ? "Benar" : skipped ? "Kosong" : "Salah"} — klik untuk lihat pembahasan`}
                        className={`animate-dot-pop flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-bold tabular-nums transition-transform hover:-translate-y-0.5 cursor-pointer ${
                          ok
                            ? "border-[var(--ok-border)] bg-[var(--ok-soft)] text-[var(--ok)]"
                            : skipped
                            ? "border-[var(--border)] bg-[var(--bg-soft)] text-[var(--ink-faint)]"
                            : "border-[var(--err-border)] bg-[var(--err-soft)] text-[var(--err)]"
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Per-Section Official USEPT Score Breakdown (shown on Tryout) */}
              {sectionBreakdown && (
                <div className="mt-5 rounded-xl border border-[var(--brand-border)] bg-[var(--brand-soft)]/40 p-3.5">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--ink)]">
                      {sectionBreakdown.isFull
                        ? "Rincian Skor USEPT (140 Soal Asli)"
                        : "Perkiraan Skor USEPT per Bagian"}
                    </span>
                    <span className="font-display text-sm font-extrabold tabular-nums text-[var(--brand)]">
                      Skor {sectionBreakdown.totalScore}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: "Listening", data: sectionBreakdown.listening },
                      { label: "Structure", data: sectionBreakdown.structure },
                      { label: "Reading", data: sectionBreakdown.reading }
                    ].map((s) => (
                      <div
                        key={s.label}
                        className="rounded-lg border border-[var(--border)] bg-[var(--bg-card)] px-2.5 py-2"
                      >
                        <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                          {s.label}
                        </div>
                        <div className="mt-0.5 flex items-baseline justify-between gap-1">
                          <span className="font-display text-sm font-bold tabular-nums text-[var(--ink)]">
                            {s.data.correct}/{s.data.total}
                          </span>
                          <span className="text-[11px] font-semibold tabular-nums text-[var(--brand)]">
                            {s.data.scale}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 3 Compact Factual Metrics */}
              <div className="mt-5 grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/70 p-3">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--ink-muted)]">
                    <Clock className="h-3.5 w-3.5 text-[var(--ink-faint)]" />
                    <span>Durasi</span>
                  </div>
                  <div className="font-display mt-1 text-base font-bold tabular-nums text-[var(--ink)]">
                    {durationText}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/70 p-3">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--ink-muted)]">
                    <Zap className="h-3.5 w-3.5 text-[var(--ink-faint)]" />
                    <span>Beruntun</span>
                  </div>
                  <div className="font-display mt-1 text-base font-bold tabular-nums text-[var(--ink)]">
                    {bestStreak}x
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/70 p-3">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--ink-muted)]">
                    <Target className="h-3.5 w-3.5 text-[var(--brand)]" />
                    <span>Target {targetScore}</span>
                  </div>
                  <div className="font-display mt-1 text-base font-bold tabular-nums text-[var(--brand)]">
                    {displayEst ? `~${displayEst}` : `${pct}%`}
                  </div>
                </div>
              </div>

              {/* Concrete 1-line takeaway */}
              <p className="mt-4 mb-0 border-t border-[var(--border)] pt-3.5 text-[13.5px] leading-relaxed text-[var(--ink-muted)]">
                {wrongCount === 0 ? (
                  <>
                    Bersih tanpa salah di sesi ini. Coba naikkan ke level{" "}
                    <strong className="font-semibold text-[var(--ink)]">Menantang 500+</strong> untuk soal yang lebih berat.
                  </>
                ) : correctCount === 0 ? (
                  <>
                    Semua soal yang salah otomatis tersimpan di menu{" "}
                    <strong className="font-semibold text-[var(--ink)]">Catatan</strong> — buka pembahasan di bawah biar langsung tahu letak kelirunya.
                  </>
                ) : topWeak ? (
                  <>
                    Yang paling sering kepleset barusan:{" "}
                    <strong className="font-semibold text-[var(--ink)]">
                      {topWeak.tag} ({topWeak.count} soal)
                    </strong>
                    . Cek pembahasannya dulu sebelum lanjut ronde baru.
                  </>
                ) : (
                  <>Cek pembahasan singkat di bawah supaya pola yang salah gak keulang lagi.</>
                )}
              </p>

              {/* Tactile Actions */}
              <div className="mt-6 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenReview(null)}
                  className="coss-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  <span>Lihat Pembahasan</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  disabled={loadingQuiz}
                  onClick={onPlayAgain}
                  className="coss-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{loadingQuiz ? "Menyiapkan..." : "Lanjut Ronde Baru"}</span>
                </button>

                {wrongCount > 0 && (
                  <button
                    type="button"
                    disabled={loadingQuiz}
                    onClick={onRetryMistakes}
                    className="coss-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[var(--err)] disabled:opacity-50 cursor-pointer"
                  >
                    <span>Ulangi salah ({wrongCount})</span>
                  </button>
                )}
              </div>

              <div className="mt-4">
                <button
                  type="button"
                  onClick={onGoHome}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-faint)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span>Kembali ke Beranda</span>
                </button>
              </div>
            </div>

            {/* Right: Skiper UI / React Bits Draggable WA Sticker Deck */}
            <div className="flex flex-col items-center">
              <StickerSwipeDeck
                stickers={pool}
                activeIndex={curPos}
                onNext={handleNextSticker}
                size="lg"
              />

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={handleNextSticker}
                  className="coss-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  <span>Geser / Ganti</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSticker}
                  className="coss-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Stiker PNG</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadReport}
                  className="coss-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold cursor-pointer"
                >
                  <ImageDown className="h-3.5 w-3.5" />
                  <span>Kartu Rapor</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
