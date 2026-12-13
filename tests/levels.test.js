import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVEL_PROMPTS, levelOrDefault, wordLimit, buildTutorSystem, tutorSceneLine } from '../lib/levels.js';
import { buildHomePrompt } from '../lib/home.js';
import { buildClinicPrompt } from '../lib/clinic.js';
import { LEVELS, rateFor, levelOrDefault as clientLevel } from '../public/js/levels.js';
import { LEVEL_IDS } from '../public/js/lesson-schema.js';
import { SCENARIOS, scenarioById } from '../public/js/scenarios.js';
import { PHRASE_GROUPS, allPhrases, phraseOfTheDay } from '../public/js/phrases.js';

const CHARS = {
  emma: { name: 'Emma', role: 'mãe', personality: 'warm' },
  lily: { name: 'Lily', role: 'filha', personality: 'curious' },
};

test('níveis do servidor e da tela têm os mesmos ids', () => {
  assert.deepEqual(Object.keys(LEVEL_PROMPTS).sort(), [...LEVEL_IDS].sort());
  assert.deepEqual(LEVELS.map((l) => l.id).sort(), [...LEVEL_IDS].sort());
});

test('nível desconhecido vira intermediário nos dois lados', () => {
  assert.equal(levelOrDefault('xyz'), 'intermediate');
  assert.equal(levelOrDefault(undefined), 'intermediate');
  assert.equal(levelOrDefault('beginner'), 'beginner');
  assert.equal(clientLevel('xyz'), 'intermediate');
  assert.equal(clientLevel('advanced'), 'advanced');
});

test('limite de palavras por nível: 12, 20 e 25', () => {
  assert.equal(wordLimit('beginner'), 12);
  assert.equal(wordLimit('intermediate'), 20);
  assert.equal(wordLimit('advanced'), 25);
  assert.equal(wordLimit('lixo'), 20);
});

test('prompt da casa muda de vocabulário e tamanho conforme o nível', () => {
  const base = { familyIds: ['emma', 'lily'], characters: CHARS, history: [] };
  const beg = buildHomePrompt({ ...base, level: 'beginner' }).system;
  const adv = buildHomePrompt({ ...base, level: 'advanced' }).system;
  const def = buildHomePrompt(base).system;
  assert.match(beg, /max 12 words/);
  assert.match(beg, /very simple/i);
  assert.match(adv, /max 25 words/);
  assert.match(adv, /idiom|phrasal/i);
  assert.match(def, /max 20 words/);
  assert.doesNotMatch(beg, /max 20 words/);
});

test('prompt da conversa individual também respeita o nível', () => {
  const solo = buildHomePrompt({ familyIds: ['emma'], characters: CHARS, history: [], level: 'beginner' }).system;
  assert.match(solo, /one-on-one/);
  assert.match(solo, /max 12 words/);
});

test('prompt da casa mantém as regras de sempre e o texto da conversa', () => {
  const { system, contents } = buildHomePrompt({
    familyIds: ['emma', 'lily'], characters: CHARS, level: 'intermediate',
    history: [{ speaker: 'emma', text: 'Hi!' }, { speaker: 'user', text: 'Hello' }],
  });
  assert.match(system, /Do not let the same character speak twice in a row/);
  assert.match(contents, /Emma: Hi!/);
  assert.match(contents, /Guest: Hello/);
});

test('prompt da consulta ganha o nível sem perder o limite padrão no intermediário', () => {
  const args = { members: ['emma', 'lily'], characters: CHARS, history: [], topic: '', nudge: false, withImages: false };
  assert.match(buildClinicPrompt({ ...args, level: 'beginner' }).system, /max 12 words/);
  assert.match(buildClinicPrompt({ ...args, level: 'advanced' }).system, /max 25 words/);
  assert.match(buildClinicPrompt(args).system, /max 20 words/);
});

test('tutor adapta a correção ao nível', () => {
  assert.match(buildTutorSystem('beginner'), /beginner/i);
  assert.match(buildTutorSystem('advanced'), /advanced/i);
  assert.match(buildTutorSystem(undefined), /intermediate/i);
  assert.match(buildTutorSystem('beginner'), /Return only JSON/);
});

