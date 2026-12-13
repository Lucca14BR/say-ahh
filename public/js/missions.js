// Missão de uma lição: monta os passos e confere a fala. Módulo puro (sem DOM).

export function shuffle(list, rng = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

import { upgradeLesson } from './lesson-schema.js';
import { photoQuery } from './photos.js';

// Passos sem resposta para acertar: não entram na nota.
export const MISSION_TIP_TYPES = ['learn', 'tip', 'phrases'];

const core = (t) => t.toLowerCase().replace(/[^a-z0-9']/g, '');
const lettersOnly = (t) => /^[A-Za-z]+$/.test(t);

// Parte a frase em palavras e troca uma delas por "____" (a pontuação colada fica).
function blankOut(phrase, vocab, rng) {
  const tokens = phrase.en.split(/\s+/);
  const cand = tokens.map((t, i) => ({ t, i, m: t.match(/^([^A-Za-z']*)([A-Za-z]+)([^A-Za-z']*)$/) }))
    .filter((c) => c.i > 0 && c.m && c.m[2].length >= 3);
  if (!cand.length) return null;
  const long = cand.filter((c) => c.m[2].length >= 4);
  const pick = shuffle(long.length ? long : cand, rng)[0];
  const answer = pick.m[2];
  const blanked = tokens.map((t, i) => (i === pick.i ? pick.m[1] + '____' + pick.m[3] : t)).join(' ');
  const pool = new Set();
  for (const t of vocab.map((v) => v.en)) if (lettersOnly(t)) pool.add(t.toLowerCase());
  for (const t of phrase.others.flatMap((p) => p.split(/\s+/))) { const c = core(t); if (lettersOnly(c) && c.length >= 3) pool.add(c); }
  pool.delete(answer.toLowerCase());
  let wrong = shuffle([...pool], rng).slice(0, 2);
  for (const filler of ['please', 'today', 'doctor']) if (wrong.length < 2 && filler !== answer.toLowerCase() && !wrong.includes(filler)) wrong.push(filler);
  return { en: blanked, answer, options: shuffle([answer, ...wrong], rng) };
}

// Embaralha as palavras da frase; nunca devolve a ordem certa.
function scramble(tokens, rng) {
  for (let i = 0; i < 12; i++) {
    const w = shuffle(tokens, rng);
    if (w.join(' ') !== tokens.join(' ')) return w;
  }
  return [...tokens.slice(1), tokens[0]];
}

// Passos: 4 cartões e o teste deles, mais 4 cartões e o teste, a dica, as frases (montar, completar, ouvir, falar)
// e os diálogos. Cartões, dica e frases não valem nota.
export function buildMission(rawLesson, rng = Math.random) {
  const lesson = upgradeLesson(rawLesson);
  const { vocab } = lesson;
  const phrases = lesson.phrases || [];
  const dialogues = lesson.dialogues || [];
  const half = Math.ceil(vocab.length / 2);
  const blocks = [vocab.slice(0, half), vocab.slice(half)];
  const ph = (i) => phrases[i % phrases.length];
  const used = new Set();

  const learn = (v) => ({ type: 'learn', en: v.en, pt: v.pt, emoji: v.emoji, example: v.example, pic: v.pic === true, photoQ: photoQuery(lesson, v) });
  const picture = (v) => {
    const others = shuffle(vocab.filter((o) => o.emoji !== v.emoji).map((o) => o.emoji), rng);
    const unique = [...new Set(others)].slice(0, 3);
    return { type: 'picture', en: v.en, answer: v.emoji, options: shuffle([v.emoji, ...unique], rng) };
  };
  const choose = (v) => {
    const wrong = shuffle(vocab.filter((o) => o.pt !== v.pt).map((o) => o.pt), rng).slice(0, 2);
    return { type: 'choose', en: v.en, emoji: v.emoji, photoQ: photoQuery(lesson, v), answer: v.pt, options: shuffle([v.pt, ...wrong], rng) };
  };

  const steps = [];
  blocks.forEach((block, bi) => {
    steps.push(...block.map(learn));
    const pics = shuffle(vocab.filter((v) => v.pic === true && !used.has(v.en) && (bi === 1 || block.includes(v))), rng).slice(0, 2);
    if (vocab.length >= 4) for (const v of pics) { used.add(v.en); steps.push(picture(v)); }
    const c = shuffle(block, rng)[0];
    if (c && vocab.length >= 3) steps.push(choose(c));
    if (bi === 1) {
      const w = shuffle(vocab, rng)[0];
      if (vocab.length >= 3) steps.push({ type: 'listenWord', answer: w.en, options: shuffle([w.en, ...shuffle(vocab.filter((o) => o.en !== w.en).map((o) => o.en), rng).slice(0, 2)], rng) });
      if (vocab.length >= 4) steps.push({ type: 'match', pairs: shuffle(vocab, rng).slice(0, 4).map((v) => [v.en, v.pt]) });
    }
  });

  if (lesson.tip) steps.push({ type: 'tip', text: lesson.tip });
  if (phrases.length) {
    steps.push({ type: 'phrases', list: phrases.map((p) => ({ en: p.en, pt: p.pt })) });
    const seen = new Set();
    for (const i of [1, 4]) {
      const p = ph(i);
      if (seen.has(p.en)) continue;
      seen.add(p.en);
      const words = p.en.split(/\s+/);
      steps.push({ type: 'order', pt: p.pt, answer: p.en, words: scramble(words, rng) });
    }
    const fillPhrase = ph(2);
    const fill = blankOut({ ...fillPhrase, others: phrases.filter((p) => p !== fillPhrase).map((p) => p.en) }, vocab, rng);
    if (fill) steps.push({ type: 'fill', en: fill.en, pt: fillPhrase.pt, answer: fill.answer, options: fill.options });
    const heard = ph(3);
    const listenWrong = shuffle(phrases.filter((p) => p.en !== heard.en).map((p) => p.en), rng).slice(0, 2);
    steps.push({ type: 'listen', answer: heard.en, pt: heard.pt, options: shuffle([heard.en, ...listenWrong], rng) });
    steps.push({ type: 'speak', en: ph(0).en, pt: ph(0).pt });
  }
  for (const d of dialogues) {
    steps.push({ type: 'dialogue', they: d.they, theyPt: d.theyPt || '', answer: d.options[d.answer], options: shuffle(d.options, rng) });
  }
  return steps;
}

// A frase montada confere com a certa: maiúsculas e pontuação não importam, a ordem sim.
export function orderMatches(step, picked) {
  const want = step.answer.split(/\s+/).map(core);
  const got = picked.map(core);
  return want.length === got.length && want.every((w, i) => w === got[i]);
}

// Um passo errado volta uma vez no fim da missão, para treinar; não conta na nota.
export const retryStep = (step) => (step.retry ? null : { ...step, retry: true });

export const gradedCount = (steps) => steps.filter((s) => !s.retry && !MISSION_TIP_TYPES.includes(s.type)).length;
export const percentOf = (correct, graded) => (graded ? Math.round((correct / graded) * 100) : 100);

// "I'll" e "I will" valem o mesmo: a fala reconhecida pode vir de qualquer um dos jeitos.
function words(s) {
  return String(s ?? '')
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\bwon't\b/g, 'will not')
    .replace(/\bcan't\b|\bcannot\b/g, 'can not')
    .replace(/\blet's\b/g, 'let us')
    .replace(/n't\b/g, ' not')
    .replace(/'ll\b/g, ' will')
    .replace(/'re\b/g, ' are')
    .replace(/'ve\b/g, ' have')
    .replace(/'m\b/g, ' am')
    .replace(/'d\b/g, ' would')
    .replace(/[^a-z0-9'\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

// A fala vale se ela disse pelo menos 75% das palavras da frase (sobra de fala não atrapalha).
export function speechMatches(expected, heard, threshold = 0.75) {
  const want = words(expected);
  const said = words(heard);
  if (!want.length || !said.length) return false;
  const pool = new Map();
  for (const w of said) pool.set(w, (pool.get(w) || 0) + 1);
  let hit = 0;
  for (const w of want) {
    if ((pool.get(w) || 0) > 0) { hit++; pool.set(w, pool.get(w) - 1); }
  }
  return hit / want.length >= threshold;
}
