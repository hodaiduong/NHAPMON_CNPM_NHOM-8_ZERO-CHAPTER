const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const frontend = path.join(root, 'frontend');
const admin = path.join(root, 'web-doc-truyen', 'public', 'admin.html');
const output = path.join(root, 'dist');

fs.rmSync(output, { recursive: true, force: true });
fs.cpSync(frontend, output, { recursive: true });
fs.copyFileSync(admin, path.join(output, 'admin.html'));

console.log(`ZERO-CHAPTER static build created at ${output}`);
