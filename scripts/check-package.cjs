const { listPackage } = require('@electron/asar');
const path = require('node:path');
const server = require('../server/package.json');

module.exports = async function checkPackage({ appOutDir, electronPlatformName, packager }) {
  const resources = electronPlatformName === 'darwin'
    ? path.join(appOutDir, packager.appInfo.productFilename + '.app', 'Contents', 'Resources')
    : path.join(appOutDir, 'resources');
  const entries = new Set(listPackage(path.join(resources, 'app.asar'))
    .map(file => file.split(path.sep).join('/').replace(/^\//, '')));
  for (const file of ['desktop/main.cjs', 'client/dist/index.html', 'client/dist/notices.txt',
    'client/dist/license.txt', 'client/dist/privacy.html', 'client/dist/terms.html', 'server/src/index.js',
    ...Object.keys(server.dependencies).map(name => 'node_modules/' + name + '/package.json')]) {
    if (!entries.has(file)) throw new Error('Missing desktop runtime file: ' + file);
  }
  for (const file of entries) {
    if (/^(server\/(data|uploads)(\/|$)|\.env($|\.))/.test(file)) {
      throw new Error('Unexpected local data in the desktop package.');
    }
  }
  console.log('Verified packaged client, server and runtime dependencies.');
};
