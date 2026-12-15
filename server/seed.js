const Asset = require('./models/Asset');

const SAMPLE_ASSETS = [
  { coinId: 'bitcoin', symbol: 'BTC', name: 'Bitcoin', quantity: 0.42, avgBuyPrice: 64250 },
  { coinId: 'ethereum', symbol: 'ETH', name: 'Ethereum', quantity: 3.5, avgBuyPrice: 3350 },
  { coinId: 'solana', symbol: 'SOL', name: 'Solana', quantity: 24, avgBuyPrice: 142 },
  { coinId: 'cardano', symbol: 'ADA', name: 'Cardano', quantity: 1800, avgBuyPrice: 0.48 },
  { coinId: 'chainlink', symbol: 'LINK', name: 'Chainlink', quantity: 85, avgBuyPrice: 16.5 },
];

async function seedAssets() {
  const assetCount = await Asset.countDocuments();
  if (assetCount !== 0) return;

  await Asset.insertMany(SAMPLE_ASSETS);
  console.log(`Seeded ${SAMPLE_ASSETS.length} sample assets`);
}

module.exports = seedAssets;
