import React, { useEffect, useRef, useState } from "react";
import { ArrowUp, Loader2, Sparkles, KeyRound } from "lucide-react";
import { fetchAiStatus, sendAiTutorMessage } from "../lib/api.js";

/**
 * Lightweight inline formatter: renders **bold** spans and clean paragraphs/bullets
 * so AI answers read comfortably without raw markdown asterisks.
 */
function FormattedReply({ text }) {
  const lines = String(text || "").split(/\r?\n/);

  function renderInline(str) {
    return str.split(/(\*\*.*?\*\*|\*[^*\n]+?\*)/g).map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={i} className="font-semibold text-[var(--ink)]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
        return (
          <em key={i} className="italic text-[var(--ink)]">
            {part.slice(1, -1)}
          </em>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  }

  return (
    <div className="space-y-1.5 text-[14.5px] leading-[1.7] text-[var(--ink)]">
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return null;
        if (/^[-•*]\s+/.test(line)) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand)]" />
              <span>{renderInline(line.replace(/^[-•*]\s+/, ""))}</span>
            </div>
          );
        }
        return (
          <p key={idx} className="m-0">
            {renderInline(line)}
          </p>
        );
      })}
    </div>
  );
}

/**
 * Clean, zero-clutter AI Tutor thread usable both inline (inside Quiz Feedback "Tanya AI" tab)
 * and inside the Navbar slide-over drawer.
 */
