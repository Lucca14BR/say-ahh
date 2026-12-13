import test from 'node:test';
import assert from 'node:assert/strict';
import { createReview, INTERVAL_DAYS } from '../public/js/review.js';
import { memStorage } from './helpers.js';

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 11, 13, 12, 0, 0);
const make = (storage = memStorage(), t = { now: T0 }) => ({ r: createReview(storage, () => t.now), t, storage });

test('uma correção do tutor vira um cartão para revisar já', () => {
  const { r } = make();
  r.addFix({ original: 'Open you mouth', corrected: 'Open your mouth, please.', tip: 'Use your' });
  const due = r.due();
  assert.equal(due.length, 1);
  assert.equal(due[0].kind, 'fix');
  assert.equal(due[0].front, 'Open you mouth');
  assert.equal(due[0].back, 'Open your mouth, please.');
  assert.equal(due[0].tip, 'Use your');
});

test('expressão nova: a frente é o português, o verso é o inglês', () => {
  const { r } = make();
  r.addExpression({ en: 'Rinse your mouth.', pt: 'Enxágue a boca.' });
  const c = r.due()[0];
  assert.equal(c.kind, 'expr');
  assert.equal(c.front, 'Enxágue a boca.');
  assert.equal(c.back, 'Rinse your mouth.');
});

test('não duplica o mesmo cartão (ignora maiúsculas e pontuação) e ignora correção vazia', () => {
  const { r } = make();
  r.addFix({ original: 'a', corrected: 'Open your mouth.', tip: '' });
  r.addFix({ original: 'b', corrected: 'open your mouth', tip: '' });
  r.addFix({ original: 'c', corrected: '', tip: 'x' });
  r.addFix({ original: '', corrected: '', tip: '' });
  assert.equal(r.stats().total, 1);
});

test('acertar sobe de caixa e adia; errar volta para o começo e fica para já', () => {
  const { r, t } = make();
  r.addFix({ original: 'x', corrected: 'Say it right.', tip: '' });
  const id = r.due()[0].id;
  r.grade(id, true);
  assert.equal(r.due().length, 0);
  t.now += INTERVAL_DAYS[1] * DAY - 1000;
  assert.equal(r.due().length, 0);
  t.now += 2000;
  assert.equal(r.due().length, 1);
  r.grade(id, true);
  r.grade(id, false);
  assert.equal(r.due().length, 1);
  assert.equal(r.get(id).box, 0);
});

test('na última caixa continua voltando, só bem mais tarde', () => {
  const { r, t } = make();
  r.addFix({ original: 'x', corrected: 'Say it right.', tip: '' });
  const id = r.due()[0].id;
  for (let i = 0; i < 10; i++) { r.grade(id, true); t.now += 40 * DAY; }
  assert.equal(r.get(id).box, INTERVAL_DAYS.length - 1);
});

test('estatísticas: total, para hoje e já aprendidos', () => {
  const { r } = make();
  r.addFix({ original: 'a', corrected: 'One.', tip: '' });
  r.addFix({ original: 'b', corrected: 'Two.', tip: '' });
  const [first] = r.due();
  for (let i = 0; i < 3; i++) r.grade(first.id, true);
  const s = r.stats();
  assert.equal(s.total, 2);
  assert.equal(s.due, 1);
  assert.equal(s.learned, 1);
});

test('fica guardado no navegador e sobrevive a dados quebrados', () => {
  const storage = memStorage();
  const a = make(storage).r;
  a.addFix({ original: 'a', corrected: 'Keep me.', tip: '' });
  assert.equal(make(storage).r.stats().total, 1);
  const broken = memStorage({ 'sayahh-review': '{nao e json' });
  assert.equal(make(broken).r.stats().total, 0);
});

test('importa as correções antigas do histórico uma vez só', () => {
  const { r } = make();
  const sessions = [{ corrections: [{ original: 'a', corrected: 'Old one.', tip: '' }], expressions: [{ en: 'Hello.', pt: 'Olá.' }] }, { corrections: [], expressions: [] }];
  r.importHistory(sessions);
  r.importHistory(sessions);
  assert.equal(r.stats().total, 2);
});

test('limita o baralho para não encher o armazenamento', () => {
  const { r } = make();
  for (let i = 0; i < 260; i++) r.addFix({ original: 'x', corrected: `Sentence number ${i}`, tip: '' });
  assert.ok(r.stats().total <= 200);
});
