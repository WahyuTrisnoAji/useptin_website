import React from "react";

/**
 * Splits sticker text into lines. Respects explicit "\n" breaks when provided
 * (so curated stickers match exact WA/Brat justification), otherwise wraps by
 * character budget so no line ever overflows the square card.
 */
function parseStickerLines(text) {
  const raw = String(text || "").trim();
  if (!raw) return [[]];

  if (raw.includes("\n")) {
    return raw
      .split("\n")
      .map((line) => line.trim().split(/\s+/).filter(Boolean))
      .filter((words) => words.length > 0);
  }

  const words = raw.split(/\s+/);
  const len = raw.length;
  const maxChars = len <= 22 ? 9 : len <= 36 ? 11 : len <= 50 ? 12 : 14;
  const lines = [];
  let current = [];
  let curLen = 0;

  for (const w of words) {
    const added = current.length === 0 ? w.length : curLen + 1 + w.length;
    if (added <= maxChars || current.length === 0) {
      current.push(w);
      curLen = added;
    } else {
      lines.push(current);
      current = [w];
      curLen = w.length;
    }
  }
  if (current.length) lines.push(current);
  return lines;
}

/**
 * Draws the WA/Brat typographic sticker inside a target rectangle on an existing 2D canvas context.
 */
function drawStickerBlock(ctx, text, boxX, boxY, boxSize, footerNote = "") {
  ctx.save();
  // Off-white square card with rounded corners
  const r = Math.round(boxSize * 0.045);
  ctx.beginPath();
  ctx.moveTo(boxX + r, boxY);
  ctx.lineTo(boxX + boxSize - r, boxY);
  ctx.quadraticCurveTo(boxX + boxSize, boxY, boxX + boxSize, boxY + r);
  ctx.lineTo(boxX + boxSize, boxY + boxSize - r);
  ctx.quadraticCurveTo(boxX + boxSize, boxY + boxSize, boxX + boxSize - r, boxY + boxSize);
  ctx.lineTo(boxX + r, boxY + boxSize);
  ctx.quadraticCurveTo(boxX, boxY + boxSize, boxX, boxY + boxSize - r);
  ctx.lineTo(boxX, boxY + r);
  ctx.quadraticCurveTo(boxX, boxY, boxX + r, boxY);
  ctx.closePath();

  ctx.fillStyle = "#F6F6F6";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#E2E2E2";
  ctx.stroke();

  const pad = Math.round(boxSize * 0.075);
  const maxWidth = boxSize - pad * 2;
  const lines = parseStickerLines(text);

  let fontSize = Math.round(boxSize * 0.15);
  while (fontSize >= 18) {
    ctx.font = `400 ${fontSize}px Arial, Helvetica, sans-serif`;
    const widest = Math.max(
      ...lines.map((row) => {
        const wordsW = row.reduce((sum, w) => sum + ctx.measureText(w).width * 0.92, 0);
        const minGaps = Math.max(0, row.length - 1) * (fontSize * 0.2);
        return wordsW + minGaps;
      })
    );
    const blockH = lines.length * fontSize * 1.1;
    if (widest <= maxWidth && blockH <= boxSize - pad * 2.2) break;
    fontSize -= 2;
  }

  ctx.save();
  ctx.filter = "blur(0.8px)";
  ctx.fillStyle = "#141414";
  ctx.font = `400 ${fontSize}px Arial, Helvetica, sans-serif`;
  ctx.textBaseline = "top";

  const lineH = fontSize * 1.1;
  const blockH = lines.length * lineH;
  const startY = boxY + Math.max(pad, (boxSize - blockH) / 2 - (footerNote ? 8 : 0));

  lines.forEach((lineWords, rowIdx) => {
    const y = startY + rowIdx * lineH;
    if (lineWords.length === 1) {
      ctx.save();
      ctx.translate(boxX + pad, y);
      ctx.scale(0.92, 1);
      ctx.fillText(lineWords[0], 0, 0);
      ctx.restore();
      return;
    }

    const widths = lineWords.map((w) => ctx.measureText(w).width * 0.92);
    const sumW = widths.reduce((a, b) => a + b, 0);
    const gap = Math.max(6, (maxWidth - sumW) / (lineWords.length - 1));
    let x = boxX + pad;

    lineWords.forEach((w, wi) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(0.92, 1);
      ctx.fillText(w, 0, 0);
      ctx.restore();
      x += widths[wi] + gap;
    });
  });

  ctx.restore();

  if (footerNote) {
    ctx.fillStyle = "#9A9A9A";
    ctx.font = "400 14px Arial, Helvetica, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(footerNote, boxX + boxSize - 18, boxY + boxSize - 14);
  }

  ctx.restore();
}

/**
 * Renders the exact WA/Brat typographic sticker to a 512x512 PNG download.
 */
