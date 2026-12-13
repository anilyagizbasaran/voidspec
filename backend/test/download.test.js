import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, access, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { downloadFile } from '../src/lib/download.js';
test('download limits, redirects, stream failure, timeout and partial cleanup', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'panel-download-'));
  const server = createServer((req, res) => {
    if (req.url === '/length') { res.writeHead(200, { 'content-length': 100 }); res.end('too big'); }
    else if (req.url === '/chunks') { res.write('12345'); res.end('67890'); }
    else if (req.url === '/broken') { res.writeHead(200, { 'content-length': 5 }); res.write('1'); setTimeout(() => res.destroy(), 10); }
    else if (req.url === '/slow') { res.write('1'); }
    else if (req.url === '/redirect') { res.writeHead(302, { location: '/ok' }); res.end(); }
    else if (req.url === '/unsafe') { res.writeHead(302, { location: 'file:///etc/passwd' }); res.end(); }
    else { res.end('ok'); }
  });
  t.after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); await rm(dir, { recursive: true, force: true }); });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const redirectTarget = (target, from) => {
    const parsed = new URL(target, from);
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Invalid redirect');
    return parsed.toString();
  };
  for (const route of ['/length','/chunks','/broken','/slow','/unsafe']) {
    const target = path.join(dir, route.slice(1));
    await assert.rejects(downloadFile(base + route, target, { maxBytes: 5, timeoutMs: 150, redirectTarget }));
    await assert.rejects(access(target));
  }
  const target = path.join(dir, 'ok');
  await downloadFile(base + '/redirect', target, { maxBytes: 5, redirectTarget });
  assert.equal(await readFile(target, 'utf8'), 'ok');
});
