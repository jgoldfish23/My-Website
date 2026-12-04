/* Jamo Sports Hub: text size + team calendar buttons (2026-12-03, Jamo picked "Larger text option" and
   "Add schedules to your phone calendar"). Published by build.sh as /sports/prefs.js; hubbar.html loads it on every page.
   - Text size: Normal / Larger / Largest, saved per phone (localStorage jsh-text). hubbar.html sets the class before the
     page paints (html.jsh-t1 / jsh-t2) and holds the CSS; this file adds the chooser to the Info panel (#asof).
   - Calendar: the team pages that have a feed (cal/make_cal.pl: BYU football, Weber State, the Eagles, the Jazz and
     BYU basketball) get an "Add to calendar" button beside the Schedule heading, with the same subscribe links as the
     home page panel. */
(function () {
  var D = document, H = D.documentElement;
  var SIZES = [['0', 'Normal'], ['1', 'Larger'], ['2', 'Largest']];
  function cur() { try { var v = localStorage.getItem('jsh-text'); return v === '1' || v === '2' ? v : '0'; } catch (e) { return '0'; } }
  function apply(v) { H.classList.toggle('jsh-t1', v === '1'); H.classList.toggle('jsh-t2', v === '2'); try { localStorage.setItem('jsh-text', v); } catch (e) {} try { window.dispatchEvent(new Event('resize')); } catch (e) {} }
  function chooser() { var v = cur(); return '<span class="jts" role="group" aria-label="Text size"><span class="jts-l">Text size</span>' + SIZES.map(function (s) { return '<button type="button" data-jts="' + s[0] + '" aria-pressed="' + (s[0] === v) + '"' + (s[0] === '0' ? '' : ' class="jts-' + s[0] + '"') + '>' + s[1] + '</button>'; }).join('') + '</span>'; }
  function addChooser() { var a = D.getElementById('asof'); if (!a || a.querySelector(':scope > .jts')) return; var w = D.createElement('span'); w.innerHTML = chooser(); a.appendChild(w.firstChild); }
  D.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-jts]'); if (!b) return; var v = b.dataset.jts; apply(v);
    D.querySelectorAll('[data-jts]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.jts === v)); }); });

  /* ---------- calendar button on team pages ---------- */
  var HUB = (/^\/(cfb|nfl|nba|cbb)(\/|$)/.exec(location.pathname) || [])[1] || '';
  var FEEDS = { cfb: { 'BYU': ['BYU football', 'byu.ics'], 'WEBER STATE': ['Weber State', 'weber-state.ics'] }, nfl: { 'PHI': ['Eagles', 'philadelphia-eagles.ics'] },
    nba: { 'UTAH': ['Jazz', 'utah-jazz.ics'] }, cbb: { '252': ['BYU basketball', 'byu-basketball.ics'] } }[HUB] || null;
  var BASE = 'djgolding.com/sports/cal/';
  function feedHere() { if (!FEEDS) return null; var m = /^#\/team\/([^#?]+)/.exec(location.hash || ''); if (!m) return null; var id = ''; try { id = decodeURIComponent(m[1]); } catch (e) { id = m[1]; } return FEEDS[id.toUpperCase()] || null; }
  function addCal() { var f = feedHere(); if (!f) return; var v = D.getElementById('view'); if (!v || v.querySelector('.jcal-btn')) return;
    var sec = Array.prototype.find.call(v.querySelectorAll('.sec'), function (s) { var h = s.querySelector('h2'); return h && /schedule\s*$/i.test(h.textContent.trim()); }); if (!sec) return;
    var https = 'https://' + BASE + f[1], web = 'webcal://' + BASE + f[1];
    var btn = D.createElement('button'); btn.type = 'button'; btn.className = 'jcal-btn'; btn.setAttribute('aria-expanded', 'false'); btn.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>Add to calendar';
    var pan = D.createElement('div'); pan.className = 'jcal-pan'; pan.hidden = true;
    pan.innerHTML = '<p>Subscribe once and every ' + f[0] + ' game shows up in your phone’s calendar with the time and TV channel. Time changes and final scores update by themselves (Google can take up to a day).</p>'
      + '<div class="jcal-row"><a href="' + web + '">iPhone / Outlook</a><a href="https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(web) + '" target="_blank" rel="noopener">Google</a><button type="button" data-jcal-copy="' + https + '">Copy link</button></div>';
    sec.appendChild(btn); sec.after(pan);
    btn.addEventListener('click', function () { var open = pan.hidden; pan.hidden = !open; btn.setAttribute('aria-expanded', String(open)); });
    pan.addEventListener('click', function (e) { var c = e.target.closest('[data-jcal-copy]'); if (!c) return; var u = c.dataset.jcalCopy; var done = function () { var t = c.textContent; c.textContent = 'Copied'; setTimeout(function () { c.textContent = t; }, 1500); };
      if (navigator.clipboard) navigator.clipboard.writeText(u).then(done, function () { prompt('Copy this link:', u); }); else prompt('Copy this link:', u); }); }

  var q = 0; function tick() { q = 0; addChooser(); addCal(); }
  function soon() { if (!q) q = setTimeout(tick, 60); }
  function start() { tick(); var a = D.getElementById('asof'); if (a) new MutationObserver(soon).observe(a, { childList: true });
    var v = D.getElementById('view'); if (v) new MutationObserver(soon).observe(v, { childList: true }); addEventListener('hashchange', soon); }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
