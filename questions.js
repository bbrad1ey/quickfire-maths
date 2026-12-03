/* Question engine for Quickfire Mental Maths.
 * Works in the browser (window.MathQ) and in Node (module.exports).
 *
 * Each question: { topic, level, text, answer, format, method }
 *   format "number":   answer is a number; input accepts decimals or fractions
 *   format "fraction": answer is [numerator, denominator] in lowest terms;
 *                      input accepts any equivalent fraction, mixed number or decimal
 *   method: array of short steps showing a fast mental way to the answer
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
  function lcm(a, b) { return a / gcd(a, b) * b; }
  function simplify(n, d) { if (d < 0) { n = -n; d = -d; } var g = gcd(n, d); return [n / g, d / g]; }
  function round(x) { return Math.round(x * 1e6) / 1e6; }
  function fmt(x) {
    x = round(x);
    var neg = x < 0, s = Math.abs(x).toString();
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '−' : '') + parts.join('.');
  }
  function frac(n, d) { return n + '/' + d; }
  function fracText(f) { return f[1] === 1 ? String(f[0]) : frac(f[0], f[1]); }
  function dec(minI, maxI, dp) { return rnd(minI, maxI) / Math.pow(10, dp); }
  function dps(x) { var s = String(round(x)).split('.')[1]; return s ? s.length : 0; }
  function notInt(x) { return Math.abs(x - Math.round(x)) > 1e-9; }
  var X = ' × ', D = ' ÷ ', M = ' − ';

  function q(text, answer, format, method) {
    return { text: text, answer: answer, format: format || 'number', method: method || [] };
  }

  // ---------- method builders (shared) ----------
  function addMethod(a, b) {
    var ans = a + b, u = b % 10;
    if (b >= 10 && u >= 7) {
      var r = b + (10 - u);
      return ['Round ' + fmt(b) + ' up to ' + fmt(r) + ': ' + fmt(a) + ' + ' + fmt(r) + ' = ' + fmt(a + r) + '.',
              'Take back the ' + (10 - u) + ' you added: ' + fmt(a + r) + M + (10 - u) + ' = ' + fmt(ans) + '.'];
    }
    var steps = [], run = a, place = Math.pow(10, String(b).length - 1), rest = b, parts = [];
    while (place >= 1) {
      var chunk = Math.floor(rest / place) * place;
      if (chunk) { parts.push(fmt(run) + ' + ' + fmt(chunk) + ' = ' + fmt(run + chunk)); run += chunk; }
      rest -= chunk; place /= 10;
    }
    if (parts.length === 1) return ['Add in one go: ' + parts[0] + '.'];
    steps.push('Split ' + fmt(b) + ' by place value and add it in parts, biggest first.');
    steps.push(parts.join(', then ') + '.');
    return steps;
  }
  function subMethod(a, b) {
    var ans = a - b;
    if (ans < 0) {
      return ['The second number is bigger, so the answer is negative.',
              'Work out ' + fmt(b) + M + fmt(a) + ' = ' + fmt(b - a) + ', then make it negative: ' + fmt(ans) + '.'];
    }
    var u = b % 10;
    if (b >= 10 && u >= 7) {
      var r = b + (10 - u);
      return ['Round ' + fmt(b) + ' up to ' + fmt(r) + ': ' + fmt(a) + M + fmt(r) + ' = ' + fmt(a - r) + '.',
              'You took away ' + (10 - u) + ' too many, so add it back: ' + fmt(ans) + '.'];
    }
    if (a - b <= 30 || (a % 100 < b % 100 && a >= 100)) {
      // count up from b
      var nextRound = Math.ceil((b + 1) / 10) * 10, steps = [];
      if (a >= 100 && a - b > 30) nextRound = Math.ceil((b + 1) / 100) * 100;
      if (nextRound > a) nextRound = a;
      var leg1 = nextRound - b, leg2 = a - nextRound;
      steps.push('Count up from ' + fmt(b) + ' to ' + fmt(a) + ' instead of taking away.');
      steps.push(fmt(b) + ' to ' + fmt(nextRound) + ' is ' + fmt(leg1) + (leg2 ? ', and ' + fmt(nextRound) + ' to ' + fmt(a) + ' is ' + fmt(leg2) : '') + '.');
      if (leg2) steps.push(fmt(leg1) + ' + ' + fmt(leg2) + ' = ' + fmt(ans) + '.');
      return steps;
    }
    var run = a, place = Math.pow(10, String(b).length - 1), rest = b, parts = [];
    while (place >= 1) {
      var chunk = Math.floor(rest / place) * place;
      if (chunk) { parts.push(fmt(run) + M + fmt(chunk) + ' = ' + fmt(run - chunk)); run -= chunk; }
      rest -= chunk; place /= 10;
    }
    return ['Take ' + fmt(b) + ' away in parts, biggest first.', parts.join(', then ') + '.'];
  }
  function mulMethod(a, b) {
    var ans = a * b;
    // put the "nicer" special factor in b
    var special = [5, 25, 50, 75, 125, 9, 11, 99, 15];
    if (special.indexOf(a) >= 0 && special.indexOf(b) < 0) { var t = a; a = b; b = t; }
    if (b === 5) return ['× 5 is the same as × 10 then halve.', fmt(a) + X + '10 = ' + fmt(a * 10) + ', half of that is ' + fmt(ans) + '.'];
    if (b === 25) return ['× 25 is the same as × 100 then ÷ 4.', fmt(a) + X + '100 = ' + fmt(a * 100) + ', ÷ 4 = ' + fmt(ans) + '.'];
    if (b === 50) return ['× 50 is the same as × 100 then halve.', fmt(a) + X + '100 = ' + fmt(a * 100) + ', half is ' + fmt(ans) + '.'];
    if (b === 9) return ['× 9 is × 10 minus one lot.', fmt(a) + X + '10 = ' + fmt(a * 10) + ', then ' + fmt(a * 10) + M + fmt(a) + ' = ' + fmt(ans) + '.'];
    if (b === 11 && a < 100) {
      return ['× 11 is × 10 plus one lot.', fmt(a * 10) + ' + ' + fmt(a) + ' = ' + fmt(ans) + '.'];
    }
    if (b === 15) return ['× 15 is × 10 plus half of that again.', fmt(a) + X + '10 = ' + fmt(a * 10) + ', half is ' + fmt(a * 5) + ', together ' + fmt(ans) + '.'];
    if (a % 10 === 0 || b % 10 === 0) {
      var z = a % 10 === 0 ? a : b, o = z === a ? b : a, zz = z, k = 0;
      while (zz % 10 === 0) { zz /= 10; k++; }
      var p = Math.pow(10, k);
      var inner = (zz <= 12 && o <= 12) || zz === 1 || o === 1 ? [] : mulMethod(zz, o);
      return ['Drop the zero' + (k > 1 ? 's' : '') + ' and work out ' + fmt(zz) + X + fmt(o) + ' first.']
        .concat(inner)
        .concat([fmt(zz) + X + fmt(o) + ' = ' + fmt(zz * o) + ', then put the zero' + (k > 1 ? 's' : '') + ' back: ' + fmt(ans) + '.']);
    }
    // halve and double when one side is even and the other ends in 5
    if (a % 10 === 5 && b % 2 === 0 && b > 2) return halveDouble(b, a);
    if (b % 10 === 5 && a % 2 === 0 && a > 2) return halveDouble(a, b);
    // two-digit times something: split the smaller factor
    var big = Math.max(a, b), small = Math.min(a, b);
    if (small < 10) {
      // split the big number by place value
      var hundreds = Math.floor(big / 100) * 100, tens = Math.floor((big % 100) / 10) * 10, units = big % 10;
      if (big % 10 >= 8 || (big % 100 >= 95)) {
        var up = big % 100 >= 95 ? Math.ceil(big / 100) * 100 : Math.ceil(big / 10) * 10;
        return ['Round ' + fmt(big) + ' up to ' + fmt(up) + ' and take off the extra.',
                fmt(up) + X + small + ' = ' + fmt(up * small) + ', minus ' + fmt(up - big) + X + small + ' = ' + fmt((up - big) * small) + ', gives ' + fmt(ans) + '.'];
      }
      var parts = [], sum = [];
      [hundreds, tens, units].forEach(function (c) { if (c) { parts.push(fmt(c) + X + small + ' = ' + fmt(c * small)); sum.push(fmt(c * small)); } });
      return ['Split ' + fmt(big) + ' by place value and multiply each part by ' + small + '.', parts.join(', ') + '.', sum.join(' + ') + ' = ' + fmt(ans) + '.'];
    }
    var su = small % 10, st = small - su;
    if (su >= 8) {
      var r = st + 10;
      return ['Round ' + small + ' up to ' + r + ', then take off the extra.',
              fmt(big) + X + r + ' = ' + fmt(big * r) + ', minus ' + fmt(big) + X + (r - small) + ' = ' + fmt(big * (r - small)) + ', gives ' + fmt(ans) + '.'];
    }
    if (small === big) {
      return ['Split one number into tens and units.', fmt(big) + X + st + ' = ' + fmt(big * st) + ', ' + fmt(big) + X + su + ' = ' + fmt(big * su) + '.', fmt(big * st) + ' + ' + fmt(big * su) + ' = ' + fmt(ans) + '.'];
    }
    return ['Split ' + small + ' into ' + st + ' + ' + su + ' and multiply each by ' + fmt(big) + '.',
            fmt(big) + X + st + ' = ' + fmt(big * st) + (su ? ', ' + fmt(big) + X + su + ' = ' + fmt(big * su) : '') + '.',
            su ? fmt(big * st) + ' + ' + fmt(big * su) + ' = ' + fmt(ans) + '.' : 'So the answer is ' + fmt(ans) + '.'];
  }
  function halveDouble(even, five) {
    var e = even, f = five, steps = [];
    while (e % 2 === 0 && f % 10 === 5) { e /= 2; f *= 2; steps.push(fmt(e) + X + fmt(f)); }
    return ['Halve one number and double the other until it gets easy.',
            fmt(even) + X + fmt(five) + ' = ' + steps.join(' = ') + ' = ' + fmt(even * five) + '.'];
  }
  function divMethod(N, d, k) {
    if (d === 25) return ['÷ 25 is the same as × 4 then ÷ 100.', fmt(N) + X + '4 = ' + fmt(N * 4) + ', ÷ 100 = ' + fmt(k) + '.'];
    if (d === 5) return ['÷ 5 is the same as × 2 then ÷ 10.', fmt(N) + X + '2 = ' + fmt(N * 2) + ', ÷ 10 = ' + fmt(k) + '.'];
    if (d === 4 || d === 8) {
      var h = [], v = N, n = d === 4 ? 2 : 3;
      for (var i = 0; i < n; i++) { v = round(v / 2); h.push(fmt(v)); }
      return ['÷ ' + d + ' is halving ' + (n === 2 ? 'twice' : 'three times') + '.', fmt(N) + ', then ' + h.join(', then ') + '.'];
    }
    if (notInt(k)) return ['Think: ' + d + X + '? = ' + fmt(N) + '.', 'The answer is ' + fmt(k) + '.'];
    var tens = Math.floor(k / 10) * 10, rest = k - tens;
    if (k <= 12 || tens === 0) return ['Use your times tables: ' + fmt(d) + X + fmt(k) + ' = ' + fmt(N) + '.', 'So ' + fmt(N) + D + fmt(d) + ' = ' + fmt(k) + '.'];
    if (k >= 100) {
      var hund = Math.floor(k / 100) * 100, r2 = k - hund;
      return ['Take out big chunks of ' + d + '.',
              fmt(d) + X + fmt(hund) + ' = ' + fmt(d * hund) + ', leaving ' + fmt(N - d * hund) + '.',
              fmt(N - d * hund) + D + d + ' = ' + fmt(r2) + ', so the answer is ' + fmt(hund) + ' + ' + fmt(r2) + ' = ' + fmt(k) + '.'];
    }
    return ['Take out a big chunk of ' + d + ' first.',
            fmt(d) + X + fmt(tens) + ' = ' + fmt(d * tens) + ', leaving ' + fmt(N - d * tens) + '.',
            fmt(N - d * tens) + D + fmt(d) + ' = ' + rest + ', so the answer is ' + tens + ' + ' + rest + ' = ' + fmt(k) + '.'];
  }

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
          return q(fmt(a) + ' + ' + fmt(b) + ' + ' + fmt(c), a + b + c, 'number',
            ['Add two numbers first, then the third.'].concat(addMethod(a, b)).concat(['Then ' + fmt(a + b) + ' + ' + fmt(c) + ' = ' + fmt(a + b + c) + '.'])); }
      ])();
    }
  };
  function pair(a, b) {
    var big = Math.max(a, b), small = Math.min(a, b);
    return q(fmt(a) + ' + ' + fmt(b), a + b, 'number', (big !== a ? ['Start from the bigger number, ' + fmt(big) + '.'] : []).concat(addMethod(big, small)));
  }

  G.subtraction = {
    easy: function () { var a = rnd(5, 20), b = rnd(1, a); return sub(a, b); },
    medium: function () { var a = rnd(30, 99), b = rnd(11, a - 5); return sub(a, b); },
    hard: function () { var a = rnd(200, 999), b = rnd(45, a - 20); return sub(a, b); },
    adult: function () {
      return pick([
        function () { var a = rnd(1000, 9999), b = rnd(255, a - 100); return sub(a, b); },
        function () { var a = rnd(15, 99), b = rnd(a + 10, 250); return sub(a, b); }
      ])();
    }
  };
  function sub(a, b) { return q(fmt(a) + M + fmt(b), a - b, 'number', subMethod(a, b)); }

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
  function mul(a, b) {
    var m = (a <= 12 && b <= 12) ? ['This is a times-table fact: ' + a + X + b + ' = ' + (a * b) + '. Drilling the tables up to 12 × 12 makes these instant.'] : mulMethod(a, b);
    return q(fmt(a) + X + fmt(b), a * b, 'number', m);
  }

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
        return q(fmt(a) + D + d, round(x), 'number', divMethod(a, d, round(x))); }
    ])(); }
  };
  function div(d, k) { return q(fmt(d * k) + D + fmt(d), k, 'number', divMethod(d * k, d, k)); }

  G.fractions = {
    easy: function () { return pick([
      function () { var d = pick([2, 3, 4, 5, 10]), k = rnd(2, 10);
        return q('1/' + d + ' of ' + fmt(d * k), k, 'number', ['1/' + d + ' of a number means divide it by ' + d + '.', fmt(d * k) + D + d + ' = ' + k + '.']); },
      function () { var d = pick([4, 5, 8, 10]), n = rnd(1, d - 2), m = rnd(1, d - n - 1);
        var r = simplify(n + m, d);
        return q(frac(n, d) + ' + ' + frac(m, d), r, 'fraction', sameDenom(n, m, d, '+', r)); }
    ])(); },
    medium: function () { return pick([
      function () { var d = pick([3, 4, 5, 6, 8, 10]), n = rnd(2, d - 1), k = rnd(3, 15);
        var s = simplify(n, d); return fracOf(s[0], s[1], s[1] * k); },
      function () { var d = pick([6, 8, 9, 10, 12]), n = rnd(d + 1, 2 * d - 1), m = rnd(1, n - d);
        var r = simplify(n - m, d);
        return q(frac(n, d) + M + frac(m, d), r, 'fraction', sameDenom(n, m, d, '−', r)); },
      function () { var b = pick([2, 3, 4, 5]), a = rnd(1, b - 1), k = rnd(2, 9);
        var s = simplify(a, b), N = s[0] * k, Dn = s[1] * k, g = gcd(N, Dn);
        return q('Simplify ' + frac(N, Dn), s, 'fraction',
          ['Find the biggest number that divides into both ' + N + ' and ' + Dn + ': it is ' + g + '.',
           'Divide top and bottom by ' + g + ': ' + frac(N, Dn) + ' = ' + frac(s[0], s[1]) + '.']); }
    ])(); },
    hard: function () { return pick([
      function () { return addUnlike(rnd(2, 6), rnd(2, 8), '+'); },
      function () { return addUnlike(rnd(2, 6), rnd(2, 8), '−'); },
      function () { var a = rnd(1, 5), b = rnd(a + 1, 9), c = rnd(1, 5), d = rnd(c + 1, 9);
        return fracMul(a, b, c, d); }
    ])(); },
    adult: function () { return pick([
      function () { return addUnlike(rnd(3, 9), rnd(3, 12), pick(['+', '−'])); },
      function () { var a = rnd(1, 7), b = rnd(a + 1, 9), c = rnd(1, 7), d = rnd(c + 1, 9);
        var r = simplify(a * d, b * c);
        return q(frac(a, b) + D + frac(c, d), r, 'fraction',
          ['Dividing by a fraction is the same as multiplying by it flipped over.',
           frac(a, b) + X + frac(d, c) + ' = ' + frac(a * d, b * c) + (gcd(a * d, b * c) > 1 ? ', which simplifies to ' + fracText(r) : '') + '.']); },
      function () { var d = pick([7, 8, 9, 12, 15, 16]), n = rnd(2, d - 1), k = rnd(4, 25);
        var s = simplify(n, d); return fracOf(s[0], s[1], s[1] * k); },
      function () {
        var w1 = rnd(1, 4), d1 = pick([2, 3, 4]), n1 = rnd(1, d1 - 1);
        var w2 = rnd(1, 3), d2 = pick([3, 4, 5, 6]), n2 = rnd(1, d2 - 1);
        var N = (w1 * d1 + n1) * d2 + (w2 * d2 + n2) * d1, Dn = d1 * d2, r = simplify(N, Dn);
        var L = lcm(d1, d2), fa = n1 * L / d1, fb = n2 * L / d2, fs = fa + fb, W = w1 + w2 + Math.floor(fs / L), rem = simplify(fs % L, L);
        return q(w1 + ' ' + frac(n1, d1) + ' + ' + w2 + ' ' + frac(n2, d2), r, 'fraction',
          ['Add the whole numbers and the fractions separately.',
           'Wholes: ' + w1 + ' + ' + w2 + ' = ' + (w1 + w2) + '. Fractions: ' + frac(fa, L) + ' + ' + frac(fb, L) + ' = ' + frac(fs, L) + '.',
           'Together that is ' + (rem[0] ? W + ' ' + frac(rem[0], rem[1]) : W) + ', or ' + fracText(r) + ' as an improper fraction.']); }
    ])(); }
  };
  function sameDenom(n, m, d, op, r) {
    var top = op === '+' ? n + m : n - m;
    return ['The bottoms match, so just ' + (op === '+' ? 'add' : 'subtract') + ' the tops: ' + n + ' ' + op + ' ' + m + ' = ' + top + '.',
            frac(top, d) + (r[1] !== d ? ' simplifies to ' + fracText(r) : '') + '.'];
  }
  function fracOf(n, d, x) {
    var one = x / d, ans = one * n;
    var steps = ['Divide by the bottom, then multiply by the top.', fmt(x) + D + d + ' = ' + fmt(one) + ', then ' + fmt(one) + X + n + ' = ' + fmt(ans) + '.'];
    if (n === d - 1 && d > 2) steps.push('Quicker: ' + frac(n, d) + ' is the whole minus 1/' + d + ', so ' + fmt(x) + M + fmt(one) + ' = ' + fmt(ans) + '.');
    return q(frac(n, d) + ' of ' + fmt(x), ans, 'number', steps);
  }
  function fracMul(a, b, c, d) {
    var r = simplify(a * c, b * d), g1 = gcd(a, d), g2 = gcd(c, b);
    var steps = ['Multiply the tops together and the bottoms together.'];
    if (g1 > 1 || g2 > 1) {
      steps.push('Cancel first to keep the numbers small' + (g1 > 1 ? ': ' + a + ' and ' + d + ' share ' + g1 : '') + (g2 > 1 ? (g1 > 1 ? ', ' : ': ') + c + ' and ' + b + ' share ' + g2 : '') + '.');
    }
    steps.push(frac(a, b) + X + frac(c, d) + ' = ' + frac(a * c, b * d) + (r[1] !== b * d ? ' = ' + fracText(r) : '') + '.');
    return q(frac(a, b) + X + frac(c, d), r, 'fraction', steps);
  }
  function addUnlike(b, d, op) {
    if (b === d) d = d + 1;
    var a = rnd(1, b - 1 || 1), c = rnd(1, d - 1);
    var N = op === '+' ? a * d + c * b : a * d - c * b;
    if (N <= 0) { var t = [a, b]; a = c; b = d; c = t[0]; d = t[1]; N = a * d - c * b; }
    if (N === 0) return addUnlike(b + 1, d, op);
    var r = simplify(N, b * d), L = lcm(b, d), A = a * L / b, C = c * L / d, top = op === '+' ? A + C : A - C;
    return q(frac(a, b) + ' ' + op + ' ' + frac(c, d), r, 'fraction',
      ['Make the bottoms the same. The smallest number both ' + b + ' and ' + d + ' go into is ' + L + '.',
       frac(a, b) + ' = ' + frac(A, L) + ' and ' + frac(c, d) + ' = ' + frac(C, L) + '.',
       frac(A, L) + ' ' + op + ' ' + frac(C, L) + ' = ' + frac(top, L) + (r[1] !== L ? ' = ' + fracText(r) : '') + '.']);
  }

  G.decimals = {
    easy: function () { return pick([
      function () { var a = dec(1, 9, 1), b = dec(1, 9, 1); return decAddSub(a, b, '+'); },
      function () { var a = dec(10, 50, 1), b = dec(1, 9, 1); return decAddSub(a, b, '−'); }
    ])(); },
    medium: function () { return pick([
      function () { var a = dec(105, 999, 2), b = dec(15, 499, 2); return decAddSub(a, b, '+'); },
      function () { var a = dec(500, 999, 2), b = dec(105, 499, 2); return decAddSub(a, b, '−'); },
      function () { var a = dec(11, 999, 2), m = pick([10, 100]);
        return q(fmt(a) + X + m, round(a * m), 'number', ['× ' + m + ' moves every digit ' + (m === 10 ? 'one place' : 'two places') + ' to the left.', fmt(a) + ' becomes ' + fmt(round(a * m)) + '.']); }
    ])(); },
    hard: function () { return pick([
      function () { var a = dec(11, 99, 1), m = rnd(3, 9); return decMul(a, m); },
      function () { var a = rnd(15, 999), m = pick([10, 100, 1000]), z = String(m).length - 1;
        return q(fmt(a) + D + fmt(m), round(a / m), 'number', ['÷ ' + fmt(m) + ' moves every digit ' + z + ' place' + (z > 1 ? 's' : '') + ' to the right.', fmt(a) + ' becomes ' + fmt(round(a / m)) + '.']); },
      function () { var k = dec(11, 99, 1), d = rnd(3, 9), N = round(k * d);
        return q(fmt(N) + D + d, k, 'number', scaleDiv(N, d, k)); }
    ])(); },
    adult: function () { return pick([
      function () { var a = dec(2, 9, 1), b = dec(2, 9, 1); return decMul(a, b); },
      function () { var a = dec(11, 49, 1), b = dec(11, 29, 1); return decMul(a, b); },
      function () { var d = dec(2, 9, 1), k = rnd(3, 15), N = round(d * k); return q(fmt(N) + D + fmt(d), k, 'number', scaleDiv(N, d, k)); },
      function () { var d = dec(2, 9, 2), k = rnd(4, 25), N = round(d * k); return q(fmt(N) + D + fmt(d), k, 'number', scaleDiv(N, d, k)); }
    ])(); }
  };
  function decAddSub(a, b, op) {
    var p = Math.max(dps(a), dps(b)), s = Math.pow(10, p), A = Math.round(a * s), B = Math.round(b * s);
    var ans = op === '+' ? round(a + b) : round(a - b), unit = p === 1 ? 'tenths' : 'hundredths';
    return q(fmt(a) + ' ' + op + ' ' + fmt(b), ans, 'number',
      ['Work in ' + unit + ' so there are no decimal points: ' + fmt(A) + ' ' + op + ' ' + fmt(B) + ' = ' + fmt(op === '+' ? A + B : A - B) + '.',
       'Put the point back ' + p + ' place' + (p > 1 ? 's' : '') + ' from the right: ' + fmt(ans) + '.']);
  }
  function decMul(a, b) {
    var pa = dps(a), pb = dps(b), A = Math.round(a * Math.pow(10, pa)), B = Math.round(b * Math.pow(10, pb)), p = pa + pb, ans = round(a * b);
    return q(fmt(a) + X + fmt(b), ans, 'number',
      ['Ignore the decimal points and multiply: ' + fmt(A) + X + fmt(B) + ' = ' + fmt(A * B) + '.',
       'There ' + (p === 1 ? 'is 1 decimal place' : 'are ' + p + ' decimal places') + ' in the question, so put ' + p + ' in the answer: ' + fmt(ans) + '.']);
  }
  function scaleDiv(N, d, k) {
    var p = Math.max(dps(N), dps(d)), s = Math.pow(10, p);
    if (dps(d) === 0) {
      var Ns = Math.round(N * 10);
      return ['Divide as if there were no decimal point: ' + fmt(Ns) + D + d + ' = ' + fmt(Ns / d) + '.', 'Then put the point back: ' + fmt(k) + '.'];
    }
    return ['Multiply both numbers by ' + fmt(s) + ' so you are dividing by a whole number. The answer stays the same.',
            fmt(round(N * s)) + D + fmt(round(d * s)) + ' = ' + fmt(k) + '.'];
  }

  // percentages: break p into easy pieces
  var PCT_PARTS = [[100, 'the whole thing'], [50, 'half'], [25, 'a quarter'], [10, '÷ 10'], [5, 'half of 10%'], [2.5, 'half of 5%'], [1, '÷ 100'], [0.5, 'half of 1%']];
  function pctPieces(p, base) {
    var left = p, used = [];
    PCT_PARTS.forEach(function (pp) {
      var n = 0; while (left >= pp[0] - 1e-9) { left = round(left - pp[0]); n++; }
      if (n) used.push({ p: pp[0], n: n, how: pp[1], val: round(base * pp[0] / 100) });
    });
    return used;
  }
  function pctMethod(p, base) {
    var ans = round(p * base / 100);
    if (p === 12.5) return ['12.5% is one eighth.', 'Halve ' + fmt(base) + ' three times: ' + fmt(base / 2) + ', ' + fmt(base / 4) + ', ' + fmt(ans) + '.'];
    if (p === 37.5) return ['37.5% is three eighths.', 'One eighth of ' + fmt(base) + ' is ' + fmt(base / 8) + ', × 3 = ' + fmt(ans) + '.'];
    if (p === 75) return ['75% is three quarters.', 'A quarter of ' + fmt(base) + ' is ' + fmt(base / 4) + ', × 3 = ' + fmt(ans) + '.'];
    var pieces = pctPieces(p, base);
    if (pieces.length === 1 && pieces[0].n === 1) {
      return [p + '% means ' + pieces[0].how + ': ' + fmt(ans) + '.'];
    }
    var steps = [];
    var lines = pieces.map(function (pc) { return (pc.n > 1 ? pc.n + ' × ' : '') + pc.p + '% = ' + (pc.n > 1 ? pc.n + ' × ' + fmt(pc.val) : fmt(pc.val)); });
    var tot = pieces.map(function (pc) { return fmt(round(pc.val * pc.n)); });
    steps.push('Build ' + p + '% from easy pieces: ' + pieces.map(function (pc) { return (pc.n > 1 ? pc.n + ' × ' : '') + pc.p + '%'; }).join(' + ') + '.');
    steps.push(lines.join(', ') + '.');
    steps.push(tot.join(' + ') + ' = ' + fmt(ans) + '.');
    if (base % 100 === 0 && p < 100 && !notInt(p) && base / 100 <= 20) {
      steps.push('Shortcut: ' + p + '% of ' + fmt(base) + ' is the same as ' + p + X + (base / 100) + ' = ' + fmt(ans) + '.');
    }
    return steps;
  }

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
        var up = Math.random() < 0.5, change = round(b * p / 100), ans = up ? b + change : b - change;
        return q((up ? 'Increase ' : 'Decrease ') + fmt(b) + ' by ' + p + '%', ans, 'number',
          ['Find ' + p + '% first, then ' + (up ? 'add it on' : 'take it off') + '.'].concat(pctMethod(p, b)).concat([fmt(b) + (up ? ' + ' : M) + fmt(change) + ' = ' + fmt(ans) + '.'])); },
      function () { var total = pick([20, 25, 40, 50, 80]), part = rnd(1, total - 1);
        var ans = round(part / total * 100), k = 100 / total;
        return q('What % of ' + total + ' is ' + part + '?', ans, 'number',
          ['Scale the total up to 100. ' + total + X + fmt(k) + ' = 100.', 'Do the same to the part: ' + part + X + fmt(k) + ' = ' + fmt(ans) + ', so it is ' + fmt(ans) + '%.']); }
    ])(); },
    adult: function () { return pick([
      function () { var p = pick([17.5, 12.5, 37.5, 2.5, 7.5, 22.5]); return pctOf(p, 40 * rnd(2, 30)); },
      function () { var p = pick([3, 7, 13, 17, 23, 120, 135, 0.5]); return pctOf(p, 100 * rnd(2, 40)); },
      function () {
        var p = pick([10, 20, 25, 40]), orig = 20 * rnd(2, 30), up = Math.random() < 0.5;
        var P = up ? 100 + p : 100 - p, after = round(orig * P / 100), one = round(after / P);
        return q('After a ' + p + '% ' + (up ? 'increase' : 'decrease') + ' the price is ' + fmt(after) + '. What was it before?', orig, 'number',
          [fmt(after) + ' is ' + P + '% of the original price, not 100%.',
           'Find 1%: ' + fmt(after) + D + P + ' = ' + fmt(one) + '.',
           'Then 100%: ' + fmt(one) + X + '100 = ' + fmt(orig) + '.']); },
      function () {
        var b = pick([40, 50, 80, 120, 200, 250]), p = pick([5, 10, 15, 20, 25, 30, 40, 60]), up = Math.random() < 0.5;
        var n = round(b * (up ? 100 + p : 100 - p) / 100); if (notInt(n)) return pctOf(15, 300);
        var ch = Math.abs(n - b);
        return q(fmt(b) + ' to ' + fmt(n) + ' is what % ' + (up ? 'increase' : 'decrease') + '?', p, 'number',
          ['Find the change: ' + fmt(ch) + '.', 'Write it as a fraction of the starting value: ' + fmt(ch) + '/' + fmt(b) + '.',
           'Scale to a percentage: ' + fmt(ch) + D + fmt(b) + X + '100 = ' + p + '%.']); },
      function () { var total = pick([40, 60, 80, 120, 150, 250]), pct = pick([5, 15, 35, 45, 55, 65, 85]);
        var part = round(total * pct / 100); if (notInt(part)) return pctOf(17.5, 400);
        var one = round(total / 100);
        return q(fmt(part) + ' as a % of ' + fmt(total), pct, 'number',
          ['Find 1% of the total: ' + fmt(total) + D + '100 = ' + fmt(one) + '.',
           'How many of those fit into ' + fmt(part) + '? ' + fmt(part) + D + fmt(one) + ' = ' + pct + ', so ' + pct + '%.']); }
    ])(); }
  };
  function pctOf(p, base) { return q(fmt(p) + '% of ' + fmt(base), round(p * base / 100), 'number', pctMethod(p, base)); }

  G.ratios = {
    easy: function () { var a = 1, b = rnd(1, 4), k = rnd(2, 10);
      return share(a, b, k, Math.random() < 0.5 ? 0 : 1); },
    medium: function () { return pick([
      function () { var a = rnd(1, 5), b = rnd(1, 6); if (gcd(a, b) > 1) b = b + 1; return share(a, b, rnd(3, 12), rnd(0, 1)); },
      function () { var a = rnd(1, 5), b = rnd(2, 7), k = rnd(2, 9);
        return q('Ratio ' + a + ':' + b + '. If the first part is ' + a * k + ', what is the second?', b * k, 'number',
          ['Find one part: ' + a * k + D + a + ' = ' + k + '.', 'The second is ' + b + ' parts: ' + b + X + k + ' = ' + b * k + '.']); }
    ])(); },
    hard: function () { return pick([
      function () { return share3([rnd(1, 4), rnd(1, 5), rnd(1, 6)], rnd(3, 15)); },
      function () { var a = rnd(2, 7), b = rnd(2, 9), k = rnd(3, 12);
        return q('Ratio ' + a + ':' + b + '. If the second part is ' + b * k + ', what is the total?', (a + b) * k, 'number',
          ['Find one part: ' + b * k + D + b + ' = ' + k + '.', 'The total is ' + a + ' + ' + b + ' = ' + (a + b) + ' parts: ' + (a + b) + X + k + ' = ' + (a + b) * k + '.']); }
    ])(); },
    adult: function () { return pick([
      function () { var a = rnd(3, 9), b = rnd(4, 11); if (gcd(a, b) > 1) b++; return share(a, b, rnd(12, 75), rnd(0, 1)); },
      function () { var a = rnd(2, 9), b = rnd(3, 11), k = rnd(5, 40); if (a === b) b++;
        var diff = Math.abs(a - b);
        return q('Ratio ' + a + ':' + b + '. The difference between the parts is ' + fmt(diff * k) + '. What is the total?', (a + b) * k, 'number',
          ['The difference is ' + Math.max(a, b) + M + Math.min(a, b) + ' = ' + diff + ' part' + (diff > 1 ? 's' : '') + '.',
           'One part: ' + fmt(diff * k) + D + diff + ' = ' + k + '.',
           'Total is ' + (a + b) + ' parts: ' + (a + b) + X + k + ' = ' + fmt((a + b) * k) + '.']); },
      function () { return share3([rnd(2, 7), rnd(2, 8), rnd(2, 9)], rnd(10, 60)); },
      function () {
        var a = rnd(2, 5), b = rnd(2, 5), c = rnd(2, 6), m = rnd(2, 6), A = a * m * b, B = b * m * b, C = B * c;
        return q('A:B = ' + a + ':' + b + ' and A is ' + A + '. If B:C = 1:' + c + ', what is C?', C, 'number',
          ['From A:B, one part is ' + A + D + a + ' = ' + (A / a) + ', so B = ' + b + X + (A / a) + ' = ' + B + '.',
           'C is ' + c + ' times B: ' + B + X + c + ' = ' + C + '.']); }
    ])(); }
  };
  function share(a, b, k, which) {
    var total = (a + b) * k, ans = which === 0 ? a * k : b * k, mine = which === 0 ? a : b;
    var label = a === b ? (which === 0 ? 'first' : 'second') : (ans === Math.min(a, b) * k ? 'smaller' : 'larger');
    return q('Share ' + fmt(total) + ' in the ratio ' + a + ':' + b + '. What is the ' + label + ' share?', ans, 'number',
      ['Add the parts: ' + a + ' + ' + b + ' = ' + (a + b) + '.',
       'One part: ' + fmt(total) + D + (a + b) + ' = ' + fmt(k) + '.',
       'The ' + label + ' share is ' + mine + ' part' + (mine > 1 ? 's' : '') + ': ' + mine + X + fmt(k) + ' = ' + fmt(ans) + '.']);
  }
  function share3(r, k) {
    var t = r[0] + r[1] + r[2], i = rnd(0, 2), names = ['first', 'second', 'third'];
    return q('Share ' + fmt(t * k) + ' in the ratio ' + r.join(':') + '. What is the ' + names[i] + ' share?', r[i] * k, 'number',
      ['Add the parts: ' + r.join(' + ') + ' = ' + t + '.',
       'One part: ' + fmt(t * k) + D + t + ' = ' + k + '.',
       'The ' + names[i] + ' share is ' + r[i] + ' part' + (r[i] > 1 ? 's' : '') + ': ' + r[i] + X + k + ' = ' + fmt(r[i] * k) + '.']);
  }

  // ---------- public API ----------
  function generate(topic, level) {
    var gen = G[topic] && G[topic][level];
    if (!gen) throw new Error('Unknown topic/level: ' + topic + '/' + level);
    var out = gen();
    out.topic = topic; out.level = level;
    return out;
  }
  function next(topics, level, prevText) {
    for (var i = 0; i < 10; i++) {
      var x = generate(pick(topics), level);
      if (x.text !== prevText) return x;
    }
    return x;
  }
  function parse(input) {
    if (input == null) return null;
    var s = String(input).trim().replace(/−/g, '-').replace(/,/g, '').replace(/\s+/g, ' ');
    if (!s) return null;
    var m;
    if ((m = s.match(/^(-?)(\d+) (\d+)\/(\d+)$/))) {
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
    if (question.format === 'fraction') return fracText(question.answer);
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
