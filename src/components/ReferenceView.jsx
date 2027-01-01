import React, { useState, useEffect } from "react";
import {
  PDF_CORRECTIONS,
  QUICK_NOTES,
  ECFSAW_UNITS,
  FORMULA_CHEATSHEET,
  ACADEMIC_TRANSITIONS
} from "../data/guides.js";
import { calcUseptScore, computeTargetPlan, clampTargetScore } from "../lib/scoring.js";

const SUBTABS = [
  { id: "tips", label: "Tips Cepat" },
  { id: "formulas", label: "Rumus Cepat" },
  { id: "pdf", label: "Koreksi Kunci PDF" },
  { id: "calc", label: "Hitung Skor" },
  { id: "about", label: "Modul & Sumber" }
];

const SCORE_PRESETS = [400, 450, 500, 550];

export default function ReferenceView({ manifest, targetScore, onChangeTargetScore, onResetProgress }) {
  const [sub, setSub] = useState("tips");
  const plan = computeTargetPlan(targetScore);

  const [rawL, setRawL] = useState(plan.minimum.rawL);
  const [rawS, setRawS] = useState(plan.minimum.rawS);
  const [rawR, setRawR] = useState(plan.minimum.rawR);
  const [customTarget, setCustomTarget] = useState(String(targetScore));
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setCustomTarget(String(targetScore));
    const synced = computeTargetPlan(targetScore);
    setRawL(synced.minimum.rawL);
    setRawS(synced.minimum.rawS);
    setRawR(synced.minimum.rawR);
  }, [targetScore]);

  const score = calcUseptScore(rawL, rawS, rawR);

  function applyTarget(val) {
    const clean = clampTargetScore(val);
    onChangeTargetScore(clean);
    const nextPlan = computeTargetPlan(clean);
    setRawL(nextPlan.minimum.rawL);
    setRawS(nextPlan.minimum.rawS);
    setRawR(nextPlan.minimum.rawR);
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-6">
        <h1 className="font-display m-0 text-3xl font-extrabold tracking-tight text-[var(--ink)]">Panduan Belajar</h1>
        <p className="mt-1 mb-0 text-sm text-[var(--ink-muted)]">
          Ringkasan mudah tanpa istilah rumit, peringatan kunci keliru di PDF, dan simulasi skor.
        </p>
      </header>

      <div className="mb-7 flex flex-wrap gap-2">
        {SUBTABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSub(t.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              sub === t.id
                ? "bg-[var(--brand)] text-white"
                : "border border-[var(--border)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: TIPS CEPAT */}
      {sub === "tips" && (
        <div className="space-y-3">
          {QUICK_NOTES.map((n, i) => (
            <article
              key={i}
              className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-xs"
            >
              <h2 className="m-0 text-base font-bold text-[var(--ink)]">
                {i + 1}. {n.title}
              </h2>
              <p className="mt-1.5 mb-3 text-sm leading-relaxed text-[var(--ink-muted)]">{n.body}</p>
              <div className="rounded-xl bg-[var(--bg-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink)]">
                Contoh: {n.example}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* TAB 2: RUMUS CEPAT & TRANSISI AKADEMIK */}
      {sub === "formulas" && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-xs">
            <h2 className="m-0 mb-1 text-base font-bold text-[var(--ink)]">
              16 Ringkasan Rumus Cepat Structure USEPT
            </h2>
            <p className="mt-0 mb-4 text-xs text-[var(--ink-muted)]">
              Pegangan ringkas untuk diulang cepat sebelum ujian — mencakup SVA, Subjunctive, Inversion, Conditional, hingga Participial Phrase.
            </p>
            <div className="divide-y divide-[var(--border)]">
              {FORMULA_CHEATSHEET.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[210px_1fr] sm:gap-4"
                >
                  <div className="text-[13px] font-bold text-[var(--ink)]">{row.topic}</div>
                  <div className="text-[13.5px] leading-relaxed text-[var(--ink-muted)]">
                    {row.rule}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-xs">
            <h2 className="m-0 mb-1 text-base font-bold text-[var(--ink)]">
              Kata Transisi Akademik (Structure &amp; Reading)
            </h2>
            <p className="mt-0 mb-4 text-xs text-[var(--ink-muted)]">
              Sangat sering menjadi kata kunci pembalik alur atau penyambung sebab-akibat di soal bacaan dan tata bahasa.
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ACADEMIC_TRANSITIONS.map((t, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/70 px-3.5 py-2.5 text-xs"
                >
                  <code className="font-mono font-semibold text-[var(--brand)]">{t.word}</code>
                  <span className="text-right text-[var(--ink-muted)]">{t.meaning}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: KOREKSI PDF */}
      {sub === "pdf" && (
        <div className="space-y-3">
          <p className="text-sm text-[var(--ink-muted)]">
            Jika kamu juga belajar dari file PDF soal USEPT yang beredar, perhatikan beberapa nomor berikut yang kunci jawabannya keliru atau salah cetak agar tidak ikut salah hafal:
          </p>
          {PDF_CORRECTIONS.map((item, idx) => (
            <article
              key={idx}
              className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-xs"
            >
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--ink-muted)]">
                  {item.file} · {item.number}
                </span>
                <span className="rounded-full bg-[var(--err-soft)] px-2.5 py-0.5 font-semibold text-[var(--err)]">
                  {item.severity}
                </span>
              </div>
              <p className="my-1.5 text-sm italic text-[var(--ink-muted)]">{item.question}</p>
              <div className="my-2.5 flex flex-wrap gap-3 text-sm">
                <span className="rounded-lg bg-[var(--err-soft)] px-2.5 py-1 text-[var(--err)] line-through">
                  Di PDF: {item.pdfKey}
                </span>
                <span className="rounded-lg bg-[var(--ok-soft)] px-2.5 py-1 font-semibold text-[var(--ok)]">
                  Seharusnya: {item.correctKey}
                </span>
              </div>
              <p className="m-0 text-sm leading-relaxed text-[var(--ink)]">{item.reason}</p>
            </article>
          ))}
        </div>
      )}

      {/* TAB 3: HITUNG SKOR */}
      {sub === "calc" && (
        <div className="space-y-6 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-bold text-[var(--ink)]">Pilih target skormu</span>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {SCORE_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => applyTarget(p)}
                  className={`rounded-xl px-3 py-1.5 font-semibold tabular-nums cursor-pointer ${
                    plan.targetScore === p
                      ? "bg-[var(--brand)] text-white"
                      : "border border-[var(--border)] bg-[var(--bg-soft)] text-[var(--ink)] hover:border-[var(--brand)]"
                  }`}
                >
                  {p}
                </button>
              ))}
              <input
                type="number"
                min={330}
                max={650}
                step={5}
                value={customTarget}
                onChange={(e) => setCustomTarget(e.target.value)}
                onBlur={() => applyTarget(customTarget)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") applyTarget(customTarget);
                }}
                aria-label="Target skor kustom"
                className="w-16 rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] px-2 py-1.5 text-center text-xs font-semibold tabular-nums text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>
          </div>

          {/* 3 Friendly Strategy Scenarios */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--ink-faint)]">
              3 pilihan strategi untuk mencapai skor {plan.targetScore}:
            </div>
            {plan.scenarios.map((sc) => (
              <div
                key={sc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--bg-soft)] px-4 py-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-[var(--ink)]">{sc.label}</div>
                  <div className="mt-0.5 tabular-nums text-[var(--ink-muted)]">
                    Mendengarkan {sc.rawL}/50 · Tata Bahasa {sc.rawS}/40 · Bacaan {sc.rawR}/50 →{" "}
                    <strong className="text-[var(--brand)]">Skor {sc.total}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRawL(sc.rawL);
                    setRawS(sc.rawS);
                    setRawR(sc.rawR);
                  }}
                  className="font-semibold text-[var(--brand)] hover:underline cursor-pointer"
                >
                  Coba ini
                </button>
              </div>
            ))}
          </div>

          {/* Interactive Sliders */}
          <div className="space-y-4 border-t border-[var(--border)] pt-5">
            <div>
              <div className="mb-1 flex justify-between text-sm">
                <label htmlFor="r-l" className="text-[var(--ink-muted)]">Mendengarkan (50 soal)</label>
                <span className="font-semibold tabular-nums text-[var(--ink)]">{rawL} benar</span>
              </div>
              <input
                id="r-l"
                type="range"
                min={0}
                max={50}
                value={rawL}
                onChange={(e) => setRawL(Number(e.target.value))}
                className="w-full accent-[var(--brand)]"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-sm">
                <label htmlFor="r-s" className="text-[var(--ink-muted)]">Tata Bahasa / Structure (40 soal)</label>
                <span className="font-semibold tabular-nums text-[var(--ink)]">{rawS} benar</span>
              </div>
              <input
                id="r-s"
                type="range"
                min={0}
                max={40}
                value={rawS}
                onChange={(e) => setRawS(Number(e.target.value))}
                className="w-full accent-[var(--brand)]"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-sm">
                <label htmlFor="r-r" className="text-[var(--ink-muted)]">Bacaan / Reading (50 soal)</label>
                <span className="font-semibold tabular-nums text-[var(--ink)]">{rawR} benar</span>
              </div>
              <input
                id="r-r"
                type="range"
                min={0}
                max={50}
                value={rawR}
                onChange={(e) => setRawR(Number(e.target.value))}
                className="w-full accent-[var(--brand)]"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[var(--bg-soft)] px-4 py-4">
              <div>
                <div className="text-xs text-[var(--ink-muted)]">Perkiraan skor USEPT</div>
                <div
                  className={`mt-0.5 text-xs font-semibold ${
                    score.total >= plan.targetScore ? "text-[var(--ok)]" : "text-[var(--err)]"
                  }`}
                >
                  {score.total >= plan.safeTarget
                    ? `Zona aman (≥ ${plan.safeTarget})`
                    : score.total >= plan.targetScore
                    ? `Sudah mencapai target ${plan.targetScore}!`
                    : `Kurang ${plan.targetScore - score.total} poin lagi dari ${plan.targetScore}`}
                </div>
              </div>
              <div className="text-4xl font-bold tabular-nums text-[var(--brand)]">{score.total}</div>
            </div>
          </div>

          <div className="border-t border-[var(--border)] pt-4 text-xs text-[var(--ink-faint)]">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="underline hover:text-[var(--err)] cursor-pointer"
              >
                Reset riwayat latihan
              </button>
            ) : (
              <span className="flex items-center gap-3">
                <span>Hapus riwayat nilai? (Kosakata &amp; catatan tetap aman)</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="font-semibold text-[var(--err)] underline cursor-pointer"
                >
                  Ya, reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="underline cursor-pointer"
                >
                  Batal
                </button>
              </span>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: MODUL & SUMBER */}
      {sub === "about" && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-xs">
            <h2 className="m-0 mb-3 text-base font-bold text-[var(--ink)]">
              Peta Modul ECFSAW (UPT Bahasa UNSRI)
            </h2>
            <div className="divide-y divide-[var(--border)]">
              {ECFSAW_UNITS.map((u, i) => (
                <div key={i} className="py-3 first:pt-0 last:pb-0">
                  <div className="text-sm font-semibold text-[var(--ink)]">{u.group}</div>
                  <div className="mt-0.5 text-xs text-[var(--ink-muted)]">{u.topics}</div>
                  <div className="mt-1 text-xs text-[var(--brand)]">Manfaat di tes: {u.useptLink}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-xs">
            <h2 className="m-0 mb-1 text-base font-bold text-[var(--ink)]">
              Kredit Sumber Soal Terbuka
            </h2>
            <p className="mt-0 mb-4 text-xs leading-relaxed text-[var(--ink-muted)]">
              Aplikasi ini gratis untuk belajar bersama. Variasi soal ({manifest?.totalQuestions || 0} soal &amp; {manifest?.dictionarySize || 0} kosakata kamus) dikurasi dari soal latihan mandiri serta sumber riset pendidikan terbuka berikut:
            </p>
            <div className="divide-y divide-[var(--border)] text-xs">
              {(manifest?.sources || []).map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <span className="font-semibold text-[var(--ink)]">{s.name}</span>
                    {s.url && s.url !== "https://github.com" && (
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-2 text-[var(--brand)] hover:underline"
                      >
                        Lihat sumber
                      </a>
                    )}
                  </div>
                  <span className="text-[var(--ink-faint)]">{s.license}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
