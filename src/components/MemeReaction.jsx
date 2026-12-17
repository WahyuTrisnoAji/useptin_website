import React, { useState } from "react";
import { Download, Shuffle } from "lucide-react";
import MemeSticker, { renderStickerToPng } from "./MemeSticker.jsx";

const TIER_STICKERS = {
  high: [
    "ayam jago\naja minder\nliat\nkejagoan lo",
    "kasih\nunderstand\nking biar\npeople\npeople know",
    "gampang ini\nmah, sambil\nmerem juga\ngue tidur",
    "di puji tidak\nterbang, tp\nskor emg\nbagus sih"
  ],
  good: [
    "gws\n(gue will\nsurvive)",
    "let's be\nmature,\nmature\nnuwun",
    "kebetulan\nbisa, tp nnti\ndiulang lagi\nbiar aman",
    "Gak\ndendam\ntapi gw\nscreenshot"
  ],
  mid: [
    "jgn ikutin\nsaya, saya\naja ikut\nikutan",
    "di hina tidak\ntumbang, di\npuji tidak\npantas",
    "ini pada\nngejar\napasih di\ndunia ini",
    "fisik bisa di\nrubah\ngrammar cari\ndi pembahasan"
  ],
  low: [
    "i did, did\ntolongin\ndid",
    "hidup itu emg\nbanyak\nmasalah, nah\nmasalahnya\ngua ngantuk",
    "gampang ini\nmah, sambil\nmerem juga\ngue tidur",
    "di hina tidak\ntumbang, di\nuji grammar\ntumbang"
  ]
};

export default function MemeReaction({ pct, correctCount, total }) {
  const tierKey = pct >= 85 ? "high" : pct >= 65 ? "good" : pct >= 45 ? "mid" : "low";
  const pool = TIER_STICKERS[tierKey];
  const [offset, setOffset] = useState(0);
  const [popping, setPopping] = useState(false);

  const stickerText = pool[(correctCount + total + offset) % pool.length];

  function shuffleSticker() {
    setOffset((o) => o + 1);
    setPopping(true);
    setTimeout(() => setPopping(false), 260);
  }

  function handleDownload() {
    renderStickerToPng(stickerText, `useptin · ${correctCount}/${total} (${pct}%)`);
  }

  return (
    <div className="flex shrink-0 flex-col items-center gap-2.5">
      <div className={popping ? "animate-pop" : "animate-fade-up"}>
        <MemeSticker
          text={stickerText}
          size="sm"
          onClick={shuffleSticker}
          title="Klik untuk ganti stiker"
          className="-rotate-1 hover:rotate-0 transition-transform"
        />
      </div>

      <div className="no-print flex items-center gap-2.5 text-xs">
        <button
          type="button"
          onClick={shuffleSticker}
          className="inline-flex items-center gap-1 font-medium text-[var(--ink-muted)] hover:text-[var(--brand)] cursor-pointer"
        >
          <Shuffle className="h-3.5 w-3.5" />
          <span>Ganti</span>
        </button>
        <span className="text-[var(--border-strong)]">·</span>
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center gap-1 font-semibold text-[var(--brand)] hover:underline cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Simpan PNG</span>
        </button>
      </div>
    </div>
  );
}
