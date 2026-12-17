import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { X, SlidersHorizontal } from "lucide-react";
import { computeTargetPlan, calcUseptScore, clampTargetScore } from "../lib/scoring.js";
import { SlidingNumber } from "./ui/MotionPrimitives.jsx";

const PRESETS = [400, 450, 500, 550];

export default function TargetModal({ open, targetScore, onChangeTargetScore, onClose }) {
  const plan = computeTargetPlan(targetScore);
  const [customVal, setCustomVal] = useState(String(targetScore));
  const [showSimulator, setShowSimulator] = useState(false);
  const [rawL, setRawL] = useState(plan.minimum.rawL);
  const [rawS, setRawS] = useState(plan.minimum.rawS);
  const [rawR, setRawR] = useState(plan.minimum.rawR);

  useEffect(() => {
    setCustomVal(String(targetScore));
    const next = computeTargetPlan(targetScore);
    setRawL(next.minimum.rawL);
    setRawS(next.minimum.rawS);
    setRawR(next.minimum.rawR);
  }, [targetScore]);

  if (!open) return null;

  const simScore = calcUseptScore(rawL, rawS, rawR);

  function pickTarget(v) {
    const clean = clampTargetScore(v);
    onChangeTargetScore(clean);
    setCustomVal(String(clean));
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[3px]"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 30 }}
        className="coss-card w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display m-0 text-xl font-extrabold text-[var(--ink)]">Atur Target Skor USEPT</h2>
            <p className="mt-1 mb-0 text-sm text-[var(--ink-muted)]">
              Pilih target yang kamu inginkan, kami hitungkan perkiraan jumlah jawaban benar yang diperlukan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-soft)] cursor-pointer"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Preset & Custom Input */}
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => pickTarget(p)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold tabular-nums transition-colors cursor-pointer ${
                plan.targetScore === p
                  ? "bg-[var(--brand)] text-white"
                  : "border border-[var(--border)] bg-[var(--bg-soft)] text-[var(--ink)] hover:border-[var(--brand)]"
              }`}
            >
              {p}
            </button>
          ))}

          <div className="flex items-center gap-1.5 ml-auto">
            <span className="text-xs text-[var(--ink-muted)]">Lainnya:</span>
            <input
              type="number"
              min={330}
              max={650}
              step={5}
              value={customVal}
              onChange={(e) => setCustomVal(e.target.value)}
              onBlur={() => pickTarget(customVal)}
              onKeyDown={(e) => {
                if (e.key === "Enter") pickTarget(customVal);
              }}
              className="w-20 rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] px-2.5 py-2 text-center text-sm font-semibold tabular-nums text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>
        </div>

        {/* Plain-Language Needed Questions Breakdown */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] p-4">
          <div className="mb-3 text-xs font-semibold text-[var(--ink-muted)]">
            Perkiraan jawaban benar untuk mencapai skor {plan.targetScore}:
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl bg-[var(--bg-card)] p-3 border border-[var(--border)]">
              <div className="text-xs text-[var(--ink-muted)]">Mendengarkan</div>
              <div className="mt-1 flex items-baseline justify-center gap-0.5 text-xl font-bold text-[var(--ink)]">
                <SlidingNumber value={plan.minimum.rawL} />
                <span className="text-xs font-normal text-[var(--ink-faint)]">/ 50</span>
              </div>
              <div className="mt-1 text-[11px] text-[var(--brand)]">Aman: {plan.safe.rawL}</div>
            </div>

            <div className="rounded-xl bg-[var(--bg-card)] p-3 border border-[var(--border)]">
              <div className="text-xs text-[var(--ink-muted)]">Tata Bahasa</div>
              <div className="mt-1 flex items-baseline justify-center gap-0.5 text-xl font-bold text-[var(--ink)]">
                <SlidingNumber value={plan.minimum.rawS} />
                <span className="text-xs font-normal text-[var(--ink-faint)]">/ 40</span>
              </div>
              <div className="mt-1 text-[11px] text-[var(--brand)]">Aman: {plan.safe.rawS}</div>
            </div>

            <div className="rounded-xl bg-[var(--bg-card)] p-3 border border-[var(--border)]">
              <div className="text-xs text-[var(--ink-muted)]">Bacaan</div>
              <div className="mt-1 flex items-baseline justify-center gap-0.5 text-xl font-bold text-[var(--ink)]">
                <SlidingNumber value={plan.minimum.rawR} />
                <span className="text-xs font-normal text-[var(--ink-faint)]">/ 50</span>
              </div>
              <div className="mt-1 text-[11px] text-[var(--brand)]">Aman: {plan.safe.rawR}</div>
            </div>
          </div>

          <p className="mt-3 mb-0 text-xs leading-relaxed text-[var(--ink-muted)]">
            Nilai akhir adalah gabungan ketiga bagian. Jadi kalau satu bagian terasa sulit, kamu bisa mengejarnya dari bagian lain yang lebih kamu kuasai.
          </p>
        </div>

        {/* Progressive Disclosure: Interactive Combination Simulator */}
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setShowSimulator((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand)] hover:underline cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{showSimulator ? "Sembunyikan simulasi geser" : "Coba geser kombinasi nilai sendiri"}</span>
          </button>

          {showSimulator && (
            <div className="mt-3 space-y-4 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
              <div className="space-y-3">
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-[var(--ink-muted)]">Mendengarkan (Listening)</span>
                    <span className="font-semibold tabular-nums text-[var(--ink)]">{rawL} dari 50</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    value={rawL}
                    onChange={(e) => setRawL(Number(e.target.value))}
                    className="w-full accent-[var(--brand)]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-[var(--ink-muted)]">Tata Bahasa (Structure &amp; Written)</span>
                    <span className="font-semibold tabular-nums text-[var(--ink)]">{rawS} dari 40</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    value={rawS}
                    onChange={(e) => setRawS(Number(e.target.value))}
                    className="w-full accent-[var(--brand)]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-[var(--ink-muted)]">Bacaan (Reading)</span>
                    <span className="font-semibold tabular-nums text-[var(--ink)]">{rawR} dari 50</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    value={rawR}
                    onChange={(e) => setRawR(Number(e.target.value))}
                    className="w-full accent-[var(--brand)]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--border)] pt-3">
                <div>
                  <div className="text-xs text-[var(--ink-muted)]">Perkiraan skor kamu</div>
                  <div
                    className={`text-xs font-semibold ${
                      simScore.total >= plan.targetScore ? "text-[var(--ok)]" : "text-[var(--err)]"
                    }`}
                  >
                    {simScore.total >= plan.safeTarget
                      ? `Sudah di zona aman (≥ ${plan.safeTarget})`
                      : simScore.total >= plan.targetScore
                      ? `Mencapai target ${plan.targetScore}!`
                      : `Kurang ${plan.targetScore - simScore.total} poin lagi`}
                  </div>
                </div>
                <SlidingNumber
                  value={simScore.total}
                  className="font-display text-3xl font-extrabold text-[var(--ink)]"
                />
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="coss-btn-primary rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer"
          >
            Simpan Target
          </button>
        </div>
      </motion.div>
    </div>
  );
}
