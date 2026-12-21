/**
 * Pure TypeScript ISO/IEC 18004 QR Code encoder (Byte mode, ECC Level L/M, Versions 1–6).
 * Generates a genuine scannable matrix offline with zero external APIs or packages.
 */

// GF(256) with primitive polynomial 0x11d (x^8 + x^4 + x^3 + x^2 + 1)
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    EXP[i] = EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let g: number[] = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) {
      next[j] ^= g[j];
      next[j + 1] ^= gfMul(g[j], EXP[i]);
    }
    g = next;
  }
  return new Uint8Array(g);
}

function rsComputeEcc(data: Uint8Array, eccLen: number): Uint8Array {
  const gen = rsGeneratorPoly(eccLen);
  const res = new Uint8Array(eccLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[eccLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < eccLen; j++) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return res;
}

interface VersionSpec {
  version: number;
  size: number;
  dataBytes: number;
  eccBytesPerBlock: number;
  blocks: number;
  alignCenters: number[];
}

// ECC Level M specifications for Versions 1 to 6 (Byte mode max capacity: dataBytes - 2)
const VERSION_SPECS_M: VersionSpec[] = [
  { version: 1, size: 21, dataBytes: 16, eccBytesPerBlock: 10, blocks: 1, alignCenters: [] },
  { version: 2, size: 25, dataBytes: 28, eccBytesPerBlock: 16, blocks: 1, alignCenters: [6, 18] },
  { version: 3, size: 29, dataBytes: 44, eccBytesPerBlock: 26, blocks: 1, alignCenters: [6, 22] },
  { version: 4, size: 33, dataBytes: 64, eccBytesPerBlock: 18, blocks: 2, alignCenters: [6, 26] },
  { version: 5, size: 37, dataBytes: 86, eccBytesPerBlock: 24, blocks: 2, alignCenters: [6, 30] },
  { version: 6, size: 41, dataBytes: 108, eccBytesPerBlock: 16, blocks: 4, alignCenters: [6, 34] },
];

// Precomputed BCH format info strings for ECC Level M (00) + Mask 0..7, XORed with 0x5412
const FORMAT_INFO_M = [
  0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0,
];

function selectVersion(byteLen: number): VersionSpec {
  // Byte mode overhead: 4 bits mode + 8 bits length + 4 bits terminator -> ceil = 2 bytes header
  const needed = byteLen + 2;
  for (const spec of VERSION_SPECS_M) {
    if (needed <= spec.dataBytes) return spec;
  }
  return VERSION_SPECS_M[VERSION_SPECS_M.length - 1];
}

function encodeDataCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const maxPayload = spec.dataBytes - 2;
  const payload = bytes.length > maxPayload ? bytes.slice(0, maxPayload) : bytes;

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Byte mode indicator = 0100
  pushBits(0b0100, 4);
  // Character count indicator (8 bits for versions 1–9)
  pushBits(payload.length, 8);
  for (const b of payload) {
    pushBits(b, 8);
  }
  // Terminator (up to 4 zero bits)
  const totalBits = spec.dataBytes * 8;
  for (let i = 0; i < 4 && bits.length < totalBits; i++) {
    bits.push(0);
  }
  // Pad to byte boundary
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = new Uint8Array(spec.dataBytes);
  let byteIdx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    codewords[byteIdx++] = val;
  }
  // Alternate pad bytes 0xEC, 0x11
  const pads = [0xec, 0x11];
  let p = 0;
  while (byteIdx < spec.dataBytes) {
    codewords[byteIdx++] = pads[p % 2];
    p++;
  }
  return codewords;
}

function buildInterleavedStream(data: Uint8Array, spec: VersionSpec): Uint8Array {
  const blockSize = Math.floor(spec.dataBytes / spec.blocks);
  const dataBlocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let b = 0; b < spec.blocks; b++) {
    const slice = data.slice(offset, offset + blockSize);
    offset += blockSize;
    dataBlocks.push(slice);
    eccBlocks.push(rsComputeEcc(slice, spec.eccBytesPerBlock));
  }

  const out: number[] = [];
  for (let i = 0; i < blockSize; i++) {
    for (let b = 0; b < spec.blocks; b++) out.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < spec.eccBytesPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) out.push(eccBlocks[b][i]);
  }
  return new Uint8Array(out);
}

