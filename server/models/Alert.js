const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  coinId: String,
  ruleType: { type: String, enum: ['PRICE_ABOVE', 'DRIFT_PCT'] },
  threshold: Number,
  triggered: { type: Boolean, default: false },
});

module.exports = mongoose.model('Alert', alertSchema);
