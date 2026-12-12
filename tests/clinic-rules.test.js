import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLINIC, joinNames, openingLine, shouldShowImage, roundContinues, canNudge, createNudgeTimer,
} from '../public/clinic.js';

test('constantes da consulta', () => {
  assert.deepEqual({ ...CLINIC }, { maxNudges: 2, maxTurns: 2, imageGap: 0 });
});

test('joinNames junta nomes em inglês', () => {
  assert.equal(joinNames(['Mark']), 'Mark');
  assert.equal(joinNames(['Mark', 'Lily']), 'Mark and Lily');
  assert.equal(joinNames(['Emma', 'Mark', 'Lily']), 'Emma, Mark and Lily');
});

test('openingLine é a frase fixa do narrador', () => {
  assert.equal(
    openingLine(['Emma', 'Mark', 'Lily']),
    '* Emma, Mark and Lily sit down in the clinic and wait for the doctor. *',
  );
});

test('shouldShowImage exige busca e não tem espaçamento mínimo (a relevância é decidida pela IA e pelo servidor)', () => {
  assert.equal(shouldShowImage({ wantsImage: true, linesSinceImage: 0 }), true);
  assert.equal(shouldShowImage({ wantsImage: false, linesSinceImage: 5 }), false);
});

test('roundContinues: até 2 falas e só se a fala atual não foi a última', () => {
  assert.equal(roundContinues({ turnsDone: 0, done: false }), true);
  assert.equal(roundContinues({ turnsDone: 1, done: false }), true);
  assert.equal(roundContinues({ turnsDone: 1, done: true }), false);
  assert.equal(roundContinues({ turnsDone: 2, done: false }), false);
});

test('canNudge só quando nada está acontecendo e há cobranças sobrando', () => {
  const idle = { paused: false, audioPlaying: false, recording: false, typing: false, nudgesInRow: 1 };
  assert.equal(canNudge(idle), true);
  for (const k of ['paused', 'audioPlaying', 'recording', 'typing']) {
    assert.equal(canNudge({ ...idle, [k]: true }), false, k);
  }
  assert.equal(canNudge({ ...idle, nudgesInRow: 2 }), false);
});

// Relógio falso: guarda o callback e o atraso; o teste "vence o tempo" chamando o callback.
function fakeTimers() {
  const t = { pending: new Map(), next: 1, delays: [] };
  t.set = (fn, ms) => { const id = t.next++; t.pending.set(id, fn); t.delays.push(ms); return id; };
  t.clear = (id) => t.pending.delete(id);
  t.fireAll = () => { const fns = [...t.pending.values()]; t.pending.clear(); fns.forEach((f) => f()); };
  return t;
}

test('timer: arm agenda com o atraso pedido e dispara onFire uma vez', () => {
  const timers = fakeTimers();
  let fired = 0;
  const timer = createNudgeTimer({ delayMs: 25000, canFire: () => true, onFire: () => { fired++; }, timers });
  timer.arm();
  assert.deepEqual(timers.delays, [25000]);
  timers.fireAll();
  assert.equal(fired, 1);
  timers.fireAll();
  assert.equal(fired, 1);   // não se re-agenda sozinho
});

test('timer: se canFire é falso, adia em vez de disparar', () => {
  const timers = fakeTimers();
  let fired = 0, ok = false;
  const timer = createNudgeTimer({ delayMs: 100, canFire: () => ok, onFire: () => { fired++; }, timers });
  timer.arm();
  timers.fireAll();
  assert.equal(fired, 0);
  assert.equal(timers.pending.size, 1);   // agendou de novo
  ok = true;
  timers.fireAll();
  assert.equal(fired, 1);
});

test('timer: armar duas vezes cancela o primeiro agendamento', () => {
  const timers = fakeTimers();
  let fired = 0;
  const timer = createNudgeTimer({ delayMs: 100, canFire: () => true, onFire: () => { fired++; }, timers });
  timer.arm();
  timer.arm();
  assert.equal(timers.pending.size, 1);
  timers.fireAll();
  assert.equal(fired, 1);
});

test('timer: disarm cancela, mesmo se o callback antigo ainda for chamado depois', () => {
  const timers = fakeTimers();
  let fired = 0;
  const timer = createNudgeTimer({ delayMs: 100, canFire: () => true, onFire: () => { fired++; }, timers });
  timer.arm();
  const stale = [...timers.pending.values()][0];
  timer.disarm();
  assert.equal(timers.pending.size, 0);
  stale();
  assert.equal(fired, 0);
});

test('timer: sem relógio injetado chama setTimeout sem perder o this (regra do navegador)', () => {
  const realSet = globalThis.setTimeout;
  const realClear = globalThis.clearTimeout;
  let scheduled = 0;
  // No navegador, setTimeout chamado como método de outro objeto dá "Illegal invocation".
  globalThis.setTimeout = function (fn, ms) {
    if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
    scheduled++;
    return scheduled;
  };
  globalThis.clearTimeout = function () {
    if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
  };
  try {
    const timer = createNudgeTimer({ delayMs: 10, canFire: () => true, onFire() {} });
    timer.arm();
    timer.arm();
    timer.disarm();
    assert.equal(scheduled, 2);
  } finally {
    globalThis.setTimeout = realSet;
    globalThis.clearTimeout = realClear;
  }
});
