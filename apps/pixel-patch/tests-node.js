// 在 Node 里跑 tests.html 的纯逻辑部分：node tests-node.js
// 抽取 tests.html 里 <script id="suite"> 的内容，配合 pixel-core.js 执行；零依赖。
const fs = require('fs');
const path = require('path');
const vm = require('vm');

globalThis.PixelCore = require('./pixel-core.js');
const html = fs.readFileSync(path.join(__dirname, 'tests.html'), 'utf8');
const m = html.match(/<script id="suite">([\s\S]*?)<\/script>/);
if (!m) { console.error('tests.html 里找不到 <script id="suite">'); process.exit(2); }
vm.runInThisContext(m[1], { filename: 'tests.html#suite' });
