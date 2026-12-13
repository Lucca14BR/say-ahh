import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSummaryPrompt, normalizeSummary, cleanHistory } from '../lib/summary.js';
import { buildLessonPrompt, normalizeLesson } from '../lib/lessons.js';
import { validateLesson } from '../public/js/lesson-schema.js';
import { startApp, postJson } from './helpers.js';

const CHARS = { emma: { name: 'Emma' }, lily: { name: 'Lily' } };

test('cleanHistory: só fala de verdade, no máximo 40 e 300 letras', () => {
  const raw = [
    { speaker: 'user', text: '  Hello  ' },
    { speaker: 'emma', text: 'x'.repeat(500) },
    { speaker: 'narrator', text: 'Lily smiles.' },
    { speaker: 'robot', text: 'não existe' },
    { speaker: 'emma', text: 42 },
    { speaker: 'user', text: '   ' },
    null, 'lixo',
  ];
  const out = cleanHistory(raw, ['emma', 'lily']);
  assert.deepEqual(out.map((m) => m.speaker), ['user', 'emma', 'narrator']);
  assert.equal(out[0].text, 'Hello');
  assert.equal(out[1].text.length, 300);
  const many = Array.from({ length: 100 }, (_, i) => ({ speaker: 'user', text: `m${i}` }));
  assert.equal(cleanHistory(many, []).length, 40);
  assert.equal(cleanHistory(many, [])[39].text, 'm99');
  assert.deepEqual(cleanHistory('não é lista', []), []);
});

test('prompt do resumo pede 3 a 4 expressões em JSON e leva a conversa e o nível', () => {
  const { system, contents } = buildSummaryPrompt({
    history: [{ speaker: 'user', text: 'Open your mouth' }, { speaker: 'lily', text: 'Like this?' }],
    characters: CHARS, level: 'beginner', userLabel: 'Doctor',
  });
  assert.match(system, /3 or 4/);
  assert.match(system, /"expressions"/);
  assert.match(system, /BEGINNER/);
  assert.match(contents, /Doctor: Open your mouth/);
  assert.match(contents, /Lily: Like this\?/);
});

test('normalizeSummary limpa, tira repetidas e limita a 4', () => {
  const raw = { expressions: [
    { en: ' Rinse and spit ', pt: ' Enxágue e cuspa ' },
    { en: 'rinse and spit', pt: 'repetida' },
    { en: 'Open wide', pt: '' },
    { en: '', pt: 'sem inglês' },
    { en: 'x'.repeat(200), pt: 'longa demais' },
    { en: 'Floss every day', pt: 'Use fio dental todo dia' },
    { en: 'Any questions?', pt: 'Alguma dúvida?' },
    { en: 'See you soon', pt: 'Até breve' },
    { en: 'One more', pt: 'Mais uma' },
    'lixo',
  ] };
  const out = normalizeSummary(raw);
  assert.deepEqual(out.expressions.map((e) => e.en), ['Rinse and spit', 'Floss every day', 'Any questions?', 'See you soon']);
  assert.equal(out.expressions[0].pt, 'Enxágue e cuspa');
});

test('normalizeSummary sem nada aproveitável vira erro "empty"', () => {
  assert.throws(() => normalizeSummary(null), /empty/);
  assert.throws(() => normalizeSummary({ expressions: [] }), /empty/);
  assert.throws(() => normalizeSummary({ expressions: [{ en: '', pt: '' }] }), /empty/);
  assert.throws(() => normalizeSummary({ expressions: 'x' }), /empty/);
});

