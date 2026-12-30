/* Catch me up (polish/catchup.js, 2026-12-12, Jamo: "Add the catch me up").
   One tap on a live game opens a sheet that tells the game so far in about 15 seconds: who is ahead and by how much, a
   chart of who has been ahead all game, the biggest run and leads, lead changes, what changed since you last looked, the
   hub's own win chance, the scoring plays (football), who is doing it (top players) and the score by quarter.
   After the final whistle the same sheet reads as "How it happened".
   Every line is worked out from the hub's live-score summary (/api/<lg>/game: tl = every scoring change as
   [period, seconds left, away, home], plus the box score). Nothing is written by hand and nothing is invented; a line
   that has no data is left out. The win chance is the hub's own (polish/winodds.js), never ESPN's.
   Where it shows:
     - game pages of all four hubs: a strip right above the Win chance card (it reads the card's own data-* values);
     - the Live Center spotlight: a button with data-cmu-* values.
   Any element with [data-cmu-lg][data-cmu-id] opens it; window.JSHCatchUp.open({lg,id,a,h,an,hn,ac,hc,mu,href}) too. */
(function(){
  var D = document, W = window; if (W.JSHCatchUp) return;
  var API = /(^|\.)djgolding\.com$/.test(location.hostname) ? '' : 'https://djgolding.com';
  var SPEC = {nfl: {n: 4, len: 900, ot: 600}, cfb: {n: 4, len: 900, ot: 0}, nba: {n: 4, len: 720, ot: 300}, cbb: {n: 2, len: 1200, ot: 300}};
  var LGN = {nfl: 'NFL', cfb: 'College football', nba: 'NBA', cbb: 'College basketball'};
  var esc = function(x){ return String(x == null ? '' : x).replace(/[&<>"]/g, function(c){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); };
  var hoops = function(lg){ return lg === 'nba' || lg === 'cbb'; };
  var clock = function(sec){ sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2); };
  function played(lg, per, sec){ var s = SPEC[lg], T = s.n * s.len; per = +per || 1; sec = +sec || 0;
    if (per <= s.n) return (per - 1) * s.len + (s.len - Math.min(s.len, sec));
    if (!s.ot) return T + (per - s.n) * 120;                                     /* college football overtime has no clock */
    return T + (per - s.n - 1) * s.ot + (s.ot - Math.min(s.ot, sec)); }
  function perName(lg, per){ var s = SPEC[lg]; per = +per || 1; if (per > s.n) return per - s.n > 1 ? (per - s.n) + 'OT' : 'OT';
    return s.n === 2 ? (per === 1 ? '1st half' : '2nd half') : ['1st', '2nd', '3rd', '4th'][per - 1] + ' quarter'; }
  function perTag(lg, per){ var s = SPEC[lg]; per = +per || 1; if (per > s.n) return per - s.n > 1 ? (per - s.n) + 'OT' : 'OT'; return s.n === 2 ? (per === 1 ? '1st' : '2nd') : 'Q' + per; }
  /* colors: lift a color too dark to read on the sheet, and split two that look alike */
  function rgb(c){ var m = /^#?([0-9a-f]{6})$/i.exec(String(c || '')); if (!m) return null; var n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function lift(c, fb){ var v = rgb(c); if (!v) return fb; var lum = (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) / 255; if (lum >= 0.34) return '#' + v.map(function(x){ return ('0' + x.toString(16)).slice(-2); }).join('');
    var k = Math.min(0.62, 0.34 - lum + 0.3); return '#' + v.map(function(x){ return ('0' + Math.round(x + (255 - x) * k).toString(16)).slice(-2); }).join(''); }
  function pair(ac, hc){ var a = lift(ac, '#ff9a6b'), h = lift(hc, '#6ba6ff'), x = rgb(a), y = rgb(h);
    if (x && y && Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]) < 110) h = '#dbe3ee'; return [a, h]; }

  /* ---------- the game, worked out from the scoring timeline ---------- */
  function analyze(o, j){
    var lg = o.lg, s = SPEC[lg], T = s.n * s.len, ev = [], pa = 0, ph = 0;
    (j.tl || []).map(function(e){ return {t: played(lg, e[0], e[1]), per: +e[0], sec: +e[1], a: +e[2], h: +e[3]}; })
      .sort(function(x, y){ return x.t - y.t || (x.a + x.h) - (y.a + y.h); })
      .forEach(function(e){ e.da = e.a - pa; e.dh = e.h - ph; pa = e.a; ph = e.h; if (e.da > 0 || e.dh > 0) ev.push(e); });
    var st = String(j.st || ''), live = /IN_PROGRESS|HALFTIME|END_PERIOD|DELAYED/.test(st), fin = /FINAL/.test(st);
    var last = ev.length ? ev[ev.length - 1] : null;
    var nowT = live && j.pc ? Math.max(played(lg, j.pc[0] || 1, j.pc[1] || 0), last ? last.t : 0) : (last ? last.t : 0);
    if (fin) nowT = Math.max(nowT, T);
    var R = {ev: ev, live: live, fin: fin, T: T, nowT: nowT, endT: Math.max(T, nowT), a: pa, h: ph, maxA: null, maxH: null, changes: 0, ties: 0, run: null, never: ''};
    var leader = 0, prev = 0, run = null, ledA = false, ledH = false;
    ev.forEach(function(e){ var m = e.a - e.h;
      if (m > 0) { ledA = true; if (!R.maxA || m > R.maxA.m) R.maxA = {m: m, per: e.per}; }
      if (m < 0) { ledH = true; if (!R.maxH || -m > R.maxH.m) R.maxH = {m: -m, per: e.per}; }
      if (m === 0 && prev !== 0) R.ties++;
      if (m !== 0) { var sg = m > 0 ? 1 : -1; if (leader && sg !== leader) R.changes++; leader = sg; }
      prev = m;
      /* runs: points by one side while the other does not score */
      var side = e.da > 0 && e.dh > 0 ? '' : e.da > 0 ? 'a' : 'h';
      if (!side) run = null; else if (run && run.side === side) { run.pts += side === 'a' ? e.da : e.dh; run.per2 = e.per; } else run = {side: side, pts: side === 'a' ? e.da : e.dh, per: e.per, per2: e.per};
      if (run && (!R.run || run.pts > R.run.pts)) R.run = {side: run.side, pts: run.pts, per: run.per, per2: run.per2};
    });
    if (pa !== ph) { var up = pa > ph ? 'a' : 'h'; if (up === 'a' ? !ledH : !ledA) R.never = up; R.trailed = up === 'a' ? (R.maxH ? R.maxH.m : 0) : (R.maxA ? R.maxA.m : 0); R.up = up; }
    /* the last stretch of game time (basketball): who has had the better of it */
    if (hoops(lg) && nowT > 0) { var win = 300, from = nowT - win, xa = 0, xh = 0; ev.forEach(function(e){ if (e.t > from) { xa += e.da; xh += e.dh; } }); if (nowT >= win) R.late = {a: xa, h: xh}; }
    return R; }

  /* ---------- the chart of who has been ahead: an SVG with no text in it (it stretches); labels are HTML ---------- */
  function chart(o, R, first){
    var lg = o.lg, s = SPEC[lg], Wd = 600, H = 150, mid = H / 2, top = 0;
    R.ev.forEach(function(e){ top = Math.max(top, Math.abs(e.a - e.h)); }); top = Math.max(hoops(lg) ? 8 : 7, top);
    var x = function(t){ return (Math.min(t, R.endT) / R.endT * Wd).toFixed(1); }, y = function(m){ return (mid - m / top * (mid - 10)).toFixed(1); };
    var d = 'M0 ' + mid, m = 0; R.ev.forEach(function(e){ d += ' H' + x(e.t); m = e.a - e.h; d += ' V' + y(m); }); d += ' H' + x(R.nowT);
    var area = d + ' V' + mid + ' Z', grid = '', labs = '', k;
    for (k = 1; k < s.n; k++) grid += '<line x1="' + x(k * s.len) + '" x2="' + x(k * s.len) + '" y1="0" y2="' + H + '"/>';
    if (R.endT > R.T) grid += '<line x1="' + x(R.T) + '" x2="' + x(R.T) + '" y1="0" y2="' + H + '"/>';
    for (k = 1; k <= s.n; k++) labs += '<span style="flex:' + s.len + ' 1 0">' + perTag(lg, k) + '</span>';
    if (R.endT > R.T) labs += '<span style="flex:' + Math.round(R.endT - R.T) + ' 1 0">OT</span>';
    var id = 'cmu' + String(o.id).replace(/\W/g, ''), nowX = x(R.nowT);
    var aria = 'Chart of who has been ahead. ' + (R.maxA ? o.an + ' led by as many as ' + R.maxA.m + '. ' : o.an + ' never led. ') + (R.maxH ? o.hn + ' led by as many as ' + R.maxH.m + '.' : o.hn + ' never led.');
    return '<div class="cmu-ch"><div class="cmu-ch-box"><span class="cmu-ch-t" style="color:' + o.ca + '">' + esc(o.a) + ' ahead</span><span class="cmu-ch-b" style="color:' + o.ch + '">' + esc(o.h) + ' ahead</span>'
      + '<svg viewBox="0 0 ' + Wd + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(aria) + '"><defs><clipPath id="' + id + 'a"><rect x="0" y="0" width="' + Wd + '" height="' + mid + '"/></clipPath><clipPath id="' + id + 'h"><rect x="0" y="' + mid + '" width="' + Wd + '" height="' + mid + '"/></clipPath></defs>'
      + (R.live && R.nowT < R.endT ? '<rect class="cmu-todo" x="' + nowX + '" y="0" width="' + (Wd - nowX).toFixed(1) + '" height="' + H + '"/>' : '')
      + '<g class="cmu-grid">' + grid + '</g><line class="cmu-zero" x1="0" x2="' + Wd + '" y1="' + mid + '" y2="' + mid + '"/>'
      + '<path d="' + area + '" fill="' + o.ca + '" fill-opacity=".5" clip-path="url(#' + id + 'a)"/><path d="' + area + '" fill="' + o.ch + '" fill-opacity=".5" clip-path="url(#' + id + 'h)"/>'
      + '<path class="cmu-line' + (first ? ' draw' : '') + '" d="' + d + '" pathLength="1"/>'
      + (R.live ? '<line class="cmu-now" x1="' + nowX + '" x2="' + nowX + '" y1="0" y2="' + H + '"/>' : '') + '</svg></div><div class="cmu-ch-x" aria-hidden="true">' + labs + '</div></div>'; }

  /* ---------- the lines ---------- */
  var SEEN_KEY = 'jsh-cmu';
  function seenGet(){ try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch (x) { return {}; } }
  function seenSet(id, a, h){ try { var o = seenGet(); o[id] = [Date.now(), a, h]; var ks = Object.keys(o); if (ks.length > 40) ks.sort(function(p, q){ return o[p][0] - o[q][0]; }).slice(0, ks.length - 40).forEach(function(k){ delete o[k]; }); localStorage.setItem(SEEN_KEY, JSON.stringify(o)); } catch (x) {} }
  var timeStr = function(ms){ try { return new Date(ms).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}); } catch (x) { return ''; } };
  function lines(o, j, R, before){
    var L = [], lg = o.lg, nm = function(s){ return '<b style="color:' + (s === 'a' ? o.ca : o.ch) + '">' + esc(s === 'a' ? o.an : o.hn) + '</b>'; };
    var row = function(k, v){ L.push('<div class="cmu-row"><span class="k">' + k + '</span><span class="v">' + v + '</span></div>'); };
    if (before && R.live && (R.a - before[1] > 0 || R.h - before[2] > 0) && R.a >= before[1] && R.h >= before[2] && Date.now() - before[0] > 90000)
      row('Since you last looked' + (timeStr(before[0]) ? ' (' + timeStr(before[0]) + ')' : ''), nm('a') + ' ' + (R.a - before[1]) + ', ' + nm('h') + ' ' + (R.h - before[2]) + ' <small>It was ' + before[1] + '–' + before[2] + '.</small>');
    if (R.late && (R.late.a || R.late.h)) row(R.fin ? 'Last 5:00 of the game' : 'Last 5:00 of play', nm('a') + ' ' + R.late.a + ', ' + nm('h') + ' ' + R.late.h);
    if (R.run && R.run.pts >= (hoops(lg) ? (lg === 'nba' ? 8 : 7) : 14)) row('Biggest run', nm(R.run.side) + ' ' + R.run.pts + '–0 <small>' + (R.run.per === R.run.per2 ? perName(lg, R.run.per) : perTag(lg, R.run.per) + ' into ' + perTag(lg, R.run.per2)) + '</small>');
    if (R.maxA || R.maxH) row('Biggest leads', (R.maxA ? nm('a') + ' by ' + R.maxA.m + ' <small>' + perTag(lg, R.maxA.per) + '</small>' : '') + (R.maxA && R.maxH ? '<i class="sep"></i>' : '') + (R.maxH ? nm('h') + ' by ' + R.maxH.m + ' <small>' + perTag(lg, R.maxH.per) + '</small>' : ''));
    if (R.ev.length > 1) row('Back and forth', R.changes + (R.changes === 1 ? ' lead change' : ' lead changes') + '<i class="sep"></i>' + R.ties + (R.ties === 1 ? ' tie' : ' ties'));
    if (W.JSHOdds && JSHOdds.SPEC[lg] && R.ev.length) { try {
      var S = JSHOdds.series({lg: lg, mu: +o.mu || 0, sd: JSHOdds.SPEC[lg].sd}, j.tl || [], R.live ? {per: (j.pc && j.pc[0]) || 1, sec: (j.pc && j.pc[1]) || 0} : null);
      if (R.live && S.pts.length > 1) { var p = S.pts[S.pts.length - 1].p, hs = p >= 0.5; row('Hub win chance', nm(hs ? 'h' : 'a') + ' ' + Math.round((hs ? p : 1 - p) * 100) + '%'); }
      if (S.swing && Math.abs(S.swing.d) >= 0.08) { var e = S.swing.e; row('Biggest swing', nm(S.swing.d > 0 ? 'h' : 'a') + ' +' + Math.round(Math.abs(S.swing.d) * 100) + '% <small>the score that made it ' + e.a + '–' + e.h + ', ' + perTag(lg, e.per) + (SPEC[lg].ot || e.per <= SPEC[lg].n ? ' ' + clock(e.sec) : '') + '</small>'); }
    } catch (x) {} }
    return L.join(''); }

  /* football: the scoring plays, newest first */
  function scoringHTML(o, j){ if (hoops(o.lg) || !Array.isArray(j.scoring) || !j.scoring.length) return '';
    var ha = {}; (j.teams || []).forEach(function(t){ ha[String(t.id)] = t.ha === 'home' ? 'h' : t.ha === 'away' ? 'a' : ''; });
    return '<h3 class="cmu-h">Scoring plays</h3><ol class="cmu-sc">' + j.scoring.slice(-6).reverse().map(function(s){ var sd = ha[String(s.team)] || '';
      return '<li><i style="background:' + (sd === 'a' ? o.ca : sd === 'h' ? o.ch : 'rgba(255,255,255,.4)') + '"></i><span class="w">' + perTag(o.lg, s.per) + (s.clk ? ' ' + esc(s.clk) : '') + '</span><span class="t">' + esc(String(s.text || '').replace(/\s+/g, ' ').trim()) + '</span><b>' + esc(s.as) + '–' + esc(s.hs) + '</b></li>'; }).join('') + '</ol>'; }

  /* who is doing it: the top players, straight from the box score */
  /* a player's name; in the NBA and NFL it is marked so playercard.js can make it open that player's card */
  function plName(o, team, name){ return o.lg === 'nba' || o.lg === 'nfl' ? '<span data-pc-try="' + esc(o.lg + '|' + (team || '') + '|' + name) + '">' + esc(name) + '</span>' : esc(name); }
  function starsHTML(o, j){
    var out = [], idx = function(labels, name){ return (labels || []).indexOf(name); }, num = function(v){ var n = parseFloat(v); return isNaN(n) ? 0 : n; };
    var colorOf = function(t){ var ha = t.ha === 'away' || t.ha === 'a' ? 'a' : t.ha === 'home' || t.ha === 'h' ? 'h' : ''; return ha === 'a' ? o.ca : ha === 'h' ? o.ch : 'rgba(255,255,255,.45)'; };
    var teamOf = function(t){ var m = {}; (j.teams || []).forEach(function(x){ m[String(x.id)] = x; }); var x = m[String(t.id)] || t; return {name: x.ab || x.name || x.n || t.name || '', ha: t.ha || x.ha || ''}; };
    if (hoops(o.lg)) {
      var blocks = o.lg === 'nba' ? (j.players || []).map(function(t){ return {t: teamOf(t), labels: t.labels, rows: t.rows}; }) : (j.teams || []).map(function(t){ return {t: {name: t.name || '', ha: ''}, labels: t.labels, rows: t.players}; });
      blocks.forEach(function(b){ var ip = idx(b.labels, 'PTS'), ir = idx(b.labels, 'REB'), ia = idx(b.labels, 'AST'); if (ip < 0) return;
        (b.rows || []).filter(function(r){ return r && r.s && num(r.s[ip]) > 0; }).sort(function(p, q){ return num(q.s[ip]) - num(p.s[ip]); }).slice(0, 2).forEach(function(r){
          var bits = [num(r.s[ip]) + ' pts']; if (ir >= 0) bits.push(num(r.s[ir]) + ' reb'); if (ia >= 0) bits.push(num(r.s[ia]) + ' ast');
          out.push('<li><i style="background:' + colorOf(b.t) + '"></i><span class="n">' + plName(o, b.t.name, r.n) + '<small>' + esc(b.t.name) + '</small></span><span class="s">' + bits.join(' · ') + '</span></li>'); }); });
    } else {
      (j.players || []).forEach(function(t){ var tm = teamOf(t);
        (t.cats || []).forEach(function(c){ var r = (c.rows || [])[0]; if (!r || !r.s) return; var g = function(l){ var i = idx(c.labels, l); return i < 0 ? null : r.s[i]; }, line = '';
          if (c.name === 'passing' && g('YDS') != null) line = (g('C/ATT') || '') + ', ' + g('YDS') + ' yds' + (g('TD') != null ? ', ' + g('TD') + ' TD' : '') + (g('INT') != null ? ', ' + g('INT') + ' INT' : '');
          else if (c.name === 'rushing' && g('YDS') != null && num(g('YDS')) > 0) line = (g('CAR') != null ? g('CAR') + (num(g('CAR')) === 1 ? ' carry, ' : ' carries, ') : '') + g('YDS') + ' yds' + (num(g('TD')) > 0 ? ', ' + g('TD') + ' TD' : '');
          else if (c.name === 'receiving' && g('YDS') != null && num(g('YDS')) > 0) line = (g('REC') != null ? g('REC') + (num(g('REC')) === 1 ? ' catch, ' : ' catches, ') : '') + g('YDS') + ' yds' + (num(g('TD')) > 0 ? ', ' + g('TD') + ' TD' : '');
          if (line) out.push('<li><i style="background:' + colorOf(tm) + '"></i><span class="n">' + plName(o, tm.name, r.n) + '<small>' + esc(tm.name) + ' · ' + esc(c.name) + '</small></span><span class="s">' + esc(line) + '</span></li>'); }); });
    }
    return out.length ? '<h3 class="cmu-h">Who is doing it</h3><ul class="cmu-st">' + out.join('') + '</ul>' : ''; }

  /* the score by quarter (or half) */
  function periodsHTML(o, j){ var rows = [];
    if (Array.isArray(j.ls)) { ['away', 'home'].forEach(function(ha){ var t = j.ls.filter(function(x){ return x.ha === ha; })[0]; if (t && Array.isArray(t.ls)) rows.push({n: ha === 'away' ? o.a : o.h, c: ha === 'away' ? o.ca : o.ch, ls: t.ls, s: t.s}); }); }
    else if (j.ls && typeof j.ls === 'object') { (j.teams || []).forEach(function(t){ var v = j.ls[String(t.id)]; if (Array.isArray(v)) rows.push({n: t.name || '', c: 'rgba(255,255,255,.6)', ls: v, s: v.reduce(function(p, q){ return p + (+q || 0); }, 0)}); }); }
    if (rows.length < 2) return ''; var n = Math.max(rows[0].ls.length, rows[1].ls.length), hd = ''; if (!n) return '';
    for (var k = 1; k <= n; k++) hd += '<th scope="col">' + perTag(o.lg, k) + '</th>';
    return '<h3 class="cmu-h">' + (SPEC[o.lg].n === 2 ? 'By half' : 'By quarter') + '</h3><table class="cmu-ls"><thead><tr><th scope="col"><span class="sr">Team</span></th>' + hd + '<th scope="col">T</th></tr></thead><tbody>'
      + rows.map(function(r){ var td = ''; for (var k = 0; k < n; k++) td += '<td>' + (r.ls[k] == null ? '' : esc(r.ls[k])) + '</td>'; return '<tr><th scope="row" style="color:' + r.c + '">' + esc(r.n) + '</th>' + td + '<td class="t">' + esc(r.s) + '</td></tr>'; }).join('') + '</tbody></table>'; }

  /* the headline: who is ahead, and the one thing to know about how it got there */
  function headHTML(o, j, R){
    var m = R.a - R.h, lead = m > 0 ? 'a' : 'h', who = lead === 'a' ? o.an : o.hn, c = lead === 'a' ? o.ca : o.ch, big, sub = '';
    var ot = R.ev.length && R.ev[R.ev.length - 1].per > SPEC[o.lg].n;
    if (!R.ev.length) big = R.live ? 'No score yet' : 'No scoring to show';
    else if (m === 0) big = 'Tied at ' + R.a;
    else big = '<span style="color:' + c + '">' + esc(who) + '</span> ' + (R.fin ? 'won by ' : 'by ') + Math.abs(m);
    if (R.ev.length && m !== 0) {
      if (R.never === lead) sub = esc(who) + ' never trailed.';
      else if (R.trailed >= (hoops(o.lg) ? 10 : 10)) sub = esc(who) + ' came back from ' + R.trailed + ' down.';
      else if (R.changes >= (hoops(o.lg) ? 8 : 3)) sub = 'The lead has changed hands ' + R.changes + ' times.';
      if (R.fin && ot) sub = (sub ? sub + ' ' : '') + 'It took overtime.';
    } else if (R.ev.length && R.changes >= 3) sub = 'The lead has changed hands ' + R.changes + ' times.';
    var det = R.fin ? 'Final' + (ot ? ' · overtime' : '') : String(j.det || '').replace(/\s+-\s+/, ' · ');
    return '<div class="cmu-score"><span class="tm" style="color:' + o.ca + '">' + esc(o.a) + '</span><b>' + R.a + '</b><span class="dash">–</span><b>' + R.h + '</b><span class="tm" style="color:' + o.ch + '">' + esc(o.h) + '</span><span class="det' + (R.live ? ' live' : '') + '">' + (R.live ? '<i></i>' : '') + esc(det) + '</span></div>'
      + '<p class="cmu-big">' + big + '</p>' + (sub ? '<p class="cmu-sub">' + sub + '</p>' : ''); }

  /* ---------- the sheet ---------- */
  var CSS = '.cmu-back{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;background:rgba(3,6,14,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;transition:opacity .2s ease}'
    + '.cmu-back.on{opacity:1}'
    + '.cmu{position:relative;width:min(560px,100%);max-height:min(88vh,88dvh);overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;background:linear-gradient(180deg,#141b2d,#0b101d);color:#f2f5fb;border:1px solid rgba(255,255,255,.14);border-bottom:0;border-radius:22px 22px 0 0;box-shadow:0 -18px 60px -10px rgba(0,0,0,.7);font:500 15px/1.45 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;transform:translateY(28px);transition:transform .26s cubic-bezier(.2,.8,.2,1);padding:0 18px calc(20px + env(safe-area-inset-bottom,0px))}'
    + '.cmu-back.on .cmu{transform:none}'
    + '.cmu::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;border-radius:22px 22px 0 0;background:linear-gradient(90deg,var(--cmu-a),var(--cmu-h))}'
    + '.cmu-top{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;margin:0 -18px;padding:14px 12px 10px 18px;background:linear-gradient(180deg,#141b2d 72%,rgba(20,27,45,0))}'
    + '.cmu-top .eb{font-size:11.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:rgba(242,245,251,.62)}'
    + '.cmu-top h2{margin:0;font-size:19px;line-height:1.15;font-weight:800;letter-spacing:-.01em;color:#fff}'
    + '.cmu-x{margin-left:auto;flex:none;width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.07);color:#fff;font-size:20px;line-height:1;cursor:pointer}'
    + '.cmu-x:hover{background:rgba(255,255,255,.14)}.cmu-x:focus-visible,.cmu-go:focus-visible,.cmu-btn:focus-visible,.cmu-strip:focus-visible{outline:2px solid #8fb4ff;outline-offset:2px}'
    + '.cmu-score{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 8px;margin-top:2px;font-variant-numeric:tabular-nums}'
    + '.cmu-score .tm{font-size:14px;font-weight:800;letter-spacing:.04em}.cmu-score b{font-size:34px;line-height:1;font-weight:800;color:#fff}.cmu-score .dash{color:rgba(255,255,255,.4);font-size:22px}'
    + '.cmu-score .det{margin-left:auto;display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;color:rgba(242,245,251,.72);padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.07)}'
    + '.cmu-score .det.live{color:#ffd9d9;background:rgba(255,77,77,.16)}.cmu-score .det i{width:7px;height:7px;border-radius:50%;background:#ff4d4d;box-shadow:0 0 0 3px rgba(255,77,77,.25)}'
    + '.cmu-big{margin:12px 0 0;font-size:24px;line-height:1.15;font-weight:800;letter-spacing:-.015em;color:#fff}.cmu-sub{margin:4px 0 0;font-size:15px;color:rgba(242,245,251,.78)}'
    + '.cmu-ch{margin:16px 0 4px}.cmu-ch-box{position:relative;height:150px;border-radius:14px;overflow:hidden;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09)}'
    + '.cmu-ch svg{display:block;width:100%;height:100%}.cmu-ch-t,.cmu-ch-b{position:absolute;left:8px;z-index:1;padding:2px 7px;border-radius:7px;background:rgba(11,16,29,.78);font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase}.cmu-ch-t{top:7px}.cmu-ch-b{bottom:7px}'
    + '.cmu-grid line{stroke:rgba(255,255,255,.12);stroke-width:1;vector-effect:non-scaling-stroke}.cmu-zero{stroke:rgba(255,255,255,.34);stroke-width:1;vector-effect:non-scaling-stroke}'
    + '.cmu-line{fill:none;stroke:#fff;stroke-width:1.6;stroke-linejoin:round;vector-effect:non-scaling-stroke}.cmu-line.draw{stroke-dasharray:1;stroke-dashoffset:1;animation:cmuDraw .9s .12s ease-out forwards}'
    + '@keyframes cmuDraw{to{stroke-dashoffset:0}}.cmu-now{stroke:#ff4d4d;stroke-width:1.5;vector-effect:non-scaling-stroke}.cmu-todo{fill:rgba(255,255,255,.035)}'
    + '.cmu-ch-x{display:flex;margin-top:5px;font-size:11px;font-weight:700;letter-spacing:.06em;color:rgba(242,245,251,.55);text-align:center}.cmu-ch-x span{min-width:0;overflow:hidden;white-space:nowrap}'
    + '.cmu-rows{margin-top:12px;border-radius:14px;border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.035);overflow:hidden}'
    + '.cmu-row{display:grid;grid-template-columns:minmax(0,1fr);gap:2px;padding:11px 14px}.cmu-row + .cmu-row{border-top:1px solid rgba(255,255,255,.07)}'
    + '.cmu-row .k{font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:rgba(242,245,251,.56)}.cmu-row .v{font-size:15.5px;font-weight:600;color:#f2f5fb;font-variant-numeric:tabular-nums}'
    + '.cmu-row .v small{font-size:12.5px;font-weight:600;color:rgba(242,245,251,.6);margin-left:4px}.cmu-row .sep{display:inline-block;width:4px;height:4px;border-radius:50%;background:rgba(255,255,255,.3);margin:0 9px;vertical-align:middle}'
    + '.cmu-h{margin:18px 0 8px;font-size:11.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:rgba(242,245,251,.62)}'
    + '.cmu-sc,.cmu-st{list-style:none;margin:0;padding:0;border-radius:14px;border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.035);overflow:hidden}'
    + '.cmu-sc li,.cmu-st li{display:grid;align-items:center;gap:10px;padding:10px 14px;font-size:14px}.cmu-sc li + li,.cmu-st li + li{border-top:1px solid rgba(255,255,255,.07)}'
    + '.cmu-sc li{grid-template-columns:4px auto minmax(0,1fr) auto}.cmu-st li{grid-template-columns:4px minmax(0,1fr) auto}'
    + '.cmu-sc i,.cmu-st i{width:4px;align-self:stretch;min-height:22px;border-radius:2px}.cmu-sc .w{font-size:12px;font-weight:800;color:rgba(242,245,251,.62);white-space:nowrap;font-variant-numeric:tabular-nums}.cmu-sc b{font-variant-numeric:tabular-nums;white-space:nowrap}'
    + '.cmu-st .n{font-weight:700;min-width:0}.cmu-st .n small{display:block;font-size:12px;font-weight:600;color:rgba(242,245,251,.58);text-transform:capitalize}.cmu-st .s{font-size:13.5px;font-weight:700;color:#f2f5fb;text-align:right;font-variant-numeric:tabular-nums}'
    + '.cmu-ls{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}.cmu-ls th,.cmu-ls td{padding:7px 6px;text-align:center;border-bottom:1px solid rgba(255,255,255,.07)}.cmu-ls thead th{font-size:11px;font-weight:800;letter-spacing:.08em;color:rgba(242,245,251,.55)}'
    + '.cmu-ls tbody th{text-align:left;font-weight:800}.cmu-ls td.t{font-weight:800;color:#fff}.cmu-ls .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}'
    + '.cmu-foot{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin-top:18px}.cmu-go{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:999px;background:#fff;color:#0b101d;font-size:14px;font-weight:800;text-decoration:none}'
    + '.cmu-note{font-size:12px;color:rgba(242,245,251,.55)}.cmu-wait{padding:34px 0 30px;text-align:center;color:rgba(242,245,251,.7)}'
    + '.cmu-strip{display:flex;align-items:center;gap:12px;width:100%;margin:14px 0 0;padding:12px 14px;border-radius:16px;border:1px solid rgba(255,255,255,.14);background:linear-gradient(100deg,rgba(91,140,255,.2),rgba(168,85,247,.16));color:inherit;font:inherit;text-align:left;cursor:pointer;transition:border-color .18s ease,transform .18s ease}'
    + '.cmu-strip:hover{border-color:rgba(255,255,255,.34)}.cmu-strip:active{transform:scale(.99)}.cmu-strip .ic{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:12px;background:rgba(255,255,255,.12)}.cmu-strip .ic svg{width:20px;height:20px}'
    + '.cmu-strip b{display:block;font-size:15px;font-weight:800}.cmu-strip small{display:block;font-size:12.5px;opacity:.75}.cmu-strip .go{margin-left:auto;font-size:20px;opacity:.6}'
    + 'html.light .cmu-strip,html[data-theme="light"] .cmu-strip{border-color:rgba(15,23,42,.14);background:linear-gradient(100deg,rgba(59,108,255,.12),rgba(168,85,247,.1))}html.light .cmu-strip .ic,html[data-theme="light"] .cmu-strip .ic{background:rgba(15,23,42,.08)}'
    + '.cmu-btn{display:inline-flex;align-items:center;gap:7px;min-height:38px;padding:0 15px;border-radius:999px;border:0;background:#fff;color:#0b101d;font:800 13.5px/1 Inter,system-ui,sans-serif;cursor:pointer}.cmu-btn svg{width:15px;height:15px}'
    + '@media (min-width:720px){.cmu-back{align-items:center}.cmu{border-bottom:1px solid rgba(255,255,255,.14);border-radius:22px;padding-bottom:22px;max-height:min(86vh,820px)}}'
    + '@media (max-width:420px){.cmu-score b{font-size:30px}.cmu-big{font-size:21px}.cmu-st li{grid-template-columns:4px minmax(0,1fr)}.cmu-st .s{grid-column:2;text-align:left}}'
    + '@media (prefers-reduced-motion:reduce){.cmu-back,.cmu{transition:none}.cmu{transform:none}.cmu-line.draw{animation:none;stroke-dasharray:none;stroke-dashoffset:0}}';
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 5l7 7-7 7"/><path d="M5 5l7 7-7 7"/></svg>';
  function css(){ if (D.getElementById('cmu-css')) return; var s = D.createElement('style'); s.id = 'cmu-css'; s.textContent = CSS; (D.head || D.documentElement).appendChild(s); }

  var cur = null;
  function close(){ if (!cur) return; var c = cur; cur = null; clearInterval(c.timer); D.removeEventListener('keydown', c.key, true); c.back.classList.remove('on');
    D.documentElement.style.overflow = c.ov || ''; setTimeout(function(){ if (c.back.parentNode) c.back.parentNode.removeChild(c.back); }, 220);
    if (c.R) seenSet(c.o.id, c.R.a, c.R.h); try { if (c.from && c.from.isConnected) c.from.focus(); } catch (x) {} }
  function paint(c, j){
    var o = c.o, R = analyze(o, j), body = c.back.querySelector('.cmu-body'), first = !c.R; c.R = R;
    c.back.querySelector('.cmu-top h2').textContent = R.fin ? 'How it happened' : 'Catch me up';
    var here = o.href && (location.pathname + location.hash) === o.href.replace(/^https?:\/\/[^\/]+/, '');
    body.innerHTML = headHTML(o, j, R) + (R.ev.length ? chart(o, R, first) : '') + (function(){ var l = lines(o, j, R, c.before); return l ? '<div class="cmu-rows">' + l + '</div>' : ''; })()
      + scoringHTML(o, j) + starsHTML(o, j) + periodsHTML(o, j)
      + '<div class="cmu-foot">' + (o.href && !here ? '<a class="cmu-go" href="' + esc(o.href) + '">Open the game page ›</a>' : '') + '<span class="cmu-note">' + (R.live ? 'Live. Updates every 30 seconds while this is open.' : R.fin ? 'Final.' : '') + '</span></div>';
    if (window.JSHCard && JSHCard.mark) JSHCard.mark(body);
    if (!R.live && c.timer) { clearInterval(c.timer); c.timer = 0; } }
  function load(c){ fetch(API + '/api/' + c.o.lg + '/game?event=' + encodeURIComponent(c.o.id), {cache: 'no-store'}).then(function(r){ return r.ok ? r.json() : null; })
      .then(function(j){ if (cur !== c) return; if (!j || j.error || !/IN_PROGRESS|HALFTIME|END_PERIOD|DELAYED|FINAL/.test(String(j.st || ''))) { if (!c.R) c.back.querySelector('.cmu-body').innerHTML = '<p class="cmu-wait">' + (j && !j.error ? 'This game has not started yet.' : 'The play-by-play is not answering right now. Try again in a moment.') + '</p>'; return; } paint(c, j); })
      .catch(function(){ if (cur === c && !c.R) c.back.querySelector('.cmu-body').innerHTML = '<p class="cmu-wait">The play-by-play is not answering right now. Try again in a moment.</p>'; }); }
  function open(o, from){
    if (!o || !SPEC[o.lg] || !o.id) return; close(); css();
    var cs = pair(o.ac, o.hc); o = {lg: o.lg, id: String(o.id), a: o.a || o.an || 'Away', h: o.h || o.hn || 'Home', an: o.an || o.a || 'Away', hn: o.hn || o.h || 'Home', ca: cs[0], ch: cs[1], mu: +o.mu || 0, href: o.href || ''};
    var back = D.createElement('div'); back.className = 'cmu-back';
    back.innerHTML = '<section class="cmu" role="dialog" aria-modal="true" aria-labelledby="cmu-t" style="--cmu-a:' + o.ca + ';--cmu-h:' + o.ch + '"><header class="cmu-top"><div><span class="eb">' + LGN[o.lg] + '</span><h2 id="cmu-t">Catch me up</h2></div><button type="button" class="cmu-x" aria-label="Close">×</button></header><div class="cmu-body" aria-live="polite"><p class="cmu-wait jsh-load jsh-load-c" role="status">Reading the game…</p></div></section>';
    D.body.appendChild(back);
    var c = cur = {o: o, back: back, from: from || D.activeElement, before: seenGet()[o.id] || null, ov: D.documentElement.style.overflow, R: null, timer: 0};
    D.documentElement.style.overflow = 'hidden';
    c.key = function(e){ if (D.querySelector('.pc-back')) return;   /* a player card is open on top: its own keys apply */
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key === 'Tab') { var f = back.querySelectorAll('button,a[href]'); if (!f.length) return; var a = f[0], z = f[f.length - 1]; if (e.shiftKey && D.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a.focus(); } else if (!back.contains(D.activeElement)) { e.preventDefault(); a.focus(); } } };
    D.addEventListener('keydown', c.key, true);
    back.addEventListener('click', function(e){ if (e.target === back || (e.target.closest && e.target.closest('.cmu-x'))) close(); else if (e.target.closest && e.target.closest('.cmu-go')) close(); });
    requestAnimationFrame(function(){ back.classList.add('on'); try { back.querySelector('.cmu-x').focus({preventScroll: true}); } catch (x) {} });
    load(c); c.timer = setInterval(function(){ if (cur !== c) return; if (!D.hidden) load(c); }, 30000); }

  /* any [data-cmu-lg] element opens it */
  D.addEventListener('click', function(e){ var t = e.target && e.target.closest ? e.target.closest('[data-cmu-lg]') : null; if (!t) return; e.preventDefault(); e.stopPropagation(); var d = t.dataset;
    open({lg: d.cmuLg, id: d.cmuId, a: d.cmuA, h: d.cmuH, an: d.cmuAn, hn: d.cmuHn, ac: d.cmuAc, hc: d.cmuHc, mu: d.cmuMu, href: d.cmuHref}, t); }, true);
  W.addEventListener('hashchange', function(){ if (cur) close(); });

  /* game pages: a strip right above the Win chance card, once that card has something to show */
  function strips(){ var list = D.querySelectorAll('.wo[data-lg][data-id]'); for (var i = 0; i < list.length; i++) { var el = list[i], prev = el.previousElementSibling, has = prev && prev.classList && prev.classList.contains('cmu-strip');
      if (el.hidden || !el.querySelector('.wo-hd')) { if (has && !prev.hidden) prev.hidden = true; continue; }
      var liveEl = el.querySelector('.wo-live'), live = !!(liveEl && !liveEl.hidden), d = el.dataset;
      if (!has) { css(); prev = D.createElement('button'); prev.type = 'button'; prev.className = 'cmu-strip'; el.parentNode.insertBefore(prev, el); }
      var sig = d.lg + '|' + d.id + '|' + (live ? 1 : 0); if (prev.hidden) prev.hidden = false; if (prev.getAttribute('data-sig') === sig) continue; prev.setAttribute('data-sig', sig);
      prev.setAttribute('data-cmu-lg', d.lg); prev.setAttribute('data-cmu-id', d.id); prev.setAttribute('data-cmu-a', d.a || ''); prev.setAttribute('data-cmu-h', d.h || ''); prev.setAttribute('data-cmu-an', d.an || d.a || ''); prev.setAttribute('data-cmu-hn', d.hn || d.h || '');
      prev.setAttribute('data-cmu-ac', d.ac || ''); prev.setAttribute('data-cmu-hc', d.hc || ''); prev.setAttribute('data-cmu-mu', d.mu || '0');
      prev.innerHTML = '<span class="ic">' + ICON + '</span><span><b>' + (live ? 'Catch me up' : 'How it happened') + '</b><small>' + (live ? 'The game so far, in about 15 seconds' : 'The story of this game, in about 15 seconds') + '</small></span><span class="go" aria-hidden="true">›</span>'; } }
  var due = 0; function soon(){ if (D.querySelector('.wo-wait:not([data-cmu-on])')) { D.querySelectorAll('.wo-wait').forEach(function(w){ w.setAttribute('data-cmu-on', '1'); }); try { strips(); } catch (x) {} }   /* 12-29: the strip comes with the card, in the same frame */
    if (due) return; due = setTimeout(function(){ due = 0; try { strips(); } catch (x) {} }, 350); }
  function start(){ strips(); D.documentElement.classList.add('jsh-cmu'); if (window.jshDrawn) jshDrawn.on(strips);   /* 12-30: with the draw, not a third of a second later */ try { new MutationObserver(soon).observe(D.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden']}); } catch (x) {} }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();

  W.JSHCatchUp = {open: open, close: close, analyze: analyze, icon: ICON, css: css};
})();
