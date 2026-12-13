// Say Ahh - servidor do protótipo.
// As chaves ficam no arquivo .env (fora do GitHub) e nunca vão para o navegador:
//   GEMINI_API_KEY    -> só escreve texto (as falas da família e as correções do tutor)
//   DEEPGRAM_API_KEY  -> só gera a voz (áudio)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { transcript as buildTranscript, buildClinicPrompt, normalizeClinicTurn, lastFamilySpeaker, canNarrate, retryIfEmpty } from './lib/clinic.js';
import { createPexels, cleanQuery } from './lib/pexels.js';
import { levelOrDefault, buildTutorSystem, tutorSceneLine } from './lib/levels.js';
import { buildHomePrompt } from './lib/home.js';
import { cleanHistory, buildSummaryPrompt, normalizeSummary } from './lib/summary.js';
import { buildLessonPrompt, normalizeLesson } from './lib/lessons.js';
import { randomBytes } from 'node:crypto';
import { buildSuggestPrompt, normalizeSuggestions } from './lib/suggest.js';
import { shiftWavPitch } from './lib/wav.js';
import { createStretcher, int16ToFloat, floatToInt16 } from './lib/stretch.js';
import { rateFor } from './public/js/levels.js';
import { isAuthorized } from './lib/auth.js';
import { callerCast } from './public/clinic.js';
import { appVersion } from './lib/version.js';
import { geminiKeyProblem, isBadGeminiKey, rejectedKeyMessage } from './lib/gemini-client.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
// Senha de acesso opcional: no Render, crie a variável ACCESS_PASSWORD. Sem ela o app fica aberto (uso local).
const ACCESS_PASSWORD = (process.env.ACCESS_PASSWORD || '').trim();
const APP_VERSION = appVersion();
const API_KEY = process.env.GEMINI_API_KEY;
const isPlaceholder = (v) => !v || v.startsWith('cole_sua_chave');

if (isPlaceholder(API_KEY)) {
  console.error('Falta a chave. Crie o arquivo .env com GEMINI_API_KEY=... (veja .env.example).');
  process.exit(1);
}

const keyProblem = geminiKeyProblem(API_KEY);
if (keyProblem) console.error(`Atenção: ${keyProblem}`);

const DG_KEY = process.env.DEEPGRAM_API_KEY;
const DG_URL = process.env.DEEPGRAM_URL || 'https://api.deepgram.com'; // trocável só para testes
const DG_ON = !isPlaceholder(DG_KEY);

// Pexels (fotos da consulta): opcional. Sem a chave tudo funciona, só sem fotos.
const PEXELS_KEY = process.env.PEXELS_API_KEY;
const PEXELS_URL = process.env.PEXELS_URL;   // trocável só para testes
const IMAGE_DIR = process.env.IMAGE_CACHE_DIR || join(__dirname, 'cache', 'images');
const pexels = createPexels({
  key: isPlaceholder(PEXELS_KEY) ? '' : PEXELS_KEY,
  baseUrl: PEXELS_URL || undefined,
  imageHost: PEXELS_URL ? new URL(PEXELS_URL).hostname : undefined,   // nos testes a "imagem" vem do servidor falso
  cacheDir: IMAGE_DIR,
});
const NUDGE_SECONDS = Number(process.env.NUDGE_SECONDS) > 0 ? Number(process.env.NUDGE_SECONDS) : 25;

const ai = new GoogleGenAI({ apiKey: API_KEY });

// Modelos de texto que o usuário pode escolher nas configurações. Só estes são aceitos.
const TEXT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];
// Padrão pela velocidade: o modelo leve responde em ~1,5 s (o 3.8-flash leva vários segundos).
const DEFAULT_TEXT_MODEL = 'gemini-3.5-flash-lite';

