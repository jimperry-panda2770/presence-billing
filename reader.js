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
  function table(c) {
    var y0 = Math.round(c.height * .6), h = c.height - y0, w = c.width, t = mk(w, h), i, j, k; t.getContext('2d').drawImage(c, 0, -y0);
    var g = gray(t, true), x = g.getContext('2d', { willReadFrequently: true }), im = x.getImageData(0, 0, w, h), d = im.data, kill = new Uint8Array(w * h), V = Math.round(w / 48), Hh = Math.round(w / 26);
    var dark = function (p) { return d[p * 4] < 165; };
    for (i = 0; i < w; i++) for (j = 0; j < h; j++) { k = j; while (k < h && dark(k * w + i)) k++; if (k - j > V) for (var a = j; a < k; a++) kill[a * w + i] = 1; if (k > j) j = k; }
    for (j = 0; j < h; j++) for (i = 0; i < w; i++) { k = i; while (k < w && dark(j * w + k)) k++; if (k - i > Hh) for (var b = i; b < k; b++) kill[j * w + b] = 1; if (k > i) i = k; }
    for (i = 0; i < w * h; i++) if (kill[i]) for (var q = -2; q <= 2; q++) { var p = i + q; if (p >= 0 && p < w * h) d[p * 4] = d[p * 4 + 1] = d[p * 4 + 2] = 255; }
    x.putImageData(im, 0, 0); g.y0 = y0 / c.height; g.part = h / c.height; return g;
  }

  /* Read single table cells again, one at a time, where a column is still missing or uncertain. */
  async function cells(page, passes) {
    var m = [], extra = []; passes.forEach(function (p) { p.words.forEach(function (w) { if (/^[\$S§]?\d{1,4}[.,]\d{2}/.test(w.t) && w.y > .5 && CX.some(function (c) { return Math.abs(c - w.x) < .034; })) m.push(w); }); });
    if (!m.length) return null; m.sort(function (a, b) { return a.y - b.y; });
    var rows = []; m.forEach(function (w) { var r = rows[rows.length - 1]; if (r && w.y - r.y < .03) { r.n++; r.y += (w.y - r.y) / r.n; } else rows.push({ y: w.y, n: 1 }); });
    rows = rows.sort(function (a, b) { return b.n - a.n; }).slice(0, 2);
    for (var i = 0; i < CX.length; i++) {
      var got = m.filter(function (w) { return Math.abs(w.x - CX[i]) < .034; }).map(function (w) { return w.t.replace(/[^\d]/g, ''); }), v = vote(got); if (v && v.n >= 2 && v.n === v.of) continue;
      for (var k = 0; k < rows.length; k++) {
        var cw = Math.round(page.width * .064), ch = Math.round(page.width * .024), c = mk(cw * 2 + 40, ch * 2 + 40), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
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
    (r.data.blocks || []).forEach(function (b) { b.paragraphs.forEach(function (p) { p.lines.forEach(function (l) { l.words.forEach(function (w) { if (w.bbox.y1 - w.bbox.y0 > 3) words.push({ t: w.text, x: (w.bbox.x0 + w.bbox.x1) / 2 / c.width, y: (c.y0 || 0) + (w.bbox.y0 + w.bbox.y1) / 2 / c.height * (c.part || 1), c: w.confidence }); }); }); }); });
    return { text: r.data.text, words: words };
  }

  var KEYS = { stub: /Explanation|Benefits|Medical|Claim|Provider|Deductible|Charged|Covered|Excellus|Remarks/gi, check: /JPMorgan|Chase|Rochester|DOLLARS|AMOUNT|ORDER|Authorized|Signature|Hundred|invalid|Excellus|nonprofit/gi };
  function score(text, kind) { var s = {}; (text.match(KEYS[kind]) || []).forEach(function (k) { s[k.toLowerCase()] = 1; }); return Object.keys(s).length; }
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  function dates(t) { var o = [], m, re = /(\d{1,2})\s?\/\s?(\d{1,2})\s?\/\s?(20\d{2})/g; t = t.replace(/(\d{2})[\/1Il|](\d{2})[\/1Il|](20\d{2})(?!\d)/g, '$1/$2/$3'); while ((m = re.exec(t))) if (+m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= 31) o.push(pad(+m[1]) + '/' + pad(+m[2]) + '/' + m[3]); return o; }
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
    passes.forEach(function (p) { p.words.forEach(function (w) { var m = w.t.match(/^[\$S§]?(\d{1,4})[.,](\d{2})[|\]]?$/); if (m && w.y > .35) money.push({ v: +(m[1] + '.' + m[2]), x: w.x, y: w.y }); }); });
    money.sort(function (a, b) { return a.x - b.x; });
    var cl = []; money.forEach(function (m) { var k = cl[cl.length - 1]; if (k && m.x - k.x < .035) { k.i.push(m); k.x = k.i.reduce(function (s, q) { return s + q.x; }, 0) / k.i.length; } else cl.push({ x: m.x, i: [m] }); });
    var pick = COLS.map(function (n, i) { return money.filter(function (m) { return Math.abs(m.x - CX[i]) < .034; }); }), fits = pick.filter(function (p) { return p.length; }).length;
    if (fits >= 6 && pick[0].length && pick[3].length) COLS.forEach(function (n, i) { var r = vote(pick[i].map(function (q) { return q.v.toFixed(2); })); f[n] = r ? { v: r.v, sure: r.n >= 2 && r.n === r.of } : { v: '', sure: false }; });
    else if (cl.length === 8) COLS.forEach(function (n, i) { var r = vote(cl[i].i.map(function (q) { return q.v.toFixed(2); })); f[n] = { v: r.v, sure: r.n >= 2 && r.n === r.of }; });
    else all.forEach(function (t) { if (f.charged) return; t.split('\n').forEach(function (l) { var a = (l.match(/\d{1,4}[.,]\d{2}(?!\d)/g) || []); if (!f.charged && a.length === 8) COLS.forEach(function (n, i) { f[n] = { v: a[i].replace(',', '.'), sure: false }; }); }); });
    var r = vote(claims); if (r) f.claim = { v: r.v, sure: r.v.length === 12 && r.n === r.of && r.n > 1 };
    r = vote(svc); if (r) f.service = { v: r.v, sure: r.n >= 2 && r.n === r.of };
    r = vote(names); if (r) f.client = { v: r.v, sure: r.n === r.of && r.n > 1 };
    var kc = lists && lists.clients ? passes.map(function (p) { return known(p.text, lists.clients); }).filter(Boolean) : []; if (kc.length) { r = vote(kc); f.client = { v: r.v, sure: r.n === r.of }; } else if (f.client) f.client.sure = false;
    r = vote(provs); if (r) f.provider = { v: r.v, sure: r.n === r.of && r.n > 1 };
    if (f.charged) { var n = function (k) { return Math.round(+f[k].v * 100); }; f.balanced = n('charged') === n('paid') + n('other') + n('notCovered') + n('deductible') + n('copay') + n('coinsurance'); if (f.balanced) COLS.forEach(function (k) { f[k].sure = true; }); else ['charged', 'paid', 'notCovered', 'deductible', 'copay', 'coinsurance', 'other'].forEach(function (k) { f[k].sure = false; }); }
    return f;
  }
  var ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'x x twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
  function wordsAmount(t) {
    var m = t.replace(/\s+/g, ' ').match(/((?:[A-Za-z]+[ \-]){1,9})(?:And )?(\d{2})\s?\/\s?100/i); if (!m) return null;
    var tot = 0, cur = 0, hit = false; m[1].toLowerCase().split(/[ \-]+/).forEach(function (w) { var i = ONES.indexOf(w), j = TENS.indexOf(w); if (i >= 0) { cur += i; hit = true; } else if (j > 1) { cur += j * 10; hit = true; } else if (w === 'hundred') { cur = (cur || 1) * 100; hit = true; } else if (w === 'thousand') { tot += cur * 1000; cur = 0; } });
    return hit ? (tot + cur) + '.' + m[2] : null;
  }
  function upper(c) { var h = Math.round(c.height * .45), k = 1.35, o = mk(Math.round(c.width * k), Math.round(h * k)); var x = o.getContext('2d'); x.filter = 'blur(1px)'; x.drawImage(c, 0, 0, c.width, h, 0, 0, o.width, o.height); x.filter = 'none'; var g = gray(o, true); g.part = .45; return g; }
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
    var r = vote(nums); if (r) f.number = { v: r.v, sure: r.n === r.of && (r.n >= 2 || micr.indexOf(r.v) >= 0) };
    r = vote(ds); if (r) f.date = { v: r.v, sure: r.n >= 2 && r.n === r.of };
    r = vote(am); var w = vote(wa); if (r) f.amount = { v: r.v, sure: (w && +w.v === +r.v) || (r.n >= 2 && r.n === r.of) }; else if (w) f.amount = { v: (+w.v).toFixed(2), sure: false };
    var kn = names && names.payees ? passes.map(function (p) { return known(p.text, names.payees); }).filter(Boolean) : []; if (kn.length) { r = vote(kn); f.payee = { v: r.v, sure: r.n === r.of }; } else { r = vote(payee); if (r) f.payee = { v: r.v, sure: false }; }
    if (false) f.payee = { v: r.v, sure: r.n >= 2 && r.n === r.of };
    return f;
  }

  async function read(file, kind, say, lists) {
    var t0 = performance.now(), src = await load(file); say('Finding the paper');
    var q = findPaper(src), page = q ? warp(src, q.pts) : src; if (page.height > page.width) page = turn(page, -90);
    if (page.width < 1800) { var k = 1800 / page.width, b = mk(1800, Math.round(page.height * k)); b.getContext('2d').drawImage(page, 0, 0, b.width, b.height); page = b; }
    var mode = kind === 'stub' ? 6 : 11; say('Reading, first pass');
    var A = await ocr(gray(page, true), mode), flipped = false;
    if (score(A.text, kind) < 3) { say('Turning the picture the right way up'); var p2 = turn(page, 180), A2 = await ocr(gray(p2, true), mode); if (score(A2.text, kind) > score(A.text, kind)) { A = A2; page = p2; flipped = true; } }
    say('Reading, second pass'); var B = await ocr(gray(page, false), mode), passes = [A, B]; if (kind === 'stub') { say('Reading the amounts'); passes.push(await ocr(table(page), 11)); var cp = await cells(page, passes); if (cp) passes.push(cp); } var parse = kind === 'stub' ? parseStub : parseCheck, f = parse(passes, lists);
    var need = kind === 'stub' ? ['client', 'claim', 'provider', 'service', 'charged'] : ['number', 'date', 'amount', 'payee'];
    if (need.some(function (n) { return !f[n] || !f[n].sure; })) { say('Reading, last pass'); passes.push(kind === 'stub' ? await ocr(gray(page, false), 4) : await ocr(upper(page), 11)); f = parse(passes, lists); }
    return { fields: f, page: page, passes: passes, info: { ms: Math.round(performance.now() - t0), size: src.original, paper: q ? Math.round(q.share * 100) : 0, flipped: flipped, passes: passes.length, words: score(passes.map(function (p) { return p.text; }).join('\n'), kind) } };
  }
  function stop() { var w = worker; worker = null; if (w) try { w.terminate(); } catch (e) { } }
  return { start: start, stop: stop, read: read, _: { table: table, warp: warp, turn: turn, gray: gray, findPaper: findPaper, load: load } };
})();

