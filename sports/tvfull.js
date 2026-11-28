/* TV Guide - full-screen TV mode (2026-11-28, Jamo: "Allow the TV Guide screen to be a full screen TV mode").
   One shared script for the four hubs' TV Guide pages (#/tv). Published by build.sh as /sports/tvfull.js, loaded by
   hubbar.html. It does nothing on any other page.

   What it does
   - Adds a "TV mode" button to the TV Guide's title card.
   - TV mode (body.tvfull): the site's own bars step aside (top bar, holiday band, hub header and menus, bottom tabs,
     score ticker, the title card and the countdown deck). What is left is a slim bar - title, day, clock, Full screen,
     Exit - the day and filter buttons, and the channel grid sized to fill the screen: rows grow or shrink to fit the
     height and the whole grid is enlarged (CSS zoom) so it reads from the couch.
   - While it is on: the screen is kept awake, the mouse pointer hides after a few seconds, and a grid wider than the
     screen (a phone, a small laptop) follows the "now" line by itself unless you have just scrolled it.
   - Leaving: the Exit button, Esc, or going to any other page. "Full screen" is separate, like the Live Center: Esc
     first leaves the browser's full screen, then TV mode.
   - Straight in: /cfb/?tvfull=1#/tv (also nfl, nba, cbb). It stays on through a reload (sessionStorage jsh-tvfull).

   Layers (see polish/README.md): this owns body.tvfull, the .tvf-bar (z 85, above the top bar it hides) and the
   .tvf-go button. It paints its backdrop on #view itself, so it does not join the body::before painters. It overrides
   the bottom-tab body padding the same way the Live Center's TV mode does. The hubs keep the now-line current
   themselves (tvNowTick, every 30 s); this only scrolls it into view. */
