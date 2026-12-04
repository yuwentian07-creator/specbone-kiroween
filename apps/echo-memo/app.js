/* EchoMemo UI layer: DOM and browser-API wiring for recording/transcription/review. Core logic lives in echo-core.js. */
(function () {
  'use strict';
  const C = window.EchoCore;
  const $ = (id) => document.getElementById(id);
  const PENDING_KEY = C.PREFIX + 'pending'; // finalized recognized text during recording (survives leaving the page)

  /* ---------- small helpers ---------- */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    kids.flat().forEach((c) => { if (c != null) el.append(c); }); // appending a string creates a text node — no HTML parsing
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

  /* ---------- notice bar: every failure carries a clear message and a recovery action ---------- */
  function showNotice(message, actions) {
    const box = $('notice');
    box.replaceChildren(
      h('p', {}, message),
      h('div', { class: 'actions' },
        (actions || []).map((a) => h('button', { type: 'button', class: 'solid', onclick: () => { clearNotice(); a.run(); } }, a.label)),
        h('button', { type: 'button', class: 'ghost', onclick: clearNotice }, 'Got it'))
    );
    box.hidden = false;
  }
  function clearNotice() { const b = $('notice'); b.hidden = true; b.replaceChildren(); }
  function showStorageError(e, retry) {
    showNotice(C.explainStorageError(e).message, retry ? [{ label: 'Retry', run: retry }] : []);
  }

  /* ---------- global state ---------- */
  const S = {
    date: today(),
    storage: null,
    reviews: C.createReviewStore(window.localStorage),
    review: null, // current review page (kept in memory if saving fails)
    reviewSaved: true,
    recState: 'idle',
    sess: null,
    audioURLs: [],
    speechSupported: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
    confirmDelete: null,
    confirmRegen: false,
  };

  /* ================= recording (echo-recording) ================= */

  function setRecUI() {
    const rec = S.recState === 'recording';
    $('recBtn').setAttribute('aria-pressed', String(rec));
    $('recLabel').textContent = rec ? 'Stop & save' : 'Start recording';
  }

  function degrade(kind, detail) {
    const why = {
      unsupported: 'This browser cannot record audio (no MediaRecorder or microphone access).',
      denied: 'Microphone permission was denied, so recording is unavailable. Allow the microphone in the browser site settings, then hit "Retry recording".',
      nodevice: 'No microphone was found. Connect one and hit "Retry recording", or use a text memo for now.',
      other: 'Recording could not start (' + (detail || 'unknown error') + '). Hit "Retry recording", or use a text memo for now.',
    }[kind];
    $('recPanel').hidden = true;
    $('manualPanel').hidden = false;
    $('manualWhy').textContent = why + ' You can write a text memo below instead — it goes into the daily review just like a recording.';
    $('retryRec').hidden = kind === 'unsupported';
  }

  async function startRecording() {
    if (S.recState === 'recording') return;
    if (S.sess && !S.sess.active && !S.sess.finalized) return; // previous clip still saving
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
    $('recState').textContent = 'Recording… tap again to finish.';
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
    S.recState = C.recorderNext(S.recState, 'stop').state; // -> saved (UI shows the state before the write lands)
    sess.active = false;
    sess.stopReason = reason || 'user';
    sess.elapsed = Math.min(Date.now() - sess.startedAt, C.MAX_RECORD_MS);
    clearInterval(sess.timer);
    try { if (sess.recog) sess.recog.stop(); } catch (e) { /* already stopped */ }
    try { if (sess.recorder.state !== 'inactive') sess.recorder.stop(); else finalizeRecording(sess); } catch (e) { finalizeRecording(sess); }
    $('recState').textContent = 'Saving…';
    setRecUI();
  }

  /* ---------- transcription: recognition runs alongside recording (echo-transcription) ---------- */

  function startSpeech(sess) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      sess.recogDone();
      $('speechHint').textContent = 'This browser has no speech recognition: the entry will be flagged "needs manual text" — please type the text yourself.';
      return;
    }
    $('speechHint').textContent = 'Listening: words appear as you speak, and you can edit them afterwards.';
    let r;
    try { r = new SR(); } catch (e) { sess.speechError = 'init'; sess.recogDone(); return; }
    sess.recog = r;
    r.continuous = true;
    r.interimResults = true;
    r.lang = navigator.language || 'en-US';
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
      $('speechHint').textContent = 'Speech recognition stopped (' + sess.speechError + '). What was recognized is kept; fill in the rest manually after saving.';
    };
    r.onend = () => {
      if (sess.active && !sess.speechError) { try { r.start(); return; } catch (e) { sess.speechError = 'restart'; } }
      sess.recogDone();
    };
    try { r.start(); } catch (e) { sess.speechError = 'start'; sess.recogDone(); }
  }

  function persistPending(sess) {
    try { localStorage.setItem(PENDING_KEY, JSON.stringify({ startedAt: sess.startedAt, text: sess.finalText })); } catch (e) { /* just insurance; failure does not bother the user */ }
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
      $('recState').textContent = sess.stopReason === 'limit' ? 'Reached the 5-minute limit — recording stopped and saved automatically.' : 'Saved. You can record another one.';
      if (sess.stopReason === 'limit') showNotice('Reached the 5-minute limit — recording stopped and saved automatically.', []);
      if (!text) $('speechHint').textContent = S.speechSupported && !sess.speechError ? 'No words were recognized in this clip; the entry is flagged "needs manual text".' : 'This clip needs its text typed in manually (see the entry below).';
      S.date = today();
      setRecUI();
      await refreshAll();
    };
    try { await persist(); await done(); }
    catch (e) {
      S.recState = 'idle'; setRecUI();
      $('recState').textContent = 'Saving failed. The recording is still in memory — follow the prompt to retry.';
      const retry = async () => { try { await persist(); await done(); } catch (e2) { showStorageError(e2, retry); } };
      showStorageError(e, retry);
    }
  }

  // On startup: if the page was left mid-recording last time, keep the finalized recognized text (echo-transcription acceptance 1.3)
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
        showNotice('You left the page during the last recording: the words recognized at the time were kept (the audio itself could not be saved). You can complete the text in the entry.', []);
      }
      localStorage.removeItem(PENDING_KEY);
    } catch (e) {
      showStorageError(e, recoverPending);
    }
  }

  /* ================= entries for the day ================= */

  function revokeURLs() { S.audioURLs.forEach((u) => { try { URL.revokeObjectURL(u); } catch (e) { /* ignore */ } }); S.audioURLs = []; }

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
      if (!url) { showNotice('This entry has no audio to play back.', []); return; }
      S.audioURLs.push(url);
      const audio = h('audio', { controls: true, src: url });
      audio.addEventListener('error', () => showNotice('This audio cannot be played — the browser may not support its codec. You can delete it and record again.', []));
      slot.replaceChildren(audio);
      btn.hidden = true;
      await audio.play().catch(() => { /* if autoplay is blocked, the user can press play manually */ });
    } catch (err) { showStorageError(err, () => playEntry(e, slot, btn)); }
  }

  function entryCard(e) {
    const isAudio = e.recording.source === 'audio' || !!e.recording.blob;
    const needManual = !e.text.trim();
    const ta = h('textarea', { rows: '3', 'aria-label': 'Text content', placeholder: needManual ? 'This entry has no text yet — please type it in' : '' });
    ta.value = e.text;
    const star = h('input', { type: 'checkbox', id: 'star-' + e.id });
    star.checked = e.star;
    const slot = h('div', {});
    const playBtn = h('button', { type: 'button', class: 'ghost' }, '▶ Play');
    playBtn.addEventListener('click', () => playEntry(e, slot, playBtn));
    const confirming = S.confirmDelete === e.id;
    return h('li', { class: 'entry' },
      h('div', { class: 'entry-head' },
        h('span', { class: 'time' }, fmtTime(e.createdAt)),
        h('span', { class: 'badge soft' }, isAudio ? 'Audio ' + fmtDur(e.recording.durationMs) : 'Text memo'),
        needManual ? h('span', { class: 'badge' }, 'Needs manual text') : null,
        e.transcript && e.transcript.interrupted ? h('span', { class: 'badge' }, 'Recognition interrupted — complete it manually') : null,
        isAudio && e.recording.blob ? playBtn : null),
      slot,
      ta,
      h('div', { class: 'actions' },
        h('label', { class: 'star', for: 'star-' + e.id }, star, "★ Candidate for tomorrow's one thing"),
        h('button', { type: 'button', class: 'solid', onclick: () => {
          if (!ta.value.trim() && !e.transcript) { showNotice('The text is empty, so nothing was saved. Write something first, then save.', []); ta.focus(); return; }
          saveEntryText(e, ta.value, star.checked);
        } }, 'Save text'),
        confirming
          ? [h('button', { type: 'button', class: 'solid', onclick: () => deleteEntry(e) }, 'Confirm delete (text included)'),
             h('button', { type: 'button', class: 'ghost', onclick: () => { S.confirmDelete = null; renderEntries(); } }, 'Cancel')]
          : h('button', { type: 'button', class: 'ghost', onclick: () => { S.confirmDelete = e.id; renderEntries(); } }, 'Delete')),
      h('div', { class: 'meta' }, e.transcript ? 'Text last edited: ' + fmtStamp(e.transcript.updatedAt) : 'Text: none yet'));
  }

  async function renderEntries() {
    revokeURLs();
    const list = $('entries');
    try {
      const entries = await S.storage.listEntries(S.date);
      $('entCount').textContent = entries.length ? ' (' + entries.length + ')' : '';
      list.replaceChildren(...(entries.length
        ? entries.map(entryCard)
        : [h('li', { class: 'empty' }, S.date === today() ? 'No memos yet today. Tap the button above and say something.' : 'No memos on this day.')]));
    } catch (err) {
      showStorageError(err, renderEntries);
    }
  }

  /* ================= review (echo-review) ================= */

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
      S.reviewSaved = false; // keep the current page in memory, never lose it
      showStorageError(err, persistReview);
    }
    renderReview();
  }

  async function renderReview() {
    const box = $('review');
    const r = S.review;
    if (!r) {
      let n = 0;
      try { n = (await S.storage.listEntries(S.date)).filter((e) => e.text.trim()).length; } catch (e) { /* the entries area already showed a notice */ }
      box.replaceChildren(
        h('p', { class: 'hint' }, 'No review generated for ' + S.date + ' yet (' + n + ' entries with text that day).'),
        h('div', { class: 'actions' }, h('button', { type: 'button', class: 'solid', onclick: generateReview }, 'Generate review')));
      return;
    }
    const itemInputs = r.items.map((s, k) => {
      const inp = h('input', { type: 'text', 'aria-label': 'Today item ' + (k + 1), placeholder: C.PLACEHOLDER(k + 1) });
      inp.value = s === C.PLACEHOLDER(k + 1) ? '' : s;
      return inp;
    });
    const tomorrow = h('input', { type: 'text', 'aria-label': "Tomorrow's one thing", placeholder: C.TOMORROW_EMPTY });
    tomorrow.value = r.tomorrow;
    let candidates = [];
    try { candidates = (await S.storage.listEntries(S.date)).map((e) => C.firstSentence(e.text)).filter(Boolean); } catch (e) { /* ignore */ }
    const save = () => {
      S.review = C.normalizeReview({ ...r, items: itemInputs.map((i) => i.value), tomorrow: tomorrow.value, editedByUser: true });
      persistReview();
    };
    box.replaceChildren(
      h('p', { class: 'rv-title' }, '[Review · ' + r.date + ']'),
      h('div', { class: 'rv-sec' }, "Today's three things"),
      ...itemInputs.map((inp, k) => h('div', { class: 'rv-row' }, h('span', { class: 'no' }, (k + 1) + '.'), inp)),
      ...(r.note ? [h('p', { class: 'hint' }, '(' + r.note + ')')] : []),
      h('div', { class: 'rv-sec' }, "Tomorrow's one thing"),
      h('div', { class: 'rv-row' }, h('span', { class: 'no' }, '►'), tomorrow),
      ...(candidates.length ? [h('div', { class: 'chips', 'aria-label': "Pick from that day's entries" }, candidates.map((c) => h('button', { type: 'button', onclick: () => { tomorrow.value = c; } }, c)))] : []),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'solid', onclick: save }, 'Save changes'),
        S.confirmRegen
          ? [h('button', { type: 'button', class: 'solid', onclick: generateReview }, 'Confirm overwrite & regenerate'), h('button', { type: 'button', class: 'ghost', onclick: () => { S.confirmRegen = false; renderReview(); } }, 'Cancel')]
          : h('button', { type: 'button', class: 'ghost', onclick: () => {
              if (r.editedByUser) { S.confirmRegen = true; renderReview(); } else generateReview();
            } }, 'Regenerate from entries')),
      h('p', { class: 'meta' }, !S.reviewSaved ? '⚠ Not saved locally (storage failed). This content only exists on this page for now — handle the prompt above, then retry.'
        : (r.updatedAt ? 'Last saved: ' + fmtStamp(r.updatedAt) : '') + (r.editedByUser ? ' (edited by hand)' : '')));
  }

  /* ================= day navigation ================= */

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

  /* ================= startup ================= */

  async function init() {
    $('recBtn').addEventListener('click', () => (S.recState === 'recording' ? stopRecording('user') : startRecording()));
    $('manualSave').addEventListener('click', async () => {
      const text = $('manualText').value;
      if (!text.trim()) { showNotice('The text is empty, so nothing was saved. Write something first.', []); return; }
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

    if (!S.speechSupported) $('speechHint').textContent = 'This browser has no speech recognition: after recording, the entry will be flagged "needs manual text" — please type the text yourself.';
    if (!navigator.mediaDevices || !window.MediaRecorder) degrade('unsupported');

    let backend;
    try {
      if (!window.indexedDB) throw new Error('no indexedDB');
      backend = C.idbBackend(window.indexedDB);
      await backend.ready();
    } catch (e) {
      backend = C.memoryBackend();
      showNotice('This browser environment cannot use the local database (IndexedDB), so recordings and memos are only kept on this page and will be gone when you close it. Open this in a regular (non-private) window to save properly.', []);
    }
    S.storage = C.createStorage(backend);
    await recoverPending();
    setRecUI();
    await refreshAll();
  }

  // Safety net: any uncaught error gets a notice and a recovery path — no white screens, no silent failures
  window.addEventListener('error', (ev) => showNotice('Something went wrong on this page (' + (ev.message || 'unknown error') + '). Your saved data is unaffected — reload the page to recover.', [{ label: 'Reload page', run: () => location.reload() }]));
  window.addEventListener('unhandledrejection', (ev) => showNotice('An action could not be completed (' + ((ev.reason && ev.reason.message) || 'unknown error') + '). Your saved data is unaffected — reload the page and try again.', [{ label: 'Reload page', run: () => location.reload() }]));

  init().catch((e) => showNotice('Startup failed (' + (e && e.message || 'unknown error') + '). Reload the page to try again; your saved data is safe.', [{ label: 'Reload page', run: () => location.reload() }]));
})();