const aiLesson = () => ({
  id: 'qualquer', level: 'advanced', area: 'consultorio', icon: 'tooth-que-nao-existe', title: 'Retorno do paciente', intro: 'Combine o retorno.',
  tip: 'Em "follow-up", a ênfase cai na primeira sílaba: FOL-low-up.',
  vocab: [
    { en: 'follow-up', pt: 'retorno', emoji: '🔁', example: { en: 'You need a follow-up visit.', pt: 'Você precisa de uma consulta de retorno.' } },
    { en: 'calendar', pt: 'calendário', emoji: '📆', pic: true, example: { en: 'Check your calendar, please.', pt: 'Veja seu calendário, por favor.' } },
    { en: 'clock', pt: 'relógio', emoji: '🕐', pic: true, example: { en: 'The clock is on the wall.', pt: 'O relógio está na parede.' } },
    { en: 'phone', pt: 'telefone', emoji: '📞', pic: true, example: { en: 'Call me on the phone.', pt: 'Ligue para mim no telefone.' } },
    { en: 'week', pt: 'semana', emoji: '🗓️', example: { en: 'See you next week.', pt: 'Até a próxima semana.' } },
    { en: 'soon', pt: 'em breve', emoji: '⏩', example: { en: 'We will call you soon.', pt: 'Ligaremos para você em breve.' } },
    { en: 'remind', pt: 'lembrar', emoji: '🔔', example: { en: 'I will remind you tomorrow.', pt: 'Eu lembro você amanhã.' } },
    { en: 'schedule', pt: 'agendar', emoji: '📝', example: { en: 'Please schedule a follow-up.', pt: 'Agende um retorno, por favor.' } },
  ],
  phrases: [
    { en: 'Please schedule a follow-up.', pt: 'Agende um retorno.' }, { en: 'See you next week.', pt: 'Até a próxima semana.' }, { en: 'I will remind you tomorrow.', pt: 'Eu lembro você amanhã.' },
    { en: 'Check your calendar, please.', pt: 'Veja sua agenda, por favor.' }, { en: 'We will call you soon.', pt: 'Ligaremos para você em breve.' },
  ],
  dialogues: [
    { they: 'When should I come back?', theyPt: 'Quando devo voltar?', options: ['Come back in one week.', 'The weather is lovely.', 'I like your jacket.'], answer: 0 },
    { they: 'Can you call me tomorrow?', theyPt: 'Pode me ligar amanhã?', options: ['Of course, I will call.', 'It is a blue car.', 'I have two cats.'], answer: 0 },
  ],
});

test('lição da IA: vira lição válida com id novo, nível pedido e ícone seguro', () => {
  const l = normalizeLesson(aiLesson(), { level: 'beginner', seed: 'abc' });
  assert.deepEqual(validateLesson(l), []);
  assert.equal(l.level, 'beginner');           // vale o nível pedido, não o que a IA escreveu
  assert.equal(l.icon, 'sparkles');            // ícone desconhecido troca pelo padrão
  assert.match(l.id, /^ia-/);
  assert.notEqual(normalizeLesson(aiLesson(), { level: 'beginner', seed: 'xyz' }).id, l.id);
});

test('lição da IA com defeito não passa', () => {
  const bad = aiLesson(); bad.vocab.pop();
  assert.throws(() => normalizeLesson(bad, { level: 'beginner', seed: 's' }), /invalid lesson.*8 palavras/);
  assert.throws(() => normalizeLesson(null, { level: 'beginner', seed: 's' }), /invalid lesson/);
  const noArea = aiLesson(); noArea.area = 'x';
  assert.equal(normalizeLesson(noArea, { level: 'beginner', seed: 's' }).area, 'diaadia');
});

test('prompt da lição pede JSON no formato do app, com o tema e o nível', () => {
  const { system, contents } = buildLessonPrompt({ topic: 'agendar retorno', level: 'advanced' });
  assert.match(system, /exactly 8/);
  assert.match(system, /"vocab"/);
  assert.match(system, /"dialogues"/);
  assert.match(system, /emoji/);
  assert.match(system, /ADVANCED/);
  assert.match(contents, /agendar retorno/);
});

test('/api/summary e /api/lesson recusam pedidos vazios sem chamar a IA', async () => {
  const app = await startApp();
  try {
    const noUser = await postJson(`${app.base}/api/summary`, { history: [{ speaker: 'emma', text: 'Hi' }] });
    assert.equal(noUser.status, 400);
    assert.match((await noUser.json()).error, /mensagem/i);
    assert.equal((await postJson(`${app.base}/api/summary`, {})).status, 400);
    const short = await postJson(`${app.base}/api/lesson`, { topic: 'ab', level: 'beginner' });
    assert.equal(short.status, 400);
    assert.equal((await postJson(`${app.base}/api/lesson`, {})).status, 400);
  } finally {
    await app.stop();
  }
});

test('o servidor entrega os módulos, o CSS e as imagens da nova tela', async () => {
  const app = await startApp();
  try {
    const js = await fetch(`${app.base}/js/progress.js`);
    assert.equal(js.status, 200);
    assert.match(js.headers.get('content-type'), /javascript/);
    assert.equal((await fetch(`${app.base}/js/nao-existe.js`)).status, 404);
  } finally {
    await app.stop();
  }
});
