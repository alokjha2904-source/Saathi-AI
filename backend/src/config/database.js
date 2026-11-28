const { Pool } = require('pg');
const path = require('path');

require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const poolConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.PG_SSL === 'true' ? { rejectUnauthorized: false } : false,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    }
  : {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME || 'civiceye_db',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      ssl: process.env.PG_SSL === 'true' ? { rejectUnauthorized: false } : false,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    };

const pool = new Pool(poolConfig);

pool.on('error', (err) => {
  console.error('[PostgreSQL] Unexpected idle client error:', err.message);
});

/**
 * Execute a parameterized SQL query against the PostgreSQL pool.
 */
async function query(text, params = []) {
  try {
    return await pool.query(text, params);
  } catch (err) {
    console.error('[PostgreSQL] Query error:', err.message);
    throw err;
  }
}

/**
 * Acquire a client from the pool for transactional operations.
 */
async function getClient() {
  return pool.connect();
}

/**
 * Verify database connectivity.
 */
async function testConnection() {
  await pool.query('SELECT 1');
  return true;
}

module.exports = {
  pool,
  query,
  getClient,
  testConnection,
};
