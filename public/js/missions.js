// Missão de uma lição: monta os passos e confere a fala. Módulo puro (sem DOM).

export function shuffle(list, rng = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Passos, nessa ordem: 5 cartões, 2 "Qual o significado?", ouvir, falar, diálogo.
// Só choose, listen, speak e dialogue valem nota.
export function buildMission(lesson, rng = Math.random) {
  const { vocab, phrases, dialogue } = lesson;
  const steps = vocab.map(([en, pt], i) => ({
    type: 'learn', en, pt, related: vocab.filter((_, j) => j !== i).slice(0, 3),
  }));

  for (const [en, answer] of shuffle(vocab, rng).slice(0, 2)) {
    const wrong = shuffle(vocab.filter(([, pt]) => pt !== answer).map(([, pt]) => pt), rng).slice(0, 2);
    steps.push({ type: 'choose', en, answer, options: shuffle([answer, ...wrong], rng) });
  }

  steps.push({ type: 'listen', answer: phrases[1].en, pt: phrases[1].pt, options: shuffle(phrases.map((p) => p.en), rng) });
  steps.push({ type: 'speak', en: phrases[0].en, pt: phrases[0].pt });
  steps.push({ type: 'dialogue', they: dialogue.they, answer: dialogue.options[dialogue.answer], options: shuffle(dialogue.options, rng) });
  return steps;
}

export const gradedCount = (steps) => steps.filter((s) => s.type !== 'learn').length;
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
