const path = require('node:path');
const fs = require('node:fs');

module.exports = {
  apps: [{
    name: 'doubao-image-server',
    cwd: __dirname,
    script: path.join(__dirname, 'backend/dist/backend/src/index.js'),
    // 本机统一 Node 24；别的机器上用 PATH 里的 node（需要 Node 22+）
    interpreter: process.env.TU_NODE || (fs.existsSync('/usr/local/node24/bin/node') ? '/usr/local/node24/bin/node' : 'node'),
    env: { NODE_ENV: 'production', TU_PORT: '19897', TU_PUBLIC_BASE: 'https://tu.xfeixie.com' },
    max_memory_restart: '300M',
    kill_timeout: 5000,
  }],
};
