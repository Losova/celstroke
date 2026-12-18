// Build separately so packaging the desktop app never picks up the school UI.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
require('./notices.cjs');
const client = path.resolve(__dirname, '../client');
const out = path.resolve(client, '../release/Celstroke School');
execFileSync(process.execPath, [
  path.resolve(client, '../node_modules/vite/bin/vite.js'), 'build',
  '--base', './', '--outDir', out, '--emptyOutDir'
], {
  cwd: client, stdio: 'inherit',
  env: { ...process.env, VITE_PORTFOLIO: 'true', VITE_SCHOOL: 'true' }
});
// Local files cannot depend on module requests across opaque file origins.
// The client already emits one self-contained IIFE.
const index = path.join(out, 'index.html');
const html = fs.readFileSync(index, 'utf8');
if (html.match(/<script type="module"/g)?.length !== 1) throw Error('Check school bundle format');
fs.writeFileSync(index, html.replace('<script type="module"', '<script defer').replaceAll(' crossorigin', ''));
for (const name of ['terms.html', 'privacy.html']) {
  const file = path.join(out, name);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('href="./"', 'href="./index.html"'));
}
fs.copyFileSync(path.join(client, '../docs/School Macs.txt'), path.join(out, 'Start Here.txt'));
