import test from 'node:test';
import assert from 'node:assert/strict';
import { validateLesson, LEVEL_IDS, AREAS } from '../public/js/lesson-schema.js';
import { LESSONS, lessonsFor } from '../public/js/lessons-data.js';

const good = () => ({
  id: 'x-ok', level: 'beginner', area: 'diaadia', icon: 'smile', title: 'Teste', intro: 'Uma lição de teste.',
  vocab: [['one', 'um'], ['two', 'dois'], ['three', 'três'], ['four', 'quatro'], ['five', 'cinco']],
  phrases: [{ en: 'I have two books.', pt: 'Tenho dois livros.' }, { en: 'We need three chairs.', pt: 'Precisamos de três cadeiras.' }, { en: 'He is four years old.', pt: 'Ele tem quatro anos.' }],
  dialogue: { they: 'How many books do you have?', options: ['I have two books.', 'It is raining outside.', 'Thank you very much.'], answer: 0 },
});

test('uma lição válida não tem erros', () => {
  assert.deepEqual(validateLesson(good()), []);
});

test('o esquema aponta cada defeito', () => {
  const bad = (mut) => { const l = good(); mut(l); return validateLesson(l); };
  assert.match(bad((l) => { l.id = ''; }).join(), /id/);
  assert.match(bad((l) => { l.level = 'expert'; }).join(), /nível/);
  assert.match(bad((l) => { l.area = 'x'; }).join(), /área/);
  assert.match(bad((l) => { l.title = ' '; }).join(), /título/);
  assert.match(bad((l) => { l.vocab.pop(); }).join(), /5 palavras/);
  assert.match(bad((l) => { l.vocab[1][0] = 'ONE'; }).join(), /repetid/);
  assert.match(bad((l) => { l.vocab[2][1] = ''; }).join(), /vocab/);
  assert.match(bad((l) => { l.phrases.pop(); }).join(), /3 frases/);
  assert.match(bad((l) => { l.phrases[1].en = l.phrases[0].en; }).join(), /repetid/);
  assert.match(bad((l) => { l.phrases[0].en = 'I have two books and my brother has three more books at home.'; }).join(), /tamanho/);
  assert.match(bad((l) => { l.dialogue.options = ['a', 'b']; }).join(), /3 respostas/);
  assert.match(bad((l) => { l.dialogue.options[1] = l.dialogue.options[0]; }).join(), /repetid/);
  assert.match(bad((l) => { l.dialogue.answer = 3; }).join(), /resposta certa/);
  assert.match(bad((l) => { l.dialogue.options[2] = 'Thank you very much indeed for everything that you did to help us today.'; }).join(), /tamanho/);
  assert.match(validateLesson(null).join(), /lição/);
  assert.match(validateLesson({ ...good(), vocab: 'x' }).join(), /5 palavras/);
});

test('as 15 lições de inglês são válidas, com ids únicos e 5 por nível', () => {
  assert.equal(LESSONS.length, 15);
  const ids = new Set();
  for (const l of LESSONS) {
    assert.deepEqual(validateLesson(l), [], `lição ${l.id}`);
    assert.ok(!ids.has(l.id), `id repetido: ${l.id}`);
    ids.add(l.id);
  }
  for (const level of LEVEL_IDS) {
    const list = lessonsFor(level);
    assert.equal(list.length, 5, level);
    for (const area of AREAS) assert.ok(list.some((l) => l.area === area), `${level} sem ${area}`);
  }
  assert.deepEqual(lessonsFor('inexistente'), lessonsFor('intermediate'));   // nível inválido cai no intermediário
});

test('a resposta certa do diálogo nunca é a única opção longa nem a única curta', () => {
  const words = (s) => s.trim().split(/\s+/).length;
  for (const l of LESSONS) {
    const sizes = l.dialogue.options.map(words);
    const right = sizes[l.dialogue.answer];
    const others = sizes.filter((_, i) => i !== l.dialogue.answer);
    assert.ok(!(right > Math.max(...others) * 1.8), `${l.id}: resposta certa destoa por ser longa`);
    assert.ok(!(right < Math.min(...others) / 1.8), `${l.id}: resposta certa destoa por ser curta`);
  }
});
