/**
 * PTT Drink 板資料來源
 * 回傳格式：[{ title, url, content, comments, source }]
 */

import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
import { fetchArticle } from '../ptt/fetchArticle.js';
import { segmentByBrandAI } from '../ai/segmentByBrandAI.js';
import { splitByPttSections } from '../utils/splitByPttSections.js';

const UA = process.env.USER_AGENT || 'CupOfData/0.1 (+project:unknown)';
const BASE = 'https://www.ptt.cc';
const BOARD = 'Drink';
const RATE_LIMIT_MS = Number(process.env.RATE_LIMIT_MS || 1200);
const GENERIC_WORDS = ['紅茶', '綠茶', '奶茶', '烏龍茶'];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchHTML(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Cookie: 'over18=1' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

async function getLatestIndex() {
  const html = await fetchHTML(`${BASE}/bbs/${BOARD}/index.html`);
  const $ = cheerio.load(html);
  const prevHref = $('.btn.wide:contains("上頁")').attr('href');
  const m = prevHref?.match(/index(\d+)\.html/);
  return m ? Number(m[1]) + 1 : null;
}

function parseList(html) {
  const $ = cheerio.load(html);
  const rows = [];
  $('.r-ent').each((_, el) => {
    const title = $(el).find('.title').text().trim();
    const href = $(el).find('.title a').attr('href');
    if (title && href) rows.push({ title, url: BASE + href });
  });
  return rows;
}

/**
 * 從 PTT Drink 板搜尋品牌相關文章，回傳處理後的文字清單
 * @param {string} brand
 * @param {{ pages?: number, limit?: number }} options
 * @returns {Promise<{ texts: string[], articles: {title,url,source}[] }>}
 */
export async function fetchFromPTT(brand, { pages = 8, limit = 20 } = {}) {
  const latest = await getLatestIndex();
  const list = [];

  for (let i = 0; i < pages; i++) {
    try {
      list.push(...parseList(await fetchHTML(`${BASE}/bbs/${BOARD}/index${latest - i}.html`)));
    } catch { /* skip */ }
    await wait(RATE_LIMIT_MS);
  }

  const seen = new Set();
  const targets = list
    .filter((r) => !seen.has(r.url) && seen.add(r.url))
    .filter((r) => r.title.includes(brand))
    .slice(0, limit);

  const texts = [];
  const articles = [];

  for (const post of targets) {
    try {
      const art = await fetchArticle(post.url);

      let sections = splitByPttSections(art.content);
      let segments = [];
      for (const sec of sections) {
        if (sec.brand === 'unknown') {
          segments.push(...(await segmentByBrandAI(sec.content)));
        } else {
          segments.push(sec);
        }
      }

      const relevantSegments = segments.filter((s) => s.brand === brand).map((s) => s.content);
      const contentSource = relevantSegments.length > 0 ? relevantSegments : [art.content];
      const titleLines = art.title.includes(brand) ? [art.title] : [];
      const otherLines = [
        ...contentSource,
        ...(art.comments || []).map((c) => c.text),
      ].filter((line) => !(GENERIC_WORDS.some((g) => line.includes(g)) && !line.includes(brand)));

      const filtered = [...titleLines, ...otherLines];
      if (filtered.length > 0) texts.push(filtered.join('\n'));
      articles.push({ title: post.title, url: post.url, source: 'PTT' });
    } catch { /* skip */ }
    await wait(RATE_LIMIT_MS);
  }

  return { texts, articles };
}
