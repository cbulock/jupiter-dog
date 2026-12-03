import auth from '../lib/auth.js';

export const config = { schedule: '@hourly' };
export default async function () {
  if (process.env.GOOGLE_PHOTOS_ALBUM_URL) await auth.dispatch('google-sync-background', {});
}
