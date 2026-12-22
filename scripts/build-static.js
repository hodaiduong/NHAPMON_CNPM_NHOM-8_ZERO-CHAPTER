const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'web-doc-truyen', 'public');
const output = path.join(root, 'dist');

fs.rmSync(output, { recursive: true, force: true });
fs.cpSync(source, output, { recursive: true });
fs.copyFileSync(path.join(source, 'admin.html'), path.join(output, 'index.html'));

console.log(`ZERO-CHAPTER static build created at ${output}`);
