// Sobe o tom de uma fala trocando a taxa de amostragem do cabeçalho do WAV: a voz toca mais aguda (e mais rápida).
// É assim que o Alex e a Lily soam como crianças: o Deepgram não tem voz infantil.
// O navegador depois compensa o ritmo (ver rateFor em public/js/levels.js).
export function shiftWavPitch(buf, factor) {
  if (!(factor > 0) || factor === 1) return buf;
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return buf;
  const out = Buffer.from(buf);
  const rate = Math.round(buf.readUInt32LE(24) * factor);
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(Math.round(buf.readUInt32LE(28) * factor), 28);
  return out;
}
