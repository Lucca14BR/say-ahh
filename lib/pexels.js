// Fotos do Pexels: limpeza da busca, busca, download e cache em disco.
// A chave nunca é registrada em log nem entra em mensagens de erro.
import { mkdir, writeFile, readdir, stat, unlink, access } from 'node:fs/promises';
import { join } from 'node:path';

// Deixa só letras minúsculas, números, espaço e hífen; no máximo 60 caracteres.
// Serve para a palavra de busca vinda da IA e para o parâmetro "q" recebido pela rota.
export function cleanQuery(q) {
  if (typeof q !== 'string') return '';
  return q.toLowerCase().replace(/[^a-z0-9 -]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
}

// ---------- relevância: a foto tem que mostrar o assunto pedido ----------
// Palavras que só dão contexto ("dentist", "checkup"): quase toda foto do Pexels que buscamos as tem,
// então não provam que a foto é do assunto pedido.
const CONTEXT_WORDS = new Set([
  'dentist', 'dental', 'checkup', 'check', 'clinic', 'patient', 'doctor', 'office', 'appointment',
  'a', 'an', 'the', 'of', 'with', 'and', 'in', 'on', 'for', 'to', 'up', 'close',
]);

// Plural, gerúndio e "teeth" viram a forma base ("toothbrushes" -> "toothbrush", "brushing" -> "brush").
function baseForm(w) {
  if (w === 'teeth') return 'tooth';
  let r = w.replace(/ies$/, 'y').replace(/(sh|ch|x|z|ss)es$/, '$1').replace(/([^s])s$/, '$1');
  if (r.length > 5) r = r.replace(/ing$/, '');
  return r;
}

const words = (text) => String(text).toLowerCase().replace(/[^a-z0-9 -]/g, ' ').split(/[\s-]+/).filter(Boolean);
const sameWord = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));

// As palavras que dizem O QUE a busca quer mostrar (sem contexto, na forma base).
export function subjectWords(query) {
  return words(query).filter((w) => !CONTEXT_WORDS.has(w)).map(baseForm);
}

// Duas buscas são do mesmo assunto se dividem pelo menos uma palavra de assunto.
export function sameSubject(a, b) {
  const wa = subjectWords(a);
  const wb = subjectWords(b);
  if (!wa.length || !wb.length) return cleanQuery(a) === cleanQuery(b);
  return wa.some((x) => wb.some((y) => sameWord(x, y)));
}

// Escolhe, entre as fotos do Pexels, a que MELHOR combina com a busca, olhando a descrição ("alt").
// Sem nenhuma que mostre o assunto, devolve null: melhor sem foto do que uma foto errada.
export function pickPhoto(photos, query) {
  const valid = (photos || []).filter((p) =>
    p && Number.isInteger(p.id) && typeof p.alt === 'string' && p.alt.trim() && typeof p.src?.large === 'string');
  const subject = subjectWords(query);
  if (!subject.length) return valid[0] ?? null;   // busca só de contexto: qualquer foto de dentista serve

  const need = Math.ceil(subject.length / 2);
  let best = null;
  let bestScore = 0;
  for (const p of valid) {
    const altWords = words(p.alt).map(baseForm);
    const score = subject.filter((s) => altWords.some((w) => sameWord(s, w))).length;
    if (score >= need && score > bestScore) { best = p; bestScore = score; }
  }
  return best;
}

// Links para o Pexels só valem se começarem assim (a tela também confere).
export const isPexelsUrl = (u) => typeof u === 'string' && u.startsWith('https://www.pexels.com/');

// Mantém só os `maxFiles` arquivos mais novos (por data de modificação).
export async function pruneCache(dir, maxFiles) {
  let names;
  try { names = await readdir(dir); } catch { return; }
  const files = [];
  for (const name of names) {
    try { files.push({ name, time: (await stat(join(dir, name))).mtimeMs }); } catch { /* sumiu no meio: ignora */ }
  }
  files.sort((a, b) => b.time - a.time);
  for (const f of files.slice(maxFiles)) {
    try { await unlink(join(dir, f.name)); } catch { /* já apagado */ }
  }
}

const exists = (path) => access(path).then(() => true, () => false);

export function createPexels({
  key, baseUrl = 'https://api.pexels.com', cacheDir, maxFiles = 100,
  imageHost = 'images.pexels.com', ttlMs = 24 * 60 * 60 * 1000, fetchFn = fetch,
}) {
  const enabled = Boolean(key);
  const searches = new Map();   // consulta limpa -> { at, photo }  (guarda também "sem foto")

  // Devolve a foto (já salva no cache) ou null se não há foto utilizável. Lança em erro de rede/HTTP.
  async function lookup(q) {
    const params = new URLSearchParams({ query: q, per_page: '15', orientation: 'landscape' });
    const res = await fetchFn(`${baseUrl}/v1/search?${params}`, { headers: { Authorization: key } });
    if (!res.ok) throw new Error(`Pexels HTTP ${res.status}`);
    const data = await res.json();
    const p = pickPhoto(data.photos, q);
    if (!p) return null;

    let host;
    try { host = new URL(p.src.large).hostname; } catch { return null; }
    if (host !== imageHost) return null;

    const img = await fetchFn(p.src.large);
    if (!img.ok || !/^image\//.test(img.headers.get('content-type') || '')) return null;
    await mkdir(cacheDir, { recursive: true });
    await writeFile(join(cacheDir, `${p.id}.jpg`), Buffer.from(await img.arrayBuffer()));
    await pruneCache(cacheDir, maxFiles);

    return {
      id: p.id,
      alt: p.alt.trim(),
      photographer: String(p.photographer || ''),
      photographerUrl: isPexelsUrl(p.photographer_url) ? p.photographer_url : 'https://www.pexels.com/',
      pageUrl: isPexelsUrl(p.url) ? p.url : 'https://www.pexels.com/',
    };
  }

  // Nunca lança: qualquer problema vira "sem foto" (a conversa não pode depender disto).
  async function findPhoto(query) {
    const q = cleanQuery(query);
    if (!enabled || !q) return null;
    const hit = searches.get(q);
    if (hit && Date.now() - hit.at < ttlMs && (!hit.photo || await exists(join(cacheDir, `${hit.photo.id}.jpg`)))) {
      return hit.photo;
    }
    try {
      const photo = await lookup(q);
      searches.set(q, { at: Date.now(), photo });
      return photo;
    } catch (err) {
      console.warn(`Pexels: foto indisponível (${err.message})`);
      return null;
    }
  }

  return { enabled, findPhoto };
}
