import test from 'node:test';
import assert from 'node:assert/strict';
import { photoQuery } from '../public/js/photos.js';
import { LESSONS } from '../public/js/lessons-data.js';
import { PHOTO_QUERIES } from '../public/js/lesson-photos.js';
import { cleanQuery } from '../lib/pexels.js';

test('lição criada pela IA: foto só das palavras de objeto (pic), buscando a própria palavra', () => {
  const lesson = { id: 'ia-abc' };
  assert.equal(photoQuery(lesson, { en: 'Chair', pic: true }), 'chair');
  assert.equal(photoQuery(lesson, { en: 'wait' }), null);
  assert.equal(photoQuery(lesson, { en: 'wait', pic: false }), null);
});

test('lição escrita à mão: vale a busca da tabela, inclusive "sem foto" (null)', () => {
  const [id, words] = Object.entries(PHOTO_QUERIES)[0];
  const [en, q] = Object.entries(words)[0];
  assert.equal(photoQuery({ id }, { en, pic: true }), q);
  const nullEntry = Object.entries(PHOTO_QUERIES).flatMap(([i, w]) => Object.entries(w).filter(([, v]) => v === null).map(([e]) => [i, e]))[0];
  if (nullEntry) assert.equal(photoQuery({ id: nullEntry[0] }, { en: nullEntry[1], pic: true }), null);
});

test('toda palavra das 24 lições tem busca na tabela, no formato aceito pelo servidor', () => {
  let nulls = 0; let total = 0;
  for (const l of LESSONS) {
    assert.ok(PHOTO_QUERIES[l.id], `sem tabela para ${l.id}`);
    for (const v of l.vocab) {
      total += 1;
      const q = PHOTO_QUERIES[l.id][v.en];
      assert.notEqual(q, undefined, `${l.id}: falta busca para "${v.en}"`);
      if (q === null) { nulls += 1; continue; }
      assert.equal(cleanQuery(q), q, `${l.id}/${v.en}: busca fora do formato (${q})`);
      assert.ok(q.split(' ').length <= 3, `${l.id}/${v.en}: busca longa demais`);
    }
    const qs = l.vocab.map((v) => PHOTO_QUERIES[l.id][v.en]).filter(Boolean);
    assert.equal(new Set(qs).size, qs.length, `${l.id}: duas palavras com a mesma busca`);
  }
  assert.ok(nulls / total <= 0.3, `palavras sem foto demais: ${nulls}/${total}`);
});

test('a tabela não tem palavras que não existem nas lições', () => {
  for (const [id, words] of Object.entries(PHOTO_QUERIES)) {
    const lesson = LESSONS.find((l) => l.id === id);
    assert.ok(lesson, `lição desconhecida: ${id}`);
    for (const en of Object.keys(words)) assert.ok(lesson.vocab.some((v) => v.en === en), `${id}: palavra desconhecida "${en}"`);
  }
});
