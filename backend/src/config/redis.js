/**
 * Redis client and fault-tolerant cache helpers.
 * Falls back cleanly to uncached DB queries if Redis is disabled or unreachable.
 */

const { createClient } = require('redis');

let client = null;
let isConnected = false;
let connectionAttempted = false;

/**
 * Initialize and connect the Redis client if REDIS_ENABLED !== 'false'.
 */
async function connectRedis() {
  if (process.env.REDIS_ENABLED === 'false') {
    console.log('[Redis] Disabled via REDIS_ENABLED=false. Running without cache.');
    return null;
  }

  if (client && isConnected) {
    return client;
  }

  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
  connectionAttempted = true;

  client = createClient({
    url: redisUrl,
    socket: {
      reconnectStrategy: (retries) => {
        if (retries > 3) {
          console.warn('[Redis] Reconnect limit reached; continuing without Redis cache.');
          return false;
        }
        return Math.min(retries * 500, 2000);
      },
    },
  });

  client.on('ready', () => {
    isConnected = true;
    console.log('[Redis] Connected and ready.');
  });

  client.on('end', () => {
    isConnected = false;
  });

  client.on('error', (err) => {
    if (isConnected || !connectionAttempted) {
      console.warn('[Redis] Client error:', err.message);
    }
    isConnected = false;
  });

  try {
    await client.connect();
    return client;
  } catch (err) {
    console.warn(`[Redis] Unavailable (${err.message}). Continuing without cache.`);
    isConnected = false;
    return null;
  }
}

function isRedisReady() {
  return Boolean(client && isConnected && client.isReady);
}

async function getCache(key) {
  if (!isRedisReady()) return null;
  try {
    const raw = await client.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.warn(`[Redis] Failed to read key "${key}":`, err.message);
    return null;
  }
}

async function setCache(key, value, ttlSeconds = 60) {
  if (!isRedisReady()) return false;
  try {
    await client.setEx(key, ttlSeconds, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn(`[Redis] Failed to write key "${key}":`, err.message);
    return false;
  }
}

async function deleteCacheByPattern(pattern) {
  if (!isRedisReady()) return 0;
  try {
    const keys = [];
    for await (const key of client.scanIterator({ MATCH: pattern, COUNT: 100 })) {
      keys.push(key);
    }
    if (keys.length > 0) {
      await client.del(keys);
    }
    return keys.length;
  } catch (err) {
    console.warn(`[Redis] Failed to invalidate pattern "${pattern}":`, err.message);
    return 0;
  }
}

async function closeRedis() {
  if (client && isConnected) {
    try {
      await client.quit();
    } catch (err) {
      console.warn('[Redis] Error closing connection:', err.message);
    } finally {
      isConnected = false;
    }
  }
}

module.exports = {
  connectRedis,
  isRedisReady,
  getCache,
  setCache,
  deleteCacheByPattern,
  closeRedis,
};
