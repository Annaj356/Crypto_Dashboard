const mongoose = require('mongoose');

const tradeSchema = new mongoose.Schema({
  coinId: String,
  type: { type: String, enum: ['BUY', 'SELL'] },
  quantity: Number,
  price: Number,
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Trade', tradeSchema);
