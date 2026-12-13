import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSuggestPrompt, normalizeSuggestions } from '../lib/suggest.js';

const CHARS = {
  emma: { name: 'Emma', role: 'mãe', personality: 'p1' },
  alex: { name: 'Alex', role: 'filho', personality: 'p2' },
};
const members = ['emma', 'alex'];
const hist = [
  { speaker: 'user', text: 'Alex, sit please.' },
  { speaker: 'alex', text: 'Okay. Is it going to hurt?' },
];

test('prompt da consulta: fala com a Dra., cita a última fala, o paciente e o nível', () => {
  const { system, contents } = buildSuggestPrompt({ history: hist, characters: CHARS, members, scenario: 'clinic', topic: 'a checkup', level: 'beginner' });
  assert.match(system, /Dr\. Patrícia/);
  assert.match(system, /2 or 3/);
  assert.match(system, /"suggestions"/);
  assert.match(system, /beginner|short|simple/i);
  assert.match(system, /Current patient: Alex/);
  assert.match(contents, /Alex: Okay\. Is it going to hurt\?/);
  assert.match(system, /a checkup/);
});

test('prompt em casa: a Dra. é visita e não há paciente', () => {
  const { system } = buildSuggestPrompt({ history: hist, characters: CHARS, members, scenario: 'home', level: 'intermediate' });
  assert.match(system, /guest/i);
  assert.doesNotMatch(system, /Current patient/);
});

test('sem histórico: sugere como começar', () => {
  const { contents } = buildSuggestPrompt({ history: [], characters: CHARS, members, scenario: 'clinic', level: 'beginner' });
  assert.match(contents, /start/i);
});

test('normaliza: tira vazios, repetidos e passa de 3 para 3, corta textos longos', () => {
  const raw = { suggestions: [
    { en: 'Does it hurt when you chew?', pt: 'Dói quando você mastiga?', hint: 'Pergunte sobre dor' },
    { en: 'does it hurt when you chew?', pt: 'repetido' },
    { en: '', pt: 'vazio' },
    { en: 'Open your mouth, please.', pt: 'Abra a boca, por favor.' },
    { en: 'Show me your teeth.', pt: 'Mostre os dentes.' },
    { en: 'Fourth one.', pt: 'Quarta.' },
    { pt: 'sem en' },
    'lixo',
  ] };
  const out = normalizeSuggestions(raw);
  assert.equal(out.length, 3);
  assert.deepEqual(out.map((s) => s.en), ['Does it hurt when you chew?', 'Open your mouth, please.', 'Show me your teeth.']);
  assert.equal(out[0].hint, 'Pergunte sobre dor');
  assert.equal(out[1].hint, '');
  assert.ok(normalizeSuggestions({ suggestions: [{ en: 'x'.repeat(400), pt: 'y' }] })[0].en.length <= 160);
});

test('nada aproveitável vira erro "empty"', () => {
  assert.throws(() => normalizeSuggestions(null), /empty/);
  assert.throws(() => normalizeSuggestions({ suggestions: [] }), /empty/);
  assert.throws(() => normalizeSuggestions({ suggestions: [{ en: '', pt: '' }] }), /empty/);
});
