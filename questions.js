/* Question engine for the mental maths test app.
 * Works in the browser (window.MathQ) and in Node (module.exports).
 *
 * Each question: { topic, level, text, answer, format }
 *   format "number":   answer is a number; input accepts decimals or fractions
 *   format "fraction": answer is [numerator, denominator] in lowest terms;
 *                      input accepts any equivalent fraction, mixed number or decimal
 */
(function (root) {
  'use strict';

  var LEVELS = ['easy', 'medium', 'hard', 'adult'];
  var LEVEL_NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard', adult: 'Adult' };
  var DEFAULT_LEVEL = 'adult';
  var TOPICS = ['addition', 'subtraction', 'multiplication', 'division',
                'fractions', 'decimals', 'percentages', 'ratios'];
  var TOPIC_NAMES = {
    addition: 'Addition', subtraction: 'Subtraction', multiplication: 'Multiplication',
    division: 'Division', fractions: 'Fractions', decimals: 'Decimals',
    percentages: 'Percentages', ratios: 'Ratios'
  };

  // ---------- helpers ----------
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = b; b = a % b; a = t; } return a || 1; }
  function simplify(n, d) { if (d < 0) { n = -n; d = -d; } var g = gcd(n, d); return [n / g, d / g]; }
  function round(x) { return Math.round(x * 1e6) / 1e6; }
  // Format a number for display: thousands separators, no float noise.
  function fmt(x) {
    x = round(x);
    var neg = x < 0, s = Math.abs(x).toString();
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '−' : '') + parts.join('.');
  }
  function frac(n, d) { return n + '/' + d; }
  // Scaled-integer decimal: value = i / 10^dp
  function dec(minI, maxI, dp) { return rnd(minI, maxI) / Math.pow(10, dp); }
  function notInt(x) { return Math.abs(x - Math.round(x)) > 1e-9; }

  function q(text, answer, format) { return { text: text, answer: answer, format: format || 'number' }; }

  // ---------- generators by topic ----------
  var G = {};

  G.addition = {
    easy: function () { return pair(rnd(2, 20), rnd(2, 20)); },
    medium: function () { return pair(rnd(12, 99), rnd(12, 99)); },
    hard: function () { return pair(rnd(105, 999), rnd(25, 999)); },
    adult: function () {
      return pick([
        function () { return pair(rnd(1050, 9999), rnd(250, 4999)); },
        function () { var a = rnd(105, 999), b = rnd(105, 999), c = rnd(15, 99);
          return q(fmt(a) + ' + ' + fmt(b) + ' + ' + fmt(c), a + b + c); }
      ])();
    }
  };
  function pair(a, b) { return q(fmt(a) + ' + ' + fmt(b), a + b); }

  G.subtraction = {
    easy: function () { var a = rnd(5, 20), b = rnd(1, a); return sub(a, b); },
    medium: function () { var a = rnd(30, 99), b = rnd(11, a - 5); return sub(a, b); },
    hard: function () { var a = rnd(200, 999), b = rnd(45, a - 20); return sub(a, b); },
    adult: function () {
      return pick([
        function () { var a = rnd(1000, 9999), b = rnd(255, a - 100); return sub(a, b); },
        function () { var a = rnd(15, 99), b = rnd(a + 10, 250); return sub(a, b); } // negative result
      ])();
    }
  };
  function sub(a, b) { return q(fmt(a) + ' − ' + fmt(b), a - b); }

  G.multiplication = {
    easy: function () { return mul(rnd(2, 10), rnd(2, 10)); },
    medium: function () { return pick([
      function () { return mul(rnd(2, 12), rnd(2, 12)); },
      function () { return mul(rnd(13, 49), rnd(2, 9)); }
    ])(); },
    hard: function () { return pick([
      function () { return mul(rnd(12, 25), rnd(12, 25)); },
      function () { return mul(rnd(51, 199), rnd(3, 9)); }
    ])(); },
    adult: function () { return pick([
      function () { return mul(rnd(14, 99), rnd(13, 39)); },
      function () { return mul(rnd(201, 999), rnd(4, 9)); },
      function () { return mul(rnd(11, 99) * 10, rnd(12, 60)); }
    ])(); }
  };
  function mul(a, b) { return q(fmt(a) + ' × ' + fmt(b), a * b); }

  G.division = {
    easy: function () { return div(rnd(2, 10), rnd(2, 10)); },
    medium: function () { return pick([
      function () { return div(rnd(2, 12), rnd(2, 12)); },
      function () { return div(rnd(3, 9), rnd(11, 30)); }
    ])(); },
    hard: function () { return pick([
      function () { return div(rnd(11, 19), rnd(11, 25)); },
      function () { return div(rnd(3, 9), rnd(31, 120)); }
    ])(); },
    adult: function () { return pick([
      function () { return div(rnd(12, 35), rnd(12, 60)); },
      function () { return div(rnd(6, 9), rnd(101, 450)); },
      function () { var d = pick([4, 8, 5, 25]), x = rnd(3, 60) + pick([0.25, 0.5, 0.75]);
        if (d === 5 || d === 25) x = rnd(3, 60) + pick([0.2, 0.4, 0.6, 0.8]);
        var a = round(x * d); if (notInt(a)) return div(rnd(12, 35), rnd(12, 60));
        return q(fmt(a) + ' ÷ ' + d, round(x)); }
    ])(); }
  };
  // divisor d, quotient k
  function div(d, k) { return q(fmt(d * k) + ' ÷ ' + fmt(d), k); }

  G.fractions = {
    easy: function () { return pick([
      function () { var d = pick([2, 3, 4, 5, 10]), k = rnd(2, 10);
        return q('1/' + d + ' of ' + fmt(d * k), k); },
      function () { var d = pick([4, 5, 8, 10]), n = rnd(1, d - 2), m = rnd(1, d - n - 1);
        var r = simplify(n + m, d); return q(frac(n, d) + ' + ' + frac(m, d), r, 'fraction'); }
    ])(); },
    medium: function () { return pick([
      function () { var d = pick([3, 4, 5, 6, 8, 10]), n = rnd(2, d - 1), k = rnd(3, 15);
        var s = simplify(n, d); return q(frac(s[0], s[1]) + ' of ' + fmt(s[1] * k), s[0] * k); },
      function () { var d = pick([6, 8, 9, 10, 12]), n = rnd(d + 1, 2 * d - 1), m = rnd(1, n - d);
        return q(frac(n, d) + ' − ' + frac(m, d), simplify(n - m, d), 'fraction'); },
      function () { var b = pick([2, 3, 4, 5]), a = rnd(1, b - 1), k = rnd(2, 9);
        var s = simplify(a, b); return q('Simplify ' + frac(s[0] * k, s[1] * k), s, 'fraction'); }
    ])(); },
    hard: function () { return pick([
      function () { return addUnlike(rnd(2, 6), rnd(2, 8), '+'); },
      function () { return addUnlike(rnd(2, 6), rnd(2, 8), '−'); },
      function () { var a = rnd(1, 5), b = rnd(a + 1, 9), c = rnd(1, 5), d = rnd(c + 1, 9);
        return q(frac(a, b) + ' × ' + frac(c, d), simplify(a * c, b * d), 'fraction'); }
    ])(); },
    adult: function () { return pick([
      function () { return addUnlike(rnd(3, 9), rnd(3, 12), pick(['+', '−'])); },
      function () { var a = rnd(1, 7), b = rnd(a + 1, 9), c = rnd(1, 7), d = rnd(c + 1, 9);
        return q(frac(a, b) + ' ÷ ' + frac(c, d), simplify(a * d, b * c), 'fraction'); },
      function () { var d = pick([7, 8, 9, 12, 15, 16]), n = rnd(2, d - 1), k = rnd(4, 25);
        var s = simplify(n, d); return q(frac(s[0], s[1]) + ' of ' + fmt(s[1] * k), s[0] * k); },
      function () { // mixed number arithmetic
        var w1 = rnd(1, 4), d1 = pick([2, 3, 4]), n1 = rnd(1, d1 - 1);
        var w2 = rnd(1, 3), d2 = pick([3, 4, 5, 6]), n2 = rnd(1, d2 - 1);
        var N = (w1 * d1 + n1) * d2 + (w2 * d2 + n2) * d1, D = d1 * d2;
        return q(w1 + ' ' + frac(n1, d1) + ' + ' + w2 + ' ' + frac(n2, d2), simplify(N, D), 'fraction'); }
    ])(); }
  };
  function addUnlike(b, d, op) {
    if (b === d) d = d + 1;
    var a = rnd(1, b - 1 || 1), c = rnd(1, d - 1);
    var N = op === '+' ? a * d + c * b : a * d - c * b;
    if (N <= 0) { var t = [a, b]; a = c; b = d; c = t[0]; d = t[1]; N = a * d - c * b; }
    if (N === 0) return addUnlike(b + 1, d, op);
    return q(frac(a, b) + ' ' + op + ' ' + frac(c, d), simplify(N, b * d), 'fraction');
  }

  G.decimals = {
    easy: function () { return pick([
      function () { var a = dec(1, 9, 1), b = dec(1, 9, 1); return q(fmt(a) + ' + ' + fmt(b), round(a + b)); },
      function () { var a = dec(10, 50, 1), b = dec(1, 9, 1); return q(fmt(a) + ' − ' + fmt(b), round(a - b)); }
    ])(); },
    medium: function () { return pick([
      function () { var a = dec(105, 999, 2), b = dec(15, 499, 2); return q(fmt(a) + ' + ' + fmt(b), round(a + b)); },
      function () { var a = dec(500, 999, 2), b = dec(105, 499, 2); return q(fmt(a) + ' − ' + fmt(b), round(a - b)); },
      function () { var a = dec(11, 999, 2), m = pick([10, 100]); return q(fmt(a) + ' × ' + m, round(a * m)); }
    ])(); },
    hard: function () { return pick([
      function () { var a = dec(11, 99, 1), m = rnd(3, 9); return q(fmt(a) + ' × ' + m, round(a * m)); },
      function () { var a = rnd(15, 999), m = pick([10, 100, 1000]); return q(fmt(a) + ' ÷ ' + fmt(m), round(a / m)); },
      function () { var k = dec(11, 99, 1), d = rnd(3, 9); return q(fmt(round(k * d)) + ' ÷ ' + d, k); }
    ])(); },
    adult: function () { return pick([
      function () { var a = dec(2, 9, 1), b = dec(2, 9, 1); return q(fmt(a) + ' × ' + fmt(b), round(a * b)); },
      function () { var a = dec(11, 49, 1), b = dec(11, 29, 1); return q(fmt(a) + ' × ' + fmt(b), round(a * b)); },
      function () { var d = dec(2, 9, 1), k = rnd(3, 15); return q(fmt(round(d * k)) + ' ÷ ' + fmt(d), k); },
      function () { var d = dec(2, 9, 2), k = rnd(4, 25); return q(fmt(round(d * k)) + ' ÷ ' + fmt(d), k); }
    ])(); }
  };

  G.percentages = {
    easy: function () { var p = pick([10, 50, 25, 100]), base = p === 25 ? 4 * rnd(2, 25) : 10 * rnd(1, 20);
      return pctOf(p, base); },
    medium: function () { return pick([
      function () { var p = pick([5, 20, 75, 30, 40, 1]); return pctOf(p, 20 * rnd(2, 30)); },
      function () { var p = pick([15, 35, 45]); return pctOf(p, 20 * rnd(2, 20)); }
    ])(); },
    hard: function () { return pick([
      function () { var p = pick([12, 35, 65, 85, 2.5, 120]); return pctOf(p, 40 * rnd(1, 25)); },
      function () { var p = pick([10, 15, 20, 25, 30]), b = 20 * rnd(2, 25);
        var up = Math.random() < 0.5;
        return q((up ? 'Increase ' : 'Decrease ') + fmt(b) + ' by ' + p + '%', round(b * (up ? 100 + p : 100 - p) / 100)); },
      function () { var total = pick([20, 25, 40, 50, 80]), part = rnd(1, total - 1);
        var ans = round(part / total * 100); return q('What % of ' + total + ' is ' + part + '?', ans); }
    ])(); },
    adult: function () { return pick([
      function () { var p = pick([17.5, 12.5, 37.5, 2.5, 7.5, 22.5]); return pctOf(p, 40 * rnd(2, 30)); },
      function () { var p = pick([3, 7, 13, 17, 23, 120, 135, 0.5]); return pctOf(p, 100 * rnd(2, 40)); },
      function () { // reverse percentage
        var p = pick([10, 20, 25, 40]), orig = 20 * rnd(2, 30), up = Math.random() < 0.5;
        var after = round(orig * (up ? 100 + p : 100 - p) / 100);
        return q('After a ' + p + '% ' + (up ? 'increase' : 'decrease') + ' the price is ' + fmt(after) + '. What was it before?', orig); },
      function () { // percentage change
        var b = pick([40, 50, 80, 120, 200, 250]), p = pick([5, 10, 15, 20, 25, 30, 40, 60]), up = Math.random() < 0.5;
        var n = round(b * (up ? 100 + p : 100 - p) / 100); if (notInt(n)) return pctOf(15, 300);
        return q(fmt(b) + ' to ' + fmt(n) + ' is what % ' + (up ? 'increase' : 'decrease') + '?', p); },
      function () { var total = pick([40, 60, 80, 120, 150, 250]), pct = pick([5, 15, 35, 45, 55, 65, 85]);
        var part = round(total * pct / 100); if (notInt(part)) return pctOf(17.5, 400);
        return q(fmt(part) + ' as a % of ' + fmt(total), pct); }
    ])(); }
  };
  function pctOf(p, base) { return q(fmt(p) + '% of ' + fmt(base), round(p * base / 100)); }

  G.ratios = {
    easy: function () { var a = 1, b = rnd(1, 4), k = rnd(2, 10);
      return share(a, b, k, Math.random() < 0.5 ? 0 : 1); },
    medium: function () { return pick([
      function () { var a = rnd(1, 5), b = rnd(1, 6); if (gcd(a, b) > 1) b = b + 1; return share(a, b, rnd(3, 12), rnd(0, 1)); },
      function () { var a = rnd(1, 5), b = rnd(2, 7), k = rnd(2, 9);
        return q('Ratio ' + a + ':' + b + '. If the first part is ' + a * k + ', what is the second?', b * k); }
    ])(); },
    hard: function () { return pick([
      function () { var r = [rnd(1, 4), rnd(1, 5), rnd(1, 6)], k = rnd(3, 15), t = r[0] + r[1] + r[2], i = rnd(0, 2);
        var names = ['first', 'second', 'third'];
        return q('Share ' + fmt(t * k) + ' in the ratio ' + r.join(':') + '. What is the ' + names[i] + ' share?', r[i] * k); },
      function () { var a = rnd(2, 7), b = rnd(2, 9), k = rnd(3, 12);
        return q('Ratio ' + a + ':' + b + '. If the second part is ' + b * k + ', what is the total?', (a + b) * k); }
    ])(); },
    adult: function () { return pick([
      function () { var a = rnd(3, 9), b = rnd(4, 11); if (gcd(a, b) > 1) b++; return share(a, b, rnd(12, 75), rnd(0, 1)); },
      function () { var a = rnd(2, 9), b = rnd(3, 11), k = rnd(5, 40); if (a === b) b++;
        return q('Ratio ' + a + ':' + b + '. The difference between the parts is ' + fmt(Math.abs(a - b) * k) + '. What is the total?', (a + b) * k); },
      function () { var r = [rnd(2, 7), rnd(2, 8), rnd(2, 9)], k = rnd(10, 60), t = r[0] + r[1] + r[2], i = rnd(0, 2);
        var names = ['first', 'second', 'third'];
        return q('Share ' + fmt(t * k) + ' in the ratio ' + r.join(':') + '. What is the ' + names[i] + ' share?', r[i] * k); },
      function () { // A:B and B:C combine
        var a = rnd(2, 5), b = rnd(2, 5), c = rnd(2, 6), m = rnd(2, 6);
        return q('A:B = ' + a + ':' + b + ' and A is ' + a * m * b + '. If B:C = 1:' + c + ', what is C?', b * m * b * c); }
    ])(); }
  };
  function share(a, b, k, which) {
    var total = (a + b) * k, ans = which === 0 ? a * k : b * k;
    var label = a === b ? (which === 0 ? 'first' : 'second') : (ans === Math.min(a, b) * k ? 'smaller' : 'larger');
    return q('Share ' + fmt(total) + ' in the ratio ' + a + ':' + b + '. What is the ' + label + ' share?', ans);
  }

  // ---------- public API ----------
  function generate(topic, level) {
    var gen = G[topic] && G[topic][level];
    if (!gen) throw new Error('Unknown topic/level: ' + topic + '/' + level);
    var out = gen();
    out.topic = topic; out.level = level;
    return out;
  }

  // Random question from a set of topics, avoiding an immediate repeat of the same text.
  function next(topics, level, prevText) {
    for (var i = 0; i < 10; i++) {
      var x = generate(pick(topics), level);
      if (x.text !== prevText) return x;
    }
    return x;
  }

  // Parse user input to a rational [n, d] or null. Accepts: 12, -3, 0.75, .5, 3/4, 1 1/2, 1,250
  function parse(input) {
    if (input == null) return null;
    var s = String(input).trim().replace(/−/g, '-').replace(/,/g, '').replace(/\s+/g, ' ');
    if (!s) return null;
    var m;
    if ((m = s.match(/^(-?)(\d+) (\d+)\/(\d+)$/))) { // mixed number
      var w = +m[2], n = +m[3], d = +m[4]; if (!d) return null;
      return simplify((m[1] ? -1 : 1) * (w * d + n), d);
    }
    if ((m = s.match(/^(-?\d+)\s?\/\s?(-?\d+)$/))) { if (+m[2] === 0) return null; return simplify(+m[1], +m[2]); }
    if ((m = s.match(/^(-?)(\d*)\.?(\d*)$/)) && (m[2] || m[3])) {
      var dp = m[3].length, scale = Math.pow(10, dp);
      return simplify((m[1] ? -1 : 1) * (+(m[2] || 0) * scale + +(m[3] || 0)), scale);
    }
    return null;
  }

  function check(question, input) {
    var r = parse(input);
    if (!r) return false;
    if (question.format === 'fraction') return r[0] === question.answer[0] && r[1] === question.answer[1];
    return Math.abs(r[0] / r[1] - question.answer) < 1e-9;
  }

  function answerText(question) {
    if (question.format === 'fraction') {
      var a = question.answer; return a[1] === 1 ? String(a[0]) : frac(a[0], a[1]);
    }
    return fmt(question.answer);
  }

  var api = {
    LEVELS: LEVELS, LEVEL_NAMES: LEVEL_NAMES, DEFAULT_LEVEL: DEFAULT_LEVEL,
    TOPICS: TOPICS, TOPIC_NAMES: TOPIC_NAMES,
    generate: generate, next: next, parse: parse, check: check, answerText: answerText
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MathQ = api;
})(this);
