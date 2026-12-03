// Automatische Tests: liest Beispiel-Abrechnungen mit der echten Auslese-Logik der App
// und vergleicht mit bekannten Sollwerten. Laeuft bei jedem Bau – bei Fehlern bricht der Bau ab.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const pdfjs = require('pdfjs-dist/legacy/build/pdf.js');

const root = path.join(__dirname, '..');
const store = {};
const noop = () => {};
const el = { addEventListener: noop, classList: { add: noop, remove: noop, contains: () => false }, setAttribute: noop, style: {} };
const ctx = {
  console, setTimeout, clearTimeout, Promise, Date, Math, JSON,
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  document: { querySelector: () => null, querySelectorAll: () => [], getElementById: () => el, addEventListener: noop, head: { appendChild: noop }, createElement: () => el },
  history: { state: null, pushState: noop, replaceState: noop, back: noop },
  location: { reload: noop },
  navigator: {},
  atob: s => Buffer.from(s, 'base64').toString('binary'),
  btoa: s => Buffer.from(s, 'binary').toString('base64')
};
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ['js/core.js', 'js/parse.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
}

// Sollwerte (aus den selbst erzeugten Beispiel-PDFs)
const cases = [
  { f: 'slip_nov.pdf', exp: { m: 11, y: 2026, netto: 2404.5, brutto: 3532.5 } },
  { f: 'Abrechnung_2026_10.pdf', exp: { m: 10, y: 2026, netto: 2371.22, brutto: 3480.1 } },
  { f: 'zwei.pdf', exp: { m: 8, y: 2026, netto: 2490, brutto: 3700 } },
  { f: 'spalten.pdf', exp: { m: 10, y: 2026, netto: 2490, brutto: 3700 } },
  { f: 'geschuetzt.pdf', pw: '15081975', exp: { m: 9, y: 2026, netto: 2455.17, brutto: 3611 } },
  { f: 'voll_okt.pdf', exp: { m: 10, y: 2026, netto: 2469.48, brutto: 3738.24,
      x: { lst: 429.9, kist: 34.39, kv: 304.67, rv: 347.66, av: 48.6, pv: 63.55, schicht: 282.24, nacht: 192, ueber: 144, grund: 3120, std: 162.5, ustd: 6, url: 12.5 } } },
  { f: 'voll_nov.pdf', exp: { m: 11, y: 2026, netto: 4449.81, brutto: 6688.24,
      x: { lst: 769.15, kist: 61.53, kv: 545.09, rv: 622.01, av: 86.95, pv: 113.7, schicht: 282.24, nacht: 192, ueber: 144, sonder: 2950, urlg: 3, std: 162.5 } } },
  { f: 'voll_okt25.pdf', exp: { m: 10, y: 2025, brutto: 3613.44, x: { grund: 2995.2, schicht: 282.24 } } },
  { f: 'lstb.pdf', lstb: true, exp: { kind: 'lstb', y: 2025, lz: { '3': 44120.55, '4': 5210, '6': 412.1, '22a': 4103.21, '23a': 4103.21, '25': 3595.82, '26': 750.05, '27': 573.57 } } }
];

function near(a, b) { return a != null && Math.abs(a - b) < 0.011; }

(async () => {
  let fails = 0, checks = 0;
  for (const c of cases) {
    const data = new Uint8Array(fs.readFileSync(path.join(__dirname, 'fixtures', c.f)));
    const o = { data, isEvalSupported: false };
    if (c.pw) o.password = c.pw;
    const doc = await pdfjs.getDocument(o).promise;
    const lines = await ctx.docLines(doc);
    const r = ctx.parseSlip(lines, c.f);
    if (c.lstb) r.lz = ctx.parseLstb(lines);
    const bad = [];
    const e = c.exp;
    for (const k of ['m', 'y', 'kind']) {
      if (e[k] != null) { checks++; if (r[k] !== e[k]) bad.push(`${k}: ${r[k]} statt ${e[k]}`); }
    }
    for (const k of ['netto', 'brutto']) {
      if (e[k] != null) { checks++; if (!near(r[k], e[k])) bad.push(`${k}: ${r[k]} statt ${e[k]}`); }
    }
    for (const k of Object.keys(e.x || {})) {
      checks++;
      const v = (r.x || {})[k];
      if (!near(v, e.x[k])) bad.push(`${k}: ${v} statt ${e.x[k]}`);
    }
    for (const k of Object.keys(e.lz || {})) {
      checks++;
      if (!near((r.lz || {})[k], e.lz[k])) bad.push(`Zeile ${k}: ${(r.lz || {})[k]} statt ${e.lz[k]}`);
    }
    if (bad.length) { fails += bad.length; console.log(`✗ ${c.f}\n   ` + bad.join('\n   ')); }
    else console.log(`✓ ${c.f}`);
    doc.destroy();
  }
  console.log(`\n${checks - fails} von ${checks} Prüfungen bestanden`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
