import test from 'node:test';
import assert from 'node:assert/strict';
import { shiftWavPitch } from '../lib/wav.js';

// WAV mínimo: cabeçalho de 44 bytes (mono, 16 bits) + 4 amostras.
function wav(sampleRate = 24000) {
  const b = Buffer.alloc(44 + 8);
  b.write('RIFF', 0); b.writeUInt32LE(36 + 8, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sampleRate, 24); b.writeUInt32LE(sampleRate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(8, 40);
  b.writeInt16LE(100, 44); b.writeInt16LE(-100, 46); b.writeInt16LE(200, 48); b.writeInt16LE(-200, 50);
  return b;
}

test('subir o tom troca a taxa de amostragem do cabeçalho e não mexe nas amostras', () => {
  const src = wav(24000);
  const out = shiftWavPitch(src, 1.25);
  assert.equal(out.readUInt32LE(24), 30000);          // 24000 × 1,25
  assert.equal(out.readUInt32LE(28), 60000);          // bytes por segundo acompanham
  assert.deepEqual(out.subarray(44), src.subarray(44));
  assert.equal(src.readUInt32LE(24), 24000, 'o original não é alterado');
});

test('fator 1, fator inválido ou arquivo que não é WAV voltam como estavam', () => {
  const src = wav();
  assert.equal(shiftWavPitch(src, 1), src);
  assert.equal(shiftWavPitch(src, 0), src);
  assert.equal(shiftWavPitch(src, NaN), src);
  const lixo = Buffer.from('não sou um wav');
  assert.equal(shiftWavPitch(lixo, 1.3), lixo);
});
