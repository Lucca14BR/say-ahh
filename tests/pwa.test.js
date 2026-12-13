import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startApp } from './helpers.js';

const pub = (p) => new URL(`../public/${p}`, import.meta.url);

test('manifest: nome, tela cheia, cor e ícones 192, 512 e maskable', async () => {
  const m = JSON.parse(await readFile(pub('manifest.webmanifest'), 'utf8'));
  assert.equal(m.name, 'Say Ahh');
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, '/');
  assert.match(m.theme_color, /^#[0-9a-f]{6}$/i);
  const sizes = m.icons.map((i) => `${i.sizes}:${i.purpose}`);
  assert.ok(sizes.includes('192x192:any'));
  assert.ok(sizes.includes('512x512:any'));
  assert.ok(sizes.includes('512x512:maskable'));
});

test('os ícones existem e têm o tamanho certo (PNG)', async () => {
  const want = { 'icons/icon-192.png': 192, 'icons/icon-512.png': 512, 'icons/icon-maskable-512.png': 512, 'icons/apple-touch-icon.png': 180 };
  for (const [file, size] of Object.entries(want)) {
    const b = await readFile(pub(file));
    assert.equal(b.subarray(1, 4).toString(), 'PNG', file);
    assert.equal(b.readUInt32BE(16), size, `${file} largura`);
    assert.equal(b.readUInt32BE(20), size, `${file} altura`);
  }
});

test('a página liga o manifesto (com credenciais, por causa da senha) e o ícone do iPhone', async () => {
  const html = await readFile(pub('index.html'), 'utf8');
  assert.match(html, /<link rel="manifest" href="\/manifest\.webmanifest" crossorigin="use-credentials">/);
  assert.match(html, /rel="apple-touch-icon"/);
});

test('service worker não guarda a API e só trata GET', async () => {
  const sw = await readFile(pub('sw.js'), 'utf8');
  assert.match(sw, /\/api\//);
  assert.match(sw, /req\.method !== 'GET'/);
});

test('servidor entrega o manifesto, o service worker e a versão', async () => {
  const app = await startApp({ RENDER_GIT_COMMIT: 'abcdef1234567' });
  try {
    const mf = await fetch(app.base + '/manifest.webmanifest');
    assert.equal(mf.status, 200);
    assert.match(mf.headers.get('content-type'), /application\/manifest\+json/);
    assert.equal((await fetch(app.base + '/sw.js')).status, 200);
    const cfg = await (await fetch(app.base + '/api/config')).json();
    assert.equal(cfg.version, 'abcdef1');
  } finally { await app.stop(); }
});
