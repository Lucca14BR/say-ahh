// Tela "Progresso": perfil, XP, conquistas e números.
import { $, esc, icon, mascot } from './dom.js';
import { app } from './app-state.js';
import { profile, progress } from './store.js';
import { achievements, levelOf } from './progress.js';
import { levelLabel } from './levels.js';
import { openSettings } from './settings-ui.js';

const ACH_ICONS = { 'primeiros-passos': ['star', 'tone-yellow'], vocabulario: ['book-open', 'tone-blue'], 'na-consulta': ['stethoscope', 'tone-green'], falante: ['messages-square', 'tone-purple'], foco: ['target', 'tone-yellow'], 'nivel-3': ['crown', 'tone-blue'] };

export function renderProfile() {
  const p = profile.get();
  const prog = progress.get();
  const stats = progress.stats();
  const achs = achievements(stats);
  const doneCount = achs.filter((a) => a.done).length;
  $('screen-profile').innerHTML = `
    <h1 class="screen-heading">Seu progresso</h1>
    <p class="screen-subtitle">Tudo fica salvo neste navegador.</p>
    <div class="profile-card">
      <div class="avatar-box">${mascot('avatar')}</div>
      <h2>${esc(p.name)}</h2>
      <span class="level-pill">${esc(levelLabel(p.level))}</span>
      <div class="stat-row">
        <div class="stat"><div class="num">${prog.xp}</div><div class="label">XP</div></div>
        <div class="stat"><div class="num">${stats.streak}</div><div class="label">${stats.streak === 1 ? 'dia seguido' : 'dias seguidos'}</div></div>
        <div class="stat"><div class="num">${levelOf(prog.xp)}</div><div class="label">nível de XP</div></div>
      </div>
      <div class="profile-xp"><div class="xp-progress"><span style="width:${prog.xp % 100}%"></span></div><small>${100 - (prog.xp % 100)} XP para o próximo nível</small></div>
    </div>
    <div class="home-section-title"><h2>Conquistas</h2><span class="screen-subtitle" style="margin:0">${doneCount} de ${achs.length}</span></div>
    <div class="profile-achievements">
      ${achs.map((a) => { const [ic, tone] = ACH_ICONS[a.id] || ['star', 'tone-blue']; return `<div class="achievement ${a.done ? '' : 'locked'}"><div class="achievement-icon ${tone}">${icon(a.done ? ic : 'lock')}</div><strong>${esc(a.title)}</strong><span>${esc(a.desc)}</span></div>`; }).join('')}
    </div>
    <div class="home-section-title"><h2>Estatísticas</h2></div>
    <div class="home-metrics" style="grid-template-columns: repeat(3, 1fr);">
      <div class="home-metric">${icon('book-open', 'ic tone-blue')}<strong>${stats.lessonsDone}</strong><span>lições concluídas</span></div>
      <div class="home-metric">${icon('languages', 'ic tone-purple')}<strong>${stats.words}</strong><span>palavras vistas</span></div>
      <div class="home-metric">${icon('messages-square', 'ic tone-green')}<strong>${stats.sessions}</strong><span>conversas</span></div>
    </div>
    <div class="profile-actions">
      <button type="button" data-screen-target="history">${icon('history')} Ver histórico de conversas</button>
      <button type="button" data-open="settings">${icon('settings-2')} Mudar nível e configurações</button>
    </div>`;
}

export function initProfile() {
  $('screen-profile').addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.screenTarget) app.go(t.dataset.screenTarget);
    if (t.dataset.open === 'settings') openSettings();
  });
}
