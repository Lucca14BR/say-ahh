// Janela "Resumo da conversa": aparece ao parar a consulta e fica salva no histórico.
import { $, el, mascot } from './dom.js';
import { reviewBox, expressionsBox, summaryText, copyText } from './review-ui.js';
import { app } from './app-state.js';

let loadToken = 0;

// data: { title, userMessages, corrections, expressions, xpGained, tutorOn }
// loadExpressions: () => Promise<[{en, pt}]>, só se ainda não há expressões; onExpressions(list) salva no histórico.
export function openSummary({ data, loadExpressions, onExpressions }) {
  const dlg = $('summary');
  const token = ++loadToken;
  const state = { expressions: data.expressions || [], load: data.expressions?.length ? 'ready' : (loadExpressions ? 'loading' : 'ready') };

  const head = el('div', 'sum-head');
  head.insertAdjacentHTML('afterbegin', mascot('celebrate'));
  const headText = el('div');
  const h = el('h2', '', 'Resumo da conversa'); h.id = 'summary-title';
  headText.append(h, el('p', '', `${data.title} · ${data.userMessages} ${data.userMessages === 1 ? 'mensagem sua' : 'mensagens suas'}`));
  head.appendChild(headText);

  const body = el('div', 'sum-body');
  const foot = el('div', 'sum-foot');

  const draw = () => {
    body.replaceChildren();
    if (data.xpGained > 0) body.appendChild(el('div', 'sum-xp', `+${data.xpGained} XP por esta conversa`));
    body.appendChild(reviewBox(data.corrections || [], { tutorOn: data.tutorOn }));
    body.appendChild(expressionsBox(state.expressions, state.load));
  };

  const copy = el('button', '', 'Copiar resumo');
  copy.type = 'button';
  copy.addEventListener('click', () => copyText(summaryText({ title: data.title, corrections: data.corrections, expressions: state.expressions }), copy));
  const hist = el('button', '', 'Ver no histórico');
  hist.type = 'button';
  hist.addEventListener('click', () => { dlg.close(); app.go('history', { open: data.id }); });
  const close = el('button', 'primary', 'Fechar');
  close.type = 'button';
  close.addEventListener('click', () => dlg.close());
  foot.append(copy, hist, close);

  dlg.replaceChildren(head, body, foot);
  draw();
  if (!dlg.open) dlg.showModal();

  if (state.load === 'loading') {
    loadExpressions().then((list) => {
      state.expressions = list; state.load = 'ready';
      onExpressions?.(list);
    }).catch(() => { state.load = 'error'; }).finally(() => { if (token === loadToken) draw(); });
  }
}
