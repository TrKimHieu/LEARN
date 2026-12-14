import { citeParts, orderedSources as ordered } from '@/lib/citations';

it('tách số trích dẫn, giữ link [n](url) và chữ thường', () => {
  expect(citeParts('Quang hợp [1]. Xem [2](https://x) và [12].')).toEqual([
    'Quang hợp ',
    1,
    '. Xem [2](https://x) và ',
    12,
    '.',
  ]);
  expect(citeParts('Không trích')).toEqual(['Không trích']);
});

it('đánh số nguồn theo sourceChunkIds, bỏ đoạn đã mất', () => {
  const src = (chunkId: string) => ({
    chunkId,
    documentId: 'd',
    filename: 'a.pdf',
    pageFrom: 1,
    pageTo: 1,
    headingPath: null,
    excerpt: 'x',
    truncated: false,
  });
  expect(
    ordered([src('b'), src('a')], ['a', 'gone', 'b']).map((x) => [x.source.chunkId, x.n]),
  ).toEqual([
    ['a', 1],
    ['b', 3],
  ]);
});
