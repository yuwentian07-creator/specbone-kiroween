/* EchoMemo 核心逻辑：纯逻辑 + 存储层。无 DOM 依赖，浏览器与 Node 均可加载（测试用）。
 * 对应 spec：echo-recording（存储层/状态机）、echo-transcription（转写关联）、echo-review（复盘模板）。
 */
(function (root) {
  'use strict';

  const PREFIX = 'echomemo:';
  const MAX_RECORD_MS = 5 * 60 * 1000; // echo-recording 验收 1.4
  const SLOTS = 3; // 今日三件事
  const ITEM_MAX = 60; // 要点行最大字数（超长文本截断）
  const DB_NAME = 'echomemo';

  /* ---------- 日期与文本工具 ---------- */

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

  // 条目首句：按句末标点/换行切，空白文本返回 ''；整段只有标点时退回整段。
  function firstSentence(text) {
    const t = String(text == null ? '' : text).trim();
    if (!t) return '';
    const m = t.split(/[。！？!?；;\n\r]|\.(?:\s|$)/)[0].trim();
    return clip((m || t).replace(/\s+/g, ' '), ITEM_MAX);
  }

  /* ---------- 复盘模板（echo-review） ---------- */

  const PLACEHOLDER = (n) => '（待补：第 ' + n + ' 件）';
  const TOMORROW_EMPTY = '（待定：从当日条目里选一件，或手动填写）';

  // 把任意输入收敛成条目：{text, createdAt, star}；空白文本的条目丢弃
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
    if (count === 0) note = '今日还没有记录，先录一段或写一条文字备忘吧';
    else if (count < SLOTS) note = '今日只记了 ' + count + ' 件';
    return {
      date: String(date == null ? '' : date),
      items, tomorrow, count, note,
      editedByUser: false,
      updatedAt: null,
    };
  }

  // 任何来源（localStorage 损坏、用户编辑）的复盘记录都收敛回固定结构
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
      note: count === 0 ? '今日还没有记录，先录一段或写一条文字备忘吧'
        : count < SLOTS ? '今日只记了 ' + count + ' 件' : '',
      editedByUser: !!src.editedByUser,
      updatedAt: Number.isFinite(src.updatedAt) ? src.updatedAt : null,
    };
  }

  // 文本版复盘，行位置固定：
  // 0 标题 / 1「今日三件事」/ 2-4 三行编号 / [可选 note 行] /「明日一件事」/ 明日内容
  function renderReviewText(review) {
    const r = normalizeReview(review);
    const lines = ['【复盘 ' + r.date + '】', '今日三件事'];
    r.items.forEach((s, k) => lines.push((k + 1) + '. ' + s));
    if (r.note) lines.push('（' + r.note + '）');
    lines.push('明日一件事');
    lines.push('► ' + (r.tomorrow || TOMORROW_EMPTY));
    return lines.join('\n');
  }

  /* ---------- 复盘存储（localStorage，key = echomemo:review:<date>） ---------- */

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
      // 写入失败（配额等）直接抛出，由调用方提示并保留内存中的当前页
      save(review) {
        const r = normalizeReview(review);
        r.updatedAt = clock();
        kv.setItem(key(r.date), JSON.stringify(r));
        return r;
      },
    };
  }

  /* ---------- 录音状态机（echo-recording 任务 1） ---------- */

  // 状态：idle 待机 / recording 录音中 / saved 已保存
  function recorderNext(state, event, elapsedMs) {
    if (state === 'idle' || state === 'saved') {
      if (event === 'start') return { state: 'recording', reason: null };
      if (event === 'reset') return { state: 'idle', reason: null };
    } else if (state === 'recording') {
      if (event === 'stop') return { state: 'saved', reason: 'user' };
      if (event === 'tick' && elapsedMs >= MAX_RECORD_MS) return { state: 'saved', reason: 'limit' };
      if (event === 'fail') return { state: 'idle', reason: 'fail' };
    }
    return { state, reason: null }; // 非法/无效事件：保持原状态
  }

  /* ---------- 存储后端：内存（测试/降级）与 IndexedDB ---------- */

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
      req.onblocked = () => reject(new Error('IndexedDB 被其他页面占用'));
    }));
    const run = async (store, mode, fn) => {
      const db = await open();
      return new Promise((resolve, reject) => {
        const t = db.transaction(store, mode);
        const rq = fn(t.objectStore(store));
        t.oncomplete = () => resolve(rq ? rq.result : undefined);
        t.onerror = () => reject(t.error || (rq && rq.error));
        t.onabort = () => reject(t.error || new Error('IndexedDB 事务中止'));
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
      return { kind: 'quota', message: '本地存储空间不足，没能保存。请先删除一些旧录音释放空间，然后重试。' };
    }
    return { kind: 'other', message: '本地存储出错（' + ((e && (e.message || e.name)) || '未知错误') + '）。刷新页面后重试；已有数据不会因此丢失。' };
  }

  /* ---------- 存储层：录音 + 转写（echo-recording / echo-transcription） ---------- */

  function createStorage(backend, opts) {
    const o = opts || {};
    const now = o.now || Date.now;
    let seq = 0;
    const genId = o.genId || (() => PREFIX + 'rec:' + now() + '-' + (seq++) + '-' + Math.random().toString(36).slice(2, 8));
    const urlFor = o.urlFor || ((blob) => URL.createObjectURL(blob));

    // —— 录音 ——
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
    // 删除录音并联动删除其转写（echo-recording 验收 2.2）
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

    // —— 转写（只经 recordingId/transcriptId 关联；至多一条） ——
    async function saveTranscript(recordingId, data) {
      const rec = await backend.get('recordings', recordingId);
      if (!rec) throw new Error('找不到对应的录音，无法保存文本');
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

    // 某日全部条目（录音/文字备忘 + 其文本），复盘读取的永远是最新文本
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
