// Balões da conversa. Usados na conversa ao vivo e no histórico (só leitura). O texto entra por textContent.
import { el, icon, timeNow } from './dom.js';

export const CHAR_UI = {
  emma: { av: 'av-mom', color: '#be185d', tint: '#fde2ee' },
  mark: { av: 'av-dad', color: '#1d4ed8', tint: '#dbeafe' },
  alex: { av: 'av-son', color: '#b45309', tint: '#fef3c7' },
  lily: { av: 'av-girl', color: '#6d28d9', tint: '#ede9fe' },
};
const FALLBACK_UI = { av: 'av-mom', color: '#475569', tint: '#e8eef7' };

const WAVE = `<div class="wave">${icon('volume-2')}<span class="bars"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></div>`;

export function addFamilyBubble(root, cfg, speaker, text, { time = timeNow() } = {}) {
  const c = cfg.characters[speaker] || { name: speaker, role: '' };
  const ui = CHAR_UI[speaker] || FALLBACK_UI;
  const wrap = el('div', 'msg-wrap lernly');
  const name = el('div', 'msg-name', c.role ? `${c.name} · ${c.role}` : c.name);
  name.style.color = ui.color;
  const row = el('div', 'msg-row');
  const avatar = el('span', 'msg-avatar');
  avatar.innerHTML = `<svg><use href="#${ui.av}"/></svg>`;
  const bubble = el('div', 'msg lernly');
  bubble.style.setProperty('--c', ui.color);
  bubble.appendChild(el('div', 'text', text));
  bubble.insertAdjacentHTML('beforeend', WAVE);
  if (time) bubble.appendChild(el('div', 'meta')).appendChild(el('span', '', time));
  row.append(avatar, bubble);
  wrap.append(name, row);
  root.appendChild(wrap);
  return bubble;
}

// Devolve { bubble, slot }: o slot fica logo abaixo e é onde o tutor mostra a correção quando ela chegar.
// unclear: palavras em que o Deepgram teve dúvida (só em mensagens faladas); onHear(word, button) toca cada uma.
export function addUserBubble(root, text, { fromMic = false, unclear = [], onHear, time = timeNow(), live = true } = {}) {
  const wrap = el('div', 'msg-wrap me');
  const row = el('div', 'msg-row');
  const bubble = el('div', 'msg me');
  bubble.appendChild(el('div', 'text', text));
  const meta = bubble.appendChild(el('div', 'meta'));
  if (time) meta.appendChild(el('span', '', time));
  if (live) meta.insertAdjacentHTML('beforeend', `<span class="tick">${icon('check-check')}</span>`);
  row.appendChild(bubble);
  wrap.appendChild(row);
  root.appendChild(wrap);

  if (fromMic) {
    const via = el('div', 'via');
    via.insertAdjacentHTML('afterbegin', icon('mic'));
    via.appendChild(el('span', '', 'falado no microfone'));
    root.appendChild(via);
  }
  if (unclear.length && onHear) {
    const box = el('div', 'unclear');
    box.appendChild(document.createTextNode('Soou pouco claro:'));
    unclear.forEach((u) => {
      const b = el('button', 'uw');
      b.type = 'button'; b.title = 'Ouvir como se fala';
      b.insertAdjacentHTML('afterbegin', icon('volume-2'));
      b.appendChild(document.createTextNode(u.word));
      b.addEventListener('click', () => onHear(u.word, b));
      box.appendChild(b);
    });
    root.appendChild(box);
  }
  const slot = el('div', 'tslot');
  root.appendChild(slot);
  return { bubble, slot };
}

// Narração: texto cinza em itálico, sem balão.
export function addNarration(root, text) {
  const node = el('div', 'narration', text);
  root.appendChild(node);
  return node;
}

// Link do Pexels só se o endereço for do próprio Pexels; senão vira texto simples.
function pexelsLink(text, href) {
  if (typeof href !== 'string' || !href.startsWith('https://www.pexels.com/')) return document.createTextNode(text);
  const a = el('a', '', text);
  a.href = href; a.target = '_blank'; a.rel = 'noopener';
  return a;
}

// Cartão de foto logo abaixo do balão, com o crédito exigido pelo Pexels. Só aceita fotos servidas pelo próprio app.
export function addPhoto(root, bubble, image) {
  if (!image || typeof image.url !== 'string' || !image.url.startsWith('/img/')) return false;
  const box = el('div', 'photo');
  const img = el('img');
  img.src = image.url;
  img.alt = image.alt || '';
  const cap = el('div', 'cap');
  cap.appendChild(document.createTextNode('Photo by '));
  cap.appendChild(pexelsLink(image.photographer || 'Pexels', image.photographerUrl));
  cap.appendChild(document.createTextNode(' · '));
  cap.appendChild(pexelsLink('Pexels', 'https://www.pexels.com/'));
  box.append(img, cap);
  const anchor = bubble.closest('.msg-wrap') || bubble;
  anchor.after(box);
  return true;
}
