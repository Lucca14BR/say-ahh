// Quais lições a usuária vê, em que ordem e quais estão liberadas.
import { lessonsFor } from './lessons-data.js';
import { orderLessons } from './progress.js';
import { profile, progress, customLessons } from './store.js';
import { upgradeLesson } from './lesson-schema.js';

// As lições escritas à mão vêm primeiro (na ordem do objetivo escolhido); as criadas pela IA entram no fim.
export function currentLessons() {
  const { level, goal } = profile.get();
  return [...orderLessons(lessonsFor(level), goal), ...customLessons.list(level).map(upgradeLesson)];
}

// Cada lição ganha um estado: done, current (a próxima) ou locked. Libera em sequência.
export function withStatus(lessons = currentLessons()) {
  const { level } = profile.get();
  const done = new Set(progress.completedIds(level));
  let currentSeen = false;
  return lessons.map((lesson) => {
    if (done.has(lesson.id)) return { lesson, status: 'done' };
    if (!currentSeen) { currentSeen = true; return { lesson, status: 'current' }; }
    return { lesson, status: 'locked' };
  });
}

export const nextLesson = () => withStatus().find((x) => x.status === 'current')?.lesson || null;
export const findLesson = (id) => currentLessons().find((l) => l.id === id) || null;
