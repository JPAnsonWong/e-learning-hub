// 瀏覽器實測用的本機伺服器：提供專案檔案，但把 /assets/js/sync.js 換成「模擬 Firestore」
// （多個集合、即時監聽、模擬安全規則）。全部是假資料，不連任何真實服務。用法見 scripts/dev/README.md。
// 執行：node scripts/dev/fake-firestore-server.cjs   然後開 http://localhost:8780/checkin.html?s=daughter
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const PORT = Number(process.env.PORT) || 8780;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };

// 這段會被當成網站的 sync.js 送出（在瀏覽器裡執行）。網址加 ?fail=perm 可模擬「沒有權限」。
const FAKE_SYNC = `
const ELH_SYNC = (() => {
  const DR = ELH_DAILY, now = Date.now(), today = DR.hkDate(now), monday = DR.mondayOf(today), yest = DR.addDays(today, -1);
  const mode = new URLSearchParams(location.search).get('fail');
  const mk = (id, student, date, cat, title, points, o = {}) => [id, { student, date, cat, title, points, basePoints: points, optional: false, note: '', desc: '', order: 1, done: false, doneAt: null, fix: null, notionDone: false, ...o }];
  const cols = {
    checkins: new Map([
      mk('d1', 'daughter', today, 'learn', '學校功課', 1, { order: 1, desc: '完成當天所有學校功課' }),
      mk('d2', 'daughter', today, 'learn', '數學練習', 1, { order: 2, desc: '先做完課本練習，再做補充練習，最後請家長檢查並簽名，錯題要訂正兩次' }),
      mk('d3', 'daughter', today, 'habit', '練琴', 2, { order: 3 }), mk('d4', 'daughter', today, 'habit', '整理書包', 1, { order: 4 }),
      mk('d5', 'daughter', today, 'habit', '待評分任務', null, { order: 5 }), mk('d6', 'daughter', today, 'learn', '補習功課（若有）', 1, { order: 6, optional: true }),
      mk('d7', 'daughter', monday, 'week', '每周閱讀', 3, { order: 7 }),
      mk('d8', 'daughter', today, 'habit', '早睡', 1, { order: 8, done: true, doneAt: now - 1000, points: 1, basePoints: 2, note: '只做了一半' }), // 爸爸改過分數的樣子
      mk('d9', 'daughter', today, 'habit', '練字', 1, { order: 9, fix: 'untick', note: '沒做完' }),                                       // 爸爸取消打卡的樣子
      mk('y1', 'daughter', yest, 'habit', '昨日任務 A', 2, { done: true, doneAt: now - 86400000 }),
      mk('s1', 'son', today, 'learn', '學校功課', 1, { order: 1, desc: '完成當天所有學校功課，並請家長檢查簽名後才算完成' }),
      mk('s2', 'son', today, 'habit', '練琴', 2, { order: 2 }), mk('s3', 'son', today, 'habit', '整理書包', 1, { order: 3 }),
      mk('s4', 'son', today, 'learn', '補習功課（若有）', 1, { order: 4, optional: true }), mk('s5', 'son', monday, 'week', '整理房間', 4, { order: 5 }),
    ]),
    countdowns: new Map([
      ['c1', { title: '第一次考試', date: DR.addDays(today, 5), who: ['daughter', 'son'], note: '', type: '考試' }],
      ['c2', { title: '聖誕假期', date: DR.addDays(today, 30), who: ['son'], note: '', type: '假期' }],
      ['c3', { title: '今天生日', date: today, who: ['daughter'], note: '', type: '生日' }],
      ['c4', { title: '已過去', date: DR.addDays(today, -3), who: ['daughter'], note: '', type: '其他' }],
    ]),
    rewards: new Map([
      ['tv', { name: '看電視 30 分鐘', cost: 40, icon: '📺', limit: 2, desc: '' }], ['game', { name: '玩遊戲 30 分鐘', cost: 40, icon: '🎮', limit: null, desc: '' }],
      ['book', { name: '買一本喜歡的書', cost: 300, icon: '📕', limit: null, desc: '' }], ['trip', { name: '週末家庭活動', cost: 1500, icon: '🎡', limit: null, desc: '你決定' }],
    ]),
    redemptions: new Map([
      ['r1', { student: 'daughter', rewardId: 'tv', name: '看電視 30 分鐘', icon: '📺', cost: 40, status: 'approved', date: today, requestedAt: now - 5000, note: '', page: 'p1' }],
      ['r2', { student: 'daughter', rewardId: 'tv', name: '看電視 30 分鐘', icon: '📺', cost: 40, status: 'pending', date: today, requestedAt: now - 4000, note: '', page: 'p2' }],
      ['r3', { student: 'daughter', rewardId: 'game', name: '玩遊戲 30 分鐘', icon: '🎮', cost: 40, status: 'rejected', date: today, requestedAt: now - 3000, note: '功課未完成', page: 'p3' }],
    ]),
  };
  const listeners = [], writes = [];
  const match = (q, d) => (q.cons || []).every((c) => (c.op === 'in' ? c.vals.includes(d[c.field]) : c.op === '==' ? d[c.field] === c.vals : true));
  const snap = (q) => ({ docs: [...cols[q.coll.name]].filter(([, d]) => match(q, d)).map(([id, d]) => ({ id, data: () => ({ ...d }) })) });
  const toQ = (x) => (x.coll ? x : { coll: x, cons: [] });
  const fire = () => setTimeout(() => listeners.forEach((l) => l.cb(snap(l.q))), 10);
  const perm = () => { throw { code: 'permission-denied' }; };
  const fsx = {
    collection: (db, name) => ({ name }), doc: (db, col, id) => ({ col, id }), where: (field, op, vals) => ({ field, op, vals }),
    query: (coll, ...cons) => ({ coll, cons }), serverTimestamp: () => 'TS',
    onSnapshot(x, cb, err) {
      const q = toQ(x);
      if (mode === 'perm') { setTimeout(() => err({ code: 'permission-denied' }), 50); return () => {}; }
      listeners.push({ q, cb }); setTimeout(() => cb(snap(q)), 30); return () => {};
    },
    async getDocs(x) { if (mode === 'perm') perm(); return snap(toQ(x)); },
    async updateDoc(ref, upd) { // 模擬安全規則：網站只能切換打卡狀態
      if (ref.col !== 'checkins') perm();
      const keys = Object.keys(upd).filter((k) => k !== 'updatedAt');
      if (!keys.every((k) => ['done', 'doneAt'].includes(k)) || typeof upd.done !== 'boolean' || mode === 'perm') perm();
      Object.assign(cols.checkins.get(ref.id), upd); writes.push({ id: ref.id, ...upd }); fire();
    },
    async addDoc(coll, data) { // 模擬安全規則：兌換申請（狀態固定 pending、積分必須等於獎勵清單）
      if (coll.name !== 'redemptions' || mode === 'perm') perm();
      const rw = cols.rewards.get(data.rewardId);
      const okKeys = Object.keys(data).every((k) => ['student', 'rewardId', 'name', 'icon', 'cost', 'status', 'date', 'requestedAt', 'note', 'page'].includes(k));
      if (!okKeys || data.status !== 'pending' || !['daughter', 'son'].includes(data.student) || !(data.cost > 0) || !rw || rw.cost !== data.cost) perm();
      const id = 'new' + (writes.length + 1); cols.redemptions.set(id, { ...data }); writes.push({ add: id, ...data }); fire(); return { id };
    },
  };
  // 給測試頁用：window.__writes（寫入記錄）、window.__cols（資料）、window.__approve(id, status)（模擬爸爸在 Notion 批准或拒絕）
  window.__writes = writes; window.__cols = cols;
  window.__approve = (id, status = 'approved') => { Object.assign(cols.redemptions.get(id), { status }); fire(); };
  const extra = { daughter: { base: 87, confirmed: 500 }, son: { base: 21, confirmed: 3 } };
  const RECS = { daughter: ['eng-3d-unit4-lets-go-shopping', 'gk-exam1-mock-100', 'math-3d-exam1-mock-paper'], son: ['chi-s1-unit1-quiz'] };
  let seeded = false;
  const setup = (sid) => {
    ELH.setExtra(sid, extra[sid]); ELH.setRecs(sid, RECS[sid] || []);
    if (!seeded) { seeded = true; // 直接寫入「最近學習」時間（不要用忙等迴圈，瀏覽器虛擬時間下時間不會前進）
      const db = JSON.parse(localStorage.getItem('elh.progress.v1') || '{}');
      db.daughter = { items: { 'gk-exam1-mock-100': { last: Date.now() - 7200000, completions: [] }, 'math-3d-exam1-mock-paper': { last: Date.now() - 3600000, completions: [] } } };
      localStorage.setItem('elh.progress.v1', JSON.stringify(db)); }
  };
  return {
    async init() { return true; },
    async pull(sid) { setup(sid); return true; },
    async pullAll(students) { students.forEach((s) => setup(s.id)); return true; },
    async getFs() { return { db: {}, fs: fsx }; },
    get state() { return 'online'; },
  };
})();`;

http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  if (u === '/assets/js/sync.js') { res.writeHead(200, { 'Content-Type': types['.js'] }); return res.end(FAKE_SYNC); }
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(PORT, () => console.log('fake-firestore server on http://localhost:' + PORT));