// Personagens.
//  voice: modelo de voz do Deepgram (Aura-2). O sotaque vem da própria voz.
//  pitch: quanto subir o tom da voz (1 = normal). O Deepgram não tem voz de criança; o servidor sobe o tom do
//         áudio (lib/wav.js) e o navegador mantém o ritmo. Alex (15 anos) usa 1.1 (voz de adolescente, ainda um pouco grave); a Lily ficou com a voz natural (1).
const CHARACTERS = {
  emma: { name: 'Emma', role: 'mãe', accent: 'americano', tag: 'EUA', voice: 'aura-2-thalia-en', pitch: 1, age: 42, job: 'Professora', likes: 'Organiza tudo e pergunta como foi o dia de cada um.', personality: 'Emma, 42, a school teacher. Warm, organized mom, asks about everyone\'s day.' },
  mark: { name: 'Mark', role: 'pai', accent: 'britânico', tag: 'UK', voice: 'aura-2-draco-en', pitch: 1, age: 45, job: 'Engenheiro', likes: 'Calmo, dá conselhos e faz piadas sobre o trabalho.', personality: 'Mark, 45, an engineer. Calm, friendly dad, likes to give advice and jokes about work.' },
  alex: { name: 'Alex', role: 'filho', accent: 'australiano', tag: 'AU', voice: 'aura-2-hyperion-en', pitch: 1.1, age: 15, job: 'Estudante', likes: 'Adora videogames e é brincalhão.', personality: 'Alex, 15, a high-school student. Playful teenage son, casual and funny, likes video games.' },
  lily: { name: 'Lily', role: 'filha', accent: 'americano', tag: 'EUA', voice: 'aura-2-iris-en', pitch: 1, age: 10, job: 'Estudante', likes: 'Curiosa, ama desenhar e adora animais.', personality: 'Lily, 10, a fourth-grade student. Cheerful, curious daughter, loves drawing and animals.' },
};
// Voz do tutor (só áudio: ele não entra na conversa da família).
const TUTOR_VOICE = { voice: 'aura-2-asteria-en', pitch: 1 };
// Voz do narrador da consulta ("* Lily opens her mouth *"): diferente de todos os personagens e do tutor.
const NARRATOR_VOICE = { voice: 'aura-2-orion-en', pitch: 1 };

const ROLE_LABEL = { 'mãe': 'Mãe', pai: 'Pai', filho: 'Filho', filha: 'Filha' };

// Composições de família: pais primeiro, filhos depois.
const FAMILIES = [
  ['mae-pai-filho', ['emma', 'mark', 'alex']],
  ['mae-pai-filho-filha', ['emma', 'mark', 'alex', 'lily']],
  ['mae-filho-filha', ['emma', 'alex', 'lily']],
  ['pai-filha', ['mark', 'lily']],
  ['pai-filho', ['mark', 'alex']],
  ['mae-filho', ['emma', 'alex']],
];

// PRESETS: famílias (várias pessoas) e conversas individuais ("solo-emma", etc.).
const PRESETS = {};
for (const [id, members] of FAMILIES) {
  PRESETS[id] = { id, kind: 'family', label: members.map((m) => ROLE_LABEL[CHARACTERS[m].role]).join(' + '), members };
}
for (const id of Object.keys(CHARACTERS)) {
  PRESETS[`solo-${id}`] = { id: `solo-${id}`, kind: 'person', label: CHARACTERS[id].name, members: [id] };
}

const transcript = (history) => buildTranscript(history, CHARACTERS);

// ---------- Gemini: texto ----------
const LOW_THINKING = { thinkingLevel: ThinkingLevel.LOW }; // os modelos Gemini 3 "pensam" no máximo por padrão: lento demais

// Diretor: escolhe quem fala a seguir e escreve a fala.
async function pickNextLine(familyIds, history, model, level) {
  const lastSpeaker = history.length ? history[history.length - 1].speaker : null;
  const { system, contents } = buildHomePrompt({ familyIds, characters: CHARACTERS, history, level });

  const response = await ai.models.generateContent({
    model,
    contents,
    config: { systemInstruction: system, responseMimeType: 'application/json', thinkingConfig: LOW_THINKING },
  });

  const data = JSON.parse(response.text);
  let speaker = familyIds.includes(data.speaker) ? data.speaker : familyIds[0];
  if (speaker === lastSpeaker && familyIds.length > 1) {
    speaker = familyIds.find((id) => id !== lastSpeaker);
  }
  return { speaker, line: String(data.line).trim() };
}

// Diretor do cenário "consulta": a família responde à Dra.; devolve também narração, busca de foto e fim de rodada.
const cleanMode = (m) => (m === 'phone' || m === 'text' ? m : 'visit');

