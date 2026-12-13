// Instalar o Say Ahh como app: service worker, botão "Instalar" (Android/Chrome) e instruções para iPhone.
let deferred = null;
const listeners = new Set();

// Pura: decide o que mostrar. text só quando não há botão.
export function installAdvice({ installed, canPrompt, ios }) {
  if (installed) return { state: 'installed', button: false };
  if (canPrompt) return { state: 'prompt', button: true };
  if (ios) return { state: 'ios', button: false, text: 'No iPhone: toque em Compartilhar (o quadrado com a seta) e depois em "Adicionar à Tela de Início".' };
  return { state: 'manual', button: false, text: 'Abra o menu do navegador (os três pontinhos) e escolha "Instalar app" ou "Adicionar à tela inicial".' };
}

const isInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const currentAdvice = () => installAdvice({ installed: isInstalled(), canPrompt: Boolean(deferred), ios: isIos() });
export const onInstallChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const notify = () => listeners.forEach((fn) => fn(currentAdvice()));

export async function promptInstall() {
  if (!deferred) return false;
  const ev = deferred;
  deferred = null;
  ev.prompt();
  const { outcome } = await ev.userChoice.catch(() => ({ outcome: 'dismissed' }));
  notify();
  return outcome === 'accepted';
}

export function initPwa() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('/sw.js').catch(() => {});
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; notify(); });
  window.addEventListener('appinstalled', () => { deferred = null; notify(); });
}
