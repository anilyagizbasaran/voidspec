import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openWriteTarget } from '../src/lib/write-target.js';
test('write target supports ordinary files and rejects symlinks without touching their target', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'panel-write-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const target = path.join(dir, 'target');
  const file = await openWriteTarget(target);
  await file.writeFile('original');
  await file.close();
  assert.equal(await readFile(target, 'utf8'), 'original');
  const link = path.join(dir, 'link');
  try { await symlink(target, link); }
  catch (err) { if (err.code === 'EPERM') { t.skip('Windows symlink privilege unavailable'); return; } throw err; }
  await assert.rejects(openWriteTarget(link), /symlink/);
  assert.equal(await readFile(target, 'utf8'), 'original');
  await writeFile(target, 'retained');
  await rm(target);
  await assert.rejects(openWriteTarget(link), /symlink/);
});
