import React, { useRef } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform
} from "motion/react";
import MemeSticker from "../MemeSticker.jsx";

/**
 * Motion Primitives–inspired SlidingNumber (odometer vertical digit reel).
 * Individual digits roll smoothly on change with crisp spring physics.
 */
export function SlidingNumber({ value, padStart = false, className = "" }) {
  const num = Number.isFinite(Number(value)) ? Math.round(Number(value)) : 0;
  const raw = Math.abs(num).toString();
  const str = padStart && raw.length < 2 ? `0${raw}` : raw;
  const isNeg = num < 0;

  return (
    <span className={`inline-flex items-baseline tabular-nums ${className}`}>
      {isNeg && <span>-</span>}
      {str.split("").map((digit, idx) => (
        <span
          key={`pos-${str.length - idx}`}
          className="relative inline-flex h-[1.15em] overflow-hidden align-baseline"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={digit}
              initial={{ y: "85%", opacity: 0 }}
              animate={{ y: "0%", opacity: 1 }}
              exit={{ y: "-85%", opacity: 0 }}
              transition={{ type: "spring", stiffness: 360, damping: 28, mass: 0.7 }}
              className="inline-block leading-[1.15]"
            >
              {digit}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}

/**
 * Motion Primitives–inspired TransitionPanel.
 * Fluid micro-blur & slide transition between tabbed content or quiz steps.
 */
export function TransitionPanel({ activeKey, className = "", children }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={activeKey}
        initial={{ opacity: 0, y: 6, filter: "blur(3px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        exit={{ opacity: 0, y: -4, filter: "blur(2px)" }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * Skiper UI (skiper48) + React Bits (Card Swap) inspired draggable/flickable
 * 3-card WA sticker deck with real spring physics.
 * Swipe left/right or tap to cycle the front sticker to the back of the stack.
 */
function DraggableTopSticker({ text, size, onSwipeNext }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-180, 0, 180], [-14, -1.2, 14]);
  const opacity = useTransform(x, [-220, -130, 0, 130, 220], [0.45, 0.92, 1, 0.92, 0.45]);
  const draggedRef = useRef(false);

  return (
    <motion.div
      style={{ x, rotate, opacity }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      whileDrag={{ scale: 1.02, cursor: "grabbing" }}
      whileHover={{ scale: 1.01 }}
      onDragStart={() => {
        draggedRef.current = true;
      }}
      onDragEnd={(_, info) => {
        const swiped = Math.abs(info.offset.x) > 72 || Math.abs(info.velocity.x) > 360;
        if (swiped) {
          onSwipeNext();
        }
        setTimeout(() => {
          draggedRef.current = false;
        }, 40);
      }}
      onClick={() => {
        if (!draggedRef.current) onSwipeNext();
      }}
      initial={{ scale: 0.93, y: 10, opacity: 0, rotate: 3 }}
      animate={{ scale: 1, y: 0, opacity: 1, rotate: -1.2 }}
      exit={{ x: 160, rotate: 12, opacity: 0, transition: { duration: 0.2 } }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
      className="relative z-20 cursor-grab select-none touch-pan-y"
      title="Geser (swipe) atau klik untuk ganti stiker"
    >
      <MemeSticker text={text} size={size} />
    </motion.div>
  );
}

export function StickerSwipeDeck({
  stickers,
  activeIndex,
  onNext,
  size = "lg"
}) {
  const len = stickers.length;
  const i0 = ((activeIndex % len) + len) % len;
  const i1 = (i0 + 1) % len;
  const i2 = (i0 + 2) % len;

  return (
    <div className="relative flex items-center justify-center py-3">
      {/* 3rd depth card */}
      <motion.div
        key={`back2-${i2}`}
        aria-hidden="true"
        animate={{ scale: 0.9, y: 12, rotate: -4.2, opacity: 0.45 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
        className="pointer-events-none absolute z-0"
      >
        <MemeSticker text={stickers[i2]} size={size} />
      </motion.div>

      {/* 2nd depth card */}
      <motion.div
        key={`back1-${i1}`}
        aria-hidden="true"
        animate={{ scale: 0.95, y: 6, rotate: 3.6, opacity: 0.78 }}
        transition={{ type: "spring", stiffness: 280, damping: 24 }}
        className="pointer-events-none absolute z-10"
      >
        <MemeSticker text={stickers[i1]} size={size} />
      </motion.div>

      {/* Front interactive swipeable card */}
      <AnimatePresence mode="popLayout" initial={false}>
        <DraggableTopSticker
          key={`front-${i0}-${activeIndex}`}
          text={stickers[i0]}
          size={size}
          onSwipeNext={onNext}
        />
      </AnimatePresence>
    </div>
  );
}
