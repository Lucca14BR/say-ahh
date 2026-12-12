// Formato de uma lição e a checagem dele. Serve para as lições escritas à mão e para as criadas pela IA.
export const LEVEL_IDS = ['beginner', 'intermediate', 'advanced'];
export const AREAS = ['consultorio', 'diaadia'];
// Ícones que existem em public/icons.svg para as lições.
export const LESSON_ICONS = ['smile', 'stethoscope', 'heart-pulse', 'message-circle', 'utensils', 'clipboard-list', 'shield-check', 'baby', 'plane', 'messages-square', 'receipt', 'lightbulb', 'sparkles'];
const MAX_SIZE_RATIO = 3;   // frases/respostas de uma mesma lição não podem variar mais que isto em tamanho

const text = (v) => typeof v === 'string' && v.trim().length > 0;
const wordCount = (s) => s.trim().split(/\s+/).length;
const sizeRatio = (list) => { const n = list.map(wordCount); return Math.max(...n) / Math.min(...n); };
const dupes = (list) => new Set(list.map((s) => s.trim().toLowerCase())).size !== list.length;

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

  const vocabOk = Array.isArray(l.vocab) && l.vocab.length === 5;
  if (!vocabOk) errs.push('a lição precisa de 5 palavras');
  else if (l.vocab.some((p) => !Array.isArray(p) || p.length !== 2 || !text(p[0]) || !text(p[1]))) errs.push('vocab: cada palavra é [inglês, português]');
  else if (dupes(l.vocab.map((p) => p[0])) || dupes(l.vocab.map((p) => p[1]))) errs.push('palavras repetidas');

  const phrasesOk = Array.isArray(l.phrases) && l.phrases.length === 3;
  if (!phrasesOk) errs.push('a lição precisa de 3 frases');
  else if (l.phrases.some((p) => !p || !text(p.en) || !text(p.pt))) errs.push('frases: cada uma tem en e pt');
  else {
    if (dupes(l.phrases.map((p) => p.en))) errs.push('frases repetidas');
    if (sizeRatio(l.phrases.map((p) => p.en)) > MAX_SIZE_RATIO) errs.push('as frases têm tamanho muito diferente');
  }

  const d = l.dialogue;
  if (!d || !text(d.they)) errs.push('falta a fala do diálogo');
  else if (!Array.isArray(d.options) || d.options.length !== 3 || d.options.some((o) => !text(o))) errs.push('o diálogo precisa de 3 respostas');
  else {
    if (dupes(d.options)) errs.push('respostas repetidas');
    if (!Number.isInteger(d.answer) || d.answer < 0 || d.answer > 2) errs.push('falta a resposta certa do diálogo');
    if (sizeRatio(d.options) > MAX_SIZE_RATIO) errs.push('as respostas têm tamanho muito diferente');
  }
  return errs;
}
