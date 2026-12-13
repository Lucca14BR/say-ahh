// Ajudantes dos testes de integração: um servidor falso (Deepgram/Pexels) e o app de verdade num processo filho.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// Sobe um servidor http numa porta livre. handler = (req, res) => void.
export function startFake(handler) {
  return new Promise((resolve) => {
    const srv = http.createServer(handler);
    srv.listen(0, '127.0.0.1', () => {
      resolve({
        url: `http://127.0.0.1:${srv.address().port}`,
        stop: () => new Promise((done) => { srv.closeAllConnections?.(); srv.close(done); }),
      });
    });
  });
}

async function freePort() {
  const probe = await startFake(() => {});
  const port = Number(new URL(probe.url).port);
  await probe.stop();
  return port;
}

// Sobe `node server.js` com ambiente próprio: nenhuma chave real do ambiente da pessoa passa para cá.
// Gemini recebe uma chave falsa ("test-key"); nenhum teste automático deve chamar o Gemini.
export async function startApp(env = {}) {
  const port = await freePort();
  const clean = { ...process.env };
  for (const k of Object.keys(clean)) if (/^(GEMINI|DEEPGRAM|PEXELS|NUDGE|IMAGE_CACHE|ACCESS_PASSWORD|RENDER_GIT_COMMIT)/.test(k)) delete clean[k];
  const child = spawn(process.execPath, ['server.js'], {
    cwd: ROOT,
    env: { ...clean, PORT: String(port), GEMINI_API_KEY: 'test-key', ...env },
    stdio: 'ignore',
  });
  const base = `http://127.0.0.1:${port}`;
  const started = Date.now();
  for (;;) {
    try { if ((await fetch(`${base}/api/config`)).status > 0) break; } catch { /* ainda subindo */ }
    if (Date.now() - started > 5000) { child.kill(); throw new Error('o servidor de teste não subiu em 5 s'); }
    await new Promise((r) => setTimeout(r, 100));
  }
  return {
    base,
    stop: () => new Promise((done) => {
      if (child.exitCode !== null) return done();
      child.once('exit', done);
      child.kill();
    }),
  };
}

export const postJson = (url, body) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

// localStorage de mentira para os testes dos módulos de public/js.
export function memStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
    dump: () => ({ ...data }),
  };
}

export const JPEG =Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

// Pexels falso. mode: 'ok' | 'empty' | '429' | 'otherhost' | 'html'
export async function fakePexels(mode = 'ok') {
  const state = { mode, search: 0, download: 0, headers: null, url: null };
  const fake = await startFake((req, res) => {
    if (req.url.startsWith('/v1/search')) {
      state.search++; state.headers = req.headers; state.url = req.url;
      if (state.mode === '429') { res.writeHead(429); return res.end('slow down'); }
      const src = state.mode === 'otherhost' ? fake.url.replace('127.0.0.1', 'localhost') : fake.url;
      const photos = state.mode === 'empty' ? [] : [
        { id: 100, alt: '', photographer: 'Sem Alt', src: { large: `${src}/photo.jpg` } },
        {
          id: 101, alt: 'A toothbrush', photographer: 'Ana', photographer_url: 'https://www.pexels.com/@ana',
          url: 'https://www.pexels.com/photo/101/', src: { large: `${src}/photo.jpg` },
        },
      ];
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ total_results: photos.length, photos }));
    }
    if (req.url === '/photo.jpg') {
      state.download++;
      res.writeHead(200, { 'Content-Type': state.mode === 'html' ? 'text/html' : 'image/jpeg' });
      return res.end(state.mode === 'html' ? Buffer.from('<html>nope</html>') : JPEG);
    }
    res.writeHead(404); res.end();
  });
  return { fake, state };
}

