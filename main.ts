import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

type Col = [number, number, number];
const CREAM: Col = [255, 248, 231];
const INK: Col = [22, 26, 38];
const NAVY: Col = [18, 38, 78];
const RED: Col = [196, 38, 44];
const GOLD: Col = [240, 178, 32];
const TEAL: Col = [0, 128, 128];
const WHITE: Col = [255, 255, 255];
const GREY: Col = [74, 80, 94];

function set(x: number, y: number, c: Col): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: Col): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, c);
}
function frame(x: number, y: number, w: number, h: number, c: Col, t: number): void {
  rect(x, y, w, t, c); rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c); rect(x + w - t, y, t, h, c);
}
function disc(cx: number, cy: number, r: number, c: Col): void {
  for (let j = cy - r; j <= cy + r; j++)
    for (let i = cx - r; i <= cx + r; i++)
      if ((i - cx) * (i - cx) + (j - cy) * (j - cy) <= r * r) set(i, j, c);
}
function ring(cx: number, cy: number, r: number, c: Col, t: number): void {
  for (let j = cy - r; j <= cy + r; j++)
    for (let i = cx - r; i <= cx + r; i++) {
      const d = Math.sqrt((i - cx) * (i - cx) + (j - cy) * (j - cy));
      if (d <= r && d >= r - t) set(i, j, c);
    }
}
function line(x0: number, y0: number, x1: number, y1: number, c: Col, t: number): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(x0 + ((x1 - x0) * s) / steps);
    const y = Math.round(y0 + ((y1 - y0) * s) / steps);
    rect(x - Math.floor(t / 2), y - Math.floor(t / 2), t, t, c);
  }
}
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: Col): void {
  const minX = Math.min(x0, x1, x2), maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
  const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const a = ((x1 - x) * (y2 - y) - (y1 - y) * (x2 - x)) / area;
      const b = ((x2 - x) * (y0 - y) - (y2 - y) * (x0 - x)) / area;
      const d = 1 - a - b;
      if (a >= 0 && b >= 0 && d >= 0) set(x, y, c);
    }
}