export default function AiTutorBox({
  authToken,
  clientId,
  questionContext = null,
  quickPrompts = [],
  placeholder = "Tanya apa saja soal bahasa Inggris / USEPT...",
  compact = false
}) {
  const [status, setStatus] = useState(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef(null);

  async function refreshStatus() {
    setCheckingStatus(true);
    const s = await fetchAiStatus({ token: authToken, clientId });
    setStatus(s);
    setCheckingStatus(false);
  }

  useEffect(() => {
    let alive = true;
    fetchAiStatus({ token: authToken, clientId }).then((s) => {
      if (alive) setStatus(s);
    });
    return () => {
      alive = false;
    };
  }, [authToken, clientId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  async function submitPrompt(rawText) {
    const text = String(rawText || "").trim();
    if (!text || sending) return;

    setError("");
    const nextHistory = messages.slice(-6);
    setMessages((prev) => [...prev, { role: "user", text }]);
    setInput("");
    setSending(true);

    try {
      const res = await sendAiTutorMessage({
        token: authToken,
        clientId,
        message: text,
        history: nextHistory,
        questionContext
      });
      setMessages((prev) => [...prev, { role: "model", text: res.reply }]);
      if (res.quota) {
        setStatus((prev) => ({ ...(prev || {}), configured: true, model: res.model, quota: res.quota }));
      }
    } catch (err) {
      setError(err?.message || "Gagal mendapatkan jawaban dari Tutor AI.");
      if (err?.quota) {
        setStatus((prev) => ({ ...(prev || {}), quota: err.quota }));
      }
    } finally {
      setSending(false);
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    submitPrompt(input);
  }

  if (status && status.serverUnavailable) {
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/70 p-4 text-[13.5px] leading-relaxed text-[var(--ink-muted)]">
        <div className="mb-1.5 font-semibold text-[var(--ink)]">
          Server backend perlu di-restart
        </div>
        <p className="my-1.5 text-xs leading-relaxed">
          Endpoint Tutor AI belum terbaca oleh server backend yang sedang jalan
          {status.httpStatus ? ` (HTTP ${status.httpStatus})` : ""}. Hentikan terminal lama dengan{" "}
          <code className="rounded bg-[var(--bg-card)] px-1.5 py-0.5 text-[11px]">Ctrl+C</code>{" "}
          (pastikan tidak ada proses lama di port 4000), lalu jalankan ulang{" "}
          <code className="rounded bg-[var(--bg-card)] px-1.5 py-0.5 text-[11px]">npm run dev</code>.
        </p>
        <button
          type="button"
          disabled={checkingStatus}
          onClick={refreshStatus}
          className="coss-btn-secondary mt-2 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
        >
          <span>{checkingStatus ? "Mengecek..." : "Coba cek ulang"}</span>
        </button>
      </div>
    );
  }

  if (status && status.configured === false) {
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/70 p-4 text-[13.5px] leading-relaxed text-[var(--ink-muted)]">
        <div className="mb-1.5 flex items-center gap-2 font-semibold text-[var(--ink)]">
          <KeyRound className="h-4 w-4 text-[var(--brand)]" />
          <span>Tutor AI siap pakai — tinggal pasang API key</span>
        </div>
        <ol className="my-2 list-decimal space-y-1 pl-5 text-xs">
          <li>
            Buat API key gratis di{" "}
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-[var(--brand)] underline"
            >
              Google AI Studio
            </a>
            .
          </li>
          <li>
            Buat file <code className="rounded bg-[var(--bg-card)] px-1 py-0.5 text-[11px]">.env</code> di folder proyek (contoh ada di <code className="rounded bg-[var(--bg-card)] px-1 py-0.5 text-[11px]">.env.example</code>) lalu isi <code className="rounded bg-[var(--bg-card)] px-1 py-0.5 text-[11px]">GEMINI_API_KEY=...</code>.
          </li>
          <li>Restart server (<code className="rounded bg-[var(--bg-card)] px-1 py-0.5 text-[11px]">npm run dev</code>) dan Tutor AI langsung aktif.</li>
        </ol>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {/* Quick 1-click starter prompts when thread is empty */}
      {messages.length === 0 && quickPrompts.length > 0 && (
        <div className="mb-4 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink-faint)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--brand)]" />
            <span>
              {questionContext
                ? "AI sudah baca soal ini — pilih pertanyaan cepat atau ketik sendiri:"
                : "Pilih pertanyaan cepat atau ketik apa saja soal USEPT:"}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {quickPrompts.map((p, i) => (
              <button
                key={i}
                type="button"
                disabled={sending}
                onClick={() => submitPrompt(p)}
                className="coss-btn-secondary rounded-xl px-3 py-1.5 text-left text-[13px] font-medium text-[var(--ink)] hover:border-[var(--brand)] hover:text-[var(--brand)] disabled:opacity-50 cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Conversation Thread */}
      {messages.length > 0 && (
        <div
          ref={scrollRef}
          className={`mb-3.5 space-y-3 overflow-y-auto pr-1 ${
            compact ? "max-h-[300px]" : "max-h-[55vh]"
          }`}
        >
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              {m.role === "user" ? (
                <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[var(--ink)] px-3.5 py-2 text-[14px] leading-relaxed text-[var(--bg-canvas)]">
                  {m.text}
                </div>
              ) : (
                <div className="max-w-[94%] rounded-2xl rounded-bl-sm border border-[var(--border)] bg-[var(--bg-soft)]/70 px-4 py-3">
                  <FormattedReply text={m.text} />
                </div>
              )}
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-[var(--ink-faint)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--brand)]" />
              <span>Sedang menyusun penjelasan...</span>
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="mt-0 mb-2.5 rounded-xl border border-[var(--err-border)] bg-[var(--err-soft)] px-3 py-2 text-xs font-medium text-[var(--err)]">
          {error}
        </p>
      )}

      {/* Clean Single-Line Input */}
      <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder}
          maxLength={600}
          disabled={sending}
          className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] px-3.5 py-2.5 text-[14px] text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:border-[var(--brand)] focus:bg-[var(--bg-card)] focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Kirim pertanyaan"
          className="coss-btn-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-xl disabled:opacity-45 cursor-pointer"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
        </button>
      </form>

      {/* Quiet Quota Footer */}
      {status?.quota && (
        <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--ink-faint)]">
          <span>Khusus tanya jawab USEPT &amp; bahasa Inggris</span>
          <span className="tabular-nums">
            Sisa {status.quota.remaining}/{status.quota.limit} hari ini
          </span>
        </div>
      )}
    </div>
  );
}
