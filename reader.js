/* ---------- Photo reader. Everything here runs on the phone. ---------- */
var Reader = (function () {
  var worker = null;
  function mk(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  async function load(file) {
    var url = URL.createObjectURL(file);
    try {
      var img = new Image();
      await new Promise(function (ok, no) { img.onload = ok; img.onerror = function () { no(new Error('This picture could not be opened. Take it again, or choose a JPG or PNG.')); }; img.src = url; });
      var s = Math.min(1, (window.READER_MAX || 2600) / Math.max(img.naturalWidth, img.naturalHeight));
      var c = mk(Math.round(img.naturalWidth * s), Math.round(img.naturalHeight * s));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.original = img.naturalWidth + ' x ' + img.naturalHeight;
      return c;
    } finally { URL.revokeObjectURL(url); }
  }

  /* Find the paper: the largest bright shape in a small copy, then its four corners. */
  function findPaper(src) {
    var s = 480 / Math.max(src.width, src.height), w = Math.round(src.width * s), h = Math.round(src.height * s), c = mk(w, h), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(src, 0, 0, w, h);
    var d = x.getImageData(0, 0, w, h).data, n = w * h, g = new Uint8Array(n), hist = new Array(256).fill(0), i;
    for (i = 0; i < n; i++) { var r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2]; g[i] = Math.min(r, gg, b) * 0.6 + 0.4 * (r * .3 + gg * .59 + b * .11); hist[g[i]]++; }
    var sum = 0; for (i = 0; i < 256; i++) sum += i * hist[i];
    var sb = 0, wb = 0, best = 0, t = 127;
    for (i = 0; i < 256; i++) { wb += hist[i]; if (!wb || wb === n) continue; sb += i * hist[i]; var mb = sb / wb, mf = (sum - sb) / (n - wb), v = wb * (n - wb) * (mb - mf) * (mb - mf); if (v > best) { best = v; t = i; } }
    var bestQ = null;
    [t, t * .7, t * .5].forEach(function (th) {
      var q = blob(g, w, h, th); if (!q) return; var solid = q.cnt / q.area;
      if (q.area < n * 0.12 || q.area > n * .97 || solid < .55 || solid > 1.35) return;
      var P = q.pts, worst = 0;
      for (var k = 0; k < 4; k++) { var A = P[(k + 3) % 4], B = P[k], C = P[(k + 1) % 4], ax = A[0] - B[0], ay = A[1] - B[1], cx = C[0] - B[0], cy = C[1] - B[1]; worst = Math.max(worst, Math.abs((ax * cx + ay * cy) / (Math.hypot(ax, ay) * Math.hypot(cx, cy) || 1))); }
      q.pen = Math.abs(1 - solid) + worst * 1.5 - .4 * q.area / n; if (!bestQ || q.pen < bestQ.pen) bestQ = q;
    });
    if (!bestQ) return null;
    return { pts: bestQ.pts.map(function (p) { return [p[0] / s, p[1] / s]; }), share: bestQ.area / n };
  }
  function blob(g, w, h, t) {
    var n = w * h, i, lab = new Int32Array(n), id = 0, top = null, st = new Int32Array(n);
    for (i = 0; i < n; i++) {
      if (lab[i] || g[i] <= t) continue;
      id++; var sp = 0, cnt = 0, q = { a: 1e9, b: -1e9, c: 1e9, d: -1e9 }; st[sp++] = i; lab[i] = id;
      while (sp) {
        var p = st[--sp], px = p % w, py = (p / w) | 0; cnt++;
        if (px + py < q.a) { q.a = px + py; q.tl = [px, py]; } if (px + py > q.b) { q.b = px + py; q.br = [px, py]; }
        if (px - py < q.c) { q.c = px - py; q.bl = [px, py]; } if (px - py > q.d) { q.d = px - py; q.tr = [px, py]; }
        if (px > 0 && !lab[p - 1] && g[p - 1] > t) { lab[p - 1] = id; st[sp++] = p - 1; }
        if (px < w - 1 && !lab[p + 1] && g[p + 1] > t) { lab[p + 1] = id; st[sp++] = p + 1; }
        if (py > 0 && !lab[p - w] && g[p - w] > t) { lab[p - w] = id; st[sp++] = p - w; }
        if (py < h - 1 && !lab[p + w] && g[p + w] > t) { lab[p + w] = id; st[sp++] = p + w; }
      }
      if (!top || cnt > top.cnt) { q.cnt = cnt; top = q; }
    }
    if (!top) return null;
    var P = [top.tl, top.tr, top.br, top.bl], area = 0;
    for (i = 0; i < 4; i++) { var u = P[i], k = P[(i + 1) % 4]; area += u[0] * k[1] - k[0] * u[1]; }
    area = Math.abs(area) / 2;
    return { pts: P, area: area, cnt: top.cnt };
  }

  function warp(src, P) {
    var L = function (a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    var W = Math.max(L(P[0], P[1]), L(P[3], P[2])), H = Math.max(L(P[0], P[3]), L(P[1], P[2])), k = Math.min(2, 2400 / Math.max(W, H)); W = Math.round(W * k); H = Math.round(H * k);
    /* homography from the output rectangle to the four corners */
    var x0 = P[0][0], y0 = P[0][1], x1 = P[1][0], y1 = P[1][1], x2 = P[2][0], y2 = P[2][1], x3 = P[3][0], y3 = P[3][1];
    var dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, den = dx1 * dy2 - dx2 * dy1;
    var g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den, a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
    var sd = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, src.width, src.height).data, sw = src.width, sh = src.height, out = mk(W, H), oc = out.getContext('2d'), im = oc.createImageData(W, H), od = im.data;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var u = x / W, v = y / H, z = g * u + h * v + 1, fx = Math.max(0, Math.min(sw - 2, (a * u + b * v + x0) / z)), fy = Math.max(0, Math.min(sh - 2, (d * u + e * v + y0) / z)), ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, o = (y * W + x) * 4, p = (iy * sw + ix) * 4;
      for (var q = 0; q < 3; q++) od[o + q] = (sd[p + q] * (1 - tx) + sd[p + 4 + q] * tx) * (1 - ty) + (sd[p + sw * 4 + q] * (1 - tx) + sd[p + sw * 4 + 4 + q] * tx) * ty;
      od[o + 3] = 255;
    }
    oc.putImageData(im, 0, 0); return out;
  }


  /* Undoes mild blur: boosts what differs from a softened copy. */
  function crisp(c, sg, amt) {
    var w = c.width, h = c.height, x = c.getContext('2d', { willReadFrequently: true }), im = x.getImageData(0, 0, w, h), d = im.data, n = w * h, g = new Float32Array(n), t = new Float32Array(n), b = new Float32Array(n), i, r = Math.ceil(sg * 2.5), k = [], s = 0; for (i = -r; i <= r; i++) { var q = Math.exp(-i * i / (2 * sg * sg)); k.push(q); s += q; } k = k.map(function (v) { return v / s; });
    for (i = 0; i < n; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
    for (var Y = 0; Y < h; Y++) for (var X = 0; X < w; X++) { var a = 0; for (i = -r; i <= r; i++) a += k[i + r] * g[Y * w + Math.min(w - 1, Math.max(0, X + i))]; t[Y * w + X] = a; }
    for (Y = 0; Y < h; Y++) for (X = 0; X < w; X++) { a = 0; for (i = -r; i <= r; i++) a += k[i + r] * t[Math.min(h - 1, Math.max(0, Y + i)) * w + X]; b[Y * w + X] = a; }
    var o = mk(w, h), ox = o.getContext('2d'), oi = ox.createImageData(w, h), od = oi.data; for (i = 0; i < n; i++) { var v = Math.max(0, Math.min(255, g[i] + amt * (g[i] - b[i]))); od[i * 4] = od[i * 4 + 1] = od[i * 4 + 2] = v; od[i * 4 + 3] = 255; } ox.putImageData(oi, 0, 0); return o;
  }

  function turn(c, deg) {
    var side = deg % 180 !== 0, o = mk(side ? c.height : c.width, side ? c.width : c.height), x = o.getContext('2d');
    x.translate(o.width / 2, o.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2); return o;
  }

  /* Gray copy. even=true also removes shadows by dividing by the nearby paper brightness. */
  function gray(c, even) {
    var w = c.width, h = c.height, x = c.getContext('2d', { willReadFrequently: true }), d = x.getImageData(0, 0, w, h).data, o = mk(w, h), ox = o.getContext('2d'), im = ox.createImageData(w, h), od = im.data, i, X, Y;
    var B = Math.max(16, Math.round(w / 60)), bw = Math.ceil(w / B), bh = Math.ceil(h / B), m = new Float32Array(bw * bh);
    if (even) {
      for (Y = 0; Y < bh; Y++) for (X = 0; X < bw; X++) {
        var hs = new Uint16Array(64), n = 0; for (var yy = Y * B; yy < Math.min(h, (Y + 1) * B); yy += 2) for (var xx = X * B; xx < Math.min(w, (X + 1) * B); xx += 2) { i = (yy * w + xx) * 4; hs[(d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) >> 2]++; n++; }
        var acc = 0, k = 63; while (k > 0 && (acc += hs[k]) < n * 0.25) k--; m[Y * bw + X] = k * 4 + 2;
      }
      var m2 = m.slice(); for (Y = 0; Y < bh; Y++) for (X = 0; X < bw; X++) { var mx = 0; for (var a = -2; a <= 2; a++) for (var b = -2; b <= 2; b++) { var p = Math.min(bh - 1, Math.max(0, Y + a)) * bw + Math.min(bw - 1, Math.max(0, X + b)); mx = Math.max(mx, m2[p]); } m[Y * bw + X] = Math.max(40, mx); }
    }
    for (Y = 0; Y < h; Y++) for (X = 0; X < w; X++) {
      i = (Y * w + X) * 4; var v = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
      if (even) { var gx = Math.max(0, Math.min(bw - 1.001, X / B - .5)), gy = Math.max(0, Math.min(bh - 1.001, Y / B - .5)), jx = gx | 0, jy = gy | 0, ux = gx - jx, uy = gy - jy, q = jy * bw + jx, r = Math.min(bw - 1, jx + 1) - jx, s = (Math.min(bh - 1, jy + 1) - jy) * bw; var bgv = (m[q] * (1 - ux) + m[q + r] * ux) * (1 - uy) + (m[q + s] * (1 - ux) + m[q + s + r] * ux) * uy; v = Math.min(255, v / bgv * 250); }
      od[i] = od[i + 1] = od[i + 2] = v; od[i + 3] = 255;
    }
    ox.putImageData(im, 0, 0); return o;
  }

  /* Table part of the stub with its grid lines erased. */
  function table(c, at) {
    var y0 = Math.round(c.height * (at || .6)), h = c.height - y0, w = c.width, t = mk(w, h), i, j, k; t.getContext('2d').drawImage(c, 0, -y0);
    var g = gray(t, true), x = g.getContext('2d', { willReadFrequently: true }), im = x.getImageData(0, 0, w, h), d = im.data, kill = new Uint8Array(w * h), V = Math.round(w / 48), Hh = Math.round(w / 26);
    var dark = function (p) { return d[p * 4] < 165; };
    for (i = 0; i < w; i++) for (j = 0; j < h; j++) { k = j; while (k < h && dark(k * w + i)) k++; if (k - j > V) for (var a = j; a < k; a++) kill[a * w + i] = 1; if (k > j) j = k; }
    for (j = 0; j < h; j++) for (i = 0; i < w; i++) { k = i; while (k < w && dark(j * w + k)) k++; if (k - i > Hh) for (var b = i; b < k; b++) kill[j * w + b] = 1; if (k > i) i = k; }
    for (i = 0; i < w * h; i++) if (kill[i]) for (var q = -2; q <= 2; q++) { var p = i + q; if (p >= 0 && p < w * h) d[p * 4] = d[p * 4 + 1] = d[p * 4 + 2] = 255; }
    x.putImageData(im, 0, 0); g.topAt = y0 / c.height; g.portion = h / c.height; return g;
  }

  var HEAD = [[0, /^Charged/i], [1, /^Allowed/i], [3, /^Paid/i], [4, /^Covered/i], [5, /^Deduct/i], [6, /^Copay/i], [7, /^Coins/i]];
  function monies(passes) { var L = []; passes.forEach(function (p) { p.words.forEach(function (w) { var m = w.t.match(/^[\$S§]?(\d{1,4})[.,](\d{2})[|\]]?$/); if (m && w.y > .3) L.push({ v: +(m[1] + '.' + m[2]), x: w.x, y: w.y }); }); }); return L.sort(function (a, b) { return a.x - b.x; }); }
  /* Top of the amounts table, from its headings or the service date beside it. */
  function tableTop(passes) { var y = []; passes.forEach(function (p) { p.words.forEach(function (w) { if (w.y > .3 && (/^\W*(Charged|Allowed|Deductible|Copay|Coinsurance|Remarks|RESPONSIBILITY)/i.test(w.t) || (w.x < .25 && /\d\/\d\d\/20\d\d/.test(w.t)))) y.push(w.y); }); }); if (!y.length) return .6; y.sort(function (a, b) { return a - b; }); return Math.max(.3, Math.min(.65, y[y.length >> 2] - .1)); }
  /* Works out where the 8 amount columns are from the amounts and headings themselves, so the paper's edges don't matter. */
  function layout(passes) {
    var M = monies(passes), cl = [], an = []; if (!M.length) return null; M.forEach(function (m) { var k = cl[cl.length - 1]; if (k && m.x - k.x < .03) { k.i.push(m); k.x = k.i.reduce(function (s, q) { return s + q.x; }, 0) / k.i.length; } else cl.push({ x: m.x, i: [m] }); });
    var ys = M.map(function (m) { return m.y; }).sort(function (a, b) { return a - b; }), my = ys[ys.length >> 1]; passes.forEach(function (p) { p.words.forEach(function (w) { if (w.y > my || w.y < my - .3) return; HEAD.forEach(function (h) { if (h[1].test(w.t.replace(/^\W+/, ''))) an.push({ x: w.x, k: h[0] }); }); }); });
    if (cl.length + an.length < 3) return null; cl.forEach(function (c) { c.v = vote(c.i.map(function (q) { return q.v.toFixed(2); })); }); var P = cl.map(function (c) { return { x: c.x, k: -1 }; }).concat(an), best = null;
    var test = function (a, b) {
      if (!(a > .6 && a < 1.25) || Math.abs(b) > .3) return; var X = CX.map(function (x) { return a * x + b; }), sc = 0, val = []; if (X[7] > 1.02 || X[0] < .05) return;
      cl.forEach(function (c) { var h = -1; X.forEach(function (x, i) { if (Math.abs(x - c.x) < .024 * a) h = i; }); if (h >= 0) { sc += Math.min(2, .5 + c.i.length * .5); val[h] = Math.round(+c.v.v * 100); } else sc -= .6; });
      an.forEach(function (n) { if (Math.abs(X[n.k] - n.x) < .03) sc += 1.2; else sc -= .4; });
      if (val[0] !== undefined && val[3] !== undefined) { var z = function (i) { return val[i] || 0; }; if (val[0] === z(3) + z(2) + z(4) + z(5) + z(6) + z(7) && (val[4] || val[5] || val[7] || val[6])) sc += 5; if (val[1] !== undefined && val[4] !== undefined && val[0] - val[4] === val[1]) sc += 3; }
      sc -= Math.abs(a - 1) * 2 + Math.abs(b) * 2; if (!best || sc > best.sc) best = { sc: sc, X: X, a: a };
    };
    test(1, 0); for (var i = 0; i < P.length; i++) for (var j = 0; j < P.length; j++) { if (P[j].x - P[i].x < .07) continue; for (var m = 0; m < 7; m++) { if (P[i].k >= 0 && P[i].k !== m) continue; for (var n = m + 1; n < 8; n++) { if (P[j].k >= 0 && P[j].k !== n) continue; var a = (P[j].x - P[i].x) / (CX[n] - CX[m]); test(a, P[i].x - a * CX[m]); } } }
    return best;
  }

  /* Read single table cells again, one at a time, where a column is still missing or uncertain. */
  async function cells(page, passes) {
    var extra = [], lay = layout(passes); if (!lay) return null; var CX = lay.X, m = []; passes.forEach(function (p) { p.words.forEach(function (w) { if (/^[\$S§]?\d{1,4}[.,]\d{2}/.test(w.t) && w.y > .3 && CX.some(function (c) { return Math.abs(c - w.x) < .03; })) m.push(w); }); });
    if (!m.length) return null; m.sort(function (a, b) { return a.y - b.y; });
    var rows = []; m.forEach(function (w) { var r = rows[rows.length - 1]; if (r && w.y - r.y < .03) { r.n++; r.y += (w.y - r.y) / r.n; } else rows.push({ y: w.y, n: 1 }); });
    rows = rows.sort(function (a, b) { return b.n - a.n; }).slice(0, 2);
    for (var i = 0; i < CX.length; i++) {
      var got = m.filter(function (w) { return Math.abs(w.x - CX[i]) < .034; }).map(function (w) { return w.t.replace(/[^\d]/g, ''); }), v = vote(got); if (v && v.n >= 2 && v.n === v.of) continue;
      for (var k = 0; k < rows.length; k++) {
        var cw = Math.round(page.width * .064 * lay.a), ch = Math.round(page.width * .024), c = mk(cw * 2 + 40, ch * 2 + 40), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        x.filter = 'blur(1.4px)'; x.drawImage(page, page.width * CX[i] - cw / 2, page.height * rows[k].y - ch / 2, cw, ch, 20, 20, cw * 2, ch * 2); x.filter = 'none';
        stretch(c); await worker.setParameters({ tessedit_char_whitelist: '$0123456789.' }); var r = await ocr(c, 7); await worker.setParameters({ tessedit_char_whitelist: '' });
        var t = (r.text.match(/\d{1,4}\.\d{2}(?!\d)/) || [])[0]; if (t) extra.push({ t: '$' + t, x: CX[i], y: rows[k].y, c: 50 });
      }
    }
    return extra.length ? { text: '', words: extra } : null;
  }
  function stretch(c) {
    var x = c.getContext('2d', { willReadFrequently: true }), im = x.getImageData(0, 0, c.width, c.height), d = im.data, v = [], i, L = 20 * c.width; for (i = 0; i < d.length; i += 4) { d[i] = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; }
    for (var Y = 24; Y < c.height - 24; Y += 2) for (var X = 24; X < c.width - 24; X += 2) v.push(d[(Y * c.width + X) * 4]); v.sort(function (a, b) { return a - b; });
    var lo = v[Math.floor(v.length * .02)], hi = v[Math.floor(v.length * .6)]; for (i = 0; i < d.length; i += 4) { var q = Math.max(0, Math.min(255, (d[i] - lo) / Math.max(20, hi - lo) * 255)); d[i] = d[i + 1] = d[i + 2] = q; } x.putImageData(im, 0, 0);
  }

  async function start(onProgress) {
    if (worker) return worker;
    if (typeof Tesseract === 'undefined') throw new Error('The text reader did not load. Check the internet connection and reload the page.');
    worker = await Tesseract.createWorker('eng', 1, Object.assign({ logger: function (m) { if (onProgress) onProgress(m); } }, window.READER_PATHS || {}));
    return worker;
  }
  async function ocr(c, mode) {
    await worker.setParameters({ tessedit_pageseg_mode: String(mode) });
    var r = await worker.recognize(c, {}, { text: true, blocks: true }), words = [];
    (r.data.blocks || []).forEach(function (b) { b.paragraphs.forEach(function (p) { p.lines.forEach(function (l) { l.words.forEach(function (w) { if (w.bbox.y1 - w.bbox.y0 > 3) words.push({ t: w.text, x: (w.bbox.x0 + w.bbox.x1) / 2 / c.width, y: (c.topAt || 0) + (w.bbox.y0 + w.bbox.y1) / 2 / c.height * (c.portion || 1), c: w.confidence }); }); }); }); });
    return { text: r.data.text, words: words };
  }

  var KEYS = { stub: /Explanation|Benefits|Medical|Claim|Provider|Deductible|Charged|Covered|Excellus|Remarks/gi, check: /JPMorgan|Chase|Rochester|DOLLARS|AMOUNT|ORDER|Authorized|Signature|Hundred|invalid|Excellus|nonprofit/gi };
  function score(text, kind) { var s = {}; (text.match(KEYS[kind]) || []).forEach(function (k) { s[k.toLowerCase()] = 1; }); return Object.keys(s).length; }
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  function dates(t) { var o = [], m, re = /(?<![\d.,$])(\d{1,2})(?:\s?[\/\-–]\s?|\s)(\d{1,2})(?:\s?[\/\-–]\s?|\s)(20\d{2})(?!\d)/g; t = t.replace(/(\d{2})[\/1Il|](\d{2})[\/1Il|](20\d{2})(?!\d)/g, '$1/$2/$3'); while ((m = re.exec(t))) if (+m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= 31) o.push(pad(+m[1]) + '/' + pad(+m[2]) + '/' + m[3]); return o; }
  function vote(a) { var c = {}, b = null; a.filter(Boolean).forEach(function (v) { c[v] = (c[v] || 0) + 1; if (!b || c[v] > c[b]) b = v; }); return b ? { v: b, n: c[b], of: a.filter(Boolean).length } : null; }
  var CX = [.27, .363, .449, .532, .617, .695, .772, .853];
  var COLS = ['charged', 'allowed', 'other', 'paid', 'notCovered', 'deductible', 'copay', 'coinsurance'];

  function parseStub(passes, lists) {
    var f = {}, all = passes.map(function (p) { return p.text; }), claims = [], svc = [], names = [], provs = [], money = [];
    all.forEach(function (t) {
      (t.match(/(?:\b[HD]|[E£€F])\s?\d[\d ]{9,13}\d/g) || []).forEach(function (m) { var dg = m.slice(1).replace(/\s/g, ''); if (dg.length >= 10 && dg.length <= 12) claims.push((/[HD]/.test(m[0]) ? m[0] : 'E') + dg); });
      svc = svc.concat(dates(t));
      var m = t.match(/Activity\s+for\s+([A-Za-z'’.\- ]{3,40})/i); if (m) names.push(m[1].replace(/\s+/g, ' ').trim());
      m = t.match(/Provider[\s:|]+([A-Z][A-Za-z'’\-]+,\s*[A-Z][A-Za-z'’\-]+(?:\s+[A-Z]\.?(?![a-z]))?)/); if (m) provs.push(m[1].replace(/\s+/g, ' '));
    });
    passes.forEach(function (p) { p.words.forEach(function (w) { var m = w.t.match(/^[\$S§]?(\d{1,4})[.,](\d{2})[|\]]?$/); if (m && w.y > .3) money.push({ v: +(m[1] + '.' + m[2]), x: w.x, y: w.y }); }); });
    money.sort(function (a, b) { return a.x - b.x; });
    var cl = []; money.forEach(function (m) { var k = cl[cl.length - 1]; if (k && m.x - k.x < .035) { k.i.push(m); k.x = k.i.reduce(function (s, q) { return s + q.x; }, 0) / k.i.length; } else cl.push({ x: m.x, i: [m] }); });
    var lay = layout(passes), LX = lay ? lay.X : CX, pick = COLS.map(function (n, i) { return money.filter(function (m) { return Math.abs(m.x - LX[i]) < .032; }); }), fits = pick.filter(function (p) { return p.length; }).length;
    f.seen = pick.map(function (p) { var o = {}; p.forEach(function (q) { var k = Math.round(q.v * 100); o[k] = (o[k] || 0) + 1; }); return o; });
    if (fits >= 6 && pick[0].length && pick[3].length) COLS.forEach(function (n, i) { var r = vote(pick[i].map(function (q) { return q.v.toFixed(2); })); f[n] = r ? { v: r.v, sure: r.n >= 2 && r.n === r.of } : { v: '', sure: false }; });
    else if (cl.length === 8) COLS.forEach(function (n, i) { var r = vote(cl[i].i.map(function (q) { return q.v.toFixed(2); })); f[n] = { v: r.v, sure: r.n >= 2 && r.n === r.of }; });
    else all.forEach(function (t) { if (f.charged) return; t.split('\n').forEach(function (l) { var a = (l.match(/\d{1,4}[.,]\d{2}(?!\d)/g) || []); if (!f.charged && a.length === 8) COLS.forEach(function (n, i) { f[n] = { v: a[i].replace(',', '.'), sure: false }; }); }); });
    var r = vote(claims); if (r) f.claim = { v: r.v, sure: r.v.length === 12 && r.n === r.of && r.n > 1 };
    r = vote(svc); if (r) f.service = { v: r.v, sure: r.n >= 2 && r.n === r.of };
    r = vote(names); if (r) f.client = { v: r.v, sure: r.n === r.of && r.n > 1 };
    var kc = lists && lists.clients ? passes.map(function (p) { return known(p.text, lists.clients); }).filter(Boolean) : []; if (kc.length) { r = vote(kc); f.client = { v: r.v, sure: r.n === r.of }; } else if (f.client) f.client.sure = false;
    r = vote(provs); if (r) f.provider = { v: r.v, sure: r.n === r.of && r.n > 1 };
    if (f.charged) { var n = function (k) { return Math.round(+f[k].v * 100); }; f.balanced = n('charged') === n('paid') + n('other') + n('notCovered') + n('deductible') + n('copay') + n('coinsurance'); if (n('paid') <= 0 && n('allowed') > 0 && n('charged') === n('allowed')) f.balanced = false; if (f.balanced) { COLS.forEach(function (k) { f[k].sure = true; }); if (n('allowed') !== n('charged') - n('notCovered')) f.allowed = { v: ((n('charged') - n('notCovered')) / 100).toFixed(2), sure: false, made: true }; } else ['charged', 'paid', 'notCovered', 'deductible', 'copay', 'coinsurance', 'other'].forEach(function (k) { f[k].sure = false; }); }
    return f;
  }
  var ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'x x twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
  function wordsAmount(t) {
    var m = t.replace(/\s+/g, ' ').match(/((?:[A-Za-z]+[ \-]){1,9})(?:And )?(\d{2})\s?\/\s?100/i); if (!m) return null;
    var tot = 0, cur = 0, hit = false; m[1].toLowerCase().split(/[ \-]+/).forEach(function (w) { var i = ONES.indexOf(w), j = TENS.indexOf(w); if (i >= 0) { cur += i; hit = true; } else if (j > 1) { cur += j * 10; hit = true; } else if (w === 'hundred') { cur = (cur || 1) * 100; hit = true; } else if (w === 'thousand') { tot += cur * 1000; cur = 0; } });
    return hit ? (tot + cur) + '.' + m[2] : null;
  }
  function upper(c) { var h = Math.round(c.height * .45), k = 1.35, o = mk(Math.round(c.width * k), Math.round(h * k)); var x = o.getContext('2d'); x.filter = 'blur(1px)'; x.drawImage(c, 0, 0, c.width, h, 0, 0, o.width, o.height); x.filter = 'none'; var g = gray(o, true); g.portion = .45; return g; }
  function squash(t) { return t.toUpperCase().replace(/[^A-Z]/g, ''); }
  function known(text, list) { var q = squash(text); return (list || []).filter(function (n) { return q.indexOf(squash(n)) >= 0; })[0]; }
  function parseCheck(passes, names) {
    var f = {}, nums = [], ds = [], am = [], wa = [], payee = [], micr = '';
    passes.forEach(function (p) {
      var t = p.text; p.words.forEach(function (w) { var q = w.t.replace(/[^\dA-Za-z]/g, ''); if (/^\d{7}$/.test(q) && w.y > .03 && w.y < .45) nums.push(q); });
      micr += ' ' + p.words.filter(function (w) { return w.y > .75; }).map(function (w) { return w.t.replace(/\D/g, ''); }).join(' ');
      ds = ds.concat(dates(t)); (t.match(/\$\s?\d{1,3}(?:,\d{3})*[.,]\d{2}/g) || []).forEach(function (m) { am.push(m.replace(/[$\s]/g, '').replace(/,(?=\d{3})/g, '').replace(',', '.')); });
      var w = wordsAmount(t); if (w) wa.push(w);
      var m = t.match(/\b((?:[A-Z]{3,}) (?:[A-Z]\.? )?[A-Z]{3,})\s*(?:\n|$)/gm); if (m) m.forEach(function (q) { q = q.trim(); if (!/AMOUNT|NUMBER|COLOR|ORDER|AREA|CITY|AVE|PAY|TOP|ANGLE|PROTECTION|MSCK/.test(q)) payee.push(q); });
    });
    var r = vote(nums); if (r) f.number = { v: r.v, sure: r.n === r.of && (r.n >= 2 || micr.indexOf(r.v) >= 0), part: r.n >= 2 && r.n > r.of / 2 };
    r = vote(ds); if (r) f.date = { v: r.v, sure: r.n >= 2 && r.n === r.of };
    r = vote(am); var w = vote(wa); if (r) f.amount = { v: r.v, sure: (w && +w.v === +r.v) || (r.n >= 2 && r.n === r.of) }; else if (w) f.amount = { v: (+w.v).toFixed(2), sure: false };
    var kn = names && names.payees ? passes.map(function (p) { return known(p.text, names.payees); }).filter(Boolean) : []; if (kn.length) { r = vote(kn); f.payee = { v: r.v, sure: r.n === r.of }; } else { r = vote(payee); if (r) f.payee = { v: r.v, sure: false }; }
    if (false) f.payee = { v: r.v, sure: r.n >= 2 && r.n === r.of };
    return f;
  }

  var WANT = { stub: ['client', 'claim', 'provider', 'service', 'charged', 'allowed', 'other', 'paid', 'notCovered', 'deductible', 'copay', 'coinsurance'], check: ['number', 'date', 'amount', 'payee'] };
  function quality(f, kind) { var n = 0; WANT[kind].forEach(function (k) { if (f[k] && f[k].v) n += f[k].sure ? 1 : .4; }); return n / WANT[kind].length; }
  /* How crisp the print is, 0 to 100, whatever the light or contrast. */
  function sharp(c) {
    var z = Math.min(1, 2000 / Math.max(c.width, c.height)), w = Math.round(c.width * z), h = Math.round(c.height * z), t = mk(w, h), x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, w, h);
    var d = x.getImageData(0, 0, w, h).data, V = [[], []], at = function (X, Y) { var i = (Y * w + X) * 4; return d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; };
    for (var Y = 8; Y < h - 8; Y += 3) for (var X = 8; X < w - 8; X += 2) for (var k = 0; k < 2; k++) { var dx = k ? 0 : 1, dy = k ? 1 : 0, far4 = Math.abs(at(X - 3 * dx, Y - 3 * dy) - at(X + 3 * dx, Y + 3 * dy)); if (far4 < 45) continue; var a = Math.abs(at(X - dx, Y - dy) - at(X + dx, Y + dy)); V[k].push(Math.min(1.2, a / far4)); }
    return Math.min.apply(null, V.map(function (v) { if (v.length < 100) return 0; v.sort(function (a, b) { return a - b; }); return Math.round(100 * v[Math.floor(v.length * .75)]); }));
  }
  async function once(page, kind, say, lists, again) {
    var mode = kind === 'stub' ? 6 : 11, flipped = false; say(again ? 'Trying again' : 'Reading, first pass');
    var A = await ocr(gray(page, true), mode);
    if (!again && score(A.text, kind) < 3) { say('Turning the picture the right way up'); var p2 = turn(page, 180), A2 = await ocr(gray(p2, true), mode); if (score(A2.text, kind) > score(A.text, kind)) { A = A2; page = p2; flipped = true; } }
    say('Reading, second pass'); var B = await ocr(gray(page, false), mode), passes = [A, B]; if (kind === 'stub') { say('Reading the amounts'); passes.push(await ocr(table(page, tableTop(passes)), 11)); var cp = await cells(page, passes); if (cp) passes.push(cp); }
    var parse = kind === 'stub' ? parseStub : parseCheck, f = parse(passes, lists), need = kind === 'stub' ? ['client', 'claim', 'provider', 'service', 'charged'] : ['number', 'date', 'amount', 'payee'];
    if (need.some(function (n) { return !f[n] || !f[n].sure; })) { say('Reading, last pass'); passes.push(kind === 'stub' ? await ocr(gray(page, false), 4) : await ocr(upper(page), 11)); f = parse(passes, lists); }
    if (kind === 'check' && !(f.number && f.number.sure)) { say('Reading the check number'); passes = passes.concat(await closeUp(page, passes)); f = parse(passes, lists); }
    return { f: f, passes: passes, flipped: flipped };
  }
  /* Reads the check number again, close up and digits only, as two separate votes. */
  async function closeUp(page, passes) {
    var hit = null, lab = null; passes.forEach(function (p) { p.words.forEach(function (w) { if (w.y < .03 || w.y > .45) return; if (/^\W*\d{7}\W*$/.test(w.t)) hit = hit || [w.x, w.y]; if (/NUMBER/.test(w.t)) lab = [w.x - .03, w.y + .021 * page.width / page.height]; }); });
    var at = hit || lab || [.578, .212], cw = Math.round(page.width * .115), ch = Math.round(page.width * .024), out = [];
    for (var i = 0; i < 3; i++) {
      var c = mk(cw * 3 + 60, ch * 3 + 60), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); if (i === 1) x.filter = 'blur(1.5px)'; x.drawImage(page, page.width * at[0] - cw / 2, page.height * at[1] - ch / 2, cw, ch, 30, 30, cw * 3, ch * 3); x.filter = 'none'; if (i === 2) c = crisp(c, 4, 2);
      stretch(c); await worker.setParameters({ tessedit_char_whitelist: '0123456789' }); var r = await ocr(c, 7); await worker.setParameters({ tessedit_char_whitelist: '' }); var t = r.text.replace(/\D/g, ''); if (t.length === 7) out.push({ text: '', words: [{ t: t, x: at[0], y: at[1], c: 60 }] });
    } return out;
  }
  function far(a, b) { a = squash(a); b = squash(b); var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j; for (i = 1; i <= a.length; i++) { var l = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, l + (a[i - 1] === b[j - 1] ? 0 : 1)); l = t; } } return p[b.length]; }
  /* The amounts must add up: Charged - Not covered = Allowed, and Allowed - the rest = Paid. Picks readings that do. */
  function addsUp(runs) {
    var S = COLS.map(function () { return {}; }); runs.forEach(function (r) { (r.f.seen || []).forEach(function (o, i) { Object.keys(o).forEach(function (k) { S[i][k] = (S[i][k] || 0) + o[k]; }); }); });
    var top = function (i, zero) { var L = Object.keys(S[i]).map(function (k) { return [+k, S[i][k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 7); if (zero && !L.some(function (x) { return x[0] === 0; })) L.push([0, .4]); return L; }, C = top(0), best = null, any = function (i, v) { return S[i][v] || 0; };
    top(3).forEach(function (pd) { if (pd[0] <= 0) return; top(2, 1).forEach(function (ot) { top(5, 1).forEach(function (de) { top(6, 1).forEach(function (cp) { top(7, 1).forEach(function (ci) {
      var al = pd[0] + ot[0] + de[0] + cp[0] + ci[0]; C.forEach(function (ch) { var nc = ch[0] - al; if (nc < 0) return; var a = any(1, al), n = any(4, nc), sc = Math.min(3, ch[1]) + Math.min(3, pd[1]) + Math.min(3, a) * 1.5 + Math.min(3, n) * 1.5 + .3 * (Math.min(2, ot[1]) + Math.min(2, de[1]) + Math.min(2, cp[1]) + Math.min(2, ci[1])); if (!a && !n) return; if (!best || sc > best.sc) best = { sc: sc, both: a && n, v: [ch[0], al, ot[0], pd[0], nc, de[0], cp[0], ci[0]] }; }); }); }); }); }); });
    return best;
  }
  /* Joins the readings and gives each box a confidence from 0 to 100. */
  function settle(best, runs, kind, lists) {
    var f = Object.assign({}, best.f), q = best.q;
    var sum = kind === 'stub' && !f.balanced ? addsUp(runs) : null; if (sum) COLS.forEach(function (k, i) { f[k] = { v: (sum.v[i] / 100).toFixed(2), sure: false, sum: sum.both ? 88 : 50 }; });
    WANT[kind].forEach(function (k) {
      var x = f[k] && f[k].v ? Object.assign({}, f[k]) : null, others = runs.filter(function (r) { return r !== best && r.f[k] && r.f[k].v; }).map(function (r) { return r.f[k]; });
      if (!x && others.length) { others.sort(function (a, b) { return (b.sure ? 1 : 0) - (a.sure ? 1 : 0); }); x = { v: others[0].v, sure: false }; }
      if (!x) { f[k] = { v: '', sure: false, c: 0 }; return; }
      var same = others.filter(function (o) { return o.v === x.v; }).length, diff = others.length - same;
      if (k === 'provider') { var kn = (lists && lists.providers || []).map(function (n) { return [far(n, x.v), n]; }).sort(function (a, b) { return a[0] - b[0]; })[0]; if (kn && kn[0] <= 3) { if (kn[0]) { x.v = kn[1]; x.sure = false; x.near = true; } else x.v = kn[1]; } else x.fresh = true; }
      var c = x.sure ? 98 : x.part ? 76 : 58; if (kind === 'stub' && ['client', 'claim', 'provider', 'service'].indexOf(k) < 0) c = f.balanced ? (x.made ? 78 : 98) : Math.min(c, 70); if (x.near) c = 80; if (x.sum) { x.c = x.sum; x.sure = x.sum >= 85; f[k] = x; return; } if (x.fresh) c -= 10; c += same * 8 - diff * 12; if (diff) x.sure = false;
      c = Math.round(Math.max(10, Math.min(98, c * (.62 + .38 * Math.min(1, q / .9))))); x.c = c; if (c < 85) x.sure = false; f[k] = x;
    }); return f;
  }

  async function read(file, kind, say, lists) {
    var t0 = performance.now(), src = await load(file); say('Finding the paper');
    var q = findPaper(src), page = q ? warp(src, q.pts) : src; if (page.height > page.width) page = turn(page, -90);
    if (page.width < 1800) { var k = 1800 / page.width, b = mk(1800, Math.round(page.height * k)); b.getContext('2d').drawImage(page, 0, 0, b.width, b.height); page = b; }
    var flipped = false, sh = sharp(src), tries = kind !== 'stub' ? ['plain', 'crisp'] : sh >= 62 ? ['plain', 'crisp'] : ['crisp', 'plain', 'strong'], best = null, runs = [], keep = page;
    for (var i = 0; i < tries.length; i++) {
      if (i) say('Trying again with clearer print'); var p0 = tries[i] === 'plain' ? keep : tries[i] === 'crisp' ? crisp(keep, 2, 2.5) : crisp(keep, 3, 4), T0 = performance.now(), R = await once(p0, kind, say, lists, i > 0);
      if (R.flipped) { keep = turn(keep, 180); flipped = true; } R.q = quality(R.f, kind); runs.push(R); if (!best || R.q > best.q) best = R; if (best.q >= (kind === 'stub' ? (sh >= 62 ? .5 : .8) : .74) || performance.now() - t0 > 40000) break;
    }
    var f = settle(best, runs, kind, lists), passes = best.passes, lay = kind === 'stub' ? layout(passes) : null; if (sh < 46) WANT[kind].forEach(function (k) { if (f[k] && f[k].c > 84) { f[k].c = 84; f[k].sure = false; } });
    return { fields: f, page: keep, passes: passes, info: { ms: Math.round(performance.now() - t0), size: src.original, paper: q ? Math.round(q.share * 100) : 0, flipped: flipped, passes: runs.length, words: Math.max.apply(null, runs.map(function (r) { return score(r.passes.map(function (p) { return p.text; }).join('\n'), kind); })), quality: Math.round(best.q * 100), sharp: sh, shape: (keep.width / keep.height).toFixed(2), columns: lay ? 'scale ' + lay.a.toFixed(2) + ' start ' + lay.X[0].toFixed(2) + ', ' + monies(passes).length + ' amounts seen' : kind === 'stub' ? 'not found' : '' } };
  }
  function stop() { var w = worker; worker = null; if (w) try { w.terminate(); } catch (e) { } }
  return { sharpOf: async function (b) { return sharp(await load(b)); }, start: start, stop: stop, read: read, _: { table: table, warp: warp, turn: turn, gray: gray, findPaper: findPaper, load: load } };
})();

