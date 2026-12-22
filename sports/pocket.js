/* pocket:start - "Pocket": the phone feel layer (2026-12-11, Jamo: "Make some more design, fluidity, and structure
   upgrades. Improve the Mobile feel the most"). Published by sports-hub/build.sh as /sports/pocket.js and loaded by
   the shared top bar (hubbar.html) on every page, after Touch and Fluid. Found by measuring every page at 375 px.
   - Press feedback: a card, row or button you touch gives way a hair (2.5%) and brightens while your finger is on it,
     so a tap feels answered before the next page draws. Small text links dim instead. Starting to scroll cancels it.
     (Reduced motion: brighten only.) Taps also skip the browser's double-tap-zoom wait.
   - Rails: every row that scrolls sideways (team tabs, badges, week strip, live scores, menus) settles on a card edge
     instead of stopping half way, and a sideways swipe in a rail no longer drags the page or the browser's back swipe.
   - Bigger reach: the top bar's round buttons, the hub menu pills, the breadcrumb links and the home "Live Center" /
     "More" links get finger-sized tap areas without changing their look.
   - No sideways wobble: the home page's Christmas trees pushed the page 4 px wider than the phone.
   - Lines that never leave their card: the team card's next-game line and the win-chance tag wrap instead (Jamo's iPhone, 12-11).
   - Nothing under 11 px: the Info "i", the "14 days to go" banner line and "Jamo's preview" were 10-10.5 px.
   - Home jump bar (phones): the home page runs about seven screens. Once you scroll past the top, a slim bar under the
     top bar lists its sections (Live, Teams, Results, Holidays, Today, Christmas, On TV, Headlines - whichever are
     showing); the one you're reading is lit, and a tap glides there. It hides again near the top. */