async function pickClinicLine(members, history, { topic, nudge, withImages, shownImages, level, mode = 'visit' }, model) {
  const lastSpeaker = lastFamilySpeaker(history, members);
  const allowNarration = mode === 'visit' && canNarrate(history, members);   // a narração é rara (e só na visita): regra no código, não só no prompt
  const { system, contents } = buildClinicPrompt({
    members, characters: CHARACTERS, history, topic, nudge, withImages, allowNarration, shownImages, level, mode,
  });
  return retryIfEmpty(async () => {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: { systemInstruction: system, responseMimeType: 'application/json', thinkingConfig: LOW_THINKING },
    });
    let raw;
    try { raw = JSON.parse(response.text); } catch { raw = null; }
    return normalizeClinicTurn(raw, { members, lastSpeaker, withImages, nudge, allowNarration, shownImages });
  });
}

// Tutor: corrige UMA mensagem da Dra. Patrícia (gramática e vocabulário). O texto do prompt está em lib/levels.js.
// Ele NÃO julga pronúncia: um teste mostrou que a IA escutando o áudio inventa dicas. O sinal de
// pronúncia que o app mostra vem do Deepgram (confiança por palavra), não do tutor.
async function tutorReview({ text, spoken, unclear, familyLine, level, scene }, model) {
  const lines = [
    ...(scene ? [scene] : []),
    `Her message: "${text}"`,
    `How she gave it: ${spoken ? 'spoken (text from speech recognition)' : 'typed'}`,
  ];
  if (spoken && unclear.length) lines.push(`Unsure words: ${unclear.join(', ')}`);
  if (familyLine) lines.push(`The family had just said: "${familyLine}"`);

  const response = await ai.models.generateContent({
    model,
    contents: lines.join('\n'),
    config: { systemInstruction: buildTutorSystem(level), responseMimeType: 'application/json', thinkingConfig: LOW_THINKING },
  });
  const d = JSON.parse(response.text);
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const corrected = str(d.corrected);
  const tip = str(d.tip);
  // "ok" só quando não há nada a mostrar: a tela usa isso para decidir se exibe o cartão do tutor.
  return { ok: !corrected && !tip, corrected, tip };
}

// ---------- Deepgram: voz ----------
class VoiceError extends Error {
  constructor(status, detail) {
    super(`Deepgram HTTP ${status}: ${detail}`);
    this.status = status;
  }
}

