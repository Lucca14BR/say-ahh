// Ligação: a lógica da tela de chamada (sem DOM), testável no Node.
export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// phase: 'ringing' (tocando), 'active' (em chamada) ou null (sem ligação).
export function callView({ phase, muted } = {}) {
  return {
    screen: phase === 'ringing',                         // tela cheia com Atender e Recusar
    bar: phase === 'active',                             // faixa com Mudo, tempo e Desligar
    muteLabel: muted ? 'Ativar microfone' : 'Mudo',
  };
}
