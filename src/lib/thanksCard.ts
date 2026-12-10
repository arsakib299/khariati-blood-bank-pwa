// Draws the "thank you for donating blood" share card (1080 x 1350, the usual Facebook/Instagram post size).
// Everything is drawn in the browser; the photo never leaves the phone.
import QRCode from "qrcode";
import { SITE } from "@/config/site";
import { fmtDate, num } from "@/lib/i18n";

export const CARD_W = 1080;
export const CARD_H = 1350;
export const APP_URL = "https://khariati-blood-bank.vercel.app";

export type CardData = {
  name: string;
  bloodGroup: string;
  count: number; // total donations
  date: string; // YYYY-MM-DD
  photo?: HTMLImageElement | null;
};

const RED = "#c1121f";
const RED_DARK = "#7a0912";
const INK = "#21171a";
const MUTED = "#6f6467";
const PAPER = "#faf6f2";
const LINE = "#ebe1dc";

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
}

const cache: { logo?: HTMLImageElement; qr?: HTMLImageElement } = {};

async function assets() {
  if (!cache.logo) cache.logo = await loadImage("/logo.png").catch(() => undefined);
  if (!cache.qr) {
    const url = await QRCode.toDataURL(APP_URL, { margin: 1, width: 360, color: { dark: INK, light: "#ffffff" }, errorCorrectionLevel: "M" });
    cache.qr = await loadImage(url);
  }
  return cache;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A blood drop shape centred at (cx, cy) */
function drop(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - s);
  ctx.bezierCurveTo(cx + s * 0.15, cy - s * 0.6, cx + s * 0.72, cy - s * 0.05, cx + s * 0.72, cy + s * 0.36);
  ctx.arc(cx, cy + s * 0.36, s * 0.72, 0, Math.PI, false);
  ctx.bezierCurveTo(cx - s * 0.72, cy - s * 0.05, cx - s * 0.15, cy - s * 0.6, cx, cy - s);
  ctx.closePath();
}

/** Largest font size (<= max) that fits the width */
function fit(ctx: CanvasRenderingContext2D, text: string, weight: number, max: number, width: number, family: string) {
  let size = max;
  for (; size > 20; size -= 2) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= width) break;
  }
  return size;
}

