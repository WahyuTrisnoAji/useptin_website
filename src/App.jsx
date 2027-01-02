import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { version as APP_VERSION } from "../package.json";
import {
  loadState,
  saveState,
  normalizeState,
  mergeProfileStates,
  loadAuthSession,
  saveAuthSession
} from "./lib/storage.js";
import {
  getFallbackMeta,
  fetchMeta,
  fetchDictionary,
  fetchQuizBundle,
  fetchQuestionsByIds,
  sendAttempts,
  fetchMyProfile,
  syncProfileState,
  logoutProfile,
  fetchTestHistory,
  saveTestHistory,
  fetchTestHistoryDetail,
  deleteTestHistoryItem,
  clearAllTestHistory
} from "./lib/api.js";
import { calcUseptScore, clampTargetScore } from "./lib/scoring.js";
import { stopSpeaking } from "./lib/speech.js";
import Navbar from "./components/Navbar.jsx";
import TargetModal from "./components/TargetModal.jsx";
import ProfileModal from "./components/ProfileModal.jsx";
import AiChatDrawer from "./components/AiChatDrawer.jsx";
import PracticeHome from "./components/PracticeHome.jsx";
import QuizWorkspace from "./components/QuizWorkspace.jsx";
import SessionClosing from "./components/SessionClosing.jsx";
import EvaluationSheet from "./components/EvaluationSheet.jsx";
import VocabView from "./components/VocabView.jsx";
import MistakeNotebook from "./components/MistakeNotebook.jsx";
import ReferenceView from "./components/ReferenceView.jsx";
import TutorChatView from "./components/TutorChatView.jsx";
import SiteFooter from "./components/SiteFooter.jsx";

const TOPIC_LABELS = {
  mixed: "Latihan Campuran",
  structure: "Melengkapi Kalimat",
  written: "Cari Kata Salah",
  listening: "Mendengarkan",
  reading: "Pemahaman Bacaan",
  tryout: "Simulasi Tryout",
  wrong: "Ulangi Soal Salah"
};

function getOrCreateClientId() {
  try {
    let cid = localStorage.getItem("usept_client_id");
    if (!cid) {
      cid = "u_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      localStorage.setItem("usept_client_id", cid);
    }
    return cid;
  } catch {
    return "anon";
  }
}

