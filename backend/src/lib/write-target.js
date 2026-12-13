import { lstat, open } from 'node:fs/promises';
import { constants } from 'node:fs';
export async function openWriteTarget(file) {
  try {
    if ((await lstat(file)).isSymbolicLink()) throw new Error('Destination is a symlink');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  // O_NOFOLLOW also closes the final-component race between lstat and open.
  return open(file, constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | (constants.O_NOFOLLOW || 0), 0o666);
}
