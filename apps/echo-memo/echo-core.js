/* EchoMemo core logic: pure logic + storage layer. No DOM dependency; loads in browser and Node (for tests).
 * Specs: echo-recording (storage layer / state machine), echo-transcription (transcript linking), echo-review (review template).
 */
(function (root) {
  'use strict';

  const PREFIX = 'echomemo:';
  const MAX_RECORD_MS = 5 * 60 * 1000; // echo-recording acceptance 1.4
  const SLOTS = 3; // today's three things
  const ITEM_MAX = 60; // max chars per item line (longer text is clipped)
  const DB_NAME = 'echomemo';

  /* ---------- date & text helpers ---------- */

  const pad = (n) => String(n).padStart(2, '0');
  function dateKey(ts) {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return '1970-01-01';
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function clip(s, max) {
    const chars = Array.from(s);
    return chars.length > max ? chars.slice(0, max).join('') + '…' : s;
  }

  // An entry's first sentence: split on sentence-ending punctuation/newlines; blank text returns ''; if the whole text is punctuation, fall back to the whole text.
  function firstSentence(text) {
    const t = String(text == null ? '' : text).trim();
    if (!t) return '';
    const m = t.split(/[。！？!?；;\n\r]|\.(?:\s|$)/)[0].trim();
    return clip((m || t).replace(/\s+/g, ' '), ITEM_MAX);
  }

  /* ---------- review template (echo-review) ---------- */

  const PLACEHOLDER = (n) => '(To fill in: item ' + n + ')';
  const TOMORROW_EMPTY = "(Undecided: pick one from today's entries, or write your own)";

  // Normalize arbitrary input into entries {text, createdAt, star}; entries with blank text are dropped
  function validEntries(entries) {
    if (!Array.isArray(entries)) return [];
    const out = [];
    entries.forEach((e, i) => {
      if (!e || typeof e !== 'object') return;
      const sentence = firstSentence(e.text);
      if (!sentence) return;
      const ts = Number(e.createdAt);
      out.push({ sentence, createdAt: Number.isFinite(ts) ? ts : 0, star: !!e.star, i });
    });
    out.sort((a, b) => a.createdAt - b.createdAt || a.i - b.i);
    return out;
  }

  function buildReview(entries, date) {
    const list = validEntries(entries);
    const items = [];
    for (let k = 0; k < SLOTS; k++) items.push(k < list.length ? list[k].sentence : PLACEHOLDER(k + 1));
    let tomorrow = '';
    for (let k = list.length - 1; k >= 0; k--) {
      if (list[k].star) { tomorrow = list[k].sentence; break; }
    }
    const count = list.length;
    let note = '';
    if (count === 0) note = 'Nothing recorded yet today — record a memo or write a text note first';
    else if (count < SLOTS) note = 'Only ' + count + ' so far today';
    return {
      date: String(date == null ? '' : date),
      items, tomorrow, count, note,
      editedByUser: false,
      updatedAt: null,
    };
  }

  // Any review record, whatever its source (corrupt localStorage, user edits), is normalized back to the fixed shape
  function normalizeReview(r) {
    const src = r && typeof r === 'object' ? r : {};
    const one = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    const srcItems = Array.isArray(src.items) ? src.items : [];
    const items = [];
    for (let k = 0; k < SLOTS; k++) items.push(clip(one(srcItems[k]), 400) || PLACEHOLDER(k + 1));
    const count = Number.isFinite(src.count) ? src.count : items.filter((s, k) => s !== PLACEHOLDER(k + 1)).length;
    return {
      date: String(src.date == null ? '' : src.date),
      items,
      tomorrow: clip(one(src.tomorrow), 400),
      count,
      note: count === 0 ? 'Nothing recorded yet today — record a memo or write a text note first'
        : count < SLOTS ? 'Only ' + count + ' so far today' : '',
      editedByUser: !!src.editedByUser,
      updatedAt: Number.isFinite(src.updatedAt) ? src.updatedAt : null,
    };
  }

  // Plain-text review, fixed line positions:
  // 0 title / 1 "Today's three things" / 2-4 three numbered lines / [optional note line] / "Tomorrow's one thing" / tomorrow content
  function renderReviewText(review) {
    const r = normalizeReview(review);
    const lines = ['[Review · ' + r.date + ']', "Today's three things"];
    r.items.forEach((s, k) => lines.push((k + 1) + '. ' + s));
    if (r.note) lines.push('(' + r.note + ')');
    lines.push("Tomorrow's one thing");
    lines.push('► ' + (r.tomorrow || TOMORROW_EMPTY));
    return lines.join('\n');
  }

  /* ---------- review storage (localStorage, key = echomemo:review:<date>) ---------- */

  function createReviewStore(kv, now) {
    const clock = now || Date.now;
    const key = (date) => PREFIX + 'review:' + date;
    return {
      key,
      load(date) {
        let raw;
        try { raw = kv.getItem(key(date)); } catch (e) { return null; }
        if (raw == null) return null;
        try { return normalizeReview(JSON.parse(raw)); } catch (e) { return null; }
      },
      // Write failures (quota etc.) throw; the caller shows a notice and keeps the current page in memory
      save(review) {
        const r = normalizeReview(review);
        r.updatedAt = clock();
        kv.setItem(key(r.date), JSON.stringify(r));
        return r;
      },
    };
  }

  /* ---------- recording state machine (echo-recording task 1) ---------- */

  // States: idle / recording / saved
  function recorderNext(state, event, elapsedMs) {
    if (state === 'idle' || state === 'saved') {
      if (event === 'start') return { state: 'recording', reason: null };
      if (event === 'reset') return { state: 'idle', reason: null };
    } else if (state === 'recording') {
      if (event === 'stop') return { state: 'saved', reason: 'user' };
      if (event === 'tick' && elapsedMs >= MAX_RECORD_MS) return { state: 'saved', reason: 'limit' };
      if (event === 'fail') return { state: 'idle', reason: 'fail' };
    }
    return { state, reason: null }; // illegal/no-op event: keep current state
  }

  /* ---------- storage backends: memory (tests/fallback) and IndexedDB ---------- */

  const KEYPATH = { recordings: 'id', transcripts: 'recordingId' };

  function memoryBackend() {
    const stores = { recordings: new Map(), transcripts: new Map() };
    return {
      kind: 'memory',
      async put(s, v) { stores[s].set(v[KEYPATH[s]], { ...v }); },
      async get(s, k) { const v = stores[s].get(k); return v ? { ...v } : null; },
      async del(s, k) { stores[s].delete(k); },
      async all(s) { return Array.from(stores[s].values(), (v) => ({ ...v })); },
    };
  }

  function idbBackend(idb, dbName) {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((resolve, reject) => {
      const req = idb.open(dbName || DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore('recordings', { keyPath: 'id' });
        db.createObjectStore('transcripts', { keyPath: 'recordingId' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('IndexedDB is blocked by another page'));
    }));
    const run = async (store, mode, fn) => {
      const db = await open();
      return new Promise((resolve, reject) => {
        const t = db.transaction(store, mode);
        const rq = fn(t.objectStore(store));
        t.oncomplete = () => resolve(rq ? rq.result : undefined);
        t.onerror = () => reject(t.error || (rq && rq.error));
        t.onabort = () => reject(t.error || new Error('IndexedDB transaction aborted'));
      });
    };
    return {
      kind: 'idb',
      ready: open,
      close: async () => { const db = await open(); db.close(); },
      put: (s, v) => run(s, 'readwrite', (o) => o.put(v)),
      get: async (s, k) => (await run(s, 'readonly', (o) => o.get(k))) || null,
      del: (s, k) => run(s, 'readwrite', (o) => o.delete(k)),
      all: async (s) => (await run(s, 'readonly', (o) => o.getAll())) || [],
    };
  }

  function explainStorageError(e) {
    const name = e && e.name;
    if (name === 'QuotaExceededError' || (e && e.code === 22)) {
      return { kind: 'quota', message: 'Local storage is full, so this could not be saved. Delete some old recordings to free up space, then try again.' };
    }
    return { kind: 'other', message: 'Local storage error (' + ((e && (e.message || e.name)) || 'unknown error') + '). Reload the page and try again; your existing data is safe.' };
  }

  /* ---------- storage layer: recordings + transcripts (echo-recording / echo-transcription) ---------- */

  function createStorage(backend, opts) {
    const o = opts || {};
    const now = o.now || Date.now;
    let seq = 0;
    const genId = o.genId || (() => PREFIX + 'rec:' + now() + '-' + (seq++) + '-' + Math.random().toString(36).slice(2, 8));
    const urlFor = o.urlFor || ((blob) => URL.createObjectURL(blob));

    // —— recordings ——
    async function saveRecording(blob, meta) {
      const m = meta || {};
      const rec = {
        id: genId(),
        createdAt: Number.isFinite(m.createdAt) ? m.createdAt : now(),
        durationMs: Math.max(0, Math.round(Number(m.durationMs) || 0)),
        blob: blob || null,
        transcriptId: null,
        source: m.source || (blob ? 'audio' : 'manual'),
      };
      await backend.put('recordings', rec);
      return rec;
    }
    const getRecording = (id) => backend.get('recordings', id);
    async function listRecordings(date) {
      const all = await backend.all('recordings');
      return all
        .filter((r) => date == null || dateKey(r.createdAt) === date)
        .sort((a, b) => a.createdAt - b.createdAt);
    }
    // Delete a recording and its transcript with it (echo-recording acceptance 2.2)
    async function deleteRecording(id) {
      const existed = !!(await backend.get('recordings', id));
      await backend.del('transcripts', id);
      await backend.del('recordings', id);
      return existed;
    }
    async function getAudioURL(id) {
      const r = await backend.get('recordings', id);
      return r && r.blob ? urlFor(r.blob) : null;
    }

    // —— transcripts (linked only via recordingId/transcriptId; at most one) ——
    async function saveTranscript(recordingId, data) {
      const rec = await backend.get('recordings', recordingId);
      if (!rec) throw new Error('Could not find the matching recording, so the text was not saved');
      const prev = await backend.get('transcripts', recordingId);
      const d = data || {};
      const t = {
        recordingId,
        text: String(d.text == null ? (prev ? prev.text : '') : d.text),
        updatedAt: now(),
        source: d.source || (prev ? prev.source : 'manual'),
        star: d.star == null ? (prev ? !!prev.star : false) : !!d.star,
        interrupted: d.interrupted == null ? false : !!d.interrupted,
      };
      await backend.put('transcripts', t);
      if (rec.transcriptId !== recordingId) {
        rec.transcriptId = recordingId;
        await backend.put('recordings', rec);
      }
      return t;
    }
    const getTranscript = (recordingId) => backend.get('transcripts', recordingId);

    // All entries for a day (recordings/text memos + their text); the review always reads the latest text
    async function listEntries(date) {
      const recs = await listRecordings(date);
      const out = [];
      for (const r of recs) {
        const t = await backend.get('transcripts', r.id);
        out.push({
          recording: r,
          transcript: t,
          id: r.id,
          createdAt: r.createdAt,
          text: t ? t.text : '',
          star: !!(t && t.star),
        });
      }
      return out;
    }

    return { saveRecording, getRecording, listRecordings, deleteRecording, getAudioURL, saveTranscript, getTranscript, listEntries };
  }

  const api = {
    PREFIX, MAX_RECORD_MS, SLOTS, ITEM_MAX, PLACEHOLDER, TOMORROW_EMPTY,
    dateKey, firstSentence, buildReview, normalizeReview, renderReviewText,
    createReviewStore, recorderNext, memoryBackend, idbBackend, explainStorageError, createStorage,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.EchoCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
