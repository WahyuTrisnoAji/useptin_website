import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import {
  X,
  Eye,
  EyeOff,
  CheckCircle2,
  CloudOff,
  RefreshCw,
  LogOut,
  ShieldCheck
} from "lucide-react";
import { loginProfile, registerProfile } from "../lib/api.js";

function cleanUsernamePreview(val) {
  return String(val || "")
    .trim()
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9._-]/g, "");
}

function formatSyncTime(iso) {
  if (!iso) return "baru saja";
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return "baru saja";
  }
}

export default function ProfileModal({
  open,
  auth,
  clientId,
  syncStatus,
  currentState,
  doneCount,
  vocabCount,
  targetScore,
  onAuthSuccess,
  onManualSync,
  onLogout,
  onClose
}) {
  const [tab, setTab] = useState("login");
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setPin("");
    setConfirmPin("");
    setShowPin(false);
  }, [open, tab]);

  if (!open) return null;

  const preview = cleanUsernamePreview(username);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const cleanUser = cleanUsernamePreview(username);
    const cleanPin = pin.trim();

    if (cleanUser.length < 3 || cleanUser.length > 24) {
      setError("Username minimal 3 karakter (huruf kecil, angka, titik, atau garis bawah).");
      return;
    }
    if (!/^\d{4,6}$/.test(cleanPin)) {
      setError("PIN harus 4 sampai 6 angka.");
      return;
    }
    if (tab === "register" && cleanPin !== confirmPin.trim()) {
      setError("Konfirmasi PIN belum sama.");
      return;
    }

    setBusy(true);
    try {
      if (tab === "register") {
        const res = await registerProfile({
          username: cleanUser,
          pin: cleanPin,
          initialState: currentState,
          clientId
        });
        onAuthSuccess({ ...res, mode: "register" });
      } else {
        const res = await loginProfile({
          username: cleanUser,
          pin: cleanPin,
          clientId
        });
        onAuthSuccess({ ...res, mode: "login" });
      }
      setUsername("");
      setPin("");
      setConfirmPin("");
    } catch (err) {
      setError(err?.message || "Gagal memproses profil. Pastikan server aktif.");
    } finally {
      setBusy(false);
    }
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
        className="coss-card w-full max-w-md rounded-2xl p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {auth ? (
          /* ================= SIGNED-IN PROFILE PANEL ================= */
          <div>
            <div className="mb-5 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--ink)] font-display text-lg font-extrabold text-[var(--bg-canvas)]">
                  {auth.username.slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <h2 className="font-display m-0 text-lg font-bold text-[var(--ink)]">
                    @{auth.username}
                  </h2>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs">
                    {syncStatus === "offline" ? (
                      <>
                        <CloudOff className="h-3.5 w-3.5 text-[var(--amber)]" />
                        <span className="text-[var(--amber)]">Tersimpan lokal (menunggu server)</span>
                      </>
                    ) : syncStatus === "saving" ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5 animate-spin text-[var(--brand)]" />
                        <span className="text-[var(--brand)]">Menyimpan progres...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-[var(--ok)]" />
                        <span className="text-[var(--ok)]">
                          Tersimpan · {formatSyncTime(auth.updatedAt)}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-soft)] cursor-pointer"
                aria-label="Tutup"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/70 p-3">
                <div className="text-[11px] font-medium text-[var(--ink-muted)]">Soal selesai</div>
                <div className="font-display mt-0.5 text-xl font-bold tabular-nums text-[var(--ink)]">
                  {doneCount}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/70 p-3">
                <div className="text-[11px] font-medium text-[var(--ink-muted)]">Kosakata</div>
                <div className="font-display mt-0.5 text-xl font-bold tabular-nums text-[var(--ink)]">
                  {vocabCount}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)]/70 p-3">
                <div className="text-[11px] font-medium text-[var(--ink-muted)]">Target skor</div>
                <div className="font-display mt-0.5 text-xl font-bold tabular-nums text-[var(--brand)]">
                  {targetScore}
                </div>
              </div>
            </div>

            <p className="mt-4 mb-0 rounded-xl bg-[var(--bg-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-muted)]">
              Progres latihan, riwayat skor, buku kosakata, dan catatan pribadimu tersinkron otomatis ke akun <strong className="text-[var(--ink)]">@{auth.username}</strong>. Kapan pun ganti HP atau hapus cache, tinggal masuk lagi pakai username &amp; PIN yang sama.
            </p>

            <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-4">
              <button
                type="button"
                onClick={onManualSync}
                disabled={syncStatus === "saving"}
                className="coss-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === "saving" ? "animate-spin" : ""}`} />
                <span>Sinkronkan</span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--err-border)] bg-[var(--err-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--err)] hover:opacity-90 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        ) : (
          /* ================= LOGIN / REGISTER PANEL ================= */
          <div>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display m-0 text-xl font-bold text-[var(--ink)]">
                  Simpan Progres Belajarmu
                </h2>
                <p className="mt-1 mb-0 text-xs leading-relaxed text-[var(--ink-muted)]">
                  Cukup pakai username unik + PIN angka supaya progres tidak hilang saat kembali lagi.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-soft)] cursor-pointer"
                aria-label="Tutup"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Gliding Segmented Switch */}
            <div className="mb-5 grid grid-cols-2 rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] p-1 text-xs font-semibold">
              {[
                { id: "login", label: "Masuk" },
                { id: "register", label: "Buat Profil Baru" }
              ].map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`relative rounded-lg py-2 transition-colors cursor-pointer ${
                      active ? "text-[var(--ink)]" : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="profile-auth-tab"
                        transition={{ type: "spring", stiffness: 450, damping: 34 }}
                        className="absolute inset-0 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{t.label}</span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="prof-username"
                  className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[var(--ink)]"
                >
                  <span>Username</span>
                  {preview && (
                    <span className="font-normal text-[var(--ink-faint)]">@{preview}</span>
                  )}
                </label>
                <input
                  id="prof-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="misal: raka_unsri"
                  maxLength={24}
                  required
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:border-[var(--brand)] focus:bg-[var(--bg-card)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="prof-pin"
                  className="mb-1.5 block text-xs font-semibold text-[var(--ink)]"
                >
                  PIN (4–6 angka)
                </label>
                <div className="relative">
                  <input
                    id="prof-pin"
                    type={showPin ? "text" : "password"}
                    inputMode="numeric"
                    pattern="\d{4,6}"
                    autoComplete={tab === "register" ? "new-password" : "current-password"}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="contoh: 1234"
                    maxLength={6}
                    required
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] px-3.5 py-2.5 pr-10 text-sm tracking-widest text-[var(--ink)] placeholder:tracking-normal placeholder:text-[var(--ink-faint)] focus:border-[var(--brand)] focus:bg-[var(--bg-card)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[var(--ink-faint)] hover:text-[var(--ink)] cursor-pointer"
                    aria-label={showPin ? "Sembunyikan PIN" : "Lihat PIN"}
                  >
                    {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {tab === "register" && (
                <div>
                  <label
                    htmlFor="prof-pin-confirm"
                    className="mb-1.5 block text-xs font-semibold text-[var(--ink)]"
                  >
                    Ulangi PIN
                  </label>
                  <input
                    id="prof-pin-confirm"
                    type={showPin ? "text" : "password"}
                    inputMode="numeric"
                    pattern="\d{4,6}"
                    autoComplete="new-password"
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="ketik PIN sekali lagi"
                    maxLength={6}
                    required
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] px-3.5 py-2.5 text-sm tracking-widest text-[var(--ink)] placeholder:tracking-normal placeholder:text-[var(--ink-faint)] focus:border-[var(--brand)] focus:bg-[var(--bg-card)] focus:outline-none"
                  />
                </div>
              )}

              {tab === "register" && doneCount > 0 && (
                <div className="flex items-start gap-2 rounded-xl bg-[var(--brand-soft)] px-3 py-2 text-xs text-[var(--brand)]">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    Progres <strong>{doneCount} soal</strong> yang baru kamu kerjakan akan otomatis dibawa masuk ke profil barumu.
                  </span>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-[var(--err-border)] bg-[var(--err-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--err)]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="coss-btn-primary mt-1 w-full rounded-xl py-2.5 text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                {busy
                  ? "Memproses..."
                  : tab === "register"
                  ? "Buat Profil & Simpan"
                  : "Masuk ke Profil"}
              </button>
            </form>

            <p className="mt-4 mb-0 text-center text-[11.5px] leading-relaxed text-[var(--ink-faint)]">
              Setiap username bersifat unik dan dilindungi PIN + token sesi agar tidak bertabrakan dengan teman lain.
            </p>
          </div>
        )}
      </motion.div>
    </div>
  );
}
