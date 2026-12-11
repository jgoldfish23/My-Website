/* badges:start - "Season badges" (2026-12-10, Jamo: "Update the hub some more").
   Published by sports-hub/build.sh as /sports/badges.js and loaded by the shared top bar (hubbar.html).
   On a team page's Overview tab, a row of badges the team has earned this season: unbeaten, win streaks, unbeaten at
   home or on the road, close-game record, wins over ranked (CFB/CBB, ranked now) or winning teams (NFL/NBA), blowouts,
   lockdown defense, big scoring nights, never losing two straight, covering the spread, hot last 10.
   - Every badge is counted from the team's played games, handed over by the hub as window.JSH_SEASON(routeId); nothing
     is guessed. Tapping a badge lists the games behind it.
   - Only earned badges show (best five); a team that has earned none shows nothing.
   Owns: .jbg (row and its detail line). Sits right after the team tabs, so it is part of the Overview tab. */
(function(){ if (window.__jshBadges) return; window.__jshBadges = true;
  var D = document, HUB = (/^\/(cfb|nfl|nba|cbb)(\/|$)/.exec(location.pathname) || [])[1]; if (!HUB) return;
  /* per league: close game, blowout margin, lockdown (points allowed or fewer), big night (points or more), how many of each */
  var C = { cfb: { one: 8, blow: 21, blowN: 4, lock: 10, lockN: 3, big: 42, bigN: 3, home: 3, road: 3, streak: 4, min: 6, ats: 8, good: 0 },
            nfl: { one: 8, blow: 17, blowN: 3, lock: 13, lockN: 3, big: 31, bigN: 3, home: 3, road: 3, streak: 3, min: 6, ats: 8, good: 4 },
            nba: { one: 5, blow: 15, blowN: 8, lock: 100, lockN: 6, big: 130, bigN: 5, home: 6, road: 5, streak: 5, min: 12, ats: 15, good: 8 },
            cbb: { one: 5, blow: 20, blowN: 6, lock: 55, lockN: 4, big: 90, bigN: 4, home: 5, road: 3, streak: 5, min: 8, ats: 10, good: 0 } }[HUB];
  var UNIT = { cfb: 'points', nfl: 'points', nba: 'points', cbb: 'points' }[HUB];
  var P = { crown: '<path d="M3 8l4.5 4 4.5-7 4.5 7L21 8l-2 11H5z"/>', flame: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.6 1 2.6 2 3 0-3 0-5.5.5-8z"/>',
    home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', road: '<path d="M9 3L5 21M15 3l4 18M12 5v3M12 11v3M12 17v3"/>', bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8"/>', hammer: '<path d="M14 4l6 6-3 3-6-6zM11 7L3 15l3 3 8-8"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>', rocket: '<path d="M12 2c4 3 5 8 3 13H9C7 10 8 5 12 2zM9 15l-3 3v3l4-2M15 15l3 3v3l-4-2"/><circle cx="12" cy="9" r="1.6"/>',
    spring: '<path d="M4 17l4-4 4 4 8-9M14 8h6v6"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>' };
  var css = '.jbg{margin:6px 0 4px}'
    + '.jbg-row{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none!important;padding:2px 0 6px;-webkit-overflow-scrolling:touch}.jbg-row::-webkit-scrollbar{display:none!important}'
    + '.jbg-b{flex:none;display:inline-flex;align-items:center;gap:9px;min-height:44px;padding:6px 14px 6px 7px;border-radius:999px;cursor:pointer;text-align:left;font:inherit;color:var(--ink);'
    + 'background:color-mix(in srgb,var(--jbg-c) 12%,var(--surface));border:1px solid color-mix(in srgb,var(--jbg-c) 38%,var(--line));-webkit-tap-highlight-color:transparent}'
    + '.jbg-b:hover{border-color:var(--jbg-c)}.jbg-b:focus-visible{outline:2px solid var(--jbg-c);outline-offset:2px}'
    + '.jbg-b[aria-expanded="true"]{background:color-mix(in srgb,var(--jbg-c) 22%,var(--surface));border-color:var(--jbg-c)}'
    + '.jbg-i{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--jbg-c);color:#fff}'
    + '.jbg-i svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
    + '.jbg-b.gold{--jbg-c:#d4a017}.jbg-b.gold .jbg-i{background:linear-gradient(135deg,#f5d36b,#c8930f);color:#3a2a00}'
    + '.jbg-t{display:flex;flex-direction:column;line-height:1.15}.jbg-t b{font-size:13.5px;font-weight:800;white-space:nowrap}.jbg-t span{font-size:12px;color:var(--ink-3);white-space:nowrap}'
    + '.jbg-d{margin:2px 0 8px;padding:10px 14px;border-radius:14px;background:var(--surface);border:1px solid var(--line);font-size:13px;line-height:1.5}'
    + '.jbg-d[hidden]{display:none}.jbg-d .jbg-g{display:flex;gap:10px}.jbg-d .jbg-g .dt{flex:none;min-width:52px;color:var(--ink-3)}.jbg-d .w{font-weight:700}'
    + '.jbg-d p{margin:0 0 4px;color:var(--ink-2)}';

  function ord(n){ return n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th'); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function md(d){ var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(d || ''); return m ? MON[+m[2] - 1] + ' ' + (+m[3]) : ''; }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function line(g){ var r = g.pf > g.pa ? 'W' : g.pf < g.pa ? 'L' : 'T'; return '<div class="jbg-g"><span class="dt">' + md(g.d) + '</span><span>' + (g.neutral ? 'vs ' : g.home ? 'vs ' : 'at ') + (g.rk ? 'No. ' + g.rk + ' ' : '') + esc(g.opp) + ' <span class="' + (r === 'W' ? 'w' : '') + '">' + r + ' ' + g.pf + '-' + g.pa + '</span></span></div>'; }
  function rec(list){ var w = 0, l = 0, t = 0; list.forEach(function(g){ g.pf > g.pa ? w++ : g.pf < g.pa ? l++ : t++; }); return w + '-' + l + (t ? '-' + t : ''); }

  function earn(S){ var G = (S && S.games || []).filter(function(g){ return g.pf != null && g.pa != null; }); var n = G.length, out = []; if (n < 3) return out;
    var W = G.filter(function(g){ return g.pf > g.pa; }), L = G.filter(function(g){ return g.pf < g.pa; });
    var add = function(o){ out.push(o); };
    /* unbeaten */
    var unbeaten = !L.length && W.length >= C.streak + 1;
    if (unbeaten) add({ ic: 'crown', gold: 1, t: 'Unbeaten', v: rec(G), s: 100, why: '<p>Has not lost a game this season.</p>', games: G.slice(-8) });
    /* current streak */
    var k = 0; for (var i = n - 1; i >= 0 && G[i].pf > G[i].pa; i--) k++;
    if (!unbeaten && k >= C.streak) add({ ic: 'flame', gold: k >= C.streak * 2, t: 'Won ' + k + ' straight', v: 'current streak', s: 60 + k, why: '<p>The last ' + k + ' games, all wins.</p>', games: G.slice(-Math.min(k, 8)) });
    /* home and road */
    var H = G.filter(function(g){ return g.home && !g.neutral; }), A = G.filter(function(g){ return !g.home && !g.neutral; });
    var hl = H.filter(function(g){ return g.pf < g.pa; }).length, al = A.filter(function(g){ return g.pf < g.pa; }).length;
    if (!unbeaten && H.length >= C.home && !hl) add({ ic: 'home', t: 'Unbeaten at home', v: rec(H), s: 55, why: '<p>Every home game this season, all wins.</p>', games: H.slice(-8) });
    else if (H.length >= C.home * 2 && (H.length - hl) / H.length >= 0.85) add({ ic: 'home', t: 'Home fortress', v: rec(H) + ' at home', s: 44, why: '<p>Won ' + Math.round(100 * (H.length - hl) / H.length) + '% of home games. The home losses:</p>', games: H.filter(function(g){ return g.pf < g.pa; }) , lossesOnly: 1 });
    if (!unbeaten && A.length >= C.road && !al) add({ ic: 'road', t: 'Perfect on the road', v: rec(A), s: 58, why: '<p>Every road game this season, all wins.</p>', games: A.slice(-8) });
    /* close games */
    var O = G.filter(function(g){ var d = Math.abs(g.pf - g.pa); return d > 0 && d <= C.one; }), ow = O.filter(function(g){ return g.pf > g.pa; }).length, ol = O.length - ow;
    if (ow >= (HUB === 'nba' ? 5 : 3) && ol <= Math.floor(ow / 3)) add({ ic: 'bolt', gold: !ol && ow >= 5, t: 'Clutch', v: ow + '-' + ol + ' in close games', s: 50 + ow - ol, why: '<p>Games decided by ' + C.one + ' ' + UNIT + ' or fewer.</p>', games: O.slice(-8) });
    /* wins over ranked (CFB, CBB: ranked now) or over winning teams (NFL, NBA: the opponent's record in its other games) */
    if (HUB === 'cfb' || HUB === 'cbb') { var RW = W.filter(function(g){ return g.rk; }), RL = L.filter(function(g){ return g.rk; });
      if (RW.length >= 2) add({ ic: 'target', gold: RW.length >= 4, t: 'Giant killer', v: RW.length + ' wins over ranked teams', s: 52 + 3 * RW.length, why: '<p>Wins over teams ranked today' + (RL.length ? ' (' + RW.length + '-' + RL.length + ' against them)' : '') + '.</p>', games: RW }); }
    else { var good = G.filter(function(g){ var oppW = g.ow - (g.pf < g.pa ? 1 : 0), oppL = g.ol - (g.pf > g.pa ? 1 : 0); return oppW > oppL; }); var gw = good.filter(function(g){ return g.pf > g.pa; }).length;
      if (gw >= C.good && gw / good.length >= 0.6) add({ ic: 'target', t: 'Beats good teams', v: gw + '-' + (good.length - gw) + ' vs winning teams', s: 52 + gw / 2, why: '<p>Against teams with a winning record in their other games.</p>', games: good.filter(function(g){ return g.pf > g.pa; }).slice(-8) }); }
    /* blowouts, lockdown, big nights */
    var B = W.filter(function(g){ return g.pf - g.pa >= C.blow; });
    if (B.length >= C.blowN) add({ ic: 'hammer', t: 'Blowouts', v: B.length + ' wins by ' + C.blow + '+', s: 42 + B.length, why: '<p>Wins by ' + C.blow + ' ' + UNIT + ' or more.</p>', games: B.slice(-8) });
    var K = G.filter(function(g){ return g.pa <= C.lock; });
    if (K.length >= C.lockN) add({ ic: 'shield', t: 'Lockdown D', v: 'held ' + K.length + ' to ' + C.lock + ' or fewer', s: 43 + K.length, why: '<p>Games where the other team scored ' + C.lock + ' ' + UNIT + ' or fewer.</p>', games: K.slice(-8) });
    var F = G.filter(function(g){ return g.pf >= C.big; });
    if (F.length >= C.bigN) add({ ic: 'rocket', t: 'Fireworks', v: C.big + '+ ' + UNIT + ' ' + F.length + ' times', s: 41 + F.length, why: '<p>Games with ' + C.big + ' ' + UNIT + ' or more.</p>', games: F.slice(-8) });
    /* never lost two straight */
    if (!unbeaten && n >= C.min && L.length) { var two = false; for (var j = 1; j < n; j++) if (G[j].pf < G[j].pa && G[j - 1].pf < G[j - 1].pa) two = true;
      if (!two) add({ ic: 'spring', t: 'Bounces back', v: 'never lost two straight', s: 46, why: '<p>After each loss, a win the next time out.</p>', games: G.filter(function(g, i){ return i && G[i - 1].pf < G[i - 1].pa; }).slice(-8) }); }
    /* against the spread */
    var T = G.filter(function(g){ return g.ats === 'W' || g.ats === 'L'; }), tw = T.filter(function(g){ return g.ats === 'W'; }).length;
    if (T.length >= C.ats && tw / T.length >= 0.65) add({ ic: 'chart', t: 'Covers', v: tw + '-' + (T.length - tw) + ' against the spread', s: 40, why: '<p>Beat the closing spread in ' + tw + ' of ' + T.length + ' games with a line.</p>', games: [] });
    /* hot last 10 (basketball) */
    if ((HUB === 'nba' || HUB === 'cbb') && n >= 10 && k < 8) { var L10 = G.slice(-10), w10 = L10.filter(function(g){ return g.pf > g.pa; }).length;
      if (w10 >= 8) add({ ic: 'flame', t: 'Hot', v: w10 + '-' + (10 - w10) + ' in the last 10', s: 54 + w10, why: '<p>The last ten games.</p>', games: L10 }); }
    return out.sort(function(a, b){ return b.s - a.s; }).slice(0, 5); }

  function routeId(){ var m = /^#\/team\/([^\/?#]+)/.exec(location.hash); return m ? decodeURIComponent(m[1]) : null; }
  var view = null, built = '';
  function place(){ view = D.getElementById('view'); if (!view) return; var id = routeId(), th = id && view.querySelector(':scope > .thead');
    var row = view.querySelector(':scope > .jbg');
    if (!th) { if (row) row.remove(); return; }
    if (!row || row.getAttribute('data-k') !== id) { if (row) row.remove(); var S = null; try { S = typeof window.JSH_SEASON === 'function' ? window.JSH_SEASON(id) : null; } catch (e) { S = null; }
      var list = earn(S); if (!list.length) return;
      var col = (getComputedStyle(th).getPropertyValue('--team') || '').trim() || 'var(--accent,#5b8cff)';
      row = D.createElement('div'); row.className = 'jbg'; row.setAttribute('data-k', id); row.style.setProperty('--jbg-c', col);
      row.innerHTML = '<div class="jbg-row" role="list" aria-label="Season badges">' + list.map(function(b, i){ return '<button type="button" role="listitem" class="jbg-b' + (b.gold ? ' gold' : '') + '" data-i="' + i + '" aria-expanded="false"><span class="jbg-i"><svg viewBox="0 0 24 24" aria-hidden="true">' + P[b.ic] + '</svg></span><span class="jbg-t"><b>' + esc(b.t) + '</b><span>' + esc(b.v) + '</span></span></button>'; }).join('') + '</div><div class="jbg-d" hidden></div>';
      row._list = list; }
    /* keep it just after the tab buttons (part of Overview), or just after the header before the tabs exist */
    var tab = view.querySelector(':scope > .jtab'), anchor = tab || th;
    if (anchor.nextElementSibling !== row) anchor.after(row); }
  D.addEventListener('click', function(e){ var b = e.target.closest && e.target.closest('.jbg-b'); if (!b) return; var row = b.closest('.jbg'), d = row.querySelector('.jbg-d'), on = b.getAttribute('aria-expanded') === 'true';
    row.querySelectorAll('.jbg-b').forEach(function(x){ x.setAttribute('aria-expanded', 'false'); });
    if (on) { d.hidden = true; return; } var it = row._list[+b.getAttribute('data-i')]; b.setAttribute('aria-expanded', 'true');
    d.innerHTML = it.why + (it.games && it.games.length ? it.games.map(line).join('') : ''); d.hidden = false; });
  function start(){ view = D.getElementById('view'); if (!view) return; var s = D.createElement('style'); s.id = 'jsh-badges'; s.textContent = css; D.head.appendChild(s);
    new MutationObserver(place).observe(view, { childList: true }); addEventListener('hashchange', function(){ setTimeout(place, 0); }); place(); }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
/* badges:end */
