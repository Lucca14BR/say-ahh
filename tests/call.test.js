import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDuration, callView } from '../public/js/call.js';
import { SOUNDS, soundLength, RING_PERIOD_S } from '../public/js/sfx-spec.js';
import { speakState, SPEAK_TEXT, shouldAutoListen } from '../public/js/speak-mode.js';
import { buildClinicPrompt } from '../lib/clinic.js';

test('duração da ligação: minutos e segundos, nunca negativa', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(7), '0:07');
  assert.equal(formatDuration(65), '1:05');
  assert.equal(formatDuration(600), '10:00');
  assert.equal(formatDuration(-5), '0:00');
  assert.equal(formatDuration(NaN), '0:00');
});

test('tela de ligação: tocando mostra atender e recusar; em chamada mostra mudo, tempo e desligar', () => {
  const ring = callView({ phase: 'ringing', muted: false });
  assert.equal(ring.screen, true);
  assert.equal(ring.bar, false);
  const live = callView({ phase: 'active', muted: false });
  assert.equal(live.screen, false);
  assert.equal(live.bar, true);
  assert.equal(live.muteLabel, 'Mudo');
  assert.equal(callView({ phase: 'active', muted: true }).muteLabel, 'Ativar microfone');
  const off = callView({ phase: null });
  assert.equal(off.screen, false);
  assert.equal(off.bar, false);
});

test('toque de telefone: dois toques por ciclo, cabe no período e o desligar existe', () => {
  assert.ok(SOUNDS.ring && SOUNDS.hangup);
  assert.ok(soundLength('ring') < RING_PERIOD_S);
  assert.ok(RING_PERIOD_S >= 2.5 && RING_PERIOD_S <= 4);
  assert.ok(soundLength('hangup') <= 1.6);
});

test('microfone mudo: estado "muted" com texto próprio e sem abrir sozinho', () => {
  assert.equal(speakState({ muted: true }), 'muted');
  assert.equal(speakState({ muted: true, speaking: true }), 'speaking');
  assert.equal(speakState({ muted: true, thinking: true }), 'thinking');
  assert.ok(SPEAK_TEXT.muted.big && SPEAK_TEXT.muted.hint);
  const base = { auto: true, state: 'muted', turnBased: true, entries: 4, lastAutoEntries: 2, micReady: true, idleMs: 900 };
  assert.equal(shouldAutoListen(base), false);
});

const args = (level, mode) => ({
  members: ['emma'], characters: { emma: { name: 'Emma', role: 'mãe', personality: 'warm' } }, history: [], topic: 'x', withImages: false, allowNarration: false, shownImages: [], level, mode,
});

test('no telefone a fala é bem curta (até 10 palavras) mesmo no nível avançado', () => {
  const phone = buildClinicPrompt(args('advanced', 'phone')).system;
  assert.match(phone, /max 10 words/);
  assert.doesNotMatch(buildClinicPrompt(args('advanced', 'visit')).system, /max 10 words/);
  assert.match(phone, /one short sentence/i);
});
