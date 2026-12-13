// Confere as lições de um arquivo: node scripts/check-lessons.mjs public/js/lessons-beginner.js
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { validateLesson, VOCAB_COUNT } from '../public/js/lesson-schema.js';

const file = process.argv[2];
if (!file) { console.error('uso: node scripts/check-lessons.mjs <arquivo>'); process.exit(2); }
const mod = await import(pathToFileURL(resolve(file)).href);
const lessons = Object.values(mod).find(Array.isArray) || [];
let bad = 0;
const ids = new Set();
for (const l of lessons) {
  const errs = validateLesson(l);
  if (ids.has(l.id)) errs.push('id repetido');
  ids.add(l.id);
  console.log(`${errs.length ? 'ERRO' : 'ok  '} ${l.id}${errs.length ? ': ' + errs.join('; ') : ''}`);
  bad += errs.length;
}
console.log(`${lessons.length} lições, ${bad} problemas (cada uma tem ${VOCAB_COUNT} palavras)`);
process.exit(bad || !lessons.length ? 1 : 0);
