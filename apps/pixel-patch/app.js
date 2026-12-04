/* PixelPatch UI layer: wires the PixelCore pure logic to the DOM and localStorage. */
(function () {
  'use strict';
  const C = globalThis.PixelCore;
  const $ = (id) => document.getElementById(id);
  const fieldEl = $('field');
  const msgEl = $('msg');

  /* ---------- pixel art: 8x8 color blocks, inline SVG (no emoji). char -> color, '.' is transparent ---------- */
  const PAL = { g: '#5f7a3a', G: '#7d9a4f', r: '#c8402a', R: '#e0654d', w: '#fffdf7', d: '#8a6d3f', k: '#23211d' };
  const SPRITES = [
    [ // 0 sprout
      '........', '........', '........', '...g....', '..gGg...', '...g....', '...g....', '..dkd...'],
    [ // 1 growing
      '........', '..G.G...', '.gGgG...', '..gGg...', '...g....', '...g....', '...g....', '..dkd...'],
    [ // 2 ripe (cinnabar radish)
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
      let rows = EMPTY_SPRITE, label = 'Empty plot — click to plant', tag = '', cls = 'plot';
      if (p) {
        rows = SPRITES[p.stage];
        if (p.stage === 2) { label = 'Ripe radish — click to harvest'; tag = 'Ripe'; cls += ' ready'; }
        else {
          const left = Math.max(0, Math.ceil((p.maturesAt - Math.max(now, state.updatedAt)) / 1000));
          label = (p.stage === 0 ? 'Sprout' : 'Growing radish') + ', ready in ' + left + 's';
          tag = left + 's';
        }
      }
      return '<button type="button" class="' + cls + '" data-i="' + i + '" aria-label="Plot ' + (i + 1) + ': ' + label + '">' +
        spriteSvg(rows) + (tag ? '<span class="tag">' + tag + '</span>' : '') + '</button>';
    });
    fieldEl.innerHTML = cells.join('');
  }

  /* The timer only refreshes the picture; stages come from timestamps via settle, never from counting ticks. */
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
      say(res.reason === 'planted' ? 'Planted a radish (-' + C.CROPS.radish.seedCost + ' coins).' : 'Harvested! +' + res.gain + ' coins.');
    } else if (res.reason === 'no-coins') {
      say('Not enough coins: planting costs ' + res.need + ' coins, and you only have ' + res.state.coins + '.', true);
    } else if (res.reason === 'immature') {
      say('Not ripe yet — ' + C.formatDuration(res.remainingMs + 999) + ' to go.', true);
    } else {
      say('This plot cannot be used right now — try another one.', true);
    }
    render();
  }

  function boot() {
    let backend;
    try { backend = window.localStorage; backend.getItem(C.SAVE_KEY); }
    catch (e) { backend = null; }
    if (!backend) {
      // localStorage entirely unavailable: keep playing on the memory backend, and say plainly that nothing will be saved
      backend = C.memoryBackend();
      showNotice($('storage'), C.explainStorageError(null));
    }
    storage = C.createSaveStore(backend);
    const now = Date.now();
    const loaded = storage.load(now);
    if (loaded.storageMessage) showNotice($('storage'), loaded.storageMessage);
    if (loaded.status === 'corrupt') {
      showNotice($('notice'), 'Save data was corrupted, so the game restarted (old save backed up)' + (loaded.backedUp ? '' : '. The backup could not be written either, so the old save is lost.'));
      console.warn('[pixelpatch] corrupted save: ' + loaded.reason);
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
    showNotice($('notice'), 'The game failed to start: ' + (e && e.message || e) + '. Reload the page to retry; if it keeps happening, clear local data keys starting with pixelpatch: in the browser dev tools.');
  }
})();
