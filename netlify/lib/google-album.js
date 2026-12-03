const { MAX_BYTES, iso } = require('./photos');

const listingHosts = new Set(['photos.app.goo.gl', 'photos.google.com']);
const mediaHosts = new Set(['lh3.googleusercontent.com', 'lh3.google.com']);

async function request(url, hosts, options = {}) {
  for (let redirects = 0; redirects < 5; redirects++) {
    const target = new URL(url);
    if (target.protocol !== 'https:' || target.port || target.username || target.password || !hosts.has(target.hostname))
      throw new Error('Unexpected Google Photos address. Check album sharing.');
    const response = await fetch(target, { ...options, redirect: 'manual', signal: AbortSignal.timeout(45000) });
    if (response.status >= 300 && response.status < 400 && response.headers.has('location')) {
      url = new URL(response.headers.get('location'), target);
      await response.body?.cancel();
      continue;
    }
    if (!response.ok) throw new Error(`Google Photos returned HTTP ${response.status}. Check album sharing and retry.`);
    return response;
  }
  throw new Error('Too many Google Photos redirects');
}

function initialPage(html) {
  const match = html.match(/AF_initDataCallback\(\{key:\s*'ds:1',\s*hash:\s*'[^']*',\s*data:([\s\S]*?),\s*sideChannel:/);
  if (!match) throw new Error('Google album listing unavailable. Check the share link or page format.');
  return JSON.parse(match[1]);
}

async function nextPage(albumId, token, authKey) {
  const rpc = 'snAcKc';
  const args = JSON.stringify([albumId, token, null, authKey]);
  const response = await request('https://photos.google.com/_/PhotosUi/data/batchexecute?rpcids=' + rpc, listingHosts, {
    method: 'POST', body: new URLSearchParams({ 'f.req': JSON.stringify([[[rpc, args, null, 'generic']]]) }),
  });
  for (const line of (await response.text()).split('\n')) {
    if (!line.startsWith('[[')) continue;
    const entry = JSON.parse(line).find(row => row[0] === 'wrb.fr' && row[1] === rpc);
    if (entry?.[2]) return JSON.parse(entry[2]);
  }
  throw new Error('Google Photos pagination response changed');
}

async function albumItems(url, first = async () => initialPage(await (await request(url, listingHosts)).text()), more = nextPage) {
  let page = await first();
  const album = page?.[3];
  const total = album?.[21];
  if (!album?.[0] || !Number.isSafeInteger(total) || total < 0) throw new Error('Unknown Google album format');
  const items = new Map();
  const tokens = new Set();
  for (;;) {
    if (!Array.isArray(page?.[1]) && !(total === 0 && page?.[1] == null)) throw new Error('Missing Google album items');
    for (const row of page[1] || []) {
      const [id, media, timestamp] = row;
      if (typeof id !== 'string' || !/^[\w-]+$/.test(id) || !media?.[0] || !(media[1] > 0 && media[2] > 0) || !iso(timestamp))
        throw new Error('Unknown Google photo format');
      items.set(id, { id, url: media[0], width: media[1], height: media[2], takenAt: iso(timestamp), video: Boolean(row.at(-1)?.[76647426]) });
    }
    if (items.size === total) return [...items.values()];
    const token = page[2];
    if (items.size > total || !token || tokens.has(token)) throw new Error('Incomplete Google album listing');
    tokens.add(token);
    page = await more(album[0], token, album[19]);
  }
}

async function download(item) {
  const response = await request(item.url + '=d', mediaHosts);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new Error('Google photo exceeds 50 MiB');
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  const info = await require('sharp')(bytes).metadata();
  const rotated = info.orientation >= 5 && info.orientation <= 8;
  if ((rotated ? info.height : info.width) !== item.width || (rotated ? info.width : info.height) !== item.height)
    throw new Error('Downloaded dimensions differ from the Google album');
  return bytes;
}

module.exports = { albumItems, download, initialPage };
