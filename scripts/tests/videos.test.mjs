// 教學動畫：目錄、學生分開、官方嵌入、以及 Notion 同步規則。不連線、不需要密鑰。
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const V = require('../../assets/js/videos.js');
const root = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

let fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : `\n   got  ${JSON.stringify(got)}\n   want ${JSON.stringify(want)}`);
};
const has = (name, cond) => { if (!cond) fail++; console.log(cond ? 'PASS' : 'FAIL', name); };

const DAUGHTER = [
  '94H8goLZI3Y', 'NI1dh3sH6lM', 'ufCoL_qus38',
  'kWI_XKR6Bgw', 'UcAyA7WJs-I', 'CxzURGXDZWw', 'w6YIVrKPsZ0', 'SOsVPoDGxvY',
  't2PIZjlEUBs', 'wHfCQCyDuzY', 'gCeub7LdIDM', '1jg-hJrc-BY', 'Kn6Itul00FE',
];
const SON = ['88wfyDIeZDY', 'Loecb-DfJ1k', 'TF_GAsmpIJg', 'VPdOPnkEnRc', 'S3vMhMufUsA', 'OWsdjqQ4GnI'];

eq('watch 網址', V.youtubeVideoId('https://www.youtube.com/watch?v=94H8goLZI3Y'), '94H8goLZI3Y');
eq('帶時間參數', V.youtubeVideoId('https://m.youtube.com/watch?v=NI1dh3sH6lM&t=12'), 'NI1dh3sH6lM');
eq('短網址', V.youtubeVideoId('https://youtu.be/ufCoL_qus38?si=abc'), 'ufCoL_qus38');
eq('nocookie 嵌入網址', V.youtubeVideoId('https://www.youtube-nocookie.com/embed/t2PIZjlEUBs'), 't2PIZjlEUBs');
eq('shorts', V.youtubeVideoId('https://www.youtube.com/shorts/wHfCQCyDuzY'), 'wHfCQCyDuzY');
eq('播放清單不是單片', V.youtubeVideoId('https://www.youtube.com/playlist?list=PLJcb5QqDbmWM'), '');
eq('別的網站即使帶 v= 也不接受', V.youtubeVideoId('https://evil.example/watch?v=94H8goLZI3Y'), '');
eq('假的 youtube 網域', V.youtubeVideoId('https://www.youtube.com.evil.com/watch?v=94H8goLZI3Y'), '');
eq('長度不對', V.youtubeVideoId('https://www.youtube.com/watch?v=short'), '');
eq('javascript 網址', V.youtubeVideoId('javascript:alert(1)'), '');

const embed = V.embedUrl('94H8goLZI3Y');
eq('嵌入網域', embed, 'https://www.youtube-nocookie.com/embed/94H8goLZI3Y?rel=0&modestbranding=1');
has('嵌入網址沒有 autoplay', !embed.includes('autoplay'));
has('嵌入許可沒有 autoplay', !V.EMBED_ALLOW.includes('autoplay'));
eq('非法 id 不產生嵌入網址', V.embedUrl('nope'), '');
eq('播放清單只留官方 list', V.officialPlaylist('https://www.youtube.com/playlist?list=PLJcb5QqDbmWM&si=1'), 'https://www.youtube.com/playlist?list=PLJcb5QqDbmWM');
eq('不是 YouTube 的播放清單丢掉', V.officialPlaylist('https://example.com/playlist?list=PLJcb5QqDbmWM'), '');

const page = (over = {}) => ({
  id: '4284d146-e57f-8198-94ce-d04ea0312e75',
  properties: {
    影片標題: { title: [{ plain_text: '日記和周記' }] },
    學生: { select: { name: '女兒' } },
    程度: { select: { name: '小三' } },
    科目: { select: { name: '中文' } },
    片種: { select: { name: '教學動畫' } },
    'YouTube 網址': { url: 'https://youtu.be/94H8goLZI3Y' },
    播放清單網址: { url: 'https://www.youtube.com/playlist?list=PLJcb5QqDbmWM' },
    排序: { number: 1 },
    上架: { checkbox: true },
    備註: { rich_text: [{ plain_text: '  可重看  ' }] },
    ...over,
  },
});
const row = V.fromNotionPage(page());
eq('Notion 列轉成女兒的目錄項', [row.student, row.level, row.subject, row.youtube, row.order, row.note], ['daughter', '小三', '中文', 'https://www.youtube.com/watch?v=94H8goLZI3Y', 1, '可重看']);
eq('未上架不收', V.fromNotionPage(page({ 上架: { checkbox: false } })), null);
eq('沒有影片網址不收', V.fromNotionPage(page({ 'YouTube 網址': { url: '' } })), null);
eq('學生不是女兒或兒子不收', V.fromNotionPage(page({ 學生: { select: { name: '爸爸' } } })), null);
eq('兒子的選項', V.fromNotionPage(page({ 學生: { select: { name: '兒子' } } })).student, 'son');
eq('Notion 頁面 ID 去掉連字號', row.id, '4284d146e57f819894ced04ea0312e75');
eq('YouTube 影片 ID 保留連字號', V.itemFromParts({ id: 'UcAyA7WJs-I', student: 'daughter', title: '語法', youtube: 'https://www.youtube.com/watch?v=UcAyA7WJs-I' }).id, 'UcAyA7WJs-I');

