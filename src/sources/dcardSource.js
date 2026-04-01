/**
 * Dcard 飲食版資料來源
 * 使用 Dcard 公開 REST API（無需 Auth）
 * 回傳格式：{ texts: string[], articles: {title,url,source}[] }
 */

import fetch from 'node-fetch';

const UA = process.env.USER_AGENT || 'CupOfData/0.1 (+project:unknown)';
const DCARD_API = 'https://www.dcard.tw/service/api/v2';
const RATE_LIMIT_MS = Number(process.env.RATE_LIMIT_MS || 1200);
// 搜尋範圍：飲食板 + 閒聊板（常有手搖討論）
const FORUMS = ['food', 'girl'];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function apiFetch(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': UA,
      Accept: 'application/json',
    },
  });
  if (!res.ok) throw new Error(`Dcard API ${res.status} for ${url}`);
  return res.json();
}

async function fetchForumPosts(forum, limit = 30) {
  return apiFetch(`${DCARD_API}/forums/${forum}/posts?popular=false&limit=${limit}`);
}

async function fetchPostDetail(id) {
  const [post, comments] = await Promise.all([
    apiFetch(`${DCARD_API}/posts/${id}`),
    apiFetch(`${DCARD_API}/posts/${id}/comments?limit=50`).catch(() => []),
  ]);
  return { post, comments: Array.isArray(comments) ? comments : [] };
}

/**
 * 從 Dcard 搜尋品牌相關文章，回傳處理後的文字清單
 * @param {string} brand
 * @param {{ limit?: number }} options
 * @returns {Promise<{ texts: string[], articles: {title,url,source}[] }>}
 */
export async function fetchFromDcard(brand, { limit = 10 } = {}) {
  const texts = [];
  const articles = [];
  const generic = ['紅茶', '綠茶', '奶茶', '烏龍茶'];

  for (const forum of FORUMS) {
    let posts;
    try {
      posts = await fetchForumPosts(forum, 50);
    } catch {
      continue;
    }

    const targets = (posts || [])
      .filter((p) => p.title?.includes(brand) || p.excerpt?.includes(brand))
      .slice(0, limit);

    for (const p of targets) {
      try {
        await wait(RATE_LIMIT_MS);
        const { post, comments } = await fetchPostDetail(p.id);

        const titleLines = (post.title || '').includes(brand) ? [post.title] : [];
        const contentLines = (post.content || '')
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .filter((l) => !(generic.some((g) => l.includes(g)) && !l.includes(brand)));
        const commentLines = comments
          .map((c) => c.content || '')
          .filter((l) => l.includes(brand));

        const filtered = [...titleLines, ...contentLines, ...commentLines];
        if (filtered.length > 0) texts.push(filtered.join('\n'));

        articles.push({
          title: post.title,
          url: `https://www.dcard.tw/f/${forum}/p/${p.id}`,
          source: 'Dcard',
        });
      } catch { /* skip */ }
      await wait(RATE_LIMIT_MS);
    }
  }

  return { texts, articles };
}
