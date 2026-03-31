import 'dotenv/config';
import * as cheerio from 'cheerio';
import fetch from 'node-fetch';

const BASE = 'https://www.ptt.cc';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parsePushCount(text) {
  const value = (text || '').trim();
  if (!value) return 0;
  if (value === '爆') return 100;
  if (value.startsWith('X')) {
    const n = Number(value.slice(1));
    return Number.isFinite(n) ? -n : -1;
  }

  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function resolveArticleUrl(href) {
  if (!href) return null;
  if (href.startsWith('http://') || href.startsWith('https://')) return href;
  return `${BASE}${href}`;
}

function extractPostTimestamp(url) {
  const match = (url || '').match(/\/M\.(\d+)\./);
  if (!match) return 0;
  const n = Number(match[1]);
  return Number.isFinite(n) ? n : 0;
}

async function fetchHtml(url, userAgent, timeoutMs) {
  const maxAttempts = 3;
  let lastError;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': userAgent,
          Cookie: 'over18=1',
          Accept: 'text/html,application/xhtml+xml',
        },
        signal: controller.signal,
      });

      if (res.ok) {
        return await res.text();
      }

      const transient = [408, 429, 500, 502, 503, 504].includes(res.status);
      lastError = new Error(`PTT request failed: ${res.status} ${res.statusText}`);
      if (!transient || attempt === maxAttempts) throw lastError;
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts) throw lastError;
    } finally {
      clearTimeout(timer);
    }

    await sleep(500 * attempt);
  }

  throw lastError || new Error('PTT request failed after retries.');
}

function parseListingPage(html) {
  const $ = cheerio.load(html);
  const rows = [];

  $('.r-ent').each((_, el) => {
    const title = $(el).find('.title').text().trim();
    const href = $(el).find('.title a').attr('href');
    const date = $(el).find('.meta .date').text().trim();
    const author = $(el).find('.meta .author').text().trim();
    const push = $(el).find('.nrec').text().trim();

    // Deleted posts do not have links; skip them for cleaner output.
    if (!title || !href) return;

    rows.push({
      title,
      date,
      author,
      push,
      pushCount: parsePushCount(push),
      url: resolveArticleUrl(href),
    });
  });

  const prevPath = $('.btn-group-paging a')
    .filter((_, a) => $(a).text().includes('上頁'))
    .attr('href');

  return { rows, prevPath: prevPath || null };
}

export async function fetchLatestPosts(options = {}) {
  const board = (options.board || 'drink').trim();
  const pageCount = Math.max(1, Math.min(Number(options.pageCount) || 1, 10));
  const limit = Math.max(1, Math.min(Number(options.limit) || 20, 100));
  const timeoutMs = Math.max(3000, Math.min(Number(options.timeoutMs) || 20000, 45000));
  const userAgent =
    options.userAgent || process.env.USER_AGENT || 'CupOfData/0.2 (+project:CupOfData)';

  const visited = new Set();
  const collected = [];
  let sourceIndex = 0;

  let url = `${BASE}/bbs/${board}/index.html`;

  for (let i = 0; i < pageCount; i += 1) {
    const html = await fetchHtml(url, userAgent, timeoutMs);
    const { rows, prevPath } = parseListingPage(html);

    for (const row of rows) {
      if (!row.url || visited.has(row.url)) continue;
      visited.add(row.url);
      collected.push({
        ...row,
        createdAtUnix: extractPostTimestamp(row.url),
        sourceIndex,
      });
      sourceIndex += 1;
      if (collected.length >= limit) break;
    }

    if (collected.length >= limit || !prevPath) break;
    url = resolveArticleUrl(prevPath);
  }

  const posts = collected
    .slice()
    .sort((a, b) => {
      if (b.createdAtUnix !== a.createdAtUnix) return b.createdAtUnix - a.createdAtUnix;
      return a.sourceIndex - b.sourceIndex;
    })
    .map(({ sourceIndex: _, ...rest }) => rest);

  return {
    source: 'PTT',
    board,
    requestedPageCount: pageCount,
    limit,
    count: posts.length,
    fetchedAt: new Date().toISOString(),
    posts,
  };
}
