import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown';

describe('renderMarkdown trích dẫn', () => {
  it('biến [n] thành link tới nguồn n, giữ link [n](url) và code', () => {
    const { html } = renderMarkdown('Ý chính [2]. Xem [3](https://x.dev). `[4]`');
    expect(html).toContain('<a href="#nguon-2">[2]</a>');
    expect(html).toContain('<a href="https://x.dev">3</a>');
    expect(html).toContain('<code>[4]</code>');
  });
});
