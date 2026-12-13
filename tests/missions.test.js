import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMission, speechMatches, gradedCount, percentOf, shuffle, MISSION_TIP_TYPES, orderMatches, retryStep } from '../public/js/missions.js';
import { upgradeLesson } from '../public/js/lesson-schema.js';
import { BEGINNER } from '../public/js/lessons-beginner.js';
import { photoQuery } from '../public/js/photos.js';

const lesson = BEGINNER[0];   // 'b-welcome': 8 palavras, 3 com pic, 5 frases, 2 diálogos, dica
const seeded = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const types = (steps) => steps.map((s) => s.type);

test('a missão ensina 4 palavras, testa, ensina outras 4, testa, e fecha com frases e diálogos', () => {
  const t = types(buildMission(lesson, seeded()));
  assert.equal(t.filter((x) => x === 'learn').length, 8);
  assert.equal(t.slice(0, 4).join(), 'learn,learn,learn,learn');
  assert.ok(t.indexOf('picture') > 3 && t.indexOf('picture') < t.indexOf('learn', 4), 'o primeiro teste vem antes do segundo bloco de cartões');
  assert.equal(t.filter((x) => x === 'tip').length, 1);
  assert.equal(t.filter((x) => x === 'phrases').length, 1);
  assert.equal(t.filter((x) => x === 'order').length, 2);
  assert.equal(t.filter((x) => x === 'fill').length, 1);
  assert.equal(t.filter((x) => x === 'listen').length, 1);
  assert.equal(t.filter((x) => x === 'speak').length, 1);
  assert.equal(t.filter((x) => x === 'match').length, 1);
  assert.equal(t.filter((x) => x === 'dialogue').length, 2);
  assert.deepEqual(t.slice(-3), ['speak', 'dialogue', 'dialogue']);
});

test('cartões levam emoji, tradução e um exemplo com a palavra', () => {
  const learn = buildMission(lesson, seeded()).filter((s) => s.type === 'learn');
  assert.deepEqual(learn.map((s) => s.en), lesson.vocab.map((v) => v.en));
  for (const s of learn) {
    const v = lesson.vocab.find((x) => x.en === s.en);
    assert.equal(s.emoji, v.emoji);
    assert.equal(s.pt, v.pt);
    assert.deepEqual(s.example, v.example);
  }
});

test('"Qual é a imagem?" só usa palavras pic:true, com 4 emojis diferentes e o certo dentro', () => {
  for (let seed = 1; seed <= 30; seed++) {
    for (const s of buildMission(lesson, seeded(seed)).filter((x) => x.type === 'picture')) {
      const v = lesson.vocab.find((x) => x.en === s.en);
      assert.equal(v.pic, true, `${s.en} não é pic`);
      assert.equal(s.answer, v.emoji);
      assert.equal(s.options.length, 4);
      assert.equal(new Set(s.options).size, 4);
      assert.ok(s.options.includes(s.answer));
    }
  }
});

test('"O que significa?": 3 opções sem repetição, a certa é a tradução da palavra', () => {
  for (let seed = 1; seed <= 30; seed++) {
    for (const c of buildMission(lesson, seeded(seed)).filter((x) => x.type === 'choose')) {
      assert.equal(c.options.length, 3);
      assert.equal(new Set(c.options).size, 3);
      assert.equal(c.answer, lesson.vocab.find((v) => v.en === c.en).pt);
      assert.ok(c.options.includes(c.answer));
    }
  }
});

test('"Ouça e escolha a palavra": 3 palavras em inglês da lição, a certa dentro', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = buildMission(lesson, seeded(seed)).find((x) => x.type === 'listenWord');
    assert.ok(s, 'sem listenWord');
    assert.equal(s.options.length, 3);
    assert.equal(new Set(s.options).size, 3);
    assert.ok(s.options.includes(s.answer));
    assert.ok(lesson.vocab.some((v) => v.en === s.answer));
    assert.ok(s.options.every((o) => lesson.vocab.some((v) => v.en === o)));
  }
});