export async function drawThanksCard(canvas: HTMLCanvasElement, d: CardData) {
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  await Promise.all([
    document.fonts.load(`700 40px ${family}`, "ধন্যবাদ রক্তদাতা"),
    document.fonts.load(`600 40px ${family}`, "ধন্যবাদ রক্তদাতা"),
    document.fonts.load(`400 40px ${family}`, "ধন্যবাদ রক্তদাতা"),
  ]).catch(() => {});
  const { logo, qr } = await assets();

  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d")!;
  const F = (w: number, s: number) => `${w} ${s}px ${family}`;
  ctx.textBaseline = "alphabetic";

  // ---- background
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // ---- red header with a soft curved edge
  const g = ctx.createLinearGradient(0, 0, CARD_W, 560);
  g.addColorStop(0, RED);
  g.addColorStop(1, RED_DARK);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(CARD_W, 0);
  ctx.lineTo(CARD_W, 470);
  ctx.quadraticCurveTo(CARD_W / 2, 600, 0, 470);
  ctx.closePath();
  ctx.fill();
  // faint drops for texture
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = "#fff";
  drop(ctx, 960, 150, 150);
  ctx.fill();
  drop(ctx, 110, 420, 90);
  ctx.fill();
  ctx.restore();

  // ---- brand row
  const L = 64;
  if (logo) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(L + 56, 110, 60, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.clip();
    ctx.drawImage(logo, L, 54, 112, 112);
    ctx.restore();
  }
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.font = F(700, 46);
  ctx.fillText(SITE.nameBn, L + 140, 108);
  ctx.globalAlpha = 0.85;
  ctx.font = F(400, 30);
  ctx.fillText(SITE.taglineBn, L + 140, 150);
  ctx.globalAlpha = 1;

  // ---- title
  ctx.textAlign = "center";
  ctx.font = F(700, 112);
  ctx.fillText("ধন্যবাদ", CARD_W / 2, 318);
  ctx.globalAlpha = 0.92;
  ctx.font = F(400, 38);
  ctx.fillText("রক্তদানের মহৎ কাজের জন্য আন্তরিক কৃতজ্ঞতা", CARD_W / 2, 382);
  ctx.globalAlpha = 1;

  // ---- photo (or a big drop with the blood group)
  const cx = CARD_W / 2,
    cy = 590,
    R = 160;
  ctx.save();
  ctx.shadowColor = "rgba(60,0,8,.28)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, R + 12, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();
  if (d.photo) {
    const p = d.photo;
    const s = Math.max((R * 2) / p.naturalWidth, (R * 2) / p.naturalHeight);
    const w = p.naturalWidth * s,
      h = p.naturalHeight * s;
    ctx.drawImage(p, cx - w / 2, cy - h / 2 - (h > w ? (h - w) * 0.12 : 0), w, h); // faces sit a bit high in portraits
  } else {
    ctx.fillStyle = "#fdecee";
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    const dg = ctx.createLinearGradient(cx, cy - 110, cx, cy + 120);
    dg.addColorStop(0, "#e3283a");
    dg.addColorStop(1, RED_DARK);
    ctx.fillStyle = dg;
    drop(ctx, cx, cy - 6, 118);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = F(700, d.bloodGroup.length > 2 ? 70 : 80);
    ctx.fillText(d.bloodGroup, cx, cy + 62);
  }
  ctx.restore();
  if (d.photo) {
    // blood-group badge on the photo
    const bx = cx + 118,
      by = cy + 112;
    ctx.beginPath();
    ctx.arc(bx, by, 60, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx, by, 51, 0, Math.PI * 2);
    ctx.fillStyle = RED;
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = F(700, d.bloodGroup.length > 2 ? 36 : 44);
    ctx.fillText(d.bloodGroup, bx, by + 15);
  }

  // ---- name + line
  const name = d.name.trim() || "রক্তদাতা";
  ctx.fillStyle = INK;
  ctx.font = F(700, fit(ctx, name, 700, 78, 940, family));
  ctx.fillText(name, cx, 852);
  ctx.fillStyle = MUTED;
  ctx.font = F(400, 34);
  ctx.fillText("আপনার দেওয়া রক্তে বেঁচে যেতে পারে একটি জীবন", cx, 918);

  // ---- three facts
  const boxes = [
    { label: "রক্তের গ্রুপ", value: d.bloodGroup, color: RED },
    { label: "মোট রক্তদান", value: `${num(Math.max(1, d.count), "bn")} বার`, color: INK },
    { label: "রক্তদানের তারিখ", value: fmtDate(d.date, "bn"), color: INK },
  ];
  const bw = 304,
    gap = 20,
    bx0 = (CARD_W - (bw * 3 + gap * 2)) / 2,
    by0 = 962,
    bh = 140;
  boxes.forEach((b, i) => {
    const x = bx0 + i * (bw + gap);
    ctx.save();
    ctx.shadowColor = "rgba(33,23,26,.06)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    rr(ctx, x, by0, bw, bh, 28);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.restore();
    rr(ctx, x, by0, bw, bh, 28);
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = MUTED;
    ctx.font = F(400, 28);
    ctx.fillText(b.label, x + bw / 2, by0 + 50);
    ctx.fillStyle = b.color;
    ctx.font = F(700, fit(ctx, b.value, 700, 50, bw - 36, family));
    ctx.fillText(b.value, x + bw / 2, by0 + 112);
  });

  // ---- bottom band: invite + link + QR
  const top = 1146;
  ctx.fillStyle = INK;
  ctx.fillRect(0, top, CARD_W, CARD_H - top);
  ctx.fillStyle = RED;
  ctx.fillRect(0, top, CARD_W, 8);
  ctx.textAlign = "left";
  ctx.fillStyle = "#fff";
  ctx.font = F(700, 46);
  ctx.fillText("আপনিও রক্তদাতা হোন", L, top + 82);
  ctx.fillStyle = "rgba(255,255,255,.72)";
  ctx.font = F(400, 29);
  ctx.fillText("স্ক্যান করুন অথবা লিংকে গিয়ে নাম লেখান", L, top + 128);
  ctx.fillStyle = "#ff8a94";
  ctx.font = F(600, 31);
  ctx.fillText(APP_URL.replace("https://", ""), L, top + 176);
  if (qr) {
    const q = 164,
      qx = CARD_W - L - q,
      qy = top + 18;
    rr(ctx, qx - 8, qy - 8 + 4, q + 16, q + 16, 18);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.drawImage(qr, qx, qy + 4, q, q);
  }
}

/** PNG file of the card, for download / share */
export function cardFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
  return new Promise((res, rej) =>
    canvas.toBlob((b) => {
      if (!b) return rej(new Error("no image"));
      const safe = name.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "donor";
      res(new File([b], `thanks-${safe}.png`, { type: "image/png" }));
    }, "image/png"),
  );
}
