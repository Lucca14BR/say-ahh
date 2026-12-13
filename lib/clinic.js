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

// Palavras em inglês que a Dra. usa para chamar alguém pelo papel (a chave é o "role" do personagem).
const ROLE_WORDS = { 'mãe': /\b(mom|mum|mommy|mother)\b/i, 'pai': /\b(dad|daddy|father)\b/i, 'filho': /\b(son|boy)\b/i, 'filha': /\b(daughter|girl)\b/i };

// Quem a Dra. citou nesta mensagem: o nome vale mais que o papel, e o que aparece primeiro ganha.
function addressedIn(text, members, characters) {
  let best = null;
  for (const id of members) {
    const name = characters[id]?.name;
    const m = name && new RegExp(`\\b${name}\\b`, 'i').exec(text);
    if (m && (!best || m.index < best.index)) best = { id, index: m.index };
  }
  if (best) return best.id;
  for (const id of members) {
    const re = ROLE_WORDS[characters[id]?.role];
    if (re && re.test(text)) return id;
  }
  return null;
}

// O paciente atual: quem a Dra. chamou por último (pelo nome ou papel) e, se ela nunca chamou ninguém, quem
// respondeu primeiro a ela. Ele continua respondendo até ela chamar outra pessoa. Sem isso a IA troca de falante
// a cada mensagem ("Mark" abre a boca, depois "Alex" responde, depois "Mark" de novo).
export function currentPatient(history, members, characters) {
  let named = null;
  let firstReplier = null;
  let afterUser = false;
  for (const h of history) {
    if (h.speaker === 'user') {
      named = addressedIn(String(h.text || ''), members, characters) ?? named;
      afterUser = true;
    } else if (h.speaker === 'narrator') {
      continue;
    } else if (members.includes(h.speaker)) {
      if (afterUser && !firstReplier) firstReplier = h.speaker;
      afterUser = false;
    }
  }
  return named ?? firstReplier;
}

const lastDoctorMessage = (history) => [...history].reverse().find((h) => h.speaker === 'user')?.text ?? '';

export function buildClinicPrompt({ members, characters, history, topic, nudge, withImages, allowNarration = true, shownImages = [], level, mode = 'visit' }) {
  const cast = members
    .map((id) => `- ${id}: ${characters[id].name}, ${characters[id].role}. ${characters[id].personality}`)
    .join('\n');
  const patient = currentPatient(history, members, characters);
  const theme = String(topic || '').trim().slice(0, MAX_TOPIC) || DEFAULT_TOPIC;

  const fields = ['"speaker": "<id from the cast>"', '"line": "<the line>"'];
  if (allowNarration) fields.push('"narration": "<action or empty>"');
  if (withImages) fields.push('"image": "<search words or empty>"');
  fields.push('"done": true|false');

  const rules = [
    'You write a dental-clinic role-play in English for a Brazilian dentist, Dr. Patrícia (the "Doctor", a real person), who is practicing English with a family that visits her clinic.',
    ...(mode === 'phone' ? ['This is a PHONE call to the clinic: the patient is NOT in the room, so there is no physical examination and no physical actions (no "open your mouth"). Only one person from the cast speaks, always the same one. Speak like on the phone, short and polite.'] : []),
    ...(mode === 'text' ? ['This is a WhatsApp text chat with the clinic: the patient writes short, informal text messages (like a real text message, max 12 words, no stage directions). Only one person from the cast writes, always the same one. Nobody is in the room.'] : []),
    'The family are the PATIENTS. The Doctor leads the appointment. The family never leads it, never changes the subject, and never speaks as the Doctor. They call her "Doctor".',
    `Scenario from the Doctor: ${theme}`,
    'Cast (the family):',
    cast,
    'Rules:',
    `- Write ONE short line (max ${mode === 'phone' ? Math.min(10, wordLimit(level)) : wordLimit(level)} words) in natural English.${mode === 'phone' ? ' On the phone people talk in one short sentence, quick and direct.' : ''}`,
    `- ${levelStyle(level)}`,
    '- Answer what the Doctor just said or asked, and do what she asks (for example open the mouth, show the teeth). Children act their age.',
    '- Sound like a real patient, not an assistant: short natural reactions ("Okay.", "Ahh.", "Does it hurt?", "A little."), sometimes a question or a worry about the teeth. Do not say "Doctor" in every line. Do not comment on waiting or being quiet, and do not tell the Doctor to take her time.',
    '- If the Doctor speaks to someone by name or role, that person answers. If she speaks to everyone, one or two may answer. Otherwise the family member being examined answers; if nobody is, an adult answers for the children.',
    '- If the Doctor\'s message is a correction about the role-play itself (for example "I mean Alex", "no, the daughter", "you are the dad"), do not talk about it: the right person simply continues what the Doctor asked last, as a natural reply.',
    '- Never greet again after the start. Do not let the same character speak twice in a row.',
    '- Remember what the Doctor already told you and what you already answered; stay consistent and do not repeat the same answer or question.',
    '- Be honest like a real person: never pretend to know something about dentistry or the Doctor that you are not sure about; a patient can say "I don\'t know" or "I\'m not sure".',
  ];
  if (patient) {
    rules.push(`- Current patient: ${characters[patient].name} (${patient}). The Doctor is examining and talking to this person, so only this person answers her instructions and questions, until she turns to someone else. The others stay quiet unless she speaks to them.`);
  }
  if (allowNarration) {
    rules.push('- "narration": almost always "". Write one only when the Doctor just asked someone to DO something physical (open the mouth, show the teeth, stick out the tongue, point at something) and that person does it. One sentence (max 12 words), third person, present tense, about ONE family member, for example "Lily opens her mouth wide." Never describe the Doctor\'s actions, words or thoughts. Answers, opinions, habits and small talk get "".');
  } else {
    rules.push('- Do not write a narration this time.');
  }
  if (withImages) {
    rules.push('- "image": almost always "". Fill it only when the Doctor\'s LAST message names one concrete thing a stock photo can show: an object (toothbrush, dental floss, toothpaste), a body part (tongue, teeth) or a dental procedure. Then give 2 to 4 English search words for exactly that thing, with dental context (for example "dental floss", "open mouth dentist checkup"). Base it only on what the Doctor said, never on what the family says or invents. Use "" for greetings, feelings, opinions, habits, small talk, or when a photo of the same subject was already shown. Never include names.');
    if (shownImages.length) rules.push(`- Photos already shown: ${shownImages.join('; ')}`);
  }
  rules.push('- "done": true when this line is the last of this round (the family now waits for the Doctor); false if another family member should add something right after. When there is a current patient, use true.');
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
