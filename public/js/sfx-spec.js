// Os sons do app, descritos como notas (frequência em Hz, início e duração em segundos).
// Ficam separados do player para dar para testar no Node: volume baixo, curtos e sem arquivos de áudio.
// f: nota; to: desliza até esta nota; gain: volume (0 a 0,3); type: forma da onda.
const n = (f, at, dur, gain = 0.14, type = 'sine', to) => ({ f, at, dur, gain, type, ...(to ? { to } : {}) });

export const SOUNDS = {
  tap: [n(540, 0, 0.06, 0.1, 'sine', 400)],                                   // clique suave
  pick: [n(660, 0, 0.08, 0.12, 'triangle', 760)],                              // escolher uma opção
  next: [n(420, 0, 0.07, 0.1, 'sine', 620)],                                   // avançar
  match: [n(784, 0, 0.1, 0.12, 'triangle'), n(1175, 0.06, 0.14, 0.1, 'sine')], // par certo
  correct: [n(1047, 0, 0.14, 0.15), n(1319, 0.09, 0.14, 0.15), n(1568, 0.18, 0.3, 0.16), n(2093, 0.18, 0.22, 0.05, 'triangle')],
  wrong: [n(230, 0, 0.26, 0.18, 'triangle', 150), n(115, 0, 0.26, 0.1, 'sine', 80)],
  complete: [
    n(523, 0, 0.16, 0.14), n(659, 0.11, 0.16, 0.14), n(784, 0.22, 0.16, 0.14), n(1047, 0.33, 0.2, 0.15),
    n(1319, 0.46, 0.18, 0.14),
    n(1047, 0.62, 0.7, 0.11, 'triangle'), n(1319, 0.62, 0.7, 0.1, 'triangle'), n(1568, 0.62, 0.7, 0.1, 'triangle'), n(2093, 0.66, 0.5, 0.05),
  ],
  soft: [n(392, 0, 0.2, 0.12, 'triangle'), n(330, 0.15, 0.22, 0.12, 'triangle'), n(262, 0.3, 0.4, 0.12, 'triangle')],   // quase lá: descida gentil
};

// Toque de telefone: dois toques e uma pausa, repetidos a cada RING_PERIOD_S segundos enquanto a ligação não é atendida.
const ringBurst = (at) => [0, 1, 2, 3, 4].map((i) => n(i % 2 ? 1046 : 880, at + i * 0.09, 0.08, 0.12, 'triangle'));
SOUNDS.ring = [...ringBurst(0), ...ringBurst(0.65)];
SOUNDS.hangup = [n(520, 0, 0.14, 0.12, 'triangle'), n(520, 0.2, 0.14, 0.12, 'triangle'), n(390, 0.42, 0.26, 0.12, 'triangle')];
export const RING_PERIOD_S = 3;

export const soundNames = () => Object.keys(SOUNDS);
export const soundLength = (name) => Math.max(...SOUNDS[name].map((x) => x.at + x.dur));
// O som vem ligado; só desliga se a pessoa desmarcou nas configurações.
export const isSoundOn = (settings) => settings?.sound !== false;