const catalog = JSON.parse(read('config/videos.json'));
eq('目錄剛好 19 部', catalog.videos.length, 19);
eq('女兒 13 部，順序固定', V.videosFor(catalog.videos, 'daughter').map((v) => V.youtubeVideoId(v.youtube)), DAUGHTER);
eq('兒子 6 部，順序固定', V.videosFor(catalog.videos, 'son').map((v) => V.youtubeVideoId(v.youtube)), SON);
eq('目錄裡只有這兩位', [...new Set(catalog.videos.map((v) => v.student))].sort(), ['daughter', 'son']);
has('目錄檔就是同步會寫出的格式', read('config/videos.json') === V.serializeCatalog(catalog.videos));
has('每一部都有官方觀看網址', catalog.videos.every((v) => V.watchUrl(V.youtubeVideoId(v.youtube)) === v.youtube));
eq('目錄裡的影片 ID 保留連字號', catalog.videos.find((v) => v.title === 'Unit 5 語法').id, 'UcAyA7WJs-I');
eq('目錄 19 部的兩位人數', [catalog.videos.filter((v) => v.student === 'daughter').length, catalog.videos.filter((v) => v.student === 'son').length], [13, 6]);

const subjects = [
  { name: '中文', icon: '📖' }, { name: '英文', icon: '🔤' }, { name: '數學', icon: '➗' }, { name: '科學', icon: '🔬' },
];
const daughterHtml = V.renderHtml('daughter', catalog.videos, subjects);
const sonHtml = V.renderHtml('son', catalog.videos, subjects);
const count = (html, s) => html.split(s).length - 1;
has('女兒頁有自己的影片', ['日記和周記', '記敘文', '朱莉', '單元4 秒', '除法', 'Unit 5 單詞', 'Unit 6 課文'].every((t) => daughterHtml.includes(t)));
has('女兒頁沒有兒子的影片', ['孟母三遷', '芝蘭之室', '第1集', '第2集', 'Goldfish', '朗誦練習', '情景短片'].every((t) => !daughterHtml.includes(t)));
has('兒子頁有自己的影片', ['1.1 孟母三遷', '芝蘭之室', '孟母三遷', '第1集', '第2集', 'I Did Not Eat the Goldfish', '朗誦練習', '情景短片'].every((t) => sonHtml.includes(t)));
has('兒子頁沒有女兒的影片', ['日記和周記', '記敘文', '朱莉', '單元4', '除法', 'Unit 5', 'Unit 6'].every((t) => !sonHtml.includes(t)));
eq('女兒同一片種不另加片種標題', count(daughterHtml, 'elh-video-kind'), 0);
eq('兒子在需要時顯示片種', count(sonHtml, 'elh-video-kind'), 3);
has('兒子的中文先教學動畫、再情景短片', sonHtml.indexOf('elh-video-kind">教學動畫') !== -1 && sonHtml.indexOf('elh-video-kind">教學動畫') < sonHtml.indexOf('elh-video-kind">情景短片'));
eq('女兒三個播放清單連結', count(daughterHtml, 'elh-video-playlist'), 3);
eq('女兒的新分頁連結（13 部影片加 3 個播放清單）', count(daughterHtml, 'target="_blank" rel="noopener noreferrer"'), 16);
has('一開始的 HTML 沒有 iframe，也沒有 autoplay', !daughterHtml.includes('<iframe') && !daughterHtml.includes('autoplay') && !daughterHtml.includes('youtube-nocookie'));
has('新分頁連結是官方 watch 網址', daughterHtml.includes('href="https://www.youtube.com/watch?v=94H8goLZI3Y"'));

