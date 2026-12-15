const axios = require('axios');
const Alert = require('../models/Alert');
const Asset = require('../models/Asset');
const PriceCache = require('../models/PriceCache');

const COINGECKO_BASE_URL = 'https://api.coingecko.com/api/v3';
const POLL_INTERVAL_MS = 60_000;
const fallbackCache = new Map();

async function getCachedPrice(coinId) {
  const databasePrice = await PriceCache.findOne({ coinId }).lean();
  return databasePrice || fallbackCache.get(coinId) || null;
}

async function checkAlerts() {
  const [alerts, assets] = await Promise.all([
    Alert.find({ triggered: false }).lean(),
    Asset.find().lean(),
  ]);
  if (alerts.length === 0) return;

  const prices = await PriceCache.find().lean();
  const priceByCoin = new Map(prices.map((price) => [price.coinId, price]));
  const holdingsByCoin = new Map(assets.map((asset) => [asset.coinId, asset]));
  const totalValue = assets.reduce((sum, asset) => {
    const price = priceByCoin.get(asset.coinId) || fallbackCache.get(asset.coinId);
    return sum + (price?.currentPrice || 0) * (asset.quantity || 0);
  }, 0);
  const triggeredIds = [];

  for (const alert of alerts) {
    const price = priceByCoin.get(alert.coinId) || fallbackCache.get(alert.coinId);
    if (!price) continue;

    let isTriggered = false;
    if (alert.ruleType === 'PRICE_ABOVE') {
      isTriggered = price.currentPrice >= alert.threshold;
    } else if (alert.ruleType === 'DRIFT_PCT') {
      // With no per-asset target in the Phase 1 schema, drift is measured
      // against an equal-weight portfolio allocation.
      const holding = holdingsByCoin.get(alert.coinId);
      if (holding && totalValue > 0) {
        const currentPct = ((holding.quantity || 0) * price.currentPrice / totalValue) * 100;
        const targetPct = (100 / assets.length);
        isTriggered = Math.abs(currentPct - targetPct) >= Math.abs(alert.threshold);
      }
    }

    if (isTriggered) triggeredIds.push(alert._id);
  }

  if (triggeredIds.length > 0) {
    await Alert.updateMany({ _id: { $in: triggeredIds } }, { $set: { triggered: true } });
  }
}

async function pollPrices() {
  try {
    const response = await axios.get(`${COINGECKO_BASE_URL}/coins/markets`, {
      params: { vs_currency: 'usd', order: 'market_cap_desc', per_page: 15, page: 1 },
      timeout: 15_000,
    });
    const fetchedAt = new Date();
    const records = response.data.map((coin) => ({
      coinId: coin.id,
      symbol: coin.symbol?.toUpperCase(),
      name: coin.name,
      currentPrice: coin.current_price,
      priceChange24h: coin.price_change_percentage_24h ?? 0,
      updatedAt: fetchedAt,
    }));

    for (const record of records) fallbackCache.set(record.coinId, record);
    if (records.length > 0) {
      await PriceCache.bulkWrite(records.map((record) => ({
        updateOne: {
          filter: { coinId: record.coinId },
          update: { $set: record },
          upsert: true,
        },
      })));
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
