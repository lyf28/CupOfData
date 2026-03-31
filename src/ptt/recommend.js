/**
 * 🧋 CupOfData Recommend CLI - v0.1
 * 整合 PTT 爬取結果與推薦系統
 */

import 'dotenv/config';
import { runRecommendPipeline } from '../services/recommendService.js';

/**
 * CLI entry:
 *   node src/ptt/recommend.js <brand> [pages=8] [limit=20] [--log]
 */
async function main() {
  const args = process.argv.slice(2);
  const [brand = '', pagesArg = '8', limitArg = '20'] = args;
  const pages = Number(pagesArg);
  const limit = Number(limitArg);

  if (!brand) {
    console.error('Usage: node src/ptt/recommend.js <品牌> [pages] [limit]');
    process.exit(1);
  }

  console.log(`🔎 開始分析 ${brand}｜抓取 ${pages} 頁內文（最多 ${limit} 篇）`);

  const result = await runRecommendPipeline(brand, { pages, limit });

  if (!result.top3 || result.top3.length === 0) {
    console.log('\n✅ 推薦結果（統計版）：');
    console.log('目前還沒有可靠的飲料推薦（相關心得太少或都被過濾掉）～');
    console.log('\n🪄 AI 摘要：');
    console.log(result.summary);
    console.log('\n📊 Top 3：（無）');
    return;
  }

  console.log('\n✅ 推薦結果（統計版）：');
  console.log(result.primary);
  for (const s of result.secondary) console.log('・', s);

  console.log('\n🪄 AI 摘要：');
  console.log(result.summary);

  console.log('\n📊 Top 3：');
  for (const [drink, data] of result.top3) {
    console.log(`- ${drink} (${data.count} 次)`);
  }
}

main().catch((e) => {
  console.error('Unexpected error:', e);
  process.exit(1);
});

