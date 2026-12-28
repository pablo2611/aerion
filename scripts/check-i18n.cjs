const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), ts = require('typescript');
const root = path.join(__dirname, '../src');
const keys = new Set();
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(file); continue; }
    if (!/\.tsx?$/.test(file)) continue;
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    (function visit(node) {
      if (ts.isCallExpression(node) && node.expression.getText() === 't' && ts.isStringLiteralLike(node.arguments[0])) keys.add(node.arguments[0].text);
      ts.forEachChild(node, visit);
    })(source);
  }
})(root);
const dictionaries = Object.fromEntries(['en', 'pt', 'fr', 'de'].map(id => [id, JSON.parse(fs.readFileSync(path.join(root, `locales/${id}.json`), 'utf8'))]));
const holes = text => (text.match(/\{\w\}/g) ?? []).sort().join();
let missing = 0;
for (const [id, words] of Object.entries(dictionaries)) {
  for (const key of keys) {
    if (words[key] === undefined) { console.error(`${id}: missing "${key}"`); missing++; }
    else assert.equal(holes(words[key]), holes(key), `${id}: placeholders differ in "${key}"`);
  }
  for (const key of Object.keys(words)) if (!keys.has(key)) console.warn(`${id}: unused "${key}"`);
}
assert.equal(missing, 0, `${missing} missing translations`);
console.log(`PASS: ${keys.size} texts in ${Object.keys(dictionaries).length + 1} languages`);
