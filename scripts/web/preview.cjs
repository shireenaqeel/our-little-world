// Serves the production web build (dist/) locally the way Cloudflare Pages
// will: the "/*" security headers from dist/_headers, and index.html for any
// path that isn't a file, so deep links and reloads work.
// Usage: npm run preview  (after npm run build:web)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..', 'dist');
const port = Number(process.env.PORT ?? 8080);

const headerFile = fs.readFileSync(path.join(root, '_headers'), 'utf8');
const headers = {};
for (const line of headerFile.split('\n\n')[0].split('\n').slice(1)) {
  const i = line.indexOf(':');
  headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
}
delete headers['Strict-Transport-Security']; // HTTPS-only; meaningless on localhost

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
};

http
  .createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
    let file = path.join(root, urlPath);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = path.join(root, 'index.html');
    }
    res.writeHead(200, {
      ...headers,
      'Content-Type': types[path.extname(file)] ?? 'application/octet-stream',
    });
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, '127.0.0.1', () => console.log(`Preview: http://localhost:${port}`));
