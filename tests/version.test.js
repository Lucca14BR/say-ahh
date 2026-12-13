import test from 'node:test';
import assert from 'node:assert/strict';
import { appVersion } from '../lib/version.js';

test('no Render a versão é o começo do commit', () => {
  assert.equal(appVersion({ RENDER_GIT_COMMIT: '4813777abcdef0123' }, () => 'zzzzzzz'), '4813777');
});

test('fora do Render usa o git local', () => {
  assert.equal(appVersion({}, () => '  6bfd8b1\n'), '6bfd8b1');
});

test('sem Render e sem git, devolve "dev"', () => {
  assert.equal(appVersion({}, () => { throw new Error('sem git'); }), 'dev');
  assert.equal(appVersion({}, () => ''), 'dev');
});

test('rejeita valores esquisitos (nada de espaços ou símbolos na tela)', () => {
  assert.equal(appVersion({ RENDER_GIT_COMMIT: '<script>' }, () => 'abc1234'), 'abc1234');
});
