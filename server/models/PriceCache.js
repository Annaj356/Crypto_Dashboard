const mongoose = require('mongoose');

const priceCacheSchema = new mongoose.Schema({
  coinId: { type: String, unique: true, required: true },
  symbol: String,
  name: String,
  currentPrice: Number,
  priceChange24h: Number,
  updatedAt: Date,
});

module.exports = mongoose.model('PriceCache', priceCacheSchema);
