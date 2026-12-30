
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
