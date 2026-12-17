import React, { useState, useEffect } from "react";
import { Play, Square, FileText, Volume2 } from "lucide-react";
import { speakTrack, stopSpeaking, isSpeechSupported } from "../lib/speech.js";

const SPEEDS = [
  { value: 0.85, label: "Pelan" },
  { value: 0.98, label: "Normal" },
  { value: 1.1, label: "Cepat" }
];

export default function AudioBar({ track, allowTranscript = true, playCount = 0, onPlayed }) {
  const [playing, setPlaying] = useState(false);
  const [speaker, setSpeaker] = useState("");
  const [rate, setRate] = useState(0.98);
  const [showScript, setShowScript] = useState(false);
  const [errorNote, setErrorNote] = useState("");

  useEffect(() => {
    stopSpeaking();
    setPlaying(false);
    setSpeaker("");
    setShowScript(false);
    setErrorNote("");
    return () => stopSpeaking();
  }, [track?.id]);

  if (!track) return null;

  function handlePlay() {
    if (!isSpeechSupported()) {
      setErrorNote("Suara belum didukung di browser ini — teks percakapan ditampilkan.");
      setShowScript(true);
      return;
    }
    setErrorNote("");
    setPlaying(true);
    onPlayed?.(track.id);
    speakTrack(track, {
      rate,
      onSpeaker: (sp) => setSpeaker(sp),
      onEnd: () => {
        setPlaying(false);
        setSpeaker("Selesai diputar");
      },
      onError: () => {
        setPlaying(false);
        setErrorNote("Suara gagal diputar — silakan buka teks percakapan.");
        setShowScript(true);
      }
    });
  }

  function handleStop() {
    stopSpeaking();
    setPlaying(false);
    setSpeaker("");
  }

  const isDialogue = track.lines.length > 1;

  return (
    <div className="mb-6 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {!playing ? (
            <button
              type="button"
              onClick={handlePlay}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-white hover:bg-[var(--brand-hover)] transition-colors cursor-pointer"
              aria-label="Putar suara"
            >
              <Play className="h-4.5 w-4.5 fill-current ml-0.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStop}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--err)] text-white hover:opacity-90 transition-opacity cursor-pointer"
              aria-label="Hentikan suara"
            >
              <Square className="h-4 w-4 fill-current" />
            </button>
          )}

          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
              <span>{track.title}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
              <Volume2 className="h-3.5 w-3.5 text-[var(--brand)]" />
              <span>
                {playing
                  ? `Sedang bicara: ${speaker || "..."}`
                  : playCount > 0
                  ? `${speaker || "Siap diputar lagi"} · sudah diputar ${playCount}x`
                  : "Klik tombol putar untuk mendengarkan"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex rounded-lg bg-[var(--bg-soft)] p-0.5">
            {SPEEDS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => setRate(s.value)}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                  rate === s.value
                    ? "bg-[var(--bg-card)] text-[var(--ink)] shadow-xs"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {allowTranscript && (
            <button
              type="button"
              onClick={() => setShowScript((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 font-medium text-[var(--ink-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--ink)] cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>{showScript ? "Tutup teks" : "Lihat teks"}</span>
            </button>
          )}
        </div>
      </div>

      {errorNote && <p className="mt-2.5 mb-0 text-xs text-[var(--err)]">{errorNote}</p>}

      {showScript && (
        <div className="mt-4 border-t border-[var(--border)] pt-3.5">
          {isDialogue ? (
            <div className="space-y-2">
              {track.lines.map((line, i) => {
                const isSecond = /woman|student/i.test(line.speaker);
                return (
                  <div key={i} className={`flex ${isSecond ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                        isSecond
                          ? "bg-[var(--brand-soft)] text-[var(--ink)] rounded-br-sm"
                          : "bg-[var(--bg-soft)] text-[var(--ink)] rounded-bl-sm"
                      }`}
                    >
                      <div className="mb-0.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                        {line.speaker}
                      </div>
                      {line.text}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="m-0 rounded-xl bg-[var(--bg-soft)] p-3.5 text-sm leading-relaxed text-[var(--ink)]">
              {track.lines.map((l) => l.text).join(" ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
