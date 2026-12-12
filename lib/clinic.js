// Cenário "Consulta no consultório": o "diretor" que escreve a próxima fala da família,
// a ação do narrador e a palavra de busca da foto. Funções puras: o servidor é quem chama o Gemini.
import { cleanQuery, sameSubject } from './pexels.js';
import { wordLimit, levelStyle } from './levels.js';

const DEFAULT_TOPIC = 'a routine dental checkup';
const MAX_TOPIC = 200;
const MAX_NARRATION_WORDS = 15;   // o prompt pede 12; acima de 15 a narração é descartada

// Texto da conversa para o prompt. userLabel: como a usuária aparece ("Guest" em casa, "Doctor" na consulta).
export function transcript(history, characters, userLabel = 'Guest') {
  return history
    .map((m) => {
      if (m.speaker === 'user') return `${userLabel}: ${m.text}`;
      if (m.speaker === 'narrator') return `[Narrator]: ${m.text}`;
      return `${characters[m.speaker]?.name ?? m.speaker}: ${m.text}`;
    })
    .join('\n');
}

// Quem falou por último, para a regra "ninguém fala duas vezes seguidas". O narrador é ignorado, mas uma
// mensagem da Dra. no meio zera a regra: se ela chamou "Lily" de novo, a Lily pode responder de novo.
export function lastFamilySpeaker(history, members) {
  for (let i = history.length - 1; i >= 0; i--) {
    const who = history[i].speaker;
    if (who === 'narrator') continue;
    return members.includes(who) ? who : null;
  }
  return null;
}

// A narração é rara: depois de uma narração, a família precisa falar 2 vezes sem ela. A abertura fixa
// do narrador ("sit down and wait") não conta, para a primeira ação pedida pela Dra. poder ser narrada.
export function canNarrate(history, members) {
  let lines = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    const who = history[i].speaker;
    if (who === 'narrator') {
      const familyBefore = history.slice(0, i).some((h) => members.includes(h.speaker));
      return lines >= 2 || !familyBefore;
    }
    if (members.includes(who)) lines++;
  }
  return true;
}

const lastDoctorMessage = (history) => [...history].reverse().find((h) => h.speaker === 'user')?.text ?? '';

export function buildClinicPrompt({ members, characters, history, topic, nudge, withImages, allowNarration = true, shownImages = [], level }) {
  const cast = members
    .map((id) => `- ${id}: ${characters[id].name}, ${characters[id].role}. ${characters[id].personality}`)
    .join('\n');
  const theme = String(topic || '').trim().slice(0, MAX_TOPIC) || DEFAULT_TOPIC;

  const fields = ['"speaker": "<id from the cast>"', '"line": "<the line>"'];
  if (allowNarration) fields.push('"narration": "<action or empty>"');
  if (withImages) fields.push('"image": "<search words or empty>"');
  fields.push('"done": true|false');

  const rules = [
    'You write a dental-clinic role-play in English for a Brazilian dentist, Dr. Patrícia (the "Doctor", a real person), who is practicing English with a family that visits her clinic.',
    'The family are the PATIENTS. The Doctor leads the appointment. The family never leads it, never changes the subject, and never speaks as the Doctor. They call her "Doctor".',
    `Scenario from the Doctor: ${theme}`,
    'Cast (the family):',
    cast,
    'Rules:',
    `- Write ONE short line (max ${wordLimit(level)} words) in natural English.`,
    `- ${levelStyle(level)}`,
    '- Answer what the Doctor just said or asked, and do what she asks (for example open the mouth, show the teeth). Children act their age.',
    '- If the Doctor speaks to someone by name, that person answers. Otherwise an adult answers for the children.',
    '- Never greet again after the start. Do not let the same character speak twice in a row.',
  ];
  if (allowNarration) {
    rules.push('- "narration": almost always "". Write one only when the Doctor just asked someone to DO something physical (open the mouth, show the teeth, stick out the tongue, point at something) and that person does it. One sentence (max 12 words), third person, present tense, about ONE family member, for example "Lily opens her mouth wide." Never describe the Doctor\'s actions, words or thoughts. Answers, opinions, habits and small talk get "".');
  } else {
    rules.push('- Do not write a narration this time.');
  }
  if (withImages) {
    rules.push('- "image": almost always "". Fill it only when the Doctor\'s LAST message names one concrete thing a stock photo can show: an object (toothbrush, dental floss, toothpaste), a body part (tongue, teeth) or a dental procedure. Then give 2 to 4 English search words for exactly that thing, with dental context (for example "dental floss", "open mouth dentist checkup"). Base it only on what the Doctor said, never on what the family says or invents. Use "" for greetings, feelings, opinions, habits, small talk, or when a photo of the same subject was already shown. Never include names.');
    if (shownImages.length) rules.push(`- Photos already shown: ${shownImages.join('; ')}`);
  }
  rules.push('- "done": true when this line is the last of this round (the family now waits for the Doctor); false if another family member should add something right after.');
  rules.push(`- Return only JSON: {${fields.join(', ')}}`);

  const recent = history.slice(-16);
  let contents;
  if (nudge) {
    contents = (recent.length ? `Conversation so far (latest last):\n${transcript(recent, characters, 'Doctor')}\n\n` : '') +
      'The Doctor has been silent for a while. One family member asks, in max 8 words, whether the Doctor is still there. No narration, no image.';
  } else if (recent.length) {
    const said = lastDoctorMessage(history);
    contents = `Conversation so far (latest last):\n${transcript(recent, characters, 'Doctor')}\n\n` +
      (said ? `The Doctor's latest message: "${said.slice(0, 300)}"\n\n` : '') + 'Who speaks next and what do they say?';
  } else {
    contents = 'The family has just sat down in the clinic and waits for the Doctor. Who speaks first and what do they say?';
  }
  return { system: rules.join('\n'), contents };
}

// O Gemini às vezes devolve um JSON sem fala. Tenta mais uma vez antes de virar erro para a usuária;
// qualquer outro erro (cota, rede) passa direto.
export async function retryIfEmpty(fn) {
  try {
    return await fn();
  } catch (err) {
    if (!/^empty/.test(err?.message || '')) throw err;
    return fn();
  }
}

// Valida e limpa o JSON do Gemini. Lança Error("empty ...") se não há fala aproveitável.
export function normalizeClinicTurn(raw, { members, lastSpeaker, withImages, nudge, allowNarration = true, shownImages = [] }) {
  if (!raw || typeof raw !== 'object') throw new Error('empty clinic turn');
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const line = str(raw.line);
  if (!line) throw new Error('empty line in clinic turn');

  let speaker = members.includes(raw.speaker) ? raw.speaker : members[0];
  if (speaker === lastSpeaker && members.length > 1) speaker = members.find((id) => id !== lastSpeaker);

  let narration = str(raw.narration);
  if (narration.split(/\s+/).length > MAX_NARRATION_WORDS) narration = '';
  let image = withImages ? cleanQuery(raw.image) : '';
  if (!allowNarration || nudge) narration = '';
  if (nudge || shownImages.some((shown) => sameSubject(image, shown))) image = '';

  return { speaker, line, narration, image, done: nudge ? true : raw.done === true };
}
