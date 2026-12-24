/**
 * Sinh âm thanh phản hồi (đúng, sai, chuỗi đúng, hoàn thành) bằng tổng hợp sóng sin, không dùng file
 * của bên thứ ba nên không vướng bản quyền. Chạy: `npm run sounds -w apps/mobile`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 22050;
const OUT = new URL('../assets/sounds/', import.meta.url);

/** Nốt: [tần số Hz, bắt đầu (giây), độ dài (giây), âm lượng 0..1]. */
const SOUNDS = {
  correct: [
    [659.25, 0, 0.22, 0.5],
    [987.77, 0.09, 0.4, 0.55],
  ],
  wrong: [
    [233.08, 0, 0.2, 0.55],
    [174.61, 0.13, 0.34, 0.55],
  ],
  streak: [
    [659.25, 0, 0.2, 0.45],
    [830.61, 0.08, 0.2, 0.45],
    [987.77, 0.16, 0.2, 0.45],
    [1318.51, 0.24, 0.5, 0.5],
  ],
  finish: [
    [523.25, 0, 0.24, 0.45],
    [659.25, 0.13, 0.24, 0.45],
    [783.99, 0.26, 0.24, 0.45],
    [1046.5, 0.39, 0.9, 0.5],
    [783.99, 0.39, 0.9, 0.25],
    [659.25, 0.39, 0.9, 0.2],
  ],
};

function render(notes) {
  const seconds = Math.max(...notes.map(([, at, length]) => at + length));
  const samples = new Float64Array(Math.ceil(seconds * RATE));
  for (const [hz, at, length, volume] of notes) {
    const first = Math.round(at * RATE);
    const count = Math.floor(length * RATE);
    for (let i = 0; i < count && first + i < samples.length; i++) {
      const t = i / RATE;
      // Vào nhanh 6 ms, tắt dần như tiếng chuông, về 0 ở cuối để không có tiếng "tách".
      const envelope = Math.min(1, t / 0.006) * Math.exp((-4.5 * t) / length) * (1 - i / count);
      const wave =
        Math.sin(2 * Math.PI * hz * t) +
        0.28 * Math.sin(4 * Math.PI * hz * t) +
        0.1 * Math.sin(6 * Math.PI * hz * t);
      samples[first + i] += wave * envelope * volume;
    }
  }
  const peak = samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0);
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + samples.length * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); // PCM
  wav.writeUInt16LE(1, 22); // mono
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => wav.writeInt16LE(Math.round((s / peak) * 0.6 * 32767), 44 + i * 2));
  return wav;
}

mkdirSync(OUT, { recursive: true });
for (const [name, notes] of Object.entries(SOUNDS)) {
  writeFileSync(new URL(`${name}.wav`, OUT), render(notes));
}
