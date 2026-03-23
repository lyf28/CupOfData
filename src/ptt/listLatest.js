import { fetchLatestPosts } from './fetchLatestPosts.js';

async function main() {
  const payload = await fetchLatestPosts({
    board: 'drink',
    pageCount: 2,
    limit: 20,
  });

  if (payload.posts.length === 0) {
    console.log('😿 沒抓到任何文章。');
    return;
  }

  console.log(`🧋 PTT《${payload.board}》最新文章（${payload.count} 筆）：`);
  for (const r of payload.posts) {
    console.log(`- ${r.date}｜${r.title}｜${r.url}`);
  }
}

main().catch((e) => {
  console.error('Unexpected error:', e);
  process.exit(1);
});