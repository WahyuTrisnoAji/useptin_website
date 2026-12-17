let currentRunId = 0;
let cachedVoices = [];

export function isSpeechSupported() {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

// Warm up Chromium/Edge async voice registry so the very first play uses real EN voices
if (isSpeechSupported()) {
  const refreshVoices = () => {
    cachedVoices = window.speechSynthesis.getVoices() || [];
  };
  refreshVoices();
  if (typeof window.speechSynthesis.addEventListener === "function") {
    window.speechSynthesis.addEventListener("voiceschanged", refreshVoices);
  }
}

export function stopSpeaking() {
  currentRunId++;
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

function pickVoices() {
  const live = isSpeechSupported() ? window.speechSynthesis.getVoices() : [];
  const voices = live.length > 0 ? live : cachedVoices;
  const en = voices.filter((v) => /^en[-_]/i.test(v.lang));
  const female =
    en.find((v) => /zira|samantha|aria|jenny|female|google us english/i.test(v.name)) ||
    en[0] ||
    null;
  const male =
    en.find((v) => /david|mark|guy|daniel|male|alex/i.test(v.name)) ||
    en.find((v) => v !== female) ||
    female;
  return { female, male, fallback: en[0] || null };
}

export function speakTrack(track, { rate = 0.98, onSpeaker, onEnd, onError } = {}) {
  if (!isSpeechSupported() || !track) {
    onError?.("unsupported");
    return;
  }

  stopSpeaking();
  const runId = ++currentRunId;
  const { female, male, fallback } = pickVoices();
  let idx = 0;

  function nextLine() {
    if (runId !== currentRunId) return;
    if (idx >= track.lines.length) {
      onEnd?.();
      return;
    }
    const line = track.lines[idx++];
    const utter = new SpeechSynthesisUtterance(line.text);
    utter.lang = "en-US";
    utter.rate = rate;
    utter.pitch = line.pitch || 1.0;

    if (/woman|student/i.test(line.speaker) && female) utter.voice = female;
    else if (/man|coordinator|professor/i.test(line.speaker) && male) utter.voice = male;
    else if (fallback) utter.voice = fallback;

    onSpeaker?.(line.speaker);
    utter.onend = () => {
      if (runId === currentRunId) setTimeout(nextLine, 280);
    };
    utter.onerror = (ev) => {
      const code = ev?.error || "";
      if (code === "canceled" || code === "interrupted") return;
      if (runId === currentRunId) onError?.(code || "error");
    };
    window.speechSynthesis.speak(utter);
  }

  // Brief delay after cancel() avoids Chromium silently dropping the first utterance
  setTimeout(nextLine, 45);
}

/**
 * Pronounces a single English vocabulary word/phrase clearly (strips parenthetical hints
 * and takes the primary term before "/" so TTS reads cleanly).
 */
export function speakWord(rawWord, { rate = 0.92 } = {}) {
  if (!isSpeechSupported() || !rawWord) return false;
  const clean = String(rawWord)
    .split("/")[0]
    .replace(/\(.*?\)/g, "")
    .trim();
  if (!clean) return false;

  stopSpeaking();
  const runId = ++currentRunId;
  const { female, fallback } = pickVoices();

  setTimeout(() => {
    if (runId !== currentRunId) return;
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = "en-US";
    utter.rate = rate;
    if (female) utter.voice = female;
    else if (fallback) utter.voice = fallback;
    window.speechSynthesis.speak(utter);
  }, 35);

  return true;
}
