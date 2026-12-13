import test from 'node:test';
import assert from 'node:assert/strict';
import { geminiKeyProblem, isBadGeminiKey } from '../lib/gemini-client.js';

test('chave do AI Studio (AIza…) está certa', () => {
  assert.equal(geminiKeyProblem('AIzaSyExampleExampleExampleExampleExample1'), null);
});

test('chave do Google Cloud (AQ.…) é avisada: o Gemini só aceita chave do AI Studio', () => {
  const msg = geminiKeyProblem('AQ.Ab8RN6ExampleExampleExampleExampleExample');
  assert.match(msg, /aistudio\.google\.com\/apikey/);
  assert.match(msg, /AIza/);
  assert.ok(!msg.includes('Ab8RN6'), 'a mensagem nunca repete a chave');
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
