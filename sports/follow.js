/* winodds:start - the hub's own live win chance (2026-11-10, Jamo picked "Our own live win odds"). Inlined into each
   hub's page by its build.sh, and into the Live Center and the Follow bar, so every live game uses the same math.
   It replaces the ESPN win-probability chart and numbers the hubs showed before.
   The math (the standard score-and-clock model): the home team's chance is
       P = Normal( (lead + pregame margin x share of the game left) / (spread of results x square root of share left) )
   - "pregame margin" is the hub's own pick: its power ratings plus home field (the same number the game page shows as
     the model line), so before kickoff/tip P is exactly the hub's pregame win chance;
   - "spread of results" is each hub's own SD (NFL 13.5, CFB 16, NBA 12, CBB 11 points);
   - as the clock runs down the lead counts for more and the pregame pick for less; at the end it is 100% or 0%;
   - because points come in chunks, a slice of the spread stays as "one more score" until the last possession (see LUMP).
   Overtime counts as a slice of a game (CFB overtime, which has no clock, as 3%).
   The line through a game comes from the live-score proxies' scoring timeline (/api/<lg>/game -> tl: every scoring
   change as [period, seconds left, away, home]); between scores the line drifts toward the team ahead as time runs.
   Pages ask for it with a placeholder:
     <div class="wo" data-lg="nfl" data-id="401..." data-mu="3.4" data-sd="13.5" data-a="DAL" data-h="PHI"
          data-an="Cowboys" data-hn="Eagles" data-ac="#..." data-hc="#..."></div>
   which fills itself in (and refreshes every 30 s while the game is live and the page is open). */
