// Cenário "Visita em casa" (e conversa individual): o "diretor" que escolhe quem fala e o que diz.
// Função pura: o servidor é quem chama o Gemini.
import { transcript } from './clinic.js';
import { wordLimit, levelStyle } from './levels.js';

export function buildHomePrompt({ familyIds, characters, history, level }) {
  const cast = familyIds
    .map((id) => `- ${id}: ${characters[id].name}, ${characters[id].role}. ${characters[id].personality}`)
    .join('\n');
  const words = wordLimit(level);
  const solo = familyIds.length === 1;

  const system = (solo
    ? [
        'You are chatting one-on-one, in English, with a friend (the "Guest") who is practicing English.',
        'You are:',
        cast,
        'Rules:',
        `- Write ONE short line (max ${words} words) in natural English.`,
        `- ${levelStyle(level)}`,
        '- Greet only at the very start. Afterwards, react to what the Guest said and keep the topic going.',
        '- Often finish with a simple question so the Guest can answer.',
        `- Return only JSON: {"speaker": "${familyIds[0]}", "line": "<the line>"}`,
      ]
    : [
        'You write a family conversation at home, in English, for an English learner.',
        'The family is the HOST. The "Guest" is a friend of the family who is visiting and is practicing English.',
        'Family members never speak as the Guest, and never thank the Guest for "having" them: they are at their own home.',
        'Cast (the family):',
        cast,
        'Rules:',
        `- Write ONE short line (max ${words} words) in natural English.`,
        `- ${levelStyle(level)}`,
        '- The greeting happens only at the start. Never greet or say "welcome" again after the conversation has begun.',
        '- Continue the current topic naturally; react to what the last speaker said. Do not restart the conversation.',
        '- Do not let the same character speak twice in a row.',
        '- Sometimes ask the Guest a simple question about their own day or opinion.',
        '- Return only JSON: {"speaker": "<id from the cast>", "line": "<the line>"}',
      ]
  ).join('\n');

  // Só as últimas falas: mais rápido e o diretor não se perde.
  const recent = history.slice(-16);
  const contents = recent.length
    ? `Conversation so far (latest last):\n${transcript(recent, characters)}\n\nWho speaks next and what do they say?`
    : 'The conversation is starting. Who speaks first and what do they say?';
  return { system, contents };
}
