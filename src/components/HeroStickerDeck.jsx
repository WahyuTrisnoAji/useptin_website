import React, { useState } from "react";
import { Shuffle } from "lucide-react";
import { StickerSwipeDeck } from "./ui/MotionPrimitives.jsx";

const HERO_STICKERS = [
  "gampang ini\nmah, sambil\nmerem juga\ngue tidur",
  "gws\n(gue will\nsurvive)",
  "jgn ikutin\nsaya, saya\naja ikut\nikutan",
  "ayam jago\naja minder\nliat\nkejagoan lo",
  "hidup itu emg\nbanyak\nmasalah, nah\nmasalahnya\ngua ngantuk",
  "kasih\nunderstand\nking biar\npeople\npeople know",
  "i did, did\ntolongin\ndid",
  "let's be\nmature,\nmature\nnuwun",
  "Gak\ndendam\ntapi gw\nscreenshot",
  "ini pada\nngejar\napasih di\ndunia ini"
];

export default function HeroStickerDeck() {
  const [idx, setIdx] = useState(0);
  const next = () => setIdx((i) => (i + 1) % HERO_STICKERS.length);

  return (
    <div className="relative mx-auto flex flex-col items-center">
      <StickerSwipeDeck
        stickers={HERO_STICKERS}
        activeIndex={idx}
        onNext={next}
        size="lg"
      />

      <button
        type="button"
        onClick={next}
        className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-faint)] hover:text-[var(--ink)] transition-colors cursor-pointer"
      >
        <Shuffle className="h-3.5 w-3.5" />
        <span>
          geser atau klik stiker ({(idx % HERO_STICKERS.length) + 1}/{HERO_STICKERS.length})
        </span>
      </button>
    </div>
  );
}
