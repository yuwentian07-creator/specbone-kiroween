/* PixelPatch 纯逻辑核心：无 DOM、无内部时钟，时间一律由调用方以参数传入。
 * 浏览器里挂 globalThis.PixelCore，Node 里 require。
 * 对应 spec：patch-loop（播种/收获）、patch-offline（settle）、patch-save（存档）。 */
(function (root) {
  'use strict';

  const PREFIX = 'pixelpatch:';
  const SAVE_KEY = PREFIX + 'save';
  const CORRUPT_KEY = PREFIX + 'save.corrupt';
  const VERSION = 1;
  const PLOT_COUNT = 16;
  const START_COINS = 20;
  const MAX_OFFLINE_MS = 365 * 24 * 3600 * 1000; // 极长离线上限钳制
  const CROPS = { radish: { name: '萝卜', seedCost: 5, sellPrice: 12, growMs: 60 * 1000 } };
  const DEFAULT_CROP = 'radish';
  // 阶段：0 幼苗、1 成长、2 成熟；进度 < 40% 为幼苗
  const STAGE_GROWING_AT = 0.4;

  const isNum = (x) => typeof x === 'number' && Number.isFinite(x);

  function initialState(now) {
    return { version: VERSION, coins: START_COINS, plots: new Array(PLOT_COUNT).fill(null), updatedAt: isNum(now) ? now : 0 };
  }

  /* 单格相对时刻 t 应处的阶段（只看时间戳，不看定时器）。t 早于种下时刻按幼苗。 */
  function stageAt(plot, t) {
    if (t >= plot.maturesAt) return 2;
    const span = plot.maturesAt - plot.plantedAt;
    if (!(span > 0)) return 2;
    const p = (t - plot.plantedAt) / span;
    return p >= STAGE_GROWING_AT ? 1 : 0;
  }

  /* 校验第三段：关键字段类型。返回 null 表示合法，否则返回原因字符串。 */
  function validateShape(s) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) return '存档不是对象';
    if (!(Number.isInteger(s.coins) && s.coins >= 0 && Number.isSafeInteger(s.coins))) return 'coins 非法';
    if (!isNum(s.updatedAt)) return 'updatedAt 非法';
    if (!Array.isArray(s.plots) || s.plots.length !== PLOT_COUNT) return 'plots 非法';
    for (const p of s.plots) {
      if (p === null) continue;
      if (!p || typeof p !== 'object' || !CROPS[p.cropId]) return '地块 cropId 非法';
      if (!isNum(p.plantedAt) || !isNum(p.maturesAt) || p.maturesAt < p.plantedAt) return '地块时间戳非法';
      if (!(p.stage === 0 || p.stage === 1 || p.stage === 2)) return '地块 stage 非法';
    }
    return null;
  }

  /* ---------- patch-offline：settle ----------
   * 纯函数。离线时长 = now − updatedAt，回拨/非法按 0，超过 365 天钳到 365 天。
   * 只推进 stage（取 max，永不回退），不动金币。幂等：返回的 updatedAt 为有效时刻。 */
  function settle(state, now) {
    if (validateShape(state) !== null) {
      if (typeof console !== 'undefined') console.warn('[pixelpatch] settle：状态非法，按新存档处理');
      return { state: initialState(now), newlyMature: 0, elapsedMs: 0, reset: true };
    }
    let elapsed = isNum(now) ? now - state.updatedAt : 0;
    if (!(elapsed > 0)) elapsed = 0;
    // 钳制只作用于「计入的离线时长」；超出上限的部分直接丢弃，但 updatedAt 仍推进到 now，
    // 否则第二次 settle 会再按 365 天推进一次（幂等性 property 抓到的真问题）。
    const credited = Math.min(elapsed, MAX_OFFLINE_MS);
    const eff = state.updatedAt + credited;
    const nextUpdatedAt = state.updatedAt + elapsed;
    let newlyMature = 0;
    const plots = state.plots.map((p) => {
      if (p === null) return null;
      const st = Math.max(p.stage, stageAt(p, eff));
      if (st === 2 && p.stage < 2) newlyMature++;
      return st === p.stage ? { ...p } : { ...p, stage: st };
    });
    return { state: { version: state.version, coins: state.coins, plots, updatedAt: nextUpdatedAt }, newlyMature, elapsedMs: credited, reset: false };
  }

  /* ---------- patch-loop：播种 / 收获（纯函数，先 settle 到 now） ---------- */
  function plant(state, index, now) {
    const s = settle(state, now).state;
    if (!Number.isInteger(index) || index < 0 || index >= PLOT_COUNT) return { ok: false, reason: 'bad-index', state: s };
    if (s.plots[index] !== null) return { ok: false, reason: 'occupied', state: s };
    const crop = CROPS[DEFAULT_CROP];
    if (s.coins < crop.seedCost) return { ok: false, reason: 'no-coins', need: crop.seedCost, state: s };
    const plots = s.plots.slice();
    plots[index] = { cropId: DEFAULT_CROP, plantedAt: s.updatedAt, maturesAt: s.updatedAt + crop.growMs, stage: 0 };
    return { ok: true, reason: 'planted', state: { ...s, coins: s.coins - crop.seedCost, plots } };
  }

  function harvest(state, index, now) {
    const s = settle(state, now).state;
    if (!Number.isInteger(index) || index < 0 || index >= PLOT_COUNT) return { ok: false, reason: 'bad-index', state: s };
    const p = s.plots[index];
    if (p === null) return { ok: false, reason: 'empty', state: s };
    if (p.stage < 2) return { ok: false, reason: 'immature', remainingMs: Math.max(0, Math.ceil(p.maturesAt - s.updatedAt)), state: s };
    const plots = s.plots.slice();
    plots[index] = null;
    const gain = CROPS[p.cropId].sellPrice;
    return { ok: true, reason: 'harvested', gain, state: { ...s, coins: s.coins + gain, plots } };
  }

  /* ---------- patch-save：存档读写 ----------
   * backend 形如 localStorage：getItem / setItem / removeItem（可抛异常）。 */
  function explainStorageError(e) {
    const name = e && e.name;
    if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') return '本设备存储空间已满，无法保存进度。游戏可继续玩，但关闭页面后进度会丢失。';
    return '本设备无法保存进度（可能是隐私模式或浏览器禁用了本地存储）。游戏可继续玩，但关闭页面后进度会丢失。';
  }

  /* 三段校验：JSON 可解析 → version 匹配 → 关键字段类型。返回 {state} 或 {error}。 */
  function parseSave(raw) {
    let obj;
    try { obj = JSON.parse(raw); } catch (e) { return { error: 'JSON 解析失败' }; }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { error: '存档不是对象' };
    if (obj.version !== VERSION) return { error: 'version 不匹配' };
    const bad = validateShape(obj);
    if (bad) return { error: bad };
    return { state: obj };
  }

  function createSaveStore(backend) {
    function save(state, now) {
      const next = { ...state, version: VERSION, updatedAt: isNum(now) ? Math.max(now, state.updatedAt) : state.updatedAt };
      try {
        backend.setItem(SAVE_KEY, JSON.stringify(next));
        return { ok: true, state: next };
      } catch (e) {
        return { ok: false, state: next, message: explainStorageError(e) };
      }
    }
    /* load 永不抛异常。status：'ok' | 'new'（无存档，已写首份）| 'corrupt'（已备份并重开）。 */
    function load(now) {
      let raw = null;
      try { raw = backend.getItem(SAVE_KEY); }
      catch (e) { return { status: 'new', state: initialState(now), storageMessage: explainStorageError(e) }; }
      if (raw === null || raw === undefined) {
        const r = save(initialState(now), now);
        return { status: 'new', state: r.state, storageMessage: r.ok ? null : r.message };
      }
      const parsed = typeof raw === 'string' ? parseSave(raw) : { error: '存档不是字符串' };
      if (parsed.state) return { status: 'ok', state: parsed.state, storageMessage: null };
      let backedUp = true;
      try { backend.setItem(CORRUPT_KEY, String(raw)); } catch (e) { backedUp = false; }
      const r = save(initialState(now), now);
      return {
        status: 'corrupt', state: r.state, reason: parsed.error, backedUp,
        storageMessage: r.ok ? null : r.message,
      };
    }
    return { save, load };
  }

  function memoryBackend(init) {
    const m = new Map(Object.entries(init || {}));
    return {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => { m.set(k, String(v)); },
      removeItem: (k) => { m.delete(k); },
      _map: m,
    };
  }

  /* ---------- 展示辅助 ---------- */
  function formatDuration(ms) {
    const s = Math.floor(ms / 1000);
    if (s < 60) return s + ' 秒';
    const m = Math.floor(s / 60);
    if (m < 60) return m + ' 分钟';
    const h = Math.floor(m / 60);
    if (h < 48) return h + ' 小时';
    return Math.floor(h / 24) + ' 天';
  }
  /* 仅有新成熟时返回一行小结，否则返回 null（不打扰）。 */
  function offlineSummary(result) {
    if (!result || !(result.newlyMature > 0)) return null;
    return '离开的 ' + formatDuration(result.elapsedMs) + '里，' + result.newlyMature + ' 块' + CROPS[DEFAULT_CROP].name + '熟了';
  }

  const api = {
    PREFIX, SAVE_KEY, CORRUPT_KEY, VERSION, PLOT_COUNT, START_COINS, MAX_OFFLINE_MS, CROPS, DEFAULT_CROP,
    initialState, stageAt, validateShape, settle, plant, harvest,
    explainStorageError, parseSave, createSaveStore, memoryBackend, formatDuration, offlineSummary,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PixelCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
