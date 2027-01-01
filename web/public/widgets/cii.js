// Widgets for /blog/compression-is-intelligence. One IIFE so the script can be replayed
// on client-side navigation without redeclaring anything. The model's training text
// (cii-corpus.txt: Alice's Adventures in Wonderland + The Adventures of Sherlock Holmes,
// public domain, lowercased to a-z and space) loads only when a model demo nears the viewport.
(function () {
"use strict";
// Character model + arithmetic coder shared by the page and the node self-test.
// Alphabet: space + a..z (27 symbols), like the 26-letter model in the videos plus a space.
const ALPHA = " abcdefghijklmnopqrstuvwxyz";
const NS = 27;

function normalize(s) {
  return s.toLowerCase().replace(/[’']/g, "").replace(/[^a-z]+/g, " ").trim();
}
function toSyms(s) {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) === 32 ? 0 : s.charCodeAt(i) - 96;
  return out;
}

// Witten-Bell interpolated order-K character model.
// Each context entry: Int32Array(NS + 2) = counts[0..26], total, distinct.
class Model {
  constructor(K) {
    this.K = K;
    this.tabs = [];
    for (let k = 0; k <= K; k++) this.tabs.push(new Map());
  }
  // hist: array-like of symbols; pos: number of symbols of context available (predict symbol at pos)
  dist(hist, pos) {
    const p = new Float64Array(NS).fill(1 / NS);
    let key = 0, mul = 1;
    for (let k = 0; k <= this.K; k++) {
      if (k > 0) {
        if (pos - k < 0) break;
        key += hist[pos - k] * mul;
        mul *= NS;
      }
      const e = this.tabs[k].get(key);
      if (!e) break; // unseen context: higher orders are unseen too
      const N = e[NS], T = e[NS + 1], d = N + T;
      for (let c = 0; c < NS; c++) p[c] = (e[c] + T * p[c]) / d;
    }
    return p;
  }
  // add (delta=+1) or remove (delta=-1) one observation of hist[pos] after its context
  update(hist, pos, delta) {
    const sym = hist[pos];
    let key = 0, mul = 1;
    for (let k = 0; k <= this.K; k++) {
      if (k > 0) {
        if (pos - k < 0) break;
        key += hist[pos - k] * mul;
        mul *= NS;
      }
      const tab = this.tabs[k];
      let e = tab.get(key);
      if (!e) { e = new Int32Array(NS + 2); tab.set(key, e); }
      if (delta > 0 && e[sym] === 0) e[NS + 1]++;
      e[sym] += delta;
      e[NS] += delta;
      if (delta < 0 && e[sym] === 0) e[NS + 1]--;
      if (e[NS] === 0) tab.delete(key);
    }
  }
  train(syms) {
    for (let i = 0; i < syms.length; i++) this.update(syms, i, 1);
  }
}

// Integer frequency table from a float distribution (every symbol keeps freq >= 1).
const FREQ_SCALE = 1 << 16;
function quantize(p) {
  const cum = new Uint32Array(NS + 1);
  for (let c = 0; c < NS; c++) cum[c + 1] = cum[c] + 1 + Math.floor(p[c] * (FREQ_SCALE - NS));
  return cum; // total = cum[NS]
}

// The distribution every widget shows: exactly the probabilities the coder uses.
function probs(model, hist, pos) {
  const cum = quantize(model.dist(hist, pos)), out = new Float64Array(NS);
  for (let c = 0; c < NS; c++) out[c] = (cum[c + 1] - cum[c]) / cum[NS];
  return out;
}

const HALF = 2147483648, Q1 = 1073741824, Q3 = 3221225472, TOP = 4294967295;

// Encode symbols. If adapt, the model learns from each symbol as it goes (and is restored afterwards).
function encode(syms, model, adapt) {
  let low = 0, high = TOP, pending = 0, ideal = 0;
  const bits = [];
  const out = (b) => { bits.push(b); for (; pending > 0; pending--) bits.push(1 - b); };
  for (let i = 0; i < syms.length; i++) {
    const cum = quantize(model.dist(syms, i)), total = cum[NS], s = syms[i];
    ideal -= Math.log2((cum[s + 1] - cum[s]) / total);
    const range = high - low + 1;
    high = low + Math.floor((range * cum[s + 1]) / total) - 1;
    low = low + Math.floor((range * cum[s]) / total);
    for (;;) {
      if (high < HALF) out(0);
      else if (low >= HALF) { out(1); low -= HALF; high -= HALF; }
      else if (low >= Q1 && high < Q3) { pending++; low -= Q1; high -= Q1; }
      else break;
      low = 2 * low; high = 2 * high + 1;
    }
    if (adapt) model.update(syms, i, 1);
  }
  pending++;
  out(low < Q1 ? 0 : 1);
  if (adapt) for (let i = syms.length - 1; i >= 0; i--) model.update(syms, i, -1);
  return { bits, ideal };
}

function decode(bits, n, model, adapt) {
  let low = 0, high = TOP, value = 0, bi = 0;
  const next = () => (bi < bits.length ? bits[bi++] : 0);
  for (let i = 0; i < 32; i++) value = 2 * value + next();
  const syms = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const cum = quantize(model.dist(syms, i)), total = cum[NS];
    const range = high - low + 1;
    const scaled = Math.floor(((value - low + 1) * total - 1) / range);
    let s = 0;
    while (cum[s + 1] <= scaled) s++;
    syms[i] = s;
    high = low + Math.floor((range * cum[s + 1]) / total) - 1;
    low = low + Math.floor((range * cum[s]) / total);
    for (;;) {
      if (high < HALF) { /* nothing */ }
      else if (low >= HALF) { value -= HALF; low -= HALF; high -= HALF; }
      else if (low >= Q1 && high < Q3) { value -= Q1; low -= Q1; high -= Q1; }
      else break;
      low = 2 * low; high = 2 * high + 1; value = 2 * value + next();
    }
    if (adapt) model.update(syms, i, 1);
  }
  if (adapt) for (let i = n - 1; i >= 0; i--) model.update(syms, i, -1);
  return syms;
}

// Average code length (bits/symbol) of a Huffman code built on the text's own symbol counts.
function huffmanAvg(syms) {
  const cnt = new Map();
  for (const s of syms) cnt.set(s, (cnt.get(s) || 0) + 1);
  if (cnt.size < 2) return 1;
  let nodes = [...cnt.values()].map((w) => ({ w, d: 0 }));
  let cost = 0; // sum of internal node weights = total code length
  while (nodes.length > 1) {
    nodes.sort((a, b) => a.w - b.w);
    const a = nodes.shift(), b = nodes.shift();
    cost += a.w + b.w;
    nodes.push({ w: a.w + b.w });
  }
  return cost / syms.length;
}


const LANGS = {"English":"Every Saturday morning the old market fills the square in front of the town hall. The farmers arrive before sunrise with their trucks full of vegetables, fruit, cheese and fresh bread, and they set up their tables under the large trees. At seven o'clock the first customers appear, usually older people who know exactly what they want and who do not like to wait. Later the families come with their children, who walk slowly between the stalls, taste a little of everything and ask the prices without buying much. The baker sells everything before ten. The fish seller shouts the names of his fish so loudly that you can hear him from the bridge. In summer there are strawberries and cherries, in autumn apples, mushrooms and pumpkins, and in winter almost nothing except potatoes, onions and honey. When it rains, the square empties quickly, but the sellers stay, drinking coffee from small paper cups and talking about the weather, the prices and the news from the city. At one o'clock everything is packed away, the street cleaners wash the stones with water, and by two the square looks as if nothing had happened."};
// Learning curves on Alice (orders 1, 3, 5, from zero counts, 2,000-letter windows), precomputed with the code above.
const CURVES = {"n":134857,"W":2000,"series":{"1":[3.5491,3.3324,3.2978,3.2552,3.2485,3.275,3.2506,3.3033,3.1258,3.2262,3.3005,3.3233,3.232,3.1464,3.3461,3.1836,3.2087,3.232,3.2235,3.2133,3.1757,3.2743,3.29,3.2643,3.1803,3.2568,3.2613,3.2504,3.3006,3.252,3.2369,3.2114,3.1801,3.1878,3.1429,3.2333,3.2497,3.2313,3.2211,3.1828,3.2298,3.2364,3.277,3.1342,3.1847,3.1808,3.2203,3.1881,3.1558,3.2909,3.3002,3.3642,3.2812,3.2067,3.2412,3.2171,3.3463,3.1634,3.2083,3.175,3.1912,3.2165,3.2383,3.2574,3.197,3.1905,3.1786],"3":[3.3,2.8154,2.5443,2.4807,2.3998,2.3799,2.3304,2.5216,2.2023,2.238,2.3977,2.4588,2.2572,2.1626,2.2758,2.0541,2.1259,2.1048,2.2274,2.0917,2.1949,2.1542,1.9893,2.2398,1.9827,2.2412,2.0354,2.0733,2.1574,2.124,2.1779,2.0111,1.9621,2.0008,1.9863,1.9556,2.1127,2.0233,1.9768,2.0346,2.1901,2.0134,2.0034,1.9501,1.9606,1.8839,2.0059,1.9694,1.9697,1.9485,2.1288,2.0575,1.9187,1.9566,1.8935,1.9968,2.153,2.0414,2.0363,2.0101,2.0079,1.8955,2.0604,1.9595,2.0772,1.9727,2.0062],"5":[3.4409,3.0055,2.7091,2.612,2.5076,2.5511,2.4514,2.6729,2.2366,2.2917,2.4894,2.5295,2.3618,2.2205,2.3351,2.0092,2.0615,2.0625,2.2131,2.115,2.2086,2.0117,1.8221,2.3148,1.7256,2.195,1.9338,2.0221,2.1695,2.0729,2.1622,1.9442,1.8906,1.8653,1.8841,1.8809,2.0489,1.9538,1.831,1.9315,2.1734,1.822,1.8759,1.8312,1.838,1.7149,1.8344,1.8292,1.8473,1.8451,1.9183,1.9545,1.8307,1.8157,1.7265,1.8734,1.9433,1.9098,1.8566,1.8731,1.7916,1.6956,1.8695,1.8094,2.0099,1.7978,1.9225]},"totals":{"1":436626.3510419048,"3":287502.4162874764,"5":279708.36437139136}};

// ---------- shared state (survives client-side navigation and script replay) ----------
const G = window.__cii || (window.__cii = { model: null, corpus: null, loading: null, memorized: false });
const SVGNS = "http://www.w3.org/2000/svg";
const byId = (id) => document.getElementById(id);
function S(tag, attrs, parent) { const e = document.createElementNS(SVGNS, tag); if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
function T(parent, x, y, str, attrs) { const t = S("text", Object.assign({ x, y }, attrs || {}), parent); t.textContent = str; return t; }
function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
const L2 = Math.log2;
const f2 = (x) => x.toFixed(2), f3 = (x) => x.toFixed(3);
const SYMS = ["A", "B", "C", "D", "E", "F"];
const scol = (i) => `var(--cii-s${i + 1})`;
const sink = (i) => `var(--cii-k${i + 1})`;
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const showChar = (c) => (c === " " ? "␣" : c);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const frac = (p) => ({ 0.5: "½", 0.25: "¼", 0.125: "⅛" }[p] || (p >= 0.01 ? p.toFixed(3) : p.toPrecision(3)));
const SYM_OF = (txt) => toSyms(normalize(txt));
function svgPt(svg, evt) { const pt = svg.createSVGPoint(); pt.x = evt.clientX; pt.y = evt.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); }
function tipEl(root) { let t = root.querySelector(":scope > .cii-tip"); if (!t) { t = document.createElement("div"); t.className = "cii-tip"; t.hidden = true; root.appendChild(t); } return t; }
function showTip(root, evt, html) {
  const t = tipEl(root); t.innerHTML = html; t.hidden = false;
  const r = root.getBoundingClientRect(); let x = evt.clientX - r.left + 14; const y = evt.clientY - r.top + 14;
  if (x + t.offsetWidth > r.width - 6) x = evt.clientX - r.left - t.offsetWidth - 14;
  t.style.left = Math.max(6, x) + "px"; t.style.top = y + "px";
}
function hideTip(root) { tipEl(root).hidden = true; }
const ro = (k, v, sw) => `<div class="cii-ro"><span class="k">${sw ? `<i class="cii-sw" style="background:${sw}"></i>` : ""}${k}</span><span class="v">${v}</span></div>`;
function hbars(rows, max) {
  return rows.map((r) => `<div class="cii-hbar"><div class="name">${r.name}${r.sub ? `<span>${r.sub}</span>` : ""}</div><div class="track"><div class="fill" style="width:${Math.max(0.5, Math.min(100, (100 * r.v) / max))}%;background:${r.col || "var(--muted)"}"></div></div><div class="val">${r.label}</div></div>`).join("");
}
const pills = (items) => items.map(([attr, label, on]) => `<button type="button" class="pill" ${attr}${on === undefined ? "" : ` aria-pressed="${on}"`}>${label}</button>`).join("");
async function deflateLen(str) {
  const cs = new CompressionStream("deflate-raw"); const w = cs.writable.getWriter();
  w.write(new TextEncoder().encode(str)); w.close();
  return (await new Response(cs.readable).arrayBuffer()).byteLength;
}
function surprisals(syms) { const out = []; for (let i = 0; i < syms.length; i++) { const p = probs(G.model, syms, i)[syms[i]]; out.push({ c: ALPHA[syms[i]], p, b: -L2(p) }); } return out; }
function axisGrid(svg, m, W, ph, Y, ticks, fmt) { for (const v of ticks) { S("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: "cii-grid" }, svg); T(svg, m.l - 8, Y(v) + 4, fmt ? fmt(v) : String(v), { class: "cii-axis", "text-anchor": "end" }); } }

// ---------- model loading ----------
function ensureModel() {
  if (G.model) return Promise.resolve(G.model);
  if (!G.loading) {
    G.loading = fetch("/widgets/cii-corpus.txt").then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
      .then((t) => { G.corpus = t; const m = new Model(5); m.train(toSyms(t)); G.model = m; return m; })
      .catch((e) => { G.loading = null; throw e; });
  }
  return G.loading;
}

// ---------- 1. Huffman's algorithm ----------
const HUFF = {
  post: ["½ ¼ ⅛ ⅛", [0.5, 0.25, 0.125, 0.125]],
  even: ["¼ each", [0.25, 0.25, 0.25, 0.25]],
  five: ["five symbols", [0.4, 0.2, 0.2, 0.1, 0.1]],
  skew: ["one at 0.97", [0.97, 0.01, 0.01, 0.01]],
};
const pfmt = (p) => ({ 1: "1", 0.5: "½", 0.25: "¼", 0.125: "⅛" }[p] || String(+p.toFixed(3)));
// Every merge in order. Ties go to the older node and the first node picked takes the 0 branch,
// so ½ ¼ ⅛ ⅛ gives the post's code 0 / 10 / 110 / 111.
function huffmanMerges(P) {
  const nodes = P.map((p, i) => ({ id: i, p, kids: null, step: 0 }));
  const roots = nodes.slice();
  while (roots.length > 1) {
    roots.sort((a, b) => a.p - b.p || a.id - b.id);
    const kids = roots.splice(0, 2);
    const v = { id: nodes.length, p: +(kids[0].p + kids[1].p).toFixed(6), kids, step: nodes.length - P.length + 1 };
    nodes.push(v); roots.push(v);
  }
  return nodes;
}
const leavesOf = (v) => (v.kids ? v.kids.flatMap(leavesOf) : [v.id]);
function initHuffman(root) {
  root.innerHTML = `<div class="cii-title">Huffman's algorithm: merge the two least likely, repeat</div>
    <div class="cii-controls" data-presets></div>
    <div class="cii-scroll"><svg class="cii-chart" role="img"></svg></div>
    <p class="cii-note" aria-live="polite" data-status></p>
    <div class="cii-controls">${pills([["data-step", "Merge next"], ["data-all", "Run to the end"], ["data-reset", "Reset"]])}</div><div class="cii-readouts"></div>`;
  // Drawn at the box's own width, not the shared 540px chart minimum: on a phone the merges
  // must stay on screen, and five leaves fit in 300px.
  const svg = root.querySelector("svg"), rowH = 46, top = 20, bh = 40;
  svg.style.minWidth = "0";
  let key = "post", P, nodes, n, steps, W = 0, k = 0, timer = 0;
  const name = (v) => leavesOf(v).map((i) => SYMS[i]).join("");
  function load(kk) {
    key = kk; P = HUFF[kk][1]; nodes = huffmanMerges(P); n = P.length; steps = n - 1; k = 0;
    root.querySelector("[data-presets]").innerHTML = `<span class="cii-note">Probabilities</span>` + pills(Object.keys(HUFF).map((h) => [`data-h="${h}"`, HUFF[h][0], h === kk]));
  }
  function render() {
    W = Math.round(Math.min(720, Math.max(300, svg.parentElement.clientWidth)));
    const X = new Array(nodes.length);
    leavesOf(nodes[nodes.length - 1]).forEach((id, i) => { X[id] = ((i + 0.5) * W) / n; });
    for (const v of nodes) if (v.kids) X[v.id] = (X[v.kids[0].id] + X[v.kids[1].id]) / 2;
    const leafY = top + steps * rowH, H = leafY + bh + 40, bw = Math.min(W / n - 12, 130);
    const Y = (v) => leafY - v.step * rowH, upper = (v) => (v.kids ? Y(v) - 13 : leafY);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("aria-label", `Huffman tree for ${n} symbols after ${k} of ${steps} merges.`);
    clear(svg);
    const codes = new Array(n).fill("");
    for (let s = 1; s <= k; s++) { const v = nodes[n - 1 + s]; v.kids.forEach((c, b) => leavesOf(c).forEach((i) => { codes[i] = b + codes[i]; })); }
    const shown = nodes.slice(n, n + k);
    for (const v of shown) v.kids.forEach((c, b) => {
      S("path", { d: `M${X[c.id]},${upper(c)} V${Y(v)} H${X[v.id]}`, class: "cii-line", stroke: "var(--muted)", "stroke-width": 1.5 }, svg);
      T(svg, X[c.id] + (b ? 8 : -8), (upper(c) + Y(v)) / 2 + 5, String(b), { class: "cii-lbl-m", "text-anchor": b ? "start" : "end" });
    });
    for (const v of shown) {
      S("rect", { x: X[v.id] - 26, y: Y(v) - 13, width: 52, height: 26, rx: 13, fill: "var(--bg)", stroke: "var(--ink)", "stroke-width": 1.5 }, svg);
      T(svg, X[v.id], Y(v) + 5, pfmt(v.p), { class: "cii-lbl", "text-anchor": "middle" });
    }
    // Fractions in the sans face: the mono's ½ and ¼ read as % at this size.
    for (let i = 0; i < n; i++) {
      S("rect", { x: X[i] - bw / 2, y: leafY, width: bw, height: bh, rx: 6, fill: scol(i) }, svg);
      T(svg, X[i], leafY + 26, `${SYMS[i]}  ${pfmt(P[i])}`, { class: "cii-lbl", "text-anchor": "middle", style: `fill:${sink(i)};font-size:15px` });
      T(svg, X[i], leafY + bh + 26, codes[i], { class: "cii-lbl-m", "text-anchor": "middle", style: "font-size:16px" });
    }
    const next = k < steps ? nodes[n + k] : null;
    if (next) for (const c of next.kids) {
      const box = c.kids ? [X[c.id] - 31, Y(c) - 18, 62, 36] : [X[c.id] - bw / 2 - 5, leafY - 5, bw + 10, bh + 10];
      S("rect", { x: box[0], y: box[1], width: box[2], height: box[3], rx: 9, fill: "none", stroke: "var(--accent)", "stroke-width": 2, "stroke-dasharray": "5 4" }, svg);
    }
    const [a, b] = next ? next.kids : [];
    root.querySelector("[data-status]").textContent = next
      ? `Step ${k + 1} of ${steps}: the two least likely are ${name(a)} (${pfmt(a.p)}) and ${name(b)} (${pfmt(b.p)}). Merge them into one node of ${pfmt(next.p)}.`
      : "Done. Read each codeword from the top down: the left branch is 0, the right branch is 1.";
    root.querySelector("[data-step]").disabled = !next;
    root.querySelector("[data-all]").disabled = !next;
    const avg = P.reduce((s, p, i) => s + p * codes[i].length, 0);
    root.querySelector(".cii-readouts").innerHTML = ro("average bits per symbol", next ? "–" : f3(avg)) + ro("fixed-length code", `${Math.ceil(L2(n))} bits per symbol`);
  }
  const stop = () => { clearInterval(timer); timer = 0; };
  root.querySelector("[data-presets]").addEventListener("click", (e) => { const b = e.target.closest("[data-h]"); if (b) { stop(); load(b.dataset.h); render(); } });
  root.querySelector("[data-step]").addEventListener("click", () => { stop(); if (k < steps) { k++; render(); } });
  root.querySelector("[data-reset]").addEventListener("click", () => { stop(); k = 0; render(); });
  root.querySelector("[data-all]").addEventListener("click", () => {
    stop();
    if (REDUCED) { k = steps; render(); return; }
    timer = setInterval(() => { if (k < steps) { k++; render(); } if (k >= steps || !root.isConnected) stop(); }, 700);
  });
  load(key); render();
  new ResizeObserver(() => { if (svg.parentElement.clientWidth !== W && root.isConnected) render(); }).observe(root);
}

// ---------- 2b. Shannon's guessing game (no model: the reader is the predictor) ----------
const SHANNON = [
  ["Moby-Dick", "call me ishmael some years ago never mind how long precisely having little or no money in my purse and nothing particular to interest me on shore", "i thought i would sail about a little and see the watery part of the world"],
  ["A Christmas Carol", "marley was dead to begin with there is no doubt whatever about that the register of his burial was signed by the clergyman the clerk the undertaker and the chief mourner", "scrooge signed it and scrooges name was good upon change for anything he chose to put his hand to"],
  ["The Wizard of Oz", "dorothy lived in the midst of the great kansas prairies with uncle henry who was a farmer and aunt em who was the farmers wife", "their house was small for the lumber to build it had to be carried by wagon many miles"],
];
// Shannon (1951): q[i] = share of letters guessed on the i-th try. The entropy of q is an upper
// bound on bits per letter; sum q[i] * (i log i - (i-1) log(i-1)) is a lower bound.
function shannonBounds(hist, n) {
  let hi = 0, lo = 0;
  for (let i = 1; i <= NS; i++) {
    const q = hist[i] / n; if (!q) continue;
    hi -= q * L2(q); lo += q * (i * L2(i) - (i > 1 ? (i - 1) * L2(i - 1) : 0));
  }
  return [lo, hi];
}
function initShannon(root) {
  root.innerHTML = `<div class="cii-title">Shannon's game: guess the next letter</div>
    <div class="cii-controls" data-passes></div>
    <div class="cii-game" tabindex="0" role="group" aria-label="Guessing game. Type a letter or a space, or tap the keys.">
      <p class="cii-lead"></p><div class="cii-said" aria-live="polite"></div><div class="cii-keys"></div>
    </div><div class="cii-readouts"></div>
    <p class="cii-explain" style="margin-top:12px">Type or tap until you hit the right letter. The number under each letter counts your guesses. Someone who guesses exactly like you could rebuild the text from those numbers alone, so the numbers are a compressed copy of it.</p>`;
  const game = root.querySelector(".cii-game"), keys = root.querySelector(".cii-keys");
  keys.innerHTML = Array.from(ALPHA.slice(1) + " ", (c) => `<button type="button" class="cii-key" tabindex="-1" data-k="${c}" aria-label="${c === " " ? "space" : c}">${showChar(c)}</button>`).join("");
  let pass, text, pos, tries, wrong, hist;
  function load(i) {
    pass = i; text = SHANNON[i][2]; pos = 0; tries = []; wrong = new Set(); hist = new Array(NS + 1).fill(0);
    root.querySelector("[data-passes]").innerHTML = `<span class="cii-note">Text</span>` + pills(SHANNON.map((s, j) => [`data-pass="${j}"`, s[0], j === i]));
    root.querySelector(".cii-lead").textContent = SHANNON[i][1] + " …";
  }
  function render() {
    let html = "", word = "";
    for (let i = 0; i <= Math.min(pos, text.length - 1); i++) {
      const cur = i === pos, g = tries[i], heat = g > 1 ? `background:color-mix(in srgb, var(--cii-s2) ${Math.min(45, 9 * g)}%, transparent)` : "";
      word += `<span class="cii-ch${cur ? " cur" : ""}" style="${heat}"><b>${cur ? "_" : showChar(text[i])}</b><i>${cur ? "" : g}</i></span>`;
      if (text[i] === " " || cur || i === text.length - 1) { html += `<span class="cii-w">${word}</span>`; word = ""; }
    }
    root.querySelector(".cii-said").innerHTML = html;
    const done = pos >= text.length;
    keys.querySelectorAll("[data-k]").forEach((b) => { b.disabled = done || wrong.has(b.dataset.k); });
    const n = tries.length, [lo, hi] = n ? shannonBounds(hist, n) : [0, 0];
    root.querySelector(".cii-readouts").innerHTML = ro("letters guessed", `${n} of ${text.length}`) + ro("right on the first guess", n ? `${Math.round((100 * hist[1]) / n)}%` : "–")
      + ro("your bits per letter, Shannon's bounds", n >= 10 ? `${f2(lo)} to ${f2(hi)}` : `guess ${10 - n} more`) + ro("no prediction, 27 equal letters", `${f2(L2(NS))} bits`);
  }
  function guess(c) {
    if (pos >= text.length || wrong.has(c)) return;
    if (c === text[pos]) { const g = wrong.size + 1; tries.push(g); hist[g]++; pos++; wrong.clear(); }
    else wrong.add(c);
    render();
  }
  root.querySelector("[data-passes]").addEventListener("click", (e) => { const b = e.target.closest("[data-pass]"); if (b) { load(+b.dataset.pass); render(); } });
  keys.addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (!b) return; guess(b.dataset.k); game.focus({ preventScroll: true }); });
  // Stop consumed keys here: the post's own j / k / t shortcuts listen on window.
  game.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
    const c = e.key.toLowerCase(); if (!ALPHA.includes(c)) return;
    e.preventDefault(); e.stopPropagation(); guess(c);
  });
  load(0); render();
}

// ---------- 4. two-outcome cross-entropy ----------
function initTwo(root) {
  root.innerHTML = `<div class="cii-title">Two outcomes: the cost of a code that assumes q</div>
    <div class="cii-legend"><span><i class="cii-sw" style="background:var(--cii-s1)"></i>H(P, Q) for the current p</span><span><i class="cii-sw" style="background:var(--cii-s3)"></i>path of the minimum</span></div>
    <div class="cii-scroll"><svg class="cii-chart" viewBox="0 0 720 310" role="img" aria-label="Cross-entropy as a function of q for a fixed p. The minimum is at q equals p."></svg></div>
    <div class="cii-controls"><label class="cii-inline">real p <input type="range" min="1" max="99" value="90" data-p aria-label="real probability p"></label>
    ${pills([["data-trace", "Trace the minimum"], ['data-two="0.5,0.9"', "P 50/50, Q 90/10"], ['data-two="0.9,0.5"', "P 90/10, Q 50/50"]])}</div><div class="cii-readouts"></div>`;
  const svg = root.querySelector("svg"), W = 720, H = 310, m = { l: 56, r: 20, t: 14, b: 44 }, pw = W - m.l - m.r, ph = H - m.t - m.b, maxY = 4;
  const X = (q) => m.l + q * pw, Y = (b) => m.t + ph - (Math.min(b, maxY) / maxY) * ph, hx = (p, q) => -(p * L2(q) + (1 - p) * L2(1 - q));
  axisGrid(svg, m, W, ph, Y, [0, 1, 2, 3, 4]);
  for (const q of [0, 0.25, 0.5, 0.75, 1]) T(svg, X(q), H - m.b + 18, String(q), { class: "cii-axis", "text-anchor": "middle" });
  T(svg, m.l + pw / 2, H - 6, "q, the probability the code assumes for outcome 1", { class: "cii-axis", "text-anchor": "middle" });
  T(svg, 14, m.t + ph / 2, "bits per symbol", { class: "cii-axis", "text-anchor": "middle", transform: `rotate(-90 14 ${m.t + ph / 2})` });
  const cp = S("clipPath", { id: "cii-two-clip" }, S("defs", {}, svg)); S("rect", { x: m.l, y: m.t, width: pw, height: ph }, cp);
  const trail = S("path", { class: "cii-line", stroke: "var(--cii-s3)", "clip-path": "url(#cii-two-clip)", "stroke-dasharray": "5 4" }, svg);
  const curve = S("path", { class: "cii-line", stroke: "var(--cii-s1)", "clip-path": "url(#cii-two-clip)" }, svg);
  const pinG = S("g", {}, svg), cross = S("line", { class: "cii-guide", x1: -10, x2: -10 }, svg), minDot = S("circle", { r: 6, fill: "var(--cii-s3)", class: "cii-dot" }, svg), minLbl = T(svg, 0, 0, "", { class: "cii-lbl-m" });
  const slider = root.querySelector("[data-p]"); let p = 0.9, pinQ = null, tracing = false;
  function draw() {
    let d = ""; for (let i = 1; i < 500; i++) { const q = i / 500; d += (i > 1 ? "L" : "M") + X(q).toFixed(1) + "," + Y(hx(p, q)).toFixed(1); }
    curve.setAttribute("d", d);
    const hmin = hx(p, p), right = p > 0.7;
    minDot.setAttribute("cx", X(p)); minDot.setAttribute("cy", Y(hmin));
    minLbl.setAttribute("x", X(p) + (right ? -10 : 10)); minLbl.setAttribute("y", Y(hmin) + 24); minLbl.setAttribute("text-anchor", right ? "end" : "start");
    minLbl.textContent = `minimum at q = p: H(P) = ${hmin.toFixed(3)}`;
    clear(pinG); let out = ro("real p", p.toFixed(2)) + ro("best possible, H(P)", f3(hmin), "var(--cii-s3)");
    if (pinQ !== null) { const v = hx(p, pinQ), rr = pinQ > 0.7; S("circle", { cx: X(pinQ), cy: Y(v), r: 6, fill: "var(--cii-s2)", class: "cii-dot" }, pinG); T(pinG, X(pinQ) + (rr ? -10 : 10), Y(v) - 10, `q = ${pinQ}: ${v.toFixed(3)} bits`, { class: "cii-lbl-m", "text-anchor": rr ? "end" : "start" }); out += ro(`H(P, Q) at q = ${pinQ}`, f3(v), "var(--cii-s1)") + ro("bits lost, KL", f3(v - hmin), "var(--cii-s2)"); }
    root.querySelector(".cii-readouts").innerHTML = out;
  }
  slider.addEventListener("input", () => { p = slider.value / 100; draw(); });
  root.querySelectorAll("[data-two]").forEach((b) => b.addEventListener("click", () => { const [pp, qq] = b.dataset.two.split(",").map(Number); p = pp; pinQ = qq; slider.value = Math.round(p * 100); draw(); }));
  svg.addEventListener("pointermove", (e) => {
    const pt = svgPt(svg, e); if (pt.x < m.l || pt.x > W - m.r) { hideTip(root); cross.setAttribute("x1", -10); cross.setAttribute("x2", -10); return; }
    const q = Math.min(0.998, Math.max(0.002, (pt.x - m.l) / pw)), v = hx(p, q);
    cross.setAttribute("x1", X(q)); cross.setAttribute("x2", X(q)); cross.setAttribute("y1", m.t); cross.setAttribute("y2", m.t + ph);
    showTip(root, e, `q = ${q.toFixed(3)}<br>H(P, Q) = ${v.toFixed(3)} bits<br>bits lost = ${(v - hx(p, p)).toFixed(3)}`);
  });
  svg.addEventListener("pointerleave", () => { hideTip(root); cross.setAttribute("x1", -10); cross.setAttribute("x2", -10); });
  root.querySelector("[data-trace]").addEventListener("click", () => {
    if (tracing) return; tracing = true; const keep = p, pts = [];
    const finish = () => { let d = ""; for (let i = 1; i < 200; i++) { const pp = i / 200; d += (i > 1 ? "L" : "M") + X(pp).toFixed(1) + "," + Y(hx(pp, pp)).toFixed(1); } trail.setAttribute("d", d); p = keep; slider.value = Math.round(p * 100); draw(); tracing = false; };
    if (REDUCED) return finish();
    const t0 = performance.now(), dur = 2600;
    const step = (t) => { const u = Math.min(1, (t - t0) / dur); p = 0.02 + 0.96 * u; pts.push([X(p), Y(hx(p, p))]); trail.setAttribute("d", pts.map((xy, i) => (i ? "L" : "M") + xy[0].toFixed(1) + "," + xy[1].toFixed(1)).join("")); slider.value = Math.round(p * 100); draw(); if (u < 1) requestAnimationFrame(step); else finish(); };
    requestAnimationFrame(step);
  });
  draw();
}

// ---------- 7. a model puts a price on text (needs the model) ----------
function initPrice(root) {
  root.innerHTML = `<div class="cii-title">The cost of each letter under the page's model</div>
    <input type="text" class="cii-input" value="she said that she would come back in the morning" autocomplete="off" spellcheck="false" aria-label="Text to price">
    <div class="cii-controls"><span class="cii-note">Try</span>${pills([['data-t="she said that she would come back in the morning"', "come back in the morning"], ['data-t="my dear watson"', "my dear watson"], ['data-t="the quantum computer"', "quantum computer"], ['data-t="qwzx jvkp"', "keyboard mash"]])}</div>
    <div class="cii-scroll"><svg class="cii-chart" viewBox="0 0 720 200" role="img" aria-label="Bars above each letter show its cost in bits."></svg></div><div class="cii-readouts"></div>`;
  const inp = root.querySelector("input"), svg = root.querySelector("svg");
  function run() {
    const s = SYM_OF(inp.value).slice(0, 120), rs = surprisals(s); clear(svg);
    const colW = 24, top = 18, base = 160, bpx = 12, maxB = 11.5, W = Math.max(720, rs.length * colW + 40);
    svg.setAttribute("viewBox", `0 0 ${W} 200`); svg.style.minWidth = W > 720 ? `${Math.round(W * 0.82)}px` : "";
    for (const b of [0, 4, 8]) { S("line", { x1: 30, x2: W, y1: base - b * bpx, y2: base - b * bpx, class: "cii-grid" }, svg); T(svg, 24, base - b * bpx + 4, `${b}`, { class: "cii-axis", "text-anchor": "end" }); }
    T(svg, 24, top - 4, "bits", { class: "cii-axis", "text-anchor": "end" });
    rs.forEach((r, i) => {
      const x = 34 + i * colW, h = Math.min(r.b, maxB) * bpx, g = S("g", {}, svg);
      S("rect", { x: x + 2, y: base - h, width: colW - 4, height: Math.max(1, h), rx: 3, fill: "var(--cii-s2)", "fill-opacity": 0.3 + 0.7 * Math.min(1, r.b / 8) }, g);
      T(g, x + colW / 2, base + 23, showChar(r.c), { class: "cii-lbl-m", "text-anchor": "middle", style: "font-size:16px" });
      S("rect", { x, y: top, width: colW, height: base - top + 30, fill: "transparent" }, g);
      const ctx = Array.from(s.slice(Math.max(0, i - 5), i), (v) => ALPHA[v]).join("");
      g.addEventListener("pointermove", (e) => showTip(root, e, `“${showChar(r.c)}” after “${esc(ctx)}”<br>q = ${r.p < 0.001 ? r.p.toExponential(2) : r.p.toFixed(4)}, ${r.b.toFixed(2)} bits`));
      g.addEventListener("pointerleave", () => hideTip(root));
    });
    const tot = rs.reduce((a, r) => a + r.b, 0);
    root.querySelector(".cii-readouts").innerHTML = ro("total information", `${tot.toFixed(1)} bits`) + ro("per character", rs.length ? (tot / rs.length).toFixed(2) : "–") + ro("ASCII would use", `${8 * rs.length} bits`);
  }
  inp.addEventListener("input", run);
  root.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => { inp.value = b.dataset.t; run(); }));
  run();
}

