import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startApp, startFake, postJson, fakePexels, JPEG } from './helpers.js';

test('a consulta só existe para famílias', async () => {
  const app = await startApp();
  try {
    const res = await postJson(`${app.base}/api/line`, { family: 'solo-emma', scenario: 'clinic', history: [] });
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /família/i);
  } finally {
    await app.stop();
  }
});

test('o narrador tem voz própria no /api/speak e aparece na config', async () => {
  const seen = [];
  const dg = await startFake((req, res) => {
    seen.push(req.url);
    res.writeHead(200, { 'Content-Type': 'audio/wav' });
    res.end(Buffer.from('RIFFfake-wav-bytes'));
  });
  const app = await startApp({ DEEPGRAM_API_KEY: 'dg-test', DEEPGRAM_URL: dg.url });
  try {
    const ok = await postJson(`${app.base}/api/speak`, { speaker: 'narrator', text: 'Lily smiles.' });
    assert.equal(ok.status, 200);
    assert.ok((await ok.json()).audio.length > 0);
    assert.match(seen[0], /model=aura-2-orion-en/);

    const bad = await postJson(`${app.base}/api/speak`, { speaker: 'nobody', text: 'x' });
    assert.equal(bad.status, 400);

    const cfg = await (await fetch(`${app.base}/api/config`)).json();
    assert.equal(cfg.narratorPitch, 1);
  } finally {
    await app.stop();
    await dg.stop();
  }
});

test('config informa fotos e tempo de cobrança', async () => {
  const withKey = await startApp({ PEXELS_API_KEY: 'px-test', NUDGE_SECONDS: '4' });
  const without = await startApp();
  try {
    const a = await (await fetch(`${withKey.base}/api/config`)).json();
    assert.equal(a.imagesReady, true);
    assert.equal(a.nudgeSeconds, 4);
    const b = await (await fetch(`${without.base}/api/config`)).json();
    assert.equal(b.imagesReady, false);
    assert.equal(b.nudgeSeconds, 25);
  } finally {
    await withKey.stop();
    await without.stop();
  }
});

test('/api/image busca, guarda e serve a foto; falhas viram "sem foto"', async () => {
  const { fake, state } = await fakePexels('ok');
  const cacheDir = await mkdtemp(join(tmpdir(), 'sayahh-route-'));
  const app = await startApp({ PEXELS_API_KEY: 'px-test', PEXELS_URL: fake.url, IMAGE_CACHE_DIR: cacheDir });
  try {
    const res = await fetch(`${app.base}/api/image?q=toothbrush`);
    assert.equal(res.status, 200);
    const { image } = await res.json();
    assert.match(image.url, /^\/img\/\d+\.jpg$/);
    assert.equal(image.photographer, 'Ana');

    const file = await fetch(`${app.base}${image.url}`);
    assert.equal(file.status, 200);
    assert.equal(file.headers.get('content-type'), 'image/jpeg');
    assert.match(file.headers.get('cache-control'), /max-age=86400/);
    assert.deepEqual(Buffer.from(await file.arrayBuffer()), JPEG);

    assert.equal((await fetch(`${app.base}/api/image`)).status, 400);
    assert.equal((await fetch(`${app.base}/api/image?q=%21%21%21`)).status, 400);

    state.mode = '429';
    const down = await (await fetch(`${app.base}/api/image?q=floss`)).json();
    assert.deepEqual(down, { image: null });
  } finally {
    await app.stop();
    await fake.stop();
  }
});

test('sem chave do Pexels /api/image devolve sem foto', async () => {
  const app = await startApp();
  try {
    assert.deepEqual(await (await fetch(`${app.base}/api/image?q=toothbrush`)).json(), { image: null });
  } finally {
    await app.stop();
  }
});

test('/img só serve arquivos do cache com nome numérico', async () => {
  const app = await startApp();
  try {
    for (const path of ['/img/..%2F.env', '/img/abc.jpg', '/img/999999.jpg', '/img/../package.json', '/img/']) {
      const res = await fetch(`${app.base}${path}`);
      assert.equal(res.status, 404, path);
    }
  } finally {
    await app.stop();
  }
});

// ---------- voz em fluxo (/api/speak-stream) ----------
import { startFake as startFakeDg } from './helpers.js';

test('voz em fluxo: manda o áudio em pedaços, com o tom no cabeçalho e a duração ajustada ao nível', async () => {
  const pcm = Buffer.alloc(48000);                               // 1 s de áudio a 24 kHz
  for (let i = 0; i < 24000; i++) pcm.writeInt16LE(Math.round(9000 * Math.sin(i / 11)), i * 2);
  const seen = {};
  const dg = await startFakeDg((req, res) => {
    seen.url = req.url;
    res.writeHead(200, { 'Content-Type': 'application/octet-stream' });
    for (let i = 0; i < pcm.length; i += 7001) res.write(pcm.subarray(i, i + 7001));   // pedaços com tamanho ímpar de propósito
    res.end();
  });
  const app = await startApp({ DEEPGRAM_API_KEY: 'dg-test-key-1234567890', DEEPGRAM_URL: dg.url });
  try {
    const r = await postJson(app.base + '/api/speak-stream', { speaker: 'alex', text: 'Hello there', level: 'beginner' });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('x-sample-rate'), '24000');
    assert.equal(r.headers.get('x-playback-rate'), '1.1');
    assert.match(seen.url, /container=none/);
    const body = Buffer.from(await r.arrayBuffer());
    assert.equal(body.length % 2, 0);
    const seconds = body.length / 2 / 24000;
    assert.ok(seconds > 1.2 && seconds < 1.3, `duração ${seconds}`);      // 1 s x (1,1 / 0,88) = 1,25 s
    const adv = await postJson(app.base + '/api/speak-stream', { speaker: 'tutor', text: 'Hello', level: 'intermediate' });
    assert.equal(adv.headers.get('x-playback-rate'), '1');
    assert.equal(Buffer.from(await adv.arrayBuffer()).length, pcm.length);  // tom 1 e ritmo 1: passa direto
  } finally { await app.stop(); await dg.stop(); }
});

test('voz em fluxo: erros viram JSON antes de começar o áudio', async () => {
  const app = await startApp({});   // sem chave da voz
  try {
    assert.equal((await postJson(app.base + '/api/speak-stream', { speaker: 'alex', text: 'Hi' })).status, 503);
    const withKey = await startApp({ DEEPGRAM_API_KEY: 'dg-test-key-1234567890' });
    try {
      assert.equal((await postJson(withKey.base + '/api/speak-stream', { speaker: 'ninguem', text: 'Hi' })).status, 400);
      assert.equal((await postJson(withKey.base + '/api/speak-stream', { speaker: 'alex', text: '   ' })).status, 400);
    } finally { await withKey.stop(); }
  } finally { await app.stop(); }
});
