import test from 'node:test';
import assert from 'node:assert/strict';
import { transcript, buildClinicPrompt, normalizeClinicTurn, lastFamilySpeaker, canNarrate, retryIfEmpty, currentPatient } from '../lib/clinic.js';

const CHARS = {
  emma: { name: 'Emma', role: 'mãe', personality: 'p1' },
  mark: { name: 'Mark', role: 'pai', personality: 'p2' },
  lily: { name: 'Lily', role: 'filha', personality: 'p3' },
};
const members = ['emma', 'mark', 'lily'];
const base = { members, characters: CHARS, history: [], topic: '', nudge: false, withImages: true };

test('transcript rotula personagem, narrador e a Dra.', () => {
  const h = [
    { speaker: 'emma', text: 'Hi' },
    { speaker: 'narrator', text: 'Lily smiles.' },
    { speaker: 'user', text: 'Open wide' },
  ];
  assert.equal(transcript(h, CHARS, 'Doctor'), 'Emma: Hi\n[Narrator]: Lily smiles.\nDoctor: Open wide');
});

test('transcript usa Guest por padrão (modo casa)', () => {
  assert.equal(transcript([{ speaker: 'user', text: 'Hey' }], CHARS), 'Guest: Hey');
});

test('prompt usa o tema padrão quando o tema vem vazio', () => {
  assert.match(buildClinicPrompt(base).system, /a routine dental checkup/);
});

test('prompt usa o tema da Dra.', () => {
  const { system } = buildClinicPrompt({ ...base, topic: '10-year-old who skips brushing' });
  assert.match(system, /10-year-old who skips brushing/);
});

test('prompt corta o tema em 200 caracteres', () => {
  const { system } = buildClinicPrompt({ ...base, topic: 'x'.repeat(300) });
  assert.ok(!system.includes('x'.repeat(201)));
  assert.ok(system.includes('x'.repeat(200)));
});

test('sem fotos o prompt não pede o campo image', () => {
  assert.doesNotMatch(buildClinicPrompt({ ...base, withImages: false }).system, /"image"/);
  assert.match(buildClinicPrompt({ ...base, withImages: true }).system, /"image"/);
});

test('cobrança pede pergunta curta de "still there"', () => {
  const { system, contents } = buildClinicPrompt({ ...base, nudge: true });
  assert.match(system + contents, /still there/i);
});

test('prompt cita Doctor e os limites de palavras', () => {
  const { system } = buildClinicPrompt(base);
  assert.match(system, /Doctor/);
  assert.match(system, /max 12 words/);
  assert.match(system, /max 20 words/);
});

test('contents usa só as últimas 16 entradas do histórico', () => {
  const history = Array.from({ length: 20 }, (_, i) => ({ speaker: 'emma', text: `line-${i}` }));
  const { contents } = buildClinicPrompt({ ...base, history });
  assert.ok(!contents.includes('line-3\n') && !contents.includes('line-3 '));
  assert.ok(contents.includes('line-4'));
  assert.ok(contents.includes('line-19'));
});

const ctx = { members, lastSpeaker: null, withImages: true, nudge: false };

test('normaliza uma fala completa', () => {
  const raw = { speaker: 'mark', line: ' Hello, Doctor! ', narration: 'Mark waves.', image: 'Dentist chair!!', done: true };
  assert.deepEqual(normalizeClinicTurn(raw, ctx), {
    speaker: 'mark', line: 'Hello, Doctor!', narration: 'Mark waves.', image: 'dentist chair', done: true,
  });
});

test('speaker desconhecido vira o primeiro membro', () => {
  assert.equal(normalizeClinicTurn({ speaker: 'zed', line: 'Hi' }, ctx).speaker, 'emma');
});

test('mesmo falante duas vezes seguidas troca por outro membro', () => {
  const out = normalizeClinicTurn({ speaker: 'mark', line: 'Hi' }, { ...ctx, lastSpeaker: 'mark' });
  assert.notEqual(out.speaker, 'mark');
  const two = normalizeClinicTurn({ speaker: 'lily', line: 'Hi' }, { ...ctx, members: ['mark', 'lily'], lastSpeaker: 'lily' });
  assert.equal(two.speaker, 'mark');
});

test('done ausente vira false', () => {
  assert.equal(normalizeClinicTurn({ speaker: 'mark', line: 'Hi' }, ctx).done, false);
});

test('sem fotos a imagem é descartada', () => {
  assert.equal(normalizeClinicTurn({ speaker: 'mark', line: 'Hi', image: 'toothbrush' }, { ...ctx, withImages: false }).image, '');
});