(function(){
  if (window.__jshPocket) return; window.__jshPocket = true;
  var D = document, H = D.documentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TOUCH = '@media (pointer:coarse),(max-width:720px)', PHONE = '@media (max-width:720px)';
  var css = ''
    + ':root a,:root button,:root [role=button],:root [role=tab],:root summary,:root label{touch-action:manipulation}'
    /* press feedback */
    + ':root .jsh-prs{scale:.975;filter:brightness(1.12);transition:scale .08s ease-out,filter .08s ease-out!important}'
    + ':root .jsh-prs-t{opacity:.6;transition:opacity .06s!important}'
    + ':root .jsh-rel{transition:scale .2s ease-out,filter .2s ease-out}'
    + (reduce ? ':root .jsh-prs{scale:none}' : '')
    /* rails */
    + TOUCH + '{:root .jsh-rail{scroll-snap-type:x proximity;overscroll-behavior-x:contain;scroll-padding-inline:16px}:root .jsh-rail.jsh-rail0{scroll-snap-type:none}'
    + ':root .jsh-rail:not(.jsh-rail1)>*,:root .jsh-rail1>*>*{scroll-snap-align:start}'
    /* bigger reach */
    + ':root .jsh-gl,:root .jsh-th,:root .jsh-xm,:root .jsh-sb,:root .asof-i{position:relative}'
    + ':root .jsh-gl::after,:root .jsh-th::after,:root .jsh-xm::after,:root .jsh-sb::after,:root .asof-i::after{content:"";position:absolute;inset:-7px -4px}'
    + ':root .bb-t a,:root .sec>a.more,:root #yt-more{position:relative}'
    + ':root .bb-t a::after,:root .sec>a.more::after{content:"";position:absolute;left:-4px;right:-4px;top:-12px;bottom:-12px}'
    + ':root #yt-more::after{content:"";position:absolute;inset:-8px -4px}'
    + '}'
    + PHONE + '{'
    + ':root body{overflow-x:clip}'
    + ':root .ng-sub a{min-height:36px;display:inline-flex;align-items:center}'
    /* nothing under 11 px */
    + ':root .asof-i>b{font-size:11px}'
    + ':root .jsh-hol .jsh-xmas-c{font-size:11px}'
    + ':root .tc-ar-k{font-size:11px}'
    /* lines that must never run out of their card (12-11, Jamo's iPhone: the Jazz card's "Tomorrow · Sat · 7:30 PM · KJZZ-TV/Jazz+" ran past the edge;
       iPhone draws these small capitals wider than the desktop browser does) - they wrap instead */
    + ':root .sbt-k{flex-wrap:wrap;column-gap:10px;row-gap:2px}:root .sbt-k>span{white-space:normal;min-width:0;overflow-wrap:anywhere}'
    + ':root .gm .st .wo-tag{white-space:normal;display:inline-block;max-width:100%;text-align:center;overflow-wrap:anywhere}'
    + '}'
    /* home jump bar */
    + '.jsh-jb{position:fixed;left:0;right:0;top:var(--jsh-h,50px);z-index:60;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none!important;padding:6px 12px;'
    + 'background:rgba(9,13,21,.86);-webkit-backdrop-filter:blur(14px) saturate(1.3);backdrop-filter:blur(14px) saturate(1.3);border-bottom:1px solid rgba(255,255,255,.08);'
    + 'transform:translateY(-110%);opacity:0;pointer-events:none;transition:transform .2s ease,opacity .2s ease}'
    + '.jsh-jb::-webkit-scrollbar{display:none}'
    + '.jsh-jb.on{transform:none;opacity:1;pointer-events:auto}'
    + '.jsh-jb button{flex:none;position:relative;font:700 13px/1 inherit;font-family:inherit;color:rgba(235,240,250,.78);background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);border-radius:999px;padding:0 13px;height:32px;-webkit-tap-highlight-color:transparent}'
    + '.jsh-jb button::after{content:"";position:absolute;inset:-6px -3px}'
    + '.jsh-jb button.cur{color:#fff;background:rgba(120,170,255,.22);border-color:rgba(140,185,255,.55)}'
    + 'html.jsh-xmas .jsh-jb button.cur{background:rgba(212,178,90,.2);border-color:rgba(245,211,107,.6);color:#ffe9a8}'
    + 'html[data-theme="light"] .jsh-jb{background:rgba(250,251,253,.9);border-bottom-color:rgba(15,23,42,.1)}'
    + 'html[data-theme="light"] .jsh-jb button{color:#334155;background:rgba(15,23,42,.04);border-color:rgba(15,23,42,.12)}'
    + 'html[data-theme="light"] .jsh-jb button.cur{color:#0f172a;background:rgba(37,99,235,.12);border-color:rgba(37,99,235,.45)}'
    + 'html.jsh-xmas[data-theme="light"] .jsh-jb button.cur{background:rgba(176,132,40,.14);border-color:rgba(176,132,40,.55);color:#6b4a00}'
    + '@media (min-width:721px){.jsh-jb{display:none!important}}'
    + (reduce ? '.jsh-jb{transition:none}' : '');
  function addCss(){ var st = D.createElement('style'); st.id = 'jsh-pocket'; st.textContent = css; (D.head || H).appendChild(st); }
  addCss();

  /* ---- press feedback ---- */
  var cur = null, curCls = '', t0 = 0;
  var PRESS = 'a,button,[role=button],[role=tab],summary,[data-href],.gm,tr[onclick]';
  function release(){ if (!cur) return; var el = cur, c = curCls; cur = null; el.classList.remove(c); if (c === 'jsh-prs') { el.classList.add('jsh-rel'); setTimeout(function(){ el.classList.remove('jsh-rel'); }, 220); } }
  D.addEventListener('pointerdown', function(e){
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    release();
    var el = e.target.closest && e.target.closest(PRESS); if (!el || el.disabled) return;
    if (el.closest('.jsh-rail') === el) return;
    var r = el.getBoundingClientRect(); if (r.width > innerWidth * 1.05 || r.height > 260) return;
    cur = el; curCls = (r.width >= 64 && r.height >= 34) ? 'jsh-prs' : 'jsh-prs-t'; t0 = Date.now();
    el.classList.add(curCls);
  }, {passive: true, capture: true});
  ['pointerup', 'pointercancel', 'dragstart'].forEach(function(n){ D.addEventListener(n, function(){ var hold = Math.max(0, 90 - (Date.now() - t0)); setTimeout(release, hold); }, {passive: true, capture: true}); });
  addEventListener('scroll', release, {passive: true, capture: true});

  /* ---- rails ---- */
  var railT = 0;
  function rails(){
    railT = 0; railLast = Date.now();
    var all = D.querySelectorAll('body *'), n = 0;
    for (var i = 0; i < all.length && n < 400; i++) {
      var e = all[i]; if (e.classList.contains('jsh-rail') || e.classList.contains('jsh-jb')) continue;
      if (e.scrollWidth <= e.clientWidth + 4 || e.clientHeight < 24) continue;
      var s = getComputedStyle(e); if (s.overflowX !== 'auto' && s.overflowX !== 'scroll') continue;
      n++;
      if (s.scrollSnapType && s.scrollSnapType !== 'none') continue;
      if (e.tagName === 'TABLE' || e.querySelector(':scope > table, :scope > thead, :scope > tbody')) continue;   /* wide tables scroll freely */
      if (e.children.length === 1 && e.children[0].children.length > 1) { if (pills(e.children[0].children[0])) e.classList.add('jsh-rail0'); e.classList.add('jsh-rail', 'jsh-rail1'); continue; }   /* items inside one inner box */
      if (e.children.length < 2) continue;
      if (pills(e.children[0])) e.classList.add('jsh-rail0'); e.classList.add('jsh-rail');
    }
  }
  /* 12-22: rows of small buttons (tabs, filters, weeks) scroll freely; only card rows settle on a card. Snapping a tab row
     that is barely too wide made the browser jump it to its far end, so the Eagles page opened with Overview cut off. jsh-rail0 goes on first: measuring in between is enough to snap. */
  function pills(k){ var w = k ? k.offsetWidth || (k.firstElementChild ? k.firstElementChild.offsetWidth : 0) : 0; return w > 0 && w < 170; }
  var railLast = 0;
  function soon(){ if (!railT) railT = setTimeout(rails, Math.max(400, 2000 - (Date.now() - railLast))); }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', soon); else soon();
  addEventListener('load', soon); addEventListener('hashchange', function(){ setTimeout(soon, 350); }); addEventListener('resize', soon);
  try { new MutationObserver(function(ms){ for (var i = 0; i < ms.length; i++) { if (ms[i].addedNodes.length) { soon(); return; } } }).observe(D.body || H, {childList: true, subtree: true}); } catch (e) {}

  /* ---- home jump bar ---- */
  var SHORT = {'live now': 'Live', 'your teams': 'Teams', 'your latest results': 'Results', 'your holiday schedule': 'Holidays', 'latest episode': 'Podcast', 'mystery player': 'Daily',
    'today across the leagues': 'Today', 'christmas day': 'Christmas', 'on tv today': 'On TV', 'headlines': 'Headlines'};
  function isHome(){ return !!D.getElementById('teams') && !D.getElementById('view'); }
  var bar = null, secs = [], sig = '', ticking = false;
  function visible(e){ var r = e.getBoundingClientRect(); return r.height > 0 && !e.closest('[hidden]'); }
  function scan(){
    if (!isHome()) return;
    var hs = Array.prototype.filter.call(D.querySelectorAll('h2'), function(h){ return visible(h) && !h.closest('.jsh-jb,header,nav,footer,[role=dialog]'); });
    var list = hs.map(function(h){ var t = h.textContent.replace(/\s+/g, ' ').trim(); var k = t.toLowerCase(); return {h: h, label: SHORT[k] || t.split(' ').slice(0, 2).join(' ')}; }).filter(function(x){ return x.label; });
    var s = list.map(function(x){ return x.label; }).join('|'); secs = list;
    if (s === sig && bar) return; sig = s;
    if (!bar) { bar = D.createElement('nav'); bar.className = 'jsh-jb'; bar.setAttribute('aria-label', 'Jump to a section'); D.body.appendChild(bar);
      bar.addEventListener('click', function(e){ var b = e.target.closest('button'); if (!b) return; var x = secs[+b.dataset.i]; if (!x) return;
        var y = x.h.getBoundingClientRect().top + scrollY - 50 - 46 - 10; scrollTo({top: Math.max(0, y), behavior: reduce ? 'auto' : 'smooth'}); }); }
    bar.innerHTML = list.map(function(x, i){ return '<button type="button" data-i="' + i + '">' + x.label + '</button>'; }).join('');
    spy();
  }
  function spy(){
    ticking = false; if (!bar) return;
    var show = secs.length > 2 && scrollY > (secs[1] ? secs[1].h.getBoundingClientRect().top + scrollY - 140 : 400);
    bar.classList.toggle('on', show);
    var at = 0; for (var i = 0; i < secs.length; i++) if (secs[i].h.getBoundingClientRect().top < 130) at = i;
    if (innerHeight + scrollY >= H.scrollHeight - 4) at = secs.length - 1;
    var bs = bar.children; for (var j = 0; j < bs.length; j++) { var on = j === at; if (bs[j].classList.contains('cur') !== on) { bs[j].classList.toggle('cur', on); if (on) { bs[j].setAttribute('aria-current', 'true'); var b = bs[j]; bar.scrollTo({left: Math.max(0, b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2), behavior: reduce ? 'auto' : 'smooth'}); } else bs[j].removeAttribute('aria-current'); } }
  }
  addEventListener('scroll', function(){ if (!ticking && bar) { ticking = true; requestAnimationFrame(spy); } }, {passive: true});
  var scanT = 0; function scanSoon(){ clearTimeout(scanT); scanT = setTimeout(scan, 600); }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', scanSoon); else scanSoon();
  addEventListener('load', scanSoon);
  try { new MutationObserver(scanSoon).observe(D.body || H, {attributes: true, attributeFilter: ['hidden'], subtree: true}); } catch (e) {}
  setInterval(function(){ if (isHome()) scan(); }, 15000);
})();
/* pocket:end */
