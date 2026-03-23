import 'dotenv/config';
import express from 'express';
import { fetchLatestPosts } from './ptt/fetchLatestPosts.js';

const app = express();
const PORT = Number(process.env.PORT || 8787);

app.get('/healthz', (_, res) => {
  res.json({ ok: true, service: 'cupofdata-api', now: new Date().toISOString() });
});

app.get('/api/ptt/latest', async (req, res) => {
  try {
    const payload = await fetchLatestPosts({
      board: req.query.board || 'drink',
      pageCount: req.query.pages || 2,
      limit: req.query.limit || 30,
    });
    res.json(payload);
  } catch (error) {
    res.status(502).json({
      message: 'Failed to crawl PTT latest posts.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

app.listen(PORT, () => {
  console.log(`CupOfData API listening on http://localhost:${PORT}`);
});
