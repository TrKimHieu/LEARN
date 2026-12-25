import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { LANGUAGES } from '../languages';
import { SERVER_TEXTS } from '../server-text';

const SRC = join(__dirname, '../..');

/** Mọi câu tiếng Việt đưa vào `tr('…')` trong mã nguồn. */
function usedKeys(): Set<string> {
  const keys = new Set<string>(SERVER_TEXTS);
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && node.expression.getText() === 'tr') {
      const [first] = node.arguments;
      if (first && ts.isStringLiteralLike(first)) keys.add(first.text);
    }
    ts.forEachChild(node, visit);
  };
  for (const entry of readdirSync(SRC, { recursive: true, withFileTypes: true })) {
    if (!/\.tsx?$/.test(entry.name) || entry.parentPath.includes('__tests__')) continue;
    const text = readFileSync(join(entry.parentPath, entry.name), 'utf8');
    if (!text.includes('tr(')) continue;
    const kind = entry.name.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    visit(ts.createSourceFile(entry.name, text, ts.ScriptTarget.Latest, true, kind));
  }
  return keys;
}

const params = (s: string) => [...new Set([...s.matchAll(/\{(\d+)/g)].map((m) => m[1]))].sort();
const keys = usedKeys();

test.each(LANGUAGES.filter((l) => l.code !== 'vi').map((l) => l.code))(
  '%s: đủ câu, không thừa, giữ nguyên tham số',
  (code) => {
    const messages = JSON.parse(
      readFileSync(join(__dirname, `../messages/${code}.json`), 'utf8'),
    ) as Record<string, string>;
    expect([...keys].filter((k) => !messages[k]?.trim())).toEqual([]);
    expect(Object.keys(messages).filter((k) => !keys.has(k))).toEqual([]);
    expect(
      Object.keys(messages).filter((k) => `${params(k)}` !== `${params(messages[k]!)}`),
    ).toEqual([]);
  },
);
