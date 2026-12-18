/* takeover:start - BYU game-day takeover (2026-12-18, Jamo: "Since it's gameday for BYU, do a fun BYU football and college
   football upgrade and change"). Published by sports-hub/build.sh as /sports/takeover.js and loaded by the shared top bar
   (hubbar.html), so the home page, the Live Center and every hub get it.
   On a BYU football game day the band under the top bar (the holiday band, when there is one) turns royal blue:
   - before kickoff: GAME DAY, the matchup with both ranks, the kickoff time in the visitor's time zone, the network and a
     countdown that ticks every second ("KICKOFF IN 2H 14M", then mm:ss in the last hour);
   - during the game: LIVE, the score and the clock, the side that just scored glowing for a moment;
   - after the final: FINAL and the score ("COUGARS WIN" under a BYU win), until the early morning.
   A tap opens the CFB Game Day screen. The data is the BottomLine's own /api/bottomline answer (bl.js shares it as
   window.__jshBLData and the "jsh:bl" event), so this adds no requests: it refreshes when the ticker does (every minute
   while a game is live). It reads only what that feed says (teams, ranks, score, clock, network); nothing is invented.
   The band shows from 16 hours before kickoff to 9 hours after it, never on full-screen boards (TV mode, the big board,
   the Live Center's TV view), and steps aside entirely if the feed has no BYU football game. ?gdt=off hides it.
   Reduced motion: no pulsing, no light chase, no glow. */