(function () {
  'use strict';
  var D = document, H = D.documentElement, W = window;
  var HUB = (location.pathname.match(/^\/(cfb|nfl|nba|cbb)(\/|$)/) || [])[1]; if (!HUB) return;
  var NAME = { cfb: 'College football', nfl: 'NFL', nba: 'NBA', cbb: 'College hoops' }[HUB];
  var KEY = 'jsh-tvfull', on = false, bar = null, wake = null, timers = [], lastScroll = 0, idleT = 0;
  function onTV() { return /^#\/tv(\/|$)/.test(location.hash || ''); }
  function ss(v) { try { if (v === undefined) return sessionStorage.getItem(KEY) === '1'; if (v) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); } catch (e) {} return false; }

  function css() { if (D.getElementById('tvf-css')) return; var s = D.createElement('style'); s.id = 'tvf-css';
    s.textContent = ''
    /* the way in */
    + '.tvf-go{display:inline-flex;align-items:center;gap:8px;margin-top:12px;padding:9px 16px;border-radius:999px;border:1px solid rgba(34,227,255,.55);background:rgba(34,227,255,.1);color:#e6fcff;font:700 14px/1.2 Inter,system-ui,sans-serif;letter-spacing:.01em;cursor:pointer;box-shadow:0 0 18px rgba(34,227,255,.18);-webkit-tap-highlight-color:transparent}'
    + '.tvf-go:hover{background:rgba(34,227,255,.2);border-color:#22e3ff}.tvf-go:focus-visible{outline:2px solid #22e3ff;outline-offset:3px}'
    + '.tvf-go svg{width:17px;height:17px;flex:none}'
    + 'body.tvfull .tvf-go{display:none}'
    /* what steps aside */
    + 'body.tvfull :is(.jsh-skip,.jsh,.jsh-hol,header.top,#asof,.jbl,.jbl-pill,#jsh-fw,#jsh-fw-sp,.jsh-dock,.jsh-hol-wash,.jsh-hol-frame,#jsh-mini,#btab,.jsh-snow,.jsh-hat),'
    + 'body.tvfull>footer,body.tvfull #view>:is(.tvhero,.tvx-deck,.tvfoot){display:none!important}'
    + ':root body.tvfull.tvfull{padding:0!important;overflow-x:hidden}'
    /* the stage: painted on #view itself (not body::before, which the holiday layer owns in season) */
    + 'body.tvfull #view{--tvf-pad:clamp(10px,1.4vw,26px);box-sizing:border-box;max-width:none;width:auto;min-height:100vh;min-height:100dvh;margin:0;padding:calc(var(--tvf-h) + 12px) max(var(--tvf-pad),env(safe-area-inset-right)) calc(16px + env(safe-area-inset-bottom)) max(var(--tvf-pad),env(safe-area-inset-left));'
    +   'background:#04060c;background-image:radial-gradient(1100px 620px at 10% -10%,rgba(34,227,255,.11),transparent 62%),radial-gradient(900px 720px at 100% 0,rgba(255,43,214,.09),transparent 60%)}'
    + 'body.tvfull{--tvf-h:58px}@media (min-width:1500px){body.tvfull{--tvf-h:68px}}@media (max-height:520px){body.tvfull{--tvf-h:46px}}'
    + 'body.tvfull #view>.tvbar,body.tvfull #view>.tvfilt{margin-top:0;margin-bottom:10px}'
    + 'body.tvfull #view>.tvframe{width:auto!important;margin-left:0!important;margin-right:0!important;--tvtop:0px}'
    + 'body.tvfull #view>.tvcard{margin-top:16px}'
    + 'body.tvfull.tvf-idle,body.tvfull.tvf-idle *{cursor:none!important}'
    /* the slim bar */
    + '.tvf-bar{position:fixed;left:0;right:0;top:0;z-index:85;display:flex;align-items:center;gap:clamp(10px,1.4vw,22px);height:var(--tvf-h);box-sizing:border-box;padding:0 max(clamp(10px,1.4vw,26px),env(safe-area-inset-right)) 0 max(clamp(10px,1.4vw,26px),env(safe-area-inset-left));'
    +   'background:linear-gradient(180deg,rgba(6,9,20,.97),rgba(6,9,20,.9));border-bottom:1px solid rgba(34,227,255,.28);box-shadow:0 10px 34px rgba(0,0,0,.5);color:#eef4ff;font-family:Inter,system-ui,sans-serif}'
    + '.tvf-logo{flex:none;display:inline-flex;gap:.35em;padding:.2em .6em;border:2px solid #ff2bd6;border-radius:9px;background:rgba(255,43,214,.06);font:800 clamp(14px,1.25vw,22px)/1.15 Orbitron,"Inter Tight",Inter,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#fff;text-shadow:0 0 10px rgba(255,43,214,.75);box-shadow:0 0 16px rgba(255,43,214,.28)}'
    + '.tvf-logo span:last-child{color:#e6fcff;text-shadow:0 0 10px #22e3ff,0 0 22px rgba(34,227,255,.7)}'
    + '.tvf-what{min-width:0;flex:1 1 auto;display:flex;flex-direction:column;line-height:1.2}'
    + '.tvf-what b{font-size:clamp(14px,1.2vw,21px);font-weight:800;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.tvf-what span{font-size:clamp(11px,.85vw,14px);font-weight:600;color:#9fb0cf;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.tvf-clock{flex:none;font:800 clamp(18px,1.9vw,34px)/1 "Inter Tight",Inter,system-ui,sans-serif;letter-spacing:.02em;font-variant-numeric:tabular-nums;color:#fff;text-shadow:0 0 14px rgba(34,227,255,.5);white-space:nowrap}'
    + '.tvf-clock small{font-size:.5em;font-weight:700;letter-spacing:.08em;color:#9fb0cf;margin-left:.3em}'
    + '.tvf-b{flex:none;display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 15px;border-radius:999px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#eef4ff;font:700 13.5px/1 Inter,system-ui,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent;white-space:nowrap}'
    + '.tvf-b:hover{background:rgba(255,255,255,.15)}.tvf-b:focus-visible{outline:2px solid #22e3ff;outline-offset:2px}'
    + '.tvf-b svg{width:16px;height:16px;flex:none}'
    + '.tvf-x{border-color:rgba(255,43,214,.55);background:rgba(255,43,214,.12)}.tvf-x:hover{background:rgba(255,43,214,.24)}'
    + '@media (max-width:700px){.tvf-b{height:34px;padding:0 11px;font-size:12.5px}.tvf-b.tvf-fs span{display:none}.tvf-what span{display:none}.tvf-logo{letter-spacing:.08em}}'
    + '@media (max-width:430px){.tvf-logo{display:none}}'
    + '@media print{.tvf-bar,.tvf-go{display:none!important}}';
    D.head.appendChild(s); }

  var ICON_TV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="m8 3 4 4 4-4"/></svg>';
  var ICON_FS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  var ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  /* the way in: a button on the title card, put back after every redraw of the page (only written when missing) */
  function offer() { if (!onTV()) return; var t = D.querySelector('#view .tvhero-txt'); if (!t || t.querySelector('.tvf-go')) return;
    var b = D.createElement('button'); b.type = 'button'; b.className = 'tvf-go'; b.innerHTML = ICON_TV + '<span>TV mode · full screen</span>';
    b.title = 'Fill the screen with the channel grid - for a TV or a monitor across the room'; t.appendChild(b); }

  /* ---------- native full screen (separate from TV mode, like the Live Center) ---------- */
  function fsEl() { return D.fullscreenElement || D.webkitFullscreenElement || null; }
  function fsCan() { return !!(H.requestFullscreen || H.webkitRequestFullscreen); }
  function fsSet(want) { try { if (want && !fsEl()) { var r = H.requestFullscreen || H.webkitRequestFullscreen; var p = r && r.call(H, { navigationUI: 'hide' }); if (p && p.catch) p.catch(function () {}); }
      else if (!want && fsEl()) { var x = D.exitFullscreen || D.webkitExitFullscreen; var q = x && x.call(D); if (q && q.catch) q.catch(function () {}); } } catch (e) {} }
  function fsLabel() { var b = bar && bar.querySelector('.tvf-fs'); if (!b) return; var f = !!fsEl(); b.querySelector('span').textContent = f ? 'Leave full screen' : 'Full screen'; b.setAttribute('aria-pressed', f ? 'true' : 'false'); }

  /* ---------- keep the screen awake while it is on ---------- */
  function wakeOn() { try { if (!on || wake || !navigator.wakeLock || D.visibilityState !== 'visible') return; navigator.wakeLock.request('screen').then(function (w) { if (!on) { try { w.release(); } catch (e) {} return; } wake = w; w.addEventListener('release', function () { if (wake === w) wake = null; }); }).catch(function () {}); } catch (e) {} }
  function wakeOff() { try { if (wake) wake.release(); } catch (e) {} wake = null; }

  /* ---------- the bar ---------- */
  function clock() { var c = bar && bar.querySelector('.tvf-clock'); if (!c) return; var d = new Date(), h = d.getHours(), m = d.getMinutes(), ap = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12;
    var t = h + ':' + (m < 10 ? '0' : '') + m; if (c.dataset.t !== t + ap) { c.dataset.t = t + ap; c.innerHTML = t + '<small>' + ap + '</small>'; } }
  function what() { var w = bar && bar.querySelector('.tvf-what'); if (!w) return; var day = D.querySelector('#view .tvhero .sub b'), f = D.getElementById('tvframe');
    var d = day ? day.textContent.trim() : '', n = f ? D.querySelectorAll('#tvframe .tvg').length : 0;
    var line = NAME + ' on TV', sub = d + (n ? ' · ' + n + ' game' + (n === 1 ? '' : 's') + ' on the grid' : '');
    if (w.dataset.k !== line + '|' + sub) { w.dataset.k = line + '|' + sub; w.innerHTML = '<b></b><span></span>'; w.firstChild.textContent = line; w.lastChild.textContent = sub; } }
  function mkBar() { if (bar) return; bar = D.createElement('div'); bar.className = 'tvf-bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'TV mode');
    bar.innerHTML = '<span class="tvf-logo" aria-hidden="true"><span>TV</span><span>Guide</span></span><div class="tvf-what"></div><div class="tvf-clock" aria-label="Time now"></div>'
      + (fsCan() ? '<button type="button" class="tvf-b tvf-fs" aria-pressed="false">' + ICON_FS + '<span>Full screen</span></button>' : '')
      + '<button type="button" class="tvf-b tvf-x">' + ICON_X + '<span>Exit TV mode</span></button>';
    D.body.appendChild(bar);
    bar.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button'); if (!b) return; if (b.classList.contains('tvf-x')) set(false); else if (b.classList.contains('tvf-fs')) fsSet(!fsEl()); }); }

  /* ---------- size the grid to the screen ----------
     rows grow or shrink to fit the height (the hubs size them from --laneh), then the whole grid is enlarged up to 1.75x so
     it reads from across the room. Written only when a value changes, so it cannot loop with the page's own observers. */
  function fit() { if (!on) return; var f = D.getElementById('tvframe'); if (!f) return;
    var lanes = f.querySelectorAll('.tvlane').length || 1;
    var v = D.getElementById('view'), top = parseFloat(getComputedStyle(v).paddingTop) || 0, prev = f.previousElementSibling;   /* the frame's top inside the page: the blocks above it */
    while (prev) { if (prev.offsetHeight) { var pc = getComputedStyle(prev); top += prev.offsetHeight + (parseFloat(pc.marginBottom) || 0) + (parseFloat(pc.marginTop) || 0); } prev = prev.previousElementSibling; }
    var avail = Math.max(160, W.innerHeight - top - 16), key = lanes + '|' + W.innerWidth + 'x' + W.innerHeight + '|' + Math.round(top);
    if (f.dataset.tvf === key && f.style.zoom) return;   /* same grid, same screen: already fitted */
    /* measured, not worked out: set a known row height, read the real height, then choose. (Rows have a floor - the network
       badge - so a sum of row heights comes out short.) */
    var size = function (z, lane) { f.style.zoom = String(z); f.style.setProperty('--laneh', lane + 'px'); return f.offsetHeight; };
    var h = size(1, 56), z = 1, lane = 56;
    if (h <= avail) { z = Math.min(1.75, avail / h); if (W.innerWidth < 760) z = Math.min(z, 1.15);   /* room to spare: enlarge (a phone held upright keeps its hours wide enough to read) */
      lane = Math.max(56, Math.min(112, Math.floor(56 + (avail / z - h) / lanes))); }                   /* then let the rows take what is left */
    else { lane = 46; h = size(1, 46); if (h > avail && W.innerWidth >= 900) z = Math.max(0.85, avail / h); }   /* a very full day: tighter rows, then ease the whole grid down a touch on a big screen; a phone just scrolls */
    size(Math.floor(z * 100) / 100, lane); f.dataset.tvf = key; }
  function unfit() { var f = D.getElementById('tvframe'); if (f) { f.style.zoom = ''; f.style.removeProperty('--laneh'); delete f.dataset.tvf; } }

  /* a grid wider than the screen follows the now-line (a quarter of the way in), unless it was scrolled by hand in the last 45 s */
  function follow(force) { if (!on) return; var w = D.getElementById('tvwrap'), n = D.getElementById('tvnow'); if (!w || !n || n.hidden || w.scrollWidth <= w.clientWidth + 4) return;
    if (!force && Date.now() - lastScroll < 45000) return;
    var x = 0, e = n; while (e && e !== w) { x += e.offsetLeft; e = e.offsetParent; if (e && !w.contains(e)) break; }
    var net = (D.querySelector('#tvframe .tvnet') || {}).offsetWidth || 0;
    var to = Math.max(0, Math.round(x - net - (w.clientWidth - net) * 0.25));
    if (Math.abs(w.scrollLeft - to) > 8) { auto = Date.now(); w.scrollLeft = to; } }
  var auto = 0;
  D.addEventListener('scroll', function (e) { if (on && e.target && e.target.id === 'tvwrap' && Date.now() - auto > 400) lastScroll = Date.now(); }, true);

  /* the college football guide opens as a list on a phone; TV mode is the grid, and puts the list back on the way out */
  var hadList = false;
  function wantGrid() { var g = D.querySelector('#view [data-tvmode="grid"]'); if (g && !g.classList.contains('on')) { hadList = true; g.click(); } }
  function backToList() { if (!hadList) return; hadList = false; var l = D.querySelector('#view [data-tvmode="list"]'); if (l && !l.classList.contains('on')) l.click(); }

  function idle() { D.body.classList.remove('tvf-idle'); clearTimeout(idleT); if (on) idleT = setTimeout(function () { if (on) D.body.classList.add('tvf-idle'); }, 4000); }

  function refresh() { if (!on) return; wantGrid(); what(); clock(); fit(); }

  function set(want, user) { want = !!want && onTV(); if (want === on) { if (on) refresh(); return; }
    on = want; ss(on); D.body.classList.toggle('tvfull', on);
    if (on) { css(); mkBar(); bar.hidden = false; W.scrollTo(0, 0); refresh(); follow(true); wakeOn(); idle(); fsLabel();
      if (user && fsCan() && W.matchMedia && W.matchMedia('(min-width:900px)').matches) fsSet(true);   /* a tap is needed for this, so only when asked for by hand */
      timers.push(setInterval(clock, 5000), setInterval(function () { what(); follow(false); }, 30000)); }
    else { timers.forEach(clearInterval); timers = []; clearTimeout(idleT); D.body.classList.remove('tvf-idle'); if (bar) bar.hidden = true; unfit(); wakeOff(); fsSet(false); if (onTV()) backToList(); else hadList = false; } }

  D.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.tvf-go'); if (b) { e.preventDefault(); set(true, true); } });
  D.addEventListener('keydown', function (e) { if (!on) return; if (e.key === 'Escape' && !fsEl()) { set(false); return; } if (e.key === 'f' || e.key === 'F') { if (!/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.nodeName) || '') && !e.metaKey && !e.ctrlKey && !e.altKey) fsSet(!fsEl()); } });
  ['mousemove', 'pointerdown', 'keydown', 'touchstart'].forEach(function (t) { D.addEventListener(t, function () { if (on) idle(); }, { passive: true }); });
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (t) { D.addEventListener(t, function () { fsLabel(); if (on) setTimeout(function () { fit(); follow(true); }, 60); }); });
  D.addEventListener('visibilitychange', function () { if (on && D.visibilityState === 'visible') { wakeOn(); clock(); follow(false); } });
  W.addEventListener('resize', function () { if (on) { fit(); follow(false); } });
  W.addEventListener('hashchange', function () { if (on && !onTV()) set(false); });

  function start() { css(); var v = D.getElementById('view'); if (!v) return;
    /* straight from the observer (before the paint): the button and the fitted grid are there in the first frame of every redraw */
    new MutationObserver(function () { offer(); if (on) refresh(); }).observe(v, { childList: true });
    offer();
    var q = false; try { q = /(^|[?&])tvfull=1(&|$)/.test(location.search || ''); } catch (e) {}
    if (q && !onTV()) location.hash = '#/tv';
    if (q || ss()) { var tries = 0, go = function () { if (onTV() && D.querySelector('#view .tvhero')) set(true, false); else if (onTV() && tries++ < 40) setTimeout(go, 150); else if (!onTV()) ss(false); }; go(); } }
  W.JSH_TVFULL = { set: set, isOn: function () { return on; } };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
