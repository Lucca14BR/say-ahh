// Efeitos visuais curtos: confete e números que contam. Tudo some sozinho; respeita "reduzir movimento".
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const COLORS = ['#2f6fe4', '#4b91f2', '#27b77a', '#f2b93b', '#f06b5b', '#7567dc'];

export function confetti(host, count = 46) {
  if (reduced() || !host) return;
  const layer = document.createElement('div');
  layer.className = 'confetti-layer';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const dist = 90 + Math.random() * 190;
    p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * dist * 0.8 - 90}px`);
    p.style.setProperty('--rot', `${Math.round(Math.random() * 720 - 360)}deg`);
    p.style.background = COLORS[i % COLORS.length];
    p.style.animationDelay = `${Math.random() * 0.12}s`;
    p.className = i % 3 === 0 ? 'round' : '';
    layer.appendChild(p);
  }
  host.appendChild(layer);
  setTimeout(() => layer.remove(), 1800);
}

// Conta de 0 até o valor (ex.: 0% → 80%).
export function countUp(node, to, { ms = 800, suffix = '' } = {}) {
  if (reduced() || to <= 0) { node.textContent = `${to}${suffix}`; return; }
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms);
    node.textContent = `${Math.round(to * (1 - (1 - k) ** 3))}${suffix}`;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// O anel de nota enche até o valor.
export function fillRing(ring, pct) {
  if (reduced()) { ring.style.setProperty('--pct', pct); return; }
  ring.style.setProperty('--pct', 0);
  requestAnimationFrame(() => requestAnimationFrame(() => ring.style.setProperty('--pct', pct)));
}
