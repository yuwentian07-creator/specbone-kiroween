/* EchoMemo 界面层：录音/转写/复盘的 DOM 与浏览器 API 接线。核心逻辑在 echo-core.js。 */
(function () {
  'use strict';
  const C = window.EchoCore;
  const $ = (id) => document.getElementById(id);
  const PENDING_KEY = C.PREFIX + 'pending'; // 录音中已定稿的识别文本（离开页面时不丢）

  /* ---------- 小工具 ---------- */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    kids.flat().forEach((c) => { if (c != null) el.append(c); }); // append 字符串即文本节点，不解析 HTML
    return el;
  }
  const p2 = (n) => String(n).padStart(2, '0');
  const fmtDur = (ms) => { const s = Math.round(ms / 1000); return p2(Math.floor(s / 60)) + ':' + p2(s % 60); };
  const fmtTime = (ts) => { const d = new Date(ts); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  const fmtStamp = (ts) => C.dateKey(ts) + ' ' + fmtTime(ts);
  const today = () => C.dateKey(Date.now());
  function shiftDay(key, delta) {
    const [y, m, d] = key.split('-').map(Number);
    return C.dateKey(new Date(y, m - 1, d + delta).getTime());
  }

  /* ---------- 提示条：每条失败都带明确文案与恢复动作 ---------- */
  function showNotice(message, actions) {
    const box = $('notice');
    box.replaceChildren(
      h('p', {}, message),
      h('div', { class: 'actions' },
        (actions || []).map((a) => h('button', { type: 'button', class: 'solid', onclick: () => { clearNotice(); a.run(); } }, a.label)),
        h('button', { type: 'button', class: 'ghost', onclick: clearNotice }, '知道了'))
    );
    box.hidden = false;
  }
  function clearNotice() { const b = $('notice'); b.hidden = true; b.replaceChildren(); }
  function showStorageError(e, retry) {
    showNotice(C.explainStorageError(e).message, retry ? [{ label: '重试', run: retry }] : []);
  }

  /* ---------- 全局状态 ---------- */
  const S = {
    date: today(),
    storage: null,
    reviews: C.createReviewStore(window.localStorage),
    review: null, // 当前复盘页（内存中，保存失败时不丢）
    reviewSaved: true,
    recState: 'idle',
    sess: null,
    audioURLs: [],
    speechSupported: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
    confirmDelete: null,
    confirmRegen: false,
  };

  /* ================= 录音（echo-recording） ================= */

  function setRecUI() {
    const rec = S.recState === 'recording';
    $('recBtn').setAttribute('aria-pressed', String(rec));
    $('recLabel').textContent = rec ? '停止并保存' : '开始录音';
  }

  function degrade(kind, detail) {
    const why = {
      unsupported: '这个浏览器不支持录音（缺少 MediaRecorder 或麦克风接口）。',
      denied: '麦克风权限被拒绝，没法录音。可在浏览器地址栏的权限设置里允许麦克风后点「重试录音」。',
      nodevice: '没有找到可用的麦克风。接上设备后点「重试录音」，或先用文字备忘。',
      other: '无法启动录音（' + (detail || '未知错误') + '）。可点「重试录音」，或先用文字备忘。',
    }[kind];
    $('recPanel').hidden = true;
    $('manualPanel').hidden = false;
    $('manualWhy').textContent = why + ' 下面可以直接写文字备忘，会和录音条目一样进入复盘。';
    $('retryRec').hidden = kind === 'unsupported';
  }

  async function startRecording() {
    if (S.recState === 'recording') return;
    if (S.sess && !S.sess.active && !S.sess.finalized) return; // 上一段还在保存
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      degrade('unsupported'); return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      const n = e && e.name;
      degrade(n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'nodevice' : 'other', e && e.message);
      return;
    }
    let recorder;
    try { recorder = new MediaRecorder(stream); } catch (e) {
      stream.getTracks().forEach((t) => t.stop());
      degrade('unsupported'); return;
    }
    const sess = { stream, recorder, chunks: [], startedAt: Date.now(), timer: null, finalText: '', speechError: null, recog: null, active: true, stopReason: 'user' };
    sess.recogEnded = new Promise((r) => { sess.recogDone = r; });
    S.sess = sess;
    recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size) sess.chunks.push(ev.data); };
    recorder.onstop = () => finalizeRecording(sess);
    recorder.onerror = () => { stopRecording('error'); };
    S.recState = C.recorderNext(S.recState, 'start').state;
    try { recorder.start(1000); } catch (e) {
      S.recState = 'idle'; stream.getTracks().forEach((t) => t.stop()); S.sess = null; setRecUI();
      degrade('other', e && e.message); return;
    }
    startSpeech(sess);
    clearNotice();
    $('recState').textContent = '录音中…再点一次结束。';
    $('interim').textContent = '';
    setRecUI();
    sess.timer = setInterval(() => {
      const el = Date.now() - sess.startedAt;
      $('recTimer').textContent = fmtDur(el) + ' / 05:00';
      if (C.recorderNext(S.recState, 'tick', el).state === 'saved') stopRecording('limit');
    }, 200);
  }

  function stopRecording(reason) {
    const sess = S.sess;
    if (!sess || S.recState !== 'recording') return;
    S.recState = C.recorderNext(S.recState, 'stop').state; // → saved（落库完成前界面先给出状态）
    sess.active = false;
    sess.stopReason = reason || 'user';
    sess.elapsed = Math.min(Date.now() - sess.startedAt, C.MAX_RECORD_MS);
    clearInterval(sess.timer);
    try { if (sess.recog) sess.recog.stop(); } catch (e) { /* 已停止 */ }
    try { if (sess.recorder.state !== 'inactive') sess.recorder.stop(); else finalizeRecording(sess); } catch (e) { finalizeRecording(sess); }
    $('recState').textContent = '正在保存…';
    setRecUI();
  }

  /* ---------- 转写：录音时并行识别（echo-transcription） ---------- */

  function startSpeech(sess) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      sess.recogDone();
      $('speechHint').textContent = '此浏览器不支持语音识别：录完后条目会标注「需手动补录」，请自己补上文字。';
      return;
    }
    $('speechHint').textContent = '识别中：文字会随你说话出现，结束后可修改。';
    let r;
    try { r = new SR(); } catch (e) { sess.speechError = 'init'; sess.recogDone(); return; }
    sess.recog = r;
    r.continuous = true;
    r.interimResults = true;
    r.lang = navigator.language || 'zh-CN';
    r.onresult = (ev) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) { sess.finalText += res[0].transcript; persistPending(sess); }
        else interim += res[0].transcript;
      }
      $('interim').textContent = sess.finalText + interim;
    };
    r.onerror = (ev) => {
      if (ev.error === 'no-speech' || ev.error === 'aborted') return;
      sess.speechError = ev.error || 'error';
      $('speechHint').textContent = '语音识别中断（' + sess.speechError + '）。已识别的部分会保留，其余请保存后手动补全。';
    };
    r.onend = () => {
      if (sess.active && !sess.speechError) { try { r.start(); return; } catch (e) { sess.speechError = 'restart'; } }
      sess.recogDone();
    };
    try { r.start(); } catch (e) { sess.speechError = 'start'; sess.recogDone(); }
  }

  function persistPending(sess) {
    try { localStorage.setItem(PENDING_KEY, JSON.stringify({ startedAt: sess.startedAt, text: sess.finalText })); } catch (e) { /* 仅是保险，失败不打扰用户 */ }
  }

  async function finalizeRecording(sess) {
    if (sess.finalized) return;
    sess.finalized = true;
    sess.stream.getTracks().forEach((t) => t.stop());
    await Promise.race([sess.recogEnded, new Promise((r) => setTimeout(r, 1500))]);
    const durationMs = sess.elapsed != null ? sess.elapsed : Date.now() - sess.startedAt;
    const blob = new Blob(sess.chunks, { type: sess.recorder.mimeType || 'audio/webm' });
    const text = sess.finalText.trim();
    let rec = null;
    const persist = async () => {
      if (!rec) rec = await S.storage.saveRecording(blob, { durationMs, createdAt: sess.startedAt, source: 'audio' });
      if (text) await S.storage.saveTranscript(rec.id, { text, source: 'speech', interrupted: !!sess.speechError });
    };
    const done = async () => {
      localStorage.removeItem(PENDING_KEY);
      S.recState = 'saved';
      $('recTimer').textContent = '00:00 / 05:00';
      $('interim').textContent = '';
      $('recState').textContent = sess.stopReason === 'limit' ? '已达单段上限 5 分钟，已自动停止并保存。' : '已保存。可以再录一段。';
      if (sess.stopReason === 'limit') showNotice('已达单段上限 5 分钟，录音已自动停止并保存。', []);
      if (!text) $('speechHint').textContent = S.speechSupported && !sess.speechError ? '这段没有识别到文字，条目上标注了「需手动补录」。' : '这段需要手动补录文字（见下方条目）。';
      S.date = today();
      setRecUI();
      await refreshAll();
    };
    try { await persist(); await done(); }
    catch (e) {
      S.recState = 'idle'; setRecUI();
      $('recState').textContent = '保存失败，录音还在内存里，请按提示重试。';
      const retry = async () => { try { await persist(); await done(); } catch (e2) { showStorageError(e2, retry); } };
      showStorageError(e, retry);
    }
  }

  // 启动时：上次录音中途离开页面，保留已定稿的识别文本（echo-transcription 验收 1.3）
  async function recoverPending() {
    let raw;
    try { raw = localStorage.getItem(PENDING_KEY); } catch (e) { return; }
    if (!raw) return;
    try {
      const p = JSON.parse(raw);
      const text = String(p && p.text || '').trim();
      if (text) {
        const rec = await S.storage.saveRecording(null, { createdAt: Number(p.startedAt) || Date.now(), source: 'speech' });
        await S.storage.saveTranscript(rec.id, { text, source: 'speech', interrupted: true });
        showNotice('上次录音中途离开了页面：已保留当时识别出的文字（音频没能保存），你可以在条目里补全。', []);
      }
      localStorage.removeItem(PENDING_KEY);
    } catch (e) {
      showStorageError(e, recoverPending);
    }
  }

  /* ================= 当日条目 ================= */

  function revokeURLs() { S.audioURLs.forEach((u) => { try { URL.revokeObjectURL(u); } catch (e) { /* 忽略 */ } }); S.audioURLs = []; }

  async function saveEntryText(e, text, star) {
    try {
      await S.storage.saveTranscript(e.id, { text, star, source: e.transcript ? e.transcript.source : 'manual' });
      await renderEntries();
    } catch (err) { showStorageError(err, () => saveEntryText(e, text, star)); }
  }

  async function deleteEntry(e) {
    try {
      await S.storage.deleteRecording(e.id);
      S.confirmDelete = null;
      await refreshAll();
    } catch (err) { showStorageError(err, () => deleteEntry(e)); }
  }

  async function playEntry(e, slot, btn) {
    try {
      const url = await S.storage.getAudioURL(e.id);
      if (!url) { showNotice('这条没有音频可回放。', []); return; }
      S.audioURLs.push(url);
      const audio = h('audio', { controls: true, src: url });
      audio.addEventListener('error', () => showNotice('这段音频无法播放，可能是浏览器不支持该编码。你可以删除它并重录。', []));
      slot.replaceChildren(audio);
      btn.hidden = true;
      await audio.play().catch(() => { /* 自动播放被拦时用户可手动点播放键 */ });
    } catch (err) { showStorageError(err, () => playEntry(e, slot, btn)); }
  }

  function entryCard(e) {
    const isAudio = e.recording.source === 'audio' || !!e.recording.blob;
    const needManual = !e.text.trim();
    const ta = h('textarea', { rows: '3', 'aria-label': '文字内容', placeholder: needManual ? '这条还没有文字，请手动补录' : '' });
    ta.value = e.text;
    const star = h('input', { type: 'checkbox', id: 'star-' + e.id });
    star.checked = e.star;
    const slot = h('div', {});
    const playBtn = h('button', { type: 'button', class: 'ghost' }, '▶ 回放');
    playBtn.addEventListener('click', () => playEntry(e, slot, playBtn));
    const confirming = S.confirmDelete === e.id;
    return h('li', { class: 'entry' },
      h('div', { class: 'entry-head' },
        h('span', { class: 'time' }, fmtTime(e.createdAt)),
        h('span', { class: 'badge soft' }, isAudio ? '录音 ' + fmtDur(e.recording.durationMs) : '文字备忘'),
        needManual ? h('span', { class: 'badge' }, '需手动补录') : null,
        e.transcript && e.transcript.interrupted ? h('span', { class: 'badge' }, '识别中断，可手动补全') : null,
        isAudio && e.recording.blob ? playBtn : null),
      slot,
      ta,
      h('div', { class: 'actions' },
        h('label', { class: 'star', for: 'star-' + e.id }, star, '★ 作为明日一件事的候选'),
        h('button', { type: 'button', class: 'solid', onclick: () => {
          if (!ta.value.trim() && !e.transcript) { showNotice('文字是空的，没有保存。先写点内容再保存。', []); ta.focus(); return; }
          saveEntryText(e, ta.value, star.checked);
        } }, '保存文字'),
        confirming
          ? [h('button', { type: 'button', class: 'solid', onclick: () => deleteEntry(e) }, '确认删除（连同文字）'),
             h('button', { type: 'button', class: 'ghost', onclick: () => { S.confirmDelete = null; renderEntries(); } }, '取消')]
          : h('button', { type: 'button', class: 'ghost', onclick: () => { S.confirmDelete = e.id; renderEntries(); } }, '删除')),
      h('div', { class: 'meta' }, e.transcript ? '文字最后修改：' + fmtStamp(e.transcript.updatedAt) : '文字：暂无'));
  }

  async function renderEntries() {
    revokeURLs();
    const list = $('entries');
    try {
      const entries = await S.storage.listEntries(S.date);
      $('entCount').textContent = entries.length ? '（' + entries.length + ' 条）' : '';
      list.replaceChildren(...(entries.length
        ? entries.map(entryCard)
        : [h('li', { class: 'empty' }, S.date === today() ? '今天还没有备忘。点上面的按钮说一段。' : '这一天没有备忘。')]));
    } catch (err) {
      showStorageError(err, renderEntries);
    }
  }

  /* ================= 复盘（echo-review） ================= */

  function loadReviewForDate() {
    S.review = S.reviews.load(S.date);
    S.reviewSaved = true;
    S.confirmRegen = false;
  }

  async function generateReview() {
    try {
      const entries = await S.storage.listEntries(S.date);
      S.review = C.buildReview(entries.map((e) => ({ text: e.text, createdAt: e.createdAt, star: e.star })), S.date);
    } catch (err) { showStorageError(err, generateReview); return; }
    S.confirmRegen = false;
    persistReview();
  }

  function persistReview() {
    try {
      S.review = S.reviews.save(S.review);
      S.reviewSaved = true;
    } catch (err) {
      S.reviewSaved = false; // 内存里保留当前页，不丢
      showStorageError(err, persistReview);
    }
    renderReview();
  }

  async function renderReview() {
    const box = $('review');
    const r = S.review;
    if (!r) {
      let n = 0;
      try { n = (await S.storage.listEntries(S.date)).filter((e) => e.text.trim()).length; } catch (e) { /* 条目区已提示 */ }
      box.replaceChildren(
        h('p', { class: 'hint' }, S.date + ' 还没有生成复盘（当日有文字的条目：' + n + ' 条）。'),
        h('div', { class: 'actions' }, h('button', { type: 'button', class: 'solid', onclick: generateReview }, '生成复盘')));
      return;
    }
    const itemInputs = r.items.map((s, k) => {
      const inp = h('input', { type: 'text', 'aria-label': '今日第 ' + (k + 1) + ' 件', placeholder: C.PLACEHOLDER(k + 1) });
      inp.value = s === C.PLACEHOLDER(k + 1) ? '' : s;
      return inp;
    });
    const tomorrow = h('input', { type: 'text', 'aria-label': '明日一件事', placeholder: C.TOMORROW_EMPTY });
    tomorrow.value = r.tomorrow;
    let candidates = [];
    try { candidates = (await S.storage.listEntries(S.date)).map((e) => C.firstSentence(e.text)).filter(Boolean); } catch (e) { /* 忽略 */ }
    const save = () => {
      S.review = C.normalizeReview({ ...r, items: itemInputs.map((i) => i.value), tomorrow: tomorrow.value, editedByUser: true });
      persistReview();
    };
    box.replaceChildren(
      h('p', { class: 'rv-title' }, '【复盘 ' + r.date + '】'),
      h('div', { class: 'rv-sec' }, '今日三件事'),
      ...itemInputs.map((inp, k) => h('div', { class: 'rv-row' }, h('span', { class: 'no' }, (k + 1) + '.'), inp)),
      r.note ? h('p', { class: 'hint' }, '（' + r.note + '）') : null,
      h('div', { class: 'rv-sec' }, '明日一件事'),
      h('div', { class: 'rv-row' }, h('span', { class: 'no' }, '►'), tomorrow),
      candidates.length ? h('div', { class: 'chips', 'aria-label': '从当日条目里选' }, candidates.map((c) => h('button', { type: 'button', onclick: () => { tomorrow.value = c; } }, c))) : null,
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'solid', onclick: save }, '保存修改'),
        S.confirmRegen
          ? [h('button', { type: 'button', class: 'solid', onclick: generateReview }, '确认覆盖并重新生成'), h('button', { type: 'button', class: 'ghost', onclick: () => { S.confirmRegen = false; renderReview(); } }, '取消')]
          : h('button', { type: 'button', class: 'ghost', onclick: () => {
              if (r.editedByUser) { S.confirmRegen = true; renderReview(); } else generateReview();
            } }, '按当日条目重新生成')),
      h('p', { class: 'meta' }, !S.reviewSaved ? '⚠ 尚未保存到本地（存储失败），当前内容只在这个页面里，请先处理提示再重试。'
        : (r.updatedAt ? '最后保存：' + fmtStamp(r.updatedAt) : '') + (r.editedByUser ? '（已手动编辑）' : '')));
  }

  /* ================= 日期翻页 ================= */

  async function gotoDate(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key || '')) return;
    if (key > today()) key = today();
    S.date = key;
    S.confirmDelete = null;
    await refreshAll();
  }

  async function refreshAll() {
    $('dayPicker').value = S.date;
    $('dayPicker').max = today();
    $('nextDay').disabled = S.date >= today();
    loadReviewForDate();
    await renderEntries();
    await renderReview();
  }

  /* ================= 启动 ================= */

  async function init() {
    $('recBtn').addEventListener('click', () => (S.recState === 'recording' ? stopRecording('user') : startRecording()));
    $('manualSave').addEventListener('click', async () => {
      const text = $('manualText').value;
      if (!text.trim()) { showNotice('文字是空的，没有保存。先写点内容。', []); return; }
      const save = async () => {
        try {
          const rec = await S.storage.saveRecording(null, { source: 'manual' });
          await S.storage.saveTranscript(rec.id, { text, source: 'manual' });
          $('manualText').value = '';
          S.date = today();
          await refreshAll();
        } catch (e) { showStorageError(e, save); }
      };
      save();
    });
    $('retryRec').addEventListener('click', () => { $('manualPanel').hidden = true; $('recPanel').hidden = false; startRecording(); });
    $('prevDay').addEventListener('click', () => gotoDate(shiftDay(S.date, -1)));
    $('nextDay').addEventListener('click', () => gotoDate(shiftDay(S.date, 1)));
    $('today').addEventListener('click', () => gotoDate(today()));
    $('dayPicker').addEventListener('change', (ev) => gotoDate(ev.target.value));
    window.addEventListener('pagehide', () => { if (S.sess && S.recState === 'recording') persistPending(S.sess); });

    if (!S.speechSupported) $('speechHint').textContent = '此浏览器不支持语音识别：录音后条目会标注「需手动补录」，请自己补上文字。';
    if (!navigator.mediaDevices || !window.MediaRecorder) degrade('unsupported');

    let backend;
    try {
      if (!window.indexedDB) throw new Error('no indexedDB');
      backend = C.idbBackend(window.indexedDB);
      await backend.ready();
    } catch (e) {
      backend = C.memoryBackend();
      showNotice('这个浏览器环境没法使用本地数据库（IndexedDB），本次录音和备忘只保存在当前页面里，关掉页面就没了。换普通（非无痕）窗口再打开可恢复保存。', []);
    }
    S.storage = C.createStorage(backend);
    await recoverPending();
    setRecUI();
    await refreshAll();
  }

  // 兜底：任何没接住的错误都给出提示与恢复路径，不白屏、不无声失败
  window.addEventListener('error', (ev) => showNotice('页面出了点意外（' + (ev.message || '未知错误') + '）。已保存的数据在本地不受影响，刷新页面即可恢复。', [{ label: '刷新页面', run: () => location.reload() }]));
  window.addEventListener('unhandledrejection', (ev) => showNotice('有一个操作没能完成（' + ((ev.reason && ev.reason.message) || '未知错误') + '）。已保存的数据在本地不受影响，可刷新页面后重试。', [{ label: '刷新页面', run: () => location.reload() }]));

  init().catch((e) => showNotice('启动时出错（' + (e && e.message || '未知错误') + '）。刷新页面重试；已保存的数据不会丢。', [{ label: '刷新页面', run: () => location.reload() }]));
})();
