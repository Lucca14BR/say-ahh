// Tela "Início": saudação, curso, prática de hoje, próximas lições e a coluna de progresso.
import { $, esc, icon, mascot, dayPart } from './dom.js';
import { app } from './app-state.js';
import { profile, progress, review } from './store.js';
import { openReview } from './review-deck.js';
import { achievements, levelOf, dateKey } from './progress.js';
import { levelLabel } from './levels.js';
import { phraseOfTheDay } from './phrases.js';
import { withStatus, nextLesson } from './lessons-index.js';
import { speakText } from './voice.js';

const ACH_ICONS = { 'primeiros-passos': ['star', 'tone-yellow'], vocabulario: ['book-open', 'tone-blue'], 'na-consulta': ['stethoscope', 'tone-green'], falante: ['messages-square', 'tone-purple'], foco: ['target', ''], 'nivel-3': ['crown', ''] };

export function renderHome() {
  const root = $('screen-home');
  const p = profile.get();
  const prog = progress.get();
  const stats = progress.stats();
  const items = withStatus();
  const doneCount = items.filter((x) => x.status === 'done').length;
  const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;
  const next = nextLesson();
  const phrase = phraseOfTheDay(dateKey());
  const lvl = levelOf(prog.xp);
  const xpInLevel = prog.xp % 100;
  const rv = review.stats();
  const reviewNote = rv.total ? (rv.due ? `${rv.due} para rever hoje` : 'Tudo em dia!') : 'Seus erros viram cartões';
  const achs = achievements(stats);
  const shownAchs = [...achs.filter((a) => a.done), ...achs.filter((a) => !a.done)].slice(0, 3);

  const tiles = items.filter((x) => x.status !== 'done').slice(0, 4).map(({ lesson, status }, i) => `
    <button class="lesson-tile ${status}" data-lesson="${esc(lesson.id)}" type="button" ${status === 'locked' ? 'disabled' : ''}>
      <span class="lesson-number">${status === 'locked' ? icon('lock', 'btn-icon-sm') : doneCount + i + 1}</span>
      <span class="lesson-tile-copy"><strong>${esc(lesson.title)}</strong><span>${status === 'current' ? 'Próxima lição' : 'Bloqueada'}</span></span>
    </button>`).join('');

  root.innerHTML = `
  <div class="dashboard-layout">
    <div class="dashboard-main">
      <section class="welcome-banner">
        <div class="welcome-content">
          <p class="eyebrow">${dayPart()}</p>
          <h1>${esc(p.name)}!</h1>
          <p class="welcome-copy">Cada lição e cada conversa deixam você mais segura para atender em inglês. Vamos continuar?</p>
          <button class="home-continue" data-go-lesson type="button">${next ? 'Continuar lição' : 'Ver lições'} ${icon('arrow-right', 'btn-icon-sm')}</button>
        </div>
        <div class="welcome-guide" aria-hidden="true"><span class="mascot-bubble">Let's practice!</span>${mascot('reading', 'mascot-svg')}</div>
      </section>

      <section class="dashboard-section">
        <div class="dashboard-section-heading"><h2>Seu curso</h2><button type="button" data-screen-target="lessons">Ver todas ${icon('arrow-right', 'btn-icon-sm')}</button></div>
        <div class="language-grid">
          <article class="language-card">
            <div class="language-card-main">
              <span class="flag-us" role="img" aria-label="Bandeira dos Estados Unidos"></span>
              <span class="language-card-info"><strong>Inglês</strong><span>${esc(levelLabel(p.level))}</span></span>
            </div>
            <div class="home-progress-track"><div class="home-progress-fill" style="width:${pct}%"></div></div>
            <div class="home-progress-meta"><span>${doneCount} de ${items.length} lições</span><span>${pct}%</span></div>
            <p class="course-next-copy">${next ? `Próxima: ${esc(next.title)}` : 'Você concluiu todas as lições deste nível!'}</p>
            <button class="home-continue" data-go-lesson type="button">${next ? 'Continuar lição' : 'Ver lições'} ${icon('arrow-right', 'btn-icon-sm')}</button>
          </article>
          <button class="add-language-card" type="button" data-screen-target="lessons" data-focus="generate">
            <span class="plus">${icon('sparkles')}</span>
            <strong>Criar lição com IA</strong>
            <span>Escolha um tema, como "aparelho ortodôntico"</span>
          </button>
        </div>
      </section>

      <section class="dashboard-section">
        <div class="dashboard-section-heading"><h2>${icon('calendar')} Prática de hoje</h2></div>
        <div class="activity-grid">
          <button class="activity-card" type="button" data-screen-target="lessons"><span class="activity-icon tone-blue">${icon('book-open')}</span><span class="activity-copy"><strong>Lições</strong><span>Palavras, frases e mini diálogo</span></span></button>
          <button class="activity-card" type="button" data-chat="clinic"><span class="activity-icon tone-green">${icon('stethoscope')}</span><span class="activity-copy"><strong>Consulta no consultório</strong><span>Atenda a família em inglês</span></span></button>
          <button class="activity-card" type="button" data-chat="home"><span class="activity-icon tone-cyan">${icon('house')}</span><span class="activity-copy"><strong>Visita em casa</strong><span>Bate-papo do dia a dia</span></span></button>
          <button class="activity-card" type="button" data-review><span class="activity-icon tone-yellow">${icon('rotate-ccw')}</span><span class="activity-copy"><strong>Revisar cartões</strong><span>${reviewNote}</span></span></button>
          <button class="activity-card" type="button" data-screen-target="history"><span class="activity-icon tone-purple">${icon('history')}</span><span class="activity-copy"><strong>Histórico</strong><span>Revise conversas e correções</span></span></button>
        </div>
      </section>

      <section class="dashboard-section" id="section-continue">
        <div class="dashboard-section-heading"><h2>${icon('chart-no-axes-column-increasing')} Continue aprendendo</h2><button type="button" data-screen-target="lessons">Ver trilha ${icon('arrow-right', 'btn-icon-sm')}</button></div>
        <div class="lesson-strip">${tiles || '<p class="empty-note">Todas as lições deste nível estão concluídas.</p>'}</div>
      </section>
    </div>

    <aside class="dashboard-rail">
      <section class="rail-card">
        <div class="rail-streak">
          ${icon('flame', 'rail-streak-icon')}
          <span><strong class="rail-label">Sequência</strong><strong class="rail-value">${stats.streak} ${stats.streak === 1 ? 'dia' : 'dias'}</strong>
            <span class="rail-note">${stats.streak ? 'Continue amanhã para manter!' : 'Comece sua sequência hoje.'}</span></span>
          ${icon('chevron-right', 'btn-icon-sm')}
        </div>
        <div class="rail-divider"></div>
        <div class="xp-line">
          <span class="xp-gem">${icon('star')}</span>
          <span><strong class="rail-label">XP</strong><strong class="rail-value">${prog.xp}</strong><span class="xp-progress"><span style="width:${xpInLevel}%"></span></span></span>
          <strong class="xp-level">Nível ${lvl}</strong>
        </div>
      </section>

      <section class="rail-card" id="rail-achievements">
        <div class="rail-heading"><h2>Conquistas</h2><button type="button" data-screen-target="profile">Ver todas →</button></div>
        <div class="achievement-grid">
          ${shownAchs.map((a) => { const [ic, tone] = ACH_ICONS[a.id] || ['star', '']; return `<div class="achievement-card ${a.done ? '' : 'locked'}"><div class="achievement-icon ${a.done ? tone : ''}">${icon(ic)}</div><strong>${esc(a.title)}</strong><span>${esc(a.desc)}</span></div>`; }).join('')}
        </div>
      </section>

      <section class="rail-card daily-phrase" id="rail-daily-phrase">
        ${mascot('idea', 'daily-mascot')}
        <span>
          <strong class="rail-label">Mensagem do dia</strong>
          <blockquote><b>“${esc(phrase.en)}”</b><span class="rail-note">${esc(phrase.pt)}</span></blockquote>
          <button class="speak-mini" type="button" data-say="${esc(phrase.en)}">${icon('volume-2', 'btn-icon-sm')} Ouvir</button>
        </span>
      </section>

      <section class="rail-card" id="rail-stats">
        <div class="rail-heading"><h2>Estatísticas</h2><button type="button" data-screen-target="profile">Ver mais →</button></div>
        <div class="stats-grid">
          <div class="stat-mini"><span class="rail-label">Lições concluídas</span><strong class="rail-value">${stats.lessonsDone}</strong><span class="rail-note">no total</span></div>
          <div class="stat-mini"><span class="rail-label">Conversas</span><strong class="rail-value">${stats.sessions}</strong><span class="rail-note">encerradas</span></div>
        </div>
      </section>
    </aside>
  </div>`;
}

export function initHome() {
  $('screen-home').addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if ('review' in t.dataset) return openReview();
    if (t.dataset.lesson) return app.openLesson(t.dataset.lesson);
    if ('goLesson' in t.dataset) { const n = nextLesson(); return n ? app.openLesson(n.id) : app.go('lessons'); }
    if (t.dataset.chat) { app.startChat(t.dataset.chat); return app.go('chat'); }
    if (t.dataset.say) { t.disabled = true; speakText(t.dataset.say, { voiceReady: app.cfg?.voiceReady }).finally(() => { t.disabled = false; }); return; }
    if (t.dataset.screenTarget) app.go(t.dataset.screenTarget, { focus: t.dataset.focus });
  });
}
