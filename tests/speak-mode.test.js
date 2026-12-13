import test from 'node:test';
import assert from 'node:assert/strict';
import { speakState, SPEAK_TEXT, shouldAutoListen } from '../public/js/speak-mode.js';

test('o estado vem da etapa mais próxima da usuária: gravando > transcrevendo > ouvindo > pensando > sua vez', () => {
  assert.equal(speakState({}), 'idle');
  assert.equal(speakState({ thinking: true }), 'thinking');
  assert.equal(speakState({ thinking: true, speaking: true }), 'speaking');
  assert.equal(speakState({ speaking: true, transcribing: true }), 'transcribing');
  assert.equal(speakState({ transcribing: true, recording: true }), 'listening');
});

test('cada estado tem um texto grande e uma dica em português; o de gravar é "FALE"', () => {
  for (const s of ['idle', 'listening', 'transcribing', 'thinking', 'speaking']) {
    assert.ok(SPEAK_TEXT[s].big && SPEAK_TEXT[s].hint, s);
  }
  assert.equal(SPEAK_TEXT.listening.big, 'FALE');
});

const base = { auto: true, state: 'idle', turnBased: true, entries: 4, lastAutoEntries: 2, micReady: true, idleMs: 900 };

test('ligação automática: abre o microfone sozinha quando é a vez dela, depois de uma pausa curta', () => {
  assert.equal(shouldAutoListen(base), true);
});

test('não abre se o automático está desligado, se não é a vez, ou se o microfone não está pronto', () => {
  assert.equal(shouldAutoListen({ ...base, auto: false }), false);
  assert.equal(shouldAutoListen({ ...base, state: 'speaking' }), false);
  assert.equal(shouldAutoListen({ ...base, state: 'thinking' }), false);
  assert.equal(shouldAutoListen({ ...base, turnBased: false }), false);
  assert.equal(shouldAutoListen({ ...base, micReady: false }), false);
});

test('espera a pausa de 600 ms para não pegar o final do áudio nem o eco', () => {
  assert.equal(shouldAutoListen({ ...base, idleMs: 300 }), false);
});

test('se ela não falou nada, não reabre em loop: só quando chegar uma fala nova', () => {
  assert.equal(shouldAutoListen({ ...base, entries: 2, lastAutoEntries: 2 }), false);
  assert.equal(shouldAutoListen({ ...base, entries: 3, lastAutoEntries: 2 }), true);
});
