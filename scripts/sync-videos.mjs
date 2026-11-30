// 把 Notion「教學動畫」裡已勾選「上架」的列寫進 config/videos.json。
// 只讀 NOTION_TOKEN（環境變數或 .env.local）。沒有 token 就略過，不改檔案、不以失敗結束。
// 日誌只印數量，不印影片標題、網址、備註或 token。
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { createNotion, loadEnvLocal } from './lib/notion.mjs';

const require = createRequire(import.meta.url);
const V = require('../assets/js/videos.js');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(root, 'config/videos.json');

async function queryPublished(notion, dbId) {
  const out = [];
  let cursor;
  do {
    const r = await notion.call('POST', `/databases/${dbId}/query`, {
      page_size: 100,
      filter: { property: '上架', checkbox: { equals: true } },
      ...(cursor ? { start_cursor: cursor } : {}),
    });
    out.push(...(r.results || []));
    cursor = r.has_more ? r.next_cursor : null;
  } while (cursor);
  return out;
}

function readPrevious() {
  if (!existsSync(file)) return [];
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(data.videos)) throw new Error('videos 必須是陣列');
    return data.videos;
  } catch (e) {
    const err = new Error(`config/videos.json 無法讀取（${e.message}）。為避免清掉目錄，這次不寫入。`);
    err.code = 'CATALOG';
    throw err;
  }
}

export async function syncVideos({ token, databaseId, dryRun = false } = {}) {
  const dbId = V.resolveDatabaseId(databaseId);
  if (!dbId) {
    const err = new Error('NOTION_VIDEOS_DATABASE_ID 不是有效的資料庫 ID，沒有改寫目錄。');
    err.code = 'CONFIG';
    throw err;
  }
  const notion = createNotion({ token });
  let pages;
  try {
    pages = await queryPublished(notion, dbId);
  } catch (e) {
    const hint = e.status === 401 ? 'NOTION_TOKEN 無效或沒有權限。'
      : e.status === 404 ? '找不到資料庫，或整合還沒連到「教學動畫」那一頁。'
      : e.status === 400 ? '資料庫欄位和程式不一致（需要「上架」勾選欄）。'
      : '讀取 Notion 失敗。';
    const err = new Error(`教學動畫同步：${hint}沒有改寫 config/videos.json。${e.message || ''}`);
    err.code = 'NOTION';
    throw err;
  }
  const accepted = pages.map(V.fromNotionPage).filter(Boolean);
  const decision = V.decideWrite({ pagesFetched: pages.length, accepted, previous: readPrevious() });
  const skipped = pages.length - accepted.length;
  const summary = V.groupSummary(decision.videos);
  console.log(`教學動畫同步：Notion 上架 ${pages.length} 列，可播放 ${decision.videos.length} 部。${summary ? summary + '。' : ''}${skipped ? `略過 ${skipped} 列。` : ''}`);
  if (decision.blocked) {
    const err = new Error(`教學動畫同步：${decision.reason}`);
    err.code = 'BLOCKED';
    throw err;
  }
  if (dryRun) {
    console.log('演練模式：沒有寫入 config/videos.json。');
    return { ...decision, dryRun: true };
  }
  if (!decision.write) {
    console.log(`教學動畫同步：${decision.reason}`);
    return decision;
  }
  writeFileSync(file, V.serializeCatalog(decision.videos));
  console.log('教學動畫同步：已寫入 config/videos.json。');
  return decision;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  loadEnvLocal(root);
  const token = process.env.NOTION_TOKEN || '';
  if (!token) {
    console.log('尚未設定 NOTION_TOKEN，略過教學動畫同步。網站繼續使用倉庫內的 config/videos.json。');
    process.exit(0);
  }
  syncVideos({
    token,
    databaseId: process.env.NOTION_VIDEOS_DATABASE_ID,
    dryRun: process.env.DRY_RUN === 'true',
  }).catch((e) => {
    console.error(e.message || String(e));
    process.exit(1);
  });
}
