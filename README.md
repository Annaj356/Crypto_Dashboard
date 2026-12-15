# Crypto Dashboard

A decoupled React + Express crypto portfolio dashboard backed by PostgreSQL. The API owns market polling, portfolio valuation, benchmark comparisons, rebalance simulations, copilot calculations, and alert evaluation. The React client displays API results and sends user actions to the server.

## Architecture

- `server/` — Node.js and Express REST API, PostgreSQL persistence through `pg`, CoinGecko polling, portfolio and benchmark services, rebalance simulator, copilot, and alerts.
- `client/` — React and Vite dashboard. It calls the API at `http://localhost:5000/api` and does not make market or portfolio calculations.
- PostgreSQL stores assets, cached prices, simulated trade records, and alert rules. The server initializes `server/schema.sql` and seeds five sample assets when the `assets` table is empty.

## Requirements

- Node.js 20 or later with npm
- PostgreSQL running locally, or a PostgreSQL connection URI

## Environment

Copy `server/.env.example` to `server/.env` and set `DATABASE_URL` to your PostgreSQL connection string. `PORT` defaults to `5000`. `OPENAI_API_KEY` is optional; without it, the copilot uses its deterministic server-side portfolio math. `OPENAI_MODEL` optionally selects the API model.

The client uses `http://localhost:5000/api` by default. To change it, copy `client/.env.example` to `client/.env` and set `VITE_API_URL`.

## Run locally

Start PostgreSQL first, then run the API in one terminal:

```bash
cd server
npm install
npm run dev
```

Run the Vite dashboard in a second terminal:

```bash
cd client
npm install
npm run dev
```

Open the local URL printed by Vite. The API health check is available at [http://localhost:5000/api/health](http://localhost:5000/api/health).

## API endpoints

- `GET /api/watchlist`, `GET /api/portfolio`, `GET /api/candles/:coinId`, `GET /api/benchmark`
- `POST /api/rebalance`, `POST /api/copilot`
- `GET /api/alerts`, `POST /api/alerts`, `DELETE /api/alerts/:id`

All rebalance, copilot, alert-trigger, and portfolio calculations run on the server. Trades are simulated only; the dashboard does not connect to an exchange.
