import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import album from '../netlify/lib/google-album.js';
import sync from '../netlify/lib/google-sync.js';
import photos from '../netlify/lib/photos.js';
import storage from '../netlify/lib/storage.js';
import memory from './helpers/memory-store.cjs';

const item = (id, date = '2026-10-01') => ({ id, takenAt: date });
const bytes = color => sharp({ create: { width: 12, height: 12, channels: 3, background: color } }).jpeg().toBuffer();

test('album pagination validates count, follows tokens, and recognizes videos', async () => {
  const meta = ['album']; meta[19] = 'key'; meta[21] = 2;
  const row = id => [id, ['https://lh3.googleusercontent.com/example', 12, 12], Date.now()];
  const first = async () => [null, [row('one')], 'next', meta];
  const more = async (...args) => {
    assert.deepEqual(args, ['album', 'next', 'key']);
    return [null, [[...row('two'), { 76647426: [1] }]]];
  };
  assert.deepEqual((await album.albumItems('', first, more)).map(i => i.video), [false, true]);
  await assert.rejects(album.albumItems('', first, first), /Incomplete/);
  assert.throws(() => album.initialPage('<html>sign in</html>'), /listing unavailable/);
});

test('sync preserves progress, dates and existing photos across retries and older additions', async () => {
  const s = memory.memoryStores();
  const original = await bytes('red'), added = await bytes('blue');
  await photos.processPhoto(s, { fileName: 'existing', bytes: original });
  let items = [item('copy'), item('new'), { ...item('video'), video: true }];
  let fail = true;
  const options = { list: async () => items, get: async photo => {
    if (photo.id === 'new' && fail) throw new Error('interrupted download');
    return photo.id === 'copy' ? original : added;
  } };
  const partial = await sync.syncAlbum(s, options);
  assert.deepEqual([partial.state, partial.duplicates, partial.videos], ['error', 1, 1]);
  fail = false;
  const retry = await sync.syncAlbum(s, options);
  assert.deepEqual([retry.known, retry.imported], [1, 1]);
  const photo = (await photos.catalog(s, true)).find(row => row.source === 'google');
  assert.equal(photo.dateSource, 'google-album');
  await storage.put(s.overrides, photo.fileName + '.json', { createdDate: '2021-03-04' });
  assert.equal((await sync.syncAlbum(s, options)).imported, 0);
  items = [item('older', '2010-01-01')];
  const next = await sync.syncAlbum(s, { ...options, get: () => bytes('green') });
  assert.equal(next.imported, 1);
  const gallery = await photos.catalog(s);
  assert.equal(gallery.length, 3);
  assert.ok(gallery.some(p => p.createdDate.startsWith('2010')));
  assert.ok(gallery.some(p => p.createdDate.startsWith('2021')));
  const denied = await sync.syncAlbum(s, { list: async () => { throw new Error('Album unavailable'); } });
  assert.equal(denied.lastSuccess, next.lastSuccess);
  assert.equal(denied.state, 'error');
});

test('overlap cannot launch a second publication', async () => {
  const s = memory.memoryStores();
  let release, started;
  const running = new Promise(resolve => { started = resolve; });
  const first = sync.syncAlbum(s, { list: () => { started(); return new Promise(resolve => { release = resolve; }); } });
  await running;
  await assert.rejects(sync.syncAlbum(s), /busy/);
  release([]);
  assert.equal((await first).state, 'complete');
});
