// 把「貪食蛇」和「記單詞」兩個遊戲的累計分併入 e-learning 總分（只讀遊戲資料庫）。
// 規則：第一次同步記下零點；之後只計新增的分數，按比例折算（perPoint 個遊戲分 = 1 分），
// 每個來源每天最多計入 dailyCap 分；已計入的分數不會被扣回。
// 日誌只印數量；學生 ID 對照放在 GitHub Secret（倉庫公開）。

/** 純函式：算出某個來源這次的狀態與已計入的分數。state 為 null 代表第一次（只記零點）。 */
export function applyGame(state, raw, { perPoint = 1, multiplier = 1, dailyCap = Infinity }, today) {
  raw = Math.max(0, Number(raw) || 0);
  perPoint = perPoint > 0 ? perPoint : 1;
  multiplier = multiplier > 0 ? multiplier : 1; // 每個遊戲單位（例如勝一局）折算成幾分：貢獻 = 單位數 × multiplier ÷ perPoint
  if (!state) return { base: raw, credited: 0, day: today, today: 0 };
  let { base, credited, day, today: todayN } = state;
  if (day !== today) { day = today; todayN = 0; }
  if (raw * multiplier < base * multiplier + credited * perPoint) {
    // 遊戲分數被扣或重置：不扣回已計入的分，並把零點下移，之後新增的分數照常計入
    base = raw - (credited * perPoint) / multiplier;
  }
  const target = Math.floor(((raw - base) * multiplier) / perPoint);
  const add = Math.max(0, Math.min(target - credited, dailyCap - todayN));
  return { base, credited: credited + add, day, today: todayN + add };
}

/** 單詞：把有變動的文件併進「單詞 → 分數」對照表，回傳新的表與總分（最低 0，與單詞遊戲自己的算法一致）。 */
export function mergeVocab(words, docs) {
  const m = { ...(words || {}) };
  for (const d of docs) if (typeof d.points === 'number') m[d.id] = d.points;
  const sum = Object.values(m).reduce((a, b) => a + b, 0);
  return { words: m, total: Math.max(0, sum) };
}

/**
 * 主流程。
 *  map:    { daughter: { snake: '<id>', vocab: '<id>' }, son: {...} }（來自 Secret，缺哪個就略過哪個）
 *  cfg:    config/points.json 的 games（{ snake: { perPoint, dailyCap }, vocab: {...} }）
 *  source: 讀取層（正式用 Firestore Admin，測試用假資料）
 *            snakeTotal(id) → 數字或 null；tugWins(id) → 累計勝場數或 null
 *            vocabDocs(id, sinceMs|null) → [{ id, points, updatedMs }]（sinceMs 為 null 代表全部讀）
 *  store:  getDoc / setDoc（e-learning 自己的資料庫）
 */
export async function runGamesSync({ map, cfg, source, store, today, log = () => {} }) {
  const summary = { checked: 0, changed: 0, failed: 0 };
  for (const [student, ids] of Object.entries(map || {})) {
    const docId = 'games_' + student;
    const st = (await store.getDoc('meta', docId)) || {};
    const next = { ...st };
    for (const key of ['snake', 'vocab', 'tug']) {
      const gid = ids?.[key] || (key === 'tug' ? ids?.snake : null); // 拔河與貪食蛇共用同一份學生名單，沒另外設定就用貪食蛇的 ID
      if (!gid || !cfg?.[key]) continue;
      summary.checked++;
      try {
        let raw, extra = {};
        if (key === 'snake') {
          raw = await source.snakeTotal(gid);
          if (raw == null) continue; // 找不到該學生：略過，不當作 0 分
        } else if (key === 'tug') {
          raw = await source.tugWins(gid);
          if (raw == null) continue;
        } else {
          const prev = st.vocab || {};
          const full = prev.fullDay !== today || !prev.words;
          const docs = await source.vocabDocs(gid, full ? null : prev.cursor || 0);
          const m = mergeVocab(full ? {} : prev.words, docs);
          raw = m.total;
          extra = { words: m.words, cursor: Math.max(prev.cursor || 0, ...docs.map((d) => d.updatedMs || 0)), fullDay: full ? today : prev.fullDay };
        }
        const gs = applyGame(st[key]?.base === undefined ? null : st[key], raw, cfg[key], today);
        next[key] = { ...gs, ...extra };
        if (!st[key] || st[key].credited !== gs.credited) summary.changed++;
      } catch (e) { summary.failed++; log(`讀取遊戲積分失敗（略過）：${e.message}`); }
    }
    await store.setDoc('meta', docId, next, { merge: false });
    const games = { snake: next.snake?.credited ?? 0, vocab: next.vocab?.credited ?? 0, tug: next.tug?.credited ?? 0 };
    const cur = await store.getDoc('checkin_totals', student);
    if (JSON.stringify(cur?.games || null) !== JSON.stringify(games)) await store.setDoc('checkin_totals', student, { games }, { merge: true });
  }
  return summary;
}
