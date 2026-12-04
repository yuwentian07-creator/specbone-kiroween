/* PixelPatch 界面层：把 PixelCore 的纯逻辑接到 DOM 与 localStorage。 */
(function () {
  'use strict';
  const C = globalThis.PixelCore;
  const $ = (id) => document.getElementById(id);
  const fieldEl = $('field');
  const msgEl = $('msg');

  /* ---------- 像素图：8×8 色块，内联 SVG（不用 emoji）。字符 → 颜色，'.' 为透明 ---------- */
  const PAL = { g: '#5f7a3a', G: '#7d9a4f', r: '#c8402a', R: '#e0654d', w: '#fffdf7', d: '#8a6d3f', k: '#23211d' };
  const SPRITES = [
    [ // 0 幼苗
      '........', '........', '........', '...g....', '..gGg...', '...g....', '...g....', '..dkd...'],
    [ // 1 成长
      '........', '..G.G...', '.gGgG...', '..gGg...', '...g....', '...g....', '...g....', '..dkd...'],
    [ // 2 成熟（朱砂萝卜）
      '.G.gG.G.', '..gGgG..', '...gg...', '..rrrr..', '.rRrrrr.', '.rrrrrr.', '..rrrr..', '...rr...'],
  ];
  const EMPTY_SPRITE = ['........', '........', '........', '........', '........', '........', '........', '........'];
  function spriteSvg(rows) {
    let rects = '';
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const c = PAL[row[x]];
        if (c) rects += '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="' + c + '"/>';
      }
    });
    return '<svg viewBox="0 0 8 8" aria-hidden="true">' + rects + '</svg>';
  }

  let state = null;
  let storage = null;

  function showNotice(el, text) { el.textContent = text; el.hidden = !text; }
  function say(text, bad) { msgEl.textContent = text; msgEl.className = 'msg' + (bad ? ' bad' : ''); }

  function persist(next) {
    const r = storage.save(next, Date.now());
    state = r.state;
    showNotice($('storage'), r.ok ? '' : r.message);
  }

  function render() {
    $('coins').textContent = String(state.coins);
    const now = Date.now();
    const cells = state.plots.map((p, i) => {
      let rows = EMPTY_SPRITE, label = '空地，点击播种', tag = '', cls = 'plot';
      if (p) {
        rows = SPRITES[p.stage];
        if (p.stage === 2) { label = '成熟的萝卜，点击收获'; tag = '可收'; cls += ' ready'; }
        else {
          const left = Math.max(0, Math.ceil((p.maturesAt - Math.max(now, state.updatedAt)) / 1000));
          label = (p.stage === 0 ? '幼苗' : '成长中的萝卜') + '，还需 ' + left + ' 秒成熟';
          tag = left + 's';
        }
      }
      return '<button type="button" class="' + cls + '" data-i="' + i + '" aria-label="第 ' + (i + 1) + ' 格：' + label + '">' +
        spriteSvg(rows) + (tag ? '<span class="tag">' + tag + '</span>' : '') + '</button>';
    });
    fieldEl.innerHTML = cells.join('');
  }

  /* 定时器只负责刷新画面；阶段由时间戳经 settle 得出，不靠计数。 */
  function tick() {
    const r = C.settle(state, Date.now());
    const changed = JSON.stringify(r.state.plots) !== JSON.stringify(state.plots);
    state = r.state;
    if (changed) persist(state);
    render();
  }

  function onPlot(i) {
    const now = Date.now();
    const p = state.plots[i];
    const res = p ? C.harvest(state, i, now) : C.plant(state, i, now);
    if (res.ok) {
      persist(res.state);
      say(res.reason === 'planted' ? '种下了一颗萝卜（-' + C.CROPS.radish.seedCost + ' 金币）。' : '收获！+' + res.gain + ' 金币。');
    } else if (res.reason === 'no-coins') {
      say('金币不足：播种要 ' + res.need + ' 金币，你只有 ' + res.state.coins + '。', true);
    } else if (res.reason === 'immature') {
      say('还没熟，还要 ' + C.formatDuration(res.remainingMs + 999) + '。', true);
    } else {
      say('这一格现在不能操作，请换一格试试。', true);
    }
    render();
  }

  function boot() {
    let backend;
    try { backend = window.localStorage; backend.getItem(C.SAVE_KEY); }
    catch (e) { backend = null; }
    if (!backend) {
      // localStorage 整体不可用：用内存后端继续可玩，并明示不会保存
      backend = C.memoryBackend();
      showNotice($('storage'), C.explainStorageError(null));
    }
    storage = C.createSaveStore(backend);
    const now = Date.now();
    const loaded = storage.load(now);
    if (loaded.storageMessage) showNotice($('storage'), loaded.storageMessage);
    if (loaded.status === 'corrupt') {
      showNotice($('notice'), '存档损坏，已重新开始（旧档已备份）' + (loaded.backedUp ? '' : '。备份也未能写入，旧档无法保留'));
      console.warn('[pixelpatch] 存档损坏：' + loaded.reason);
    }
    const r = C.settle(loaded.state, now);
    persist(r.state);
    const sum = C.offlineSummary(r);
    if (sum) { $('summary').textContent = sum; $('summary').hidden = false; }
    render();
    fieldEl.addEventListener('click', (ev) => {
      const b = ev.target.closest('.plot');
      if (b) onPlot(Number(b.dataset.i));
    });
    setInterval(tick, 1000);
  }

  try { boot(); }
  catch (e) {
    console.error(e);
    showNotice($('notice'), '游戏启动出错：' + (e && e.message || e) + '。请刷新页面重试；若反复出现，可在浏览器开发者工具里清除 pixelpatch: 开头的本地数据。');
  }
})();
