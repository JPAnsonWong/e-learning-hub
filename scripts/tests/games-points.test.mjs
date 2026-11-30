// 遊戲積分（貪食蛇、記單詞）併入總分的測試。執行：node scripts/tests/games-points.test.mjs
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { applyGame, mergeVocab, runGamesSync } from '../lib/games-points.mjs';

let fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : `\n   got  ${JSON.stringify(got)}\n   want ${JSON.stringify(want)}`); };

// ---------- applyGame（純函式） ----------
const C3 = { perPoint: 3, dailyCap: 30 };
let s = applyGame(null, 500, C3, 'D1');
eq('G1 第一次只記零點，不加分', [s.base, s.credited], [500, 0]);
s = applyGame(s, 509, C3, 'D1');
eq('G2 新增 9 分、3 分 = 1 分 → 3 分', s.credited, 3);
s = applyGame(s, 511, C3, 'D1');
eq('G3 不足 3 分的零頭先留著（只多了 2，合計 11 → 3）', s.credited, 3);
s = applyGame(s, 512, C3, 'D1');
eq('G4 零頭湊滿後再加 1', s.credited, 4);
// 每日上限
let c = applyGame(null, 0, { perPoint: 1, dailyCap: 30 }, 'D1');
c = applyGame(c, 100, { perPoint: 1, dailyCap: 30 }, 'D1');
eq('G5 一天最多計入 30 分', [c.credited, c.today], [30, 30]);
c = applyGame(c, 100, { perPoint: 1, dailyCap: 30 }, 'D1');
eq('G6 同一天再同步不會多算', c.credited, 30);
c = applyGame(c, 100, { perPoint: 1, dailyCap: 30 }, 'D2');
eq('G7 隔天補上超出的部分（再 30）', [c.credited, c.today], [60, 30]);
// 遊戲分數下降／重置
let d = applyGame(applyGame(null, 100, { perPoint: 1, dailyCap: 99 }, 'D1'), 140, { perPoint: 1, dailyCap: 99 }, 'D1');
eq('G8 先賺 40 分', d.credited, 40);
d = applyGame(d, 10, { perPoint: 1, dailyCap: 99 }, 'D2');
eq('G9 遊戲分數被重置：已計入的不扣回', d.credited, 40);
d = applyGame(d, 15, { perPoint: 1, dailyCap: 99 }, 'D2');
eq('G10 重置後新增的 5 分照常計入', d.credited, 45);
eq('G11 空值當 0、負數不計', applyGame(applyGame(null, null, C3, 'D1'), -5, C3, 'D1').credited, 0);

// 拔河：勝一局 = 3 分，每天最多 30 分（10 局），重置不扣回
let t = applyGame(applyGame(null, 5, { perPoint: 1, multiplier: 3, dailyCap: 30 }, 'D1'), 7, { perPoint: 1, multiplier: 3, dailyCap: 30 }, 'D1');
eq('T1 勝 2 局 → 6 分', t.credited, 6);
t = applyGame(t, 30, { perPoint: 1, multiplier: 3, dailyCap: 30 }, 'D1');
eq('T2 一天最多 30 分（再多勝也只加到 30）', [t.credited, t.today], [30, 30]);
t = applyGame(t, 30, { perPoint: 1, multiplier: 3, dailyCap: 30 }, 'D2');
eq('T3 隔天補上剩餘的勝場', t.credited, 60);
t = applyGame(t, 2, { perPoint: 1, multiplier: 3, dailyCap: 30 }, 'D3');
eq('T4 勝場被重置不扣回；之後勝 1 局照加 3', [t.credited, applyGame(t, 3, { perPoint: 1, multiplier: 3, dailyCap: 30 }, 'D3').credited], [60, 63]);

// ---------- mergeVocab ----------
let v = mergeVocab({}, [{ id: 'w1', points: 3 }, { id: 'w2', points: -1 }, { id: 'w3' }]);
eq('V1 沒有 points 的單詞不計；總分加總', v.total, 2);
v = mergeVocab(v.words, [{ id: 'w2', points: -5 }]);
eq('V2 只更新有變動的單詞；總分最低 0', v.total, 0);

