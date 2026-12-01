/**
 * Pure JavaScript ISO/IEC 18004 QR Code Generator (Byte mode, ECC Level M, Versions 1–8)
 * Zero external dependencies — renders crisp, print-ready SVG QR codes offline.
 */
(function (root) {
  'use strict';

  // GF(256) with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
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

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeEC(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const work = new Uint8Array(data.length + ecCount);
    work.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = work[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          work[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return Array.from(work.slice(data.length));
  }

  // Version specs for ECC Level M (Versions 1..8)
  // [version, dataCapBytes, groups: [[count, dataCw, ecCw], ...], alignPositions]
  const SPECS_M = [
    null,
    { ver: 1, dataBytes: 14, totalDataCw: 16, groups: [[1, 16, 10]], align: [] },
    { ver: 2, dataBytes: 26, totalDataCw: 28, groups: [[1, 28, 16]], align: [6, 18] },
    { ver: 3, dataBytes: 42, totalDataCw: 44, groups: [[1, 44, 26]], align: [6, 22] },
    { ver: 4, dataBytes: 62, totalDataCw: 64, groups: [[2, 32, 18]], align: [6, 26] },
    { ver: 5, dataBytes: 84, totalDataCw: 86, groups: [[2, 43, 24]], align: [6, 30] },
    { ver: 6, dataBytes: 106, totalDataCw: 108, groups: [[4, 27, 16]], align: [6, 34] },
    { ver: 7, dataBytes: 122, totalDataCw: 124, groups: [[4, 31, 18]], align: [6, 22, 38] },
    { ver: 8, dataBytes: 152, totalDataCw: 154, groups: [[2, 38, 22], [2, 39, 22]], align: [6, 24, 42] }
  ];

  function encodeData(bytes) {
    const spec = SPECS_M.find((s) => s && bytes.length <= s.dataBytes);
    if (!spec) {
      throw new Error('URL is too long (max 152 bytes for Version 8 Level M QR).');
    }

    const bits = [];
    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >>> i) & 1);
      }
    }

    // Byte mode (0100) + 8-bit count
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    for (let i = 0; i < bytes.length; i++) {
      pushBits(bytes[i], 8);
    }

    const maxDataBits = spec.totalDataCw * 8;
    const termLen = Math.min(4, maxDataBits - bits.length);
    pushBits(0, termLen);
    while (bits.length % 8 !== 0) bits.push(0);

    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (bits.length < maxDataBits) {
      pushBits(padBytes[padIdx % 2], 8);
      padIdx++;
    }

    const dataCodewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataCodewords.push(b);
    }

    // Split into RS blocks & interleave
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    spec.groups.forEach(([count, dataCw, ecCw]) => {
      for (let k = 0; k < count; k++) {
        const block = dataCodewords.slice(offset, offset + dataCw);
        offset += dataCw;
        dataBlocks.push(block);
        ecBlocks.push(rsComputeEC(block, ecCw));
      }
    });

    const interleaved = [];
    const maxDataBlockLen = Math.max(...dataBlocks.map((b) => b.length));
    for (let i = 0; i < maxDataBlockLen; i++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (i < dataBlocks[b].length) interleaved.push(dataBlocks[b][i]);
      }
    }
    const maxEcBlockLen = Math.max(...ecBlocks.map((b) => b.length));
    for (let i = 0; i < maxEcBlockLen; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        if (i < ecBlocks[b].length) interleaved.push(ecBlocks[b][i]);
      }
    }

    return { spec, codewords: interleaved };
  }

  function bchFormat(eccBits2, maskPattern3) {
    const data5 = (eccBits2 << 3) | maskPattern3;
    let rem = data5 << 10;
    const poly = 0x537;
    for (let i = 14; i >= 10; i--) {
      if ((rem >>> i) & 1) rem ^= poly << (i - 10);
    }
    return ((data5 << 10) | rem) ^ 0x5412;
  }

  function bchVersion(ver) {
    let rem = ver << 12;
    const poly = 0x1f25;
    for (let i = 17; i >= 12; i--) {
      if ((rem >>> i) & 1) rem ^= poly << (i - 12);
    }
    return (ver << 12) | rem;
  }

  function buildMatrix(spec, codewords) {
    const size = spec.ver * 4 + 17;
    const grid = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    function setFunc(r, c, val) {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      grid[r][c] = val ? 1 : 0;
      isFunc[r][c] = 1;
    }

    function placeFinder(top, left) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = top + dr;
          const c = left + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          const on =
            (dr >= 0 && dr <= 6 && (dc === 0 || dc === 6)) ||
            (dc >= 0 && dc <= 6 && (dr === 0 || dr === 6)) ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
          setFunc(r, c, on ? 1 : 0);
        }
      }
    }

    function placeAlignment(centerR, centerC) {
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const on = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(centerR + dr, centerC + dc, on ? 1 : 0);
        }
      }
    }

    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    // Alignment patterns
    const pos = spec.align;
    for (let i = 0; i < pos.length; i++) {
      for (let j = 0; j < pos.length; j++) {
        const r = pos[i];
        const c = pos[j];
        if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) {
          continue;
        }
        placeAlignment(r, c);
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const bit = i % 2 === 0 ? 1 : 0;
      if (!isFunc[6][i]) setFunc(6, i, bit);
      if (!isFunc[i][6]) setFunc(i, 6, bit);
    }

    // Dark module
    setFunc(size - 8, 8, 1);

    // Reserve format areas
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        if (!isFunc[8][i]) setFunc(8, i, 0);
        if (!isFunc[i][8]) setFunc(i, 8, 0);
      }
    }
    for (let i = 0; i < 8; i++) {
      if (!isFunc[8][size - 1 - i]) setFunc(8, size - 1 - i, 0);
      if (!isFunc[size - 1 - i][8]) setFunc(size - 1 - i, 8, 0);
    }

    // Version info for >= 7
    if (spec.ver >= 7) {
      const vBits = bchVersion(spec.ver);
      for (let i = 0; i < 18; i++) {
        const bit = (vBits >>> i) & 1;
        const r = Math.floor(i / 3);
        const c = size - 11 + (i % 3);
        setFunc(r, c, bit);
        setFunc(c, r, bit);
      }
    }

    // Place data bits (zigzag)
    let cwIdx = 0;
    let bitIdx = 7;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let lr = 0; lr < 2; lr++) {
          const c = right - lr;
          if (!isFunc[r][c]) {
            let bit = 0;
            if (cwIdx < codewords.length) {
              bit = (codewords[cwIdx] >>> bitIdx) & 1;
              bitIdx--;
              if (bitIdx < 0) {
                bitIdx = 7;
                cwIdx++;
              }
            }
            grid[r][c] = bit;
          }
        }
      }
      upward = !upward;
    }

    // Try all 8 masks and pick lowest penalty
    function maskFn(mask, r, c) {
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

    function applyFormat(mat, mask) {
      const fmt = bchFormat(0b00, mask); // ECC Level M = 00
      // ISO/IEC 18004 Section 7.9: bit 14 (MSB) -> (8,0) & (size-1,8), bit 0 (LSB) -> (0,8) & (8,size-1)
      for (let i = 0; i <= 5; i++) {
        const b = (fmt >>> (14 - i)) & 1;
        mat[8][i] = b;
        mat[size - 1 - i][8] = b;
      }
      mat[8][7] = (fmt >>> 8) & 1;
      mat[size - 7][8] = (fmt >>> 8) & 1;
      mat[8][8] = (fmt >>> 7) & 1;
      mat[8][size - 8] = (fmt >>> 7) & 1;
      mat[7][8] = (fmt >>> 6) & 1;
      mat[8][size - 7] = (fmt >>> 6) & 1;
      for (let i = 0; i <= 5; i++) {
        const b = (fmt >>> (5 - i)) & 1;
        mat[5 - i][8] = b;
        mat[8][size - 6 + i] = b;
      }
    }

    function scorePenalty(mat) {
      let penalty = 0;
      // Rule 1: 5+ consecutive same color in row/col
      for (let r = 0; r < size; r++) {
        let runColor = mat[r][0], runLen = 1;
        for (let c = 1; c < size; c++) {
          if (mat[r][c] === runColor) {
            runLen++;
          } else {
            if (runLen >= 5) penalty += 3 + (runLen - 5);
            runColor = mat[r][c];
            runLen = 1;
          }
        }
        if (runLen >= 5) penalty += 3 + (runLen - 5);
      }
      for (let c = 0; c < size; c++) {
        let runColor = mat[0][c], runLen = 1;
        for (let r = 1; r < size; r++) {
          if (mat[r][c] === runColor) {
            runLen++;
          } else {
            if (runLen >= 5) penalty += 3 + (runLen - 5);
            runColor = mat[r][c];
            runLen = 1;
          }
        }
        if (runLen >= 5) penalty += 3 + (runLen - 5);
      }
      // Rule 2: 2x2 blocks
      for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
          const sum = mat[r][c] + mat[r][c + 1] + mat[r + 1][c] + mat[r + 1][c + 1];
          if (sum === 0 || sum === 4) penalty += 3;
        }
      }
      // Rule 4: dark ratio
      let dark = 0;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) dark += mat[r][c];
      }
      const pct = (dark * 100) / (size * size);
      penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;
      return penalty;
    }

    let bestMatrix = null;
    let bestScore = Infinity;

    for (let mask = 0; mask < 8; mask++) {
      const candidate = grid.map((row, r) =>
        row.map((val, c) => (isFunc[r][c] ? val : val ^ (maskFn(mask, r, c) ? 1 : 0)))
      );
      applyFormat(candidate, mask);
      const score = scorePenalty(candidate);
      if (score < bestScore) {
        bestScore = score;
        bestMatrix = candidate;
      }
    }

    return bestMatrix;
  }

  function generateQRMatrix(text) {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(text);
    const { spec, codewords } = encodeData(bytes);
    return buildMatrix(spec, codewords);
  }

  function renderQRToSVGString(text, options) {
    const opts = Object.assign({ quietZone: 4, darkColor: '#252321', lightColor: '#FFFFFF' }, options);
    const matrix = generateQRMatrix(text);
    const n = matrix.length;
    const total = n + opts.quietZone * 2;
    let paths = '';
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (matrix[r][c]) {
          const start = c;
          while (c < n && matrix[r][c]) c++;
          const len = c - start;
          paths += `M${start + opts.quietZone},${r + opts.quietZone}h${len}v1h-${len}z`;
        } else {
          c++;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="QR code linking to ${text.replace(/"/g, '&quot;')}"><rect width="${total}" height="${total}" fill="${opts.lightColor}"/><path d="${paths}" fill="${opts.darkColor}"/></svg>`;
  }

  root.BhoiteQR = {
    generateMatrix: generateQRMatrix,
    toSVGString: renderQRToSVGString
  };
})(typeof window !== 'undefined' ? window : globalThis);
