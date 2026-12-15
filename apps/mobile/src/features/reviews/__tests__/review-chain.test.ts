import { finishAction, nextReviewHref, reviewChain, stepHref } from '../review-chain';

it('reviewChain: thứ tự lỗi sai → đến hạn → thẻ, bỏ phần 0 mục', () => {
  expect(reviewChain({ mistakes: 6, due: 3, cards: 2 })).toEqual(['mistakes', 'due', 'cards']);
  expect(reviewChain({ mistakes: 0, due: 3, cards: 2 })).toEqual(['due', 'cards']);
  expect(reviewChain({ mistakes: 0, due: 0, cards: 0 })).toEqual([]);
});

it('stepHref mang các bước còn lại trong ?then=', () => {
  expect(stepHref('mistakes', ['due', 'cards'])).toEqual({
    pathname: '/mistakes',
    params: { then: 'due,cards' },
  });
  expect(stepHref('cards', [])).toEqual({ pathname: '/deck-review', params: {} });
});

it('nextReviewHref: bước kế tiếp hoặc null', () => {
  expect(nextReviewHref('due,cards')).toEqual({ pathname: '/review', params: { then: 'cards' } });
  expect(nextReviewHref('cards')).toEqual({ pathname: '/deck-review', params: {} });
  expect(nextReviewHref(undefined)).toBeNull();
  expect(nextReviewHref('')).toBeNull();
  expect(nextReviewHref('rác')).toBeNull();
});

it('finishAction: còn bước thì "Tiếp tục ôn", hết thì giữ nút cũ', () => {
  const fallback = { label: 'Về Thẻ', onPress: jest.fn() };
  expect(finishAction(null, fallback)).toBe(fallback);
  const replace = jest.fn();
  const a = finishAction({ pathname: '/review', params: {} }, fallback, replace);
  expect(a.label).toBe('Tiếp tục ôn');
  a.onPress();
  expect(replace).toHaveBeenCalledWith({ pathname: '/review', params: {} });
});