export function renderStickerToPng(text, footerNote = "") {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#F6F6F6";
  ctx.fillRect(0, 0, size, size);
  drawStickerBlock(ctx, text, 0, 0, size, footerNote);

  const link = document.createElement("a");
  link.download = "stiker-useptin.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}

/**
 * Renders a shareable 720x720 session report card PNG (useptin score + WA sticker)
 * ready to drop into campus WhatsApp groups or IG Stories.
 */
export function renderReportCardToPng({
  stickerText,
  label,
  correctCount,
  total,
  pct,
  durationText,
  estScore,
  targetScore
}) {
  const size = 720;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Clean Ice-Blue canvas + Cobalt top bar
  ctx.fillStyle = "#F3F7FF";
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = "#1652F0";
  ctx.fillRect(0, 0, size, 128);

  // Header brand + session label
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 30px 'Plus Jakarta Sans', Arial, sans-serif";
  ctx.textBaseline = "top";
  ctx.fillText("useptin", 44, 34);

  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.font = "500 18px 'Plus Jakarta Sans', Arial, sans-serif";
  ctx.fillText(label || "Sesi Latihan", 44, 74);

  // Top-right accuracy badge
  ctx.textAlign = "right";
  ctx.fillStyle = "#FACC15";
  ctx.font = "800 44px 'Plus Jakarta Sans', Arial, sans-serif";
  ctx.fillText(`${pct}%`, size - 44, 28);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "600 17px 'Plus Jakarta Sans', Arial, sans-serif";
  ctx.fillText(`${correctCount} / ${total} benar`, size - 44, 80);
  ctx.textAlign = "left";

  // Centered WA sticker centerpiece with subtle natural tilt
  ctx.save();
  ctx.translate(size / 2, 378);
  ctx.rotate((-1.6 * Math.PI) / 180);
  ctx.shadowColor = "rgba(15, 23, 42, 0.14)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  drawStickerBlock(ctx, stickerText, -195, -195, 390);
  ctx.restore();

  // Bottom stat strip
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(44, 608, size - 88, 74);
  ctx.strokeStyle = "#D6E2FA";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(44, 608, size - 88, 74);

  ctx.fillStyle = "#475569";
  ctx.font = "600 15px 'Plus Jakarta Sans', Arial, sans-serif";
  ctx.fillText(`Waktu: ${durationText || "-"}`, 68, 636);

  if (estScore) {
    ctx.textAlign = "right";
    ctx.fillStyle = "#1652F0";
    ctx.font = "700 16px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.fillText(`Perkiraan skor ~${estScore} (Target ${targetScore || 400})`, size - 68, 636);
    ctx.textAlign = "left";
  } else {
    ctx.textAlign = "right";
    ctx.fillStyle = "#1652F0";
    ctx.font = "700 16px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.fillText(`Target USEPT: ${targetScore || 400}`, size - 68, 636);
    ctx.textAlign = "left";
  }

  const link = document.createElement("a");
  link.download = `rapor-useptin-${pct}persen.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

const SIZE_SPECS = {
  sm: { box: 184, pad: 14, className: "w-[184px] h-[184px] p-[14px]" },
  md: { box: 224, pad: 16, className: "w-[224px] h-[224px] p-[16px]" },
  lg: { box: 264, pad: 18, className: "w-[264px] h-[264px] p-[18px]" }
};

/**
 * Authentic deadpan Indonesian WA / Brat typographic sticker component.
 * Plain square off-white card, condensed regular Arial justified edge-to-edge,
 * tight leading, and subtle soft-focus lo-fi blur.
 */
export default function MemeSticker({
  text,
  size = "md",
  onClick,
  className = "",
  title
}) {
  const lines = parseStickerLines(text);
  const spec = SIZE_SPECS[size] || SIZE_SPECS.md;
  const inner = spec.box - spec.pad * 2;

  const maxLineChars = Math.max(
    4,
    ...lines.map((row) => row.join(" ").length)
  );
  // Deterministic fit for Arial condensed (0.92x) inside inner square without overflow
  const byWidth = inner / (maxLineChars * 0.54);
  const byHeight = inner / (lines.length * 1.12);
  const fontSizePx = Math.max(15, Math.min(46, Math.floor(Math.min(byWidth, byHeight))));

  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      title={title}
      className={`sticker-tile relative flex flex-col justify-center overflow-hidden rounded-xl select-none text-left ${spec.className} ${
        onClick ? "cursor-pointer transition-transform active:scale-[0.97]" : ""
      } ${className}`}
    >
      <div
        className="sticker-text flex w-full flex-col leading-[1.07]"
        style={{ fontSize: `${fontSizePx}px` }}
      >
        {lines.map((rowWords, idx) => (
          <div
            key={idx}
            className={`flex w-full whitespace-nowrap ${
              rowWords.length === 1 ? "justify-start" : "justify-between"
            }`}
          >
            {rowWords.map((w, wi) => {
              const origin =
                rowWords.length === 1 || wi === 0
                  ? "origin-left"
                  : wi === rowWords.length - 1
                  ? "origin-right"
                  : "origin-center";
              return (
                <span key={wi} className={`sticker-word ${origin}`}>
                  {w}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </Tag>
  );
}
