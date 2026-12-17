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

  function tt(a, b) { return a <= 12 && b <= 12 && !notInt(a) && !notInt(b); }
  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  // ---------- addition ----------
  function addMethod(a, b) {
    var ans = a + b, ua = a % 10, ub = b % 10;
    // adding 9, 99, 999 (or a number just under a round hundred / thousand)
    var near = nearRoundUp(b);
    if (near) {
      return ['Round ' + fmt(b) + ' up to ' + fmt(near) + ': ' + fmt(a) + ' + ' + fmt(near) + ' = ' + fmt(a + near) + '.',
              'Take back the extra ' + fmt(near - b) + ': ' + fmt(a + near) + M + fmt(near - b) + ' = ' + fmt(ans) + '.'];
    }
    near = nearRoundUp(a);
    if (near) {
      return ['Round ' + fmt(a) + ' up to ' + fmt(near) + ': ' + fmt(near) + ' + ' + fmt(b) + ' = ' + fmt(near + b) + '.',
              'Take back the extra ' + fmt(near - a) + ': ' + fmt(near + b) + M + fmt(near - a) + ' = ' + fmt(ans) + '.'];
    }
    // make a round number by moving a few units across (48 + 37 = 50 + 35)
    if (a >= 10 && b >= 10 && ua >= 7 && ub >= 10 - ua) {
      var g = 10 - ua;
      return ['Make a round number: move ' + g + ' from ' + fmt(b) + ' over to ' + fmt(a) + '.',
              fmt(a) + ' + ' + g + ' = ' + fmt(a + g) + ' and ' + fmt(b) + M + g + ' = ' + fmt(b - g) + '.',
              fmt(a + g) + ' + ' + fmt(b - g) + ' = ' + fmt(ans) + '.'];
    }
    if (a >= 10 && b >= 10 && ub >= 7 && ua >= 10 - ub) {
      var h = 10 - ub;
      return ['Make a round number: move ' + h + ' from ' + fmt(a) + ' over to ' + fmt(b) + '.',
              fmt(b) + ' + ' + h + ' = ' + fmt(b + h) + ' and ' + fmt(a) + M + h + ' = ' + fmt(a - h) + '.',
              fmt(a - h) + ' + ' + fmt(b + h) + ' = ' + fmt(ans) + '.'];
    }
    // add the smaller number on in parts, biggest place first
    var run = a, place = Math.pow(10, String(b).length - 1), rest = b, parts = [];
    while (place >= 1) {
      var chunk = Math.floor(rest / place) * place;
      if (chunk) { parts.push(fmt(run) + ' + ' + fmt(chunk) + ' = ' + fmt(run + chunk)); run += chunk; }
      rest -= chunk; place /= 10;
    }
    if (parts.length === 1) return ['Add in one go: ' + parts[0] + '.'];
    return ['Keep ' + fmt(a) + ' whole and add ' + fmt(b) + ' on in parts, biggest first.', parts.join(', then ') + '.'];
  }
  // 9, 19, 29 ... 98, 99, 198, 999, 1998 etc: the round number just above, if it is close
  function nearRoundUp(x) {
    if (x >= 90 && x % 1000 >= 995) return Math.ceil(x / 1000) * 1000;
    if (x >= 90 && x % 100 >= 98) return Math.ceil(x / 100) * 100;
    if (x >= 9 && x % 10 === 9) return x + 1;
    return 0;
  }

  // ---------- subtraction ----------
  function subMethod(a, b) {
    var ans = a - b;
    if (ans < 0) {
      return ['The second number is bigger, so the answer will be negative.',
              'Work out ' + fmt(b) + M + fmt(a) + ' = ' + fmt(b - a) + ', then make it negative: ' + fmt(ans) + '.'];
    }
    if (a <= 20) return [b === a ? 'Anything take away itself is 0.' : 'Quick fact: ' + a + M + b + ' = ' + ans + '. If it is not instant, count up from ' + b + ' to ' + a + '.'];
    // no borrowing anywhere: subtract column by column from the left
    if (b >= 100 && noBorrow(a, b)) {
      var place = Math.pow(10, String(a).length - 1), bits = [];
      for (; place >= 1; place /= 10) {
        var da = Math.floor(a / place) % 10, db = Math.floor(b / place) % 10;
        if (da || db) bits.push(fmt(da * place) + M + fmt(db * place) + ' = ' + fmt((da - db) * place));
      }
      return ['No borrowing is needed, so subtract from the left, one place at a time.', bits.join(', ') + '.',
              'Put them together: ' + fmt(ans) + '.'];
    }
    // b is just under a round number: subtract the round number, then add back (753 − 298)
    var near = nearRoundUp(b);
    if (near && near <= a) {
      return ['Round ' + fmt(b) + ' up to ' + fmt(near) + ': ' + fmt(a) + M + fmt(near) + ' = ' + fmt(a - near) + '.',
              'You took away ' + fmt(near - b) + ' too many, so add ' + (near - b === 1 ? 'it' : 'them') + ' back: ' + fmt(a - near) + ' + ' + fmt(near - b) + ' = ' + fmt(ans) + '.'];
    }
    // just above a round hundred / thousand: take the round number away, then the little bit
    if (b >= 100 && b % 100 <= 3 && b % 100) {
      var low = b - b % 100;
      return ['Take away ' + fmt(low) + ' first: ' + fmt(a) + M + fmt(low) + ' = ' + fmt(a - low) + '.',
              'Then the extra ' + (b % 100) + ': ' + fmt(a - low) + M + (b % 100) + ' = ' + fmt(ans) + '.'];
    }
    // round starting number (2,000 − 763) or the two numbers are close: count up
    if ((a % 100 === 0 && a >= 100) || ans <= 40 || (a >= 100 && ans <= a / 6)) {
      return countUp(b, a);
    }
    var u = b % 10;
    if (b >= 10 && u >= 7) {
      var r = b + (10 - u);
      return ['Round ' + fmt(b) + ' up to ' + fmt(r) + ': ' + fmt(a) + M + fmt(r) + ' = ' + fmt(a - r) + '.',
              'You took away ' + (10 - u) + ' too many, so add them back: ' + fmt(a - r) + ' + ' + (10 - u) + ' = ' + fmt(ans) + '.'];
    }
    var run = a, pl = Math.pow(10, String(b).length - 1), rest = b, parts = [];
    while (pl >= 1) {
      var chunk = Math.floor(rest / pl) * pl;
      if (chunk) { parts.push(fmt(run) + M + fmt(chunk) + ' = ' + fmt(run - chunk)); run -= chunk; }
      rest -= chunk; pl /= 10;
    }
    return ['Take ' + fmt(b) + ' away in parts, biggest first.', parts.join(', then ') + '.'];
  }
  function noBorrow(a, b) {
    for (var p = 1; p <= b; p *= 10) if (Math.floor(a / p) % 10 < Math.floor(b / p) % 10) return false;
    return true;
  }
  // count up from lo to hi in friendly jumps
  function countUp(lo, hi) {
    var jumps = [], at = lo;
    [10, 100, 1000].forEach(function (step) {
      var nxt = Math.ceil(at / step) * step;
      if (nxt > at && nxt <= hi && (nxt - at) < step) { jumps.push([at, nxt]); at = nxt; }
    });
    if (at < hi) jumps.push([at, hi]);
    var said = jumps.map(function (j) { return fmt(j[0]) + ' to ' + fmt(j[1]) + ' is ' + fmt(j[1] - j[0]); });
    var steps = ['Count up from ' + fmt(lo) + ' to ' + fmt(hi) + ' instead of taking away.', said.join(', ') + '.'];
    if (jumps.length > 1) steps.push('Add the jumps: ' + jumps.map(function (j) { return fmt(j[1] - j[0]); }).join(' + ') + ' = ' + fmt(hi - lo) + '.');
    return steps;
  }

  // ---------- multiplication ----------
  var MUL_ORDER = [25, 50, 75, 125, 99, 101, 5, 15, 11, 12, 9, 2, 4, 8];
  function mulMethod(a, b) {
    var ans = a * b;
    if (a === b) return squareMethod(a);
    if (a === 10 || a === 100 || a === 1000) { var t0 = a; a = b; b = t0; }
    if (b === 10 || b === 100 || b === 1000) {
      var z0 = String(b).length - 1;
      return ['× ' + fmt(b) + ' just adds ' + (z0 === 1 ? 'a zero' : z0 + ' zeros') + ': ' + fmt(ans) + '.'];
    }
    // × 50 straight: × 100 then halve
    if ((b === 50 && a % 10) || (a === 50 && b % 10)) return special(a === 50 ? b : a, 50);
    // trailing zeros: drop them, multiply, put them back
    if (a % 10 === 0 || b % 10 === 0) {
      var a0 = a, b0 = b, k = 0;
      while (a0 % 10 === 0) { a0 /= 10; k++; }
      while (b0 % 10 === 0) { b0 /= 10; k++; }
      var zs = k === 1 ? 'the zero' : 'the ' + k + ' zeros';
      var inner = (tt(a0, b0) || a0 === 1 || b0 === 1) ? [] : mulMethod(a0, b0);
      return ['Drop ' + zs + ' and work out ' + fmt(a0) + X + fmt(b0) + ' first.']
        .concat(inner)
        .concat([fmt(a0) + X + fmt(b0) + ' = ' + fmt(a0 * b0) + ', then put ' + zs + ' back: ' + fmt(ans) + '.']);
    }
    var ia = MUL_ORDER.indexOf(a), ib = MUL_ORDER.indexOf(b);
    if (ia >= 0 || ib >= 0) {
      var sp = (ib >= 0 && (ia < 0 || ib <= ia)) ? special(a, b) : special(b, a);
      if (sp) return sp;
    }
    var big = Math.max(a, b), small = Math.min(a, b), d = big - small;
    // close together around a round number: (m + d)(m − d) = m² − d²
    if (small >= 10 && d % 2 === 0 && d <= 12 && ((big + small) / 2) % 10 === 0) {
      var m = (big + small) / 2, h = d / 2;
      return ['Both numbers are ' + h + ' away from ' + fmt(m) + ', so use (' + fmt(m) + ' + ' + h + ')(' + fmt(m) + M + h + ') = ' + fmt(m) + '²' + M + h + '².',
              fmt(m) + '² = ' + fmt(m * m) + ' and ' + h + '² = ' + h * h + '.',
              fmt(m * m) + M + (h * h) + ' = ' + fmt(ans) + '.'];
    }
    // same tens digit, units add to 10 (43 × 47)
    if (big < 100 && small >= 10 && Math.floor(big / 10) === Math.floor(small / 10) && (big % 10) + (small % 10) === 10) {
      var t = Math.floor(big / 10), u1 = small % 10, u2 = big % 10;
      return ['Same tens digit and the units add to 10, so there is a shortcut.',
              'Tens digit times the next number up: ' + t + X + (t + 1) + ' = ' + t * (t + 1) + '. Units multiplied: ' + u1 + X + u2 + ' = ' + (u1 * u2 < 10 ? '0' : '') + u1 * u2 + '.',
              'Write them side by side: ' + fmt(ans) + '.'];
    }
    // halve one number and double the other (35 × 16 = 70 × 8)
    if (a % 10 === 5 && b % 2 === 0 && b > 2) return halveDouble(b, a);
    if (b % 10 === 5 && a % 2 === 0 && a > 2) return halveDouble(a, b);
    if (small < 10) {
      if (big % 10 >= 8 || big % 100 >= 95) {
        var up = big % 100 >= 95 ? Math.ceil(big / 100) * 100 : Math.ceil(big / 10) * 10;
        return ['Round ' + fmt(big) + ' up to ' + fmt(up) + ', then take off the extra.',
                fmt(up) + X + small + ' = ' + fmt(up * small) + ', and ' + fmt(up - big) + X + small + ' = ' + fmt((up - big) * small) + '.',
                fmt(up * small) + M + fmt((up - big) * small) + ' = ' + fmt(ans) + '.'];
      }
      if (big < 100 && (small === 3 || small === 6 || small === 7)) return special(big, small);
      var hundreds = Math.floor(big / 100) * 100, tens = Math.floor((big % 100) / 10) * 10, units = big % 10, parts = [], sum = [];
      [hundreds, tens, units].forEach(function (c) { if (c) { parts.push(fmt(c) + X + small + ' = ' + fmt(c * small)); sum.push(fmt(c * small)); } });
      return ['Split ' + fmt(big) + ' by place value and multiply each part by ' + small + '.', parts.join(', ') + '.', sum.join(' + ') + ' = ' + fmt(ans) + '.'];
    }
    // round a number ending in 9 or 8 up to the next ten
    var r9 = a % 10 === 9 ? a : b % 10 === 9 ? b : a % 10 === 8 ? a : b % 10 === 8 ? b : 0;
    if (r9) {
      var other = r9 === a ? b : a, rr = r9 + (10 - r9 % 10), extra = rr - r9;
      return ['Round ' + fmt(r9) + ' up to ' + fmt(rr) + ', then take off the extra ' + plural(extra, 'lot') + ' of ' + fmt(other) + '.',
              fmt(other) + X + fmt(rr) + ' = ' + fmt(other * rr) + ', and ' + fmt(other) + X + extra + ' = ' + fmt(other * extra) + '.',
              fmt(other * rr) + M + fmt(other * extra) + ' = ' + fmt(ans) + '.'];
    }
    var su = small % 10, st = small - su;
    return ['Split ' + small + ' into ' + st + ' + ' + su + ' and multiply each part by ' + fmt(big) + '.',
            fmt(big) + X + st + ' = ' + fmt(big * st) + ', ' + fmt(big) + X + su + ' = ' + fmt(big * su) + '.',
            fmt(big * st) + ' + ' + fmt(big * su) + ' = ' + fmt(ans) + '.'];
  }
  // x × m where m is a "nice" multiplier
  function special(x, m) {
    var ans = x * m;
    switch (m) {
      case 2: return ['× 2 is just doubling: double ' + fmt(x) + ' is ' + fmt(ans) + '.'];
      case 3: return ['× 3 is double plus one more lot.', fmt(x) + ' + ' + fmt(x) + ' = ' + fmt(2 * x) + ', then ' + fmt(2 * x) + ' + ' + fmt(x) + ' = ' + fmt(ans) + '.'];
      case 4: return ['× 4 is doubling twice.', fmt(x) + ', then ' + fmt(2 * x) + ', then ' + fmt(ans) + '.'];
      case 6: return ['× 6 is × 3 then double.', fmt(x) + X + '3 = ' + fmt(3 * x) + ', and double ' + fmt(3 * x) + ' is ' + fmt(ans) + '.'];
      case 7: return ['× 7 is × 5 plus × 2.', fmt(x) + X + '5 = ' + fmt(5 * x) + ' and ' + fmt(x) + X + '2 = ' + fmt(2 * x) + '.', fmt(5 * x) + ' + ' + fmt(2 * x) + ' = ' + fmt(ans) + '.'];
      case 8: return ['× 8 is doubling three times.', fmt(x) + ', then ' + fmt(2 * x) + ', then ' + fmt(4 * x) + ', then ' + fmt(ans) + '.'];
      case 5: return x % 2 === 0
        ? ['× 5 is half of × 10.', 'Half of ' + fmt(x) + ' is ' + fmt(x / 2) + ', then ' + fmt(x / 2) + X + '10 = ' + fmt(ans) + '.']
        : ['× 5 is × 10 then halve.', fmt(x) + X + '10 = ' + fmt(x * 10) + ', and half of that is ' + fmt(ans) + '.'];
      case 9: return ['× 9 is × 10 minus one lot.', fmt(x) + X + '10 = ' + fmt(x * 10) + ', then ' + fmt(x * 10) + M + fmt(x) + ' = ' + fmt(ans) + '.'];
      case 11: return ['× 11 is × 10 plus one lot.', fmt(x) + X + '10 = ' + fmt(x * 10) + ', then ' + fmt(x * 10) + ' + ' + fmt(x) + ' = ' + fmt(ans) + '.'];
      case 12: return ['× 12 is × 10 plus × 2.', fmt(x) + X + '10 = ' + fmt(x * 10) + ' and ' + fmt(x) + X + '2 = ' + fmt(x * 2) + '.', fmt(x * 10) + ' + ' + fmt(x * 2) + ' = ' + fmt(ans) + '.'];
      case 15: return ['× 15 is × 10 plus half of that again.', fmt(x) + X + '10 = ' + fmt(x * 10) + ', half of that is ' + fmt(x * 5) + '.', fmt(x * 10) + ' + ' + fmt(x * 5) + ' = ' + fmt(ans) + '.'];
      case 25: return x % 4 === 0
        ? ['× 25 is × 100 then ÷ 4, so do the ÷ 4 first.', fmt(x) + D + '4 = ' + fmt(x / 4) + ', then ' + fmt(x / 4) + X + '100 = ' + fmt(ans) + '.']
        : ['× 25 is × 100 then ÷ 4 (halve twice).', fmt(x) + X + '100 = ' + fmt(x * 100) + ', halve: ' + fmt(x * 50) + ', halve again: ' + fmt(ans) + '.'];
      case 50: return x % 2 === 0
        ? ['× 50 is × 100 then halve, so halve first.', 'Half of ' + fmt(x) + ' is ' + fmt(x / 2) + ', then ' + fmt(x / 2) + X + '100 = ' + fmt(ans) + '.']
        : ['× 50 is × 100 then halve.', fmt(x) + X + '100 = ' + fmt(x * 100) + ', and half of that is ' + fmt(ans) + '.'];
      case 75: return x % 4 === 0
        ? ['× 75 is three quarters of × 100.', fmt(x) + D + '4 = ' + fmt(x / 4) + ', ' + fmt(x / 4) + X + '3 = ' + fmt(3 * x / 4) + ', then ' + fmt(3 * x / 4) + X + '100 = ' + fmt(ans) + '.']
        : ['× 75 is × 3 then × 25.', fmt(x) + X + '3 = ' + fmt(3 * x) + ', then ' + fmt(3 * x) + X + '100 = ' + fmt(300 * x) + ', and ' + fmt(300 * x) + D + '4 = ' + fmt(ans) + '.'];
      case 99: return ['× 99 is × 100 minus one lot.', fmt(x) + X + '100 = ' + fmt(x * 100) + ', then ' + fmt(x * 100) + M + fmt(x) + ' = ' + fmt(ans) + '.'];
      case 101: return ['× 101 is × 100 plus one lot.', fmt(x) + X + '100 = ' + fmt(x * 100) + ', then ' + fmt(x * 100) + ' + ' + fmt(x) + ' = ' + fmt(ans) + '.'];
      case 125: return x % 8 === 0
        ? ['× 125 is × 1,000 then ÷ 8, so do the ÷ 8 first.', fmt(x) + D + '8 = ' + fmt(x / 8) + ', then ' + fmt(x / 8) + X + '1,000 = ' + fmt(ans) + '.']
        : ['× 125 is × 1,000 then ÷ 8 (halve three times).', fmt(x) + X + '1,000 = ' + fmt(x * 1000) + ', then ' + fmt(x * 500) + ', ' + fmt(x * 250) + ', ' + fmt(ans) + '.'];
    }
    return null;
  }
  function squareMethod(n) {
    var ans = n * n, d;
    if (n % 10 === 5) {
      var t = (n - 5) / 10;
      return ['Squaring a number ending in 5: multiply ' + t + ' by the next number up, then write 25 on the end.',
              t + X + (t + 1) + ' = ' + t * (t + 1) + ', with 25 on the end: ' + fmt(ans) + '.'];
    }
    if (n >= 90 && n <= 110 && n !== 100) return nearSquare(n, 100);
    if (n >= 40 && n <= 60 && n !== 50) return nearSquare(n, 50);
    if (n % 10 === 1) {
      var lo = n - 1;
      return [fmt(lo) + '² = ' + fmt(lo * lo) + '. To get ' + n + '², add ' + lo + ' and ' + n + '.',
              fmt(lo * lo) + ' + ' + lo + ' + ' + n + ' = ' + fmt(ans) + '.'];
    }
    if (n % 10 === 9) {
      var hi = n + 1;
      return [fmt(hi) + '² = ' + fmt(hi * hi) + '. To get ' + n + '², take away ' + hi + ' and ' + n + '.',
              fmt(hi * hi) + M + hi + M + n + ' = ' + fmt(ans) + '.'];
    }
    d = n % 10 <= 5 ? n % 10 : n % 10 - 10;
    var ad = Math.abs(d), r = n - d, o = n + d;
    return ['Move ' + n + ' to the nearest ten (' + r + ') and the same distance the other way (' + o + '), then add ' + ad + '².',
            fmt(r) + X + fmt(o) + ' = ' + fmt(r * o) + ', and ' + ad + '² = ' + ad * ad + '.',
            fmt(r * o) + ' + ' + ad * ad + ' = ' + fmt(ans) + '.'];
  }
  function nearSquare(n, base) {
    var d = n - base, ad = Math.abs(d), sgn = d > 0 ? ' + ' : M, mid = 2 * base * ad;
    return ['Use (' + base + sgn + ad + ')² = ' + base + '²' + sgn + '2 × ' + base + ' × ' + ad + ' + ' + ad + '².',
            base + '² = ' + fmt(base * base) + ', 2' + X + base + X + ad + ' = ' + fmt(mid) + ', ' + ad + '² = ' + ad * ad + '.',
            fmt(base * base) + sgn + fmt(mid) + ' + ' + ad * ad + ' = ' + fmt(n * n) + '.'];
  }
  function halveDouble(even, five) {
    var e = even, f = five, steps = [];
    while (e % 2 === 0 && f % 10 === 5) { e /= 2; f *= 2; steps.push(fmt(e) + X + fmt(f)); }
    return ['Halve one number and double the other until it gets easy.',
            fmt(even) + X + fmt(five) + ' = ' + steps.join(' = ') + ' = ' + fmt(even * five) + '.'];
  }

  // ---------- division ----------
  function divMethod(N, d, k) {
    if (tt(d, k)) return ['Use your times tables: ' + fmt(d) + X + fmt(k) + ' = ' + fmt(N) + ', so the answer is ' + fmt(k) + '.'];
    if (d === 2) return ['÷ 2 is halving: half of ' + fmt(N) + ' is ' + fmt(k) + '.'];
    if (d === 10 || d === 100 || d === 1000) {
      var z = String(d).length - 1;
      return ['÷ ' + fmt(d) + ' moves every digit ' + plural(z, 'place') + ' to the right: ' + fmt(k) + '.'];
    }
    if (d === 4 || d === 8 || d === 16) {
      var h = [], v = N, n = d === 4 ? 2 : d === 8 ? 3 : 4;
      for (var i = 0; i < n; i++) { v = round(v / 2); h.push(fmt(v)); }
      return ['÷ ' + d + ' is halving ' + ['', '', 'twice', 'three times', 'four times'][n] + '.', fmt(N) + ', then ' + h.join(', then ') + '.'];
    }
    if (d === 5) return ['÷ 5 is the same as × 2 then ÷ 10.', fmt(N) + X + '2 = ' + fmt(N * 2) + ', then ' + fmt(N * 2) + D + '10 = ' + fmt(k) + '.'];
    if (d === 20) return ['÷ 20 is halve then ÷ 10.', 'Half of ' + fmt(N) + ' is ' + fmt(N / 2) + ', then ' + fmt(N / 2) + D + '10 = ' + fmt(k) + '.'];
    if (d === 25) return ['÷ 25 is the same as × 4 then ÷ 100.', fmt(N) + X + '4 = ' + fmt(N * 4) + ', then ' + fmt(N * 4) + D + '100 = ' + fmt(k) + '.'];
    if (d === 50) return ['÷ 50 is the same as × 2 then ÷ 100.', fmt(N) + X + '2 = ' + fmt(N * 2) + ', then ' + fmt(N * 2) + D + '100 = ' + fmt(k) + '.'];
    if (d === 125) return ['÷ 125 is the same as × 8 then ÷ 1,000.', fmt(N) + X + '8 = ' + fmt(N * 8) + ', then ' + fmt(N * 8) + D + '1,000 = ' + fmt(k) + '.'];
    if (notInt(N) || notInt(k)) return ['Think: ' + fmt(d) + X + '? = ' + fmt(N) + '.', fmt(d) + X + fmt(k) + ' = ' + fmt(N) + ', so the answer is ' + fmt(k) + '.'];
    // both end in zero: drop a zero from each
    if (d % 10 === 0 && N % 10 === 0) {
      return ['Drop a zero from both numbers: ' + fmt(N) + D + fmt(d) + ' is the same as ' + fmt(N / 10) + D + fmt(d / 10) + '.'].concat(divMethod(N / 10, d / 10, k));
    }
    // odd multiple of 5 (15, 35, 45): double both so the divisor ends in 0
    if (d % 5 === 0 && d % 2 === 1) {
      return ['Double both numbers so you divide by a multiple of 10: ' + fmt(N) + D + d + ' = ' + fmt(2 * N) + D + (2 * d) + ' = ' + fmt(N / 5) + D + (d / 5) + '.']
        .concat(divMethod(N / 5, d / 5, k));
    }
    // even divisor: halve both (or halve first, then use a times table)
    if (d % 2 === 0) {
      var m = 0, r = d;
      while (r % 2 === 0) { r /= 2; m++; }
      if (r <= 9 && r > 1) {
        var vals = [], w = N;
        for (var j = 0; j < m; j++) { w = w / 2; vals.push(fmt(w)); }
        return ['Break ÷ ' + d + ' into ' + (m === 1 ? 'halve' : 'halve ' + ['', '', 'twice', 'three times', 'four times'][m]) + ', then ÷ ' + r + '.',
                'Halve: ' + fmt(N) + ' → ' + vals.join(' → ') + '.',
                fmt(w) + D + r + ' = ' + fmt(k) + chunkHint(w, r, k) + '.'];
      }
      return ['Halve both numbers: ' + fmt(N) + D + d + ' is the same as ' + fmt(N / 2) + D + (d / 2) + '.'].concat(divMethod(N / 2, d / 2, k));
    }
    if (d <= 9) return [fmt(N) + D + d + ' = ' + fmt(k) + chunkHint(N, d, k) + '.'];
    // use nearby multiples (chunking)
    var tens = Math.floor(k / 10) * 10, rest = k - tens;
    if (k >= 100) {
      var hund = Math.floor(k / 100) * 100, r2 = k - hund;
      return ['Take out big chunks of ' + d + '.',
              fmt(d) + X + fmt(hund) + ' = ' + fmt(d * hund) + ', leaving ' + fmt(N - d * hund) + '.',
              fmt(N - d * hund) + D + d + ' = ' + fmt(r2) + ', so the answer is ' + fmt(hund) + ' + ' + fmt(r2) + ' = ' + fmt(k) + '.'];
    }
    if (tens === 0) return ['Think: ' + fmt(d) + X + '? = ' + fmt(N) + '. ' + fmt(d) + X + fmt(k) + ' = ' + fmt(N) + '.'];
    return ['Use a nearby multiple of ' + d + ': ' + fmt(d) + X + fmt(tens) + ' = ' + fmt(d * tens) + ', leaving ' + fmt(N - d * tens) + '.',
            fmt(N - d * tens) + D + fmt(d) + ' = ' + rest + ', so the answer is ' + tens + ' + ' + rest + ' = ' + fmt(k) + '.'];
  }
  // " (3 × 70 = 210 and 3 × 8 = 24)" for a single-digit divisor with a big answer
  function chunkHint(N, d, k) {
    if (k <= 12 || notInt(k)) return '';
    var t = Math.floor(k / 10) * 10, u = k - t;
    return ' (' + d + X + t + ' = ' + fmt(d * t) + (u ? ' and ' + d + X + u + ' = ' + fmt(d * u) : '') + ')';
  }

  // ---------- generators by topic ----------
  var G = {};

  G.addition = {
    easy: function () { return pair(rnd(2, 20), rnd(2, 20)); },
    medium: function () { return pair(rnd(12, 99), rnd(12, 99)); },
    hard: function () { return pick([
      function () { return pair(rnd(105, 999), rnd(25, 999)); },
      function () { return pair(rnd(105, 999), pick([99, 199, 299, 98, 198, 49, 59, 79])); }
    ])(); },
    adult: function () {
      return pick([
        function () { return pair(rnd(1050, 9999), rnd(250, 4999)); },
        function () { return pair(rnd(1050, 9999), 1000 * rnd(1, 4) - rnd(1, 3)); },
        function () { var a = rnd(105, 999), b = rnd(105, 999), c = rnd(15, 99); return add3(a, b, c); },
        function () { return addPairs(); }
      ])();
    }
  };
  function pair(a, b) {
    var big = Math.max(a, b), small = Math.min(a, b);
    return q(fmt(a) + ' + ' + fmt(b), a + b, 'number', (big !== a ? ['Start from the bigger number, ' + fmt(big) + '.'] : []).concat(addMethod(big, small)));
  }
  function add3(a, b, c) {
    var nums = [a, b, c], first = [0, 1], best = null;
    // look for two numbers whose units make 10
    [[0, 2], [1, 2], [0, 1]].forEach(function (pr) { if (!best && (nums[pr[0]] + nums[pr[1]]) % 10 === 0) best = pr; });
    if (best) first = best;
    var x = nums[first[0]], y = nums[first[1]], z = nums[3 - first[0] - first[1]];
    var steps = best
      ? ['Pair up the numbers that make a round number: ' + fmt(x) + ' + ' + fmt(y) + ' = ' + fmt(x + y) + '.']
      : ['Add two numbers first, then the third.'].concat(addMethod(Math.max(x, y), Math.min(x, y)));
    steps.push('Then ' + fmt(x + y) + ' + ' + fmt(z) + ' = ' + fmt(a + b + c) + '.');
    return q(fmt(a) + ' + ' + fmt(b) + ' + ' + fmt(c), a + b + c, 'number', steps);
  }
  function addPairs() {
    function mk() { var x = rnd(12, 48), R = 10 * rnd(Math.ceil((x + 12) / 10), 13); return [x, R - x, R]; }
    var p1 = mk(), p2 = mk(), order = [p1[0], p2[0], p1[1], p2[1]];
    var tot = p1[2] + p2[2];
    return q(order.map(fmt).join(' + '), tot, 'number',
      ['Pair up numbers whose units make 10.',
       fmt(p1[0]) + ' + ' + fmt(p1[1]) + ' = ' + fmt(p1[2]) + ' and ' + fmt(p2[0]) + ' + ' + fmt(p2[1]) + ' = ' + fmt(p2[2]) + '.',
       fmt(p1[2]) + ' + ' + fmt(p2[2]) + ' = ' + fmt(tot) + '.']);
  }

  G.subtraction = {
    easy: function () { var a = rnd(5, 20), b = rnd(1, a); return sub(a, b); },
    medium: function () { var a = rnd(30, 99), b = rnd(11, a - 5); return sub(a, b); },
    hard: function () { return pick([
      function () { var a = rnd(200, 999), b = rnd(45, a - 20); return sub(a, b); },
      function () { var a = rnd(400, 999), b = 100 * rnd(2, Math.floor(a / 100) - 1) - rnd(1, 3); return sub(a, b); },
      function () { var a = 100 * rnd(3, 10), b = rnd(105, a - 15); return sub(a, b); }
    ])(); },
    adult: function () {
      return pick([
        function () { var a = rnd(1000, 9999), b = rnd(255, a - 100); return sub(a, b); },
        function () { var a = 1000 * rnd(1, 9), b = rnd(250, a - 50); return sub(a, b); },
        function () { var a = rnd(1500, 9999), b = pick([99, 999, 199, 499, 998, 1999, 2998]); return sub(a, b); },
        function () { var a = rnd(15, 99), b = rnd(a + 10, 250); return sub(a, b); }
      ])();
    }
  };
  function sub(a, b) { return q(fmt(a) + M + fmt(b), a - b, 'number', subMethod(a, b)); }

  G.multiplication = {
    easy: function () { return mul(rnd(2, 10), rnd(2, 10)); },
    medium: function () { return pick([
      function () { return mul(rnd(2, 12), rnd(2, 12)); },
      function () { return mul(rnd(13, 49), rnd(2, 9)); },
      function () { return mul(rnd(13, 49), pick([11, 15, 25])); }
    ])(); },
    hard: function () { return pick([
      function () { return mul(rnd(12, 25), rnd(12, 25)); },
      function () { return mul(rnd(51, 199), rnd(3, 9)); },
      function () { return mul(rnd(12, 99), pick([5, 9, 11, 12, 15, 25, 50, 99])); },
      function () { return square(pick([15, 25, 35, 45, 55, 65, 75, 85, 95, 21, 31, 41, 19, 29, 39, 48, 52, 53, 47])); }
    ])(); },
    adult: function () { return pick([
      function () { return mul(rnd(14, 99), rnd(13, 39)); },
      function () { return mul(rnd(201, 999), rnd(4, 9)); },
      function () { return mul(rnd(11, 99) * 10, rnd(12, 60)); },
      function () { return mul(rnd(12, 99), pick([25, 50, 75, 99, 101, 125])); },
      function () { var m = 10 * rnd(2, 9), h = rnd(1, 4); return mul(m + h, m - h); },
      function () { var t = rnd(2, 9), u = rnd(1, 9); return mul(10 * t + u, 10 * t + 10 - u); },
      function () { return square(pick([rnd(91, 109), rnd(41, 59), rnd(13, 99), 5 + 10 * rnd(1, 9)])); }
    ])(); }
  };
  function mul(a, b) {
    var m = tt(a, b) ? ['This is a times-table fact: ' + a + X + b + ' = ' + (a * b) + '. Drilling the tables up to 12 × 12 makes these instant.'] : mulMethod(a, b);
    return q(fmt(a) + X + fmt(b), a * b, 'number', m);
  }
  function square(n) { if (n === 100 || n === 50) n++; return q(fmt(n) + '²', n * n, 'number', squareMethod(n)); }

  G.division = {
    easy: function () { return div(rnd(2, 10), rnd(2, 10)); },
    medium: function () { return pick([
      function () { return div(rnd(2, 12), rnd(2, 12)); },
      function () { return div(rnd(3, 9), rnd(11, 30)); },
      function () { return div(pick([4, 5, 8, 20, 25]), rnd(11, 40)); }
    ])(); },
    hard: function () { return pick([
      function () { return div(rnd(11, 19), rnd(11, 25)); },
      function () { return div(rnd(3, 9), rnd(31, 120)); },
      function () { return div(pick([5, 8, 15, 25, 35, 50]), rnd(12, 60)); }
    ])(); },
    adult: function () { return pick([
      function () { return div(rnd(12, 35), rnd(12, 60)); },
      function () { return div(rnd(6, 9), rnd(101, 450)); },
      function () { return div(pick([12, 14, 16, 18, 24, 25, 35, 45, 125]), rnd(13, 80)); },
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
      function () { return simplifyQ(); },
      function () { return fracConvert(pick([2, 4, 5, 10, 20, 25]), false); }
    ])(); },
    hard: function () { return pick([
      function () { return addUnlike(rnd(2, 6), rnd(2, 8), '+'); },
      function () { return addUnlike(rnd(2, 6), rnd(2, 8), '−'); },
      function () { var a = rnd(1, 5), b = rnd(a + 1, 9), c = rnd(1, 5), d = rnd(c + 1, 9);
        return fracMul(a, b, c, d); },
      function () { return fracConvert(pick([8, 20, 25, 40, 50, 16]), Math.random() < 0.5); }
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
      function () { return fracConvert(pick([8, 16, 40, 3, 6, 12]), Math.random() < 0.6); },
      function () {
        var w1 = rnd(1, 4), d1 = pick([2, 3, 4]), n1 = rnd(1, d1 - 1);
        var w2 = rnd(1, 3), d2 = pick([3, 4, 5, 6]), n2 = rnd(1, d2 - 1);
        var N = (w1 * d1 + n1) * d2 + (w2 * d2 + n2) * d1, Dn = d1 * d2, r = simplify(N, Dn);
        var L = lcm(d1, d2), fa = n1 * L / d1, fb = n2 * L / d2, fs = fa + fb, W = w1 + w2 + Math.floor(fs / L), rem = simplify(fs % L, L);
        return q(w1 + ' ' + frac(n1, d1) + ' + ' + w2 + ' ' + frac(n2, d2), r, 'fraction',
          ['Add the whole numbers and the fractions separately.',
           'Wholes: ' + w1 + ' + ' + w2 + ' = ' + (w1 + w2) + '. Fractions: ' + frac(fa, L) + ' + ' + frac(fb, L) + ' = ' + frac(fs, L) + '.',
           (rem[0] ? 'Together that is ' + W + ' and ' + frac(rem[0], rem[1]) + ', or ' + fracText(r) + ' as an improper fraction.' : 'The fractions make a whole one, so together that is ' + W + '.')]); }
    ])(); }
  };
  function simplifyQ() {
    var b = pick([2, 3, 4, 5]), a = rnd(1, b - 1), k = rnd(2, 12);
    var s = simplify(a, b), N = s[0] * k, Dn = s[1] * k, g = gcd(N, Dn), steps;
    if (g % 2 === 0 && g > 2 && (g & (g - 1)) === 0) {
      var chain = [frac(N, Dn)], n = N, d = Dn;
      while (n % 2 === 0 && d % 2 === 0) { n /= 2; d /= 2; chain.push(frac(n, d)); }
      steps = ['Both are even, so keep halving top and bottom.', chain.join(' = ') + '.'];
    } else {
      steps = ['Find the biggest number that divides into both ' + N + ' and ' + Dn + ': it is ' + g + '.',
               'Divide top and bottom by ' + g + ': ' + frac(N, Dn) + ' = ' + frac(s[0], s[1]) + '.'];
    }
    return q('Simplify ' + frac(N, Dn), s, 'fraction', steps);
  }
  // fraction → decimal or percentage, using the facts worth memorising
  var UNIT_FRAC = { 2: '0.5', 3: '0.333…', 4: '0.25', 5: '0.2', 6: '0.1666…', 8: '0.125', 10: '0.1', 12: '0.0833…', 16: '0.0625', 20: '0.05', 25: '0.04', 40: '0.025', 50: '0.02' };
  function fracConvert(d, asPct) {
    var n = rnd(1, d - 1); while (gcd(n, d) > 1) n = rnd(1, d - 1);
    var val = n / d;
    if (d === 3 || d === 6 || d === 12) asPct = true;
    var ans = asPct ? val * 100 : val, recurring = notInt(round(val * 100 * 1000) / 1000) && (d % 3 === 0);
    if (asPct && recurring) {
      // keep thirds-based answers exact: ask for the fraction of a number instead
      var k = d * rnd(3, 20);
      return fracOf(n, d, k);
    }
    var steps;
    if (100 % d === 0) {
      var f = 100 / d;
      steps = ['Scale the bottom up to 100: × ' + f + ' top and bottom.', frac(n, d) + ' = ' + frac(n * f, 100) + (asPct ? ', which is ' + fmt(n * f) + '%.' : ', which is ' + fmt(round(n * f / 100)) + '.')];
    } else {
      var unit = 1 / d;
      steps = ['Learn this one: 1/' + d + ' = ' + UNIT_FRAC[d] + '.',
               n + X + fmt(round(unit)) + ' = ' + fmt(round(val)) + (asPct ? ', so it is ' + fmt(round(ans)) + '%.' : '.')];
    }
    return q('Write ' + frac(n, d) + ' as a ' + (asPct ? 'percentage' : 'decimal'), round(ans), 'number', steps);
  }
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

  // ---------- decimals ----------
  G.decimals = {
    easy: function () { return pick([
      function () { var a = dec(1, 9, 1), b = dec(1, 9, 1); return decAddSub(a, b, '+'); },
      function () { var a = dec(10, 50, 1), b = dec(1, 9, 1); return decAddSub(a, b, '−'); },
      function () { var a = dec(11, 99, 1), b = dec(11, 99, 1); return decAddSub(a, b, '+'); }
    ])(); },
    medium: function () { return pick([
      function () { var a = dec(105, 999, 2), b = dec(15, 499, 2); return decAddSub(a, b, '+'); },
      function () { var a = dec(500, 999, 2), b = dec(105, 499, 2); return decAddSub(a, b, '−'); },
      function () { var a = dec(60, 250, 1), b = dec(11, 59, 1); return decAddSub(a, b, '−'); },
      function () { var a = dec(11, 999, 2), m = pick([10, 100]);
        return q(fmt(a) + X + m, round(a * m), 'number', ['× ' + m + ' moves every digit ' + (m === 10 ? 'one place' : 'two places') + ' to the left (the point moves right).', fmt(a) + ' becomes ' + fmt(round(a * m)) + '.']); },
      function () { return friendlyMulQ(['0.5', '0.1', '0.25', '0.2', '0.01']); }
    ])(); },
    hard: function () { return pick([
      function () { var a = dec(11, 99, 1), m = rnd(3, 9); return decMul(a, m); },
      function () { var a = rnd(15, 999), m = pick([10, 100, 1000]), z = String(m).length - 1;
        return q(fmt(a) + D + fmt(m), round(a / m), 'number', ['÷ ' + fmt(m) + ' moves every digit ' + plural(z, 'place') + ' to the right (the point moves left).', fmt(a) + ' becomes ' + fmt(round(a / m)) + '.']); },
      function () { var k = dec(11, 99, 1), d = rnd(3, 9), N = round(k * d);
        return q(fmt(N) + D + d, k, 'number', scaleDiv(N, d, k)); },
      function () { var a = dec(100, 300, 1), b = dec(31, 99, 1); return decAddSub(a, b, pick(['+', '−'])); },
      function () { var a = pick([rnd(12, 99), dec(100, 999, 1)]), b = round(rnd(1, 4) - pick([0.01, 0.02, 0.1])); return decAddSub(a, b, pick(['+', '−'])); },
      function () { return friendlyMulQ(['0.25', '0.75', '0.2', '0.4', '0.8', '1.5', '2.5']); },
      function () { return friendlyDivQ(['0.5', '0.25', '0.2', '0.1']); }
    ])(); },
    adult: function () { return pick([
      function () { var a = dec(2, 9, 1), b = dec(2, 9, 1); return decMul(a, b); },
      function () { var a = dec(11, 49, 1), b = dec(11, 29, 1); return decMul(a, b); },
      function () { var d = dec(2, 9, 1), k = rnd(3, 15), N = round(d * k); return q(fmt(N) + D + fmt(d), k, 'number', scaleDiv(N, d, k)); },
      function () { var d = dec(2, 9, 2), k = rnd(4, 25), N = round(d * k); return q(fmt(N) + D + fmt(d), k, 'number', scaleDiv(N, d, k)); },
      function () { var a = dec(1000, 4999, 2), b = dec(105, 999, 2); return decAddSub(a, b, pick(['+', '−'])); },
      function () { var a = dec(100, 400, 1), b = dec(51, 199, 1); return decAddSub(a, b, '−'); },
      function () { return friendlyMulQ(['0.125', '0.75', '1.25', '2.5', '0.4', '0.8', '1.5']); },
      function () { return friendlyDivQ(['0.05', '0.125', '1.25', '2.5', '1.5', '0.25', '0.2']); }
    ])(); }
  };

  // Decimal add / subtract: keep the numbers as they are and use whole numbers as stepping stones.
  function decAddSub(a, b, op) {
    var p = Math.max(dps(a), dps(b)), s = Math.pow(10, p), A = Math.round(a * s), B = Math.round(b * s);
    if (op === '−' && B > A) { var t = A; A = B; B = t; t = a; a = b; b = t; }
    var F = function (u) { return fmt(u / s); };
    var ans = op === '+' ? A + B : A - B;
    var steps = op === '+' ? decAddSteps(A, B, s, F) : decSubSteps(A, B, s, F);
    return q(fmt(a) + ' ' + op + ' ' + fmt(b), round(ans / s), 'number', steps);
  }
  // how close to the next whole number counts as "close" (0.8 or 0.9 for tenths, 0.9x for hundredths)
  function nearWholeGap(X, s) {
    var f = X % s, g = s - f;
    if (!f) return 0;
    return g <= (s === 10 ? 2 : s / 10) ? g : 0;
  }
  function decSubSteps(A, B, s, F) {
    var ans = A - B, g = nearWholeGap(B, s);
    // 1. round the number you take away up to a whole number, then add back
    if (g && A - B - g >= 0) {
      var W = B + g;
      return ['Round ' + F(B) + ' up to ' + F(W) + ': ' + F(A) + M + F(W) + ' = ' + F(A - W) + '.',
              'You took away ' + F(g) + ' too much, so add it back: ' + F(A - W) + ' + ' + F(g) + ' = ' + F(ans) + '.'];
    }
    // 2. numbers close together either side of a whole number: count up
    var Wn = Math.ceil(B / s) * s;
    if (ans < s && Wn > B && Wn < A) {
      return ['They are close together, so count up from ' + F(B) + ' to ' + F(A) + '.',
              F(B) + ' to ' + F(Wn) + ' is ' + F(Wn - B) + ', then ' + F(Wn) + ' to ' + F(A) + ' is ' + F(A - Wn) + '.',
              F(Wn - B) + ' + ' + F(A - Wn) + ' = ' + F(ans) + '.'];
    }
    // 3. take away the whole number, then the decimals one place at a time (jumping through whole numbers)
    var steps = [], run = A, wb = Math.floor(B / s) * s;
    steps.push('Take away the whole number first, then the decimal part one place at a time.');
    if (wb) { steps.push(F(run) + M + F(wb) + ' = ' + F(run - wb) + '.'); run -= wb; }
    for (var place = s / 10; place >= 1; place /= 10) {
      var c = Math.floor(B / place) % 10 * place;
      if (!c) continue;
      var have = Math.floor(run / place) % 10 * place;
      if (have >= c || !have) {
        steps.push(F(run) + M + F(c) + ' = ' + F(run - c) + '.');
      } else {
        var mid = run - have;
        steps.push('Take ' + F(c) + ' off in two jumps, through ' + F(mid) + ': ' + F(run) + M + F(have) + ' = ' + F(mid) + ', then ' + F(mid) + M + F(c - have) + ' = ' + F(mid - (c - have)) + '.');
      }
      run -= c;
    }
    if (steps.length === 2) steps.shift();
    return steps;
  }
  function decAddSteps(A, B, s, F) {
    var ans = A + B, gb = nearWholeGap(B, s), ga = nearWholeGap(A, s);
    // 1. one number is just under a whole number: round it up, then take back
    if (gb || ga) {
      var Xn = gb && (!ga || gb <= ga) ? B : A, Y = Xn === B ? A : B, g = Xn === B ? gb : ga, W = Xn + g;
      return ['Round ' + F(Xn) + ' up to ' + F(W) + ': ' + (Xn === A ? F(W) + ' + ' + F(Y) : F(Y) + ' + ' + F(W)) + ' = ' + F(Y + W) + '.',
              'Take back the ' + F(g) + ' you added: ' + F(Y + W) + M + F(g) + ' = ' + F(ans) + '.'];
    }
    var fa = A % s, fb = B % s, wa = A - fa, wb = B - fb;
    // 2. tenths that go over a whole number: move a bit across to make a whole number (3.8 + 4.7 = 4 + 4.5)
    if (s === 10 && fa && fb && fa + fb > s) {
      var big = fa >= fb ? A : B, oth = big === A ? B : A, mv = s - big % s;
      return ['Make a whole number: move ' + F(mv) + ' from ' + F(oth) + ' over to ' + F(big) + '.',
              F(big) + ' + ' + F(mv) + ' = ' + F(big + mv) + ' and ' + F(oth) + M + F(mv) + ' = ' + F(oth - mv) + '.',
              F(big + mv) + ' + ' + F(oth - mv) + ' = ' + F(ans) + '.'];
    }
    // 3. add the whole numbers and the decimals separately
    if (!wa || !wb) {
      var whole = wa || wb, part = wa ? fb : fa, other = wa ? A : B;
      if (!whole) return ['Add the decimals: ' + F(A) + ' + ' + F(B) + ' = ' + F(ans) + '.'];
      return ['Add the decimal part on: ' + F(other) + ' + ' + F(wa ? B : A) + ' = ' + F(ans) + '.'];
    }
    return ['Add the whole numbers and the decimals separately.',
            'Wholes: ' + F(wa) + ' + ' + F(wb) + ' = ' + F(wa + wb) + '. Decimals: ' + F(fa) + ' + ' + F(fb) + ' = ' + F(fa + fb) + '.',
            F(wa + wb) + ' + ' + F(fa + fb) + ' = ' + F(ans) + '.'];
  }
  function decMul(a, b) { return q(fmt(a) + X + fmt(b), round(a * b), 'number', decMulSteps(a, b)); }
  function decMulSteps(a, b) {
    var ans = round(a * b);
    // decimal × single-digit whole number: split into whole and decimal parts (4.7 × 6 = 24 + 4.2)
    if (!notInt(b) && b < 10 && notInt(a)) {
      var s = Math.pow(10, dps(a)), A = Math.round(a * s), w = Math.floor(a), f = round(a - w), up = Math.ceil(a);
      if (dps(a) === 1 && A % 10 >= 8) {
        var gap = round(up - a);
        return ['Round ' + fmt(a) + ' up to ' + up + ', then take off the extra.',
                up + X + b + ' = ' + up * b + ', and ' + fmt(gap) + X + b + ' = ' + fmt(round(gap * b)) + '.',
                up * b + M + fmt(round(gap * b)) + ' = ' + fmt(ans) + '.'];
      }
      return ['Split ' + fmt(a) + ' into ' + w + ' + ' + fmt(f) + '.',
              w + X + b + ' = ' + w * b + ', and ' + fmt(f) + X + b + ' = ' + fmt(round(f * b)) + '.',
              w * b + ' + ' + fmt(round(f * b)) + ' = ' + fmt(ans) + '.'];
    }
    var pa = dps(a), pb = dps(b), A2 = Math.round(a * Math.pow(10, pa)), B2 = Math.round(b * Math.pow(10, pb)), p = pa + pb;
    var inner = tt(A2, B2) ? [] : mulMethod(A2, B2);
    return ['Ignore the decimal points and work out ' + fmt(A2) + X + fmt(B2) + '.']
      .concat(inner)
      .concat([fmt(A2) + X + fmt(B2) + ' = ' + fmt(A2 * B2) + '. The question has ' + plural(p, 'decimal place') + ', so the answer does too: ' + fmt(ans) + '.']);
  }

  // multiplying by a "friendly" decimal
  var FRIENDLY_MUL = {
    '0.1': { base: function () { return rnd(11, 999); }, say: function (x) { return ['× 0.1 is the same as ÷ 10.', fmt(x) + D + '10 = ' + fmt(x / 10) + '.']; } },
    '0.01': { base: function () { return rnd(11, 999); }, say: function (x) { return ['× 0.01 is the same as ÷ 100.', fmt(x) + D + '100 = ' + fmt(x / 100) + '.']; } },
    '0.5': { base: function () { return rnd(13, 199); }, say: function (x) { return ['× 0.5 is just halving: half of ' + fmt(x) + ' is ' + fmt(x / 2) + '.']; } },
    '0.25': { base: function () { return 4 * rnd(4, 60); }, say: function (x) { return ['× 0.25 is ÷ 4, so halve twice.', fmt(x) + ', then ' + fmt(x / 2) + ', then ' + fmt(x / 4) + '.']; } },
    '0.75': { base: function () { return 4 * rnd(4, 40); }, say: function (x) { return ['× 0.75 is three quarters.', fmt(x) + D + '4 = ' + fmt(x / 4) + ', then ' + fmt(x / 4) + X + '3 = ' + fmt(3 * x / 4) + '.']; } },
    '0.2': { base: function () { return 5 * rnd(4, 60); }, say: function (x) { return ['× 0.2 is the same as ÷ 5.', fmt(x) + D + '5 = ' + fmt(x / 5) + ' (or double it and ÷ 10: ' + fmt(2 * x) + D + '10 = ' + fmt(x / 5) + ').']; } },
    '0.4': { base: function () { return 5 * rnd(3, 40); }, say: function (x) { return ['× 0.4 is × 4 then ÷ 10.', fmt(x) + X + '4 = ' + fmt(4 * x) + ', then ' + fmt(4 * x) + D + '10 = ' + fmt(round(0.4 * x)) + '.']; } },
    '0.8': { base: function () { return 5 * rnd(3, 40); }, say: function (x) { return ['× 0.8 is × 8 then ÷ 10.', fmt(x) + X + '8 = ' + fmt(8 * x) + ', then ' + fmt(8 * x) + D + '10 = ' + fmt(round(0.8 * x)) + '.']; } },
    '0.125': { base: function () { return 8 * rnd(3, 40); }, say: function (x) { return ['× 0.125 is ÷ 8, so halve three times.', fmt(x) + ', then ' + fmt(x / 2) + ', then ' + fmt(x / 4) + ', then ' + fmt(x / 8) + '.']; } },
    '1.5': { base: function () { return 2 * rnd(6, 60); }, say: function (x) { return ['× 1.5 is the number plus half of it.', 'Half of ' + fmt(x) + ' is ' + fmt(x / 2) + ', so ' + fmt(x) + ' + ' + fmt(x / 2) + ' = ' + fmt(1.5 * x) + '.']; } },
    '2.5': { base: function () { return 4 * rnd(3, 40); }, say: function (x) { return ['× 2.5 is × 10 then ÷ 4.', fmt(x) + X + '10 = ' + fmt(10 * x) + ', then ' + fmt(10 * x) + D + '4 = ' + fmt(2.5 * x) + '.']; } },
    '1.25': { base: function () { return 4 * rnd(3, 40); }, say: function (x) { return ['× 1.25 is the number plus a quarter of it.', 'A quarter of ' + fmt(x) + ' is ' + fmt(x / 4) + ', so ' + fmt(x) + ' + ' + fmt(x / 4) + ' = ' + fmt(1.25 * x) + '.']; } }
  };
  function friendlyMulQ(keys) {
    var k = pick(keys), x = FRIENDLY_MUL[k].base(), f = +k;
    return q(fmt(x) + X + k, round(x * f), 'number', FRIENDLY_MUL[k].say(x));
  }
  // dividing by a "friendly" decimal
  var FRIENDLY_DIV = {
    '0.5': { base: function () { return rnd(6, 150); }, say: function (x) { return ['÷ 0.5 is the same as × 2 (how many halves in ' + fmt(x) + '?).', fmt(x) + X + '2 = ' + fmt(2 * x) + '.']; } },
    '0.25': { base: function () { return rnd(4, 90); }, say: function (x) { return ['÷ 0.25 is the same as × 4 (there are 4 quarters in every 1).', fmt(x) + X + '4 = ' + fmt(4 * x) + '.']; } },
    '0.2': { base: function () { return rnd(4, 90); }, say: function (x) { return ['÷ 0.2 is the same as × 5 (there are 5 fifths in every 1).', fmt(x) + X + '5 = ' + fmt(5 * x) + '.']; } },
    '0.1': { base: function () { return rnd(3, 250); }, say: function (x) { return ['÷ 0.1 is the same as × 10.', fmt(x) + X + '10 = ' + fmt(10 * x) + '.']; } },
    '0.05': { base: function () { return rnd(2, 60); }, say: function (x) { return ['÷ 0.05 is the same as × 20 (there are 20 twentieths in every 1).', fmt(x) + X + '20 = ' + fmt(20 * x) + '.']; } },
    '0.125': { base: function () { return rnd(2, 40); }, say: function (x) { return ['÷ 0.125 is the same as × 8 (0.125 is one eighth).', fmt(x) + X + '8 = ' + fmt(8 * x) + '.']; } },
    '1.25': { base: function () { return 5 * rnd(2, 40); }, say: function (x) { return ['÷ 1.25 is the same as × 4 then ÷ 5 (1.25 is 5/4).', fmt(x) + X + '4 = ' + fmt(4 * x) + ', then ' + fmt(4 * x) + D + '5 = ' + fmt(0.8 * x) + '.']; } },
    '2.5': { base: function () { return 5 * rnd(2, 40); }, say: function (x) { return ['Double both numbers to get rid of the .5.', fmt(x) + D + '2.5 = ' + fmt(2 * x) + D + '5 = ' + fmt(x / 2.5) + '.']; } },
    '1.5': { base: function () { return 3 * rnd(4, 50); }, say: function (x) { return ['Double both numbers to get rid of the .5.', fmt(x) + D + '1.5 = ' + fmt(2 * x) + D + '3 = ' + fmt(round(x / 1.5)) + '.']; } }
  };
  function friendlyDivQ(keys) {
    var k = pick(keys), x = FRIENDLY_DIV[k].base(), f = +k;
    return q(fmt(x) + D + k, round(x / f), 'number', FRIENDLY_DIV[k].say(x));
  }
  function scaleDiv(N, d, k) {
    if (dps(d) === 0) {
      // decimal ÷ whole number: split into a part that divides neatly into wholes, and the rest
      var kw = Math.floor(k), N1 = kw * d, N2 = round(N - N1);
      if (kw && N2) {
        return ['Split ' + fmt(N) + ' into ' + fmt(N1) + ' + ' + fmt(N2) + ', two parts that ' + d + ' goes into neatly.',
                fmt(N1) + D + d + ' = ' + kw + ', and ' + fmt(N2) + D + d + ' = ' + fmt(round(N2 / d)) + '.',
                kw + ' + ' + fmt(round(N2 / d)) + ' = ' + fmt(k) + '.'];
      }
      return ['Use your times tables: ' + d + X + fmt(k) + ' = ' + fmt(N) + '.'];
    }
    var key = String(d);
    if (FRIENDLY_DIV[key]) return FRIENDLY_DIV[key].say(N);
    var p = Math.max(dps(N), dps(d)), s = Math.pow(10, p), Ns = round(N * s), ds = round(d * s);
    return ['Multiply both numbers by ' + fmt(s) + ' so you are dividing by a whole number. The answer stays the same.',
            fmt(N) + D + fmt(d) + ' = ' + fmt(Ns) + D + fmt(ds) + '.'].concat(divMethod(Ns, ds, k));
  }

  // ---------- percentages ----------
  var PCT_PARTS = [[100, 'the whole thing'], [50, 'half'], [25, 'a quarter'], [10, '÷ 10'], [5, 'half of 10%'], [2.5, 'half of 5%'], [1, '÷ 100'], [0.5, 'half of 1%']];
  var NICE_PCT = [1, 5, 10, 12.5, 20, 25, 50, 75];
  var SWAP_BASE = {
    10: function (p) { return fmt(p) + D + '10 = ' + fmt(p / 10); },
    20: function (p) { return 'one fifth of ' + fmt(p) + ': ' + fmt(p) + D + '5 = ' + fmt(p / 5); },
    25: function (p) { return 'a quarter of ' + fmt(p) + ': ' + fmt(p) + D + '4 = ' + fmt(p / 4); },
    50: function (p) { return 'half of ' + fmt(p) + ': ' + fmt(p) + D + '2 = ' + fmt(p / 2); },
    75: function (p) { return 'three quarters of ' + fmt(p) + ': ' + fmt(p) + D + '4' + X + '3 = ' + fmt(p * 3 / 4); }
  };
  function pctPieces(p, base) {
    var left = p, used = [];
    PCT_PARTS.forEach(function (pp) {
      var n = 0; while (left >= pp[0] - 1e-9) { left = round(left - pp[0]); n++; }
      if (n) used.push({ p: pp[0], n: n, how: pp[1], val: round(base * pp[0] / 100) });
    });
    return used;
  }
  function buildPieces(p, base) {
    var pieces = pctPieces(p, base), ans = round(p * base / 100);
    if (pieces.length === 1 && pieces[0].n === 1) return [p + '% means ' + pieces[0].how + ': ' + fmt(ans) + '.'];
    var lines = pieces.map(function (pc) { return (pc.n > 1 ? pc.n + ' × ' : '') + pc.p + '% = ' + (pc.n > 1 ? pc.n + ' × ' + fmt(pc.val) : fmt(pc.val)); });
    var tot = pieces.map(function (pc) { return fmt(round(pc.val * pc.n)); });
    return ['Build ' + p + '% from easy pieces: ' + pieces.map(function (pc) { return (pc.n > 1 ? pc.n + ' × ' : '') + pc.p + '%'; }).join(' + ') + '.',
            lines.join(', ') + '.',
            tot.join(' + ') + ' = ' + fmt(ans) + '.'];
  }
  function pctMethod(p, base) {
    var ans = round(p * base / 100);
    // percentage swap: 16% of 25 = 25% of 16
    if (SWAP_BASE[base] && !notInt(p) && p < 100 && NICE_PCT.indexOf(p) < 0 && p !== base) {
      return ['Swap them round: ' + p + '% of ' + base + ' is the same as ' + base + '% of ' + p + '.',
              base + '% of ' + p + ' is ' + SWAP_BASE[base](p) + '.'];
    }
    if (p === 50) return ['50% is a half: half of ' + fmt(base) + ' is ' + fmt(ans) + '.'];
    if (p === 25) return ['25% is a quarter, so halve twice.', fmt(base) + ', then ' + fmt(base / 2) + ', then ' + fmt(ans) + '.'];
    if (p === 10) return ['10% is ÷ 10: ' + fmt(ans) + '.'];
    if (p === 1) return ['1% is ÷ 100: ' + fmt(ans) + '.'];
    if (p === 5) return ['5% is half of 10%.', '10% = ' + fmt(base / 10) + ', so 5% = ' + fmt(ans) + '.'];
    if (p === 20) return ['20% is ÷ 5 (or double 10%).', '10% = ' + fmt(base / 10) + ', double it: ' + fmt(ans) + '.'];
    if (p === 12.5) return ['12.5% is one eighth, so halve three times.', fmt(base) + ', then ' + fmt(base / 2) + ', ' + fmt(base / 4) + ', ' + fmt(ans) + '.'];
    if (p === 37.5) return ['37.5% is three eighths.', 'One eighth of ' + fmt(base) + ' is ' + fmt(base / 8) + ', then ' + fmt(base / 8) + X + '3 = ' + fmt(ans) + '.'];
    if (p === 75) return ['75% is three quarters.', 'A quarter of ' + fmt(base) + ' is ' + fmt(base / 4) + ', then ' + fmt(base / 4) + X + '3 = ' + fmt(ans) + '.'];
    if (p === 2.5) return ['2.5% is a quarter of 10%.', '10% = ' + fmt(base / 10) + ', and ' + fmt(base / 10) + D + '4 = ' + fmt(ans) + '.'];
    // 30%, 40%, 60%, 70%: count up in 10%s
    if (p % 10 === 0 && p > 10 && p < 100 && p !== 50 && p !== 80 && p !== 90) {
      var ten = round(base / 10);
      return [p + '% is ' + (p / 10) + ' lots of 10%.', '10% of ' + fmt(base) + ' is ' + fmt(ten) + ', and ' + (p / 10) + X + fmt(ten) + ' = ' + fmt(ans) + '.'];
    }
    // 1% route when 1% is a whole number and p is a whole number
    if (base % 100 === 0 && !notInt(p) && p < 100 && pctPieces(p, base).length > 2) {
      var one = base / 100, inner = tt(p, one) ? [] : mulMethod(p, one);
      return ['1% of ' + fmt(base) + ' is ' + fmt(one) + ', so ' + p + '% is ' + p + X + fmt(one) + '.'].concat(inner)
        .concat([p + X + fmt(one) + ' = ' + fmt(ans) + '.']);
    }
    // 80–95%: the whole minus a small bit
    if (p > 75 && p < 100) {
      var off = 100 - p, offVal = round(base * off / 100);
      return [p + '% is the whole minus ' + off + '%.'].concat(off === 10 ? ['10% = ' + fmt(offVal) + '.'] : off === 5 ? ['10% = ' + fmt(base / 10) + ', so 5% = ' + fmt(offVal) + '.'] : off === 20 ? ['20% is ÷ 5: ' + fmt(base) + D + '5 = ' + fmt(offVal) + '.'] : buildPieces(off, base))
        .concat([fmt(base) + M + fmt(offVal) + ' = ' + fmt(ans) + '.']);
    }
    return buildPieces(p, base);
  }

  G.percentages = {
    easy: function () { var p = pick([10, 50, 25, 100]), base = p === 25 ? 4 * rnd(2, 25) : 10 * rnd(1, 20);
      return pctOf(p, base); },
    medium: function () { return pick([
      function () { var p = pick([5, 20, 75, 30, 40, 1]); return pctOf(p, 20 * rnd(2, 30)); },
      function () { var p = pick([15, 35, 45, 90]); return pctOf(p, 20 * rnd(2, 20)); },
      function () { return pctOf(4 * rnd(2, 12), pick([25, 50])); }
    ])(); },
    hard: function () { return pick([
      function () { var p = pick([12, 35, 65, 85, 2.5, 120, 80, 95]); return pctOf(p, 40 * rnd(1, 25)); },
      function () { return pctOf(4 * rnd(3, 24), pick([25, 50, 75])); },
      function () { var p = pick([10, 15, 20, 25, 30]), b = 20 * rnd(2, 25);
        var up = Math.random() < 0.5, change = round(b * p / 100), ans = up ? b + change : b - change, P = up ? 100 + p : 100 - p;
        return q((up ? 'Increase ' : 'Decrease ') + fmt(b) + ' by ' + p + '%', ans, 'number',
          ['Find ' + p + '% first, then ' + (up ? 'add it on' : 'take it off') + '.'].concat(pctMethod(p, b)).concat([fmt(b) + (up ? ' + ' : M) + fmt(change) + ' = ' + fmt(ans) + '.'])
            .concat(['One-step way: ' + (up ? 'increasing' : 'decreasing') + ' by ' + p + '% means finding ' + P + '%, so ' + fmt(b) + X + fmt(P / 100) + ' = ' + fmt(ans) + '.'])); },
      function () { var total = pick([20, 25, 40, 50, 80]), part = rnd(1, total - 1);
        var ans = round(part / total * 100), k = 100 / total;
        return q('What % of ' + total + ' is ' + part + '?', ans, 'number',
          ['Scale the total up to 100. ' + total + X + fmt(k) + ' = 100.', 'Do the same to the part: ' + part + X + fmt(k) + ' = ' + fmt(ans) + ', so it is ' + fmt(ans) + '%.']); }
    ])(); },
    adult: function () { return pick([
      function () { var p = pick([17.5, 12.5, 37.5, 2.5, 7.5, 22.5]); return pctOf(p, 40 * rnd(2, 30)); },
      function () { var p = pick([3, 7, 13, 17, 23, 120, 135, 0.5]); return pctOf(p, 100 * rnd(2, 40)); },
      function () { return pctOf(4 * rnd(3, 24), pick([25, 50, 75])); },
      function () {
        var p = pick([10, 20, 25, 40]), orig = 20 * rnd(2, 30), up = Math.random() < 0.5;
        var P = up ? 100 + p : 100 - p, after = round(orig * P / 100), g = gcd(P, 100), n = P / g, dd = 100 / g;
        return q('After a ' + p + '% ' + (up ? 'increase' : 'decrease') + ' the price is ' + fmt(after) + '. What was it before?', orig, 'number',
          [fmt(after) + ' is ' + P + '% of the original price, not 100%.',
           P + '% is ' + frac(n, dd) + ', so ÷ ' + n + ' then × ' + dd + ' to get back to the whole.',
           fmt(after) + D + n + ' = ' + fmt(after / n) + ', then ' + fmt(after / n) + X + dd + ' = ' + fmt(orig) + '.']); },
      function () {
        var b = pick([40, 50, 80, 120, 200, 250]), p = pick([5, 10, 15, 20, 25, 30, 40, 60]), up = Math.random() < 0.5;
        var n = round(b * (up ? 100 + p : 100 - p) / 100); if (notInt(n)) return pctOf(15, 300);
        var ch = Math.abs(n - b), s = simplify(ch, b);
        return q(fmt(b) + ' to ' + fmt(n) + ' is what % ' + (up ? 'increase' : 'decrease') + '?', p, 'number',
          ['Find the change: ' + fmt(ch) + '.', 'Write it as a fraction of the starting value: ' + frac(ch, b) + (s[0] !== ch ? ' = ' + frac(s[0], s[1]) : '') + '.',
           'As a percentage: ' + fmt(ch) + D + fmt(b) + X + '100 = ' + p + '%.']); },
      function () { var total = pick([40, 60, 80, 120, 150, 250]), pct = pick([5, 15, 35, 45, 55, 65, 85]);
        var part = round(total * pct / 100); if (notInt(part)) return pctOf(17.5, 400);
        var one = round(total / 100);
        return q(fmt(part) + ' as a % of ' + fmt(total), pct, 'number',
          ['Find 1% of the total: ' + fmt(total) + D + '100 = ' + fmt(one) + '.',
           'How many of those fit into ' + fmt(part) + '? ' + fmt(part) + D + fmt(one) + ' = ' + pct + ', so ' + pct + '%.']); }
    ])(); }
  };
  function pctOf(p, base) { return q(fmt(p) + '% of ' + fmt(base), round(p * base / 100), 'number', pctMethod(p, base)); }

  // ---------- ratios ----------
  G.ratios = {
    easy: function () { var a = 1, b = rnd(1, 4), k = rnd(2, 10);
      return share(a, b, k, Math.random() < 0.5 ? 0 : 1); },
    medium: function () { return pick([
      function () { var a = rnd(1, 5), b = rnd(1, 6); if (gcd(a, b) > 1) b = b + 1; return share(a, b, rnd(3, 12), rnd(0, 1)); },
      function () { var a = rnd(1, 5), b = rnd(2, 7), k = rnd(2, 9);
        return q('Ratio ' + a + ':' + b + '. If the first part is ' + a * k + ', what is the second?', b * k, 'number',
          ['Find one part: ' + a * k + D + a + ' = ' + k + '.', 'The second is ' + b + ' parts: ' + b + X + k + ' = ' + b * k + '.']); },
      function () { return scaleQ(rnd(2, 6), rnd(2, 12)); }
    ])(); },
    hard: function () { return pick([
      function () { return share3([rnd(1, 4), rnd(1, 5), rnd(1, 6)], rnd(3, 15)); },
      function () { var a = rnd(2, 7), b = rnd(2, 9), k = rnd(3, 12);
        return q('Ratio ' + a + ':' + b + '. If the second part is ' + b * k + ', what is the total?', (a + b) * k, 'number',
          ['Find one part: ' + b * k + D + b + ' = ' + k + '.', 'The total is ' + a + ' + ' + b + ' = ' + (a + b) + ' parts: ' + (a + b) + X + k + ' = ' + (a + b) * k + '.']); },
      function () { return scaleQ(rnd(3, 9), rnd(3, 15)); },
      function () { return inverseQ(); }
    ])(); },
    adult: function () { return pick([
      function () { var a = rnd(3, 9), b = rnd(4, 11); if (gcd(a, b) > 1) b++; return share(a, b, rnd(12, 75), rnd(0, 1)); },
      function () { var a = rnd(2, 9), b = rnd(3, 11), k = rnd(5, 40); if (a === b) b++;
        var diff = Math.abs(a - b);
        return q('Ratio ' + a + ':' + b + '. The difference between the parts is ' + fmt(diff * k) + '. What is the total?', (a + b) * k, 'number',
          ['The difference is ' + Math.max(a, b) + M + Math.min(a, b) + ' = ' + plural(diff, 'part') + '.',
           'One part: ' + fmt(diff * k) + D + diff + ' = ' + k + '.',
           'Total is ' + (a + b) + ' parts: ' + (a + b) + X + k + ' = ' + fmt((a + b) * k) + '.']); },
      function () { return share3([rnd(2, 7), rnd(2, 8), rnd(2, 9)], rnd(10, 60)); },
      function () { return scaleQ(rnd(3, 12), rnd(4, 25)); },
      function () { return inverseQ(); },
      function () {
        var a = rnd(2, 5), b = rnd(2, 5), c = rnd(2, 6), m = rnd(2, 6), A = a * m * b, B = b * m * b, C = B * c;
        return q('A:B = ' + a + ':' + b + ' and A is ' + A + '. If B:C = 1:' + c + ', what is C?', C, 'number',
          ['From A:B, one part is ' + A + D + a + ' = ' + (A / a) + ', so B = ' + b + X + (A / a) + ' = ' + B + '.',
           'C is ' + c + ' times B: ' + B + X + c + ' = ' + C + '.']); }
    ])(); }
  };
  // "If 4 items cost 12, what do 10 cost?"
  function scaleQ(n, u) {
    var m = rnd(2, 24); if (m === n) m++;
    var c = n * u, ans = m * u;
    var steps = m % n === 0
      ? [m + ' is ' + (m / n) + ' times ' + n + ', so the cost is ' + (m / n) + ' times as much.', fmt(c) + X + (m / n) + ' = ' + fmt(ans) + '.']
      : ['Find the cost of one: ' + fmt(c) + D + n + ' = ' + fmt(u) + '.', 'Then ' + m + ' of them: ' + m + X + fmt(u) + ' = ' + fmt(ans) + '.'];
    return q('If ' + n + ' items cost ' + fmt(c) + ', how much do ' + m + ' cost?', ans, 'number', steps);
  }
  // "8 workers take 6 days. How long would 4 workers take?"
  function inverseQ() {
    var w = rnd(2, 12), d = rnd(2, 15), T = w * d, opts = [];
    for (var v = 2; v <= 24; v++) if (v !== w && T % v === 0) opts.push(v);
    if (!opts.length) return inverseQ();
    var v2 = pick(opts), ans = T / v2;
    var steps = (v2 * 2 === w) ? ['Half the workers means double the time: ' + d + X + '2 = ' + ans + ' days.']
      : (w * 2 === v2) ? ['Double the workers means half the time: ' + d + D + '2 = ' + ans + ' days.']
      : ['More workers means less time, so find the total work first.', w + ' workers' + X + d + ' days = ' + T + ' worker-days.', 'Share it between ' + v2 + ' workers: ' + T + D + v2 + ' = ' + ans + ' days.'];
    return q(w + ' workers take ' + d + ' days to do a job. How many days would ' + v2 + ' workers take?', ans, 'number', steps);
  }
  function share(a, b, k, which) {
    var total = (a + b) * k, ans = which === 0 ? a * k : b * k, mine = which === 0 ? a : b;
    var label = a === b ? (which === 0 ? 'first' : 'second') : (ans === Math.min(a, b) * k ? 'smaller' : 'larger');
    return q('Share ' + fmt(total) + ' in the ratio ' + a + ':' + b + '. What is the ' + label + ' share?', ans, 'number',
      ['Add the parts: ' + a + ' + ' + b + ' = ' + (a + b) + '.',
       'One part: ' + fmt(total) + D + (a + b) + ' = ' + fmt(k) + '.',
       'The ' + label + ' share is ' + plural(mine, 'part') + ': ' + mine + X + fmt(k) + ' = ' + fmt(ans) + '.']);
  }
  function share3(r, k) {
    var t = r[0] + r[1] + r[2], i = rnd(0, 2), names = ['first', 'second', 'third'];
    return q('Share ' + fmt(t * k) + ' in the ratio ' + r.join(':') + '. What is the ' + names[i] + ' share?', r[i] * k, 'number',
      ['Add the parts: ' + r.join(' + ') + ' = ' + t + '.',
       'One part: ' + fmt(t * k) + D + t + ' = ' + k + '.',
       'The ' + names[i] + ' share is ' + plural(r[i], 'part') + ': ' + r[i] + X + k + ' = ' + fmt(r[i] * k) + '.']);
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
    var s = String(input).trim().replace(/−/g, '-').replace(/,/g, '').replace(/\s*%$/, '').replace(/\s+/g, ' ');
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
