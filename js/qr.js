/**
 * QR KOD ÜRETİCİ (cihazın içinde çalışır; kişisel linkler dış siteye gönderilmez)
 * Byte modu, sürüm 1-10, hata düzeltme M ve H. Ortasına daire numarası yazılacaksa H kullanılır.
 */
var Qr = (function () {
  var ECC = { M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], H: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28] };
  var BLOCKS = { M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5], H: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8] };
  var FORMAT = { M: 0, H: 2 };

  function rawCodewords(v) {
    var r = (16 * v + 128) * v + 64;
    if (v >= 2) {
      var n = Math.floor(v / 7) + 2;
      r -= (25 * n - 10) * n - 55;
      if (v >= 7) r -= 36;
    }
    return Math.floor(r / 8);
  }

  function utf8(text) {
    var s = unescape(encodeURIComponent(text)), out = [], i;
    for (i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }

  function gfMul(x, y) {
    var z = 0, i;
    for (i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }

  function rsDivisor(degree) {
    var result = [], root = 1, i, j;
    for (i = 0; i < degree; i++) result.push(0);
    result[degree - 1] = 1;
    for (i = 0; i < degree; i++) {
      for (j = 0; j < degree; j++) {
        result[j] = gfMul(result[j], root);
        if (j + 1 < degree) result[j] ^= result[j + 1];
      }
      root = gfMul(root, 2);
    }
    return result;
  }

  function rsRemainder(data, divisor) {
    var result = [], i, j, factor;
    for (i = 0; i < divisor.length; i++) result.push(0);
    for (i = 0; i < data.length; i++) {
      factor = data[i] ^ result.shift();
      result.push(0);
      for (j = 0; j < divisor.length; j++) result[j] ^= gfMul(divisor[j], factor);
    }
    return result;
  }

  function codewords(bytes, v, level) {
    var ecc = ECC[level][v - 1], blocks = BLOCKS[level][v - 1], raw = rawCodewords(v);
    var capacity = (raw - ecc * blocks) * 8, bits = [], i, j;
    function put(val, len) { for (var k = len - 1; k >= 0; k--) bits.push((val >>> k) & 1); }
    put(4, 4);
    put(bytes.length, v < 10 ? 8 : 16);
    for (i = 0; i < bytes.length; i++) put(bytes[i], 8);
    if (bits.length > capacity) return null;
    put(0, Math.min(4, capacity - bits.length));
    put(0, (8 - bits.length % 8) % 8);
    for (i = 0xEC; bits.length < capacity; i ^= 0xEC ^ 0x11) put(i, 8);
    var data = [];
    for (i = 0; i < bits.length; i += 8) {
      var b = 0;
      for (j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      data.push(b);
    }
    var numShort = blocks - raw % blocks, shortLen = Math.floor(raw / blocks), div = rsDivisor(ecc);
    var dBlocks = [], eBlocks = [], k = 0;
    for (i = 0; i < blocks; i++) {
      var len = shortLen - ecc + (i < numShort ? 0 : 1);
      var d = data.slice(k, k + len);
      k += len;
      dBlocks.push(d);
      eBlocks.push(rsRemainder(d, div));
    }
    var out = [];
    for (i = 0; i <= shortLen - ecc; i++) for (j = 0; j < blocks; j++) if (i < dBlocks[j].length) out.push(dBlocks[j][i]);
    for (i = 0; i < ecc; i++) for (j = 0; j < blocks; j++) out.push(eBlocks[j][i]);
    return out;
  }

  function build(v, level, words) {
    var size = v * 4 + 17, m = [], f = [], x, y, i, j;
    for (y = 0; y < size; y++) {
      m.push([]); f.push([]);
      for (x = 0; x < size; x++) { m[y].push(0); f[y].push(0); }
    }
    function set(px, py, val) { m[py][px] = val ? 1 : 0; f[py][px] = 1; }
    for (i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var dist = Math.max(Math.abs(dx), Math.abs(dy)), px = cx + dx, py = cy + dy;
        if (px >= 0 && px < size && py >= 0 && py < size) set(px, py, dist !== 2 && dist !== 4);
      }
    }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    if (v >= 2) {
      var n = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, pos = [6], p;
      for (p = size - 7; pos.length < n; p -= step) pos.splice(1, 0, p);
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
        for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++)
          set(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
    function formatBits(mask) {
      var data = (FORMAT[level] << 3) | mask, rem = data, k;
      for (k = 0; k < 10; k++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      var bits = ((data << 10) | rem) ^ 0x5412;
      function bit(n2) { return (bits >>> n2) & 1; }
      for (k = 0; k <= 5; k++) set(8, k, bit(k));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (k = 9; k < 15; k++) set(14 - k, 8, bit(k));
      for (k = 0; k < 8; k++) set(size - 1 - k, 8, bit(k));
      for (k = 8; k < 15; k++) set(8, size - 15 + k, bit(k));
      set(8, size - 8, 1);
    }
    formatBits(0);
    if (v >= 7) {
      var rem = v;
      for (i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      var vbits = (v << 12) | rem;
      for (i = 0; i < 18; i++) {
        var bit = (vbits >>> i) & 1, a = size - 11 + i % 3, b = Math.floor(i / 3);
        set(a, b, bit); set(b, a, bit);
      }
    }
    var idx = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) for (j = 0; j < 2; j++) {
        x = right - j;
        y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
        if (!f[y][x] && idx < words.length * 8) {
          m[y][x] = (words[idx >>> 3] >>> (7 - (idx & 7))) & 1;
          idx++;
        }
      }
    }
    var MASKS = [
      function (px, py) { return (px + py) % 2 === 0; },
      function (px, py) { return py % 2 === 0; },
      function (px) { return px % 3 === 0; },
      function (px, py) { return (px + py) % 3 === 0; },
      function (px, py) { return (Math.floor(px / 3) + Math.floor(py / 2)) % 2 === 0; },
      function (px, py) { return px * py % 2 + px * py % 3 === 0; },
      function (px, py) { return (px * py % 2 + px * py % 3) % 2 === 0; },
      function (px, py) { return ((px + py) % 2 + px * py % 3) % 2 === 0; }
    ];
    function applyMask(k) {
      for (var py = 0; py < size; py++) for (var px = 0; px < size; px++)
        if (!f[py][px] && MASKS[k](px, py)) m[py][px] ^= 1;
    }
    function penalty() {
      var score = 0, dark = 0, px, py, line, run, k, dir;
      for (dir = 0; dir < 2; dir++) for (py = 0; py < size; py++) {
        line = ''; run = 1;
        for (px = 0; px < size; px++) {
          var c = dir ? m[px][py] : m[py][px];
          line += c;
          if (px > 0) {
            if (String(c) === line.charAt(px - 1)) { run++; if (run === 5) score += 3; else if (run > 5) score++; }
            else run = 1;
          }
        }
        for (k = 0; k + 11 <= size; k++) {
          var part = line.substr(k, 11);
          if (part === '10111010000' || part === '00001011101') score += 40;
        }
      }
      for (py = 0; py < size; py++) for (px = 0; px < size; px++) {
        dark += m[py][px];
        if (px < size - 1 && py < size - 1 && m[py][px] === m[py][px + 1] && m[py][px] === m[py + 1][px] && m[py][px] === m[py + 1][px + 1]) score += 3;
      }
      return score + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
    }
    var best = 0, bestScore = Infinity;
    for (i = 0; i < 8; i++) {
      applyMask(i); formatBits(i);
      var s = penalty();
      if (s < bestScore) { bestScore = s; best = i; }
      applyMask(i);
    }
    applyMask(best); formatBits(best);
    return m;
  }

  function matrix(text, level) {
    var bytes = utf8(text), v, words;
    for (v = 1; v <= 10; v++) {
      words = codewords(bytes, v, level);
      if (words) return build(v, level, words);
    }
    return null;
  }

  // label verilirse ortasına yazılır (daire numarası).
  function svg(text, label) {
    var hasLabel = label !== undefined && label !== null && String(label) !== '';
    var m = matrix(text, hasLabel ? 'H' : 'M');
    if (!m && hasLabel) { m = matrix(text, 'M'); hasLabel = false; }
    if (!m) return '';
    var size = m.length, q = 4, total = size + q * 2, path = '', x, y;
    for (y = 0; y < size; y++) for (x = 0; x < size; x++) if (m[y][x]) path += 'M' + (x + q) + ' ' + (y + q) + 'h1v1h-1z';
    var badge = '';
    if (hasLabel) {
      var box = Math.round(size * 0.22), c = total / 2;
      badge = '<rect x="' + (c - box / 2) + '" y="' + (c - box / 2) + '" width="' + box + '" height="' + box + '" rx="1" fill="#fff" stroke="#000" stroke-width="0.6"/>' +
        '<text x="' + c + '" y="' + c + '" dy="0.35em" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="' + (box * 0.62) + '" fill="#000">' + String(label).replace(/[<>&]/g, '') + '</text>';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + total * 8 + '" height="' + total * 8 + '" viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges">' +
      '<rect width="100%" height="100%" fill="#fff"/><path d="' + path + '" fill="#000"/>' + badge + '</svg>';
  }

  function dataUrl(text, label) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(text, label));
  }

  return { matrix: matrix, svg: svg, dataUrl: dataUrl };
})();
