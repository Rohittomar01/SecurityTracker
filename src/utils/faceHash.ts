import {Buffer} from 'buffer';
import jpeg from 'jpeg-js';

// Ensure Buffer exists in React Native runtime
if (typeof global.Buffer === 'undefined') {
  (global as any).Buffer = Buffer;
}

// Simple average hash (aHash) resized to 8x8 grayscale
export const computeImageHash = (base64: string): string => {
  const raw = Buffer.from(base64, 'base64');
  const {data, width, height} = jpeg.decode(raw, {useTArray: true});
  // downsample to 8x8 by averaging blocks
  const rows = 8;
  const cols = 8;
  const blockW = width / cols;
  const blockH = height / rows;
  const pixels: number[] = [];

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const xStart = Math.floor(x * blockW);
      const xEnd = Math.floor((x + 1) * blockW);
      const yStart = Math.floor(y * blockH);
      const yEnd = Math.floor((y + 1) * blockH);
      let sum = 0;
      let count = 0;
      for (let yy = yStart; yy < yEnd; yy++) {
        for (let xx = xStart; xx < xEnd; xx++) {
          const idx = (yy * width + xx) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const gray = 0.299 * r + 0.587 * g + 0.114 * b;
          sum += gray;
          count++;
        }
      }
      pixels.push(sum / Math.max(count, 1));
    }
  }

  const avg = pixels.reduce((a, b) => a + b, 0) / pixels.length;
  return pixels.map(v => (v >= avg ? '1' : '0')).join('');
};

export const hammingDistance = (a: string, b: string): number => {
  if (a.length !== b.length) return Number.MAX_SAFE_INTEGER;
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) d++;
  }
  return d;
};

export const isFaceMatch = (hashA: string, hashB: string, maxDistance = 10): boolean => {
  return hammingDistance(hashA, hashB) <= maxDistance;
};