// ---------- runGamesSync（假資料來源與記憶體資料庫） ----------
const mem = () => { const m = new Map(); return { m, async getDoc(c, id) { return m.get(c + '/' + id) ?? null; }, async setDoc(c, id, data, { merge = true } = {}) { m.set(c + '/' + id, merge ? { ...(m.get(c + '/' + id) || {}), ...data } : data); } }; };
const store = mem();
let snake = 100, reads = 0, wins = 5;
const vocab = { w1: { points: 4, updatedMs: 1000 }, w2: { points: 2, updatedMs: 1000 } };
let sinceSeen = [];
const source = {
  async snakeTotal(id) { return id === 'S-D' ? snake : null; },
  async tugWins(id) { return id === 'S-D' ? wins : null; },
  async vocabDocs(id, since) { sinceSeen.push(since); reads++; return Object.entries(vocab).filter(([, x]) => since == null || x.updatedMs > since).map(([k, x]) => ({ id: k, ...x })); },
};
const cfg = { snake: { perPoint: 3, dailyCap: 30 }, vocab: { perPoint: 1, dailyCap: 30 }, tug: { perPoint: 1, multiplier: 3, dailyCap: 30 } };
const map = { daughter: { snake: 'S-D', vocab: 'V-D' }, son: { snake: 'S-MISSING' } };
const run = (today) => runGamesSync({ map, cfg, source, store, today });
await run('D1');
eq('R1 第一次同步：總表寫入 0 分', (await store.getDoc('checkin_totals', 'daughter')).games, { snake: 0, vocab: 0, tug: 0 });
snake = 112; wins = 7; vocab.w1 = { points: 7, updatedMs: 2000 };
await run('D1');
eq('R2 貪食蛇新增 12 分 → 4；單詞新增 3 分 → 3', (await store.getDoc('checkin_totals', 'daughter')).games, { snake: 4, vocab: 3, tug: 6 });
eq('R3 單詞第二次只讀有變動的文件（用上次的時間點）', sinceSeen.slice(0, 2), [null, 1000]);
await run('D1');
eq('R4 沒有變動時不重複計入', (await store.getDoc('checkin_totals', 'daughter')).games, { snake: 4, vocab: 3, tug: 6 });
await run('D2');
eq('R5 隔天做一次完整重讀，數字不變', [sinceSeen.at(-1), (await store.getDoc('checkin_totals', 'daughter')).games], [null, { snake: 4, vocab: 3, tug: 6 }]);
eq('R6 遊戲裡找不到的學生（兒子）略過（不當作 0 分、不加分）', await store.getDoc('checkin_totals', 'son'), { games: { snake: 0, vocab: 0, tug: 0 } });
const bad = await runGamesSync({ map: { daughter: { vocab: 'V-D' } }, cfg, source: { ...source, async vocabDocs() { throw new Error('boom'); } }, store, today: 'D2' });
eq('R7 讀取失敗只計入失敗數，已計入的分數保留', [bad.failed, (await store.getDoc('checkin_totals', 'daughter')).games.vocab], [1, 3]);

// ---------- 網站總分 ----------
const st = {};
const ctx = { localStorage: { getItem: (k) => st[k] ?? null, setItem: (k, x) => { st[k] = x; } }, fetch() {}, document: {}, Date, JSON, console, window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('../../assets/js/points.js', import.meta.url), 'utf8'), ctx);
vm.runInContext(readFileSync(new URL('../../assets/js/common.js', import.meta.url), 'utf8') + '\nthis.ELH = ELH;', ctx);
const E = ctx.ELH;
E.setExtra('daughter', { base: 87, confirmed: 10, games: { snake: 4, vocab: 3, tug: 6 } });
eq('W1 總分＝學習＋舊總分＋打卡＋遊戲', E.totalPoints('daughter'), E.points('daughter') + 87 + 10 + 13);
eq('W2 舊資料沒有 games 時當 0', (E.setExtra('son', { base: 21, confirmed: 3 }), E.totalPoints('son')), E.points('son') + 24);

console.log(fail ? `\n${fail} 項失敗` : '\n全部通過');
process.exit(fail ? 1 : 0);
