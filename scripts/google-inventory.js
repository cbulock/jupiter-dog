require('dotenv').config();
const { createHash } = require('node:crypto');
const { albumItems, download } = require('../netlify/lib/google-album');
const { photoExif } = require('../netlify/lib/photos');

async function main() {
  const items = await albumItems(process.env.GOOGLE_PHOTOS_ALBUM_URL);
  const hashes = new Set();
  let withoutHash = 0;
  for (let page = 1; ; page++) {
    const response = await fetch(`https://jupiter.dog/api/image/list?page=${page}&pageSize=100`);
    if (!response.ok) throw new Error('Gallery unavailable: ' + response.status);
    const result = await response.json();
    if (result.currentPage !== page || !Array.isArray(result.data)) throw new Error('Unexpected gallery page');
    for (const photo of result.data) {
      if (photo.version) hashes.add(photo.version);
      else withoutHash++;
    }
    if (!result.hasNextPage) break;
  }
  let imports = 0, duplicates = 0, videos = 0;
  for (const item of items) {
    if (item.video) { videos++; continue; }
    const bytes = await download(item);
    const hash = createHash('sha256').update(bytes).digest('hex');
    if (hashes.has(hash)) duplicates++;
    else imports++;
    hashes.add(hash);
    const exif = photoExif(bytes, await require('sharp')(bytes).metadata());
    console.log({ dimensionsVerified: [item.width, item.height], albumDate: item.takenAt,
      exifOriginal: exif?.DateTimeOriginal ? new Date(exif.DateTimeOriginal * 1000).toISOString() : null });
  }
  console.log({ albumItems: items.length, imports, duplicates, videos, galleryWithoutOriginalHash: withoutHash });
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
