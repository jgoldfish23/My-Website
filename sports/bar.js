/* bar:start - One bar (2026-12-22, Jamo: "Lets really really improve UI/UX. Make it next level"). Published by
   sports-hub/build.sh as /sports/bar.js; hubbar.html holds the buttons and the CSS so the bar is right in the first paint.
   Phones only (760 px and under). The top of every page used to be three stacked rows (bar, hub name + search, section
   pills) and only the pills or nothing stayed pinned. Now one 50 px row stays pinned on every page:
     [home] [College football v] [search] [menu]
   - The middle says where you are. At the top of a page it is the league, and a tap opens the league switcher. Scroll past
     the page's title and it becomes the title (with the logo on a team page), or the score and clock on a game page; a tap
     goes back to the top. The score is winodds.js's own pinned scoreboard (#jsh-mini), shown here instead of on a row of its own.
   - The menu holds what used to be loose buttons: light/dark, the Christmas switch, text size, alerts, settings, how the
     numbers work and when the data was updated.
   It only listens and re-uses the buttons that already do the work (.jsh-th, .jsh-xm, prefs.js, #about), so there is still
   one owner per setting. One rect read per scroll frame; the change is transform and opacity only. */
(function(){
  if (window.__jshBar) return; window.__jshBar = true;
  var D = document, H = D.documentElement, W = window;
  var bar = D.querySelector('.jsh'), ti = bar && bar.querySelector('.jsh-ti'), mb = bar && bar.querySelector('.jsh-mb'); if (!ti || !mb) return;
  var pg = ti.querySelector('.jsh-ti-p'), lab = ti.querySelector('.jsh-ti-l b'), mq = W.matchMedia('(max-width:760px)'), RM = W.matchMedia('(prefers-reduced-motion: reduce)');
  var HUB = (/^\/(cfb|nfl|nba|cbb)(\/|$)/.exec(location.pathname) || [])[1] || '';
  var esc = function(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var root = function(){ return D.getElementById('view') || D.querySelector('main'); };

  /* ---------- the middle: league, page title or score ---------- */
  var h1 = null, sig = '', raf = 0, mini = null;
  function words(h){ var s = ''; h.childNodes.forEach(function(n){ if (n.nodeType === 3) s += n.textContent; else if (n.nodeType === 1 && !n.matches('button,svg,img,small,.muted,.dim,.note,.tag,[hidden]')) s += ' ' + n.textContent; }); return s.replace(/\s+/g, ' ').trim(); }
  function game(){ var m = /^#\/(game|gameday|gamenight)\/([^\/?#]+)/.exec(location.hash || ''); if (!m || typeof W.JSH_GAME !== 'function') return null; try { return W.JSH_GAME(decodeURIComponent(m[2])); } catch (e) { return null; } }
  var FRONT = /^\/(sports\/?)?(index\.html)?$/.test(location.pathname);   /* the home page's heading is a greeting, not a title: the bar keeps "Sports Hub" */
  function find(){ var r = root(); h1 = !FRONT && r ? r.querySelector('.ghead,h1') : null; return h1; }
  function show(html, name){ var s = html + '|' + name; if (s !== sig) { sig = s; if (html) pg.innerHTML = html; }
    var on = !!html; if (ti.classList.contains('pg') === on) { if (on) aria(name); return; } ti.classList.toggle('pg', on); aria(name); }
  function aria(name){ var on = ti.classList.contains('pg'); ti.setAttribute('aria-label', on ? name + '. Back to the top' : lab.textContent + '. Switch league');
    if (on) ti.removeAttribute('aria-expanded'); else ti.setAttribute('aria-expanded', H.classList.contains('jsh-nav-open') ? 'true' : 'false'); }
  function upd(){ raf = 0; if (!mq.matches) return;
    if (!h1 || !h1.isConnected) find();
    if (!h1 || H.classList.contains('jsh-nav-open')) { if (!h1) show('', ''); return; }
    var past = h1.getBoundingClientRect().bottom < bar.offsetHeight + 4;
    if (!past) { show('', ''); return; }
    if (!mini) { mini = D.getElementById('jsh-mini'); if (mini && W.MutationObserver) new MutationObserver(kick).observe(mini, { childList: true, attributes: true, attributeFilter: ['class'] }); }
    if (mini && mini.classList.contains('on') && mini.innerHTML) { show('<span class="jsh-ti-g">' + mini.innerHTML + '</span>', 'Score'); return; }
    if (h1.classList.contains('ghead')) { var g = game(); if (!g) { show('', ''); return; }
      show('<span class="jsh-ti-g">' + (g.al ? '<img src="' + esc(g.al) + '" alt="">' : '') + '<em>' + esc(g.a) + ' at ' + esc(g.h) + '</em>' + (g.hl ? '<img src="' + esc(g.hl) + '" alt="">' : '') + '</span>', g.a + ' at ' + g.h); return; }
    var t = words(h1); if (!t) { show('', ''); return; }
    var th = h1.closest('.thead'), im = th && th.querySelector('.mono img,img.logo'), src = im && (im.currentSrc || im.src);
    show((src ? '<img src="' + esc(src) + '" alt="">' : '') + '<em>' + esc(t) + '</em>', t); }
  function kick(){ if (!raf) raf = W.requestAnimationFrame(upd); }
  addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick);
  addEventListener('hashchange', function(){ h1 = null; menu(false); setTimeout(kick, 60); });
  { var r0 = root(); if (r0 && W.MutationObserver) new MutationObserver(function(){ h1 = null; kick(); }).observe(r0, { childList: true }); }
  /* the league switcher itself is shell.js's (it listens for .jsh-ti while it shows the league); the title goes to the top */
  ti.addEventListener('click', function(e){ if (!ti.classList.contains('pg')) return; e.preventDefault(); menu(false); W.scrollTo({ top: 0, behavior: RM.matches ? 'auto' : 'smooth' }); });
  /* a red dot beside the league while any game is on (the same signal as the Live tab's own dot) */
  { var ld = bar.querySelector('.jsh-nav .jsh-ld'); if (ld && W.MutationObserver) { var lv = function(){ ti.classList.toggle('lv', !ld.hidden); }; new MutationObserver(lv).observe(ld, { attributes: true, attributeFilter: ['hidden'] }); lv(); } }

  /* ---------- the menu ---------- */
  var mp = null;
  var IC = { alert: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0"/>', set: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', num: '<path d="M5 20V11M12 20V4M19 20v-6"/>' };
  var ic = function(k){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>'; };
  function light(){ return H.classList.contains('jsh-lt'); }
  function updated(){ var b = HUB && D.querySelector('#asof b:not(.asof-i b)'); if (!b) return ''; var t = b.textContent.trim(); return t.length > 6 ? t : ''; }
  function fill(){ var sz = '0'; try { sz = localStorage.getItem('jsh-text') || '0'; } catch (e) {} if (sz !== '1' && sz !== '2') sz = '0';
    var xm = bar.querySelector('.jsh-xm'), xon = xm && xm.classList.contains('on'), lt = light(), up = updated();
    var seg = function(label, items){ return '<div class="jsh-mr"><span>' + label + '</span><div class="jsh-ms" role="group" aria-label="' + label + '">' + items + '</div></div>'; };
    mp.innerHTML = seg('Look', '<button type="button" data-th="dark" aria-pressed="' + !lt + '">Dark</button><button type="button" data-th="light" aria-pressed="' + lt + '">Light</button>')
      + (xm && !xm.hidden ? '<button type="button" class="jsh-mr" data-xm role="switch" aria-checked="' + !!xon + '"><span>Christmas theme</span><i class="jsh-sw" aria-hidden="true"></i></button>' : '')
      + seg('Text size', [['0', 'Normal'], ['1', 'Larger'], ['2', 'Largest']].map(function(x){ return '<button type="button" data-jts="' + x[0] + '" aria-pressed="' + (x[0] === sz) + '">' + x[1] + '</button>'; }).join(''))
      + '<a class="jsh-mr" href="/sports/alerts/">' + ic('alert') + '<span>Game alerts</span></a>'
      + (HUB ? '<a class="jsh-mr" href="#/settings">' + ic('set') + '<span>Team and time zone</span></a>' : '')
      + (D.getElementById('about') ? '<button type="button" class="jsh-mr" data-ab>' + ic('num') + '<span>How the numbers work</span></button>' : '')
      + (up ? '<p class="jsh-mu">Data updated ' + esc(up) + '</p>' : ''); }
  function menu(open){ if (!open && (!mp || mp.hidden)) return;
    if (!mp) { mp = D.createElement('div'); mp.className = 'jsh-mp'; mp.id = 'jsh-mp'; mp.hidden = true; mp.setAttribute('role', 'dialog'); mp.setAttribute('aria-label', 'Menu'); bar.appendChild(mp); mb.setAttribute('aria-controls', 'jsh-mp');
      mp.addEventListener('click', function(e){ var b = e.target.closest('button,a'); if (!b) return;
        if (b.dataset.th) { if ((b.dataset.th === 'light') !== light()) { var th = b.dataset.th; bar.querySelector('.jsh-th').click(); setTimeout(function(){ fill(); var n = mp.querySelector('[data-th="' + th + '"]'); if (n && !mp.hidden) n.focus({ preventScroll: true }); }, 60); } return; }
        if (b.hasAttribute('data-xm')) { bar.querySelector('.jsh-xm').click(); return; }
        if (b.hasAttribute('data-ab')) { menu(false); var ab = D.getElementById('about'); if (ab) ab.click(); return; }
        if (b.tagName === 'A') menu(false); }); }
    if (open) { fill(); H.classList.remove('jsh-nav-open'); }
    mp.hidden = !open; mb.setAttribute('aria-expanded', open ? 'true' : 'false'); }
  mb.addEventListener('click', function(){ var o = !mp || mp.hidden; menu(o); if (o) { var f = mp.querySelector('button[aria-pressed="true"]'); if (f) f.focus({ preventScroll: true }); } });
  D.addEventListener('pointerdown', function(e){ if (mp && !mp.hidden && !mp.contains(e.target) && !mb.contains(e.target)) menu(false); }, { passive: true, capture: true });
  D.addEventListener('keydown', function(e){ if (e.key !== 'Escape') return; if (mp && !mp.hidden) { menu(false); mb.focus(); } else if (H.classList.contains('jsh-nav-open')) { H.classList.remove('jsh-nav-open'); ti.setAttribute('aria-expanded', 'false'); ti.focus(); } });
  if (mq.addEventListener) mq.addEventListener('change', function(){ menu(false); H.classList.remove('jsh-nav-open'); kick(); });
  kick();
})();
/* bar:end */