var JSHOdds = window.JSHOdds || (window.JSHOdds = (function(){
  var D = document, W = window;
  var SPEC = { nfl: {n: 4, len: 900, ot: 600, sd: 13.5, word: 'quarter'}, cfb: {n: 4, len: 900, ot: 0, sd: 16, word: 'quarter'},
               nba: {n: 4, len: 720, ot: 300, sd: 12, word: 'quarter'}, cbb: {n: 2, len: 1200, ot: 300, sd: 11, word: 'half'} };
  var spec = function(lg){ return SPEC[lg] || SPEC.nfl; };
  function cdf(z){ var t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2);
    var p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
  function secs(c){ var s = String(c == null ? '' : c).trim(), m = /^(\d+):(\d+(?:\.\d+)?)$/.exec(s); if (m) return +m[1] * 60 + +m[2]; m = /^(\d+(?:\.\d+)?)$/.exec(s); return m ? +m[1] : 0; }
  /* where a live game stands, from a period number and ESPN's short status ("8:42 - 3rd", "Halftime", "End of 1st") */
  function fromDet(det, per, lg){ var d = String(det || ''), s = spec(lg), stop = /^end|halftime/i.test(d);
    var m = /(\d+:\d+(?:\.\d+)?)/.exec(d) || /(?:^|\s)(\d+\.\d+)(?:\s|$)/.exec(d);
    /* no period number (college basketball keeps only the status text): read it from "2nd Half", "OT", "2OT", "Halftime" */
    if (!(+per)) { var q = /(\d)(?:st|nd|rd|th)/i.exec(d), o = /(\d)\s*OT/i.exec(d); per = /halftime/i.test(d) ? (s.n === 2 ? 1 : 2) : /OT/i.test(d) ? s.n + (o ? +o[1] : 1) : q ? +q[1] : 1; }
    return {per: +per || 1, sec: m && !stop ? secs(m[1]) : 0}; }
  /* seconds played so far, and the share of the game still to play */
  function played(lg, per, sec){ var s = spec(lg), T = s.n * s.len; if (!per) return 0; if (per <= s.n) return (per - 1) * s.len + (s.len - sec);
    var k = per - s.n; return s.ot ? T + (k - 1) * s.ot + (s.ot - sec) : T + k * 60; }
  function left(lg, per, sec){ var s = spec(lg), T = s.n * s.len; if (!per) return 1; if (per <= s.n) return Math.max(0, Math.min(1, ((s.n - per) * s.len + sec) / T));
    return s.ot ? Math.max(0, sec / T) : 0.03; }
  /* points come in chunks (a touchdown, a three), so a late lead is never quite as safe as smooth math says: part of the
     spread is kept as "one more score can still happen" until the last possession (NFL/CFB 2:30, NBA 24 s, CBB 30 s).
     The two parts add up to the hub's own spread, so before the game this is still exactly the hub's pregame chance.
     Checks: NFL up 7 with 2:00 left about 93%; NBA up 3 with 30 s left about 86%. */
  var LUMP = {nfl: [4.5, 150], cfb: [5, 150], nba: [2.5, 24], cbb: [2.5, 30]};
  function prob(lg, lead, frac, mu, sd){ sd = +sd || spec(lg).sd; mu = +mu || 0; if (frac <= 0.0004) return lead > 0 ? 1 : lead < 0 ? 0 : 0.5;
    var s = spec(lg), L = LUMP[lg] || LUMP.nfl, c = Math.min(L[0], sd * 0.6), base = sd * sd - c * c, g = Math.min(1, frac * s.n * s.len / L[1]);
    return cdf((lead + mu * frac) / Math.sqrt(base * frac + c * c * g)); }
  /* the home team's chance right now: o = {lg, mu, sd, as, hs, per, det} (det = ESPN's short status) */
  function now(o){ var w = fromDet(o.det, o.per, o.lg); return prob(o.lg, (+o.hs || 0) - (+o.as || 0), left(o.lg, w.per, w.sec), o.mu, o.sd); }
  function perName(lg, per){ var s = spec(lg); if (per > s.n) return (per - s.n > 1 ? (per - s.n) + 'OT' : 'OT');
    return s.n === 2 ? (per === 1 ? '1st half' : '2nd half') : ['1st', '2nd', '3rd', '4th'][per - 1] + ' quarter'; }
  function clock(sec){ sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2); }
  /* the line through a game: o = {lg, mu, sd}, tl = [[per, secLeft, away, home], ...], end = {per, sec} or null (final) */
  function series(o, tl, end){
    var s = spec(o.lg), T = s.n * s.len, ev = [];
    (tl || []).forEach(function(e){ ev.push({t: played(o.lg, e[0], e[1]), f: left(o.lg, e[0], e[1]), a: +e[2], h: +e[3], per: +e[0], sec: +e[1]}); });
    ev.sort(function(x, y){ return x.t - y.t; });
    var last = ev.length ? ev[ev.length - 1] : null;
    var endT = end ? played(o.lg, end.per, end.sec) : Math.max(T, last ? last.t : T);
    var step = s.len / 30, pts = [], i = 0, lead = 0, a = 0, h = 0, swing = null, marks = [];
    var at = function(t){ if (t <= T) return Math.max(0, (T - t) / T); if (!s.ot) return 0.03; var k = Math.floor((t - T) / s.ot); return Math.max(0, (s.ot - (t - T - k * s.ot)) / T); };
    for (var t = 0; ; t += step) {
      var tt = Math.min(t, endT);
      while (i < ev.length && ev[i].t <= tt) {
        var e = ev[i], f = e.f, p0 = prob(o.lg, lead, f, o.mu, o.sd);
        var da = e.a - a, dh = e.h - h;
        pts.push({t: e.t, p: p0}); lead = e.h - e.a; a = e.a; h = e.h;
        var p1 = prob(o.lg, lead, f, o.mu, o.sd); pts.push({t: e.t, p: p1});
        if (da > 0 || dh > 0) marks.push({t: e.t, p: p1, home: dh >= da, pts: Math.max(da, dh), a: e.a, h: e.h});   /* 12-22: each score, for the chart's dots and the finger read-out */
        if (!swing || Math.abs(p1 - p0) > Math.abs(swing.d)) swing = {d: p1 - p0, p0: p0, p1: p1, e: e, home: e.h > (i ? ev[i - 1].h : 0)};
        i++;
      }
      pts.push({t: tt, p: end || tt < endT ? prob(o.lg, lead, at(tt), o.mu, o.sd) : (lead > 0 ? 1 : lead < 0 ? 0 : 0.5)});
      if (tt >= endT) break;
    }
    return {pts: pts, endT: Math.max(endT, 1), T: T, swing: swing, a: a, h: h, ev: marks};
  }
  var esc = function(x){ return String(x == null ? '' : x).replace(/[&<>"]/g, function(c){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); };
  var pc = function(p){ var v = Math.round(p * 100); return (p > 0 && v === 0 ? '<1' : p < 1 && v === 100 ? '>99' : v) + '%'; };
  /* the chart: home chance on top (home color), away chance underneath (away color) */
  /* 12-22 ("improve the feel and graphics"): the chart is a graphic now, not a thin line. Each team's color fills its
     side and deepens toward its edge; football games get a dot on every score (bigger for a touchdown), every game a ring
     on the biggest swing and a dot where it stands now; the teams are named at their edge; and a finger or the mouse
     dragged across it reads out the clock, the score and the chance at that moment (scrubOn, below). The dots and the
     read-out are plain HTML over the stretched SVG, so they stay round and sharp. `live` pulses the last dot; `go`
     skips the draw-in (a card that has already played it). */
  function chart(o, S, live, go){
    var Wd = 600, H = 150, pt = 12, pb = 12, X = function(t){ return Wd * t / S.endT; }, Y = function(p){ return pt + (H - pt - pb) * (1 - p); };
    var line = S.pts.map(function(q, k){ return (k ? 'L' : 'M') + X(q.t).toFixed(1) + ' ' + Y(q.p).toFixed(1); }).join('');
    var area = line + 'L' + X(S.pts[S.pts.length - 1].t).toFixed(1) + ' ' + Y(0.5) + 'L0 ' + Y(0.5) + 'Z';
    var id = 'wo' + Math.random().toString(36).slice(2, 8), s = spec(o.lg), grid = '', mid = Y(0.5), hc = esc(o.hc || '#5b8cff'), ac = esc(o.ac || '#ff7a59');
    for (var k = 1; k < s.n && k * s.len < S.endT; k++) grid += '<line x1="' + X(k * s.len) + '" x2="' + X(k * s.len) + '" y1="' + pt + '" y2="' + (H - pb) + '" class="wo-g"/>';
    if (S.endT > S.T) grid += '<line x1="' + X(S.T) + '" x2="' + X(S.T) + '" y1="' + pt + '" y2="' + (H - pb) + '" class="wo-g ot"/>';
    [0.25, 0.75].forEach(function(q){ grid += '<line x1="0" x2="' + Wd + '" y1="' + Y(q) + '" y2="' + Y(q) + '" class="wo-q"/>'; });
    var lab = s.n === 2 ? ['1st half', '2nd half'] : ['Q1', 'Q2', 'Q3', 'Q4'], labs = '';
    var at = function(t){ return (X(t) / Wd * 100).toFixed(2) + '%'; }, up = function(p){ return (Y(p) / H * 100).toFixed(2) + '%'; };
    /* a live game's chart ends at "now": quarters not started yet get no label (they used to sit past the card's edge and
       made the page scroll sideways on phones, 2026-12-12), and the quarter being played is labelled over its played part */
    lab.forEach(function(L, k){ if (k * s.len >= S.endT) return; labs += '<span style="left:' + at((k * s.len + Math.min((k + 1) * s.len, S.endT)) / 2) + '">' + L + '</span>'; });
    if (S.endT > S.T) labs += '<span style="left:' + at((S.T + S.endT) / 2) + '">OT</span>';
    /* the dots: every score in football; in basketball (a score every few seconds) only the biggest swing */
    var hoops = o.lg === 'nba' || o.lg === 'cbb', w = S.swing && Math.abs(S.swing.d) >= 0.08 ? S.swing : null, dots = '';
    (hoops ? [] : S.ev || []).forEach(function(m){ dots += '<i class="wo-dot' + (m.pts >= 6 ? ' td' : '') + (w && w.e.t === m.t ? ' sw' : '') + '" style="left:' + at(m.t) + ';top:' + up(m.p) + ';--c:' + (m.home ? hc : ac) + '"></i>'; });
    if (hoops && w) dots += '<i class="wo-dot td sw" style="left:' + at(w.e.t) + ';top:' + up(w.p1) + ';--c:' + (w.home ? hc : ac) + '"></i>';
    var end = S.pts[S.pts.length - 1];
    dots += '<i class="wo-end' + (live ? ' live' : '') + '" style="left:' + at(end.t) + ';top:' + up(end.p) + ';--c:' + (end.p >= 0.5 ? hc : ac) + '"></i>';
    return '<div class="wo-wrap"><div class="wo-plot' + (go ? ' wo-go' : '') + '"><div class="wo-sv"><svg class="wo-svg" viewBox="0 0 ' + Wd + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(o.hn) + ' win chance through the game">'
      + '<defs><clipPath id="' + id + 't"><rect x="0" y="0" width="' + Wd + '" height="' + mid + '"/></clipPath><clipPath id="' + id + 'b"><rect x="0" y="' + mid + '" width="' + Wd + '" height="' + H + '"/></clipPath>'
      + '<linearGradient id="' + id + 'h" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + pt + '" y2="' + mid + '"><stop offset="0" stop-color="' + hc + '" stop-opacity=".7"/><stop offset="1" stop-color="' + hc + '" stop-opacity=".14"/></linearGradient>'
      + '<linearGradient id="' + id + 'a" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + mid + '" y2="' + (H - pb) + '"><stop offset="0" stop-color="' + ac + '" stop-opacity=".14"/><stop offset="1" stop-color="' + ac + '" stop-opacity=".7"/></linearGradient></defs>'
      + grid + '<line x1="0" x2="' + Wd + '" y1="' + mid + '" y2="' + mid + '" class="wo-mid"/>'
      + '<path d="' + area + '" fill="url(#' + id + 'h)" clip-path="url(#' + id + 't)"/>'
      + '<path d="' + area + '" fill="url(#' + id + 'a)" clip-path="url(#' + id + 'b)"/>'
      + '<path d="' + line + '" class="wo-lg" vector-effect="non-scaling-stroke"/><path d="' + line + '" class="wo-ln" vector-effect="non-scaling-stroke"/></svg></div>'
      + '<span class="wo-tm t"><i style="background:' + hc + '"></i>' + esc(o.h) + '</span><span class="wo-tm b"><i style="background:' + ac + '"></i>' + esc(o.a) + '</span>'
      + dots + '<i class="wo-x" hidden></i><i class="wo-cur" hidden></i><span class="wo-tip" hidden></span></div><div class="wo-ax">' + labs + '</div></div>';
  }
  /* the finger (or mouse) read-out: where on the clock that spot is, the score then, and the chance then */
  function whenAt(lg, t){ var s = spec(lg), T = s.n * s.len;
    if (t <= T) { var per = Math.min(s.n, Math.floor(t / s.len) + 1); return {per: per, sec: s.len - (t - (per - 1) * s.len)}; }
    if (!s.ot) return {per: s.n + Math.max(1, Math.ceil((t - T) / 60)), sec: null};
    var k = Math.floor((t - T - 0.001) / s.ot); return {per: s.n + k + 1, sec: s.ot - (t - T - k * s.ot)}; }
  function scrubOn(el){ if (el._sc) return; el._sc = 1; var hideT = 0;
    var hide = function(){ ['.wo-x', '.wo-cur', '.wo-tip'].forEach(function(s){ var n = el.querySelector(s); if (n) n.hidden = true; }); };
    var mv = function(e){ var pl = e.target && e.target.closest ? e.target.closest('.wo-plot') : null, d = el._d; if (!pl || !d) { if (e.pointerType === 'mouse') hide(); return; }
      clearTimeout(hideT); var r = pl.getBoundingClientRect(); if (!r.width) return; var f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), S = d.S, o = d.o, t = f * S.endT;
      var pts = S.pts, p = pts[0].p; for (var k = 1; k < pts.length; k++) { var a = pts[k - 1], b = pts[k]; if (b.t <= t) { p = b.p; continue; } p = b.t > a.t ? a.p + (b.p - a.p) * (t - a.t) / (b.t - a.t) : a.p; break; }
      var sa = 0, sh = 0; (S.ev || []).forEach(function(m){ if (m.t <= t) { sa = m.a; sh = m.h; } });
      var w = whenAt(o.lg, t), x = pl.querySelector('.wo-x'), c = pl.querySelector('.wo-cur'), tip = pl.querySelector('.wo-tip'); if (!x || !c || !tip) return;
      tip.innerHTML = '<b>' + esc(perShort(o.lg, w.per) + (w.sec == null ? '' : ' ' + clock(w.sec))) + '</b><span>' + esc(o.a) + ' ' + sa + ' · ' + esc(o.h) + ' ' + sh + '</span><em>' + esc(p >= 0.5 ? o.h : o.a) + ' ' + pc(Math.max(p, 1 - p)) + '</em>';
      x.hidden = c.hidden = tip.hidden = false; x.style.left = c.style.left = (f * 100).toFixed(2) + '%'; c.style.top = ((12 + 126 * (1 - p)) / 150 * 100).toFixed(2) + '%';
      var tw = tip.offsetWidth / 2 + 2; tip.style.left = Math.max(tw, Math.min(r.width - tw, f * r.width)).toFixed(0) + 'px';
      tip.classList.toggle('lo', p > 0.72); };   /* the chip drops to the bottom when the line is up where it would sit */
    var out = function(e){ if (e.pointerType === 'mouse') hide(); else { clearTimeout(hideT); hideT = setTimeout(hide, 1600); } };
    el.addEventListener('pointermove', mv, {passive: true}); el.addEventListener('pointerdown', mv, {passive: true});
    el.addEventListener('pointerleave', out, {passive: true}); el.addEventListener('pointerup', out, {passive: true}); el.addEventListener('pointercancel', out, {passive: true}); }
  /* draw the line in once, the first time the chart is on screen */
  var DRAWN = {};   /* games whose chart has played its draw-in: a page that rebuilds the card does not replay it */
  function goWhenSeen(el){ if (el._go || el._io) return; var key = el.dataset.lg + '|' + el.dataset.id; var fire = function(){ el._go = 1; DRAWN[key] = 1; var pl = el.querySelector('.wo-plot'); if (pl) pl.classList.add('wo-go'); };
    if (!W.IntersectionObserver) { fire(); return; }
    el._io = new IntersectionObserver(function(en){ if (en.some(function(x){ return x.isIntersecting; })) { el._io.disconnect(); el._io = null; W.requestAnimationFrame(fire); } }, {threshold: 0.3}); el._io.observe(el); }
  /* the words under the chart */
  function story(o, S, live){
    var out = [], p = S.pts[S.pts.length - 1].p, homeUp = p >= 0.5;
    if (live) out.push('<b>' + esc(homeUp ? o.hn : o.an) + ' ' + pc(homeUp ? p : 1 - p) + '</b> to win right now');
    else { var lowH = 1, lowA = 1; S.pts.forEach(function(q){ lowH = Math.min(lowH, q.p); lowA = Math.min(lowA, 1 - q.p); });
      var win = S.h > S.a ? 'h' : S.a > S.h ? 'a' : ''; if (win) { var low = win === 'h' ? lowH : lowA; out.push('<b>' + esc(win === 'h' ? o.hn : o.an) + '</b> won' + (low < 0.25 ? ' after falling to ' + pc(low) + ' at their lowest' : low > 0.5 ? ', and were favored the whole way' : '')); } }
    var w = S.swing;
    if (w && Math.abs(w.d) >= 0.08) { var who = w.home ? o.hn : o.an, b = w.home ? w.p0 : 1 - w.p0, a = w.home ? w.p1 : 1 - w.p1;
      out.push('Biggest swing: ' + esc(who) + ' scored with ' + clock(w.e.sec) + ' left in the ' + perName(o.lg, w.e.per) + ' (' + w.e.a + '–' + w.e.h + ') and went from ' + pc(b) + ' to ' + pc(a) + '.'); }
    return out.join(' · ');
  }
  /* ---------- the live game center (2026-11-10, stage 3 of Jamo's big upgrade: "Live game experience") ----------
     The Win chance card is built once and then updated in place, so its parts can move instead of being redrawn:
     a meter that slides to the new odds, the line through the game, a momentum strip (the last scores as blocks in team
     colors, with the run in words), and a scoring feed whose new lines slide in. Everything comes from the scoring
     timeline (tl) the card already loads. A slim scoreboard also drops in under the hub header once the big score
     header has scrolled away (miniBar, below). */
  var CSS = '.wo-wait{min-height:390px}.wo-wait[data-live]{min-height:687px}@media (min-width:900px){.wo-wait{min-height:378px}.wo-wait[data-live]{min-height:675px}}.wo-w1,.wo-w2{display:block;border-radius:7px;background:var(--surface-3,rgba(255,255,255,.08));opacity:.55}.wo-w1{height:12px;margin:34px 0 14px}.wo-w2{height:190px;border-radius:12px}'
    + '.wo{margin-top:14px}.wo .wo-hd{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}'
    + '.wo-live{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#ff6b81}'
    + '.wo-live[hidden]{display:none}'
    + '.wo-live i{width:8px;height:8px;border-radius:50%;background:#ff4d6d;box-shadow:0 0 0 0 rgba(255,77,109,.6);animation:woPulse 1.6s ease-out infinite}'
    + '@keyframes woPulse{to{box-shadow:0 0 0 9px rgba(255,77,109,0)}}'
    + '.wo-ml{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:13px;font-weight:700;color:var(--ink-2,#aab4c5)}'
    + '.wo-ml b{font-size:22px;font-weight:800;color:var(--ink,#e8eef8);font-variant-numeric:tabular-nums;letter-spacing:-.01em}.wo-ml em{font-style:normal}'
    + '.wo-mb{display:flex;gap:3px;height:12px;margin:6px 0 2px;border-radius:7px;overflow:hidden}'
    + '.wo-mb i{display:block;height:100%;min-width:3px;border-radius:2px;transition:width 1s cubic-bezier(.2,.8,.2,1)}.wo-mb i.h{flex:1 1 0}'
    + '.wo-wrap{margin:10px 0 6px}.wo-ax{position:relative;height:16px;overflow:hidden}.wo-ax span{position:absolute;top:2px;transform:translateX(-50%);font-size:11px;font-weight:600;color:var(--ink-3,#8f9aac);white-space:nowrap}'
    + '.wo-svg line{vector-effect:non-scaling-stroke}'
    + '.wo-svg{display:block;width:100%;height:150px;margin:0;overflow:visible}.wo-svg text{font-size:11px;fill:var(--ink-3,#8f9aac);font-weight:600}'
    + '@media (min-width:900px){.wo-svg{height:190px}}'
    + '.wo-plot{position:relative;margin:0 6px;touch-action:pan-y;cursor:crosshair;-webkit-user-select:none;user-select:none}'
    + '.wo-q{stroke:var(--line,#2a3448);stroke-width:1;opacity:.5}.wo-lg{fill:none;stroke:var(--ink,#e8eef8);stroke-width:6;stroke-linejoin:round;opacity:.07}'
    + '.wo-tm{position:absolute;left:0;display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:800;letter-spacing:.06em;line-height:1;color:var(--ink-2,#aab4c5);pointer-events:none}'
    + '.wo-tm i{width:8px;height:8px;border-radius:2px}.wo-tm.t{top:-2px}.wo-tm.b{bottom:-2px}'
    + '.wo-dot,.wo-end,.wo-cur{position:absolute;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none}'
    + '.wo-dot{width:7px;height:7px;background:var(--c);box-shadow:0 0 0 1.5px color-mix(in srgb,var(--ink,#e8eef8) 85%,transparent)}.wo-dot.td{width:10px;height:10px}'
    + '.wo-dot.sw{box-shadow:0 0 0 1.5px color-mix(in srgb,var(--ink,#e8eef8) 85%,transparent),0 0 0 5px color-mix(in srgb,var(--ink,#e8eef8) 22%,transparent)}'
    + '.wo-end{width:9px;height:9px;background:var(--ink,#e8eef8);box-shadow:0 0 0 4px color-mix(in srgb,var(--c) 55%,transparent)}'
    + '.wo-end.live{animation:woEnd 1.8s ease-out infinite}@keyframes woEnd{0%{box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 70%,transparent)}100%{box-shadow:0 0 0 12px color-mix(in srgb,var(--c) 0%,transparent)}}'
    + '.wo-x{position:absolute;top:0;bottom:0;width:1px;margin-left:-.5px;background:color-mix(in srgb,var(--ink,#e8eef8) 55%,transparent);pointer-events:none}.wo-x[hidden],.wo-cur[hidden],.wo-tip[hidden]{display:none}'
    + '.wo-cur{width:11px;height:11px;background:var(--ink,#e8eef8);box-shadow:0 0 0 3px color-mix(in srgb,var(--ink,#e8eef8) 25%,transparent)}'
    + '.wo-tip{position:absolute;top:-6px;transform:translateX(-50%);display:flex;align-items:center;gap:8px;padding:5px 9px;border-radius:9px;white-space:nowrap;pointer-events:none;z-index:2;font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;'
    + 'color:var(--ink-2,#aab4c5);background:var(--surface,#0e1422);border:1px solid var(--line,#2a3448);box-shadow:0 6px 18px rgba(0,0,0,.35)}.wo-tip.lo{top:auto;bottom:-6px}'
    + '.wo-tip b,.wo-tip em{font-style:normal;font-weight:800;color:var(--ink,#e8eef8)}'
    + '@media (prefers-reduced-motion:no-preference){.wo-sv{clip-path:inset(-12px 100% -12px 0);transition:clip-path 1.2s cubic-bezier(.3,.6,.2,1)}.wo-go .wo-sv{clip-path:inset(-12px -12px -12px 0)}'
    + '.wo-dot,.wo-end{transition:transform .4s cubic-bezier(.3,1.5,.5,1) .95s}.wo-plot:not(.wo-go) .wo-dot,.wo-plot:not(.wo-go) .wo-end{transform:translate(-50%,-50%) scale(0)}'
    + '.wo-tm{transition:opacity .4s .3s}.wo-plot:not(.wo-go) .wo-tm{opacity:0}}'
    + '.wo-g{stroke:var(--line,#2a3448);stroke-width:1;stroke-dasharray:3 4}.wo-g.ot{stroke-dasharray:none}.wo-mid{stroke:var(--ink-3,#8f9aac);stroke-width:1;opacity:.55}'
    + '.wo-ln{fill:none;stroke:var(--ink,#e8eef8);stroke-width:2.2;stroke-linejoin:round}'
    + '.wo-tag{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;font-size:11.5px;font-weight:800;line-height:1.5;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--ink,#e8eef8);background:color-mix(in srgb,var(--accent,#5b8cff) 18%,transparent);border:1px solid color-mix(in srgb,var(--accent,#5b8cff) 35%,transparent)}'
    + '.wo .wo-s{font-size:13.5px;line-height:1.45;color:var(--ink-2,#aab4c5)}.wo .wo-s b{color:var(--ink,#e8eef8)}.wo .wo-n{margin-top:8px;font-size:12px;color:var(--ink-3,#8f9aac)}'
    + '.wo-k2{margin:14px 0 6px;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3,#8f9aac)}'
    + '.wo-mos{display:flex;gap:3px;height:22px}.wo-mos i{display:block;min-width:5px;border-radius:5px;opacity:.9}'
    + '.wo-mot{margin-top:6px;font-size:13.5px;color:var(--ink-2,#aab4c5)}.wo-mot b{color:var(--ink,#e8eef8)}'
    + '.wo-fi{display:grid;grid-template-columns:10px minmax(0,1fr) auto auto;align-items:center;gap:10px;padding:7px 0;font-size:13.5px;border-top:1px solid color-mix(in srgb,var(--line,#2a3448) 70%,transparent)}'
    + '.wo-fi:first-child{border-top:0}.wo-fi i{width:10px;height:10px;border-radius:3px}.wo-fi b{font-weight:700;color:var(--ink,#e8eef8)}'
    + '.wo-fi span{font-weight:800;font-variant-numeric:tabular-nums;color:var(--ink,#e8eef8)}.wo-fi small{font-size:12px;color:var(--ink-3,#8f9aac);white-space:nowrap}'
    + '@media (prefers-reduced-motion:no-preference){.wo-fi.new{animation:woIn .5s cubic-bezier(.2,.8,.2,1)}}'
    + '@keyframes woIn{from{opacity:0;transform:translateY(-10px);background:color-mix(in srgb,var(--accent,#5b8cff) 22%,transparent)}}'
    /* the slim scoreboard under the hub header */
    + '#jsh-mini{position:fixed;left:0;right:0;z-index:19;display:flex;align-items:center;justify-content:center;gap:9px;height:42px;padding:0 12px;cursor:pointer;'
    + 'font:700 14px/1 Inter,system-ui,sans-serif;color:var(--ink,#e8eef8);background:color-mix(in srgb,var(--surface,#0e1422) 86%,transparent);'
    + '-webkit-backdrop-filter:blur(16px) saturate(1.4);backdrop-filter:blur(16px) saturate(1.4);border-bottom:1px solid var(--line,#2a3448);'
    + 'transform:translateY(-120%);opacity:0;transition:transform .26s cubic-bezier(.2,.8,.2,1),opacity .2s;pointer-events:none}'
    + '#jsh-mini.on{transform:none;opacity:1;pointer-events:auto}'
    + '#jsh-mini img{width:22px;height:22px;object-fit:contain}#jsh-mini b{font-size:17px;font-weight:800;font-variant-numeric:tabular-nums}'
    + '#jsh-mini .d{opacity:.45}#jsh-mini .c{font-size:12px;font-weight:600;color:var(--ink-2,#aab4c5);white-space:nowrap;margin-left:4px}'
    + '@media (max-width:420px){#jsh-mini .ab{display:none}}';
  function css(){ if (D.getElementById('wo-css')) return; var s = D.createElement('style'); s.id = 'wo-css'; s.textContent = CSS; (D.head || D.documentElement).appendChild(s); }
  function opts(el){ var d = el.dataset; return {lg: d.lg, id: d.id, mu: +d.mu || 0, sd: +d.sd || spec(d.lg).sd, a: d.a, h: d.h, an: d.an || d.a, hn: d.hn || d.h, ac: d.ac, hc: d.hc}; }
  var perShort = function(lg, per){ var s = spec(lg); if (per > s.n) return per - s.n > 1 ? (per - s.n) + 'OT' : 'OT'; return s.n === 2 ? (per === 1 ? '1st half' : '2nd half') : ['1st', '2nd', '3rd', '4th'][per - 1]; };
  /* every scoring change as {home (who scored), pts, a, h, per, sec}, oldest first */
  function scores(o, tl){ var out = [], pa = 0, ph = 0; (tl || []).slice().sort(function(x, y){ return played(o.lg, x[0], x[1]) - played(o.lg, y[0], y[1]); }).forEach(function(e){
      var a = +e[2], h = +e[3], da = a - pa, dh = h - ph; pa = a; ph = h; if (da > 0) out.push({home: false, pts: da, a: a, h: h, per: +e[0], sec: +e[1]}); if (dh > 0) out.push({home: true, pts: dh, a: a, h: h, per: +e[0], sec: +e[1]}); }); return out; }
  function momentum(o, ev){
    var hoops = o.lg === 'nba' || o.lg === 'cbb', n = hoops ? 12 : 6, last = ev.slice(-n); if (last.length < 2) return '';
    var blocks = last.map(function(e){ return '<i style="flex:' + e.pts + ' 1 0;background:' + esc(e.home ? o.hc : o.ac) + '" title="' + esc((e.home ? o.hn : o.an) + ' +' + e.pts + ' (' + e.a + '–' + e.h + ')') + '"></i>'; }).join('');
    /* the run in words: unanswered points first, else who has had the better of the last stretch */
    var side = last[last.length - 1].home, run = 0, cnt = 0; for (var i = last.length - 1; i >= 0 && last[i].home === side; i--) { run += last[i].pts; cnt++; }
    var ha = 0, aa = 0; last.forEach(function(e){ if (e.home) ha += e.pts; else aa += e.pts; });
    var text, who = function(home){ return '<b>' + esc(home ? o.hn : o.an) + '</b>'; };
    if (cnt >= (hoops ? 3 : 2) && run >= (hoops ? 6 : 10)) text = who(side) + ' on a ' + run + '–0 run';
    else if (Math.abs(ha - aa) >= (hoops ? 7 : 10)) text = who(ha > aa) + ' ' + Math.max(ha, aa) + '–' + Math.min(ha, aa) + ' over the last ' + last.length + ' scores';
    else text = 'Back and forth: ' + esc(o.an) + ' ' + aa + ', ' + esc(o.hn) + ' ' + ha + ' over the last ' + last.length + ' scores';
    return '<div class="wo-k2">Momentum</div><div class="wo-mos">' + blocks + '</div><div class="wo-mot">' + text + '</div>';
  }
  function feed(el, o, ev){
    var last = ev.slice(-5).reverse(); if (!last.length) return '';
    var key = function(e){ return e.per + '|' + e.sec + '|' + e.a + '|' + e.h; }, seen = el._seen, fresh = {};
    var html = '<div class="wo-k2">Scoring feed</div>' + last.map(function(e){ var k = key(e); fresh[k] = 1;
      return '<div class="wo-fi' + (seen && !seen[k] ? ' new' : '') + '"><i style="background:' + esc(e.home ? o.hc : o.ac) + '"></i><b>' + esc(e.home ? o.hn : o.an) + ' +' + e.pts + '</b><span>' + e.a + '–' + e.h + '</span><small>' + clock(e.sec) + ' ' + perShort(o.lg, e.per) + '</small></div>'; }).join('');
    el._seen = seen ? Object.assign(seen, fresh) : fresh; return html;
  }
  function draw(el, j){
    var o = opts(el), st = String(j.st || ''), live = /IN_PROGRESS|HALFTIME|END_PERIOD|DELAYED/.test(st), fin = /FINAL/.test(st);
    var k = o.lg + '|' + o.id; el._j = j; el._at = Date.now();
    if (!live && !fin) { el.hidden = true; NONE[k] = Date.now(); return; }
    var end = live ? {per: (j.pc && j.pc[0]) || 1, sec: (j.pc && j.pc[1]) || 0} : null;
    var S = series(o, j.tl || [], end); if (S.pts.length < 2) { el.hidden = true; NONE[k] = Date.now(); return; }
    delete NONE[k]; KEPT[k] = el;
    var p = S.pts[S.pts.length - 1].p, fav = o.mu >= 0 ? o.hn : o.an, q = function(s){ return el.querySelector(s); }, first = !el._built;
    el.hidden = false; el.classList.remove('wo-wait');
    if (first) { el._built = true;
      el.innerHTML = '<div class="hd wo-hd"><h3>Win chance</h3><span class="wo-live" hidden><i></i>Live</span></div><div class="bd">'
        + '<div class="wo-ml"><span><b class="pa">50%</b> <em>' + esc(o.an) + '</em></span><span><em>' + esc(o.hn) + '</em> <b class="ph">50%</b></span></div>'
        + '<div class="wo-mb"><i class="a" style="width:50%;background:' + esc(o.ac || '#ff7a59') + '"></i><i class="h" style="background:' + esc(o.hc || '#5b8cff') + '"></i></div>'
        + '<div class="wo-c"></div><div class="wo-s"></div><div class="wo-mo"></div><div class="wo-fd"></div><div class="wo-n"></div></div>'; }
    q('.wo-live').hidden = !live; q('.pa').textContent = pc(1 - p); q('.ph').textContent = pc(p);
    var set = function(){ var a = q('.wo-mb .a'); if (a) a.style.width = Math.max(2, Math.min(98, (1 - p) * 100)).toFixed(1) + '%'; };
    if (first) setTimeout(set, 60); else set();                                  /* the first time, slide from even to the real odds */
    if (DRAWN[o.lg + '|' + o.id]) el._go = 1;
    el._d = {o: o, S: S}; q('.wo-c').innerHTML = chart(o, S, live, el._go); q('.wo-s').innerHTML = story(o, S, live); scrubOn(el); goWhenSeen(el);
    var ev = scores(o, j.tl);
    q('.wo-mo').innerHTML = live ? momentum(o, ev) : ''; q('.wo-fd').innerHTML = live ? feed(el, o, ev) : '';
    q('.wo-n').innerHTML = 'The hub’s own live model: the score, the time left and the hub’s pregame pick (' + (Math.abs(o.mu) < 0.05 ? 'a toss-up' : esc(fav) + ' by ' + Math.abs(o.mu).toFixed(1)) + ').' + (live ? ' Updates every 30 seconds.' : '');
    if (live && !el._wt) el._wt = setInterval(function(){ if (!el.isConnected) { clearInterval(el._wt); el._wt = 0; return; } if (!D.hidden) load(el); }, 30000);
    if (!live && el._wt) { clearInterval(el._wt); el._wt = 0; }
    /* 12-30: a live card only ever grows - a story that needs one line less must not pull the page up under the reader */
    if (live && el.isConnected) { var w = el.offsetWidth; if (el._mw !== w) { el._mw = w; el._mh = 0; el.style.minHeight = ''; } var h = el.offsetHeight; if (h > (el._mh || 0)) { el._mh = h; el.style.minHeight = h + 'px'; } } else if (el._mh) { el._mh = 0; el.style.minHeight = ''; }
  }
  /* 12-29: the card holds its place while the play-by-play is on its way (it used to appear a second in and push the page down 450px); no data, no card */
  function gone(el){ if (el.classList.contains('wo-wait')) { el.hidden = true; NONE[el.dataset.lg + '|' + el.dataset.id] = Date.now(); } }
  /* 12-30 (live pages): a live page is drawn again with every score change. The card used to start over each time - a short
     placeholder, a new request, then the full card - which moved everything under it by about 300px twice a minute. Now the
     finished card is carried over to the new page (KEPT), and a card whose answer is already here is drawn on the spot. */
  var KEPT = {}, NONE = {}, DK = ['mu', 'sd', 'a', 'h', 'an', 'hn', 'ac', 'hc'];
  var url = function(o){ return '/api/' + o.lg + '/game?event=' + encodeURIComponent(o.id); };
  function adopt(ph){ var old = KEPT[ph.dataset.lg + '|' + ph.dataset.id]; if (!old || old === ph || !old._built || old.isConnected || Date.now() - old._at > 3e5) return false;
    var diff = false; DK.forEach(function(k){ if (old.dataset[k] !== ph.dataset[k]) { diff = true; if (ph.dataset[k] == null) delete old.dataset[k]; else old.dataset[k] = ph.dataset[k]; } });
    ph.parentNode.replaceChild(old, ph); var nj = W.jshGet && jshGet.peek && jshGet.peek(url(opts(old))); if (nj && nj !== old._j && nj.t !== old._j.t) draw(old, nj); else if (diff) { var at = old._at; draw(old, old._j); old._at = at; } if (Date.now() - old._at > 25e3 || (/IN_PROGRESS|HALFTIME|END_PERIOD|DELAYED/.test(String(old._j.st || '')) && !old._wt)) load(old); return true; }
  function load(el){ var o = opts(el); if (!o.lg || !o.id) { gone(el); return; }
    (window.jshGet || fetch)(url(o), {cache: 'no-store'}).then(function(r){ return r.ok ? r.json() : null; }).then(function(j){ if (!el.isConnected) return; if (j) (window.jshKeep || function(x, f){ f(); })(el, function(){ draw(el, j); }); else gone(el); }).catch(function(){ gone(el); }); }
  function scan(root){ (root && root.querySelectorAll ? root : D).querySelectorAll('.wo[data-lg]:not([data-wo-on])').forEach(function(el){ if (adopt(el)) return; el.setAttribute('data-wo-on', '1'); el.classList.add('card', 'wo-wait'); el.innerHTML = '<div class="hd wo-hd"><h3>Win chance</h3></div><div class="bd" aria-hidden="true"><i class="wo-w1"></i><i class="wo-w2"></i></div>'; css(); var o = opts(el), j = window.jshGet && jshGet.peek && o.lg && o.id ? jshGet.peek(url(o)) : null; if (NONE[o.lg + '|' + o.id] > Date.now() - 9e4) el.hidden = true; if (j) draw(el, j); if (!el._built) load(el); }); sparks(root); }
  if (window.jshDrawn) jshDrawn.on(function(){ scan(); });
  /* the slim scoreboard: on a game page, once the big score header has scrolled under the hub header, the teams, score,
     clock and live win chance stay pinned there; tap it to go back to the top. Reads window.JSH_GAME(id). */
  function miniBar(v){
    var bar = D.createElement('div'); bar.id = 'jsh-mini'; bar.setAttribute('role', 'button'); bar.setAttribute('aria-label', 'Back to the top of the game'); D.body.appendChild(bar);
    bar.addEventListener('click', function(){ try { W.scrollTo({top: 0, behavior: 'smooth'}); } catch (x) { W.scrollTo(0, 0); } });
    var sig = '', raf = 0;
    var info = function(){ var m = /^#\/game\/([^\/?#]+)/.exec(location.hash); if (!m || typeof W.JSH_GAME !== 'function') return null; try { return W.JSH_GAME(decodeURIComponent(m[1])); } catch (x) { return null; } };
    var upd = function(){ raf = 0; var g = v.querySelector('.ghead'), f = g && info(), hdr = D.querySelector('header.top'), jb = D.querySelector('.jsh'), low = jb && getComputedStyle(jb).position === 'sticky' ? jb.offsetHeight : 0, top = hdr ? Math.max(low, Math.round(hdr.getBoundingClientRect().bottom)) : low;   /* 12-22: never under the pinned top bar; on phones this strip is hidden and its score shows in the bar itself (bar.js) */
      var show = !!(f && f.as != null && f.hs != null && (f.done || f.det || +f.as + +f.hs > 0) && g.getBoundingClientRect().bottom < top + 6);
      if (show) { var p = !f.done && f.det ? now({lg: f.lg, mu: f.mu, sd: f.sd, as: f.as, hs: f.hs, per: f.per, det: f.det}) : null;
        var s = [f.eid, f.as, f.hs, f.det, f.done].join('|'); if (s !== sig) { sig = s; var lg = function(u){ return u ? '<img src="' + esc(u) + '" alt="">' : ''; };
          bar.innerHTML = lg(f.al) + '<span class="ab">' + esc(f.a) + '</span><b>' + esc(f.as) + '</b><span class="d">–</span><b>' + esc(f.hs) + '</b><span class="ab">' + esc(f.h) + '</span>' + lg(f.hl)
            + '<span class="c">' + esc(f.done ? 'Final' : f.det || '') + '</span>' + (p == null ? '' : '<span class="wo-tag">' + esc(p >= 0.5 ? f.h : f.a) + ' ' + pc(Math.max(p, 1 - p)) + '</span>'); }
        bar.style.top = top + 'px'; }
      bar.classList.toggle('on', show); };
    var kick = function(){ if (!raf) raf = W.requestAnimationFrame(upd); };
    W.addEventListener('scroll', kick, {passive: true}); W.addEventListener('resize', kick); W.addEventListener('hashchange', function(){ sig = ''; setTimeout(kick, 60); });
    setInterval(function(){ if (!D.hidden && bar.classList.contains('on')) upd(); }, 5000);
  }
  /* mini win-chance line on live score cards (2026-12-03, Jamo picked "Mini win-chance lines on live score cards").
     A hub's live card asks JSHOdds.spark(its game id) for a <span class="wo-spark">; this fills it with the game's line
     so far (home team's chance: up = home, down = away, the dashed line is 50%) and who is favored now. Game facts come
     from the hub's window.JSH_GAME(id). One fetch per game every 25 s, shared by every card showing it; the last drawing
     is kept so a card that is redrawn every 30 s does not blink. No text inside the stretched SVG. */
  var SPK = {}, SBASE = /(^|\.)djgolding\.com$/.test(location.hostname) ? '' : 'https://djgolding.com';
  function sparkSVG(o, S, uid){ var X = Math.max(S.T, S.endT), x = function(t){ return (t / X * 100).toFixed(2); }, y = function(p){ return ((1 - p) * 24).toFixed(2); };
    var d = S.pts.map(function(q, i){ return (i ? 'L' : 'M') + x(q.t) + ' ' + y(q.p); }).join(''), area = d + 'L' + x(S.pts[S.pts.length - 1].t) + ' 12L0 12Z';
    return '<svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><defs><clipPath id="' + uid + 'u"><rect x="0" y="0" width="100" height="12"/></clipPath><clipPath id="' + uid + 'd"><rect x="0" y="12" width="100" height="12"/></clipPath></defs>'
      + '<path d="' + area + '" fill="' + esc(o.hc || '#5b8cff') + '" opacity=".4" clip-path="url(#' + uid + 'u)"/><path d="' + area + '" fill="' + esc(o.ac || '#ff7a59') + '" opacity=".4" clip-path="url(#' + uid + 'd)"/>'
      + '<line class="mid" x1="0" x2="100" y1="12" y2="12"/><path class="ln" d="' + d + '"/></svg>'; }
  function sparkInner(gid, j){ var f = null; try { f = typeof W.JSH_GAME === 'function' ? W.JSH_GAME(gid) : null; } catch (x) {} if (!f || !j) return null;
    if (!/IN_PROGRESS|HALFTIME|END_PERIOD|DELAYED/.test(String(j.st || ''))) return null;
    var o = {lg: f.lg, mu: +f.mu || 0, sd: +f.sd || spec(f.lg).sd, ac: f.ac, hc: f.hc};
    var S = series(o, j.tl || [], {per: (j.pc && j.pc[0]) || 1, sec: (j.pc && j.pc[1]) || 0}); if (S.pts.length < 2) return null;
    var p = S.pts[S.pts.length - 1].p, who = p >= 0.5 ? f.h : f.a, v = pc(Math.max(p, 1 - p)); var tip = 'Win chance so far: ' + f.h + ' up, ' + f.a + ' down. Now ' + who + ' ' + v;
    return {html: sparkSVG(o, S, 'wsp' + String(f.eid).replace(/\W/g, '')), label: tip.replace('<', 'under ').replace('>', 'over '), tip: tip}; }
  function eidOf(gid){ try { var f = typeof W.JSH_GAME === 'function' ? W.JSH_GAME(gid) : null; return f && f.eid ? String(f.eid) : ''; } catch (x) { return ''; } }
  /* the markup a hub puts in its live card: drawn right away from the last copy, else an empty placeholder until the fetch */
  function spark(gid){ gid = String(gid); var c = SPK[eidOf(gid)], s = c && c.j ? sparkInner(gid, c.j) : null;
    return '<span class="wo-spark" role="img" data-gid="' + esc(gid) + '"' + (s ? ' aria-label="' + esc(s.label) + '" title="' + esc(s.tip) + '">' + s.html : ' hidden>') + '</span>'; }
  function sparkFill(el){ var gid = el.getAttribute('data-gid'), eid = eidOf(gid); if (!eid) return; var f = W.JSH_GAME(gid);
    var paint = function(j){ if (!el.isConnected) return; var s = sparkInner(gid, j); if (!s) { el.hidden = true; return; } el.hidden = false; el.innerHTML = s.html; el.setAttribute('aria-label', s.label); el.title = s.tip; };
    var c = SPK[eid]; if (c && c.j) paint(c.j);
    if (c && c.busy) { c.wait.push(paint); return; } if (c && Date.now() - c.t < 25000) return;
    c = SPK[eid] = {t: Date.now(), j: c && c.j, busy: true, wait: [paint]};
    fetch(SBASE + '/api/' + f.lg + '/game?event=' + encodeURIComponent(eid), {cache: 'no-store'}).then(function(r){ return r.ok ? r.json() : null; })
      .then(function(j){ c.busy = false; if (j) { c.j = j; c.t = Date.now(); } var w = c.wait; c.wait = []; if (c.j) w.forEach(function(fn){ fn(c.j); }); })
      .catch(function(){ c.busy = false; c.wait = []; }); }
  function sparkCss(){ if (D.getElementById('wsp-css')) return; var s = D.createElement('style'); s.id = 'wsp-css';
    s.textContent = '.wo-spark{display:inline-flex;align-items:center;gap:6px;flex:none}.wo-spark{cursor:help}.wo-spark[hidden]{display:none}.gm.dense .wo-spark{grid-column:1;justify-self:start}'
      + '.wo-spark svg{width:64px;height:22px;display:block;border-radius:4px;background:color-mix(in srgb,var(--ink,#eef2f8) 5%,transparent)}'
      + '.wo-spark .mid{stroke:var(--ink-3,#7f8aa0);stroke-width:1;stroke-dasharray:2 2;vector-effect:non-scaling-stroke;opacity:.8}'
      + '.wo-spark .ln{fill:none;stroke:var(--ink,#eef2f8);stroke-width:1.6;stroke-linejoin:round;vector-effect:non-scaling-stroke}'
      + '.wo-spark .wsp-t{font-size:12px;font-weight:600;color:var(--ink-2,#aab4c5);white-space:nowrap;font-variant-numeric:tabular-nums}.wo-spark .wsp-t b{color:var(--ink,#eef2f8);font-weight:800}';
    (D.head || D.documentElement).appendChild(s); }
  function sparks(root){ (root || D).querySelectorAll('.wo-spark:not([data-sp-on])').forEach(function(el){ el.setAttribute('data-sp-on', '1'); sparkCss(); sparkFill(el); }); }
  function watch(){ css(); var v = D.getElementById('view'); if (!v) return; scan(v); var q = 0; new MutationObserver(function(){ if (!q) q = setTimeout(function(){ q = 0; scan(v); }, 80); }).observe(v, {childList: true, subtree: true}); miniBar(v); setInterval(function(){ if (!D.hidden) D.querySelectorAll('.wo-spark[data-sp-on]').forEach(sparkFill); }, 30000); }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', watch); else setTimeout(watch, 0);
  return {spark: spark, sparks: sparks, SPEC: SPEC, cdf: cdf, secs: secs, fromDet: fromDet, left: left, prob: prob, now: now, series: series, pc: pc, chart: chart, story: story, scan: scan, css: css, draw: draw};
})());
/* winodds:end */
/* follow:start - "Follow a game" (2026-11-10, Jamo picked "Follow a game"). sports-hub/build.sh publishes it as
   /sports/follow.js with polish/winodds.js in front of it (the hub's own live win chance), and the shared top bar
   (hubbar.html) loads it on every page: home, Live Center, alerts and all four hubs.
   - Game pages (#/game/<id>, and the CFB game-day screen) get a "Follow this game" button under the score. A hub tells it
     about the game through window.JSH_GAME(id) (teams, colors, logos, the hub's pregame pick and the live-feed id).
   - Up to two followed games show in a slim scoreboard that stays on screen on every page: score, clock and the hub's
     own win chance. It sits just above the scores ticker at the bottom (at the top it would cover the hubs' pinned
     menus). A score flashes in the scoring team's color. Tap a game to open it; x stops following.
   - Scores come from the same live-score feeds the hubs use (/api/<lg>/game), every 20 seconds while the screen is on.
   - A game drops off on its own 30 minutes after the final. Following is kept in this browser only (localStorage).
   - Live game mode (2026-11-19, Jamo picked "Live game mode"): your own teams' games join the bar by themselves, from
     10 minutes before kickoff until the final, marked "Your team". The home page saves your teams' games for the next
     8 days (localStorage jsh-favgames) each time it draws, so this works on every page once the home page has been
     opened that week. x on one of these keeps that game off the bar. A score pulses the whole row in the scoring
     team's color as well as the number. Up to three games show. */
(function(){
  if (window.__jshFollow) return; window.__jshFollow = true;
  var D = document, W = window, KEY = 'jsh-follow', SKEY = 'jsh-follow-state', MAX = 3, EVERY = 20000, KEEP = 30 * 60000;
  var get = function(k, d, s){ try { var v = JSON.parse((s || localStorage).getItem(k) || 'null'); return v == null ? d : v; } catch (x) { return d; } };
  var put = function(k, v, s){ try { (s || localStorage).setItem(k, JSON.stringify(v)); } catch (x) {} };
  var LIST = get(KEY, []).filter(function(f){ return f && f.lg && f.eid; }), ST = get(SKEY, {}, sessionStorage);
  var key = function(f){ return f.lg + ':' + f.eid; };
  var esc = function(x){ return String(x == null ? '' : x).replace(/[&<>"]/g, function(c){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); };
  var css = ''
    + '#jsh-fw{position:fixed;left:0;right:0;z-index:58;display:flex;flex-direction:column;gap:1px;padding:0 max(8px,env(safe-area-inset-left));'
    + 'background:rgba(9,13,22,.95);border-top:1px solid rgba(255,255,255,.12);box-shadow:0 -10px 30px -12px rgba(0,0,0,.6);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}'
    + '#jsh-fw[hidden]{display:none}'
    + '.fw-g{display:flex;align-items:center;gap:8px;min-height:44px;color:#eef2f8;text-decoration:none;font:600 14px/1.2 Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums}'
    + '.fw-g+.fw-g{border-top:1px solid rgba(255,255,255,.08)}'
    + '.fw-g.pulse{animation:fwp 1.6s ease-out}@keyframes fwp{0%{box-shadow:inset 0 0 0 999px color-mix(in srgb,var(--fc,#f2c14e) 38%,transparent)}100%{box-shadow:inset 0 0 0 999px transparent}}'
    + '.fw-k.me{color:#7ee2a8;border-color:rgba(126,226,168,.5)}'
    + '@media (max-width:420px){div.fw-g.me{box-shadow:inset 3px 0 0 #7ee2a8;padding-left:7px;margin-left:-8px}}'
    + '.fw-k{flex:none;font-size:10.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#f2c14e;padding:3px 6px;border:1px solid rgba(242,193,78,.45);border-radius:6px}'
    + '.fw-t{display:flex;align-items:center;gap:6px;min-width:0;flex:1 1 auto;overflow:hidden}'
    + '.fw-at{flex:none;font-size:13px;font-weight:700;opacity:.6;padding:0 2px}'
    + '.fw-t img{width:22px;height:22px;object-fit:contain;flex:none}'
    + '.fw-t i{flex:none;width:9px;height:9px;border-radius:50%}'
    + '.fw-t b{font-weight:800;font-size:15.5px;min-width:1.4em;text-align:center;border-radius:6px;padding:1px 3px;transition:background .6s,color .6s}'
    + '.fw-t b.hit{background:var(--fc,#f2c14e);color:#fff}'
    + '.fw-t span{white-space:nowrap}'
    + '.fw-c{flex:0 1 auto;min-width:0;max-width:40%;overflow:hidden;text-overflow:ellipsis;font-size:12.5px;color:#aab4c5;white-space:nowrap}'
    + '.fw-p{flex:none;font-size:12px;font-weight:800;padding:2px 7px;border-radius:999px;background:rgba(91,140,255,.18);border:1px solid rgba(91,140,255,.35);white-space:nowrap}'
    + '.fw-x{flex:none;width:36px;height:36px;margin-right:-6px;border:0;background:transparent;color:#aab4c5;font-size:20px;line-height:1;cursor:pointer;border-radius:10px}'
    + '.fw-x:hover{color:#fff;background:rgba(255,255,255,.08)}'
    /* phones: the logos stand in for the team letters, so a 112-105 game still fits on one line */
    + '@media (max-width:500px){.fw-k{display:none}.fw-c{font-size:12px}.fw-t.lg .ab{display:none}.fw-t{gap:7px}.fw-p{padding:2px 6px}}'   /* 11-29: was 420px - a 440-wide iPhone cut UTAH to a single letter */
    /* the button on game pages */
    + '.fw-btn{display:inline-flex;align-items:center;gap:6px;margin-top:10px;min-height:36px;padding:6px 14px;border-radius:999px;cursor:pointer;'
    + 'font:700 13px/1 Inter,system-ui,sans-serif;color:var(--ink,#e8eef8);background:transparent;border:1px solid color-mix(in srgb,var(--accent,#5b8cff) 50%,var(--line,#2a3448))}'
    + '.fw-btn.on{background:color-mix(in srgb,#f2c14e 20%,transparent);border-color:#f2c14e;color:var(--ink,#fff)}'
    + '@media (prefers-reduced-motion:reduce){.fw-t b{transition:none}.fw-g.pulse{animation:none}}';

  /* ---------- the button on game pages ---------- */
  function gameId(){ var m = /^#\/(game|gameday)\/([^\/?#]+)/.exec(location.hash); return m ? decodeURIComponent(m[2]) : null; }
  function button(){
    var v = D.getElementById('view'), id = gameId(); if (!v || !id || typeof W.JSH_GAME !== 'function') return;
    var info; try { info = W.JSH_GAME(id); } catch (x) { info = null; }
    if (!info || !info.eid || info.done) return;
    if (v.querySelector('.fw-btn')) { sync(); return; }
    var host = v.querySelector('.ghead .mid') || v.querySelector('.gd-st') || v.querySelector('.ghead'); if (!host) return;
    var b = D.createElement('button'); b.type = 'button'; b.className = 'fw-btn'; b.setAttribute('data-k', key(info)); b._info = info;
    (W.jshAct && host.classList.contains('mid') ? W.jshAct(host) : host).appendChild(b); sync();   /* 12-30: one row with Share (it took a second row, which arrived late and moved the page) */
  }
  function sync(){ D.querySelectorAll('.fw-btn').forEach(function(b){ var on = LIST.some(function(f){ return key(f) === b.getAttribute('data-k'); });
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); var tx = on ? '★ Following' : '☆ Follow this game'; if (b.textContent !== tx) b.textContent = tx; }); } /* only when it changes: rewriting it re-fired the page observers in a loop (11-26) */
  D.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('.fw-btn');
    if (b) { e.preventDefault(); e.stopPropagation(); var info = b._info; if (!info) return; var k = key(info);
      if (LIST.some(function(f){ return key(f) === k; })) LIST = LIST.filter(function(f){ return key(f) !== k; });
      else { info.added = Date.now(); LIST.push(info); while (LIST.length > MAX) LIST.shift(); }
      put(KEY, LIST); sync(); draw(); poll(true); return; }
    var x = e.target.closest && e.target.closest('.fw-x');
    if (x) { e.preventDefault(); e.stopPropagation(); var kx = x.getAttribute('data-k'); if (LIST.some(function(f){ return f.auto && key(f) === kx; })) { var off = get(OFF, {}); off[kx] = Date.now(); put(OFF, off); } LIST = LIST.filter(function(f){ return key(f) !== kx; }); put(KEY, LIST); sync(); draw(); }
  }, true);

  /* ---------- the scoreboard ---------- */
  var bar = null, spacer = null;
  function lift(){ /* sit just above whatever is pinned to the bottom of the screen (the scores ticker, a hub's tab bar) */
    if (!bar || bar.hidden) return; var top = W.innerHeight, rs = [];
    D.querySelectorAll('body>*,body>*>*').forEach(function(el){ if (el === bar || el === spacer || bar.contains(el) || el.closest('#view')) return; var cs = getComputedStyle(el); if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return;
      var r = el.getBoundingClientRect(); if (r.height < 20 || r.height > 160 || r.width < W.innerWidth * 0.6) return; rs.push(r); });
    /* stack up from the bottom: the tab bar, then the ticker sitting on it, and so on. Bars may float a little above the
       edge or above each other (Finish, 2026-11-10), so a gap of up to 18 px still counts as stacked; a bar that is
       switched off sits below the screen and is skipped. */
    rs = rs.filter(function(r){ return r.top < W.innerHeight - 4; });
    for (var moved = true; moved; ) { moved = false; rs.forEach(function(r){ if (r.bottom >= top - 18 && r.top < top - 1) { top = r.top; moved = true; } }); }
    bar.style.bottom = Math.max(0, Math.round(W.innerHeight - top)) + 'px';
    if (spacer) spacer.style.height = bar.offsetHeight + 'px';
    /* how much of the screen bottom the bar covers, for panes that scroll on their own (the Live Center's phone full
       screen, 2026-12-04: its last games and ticker sat under the bar), where the spacer at the end of the page can't help */
    D.documentElement.style.setProperty('--jsh-fw-h', (Math.max(0, Math.round(W.innerHeight - top)) + bar.offsetHeight) + 'px'); }
  /* "11/22 - 1:00 PM EST" (the feeds' pregame detail) or the saved kickoff -> "Sun 11:00 AM" in the viewer's own time zone */
  function preKick(f, det){ var t = f.k ? +f.k : NaN;
    if (!(t > 0)) { var m = /(\d{1,2})\/(\d{1,2})\s*-\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*(EDT|EST|ET)?/i.exec(det || ''); if (!m) return det || 'Not started';
      var now = new Date(), y = now.getFullYear(), mo = +m[1]; if (mo < now.getMonth() + 1 - 6) y++; var hr = (+m[3]) % 12 + (/pm/i.test(m[5]) ? 12 : 0);
      var off = /EDT/i.test(m[6] || '') ? 4 : 5; t = Date.UTC(y, mo - 1, +m[2], hr + off, +m[4]); }
    var d = new Date(t), n = new Date(), tm = d.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
    var same = d.toDateString() === n.toDateString(), tmr = new Date(n.getTime() + 864e5).toDateString() === d.toDateString();
    return (same ? 'Today ' : tmr ? 'Tmrw ' : d.toLocaleDateString([], {weekday: 'short'}) + ' ') + tm; }
  function row(f){
    var s = ST[key(f)] || {}, live = /IN_PROGRESS|HALFTIME|END_PERIOD|DELAYED/.test(s.st || ''), fin = /FINAL/.test(s.st || '');
    var logo = function(src, c){ return src ? '<img src="' + esc(src) + '" alt="" loading="lazy">' : '<i style="background:' + esc(c || '#8a94a0') + '"></i>'; };
    var sc = function(side){ var v = side === 'a' ? s.as : s.hs; return '<b data-s="' + side + '" style="--fc:' + esc(side === 'a' ? f.ac : f.hc) + '">' + (v == null || (!live && !fin) ? '–' : v) + '</b>'; };
    var p = null; if (W.JSHOdds) { if (live && s.pc) p = JSHOdds.prob(f.lg, (+s.hs || 0) - (+s.as || 0), JSHOdds.left(f.lg, s.pc[0], s.pc[1]), f.mu, f.sd); else if (!fin) p = JSHOdds.prob(f.lg, 0, 1, f.mu, f.sd); }
    var pTxt = p == null ? '' : '<span class="fw-p" title="Hub win chance">' + esc(p >= 0.5 ? f.h : f.a) + ' ' + JSHOdds.pc(Math.max(p, 1 - p)) + '</span>';
    var pre = !fin && !live; var clk = fin ? 'Final' : live ? (s.det || 'Live') : preKick(f, s.det);
    return '<div class="fw-g' + (f.auto ? ' me' : '') + '" data-k="' + esc(key(f)) + '"><a class="fw-g" style="flex:1 1 auto;min-width:0" href="' + esc(f.href) + '">' + (f.auto ? '<span class="fw-k me">Your team</span>' : '<span class="fw-k">Following</span>') + '<span class="fw-t' + (f.al && f.hl ? ' lg' : '') + '">' + logo(f.al, f.ac) + '<span class="ab">' + esc(f.a) + '</span>' + (pre ? '<span class="fw-at">@</span>' : sc('a') + '<span style="opacity:.5">–</span>' + sc('h')) + '<span class="ab">' + esc(f.h) + '</span>' + logo(f.hl, f.hc) + '</span><span class="fw-c">' + esc(clk) + '</span>' + pTxt + '</a><button type="button" class="fw-x" data-k="' + esc(key(f)) + '" aria-label="Stop following ' + esc(f.an) + ' at ' + esc(f.hn) + '">×</button></div>'; }
  function draw(flash){
    if (!bar) return;
    var now = Date.now(), gone = get('jsh-follow-off', {}); LIST = LIST.filter(function(f){ var s = ST[key(f)], old = s && s.fin && now - s.fin > KEEP; if (old && f.auto) { gone[key(f)] = now; put('jsh-follow-off', gone); } return !old; }); put(KEY, LIST);
    if (!LIST.length) { bar.hidden = true; if (spacer) spacer.style.height = '0px'; D.documentElement.style.setProperty('--jsh-fw-h', '0px'); return; }
    bar.hidden = false; bar.innerHTML = LIST.map(row).join('');
    (flash || []).forEach(function(x){ var b = bar.querySelector('.fw-g[data-k="' + x.k + '"] b[data-s="' + x.side + '"]'); if (b) { b.classList.add('hit'); setTimeout(function(){ b.classList.remove('hit'); }, 2400);
      var r = b.closest('div.fw-g'); if (r) { r.style.setProperty('--fc', b.style.getPropertyValue('--fc')); r.classList.remove('pulse'); void r.offsetWidth; r.classList.add('pulse'); } } });
    lift(); }

  /* ---------- live scores ---------- */
  var busy = false, timer = 0;
  function poll(now){
    clearTimeout(timer); if (!LIST.length) return;
    if (D.hidden && !now) { timer = setTimeout(poll, EVERY); return; }
    if (busy) return; busy = true;
    Promise.all(LIST.map(function(f){
      var s = ST[key(f)] || {}; if (s.fin) return null;
      /* on the game's own hub, use the numbers the page itself shows (ESPN's game-detail feed can lag its scoreboard) */
      var hub = null; if (f.gid && location.pathname.indexOf('/' + f.lg + '/') === 0 && typeof W.JSH_GAME === 'function') { try { hub = W.JSH_GAME(f.gid); } catch (x) { hub = null; } }
      if (hub && hub.mu != null && isFinite(hub.mu)) { f.mu = hub.mu; if (hub.sd) f.sd = hub.sd; }
      if (hub && hub.live && hub.as != null && hub.hs != null && W.JSHOdds) {
        var w = JSHOdds.fromDet(hub.det, hub.per, f.lg), m = {st: 'IN_PROGRESS', det: hub.det || 'Live', pc: [w.per, w.sec], as: +hub.as, hs: +hub.hs, t: Date.now()};
        var hh = []; if (s.as != null && m.as > s.as) hh.push({k: key(f), side: 'a'}); if (s.hs != null && m.hs > s.hs) hh.push({k: key(f), side: 'h'});
        ST[key(f)] = m; return Promise.resolve(hh); }
      return fetch('/api/' + f.lg + '/game?event=' + encodeURIComponent(f.eid), {cache: 'no-store'}).then(function(r){ return r.ok ? r.json() : null; }).then(function(j){
        if (!j) return null; var ls = j.ls || [], H = ls.filter(function(c){ return c.ha === 'home'; })[0] || {}, A = ls.filter(function(c){ return c.ha === 'away'; })[0] || {};
        var n = {st: String(j.st || ''), det: j.det || '', pc: j.pc || null, as: A.s != null ? +A.s : null, hs: H.s != null ? +H.s : null, t: Date.now()};
        if (/FINAL/.test(n.st)) n.fin = s.fin || Date.now();
        var hits = []; if (s.as != null && n.as != null && n.as > s.as) hits.push({k: key(f), side: 'a'}); if (s.hs != null && n.hs != null && n.hs > s.hs) hits.push({k: key(f), side: 'h'});
        ST[key(f)] = n; return hits; }).catch(function(){ return null; });
    })).then(function(rs){ busy = false; put(SKEY, ST, sessionStorage); draw([].concat.apply([], rs.filter(Boolean))); timer = setTimeout(poll, EVERY); });
  }

  /* ---------- live game mode: your teams join the bar by themselves ---------- */
  var OFF = 'jsh-follow-off', LATE = {cfb: 5 * 3600e3, nfl: 4.5 * 3600e3, nba: 3.5 * 3600e3, cbb: 3.5 * 3600e3}, autoBusy = false;
  function cfbEid(g){ /* the CFB schedule has no ESPN id: find the game on that week's live scoreboard */
    var ids = get('jsh-cfb-eid', {}, sessionStorage), k = g.date + '|' + g.away + '|' + g.home; if (ids[k]) return Promise.resolve(ids[k]); if (!g.week) return Promise.resolve('');
    return Promise.all((g.week > 16 ? ['post'] : ['80', '81']).map(function(gr){ return fetch('/api/cfb/scoreboard?' + (gr === 'post' ? 'stype=3' : 'week=' + g.week + '&groups=' + gr), {cache: 'no-store'})   /* 12-18: bowls are on the postseason scoreboard */.then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; }); }))
      .then(function(js){ js.forEach(function(j){ ((j && j.games) || []).forEach(function(e){ if (e && e.id && e.away && e.home) ids[e.date + '|' + e.away.n + '|' + e.home.n] = String(e.id); }); }); put('jsh-cfb-eid', ids, sessionStorage); return ids[k] || ''; }); }
  function autoFollow(){
    if (autoBusy) return; var fav = get('jsh-favgames', null); if (!fav || !fav.g || !fav.g.length) return;
    var now = Date.now(), off = get(OFF, {}), have = {}; LIST.forEach(function(f){ have[f.lg + '|' + f.gid] = 1; });
    Object.keys(off).forEach(function(k){ if (now - off[k] > 2 * 864e5) delete off[k]; }); put(OFF, off);
    var due = fav.g.filter(function(g){ return g && g.k && now >= g.k - 10 * 60000 && now <= g.k + (LATE[g.lg] || 4 * 3600e3) && !have[g.lg + '|' + g.gid]; });
    if (!due.length) return; autoBusy = true;
    Promise.all(due.map(function(g){ return (g.eid ? Promise.resolve(g.eid) : g.lg === 'cfb' ? cfbEid(g) : Promise.resolve('')).then(function(eid){
      if (!eid || off[g.lg + ':' + eid] || (ST[g.lg + ':' + eid] || {}).fin) return null; var f = {}; for (var p in g) f[p] = g[p]; f.eid = eid; f.auto = true; f.added = now;
      if (location.pathname.indexOf('/' + g.lg + '/') === 0 && typeof W.JSH_GAME === 'function') { try { var hub = W.JSH_GAME(g.gid); if (hub && hub.mu != null) { f.mu = hub.mu; f.sd = hub.sd || f.sd; } } catch (x) {} }
      return f; }); })).then(function(fs){ autoBusy = false; var add = fs.filter(Boolean).filter(function(f){ return !LIST.some(function(x){ return key(x) === key(f); }); });
      if (!add.length) return; LIST = add.concat(LIST); while (LIST.length > MAX) { var drop = -1; for (var i = LIST.length - 1; i >= 0; i--) if (!LIST[i].auto) { drop = i; break; } LIST.splice(drop < 0 ? LIST.length - 1 : drop, 1); }   /* your teams win a place over a game you picked */
      put(KEY, LIST); sync(); draw(); poll(true); }).catch(function(){ autoBusy = false; }); }

  function start(){
    var s = D.createElement('style'); s.id = 'jsh-follow'; s.textContent = css; (D.head || D.documentElement).appendChild(s);
    bar = D.createElement('div'); bar.id = 'jsh-fw'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Games you follow'); bar.hidden = true; D.body.appendChild(bar);
    spacer = D.createElement('div'); spacer.id = 'jsh-fw-sp'; spacer.setAttribute('aria-hidden', 'true'); D.body.appendChild(spacer);
    draw(); poll(true); autoFollow(); setInterval(function(){ if (!D.hidden) autoFollow(); }, 60000);
    W.addEventListener('resize', lift); setInterval(lift, 4000);
    D.addEventListener('visibilitychange', function(){ if (!D.hidden) { autoFollow(); poll(true); } });
    W.addEventListener('storage', function(e){ if (e.key === KEY) { LIST = get(KEY, []); sync(); draw(); poll(true); } if (e.key === 'jsh-favgames') autoFollow(); });
    var v = D.getElementById('view');
    if (v) { var q = 0; new MutationObserver(function(){ if (!q) q = setTimeout(function(){ q = 0; button(); }, 120); }).observe(v, {childList: true, subtree: true}); if (W.jshDrawn) W.jshDrawn.on(button); button(); }
  }
  if (D.body) start(); else D.addEventListener('DOMContentLoaded', start);
})();
/* follow:end */
