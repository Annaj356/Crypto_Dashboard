require('dotenv').config();

const cors = require('cors');
const express = require('express');
const { pool, initDb } = require('./config/db');
const apiRouter = require('./routes/api');
const { startPricePoller } = require('./services/pricePoller');

const app = express();
const port = Number(process.env.PORT) || 5000;

app.use(cors());
app.use(express.json());
app.use('/api', apiRouter);

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

async function startServer() {
  try {
    await initDb();
    startPricePoller();

    app.listen(port, () => {
      console.log(`API server listening on port ${port}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exitCode = 1;
  }
}

startServer();
