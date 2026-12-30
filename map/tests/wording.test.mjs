import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
/** Not names of this page: the phone's own menu, and an example to search for. */
const OUTSIDE = ['Add to Home Screen', 'train Tampere'];

test('what the page tells people to press or open exists under that name', () => {
  const files = readdirSync(new URL('js/', root)).filter((name) => name.endsWith('.js')).map((name) => [name, read(`js/${name}`)]);
  const all = [...files.map(([, text]) => text), read('index.html')].join('\n');
  const missing = files.flatMap(([file, text]) => text.split('\n').filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
    .flatMap((line) => [...line.matchAll(/“([^”$]{2,60})”/g)].map((match) => match[1].replace(/[.,:?]$/, '')))
    .filter((name) => !OUTSIDE.includes(name) && ![`'${name}'`, `"${name}"`, `>${name}<`, `\`${name}\``, `'${name}, `, `'${name} (`, `' ${name}'`].some((written) => all.includes(written)))
    .map((name) => `${file}: ${name}`));
  assert.deepEqual(missing, []);
});
