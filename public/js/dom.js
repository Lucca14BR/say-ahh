// Ajudantes pequenos de tela. Texto que vem da IA entra sempre por textContent, nunca como HTML.
export const $ = (id) => document.getElementById(id);

export function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

export const icon = (name, cls = 'ic') => `<svg class="${cls}" aria-hidden="true"><use href="/icons.svg#i-${name}"/></svg>`;
export const mascot = (name, cls = '') => `<img class="${cls}" src="/mascots/${name}.png" alt="">`;

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

// Monta um botão com ícone + texto sem usar innerHTML com texto de fora.
export function button(cls, iconName, label, onClick) {
  const b = el('button', cls);
  b.type = 'button';
  if (iconName) b.insertAdjacentHTML('afterbegin', icon(iconName));
  if (label) b.appendChild(document.createTextNode(label));
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

export const timeNow = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const dayPart = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

// Escapa texto para usar dentro de uma string HTML (nome da usuária, lições criadas pela IA).
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Com uma tela cheia aberta (missão, primeiro acesso) o resto da página sai do Tab e do leitor de tela.
export function lockBackground(on) {
  document.querySelectorAll('#sidebar, #app > header, #content, #mobile-tabbar').forEach((n) => { n.inert = on; });
}
