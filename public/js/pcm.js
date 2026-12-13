// Junta os pedaços de áudio que chegam da rede (PCM 16 bits, mono) em blocos Float32 de tamanho decente para tocar.
// Módulo puro (sem DOM), testável no Node.
export function createPcmAssembler(minSamples) {
  let pending = [];        // Float32Array soltos, ainda abaixo do mínimo
  let count = 0;
  let odd = null;          // um byte sobrando do pedaço anterior

  const take = () => {
    const block = new Float32Array(count);
    let o = 0;
    for (const p of pending) { block.set(p, o); o += p.length; }
    pending = []; count = 0;
    return block;
  };

  return {
    push(chunk) {
      let b = chunk;
      if (odd !== null) { const m = new Uint8Array(b.length + 1); m[0] = odd; m.set(b, 1); b = m; odd = null; }
      if (b.length % 2) { odd = b[b.length - 1]; b = b.subarray(0, b.length - 1); }
      const view = new DataView(b.buffer, b.byteOffset, b.length);
      const f = new Float32Array(b.length / 2);
      for (let i = 0; i < f.length; i++) f[i] = view.getInt16(i * 2, true) / 32768;
      if (f.length) { pending.push(f); count += f.length; }
      return count >= minSamples ? [take()] : [];
    },
    flush: () => (count ? [take()] : []),
  };
}
