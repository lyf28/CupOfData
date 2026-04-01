import 'dotenv/config';
import express from 'express';
import { fetchLatestPosts } from './ptt/fetchLatestPosts.js';
import { runRecommendPipeline } from './services/recommendService.js';

const app = express();
const PORT = Number(process.env.PORT || 8787);

app.use(express.json());

// In-memory cache for PTT latest posts (5 min TTL)
const PTT_CACHE_TTL = 5 * 60 * 1000;
const pttCache = { data: null, at: 0 };

const DRINK_KEYWORDS = [
  '飲料',
  '手搖',
  '咖啡',
  '茶',
  '奶茶',
  '珍珠',
  '鮮奶茶',
  '果汁',
  '紅茶',
  '綠茶',
  '烏龍',
  '可可',
  '拿鐵',
  '多多',
  '飲品',
  '喝什麼',
  '甜度',
  '無糖',
  '微糖',
  '去冰',
  '少冰',
  '熱飲',
  '冷飲',
];

const STOP_WORDS = new Set([
  '請問',
  '可以',
  '推薦',
  '哪家',
  '哪間',
  '有沒有',
  '飲料',
  '手搖',
  '咖啡',
  '茶',
  '比較',
  '好喝',
  '最近',
  '想喝',
  '想找',
  '適合',
  '什麼',
  '一下',
  '一下子',
  '一下嗎',
]);

function normalizeText(text) {
  return (text || '').trim().toLowerCase();
}

function extractKeywords(question) {
  const chunks = (question.match(/[\u4e00-\u9fa5A-Za-z0-9]{2,}/g) || []).map((item) =>
    item.toLowerCase()
  );
  return chunks.filter((chunk) => !STOP_WORDS.has(chunk));
}

function isDrinkQuestion(question, posts) {
  const text = normalizeText(question);
  if (!text) return false;

  if (DRINK_KEYWORDS.some((word) => text.includes(word))) return true;

  const keywords = extractKeywords(question);
  if (!keywords.length) return false;

  const hitCount = keywords.filter((kw) =>
    posts.some((post) => normalizeText(post.title).includes(kw))
  ).length;

  return hitCount > 0;
}

function scorePostByKeywords(post, keywords) {
  if (!keywords.length) return 0;
  const title = normalizeText(post.title);
  let score = 0;
  for (const kw of keywords) {
    if (title.includes(kw)) score += 3;
  }
  score += Math.max(0, Number(post.pushCount) || 0) / 20;
  return score;
}

function createRecommendationAnswer(question, posts) {
  const keywords = extractKeywords(question);
  const ranked = posts
    .map((post) => ({ post, score: scorePostByKeywords(post, keywords) }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (b.post.createdAtUnix || 0) - (a.post.createdAtUnix || 0);
    });

  const withSignal = ranked.filter((item) => item.score > 0).slice(0, 3);
  const picks = (withSignal.length ? withSignal : ranked.slice(0, 3)).map((item) => item.post);

  if (!picks.length) {
    return '目前抓到的資料太少，暫時無法提供推薦，請稍後再試一次。';
  }

  const lines = picks.map((post, index) => {
    const reason = keywords.length
      ? `和你的關鍵字「${keywords.join('、')}」有關`
      : '是近期討論度較高的文章';
    return `${index + 1}. ${post.title}（推文 ${post.pushCount}）- ${reason}`;
  });

  return [
    '根據目前爬到的 drink 版文章，這幾個方向可以先試：',
    ...lines,
    '如果你願意補充店名、預算或甜度偏好，我可以再縮小成更精準的 1-2 個推薦。',
  ].join('\n');
}

app.get('/healthz', (_, res) => {
  res.json({ ok: true, service: 'cupofdata-api', now: new Date().toISOString() });
});

app.get('/api/ptt/latest', async (req, res) => {
  try {
    const now = Date.now();
    if (pttCache.data && now - pttCache.at < PTT_CACHE_TTL) {
      return res.json(pttCache.data);
    }
    const payload = await fetchLatestPosts({
      board: req.query.board || 'drink',
      pageCount: req.query.pages || 2,
      limit: req.query.limit || 30,
    });
    pttCache.data = payload;
    pttCache.at = now;
    res.json(payload);
  } catch (error) {
    res.status(502).json({
      message: 'Failed to crawl PTT latest posts.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

app.post('/api/ai/recommend', async (req, res) => {
  try {
    const brand = String(req.body?.brand || '').trim();
    const question = String(req.body?.question || '').trim();
    const query = brand || question;
    const sources = Array.isArray(req.body?.sources) && req.body.sources.length
      ? req.body.sources.filter((s) => typeof s === 'string')
      : ['ptt'];

    if (!query) {
      res.status(400).json({ message: 'brand or question is required.' });
      return;
    }

    // 品牌查詢直接進 pipeline；純文字問句才做飲料關聯性過濾
    if (!brand && !isDrinkQuestion(query, [])) {
      res.status(400).json({
        blocked: true,
        answer: '我只能回答和飲料、手搖、咖啡或茶相關的問題，其他主題目前不提供。',
      });
      return;
    }

    const result = await runRecommendPipeline(query, { pages: 5, limit: 15, sources });
    res.json({
      blocked: false,
      primary: result.primary,
      secondary: result.secondary,
      top3: result.top3.map(([drink, data]) => ({ drink, count: data.count })),
      articles: result.articles || [],
      summary: result.summary,
    });
  } catch (error) {
    res.status(502).json({
      message: 'Failed to generate recommendation.',
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

app.listen(PORT, () => {
  console.log(`CupOfData API listening on http://localhost:${PORT}`);
});
