const { internal } = require('../lib/auth');
const { reply } = require('../lib/http');
const { stores } = require('../lib/storage');
const { syncAlbum } = require('../lib/google-sync');

exports.handler = async event => {
  if (event.httpMethod !== 'POST' || !internal(event)) return reply(403, { error: 'Forbidden' });
  if (!process.env.GOOGLE_PHOTOS_ALBUM_URL) return reply(503, { error: 'Google album is not configured' });
  return reply(200, await syncAlbum(stores()));
};
