/** Just enough MP3 parsing to time a clip and to join clips into one file without ffmpeg. */

const BITRATES_V1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BITRATES_V2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const RATES = [44100, 48000, 32000];

type Frame = { size: number; samples: number; rate: number };

/** Reads a Layer III frame header, or returns null if there isn't one at `i`. */
function frameAt(b: Uint8Array, i: number): Frame | null {
  if (i + 4 > b.length || b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) return null;
  const version = (b[i + 1] >> 3) & 3; // 3 = MPEG1, 2 = MPEG2, 0 = MPEG2.5
  const layer = (b[i + 1] >> 1) & 3; // 1 = Layer III
  const bitrateIndex = b[i + 2] >> 4;
  const rateIndex = (b[i + 2] >> 2) & 3;
  if (version === 1 || layer !== 1 || bitrateIndex === 0 || bitrateIndex === 15 || rateIndex === 3) return null;
  const v1 = version === 3;
  const kbps = (v1 ? BITRATES_V1 : BITRATES_V2)[bitrateIndex];
  const rate = RATES[rateIndex] / (v1 ? 1 : version === 2 ? 2 : 4);
  const samples = v1 ? 1152 : 576;
  const padding = (b[i + 2] >> 1) & 1;
  return { size: Math.floor(((samples / 8) * kbps * 1000) / rate) + padding, samples, rate };
}

function audioStart(b: Uint8Array): number {
  let i = 0;
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) {
    i = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]);
  }
  while (i < b.length && !frameAt(b, i)) i++;
  return i;
}

/** The first frame may hold only a Xing/Info length table, which would be wrong once clips are joined. */
function isInfoFrame(b: Uint8Array, i: number, size: number): boolean {
  const head = String.fromCharCode(...b.subarray(i, Math.min(i + size, i + 48)));
  return head.includes("Xing") || head.includes("Info");
}

/** Audio frames only, with tags and the length table removed. */
export function parseMp3(b: Uint8Array): { audio: Uint8Array; durationMs: number } {
  let i = audioStart(b);
  const first = frameAt(b, i);
  if (first && isInfoFrame(b, i, first.size)) i += first.size;
  const start = i;
  let seconds = 0;
  for (let f = frameAt(b, i); f && i + f.size <= b.length; f = frameAt(b, i)) {
    seconds += f.samples / f.rate;
    i += f.size;
  }
  return { audio: b.subarray(start, i), durationMs: Math.round(seconds * 1000) };
}
