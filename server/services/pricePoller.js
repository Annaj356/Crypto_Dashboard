const axios = require('axios');
const { pool } = require('../config/db');

const COINGECKO_BASE_URL = 'https://api.coingecko.com/api/v3';
const POLL_INTERVAL_MS = 60_000;
const fallbackCache = new Map();

async function getCachedPrice(coinId) {
  const { rows } = await pool.query(
    `SELECT coin_id AS "coinId", symbol, name, current_price AS "currentPrice",
            price_change_24h AS "priceChange24h", updated_at AS "updatedAt"
     FROM price_cache WHERE coin_id = $1`,
    [coinId],
  );
  return rows[0] || fallbackCache.get(coinId) || null;
}

async function checkAlerts() {
  const [alertResult, assetResult, priceResult] = await Promise.all([
    pool.query('SELECT id, coin_id, rule_type, threshold FROM alerts WHERE triggered = FALSE'),
    pool.query('SELECT coin_id, quantity FROM assets'),
    pool.query('SELECT coin_id, current_price FROM price_cache'),
  ]);
  const alerts = alertResult.rows;
  const assets = assetResult.rows.map((asset) => ({ ...asset, quantity: Number(asset.quantity) || 0 }));
  if (alerts.length === 0) return;

  const priceByCoin = new Map(priceResult.rows.map((price) => [price.coin_id, Number(price.current_price) || 0]));
  const totalValue = assets.reduce((sum, asset) => {
    const price = priceByCoin.get(asset.coin_id) ?? fallbackCache.get(asset.coin_id)?.currentPrice ?? 0;
    return sum + price * asset.quantity;
  }, 0);

  for (const alert of alerts) {
    const price = priceByCoin.get(alert.coin_id) ?? fallbackCache.get(alert.coin_id)?.currentPrice;
    if (!price) continue;

    let isTriggered = false;
    if (alert.rule_type === 'PRICE_ABOVE') {
      isTriggered = price >= Number(alert.threshold);
    } else if (alert.rule_type === 'DRIFT_PCT') {
      // With no per-asset target in the Phase 1 schema, drift is measured
      // against an equal-weight portfolio allocation.
      const holding = assets.find((asset) => asset.coin_id === alert.coin_id);
      if (holding && totalValue > 0) {
        const currentPct = (holding.quantity * price / totalValue) * 100;
        const targetPct = (100 / assets.length);
        isTriggered = Math.abs(currentPct - targetPct) >= Math.abs(alert.threshold);
      }
    }

    if (isTriggered) {
      await pool.query('UPDATE alerts SET triggered = TRUE WHERE id = $1 AND triggered = FALSE', [alert.id]);
    }
  }
}

async function pollPrices() {
  try {
    const response = await axios.get(`${COINGECKO_BASE_URL}/coins/markets`, {
      params: { vs_currency: 'usd', order: 'market_cap_desc', per_page: 15, page: 1 },
      timeout: 15_000,
    });
    const fetchedAt = new Date();
    const records = response.data.map((coin, index) => ({
      coinId: coin.id,
      symbol: coin.symbol?.toUpperCase(),
      name: coin.name,
      currentPrice: coin.current_price,
      priceChange24h: coin.price_change_percentage_24h ?? 0,
      marketCapRank: coin.market_cap_rank || index + 1,
      updatedAt: fetchedAt,
    }));

    for (const record of records) fallbackCache.set(record.coinId, record);
    for (const record of records) {
      await pool.query(
        `INSERT INTO price_cache (coin_id, symbol, name, current_price, price_change_24h, market_cap_rank, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (coin_id) DO UPDATE SET
           symbol = EXCLUDED.symbol,
           name = EXCLUDED.name,
           current_price = EXCLUDED.current_price,
           price_change_24h = EXCLUDED.price_change_24h,
           market_cap_rank = EXCLUDED.market_cap_rank,
           updated_at = EXCLUDED.updated_at`,
        [record.coinId, record.symbol, record.name, record.currentPrice, record.priceChange24h, record.marketCapRank, record.updatedAt],
      );
    }
    console.log(`Updated ${records.length} CoinGecko prices`);
  } catch (error) {
    if (error.response?.status === 429) {
      console.warn('CoinGecko rate limit reached; serving the last cached prices');
    } else {
      console.error('Price poll failed:', error.message);
    }
  }

  try {
    await checkAlerts();
  } catch (error) {
    console.error('Alert evaluation failed:', error.message);
  }
}

function startPricePoller() {
  void pollPrices();
  const interval = setInterval(() => void pollPrices(), POLL_INTERVAL_MS);
  interval.unref?.();
  return interval;
}

module.exports = { startPricePoller, pollPrices, getCachedPrice, fallbackCache };