// ---------- 8. arithmetic coding zoom (needs the model; exact intervals with BigInt) ----------
const PREC = 320n, ONE = 1n << PREC;
function intervalOf(s, upto) {
  let low = 0n, width = ONE, info = 0; const rows = [];
  for (let i = 0; i < upto; i++) {
    const cum = quantize(G.model.dist(s, i)), total = cum[NS], c = s[i], f = cum[c + 1] - cum[c];
    info += -L2(f / total); rows.push({ cum, total, c, p: f / total, info });
    low += (width * BigInt(cum[c])) / BigInt(total); width = (width * BigInt(f)) / BigInt(total);
  }
  return { rows, low, width, info };
}
function shortestPoint(low, width) { for (let k = 0; k <= Number(PREC); k++) { const sh = PREC - BigInt(k), m = (low + (1n << sh) - 1n) >> sh; if ((m << sh) < low + width) return { k, m, x: m << sh }; } return null; }
function decodePoint(x, n) {
  let low = 0n, width = ONE; const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const cum = quantize(G.model.dist(out, i)), total = BigInt(cum[NS]); let found = -1;
    for (let c = 0; c < NS; c++) { const lo = low + (width * BigInt(cum[c])) / total, w = (width * BigInt(cum[c + 1] - cum[c])) / total; if (x >= lo && x < lo + w) { low = lo; width = w; found = c; break; } }
    if (found < 0) return null; out[i] = found;
  }
  return out;
}
const bigDec = (v, digits) => "0." + ((v * 10n ** BigInt(digits)) >> PREC).toString().padStart(digits, "0");
function initZoom(root) {
  root.innerHTML = `<div class="cii-title">Zoom into a word, one letter per row</div>
    <input type="text" class="cii-input" value="sherlock holmes" autocomplete="off" spellcheck="false" maxlength="40" aria-label="Word to encode">
    <div class="cii-controls"><span class="cii-note">Try</span>${pills([['data-z="sherlock holmes"', "sherlock holmes"], ['data-z="holmes"', "holmes"], ['data-z="math"', "math"], ['data-z="mathematics"', "mathematics"], ['data-z="the queen"', "the queen"]])}</div>
    <div class="cii-controls"><span class="cii-note">Letters shown</span>${pills([["data-less", "◀ one less"]])}<span class="cii-mono" data-k></span>${pills([["data-more", "one more ▶"]])}</div>
    <div class="cii-scroll"><svg class="cii-chart" data-zoom-svg viewBox="0 0 800 200" role="img" aria-label="Each row divides the current interval by the model's next-letter probabilities. The slice of the chosen letter fills the next row."></svg></div>
    <div class="cii-readouts" data-sum></div>
    <div class="cii-sub">Why the number costs about log₂(1/p) bits</div>
    <p class="cii-explain">A binary fraction with k bits is a multiple of 2<sup>−k</sup>, so k-bit fractions sit 2<sup>−k</sup> apart. An interval of width w always contains one when 2<sup>−k</sup> ≤ w. So k = ⌈log₂(1/w)⌉, and w is the probability of the text. Sometimes a shorter fraction falls inside by chance. Over many texts these chances cancel.</p>
    <div class="cii-scroll"><svg class="cii-chart" data-land viewBox="0 0 760 96" role="img" aria-label="The target interval with marks for binary fractions of k bits and k minus 1 bits."></svg></div>`;
  const inp = root.querySelector("input"), svg = root.querySelector("[data-zoom-svg]"), land = root.querySelector("[data-land]"); let k = null;
  const X0 = 24, BW = 470, rowH = 28, gap = 18, top = 30;
  function render() {
    const s = SYM_OF(inp.value).slice(0, 16), n = s.length;
    if (k === null || k > n) k = n; if (n && k < 1) k = 1;
    root.querySelector("[data-k]").textContent = `${k} / ${n}`;
    clear(svg); clear(land);
    if (!n) { root.querySelector("[data-sum]").innerHTML = ""; return; }
    const R = intervalOf(s, k);
    svg.setAttribute("viewBox", `0 0 800 ${top + k * (rowH + gap) + 4}`);
    T(svg, X0, 14, "0", { class: "cii-axis", "text-anchor": "middle" }); T(svg, X0 + BW, 14, "1", { class: "cii-axis", "text-anchor": "middle" });
    T(svg, X0 + BW + 22, 14, "char  q      bits  total", { class: "cii-axis", style: "white-space:pre;font-family:var(--font-mono);font-size:15px" });
    R.rows.forEach((r, i) => {
      const y = top + i * (rowH + gap);
      for (let c = 0; c < NS; c++) {
        const x = X0 + (BW * r.cum[c]) / r.total, w = (BW * (r.cum[c + 1] - r.cum[c])) / r.total, chosen = c === r.c;
        S("rect", { x: x + (w > 3 ? 0.5 : 0), y, width: Math.max(0.4, w - (w > 3 ? 1 : 0)), height: rowH, fill: chosen ? "var(--cii-s1)" : "var(--bg)", stroke: chosen ? "none" : "var(--hairline)", "stroke-width": 0.6 }, svg);
        if (w >= 12) T(svg, x + w / 2, y + rowH / 2 + 5, showChar(ALPHA[c]), { class: "cii-lbl-m", "text-anchor": "middle", style: `font-size:${w > 20 ? 15 : 12}px;fill:${chosen ? "var(--cii-k1)" : "var(--muted)"}` });
      }
      const cx = X0 + (BW * r.cum[r.c]) / r.total, cw = (BW * (r.cum[r.c + 1] - r.cum[r.c])) / r.total;
      if (i < R.rows.length - 1) S("path", { d: `M${cx},${y + rowH} L${cx + cw},${y + rowH} L${X0 + BW},${y + rowH + gap} L${X0},${y + rowH + gap} Z`, fill: "var(--cii-s1)", "fill-opacity": 0.14 }, svg);
      T(svg, X0 + BW + 22, y + rowH / 2 + 5, `${showChar(ALPHA[r.c]).padEnd(6)}${r.p.toFixed(3).padEnd(6)}${(-L2(r.p)).toFixed(2).padStart(5)}  ${r.info.toFixed(1).padStart(5)}`, { class: "cii-lbl-m", style: "white-space:pre;font-size:15px" });
    });
    const sp = shortestPoint(R.low, R.width), need = Math.ceil(R.info - 1e-12), digits = Math.min(60, Math.ceil(R.info * 0.30103) + 4);
    const dec = decodePoint(sp.x, k), ok = dec && dec.every((v, i) => v === s[i]), word = Array.from(s.slice(0, k), (v) => ALPHA[v]).join("");
    root.querySelector("[data-sum]").innerHTML =
      ro(`interval for “${esc(word)}”`, `<span class="cii-small">[${bigDec(R.low, digits)}…,<br>&nbsp;${bigDec(R.low + R.width, digits)}…)</span>`) +
      ro("width = probability", `2<sup>−${R.info.toFixed(2)}</sup>`) +
      ro("bits that always suffice, ⌈information⌉", `${need}`) +
      ro(sp.k < need ? "shortest code (shorter by chance)" : "shortest code", `${sp.k} bits`) +
      ro("code", `<span class="cii-small">0.${sp.k ? sp.m.toString(2).padStart(sp.k, "0") : ""}</span>`) +
      ro("decode check", ok ? `gives “${esc(word)}”, correct` : "mismatch");
    const LW = 700, LX = 30, ly = 48;
    let ws = R.low - 3n * R.width; if (ws < 0n) ws = 0n; let ww = 8n * R.width; if (ws + ww > ONE) ww = ONE - ws;
    const pos = (v) => LX + (Number(((v - ws) * 100000n) / ww) / 100000) * LW;
    S("line", { x1: LX, x2: LX + LW, y1: ly, y2: ly, stroke: "var(--ink)", "stroke-width": 1 }, land);
    S("rect", { x: pos(R.low), y: ly - 14, width: Math.max(2, pos(R.low + R.width) - pos(R.low)), height: 28, fill: "var(--cii-s1)", "fill-opacity": 0.18, stroke: "var(--cii-s1)" }, land);
    T(land, (pos(R.low) + pos(R.low + R.width)) / 2, ly - 20, "final interval", { class: "cii-axis", "text-anchor": "middle" });
    function ticks(kb, col, h) { if (kb < 0) return; const step = 1n << (PREC - BigInt(kb)); let t = ((ws + step - 1n) / step) * step, cnt = 0; while (t <= ws + ww && cnt < 80) { const x = pos(t); S("line", { x1: x, x2: x, y1: ly - h, y2: ly + h, stroke: col, "stroke-width": 1.5 }, land); t += step; cnt++; } }
    ticks(sp.k - 1, "var(--muted)", 9); ticks(sp.k, "var(--cii-s1)", 6);
    S("circle", { cx: pos(sp.x), cy: ly, r: 5, fill: "var(--cii-s2)", class: "cii-dot" }, land);
    T(land, LX, ly + 36, `blue: every ${sp.k}-bit fraction. grey: every ${Math.max(0, sp.k - 1)}-bit fraction. Window: 8 × the interval width.`, { class: "cii-axis" });
  }
  inp.addEventListener("input", () => { k = null; render(); });
  root.querySelectorAll("[data-z]").forEach((b) => b.addEventListener("click", () => { inp.value = b.dataset.z; k = null; render(); }));
  root.querySelector("[data-less]").addEventListener("click", () => { if (k > 1) { k--; render(); } });
  root.querySelector("[data-more]").addEventListener("click", () => { k++; render(); });
  render();
}

