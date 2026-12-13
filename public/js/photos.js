// Fotos das palavras (Pexels, pelo servidor). Sem chave ou sem foto, a tela mostra só o emoji.
import { PHOTO_QUERIES } from './lesson-photos.js';

// A busca da foto de uma palavra. Lição escrita à mão usa a tabela (null = palavra abstrata, sem foto).
// Lição da IA não está na tabela: só as palavras de objeto (pic) buscam a própria palavra.
export function photoQuery(lesson, vocab) {
  const table = PHOTO_QUERIES[lesson?.id];
  if (table && vocab.en in table) return table[vocab.en];
  return vocab.pic === true ? vocab.en.toLowerCase() : null;
}

const cache = new Map();   // busca -> Promise<{url, alt, photographer, photographerUrl, pageUrl} | null>

export function loadPhoto(query) {
  if (!query) return Promise.resolve(null);
  if (!cache.has(query)) {
    cache.set(query, fetch(`/api/image?q=${encodeURIComponent(query)}`)
      .then((r) => (r.ok ? r.json() : { image: null }))
      .then((d) => d.image || null)
      .catch(() => null));
  }
  return cache.get(query);
}

// Começa a buscar as fotos da lição antes da pessoa chegar nos cartões.
export function prefetchLesson(lesson) {
  for (const v of lesson.vocab || []) loadPhoto(photoQuery(lesson, v));
}