// Devolve o áudio (WAV 24 kHz, mono) em base64.
// mip_opt_out=true: pede ao Deepgram para NÃO usar os textos enviados para treinar os modelos deles.
async function speakDeepgram(text, voice, pitch = 1) {
  const params = new URLSearchParams({ model: voice, encoding: 'linear16', container: 'wav', sample_rate: '24000', mip_opt_out: 'true' });
  const res = await fetch(`${DG_URL}/v1/speak?${params}`, {
    method: 'POST',
    headers: { Authorization: `Token ${DG_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new VoiceError(res.status, (await res.text()).slice(0, 200));
  return shiftWavPitch(Buffer.from(await res.arrayBuffer()), pitch).toString('base64');
}

// Transcreve o áudio da usuária (Nova-3). Devolve o texto e as palavras em que o Deepgram teve dúvida.
// A confiança por palavra é um sinal MEDIDO de que a palavra soou pouco clara. Não é uma nota de pronúncia:
// ruído ou sotaque também baixam a confiança.
const CONF_LOW = 0.8;   // abaixo disto a palavra é marcada como "pouco clara"
async function transcribeDeepgram(audio, contentType) {
  const params = new URLSearchParams({ model: 'nova-3', language: 'en', smart_format: 'true', mip_opt_out: 'true' });
  const res = await fetch(`${DG_URL}/v1/listen?${params}`, {
    method: 'POST',
    headers: { Authorization: `Token ${DG_KEY}`, 'Content-Type': contentType },
    body: audio,
  });
  if (!res.ok) throw new VoiceError(res.status, (await res.text()).slice(0, 200));
  const data = await res.json();
  const alt = data.results?.channels?.[0]?.alternatives?.[0] || {};
  const unclear = (alt.words || [])
    .filter((w) => w.confidence < CONF_LOW && String(w.word).length >= 3)
    .sort((a, b) => a.confidence - b.confidence)
    .slice(0, 3)
    .map((w) => ({ word: String(w.word).toLowerCase(), confidence: Math.round(w.confidence * 100) / 100 }));
  return { text: String(alt.transcript || '').trim(), unclear };
}

// ---------- erros de uso (cota) e novas tentativas ----------
const errText = (err) => String(err?.message || err);
const isQuota = (err) => !(err instanceof VoiceError) && /429|RESOURCE_EXHAUSTED|quota/i.test(errText(err));
const isDailyQuota = (err) => /per day|PerDay/i.test(errText(err));

// Tenta de novo quando o serviço está sobrecarregado (503) ou com limite por minuto (429).
// Limite do DIA (Gemini) não adianta repetir: passa direto.
async function withRetry(fn, attempts = 4) {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (err) {
      const msg = errText(err);
      const busy = err instanceof VoiceError
        ? [429, 502, 503].includes(err.status)
        : msg.includes('503') || msg.includes('UNAVAILABLE') || (isQuota(err) && !isDailyQuota(err));
      if (!busy || i >= attempts) throw err;
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
}

// Se o modelo escolhido esgotou a cota, usa o próximo da lista.
async function withModelFallback(chosen, all, fn) {
  const order = [chosen, ...all.filter((m) => m !== chosen)];
  let lastErr;
  for (const model of order) {
    try {
      return await withRetry(() => fn(model));
    } catch (err) {
      lastErr = err;
      if (!isQuota(err)) throw err;
      console.warn(`Cota esgotada em ${model}; tentando o próximo modelo.`);
    }
  }
  throw lastErr;
}

function pickModel(requested, allowed, fallback) {
  return allowed.includes(requested) ? requested : fallback;
}

const MAX_BODY = 8 * 1024 * 1024; // 8 MB (o áudio do microfone vai aqui)
async function readRaw(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error('Corpo grande demais'), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function readBody(req) {
  return JSON.parse((await readRaw(req)).toString('utf8') || '{}');
}

// ---------- rotas ----------
// POST /api/line: devolve só a próxima fala (texto), para o áudio começar rápido.
async function handleLine(req, res) {
  const { family = 'mae-pai-filho', history = [], textModel, scenario, topic, nudge, shownImages, level, mode: rawMode } = await readBody(req);
  const mode = cleanMode(rawMode);
  const lvl = levelOrDefault(level);
  const preset = PRESETS[family];
  if (!preset) return sendJson(res, 400, { error: 'Composição desconhecida.' });

  const chosen = pickModel(textModel, TEXT_MODELS, DEFAULT_TEXT_MODEL);

  if (scenario === 'clinic') {
    if (preset.kind !== 'family') return sendJson(res, 400, { error: 'A consulta só existe para famílias.' });
    // Buscas de foto que a tela já mostrou (só as últimas, limpas): a IA não repete o assunto.
    const shown = (Array.isArray(shownImages) ? shownImages : []).slice(-6).map(cleanQuery).filter(Boolean);
    const opts = { topic: String(topic || '').slice(0, 200), nudge: nudge === true, withImages: pexels.enabled && mode === 'visit', shownImages: shown, level: lvl, mode };
    const cast = callerCast(preset.members, mode);
    const turn = await withModelFallback(chosen, TEXT_MODELS, (m) => pickClinicLine(cast, history, opts, m));
    return sendJson(res, 200, { ...turn, name: CHARACTERS[turn.speaker].name });
  }

  const { speaker, line } = await withModelFallback(chosen, TEXT_MODELS, (m) => pickNextLine(preset.members, history, m, lvl));
  sendJson(res, 200, { speaker, name: CHARACTERS[speaker].name, line });
}

// POST /api/speak-stream: a mesma fala, mas o áudio (PCM 16 bits, 24 kHz) sai em pedaços assim que o Deepgram começa a mandar.
// O ritmo do nível é feito aqui (alongando sem mudar o tom); o navegador toca com X-Playback-Rate = tom do personagem.
async function handleSpeakStream(req, res) {
  const { speaker, text, level } = await readBody(req);
  const who = speaker === 'tutor' ? TUTOR_VOICE : speaker === 'narrator' ? NARRATOR_VOICE : CHARACTERS[speaker];
  if (!who) return sendJson(res, 400, { error: 'Personagem desconhecido.' });
  const clean = String(text || '').trim().slice(0, 1000);
  if (!clean) return sendJson(res, 400, { error: 'Texto vazio.' });
  if (!DG_ON) return sendJson(res, 503, { error: 'Falta a chave da voz. Coloque DEEPGRAM_API_KEY no arquivo .env e reinicie.' });
  const params = new URLSearchParams({ model: who.voice, encoding: 'linear16', container: 'none', sample_rate: '24000', mip_opt_out: 'true' });
  const upstream = await withRetry(async () => {
    const r = await fetch(`${DG_URL}/v1/speak?${params}`, { method: 'POST', headers: { Authorization: `Token ${DG_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: clean }) });
    if (!r.ok) throw new VoiceError(r.status, (await r.text()).slice(0, 200));
    return r;
  });
  const pitch = who.pitch || 1;
  const alpha = 1 / rateFor(levelOrDefault(level), pitch);   // >1 = mais devagar
  const stretcher = Math.abs(alpha - 1) < 0.005 ? null : createStretcher(alpha);
  res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Sample-Rate': '24000', 'X-Playback-Rate': String(pitch) });
  const reader = upstream.body.getReader();
  req.on('close', () => { reader.cancel().catch(() => {}); });
  let carry = Buffer.alloc(0);
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      let buf = carry.length ? Buffer.concat([carry, Buffer.from(value)]) : Buffer.from(value);
      if (buf.length % 2) { carry = buf.subarray(buf.length - 1); buf = buf.subarray(0, buf.length - 1); } else carry = Buffer.alloc(0);
      if (!buf.length) continue;
      const out = stretcher ? floatToInt16(stretcher.push(int16ToFloat(buf))) : buf;
      if (out.length && !res.write(out)) await new Promise((ok) => res.once('drain', ok));
    }
    if (stretcher) { const tail = floatToInt16(stretcher.flush()); if (tail.length) res.write(tail); }
    res.end();
  } catch { res.destroy(); }
}

