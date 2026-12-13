// "Modo fala": a cena com um botão de microfone grande. Aqui fica só a lógica (sem DOM), testável no Node.

// Em que etapa a conversa está, do ponto de vista de quem fala.
export function speakState({ recording, transcribing, thinking, speaking, muted } = {}) {
  if (recording) return 'listening';
  if (transcribing) return 'transcribing';
  if (speaking) return 'speaking';
  if (thinking) return 'thinking';
  if (muted) return 'muted';
  return 'idle';
}

// Texto grande no botão e dica logo abaixo.
export const SPEAK_TEXT = {
  idle: { big: 'Toque e fale', hint: 'Sua vez de responder em inglês' },
  listening: { big: 'FALE', hint: 'Estou ouvindo. Toque de novo quando terminar' },
  transcribing: { big: 'Entendendo…', hint: 'Só um instante' },
  thinking: { big: 'Pensando…', hint: 'A resposta já vem' },
  speaking: { big: 'Ouça', hint: 'Escute com atenção' },
  muted: { big: 'Mudo', hint: 'Microfone desligado. Toque em Ativar microfone para falar' },
};

export const AUTO_PAUSE_MS = 600;

// Modo ligação: depois que o personagem termina, o microfone abre sozinho. Só uma vez por fala nova,
// para não ficar abrindo em loop quando ela está em silêncio.
export function shouldAutoListen({ auto, state, turnBased, entries, lastAutoEntries, micReady, idleMs }) {
  return Boolean(auto && turnBased && micReady && state === 'idle' && idleMs >= AUTO_PAUSE_MS && entries !== lastAutoEntries);
}
