import { cp, mkdir, rm, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const destination = path.join(root, 'dist');
const requiredFiles = [
  'index.html', 'styles.css', '.nojekyll',
  'src/app.js', 'src/engine.js', 'src/maps.js', 'src/map-history.js', 'src/renderer.js',
];

// Fail before removing a previous build when an entry point is missing.
for (const name of requiredFiles) {
  const entry = await stat(path.join(root, name));
  if (!entry.isFile()) throw new Error(`Expected a file: ${name}`);
}

await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });

for (const name of ['index.html', 'styles.css', 'src', '.nojekyll']) {
  await cp(path.join(root, name), path.join(destination, name), { recursive: true });
}

try {
  await stat(path.join(root, 'assets'));
  await cp(path.join(root, 'assets'), path.join(destination, 'assets'), { recursive: true });
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

console.log('Built Aegis of Olympus in dist/. Ready for any static host, including GitHub Pages.');
