// Run the pure-logic part of tests.html in Node: node tests-node.js
// Extracts the <script id="suite"> block from tests.html and runs it against pixel-core.js; zero dependencies.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

globalThis.PixelCore = require('./pixel-core.js');
const html = fs.readFileSync(path.join(__dirname, 'tests.html'), 'utf8');
const m = html.match(/<script id="suite">([\s\S]*?)<\/script>/);
if (!m) { console.error('could not find <script id="suite"> in tests.html'); process.exit(2); }
vm.runInThisContext(m[1], { filename: 'tests.html#suite' });
