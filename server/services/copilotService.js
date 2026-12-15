const axios = require('axios');
const { getPortfolio } = require('./portfolioService');
const { calculateRebalance } = require('./rebalanceService');

function matchHolding(message, assets) {
  const normalized = message.toUpperCase();
  return assets.find((asset) => {
    const symbol = asset.symbol.toUpperCase();
    const name = asset.name.toUpperCase();
    const escapedSymbol = symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escapedSymbol}\\b`).test(normalized)
      || normalized.includes(name);
  });
}

function parseTextTargets(message, assets) {
  const targets = {};
  for (const asset of assets) {
    const symbol = asset.symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = message.match(new RegExp(`\\b${symbol}\\s*[:=]?\\s*(\\d+(?:\\.\\d+)?)\\s*%?`, 'i'));
    if (match) targets[asset.symbol] = Number(match[1]);
  }
  return Object.keys(targets).length > 0 ? targets : null;
}

function deterministicAnswer(message, portfolio) {
  const normalized = message.toLowerCase();
  const stressMatch = normalized.match(/(\d+(?:\.\d+)?)\s*%\s*(?:drop|decline|crash|fall)|(?:drop(?:s|ped)?|decline(?:s|d)?|crash(?:es|ed)?|fall(?:s|en)?)[^\d]{0,20}(\d+(?:\.\d+)?)\s*%/i);
  if (stressMatch) {
    const dropPct = Number(stressMatch[1] || stressMatch[2]);
    const holding = matchHolding(message, portfolio.assets);
    const affectedAssets = holding ? [holding] : portfolio.assets;
    const lossUsd = affectedAssets.reduce((sum, asset) => sum + asset.usdValue * (dropPct / 100), 0);
    const remainingValue = portfolio.summary.totalNetWorth - lossUsd;
    return {
      intent: 'stress_test',
      answer: holding
        ? `If ${holding.symbol} falls ${dropPct}%, the estimated portfolio value decreases by $${lossUsd.toFixed(2)} to $${remainingValue.toFixed(2)}.`
        : `If all holdings fall ${dropPct}%, the estimated portfolio value decreases by $${lossUsd.toFixed(2)} to $${remainingValue.toFixed(2)}.`,
      data: { coinId: holding?.coinId || null, symbol: holding?.symbol || null, dropPct, lossUsd, remainingValue },
    };
  }

  if (/allocation|allocations|rebalance|target/i.test(normalized)) {
    return {
      intent: 'allocation',
      answer: `Your portfolio is worth $${portfolio.summary.totalNetWorth.toFixed(2)}. Current allocations: ${portfolio.assets.map((asset) => `${asset.symbol} ${asset.currentAllocationPct.toFixed(2)}%`).join(', ')}. Provide target percentages that add up to 100% to see a rebalance simulation.`,
      data: { totalNetWorth: portfolio.summary.totalNetWorth, assets: portfolio.assets },
    };
  }

  return {
    intent: 'portfolio_summary',
    answer: `Your portfolio is worth $${portfolio.summary.totalNetWorth.toFixed(2)}, with unrealized P&L of $${portfolio.summary.totalPnL.toFixed(2)} (${portfolio.summary.totalPnLPct.toFixed(2)}%). ${portfolio.assets.map((asset) => `${asset.name}: $${asset.usdValue.toFixed(2)} (${asset.currentAllocationPct.toFixed(2)}%)`).join('; ')}.`,
    data: portfolio,
  };
}

function extractResponseText(response) {
  if (typeof response.data.output_text === 'string') return response.data.output_text;
  return (response.data.output || [])
    .filter((item) => item.type === 'message')
    .flatMap((item) => item.content || [])
    .filter((item) => item.type === 'output_text')
    .map((item) => item.text)
    .join('\n');
}

async function answerWithOpenAI(message, portfolio) {
  const response = await axios.post('https://api.openai.com/v1/responses', {
    model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
    instructions: 'Answer as a concise crypto portfolio assistant. Use only the supplied portfolio snapshot and do not invent prices or holdings. Explain that projections are estimates.',
    input: `Portfolio snapshot (USD): ${JSON.stringify(portfolio)}\n\nUser question: ${message}`,
    max_output_tokens: 500,
  }, {
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    timeout: 20_000,
  });
  const answer = extractResponseText(response).trim();
  if (!answer) throw new Error('OpenAI returned an empty response');
  return answer;
}

async function handleCopilotQuery({ message, targets } = {}) {
  if (typeof message !== 'string' || !message.trim()) {
    const error = new Error('message must be a non-empty string');
    error.statusCode = 400;
    throw error;
  }

  const portfolio = await getPortfolio();
  if (targets !== undefined) {
    const rebalance = await calculateRebalance(targets);
    return {
      intent: 'rebalance',
      answer: 'Here is a simulated rebalance based on your target allocation. No trades were executed.',
      data: rebalance,
      source: 'deterministic',
    };
  }

  const parsedTargets = parseTextTargets(message, portfolio.assets);
  if (parsedTargets && /target|rebalance|allocation/i.test(message)) {
    const rebalance = await calculateRebalance(parsedTargets);
    return {
      intent: 'rebalance',
      answer: 'Here is a simulated rebalance based on the target allocation in your message. No trades were executed.',
      data: rebalance,
      source: 'deterministic',
    };
  }

  const fallback = deterministicAnswer(message, portfolio);
  if (process.env.OPENAI_API_KEY) {
    try {
      return {
        intent: fallback.intent,
        answer: await answerWithOpenAI(message.trim(), portfolio),
        data: fallback.data,
        source: 'openai',
      };
    } catch (error) {
      console.warn('Copilot API unavailable; using deterministic response:', error.message);
    }
  }

  return { ...fallback, source: 'deterministic' };
}

module.exports = { handleCopilotQuery };
