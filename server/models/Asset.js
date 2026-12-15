const mongoose = require('mongoose');

const assetSchema = new mongoose.Schema({
  coinId: { type: String, unique: true, required: true },
  symbol: String,
  name: String,
  quantity: Number,
  avgBuyPrice: Number,
});

module.exports = mongoose.model('Asset', assetSchema);
