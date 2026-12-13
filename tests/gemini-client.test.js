import test from 'node:test';
import assert from 'node:assert/strict';
import { geminiKeyProblem, isBadGeminiKey, rejectedKeyMessage } from '../lib/gemini-client.js';

test('chave do AI Studio (AIza…) está certa', () => {
  assert.equal(geminiKeyProblem('AIzaSyExampleExampleExampleExampleExample1'), null);
});

test('o prefixo da chave não decide nada: AQ. também passa no aviso de formato', () => {
  assert.equal(geminiKeyProblem('AQ.Ab8RN6ExampleExampleExampleExampleExample'), null);
});

test('chave recusada pelo Gemini: a mensagem diz que pode ter sido desativada e como criar outra, sem repetir a chave', () => {
  const msg = rejectedKeyMessage();
  assert.match(msg, /aistudio\.google\.com\/apikey/);
  assert.match(msg, /desativ/);
  assert.match(msg, /GEMINI_API_KEY/);
});

test('chave vazia, com aspas ou com espaço é avisada', () => {
  assert.match(geminiKeyProblem(''), /aistudio/);
  assert.match(geminiKeyProblem('"AIzaSyExampleExampleExampleExampleExample1"'), /aspas/);
  assert.match(geminiKeyProblem('AIzaSy Example'), /espaço/);
});

test('erro 401/403 do Gemini vira "chave recusada"; outros erros não', () => {
  assert.ok(isBadGeminiKey({ status: 401 }));
  assert.ok(isBadGeminiKey({ status: 403 }));
  assert.ok(isBadGeminiKey({ message: '{"error":{"code":401,"status":"UNAUTHENTICATED"}}' }));
  assert.ok(!isBadGeminiKey({ status: 429 }));
  assert.ok(!isBadGeminiKey(new Error('rede caiu')));
  assert.ok(!isBadGeminiKey(null));
});
