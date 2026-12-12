import test from 'node:test';
import assert from 'node:assert/strict';
import { levelOf, dateKey, nextStreak, achievements, orderLessons, createProgress, XP_PER_LESSON } from '../public/js/progress.js';
import { memStorage } from './helpers.js';

test('nível = XP / 100 + 1, e valor estranho vira nível 1', () => {
  assert.equal(levelOf(0), 1);
  assert.equal(levelOf(99), 1);
  assert.equal(levelOf(100), 2);
  assert.equal(levelOf(250), 3);
  assert.equal(levelOf(-40), 1);
  assert.equal(levelOf('abc'), 1);
  assert.equal(levelOf(undefined), 1);
});

test('dateKey usa o dia local no formato AAAA-MM-DD', () => {
  assert.equal(dateKey(new Date(2026, 11, 5, 23, 59)), '2026-12-05');
  assert.equal(dateKey(new Date(2026, 0, 1, 0, 0)), '2026-01-01');
});

test('sequência: primeiro dia, mesmo dia, dia seguinte e buraco', () => {
  assert.deepEqual(nextStreak({ last: null, streak: 0, today: '2026-12-10' }), { streak: 1, last: '2026-12-10' });
  assert.deepEqual(nextStreak({ last: '2026-12-10', streak: 3, today: '2026-12-10' }), { streak: 3, last: '2026-12-10' });
  assert.deepEqual(nextStreak({ last: '2026-12-10', streak: 3, today: '2026-12-11' }), { streak: 4, last: '2026-12-11' });
  assert.deepEqual(nextStreak({ last: '2026-12-10', streak: 3, today: '2026-12-13' }), { streak: 1, last: '2026-12-13' });
});

test('sequência atravessa virada de mês e de ano', () => {
  assert.equal(nextStreak({ last: '2026-02-28', streak: 2, today: '2026-03-01' }).streak, 3);
  assert.equal(nextStreak({ last: '2026-12-31', streak: 5, today: '2027-01-01' }).streak, 6);
  assert.equal(nextStreak({ last: '2028-02-28', streak: 1, today: '2028-03-01' }).streak, 1);   // 2028 é bissexto: 29/02 foi pulado
});

test('sequência com dados quebrados recomeça em 1', () => {
  assert.equal(nextStreak({ last: 'lixo', streak: 'x', today: '2026-12-10' }).streak, 1);
  assert.equal(nextStreak({ last: '2026-12-09', streak: -3, today: '2026-12-10' }).streak, 1);
});

test('conquistas acendem pelos números certos', () => {
  const none = achievements({ lessonsDone: 0, words: 0, sessions: 0, messages: 0, streak: 0, xp: 0 });
  assert.equal(none.filter((a) => a.done).length, 0);
  const some = Object.fromEntries(achievements({ lessonsDone: 1, words: 25, sessions: 1, messages: 10, streak: 7, xp: 200 }).map((a) => [a.id, a.done]));
  assert.deepEqual(some, { 'primeiros-passos': true, vocabulario: true, 'na-consulta': true, falante: true, foco: true, 'nivel-3': true });
  const edge = Object.fromEntries(achievements({ lessonsDone: 1, words: 24, sessions: 0, messages: 9, streak: 6, xp: 199 }).map((a) => [a.id, a.done]));
  assert.equal(edge.vocabulario, false);
  assert.equal(edge.falante, false);
  assert.equal(edge.foco, false);
  assert.equal(edge['nivel-3'], false);
});

test('orderLessons põe a área do objetivo primeiro e mantém a ordem dentro dela', () => {
  const ls = [
    { id: 'a', area: 'diaadia' }, { id: 'b', area: 'consultorio' }, { id: 'c', area: 'diaadia' }, { id: 'd', area: 'consultorio' },
  ];
  assert.deepEqual(orderLessons(ls, 'consultorio').map((l) => l.id), ['b', 'd', 'a', 'c']);
  assert.deepEqual(orderLessons(ls, 'diaadia').map((l) => l.id), ['a', 'c', 'b', 'd']);
  assert.deepEqual(orderLessons(ls, 'ambos').map((l) => l.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(orderLessons(ls, undefined).map((l) => l.id), ['a', 'b', 'c', 'd']);
  assert.equal(ls[0].id, 'a');   // não altera a lista original
});

test('concluir uma lição dá XP uma vez só e conta a sequência', () => {
  let day = new Date(2026, 11, 10, 9, 0);
  const p = createProgress(memStorage(), () => day);
  const first = p.completeLesson({ level: 'beginner', id: 'b-greeting' });
  assert.equal(first.xpGained, XP_PER_LESSON);
  assert.equal(p.get().xp, XP_PER_LESSON);
  assert.equal(p.get().streak, 1);
  assert.equal(p.completeLesson({ level: 'beginner', id: 'b-greeting' }).xpGained, 0);   // repetir não rende XP
  assert.equal(p.get().xp, XP_PER_LESSON);
  day = new Date(2026, 11, 11, 9, 0);
  p.completeLesson({ level: 'beginner', id: 'b-teeth' });
  assert.equal(p.get().streak, 2);
  assert.deepEqual(p.completedIds('beginner'), ['b-greeting', 'b-teeth']);
  assert.deepEqual(p.completedIds('advanced'), []);
});

test('estatísticas: lições, palavras (5 por lição), conversas e mensagens', () => {
  const p = createProgress(memStorage(), () => new Date(2026, 11, 10));
  p.completeLesson({ level: 'beginner', id: 'x1' });
  p.completeLesson({ level: 'advanced', id: 'x2' });
  p.recordSession({ userMessages: 4 });
  assert.deepEqual(p.stats(), { lessonsDone: 2, words: 16, sessions: 1, messages: 4, streak: 1, xp: 2 * XP_PER_LESSON + 15 });
});

test('conversa sem mensagem da usuária não conta; com poucas conta sem XP', () => {
  const p = createProgress(memStorage(), () => new Date(2026, 11, 10));
  assert.equal(p.recordSession({ userMessages: 0 }).xpGained, 0);
  assert.equal(p.stats().sessions, 0);
  assert.equal(p.stats().streak, 0);
  assert.equal(p.recordSession({ userMessages: 2 }).xpGained, 0);
  assert.equal(p.stats().sessions, 1);
  assert.equal(p.recordSession({ userMessages: 3 }).xpGained, 15);
});

test('armazenamento corrompido ou cheio não derruba o progresso', () => {
  const bad = memStorage({ 'sayahh-progress': '{não é json' });
  const p = createProgress(bad, () => new Date(2026, 11, 10));
  assert.equal(p.get().xp, 0);
  const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };
  const q = createProgress(full, () => new Date(2026, 11, 10));
  assert.doesNotThrow(() => q.completeLesson({ level: 'beginner', id: 'a' }));
  assert.equal(q.get().xp, XP_PER_LESSON);   // continua valendo na memória
});
