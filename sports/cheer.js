/* Cheer (2026-12-12, Jamo: "Improve the Game day screen for BYU football and the Jazz. make it even doper and more fun"):
   the big board celebrates when your team does something, the way the stadium and arena screens do.
   - BYU Game Day (/cfb/#/gameday): TOUCHDOWN / FIELD GOAL / SAFETY or TWO POINTS when BYU scores, "RISE AND SHOUT" under it;
     COUGARS WIN at the final.
   - Jazz Game Night (/nba/#/gamenight): a Jazz run (8-0 or better, counted from the live score), the Jazz taking the lead,
     JAZZ WIN at the final, "TAKE NOTE" under it.
   Reads only the score the board already shows (its aria-label), so it never invents anything. Never fires on the first look at
   a game (only on a change seen while the page is open), never in a replay, about 3.5 seconds and gone; with reduced motion it
   just appears and disappears. A screen-reader line says the same thing once. */
(function () {
  'use strict';
  var W = window, D = document;
  var P = location.pathname;
  var CFB = /^\/cfb(\/|$)/.test(P), NBA = /^\/nba(\/|$)/.test(P);
  if (!CFB && !NBA) return;
  var RM = W.matchMedia ? W.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var US = CFB ? /(^|\s)BYU(\s|$)/i : /\b(Jazz|Utah)\b/i;
  var TAG = CFB ? 'RISE AND SHOUT' : 'TAKE NOTE';
  var WIN = CFB ? 'COUGARS WIN' : 'JAZZ WIN';
  var NAME = CFB ? 'BYU' : 'JAZZ';

  function isArm() {
    var h = location.hash || '';
    if (CFB) return /^#\/gameday\//.test(h) && !/\/replay$/.test(h);
    return /^#\/gamenight(\/|$)/.test(h);
  }

  var css = ''
    + '.jsh-cheer{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;pointer-events:none;'
    + 'background:var(--cheer,#0062b8);color:#fff;text-align:center;overflow:hidden;animation:jshCheer 3.6s ease forwards}'
    + '.jsh-cheer::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(115deg,rgba(255,255,255,.10) 0 14px,transparent 14px 34px)}'
    + '.jsh-cheer::after{content:"";position:absolute;inset:0;background-image:radial-gradient(circle,transparent 55%,rgba(0,0,0,.3) 62%);background-size:3px 3px}'
    + '.jsh-cheer b{position:relative;z-index:1;font:900 clamp(30px,8.5vw,78px)/.95 "Inter Tight",system-ui,sans-serif;letter-spacing:.04em;text-shadow:0 4px 18px rgba(0,0,0,.45)}'
    + '.jsh-cheer span{position:relative;z-index:1;font:800 clamp(12px,2.2vw,18px)/1 "Inter Tight",system-ui,sans-serif;letter-spacing:.28em;padding:6px 12px;border-radius:3px;background:rgba(0,0,0,.28)}'
    + '.jsh-cheer i{position:relative;z-index:1;font:800 clamp(12px,1.9vw,16px)/1 "Inter Tight",system-ui,sans-serif;font-style:normal;letter-spacing:.18em;opacity:.92}'
    + '@keyframes jshCheer{0%{opacity:0;transform:scale(1.08)}8%{opacity:1;transform:scale(1)}82%{opacity:1}100%{opacity:0}}'
    + '.jsh-cheer.go b{animation:jshCheerB .5s ease .12s both}'
    + '@keyframes jshCheerB{0%{transform:scale(.6);opacity:0}70%{transform:scale(1.08);opacity:1}100%{transform:scale(1)}}'
    + '@media (prefers-reduced-motion:reduce){.jsh-cheer{animation:jshCheerRM 3.6s steps(1,end) forwards}.jsh-cheer.go b{animation:none}}'
    + '@keyframes jshCheerRM{0%{opacity:1}100%{opacity:0}}'
    + '.jsh-cheer-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}';
  var st = D.createElement('style'); st.id = 'jsh-cheer-css'; st.textContent = css; D.head.appendChild(st);

  var sr = null;
  function say(t) {
    if (!sr) { sr = D.createElement('div'); sr.className = 'jsh-cheer-sr'; sr.setAttribute('role', 'status'); sr.setAttribute('aria-live', 'polite'); D.body.appendChild(sr); }
    sr.textContent = ''; setTimeout(function () { sr.textContent = t; }, 50);
  }

  /* the board's own screen: the stadium board (.les-screen), the arena board (.dc-scr), or the board itself */
  function screenOf(jt) { return jt.querySelector('.les-screen, .dc-scr') || jt; }

  function show(big, sub, note, color) {
    var jt = D.querySelector('.jt'); if (!jt) return;
    var scr = screenOf(jt);
    if (getComputedStyle(scr).position === 'static') scr.style.position = 'relative';
    var old = scr.querySelector('.jsh-cheer'); if (old) old.remove();
    var el = D.createElement('div');
    el.className = 'jsh-cheer go'; el.setAttribute('aria-hidden', 'true');
    if (color) el.style.setProperty('--cheer', color);
    el.innerHTML = (note ? '<i>' + note + '</i>' : '') + '<b>' + big + '</b>' + (sub ? '<span>' + sub + '</span>' : '');
    scr.appendChild(el);
    setTimeout(function () { if (el.isConnected) el.remove(); }, 3700);
    say((note ? note + '. ' : '') + big.charAt(0) + big.slice(1).toLowerCase() + (sub ? '. ' + sub.toLowerCase() : ''));
  }
  W.jshCheer = show; /* for checking by hand */

  /* "Scoreboard: Indiana 7, BYU 14, Q2 5:00" / "Scoreboard: Nuggets 88, Jazz 91, Q4 2:10" / "..., final" */
  function read(jt) {
    var m = /^Scoreboard: (.*?) (\d*), (.*?) (\d*)(?:, (.*))?$/.exec(jt.getAttribute('aria-label') || '');
    if (!m) return null;
    var a = m[1], h = m[3], usA = US.test(a), usH = US.test(h);
    if (usA === usH) return null; /* neither (or both) is our team */
    return { key: a + '|' + h, us: usA ? +m[2] : +m[4], them: usA ? +m[4] : +m[2], has: m[2] !== '' && m[4] !== '',
      live: jt.classList.contains('is-live'), fin: /final/i.test(m[5] || ''), side: usA ? 'a' : 'h' };
  }

  var S = {}; /* per game: last score seen, the run, what was already shown */
  function tick() {
    if (!isArm() || D.hidden) return;
    var jt = D.querySelector('.jt'); if (!jt) return;
    var r = read(jt); if (!r || !r.has) return;
    var color = getComputedStyle(jt).getPropertyValue(r.side === 'a' ? '--ca' : '--ch').trim() || (CFB ? '#0062b8' : '#4b2a7b');
    if (CFB) color = '#0062b8'; /* BYU royal, always */
    var g = S[r.key];
    if (!g) { S[r.key] = { us: r.us, them: r.them, live: r.live, run: 0, ran: 0, won: r.fin }; return; } /* first look: remember, no party */
    var du = r.us - g.us, dt = r.them - g.them;
    if (du < 0 || dt < 0) { g.us = r.us; g.them = r.them; return; } /* a score correction: just follow it */
    if (r.fin && !g.won) {
      g.won = true; g.us = r.us; g.them = r.them;
      if (r.us > r.them) show(WIN, TAG, 'FINAL ' + r.us + '-' + r.them, color);
      return;
    }
    if (!r.live) { g.us = r.us; g.them = r.them; return; }
    if (CFB && du > 0) {
      /* 6-8 touchdown (with or without the try), 3 field goal, 2 a safety or a two-point try, 1 the kick after (no party) */
      var big = du >= 6 && du <= 8 ? 'TOUCHDOWN' : du === 3 ? 'FIELD GOAL' : du === 2 ? 'TWO POINTS' : du > 1 ? 'SCORE' : '';
      if (big) show(big, TAG, NAME + ' ' + r.us + ' · ' + r.them, color);
    }
    if (NBA) {
      if (dt > 0) { g.run = 0; g.ran = 0; }
      if (du > 0) {
        var wasBehind = g.us <= g.them, nowAhead = r.us > r.them;
        if (dt === 0) g.run += du; else g.run = du;
        if (g.run >= 8 && g.run - g.ran >= 4 && dt === 0) { g.ran = g.run; show(g.run + '-0 RUN', TAG, NAME + ' ' + r.us + ' · ' + r.them, color); }
        else if (wasBehind && nowAhead && g.us + g.them > 0) show('JAZZ LEAD', TAG, NAME + ' ' + r.us + ' · ' + r.them, color);
      }
    }
    g.us = r.us; g.them = r.them; g.live = r.live;
  }
  setInterval(tick, 1500);
})();
