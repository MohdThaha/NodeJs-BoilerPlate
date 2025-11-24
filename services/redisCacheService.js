// redisCacheService.js
const clientPromise = require('../database/connection/redisClient');

async function getClientSafe() {
  try {
    const client = await clientPromise;
    if (!client.status || client.status !== 'ready') {
      // Redis not connected
      return null;
    }
    return client;
  } catch {
    return null; // Redis offline
  }
}

module.exports = {
  set: async (key, value, ttl) => {
    try {
      const client = await getClientSafe();
      if (!client) return; // skip if Redis offline

      const val = typeof value === 'string' ? value : JSON.stringify(value);

      if (ttl) {
        await client.set(key, val, 'EX', ttl); // set with expiration
      } else {
        await client.set(key, val);
      }
    } catch (err) {
      console.warn(`⚠️ Redis SET failed for key "${key}":`, err.message);
    }
  },

  get: async (key) => {
    try {
      const client = await getClientSafe();
      if (!client) return null; // skip if Redis offline

      return await client.get(key);
    } catch (err) {
      console.warn(`⚠️ Redis GET failed for key "${key}":`, err.message);
      return null;
    }
  },

  getJSON: async (key) => {
    try {
      const client = await getClientSafe();
      if (!client) return null; // skip if Redis offline

      const data = await client.get(key);
      return data ? JSON.parse(data) : null;
    } catch (err) {
      console.warn(`⚠️ Redis GET(JSON) failed for key "${key}":`, err.message);
      return null;
    }
  },

  del: async (key) => {
    try {
      const client = await getClientSafe();
      if (!client) return; // skip if Redis offline

      await client.del(key);
    } catch (err) {
      console.warn(`⚠️ Redis DEL failed for key "${key}":`, err.message);
    }
  },

  flushAll: async () => {
    try {
      const client = await getClientSafe();
      if (!client) return; // skip if Redis offline

      await client.flushall();
      console.log('🧹 Redis cache flushed');
    } catch (err) {
      console.warn('⚠️ Redis FLUSHALL failed:', err.message);
    }
  }
};
