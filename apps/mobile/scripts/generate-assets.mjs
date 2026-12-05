/**
 * Generates crisp 1024x1024 native DOT Mobile brand assets (icon, adaptive-icon, splash-icon)
 * in DOT's signature Dark Ink (#07120E), Emerald (#3CC48A), and Gold (#DFB35C) palette.
 *
 * Store compliance note:
 * - `icon.png` is encoded as opaque 24-bit RGB (PNG colorType = 2, NO alpha channel)
 *   to satisfy Apple App Store Connect ITMS-90717 / ITMS-90705 validation.
 * - `adaptive-icon.png` and `splash-icon.png` retain 32-bit RGBA (colorType = 6) for
 *   Android Adaptive Icon foreground transparency and splash compositing.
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

function encodePng(width, height, pixels, { opaqueRgb = false } = {}) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = opaqueRgb ? 2 : 6; // 2 = truecolor RGB (no alpha), 6 = RGBA
  const channels = opaqueRgb ? 3 : 4;
  const stride = width * channels;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function renderBrandAsset(size, { transparentBg = false, scale = 0.34 } = {}) {
  const opaqueRgb = !transparentBg;
  const channels = opaqueRgb ? 3 : 4;
  const buf = Buffer.alloc(size * size * channels);
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * scale;
  const innerR = outerR * 0.62;
  const coreR = outerR * 0.24;
  const orbitR = outerR * 0.16;
  const orbitCx = cx + outerR * 0.72;
  const orbitCy = cy - outerR * 0.72;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const dist = Math.hypot(dx, dy);

      let r = 7;
      let g = 18;
      let b = 14;
      let a = transparentBg ? 0 : 255;

      if (!transparentBg) {
        const radial = Math.max(0, 1 - dist / (size * 0.68));
        r = Math.round(7 + radial * 9);
        g = Math.round(18 + radial * 24);
        b = Math.round(14 + radial * 18);
      }

      // Crisp emerald architectural ring (#3CC48A)
      if (dist <= outerR && dist >= innerR) {
        r = 60;
        g = 196;
        b = 138;
        a = 255;
      }

      // Deep inner chamber (#0A1913)
      if (dist < innerR) {
        r = 10;
        g = 25;
        b = 19;
        a = 255;
      }

      // Precision restrained gold focal dot (#DFB35C)
      if (dist <= coreR) {
        r = 223;
        g = 179;
        b = 92;
        a = 255;
      }

      // Live orbital signal dot at top-right (#DFB35C)
      const od = Math.hypot(x + 0.5 - orbitCx, y + 0.5 - orbitCy);
      if (od <= orbitR) {
        r = 223;
        g = 179;
        b = 92;
        a = 255;
      }

      const idx = (y * size + x) * channels;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      if (!opaqueRgb) {
        buf[idx + 3] = a;
      }
    }
  }
  return encodePng(size, size, buf, { opaqueRgb });
}

const outDir = path.resolve(process.cwd(), "assets");
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(
  path.join(outDir, "icon.png"),
  renderBrandAsset(1024, { transparentBg: false, scale: 0.34 }),
);
fs.writeFileSync(
  path.join(outDir, "adaptive-icon.png"),
  renderBrandAsset(1024, { transparentBg: true, scale: 0.28 }),
);
fs.writeFileSync(
  path.join(outDir, "splash-icon.png"),
  renderBrandAsset(512, { transparentBg: true, scale: 0.36 }),
);

console.log("Generated native DOT Mobile assets (opaque RGB icon.png) in", outDir);