(function () {
  'use strict';
  if (window.__jshTakeover) return; window.__jshTakeover = true;
  var W = window, D = document, H = D.documentElement;
  var BYU = '252', LGS = { cfb: 1 };
  var Q = (location.search.match(/[?&]gdt=(off|pre|in|post)\b/) || [])[1] || '';
  if (Q === 'off') return;
  var RM = W.matchMedia ? W.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var ZONES = { ET: ['America/New_York', 'ET'], CT: ['America/Chicago', 'CT'], MT: ['America/Denver', 'MT'], PT: ['America/Los_Angeles', 'PT'] };
  function zone() { var tz = 'MT'; try { tz = (JSON.parse(localStorage.getItem('jsh-shared') || '{}') || {}).tz || 'MT'; } catch (e) {} return ZONES[tz] || ZONES.MT; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function kickTime(t) { try { var z = zone(); return new Intl.DateTimeFormat('en-US', { timeZone: z[0], hour: 'numeric', minute: '2-digit' }).format(new Date(t)) + ' ' + z[1]; } catch (e) { return ''; } }
  function dayName(t) { try { return new Intl.DateTimeFormat('en-US', { timeZone: zone()[0], weekday: 'short' }).format(new Date(t)); } catch (e) { return ''; } }
  function sameDay(t) { try { var f = new Intl.DateTimeFormat('en-US', { timeZone: zone()[0], year: 'numeric', month: '2-digit', day: '2-digit' }); return f.format(new Date(t)) === f.format(new Date()); } catch (e) { return true; } }

  var css = ''
    + '.jsh-gdt{position:relative;z-index:2;display:flex;align-items:center;justify-content:center;gap:10px;min-height:38px;padding:6px 14px 7px;overflow:hidden;'
    +   'font:800 12.5px/1.15 "Inter Tight",Inter,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#fff;text-decoration:none!important;'
    +   'background:linear-gradient(90deg,#001d3d,#002e5d 22%,#0047ba 50%,#002e5d 78%,#001d3d);border-bottom:1px solid rgba(255,255,255,.55);box-shadow:0 6px 18px -10px rgba(0,30,80,.9)}'
    + '.jsh-gdt:hover,.jsh-gdt:focus-visible{filter:brightness(1.12)}.jsh-gdt:focus-visible{outline:2px solid #fff;outline-offset:-4px}'
    + '.jsh-gdt::before{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(90deg,transparent 0 46px,rgba(255,255,255,.06) 46px 48px)}'   /* yard lines */
    + '.jsh-gdt>*{position:relative;z-index:1}'
    + '.jsh-gdt .jgt-k{flex:none;display:inline-flex;align-items:center;gap:6px;padding:4px 8px 4px 6px;border-radius:4px;background:#fff;color:#002e5d;font-size:11px;letter-spacing:.16em;box-shadow:0 0 0 1px rgba(0,0,0,.15)}'
    + '.jsh-gdt .jgt-k svg{width:16px;height:16px;display:block}'
    + '.jsh-gdt.is-in .jgt-k{background:#e11d2e;color:#fff}.jsh-gdt.is-post .jgt-k{background:#0b1f3a;color:#fff;box-shadow:0 0 0 1px rgba(255,255,255,.6)}'
    + '.jsh-gdt .jgt-k i{width:7px;height:7px;border-radius:50%;background:#fff;display:inline-block}'
    + '.jsh-gdt .jgt-m{display:inline-flex;align-items:center;gap:7px;min-width:0;white-space:nowrap;overflow:hidden}'
    + '.jsh-gdt .jgt-m img{width:20px;height:20px;object-fit:contain;flex:none;filter:drop-shadow(0 1px 1px rgba(0,0,0,.5))}'
    + '.jsh-gdt .jgt-rk{font-style:normal;color:rgba(255,255,255,.8);font-size:11px;letter-spacing:.1em}'
    + '.jsh-gdt .jgt-at{font-size:10.5px;color:rgba(255,255,255,.75);letter-spacing:.06em}'
    + '.jsh-gdt .jgt-m b.jgt-sc{font:900 16px/1 "Inter Tight",Inter,system-ui,sans-serif;letter-spacing:.02em;font-variant-numeric:tabular-nums;min-width:1.1em;text-align:center}'
    + '.jsh-gdt .jgt-m b.jgt-sc.jgt-us{color:#fff}.jsh-gdt .jgt-m b.jgt-sc.jgt-them{color:#cfe0ff}'
    + '.jsh-gdt .jgt-r{flex:none;display:inline-flex;align-items:center;gap:8px;white-space:nowrap;font-variant-numeric:tabular-nums}'
    + '.jsh-gdt .jgt-r .jgt-cd{font:800 12px/1.2 "Inter Tight",Inter,system-ui,sans-serif;padding:3px 7px;border-radius:4px;background:rgba(0,0,0,.32);box-shadow:inset 0 0 0 1px rgba(255,255,255,.22);letter-spacing:.08em}'
    + '.jsh-gdt .jgt-r .jgt-win{color:#ffd166}'
    + '.jsh-gdt .jgt-go{flex:none;opacity:.85;font-size:15px;letter-spacing:0}'
    + '.jsh-gdt .jgt-lt{position:absolute!important;left:0;right:0;bottom:0;height:3px;display:flex;justify-content:space-around;pointer-events:none;z-index:0!important}'
    + '.jsh-gdt .jgt-lt i{width:3px;height:3px;border-radius:50%;background:#fff;opacity:.35;box-shadow:0 0 6px 1px rgba(255,255,255,.7)}'
    + '@keyframes jshGdtLt{0%,100%{opacity:.25}50%{opacity:1}}'
    + '@keyframes jshGdtPulse{0%,100%{opacity:1}50%{opacity:.35}}'
    + '@keyframes jshGdtFlash{0%{text-shadow:0 0 0 rgba(255,255,255,0)}30%{text-shadow:0 0 16px rgba(255,255,255,.95);transform:scale(1.25)}100%{text-shadow:0 0 0 rgba(255,255,255,0);transform:scale(1)}}'
    + '@media (prefers-reduced-motion:no-preference){.jsh-gdt .jgt-lt i{animation:jshGdtLt 2.4s ease-in-out infinite}.jsh-gdt.is-in .jgt-k i{animation:jshGdtPulse 1.2s ease-in-out infinite}.jsh-gdt .jgt-m b.jgt-sc.jgt-flash{animation:jshGdtFlash 1.6s ease-out}}'
    + 'html.jsh-gdt-on .jsh-hol{display:none!important}'
    + 'body:is(.boardmode,.tvmode,.livetv) .jsh-gdt{display:none!important}'
    + '.jsh-gdt .jgt-wd{display:inline}.jsh-gdt .jgt-nr{display:none}'
    + '@media (max-width:640px){.jsh-gdt{gap:7px;padding:6px 8px 7px;letter-spacing:.08em;font-size:11.5px}.jsh-gdt .jgt-wd{display:none}.jsh-gdt .jgt-nr{display:inline}.jsh-gdt .jgt-k{font-size:10px;letter-spacing:.1em;padding:3px 6px 3px 5px}.jsh-gdt .jgt-k svg{width:14px;height:14px}.jsh-gdt .jgt-m img{width:17px;height:17px}.jsh-gdt .jgt-m{gap:5px}.jsh-gdt .jgt-go{display:none}.jsh-gdt .jgt-r .jgt-cd{padding:3px 5px;font-size:11px}}'
    + '@media (max-width:480px){.jsh-gdt .jgt-rk{display:none}}'
    + '@media (max-width:370px){.jsh-gdt .jgt-m img{display:none}.jsh-gdt .jgt-k b{display:none}}'
    + '@media print{.jsh-gdt{display:none}}';

  var ball = '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="10" ry="6.2" transform="rotate(-35 12 12)" fill="currentColor"/>'
    + '<path d="M8.6 15.4 15.4 8.6M10.2 11.4l2.4 2.4M11.6 10l2.4 2.4M8.8 12.8l2.4 2.4" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/></svg>';

  var el = null, game = null, last = { a: null, h: null, id: null }, timer = 0;

  function pick(data) {
    var gs = (data && data.games) || [];
    for (var i = 0; i < gs.length; i++) {
      var g = gs[i];
      if (!g || !LGS[g.lg] || !g.a || !g.h) continue;
      if (String(g.a.id) !== BYU && String(g.h.id) !== BYU) continue;
      var k = Date.parse(g.date || ''); if (!isFinite(k)) continue;
      var now = Date.now(), st = Q || g.st;
      var on = st === 'in' || (st === 'pre' && k - now <= 16 * 3600e3 && now - k <= 6 * 3600e3) || (st === 'post' && now - k <= 9 * 3600e3 && now - k >= -1 * 3600e3);
      if (Q) on = true;
      if (on) return { g: g, k: k, st: st };
    }
    return null;
  }

  function cdText(ms, short) {
    if (ms <= 0) return short ? 'SOON' : 'KICKOFF ANY MINUTE';
    var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, p = function (n) { return (n < 10 ? '0' : '') + n; };
    var t = h >= 1 ? h + 'H ' + p(m) + 'M' : p(m) + ':' + p(x);
    return short ? t : 'KICKOFF IN ' + t;
  }

  function team(t, side, live) {
    var logo = t.logo ? 'https://a.espncdn.com' + t.logo + '?w=40&h=40' : '';
    var us = String(t.id) === BYU;
    return (logo ? '<img src="' + esc(logo) + '" alt="" decoding="async" onerror="this.remove()">' : '')
      + (t.rk ? '<span class="jgt-rk">No. ' + esc(t.rk) + '</span>' : '')
      + '<span class="jgt-wd">' + esc(t.n || t.ab) + '</span><span class="jgt-nr">' + esc(t.ab || t.n) + '</span>'
      + (live ? '<b class="jgt-sc ' + (us ? 'jgt-us' : 'jgt-them') + '" data-s="' + side + '">' + esc(t.s) + '</b>' : '');
  }

  function render() {
    if (!game) return;
    var g = game.g, st = game.st, a = g.a, h = g.h, usHome = String(h.id) === BYU;
    var live = st === 'in' || st === 'post';
    var us = usHome ? h : a, them = usHome ? a : h;
    var tag = st === 'in' ? '<i aria-hidden="true"></i><b>LIVE</b>' : st === 'post' ? ball + '<b>FINAL</b>' : ball + '<b>GAME DAY</b>';
    var mid = team(a, 'a', live) + '<span class="jgt-at">' + (g.neutral ? 'vs' : 'at') + '</span>' + team(h, 'h', live);
    var right = '';
    if (st === 'pre') right = '<span class="jgt-wd">' + (sameDay(game.k) ? '' : esc(dayName(game.k)) + ' ') + esc(kickTime(game.k)) + (g.tv ? ' · ' + esc(g.tv) : '') + '</span><span class="jgt-cd"><span class="jgt-wd">' + cdText(game.k - Date.now()) + '</span><span class="jgt-nr">' + cdText(game.k - Date.now(), 1) + '</span></span>';
    else if (st === 'in') right = '<span>' + esc(String(g.det || '').replace(/\s*-\s*/, ' · ')) + '</span>' + (g.tv ? '<span class="jgt-wd">' + esc(g.tv) + '</span>' : '');
    else { var w = +us.s > +them.s; right = w ? '<span class="jgt-win">COUGARS WIN</span>' : (/^final$/i.test(String(g.det || '').trim()) ? '' : '<span class="jgt-wd">' + esc(g.det) + '</span>');   /* "Final/OT" says something the tag does not */ }
    var label = st === 'pre' ? 'BYU game day: ' + (a.rk ? 'No. ' + a.rk + ' ' : '') + a.n + (g.neutral ? ' vs ' : ' at ') + (h.rk ? 'No. ' + h.rk + ' ' : '') + h.n + ', kickoff ' + kickTime(game.k) + (g.tv ? ' on ' + g.tv : '') + '. Open the game-day screen.'
      : st === 'in' ? 'BYU is live: ' + a.n + ' ' + a.s + ', ' + h.n + ' ' + h.s + ', ' + (g.det || '') + '. Open the game-day screen.'
      : 'Final: ' + a.n + ' ' + a.s + ', ' + h.n + ' ' + h.s + '. Open the game-day screen.';
    var html = '<span class="jgt-k">' + tag + '</span><span class="jgt-m">' + mid + '</span><span class="jgt-r">' + right + '</span><span class="jgt-go" aria-hidden="true">›</span>' + lights();
    if (!el) {
      var bar = D.querySelector('.jsh'); if (!bar) return;
      el = D.createElement('a'); el.className = 'jsh-gdt'; el.href = '/cfb/#/gameday';
      bar.insertAdjacentElement('afterend', el);
      var stl = D.createElement('style'); stl.id = 'jsh-gdt-css'; stl.textContent = css; D.head.appendChild(stl);
    }
    el.className = 'jsh-gdt is-' + st;
    el.setAttribute('aria-label', label);
    if (el._h !== html) { el.innerHTML = html; el._h = html; }
    H.classList.add('jsh-gdt-on');
    /* the side that just scored glows once (only on a change seen while the page is open, never on the first look) */
    if (live) {
      var as = +a.s, hs = +h.s;
      if (last.id === g.id && last.a != null) { if (as > last.a) flash('a'); if (hs > last.h) flash('h'); }
      last = { id: g.id, a: as, h: hs };
    }
  }
  function flash(side) { if (RM.matches || !el) return; var b = el.querySelector('b.jgt-sc[data-s="' + side + '"]'); if (!b) return; b.classList.remove('jgt-flash'); void b.offsetWidth; b.classList.add('jgt-flash'); }
  var LT = '';
  function lights() { if (LT) return LT; var n = 14, h = ''; for (var i = 0; i < n; i++) h += '<i style="animation-delay:-' + ((i * 0.31) % 2.4).toFixed(2) + 's"></i>'; LT = '<span class="jgt-lt" aria-hidden="true">' + h + '</span>'; return LT; }

  function off() { if (el) { el.remove(); el = null; } H.classList.remove('jsh-gdt-on'); game = null; }
  function take(data) {
    var p = null; try { p = pick(data); } catch (e) { p = null; }
    if (!p) { if (!Q) off(); return; }
    game = p; render();
  }
  var API = /(^|\.)djgolding\.com$/.test(location.hostname) ? '/api/bottomline' : 'https://djgolding.com/api/bottomline', asked = 0;
  function tick() {
    if (!game || game.st !== 'pre' || !el || D.hidden) return;
    var c = el.querySelector('.jgt-cd'); if (!c) return;
    var left = game.k - Date.now(), lw = c.querySelector('.jgt-wd'), ln = c.querySelector('.jgt-nr'), t = cdText(left), tn = cdText(left, 1);
    if (lw && lw.textContent !== t) lw.textContent = t; if (ln && ln.textContent !== tn) ln.textContent = tn;
    /* the ticker refreshes every 5 minutes until a game is live: from a minute before kickoff, ask the same feed once a minute so the band turns LIVE on time */
    if (!Q && left < 60e3 && Date.now() - asked > 60e3) { asked = Date.now(); fetch(API, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && j.games) take(j); }).catch(function () {}); }
  }
  function start() {
    if (!D.querySelector('.jsh')) return;
    D.addEventListener('jsh:bl', function (e) { take(e.detail); });
    if (W.__jshBLData) take(W.__jshBLData);
    else if (Q) take({ games: [] });
    timer = setInterval(tick, 1000);
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
  W.JSH_TAKEOVER = { take: take, state: function () { return game ? { st: game.st, k: game.k, id: game.g.id } : null; } };
})();
/* takeover:end */
