CREATE TABLE IF NOT EXISTS assets (
  id SERIAL PRIMARY KEY,
  coin_id TEXT UNIQUE,
  symbol TEXT,
  name TEXT,
  quantity NUMERIC,
  avg_buy_price NUMERIC
);

CREATE TABLE IF NOT EXISTS price_cache (
  coin_id TEXT PRIMARY KEY,
  symbol TEXT,
  name TEXT,
  current_price NUMERIC,
  price_change_24h NUMERIC,
  market_cap_rank INTEGER,
  updated_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE price_cache ADD COLUMN IF NOT EXISTS market_cap_rank INTEGER;

CREATE TABLE IF NOT EXISTS trades (
  id SERIAL PRIMARY KEY,
  coin_id TEXT,
  type TEXT,
  quantity NUMERIC,
  price NUMERIC,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alerts (
  id SERIAL PRIMARY KEY,
  coin_id TEXT,
  rule_type TEXT,
  threshold NUMERIC,
  triggered BOOLEAN DEFAULT FALSE
);
