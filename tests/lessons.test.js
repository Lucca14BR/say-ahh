import test from 'node:test';
import assert from 'node:assert/strict';
import { validateLesson, LEVEL_IDS, AREAS, isSingleEmoji, upgradeLesson } from '../public/js/lesson-schema.js';
import { LESSONS, lessonsFor } from '../public/js/lessons-data.js';
import { BEGINNER } from '../public/js/lessons-beginner.js';

const good = () => structuredClone(BEGINNER[0]);

test('uma lição válida não tem erros', () => {
  assert.deepEqual(validateLesson(good()), []);
});

test('o esquema aponta cada defeito', () => {
  const bad = (mut) => { const l = good(); mut(l); return validateLesson(l).join(' | '); };
  assert.match(bad((l) => { l.id = ''; }), /id/);
  assert.match(bad((l) => { l.level = 'expert'; }), /nível/);
  assert.match(bad((l) => { l.area = 'x'; }), /área/);
  assert.match(bad((l) => { l.title = ' '; }), /título/);
  assert.match(bad((l) => { l.tip = ''; }), /dica/);
  assert.match(bad((l) => { l.tip = 'x'.repeat(300); }), /longa/);
  assert.match(bad((l) => { l.vocab.pop(); }), /8 palavras/);
  assert.match(bad((l) => { l.vocab[1].en = l.vocab[0].en.toUpperCase(); }), /repetid/);
  assert.match(bad((l) => { l.vocab[2].pt = ''; }), /vocab/);
  assert.match(bad((l) => { l.vocab[0].emoji = 'A'; }), /emoji/);
  assert.match(bad((l) => { l.vocab[1].emoji = l.vocab[0].emoji; }), /emojis repetidos/);
  assert.match(bad((l) => { l.vocab[0].example.en = 'Something else entirely.'; }), /exemplo precisa conter/);
  assert.match(bad((l) => { delete l.vocab[0].example; }), /exemplo/);
  assert.match(bad((l) => { l.vocab.forEach((v) => { v.pic = false; }); }), /pic: true/);
  assert.match(bad((l) => { l.phrases.pop(); }), /5 frases/);
  assert.match(bad((l) => { l.phrases[1].en = l.phrases[0].en; }), /repetid/);
  assert.match(bad((l) => { l.phrases[0].en = 'Hi'; }), /3 a 12 palavras/);
  assert.match(bad((l) => { l.phrases[0].en = 'one two three four five six seven eight nine ten eleven twelve thirteen'; }), /3 a 12 palavras/);
  assert.match(bad((l) => { l.dialogues.pop(); }), /2 diálogos/);
  assert.match(bad((l) => { l.dialogues[0].options = ['a', 'b']; }), /diálogo 1: precisa de 3/);
  assert.match(bad((l) => { l.dialogues[1].options[1] = l.dialogues[1].options[0]; }), /diálogo 2: respostas repetidas/);
  assert.match(bad((l) => { l.dialogues[0].answer = 3; }), /resposta certa/);
  assert.match(bad((l) => { l.dialogues[0].theyPt = ''; }), /falta a fala/);
  assert.match(bad((l) => { l.dialogues[0].options[2] = 'Thank you very much indeed for everything that you did to help us today.'; }), /tamanho/);
  assert.match(validateLesson(null).join(), /lição/);
  assert.match(validateLesson({ ...good(), vocab: 'x' }).join(), /8 palavras/);
});

test('isSingleEmoji aceita um desenho só', () => {
  for (const e of ['🦷', '🗓️', '👋', '✈️']) assert.ok(isSingleEmoji(e), e);
  for (const e of ['', ' ', 'a', '12', '🦷🦷', 'ok 🦷', null, undefined]) assert.ok(!isSingleEmoji(e), String(e));
});

test('as 24 lições de inglês são válidas, com ids únicos e 8 por nível', () => {
  assert.equal(LESSONS.length, 24);
  const ids = new Set();
  for (const l of LESSONS) {
    assert.deepEqual(validateLesson(l), [], `lição ${l.id}`);
    assert.ok(!ids.has(l.id), `id repetido: ${l.id}`);
    ids.add(l.id);
  }
  for (const level of LEVEL_IDS) {
    const list = lessonsFor(level);
    assert.equal(list.length, 8, level);
    assert.ok(list.every((l) => l.level === level), `${level}: lição com nível trocado`);
    for (const area of AREAS) assert.ok(list.filter((l) => l.area === area).length >= 2, `${level} com poucas de ${area}`);
  }
  assert.deepEqual(lessonsFor('inexistente'), lessonsFor('intermediate'));   // nível inválido cai no intermediário
});

test('a resposta certa do diálogo nunca é a única opção longa nem a única curta', () => {
  const words = (s) => s.trim().split(/\s+/).length;
  for (const l of LESSONS) for (const [i, d] of l.dialogues.entries()) {
    const sizes = d.options.map(words);
    const right = sizes[d.answer];
    const others = sizes.filter((_, k) => k !== d.answer);
    assert.ok(!(right > Math.max(...others) * 1.8), `${l.id}#${i + 1}: resposta certa destoa por ser longa`);
    assert.ok(!(right < Math.min(...others) / 1.8), `${l.id}#${i + 1}: resposta certa destoa por ser curta`);
  }
});

test('a resposta certa dos diálogos não fica sempre na mesma posição', () => {
  const counts = [0, 0, 0];
  for (const l of LESSONS) for (const d of l.dialogues) counts[d.answer] += 1;
  assert.ok(counts.every((n) => n >= 8), `posições: ${counts}`);
});

test('nenhuma palavra do app repete o mesmo emoji de outra palavra da mesma lição, e toda lição tem texto em português', () => {
  for (const l of LESSONS) {
    assert.equal(new Set(l.vocab.map((v) => v.emoji)).size, l.vocab.length, l.id);
    assert.match(l.tip, /[a-zà-ú]/i, l.id);
  }
});

test('lição antiga guardada no navegador ganha o formato novo só para abrir', () => {
  const old = {
    id: 'ia-1', level: 'beginner', area: 'diaadia', icon: 'smile', title: 'Antiga', intro: 'x',
    vocab: [['one', 'um'], ['two', 'dois']],
    phrases: [{ en: 'I have two books.', pt: 'Tenho dois livros.' }],
    dialogue: { they: 'How many?', options: ['Two.', 'Red.', 'Blue.'], answer: 0 },
  };
  const up = upgradeLesson(old);
  assert.deepEqual(up.vocab[0], { en: 'one', pt: 'um', emoji: '📘', pic: false, example: { en: 'I have two books.', pt: 'Tenho dois livros.' } });
  assert.equal(up.dialogues.length, 1);
  assert.deepEqual(upgradeLesson(good()), good());   // lição nova passa direto
  assert.equal(upgradeLesson(null), null);
});