// POST /api/speak: gera o áudio de uma fala com a voz do personagem (ou do tutor).
async function handleSpeak(req, res) {
  const { speaker, text } = await readBody(req);
  const who = speaker === 'tutor' ? TUTOR_VOICE : speaker === 'narrator' ? NARRATOR_VOICE : CHARACTERS[speaker];
  if (!who) return sendJson(res, 400, { error: 'Personagem desconhecido.' });
  const clean = String(text || '').trim().slice(0, 1000);
  if (!clean) return sendJson(res, 400, { error: 'Texto vazio.' });
  if (!DG_ON) {
    return sendJson(res, 503, { error: 'Falta a chave da voz. Coloque DEEPGRAM_API_KEY no arquivo .env e reinicie.' });
  }
  const audio = await withRetry(() => speakDeepgram(clean, who.voice, who.pitch));
  sendJson(res, 200, { audio });
}

// POST /api/transcribe: o corpo é o áudio gravado no navegador (webm, mp4, wav...). Devolve o texto.
async function handleTranscribe(req, res) {
  if (!DG_ON) return sendJson(res, 503, { error: 'Falta a chave do Deepgram. Coloque DEEPGRAM_API_KEY no arquivo .env e reinicie.' });
  const audio = await readRaw(req);
  if (audio.length < 800) return sendJson(res, 200, { text: '', unclear: [] });   // gravação vazia
  const type = String(req.headers['content-type'] || '');
  const contentType = /^(audio|video)\//.test(type) ? type : 'audio/webm';
  sendJson(res, 200, await withRetry(() => transcribeDeepgram(audio, contentType)));
}

// POST /api/tutor: corrige a mensagem da usuária (gramática e vocabulário).
async function handleTutor(req, res) {
  const { text, spoken, unclear, familyLine, textModel, level, scenario, members, mode } = await readBody(req);
  const names = (Array.isArray(members) ? members : []).map((id) => CHARACTERS[id]?.name).filter(Boolean);
  const clean = String(text || '').trim().slice(0, 500);
  if (!clean) return sendJson(res, 400, { error: 'Texto vazio.' });
  const chosen = pickModel(textModel, TEXT_MODELS, DEFAULT_TEXT_MODEL);
  const feedback = await withModelFallback(chosen, TEXT_MODELS, (m) => tutorReview({
    text: clean,
    spoken: Boolean(spoken),
    unclear: Array.isArray(unclear) ? unclear.slice(0, 3).map((w) => String(w).slice(0, 30)) : [],
    familyLine: String(familyLine || '').slice(0, 300),
    level: levelOrDefault(level),
    scene: tutorSceneLine(scenario, names, cleanMode(mode)),
  }, m));
  sendJson(res, 200, feedback);
}


// Pede um JSON ao Gemini (o mesmo jeito dos outros diretores) e devolve o objeto, ou null se vier lixo.
async function askJson(model, { system, contents }) {
  const response = await ai.models.generateContent({
    model,
    contents,
    config: { systemInstruction: system, responseMimeType: 'application/json', thinkingConfig: LOW_THINKING },
  });
  try { return JSON.parse(response.text); } catch { return null; }
}