test('cobrança zera narração e imagem e encerra a rodada', () => {
  const out = normalizeClinicTurn(
    { speaker: 'mark', line: 'Doctor?', narration: 'Mark waves.', image: 'toothbrush', done: false },
    { ...ctx, nudge: true },
  );
  assert.equal(out.narration, '');
  assert.equal(out.image, '');
  assert.equal(out.done, true);
});

test('narração com 16 palavras é descartada', () => {
  const long = Array.from({ length: 16 }, (_, i) => `w${i}`).join(' ');
  assert.equal(normalizeClinicTurn({ speaker: 'mark', line: 'Hi', narration: long }, ctx).narration, '');
});

test('line vazio ou resposta que não é objeto lança "empty"', () => {
  assert.throws(() => normalizeClinicTurn({ speaker: 'mark', line: '   ' }, ctx), /empty/i);
  assert.throws(() => normalizeClinicTurn(null, ctx), /empty/i);
  assert.throws(() => normalizeClinicTurn('oi', ctx), /empty/i);
});

test('lastFamilySpeaker: depois de uma mensagem da Dra. ninguém é "o último a falar"', () => {
  const m = ['mark', 'lily'];
  assert.equal(lastFamilySpeaker([{ speaker: 'user', text: 'Lily, open wide' }, { speaker: 'lily', text: 'Ahh' }, { speaker: 'user', text: 'Lily, tongue' }], m), null);
  assert.equal(lastFamilySpeaker([{ speaker: 'user', text: 'Open wide' }, { speaker: 'lily', text: 'Ahh' }], m), 'lily');
  assert.equal(lastFamilySpeaker([{ speaker: 'lily', text: 'Ahh' }, { speaker: 'narrator', text: 'Lily smiles.' }], m), 'lily');
  assert.equal(lastFamilySpeaker([{ speaker: 'narrator', text: 'They sit.' }], m), null);
  assert.equal(lastFamilySpeaker([], m), null);
});

const withHist = (...pairs) => pairs.map(([speaker, text]) => ({ speaker, text }));
const N = (extra = {}) => ({ members, lastSpeaker: null, withImages: true, nudge: false, ...extra });
const turn = (extra = {}) => ({ speaker: 'emma', line: 'Yes.', narration: '', image: '', done: true, ...extra });

test('canNarrate: logo depois da abertura pode; depois de uma narração precisa de 2 falas da família', () => {
  assert.equal(canNarrate([], members), true);
  assert.equal(canNarrate(withHist(['narrator', 'They sit.']), members), true);   // só a abertura
  assert.equal(canNarrate(withHist(['narrator', 'They sit.'], ['user', 'Hi'], ['emma', 'Hello']), members), true);
  const afterOne = withHist(['emma', 'Hi'], ['narrator', 'Lily smiles.'], ['lily', 'Ahh']);
  assert.equal(canNarrate(afterOne, members), false);
  assert.equal(canNarrate([...afterOne, ...withHist(['user', 'More'], ['mark', 'Sure'])], members), true);
});

test('prompt sem permissão de narrar: tira o campo e manda não narrar', () => {
  const { system } = buildClinicPrompt({ ...base, allowNarration: false });
  assert.doesNotMatch(system, /"narration":/);
  assert.match(system, /Do not write a narration/i);
});

test('prompt com permissão: narração só para ação física pedida pela Dra., vazia na maioria', () => {
  const { system } = buildClinicPrompt({ ...base, allowNarration: true });
  assert.match(system, /"narration":/);
  assert.match(system, /almost always ""/i);
  assert.match(system, /asked/i);
});

