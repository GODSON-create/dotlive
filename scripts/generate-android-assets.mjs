/**
 * Zero-dependency branded DOT Android launcher icon & splash screen PNG generator.
 * Generates genuine PNG files in DOT's signature Dark Emerald (#07130F), Volt (#C4F24B),
 * and Gold (#D9B15F) palette across all standard Android density buckets.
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
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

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

function renderDotMark(
  width,
  height,
  { transparentBg = false, roundMask = false, splash = false } = {},
) {
  const buf = Buffer.alloc(width * height * 4);
  const cx = width / 2;
  const cy = height / 2;
  const minDim = Math.min(width, height);
  const outerR = splash ? minDim * 0.16 : minDim * 0.34;
  const innerR = outerR * 0.56;
  const accentR = outerR * 0.22;
  const accentCx = cx + outerR * 0.62;
  const accentCy = cy - outerR * 0.62;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const dist = Math.hypot(dx, dy);

      // Default background: Deep DOT Emerald (#07130F) with subtle radial glow
      let r = 7;
      let g = 19;
      let b = 15;
      let a = transparentBg ? 0 : 255;

      if (!transparentBg) {
        const glow = Math.max(0, 1 - dist / (minDim * 0.7));
        r = Math.round(7 + glow * 10);
        g = Math.round(19 + glow * 26);
        b = Math.round(15 + glow * 18);
      }

      if (roundMask && dist > minDim * 0.48) {
        a = 0;
      } else {
        // Outer crisp emerald-volt ring
        if (dist <= outerR && dist >= innerR) {
          r = 196;
          g = 242;
          b = 75;
          a = 255;
        }
        // Center geometric core in refined deep green
        if (dist < innerR * 0.86) {
          r = 12;
          g = 34;
          b = 26;
          a = 255;
        }
        // Center gold focal dot
        if (dist <= innerR * 0.36) {
          r = 217;
          g = 177;
          b = 95;
          a = 255;
        }
        // Orbital gold/volt live dot at top-right
        const ad = Math.hypot(x + 0.5 - accentCx, y + 0.5 - accentCy);
        if (ad <= accentR) {
          r = 217;
          g = 177;
          b = 95;
          a = 255;
        }
      }

      const idx = (y * width + x) * 4;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = a;
    }
  }

  return encodePng(width, height, buf);
}

const androidRes = path.resolve("android/app/src/main/res");
if (!fs.existsSync(androidRes)) {
  console.error("android/app/src/main/res does not exist. Run `npx cap add android` first.");
  process.exit(1);
}

const iconSizes = [
  ["mipmap-mdpi", 48, 108],
  ["mipmap-hdpi", 72, 162],
  ["mipmap-xhdpi", 96, 216],
  ["mipmap-xxhdpi", 144, 324],
  ["mipmap-xxxhdpi", 192, 432],
];

for (const [dir, iconPx, fgPx] of iconSizes) {
  const outDir = path.join(androidRes, dir);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "ic_launcher.png"), renderDotMark(iconPx, iconPx));
  fs.writeFileSync(
    path.join(outDir, "ic_launcher_round.png"),
    renderDotMark(iconPx, iconPx, { roundMask: true }),
  );
  fs.writeFileSync(
    path.join(outDir, "ic_launcher_foreground.png"),
    renderDotMark(fgPx, fgPx, { transparentBg: true }),
  );
}

// Branded splash screens
const splashTargets = [
  ["drawable", 480, 800],
  ["drawable-port-mdpi", 320, 480],
  ["drawable-port-hdpi", 480, 800],
  ["drawable-port-xhdpi", 720, 1280],
  ["drawable-port-xxhdpi", 960, 1600],
  ["drawable-port-xxxhdpi", 1280, 1920],
  ["drawable-land-mdpi", 480, 320],
  ["drawable-land-hdpi", 800, 480],
  ["drawable-land-xhdpi", 1280, 720],
  ["drawable-land-xxhdpi", 1600, 960],
  ["drawable-land-xxxhdpi", 1920, 1280],
];

for (const [dir, w, h] of splashTargets) {
  const outDir = path.join(androidRes, dir);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "splash.png"), renderDotMark(w, h, { splash: true }));
}

console.log("Generated branded DOT Android launcher icons and splash screens.");
