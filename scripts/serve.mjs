import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
let built = false;
let port = 5173;
let base = args.includes('--dist') ? '/aegis-of-olympus/' : '/';

for (let index = 0; index < args.length; index += 1) {
  const arg = args[index];
  if (arg === '--dist') built = true;
  else if (arg === '--port') port = Number(args[++index]);
  else if (arg === '--base') base = args[++index];
  else throw new Error(`Unknown option: ${arg}. Use --dist, --port <number>, or --base /repository/.`);
}

if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error('Port must be an integer between 0 and 65535.');
}
if (typeof base !== 'string' || !/^\/(?:[A-Za-z0-9_.~-]+\/)*$/.test(base) || base.split('/').some((part) => part === '.' || part === '..')) {
  throw new Error('Base must start and end with a slash, for example /aegis-of-olympus/.');
}

const project = fileURLToPath(new URL('../', import.meta.url));
let root;
try {
  root = await realpath(path.join(project, built ? 'dist' : '.'));
} catch (error) {
  if (built && error.code === 'ENOENT') throw new Error('No dist/ directory. Run npm run build first.');
  throw error;
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
};

function isWithinRoot(filename) {
  return filename === root || filename.startsWith(`${root}${path.sep}`);
}

const server = createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  const reply = (status, message) => {
    response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end(request.method === 'HEAD' ? undefined : message);
  };

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    reply(405, 'Method not allowed');
    return;
  }

  let pathname;
  try {
    // Check the raw path before URL normalization can remove traversal segments.
    pathname = decodeURIComponent((request.url ?? '/').split('?')[0]);
  } catch {
    reply(400, 'Invalid URL');
    return;
  }

  if (!pathname.startsWith('/') || /[\\\0]/.test(pathname) || pathname.split('/').some((part) => part.startsWith('.'))) {
    reply(403, 'Forbidden');
    return;
  }

  if (base !== '/' && pathname === base.slice(0, -1)) {
    response.writeHead(308, { Location: base });
    response.end();
    return;
  }
  if (!pathname.startsWith(base)) {
    reply(404, 'Not found');
    return;
  }

  try {
    let filename = path.resolve(root, pathname.slice(base.length) || 'index.html');
    if (!isWithinRoot(filename)) {
      reply(403, 'Forbidden');
      return;
    }
    filename = await realpath(filename);
    if (!isWithinRoot(filename)) {
      reply(403, 'Forbidden');
      return;
    }
    const details = await stat(filename);
    if (!details.isFile()) {
      reply(404, 'Not found');
      return;
    }
    response.writeHead(200, {
      'Content-Type': mimeTypes[path.extname(filename).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': details.size,
    });
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    const stream = createReadStream(filename);
    stream.on('error', () => response.destroy());
    response.on('close', () => stream.destroy());
    stream.pipe(response);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') reply(404, 'Not found');
    else if (error.code === 'EACCES') reply(403, 'Forbidden');
    else {
      console.error(error);
      reply(500, 'Server error');
    }
  }
});

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is busy. Choose another with --port 5174.` : error.message);
  process.exitCode = 1;
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Aegis of Olympus is running at http://127.0.0.1:${server.address().port}${base}`);
  console.log(`Serving ${built ? 'dist/' : 'source files'}. Press Ctrl+C to stop.`);
});
