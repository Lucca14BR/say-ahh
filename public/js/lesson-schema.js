// Formato de uma lição e a checagem dele. Serve para as lições escritas à mão e para as criadas pela IA.
//
// {
//   id, level, area, icon, title, intro,
//   tip,                                   // dica em português (pronúncia, cultura ou gramática)
//   vocab:     [8 × { en, pt, emoji, example: { en, pt }, pic? }],   // pic: o emoji sozinho já diz a palavra
//   phrases:   [5 × { en, pt }],           // 3 a 12 palavras cada
//   dialogues: [2 × { they, theyPt, options: [3], answer: 0..2 }],
// }
export const LEVEL_IDS = ['beginner', 'intermediate', 'advanced'];
export const AREAS = ['consultorio', 'diaadia'];
// Ícones que existem em public/icons.svg para as lições.
export const LESSON_ICONS = ['smile', 'stethoscope', 'heart-pulse', 'message-circle', 'utensils', 'clipboard-list', 'shield-check', 'baby', 'plane', 'messages-square', 'receipt', 'lightbulb', 'sparkles'];

export const VOCAB_COUNT = 8;
export const PHRASE_COUNT = 5;
export const DIALOGUE_COUNT = 2;
export const MIN_PIC_WORDS = 3;     // palavras que podem virar "qual é a imagem?"
const MAX_SIZE_RATIO = 3;           // respostas de um mesmo diálogo não podem variar mais que isto em tamanho
const MIN_PHRASE_WORDS = 3;
const MAX_PHRASE_WORDS = 12;
const MAX_TIP_CHARS = 260;

const text = (v) => typeof v === 'string' && v.trim().length > 0;
const wordCount = (s) => s.trim().split(/\s+/).length;
const sizeRatio = (list) => { const n = list.map(wordCount); return Math.max(...n) / Math.min(...n); };
const dupes = (list) => new Set(list.map((s) => s.trim().toLowerCase())).size !== list.length;
const bare = (s) => s.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();

// Um emoji só (um "caractere" visível) e que seja de fato um desenho, não letra ou número.
const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
export function isSingleEmoji(s) {
  if (!text(s)) return false;
  const t = s.trim();
  if (!/\p{Extended_Pictographic}/u.test(t)) return false;
  return segmenter ? [...segmenter.segment(t)].length === 1 : true;
}

// Devolve a lista de problemas (vazia = lição válida).
export function validateLesson(l) {
  if (!l || typeof l !== 'object') return ['lição inválida'];
  const errs = [];
  if (!text(l.id)) errs.push('falta o id');
  if (!LEVEL_IDS.includes(l.level)) errs.push('nível desconhecido');
  if (!AREAS.includes(l.area)) errs.push('área desconhecida');
  if (!LESSON_ICONS.includes(l.icon)) errs.push('ícone desconhecido');
  if (!text(l.title)) errs.push('falta o título');
  if (!text(l.intro)) errs.push('falta a introdução');
  if (!text(l.tip)) errs.push('falta a dica');
  else if (l.tip.length > MAX_TIP_CHARS) errs.push('a dica está longa demais');

  if (!Array.isArray(l.vocab) || l.vocab.length !== VOCAB_COUNT) errs.push(`a lição precisa de ${VOCAB_COUNT} palavras`);
  else if (l.vocab.some((p) => !p || !text(p.en) || !text(p.pt))) errs.push('vocab: cada palavra tem en e pt');
  else {
    if (l.vocab.some((p) => !isSingleEmoji(p.emoji))) errs.push('vocab: cada palavra tem um emoji');
    else if (dupes(l.vocab.map((p) => p.emoji))) errs.push('emojis repetidos');
    if (l.vocab.some((p) => !p.example || !text(p.example.en) || !text(p.example.pt))) errs.push('vocab: cada palavra tem um exemplo (en e pt)');
    else if (l.vocab.some((p) => !bare(p.example.en).includes(bare(p.en)))) errs.push('vocab: o exemplo precisa conter a palavra');
    if (dupes(l.vocab.map((p) => p.en)) || dupes(l.vocab.map((p) => p.pt))) errs.push('palavras repetidas');
    if (l.vocab.filter((p) => p.pic === true).length < MIN_PIC_WORDS) errs.push(`pelo menos ${MIN_PIC_WORDS} palavras com pic: true`);
  }

  if (!Array.isArray(l.phrases) || l.phrases.length !== PHRASE_COUNT) errs.push(`a lição precisa de ${PHRASE_COUNT} frases`);
  else if (l.phrases.some((p) => !p || !text(p.en) || !text(p.pt))) errs.push('frases: cada uma tem en e pt');
  else {
    if (dupes(l.phrases.map((p) => p.en))) errs.push('frases repetidas');
    if (l.phrases.some((p) => wordCount(p.en) < MIN_PHRASE_WORDS || wordCount(p.en) > MAX_PHRASE_WORDS)) errs.push(`as frases têm de ${MIN_PHRASE_WORDS} a ${MAX_PHRASE_WORDS} palavras`);
  }

  if (!Array.isArray(l.dialogues) || l.dialogues.length !== DIALOGUE_COUNT) errs.push(`a lição precisa de ${DIALOGUE_COUNT} diálogos`);
  else {
    l.dialogues.forEach((d, i) => {
      const at = `diálogo ${i + 1}`;
      if (!d || !text(d.they) || !text(d.theyPt)) errs.push(`${at}: falta a fala (they e theyPt)`);
      else if (!Array.isArray(d.options) || d.options.length !== 3 || d.options.some((o) => !text(o))) errs.push(`${at}: precisa de 3 respostas`);
      else {
        if (dupes(d.options)) errs.push(`${at}: respostas repetidas`);
        if (!Number.isInteger(d.answer) || d.answer < 0 || d.answer > 2) errs.push(`${at}: falta a resposta certa`);
        if (sizeRatio(d.options) > MAX_SIZE_RATIO) errs.push(`${at}: as respostas têm tamanho muito diferente`);
      }
    });
  }
  return errs;
}

// Lições antigas (versão 1: 5 palavras em pares, 3 frases, 1 diálogo) guardadas no navegador ganham o formato novo
// só para abrir: sem emoji próprio e sem dica. A missão usa o que houver.
export function upgradeLesson(l) {
  if (!l || !Array.isArray(l.vocab) || !l.vocab.length || !Array.isArray(l.vocab[0])) return l;
  const phrases = l.phrases || [];
  return {
    ...l,
    tip: l.tip || '',
    vocab: l.vocab.map(([en, pt], i) => {
      const ph = phrases.length ? phrases[i % phrases.length] : null;
      return { en, pt, emoji: '📘', pic: false, example: { en: ph ? ph.en : en, pt: ph ? ph.pt : pt } };
    }),
    dialogues: l.dialogue ? [{ ...l.dialogue, theyPt: '' }] : [],
  };
}
