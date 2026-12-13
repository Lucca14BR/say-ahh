import test from 'node:test';
import assert from 'node:assert/strict';
import { stageActors, actorSvg, sceneBackground } from '../public/js/scene.js';

test('cena: só os personagens conhecidos aparecem, e a Lily é a menor', () => {
  const a = stageActors(['emma', 'mark', 'alex', 'lily', 'fantasma']);
  assert.deepEqual(a.map((x) => x.id), ['emma', 'mark', 'alex', 'lily']);
  const size = Object.fromEntries(a.map((x) => [x.id, x.size]));
  assert.ok(size.lily < size.alex && size.alex < size.emma && size.emma < size.mark);
});

test('cada personagem é um SVG com as duas bocas e sem texto solto', () => {
  for (const id of ['emma', 'mark', 'alex', 'lily']) {
    const svg = actorSvg(id);
    assert.match(svg, /^<svg class="actor-svg" viewBox="0 0 100 170"/);
    assert.match(svg, /class="m-smile"/);
    assert.match(svg, /class="m-talk"/);
    assert.ok(svg.trim().endsWith('</svg>'));
    assert.doesNotMatch(svg, /NaN|undefined/);
  }
  assert.equal(actorSvg('fantasma'), '');
});

test('fundos: consultório e casa são diferentes e válidos', () => {
  const clinic = sceneBackground('clinic');
  const home = sceneBackground('home');
  assert.notEqual(clinic, home);
  for (const svg of [clinic, home]) { assert.match(svg, /^<svg/); assert.doesNotMatch(svg, /NaN|undefined/); }
});
