import { describe, expect, it } from 'vitest';
import { findTerms } from '../glossary';

const c = (term: string, aliases: string[] = []) => ({ term, aliases });
const hits = (text: string, list: ReturnType<typeof c>[]) =>
  findTerms(text, list).map((m) => text.slice(m.start, m.end));

describe('findTerms', () => {
  it('khớp trọn từ, không phân biệt hoa thường, kể cả tên khác', () => {
    expect(hits('Lục lạp là gì? DNA ở đâu?', [c('lục lạp'), c('ADN', ['DNA'])])).toEqual([
      'Lục lạp',
      'DNA',
    ]);
    expect(hits('Các tế bàoo', [c('tế bào')])).toEqual([]);
  });

  it('ưu tiên thuật ngữ dài và không chồng nhau', () => {
    expect(hits('Màng tế bào', [c('tế bào'), c('màng tế bào')])).toEqual(['Màng tế bào']);
  });
});