test('velocidade da voz: o nível manda no ritmo e o tom do personagem não atrapalha', () => {
  assert.equal(rateFor('beginner', 1), 0.88);
  assert.equal(rateFor('intermediate', 1), 1);
  assert.equal(rateFor('advanced', 1), 1.06);
  assert.equal(rateFor('lixo', 1), 1);
  // O áudio de uma criança já vem com o tom subido (e por isso mais rápido); o navegador só compensa o ritmo.
  assert.equal(rateFor('intermediate', 1.25), 1 / 1.25);
  assert.ok(Math.abs(rateFor('beginner', 1.25) * 1.25 - 0.88) < 1e-9, 'ritmo final = o do nível, não importa o tom');
  assert.equal(rateFor('beginner'), 0.88);
});

test('cenários: ids únicos, tema curto, "outro" abre o campo livre', () => {
  const ids = SCENARIOS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(SCENARIOS.length >= 6);
  for (const s of SCENARIOS) {
    assert.ok(s.label.trim(), s.id);
    assert.ok(s.topic.length <= 200, `${s.id} passa de 200 letras`);
    if (s.id !== 'outro') assert.ok(s.topic.trim(), `${s.id} sem tema`);
  }
  assert.equal(scenarioById('outro').free, true);
  assert.equal(scenarioById('checkup').topic.length > 0, true);
  assert.equal(scenarioById('nao-existe').id, 'checkup');
});

test('frases úteis: categorias com frases em inglês e português, sem repetição', () => {
  assert.ok(PHRASE_GROUPS.length >= 6);
  const all = allPhrases();
  assert.ok(all.length >= 36);
  assert.equal(new Set(all.map((p) => p.en.toLowerCase())).size, all.length);
  for (const g of PHRASE_GROUPS) {
    assert.ok(g.label.trim());
    assert.ok(g.phrases.length >= 5, g.id);
    for (const p of g.phrases) { assert.ok(p.en.trim() && p.pt.trim(), `${g.id}: frase vazia`); }
  }
});

test('frase do dia muda de um dia para o outro e sempre existe', () => {
  const a = phraseOfTheDay('2026-12-10');
  const b = phraseOfTheDay('2026-12-11');
  assert.ok(a.en && a.pt);
  assert.notEqual(a.en, b.en);
  assert.equal(phraseOfTheDay('2026-12-10').en, a.en);
  assert.ok(phraseOfTheDay('lixo').en);
});

test('conversas em casa: regras de coerência, honestidade e pergunta com sentido (solo e família)', () => {
  const base = { characters: CHARS, history: [{ speaker: 'user', text: 'I do not have a phone.' }], level: 'beginner' };
  for (const familyIds of [['emma'], ['emma', 'lily']]) {
    const s = buildHomePrompt({ ...base, familyIds }).system;
    assert.match(s, /Remember what the Guest already told you/);
    assert.match(s, /never pretend to know/i);
    assert.match(s, /doubt or humor/i);
    assert.match(s, /only when it fits/i);
    assert.doesNotMatch(s, /Often finish with a simple question/);
  }
});

test('consultório: o paciente não finge saber o que não sabe e lembra o que já foi dito', () => {
  const s = buildClinicPrompt({
    members: ['emma'], characters: CHARS, history: [{ speaker: 'user', text: 'Open your mouth.' }], topic: 'check-up',
    withImages: false, allowNarration: false, shownImages: [], level: 'beginner',
  }).system;
  assert.match(s, /Remember what the Doctor already told you/);
  assert.match(s, /never pretend to know/i);
});

test('tutor sabe que os personagens são de faz de conta, não parentes da Dra.', () => {
  const s = buildTutorSystem('beginner');
  assert.match(s, /role-play characters/i);
  assert.match(s, /NOT her real relatives/);
  assert.match(s, /Mom|Dad/);
  assert.match(s, /do not correct/i);
});

test('tutorSceneLine descreve a cena e quem está nela', () => {
  const clinic = tutorSceneLine('clinic', ['Emma', 'Alex']);
  assert.match(clinic, /Doctor/);
  assert.match(clinic, /Emma and Alex/);
  const home = tutorSceneLine('home', ['Mark']);
  assert.match(home, /guest/i);
  assert.match(home, /Mark/);
  assert.equal(tutorSceneLine('xyz', ['Mark']), '');
  assert.equal(tutorSceneLine('home', []), '');
});
