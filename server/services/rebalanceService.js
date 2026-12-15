const { getPortfolio } = require('./portfolioService');

const VALIDATION_TOLERANCE = 0.01;
const TRADE_EPSILON_USD = 0.01;

function createValidationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function validateTargets(targets) {
  if (!targets || typeof targets !== 'object' || Array.isArray(targets)) {
    throw createValidationError('targets must be an object keyed by asset symbol');
  }

  const entries = Object.entries(targets);
  if (entries.length === 0) throw createValidationError('at least one target allocation is required');

  let total = 0;
  for (const [symbol, value] of entries) {
    if (!symbol.trim() || typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw createValidationError('target values must be non-negative numbers keyed by symbol');
    }
    total += value;
  }

  if (Math.abs(total - 100) > VALIDATION_TOLERANCE) {
    throw createValidationError('target allocations must sum to 100 (within 0.01)');
  }

  return new Map(entries.map(([symbol, value]) => [symbol.trim().toUpperCase(), value]));
}

async function calculateRebalance(targets) {
  const targetBySymbol = validateTargets(targets);
  const portfolio = await getPortfolio();
  const knownSymbols = new Set(portfolio.assets.map((asset) => String(asset.symbol || '').toUpperCase()));
  const unknownSymbols = [...targetBySymbol.keys()].filter((symbol) => !knownSymbols.has(symbol));
  if (unknownSymbols.length > 0) {
    throw createValidationError(`unknown asset symbol(s): ${unknownSymbols.join(', ')}`);
  }

  const totalNetWorth = portfolio.summary.totalNetWorth;
  const assets = portfolio.assets.map((asset) => {
    const targetPct = targetBySymbol.get(String(asset.symbol || '').toUpperCase()) || 0;
    const targetUsd = totalNetWorth * (targetPct / 100);
    const deltaUsd = targetUsd - asset.usdValue;
    const action = deltaUsd > TRADE_EPSILON_USD
      ? 'BUY'
      : deltaUsd < -TRADE_EPSILON_USD
        ? 'SELL'
        : 'HOLD';
    const tokenDelta = asset.currentPrice > 0 ? deltaUsd / asset.currentPrice : 0;
    const simulatedQuantity = Math.max(0, asset.quantity + tokenDelta);

    return {
      coinId: asset.coinId,
      symbol: asset.symbol,
      name: asset.name,
      currentPrice: asset.currentPrice,
      currentPct: asset.currentAllocationPct,
      targetPct,
      currentUsd: asset.usdValue,
      targetUsd,
      deltaUsd,
      action,
      highlight: action !== 'HOLD',
      tokenDelta,
      simulatedQuantity,
      simulatedUsdValue: simulatedQuantity * asset.currentPrice,
    };
  });

  return {
    totalNetWorth,
    assets,
    simulatedBalances: assets.map(({ coinId, symbol, name, currentPrice, simulatedQuantity, simulatedUsdValue }) => ({
      coinId, symbol, name, currentPrice, quantity: simulatedQuantity, usdValue: simulatedUsdValue,
    })),
  };
}

module.exports = { calculateRebalance, validateTargets };
