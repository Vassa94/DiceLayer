import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { resolve } from "node:path";

/**
 * Generates clean RGBA PNG icons (32, 128, 256, 512), a Windows ICO,
 * and a macOS ICNS with a crimson/gold D20 hexagon emblem so Tauri
 * bundles cleanly on Windows, macOS, and Linux.
 */

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function renderD20Icon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.44;

  const verts = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 90);
    verts.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
  }

  function pointInHex(px, py) {
    let inside = false;
    for (let i = 0, j = 5; i < 6; j = i++) {
      const [xi, yi] = verts[i];
      const [xj, yj] = verts[j];
      const intersect =
        yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function distToSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  const innerR = radius * 0.52;
  const tri = [
    [cx, cy - innerR * 0.95],
    [cx + innerR * 0.88, cy + innerR * 0.62],
    [cx - innerR * 0.88, cy + innerR * 0.62],
  ];

  const strokeW = Math.max(1.2, size * 0.032);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      if (!pointInHex(x + 0.5, y + 0.5)) {
        buf[idx + 3] = 0;
        continue;
      }

      // Rich crimson velvet-to-burgundy gradient
      const t = y / size;
      let r = Math.round(168 - t * 88);
      let g = Math.round(24 - t * 14);
      let b = Math.round(40 - t * 18);

      if (x < cx && y < cy) {
        r = Math.min(255, r + 26);
        g = Math.min(255, g + 10);
        b = Math.min(255, b + 14);
      }

      // Antique brass edges (outer hex + inner D20 triangle + struts)
      let minD = Infinity;
      for (let i = 0; i < 6; i++) {
        const [x1, y1] = verts[i];
        const [x2, y2] = verts[(i + 1) % 6];
        minD = Math.min(minD, distToSeg(x + 0.5, y + 0.5, x1, y1, x2, y2));
      }
      for (let i = 0; i < 3; i++) {
        const [x1, y1] = tri[i];
        const [x2, y2] = tri[(i + 1) % 3];
        minD = Math.min(minD, distToSeg(x + 0.5, y + 0.5, x1, y1, x2, y2));
      }
      minD = Math.min(minD, distToSeg(x + 0.5, y + 0.5, tri[0][0], tri[0][1], verts[0][0], verts[0][1]));
      minD = Math.min(minD, distToSeg(x + 0.5, y + 0.5, tri[1][0], tri[1][1], verts[2][0], verts[2][1]));
      minD = Math.min(minD, distToSeg(x + 0.5, y + 0.5, tri[2][0], tri[2][1], verts[4][0], verts[4][1]));

      if (minD <= strokeW) {
        r = 235;
        g = 208;
        b = 148; // antique brass #ebd094
      }

      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = 255;
    }
  }

  return encodePng(size, size, buf);
}

function makeIcoFromPngs(pngEntries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngEntries.length, 4);

  const dirEntries = [];
  let offset = 6 + pngEntries.length * 16;

  for (const { size, png } of pngEntries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngEntries.map((e) => e.png)]);
}

function makeIcnsFromPngs(entries) {
  // Each entry: { type: "ic07" | "ic08" | "ic09", png: Buffer }
  const blocks = entries.map(({ type, png }) => {
    const hdr = Buffer.alloc(8);
    hdr.write(type, 0, 4, "ascii");
    hdr.writeUInt32BE(8 + png.length, 4);
    return Buffer.concat([hdr, png]);
  });
  const totalLen = 8 + blocks.reduce((acc, b) => acc + b.length, 0);
  const fileHdr = Buffer.alloc(8);
  fileHdr.write("icns", 0, 4, "ascii");
  fileHdr.writeUInt32BE(totalLen, 4);
  return Buffer.concat([fileHdr, ...blocks]);
}

const iconsDir = resolve("src-tauri/icons");
mkdirSync(iconsDir, { recursive: true });

const png32 = renderD20Icon(32);
const png128 = renderD20Icon(128);
const png256 = renderD20Icon(256);
const png512 = renderD20Icon(512);

const ico = makeIcoFromPngs([
  { size: 32, png: png32 },
  { size: 128, png: png128 },
  { size: 256, png: png256 },
]);

const icns = makeIcnsFromPngs([
  { type: "ic07", png: png128 },
  { type: "ic08", png: png256 },
  { type: "ic09", png: png512 },
]);

writeFileSync(resolve(iconsDir, "32x32.png"), png32);
writeFileSync(resolve(iconsDir, "128x128.png"), png128);
writeFileSync(resolve(iconsDir, "128x128@2x.png"), png256);
writeFileSync(resolve(iconsDir, "icon.png"), png512);
writeFileSync(resolve(iconsDir, "icon.ico"), ico);
writeFileSync(resolve(iconsDir, "icon.icns"), icns);
console.log("Generated Windows, macOS, and Linux icons in src-tauri/icons/");