// POST /api/suggest: o tutor sugere 2 ou 3 frases que a Dra. pode dizer agora.
async function handleSuggest(req, res) {
  const { history, scenario, topic, level, textModel, members, mode } = await readBody(req);
  const messages = cleanHistory(history, Object.keys(CHARACTERS));
  const family = Array.isArray(members) ? members.filter((m) => m in CHARACTERS) : [];
  const chosen = pickModel(textModel, TEXT_MODELS, DEFAULT_TEXT_MODEL);
  const prompt = buildSuggestPrompt({
    history: messages, characters: CHARACTERS, members: family, scenario: scenario === 'clinic' ? 'clinic' : 'home',
    topic: String(topic || ''), level: levelOrDefault(level), mode: cleanMode(mode),
  });
  const suggestions = await withModelFallback(chosen, TEXT_MODELS, async (m) => normalizeSuggestions(await askJson(m, prompt)));
  sendJson(res, 200, { suggestions });
}

// POST /api/summary: 3 ou 4 expressões novas da conversa que acabou. As correções do tutor a tela já tem.
async function handleSummary(req, res) {
  const { history, level, scenario, textModel } = await readBody(req);
  const messages = cleanHistory(history, Object.keys(CHARACTERS));
  if (!messages.some((m) => m.speaker === 'user')) return sendJson(res, 400, { error: 'Sem mensagem da usuária para resumir.' });
  const chosen = pickModel(textModel, TEXT_MODELS, DEFAULT_TEXT_MODEL);
  const prompt = buildSummaryPrompt({
    history: messages, characters: CHARACTERS, level: levelOrDefault(level), userLabel: scenario === 'clinic' ? 'Doctor' : 'Guest',
  });
  const result = await withModelFallback(chosen, TEXT_MODELS, async (m) => normalizeSummary(await askJson(m, prompt)));
  sendJson(res, 200, result);
}

// POST /api/lesson: cria uma lição sobre um tema. Se a IA errar o formato, devolve erro e nada é salvo.
async function handleLesson(req, res) {
  const { topic, level, textModel } = await readBody(req);
  const clean = String(topic || '').trim().slice(0, 120);
  if (clean.length < 3) return sendJson(res, 400, { error: 'Escreva um tema com pelo menos 3 letras.' });
  const lvl = levelOrDefault(level);
  const chosen = pickModel(textModel, TEXT_MODELS, DEFAULT_TEXT_MODEL);
  const prompt = buildLessonPrompt({ topic: clean, level: lvl });
  const lesson = await withModelFallback(chosen, TEXT_MODELS, async (m) =>
    normalizeLesson(await askJson(m, prompt), { level: lvl, seed: randomBytes(4).toString('hex') }));
  sendJson(res, 200, { lesson });
}

// GET /api/image?q=...: acha uma foto para a busca (já guardada no cache). Falha = {image: null}, nunca erro.
async function handleImage(req, res) {
  const q = cleanQuery(new URL(req.url, 'http://localhost').searchParams.get('q'));
  if (!q) return sendJson(res, 400, { error: 'Busca vazia.' });
  const photo = await pexels.findPhoto(q);
  sendJson(res, 200, {
    image: photo
      ? { url: `/img/${photo.id}.jpg`, alt: photo.alt, photographer: photo.photographer, photographerUrl: photo.photographerUrl, pageUrl: photo.pageUrl }
      : null,
  });
}