// 5x7 bitmap glyphs, rows top to bottom, '#' is ink.
const GLYPH: Record<string, string[]> = {
  " ": ["     ", "     ", "     ", "     ", "     ", "     ", "     "],
  A: [" ### ", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  B: ["#### ", "#   #", "#   #", "#### ", "#   #", "#   #", "#### "],
  C: [" ####", "#    ", "#    ", "#    ", "#    ", "#    ", " ####"],
  D: ["#### ", "#   #", "#   #", "#   #", "#   #", "#   #", "#### "],
  E: ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#####"],
  F: ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#    "],
  G: [" ####", "#    ", "#    ", "#  ##", "#   #", "#   #", " ### "],
  H: ["#   #", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  I: ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "#####"],
  J: ["#####", "    #", "    #", "    #", "    #", "#   #", " ### "],
  K: ["#   #", "#  # ", "# #  ", "##   ", "# #  ", "#  # ", "#   #"],
  L: ["#    ", "#    ", "#    ", "#    ", "#    ", "#    ", "#####"],
  M: ["#   #", "## ##", "# # #", "# # #", "#   #", "#   #", "#   #"],
  N: ["#   #", "##  #", "# # #", "#  ##", "#   #", "#   #", "#   #"],
  O: [" ### ", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
  P: ["#### ", "#   #", "#   #", "#### ", "#    ", "#    ", "#    "],
  Q: [" ### ", "#   #", "#   #", "#   #", "# # #", "#  # ", " ## #"],
  R: ["#### ", "#   #", "#   #", "#### ", "# #  ", "#  # ", "#   #"],
  S: [" ####", "#    ", "#    ", " ### ", "    #", "    #", "#### "],
  T: ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  "],
  U: ["#   #", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
  V: ["#   #", "#   #", "#   #", "#   #", "#   #", " # # ", "  #  "],
  W: ["#   #", "#   #", "#   #", "# # #", "# # #", "## ##", "#   #"],
  X: ["#   #", " # # ", "  #  ", "  #  ", "  #  ", " # # ", "#   #"],
  Y: ["#   #", "#   #", " # # ", "  #  ", "  #  ", "  #  ", "  #  "],
  Z: ["#####", "    #", "   # ", "  #  ", " #   ", "#    ", "#####"],
  "0": [" ### ", "#  ##", "# # #", "##  #", "#   #", "#   #", " ### "],
  "1": ["  #  ", " ##  ", "# #  ", "  #  ", "  #  ", "  #  ", "#####"],
  "2": [" ### ", "#   #", "    #", "   # ", "  #  ", " #   ", "#####"],
  "3": ["#####", "   # ", "  #  ", "   # ", "    #", "#   #", " ### "],
  "4": ["   # ", "  ## ", " # # ", "#  # ", "#####", "   # ", "   # "],
  "5": ["#####", "#    ", "#### ", "    #", "    #", "#   #", " ### "],
  "6": ["  #  ", " #   ", "#    ", "#### ", "#   #", "#   #", " ### "],
  "7": ["#####", "    #", "   # ", "  #  ", " #   ", " #   ", " #   "],
  "8": [" ### ", "#   #", "#   #", " ### ", "#   #", "#   #", " ### "],
  "9": [" ### ", "#   #", "#   #", " ####", "    #", "   # ", "  #  "],
  ".": ["     ", "     ", "     ", "     ", "     ", " ##  ", " ##  "],
  ",": ["     ", "     ", "     ", "     ", " ##  ", " ##  ", " #   "],
  ":": ["     ", " ##  ", " ##  ", "     ", " ##  ", " ##  ", "     "],
  "-": ["     ", "     ", "     ", "#####", "     ", "     ", "     "],
  "+": ["     ", "  #  ", "  #  ", "#####", "  #  ", "  #  ", "     "],
  "%": ["##   #", "##  # ", "    #", "   # ", "  #  ", " #  ##", "#   ##"],
  "$": ["  #  ", " ####", "# #  ", " ### ", "  # #", "#### ", "  #  "],
  "/": ["    #", "    #", "   # ", "  #  ", " #   ", "#    ", "#    "],
  "'": ["  #  ", "  #  ", " #   ", "     ", "     ", "     ", "     "],
  "(": ["   # ", "  #  ", " #   ", " #   ", " #   ", "  #  ", "   # "],
  ")": [" #   ", "  #  ", "   # ", "   # ", "   # ", "  #  ", " #   "],
  "!": ["  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "     ", "  #  "],
  "?": [" ### ", "#   #", "    #", "   # ", "  #  ", "     ", "  #  "],
  "&": [" ##  ", "#  # ", "# #  ", " #   ", "# # #", "#  # ", " ## #"],
};

function textW(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(x: number, y: number, s: string, scale: number, c: Col, bold = false): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = GLYPH[ch] || GLYPH["?"];
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (g[r][col] === "#") {
          rect(cx + col * scale, y + r * scale, scale, scale, c);
          if (bold) rect(cx + col * scale + 1, y + r * scale, scale, scale, c);
        }
    cx += 6 * scale;
  }
}
function drawCentered(cx: number, y: number, s: string, scale: number, c: Col, bold = false): void {
  drawText(cx - Math.floor(textW(s, scale) / 2), y, s, scale, c, bold);
}
function wrap(s: string, maxChars: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (cur === "") cur = w;
    else if ((cur + " " + w).length <= maxChars) cur += " " + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawWrapped(x: number, y: number, s: string, scale: number, c: Col, maxChars: number, lineH: number, bold = false): number {
  const lines = wrap(s, maxChars);
  lines.forEach((ln, i) => drawText(x, y + i * lineH, ln, scale, c, bold));
  return y + lines.length * lineH;
}

// ---------- page ----------
rect(0, 0, W, H, CREAM);

// Masthead
rect(0, 0, W, 112, NAVY);
rect(0, 112, W, 6, GOLD);
drawCentered(512, 10, "THE WORLD IN ONE PAGE", 5, WHITE, true);
drawCentered(512, 56, "FRIDAY 4 DECEMBER 2026", 6, GOLD, true);
drawText(18, 18, "WORLD", 2, GOLD, true);
drawText(18, 36, "NEWS", 2, WHITE, true);
drawText(928, 18, "14", 3, WHITE, true);
drawText(906, 44, "STORIES", 2, GOLD, true);

// Hero panel
rect(14, 126, 996, 196, WHITE);
frame(14, 126, 996, 196, INK, 3);
// hero picture: sky, mall building, smoke, sun
rect(26, 138, 330, 172, [150, 190, 225]);
rect(26, 138, 330, 34, [70, 110, 170]);
disc(322, 168, 20, GOLD);
rect(70, 196, 210, 114, [228, 220, 205]);
rect(70, 196, 210, 16, RED);
for (let r = 0; r < 3; r++)
  for (let cix = 0; cix < 5; cix++)
    rect(86 + cix * 38, 224 + r * 28, 24, 18, (r === 1 && cix > 2) ? [40, 40, 46] : [96, 140, 180]);
rect(150, 282, 52, 28, NAVY);
disc(268, 196, 34, [70, 70, 78]);
disc(300, 176, 26, [96, 96, 104]);
disc(238, 178, 22, [120, 120, 128]);
tri(252, 214, 292, 214, 272, 252, [245, 130, 32]);
tri(260, 214, 284, 214, 272, 240, GOLD);
rect(26, 296, 330, 14, [80, 140, 90]);
drawText(34, 144, "KYIV", 3, WHITE, true);
// hero text
rect(372, 138, 118, 26, RED);
drawCentered(431, 144, "UKRAINE", 2, WHITE, true);
drawWrapped(372, 172, "STRIKE HITS KYIV MALL, 4 KILLED", 4, INK, 25, 34, true);
drawWrapped(372, 246, "Third straight day of Russian attacks. At least 33 civilians dead in 3 days.", 2, GREY, 50, 19);
rect(372, 292, 610, 3, GOLD);

interface Story { tag: string; head: string; sub: string; color: Col; icon: string }
const stories: Story[] = [
  { tag: "INDIA", head: "33% SEATS FOR WOMEN", sub: "Bills pass 177-65. Lok Sabha ceiling 850.", color: [230, 126, 34], icon: "vote" },
  { tag: "CLIMATE", head: "STRONGEST EL NINO", sub: "WMO record. Nov +2.05C, first month over 2C.", color: [214, 90, 20], icon: "sun" },
  { tag: "NVIDIA / USA", head: "SENATE GRILLS HUANG", sub: "CEO questioned over AI chips smuggled to China.", color: [70, 140, 40], icon: "chip" },
  { tag: "KIM IN CHINA", head: "KIM ENDS CHINA VISIT", sub: "Concludes visit after meeting Xi Jinping.", color: [160, 30, 40], icon: "flag" },
  { tag: "GAZA", head: "RAIN FLOODS CAMPS", sub: "About 20,000 tents damaged or flooded.", color: [30, 110, 170], icon: "wave" },
  { tag: "SUDAN", head: "UAE QUITS SUDAN QUAD", sub: "UAE withdraws from the Quad grouping on Sudan.", color: [128, 70, 160], icon: "door" },
  { tag: "HORN OF AFRICA", head: "UN SEEKS $2.8 BILLION", sub: "Famine and malnutrition risk grows.", color: [180, 130, 20], icon: "bowl" },
  { tag: "TURKEY", head: "MAGNITUDE 5.5 QUAKE", sub: "Earthquake strikes Corum province.", color: [150, 80, 30], icon: "quake" },
  { tag: "NEPAL", head: "FLOOD TOLL 5,366", sub: "August flood deaths jump, authority says.", color: [20, 130, 150], icon: "wave" },
  { tag: "ISRAEL", head: "EISENKOT BID REVIVES", sub: "Bennett allies break ranks.", color: [40, 90, 180], icon: "vote" },
  { tag: "DENMARK-FRANCE", head: "NUCLEAR PACT SIGNED", sub: "Cooperate on nuclear deterrence.", color: [90, 60, 150], icon: "atom" },
  { tag: "CHESS", head: "GUKESH DRAWS GAME 7", sub: "World champion vs Sindarov, Geneva.", color: [60, 60, 70], icon: "pawn" },
  { tag: "MUSIC", head: "BAD BUNNY NO.1 AGAIN", sub: "Tops Spotify 2026, near 20bn streams.", color: [200, 40, 120], icon: "note" },
];

function icon(kind: string, cx: number, cy: number, c: Col): void {
  disc(cx, cy, 21, c);
  if (kind === "sun") { disc(cx, cy, 9, GOLD); for (let a = 0; a < 8; a++) { const t = (a * Math.PI) / 4; line(cx + Math.cos(t) * 12, cy + Math.sin(t) * 12, cx + Math.cos(t) * 18, cy + Math.sin(t) * 18, GOLD, 3); } }
  else if (kind === "chip") { rect(cx - 9, cy - 9, 18, 18, WHITE); rect(cx - 4, cy - 4, 8, 8, c); }
  else if (kind === "wave") { for (let r = 0; r < 3; r++) for (let i = 0; i < 26; i++) set(cx - 13 + i, cy - 8 + r * 8 + Math.round(Math.sin(i / 4) * 3), WHITE), rect(cx - 13 + i, cy - 8 + r * 8 + Math.round(Math.sin(i / 4) * 3), 2, 3, WHITE); }
  else if (kind === "quake") { line(cx - 12, cy - 14, cx - 2, cy - 2, WHITE, 4); line(cx - 2, cy - 2, cx - 8, cy + 6, WHITE, 4); line(cx - 8, cy + 6, cx + 6, cy + 14, WHITE, 4); }
  else if (kind === "pawn") { disc(cx, cy - 10, 7, WHITE); tri(cx - 9, cy + 12, cx + 9, cy + 12, cx, cy - 4, WHITE); rect(cx - 11, cy + 12, 22, 4, WHITE); }
  else if (kind === "note") { rect(cx + 6, cy - 14, 4, 22, WHITE); disc(cx + 2, cy + 9, 7, WHITE); tri(cx + 6, cy - 14, cx + 16, cy - 8, cx + 6, cy - 2, WHITE); }
  else if (kind === "atom") { disc(cx, cy, 4, WHITE); ring(cx, cy, 14, WHITE, 3); ring(cx, cy, 8, WHITE, 2); }
  else if (kind === "flag") { rect(cx - 10, cy - 14, 4, 28, WHITE); tri(cx - 6, cy - 14, cx + 14, cy - 7, cx - 6, cy, GOLD); }
  else if (kind === "bowl") { tri(cx - 15, cy - 2, cx + 15, cy - 2, cx, cy + 14, WHITE); rect(cx - 15, cy - 6, 30, 4, GOLD); }
  else if (kind === "door") { frame(cx - 10, cy - 14, 20, 28, WHITE, 4); disc(cx + 5, cy, 3, GOLD); }
  else { rect(cx - 13, cy - 4, 26, 16, WHITE); line(cx - 7, cy - 4, cx - 1, cy + 3, c, 4); line(cx - 1, cy + 3, cx + 9, cy - 12, c, 4); }
}

// Grid: 3 columns, 5 rows (13 cards + 2 info cells)
const gx = 14, gy = 332, cw = 326, ch = 118, gap = 9;
stories.forEach((s, idx) => {
  const col = idx % 3, row = Math.floor(idx / 3);
  const x = gx + col * (cw + gap), y = gy + row * (ch + gap);
  rect(x, y, cw, ch, WHITE);
  frame(x, y, cw, ch, [205, 198, 180], 2);
  rect(x, y, 8, ch, s.color);
  const tagW = textW(s.tag, 2) + 16;
  rect(x + 16, y + 8, tagW, 24, s.color);
  drawText(x + 24, y + 13, s.tag, 2, WHITE, true);
  icon(s.icon, x + cw - 32, y + 30, s.color);
  drawWrapped(x + 16, y + 42, s.head, 2, INK, 21, 19, true);
  rect(x + 16, y + 64, 44, 3, s.color);
  drawWrapped(x + 16, y + 74, s.sub, 2, GREY, 25, 18);
});
// info cells filling last row
const infoY = gy + 4 * (ch + gap);
rect(gx + 1 * (cw + gap), infoY, cw, ch, NAVY);
drawText(gx + 1 * (cw + gap) + 16, infoY + 12, "ALSO TODAY", 2, GOLD, true);
drawWrapped(gx + 1 * (cw + gap) + 16, infoY + 38, "EU orders Meta to curb AI scam ads. China drafts rules on deceptive humanoid robots.", 2, WHITE, 25, 18);
rect(gx + 2 * (cw + gap), infoY, cw, ch, [24, 90, 70]);
drawText(gx + 2 * (cw + gap) + 16, infoY + 12, "ALSO TODAY", 2, GOLD, true);
drawWrapped(gx + 2 * (cw + gap) + 16, infoY + 38, "ADB approves $350M Bangladesh education package.", 2, WHITE, 25, 18);
drawWrapped(gx + 2 * (cw + gap) + 16, infoY + 82, "4 DEC 2026", 3, WHITE, true);

// Ticker
rect(0, 976, W, 48, INK);
drawText(16, 992, "4 DECEMBER 2026 - KYIV - INDIA - EL NINO - NVIDIA - GAZA - SUDAN - CHESS - MUSIC", 2, GOLD, true);

// ---------- PNG encode ----------
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0;
  Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log("wrote " + join(outDir, "entry.png") + " " + png.length + " bytes");
