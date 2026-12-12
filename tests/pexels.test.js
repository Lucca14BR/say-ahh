import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, writeFile, utimes, access, unlink, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cleanQuery, isPexelsUrl, pruneCache, createPexels, subjectWords, sameSubject, pickPhoto } from '../lib/pexels.js';
import { fakePexels, JPEG } from './helpers.js';

async function setup(mode) {
  const { fake, state } = await fakePexels(mode);
  const cacheDir = await mkdtemp(join(tmpdir(), 'sayahh-img-'));
  const pexels = createPexels({ key: 'px-key', baseUrl: fake.url, cacheDir, imageHost: '127.0.0.1' });
  return { fake, state, cacheDir, pexels };
}

test('busca com a chave crua, 15 resultados paisagem, e guarda a foto que combina com a busca', async () => {
  const { fake, state, cacheDir, pexels } = await setup('ok');
  try {
    const photo = await pexels.findPhoto('toothbrush');
    assert.deepEqual(photo, {
      id: 101, alt: 'A toothbrush', photographer: 'Ana',
      photographerUrl: 'https://www.pexels.com/@ana', pageUrl: 'https://www.pexels.com/photo/101/',
    });
    assert.equal(state.headers.authorization, 'px-key');
    assert.match(state.url, /query=toothbrush/);
    assert.match(state.url, /per_page=15/);
    assert.match(state.url, /orientation=landscape/);
    assert.deepEqual(await readFile(join(cacheDir, '101.jpg')), JPEG);
  } finally { await fake.stop(); }
});

test('a mesma consulta (maiúsculas, espaços) não faz nova busca', async () => {
  const { fake, state, pexels } = await setup('ok');
  try {
    await pexels.findPhoto('Toothbrush ');
    await pexels.findPhoto('toothbrush');
    assert.equal(state.search, 1);
  } finally { await fake.stop(); }
});

test('se o arquivo da foto sumiu do cache, ela é baixada de novo', async () => {
  const { fake, cacheDir, pexels } = await setup('ok');
  try {
    await pexels.findPhoto('toothbrush');
    await unlink(join(cacheDir, '101.jpg'));
    await pexels.findPhoto('toothbrush');
    await access(join(cacheDir, '101.jpg'));
  } finally { await fake.stop(); }
});

test('sem resultado devolve null', async () => {
  const { fake, pexels } = await setup('empty');
  try { assert.equal(await pexels.findPhoto('xyzzy'), null); } finally { await fake.stop(); }
});

test('erro 429 devolve null sem lançar', async () => {
  const { fake, pexels } = await setup('429');
  try { assert.equal(await pexels.findPhoto('toothbrush'), null); } finally { await fake.stop(); }
});

test('imagem em host inesperado é recusada e nada é baixado', async () => {
  const { fake, state, cacheDir, pexels } = await setup('otherhost');
  try {
    assert.equal(await pexels.findPhoto('toothbrush'), null);
    assert.equal(state.download, 0);
    assert.deepEqual(await readdir(cacheDir), []);
  } finally { await fake.stop(); }
});

test('resposta que não é imagem devolve null e não grava arquivo', async () => {
  const { fake, cacheDir, pexels } = await setup('html');
  try {
    assert.equal(await pexels.findPhoto('toothbrush'), null);
    assert.deepEqual(await readdir(cacheDir), []);
  } finally { await fake.stop(); }
});

test('sem chave o módulo fica desligado', async () => {
  const pexels = createPexels({ key: '', cacheDir: tmpdir() });
  assert.equal(pexels.enabled, false);
  assert.equal(await pexels.findPhoto('toothbrush'), null);
});

test('pruneCache mantém só os arquivos mais novos', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sayahh-prune-'));
  for (let i = 1; i <= 5; i++) {
    const f = join(dir, `${i}.jpg`);
    await writeFile(f, 'x');
    await utimes(f, new Date(2026, 0, i), new Date(2026, 0, i));
  }
  await pruneCache(dir, 3);
  assert.deepEqual((await readdir(dir)).sort(), ['3.jpg', '4.jpg', '5.jpg']);
});

