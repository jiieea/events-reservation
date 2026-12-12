/*
 * Small, dependency-free QR encoder for e-ticket codes.
 * Supports QR Model 2 Version 1-L alphanumeric payloads (up to 25 characters),
 * which covers codes such as EVT-K7Q2-9XA1. All QR work stays in this browser.
 */

// qr-code.js untuk mengenerate qr yang dinamis sesuai id dari tiketnya
const QRCode = (() => {
  "use strict";

  const SIZE = 21;
  const DATA_CODEWORDS = 19;
  const ECC_CODEWORDS = 7;
  const ALPHANUMERIC = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";

  function appendBits(bits, value, length) {
    for (let shift = length - 1; shift >= 0; shift -= 1) {
      bits.push((value >>> shift) & 1);
    }
  }

  function encodeData(text) {
    if (!text || text.length > 25 || [...text].some((char) => !ALPHANUMERIC.includes(char))) {
      throw new Error("Ticket code must use up to 25 QR alphanumeric characters.");
    }
    const bits = [];
    appendBits(bits, 0b0010, 4); // QR alphanumeric mode
    appendBits(bits, text.length, 9); // Version 1-9 character count field
    for (let index = 0; index + 1 < text.length; index += 2) {
      const value = ALPHANUMERIC.indexOf(text[index]) * 45 + ALPHANUMERIC.indexOf(text[index + 1]);
      appendBits(bits, value, 11);
    }
    if (text.length % 2) appendBits(bits, ALPHANUMERIC.indexOf(text[text.length - 1]), 6);

    const capacity = DATA_CODEWORDS * 8;
    for (let count = Math.min(4, capacity - bits.length); count > 0; count -= 1) bits.push(0);
    while (bits.length % 8) bits.push(0);

    const bytes = [];
    for (let index = 0; index < bits.length; index += 8) {
      bytes.push(bits.slice(index, index + 8).reduce((value, bit) => (value << 1) | bit, 0));
    }
    for (let pad = 0; bytes.length < DATA_CODEWORDS; pad += 1) {
      bytes.push(pad % 2 === 0 ? 0xec : 0x11);
    }
    return bytes;
  }

  function multiplyGF(left, right) {
    let result = 0;
    for (let bit = 7; bit >= 0; bit -= 1) {
      result = (result << 1) ^ ((result >>> 7) * 0x11d);
      result ^= ((right >>> bit) & 1) * left;
    }
    return result;
  }

  function errorCorrection(data) {
    let generator = [1];
    let root = 1;
    for (let index = 0; index < ECC_CODEWORDS; index += 1) {
      const next = Array(generator.length + 1).fill(0);
      generator.forEach((coefficient, position) => {
        next[position] ^= coefficient;
        next[position + 1] ^= multiplyGF(coefficient, root);
      });
      generator = next;
      root = multiplyGF(root, 2);
    }

    const remainder = Array(ECC_CODEWORDS).fill(0);
    data.forEach((byte) => {
      const factor = byte ^ remainder[0];
      remainder.shift();
      remainder.push(0);
      for (let index = 0; index < ECC_CODEWORDS; index += 1) {
        remainder[index] ^= multiplyGF(generator[index + 1], factor);
      }
    });
    return remainder;
  }

  function makeMatrix(text) {
    const matrix = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));
    const reserved = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));
    const setFunction = (x, y, dark) => {
      matrix[y][x] = Boolean(dark);
      reserved[y][x] = true;
    };

    // Finder patterns include the white separator around each 7x7 marker.
    [[3, 3], [SIZE - 4, 3], [3, SIZE - 4]].forEach(([centerX, centerY]) => {
      for (let dy = -4; dy <= 4; dy += 1) {
        for (let dx = -4; dx <= 4; dx += 1) {
          const x = centerX + dx;
          const y = centerY + dy;
          if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
          const distance = Math.max(Math.abs(dx), Math.abs(dy));
          setFunction(x, y, distance !== 4 && (distance === 3 || distance <= 1));
        }
      }
    });

    // Version 1 has timing patterns but no alignment or version-information patterns.
    for (let position = 8; position < SIZE - 8; position += 1) {
      setFunction(position, 6, position % 2 === 0);
      setFunction(6, position, position % 2 === 0);
    }

    // Error-correction level L (01), mask 0; BCH remainder plus the QR format mask.
    const mask = 0;
    const formatData = (0b01 << 3) | mask;
    let formatRemainder = formatData;
    for (let bit = 0; bit < 10; bit += 1) {
      formatRemainder = (formatRemainder << 1) ^ ((formatRemainder >>> 9) * 0x537);
    }
    const formatBits = ((formatData << 10) | formatRemainder) ^ 0x5412;
    const formatBit = (index) => ((formatBits >>> index) & 1) !== 0;
    for (let index = 0; index <= 5; index += 1) setFunction(8, index, formatBit(index));
    setFunction(8, 7, formatBit(6));
    setFunction(8, 8, formatBit(7));
    setFunction(7, 8, formatBit(8));
    for (let index = 9; index < 15; index += 1) setFunction(14 - index, 8, formatBit(index));
    for (let index = 0; index < 8; index += 1) setFunction(SIZE - 1 - index, 8, formatBit(index));
    for (let index = 8; index < 15; index += 1) setFunction(8, SIZE - 15 + index, formatBit(index));
    setFunction(8, SIZE - 8, true); // Fixed dark module

    const data = encodeData(text);
    const codewords = data.concat(errorCorrection(data));
    const bits = codewords.flatMap((byte) => Array.from({ length: 8 }, (_, bit) => (byte >>> (7 - bit)) & 1));
    let bitIndex = 0;
    let upward = true;
    for (let right = SIZE - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5; // Column 6 is reserved for the vertical timing pattern.
      for (let vertical = 0; vertical < SIZE; vertical += 1) {
        const y = upward ? SIZE - 1 - vertical : vertical;
        for (let side = 0; side < 2; side += 1) {
          const x = right - side;
          if (reserved[y][x]) continue;
          const value = bitIndex < bits.length ? bits[bitIndex] : 0;
          bitIndex += 1;
          matrix[y][x] = Boolean(value ^ ((x + y) % 2 === 0 ? 1 : 0));
        }
      }
      upward = !upward;
    }
    return matrix;
  }

  function render(canvas, text, scale = 8) {
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error("A canvas element is required.");
    const matrix = makeMatrix(String(text));
    const quietZone = 4;
    const width = (SIZE + quietZone * 2) * scale;
    canvas.width = width;
    canvas.height = width;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `QR code untuk e-ticket ${text}`);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is not available.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, width);
    context.fillStyle = "#000";
    matrix.forEach((row, y) => row.forEach((dark, x) => {
      if (dark) context.fillRect((x + quietZone) * scale, (y + quietZone) * scale, scale, scale);
    }));
  }

  return { render };
})();
