// Builds all app icons from design/logo-1024.png (rendered from design/logo.svg).
// Run: node scripts/make-icons.mjs
import sharp from "sharp";
import { mkdirSync } from "node:fs";

mkdirSync("public/icons", { recursive: true });
const SRC = "design/logo-1024.png";

// Logo on its own (transparent corners) — used inside the app
await sharp(SRC).resize(256, 256).png({ compressionLevel: 9 }).toFile("public/logo.png");

// App icon: logo on white, small margin
async function onWhite(size, pad, file) {
  const inner = Math.round(size * (1 - pad * 2));
  const logo = await sharp(SRC).resize(inner, inner).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: "#ffffff" } })
    .composite([{ input: logo, gravity: "center" }])
    .png()
    .toFile(file);
}
await onWhite(192, 0.03, "public/icons/icon-192.png");
await onWhite(512, 0.03, "public/icons/icon-512.png");
await onWhite(512, 0.11, "public/icons/icon-maskable-512.png"); // Android shapes (circle/squircle) stay inside the safe zone
await onWhite(180, 0.04, "public/icons/apple-touch-icon.png");
await sharp(SRC).resize(48, 48).png().toFile("public/icons/favicon-48.png");

// Small white drop for the Android status bar (must be one colour)
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><path d="M48 8C48 8 18 44 18 62a30 30 0 0 0 60 0C78 44 48 8 48 8z" fill="#fff"/></svg>`;
await sharp(Buffer.from(badge)).resize(96, 96).png().toFile("public/icons/badge-96.png");
console.log("icons done");
