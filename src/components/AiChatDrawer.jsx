import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { X, Sparkles } from "lucide-react";
import AiTutorBox from "./AiTutorBox.jsx";

const GENERAL_PROMPTS = [
  "Bedanya Verb V1, V2, V3 dan V-ing pakai contoh singkat",
  "Kapan pakai because vs because of?",
  "Tips cepat Reading biar gak kehabisan waktu"
];

export default function AiChatDrawer({ open, authToken, clientId, onClose }) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
          />

          {/* Clean coss ui Slide-Over Panel */}
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[var(--border)] bg-[var(--bg-card)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand)]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display m-0 text-[15.5px] font-bold text-[var(--ink)]">
                    Tutor AI useptin
                  </h2>
                  <p className="m-0 text-[11.5px] text-[var(--ink-faint)]">
                    Tanya grammar, kosakata, atau tips tes
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-soft)] cursor-pointer"
                aria-label="Tutup Tutor AI"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <AiTutorBox
                authToken={authToken}
                clientId={clientId}
                quickPrompts={GENERAL_PROMPTS}
                placeholder="Misal: bedanya since dan for apa?"
              />
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
