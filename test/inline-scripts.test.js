const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const htmlFiles = fs.readdirSync(root)
  .filter((name) => name.toLowerCase().endsWith('.html'))
  .sort();

function isJavaScriptScript(attributes) {
  if (/(?:^|\s)src\s*=/i.test(attributes)) return false;

  const typeMatch = attributes.match(/\btype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  if (!typeMatch) return true;

  const type = (typeMatch[1] || typeMatch[2] || typeMatch[3] || '')
    .trim()
    .toLowerCase();

  if (type === 'module') return true;
  return [
    'text/javascript',
    'application/javascript',
    'text/ecmascript',
    'application/ecmascript',
    'application/x-javascript',
  ].includes(type);
}

test('all inline JavaScript in root HTML files parses successfully', async (t) => {
  assert.ok(htmlFiles.length > 0, 'expected HTML files in the repository root');

  let checkedScripts = 0;

  for (const file of htmlFiles) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const scriptTag = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
    let match;

    while ((match = scriptTag.exec(html)) !== null) {
      const [, attributes, code] = match;
      if (!isJavaScriptScript(attributes)) continue;

      const isModule = /\btype\s*=\s*(?:"module"|'module'|module)/i.test(attributes);
      const moduleBody = isModule
        ? code.replace(/^\s*import\s+(?:[^'";]*?\s+from\s*)?['"][^'"]+['"]\s*;?\s*/gm, '')
        : code;
      const compilableCode = isModule ? '(async () => {\n' + moduleBody + '\n})()' : code;
        : code;
      const compilableCode = isModule ? `(async () => {\\n${moduleBody}\\n})()` : code;

      checkedScripts += 1;
      await t.test(`${file} inline script #${checkedScripts}`, () => {
        assert.doesNotThrow(
          () => new vm.Script(compilableCode, { filename: file }),
          `JavaScript syntax error in ${file}`,
        );
      });
    }
  }

  assert.ok(checkedScripts > 0, 'expected at least one inline JavaScript block');
});
