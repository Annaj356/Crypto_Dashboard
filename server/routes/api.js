const axios = require('axios');
const express = require('express');
const mongoose = require('mongoose');
const Alert = require('../models/Alert');
const PriceCache = require('../models/PriceCache');
const { getCachedPrice } = require('../services/pricePoller');
const { getPortfolio, getBenchmarkComparison } = require('../services/portfolioService');
const { calculateRebalance } = require('../services/rebalanceService');
const { handleCopilotQuery } = require('../services/copilotService');

const router = express.Router();
const COINGECKO_BASE_URL = 'https://api.coingecko.com/api/v3';
const INTERVAL_DAYS = { '1H': 1, '24H': 1, '1W': 7, '1M': 30 };
const INTERVAL_HOURS = { '1H': 1, '24H': 24, '1W': 24 * 7, '1M': 24 * 30 };

router.get('/watchlist', async (req, res, next) => {
  try {
    const assets = await PriceCache.find().sort({ updatedAt: -1 }).limit(10).lean();
    res.json(assets.map((asset) => ({
      coinId: asset.coinId,
      symbol: asset.symbol,
      name: asset.name,
      currentPrice: asset.currentPrice,
      priceChange24h: asset.priceChange24h,
      updatedAt: asset.updatedAt,
    })));
  } catch (error) {
    next(error);
  }
});

router.get('/portfolio', async (req, res, next) => {
  try {
    res.json(await getPortfolio());
  } catch (error) {
    next(error);
  }
});

function createFallbackCandles(currentPrice, interval) {
  const count = 24;
  const stepMs = (INTERVAL_HOURS[interval] * 60 * 60 * 1000) / count;
  const end = Date.now();
  const base = Number(currentPrice) || 0;
  return Array.from({ length: count }, (_, index) => {
    const seed = (index * 17 + interval.length * 13) % 19;
    const open = base * (1 + (seed - 9) / 1000);
    const close = base * (1 + (((seed * 7) % 19) - 9) / 1000);
    const spread = Math.max(Math.abs(close - open) * 0.6, base * 0.0005);
    return {
      time: new Date(end - (count - index - 1) * stepMs).toISOString(),
      open,
      high: Math.max(open, close) + spread,
      low: Math.max(0, Math.min(open, close) - spread),
      close,
    };
  });
}

router.get('/candles/:coinId', async (req, res, next) => {
  const interval = String(req.query.interval || '24H').toUpperCase();
  const days = INTERVAL_DAYS[interval];
  if (!days) return res.status(400).json({ error: 'interval must be 1H, 24H, 1W, or 1M' });

  try {
    const response = await axios.get(
      `${COINGECKO_BASE_URL}/coins/${encodeURIComponent(req.params.coinId)}/ohlc`,
      { params: { vs_currency: 'usd', days }, timeout: 15_000 },
    );
    const candles = response.data.map(([timestamp, open, high, low, close]) => ({
      time: new Date(timestamp).toISOString(), open, high, low, close,
    }));
    return res.json(candles);
  } catch (error) {
    const cachedPrice = await getCachedPrice(req.params.coinId).catch(() => null);
    if (!cachedPrice) return next(error);
    return res.json(createFallbackCandles(cachedPrice.currentPrice, interval));
  }
});

router.get('/benchmark', async (req, res, next) => {
  try {
    res.json(await getBenchmarkComparison());
  } catch (error) {
    next(error);
  }
});

router.post('/rebalance', async (req, res, next) => {
  try {
    res.json(await calculateRebalance(req.body?.targets));
  } catch (error) {
    next(error);
  }
});

router.post('/copilot', async (req, res, next) => {
  try {
    res.json(await handleCopilotQuery(req.body));
  } catch (error) {
    next(error);
  }
});

router.get('/alerts', async (req, res, next) => {
  try {
    const alerts = await Alert.find().sort({ _id: -1 }).lean();
    res.json(alerts);
  } catch (error) {
    next(error);
  }
});

router.post('/alerts', async (req, res, next) => {
  try {
    const { coinId, ruleType, threshold } = req.body || {};
    if (typeof coinId !== 'string' || !coinId.trim()) {
      return res.status(400).json({ error: 'coinId must be a non-empty string' });
    }
    if (!['PRICE_ABOVE', 'DRIFT_PCT'].includes(ruleType)) {
      return res.status(400).json({ error: 'ruleType must be PRICE_ABOVE or DRIFT_PCT' });
    }
    if (typeof threshold !== 'number' || !Number.isFinite(threshold)) {
      return res.status(400).json({ error: 'threshold must be a finite number' });
    }

    const alert = await Alert.create({ coinId: coinId.trim().toLowerCase(), ruleType, threshold });
    return res.status(201).json(alert);
  } catch (error) {
    return next(error);
  }
});

router.delete('/alerts/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'alert id is invalid' });
    }
    const alert = await Alert.findByIdAndDelete(req.params.id);
    if (!alert) return res.status(404).json({ error: 'alert not found' });
    return res.json({ deleted: true, id: alert.id });
  } catch (error) {
    return next(error);
  }
});

router.use((error, req, res, next) => {
  console.error('API request failed:', error.message);
  res.status(error.statusCode || 502).json({
    error: error.statusCode ? error.message : 'Unable to complete the request right now',
  });
});

module.exports = router;
