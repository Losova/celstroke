const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const lock = require('../package-lock.json');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').trim();
const notices = ['Celstroke | Third party notices', 'This inventory includes installed runtime and optional components. Availability varies by platform. Electron distributions also carry Chromium notices.'];
for (const [dir, pkg] of Object.entries(lock.packages)) {
  if (!dir.includes('node_modules/') || pkg.link || (pkg.dev && dir !== 'node_modules/electron')) continue;
  const folder = path.join(root, dir);
  if (!fs.existsSync(folder) && pkg.optional) continue;
  const files = fs.readdirSync(folder, { withFileTypes: true })
    .filter(entry => entry.isFile() && /^(licen[cs]e|notice|copying)([.-]|$)/i.test(entry.name))
    .map(entry => entry.name).sort();
  const name = dir.split('node_modules/').pop();
  if (!files.length) {
    if (['canvas','saxes'].includes(name)) continue; // Node DOM adapters excluded from the browser build.
    throw new Error('Missing dependency notice for ' + name);
  }
  notices.push(name + ' ' + pkg.version, ...files.map(file => read(path.join(dir, file))));
}
const output = path.join(root, 'client/public');
fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(path.join(output, 'notices.txt'), notices.join('\n\n') + '\n');
fs.copyFileSync(path.join(root, 'LICENSE'), path.join(output, 'license.txt'));