function applyMaskBit(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function createBaseMatrix(spec: VersionSpec): {
  modules: number[][];
  isFunc: boolean[][];
} {
  const n = spec.size;
  const modules = Array.from({ length: n }, () => new Array(n).fill(0));
  const isFunc = Array.from({ length: n }, () => new Array(n).fill(false));

  const setModule = (r: number, c: number, val: boolean) => {
    if (r < 0 || r >= n || c < 0 || c >= n) return;
    modules[r][c] = val ? 1 : 0;
    isFunc[r][c] = true;
  };

  // Finder patterns + separators
  const drawFinder = (tr: number, tc: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = tr + r;
        const cc = tc + c;
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setModule(rr, cc, inOuter && (onBorder || inCore));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    setModule(6, i, i % 2 === 0);
    setModule(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  const centers = spec.alignCenters;
  for (const rCenter of centers) {
    for (const cCenter of centers) {
      if (isFunc[rCenter][cCenter]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const isEdge = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          setModule(rCenter + dr, cCenter + dc, isEdge);
        }
      }
    }
  }

  // Reserve format info areas
  for (let i = 0; i <= 8; i++) {
    if (!isFunc[8][i]) setModule(8, i, false);
    if (!isFunc[i][8]) setModule(i, 8, false);
  }
  for (let i = n - 8; i < n; i++) {
    setModule(8, i, false);
  }
  for (let i = n - 7; i < n; i++) {
    setModule(i, 8, false);
  }

  // Dark module
  setModule(n - 8, 8, true);

  return { modules, isFunc };
}

function writeFormatInfo(modules: number[][], mask: number): void {
  const n = modules.length;
  const info = FORMAT_INFO_M[mask];
  const bit = (i: number) => (info >>> i) & 1;

  for (let i = 0; i <= 5; i++) modules[8][i] = bit(i);
  modules[8][7] = bit(6);
  modules[8][8] = bit(7);
  modules[7][8] = bit(8);
  for (let i = 9; i <= 14; i++) modules[14 - i][8] = bit(i);

  for (let i = 0; i <= 6; i++) modules[n - 1 - i][8] = bit(i);
  for (let i = 7; i <= 14; i++) modules[8][n - 15 + i] = bit(i);
}

function scorePenalty(modules: number[][]): number {
  const n = modules.length;
  let penalty = 0;

  // Rule 1: consecutive runs >= 5
  for (let r = 0; r < n; r++) {
    let runLen = 1;
    for (let c = 1; c < n; c++) {
      if (modules[r][c] === modules[r][c - 1]) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < n; c++) {
    let runLen = 1;
    for (let r = 1; r < n; r++) {
      if (modules[r][c] === modules[r - 1][c]) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  // Rule 4: dark ratio balance
  let dark = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) dark += modules[r][c];
  }
  const pct = (dark * 100) / (n * n);
  penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;

  return penalty;
}

export interface QrMatrix {
  version: number;
  size: number;
  modules: boolean[][];
}

export function generateQrMatrix(text: string): QrMatrix {
  const bytes = new TextEncoder().encode(text);
  const spec = selectVersion(bytes.length);
  const dataCodewords = encodeDataCodewords(bytes, spec);
  const stream = buildInterleavedStream(dataCodewords, spec);
  const { modules: baseModules, isFunc } = createBaseMatrix(spec);
  const n = spec.size;

  // Place data bits in zig-zag order
  const placed = baseModules.map((row) => [...row]);
  let bitIdx = 0;
  const totalBits = stream.length * 8;
  let upward = true;

  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < n; vert++) {
      const r = upward ? n - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (isFunc[r][c]) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          bit = (stream[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
          bitIdx++;
        }
        placed[r][c] = bit;
      }
    }
    upward = !upward;
  }

  // Pick lowest-penalty mask
  let bestMask = 0;
  let bestPenalty = Infinity;
  let bestMatrix: number[][] = placed;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = placed.map((row) => [...row]);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!isFunc[r][c] && applyMaskBit(mask, r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }
    writeFormatInfo(candidate, mask);
    const p = scorePenalty(candidate);
    if (p < bestPenalty) {
      bestPenalty = p;
      bestMask = mask;
      bestMatrix = candidate;
    }
  }
  void bestMask;

  return {
    version: spec.version,
    size: n,
    modules: bestMatrix.map((row) => row.map((v) => v === 1)),
  };
}
