// Alonga o áudio sem mudar o tom (WSOLA), em fluxo: recebe pedaços e devolve pedaços.
// Serve para a voz em fluxo: o tom do personagem vem de tocar mais rápido no navegador, e aqui compensamos
// a velocidade para que o ritmo final seja o do nível da aluna (iniciante fala mais devagar).
// Funções puras, testáveis no Node. Áudio em Float32 (-1..1), mono.

export const int16ToFloat = (buf) => {
  const n = Math.floor(buf.length / 2);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = buf.readInt16LE(i * 2) / 32768;
  return out;
};

export const floatToInt16 = (f) => {
  const out = Buffer.alloc(f.length * 2);
  for (let i = 0; i < f.length; i++) {
    const v = Math.max(-1, Math.min(1, f[i]));
    out.writeInt16LE(v < 0 ? Math.round(v * 32768) : Math.min(32767, Math.round(v * 32768)), i * 2);
  }
  return out;
};

// alpha = duração de saída / duração de entrada (1,25 = 25% mais devagar).
export function createStretcher(alpha, { frame = 512, search = 128 } = {}) {
  const N = frame;
  const Hs = N / 2;                         // passo de saída (50% de sobreposição)
  const Ha = Hs / alpha;                    // passo de entrada
  const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));

  let buf = new Float32Array(0);            // entrada ainda necessária
  let base = 0;                             // índice absoluto de buf[0]
  let ended = false;
  let total = 0;                            // quantas amostras já chegaram
  let k = 0;                                // quadro atual
  let prev = -1;                            // início (absoluto) do trecho escolhido antes
  let acc = new Float32Array(N);            // saída em construção

  const at = (i) => { const j = i - base; return j >= 0 && j < buf.length ? buf[j] : 0; };
  const nominal = () => Math.round(k * Ha);

  // Já dá para montar o quadro k? (precisa de todas as amostras que ele vai ler, ou do fim do áudio)
  const ready = () => ended || Math.max(nominal() + search + N, prev + Hs + N) <= total;

  function pickStart() {
    if (k === 0) return 0;
    const ref = prev + Hs;
    const lo = Math.max(0, nominal() - search);
    const hi = nominal() + search;
    let best = lo, bestScore = -Infinity;
    for (let s = lo; s <= hi; s++) {
      let dot = 0, energy = 1e-9;
      for (let i = 0; i < Hs; i++) { const a = at(s + i); dot += a * at(ref + i); energy += a * a; }
      const score = dot / Math.sqrt(energy);
      if (score > bestScore) { bestScore = score; best = s; }
    }
    return best;
  }

  function step(out) {
    const s = pickStart();
    for (let i = 0; i < N; i++) acc[i] += at(s + i) * win[i];
    out.push(acc.slice(0, Hs));
    acc.copyWithin(0, Hs);
    acc.fill(0, Hs);
    prev = s;
    k++;
    // descarta o que nenhum quadro futuro vai ler
    const keepFrom = Math.max(0, Math.min(prev + Hs, nominal() - search) - 4);
    if (keepFrom - base > 8192) { buf = buf.slice(keepFrom - base); base = keepFrom; }
  }

  const concat = (parts) => {
    const n = parts.reduce((t, p) => t + p.length, 0);
    const out = new Float32Array(n);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  };

  return {
    push(samples) {
      const merged = new Float32Array(buf.length + samples.length);
      merged.set(buf); merged.set(samples, buf.length);
      buf = merged;
      total += samples.length;
      const out = [];
      while (ready() && (nominal() < total || k === 0)) step(out);
      return concat(out);
    },
    flush() {
      ended = true;
      const out = [];
      while (nominal() < total) step(out);
      out.push(acc.slice(0, Hs));            // a metade final do último quadro
      acc = new Float32Array(N);
      return concat(out);
    },
  };
}
