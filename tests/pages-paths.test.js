import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url)));
const worker = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const project = 'https://portfolio.example/sama-sama-portfolio/';

test('the install manifest opens GitHub Pages projects within their directory', () => {
  const manifestURL = new URL('manifest.webmanifest', project);
  assert.equal(new URL(manifest.start_url, manifestURL).href, project);
  assert.equal(new URL(manifest.scope, manifestURL).href, project);
  for (const icon of manifest.icons) {
    assert.ok(new URL(icon.src, manifestURL).href.startsWith(`${project}icons/`));
  }
});

test('the service worker caches the project shell and leaves sibling caches alone', async () => {
  const handlers = new Map();
  const added = [];
  const removed = [];
  const cachedPage = { ok: true };
  const siblingCache = 'sama-sama-demo-shell-/sibling/:v1.31.0';
  const staleCache = 'sama-sama-demo-shell-/sama-sama-portfolio/:v1.31.0';
  runInNewContext(worker, {
    URL,
    self: {
      registration: { scope: project },
      clients: { claim() {} },
      addEventListener: (name, handler) => handlers.set(name, handler),
    },
    caches: {
      open: async () => ({ addAll: files => added.push(...files), match: async () => cachedPage }),
      keys: async () => [staleCache, siblingCache, 'sama-sama-demo-shell-v1.31.0'],
      delete: async key => removed.push(key),
    },
    fetch: async () => { throw new Error('Offline'); },
  });

  const run = name => new Promise(resolve => handlers.get(name)({ waitUntil: resolve }));
  await run('install');
  assert.ok(added.includes(project));
  assert.ok(added.includes(`${project}app.js`));
  assert.ok(added.includes(`${project}fonts/Fraunces-SemiBold-72pt-latin.woff2`));
  assert.ok(added.every(url => url.startsWith(project)));
  await run('activate');
  assert.deepEqual(removed, [staleCache]);

  let response;
  const visit = url => handlers.get('fetch')({
    request: { method: 'GET', url },
    respondWith: value => { response = value; },
  });
  visit(new URL('/sibling/app.js', project).href);
  assert.equal(response, undefined);
  visit(`${project}#expenses`);
  assert.equal(await response, cachedPage);
});
