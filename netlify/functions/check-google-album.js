const { dispatch } = require('../lib/auth');
const { json, put, stores } = require('../lib/storage');
const { statusKey } = require('../lib/google-sync');

exports.handler = async () => {
  if (process.env.GOOGLE_PHOTOS_ALBUM_URL) {
    try {
      await dispatch('google-sync-background', {});
    } catch (error) {
      const { security } = stores();
      const previous = await json(security, statusKey);
      await put(security, statusKey, { ...previous, checkedAt: new Date().toISOString(), state: 'error', error: error.message });
      throw error;
    }
  }
  return { statusCode: 200 };
};
