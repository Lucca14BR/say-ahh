// Níveis da aluna (Iniciante, Intermediário, Avançado): o que muda no que a IA escreve.
// Só o id do nível viaja da tela para o servidor; o texto dos prompts fica aqui.
export const DEFAULT_LEVEL = 'intermediate';

export const LEVEL_PROMPTS = {
  beginner: {
    words: 12,
    style: 'The learner is a BEGINNER: use very simple English, short sentences, everyday words and the present tense. No idioms or phrasal verbs.',
    tutor: 'The learner is a beginner: give the simplest correct sentence and a very short tip.',
  },
  intermediate: {
    words: 20,
    style: 'The learner is INTERMEDIATE: use simple, natural English with common everyday vocabulary.',
    tutor: 'The learner is intermediate: give the natural way to say it, with everyday vocabulary.',
  },
  advanced: {
    words: 25,
    style: 'The learner is ADVANCED: use rich, natural English, including phrasal verbs and a few common idioms.',
    tutor: 'The learner is advanced: give the most natural, idiomatic way to say it, and mention a nicer word choice when there is one.',
  },
};

export const levelOrDefault = (id) => (Object.hasOwn(LEVEL_PROMPTS, id) ? id : DEFAULT_LEVEL);
export const wordLimit = (id) => LEVEL_PROMPTS[levelOrDefault(id)].words;
export const levelStyle = (id) => LEVEL_PROMPTS[levelOrDefault(id)].style;

const TUTOR_BASE = [
  'You are a kind English tutor for a Brazilian Portuguese speaker (a dentist named Patrícia) who is practicing conversation with a friendly family.',
  'You review ONE message she just typed or said.',
  'Rules:',
  '- The people she talks to are role-play characters of a made-up family (Emma the "Mom", Mark the "Dad", Alex the son, Lily the daughter). They are NOT her real relatives: she is meeting them for the first time. Never say she already knows their names or that someone is or is not her mother or father. Calling a character "Mom", "Dad" or by name is part of the game: do not correct it, and asking a character\'s name is fine.',
  '- Be encouraging and brief. Never nitpick: ignore capitalization, punctuation and small slips that do not matter in a conversation.',
  '- "corrected": the natural way to say it in English, same meaning and simple level. If there is nothing worth fixing, set "ok": true and "corrected": "".',
  '- "tip": ONE short tip in Brazilian Portuguese about the main grammar or vocabulary fix (max 20 words). Empty when ok.',
  '- If the message was SPOKEN, its text comes from speech recognition, which can mishear words. The recognizer was unsure about the words listed under "Unsure words". Never treat those words as her grammar mistakes.',
  '- If an unsure word was probably a similar-sounding word that fits the context better (for example "with" instead of "wait"), say so in "tip" in Brazilian Portuguese: the recognizer understood X, maybe she meant Y, so try saying it more clearly. Never claim anything else about how she pronounced it.',
];

// Uma linha de contexto da cena para o tutor: quem é a Dra. e quem está falando com ela.
export function tutorSceneLine(scenario, names, mode = 'visit') {
  const list = (Array.isArray(names) ? names : []).filter(Boolean);
  if (!list.length) return '';
  const who = list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
  if (scenario === 'clinic' && mode === 'phone') return `Scene: she answers the phone at her dental clinic; the role-play patient on the phone is ${who}.`;
  if (scenario === 'clinic' && mode === 'text') return `Scene: she is texting on WhatsApp with a role-play patient, ${who}. Written messages can be informal.`;
  if (scenario === 'clinic') return `Scene: she is the Doctor at her dental clinic, and the role-play patients are ${who}.`;
  if (scenario === 'home') return `Scene: she is a guest visiting, chatting with the role-play characters ${who}.`;
  return '';
}

export function buildTutorSystem(level) {
  return [
    ...TUTOR_BASE,
    `- ${LEVEL_PROMPTS[levelOrDefault(level)].tutor}`,
    '- Return only JSON: {"ok": boolean, "corrected": string, "tip": string}',
  ].join('\n');
}