const hostile = V.renderHtml('daughter', [
  ...catalog.videos,
  { id: 'x', student: 'daughter', level: '<小三>', subject: '中文', kind: '教學動畫', title: '<img src=x onerror=alert(1)>', youtube: 'https://www.youtube.com/watch?v=94H8goLZI3Y', note: '<b>不要</b>' },
  { id: 'bad', student: 'daughter', level: '小三', subject: '中文', kind: '教學動畫', title: '壞連結', youtube: 'https://example.com/watch?v=94H8goLZI3Y' },
  { id: 'other', student: 'other', title: '不該出現', youtube: 'https://www.youtube.com/watch?v=94H8goLZI3Y' },
], subjects);
has('標題和備註有跳脫', hostile.includes('&lt;img') && hostile.includes('&lt;b&gt;不要&lt;/b&gt;') && !hostile.includes('<img') && !hostile.includes('壞連結') && !hostile.includes('不該出現'));
eq('空的一邊有說明，不會丟出另一邊的片', V.renderHtml('son', catalog.videos.filter((v) => v.student === 'daughter'), subjects).includes('暫時沒有上架的教學動畫'), true);

const kept = [{ id: '94H8goLZI3Y', student: 'daughter', level: '小三', subject: '中文', kind: '教學動畫', title: '日記和周記', youtube: 'https://www.youtube.com/watch?v=94H8goLZI3Y', order: 1 }];
eq('有列但都播不了時不覆蓋', V.decideWrite({ pagesFetched: 3, accepted: [], previous: kept }), { write: false, blocked: true, videos: [], reason: '讀到上架列，但沒有可以播放的影片，保留現有目錄。' });
eq('真的沒有上架列時可以寫成空目錄', V.decideWrite({ pagesFetched: 0, accepted: [], previous: kept }).write, true);
eq('內容相同不重複寫', V.decideWrite({ pagesFetched: 1, accepted: kept, previous: kept }).write, false);
eq('Notion 回傳順序不同也不造成假更新', V.sameVideos([kept[0], { ...kept[0], id: 'b', title: '另一部', order: 2, youtube: 'https://www.youtube.com/watch?v=NI1dh3sH6lM' }], [{ ...kept[0], id: 'b', title: '另一部', order: 2, youtube: 'https://youtu.be/NI1dh3sH6lM' }, kept[0]]), true);
eq('預設資料庫 ID', V.resolveDatabaseId(''), V.DEFAULT_DATABASE_ID);
eq('變數可以覆寫資料庫 ID', V.resolveDatabaseId('4284d146e57f819894ced04ea0312e75'), V.DEFAULT_DATABASE_ID);
eq('壞的資料庫 ID', V.resolveDatabaseId('not-an-id'), '');

const yml = read('.github/workflows/sync-videos.yml');
const onBlock = yml.split(/^jobs:/m)[0];
has('同步 workflow 不監聽 push', !/\n\s*push:/.test(onBlock));
has('有排程和手動執行', onBlock.includes('schedule:') && onBlock.includes('workflow_dispatch:'));
has('提交訊息含 skip ci', yml.includes('[skip ci]'));
has('沿用 NOTION_TOKEN，沒有把 token 寫進檔案', yml.includes('secrets.NOTION_TOKEN') && !/ntn_|secret_[A-Za-z0-9]/.test(yml));
has('密鑰缺失時略過而不是失敗指令寫進別的 workflow', yml.includes('尚未設定 NOTION_TOKEN，略過教學動畫同步。'));
has('只提交目錄檔', yml.includes('git add config/videos.json') && yml.includes('git diff --quiet -- config/videos.json'));
const notionYml = read('.github/workflows/sync-notion.yml');
has('既有的 Firestore 同步 workflow 沒被改掉觸發條件', notionYml.includes("cron: '*/30 * * * *'") && notionYml.includes('NOTION_PARENT_PAGE_ID') && notionYml.includes('FIREBASE_SERVICE_ACCOUNT'));

const student = read('student.html');
has('學習空間有教學動畫區，而且失敗時不會拖垮整頁', student.includes('id="videos"') && student.includes('ELH_VIDEOS.mount') && student.includes('教學動畫暫時未能載入，其他學習功能仍可使用。'));
const recAt = student.indexOf('id="extras"');
const videoAt = student.indexOf('id="videos"');
const allAt = student.indexOf('>全部教材<');
has('教學動畫在推薦區下面、全部教材上面', recAt !== -1 && recAt < videoAt && videoAt < allAt);
has('首頁不嵌入教學動畫', !read('index.html').includes('videos.json') && !read('index.html').includes('ELH_VIDEOS'));
has('瀏覽器腳本不提 Notion', !read('assets/js/videos.js').includes('notion.com') && !read('assets/js/videos.js').includes('NOTION_TOKEN'));

if (fail) { console.error(`失敗 ${fail} 項`); process.exit(1); }
console.log('OK');