// ---------- 9. real coder (needs the model) ----------
const GETTYSBURG = "Four score and seven years ago our fathers brought forth on this continent, a new nation, conceived in Liberty, and dedicated to the proposition that all men are created equal. Now we are engaged in a great civil war, testing whether that nation, or any nation so conceived and so dedicated, can long endure.";
function setMemorized(want) {
  const g = SYM_OF(GETTYSBURG);
  if (want && !G.memorized) { for (let i = 0; i < g.length; i++) G.model.update(g, i, 1); G.memorized = true; }
  if (!want && G.memorized) { for (let i = g.length - 1; i >= 0; i--) G.model.update(g, i, -1); G.memorized = false; }
}
function initCodec(root) {
  setMemorized(false); // a previous visit may have left it on
  const presets = {
    "Market paragraph (new text)": LANGS.English,
    "Gettysburg opening (new text)": GETTYSBURG,
    "Holmes passage (in the training books)": "To Sherlock Holmes she is always the woman. I have seldom heard him mention her under any other name. In his eyes she eclipses and predominates the whole of her sex.",
  };
  root.innerHTML = `<div class="cii-title">Compress, decompress, compare</div>
    <textarea class="cii-input" rows="5" aria-label="Text to compress"></textarea>
    <div class="cii-controls"><span class="cii-note">Text</span>${pills(Object.keys(presets).map((k) => [`data-cp="${esc(k)}"`, esc(k)]))}</div>
    <div class="cii-controls"><label class="cii-inline"><input type="checkbox" data-adapt> The model keeps learning while it reads</label><label class="cii-inline"><input type="checkbox" data-mem> The model has memorized the Gettysburg opening</label></div>
    <div class="cii-hbars" data-out></div><div class="cii-readouts" data-sum></div>`;
  const inp = root.querySelector("textarea"), out = root.querySelector("[data-out]"), sum = root.querySelector("[data-sum]"), adaptBox = root.querySelector("[data-adapt]");
  inp.value = presets["Market paragraph (new text)"];
  let timer = 0, seq = 0;
  root.querySelector("[data-mem]").addEventListener("change", (e) => { setMemorized(e.target.checked); run(); });
  async function run() {
    const my = ++seq, txt = normalize(inp.value).slice(0, 20000), s = toSyms(txt), n = s.length;
    if (!n) { out.innerHTML = ""; sum.innerHTML = ""; return; }
    const adapt = adaptBox.checked, t0 = performance.now();
    const enc = encode(s, G.model, adapt), dec = decode(enc.bits, n, G.model, adapt), ms = performance.now() - t0;
    const same = dec.length === n && dec.every((v, i) => v === s[i]);
    let gz = null; try { gz = await deflateLen(txt); } catch (e) { gz = null; }
    if (my !== seq) return;
    const huff = huffmanAvg(s), mb = enc.bits.length / n;
    out.innerHTML = `<div class="cii-note">bits per character, ${n} characters</div>` + hbars([
      { name: "ASCII", sub: "8 bits per character", v: 8, label: "8.00" },
      { name: "Uniform over 27 symbols", sub: "log₂ 27", v: L2(27), label: f2(L2(27)) },
      { name: "Huffman on this text", sub: "one codeword per letter", v: huff, label: f2(huff) },
      gz === null ? null : { name: "Deflate (gzip core)", sub: `${gz} bytes`, v: (8 * gz) / n, label: f2((8 * gz) / n) },
      { name: "Model + arithmetic coder", sub: `${enc.bits.length} bits, real bitstream`, v: mb, label: f2(mb), col: "var(--cii-s1)" },
    ].filter(Boolean), 8);
    const ones = enc.bits.reduce((a, b) => a + b, 0) / enc.bits.length;
    sum.innerHTML = ro("information under the model", `${enc.ideal.toFixed(1)} bits`) + ro("bits the coder used", `${enc.bits.length} (+${(enc.bits.length - enc.ideal).toFixed(1)})`) +
      ro("round trip", same ? `decoded ${n} characters, identical` : "mismatch") + ro("ones in the output", `${(ones * 100).toFixed(1)}%`) +
      `<div class="cii-ro cii-wide"><span class="k">first bits of the stream (encode + decode took ${ms.toFixed(0)} ms${adapt ? ", learning as it reads" : ""})</span><span class="cii-bits">${enc.bits.slice(0, 256).join("")}${enc.bits.length > 256 ? "…" : ""}</span></div>`;
  }
  inp.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 300); });
  adaptBox.addEventListener("change", run);
  root.querySelectorAll("[data-cp]").forEach((b) => b.addEventListener("click", () => { inp.value = presets[b.dataset.cp]; run(); }));
  run();
}

