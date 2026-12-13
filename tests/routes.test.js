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
