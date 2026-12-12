import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMission, speechMatches, gradedCount, percentOf, shuffle } from '../public/js/missions.js';
import { LESSONS } from '../public/js/lessons-data.js';

const lesson = LESSONS[0];
const seeded = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('a missão tem 5 cartões, 2 de significado, ouvir, falar e diálogo, nessa ordem', () => {
  const steps = buildMission(lesson, seeded());
  assert.deepEqual(steps.map((s) => s.type), ['learn', 'learn', 'learn', 'learn', 'learn', 'choose', 'choose', 'listen', 'speak', 'dialogue']);
  assert.equal(gradedCount(steps), 5);
});

test('cartões mostram a palavra e "veja também" com 3 outras palavras da lição', () => {
  const learn = buildMission(lesson, seeded()).filter((s) => s.type === 'learn');
  assert.deepEqual(learn.map((s) => s.en), lesson.vocab.map(([en]) => en));
  for (const s of learn) {
    assert.equal(s.related.length, 3);
    assert.ok(s.related.every(([en]) => en !== s.en));
  }
});

test('"Qual o significado?": duas palavras diferentes, opções sem repetição e com a certa dentro', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const choose = buildMission(lesson, seeded(seed)).filter((s) => s.type === 'choose');
    assert.notEqual(choose[0].en, choose[1].en);
    for (const c of choose) {
      assert.equal(c.options.length, 3);
      assert.equal(new Set(c.options).size, 3);
      assert.ok(c.options.includes(c.answer));
      assert.equal(c.answer, lesson.vocab.find(([en]) => en === c.en)[1]);
    }
  }
});

test('"Ouça e selecione": as 3 opções são as 3 frases da lição e a certa está entre elas', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const listen = buildMission(lesson, seeded(seed)).find((s) => s.type === 'listen');
    assert.deepEqual([...listen.options].sort(), lesson.phrases.map((p) => p.en).sort());
    assert.equal(listen.answer, lesson.phrases[1].en);
  }
});

test('"Fale a frase" usa a primeira frase; diálogo usa a resposta escrita na lição', () => {
  const steps = buildMission(lesson, seeded());
  const speak = steps.find((s) => s.type === 'speak');
  assert.equal(speak.en, lesson.phrases[0].en);
  assert.equal(speak.pt, lesson.phrases[0].pt);
  const dlg = steps.find((s) => s.type === 'dialogue');
  assert.equal(dlg.they, lesson.dialogue.they);
  assert.equal(dlg.answer, lesson.dialogue.options[lesson.dialogue.answer]);
  assert.deepEqual([...dlg.options].sort(), [...lesson.dialogue.options].sort());
});

test('toda lição do app gera uma missão completa', () => {
  for (const l of LESSONS) {
    const steps = buildMission(l);
    assert.equal(steps.length, 10, l.id);
    for (const s of steps.filter((x) => x.options)) assert.ok(s.options.includes(s.answer), `${l.id} ${s.type}`);
  }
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