// ---------- 10. learning curves (precomputed; the button re-runs them) ----------
function initCurves(root) {
  root.innerHTML = `<div class="cii-title">Learning from zero while compressing <i>Alice in Wonderland</i></div><div class="cii-legend" data-leg></div>
    <div class="cii-scroll"><svg class="cii-chart" viewBox="0 0 720 320" role="img" aria-label="Bits per character over the book for three models that learn from zero. Order 1 learns fast and stays high. Order 5 starts slower and ends lowest."></svg></div>
    <div class="cii-readouts" data-ro></div><div class="cii-controls">${pills([["data-run", "Run it again in your browser"]])}<span class="cii-note" data-status></span></div>`;
  const svg = root.querySelector("svg"), W = 720, H = 320, m = { l: 56, r: 76, t: 14, b: 44 }, pw = W - m.l - m.r, ph = H - m.t - m.b, maxY = 5;
  const ORD = [1, 3, 5], COL = { 1: "var(--cii-s1)", 3: "var(--cii-s2)", 5: "var(--cii-s3)" };
  root.querySelector("[data-leg]").innerHTML = ORD.map((k) => `<span><i class="cii-sw" style="background:${COL[k]}"></i>order ${k} (${k} letter${k > 1 ? "s" : ""} of context)</span>`).join("");
  let data = CURVES;
  function draw() {
    clear(svg); const n = data.n, Wn = data.W, s5 = data.series[5], s3 = data.series[3], len = s5.length;
    const X = (i) => m.l + (((i + 0.5) * Wn) / n) * pw, Y = (b) => m.t + ph - (Math.min(b, maxY) / maxY) * ph;
    axisGrid(svg, m, W, ph, Y, [0, 1, 2, 3, 4, 5]);
    for (let c = 0; c <= n; c += 25000) T(svg, m.l + (c / n) * pw, H - m.b + 18, c ? `${c / 1000}k` : "0", { class: "cii-axis", "text-anchor": "middle" });
    T(svg, m.l + pw / 2, H - 6, "characters read", { class: "cii-axis", "text-anchor": "middle" });
    T(svg, 14, m.t + ph / 2, "bits per character", { class: "cii-axis", "text-anchor": "middle", transform: `rotate(-90 14 ${m.t + ph / 2})` });
    S("path", { d: `M${X(0)},${Y(0)} ` + s5.map((v, i) => `L${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" ") + ` L${X(len - 1)},${Y(0)} Z`, fill: COL[5], "fill-opacity": 0.13 }, svg);
    ORD.forEach((k) => { const sr = data.series[k]; S("path", { d: sr.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(""), class: "cii-line", stroke: COL[k] }, svg); T(svg, X(len - 1) + 8, Y(sr[len - 1]) + 4 + (k === 3 ? -7 : k === 5 ? 7 : 0), `order ${k}`, { class: "cii-lbl" }); });
    const cross = S("line", { class: "cii-guide", x1: -10, x2: -10, y1: m.t, y2: m.t + ph }, svg), hit = S("rect", { x: m.l, y: m.t, width: pw, height: ph, fill: "transparent" }, svg);
    hit.addEventListener("pointermove", (e) => {
      const pt = svgPt(svg, e), i = Math.max(0, Math.min(len - 1, Math.round((((pt.x - m.l) / pw) * n) / Wn - 0.5)));
      cross.setAttribute("x1", X(i)); cross.setAttribute("x2", X(i));
      showTip(root, e, `characters ${(i * Wn).toLocaleString()} to ${((i + 1) * Wn).toLocaleString()}<br>` + ORD.map((k) => `order ${k}: ${data.series[k][i].toFixed(2)} bits/char`).join("<br>"));
    });
    hit.addEventListener("pointerleave", () => { hideTip(root); cross.setAttribute("x1", -10); cross.setAttribute("x2", -10); });
    let c3 = 0, c5 = 0, tie = -1, run = -1;
    for (let i = 0; i < len; i++) { c3 += s3[i]; c5 += s5[i]; if (tie < 0 && c5 < c3) tie = i; }
    for (let i = len - 1; i >= 0 && s5[i] < s3[i]; i--) run = i;
    root.querySelector("[data-ro]").innerHTML = ORD.map((k) => ro(`order ${k}, whole book`, `${Math.round(data.totals[k] / 8).toLocaleString()} B`, COL[k])).join("") + ro("raw book in this alphabet", `${n.toLocaleString()} B`) +
      ro("order 5 against order 3", `wins every window after ${run >= 0 ? (run * Wn).toLocaleString() : "–"} characters, ahead in total after ${tie >= 0 ? ((tie + 1) * Wn).toLocaleString() : "–"}`);
  }
  const status = root.querySelector("[data-status]");
  root.querySelector("[data-run]").addEventListener("click", () => {
    status.textContent = "Loading…";
    ensureModel().then(() => {
      status.textContent = "Running…";
      setTimeout(() => {
        const t0 = performance.now(), s = toSyms(G.corpus.slice(0, CURVES.n)), Wn = CURVES.W, res = { n: s.length, W: Wn, series: {}, totals: {} };
        for (const k of ORD) { const md = new Model(k); let acc = 0, tot = 0; const pts = []; for (let i = 0; i < s.length; i++) { const b = -L2(probs(md, s, i)[s[i]]); acc += b; tot += b; md.update(s, i, 1); if ((i + 1) % Wn === 0) { pts.push(acc / Wn); acc = 0; } } res.series[k] = pts; res.totals[k] = tot; }
        const same = ORD.every((k) => Math.abs(res.totals[k] - CURVES.totals[k]) < 1e-6 * CURVES.totals[k]);
        data = res; draw();
        status.textContent = `Done in ${(performance.now() - t0).toFixed(0)} ms. ${same ? "Same totals as the stored run." : "Totals differ from the stored run."}`;
      }, 30);
    }, () => { status.textContent = "Could not load the model text."; });
  });
  draw();
}

// ---------- 12. enwik9 ladder ----------
function initLadder(root) {
  const R = [
    { name: "gzip -9", sub: "classic file compressor", size: 322630796 },
    { name: "zstd -22 --ultra", sub: "modern file compressor", size: 215744357 },
    { name: "nncp v3.2", sub: "transformer that learns as it compresses", size: 107261318 },
    { name: "fx2-cmix-T", sub: "Hutter Prize record, July 2026", size: 100424672, col: "var(--cii-s2)" },
    { name: "cmix-neif 2.0", sub: "#2 on Mahoney's benchmark", size: 89346392, col: "var(--cii-s1)" },
  ];
  root.innerHTML = `<div class="cii-title">Bits per character on enwik9, decompressor included</div><div class="cii-hbars">${hbars(R.map((r) => ({ name: r.name, sub: r.sub, v: (8 * r.size) / 1e9, label: ((8 * r.size) / 1e9).toFixed(3), col: r.col || "" })), 2.7)}</div>`;
}

// ---------- 13. does a trained start pay for itself? ----------
// Decimal kB from the final table of tufalabs.ai/research/tufazip (enwik9). Each prior is a bridge
// from the random start: the blue lane is the text it saves, the orange lane the weights it adds.
// The orange lane ends at the prior's total, so crossing the dashed line means a bigger file.
function initPrior(root) {
  const BASE = { text: 105924, w: 55 }, base = BASE.text + BASE.w;
  const R = [
    { name: "6-layer trained model", text: 99173, w: 10945 },
    { name: "2-layer trained model", text: 100958, w: 4430 },
  ];
  const lo = 98000, hi = 111000, X = (v) => (((v - lo) / (hi - lo)) * 100).toFixed(3);
  const mb = (k) => (k / 1000).toFixed(2);
  const lane = (key, a, b, col, tip) => `<span class="k"><i class="cii-sw" style="background:${col}"></i>${key}</span><div class="lane"><div class="seg" style="left:${X(a)}%;width:${(X(b) - X(a)).toFixed(3)}%;background:${col}" data-tip="${esc(tip)}"></div><div class="ref" style="left:${X(base)}%"></div></div>`;
  const rows = R.map((r) => {
    const saved = BASE.text - r.text, added = r.w - BASE.w, start = base - saved, tot = r.text + r.w, net = tot - base;
    return `<div class="head"><span>${r.name}</span><span class="v">${mb(tot)} MB, ${mb(Math.abs(net))} MB ${net > 0 ? "worse" : "better"}</span></div>` +
      lane(`text −${mb(saved)}`, start, base, "var(--cii-s1)", `${r.name}<br>text: ${mb(r.text)} MB, ${mb(saved)} MB less than the random start`) +
      lane(`weights +${mb(added)}`, start, start + added, "var(--cii-s2)", `${r.name}<br>weights + decoder: ${mb(r.w)} MB (random start: ${mb(BASE.w)} MB)`);
  }).join("");
  const table = [["random weights", BASE.text, BASE.w], ...R.map((r) => [r.name, r.text, r.w])].map(([n, t, w]) => `<tr><td>${n}</td><td>${mb(t)}</td><td>${mb(w)}</td><td>${mb(t + w)}</td></tr>`).join("");
  root.innerHTML = `<div class="cii-title">Starting from trained weights, on 1 GB of Wikipedia</div>
    <div class="cii-legend"><span><i style="background:var(--cii-s1)"></i>text bits the trained start saves</span><span><i style="background:var(--cii-s2)"></i>weight bits it adds</span></div>
    <div class="cii-br" role="img" aria-label="The 6-layer start saves 6.75 MB of text but adds 10.89 MB of weights: 4.14 MB worse than a random start. The 2-layer start saves 4.97 MB and adds 4.38 MB: 0.59 MB better.">
      <span></span><div class="reflbl"><span style="left:${X(base)}%">random start, ${mb(base)} MB</span></div>${rows}
      <span></span><div class="axis">${[100000, 105000, 110000].map((v, i) => `<span style="left:${X(v)}%">${v / 1000}${i ? "" : " MB"}</span>`).join("")}</div>
    </div>
    <details class="cii-table"><summary>the numbers</summary><table><thead><tr><th>start from</th><th>text</th><th>weights + decoder</th><th>total (MB)</th></tr></thead><tbody>${table}</tbody></table></details>`;
  root.querySelectorAll("[data-tip]").forEach((el) => {
    el.addEventListener("pointermove", (e) => showTip(root, e, el.dataset.tip));
    el.addEventListener("pointerleave", () => hideTip(root));
  });
}

// ---------- 14. the three jobs of a compressor ----------
function initJobs(root) {
  const R = [
    ["gzip", "repeats become pointers to the first copy", "symbol counts", "Huffman"],
    ["PPM", "none", "counts of what came after each context", "arithmetic"],
    ["cmix", "word dictionary", "many small models (counts like the 5-letter model in section 3, word models, LSTMs), a small net mixes them", "arithmetic"],
    ["NNCP, TufaZip", "tokenizer", `one <a href="/blog/how-chatgpt-works#the-transformer">transformer</a>`, "arithmetic"],
  ];
  const J = ["transform", "predict", "code"], arrow = `<span class="a" aria-hidden="true">→</span>`;
  root.innerHTML = `<div class="cii-jobs"><span class="h0"></span>${J.map((j, i) => `${i ? arrow : ""}<span class="h${i === 1 ? " p" : ""}">${j}</span>`).join("")}${R.map(([n, ...cells]) => `<span class="n">${n}</span>${cells.map((c, i) => `${i ? arrow : ""}<div class="c${i === 1 ? " p" : ""}"><span class="k">${J[i]}</span><span>${c}</span></div>`).join("")}`).join("")}</div>`;
}

// ---------- boot ----------
function safe(fn, el) { try { fn(el); } catch (e) { console.error("cii", fn.name, e); } }
const STATIC = { "cii-huffman": initHuffman, "cii-shannon": initShannon, "cii-two": initTwo, "cii-curve": initCurves, "cii-ladder": initLadder, "cii-prior": initPrior, "cii-jobs": initJobs };
const NEEDS_MODEL = { "cii-price": initPrice, "cii-zoom": initZoom, "cii-codec": initCodec };
for (const id in STATIC) { const el = byId(id); if (el) safe(STATIC[id], el); }
const pending = Object.keys(NEEDS_MODEL).map(byId).filter(Boolean);
pending.forEach((el) => { el.innerHTML = `<p class="cii-note">The model loads when you scroll here: 670 KB of book text, trained in your browser.</p>`; });
function startModel() {
  pending.forEach((el) => { el.innerHTML = `<p class="cii-note">Training the model on two books…</p>`; });
  ensureModel().then(() => { pending.forEach((el) => safe(NEEDS_MODEL[el.id], el)); }, () => { pending.forEach((el) => { el.innerHTML = `<p class="cii-note">Could not load the model text. Reload the page to try again.</p>`; }); });
}
// A scroll-position check, not IntersectionObserver: with the site's scroll-behavior: smooth, a
// fast glide can skip past a widget between frames. "Near or above the viewport" still catches it.
const near = (el) => el.getBoundingClientRect().top < innerHeight + 800;
if (pending.length) {
  if (G.model) startModel();
  else {
    // Backstop timer: a jump (contents rail, scripted scroll) can fire too few scroll events to land in range.
    let timer = 0;
    const stop = () => { removeEventListener("scroll", check); clearInterval(timer); };
    const check = () => {
      if (!pending.some((el) => el.isConnected)) { stop(); return; }
      if (pending.some((el) => el.isConnected && near(el))) { stop(); startModel(); }
    };
    addEventListener("scroll", check, { passive: true }); timer = setInterval(check, 1000); check();
  }
}

})();
