/**
 * Zero-dependency branded BUILD by DOT PWA & Apple Touch icon generator.
 * Writes compliant PNG files to `public/icons/*` and `public/apple-touch-icon.png`.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function renderBuildIcon(size, { maskable = false } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const outerR = maskable ? size * 0.28 : size * 0.34;
  const innerR = outerR * 0.56;
  const accentR = outerR * 0.22;
  const accentCx = cx + outerR * 0.62;
  const accentCy = cy - outerR * 0.62;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const dist = Math.hypot(dx, dy);

      const glow = Math.max(0, 1 - dist / (size * 0.72));
      let r = Math.round(7 + glow * 10);
      let g = Math.round(18 + glow * 26);
      let b = Math.round(14 + glow * 18);
      const a = 255;

      if (dist <= outerR && dist >= innerR) {
        r = 196;
        g = 242;
        b = 75;
      }
      if (dist < innerR * 0.86) {
        r = 12;
        g = 34;
        b = 26;
      }
      if (dist <= innerR * 0.38) {
        r = 196;
        g = 242;
        b = 75;
      }
      const ad = Math.hypot(x + 0.5 - accentCx, y + 0.5 - accentCy);
      if (ad <= accentR) {
        r = 217;
        g = 177;
        b = 95;
      }

      const idx = (y * size + x) * 4;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = a;
    }
  }
  return encodePng(size, size, buf);
}

const iconsDir = path.resolve("public/icons");
fs.mkdirSync(iconsDir, { recursive: true });
fs.writeFileSync(path.join(iconsDir, "icon-192.png"), renderBuildIcon(192));
fs.writeFileSync(path.join(iconsDir, "icon-512.png"), renderBuildIcon(512));
fs.writeFileSync(
  path.join(iconsDir, "icon-maskable-512.png"),
  renderBuildIcon(512, { maskable: true }),
);
fs.writeFileSync(path.resolve("public/apple-touch-icon.png"), renderBuildIcon(180));
console.log("Generated BUILD PWA icons in public/icons and public/apple-touch-icon.png.");