export default function App() {
  const [auth, setAuth] = useState(() => loadAuthSession());
  const [state, setState] = useState(() => loadState(loadAuthSession()?.username || null));
  const [syncStatus, setSyncStatus] = useState(() => (loadAuthSession()?.token ? "saved" : "idle"));
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [meta, setMeta] = useState(() => getFallbackMeta());
  const [dictionary, setDictionary] = useState([]);
  const [activeView, setActiveView] = useState("practice");
  const [targetModalOpen, setTargetModalOpen] = useState(false);
  const [loadingQuiz, setLoadingQuiz] = useState(false);
  const [session, setSession] = useState(null);
  const [evalResult, setEvalResult] = useState(null);
  const [dbHistory, setDbHistory] = useState([]);
  const [openingHistoryId, setOpeningHistoryId] = useState(null);
  const [mistakeBundle, setMistakeBundle] = useState({ questions: [], passages: {}, tracks: {} });
  const [seedTutorReview, setSeedTutorReview] = useState(null);
  const [toast, setToast] = useState("");
  const clientId = useMemo(() => getOrCreateClientId(), []);

  // Guards to avoid echoing initial server hydration back as an immediate PUT
  const hydratingProfileRef = useRef(Boolean(loadAuthSession()?.token));
  const skipNextSyncRef = useRef(false);

  // Pull latest server profile on startup when user has a saved session token
  useEffect(() => {
    const token = auth?.token;
    if (!token) {
      hydratingProfileRef.current = false;
      return;
    }
    let alive = true;
    hydratingProfileRef.current = true;
    fetchMyProfile(token)
      .then((res) => {
        if (!alive) return;
        const localSaved = loadState(res.user.username);
        const merged = mergeProfileStates(localSaved, res.state);
        const localHadMore =
          Object.keys(merged.questionStats).length >
            Object.keys(normalizeState(res.state).questionStats).length ||
          (merged.seenIds?.length || 0) > (normalizeState(res.state).seenIds?.length || 0);
        skipNextSyncRef.current = !localHadMore;
        saveState(merged, res.user.username);
        setState(merged);
        const updatedAuth = {
          token,
          username: res.user.username,
          updatedAt: res.user.updatedAt
        };
        saveAuthSession(updatedAuth);
        setAuth(updatedAuth);
        setSyncStatus("saved");
      })
      .catch((err) => {
        if (!alive) return;
        if (err?.status === 401) {
          saveAuthSession(null);
          setAuth(null);
          setState(loadState(null));
          setSyncStatus("idle");
          setToast("Sesi profil berakhir, silakan masuk kembali.");
        } else {
          setSyncStatus("offline");
        }
      })
      .finally(() => {
        if (alive) hydratingProfileRef.current = false;
      });
    return () => {
      alive = false;
    };
  }, []);

  // Load persistent test history from Turso / SQLite database on startup & account change
  const refreshDbHistory = useCallback(
    async (overrideToken = undefined) => {
      const tk = overrideToken !== undefined ? overrideToken : auth?.token || null;
      const items = await fetchTestHistory({ token: tk, clientId });
      if (Array.isArray(items)) {
        setDbHistory(items);
      }
    },
    [auth?.token, clientId]
  );

  useEffect(() => {
    refreshDbHistory();
  }, [refreshDbHistory]);

  // Load lightweight metadata + dictionary from Backend API
  useEffect(() => {
    let alive = true;
    Promise.all([fetchMeta(), fetchDictionary()]).then(([m, dict]) => {
      if (!alive) return;
      setMeta(m);
      setDictionary(dict);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Hydrate Mistake Notebook items from Backend API when user opens Catatan
  const mistakeAndNoteIds = useMemo(() => {
    const ids = new Set();
    for (const [id, st] of Object.entries(state.questionStats)) {
      if (st?.lastCorrect === false) ids.add(id);
    }
    for (const [id, txt] of Object.entries(state.personalNotes)) {
      if (String(txt || "").trim()) ids.add(id);
    }
    return Array.from(ids);
  }, [state.questionStats, state.personalNotes]);

  useEffect(() => {
    if (activeView !== "mistakes") return;
    let alive = true;
    fetchQuestionsByIds(mistakeAndNoteIds).then((bundle) => {
      if (alive) {
        setMistakeBundle({
          questions: bundle.questions || [],
          passages: bundle.passages || {},
          tracks: bundle.tracks || {}
        });
      }
    });
    return () => {
      alive = false;
    };
  }, [activeView, mistakeAndNoteIds]);

  const globalDictMap = useMemo(() => {
    const map = new Map();
    for (const entry of dictionary) {
      if (!entry?.word || !entry?.meaning) continue;
      const parts = entry.word
        .split("/")
        .map((p) => p.replace(/\(.*?\)/g, "").trim())
        .filter(Boolean);
      for (const part of parts) {
        const key = part.toLowerCase();
        if (key.length >= 3 && !map.has(key)) {
          map.set(key, { word: part, meaning: entry.meaning });
        }
      }
    }
    return map;
  }, [dictionary]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", state.theme === "dark");
    saveState(state, auth?.username || null);

    if (!auth?.token || hydratingProfileRef.current) return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }

    setSyncStatus("saving");
    const timer = setTimeout(() => {
      syncProfileState(auth.token, state)
        .then((res) => {
          setSyncStatus("saved");
          setAuth((prev) => {
            if (!prev) return prev;
            const next = { ...prev, updatedAt: res.updatedAt || new Date().toISOString() };
            saveAuthSession(next);
            return next;
          });
        })
        .catch((err) => {
          if (err?.status === 401) {
            saveAuthSession(null);
            setAuth(null);
            setSyncStatus("idle");
            setToast("Sesi profil berakhir, silakan masuk kembali.");
          } else {
            setSyncStatus("offline");
          }
        });
    }, 550);

    return () => clearTimeout(timer);
  }, [state, auth?.token, auth?.username]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const showToast = useCallback((msg) => setToast(msg), []);

  const wrongIds = useMemo(
    () => Object.keys(state.questionStats).filter((id) => state.questionStats[id]?.lastCorrect === false),
    [state.questionStats]
  );

  const doneCount = useMemo(() => Object.keys(state.questionStats).length, [state.questionStats]);

  const allSeenIds = useMemo(
    () => [...new Set([...Object.keys(state.questionStats), ...(state.seenIds || [])])],
    [state.questionStats, state.seenIds]
  );

  const handleMarkQuestionsSeen = useCallback(
    (ids = [], cycleReset = false) => {
      const clean = (ids || []).map((x) => String(x || "").trim()).filter(Boolean);
      if (clean.length === 0) return;
      setState((prev) => ({
        ...prev,
        seenIds: [...new Set([...(prev.seenIds || []), ...clean])]
      }));
      if (cycleReset) {
        showToast("Semua soal unik di kategori ini sudah habis terpakai — mulai putaran acak baru!");
      }
    },
    [showToast]
  );

  // Estimate USEPT score from tracked per-section stats stored on questionStats
  const estScore = useMemo(() => {
    const entries = Object.values(state.questionStats);
    if (entries.length === 0) return null;

    const bucket = (secs, fallback) => {
      let att = 0;
      let ok = 0;
      for (const st of entries) {
        if (st.section && secs.includes(st.section)) {
          att += st.attempts || 0;
          ok += st.correct || 0;
        }
      }
      return att > 0 ? ok / att : fallback;
    };

    const pL = bucket(["listening"], 0.48);
    const pS = bucket(["structure", "written"], 0.45);
    const pR = bucket(["reading"], 0.55);
    return calcUseptScore(Math.round(pL * 50), Math.round(pS * 40), Math.round(pR * 50)).total;
  }, [state.questionStats]);

  const isWordSaved = useCallback(
    (word) => {
      const needle = String(word || "").trim().toLowerCase();
      return state.vocab.some((v) => v.word.trim().toLowerCase() === needle);
    },
    [state.vocab]
  );

  const handleSaveWord = useCallback(
    (word, meaning, category = "Umum") => {
      const cleanW = String(word || "").trim();
      const cleanM = String(meaning || "").trim();
      if (!cleanW || !cleanM) return false;
      if (isWordSaved(cleanW)) {
        showToast(`"${cleanW}" sudah ada di kosakata`);
        return false;
      }
      setState((prev) => ({
        ...prev,
        vocab: [
          {
            id: `v_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            word: cleanW,
            meaning: cleanM,
            category,
            mastered: false
          },
          ...prev.vocab
        ]
      }));
      showToast(`"${cleanW}" disimpan ke Buku Kosakata`);
      return true;
    },
    [isWordSaved, showToast]
  );

  const handleToggleMastered = useCallback((id) => {
    setState((prev) => ({
      ...prev,
      vocab: prev.vocab.map((v) => (v.id === id ? { ...v, mastered: !v.mastered } : v))
    }));
  }, []);

  const handleDeleteWord = useCallback((id) => {
    setState((prev) => ({
      ...prev,
      vocab: prev.vocab.filter((v) => v.id !== id)
    }));
  }, []);

  const handleChangeTargetScore = useCallback((nextVal) => {
    const clean = clampTargetScore(nextVal);
    setState((prev) => ({ ...prev, targetScore: clean }));
  }, []);

  const handleSavePersonalNote = useCallback((qid, text) => {
    setState((prev) => ({
      ...prev,
      personalNotes: { ...prev.personalNotes, [qid]: text }
    }));
  }, []);

  const handleRecordTutorRound = useCallback(
    ({ questions = [], answers = {}, label = "Tutor Chat", topic = "mixed", difficulty = "all" }) => {
      if (!questions.length) return;
      const correctLocal = questions.filter((q) => answers[q.id] === q.answer).length;
      const attemptPayload = questions.map((q) => ({
        questionId: q.id,
        selectedAnswer: answers[q.id] || null,
        isCorrect: answers[q.id] === q.answer
      }));
      sendAttempts(auth?.username || clientId, attemptPayload);

      // Persist full round to database immediately so it can be reviewed later even after closing browser
      saveTestHistory({
        token: auth?.token || null,
        clientId,
        entry: {
          label,
          topic,
          studyMode: "learn",
          difficulty,
          correctCount: correctLocal,
          questionIds: questions.map((q) => q.id),
          answers,
          estScore: null,
          durationSec: 0,
          bestStreak: 0
        }
      }).then((savedItem) => {
        if (savedItem) {
          setDbHistory((prev) => [savedItem, ...prev.filter((x) => x.id !== savedItem.id)]);
        }
      });

      setState((prev) => {
        const nextStats = { ...prev.questionStats };
        for (const q of questions) {
          const userAns = answers[q.id] || null;
          const isRight = userAns === q.answer;
          const cur = nextStats[q.id] || {
            attempts: 0,
            correct: 0,
            lastCorrect: false,
            section: q.section
          };
          nextStats[q.id] = {
            attempts: cur.attempts + 1,
            correct: cur.correct + (isRight ? 1 : 0),
            lastCorrect: isRight,
            section: q.section
          };
        }

        const dateStr = new Date().toLocaleString("id-ID", {
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit"
        });

        const nextState = {
          ...prev,
          questionStats: nextStats,
          seenIds: [...new Set([...(prev.seenIds || []), ...questions.map((q) => q.id)])],
          history: [
            ...prev.history,
            { label, date: dateStr, correct: correctLocal, total: questions.length, estScore: null }
          ]
        };

        // Flush profile sync immediately so closing tab right after finishing never loses data
        if (auth?.token) {
          syncProfileState(auth.token, nextState).catch(() => {});
        }
        return nextState;
      });
    },
    [auth?.token, auth?.username, clientId]
  );

  const finalizeSession = useCallback(
    (activeSess) => {
      if (!activeSess) return;
      stopSpeaking();

      const { questions, tracks, passages, answers, label, topic, config, startedAt, studyMode } = activeSess;
      const correctLocal = questions.filter((q) => answers[q.id] === q.answer).length;

      let bestStreak = 0;
      let curStreak = 0;
      for (const q of questions) {
        if (answers[q.id] === q.answer) {
          curStreak += 1;
          if (curStreak > bestStreak) bestStreak = curStreak;
        } else {
          curStreak = 0;
        }
      }
      const durationSec = Math.max(1, Math.round((Date.now() - (startedAt || Date.now())) / 1000));

      let estLocal = null;
      let sectionBreakdown = null;
      if (topic === "tryout") {
        const buildSecStat = (secs, maxRaw) => {
          const sub = questions.filter((q) => secs.includes(q.section));
          const ok = sub.filter((q) => answers[q.id] === q.answer).length;
          const scaledRaw =
            sub.length === maxRaw
              ? ok
              : Math.round((sub.length ? ok / sub.length : 0) * maxRaw);
          return { correct: ok, total: sub.length, scaledRaw };
        };
        const lStat = buildSecStat(["listening"], 50);
        const sStat = buildSecStat(["structure", "written"], 40);
        const rStat = buildSecStat(["reading"], 50);
        const scoreObj = calcUseptScore(lStat.scaledRaw, sStat.scaledRaw, rStat.scaledRaw);
        estLocal = scoreObj.total;
        sectionBreakdown = {
          listening: { correct: lStat.correct, total: lStat.total, scale: scoreObj.sL },
          structure: { correct: sStat.correct, total: sStat.total, scale: scoreObj.sS },
          reading: { correct: rStat.correct, total: rStat.total, scale: scoreObj.sR },
          totalScore: scoreObj.total,
          isFull: questions.length >= 140
        };
      }

      const attemptPayload = questions.map((q) => ({
        questionId: q.id,
        selectedAnswer: answers[q.id] || null,
        isCorrect: answers[q.id] === q.answer
      }));
      sendAttempts(auth?.username || clientId, attemptPayload);

      // Persist complete test session to Turso / SQLite database immediately!
      saveTestHistory({
        token: auth?.token || null,
        clientId,
        entry: {
          label,
          topic: topic || "mixed",
          studyMode: studyMode || config?.studyMode || "learn",
          difficulty: config?.difficulty || "all",
          correctCount: correctLocal,
          questionIds: questions.map((q) => q.id),
          answers,
          estScore: estLocal,
          sectionBreakdown,
          durationSec,
          bestStreak
        }
      }).then((savedItem) => {
        if (savedItem) {
          setDbHistory((prev) => [savedItem, ...prev.filter((x) => x.id !== savedItem.id)]);
        }
      });

      setState((prev) => {
        const nextStats = { ...prev.questionStats };
        for (const q of questions) {
          const userAns = answers[q.id] || null;
          const isRight = userAns === q.answer;
          const cur = nextStats[q.id] || { attempts: 0, correct: 0, lastCorrect: false, section: q.section };
          nextStats[q.id] = {
            attempts: cur.attempts + 1,
            correct: cur.correct + (isRight ? 1 : 0),
            lastCorrect: isRight,
            section: q.section
          };
        }

        const dateStr = new Date().toLocaleString("id-ID", {
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit"
        });

        const nextState = {
          ...prev,
          questionStats: nextStats,
          seenIds: [...new Set([...(prev.seenIds || []), ...questions.map((q) => q.id)])],
          history: [
            ...prev.history,
            { label, date: dateStr, correct: correctLocal, total: questions.length, estScore: estLocal }
          ]
        };

        if (auth?.token) {
          syncProfileState(auth.token, nextState).catch(() => {});
        }
        return nextState;
      });

      setEvalResult({
        stage: "closing",
        fromHistory: false,
        focusQuestionId: null,
        label,
        config: config || { studyMode: "learn", topic: topic || "mixed", count: questions.length, difficulty: "all" },
        questions,
        tracks: tracks || {},
        passages: passages || {},
        answers,
        correctCount: correctLocal,
        estScore: estLocal,
        sectionBreakdown,
        durationSec,
        bestStreak
      });
      setSession(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [auth?.token, auth?.username, clientId]
  );

  async function handleOpenHistoryEvaluation(historyId) {
    if (!historyId || openingHistoryId) return;
    setOpeningHistoryId(historyId);
    try {
      const ev = await fetchTestHistoryDetail({
        token: auth?.token || null,
        clientId,
        historyId
      });
      if (!ev.questions || ev.questions.length === 0) {
        showToast("Soal pada riwayat ini tidak ditemukan.");
        return;
      }
      stopSpeaking();
      setActiveView("practice");
      setEvalResult({
        stage: "review",
        fromHistory: true,
        focusQuestionId: null,
        label: ev.label,
        config: {
          studyMode: ev.studyMode || "learn",
          topic: ev.topic || "mixed",
          count: ev.questions.length,
          difficulty: ev.difficulty || "all"
        },
        questions: ev.questions,
        tracks: ev.tracks || {},
        passages: ev.passages || {},
        answers: ev.answers || {},
        correctCount: ev.correctCount,
        estScore: ev.estScore,
        sectionBreakdown: ev.sectionBreakdown || null,
        durationSec: ev.durationSec || 0,
        bestStreak: ev.bestStreak || 0
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      showToast(err?.message || "Gagal membuka riwayat evaluasi.");
    } finally {
      setOpeningHistoryId(null);
    }
  }

  async function handleDeleteHistoryItem(historyId) {
    if (!historyId) return;
    try {
      await deleteTestHistoryItem({ token: auth?.token || null, clientId, historyId });
      setDbHistory((prev) => prev.filter((item) => item.id !== historyId));
      showToast("Riwayat tes dihapus");
    } catch {
      showToast("Gagal menghapus riwayat tes");
    }
  }

  async function handleClearAllHistory() {
    try {
      await clearAllTestHistory({ token: auth?.token || null, clientId });
      setDbHistory([]);
      setState((prev) => ({ ...prev, history: [] }));
      showToast("Semua riwayat tes berhasil dihapus");
    } catch {
      showToast("Gagal menghapus semua riwayat");
    }
  }

  function handleAuthSuccess({ token, user, state: serverState, mode }) {
    const nextAuth = {
      token,
      username: user.username,
      updatedAt: user.updatedAt
    };
    const nextState = normalizeState(serverState);
    hydratingProfileRef.current = false;
    skipNextSyncRef.current = true;
    saveAuthSession(nextAuth);
    saveState(nextState, user.username);
    setAuth(nextAuth);
    setState(nextState);
    setSyncStatus("saved");
    setEvalResult(null);
    setProfileModalOpen(false);
    refreshDbHistory(token);
    showToast(
      mode === "register"
        ? `Profil @${user.username} siap & progres tersimpan!`
        : `Selamat datang kembali, @${user.username}!`
    );
  }

  async function handleManualSync() {
    if (!auth?.token) return;
    setSyncStatus("saving");
    try {
      const res = await syncProfileState(auth.token, state);
      const next = { ...auth, updatedAt: res.updatedAt || new Date().toISOString() };
      saveAuthSession(next);
      setAuth(next);
      setSyncStatus("saved");
      showToast("Progres tersinkron ke server");
    } catch {
      setSyncStatus("offline");
      showToast("Gagal sinkron, progres tetap aman di perangkat ini");
    }
  }

  async function handleLogout() {
    if (auth?.token) {
      await syncProfileState(auth.token, state).catch(() => {});
      await logoutProfile(auth.token);
    }
    saveAuthSession(null);
    setAuth(null);
    setSyncStatus("idle");
    setEvalResult(null);
    setState(loadState(null));
    setProfileModalOpen(false);
    refreshDbHistory(null);
    showToast("Berhasil keluar. Progres akunmu tetap aman.");
  }

  const timerRunning = Boolean(session && session.remainingSec !== null && session.remainingSec > 0);
  const timerExpired = Boolean(session && session.remainingSec !== null && session.remainingSec <= 0);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setSession((prev) => {
        if (!prev || prev.remainingSec === null || prev.remainingSec <= 0) return prev;
        return { ...prev, remainingSec: prev.remainingSec - 1 };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (!timerExpired || !session) return;
    showToast("Waktu habis — menampilkan hasil latihan");
    finalizeSession(session);
  }, [timerExpired, session, finalizeSession, showToast]);

  async function startPractice({ studyMode, topic, count = 5, difficulty = "all" }) {
    setLoadingQuiz(true);
    try {
      const bundle = await fetchQuizBundle({
        topic,
        count,
        difficulty,
        excludeIds: allSeenIds,
        includeIds: topic === "wrong" ? wrongIds : [],
        stats: state.questionStats,
        token: auth?.token || null,
        clientId
      });

      if (!bundle.questions || bundle.questions.length === 0) {
        showToast(topic === "wrong" ? "Semua soal salah sudah beres!" : "Soal tidak ditemukan untuk pilihan ini.");
        return;
      }

      if (bundle.isOfflineFallback) {
        showToast(
          "Server sedang tidak terjangkau — memakai soal cadangan lokal. Coba refresh jika koneksi sudah normal."
        );
      } else if (topic !== "wrong") {
        handleMarkQuestionsSeen(
          bundle.questions.map((q) => q.id),
          Boolean(bundle.cycleReset)
        );
      }

      stopSpeaking();
      const isFullUsept = topic === "tryout" && bundle.questions.length >= 100;
      const baseLabel =
        topic === "tryout"
          ? isFullUsept
            ? "Simulasi USEPT Asli · 140 Soal"
            : `Mini-Tryout · ${bundle.questions.length} Soal`
          : TOPIC_LABELS[topic] || "Latihan";

      const durationSec =
        studyMode === "exam"
          ? isFullUsept
            ? 115 * 60
            : Math.max(5, bundle.questions.length) * 60
          : null;

      setEvalResult(null);
      setActiveView("practice");
      setSession({
        studyMode,
        topic,
        config: { studyMode, topic, count, difficulty },
        startedAt: Date.now(),
        label: baseLabel,
        questions: bundle.questions,
        tracks: bundle.tracks || {},
        passages: bundle.passages || {},
        answers: {},
        index: 0,
        trackPlays: {},
        remainingSec: durationSec
      });
      window.scrollTo({ top: 0 });
    } finally {
      setLoadingQuiz(false);
    }
  }

  function retrySessionMistakes(res) {
    if (!res) return;
    const missed = (res.questions || []).filter((q) => res.answers?.[q.id] !== q.answer);
    if (missed.length === 0) return;
    stopSpeaking();
    setEvalResult(null);
    setActiveView("practice");
    setSession({
      studyMode: "learn",
      topic: "wrong",
      config: res.config || { studyMode: "learn", topic: "mixed", count: 5, difficulty: "all" },
      startedAt: Date.now(),
      label: `Ulangi yang Salah (${missed.length} soal)`,
      questions: missed,
      tracks: res.tracks || {},
      passages: res.passages || {},
      answers: {},
      index: 0,
      trackPlays: {},
      remainingSec: null
    });
    window.scrollTo({ top: 0 });
  }

  function handleAnswer(qId, letter) {
    setSession((prev) => {
      if (!prev) return prev;
      return { ...prev, answers: { ...prev.answers, [qId]: letter } };
    });
  }

  function handleChangeIndex(nextIdx) {
    stopSpeaking();
    setSession((prev) => (prev ? { ...prev, index: nextIdx } : prev));
  }

  function handleTrackPlayed(trackId) {
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        trackPlays: { ...prev.trackPlays, [trackId]: (prev.trackPlays[trackId] || 0) + 1 }
      };
    });
  }

  if (session) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink)]">
        <QuizWorkspace
          session={session}
          tracks={session.tracks}
          passages={session.passages}
          globalDictMap={globalDictMap}
          authToken={auth?.token || null}
          clientId={clientId}
          personalNotes={state.personalNotes}
          onSavePersonalNote={handleSavePersonalNote}
          isWordSaved={isWordSaved}
          onSaveWord={handleSaveWord}
          onAnswer={handleAnswer}
          onChangeIndex={handleChangeIndex}
          onTrackPlayed={handleTrackPlayed}
          onFinish={() => finalizeSession(session)}
          onExit={() => {
            stopSpeaking();
            setSession(null);
          }}
        />
        {toast && (
          <div className="fixed right-5 bottom-5 z-50 rounded-xl bg-[var(--ink)] px-4 py-2.5 text-xs font-semibold text-[var(--bg-canvas)] shadow-lg">
            {toast}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ink)]">
      <Navbar
        activeView={activeView}
        onSelectView={(view) => {
          stopSpeaking();
          setEvalResult(null);
          setActiveView(view);
        }}
        targetScore={state.targetScore || 400}
        onOpenTargetModal={() => setTargetModalOpen(true)}
        onOpenAiDrawer={() => setAiDrawerOpen(true)}
        auth={auth}
        syncStatus={syncStatus}
        onOpenProfileModal={() => setProfileModalOpen(true)}
        vocabCount={state.vocab.length}
        mistakeCount={wrongIds.length}
        theme={state.theme}
        onToggleTheme={() =>
          setState((prev) => ({ ...prev, theme: prev.theme === "dark" ? "light" : "dark" }))
        }
      />

      <main className={`flex-1 ${activeView === "practice" && (!evalResult || evalResult.stage === "closing") ? "" : "pb-16"}`}>
        {activeView === "practice" &&
          (evalResult ? (
            evalResult.stage === "closing" ? (
              <SessionClosing
                result={evalResult}
                globalEstScore={estScore}
                targetScore={state.targetScore || 400}
                loadingQuiz={loadingQuiz}
                onOpenReview={(qid) => {
                  setEvalResult((prev) =>
                    prev ? { ...prev, stage: "review", focusQuestionId: qid || null } : null
                  );
                  if (!qid) window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onPlayAgain={() =>
                  startPractice(
                    evalResult.config || {
                      studyMode: "learn",
                      topic: "mixed",
                      count: 5,
                      difficulty: "all"
                    }
                  )
                }
                onRetryMistakes={() => retrySessionMistakes(evalResult)}
                onGoHome={() => {
                  setEvalResult(null);
                  window.scrollTo({ top: 0 });
                }}
              />
            ) : (
              <EvaluationSheet
                result={evalResult}
                tracks={evalResult.tracks || {}}
                passages={evalResult.passages || {}}
                globalDictMap={globalDictMap}
                authToken={auth?.token || null}
                clientId={clientId}
                targetScore={state.targetScore || 400}
                loadingQuiz={loadingQuiz}
                personalNotes={state.personalNotes}
                onSavePersonalNote={handleSavePersonalNote}
                isWordSaved={isWordSaved}
                onSaveWord={handleSaveWord}
                onBackToSummary={
                  evalResult.fromHistory
                    ? null
                    : () => {
                        setEvalResult((prev) =>
                          prev ? { ...prev, stage: "closing", focusQuestionId: null } : null
                        );
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }
                }
                onPlayAgain={() =>
                  startPractice(
                    evalResult.config || {
                      studyMode: "learn",
                      topic: "mixed",
                      count: 5,
                      difficulty: "all"
                    }
                  )
                }
                onNewSession={() => {
                  setEvalResult(null);
                  window.scrollTo({ top: 0 });
                }}
                onReviewWrongInTutor={(reviewBundle) => {
                  setSeedTutorReview(reviewBundle);
                  setEvalResult(null);
                  setActiveView("tutor");
                  window.scrollTo({ top: 0 });
                }}
              />
            )
          ) : (
            <PracticeHome
              meta={meta}
              doneCount={doneCount}
              uniqueSeenCount={allSeenIds.length}
              estScore={estScore}
              targetScore={state.targetScore || 400}
              wrongCount={wrongIds.length}
              history={state.history}
              dbHistory={dbHistory}
              openingHistoryId={openingHistoryId}
              onOpenHistory={handleOpenHistoryEvaluation}
              onDeleteHistory={handleDeleteHistoryItem}
              onClearHistory={handleClearAllHistory}
              loadingQuiz={loadingQuiz}
              onOpenTargetModal={() => setTargetModalOpen(true)}
              onOpenTutorChat={() => {
                setActiveView("tutor");
                window.scrollTo({ top: 0 });
              }}
              onStart={startPractice}
            />
          ))}

        {/* Keep TutorChatView mounted so switching tabs to Vocab/Target preserves the live chat thread */}
        <div className={activeView === "tutor" ? "" : "hidden"}>
          <TutorChatView
            isActive={activeView === "tutor"}
            meta={meta}
            authToken={auth?.token || null}
            authUsername={auth?.username || null}
            clientId={clientId}
            questionStats={state.questionStats}
            seenIds={allSeenIds}
            wrongIds={wrongIds}
            globalDictMap={globalDictMap}
            isWordSaved={isWordSaved}
            onSaveWord={handleSaveWord}
            onMarkQuestionsSeen={handleMarkQuestionsSeen}
            onRecordRoundResult={handleRecordTutorRound}
            seedReviewBundle={seedTutorReview}
            onConsumedSeedReview={() => setSeedTutorReview(null)}
          />
        </div>

        {activeView === "vocab" && (
          <VocabView
            vocab={state.vocab}
            dictionary={dictionary}
            onAddWord={handleSaveWord}
            onToggleMastered={handleToggleMastered}
            onDeleteWord={handleDeleteWord}
          />
        )}

        {activeView === "mistakes" && (
          <MistakeNotebook
            questions={mistakeBundle.questions}
            passages={mistakeBundle.passages}
            tracks={mistakeBundle.tracks}
            globalDictMap={globalDictMap}
            authToken={auth?.token || null}
            clientId={clientId}
            questionStats={state.questionStats}
            personalNotes={state.personalNotes}
            onSavePersonalNote={handleSavePersonalNote}
            isWordSaved={isWordSaved}
            onSaveWord={handleSaveWord}
            onRetryWrong={() =>
              startPractice({
                studyMode: "learn",
                topic: "wrong",
                count: 20,
                difficulty: "all"
              })
            }
          />
        )}

        {activeView === "reference" && (
          <ReferenceView
            manifest={meta}
            targetScore={state.targetScore || 400}
            onChangeTargetScore={handleChangeTargetScore}
            onResetProgress={() => {
              setState((prev) => ({ ...prev, questionStats: {}, seenIds: [], history: [] }));
              showToast("Riwayat nilai & putaran soal berhasil direset");
            }}
          />
        )}
      </main>

      <SiteFooter version={APP_VERSION} />

      <TargetModal
        open={targetModalOpen}
        targetScore={state.targetScore || 400}
        onChangeTargetScore={handleChangeTargetScore}
        onClose={() => setTargetModalOpen(false)}
      />

      <ProfileModal
        open={profileModalOpen}
        auth={auth}
        clientId={clientId}
        syncStatus={syncStatus}
        currentState={state}
        doneCount={doneCount}
        vocabCount={state.vocab.length}
        targetScore={state.targetScore || 400}
        onAuthSuccess={handleAuthSuccess}
        onManualSync={handleManualSync}
        onLogout={handleLogout}
        onClose={() => setProfileModalOpen(false)}
      />

      <AiChatDrawer
        open={aiDrawerOpen}
        authToken={auth?.token || null}
        clientId={clientId}
        onClose={() => setAiDrawerOpen(false)}
      />

      {toast && (
        <div className="no-print fixed right-5 bottom-5 z-50 rounded-xl bg-[var(--ink)] px-4 py-2.5 text-xs font-semibold text-[var(--bg-canvas)] shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
