const fs = require('node:fs/promises');
const path = require('node:path');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined,
});

pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error.message);
});

const SAMPLE_ASSETS = [
  ['bitcoin', 'BTC', 'Bitcoin', 0.42, 64250],
  ['ethereum', 'ETH', 'Ethereum', 3.5, 3350],
  ['solana', 'SOL', 'Solana', 24, 142],
  ['cardano', 'ADA', 'Cardano', 1800, 0.48],
  ['chainlink', 'LINK', 'Chainlink', 85, 16.5],
];

async function initDb() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required. Configure it in server/.env.');
  }

  const schema = await fs.readFile(path.join(__dirname, '..', 'schema.sql'), 'utf8');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query(schema);
    const { rows } = await client.query('SELECT COUNT(*)::int AS count FROM assets');

    if (rows[0].count === 0) {
      for (const asset of SAMPLE_ASSETS) {
        await client.query(
          `INSERT INTO assets (coin_id, symbol, name, quantity, avg_buy_price)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (coin_id) DO NOTHING`,
          asset,
        );
      }
      console.log(`Seeded ${SAMPLE_ASSETS.length} sample assets`);
    }

    await client.query('COMMIT');
    console.log('PostgreSQL connected and schema initialized');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { pool, initDb };
