import test from 'node:test';
import assert from 'node:assert/strict';
import { createHistory, MAX_SESSIONS } from '../public/js/history.js';
import { memStorage } from './helpers.js';

const session = (n, extra = {}) => ({
  title: `Conversa ${n}`, scenario: 'clinic', level: 'beginner', userMessages: 2,
  entries: [{ speaker: 'narrator', text: 'Emma sits down.' }, { speaker: 'emma', text: 'Hello, Doctor!', photo: { url: '/img/1.jpg', alt: 'tooth', photographer: 'Ana', photographerUrl: 'https://www.pexels.com/@ana', extra: 'x' } }, { speaker: 'user', text: 'Hi!' }],
  corrections: [{ original: 'I has a pain', corrected: 'I have a pain', tip: 'Use have.' }],
  expressions: [],
  ...extra,
});
let tick = 1000;
const make = (storage = memStorage()) => createHistory(storage, () => tick++);

test('guarda a conversa inteira e lista a mais recente primeiro', () => {
  const h = make();
  const a = h.save(session(1));
  const b = h.save(session(2));
  assert.notEqual(a.id, b.id);
  assert.deepEqual(h.list().map((s) => s.title), ['Conversa 2', 'Conversa 1']);
  const full = h.get(a.id);
  assert.equal(full.entries.length, 3);
  assert.equal(full.entries[1].photo.alt, 'tooth');
  assert.equal(full.entries[1].photo.extra, undefined);     // só os campos conhecidos da foto
  assert.equal(full.corrections[0].corrected, 'I have a pain');
  assert.ok(full.savedAt > 0);
});

test('a lista traz o resumo leve, sem a conversa', () => {
  const h = make();
  h.save(session(1));
  const [item] = h.list();
  assert.deepEqual(Object.keys(item).sort(), ['corrections', 'id', 'level', 'savedAt', 'scenario', 'title', 'userMessages']);
  assert.equal(item.corrections, 1);
});

test('persiste no storage e outro leitor enxerga', () => {
  const storage = memStorage();
  make(storage).save(session(1));
  assert.equal(make(storage).list().length, 1);
});

test('guarda no máximo 40 e descarta as mais antigas', () => {
  const h = make();
  for (let i = 1; i <= MAX_SESSIONS + 5; i++) h.save(session(i));
  const list = h.list();
  assert.equal(list.length, MAX_SESSIONS);
  assert.equal(list[0].title, `Conversa ${MAX_SESSIONS + 5}`);
  assert.equal(list.at(-1).title, 'Conversa 6');
});

test('update junta novos dados (as expressões chegam depois da IA)', () => {
  const h = make();
  const { id } = h.save(session(1));
  assert.equal(h.update(id, { expressions: [{ en: 'Rinse and spit', pt: 'Enxágue e cuspa' }] }), true);
  assert.equal(h.get(id).expressions[0].en, 'Rinse and spit');
  assert.equal(h.get(id).title, 'Conversa 1');
  assert.equal(h.update('nao-existe', { expressions: [] }), false);
});

test('remove apaga só a escolhida', () => {
  const h = make();
  const a = h.save(session(1));
  h.save(session(2));
  assert.equal(h.remove(a.id), true);
  assert.deepEqual(h.list().map((s) => s.title), ['Conversa 2']);
  assert.equal(h.remove(a.id), false);
  assert.equal(h.get(a.id), null);
});

test('JSON quebrado no storage vira histórico vazio', () => {
  const h = make(memStorage({ 'sayahh-history': '{{{ não é json' }));
  assert.deepEqual(h.list(), []);
  assert.doesNotThrow(() => h.save(session(1)));
  assert.equal(h.list().length, 1);
});

test('storage cheio: descarta as antigas até caber', () => {
  let limit = 3;                                  // só cabem 3 conversas
  const data = {};
  const storage = {
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => { if (JSON.parse(v).length > limit) throw new Error('QuotaExceededError'); data[k] = v; },
  };
  const h = make(storage);
  for (let i = 1; i <= 5; i++) h.save(session(i));
  assert.deepEqual(h.list().map((s) => s.title), ['Conversa 5', 'Conversa 4', 'Conversa 3']);
  limit = 0;                                      // nada cabe: não pode derrubar o app
  const r = h.save(session(6));
  assert.equal(r.persisted, false);
  assert.equal(h.get(r.id).title, 'Conversa 6');   // continua valendo na memória
});

test('guarda texto como texto: HTML na conversa não é interpretado nem mexido', () => {
  const h = make();
  const { id } = h.save(session(1, { entries: [{ speaker: 'user', text: '<img src=x onerror=alert(1)>' }] }));
  assert.equal(h.get(id).entries[0].text, '<img src=x onerror=alert(1)>');
});
