import { contentPath, holdLink, releaseLink, webLink } from '../deep-link';

const WEB = 'https://learn.example';

describe('contentPath', () => {
  it.each([
    // link web https
    [`${WEB}/courses/c1`, '/course/c1'],
    [`${WEB}/courses/c1/lessons/l1`, '/course/c1/lesson/l1'],
    [`${WEB}/courses/c1/lessons/l1/practice`, '/course/c1/lesson/l1/practice'],
    [`${WEB}/courses/new`, '/course/new'],
    [`${WEB}/decks/d1`, '/deck/d1'],
    [`${WEB}/decks/d1/review`, '/deck-review?deck=d1'],
    [`${WEB}/decks/drafts`, '/flashcards-drafts'],
    [`${WEB}/decks/generate`, '/flashcards-generate'],
    // ứng dụng chat hay gắn thêm tham số và dấu gạch cuối
    [`${WEB}/decks/d1/?fbclid=abc#x`, '/deck/d1'],
    // scheme của app, cả dạng đường dẫn app lẫn dạng đường dẫn web
    ['learn://course/c1', '/course/c1'],
    ['learn://deck/d1', '/deck/d1'],
    ['learn://decks/d1', '/deck/d1'],
    ['learn:///deck/d1', '/deck/d1'],
    // Expo Go
    ['exp://192.168.1.2:8081/--/decks/d1', '/deck/d1'],
    // đường dẫn trần
    ['/courses/c1', '/course/c1'],
  ])('%s → %s', (incoming, expected) => {
    expect(contentPath(incoming)).toBe(expected);
  });

  it.each([
    'learn://reset-password?token=abc',
    'exp://192.168.1.2:8081',
    `${WEB}/courses`,
    `${WEB}/decks`,
    `${WEB}/settings`,
    '/',
    '',
    // mã lấy từ link đi thẳng vào URL API: chỉ nhận chữ, số, `-`, `_`
    `${WEB}/courses/../delete-account`,
    `${WEB}/decks/d1%2F..%2Fx`,
  ])('leaves %s to the router', (incoming) => {
    expect(contentPath(incoming)).toBeNull();
  });
});

describe('webLink', () => {
  it('builds a link the app can open again', () => {
    expect(webLink(WEB, 'courses', 'c1')).toBe(`${WEB}/courses/c1`);
    expect(contentPath(webLink(WEB, 'decks', 'd1'))).toBe('/deck/d1');
  });
});

describe('holdLink / releaseLink', () => {
  afterEach(() => {
    releaseLink(true);
    releaseLink(false);
  });

  it('keeps a link that arrives before sign-in and hands it over once', () => {
    releaseLink(false);
    holdLink('/deck/d1');
    expect(releaseLink(false)).toBeNull();
    expect(releaseLink(true)).toBe('/deck/d1');
    expect(releaseLink(true)).toBeNull();
  });

  it('does not keep a link that arrives while signed in', () => {
    releaseLink(true);
    holdLink('/deck/d1');
    releaseLink(false);
    expect(releaseLink(true)).toBeNull();
  });
});

describe('contentPath — link chia sẻ khoá học', () => {
  const token = 'AbC_123-xyz0987654321AB';
  it.each([
    `https://app.example.com/share/${token}`,
    `learn://share/${token}`,
    `exp://192.168.1.5:8081/--/share/${token}?x=1`,
  ])('mở màn nhận link: %s', (url) => {
    expect(contentPath(url)).toBe(`/share/${token}`);
  });
  it.each(['https://a.b/share/short', 'https://a.b/share/a%2Fb', 'https://a.b/share/../x'])(
    'bỏ qua token xấu: %s',
    (url) => expect(contentPath(url)).toBeNull(),
  );
});
