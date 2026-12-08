export type NodeState = 'done' | 'current' | 'todo';
export interface PathNode {
  kind: 'lesson';
  lessonId: string;
  title: string;
  state: NodeState;
  offset: -1 | 0 | 1;
  wrongCount: number;
}
export interface ReviewNode {
  kind: 'review';
  count: number;
}

const ZIGZAG = [0, 1, 0, -1] as const;

/** Lộ trình bài của một khóa (spec 2026-12-08 mục 1): bài chưa xong đầu tiên là `current`. */
export function buildPath(
  lessons: readonly { id: string; title: string; completed: boolean }[],
  wrongByLesson: Record<string, number>,
  dueForCourse: number,
): Array<PathNode | ReviewNode> {
  const current = lessons.findIndex((l) => !l.completed);
  const nodes: Array<PathNode | ReviewNode> = lessons.map((l, i) => ({
    kind: 'lesson',
    lessonId: l.id,
    title: l.title,
    state: l.completed ? 'done' : i === current ? 'current' : 'todo',
    offset: ZIGZAG[i % 4]!,
    wrongCount: wrongByLesson[l.id] ?? 0,
  }));
  const lastDone = lessons.map((l) => l.completed).lastIndexOf(true);
  if (dueForCourse > 0 && lastDone >= 0) nodes.splice(lastDone + 1, 0, { kind: 'review', count: dueForCourse });
  return nodes;
}
