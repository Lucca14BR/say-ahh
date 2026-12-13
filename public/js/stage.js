// A cena ao vivo: fundo do consultório (ou da casa), os personagens e uma caixa de fala. Quem fala se destaca,
// mexe a boca e a fala aparece na caixa. Tudo é decorativo: o texto de verdade continua no chat.
import { el } from './dom.js';
import { CHAR_UI } from './bubbles.js';
import { stageActors, actorSvg, sceneBackground } from './scene.js';

const root = () => document.getElementById('stage');
let token = 0;           // sobe a cada fala nova: um fim de fala antigo não apaga a atual
let obs = null;
let safety = null;
let cfgRef = null;

function reset() {
  token++;
  if (obs) { obs.disconnect(); obs = null; }
  clearTimeout(safety);
}

// Monta a cena de uma conversa nova. kind: "clinic" ou "home".
export function mountStage(kind, members, cfg) {
  cfgRef = cfg;
  reset();
  const stage = root();
  const actors = stageActors(members);
  stage.dataset.kind = kind;
  stage.replaceChildren();
  const bg = el('div', 'stage-bg');
  bg.innerHTML = sceneBackground(kind);
  const row = el('div', 'stage-actors');
  for (const a of actors) {
    const box = el('div', 'actor');
    box.dataset.id = a.id;
    box.style.setProperty('--size', String(a.size));
    box.style.setProperty('--c', (CHAR_UI[a.id] || {}).color || '#475569');
    box.innerHTML = actorSvg(a.id);
    row.appendChild(box);
  }
  const dialog = el('div', 'stage-dialog');
  dialog.hidden = true;
  dialog.append(el('b', 'sd-name'), el('span', 'sd-text'));
  stage.append(bg, row, dialog);
}

function clearActive() {
  const stage = root();
  stage.classList.remove('has-speaker');
  stage.querySelectorAll('.actor.talking').forEach((a) => a.classList.remove('talking'));
  const dialog = stage.querySelector('.stage-dialog');
  if (dialog) dialog.hidden = true;
}

// Mostra a fala e segue o balão do chat: a fala acaba quando o áudio termina (classe "speaking" some).
function follow(node, text) {
  reset();
  const my = token;
  let started = false;
  const release = () => {
    if (token !== my) return;
    if (obs) { obs.disconnect(); obs = null; }
    clearTimeout(safety);
    setTimeout(() => { if (token === my) clearActive(); }, 600);
  };
  if (node) {
    obs = new MutationObserver(() => {
      if (node.classList.contains('speaking')) {
        if (!started) { started = true; clearTimeout(safety); safety = setTimeout(release, 60000); }
      } else if (started) release();
    });
    obs.observe(node, { attributes: true, attributeFilter: ['class'] });
  }
  // Sem voz não há áudio para seguir: a fala fica o tempo de ler. Com voz, uma folga longa caso o áudio falhe.
  const wait = cfgRef && cfgRef.voiceReady ? 20000 : 1800 + String(text).length * 45;
  safety = setTimeout(release, wait);
}

export function stageSay(speaker, text, bubble) {
  const stage = root();
  if (!stage || !stage.querySelector('.actor')) return;
  stage.querySelectorAll('.actor').forEach((a) => a.classList.toggle('talking', a.dataset.id === speaker));
  stage.classList.add('has-speaker');
  const c = (cfgRef && cfgRef.characters[speaker]) || { name: speaker };
  const dialog = stage.querySelector('.stage-dialog');
  dialog.hidden = false;
  dialog.classList.remove('narration');
  const name = dialog.querySelector('.sd-name');
  name.textContent = c.name;
  name.style.color = (CHAR_UI[speaker] || {}).color || '#475569';
  dialog.querySelector('.sd-text').textContent = text;
  follow(bubble, text);
}

export function stageNarrate(text, node) {
  const stage = root();
  if (!stage || !stage.querySelector('.actor')) return;
  stage.querySelectorAll('.actor.talking').forEach((a) => a.classList.remove('talking'));
  stage.classList.add('has-speaker');
  const dialog = stage.querySelector('.stage-dialog');
  dialog.hidden = false;
  dialog.classList.add('narration');
  const name = dialog.querySelector('.sd-name');
  name.textContent = 'Narrador';
  name.style.color = '#64748b';
  dialog.querySelector('.sd-text').textContent = text;
  follow(node, text);
}

export function stageStop() {
  reset();
  if (root()) clearActive();
}