// GET /img/<id>.jpg: só arquivos numéricos da pasta de cache.
async function handleImageFile(req, res) {
  const m = /^\/img\/(\d+)\.jpg$/.exec(req.url.split('?')[0]);
  let data = null;
  if (m) { try { data = await readFile(join(IMAGE_DIR, `${m[1]}.jpg`)); } catch { data = null; } }
  if (!data) return res.writeHead(404).end('Não encontrado');
  res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' });
  res.end(data);
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

// Mensagem em português para o erro que chegou ao fim (aparece no chat).
function friendlyError(err) {
  if (err instanceof VoiceError) {
    if (err.status === 401 || err.status === 403) return [502, 'O Deepgram recusou a chave. Confira DEEPGRAM_API_KEY no arquivo .env.'];
    if (err.status === 402) return [402, 'O crédito do Deepgram acabou. Veja o saldo no painel do Deepgram.'];
    if (err.status === 429) return [429, 'O Deepgram está com muitos pedidos ao mesmo tempo. Tente de novo em instantes.'];
    return [502, 'Não consegui usar o Deepgram (voz ou microfone). Veja o terminal.'];
  }
  if (err?.status === 413) return [413, 'O áudio ficou grande demais.'];
  if (!(err instanceof VoiceError) && isBadGeminiKey(err)) return [502, geminiKeyProblem(API_KEY) || rejectedKeyMessage()];
  if (isQuota(err)) return [429, 'O limite de uso do Gemini (plano gratuito) acabou por hoje. Tente mais tarde ou ative o faturamento na conta.'];
  return [500, 'Erro ao falar com o Gemini. Veja o terminal.'];
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
};

const server = http.createServer(async (req, res) => {
  try {
    if (!isAuthorized(req.headers.authorization, ACCESS_PASSWORD)) {
      res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Say Ahh", charset="UTF-8"', 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Digite a senha de acesso do Say Ahh.');
    }
    if (req.method === 'POST' && req.url === '/api/line') return await handleLine(req, res);
    if (req.method === 'POST' && req.url === '/api/speak') return await handleSpeak(req, res);
    if (req.method === 'POST' && req.url === '/api/speak-stream') return await handleSpeakStream(req, res);
    if (req.method === 'POST' && req.url === '/api/transcribe') return await handleTranscribe(req, res);
    if (req.method === 'POST' && req.url === '/api/tutor') return await handleTutor(req, res);
    if (req.method === 'POST' && req.url === '/api/suggest') return await handleSuggest(req, res);
    if (req.method === 'POST' && req.url === '/api/summary') return await handleSummary(req, res);
    if (req.method === 'POST' && req.url === '/api/lesson') return await handleLesson(req, res);
    if (req.method === 'GET' && req.url.split('?')[0] === '/api/image') return await handleImage(req, res);
    if (req.method === 'GET' && req.url.startsWith('/img/')) return await handleImageFile(req, res);
    if (req.method === 'GET' && req.url === '/api/config') {
      const publicChars = Object.fromEntries(
        Object.entries(CHARACTERS).map(([id, c]) => [id, { name: c.name, role: c.role, accent: c.accent, tag: c.tag, pitch: c.pitch, age: c.age, job: c.job, likes: c.likes }]),
      );
      const all = Object.values(PRESETS);
      return sendJson(res, 200, {
        characters: publicChars,
        tutorPitch: TUTOR_VOICE.pitch,
        narratorPitch: NARRATOR_VOICE.pitch,
        families: all.filter((p) => p.kind === 'family'),
        people: all.filter((p) => p.kind === 'person'),
        textModels: TEXT_MODELS,
        version: APP_VERSION,
        voiceReady: DG_ON,
        imagesReady: pexels.enabled,
        nudgeSeconds: NUDGE_SECONDS,
        defaults: { textModel: DEFAULT_TEXT_MODEL },
      });
    }
    if (req.method === 'GET') {
      const path = req.url === '/' ? '/index.html' : req.url.split('?')[0];
      const publicDir = join(__dirname, 'public');
      const file = join(publicDir, path);
      if (!file.startsWith(publicDir)) return res.writeHead(403).end('Proibido');
      let data;
      try {
        data = await readFile(file);
      } catch (err) {
        if (err.code === 'ENOENT') return res.writeHead(404).end('Não encontrado');
        throw err;
      }
      // no-cache: o navegador sempre confere se o arquivo mudou (sem isso ele guardava o CSS e os ícones antigos).
      res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      return res.end(data);
    }
    res.writeHead(404).end('Não encontrado');
  } catch (err) {
    console.error(isBadGeminiKey(err) && !(err instanceof VoiceError) ? rejectedKeyMessage() : errText(err).slice(0, 400));
    const [status, message] = friendlyError(err);
    sendJson(res, status, { error: message });
  }
});

server.listen(PORT, () => {
  console.log(`Say Ahh rodando em http://localhost:${PORT}`);
  if (ACCESS_PASSWORD) console.log('Senha de acesso: ligada (ACCESS_PASSWORD).');
  console.log(DG_ON
    ? 'Voz: Deepgram.'
    : 'Voz desligada: coloque DEEPGRAM_API_KEY no .env (veja .env.example). O texto e o tutor já funcionam.');
});