test('cleanQuery limpa buscas hostis ou grandes', () => {
  assert.equal(cleanQuery('../../.env'), 'env');
  assert.ok(cleanQuery('A'.repeat(5000)).length <= 60);
  assert.equal(cleanQuery('Toothbrush!!  Blue'), 'toothbrush blue');
  assert.equal(cleanQuery(42), '');
  assert.equal(cleanQuery('   '), '');
});

test('isPexelsUrl só aceita https://www.pexels.com/', () => {
  assert.equal(isPexelsUrl('https://www.pexels.com/photo/1/'), true);
  assert.equal(isPexelsUrl('http://www.pexels.com/'), false);
  assert.equal(isPexelsUrl('https://evil.com/https://www.pexels.com/'), false);
  assert.equal(isPexelsUrl('javascript:alert(1)'), false);
  assert.equal(isPexelsUrl(undefined), false);
});

// Descrições reais devolvidas pelo Pexels (o texto "alt" de cada foto).
const P = (id, alt) => ({ id, alt, src: { large: 'x' } });

test('subjectWords: ignora palavras de contexto e normaliza plural, gerúndio e "teeth"', () => {
  assert.deepEqual(subjectWords('open mouth dentist checkup'), ['open', 'mouth']);
  assert.deepEqual(subjectWords('Toothbrushes'), ['toothbrush']);
  assert.deepEqual(subjectWords('brushing teeth child'), ['brush', 'tooth', 'child']);
  assert.deepEqual(subjectWords('dentist checkup'), []);
});

test('sameSubject: mesmo assunto se divide uma palavra de assunto', () => {
  assert.equal(sameSubject('toothbrush', 'toothbrush blue dentist'), true);
  assert.equal(sameSubject('brushing teeth child', 'teeth dentist mirror'), true);
  assert.equal(sameSubject('dental floss', 'toothbrush'), false);
  assert.equal(sameSubject('open mouth dentist checkup', 'tongue dentist'), false);
});

test('pickPhoto escolhe a foto que melhor combina com a busca, não a primeira', () => {
  const photos = [
    P(1, "Dentist examining a man's teeth during a routine dental checkup."),
    P(2, 'Close-up of a patient getting a dental checkup with dental tools in use.'),
    P(3, "Detailed image of a woman's open mouth during a dental checkup using a cheek retractor."),
  ];
  assert.equal(pickPhoto(photos, 'open mouth dentist checkup').id, 3);
});

test('pickPhoto prefere nenhuma foto a uma que não tem o assunto pedido', () => {
  const photos = [
    P(1, 'Dentist performing a dental checkup on a patient wearing protective eyewear.'),
    P(2, 'Female dentist working on a patient in a modern dental office with bright lighting.'),
  ];
  assert.equal(pickPhoto(photos, 'tongue dentist'), null);
});

test('pickPhoto aceita plural e variações (toothbrush -> toothbrushes, floss -> flosser)', () => {
  assert.equal(pickPhoto([P(7, 'A trio of vibrant toothbrushes in a glass.')], 'toothbrush').id, 7);
  assert.equal(pickPhoto([P(8, 'Woman cleaning teeth with dental flosser at home')], 'dental floss').id, 8);
});

test('pickPhoto ignora foto sem alt, sem id inteiro ou sem src.large; busca só de contexto aceita a primeira válida', () => {
  const photos = [P(1, ''), { id: 'x', alt: 'toothbrush', src: { large: 'x' } }, { id: 3, alt: 'toothbrush', src: {} }, P(4, 'A dentist at work')];
  assert.equal(pickPhoto(photos, 'toothbrush'), null);
  assert.equal(pickPhoto(photos, 'dentist checkup').id, 4);
});
