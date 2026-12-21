/**
 * Hàng đợi của máy chủ (`/reviews/queue`) đã gồm câu hỏi **và** thẻ, nên không cộng thẻ lần nữa.
 * Dùng chung cho huy hiệu tab Ôn và màn Ôn để hai con số khớp nhau.
 */
export function reviewCounts(c: { mistakes: number; due: number; cards: number }) {
  return {
    questions: Math.max(0, c.due - c.cards),
    total: c.mistakes + Math.max(c.due, c.cards),
  };
}
