import test from 'node:test';
import assert from 'node:assert/strict';
import { installAdvice } from '../public/js/pwa.js';

test('já instalado: só avisa', () => {
  assert.deepEqual(installAdvice({ installed: true, canPrompt: true, ios: false }), { state: 'installed', button: false });
});

test('Android/Chrome com pedido de instalação: mostra o botão', () => {
  assert.deepEqual(installAdvice({ installed: false, canPrompt: true, ios: false }), { state: 'prompt', button: true });
});

test('iPhone: sem botão, ensina Compartilhar > Adicionar à Tela de Início', () => {
  const a = installAdvice({ installed: false, canPrompt: false, ios: true });
  assert.equal(a.state, 'ios');
  assert.equal(a.button, false);
  assert.match(a.text, /Compartilhar/);
  assert.match(a.text, /Tela de Início/);
});

test('outros navegadores: instrução pelo menu', () => {
  const a = installAdvice({ installed: false, canPrompt: false, ios: false });
  assert.equal(a.state, 'manual');
  assert.match(a.text, /menu/i);
});
