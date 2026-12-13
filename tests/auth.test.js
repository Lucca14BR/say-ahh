import test from 'node:test';
import assert from 'node:assert/strict';
import { isAuthorized } from '../lib/auth.js';
import { startApp } from './helpers.js';

const basic = (user, pass) => 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64');

test('sem senha configurada, qualquer um entra', () => {
  assert.equal(isAuthorized(undefined, ''), true);
  assert.equal(isAuthorized(undefined, undefined), true);
});

test('com senha: aceita a senha certa com qualquer usuário', () => {
  assert.equal(isAuthorized(basic('paty', 'segredo'), 'segredo'), true);
  assert.equal(isAuthorized(basic('', 'segredo'), 'segredo'), true);
});

test('com senha: recusa senha errada, cabeçalho ausente ou torto', () => {
  assert.equal(isAuthorized(basic('paty', 'errada'), 'segredo'), false);
  assert.equal(isAuthorized(undefined, 'segredo'), false);
  assert.equal(isAuthorized('Bearer abc', 'segredo'), false);
  assert.equal(isAuthorized('Basic %%%', 'segredo'), false);
  assert.equal(isAuthorized(basic('paty', 'segredo-mais-longa'), 'segredo'), false);
});

test('a senha pode ter dois pontos', () => {
  assert.equal(isAuthorized(basic('x', 'a:b:c'), 'a:b:c'), true);
});

test('servidor com ACCESS_PASSWORD pede a senha em tudo e libera com ela', async () => {
  const app = await startApp({ ACCESS_PASSWORD: 'segredo' });
  try {
    for (const path of ['/', '/api/config', '/js/chat.js']) {
      const r = await fetch(app.base + path);
      assert.equal(r.status, 401, path);
      assert.match(r.headers.get('www-authenticate'), /^Basic realm=/);
    }
    const bad = await fetch(app.base + '/api/config', { headers: { Authorization: basic('paty', 'errada') } });
    assert.equal(bad.status, 401);
    const ok = await fetch(app.base + '/api/config', { headers: { Authorization: basic('paty', 'segredo') } });
    assert.equal(ok.status, 200);
    const page = await fetch(app.base + '/', { headers: { Authorization: basic('paty', 'segredo') } });
    assert.equal(page.status, 200);
  } finally { await app.stop(); }
});

test('servidor sem ACCESS_PASSWORD continua aberto', async () => {
  const app = await startApp();
  try {
    assert.equal((await fetch(app.base + '/api/config')).status, 200);
  } finally { await app.stop(); }
});
