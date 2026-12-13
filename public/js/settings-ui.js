// Janela de configurações: nome, nível, objetivo, modelo e tutor.
import { $, el } from './dom.js';
import { app } from './app-state.js';
import { profile, settings } from './store.js';
import { LEVELS, levelOrDefault } from './levels.js';
import { isSoundOn } from './sfx-spec.js';
import { currentAdvice, onInstallChange, promptInstall } from './pwa.js';

const GOALS = [
  { id: 'consultorio', label: 'Consultório' },
  { id: 'diaadia', label: 'Dia a dia' },
  { id: 'ambos', label: 'Os dois' },
];
let draft = null;

function seg(container, items, value, onPick) {
  container.replaceChildren(...items.map((it) => {
    const b = el('button', it.id === value ? 'on' : '', it.label);
    b.type = 'button';
    b.addEventListener('click', () => { onPick(it.id); });
    return b;
  }));
}

function draw() {
  seg($('set-levels'), LEVELS, draft.level, (id) => { draft.level = id; draw(); });
  seg($('set-goals'), GOALS, draft.goal, (id) => { draft.goal = id; draw(); });
  $('set-level-hint').textContent = LEVELS.find((l) => l.id === draft.level).desc;
}

function drawInstall(a = currentAdvice()) {
  $('install-text').textContent = a.state === 'installed' ? 'O Say Ahh já está instalado neste aparelho.' : (a.text || 'Instale o Say Ahh para abrir em tela cheia, como um app.');
  $('install-btn').hidden = !a.button;
}

export function openSettings() {
  const p = profile.get();
  const s = settings.get();
  draft = { level: levelOrDefault(p.level), goal: p.goal };
  $('set-name').value = p.name;
  $('textModel').replaceChildren(...app.cfg.textModels.map((m) => { const o = el('option', '', m); o.value = m; return o; }));
  $('textModel').value = app.cfg.textModels.includes(s.textModel) ? s.textModel : app.cfg.defaults.textModel;
  $('tutorOn').checked = s.tutor !== false;
  $('soundOn').checked = isSoundOn(s);
  $('autoSuggest').checked = s.autoSuggest === true;
  draw();
  drawInstall();
  $('app-version').textContent = `Versão ${app.cfg.version || 'dev'}`;
  $('settings').showModal();
}

export function initSettings() {
  onInstallChange(drawInstall);
  $('install-btn').addEventListener('click', () => promptInstall());
  $('cancelSettings').addEventListener('click', () => $('settings').close());
  $('saveSettings').addEventListener('click', () => {
    const name = $('set-name').value.trim();
    profile.save({ name: name || profile.get().name, level: draft.level, goal: draft.goal });
    settings.save({ textModel: $('textModel').value, tutor: $('tutorOn').checked, sound: $('soundOn').checked, autoSuggest: $('autoSuggest').checked });
    $('settings').close();
    app.refresh();
  });
}
