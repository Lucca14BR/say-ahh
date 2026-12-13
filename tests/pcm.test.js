import test from 'node:test';
import assert from 'node:assert/strict';
import { createPcmAssembler } from '../public/js/pcm.js';

const bytes = (...samples) => { const b = new Uint8Array(samples.length * 2); const v = new DataView(b.buffer); samples.forEach((s, i) => v.setInt16(i * 2, s, true)); return b; };

test('junta pedaços pequenos até ter o tamanho mínimo e só então entrega um bloco', () => {
  const a = createPcmAssembler(4);
  assert.deepEqual(a.push(bytes(16384, 0)), []);
  const out = a.push(bytes(-16384, 8192));
  assert.equal(out.length, 1);
  assert.equal(out[0].length, 4);
  assert.ok(Math.abs(out[0][0] - 0.5) < 1e-4 && Math.abs(out[0][2] + 0.5) < 1e-4);
});

test('um byte sobrando no fim do pedaço espera pelo seguinte', () => {
  const a = createPcmAssembler(2);
  const all = bytes(100, 200, 300);
  const first = a.push(all.subarray(0, 3));          // 1,5 amostra
  const second = a.push(all.subarray(3));
  const blocks = [...first, ...second, ...a.flush()];
  const total = blocks.reduce((n, b) => n + b.length, 0);
  assert.equal(total, 3);
  assert.ok(Math.abs(blocks[0][0] - 100 / 32768) < 1e-6);
});

test('flush entrega o que sobrou, e depois não entrega mais nada', () => {
  const a = createPcmAssembler(100);
  a.push(bytes(1, 2, 3));
  const rest = a.flush();
  assert.equal(rest.length, 1);
  assert.equal(rest[0].length, 3);
  assert.deepEqual(a.flush(), []);
});
