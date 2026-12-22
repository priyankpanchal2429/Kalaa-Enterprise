import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
const srcHtml = path.join(distDir, 'index.html');
const adminDir = path.join(distDir, 'admin');
const customerDir = path.join(distDir, 'customer');

const html = fs.readFileSync(srcHtml, 'utf8');
const adminPatched = html
  .replace('/manifest.webmanifest', '/manifest-admin.webmanifest')
  .replace('content="Kalaa Enterprise" id="app-title-meta"', 'content="Kalaa Admin" id="app-title-meta"')
  .replace('<title>Kalaa Enterprise</title>', '<title>Kalaa Admin</title>');

fs.mkdirSync(adminDir, { recursive: true });
fs.writeFileSync(path.join(adminDir, 'index.html'), adminPatched, 'utf8');

fs.mkdirSync(customerDir, { recursive: true });
fs.writeFileSync(path.join(customerDir, 'index.html'), html, 'utf8');

console.log('Generated dist/admin/index.html and dist/customer/index.html');
