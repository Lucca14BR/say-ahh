import test from 'node:test';
import assert from 'node:assert/strict';
import { SOUNDS, soundNames, soundLength, isSoundOn } from '../public/js/sfx-spec.js';

test('os sons que o app usa existem', () => {
  for (const n of ['tap', 'pick', 'correct', 'wrong', 'complete', 'soft', 'match', 'next']) assert.ok(SOUNDS[n], n);
  assert.deepEqual(soundNames().sort(), Object.keys(SOUNDS).sort());
});

test('cada som é curto, suave e com notas válidas', () => {
  for (const [name, notes] of Object.entries(SOUNDS)) {
    assert.ok(notes.length >= 1, name);
    assert.ok(soundLength(name) <= 1.6, `${name} longo demais: ${soundLength(name)}s`);
    for (const n of notes) {
      assert.ok(n.f >= 100 && n.f <= 3000, `${name}: frequência ${n.f}`);
      assert.ok(n.at >= 0 && n.dur > 0.02 && n.dur <= 1.2, `${name}: tempo`);
      assert.ok(n.gain > 0 && n.gain <= 0.3, `${name}: volume ${n.gain} (alto demais assusta)`);
      assert.ok(['sine', 'triangle', 'square', 'sawtooth'].includes(n.type), `${name}: tipo`);
    }
  }
});

test('o clique é bem mais curto que a conclusão', () => {
  assert.ok(soundLength('tap') < 0.15);
  assert.ok(soundLength('complete') > soundLength('correct'));
});

test('acerto sobe de tom e erro desce', () => {
  const up = SOUNDS.correct.map((n) => n.f);
  assert.deepEqual([...up].sort((a, b) => a - b).slice(0, 3), up.slice(0, 3), 'acerto: notas sobem');
  const w = SOUNDS.wrong[0];
  assert.ok(w.to && w.to < w.f, 'erro: desliza para baixo');
});

test('som vem ligado, a menos que a pessoa desligue', () => {
  assert.equal(isSoundOn({}), true);
  assert.equal(isSoundOn({ sound: true }), true);
  assert.equal(isSoundOn({ sound: false }), false);
  assert.equal(isSoundOn(undefined), true);
});
