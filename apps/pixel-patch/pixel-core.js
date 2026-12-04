/* PixelPatch pure-logic core: no DOM, no internal clock — time is always passed in by the caller.
 * Exposed as globalThis.PixelCore in the browser, require() in Node.
 * Specs: patch-loop (plant/harvest), patch-offline (settle), patch-save (saves). */
(function (root) {
  'use strict';

  const PREFIX = 'pixelpatch:';
  const SAVE_KEY = PREFIX + 'save';
  const CORRUPT_KEY = PREFIX + 'save.corrupt';
  const VERSION = 1;
  const PLOT_COUNT = 16;
  const START_COINS = 20;
  const MAX_OFFLINE_MS = 365 * 24 * 3600 * 1000; // clamp for very long offline spans
  const CROPS = { radish: { name: 'radish', seedCost: 5, sellPrice: 12, growMs: 60 * 1000 } };
  const DEFAULT_CROP = 'radish';
  // Stages: 0 sprout, 1 growing, 2 ripe; progress < 40% is a sprout
  const STAGE_GROWING_AT = 0.4;

  const isNum = (x) => typeof x === 'number' && Number.isFinite(x);

  function initialState(now) {
    return { version: VERSION, coins: START_COINS, plots: new Array(PLOT_COUNT).fill(null), updatedAt: isNum(now) ? now : 0 };
  }

  /* The stage one plot should be at time t (timestamps only, never timers). t before planting counts as a sprout. */
  function stageAt(plot, t) {
    if (t >= plot.maturesAt) return 2;
    const span = plot.maturesAt - plot.plantedAt;
    if (!(span > 0)) return 2;
    const p = (t - plot.plantedAt) / span;
    return p >= STAGE_GROWING_AT ? 1 : 0;
  }

  /* Validation stage 3: key field types. Returns null when valid, otherwise a reason string. */
  function validateShape(s) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) return 'save is not an object';
    if (!(Number.isInteger(s.coins) && s.coins >= 0 && Number.isSafeInteger(s.coins))) return 'invalid coins';
    if (!isNum(s.updatedAt)) return 'invalid updatedAt';
    if (!Array.isArray(s.plots) || s.plots.length !== PLOT_COUNT) return 'invalid plots';
    for (const p of s.plots) {
      if (p === null) continue;
      if (!p || typeof p !== 'object' || !CROPS[p.cropId]) return 'invalid plot cropId';
      if (!isNum(p.plantedAt) || !isNum(p.maturesAt) || p.maturesAt < p.plantedAt) return 'invalid plot timestamps';
      if (!(p.stage === 0 || p.stage === 1 || p.stage === 2)) return 'invalid plot stage';
    }
    return null;
  }

  /* ---------- patch-offline: settle ----------
   * Pure function. Offline span = now - updatedAt; clock skew/invalid counts as 0; spans over 365 days clamp to 365 days.
   * Only advances stage (max, never backwards); never touches coins. Idempotent: the returned updatedAt is an effective time. */
  function settle(state, now) {
    if (validateShape(state) !== null) {
      if (typeof console !== 'undefined') console.warn('[pixelpatch] settle: invalid state, treating as a fresh save');
      return { state: initialState(now), newlyMature: 0, elapsedMs: 0, reset: true };
    }
    let elapsed = isNum(now) ? now - state.updatedAt : 0;
    if (!(elapsed > 0)) elapsed = 0;
    // The clamp applies only to the credited offline span; the excess is discarded, but updatedAt still advances to now —
    // otherwise a second settle would credit another 365 days (a real bug the idempotence property caught).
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

  /* ---------- patch-loop: plant / harvest (pure functions; settle to now first) ---------- */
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

  /* ---------- patch-save: save/load ----------
   * backend is localStorage-shaped: getItem / setItem / removeItem (may throw). */
  function explainStorageError(e) {
    const name = e && e.name;
    if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') return 'Storage on this device is full, so progress cannot be saved. You can keep playing, but progress will be lost when you close the page.';
    return 'Progress cannot be saved on this device (private mode, or local storage is disabled). You can keep playing, but progress will be lost when you close the page.';
  }

  /* Three-stage validation: JSON parses -> version matches -> key field types. Returns {state} or {error}. */
  function parseSave(raw) {
    let obj;
    try { obj = JSON.parse(raw); } catch (e) { return { error: 'JSON parse failed' }; }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { error: 'save is not an object' };
    if (obj.version !== VERSION) return { error: 'version mismatch' };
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
    /* load never throws. status: 'ok' | 'new' (no save yet, first save written) | 'corrupt' (backed up, restarted fresh). */
    function load(now) {
      let raw = null;
      try { raw = backend.getItem(SAVE_KEY); }
      catch (e) { return { status: 'new', state: initialState(now), storageMessage: explainStorageError(e) }; }
      if (raw === null || raw === undefined) {
        const r = save(initialState(now), now);
        return { status: 'new', state: r.state, storageMessage: r.ok ? null : r.message };
      }
      const parsed = typeof raw === 'string' ? parseSave(raw) : { error: 'save is not a string' };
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

  /* ---------- display helpers ---------- */
  function formatDuration(ms) {
    const s = Math.floor(ms / 1000);
    if (s < 60) return s + (s === 1 ? ' second' : ' seconds');
    const m = Math.floor(s / 60);
    if (m < 60) return m + (m === 1 ? ' minute' : ' minutes');
    const h = Math.floor(m / 60);
    if (h < 48) return h + (h === 1 ? ' hour' : ' hours');
    const d = Math.floor(h / 24); return d + (d === 1 ? ' day' : ' days');
  }
  /* Returns a one-line summary only when something newly ripened; otherwise null (stay quiet). */
  function offlineSummary(result) {
    if (!result || !(result.newlyMature > 0)) return null;
    const cropName = result.newlyMature === 1 ? CROPS[DEFAULT_CROP].name : CROPS[DEFAULT_CROP].name + 'es';
    return 'While you were away for ' + formatDuration(result.elapsedMs) + ', ' + result.newlyMature + ' ' + cropName + ' ripened.';
  }

  const api = {
    PREFIX, SAVE_KEY, CORRUPT_KEY, VERSION, PLOT_COUNT, START_COINS, MAX_OFFLINE_MS, CROPS, DEFAULT_CROP,
    initialState, stageAt, validateShape, settle, plant, harvest,
    explainStorageError, parseSave, createSaveStore, memoryBackend, formatDuration, offlineSummary,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PixelCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