test('prompt da foto: baseada só na última mensagem da Dra. e informa fotos já mostradas', () => {
  const history = withHist(['user', 'Do you use dental floss?'], ['emma', 'Yes, every night.']);
  const { system, contents } = buildClinicPrompt({ ...base, history, shownImages: ['toothbrush', 'open mouth dentist'] });
  assert.match(system, /LAST message/);
  assert.match(system, /never on what the family/i);
  assert.match(system, /already shown: toothbrush; open mouth dentist/);
  assert.match(contents, /Doctor's latest message: "Do you use dental floss\?"/);
});

test('narração é descartada quando não é permitida', () => {
  assert.equal(normalizeClinicTurn(turn({ narration: 'Emma smiles.' }), N({ allowNarration: false })).narration, '');
  assert.equal(normalizeClinicTurn(turn({ narration: 'Emma smiles.' }), N()).narration, 'Emma smiles.');
});

test('foto é descartada se o assunto já foi mostrado', () => {
  const t = turn({ image: 'toothbrush blue' });
  assert.equal(normalizeClinicTurn(t, N({ shownImages: ['dental floss', 'toothbrush'] })).image, '');
  assert.equal(normalizeClinicTurn(t, N({ shownImages: ['dental floss'] })).image, 'toothbrush blue');
});

test('retryIfEmpty: tenta de novo uma vez quando o Gemini devolve fala vazia', async () => {
  let calls = 0;
  const ok = await retryIfEmpty(async () => { calls++; if (calls === 1) throw new Error('empty line in clinic turn'); return 'fala'; });
  assert.equal(ok, 'fala');
  assert.equal(calls, 2);
});

test('retryIfEmpty: não esconde outros erros nem tenta mais de duas vezes', async () => {
  let calls = 0;
  await assert.rejects(retryIfEmpty(async () => { calls++; throw new Error('quota'); }), /quota/);
  assert.equal(calls, 1);
  calls = 0;
  await assert.rejects(retryIfEmpty(async () => { calls++; throw new Error('empty clinic turn'); }), /empty/);
  assert.equal(calls, 2);
});

// ---------- paciente atual: quem a Dra. está atendendo continua respondendo ----------
const FAM = {
  emma: { name: 'Emma', role: 'mãe', personality: 'p1' },
  mark: { name: 'Mark', role: 'pai', personality: 'p2' },
  alex: { name: 'Alex', role: 'filho', personality: 'p4' },
  lily: { name: 'Lily', role: 'filha', personality: 'p3' },
};
const fam = ['emma', 'mark', 'alex', 'lily'];
const u = (text) => ({ speaker: 'user', text });
const s = (speaker, text = 'ok') => ({ speaker, text });

test('currentPatient: ninguém foi chamado nem respondeu ainda → ninguém', () => {
  assert.equal(currentPatient([], fam, FAM), null);
  assert.equal(currentPatient([s('alex', 'Yes, I am ready.')], fam, FAM), null);
});

test('currentPatient: quem responde primeiro à Dra. vira o paciente e continua sendo', () => {
  const h = [u('Please sit in the chair.'), s('mark'), u('Open your mouth.')];
  assert.equal(currentPatient(h, fam, FAM), 'mark');
});

test('currentPatient: a Dra. chama alguém pelo nome e ele passa a ser o paciente, mesmo no meio da conversa', () => {
  const h = [u('Please sit.'), s('mark'), u('I mean Alex'), s('alex'), u('Open your mouth.')];
  assert.equal(currentPatient(h, fam, FAM), 'alex');
  assert.equal(currentPatient([...h.slice(0, 3)], fam, FAM), 'alex');
});

test('currentPatient: o papel também vale ("the daughter", "mom") e o nome tem prioridade sobre o papel', () => {
  assert.equal(currentPatient([u('Now the daughter, please.')], fam, FAM), 'lily');
  assert.equal(currentPatient([u('Mom, come here.')], fam, FAM), 'emma');
  assert.equal(currentPatient([u('Mark, I want to see your son.')], fam, FAM), 'mark');
});

test('currentPatient: nome só conta como palavra inteira e só de quem está na conversa', () => {
  assert.equal(currentPatient([u('The market is closed.')], fam, FAM), null);
  assert.equal(currentPatient([u('Alex, sit.')], ['emma', 'mark'], FAM), null);
});

test('currentPatient: a cobrança ("still there?") de outro membro não troca o paciente', () => {
  const h = [u('Alex, sit please.'), s('alex'), s('mark', 'Doctor, are you still there?'), u('Open your mouth.')];
  assert.equal(currentPatient(h, fam, FAM), 'alex');
});

test('prompt informa o paciente atual e pede falas de paciente de verdade', () => {
  const history = [u('Alex, sit please.'), s('alex', 'Okay.'), u('Open your mouth.')];
  const { system } = buildClinicPrompt({ ...base, members: fam, characters: FAM, history });
  assert.match(system, /Current patient: Alex \(alex\)/);
  assert.match(system, /only this person answers/i);
  assert.match(system, /correction/i);
});

test('prompt sem paciente definido não inventa um', () => {
  const { system } = buildClinicPrompt({ ...base, members: fam, characters: FAM, history: [] });
  assert.doesNotMatch(system, /Current patient:/);
});
