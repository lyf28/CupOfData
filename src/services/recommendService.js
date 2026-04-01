/**
 * Brand recommendation pipeline — shared by CLI and API.
 * Scrapes PTT Drink board, segments by brand, then builds an AI recommendation.
 */

import 'dotenv/config';
import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
import { fetchArticle } from '../ptt/fetchArticle.js';
import { buildRecommendation } from '../recommender.js';
import { summarizeMentions } from '../ai/summarizeMentions.js';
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
 * @param {string} brand - 品牌名稱，例如「茶湯會」
 * @param {{ pages?: number, limit?: number }} options
 * @returns {Promise<{ primary: string, secondary: string[], top3: [string, object][], summary: string }>}
 */
export async function runRecommendPipeline(brand, { pages = 8, limit = 20 } = {}) {
  const latest = await getLatestIndex();
  const list = [];

  for (let i = 0; i < pages; i++) {
    const idx = latest - i;
    const url = `${BASE}/bbs/${BOARD}/index${idx}.html`;
    try {
      list.push(...parseList(await fetchHTML(url)));
    } catch {
      // skip unreachable pages
    }
    await wait(RATE_LIMIT_MS);
  }

  const seen = new Set();
  const unique = list.filter((r) => !seen.has(r.url) && seen.add(r.url));
  const targets = unique.filter((r) => r.title.includes(brand)).slice(0, limit);

  if (targets.length === 0) {
    return { primary: null, secondary: [], top3: [], summary: `PTT 上目前沒有關於「${brand}」的文章。` };
  }

  const texts = [];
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

      const relevantSegments = segments
        .filter((s) => s.brand === brand)
        .map((s) => s.content);

      // 若 AI/規則分段都找不到品牌段落，fallback 用整篇內文（確保 extractMentions 有足夠文字）
      const contentSource = relevantSegments.length > 0 ? relevantSegments : [art.content];

      const titleLines = art.title.includes(brand) ? [art.title] : [];
      let otherLines = [
        ...contentSource,
        ...(art.comments || []).map((c) => c.text),
      ].filter(
        (line) => !(GENERIC_WORDS.some((g) => line.includes(g)) && !line.includes(brand))
      );

      const filtered = [...titleLines, ...otherLines];
      if (filtered.length > 0) texts.push(filtered.join('\n'));
    } catch {
      // skip failed articles
    }
    await wait(RATE_LIMIT_MS);
  }

  const result = await buildRecommendation(brand, texts);
  const articleTitles = targets.map((t) => ({ title: t.title, url: t.url }));

  if (!result.top3 || result.top3.length === 0) {
    return {
      primary: null,
      secondary: [],
      top3: [],
      articles: articleTitles,
      summary: `找到 ${articleTitles.length} 篇命中文章，但無法從中抗別出飲品評價。若話题太少，可加大搜尋頁數再試。`,
    };
  }

  const summary = await summarizeMentions(brand, result.top3);
  return {
    primary: result.primary,
    secondary: result.secondary,
    top3: result.top3,
    articles: articleTitles,
    summary,
  };
}
