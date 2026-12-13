// Tela "Histórico": as conversas guardadas, abertas só para leitura, com as correções e expressões de cada uma.
import { $, el, icon, mascot } from './dom.js';
import { post } from './api.js';
import { app } from './app-state.js';
import { history as store, settings } from './store.js';
import { levelLabel } from './levels.js';
import { CHAR_UI, addFamilyBubble, addUserBubble, addNarration, addPhoto } from './bubbles.js';
import { reviewBox, expressionsBox, summaryText, copyText } from './review-ui.js';

const when = (ms) => new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export function renderHistory() {
  const root = $('screen-history');
  const list = store.list();
  root.replaceChildren();
  root.appendChild(el('h1', 'screen-heading', 'Histórico'));
  root.appendChild(el('p', 'screen-subtitle', 'As últimas 40 conversas ficam guardadas neste navegador.'));
  if (!list.length) {
    const empty = el('div', 'hist-empty');
    empty.insertAdjacentHTML('afterbegin', mascot('sleep'));
    empty.append(el('h2', '', 'Nenhuma conversa ainda'), el('p', '', 'Quando você parar uma conversa, o resumo e tudo o que foi dito ficam salvos aqui.'));
    const go = el('button', 'btn-soft', 'Começar uma conversa'); go.type = 'button';
    go.addEventListener('click', () => app.go('chat'));
    empty.appendChild(go);
    root.appendChild(empty);
    return;
  }
  const wrap = el('div', 'hist-list');
  list.forEach((s) => {
    const card = el('button', 'hist-card'); card.type = 'button';
    const ic = el('span', 'hist-icon'); ic.innerHTML = icon(s.scenario === 'clinic' ? 'stethoscope' : 'house');
    const body = el('span', 'hist-body');
    body.append(el('strong', '', s.title), el('span', '', `${when(s.savedAt)} · ${s.userMessages} ${s.userMessages === 1 ? 'mensagem' : 'mensagens'} · ${s.corrections} ${s.corrections === 1 ? 'correção' : 'correções'}${s.level ? ' · ' + levelLabel(s.level) : ''}`));
    card.append(ic, body);
    card.insertAdjacentHTML('beforeend', icon('chevron-right'));
    card.addEventListener('click', () => openDetail(s.id));
    wrap.appendChild(card);
  });
  root.appendChild(wrap);
}

export function openDetail(id) {
  const s = store.get(id);
  const root = $('screen-history');
  if (!s) { renderHistory(); return; }
  root.replaceChildren();
  const box = el('div', 'hist-detail');

  const bar = el('div', 'hist-bar');
  const back = el('button', 'btn-soft'); back.type = 'button';
  back.insertAdjacentHTML('afterbegin', icon('arrow-left'));
  back.appendChild(document.createTextNode('Voltar'));
  back.addEventListener('click', renderHistory);
  const actions = el('div', 'actions');
  const copy = el('button', 'btn-soft', 'Copiar resumo'); copy.type = 'button';
  const del = el('button', 'btn-soft danger'); del.type = 'button';
  del.insertAdjacentHTML('afterbegin', icon('trash-2'));
  del.appendChild(document.createTextNode('Apagar'));
  del.addEventListener('click', () => {
    if (!confirm('Apagar esta conversa do histórico? Isso não pode ser desfeito.')) return;
    store.remove(id);
    renderHistory();
  });
  actions.append(copy, del);
  bar.append(back, actions);

  box.append(bar, el('h1', '', s.title), el('div', 'hist-sub', `${when(s.savedAt)} · ${s.userMessages} ${s.userMessages === 1 ? 'mensagem sua' : 'mensagens suas'}${s.level ? ' · ' + levelLabel(s.level) : ''}`));

  const state = { expressions: s.expressions };
  const review = reviewBox(s.corrections, { tutorOn: settings.get().tutor !== false });
  const exprHolder = el('div');
  const drawExpr = (mode = 'ready') => {
    exprHolder.replaceChildren(expressionsBox(state.expressions, mode));
    if (!state.expressions.length && mode === 'ready' && s.userMessages > 0) {
      const ask = el('button', 'btn-soft', 'Sugerir expressões com IA'); ask.type = 'button';
      ask.addEventListener('click', async () => {
        drawExpr('loading');
        try {
          const { expressions } = await post('/api/summary', {
            history: s.entries.map(({ speaker, text }) => ({ speaker, text })).slice(-40), level: s.level, scenario: s.scenario, textModel: settings.get().textModel,
          });
          state.expressions = expressions;
          store.update(id, { expressions });
          drawExpr();
        } catch { drawExpr('error'); }
      });
      exprHolder.firstChild.appendChild(ask);
    }
  };
  drawExpr();
  copy.addEventListener('click', () => copyText(summaryText({ title: s.title, corrections: s.corrections, expressions: state.expressions }), copy));
  box.append(review, exprHolder);

  const logEl = el('div', 'hist-log');
  s.entries.forEach((e) => {
    if (e.speaker === 'user') addUserBubble(logEl, e.text, { time: null, live: false });
    else if (e.speaker === 'narrator') addNarration(logEl, `* ${e.text.replace(/^\*\s*|\s*\*$/g, '')} *`);
    else {
      const bubble = addFamilyBubble(logEl, app.cfg, e.speaker, e.text, { time: null });
      if (e.photo) addPhoto(logEl, bubble, e.photo);
    }
  });
  box.append(el('h3', '', 'Conversa'), logEl);
  root.appendChild(box);
  root.scrollTop = 0;
}

export { CHAR_UI };
