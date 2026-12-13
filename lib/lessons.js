// Lição criada pela IA ("Criar lição sobre…"): prompt e validação. Funções puras.
import { levelStyle } from './levels.js';
import { validateLesson, LESSON_ICONS, AREAS } from '../public/js/lesson-schema.js';

export function buildLessonPrompt({ topic, level }) {
  const system = [
    'You create one short English lesson for a Brazilian Portuguese speaker (a dentist) to practice in an app.',
    levelStyle(level),
    'Return only JSON with these keys:',
    '"title" (Brazilian Portuguese, short), "intro" (Brazilian Portuguese, one sentence), "area" ("consultorio" for dental-clinic English or "diaadia" for everyday English),',
    `"icon" (one of: ${LESSON_ICONS.join(', ')}),`,
    '"tip" (Brazilian Portuguese, at most 240 characters: one correct, specific tip about pronunciation, grammar or American culture tied to the topic),',
    '"vocab": exactly 8 objects {"en","pt","emoji","example":{"en","pt"},"pic"}: "emoji" is ONE emoji that helps remember the word (a different emoji for every word, Unicode 13 or older); "example.en" is a natural sentence that contains the exact English word or expression from "en"; set "pic": true only for concrete nouns whose emoji alone shows the word, and at least 3 words must have it,',
    '"phrases": exactly 5 objects {"en","pt"}, natural sentences of 3 to 12 words that the learner would really say,',
    '"dialogues": exactly 2 objects {"they": "<a line someone says to her>", "theyPt": "<Brazilian Portuguese translation>", "options": [3 possible replies of similar length, only one correct], "answer": <index 0-2 of the correct reply, vary the position>}.',
    'Everything in English must be correct, natural and useful. Never repeat a word or a phrase.',
  ].join('\n');
  return { system, contents: `Lesson topic: ${String(topic).slice(0, 120)}` };
}

// Valida a lição da IA com o mesmo esquema das lições escritas à mão. O nível vale o pedido, não o que a IA escreveu.
export function normalizeLesson(raw, { level, seed }) {
  const l = raw && typeof raw === 'object' ? { ...raw } : null;
  if (l) {
    l.level = level;
    l.id = `ia-${seed}`;
    if (!AREAS.includes(l.area)) l.area = 'diaadia';
    if (!LESSON_ICONS.includes(l.icon)) l.icon = 'sparkles';
  }
  const errs = validateLesson(l);
  if (errs.length) throw new Error(`invalid lesson: ${errs.join('; ')}`);
  return l;
}
