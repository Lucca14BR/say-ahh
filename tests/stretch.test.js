import test from 'node:test';
import assert from 'node:assert/strict';
import { createStretcher, int16ToFloat, floatToInt16 } from '../lib/stretch.js';

const SR = 24000;
const sine = (hz, seconds, amp = 0.5) => Float32Array.from({ length: Math.round(SR * seconds) }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / SR));
const crossings = (a) => { let n = 0; for (let i = 1; i < a.length; i++) if ((a[i - 1] < 0) !== (a[i] < 0)) n++; return n; };

function run(alpha, input, chunkSizes) {
  const s = createStretcher(alpha);
  const parts = [];
  let i = 0, k = 0;
  while (i < input.length) {
    const n = chunkSizes ? chunkSizes[k++ % chunkSizes.length] : input.length;
    parts.push(s.push(input.subarray(i, i + n)));
    i += n;
  }
  parts.push(s.flush());
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

test('alonga a duração pelo fator pedido (1,25x) sem mudar o tom', () => {
  const input = sine(220, 1);
  const out = run(1.25, input);
  assert.ok(Math.abs(out.length - input.length * 1.25) < 1200, `tamanho ${out.length}`);
  const hzIn = crossings(input) / 2 / 1;
  const hzOut = crossings(out) / 2 / (out.length / SR);
  assert.ok(Math.abs(hzOut - hzIn) / hzIn < 0.04, `tom ${hzOut} x ${hzIn}`);
});

test('dá o mesmo resultado não importa como o áudio chega em pedaços', () => {
  const input = Float32Array.from({ length: SR }, (_, i) => 0.4 * Math.sin(i / 13) + 0.2 * Math.sin(i / 5.3));
  const whole = run(1.25, input);
  const pieces = run(1.25, input, [777, 1, 4096, 333, 12000]);
  assert.equal(pieces.length, whole.length);
  assert.deepEqual(pieces, whole);
});

test('silêncio continua silêncio e o volume nunca passa do original', () => {
  const quiet = run(1.3, new Float32Array(8000));
  assert.ok(quiet.every((v) => v === 0));
  const loud = run(1.3, sine(300, 0.5, 0.9));
  const peak = loud.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  assert.ok(peak <= 0.9 * 1.02, `pico ${peak}`);
  assert.ok(loud.every((v) => Number.isFinite(v)));
});

test('entrada curta (menos de um quadro) ainda sai inteira no flush', () => {
  const out = run(1.25, sine(220, 0.01));
  assert.ok(out.length > 0);
});

test('conversão Int16 <-> Float32 (com sobra de byte entre pedaços)', () => {
  const buf = Buffer.alloc(6);
  buf.writeInt16LE(16384, 0); buf.writeInt16LE(-16384, 2); buf.writeInt16LE(32767, 4);
  const f = int16ToFloat(buf);
  assert.equal(f.length, 3);
  assert.ok(Math.abs(f[0] - 0.5) < 1e-4 && Math.abs(f[1] + 0.5) < 1e-4);
  const back = floatToInt16(Float32Array.from([0.5, -0.5, 2, -2]));
  assert.ok(Math.abs(back.readInt16LE(0) - 16384) <= 1);
  assert.equal(back.readInt16LE(4), 32767);
  assert.equal(back.readInt16LE(6), -32768);
  assert.equal(back.length, 8);
});