test('"Combine": 4 pares da lição, sem repetir palavra', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const m = buildMission(lesson, seeded(seed)).find((x) => x.type === 'match');
    assert.equal(m.pairs.length, 4);
    assert.equal(new Set(m.pairs.map(([en]) => en)).size, 4);
    for (const [en, pt] of m.pairs) assert.equal(lesson.vocab.find((v) => v.en === en).pt, pt);
  }
});

test('"Monte a frase": as palavras embaralhadas são as da frase e nunca já estão na ordem certa', () => {
  for (let seed = 1; seed <= 40; seed++) {
    for (const s of buildMission(lesson, seeded(seed)).filter((x) => x.type === 'order')) {
      const original = s.answer.split(/\s+/);
      assert.deepEqual([...s.words].sort(), [...original].sort());
      assert.notDeepEqual(s.words, original, 'já veio na ordem certa');
      assert.ok(lesson.phrases.some((p) => p.en === s.answer && p.pt === s.pt));
      assert.ok(orderMatches(s, original));
      assert.ok(!orderMatches(s, [...original].reverse()) || original.length < 2);
    }
  }
});

test('orderMatches ignora maiúsculas e pontuação coladas, mas exige a ordem', () => {
  const s = { answer: "I'll be right with you." };
  assert.ok(orderMatches(s, ["I'll", 'be', 'right', 'with', 'you.']));
  assert.ok(orderMatches(s, ["i'll", 'be', 'right', 'with', 'you']));
  assert.ok(!orderMatches(s, ['be', "I'll", 'right', 'with', 'you.']));
  assert.ok(!orderMatches(s, ["I'll", 'be', 'right', 'with']));
});

test('"Complete a frase": a palavra some da frase, a certa está entre 3 opções e não é a primeira palavra', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = buildMission(lesson, seeded(seed)).find((x) => x.type === 'fill');
    assert.equal(s.options.length, 3);
    assert.equal(new Set(s.options.map((o) => o.toLowerCase())).size, 3);
    assert.ok(s.options.includes(s.answer));
    assert.equal(s.en.split('____').length, 2, 'um espaço em branco só');
    const phrase = lesson.phrases.find((p) => p.pt === s.pt);
    assert.ok(phrase, 'a tradução é de uma frase da lição');
    assert.equal(s.en.replace('____', s.answer), phrase.en);
    assert.ok(!s.en.startsWith('____'));
  }
});

test('"Ouça e selecione" usa 3 frases da lição; "Fale" usa a primeira frase; diálogos têm a resposta da lição', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const steps = buildMission(lesson, seeded(seed));
    const listen = steps.find((s) => s.type === 'listen');
    assert.equal(listen.options.length, 3);
    assert.ok(listen.options.every((o) => lesson.phrases.some((p) => p.en === o)));
    assert.ok(listen.options.includes(listen.answer));
    assert.equal(steps.find((s) => s.type === 'speak').en, lesson.phrases[0].en);
    const dlg = steps.filter((s) => s.type === 'dialogue');
    dlg.forEach((s, i) => {
      assert.equal(s.they, lesson.dialogues[i].they);
      assert.equal(s.theyPt, lesson.dialogues[i].theyPt);
      assert.equal(s.answer, lesson.dialogues[i].options[lesson.dialogues[i].answer]);
      assert.deepEqual([...s.options].sort(), [...lesson.dialogues[i].options].sort());
    });
  }
});

test('só vale nota o que tem resposta: cartões, dica e frases não contam', () => {
  const steps = buildMission(lesson, seeded());
  assert.ok(MISSION_TIP_TYPES.includes('learn') && MISSION_TIP_TYPES.includes('tip') && MISSION_TIP_TYPES.includes('phrases'));
  assert.equal(gradedCount(steps), steps.filter((s) => !MISSION_TIP_TYPES.includes(s.type)).length);
  assert.ok(gradedCount(steps) >= 12);
});

