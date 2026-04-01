/**
 * Brand recommendation pipeline — shared by CLI and API.
 * Uses pluggable data sources (PTT, Dcard, …).
 */

import 'dotenv/config';
import { buildRecommendation } from '../recommender.js';
import { summarizeMentions } from '../ai/summarizeMentions.js';
import { fetchFromSources } from '../sources/index.js';

/**
 * @param {string} brand - 品牌名稱，例如「茶湯會」
 * @param {{ pages?: number, limit?: number, sources?: string[] }} options
 * @returns {Promise<{ primary, secondary, top3, articles, summary }>}
 */
export async function runRecommendPipeline(brand, { pages = 8, limit = 20, sources = ['ptt'] } = {}) {
  const { texts, articles } = await fetchFromSources(brand, sources, { pages, limit });

  if (articles.length === 0) {
    const srcLabel = sources.join('、').toUpperCase();
    return {
      primary: null,
      secondary: [],
      top3: [],
      articles: [],
      summary: `在 ${srcLabel} 上目前找不到關於「${brand}」的文章。`,
    };
  }

  const result = await buildRecommendation(brand, texts);

  if (!result.top3 || result.top3.length === 0) {
    return {
      primary: null,
      secondary: [],
      top3: [],
      articles,
      summary: `找到 ${articles.length} 篇命中文章，但無法從中抽別出飲品評價。若話題太少，可加大搜尋頁數再試。`,
    };
  }

  const summary = await summarizeMentions(brand, result.top3);
  return {
    primary: result.primary,
    secondary: result.secondary,
    top3: result.top3,
    articles,
    summary,
  };
}
