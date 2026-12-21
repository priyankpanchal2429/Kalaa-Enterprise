import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
const srcHtml = path.join(distDir, 'index.html');
const adminDir = path.join(distDir, 'admin');
const adminHtml = path.join(adminDir, 'index.html');

const html = fs.readFileSync(srcHtml, 'utf8');
const patched = html
  .replace('/manifest.webmanifest', '/manifest-admin.webmanifest')
  .replace('content="Kalaa Enterprise" id="app-title-meta"', 'content="Kalaa Admin" id="app-title-meta"')
  .replace('<title>Kalaa Enterprise</title>', '<title>Kalaa Admin</title>');

fs.mkdirSync(adminDir, { recursive: true });
fs.writeFileSync(adminHtml, patched, 'utf8');
console.log('Generated dist/admin/index.html with manifest-admin.webmanifest');