test('um passo errado volta uma vez no fim, marcado como retry, sem mudar a nota', () => {
  const step = buildMission(lesson, seeded()).find((s) => s.type === 'choose');
  const again = retryStep(step);
  assert.equal(again.retry, true);
  assert.equal(again.type, 'choose');
  assert.equal(again.answer, step.answer);
  assert.equal(retryStep(again), null, 'o retry não volta de novo');
  assert.equal(gradedCount([step, again]), 1);
});

test('lição antiga (5 palavras em pares) ainda gera uma missão que funciona', () => {
  const old = {
    id: 'ia-1', level: 'beginner', area: 'diaadia', icon: 'smile', title: 'Antiga', intro: 'x',
    vocab: [['one', 'um'], ['two', 'dois'], ['three', 'três'], ['four', 'quatro'], ['five', 'cinco']],
    phrases: [{ en: 'I have two books.', pt: 'Tenho dois livros.' }, { en: 'We need three chairs.', pt: 'Precisamos de três cadeiras.' }, { en: 'He is four years old.', pt: 'Ele tem quatro anos.' }],
    dialogue: { they: 'How many books do you have?', options: ['I have two books.', 'It is raining outside.', 'Thank you very much.'], answer: 0 },
  };
  const up = upgradeLesson(old);
  assert.equal(up.vocab.length, 5);
  assert.equal(up.dialogues.length, 1);
  const steps = buildMission(old, seeded());
  assert.ok(steps.some((s) => s.type === 'learn'));
  assert.ok(steps.some((s) => s.type === 'dialogue'));
  assert.ok(!steps.some((s) => s.type === 'picture'), 'sem emoji próprio não há "qual é a imagem?"');
  for (const s of steps.filter((x) => x.options)) assert.ok(s.options.includes(s.answer), s.type);
});

test('shuffle devolve uma cópia com os mesmos itens', () => {
  const a = [1, 2, 3, 4, 5];
  const b = shuffle(a, seeded(3));
  assert.deepEqual([...b].sort(), a);
  assert.deepEqual(a, [1, 2, 3, 4, 5]);
});

test('fala: pontuação, maiúsculas e apóstrofos não reprovam', () => {
  assert.ok(speechMatches('Hello! Welcome to my clinic.', 'hello welcome to my clinic'));
  assert.ok(speechMatches("Please sit down. I'll be right with you.", 'Please sit down. I will be right with you.'));
  assert.ok(speechMatches("Don’t be scared. It won't hurt.", "do not be scared it will not hurt"));
  assert.ok(speechMatches("Let's go.", 'let us go'));
});

test('fala: aceita 75% das palavras e recusa o resto', () => {
  assert.ok(speechMatches('Please open your mouth wide now.', 'please open your mouth wide'));   // 5 de 6
  assert.ok(!speechMatches('Please open your mouth wide now.', 'please open'));
  assert.ok(!speechMatches('What is your name?', 'I would like a glass of water'));
  assert.ok(!speechMatches('What is your name?', ''));
  assert.ok(!speechMatches('What is your name?', undefined));
  assert.ok(speechMatches('What is your name?', 'um what is your name please thank you'));      // sobra de fala não atrapalha
});

test('nota em porcentagem, sem dividir por zero', () => {
  assert.equal(percentOf(4, 5), 80);
  assert.equal(percentOf(0, 5), 0);
  assert.equal(percentOf(0, 0), 100);
});

test('cartões e "o que significa?" levam a busca da foto da palavra (ou null)', () => {
  const steps = buildMission(lesson, seeded());
  for (const s of steps.filter((x) => x.type === 'learn' || x.type === 'choose')) {
    const v = lesson.vocab.find((x) => x.en === s.en);
    assert.equal(s.photoQ, photoQuery(lesson, v), s.en);
  }
  assert.ok(steps.filter((x) => x.type === 'learn').some((s) => s.photoQ), 'alguma palavra tem foto');
});
