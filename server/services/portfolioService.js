const axios = require('axios');
const { pool } = require('../config/db');

const COINGECKO_BASE_URL = 'https://api.coingecko.com/api/v3';
const { fallbackCache } = require('./pricePoller');

async function getPortfolio() {
  const [assets, cachedPrices] = await Promise.all([
    pool.query('SELECT coin_id, symbol, name, quantity, avg_buy_price FROM assets ORDER BY name'),
    pool.query(`SELECT coin_id, current_price, price_change_24h FROM price_cache`),
  ]);
  const priceByCoin = new Map(cachedPrices.rows.map((price) => [price.coin_id, price]));

  const holdings = assets.rows.map((asset) => {
    const price = priceByCoin.get(asset.coin_id) || fallbackCache.get(asset.coin_id);
    const avgBuyPrice = Number(asset.avg_buy_price) || 0;
    const currentPrice = Number(price?.current_price ?? price?.currentPrice ?? avgBuyPrice) || 0;
    const quantity = Number(asset.quantity) || 0;
    const usdValue = quantity * currentPrice;
    const costBasis = quantity * avgBuyPrice;
    const unrealizedPnL = usdValue - costBasis;

    return {
      coinId: asset.coin_id,
      symbol: asset.symbol,
      name: asset.name,
      quantity,
      avgBuyPrice,
      currentPrice,
      usdValue,
      costBasis,
      unrealizedPnL,
      unrealizedPnLPct: costBasis === 0 ? 0 : (unrealizedPnL / costBasis) * 100,
      currentAllocationPct: 0,
      priceChange24h: Number(price?.price_change_24h ?? price?.priceChange24h ?? 0) || 0,
    };
  });

  const totalNetWorth = holdings.reduce((sum, holding) => sum + holding.usdValue, 0);
  const totalCostBasis = holdings.reduce((sum, holding) => sum + holding.costBasis, 0);
  const change24hUsd = holdings.reduce((sum, holding) => (
    sum + holding.usdValue - holding.usdValue / (1 + Math.max(holding.priceChange24h || 0, -99.9) / 100)
  ), 0);

  for (const holding of holdings) {
    holding.currentAllocationPct = totalNetWorth === 0 ? 0 : (holding.usdValue / totalNetWorth) * 100;
  }

  const totalPnL = totalNetWorth - totalCostBasis;
  return {
    summary: {
      totalNetWorth,
      totalCostBasis,
      totalPnL,
      totalPnLPct: totalCostBasis === 0 ? 0 : (totalPnL / totalCostBasis) * 100,
      change24hUsd,
      change24hPct: totalNetWorth - change24hUsd === 0
        ? 0
        : (change24hUsd / (totalNetWorth - change24hUsd)) * 100,
    },
    assets: holdings,
  };
}

function findPriceAt(prices, targetTimestamp) {
  if (!Array.isArray(prices) || prices.length === 0) return null;
  return prices.reduce((closest, point) => (
    Math.abs(point[0] - targetTimestamp) < Math.abs(closest[0] - targetTimestamp) ? point : closest
  ))[1];
}

async function getMarketChart(coinId) {
  const response = await axios.get(`${COINGECKO_BASE_URL}/coins/${encodeURIComponent(coinId)}/market_chart`, {
    params: { vs_currency: 'usd', days: 30 },
    timeout: 15_000,
  });
  return response.data.prices || [];
}

function annualizedFallbackReturn(priceChange24h, days) {
  const dailyRate = Math.max((priceChange24h || 0) / 100, -0.999);
  return ((1 + dailyRate) ** days - 1) * 100;
}

async function getBenchmarkComparison() {
  const portfolio = await getPortfolio();
  const bitcoinResult = await pool.query(
    'SELECT current_price, price_change_24h FROM price_cache WHERE coin_id = $1',
    ['bitcoin'],
  );
  const bitcoinPrice = bitcoinResult.rows[0]
    ? { currentPrice: Number(bitcoinResult.rows[0].current_price), priceChange24h: Number(bitcoinResult.rows[0].price_change_24h) }
    : fallbackCache.get('bitcoin');
  const activeAssets = portfolio.assets.filter((asset) => asset.quantity > 0);
  const coinIds = [...new Set([...activeAssets.map((asset) => asset.coinId), 'bitcoin'])];
  const chartEntries = await Promise.all(coinIds.map(async (coinId) => {
    try {
      return [coinId, await getMarketChart(coinId)];
    } catch (error) {
      console.warn(`Historical prices unavailable for ${coinId}: ${error.message}`);
      return [coinId, null];
    }
  }));
  const charts = new Map(chartEntries);
  const now = Date.now();

  const calculatePeriod = (days) => {
    const targetTimestamp = now - days * 24 * 60 * 60 * 1000;
    let historicalPortfolioValue = 0;
    let currentPortfolioValue = 0;
    let completeHistory = activeAssets.length > 0;

    for (const asset of activeAssets) {
      const prices = charts.get(asset.coinId);
      const historicalPrice = findPriceAt(prices, targetTimestamp);
      if (!historicalPrice || historicalPrice <= 0) {
        completeHistory = false;
        break;
      }
      historicalPortfolioValue += asset.quantity * historicalPrice;
      currentPortfolioValue += asset.quantity * asset.currentPrice;
    }

    const btcPrices = charts.get('bitcoin');
    const btcHistoricalPrice = findPriceAt(btcPrices, targetTimestamp);
    const btcCurrentPrice = btcPrices?.at(-1)?.[1] || bitcoinPrice?.currentPrice;
    const btcHistoricalReturn = btcHistoricalPrice && btcCurrentPrice
      ? ((btcCurrentPrice / btcHistoricalPrice) - 1) * 100
      : annualizedFallbackReturn(bitcoinPrice?.priceChange24h, days);
    const portfolioReturn = completeHistory && historicalPortfolioValue > 0
      ? ((currentPortfolioValue / historicalPortfolioValue) - 1) * 100
      : activeAssets.reduce((weightedReturn, asset) => (
        weightedReturn + (asset.currentAllocationPct / 100)
          * annualizedFallbackReturn(asset.priceChange24h, days)
      ), 0);

    return {
      portfolioReturnPct: portfolioReturn,
      bitcoinReturnPct: btcHistoricalReturn,
      outperformancePct: portfolioReturn - btcHistoricalReturn,
      source: completeHistory && btcHistoricalPrice ? 'coingecko' : 'fallback',
    };
  };

  return { '7D': calculatePeriod(7), '30D': calculatePeriod(30) };
}

module.exports = { getPortfolio, getBenchmarkComparison };
