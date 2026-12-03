const { createHash } = require('node:crypto');
const { json, put, readJsonEntries, entries } = require('./storage');
const { withLock } = require('./locks');
const { processPhoto, publicPhoto } = require('./photos');
const { albumItems, download } = require('./google-album');

const statusKey = 'google-album/status';
const prefix = 'google-album/items/';
const digest = value => createHash('sha256').update(value).digest('hex');

async function scan(s, { list = albumItems, get = download, url = process.env.GOOGLE_PHOTOS_ALBUM_URL } = {}) {
  const previous = await json(s.security, statusKey);
  const status = { lastSuccess: previous?.lastSuccess || null, imported: 0, duplicates: 0, known: 0, videos: 0,
    checkedAt: new Date().toISOString(), state: 'checking' };
  try {
    await put(s.security, statusKey, status);
    const items = await list(url);
    status.total = items.length;
    const records = (await readJsonEntries(s.metadata)).map(entry => entry.value).filter(record => publicPhoto(record));
    const versions = new Map(records.filter(record => record.version).map(record => [record.version, record.fileName]));
    const known = new Set((await entries(s.security, prefix)).map(entry => entry.key.slice(prefix.length)));
    status.galleryWithoutOriginalHash = records.filter(record => !record.version).length;
    const errors = [];
    for (const item of items) {
      if (item.video) { status.videos++; continue; }
      if (known.has(item.id)) { status.known++; continue; }
      try {
        const bytes = await get(item);
        const hash = digest(bytes);
        let fileName = versions.get(hash);
        if (fileName) status.duplicates++;
        else {
          fileName = 'google-' + digest(item.id);
          await processPhoto(s, { fileName, displayName: 'Jupiter · ' + item.takenAt.slice(0, 10), bytes,
            source: { kind: 'google', id: item.id, takenAt: item.takenAt } });
          versions.set(hash, fileName);
          status.imported++;
        }
        await put(s.security, prefix + item.id, { fileName, hash, firstSeenAt: status.checkedAt });
      } catch (error) { errors.push(item.id + ': ' + error.message); }
    }
    if (errors.length) throw new Error(errors.join('\n').slice(0, 2000));
    status.state = 'complete';
    status.lastSuccess = new Date().toISOString();
  } catch (error) {
    status.state = 'error';
    status.error = error.message;
  }
  await put(s.security, statusKey, status);
  return status;
}

function syncAlbum(s, options = {}) {
  return withLock(s, 'google-album', () => scan(s, options));
}

module.exports = { syncAlbum, statusKey };
