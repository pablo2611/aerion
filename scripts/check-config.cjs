const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), ts = require('typescript');
const src = path.join(__dirname, '../src/');
const i18n = { t: text => text, lang: 'es' };
function load(file, imports = {}, globals = {}) {
  imports = { '../i18n': i18n, ...imports };
  const code = ts.transpileModule(fs.readFileSync(src + file, 'utf8').replaceAll('import.meta.env.BASE_URL', '"/"'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  new Function('require', 'exports', ...Object.keys(globals), code)(id => imports[id], exports, ...Object.values(globals));
  return exports;
}
const content = load('data/content.ts');
const store = {};
const window = { location: { search: '', origin: 'https://example.test', pathname: '/aerion/' }, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } } };
const saved = load('data/savedConfig.ts', { './content': content }, { window });
const design = { paint: 'crimson', finish: 'satin', wheel: 'vector', wheelFinish: 'black', signature: 'solar', interior: 'oxide', caliper: 'titanium' };

assert.deepEqual(saved.decodeConfig(saved.encodeConfig(design)), design);
assert.deepEqual(saved.decodeConfig('crimson.<script>.vector'), { paint: 'crimson', wheel: 'vector' }, 'Unknown ids are ignored');
assert.deepEqual(saved.decodeConfig(''), {});
saved.saveConfig(design);
assert.deepEqual(saved.loadConfig(), design, 'The design survives a reload');
const link = new URL(saved.configLink({ ...design, paint: 'pearl' }));
window.location.search = link.search;
assert.equal(saved.loadConfig().paint, 'pearl', 'A shared link wins over the saved design');
window.localStorage.getItem = () => { throw Error('blocked'); }; window.location.search = '';
assert.deepEqual(saved.loadConfig(), {}, 'Blocked storage must not break the page');
assert.equal(content.configPrice(design), 148900 + 1400 + 1900 + 1900 + 2900 + 750);
console.log('PASS: configuration save, share link, validation and price');

const ids = content.CHAPTERS.map(c => c.id);
assert.deepEqual(ids, [...content.CHAPTER_IDS]);
for (const link of content.NAV_LINKS) assert.ok(ids.includes(link.id), `Broken navigation link: ${link.id}`);
console.log('PASS: chapters and navigation targets');
