import fs from 'node:fs';
import vm from 'node:vm';

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('i18n.js', 'utf8'), ctx);
const d = ctx.window.TRIPTRAIL_I18N;

const html = fs.readFileSync('index.html', 'utf8');
const app = fs.readFileSync('app.js', 'utf8');
const themes = fs.existsSync('themes.js') ? fs.readFileSync('themes.js', 'utf8') : '';
const effects = fs.existsSync('effects.js') ? fs.readFileSync('effects.js', 'utf8') : '';

const used = new Set(
  [...html.matchAll(/data-i18n(?:-placeholder|-title|-aria-label|-label)?="([^"]+)"/g)].map(m => m[1])
);
for (const src of [app, themes, effects]) {
  for (const m of src.matchAll(/(?<![A-Za-z0-9_])(?:t|tFn)\('([^']+)'/g)) used.add(m[1]);
  for (const m of src.matchAll(/(?:labelKey|nameKey|descKey):\s*'([^']+)'/g)) used.add(m[1]);
}

let failed = false;
for (const lang of ['zh', 'en']) {
  const keys = new Set(Object.keys(d[lang]));
  const missing = [...used].filter(k => !keys.has(k));
  console.log(lang, 'keys', keys.size, 'used', used.size, 'missing', missing);
  if (missing.length) failed = true;
}
if (failed) process.exit(1);
