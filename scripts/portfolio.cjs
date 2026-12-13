const { execFileSync } = require('node:child_process');
execFileSync(process.execPath, [process.env.npm_execpath, 'run', 'build'], {
  env: { ...process.env, VITE_PORTFOLIO: 'true' },
  stdio: 'inherit'
});
