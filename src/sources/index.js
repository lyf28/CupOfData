/**
 * 統一資料來源入口
 * 支援的 source keys: 'ptt' | 'dcard'
 */

import { fetchFromPTT } from './pttSource.js';
import { fetchFromDcard } from './dcardSource.js';

export const AVAILABLE_SOURCES = {
  ptt:   { label: 'PTT',   color: 'green',  fetch: fetchFromPTT },
  dcard: { label: 'Dcard', color: 'magenta', fetch: fetchFromDcard },
};

/**
 * 從多個來源平行抓取品牌相關文章
 * @param {string} brand
 * @param {string[]} sources - e.g. ['ptt', 'dcard']
 * @param {{ pages?: number, limit?: number }} options
 * @returns {Promise<{ texts: string[], articles: {title,url,source}[] }>}
 */
export async function fetchFromSources(brand, sources = ['ptt'], options = {}) {
  const enabled = sources.filter((s) => AVAILABLE_SOURCES[s]);
  if (enabled.length === 0) enabled.push('ptt');

  const results = await Promise.allSettled(
    enabled.map((key) => AVAILABLE_SOURCES[key].fetch(brand, options))
  );

  const texts = [];
  const articles = [];

  for (const result of results) {
    if (result.status === 'fulfilled') {
      texts.push(...result.value.texts);
      articles.push(...result.value.articles);
    }
  }

  return { texts, articles };
}
