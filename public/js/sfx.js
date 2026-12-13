// Toca os sons do app com Web Audio (sem arquivos). Falha em silêncio: o som nunca pode travar o app.
import { SOUNDS, isSoundOn, RING_PERIOD_S } from './sfx-spec.js';
import { settings } from './store.js';

let ctx = null;
let master = null;

function context() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.7;
  master.connect(ctx.destination);
  return ctx;
}

export function play(name) {
  try {
    if (!isSoundOn(settings.get())) return;
    const notes = SOUNDS[name];
    const ac = context();
    if (!notes || !ac) return;
    if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime + 0.01;
    for (const note of notes) {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = note.type;
      const start = t0 + note.at;
      const end = start + note.dur;
      osc.frequency.setValueAtTime(note.f, start);
      if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to, end);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(note.gain, start + Math.min(0.012, note.dur / 3));
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(g).connect(master);
      osc.start(start);
      osc.stop(end + 0.02);
    }
  } catch { /* sem som */ }
}

// Toque de telefone em repetição (e vibração no celular) até alguém chamar stopRing().
let ringTimer = null;
export function startRing() {
  stopRing();
  const once = () => { play('ring'); try { navigator.vibrate?.([400, 200, 400]); } catch { /* sem vibração */ } };
  once();
  ringTimer = setInterval(once, RING_PERIOD_S * 1000);
}
export function stopRing() {
  if (ringTimer) { clearInterval(ringTimer); ringTimer = null; }
  try { navigator.vibrate?.(0); } catch { /* sem vibração */ }
}

// Todo botão faz um "toc" suave. Um botão pode escolher outro som (data-sfx="pick") ou nenhum (data-sfx="none").
export function initClickSounds() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button, [role="button"], .nav-btn, .lesson-path-card, .activity-card');
    if (!b || b.disabled || b.closest('[inert]')) return;
    const kind = b.dataset.sfx || 'tap';
    if (kind !== 'none') play(kind);
  }, true);
}
