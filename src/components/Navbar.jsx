import React from "react";
import { motion } from "motion/react";
import { BookOpen, Languages, NotebookPen, Compass, Target, Sun, Moon, User, Sparkles } from "lucide-react";
import { SlidingNumber } from "./ui/MotionPrimitives.jsx";

const TABS = [
  { id: "practice", label: "Latihan", icon: BookOpen },
  { id: "vocab", label: "Kosakata", icon: Languages },
  { id: "mistakes", label: "Catatan", icon: NotebookPen },
  { id: "reference", label: "Panduan", icon: Compass }
];

export default function Navbar({
  activeView,
  onSelectView,
  targetScore,
  onOpenTargetModal,
  onOpenAiDrawer,
  auth,
  syncStatus,
  onOpenProfileModal,
  vocabCount,
  mistakeCount,
  theme,
  onToggleTheme
}) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg-card)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Crisp coss ui Wordmark */}
        <button
          type="button"
          onClick={() => onSelectView("practice")}
          className="flex items-center gap-2.5 text-left cursor-pointer group"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--ink)] text-[var(--bg-canvas)] font-display font-extrabold text-xs shadow-xs transition-transform group-hover:scale-105">
            u
          </span>
          <span className="font-display text-[16px] font-bold tracking-tight text-[var(--ink)]">
            usept<span className="text-[var(--brand)]">in</span>
          </span>
        </button>

        {/* Desktop Nav with Motion Primitives gliding active pill */}
        <nav
          className="hidden items-center gap-0.5 rounded-xl bg-[var(--bg-soft)] p-1 border border-[var(--border)] md:flex"
          aria-label="Menu utama"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeView === t.id;
            const count = t.id === "vocab" ? vocabCount : t.id === "mistakes" ? mistakeCount : 0;

            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectView(t.id)}
                className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer ${
                  active ? "text-[var(--ink)]" : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-[var(--bg-card)] border border-[var(--border)] shadow-xs"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{t.label}</span>
                {count > 0 && (
                  <span className="relative z-10 rounded-md bg-[var(--bg-soft)] px-1.5 py-0.2 text-[11px] font-semibold tabular-nums text-[var(--ink-muted)]">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenAiDrawer}
            className="coss-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
            title="Tanya Tutor AI seputar grammar, kosakata, dan USEPT"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--brand)]" />
            <span className="hidden sm:inline text-[var(--ink)]">Tutor AI</span>
          </button>

          <button
            type="button"
            onClick={onOpenTargetModal}
            className="coss-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
            title="Atur target skor dan lihat kebutuhan soal"
          >
            <Target className="h-3.5 w-3.5 text-[var(--brand)]" />
            <span className="hidden sm:inline text-[var(--ink-muted)]">Target</span>
            <SlidingNumber value={targetScore} className="font-bold text-[var(--ink)]" />
          </button>

          <button
            type="button"
            onClick={onOpenProfileModal}
            className="coss-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
            title={auth ? `Akun @${auth.username}` : "Masuk atau buat profil agar progres tersimpan permanen"}
          >
            {auth ? (
              <>
                <span
                  className={`h-2 w-2 rounded-full ${
                    syncStatus === "offline"
                      ? "bg-[var(--amber)]"
                      : syncStatus === "saving"
                      ? "bg-[var(--brand)] animate-pulse"
                      : "bg-[var(--ok)]"
                  }`}
                />
                <span className="max-w-[96px] truncate text-[var(--ink)]">@{auth.username}</span>
              </>
            ) : (
              <>
                <User className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                <span className="text-[var(--ink)]">Masuk</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="coss-btn-secondary flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            aria-label={theme === "dark" ? "Mode terang" : "Mode malam"}
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      <nav
        className="flex items-center justify-around border-t border-[var(--border)] bg-[var(--bg-card)] px-2 py-1.5 md:hidden"
        aria-label="Menu mobile"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeView === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectView(t.id)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1 text-[11px] font-semibold cursor-pointer ${
                active ? "text-[var(--brand)]" : "text-[var(--ink-muted)]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
