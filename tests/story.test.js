import test from 'node:test';
import assert from 'node:assert/strict';
import { introModel } from '../public/js/story.js';

const cfg = {
  characters: {
    emma: { name: 'Emma', role: 'mãe', age: 42, job: 'Professora', likes: 'Organiza tudo.' },
    alex: { name: 'Alex', role: 'filho', age: 15, job: 'Estudante', likes: 'Adora videogames.' },
    zed: { name: 'Zed', role: 'tio' },
  },
};

test('ficha: um cartão por membro, com nome, papel, idade e o que fazem', () => {
  const m = introModel(cfg, ['emma', 'alex'], 'clinic');
  assert.equal(m.cards.length, 2);
  assert.deepEqual(m.cards[0], { id: 'emma', name: 'Emma', role: 'mãe', age: 42, job: 'Professora', likes: 'Organiza tudo.' });
  assert.equal(m.cards[1].age, 15);
});

test('ficha: o texto da cena muda com o cenário e diz o papel da Dra.', () => {
  const clinic = introModel(cfg, ['emma'], 'clinic');
  const home = introModel(cfg, ['emma'], 'home');
  assert.match(clinic.scene, /consult/i);
  assert.match(clinic.scene, /Dra\. Patrícia/);
  assert.match(home.scene, /casa/i);
  assert.notEqual(clinic.scene, home.scene);
});

test('ficha: personagem sem idade ou trabalho não quebra, e membro desconhecido é ignorado', () => {
  const m = introModel(cfg, ['zed', 'fantasma'], 'home');
  assert.equal(m.cards.length, 1);
  assert.equal(m.cards[0].age, null);
  assert.equal(m.cards[0].job, '');
});

test('ficha: conversa com uma pessoa só diz isso no título', () => {
  assert.match(introModel(cfg, ['alex'], 'home').title, /Alex/);
  assert.match(introModel(cfg, ['emma', 'alex'], 'clinic').title, /família/i);
});
