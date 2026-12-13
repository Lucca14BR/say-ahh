// Regras puras do cenário "Consulta no consultório" (sem DOM, para poder testar no Node).
// No navegador: carregado como módulo e publicado em window.SayAhhClinic.

export const CLINIC = Object.freeze({ maxNudges: 2, maxTurns: 2, imageGap: 0 });

// ['Mark','Lily'] -> "Mark and Lily"; ['Emma','Mark','Lily'] -> "Emma, Mark and Lily"
export function joinNames(names) {
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : (names[0] || '');
}

// Modos do cenário do consultório: 'visit' (a família vem ao consultório), 'phone' (ligação) e 'text' (WhatsApp).
// Em ligação e WhatsApp só uma pessoa da família fala com a Dra.: a primeira da lista.
export function callerCast(members, mode) {
  return mode === 'phone' || mode === 'text' ? members.slice(0, 1) : members;
}

// Primeira fala do narrador ao entrar: a família chega e espera a Dra. (ou o telefone toca, ou chega mensagem).
export function openingLine(names, mode = 'visit') {
  if (mode === 'phone') return '* The clinic phone rings. A patient is calling. *';
  if (mode === 'text') return '* A new WhatsApp message arrives from a patient. *';
  return `* ${joinNames(names)} sit down in the clinic and wait for the doctor. *`;
}

// Foto só quando a IA pediu uma e já passaram falas suficientes da família desde a última.
export function shouldShowImage({ wantsImage, linesSinceImage }) {
  return Boolean(wantsImage) && linesSinceImage >= CLINIC.imageGap;
}

// A rodada tem até maxTurns falas; para antes se a fala atual foi marcada como a última.
export function roundContinues({ turnsDone, done }) {
  return !done && turnsDone < CLINIC.maxTurns;
}

// A família só cobra se nada está acontecendo e ainda há cobranças sobrando.
export function canNudge({ paused, audioPlaying, recording, typing, nudgesInRow }) {
  return !paused && !audioPlaying && !recording && !typing && nudgesInRow < CLINIC.maxNudges;
}

// Contador da cobrança. arm() (re)agenda; ao vencer, se canFire() for falso adia, senão chama onFire() uma vez.
// disarm() cancela, inclusive um disparo que já estava a caminho.
// (Os relógios padrão são funções soltas: no navegador, setTimeout chamado como método de outro objeto dá "Illegal invocation".)
export function createNudgeTimer({
  delayMs, canFire, onFire,
  timers = { set: (fn, ms) => setTimeout(fn, ms), clear: (id) => clearTimeout(id) },
}) {
  let id = null;
  let generation = 0;

  function schedule(myGeneration) {
    id = timers.set(() => {
      if (myGeneration !== generation) return;
      if (!canFire()) return schedule(myGeneration);
      id = null;
      onFire();
    }, delayMs);
  }

  return {
    arm() {
      if (id !== null) timers.clear(id);
      generation++;
      schedule(generation);
    },
    disarm() {
      if (id !== null) timers.clear(id);
      id = null;
      generation++;
    },
  };
}

if (typeof window !== 'undefined') {
  window.SayAhhClinic = { CLINIC, joinNames, openingLine, shouldShowImage, roundContinues, canNudge, createNudgeTimer };
}
