import { get as httpGet } from 'node:http';
import { get as httpsGet } from 'node:https';
import { unlink } from 'node:fs/promises';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { openWriteTarget } from './write-target.js';
export async function downloadFile(url, destination, { maxBytes, redirectTarget, timeoutMs = 300000 }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Download timeout')), timeoutMs);
  let file;
  try {
    file = await openWriteTarget(destination);
    let current = url;
    for (let redirects = 0; ; redirects++) {
      const response = await new Promise((resolve, reject) => {
        const get = new URL(current).protocol === 'https:' ? httpsGet : httpGet;
        const request = get(current, { signal: controller.signal }, res => {
          // Install immediately, including redirect/error responses.
          res.on('error', () => {});
          resolve(res);
        });
        request.setTimeout(30000, () => request.destroy(new Error('Request timeout')));
        request.on('error', reject);
      });
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        response.destroy();
        if (redirects >= 5) throw new Error('Too many redirects');
        current = redirectTarget(response.headers.location, current);
        continue;
      }
      if (response.statusCode !== 200 || Number(response.headers['content-length']) > maxBytes) {
        response.destroy();
        throw new Error(response.statusCode !== 200 ? `HTTP ${response.statusCode}` : 'Download exceeds FETCH_MAX_BYTES');
      }
      let bytes = 0;
      const limit = new Transform({
        transform(chunk, encoding, callback) {
          bytes += chunk.length;
          callback(bytes > maxBytes ? new Error('Download exceeds FETCH_MAX_BYTES') : null, chunk);
        },
      });
      await pipeline(response, limit, file.createWriteStream(), { signal: controller.signal });
      return;
    }
  } catch (err) {
    controller.abort();
    if (file) {
      await file.close().catch(() => {});
      await unlink(destination).catch(() => {});
    }
    throw err;
  } finally {
    clearTimeout(timer);
    await file?.close().catch(() => {});
  }
}
