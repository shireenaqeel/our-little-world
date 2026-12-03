// Expo's web export puts fonts and images from packages under
// dist/assets/node_modules/. Static hosts (Cloudflare Pages included) skip any
// folder named node_modules on upload, so those files would 404 in production.
// This moves them to dist/assets/vendor/ and rewrites the references.
const fs = require('node:fs');
const path = require('node:path');

const dist = path.join(__dirname, '..', '..', 'dist');
const from = path.join(dist, 'assets', 'node_modules');
const to = path.join(dist, 'assets', 'vendor');

if (!fs.existsSync(from)) {
  console.log('no assets/node_modules to relocate');
  process.exit(0);
}
fs.rmSync(to, { recursive: true, force: true });
fs.renameSync(from, to);

let rewritten = 0;
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.(js|html|json|css)$/.test(entry.name)) {
      const text = fs.readFileSync(file, 'utf8');
      if (text.includes('/assets/node_modules/')) {
        fs.writeFileSync(file, text.split('/assets/node_modules/').join('/assets/vendor/'));
        rewritten++;
      }
    }
  }
};
walk(dist);
console.log(`relocated package assets to assets/vendor (${rewritten} files updated)`);
