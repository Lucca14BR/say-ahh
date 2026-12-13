import test from 'node:test';
import assert from 'node:assert/strict';
import { callerCast, openingLine } from '../public/clinic.js';
import { SCENARIOS, scenarioById, scenarioMode } from '../public/js/scenarios.js';
import { introModel } from '../public/js/story.js';
import { buildClinicPrompt } from '../lib/clinic.js';
import { buildSuggestPrompt } from '../lib/suggest.js';
import { tutorSceneLine } from '../lib/levels.js';

const CHARS = {
  emma: { name: 'Emma', role: 'mãe', personality: 'warm' },
  mark: { name: 'Mark', role: 'pai', personality: 'calm' },
};
const clinicArgs = (mode) => ({
  members: ['emma', 'mark'], characters: CHARS, history: [], topic: 'x', withImages: false, allowNarration: false, shownImages: [], level: 'beginner', mode,
});

test('ligação e WhatsApp: só uma pessoa da família escreve ou liga (a primeira); visita: todos', () => {
  assert.deepEqual(callerCast(['emma', 'mark', 'alex'], 'phone'), ['emma']);
  assert.deepEqual(callerCast(['emma', 'mark'], 'text'), ['emma']);
  assert.deepEqual(callerCast(['emma', 'mark'], 'visit'), ['emma', 'mark']);
  assert.deepEqual(callerCast(['emma', 'mark']), ['emma', 'mark']);
});

test('abertura do narrador muda conforme o modo', () => {
  assert.match(openingLine(['Emma', 'Mark']), /sit down in the clinic/);
  assert.match(openingLine(['Emma'], 'phone'), /phone rings/i);
  assert.match(openingLine(['Emma'], 'text'), /WhatsApp/);
});

test('cenários de trabalho: marcar consulta, remarcar e mensagens têm modo próprio', () => {
  assert.equal(scenarioMode('agendar'), 'phone');
  assert.equal(scenarioMode('remarcar'), 'phone');
  assert.equal(scenarioMode('mensagem'), 'text');
  assert.equal(scenarioMode('checkup'), 'visit');
  assert.equal(scenarioMode('desconhecido'), 'visit');
  for (const id of ['agendar', 'remarcar', 'mensagem', 'valores', 'cuidados']) assert.ok(SCENARIOS.some((s) => s.id === id), id);
  assert.match(scenarioById('agendar').topic, /phone/i);
  assert.ok(SCENARIOS.every((s) => s.free || (s.topic && s.label)));
});

test('ficha da família fala do telefone e do WhatsApp', () => {
  const cfg = { characters: { emma: { name: 'Emma', role: 'mãe', age: 42, job: 'Professora', likes: 'x' } } };
  assert.match(introModel(cfg, ['emma'], 'clinic', 'phone').scene, /telefone/i);
  assert.match(introModel(cfg, ['emma'], 'clinic', 'text').scene, /WhatsApp/);
  assert.match(introModel(cfg, ['emma'], 'clinic').scene, /consultório/);
});

test('prompt da consulta: ligação sem ações físicas, WhatsApp como mensagem de texto', () => {
  const phone = buildClinicPrompt(clinicArgs('phone')).system;
  assert.match(phone, /PHONE call/);
  assert.match(phone, /no physical/i);
  const text = buildClinicPrompt(clinicArgs('text')).system;
  assert.match(text, /WhatsApp/);
  assert.match(text, /text message/i);
  assert.doesNotMatch(buildClinicPrompt(clinicArgs('visit')).system, /PHONE call|WhatsApp/);
});

test('sugestões e tutor conhecem o modo', () => {
  const base = { history: [], characters: CHARS, members: ['emma'], scenario: 'clinic', topic: 'x', level: 'beginner' };
  assert.match(buildSuggestPrompt({ ...base, mode: 'phone' }).system, /phone/i);
  assert.match(buildSuggestPrompt({ ...base, mode: 'text' }).system, /WhatsApp/);
  assert.match(tutorSceneLine('clinic', ['Emma'], 'phone'), /phone/i);
  assert.match(tutorSceneLine('clinic', ['Emma'], 'text'), /WhatsApp/);
});
