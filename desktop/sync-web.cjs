'use strict';

const fs = require('node:fs');
const path = require('node:path');

const srcDist = path.join(__dirname, '..', 'dist');
const dstDist = path.join(__dirname, 'dist');

if (!fs.existsSync(path.join(srcDist, 'index.html'))) {
  console.error('Root dist/index.html not found. Run `npm run build` in the repository root first.');
  process.exit(1);
}

fs.rmSync(dstDist, { recursive: true, force: true });
fs.cpSync(srcDist, dstDist, { recursive: true });
console.log(`Synced ${srcDist} -> ${dstDist}`);
