/**
 * Generator ikon StudyHub tanpa dependency eksternal.
 * Menggambar gradasi indigo + topi wisuda, supersampling 4x, lalu menulis PNG.
 *
 * Jalankan: node scripts/generate-icons.mjs
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'client', 'public');
mkdirSync(outDir, { recursive: true });

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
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

  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function blendPixel(px, index, r, g, b, alpha) {
  if (alpha <= 0) return;
  const dstA = px[index + 3] / 255;
  const outA = alpha + dstA * (1 - alpha);
  if (outA <= 0) return;
  px[index] = Math.round((r * alpha + px[index] * dstA * (1 - alpha)) / outA);
  px[index + 1] = Math.round((g * alpha + px[index + 1] * dstA * (1 - alpha)) / outA);
  px[index + 2] = Math.round((b * alpha + px[index + 2] * dstA * (1 - alpha)) / outA);
  px[index + 3] = Math.round(outA * 255);
}

function insideDiamond(x, y, cx, cy, halfW, halfH) {
  return Math.abs(x - cx) / halfW + Math.abs(y - cy) / halfH <= 1;
}

function insideRoundedRect(x, y, left, top, right, bottom, radius) {
  if (x < left || x > right || y < top || y > bottom) return false;
  const dx = Math.max(left + radius - x, 0, x - (right - radius));
  const dy = Math.max(top + radius - y, 0, y - (bottom - radius));
  return dx * dx + dy * dy <= radius * radius;
}

function segmentDistance(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : clamp(((px - x1) * dx + (py - y1) * dy) / lengthSq, 0, 1);
  const nx = x1 + t * dx;
  const ny = y1 + t * dy;
  return Math.hypot(px - nx, py - ny);
}

function render(size, contentScale) {
  const scale = 4;
  const hi = size * scale;
  const px = Buffer.alloc(hi * hi * 4);

  // Latar: gradasi indigo diagonal + glow lembut.
  for (let y = 0; y < hi; y += 1) {
    for (let x = 0; x < hi; x += 1) {
      const u = x / hi;
      const v = y / hi;
      const t = clamp((u + v) / 2, 0, 1);
      let r = mix(99, 55, t);
      let g = mix(102, 48, t);
      let b = mix(241, 163, t);

      const glow = Math.max(0, 1 - Math.hypot(u - 0.22, v - 0.16) / 0.55);
      r = mix(r, 255, glow * 0.16);
      g = mix(g, 255, glow * 0.16);
      b = mix(b, 255, glow * 0.16);

      const index = (y * hi + x) * 4;
      px[index] = Math.round(r);
      px[index + 1] = Math.round(g);
      px[index + 2] = Math.round(b);
      px[index + 3] = 255;
    }
  }

  // Transformasi konten agar aman untuk maskable icon.
  const map = (value) => 0.5 + (value - 0.5) / contentScale;

  for (let y = 0; y < hi; y += 1) {
    for (let x = 0; x < hi; x += 1) {
      const u = map(x / hi);
      const v = map(y / hi);
      if (u < -0.1 || u > 1.1 || v < -0.1 || v > 1.1) continue;
      const index = (y * hi + x) * 4;

      // Bayangan topi.
      const shadowD = ((u - 0.5) / 0.3) ** 2 + ((v - 0.695) / 0.05) ** 2;
      if (shadowD <= 1.15) {
        const alpha = 0.24 * (1 - clamp((shadowD - 0.55) / 0.6, 0, 1));
        blendPixel(px, index, 30, 27, 75, alpha);
      }

      // Badan topi (di bawah papan).
      if (insideRoundedRect(u, v, 0.315, 0.455, 0.685, 0.635, 0.055)) {
        blendPixel(px, index, 224, 231, 255, 1);
      }

      // Papan topi dengan bayangan tipis.
      if (insideDiamond(u, v, 0.5, 0.43, 0.325, 0.16)) {
        blendPixel(px, index, 199, 210, 254, 1);
      }
      if (insideDiamond(u, v, 0.5, 0.415, 0.325, 0.16)) {
        blendPixel(px, index, 255, 255, 255, 1);
      }

      // Tali tassel.
      if (segmentDistance(u, v, 0.825, 0.415, 0.825, 0.615) <= 0.012) {
        blendPixel(px, index, 251, 191, 36, 1);
      }
      const tasselD = Math.hypot(u - 0.825, v - 0.625);
      if (tasselD <= 0.03) {
        blendPixel(px, index, 245, 158, 11, 1);
      }
      if (tasselD <= 0.017) {
        blendPixel(px, index, 253, 230, 138, 1);
      }
    }
  }

  // Downsample box filter 4x4.
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < scale; sy += 1) {
        for (let sx = 0; sx < scale; sx += 1) {
          const index = ((y * scale + sy) * hi + (x * scale + sx)) * 4;
          r += px[index];
          g += px[index + 1];
          b += px[index + 2];
          a += px[index + 3];
        }
      }
      const count = scale * scale;
      const outIndex = (y * size + x) * 4;
      out[outIndex] = Math.round(r / count);
      out[outIndex + 1] = Math.round(g / count);
      out[outIndex + 2] = Math.round(b / count);
      out[outIndex + 3] = Math.round(a / count);
    }
  }

  return encodePng(size, size, out);
}

const targets = [
  { file: 'icon-192.png', size: 192, contentScale: 0.92 },
  { file: 'icon-512.png', size: 512, contentScale: 0.92 },
  { file: 'icon-maskable-512.png', size: 512, contentScale: 0.78 },
  { file: 'apple-touch-icon.png', size: 180, contentScale: 0.9 },
];

for (const target of targets) {
  const png = render(target.size, target.contentScale);
  writeFileSync(join(outDir, target.file), png);
  console.log(`wrote client/public/${target.file} (${png.length} bytes)`);
}
