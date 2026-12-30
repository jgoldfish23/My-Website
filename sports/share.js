/* share:start - "Share cards" (2026-12-08, Jamo: "I want to add some fun powerful design enhancements and improvements tonight").
   Published by sports-hub/build.sh as /sports/share.js and loaded by the shared top bar (hubbar.html) on the four hubs.
   - Game pages get a Share button under the score (beside "Follow this game"); team pages get one in the corner of the
     team header. Tapping it draws a 1080 x 1350 picture in the two teams' colors - logos, names, records, the score or
     the kickoff time, the line and the hub's pick - and shows it with Share (the phone's share sheet), Save picture and
     Copy link.
   - Nothing is fetched or invented: every word and number on the card is read from the page you are looking at (the
     game header, the team header and its key numbers) and from JSH_GAME, the same game record the Follow bar uses.
   - A logo the browser will not let a picture use (another site's image without permission) is replaced by the team's
     letters, so the card always saves.
   Owns: .sh-btn, .sh-tb, .sh-ov (z 9000: above the top bar, under the stat popover and search). */
(function(){ if (window.__jshShare) return; window.__jshShare = true;
  var D = document, W = window, HUB = (/^\/(cfb|nfl|nba|cbb)(\/|$)/.exec(location.pathname) || [])[1]; if (!HUB) return;
  var LG = { cfb: 'College Football', nfl: 'NFL', nba: 'NBA', cbb: 'College Hoops' }[HUB];
  var ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
  var css = '.sh-btn{display:inline-flex;align-items:center;gap:6px;margin:10px 0 0 8px;min-height:36px;padding:6px 14px;border-radius:999px;cursor:pointer;font:700 13px/1 Inter,system-ui,sans-serif;color:var(--ink,#e8eef8);background:transparent;border:1px solid color-mix(in srgb,var(--accent,#5b8cff) 50%,var(--line,#2a3448));-webkit-tap-highlight-color:transparent}'
    + '.sh-btn:first-child{margin-left:0}'
    /* sh-room 12-10 (Jamo, Chrome: "the share is still over that BYU card ranking on the edge"): the hub's own room-above-the-numbers rule lost to
       Glance mode's .ranks margin, so the room is kept here for every hub and mode: wide screens push the numbers box down below the button */
    + '@media (min-width:721px){html #view > .thead:has(> .sh-tb) > .ranks{align-self:flex-end!important;margin-top:50px!important}}'
    + '.thead > .sh-tb{position:absolute!important;top:10px;right:10px;left:auto;bottom:auto;margin:0;z-index:3;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:44px;min-height:44px;padding:0 12px;border-radius:999px;cursor:pointer;font:700 13px/1 Inter,system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.32);border:1px solid rgba(255,255,255,.28);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);-webkit-tap-highlight-color:transparent}'
    + '.sh-tb:hover,.sh-btn:hover{border-color:var(--accent,#5b8cff)}'
    + '@media (max-width:520px){.sh-tb span{display:none}.sh-tb{padding:0}}'
    + '.sh-ov{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(4,7,12,.78);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);opacity:0;transition:opacity .18s}'
    + '.sh-ov.in{opacity:1}'
    + '.sh-box{display:flex;flex-direction:column;align-items:center;gap:14px;max-width:min(92vw,440px);max-height:100%;transform:translateY(10px) scale(.98);transition:transform .22s cubic-bezier(.2,.8,.2,1)}'
    + '.sh-ov.in .sh-box{transform:none}'
    + '.sh-box img{display:block;max-width:100%;max-height:calc(100vh - 170px);max-height:calc(100dvh - 170px);border-radius:22px;box-shadow:0 30px 80px -20px rgba(0,0,0,.8),0 0 0 1px rgba(255,255,255,.12)}'
    + '.sh-act{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}'
    + '.sh-act button,.sh-act a{display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:0 18px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:#fff;font:700 14px/1 Inter,system-ui,sans-serif;cursor:pointer;text-decoration:none}'
    + '.sh-act .go{background:#fff;color:#0a0e16;border-color:#fff}'
    + '.sh-act button:focus-visible,.sh-act a:focus-visible,.sh-btn:focus-visible,.sh-tb:focus-visible{outline:2px solid #fff;outline-offset:2px}'
    + '.sh-msg{min-height:18px;font:600 13px/1.3 Inter,system-ui,sans-serif;color:#c9d3e6;text-align:center}'
    + '@media (prefers-reduced-motion:reduce){.sh-ov,.sh-box{transition:none}}';
  var view = null;
  function txt(e){ return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function gameId(){ var m = /^#\/game\/([^\/?#]+)/.exec(location.hash); return m ? decodeURIComponent(m[1]) : null; }

  /* ---------- buttons ---------- */
  function place(){ view = D.getElementById('view'); if (!view) return;
    var mid = /^#\/game\//.test(location.hash) ? view.querySelector(':scope > .ghead .mid, .ghead .mid') : null;
    if (mid && !mid.querySelector('.sh-btn')) { var b = D.createElement('button'); b.type = 'button'; b.className = 'sh-btn'; b.dataset.sh = 'game'; b.innerHTML = ICON + 'Share'; (window.jshAct ? jshAct(mid) : mid).appendChild(b); }
    var th = /^#\/team\//.test(location.hash) ? view.querySelector(':scope > .thead') : null;
    if (th && !th.querySelector('.sh-tb')) { var t = D.createElement('button'); t.type = 'button'; t.className = 'sh-tb'; t.dataset.sh = 'team'; t.setAttribute('aria-label', 'Share this team as a picture'); t.innerHTML = ICON + '<span>Share</span>'; if (getComputedStyle(th).position === 'static') th.style.position = 'relative'; th.appendChild(t); } }

  /* ---------- colors ---------- */
  function rgb(s){ s = (s || '').trim(); var m = /^#([0-9a-f]{3})$/i.exec(s); if (m) s = '#' + m[1].replace(/./g, '$&$&'); m = /^#([0-9a-f]{6})/i.exec(s); if (m) { var n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(s); return m ? [+m[1], +m[2], +m[3]] : null; }
  function lum(c){ var f = function(v){ v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); }
  function mix(a, b, t){ return a.map(function(v, i){ return Math.round(v + (b[i] - v) * t); }); }
  function glow(c){ c = c || [60, 100, 200]; if (Math.max(c[0], c[1], c[2]) < 40) c = [96, 108, 128]; var k = 0; while (lum(c) < 0.07 && k++ < 20) c = mix(c, [255, 255, 255], 0.08); k = 0; while (lum(c) > 0.42 && k++ < 20) c = mix(c, [0, 0, 0], 0.08); return c; }
  function rgba(c, a){ return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  /* ---------- pictures ---------- */
  function loadOne(src){ return new Promise(function(res){ if (!src) return res(null); var im = new Image(), ext = false; try { ext = !/^data:/.test(src) && new URL(src, location.href).origin !== location.origin; } catch (e) {}
    if (ext) im.crossOrigin = 'anonymous'; im.onload = function(){ /* a picture the canvas may not read back would spoil the whole card: test it alone first */
      try { var c = D.createElement('canvas'); c.width = c.height = 4; var x = c.getContext('2d'); x.drawImage(im, 0, 0, 4, 4); x.getImageData(0, 0, 1, 1); res(im.naturalWidth ? im : null); } catch (e) { res(null); } };
    im.onerror = function(){ res(null); }; im.src = src; }); }
  function bigger(src){ if (!src || /^data:/.test(src)) return [src]; var out = [];
    if (/espncdn\.com\/combiner/.test(src)) out.push(src.replace(/([?&])w=\d+/, '$1w=400').replace(/([?&])h=\d+/, '$1h=400'));
    else if (/\/img\/logos\/[^\/]+\.png$/.test(src) && !/-lg\.png$/.test(src)) out.push(src.replace(/\.png$/, '-lg.png'));
    out.push(src); return out; }
  function logo(src){ var list = bigger(src), i = 0; return (function next(){ if (i >= list.length) return Promise.resolve(null); return loadOne(list[i++]).then(function(im){ return im || next(); }); })(); }

  /* ---------- what the page says ---------- */
  function sideOf(el){ if (!el) return { name: '', rank: '', rec: '', img: '' }; var a = el.querySelector('.nm a') || el.querySelector('.nm'), rk = el.querySelector('.nm .rk, .nm .apr'), name = '';
    if (a) { var c = a.cloneNode(true); c.querySelectorAll('.rk, .apr, .dim').forEach(function(x){ x.remove(); }); name = txt(c); }
    var rec = txt(el.querySelector('.rec')).split('·').map(function(s){ return s.trim(); }).filter(function(s){ return s && !/^rating/i.test(s); }).slice(0, 2).join('  ·  ');
    var im = el.querySelector('.mono img'); return { name: name, rank: txt(rk).replace(/[^\d]/g, ''), rec: rec, img: im ? (im.currentSrc || im.src) : '' }; }
  function phi(z){ var t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
  function dayOf(d){ var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(d || ''); if (!m) return ''; var dt = new Date(+m[1], +m[2] - 1, +m[3]); return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dt.getDay()] + ', ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][dt.getMonth()] + ' ' + dt.getDate(); }
  function gameData(){ var gh = view.querySelector('.ghead'); if (!gh) return null; var info = null; try { info = typeof W.JSH_GAME === 'function' ? W.JSH_GAME(gameId()) : null; } catch (e) {}
    var sides = gh.querySelectorAll('.side'), A = sideOf(sides[0]), H = sideOf(gh.querySelector('.side.home') || sides[1]); if (!A.name || !H.name) return null;
    var nums = [].map.call(gh.querySelectorAll('.mid .sc .sc-num'), function(e){ return txt(e); });
    var as = info && info.as != null ? info.as : (nums.length === 2 ? nums[0] : null), hs = info && info.hs != null ? info.hs : (nums.length === 2 ? nums[1] : null);
    var lines = [].map.call(gh.querySelectorAll('.mid .when, .mid > .dim'), function(e){ return txt(e); }).filter(Boolean);
    var done = info ? !!info.done : /^final/i.test(lines[0] || ''), live = !!(info && info.live), sc = nums.length ? '' : txt(gh.querySelector('.mid .sc'));
    var d = { kind: 'game', A: A, H: H, ac: rgb(info && info.ac), hc: rgb(info && info.hc), as: as, hs: hs, done: done, live: live, aAb: (info && info.a) || A.name, hAb: (info && info.h) || H.name, lines: [] };
    if (done) { d.tag = 'Final'; d.lines = lines.slice(0, 2); }
    else if (live) { d.tag = 'Live'; d.lines = [[(info && info.det) || '', 'in progress'].filter(Boolean).join('  ·  ')].concat(lines.filter(function(s){ return !/\d+:\d\d|quarter|half|^q\d|^\d(st|nd|rd|th)\b/i.test(s); }).slice(0, 1)); }
    else { d.tag = 'Up next'; var day = info && info.d ? dayOf(info.d) : '', head = [], rest = [];
      lines.forEach(function(s){ if (s.length <= 22 && !/stadium|arena|center|field|dome|coliseum|garden/i.test(s) && head.length < 2) head.push(s); else rest.push(s); });
      if (day && !lines.some(function(s){ return /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d/i.test(s); })) head.unshift(day);
      if (sc && !/^\d+\s*[–-]\s*\d+$/.test(sc)) head.splice(day && head[0] === day ? 1 : (/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(head[0] || '') ? 1 : 0), 0, sc);
      d.lines = [head.join('  ·  ')].concat(rest.slice(0, 1)).filter(Boolean); }
    if (info && !live) { var bits = [];
      if (info.ln != null && !isNaN(info.ln)) bits.push('Line: ' + (info.ln === 0 ? 'pick ’em' : (info.ln > 0 ? d.hAb : d.aAb) + ' -' + Math.abs(info.ln)));
      if (!done && info.mu != null && info.sd) { var p = phi(info.mu / info.sd), home = p >= 0.5; bits.push('Hub pick: ' + (home ? d.hAb : d.aAb) + ' ' + Math.round((home ? p : 1 - p) * 100) + '%'); }
      if (bits.length) d.lines.push(bits.join('   ·   ')); }
    d.title = done || live ? A.name + ' ' + as + ', ' + H.name + ' ' + hs + (done ? ' (final)' : ' (live)') : A.name + ' at ' + H.name + (d.lines[0] ? ' · ' + d.lines[0].replace(/\s+·\s+/g, ' · ') : '');
    return d; }
  function teamData(){ var th = view.querySelector(':scope > .thead'); if (!th) return null; var name = txt(th.querySelector('h1')); if (!name) return null;
    var cs = getComputedStyle(th), col = rgb(cs.getPropertyValue('--team')) || rgb(cs.getPropertyValue('--jt-g')) || (th.querySelector('.bar') ? rgb(getComputedStyle(th.querySelector('.bar')).backgroundColor) : null);
    var im = th.querySelector('.mono img'), chips = [].map.call(th.querySelectorAll('.ranks .rb'), function(r){ return [txt(r.querySelector('.v')), txt(r.querySelector('.k'))]; }).filter(function(x){ return x[0] && x[1]; }).slice(0, 4);
    var nums = [].map.call(view.querySelectorAll('.byu-p, .nd-p'), function(p){ return [txt(p.querySelector('span')), txt(p.querySelector('b')), txt(p.querySelector('small'))]; });
    [].forEach.call(view.querySelectorAll('.fold-keep .tile, .grid > .tile'), function(t){ if (nums.length >= 4) return; var l = txt(t.querySelector('.lbl')), v = txt(t.querySelector('.val')); if (!l || !v || v === '…' || nums.some(function(n){ return n[0].toLowerCase() === l.toLowerCase(); })) return; nums.push([l, v, txt(t.querySelector('.sub')).split('·')[0].replace(/\s*[›»]\s*$/,'').trim()]); });
    return { kind: 'team', name: name, eyebrow: txt(th.querySelector('.eyebrow')).split('·')[0].trim(), col: col, img: im ? (im.currentSrc || im.src) : '', chips: chips, nums: nums.slice(0, 4), title: name + (nums[0] ? ' · ' + nums[0][1] : '') }; }

  /* ---------- drawing ---------- */
  var CW = 1080, CH = 1350, DISP = '"Inter Tight", Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', BODY = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  function rr(x, X, Y, w, h, r){ x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
  function fit(x, s, weight, size, max, fam){ do { x.font = weight + ' ' + size + 'px ' + (fam || DISP); if (x.measureText(s).width <= max) break; size -= 2; } while (size > 18); return size; }
  function clip(x, s, max){ if (x.measureText(s).width <= max) return s; while (s.length > 4 && x.measureText(s + '…').width > max) s = s.slice(0, -1); return s.replace(/[\s·,]+$/, '') + '…'; }
  function spaced(x, s, X, Y, gap){ var cx = X; for (var i = 0; i < s.length; i++) { x.fillText(s[i], cx, Y); cx += x.measureText(s[i]).width + gap; } return cx; }
  function stage(x, c1, c2){ x.fillStyle = '#070a10'; x.fillRect(0, 0, CW, CH);
    var g = x.createRadialGradient(0, 0, 0, 0, 0, 1150); g.addColorStop(0, rgba(c1, .92)); g.addColorStop(.55, rgba(c1, .28)); g.addColorStop(1, rgba(c1, 0)); x.fillStyle = g; x.fillRect(0, 0, CW, CH);
    g = x.createRadialGradient(CW, CH, 0, CW, CH, 1150); g.addColorStop(0, rgba(c2, .92)); g.addColorStop(.55, rgba(c2, .28)); g.addColorStop(1, rgba(c2, 0)); x.fillStyle = g; x.fillRect(0, 0, CW, CH);
    g = x.createLinearGradient(0, 0, CW, CH); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(.35, 'rgba(255,255,255,0)'); g.addColorStop(.7, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(0,0,0,.05)'); x.fillStyle = g; x.fillRect(0, 0, CW, CH);
    rr(x, 26, 26, CW - 52, CH - 52, 46); x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,.16)'; x.stroke(); }
  function pill(x, s, X, Y, right, hot){ x.font = '800 28px ' + BODY; var w = 0, i; for (i = 0; i < s.length; i++) w += x.measureText(s[i]).width + 3; w += 52 + (hot ? 26 : 0); var L = right ? X - w : X;
    rr(x, L, Y, w, 58, 29); x.fillStyle = hot ? 'rgba(229,57,53,.92)' : 'rgba(255,255,255,.12)'; x.fill(); if (!hot) { x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.22)'; x.stroke(); }
    x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'; var tx = L + 26; if (hot) { x.beginPath(); x.arc(tx + 7, Y + 29, 7, 0, 6.3); x.fill(); tx += 26; } spaced(x, s, tx, Y + 30, 3); }
  function disc(x, im, cx, cy, r, letters){ x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fillStyle = 'rgba(255,255,255,.10)'; x.fill(); x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,.24)'; x.stroke();
    if (im) { var m = r * 1.36, k = Math.min(m / im.naturalWidth, m / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; x.imageSmoothingQuality = 'high'; x.drawImage(im, cx - w / 2, cy - h / 2, w, h); }
    else { var s = (letters || '').replace(/[^A-Za-z0-9 ]/g, '').split(' ').map(function(p){ return p[0]; }).join('').slice(0, 3).toUpperCase() || '?'; if ((letters || '').length <= 4) s = letters.toUpperCase(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; fit(x, s, '800', r * .8, r * 1.5); x.fillText(s, cx, cy + 4); } }
  function foot(x){ x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = 'rgba(255,255,255,.92)'; x.font = '800 26px ' + BODY; spaced(x, 'JAMO SPORTS HUB', 72, CH - 70, 4);
    x.textAlign = 'right'; x.fillStyle = 'rgba(255,255,255,.66)'; x.font = '600 26px ' + BODY; x.fillText('djgolding.com/sports', CW - 72, CH - 70); }
  /* 12-10 (Jamo: "Let's enhance the Christmas design and theme"): in the Christmas theme the card gets a candy-cane stripe
     across the top, light snow in the margins and a gold "Merry Christmas" in the footer. Nothing is drawn over the numbers. */
  function xmasTouch(x){ if (!D.documentElement.classList.contains('jsh-xmas')) return; var i;
    x.save(); x.beginPath(); x.rect(0, 0, CW, 14); x.clip(); x.fillStyle = '#f4ead2'; x.fillRect(0, 0, CW, 14);
    for (i = -40; i < CW + 40; i += 44) { x.fillStyle = Math.round((i + 40) / 44) % 2 ? '#0b8a4e' : '#c8102e'; x.beginPath(); x.moveTo(i, 14); x.lineTo(i + 14, 0); x.lineTo(i + 30, 0); x.lineTo(i + 16, 14); x.closePath(); x.fill(); }
    x.restore();
    var r = function(n){ var v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
    for (i = 0; i < 70; i++) { var px = r(i + 1) * CW, py, band = r(i + 101);
      if (band < 0.45) py = 20 + r(i + 201) * 46; else if (band < 0.7) py = CH - 44 + r(i + 301) * 36; else { py = 70 + r(i + 401) * (CH - 140); px = r(i + 501) < 0.5 ? 8 + r(i + 601) * 44 : CW - 52 + r(i + 601) * 44; }
      x.fillStyle = 'rgba(255,255,255,' + (0.22 + r(i + 701) * 0.4).toFixed(2) + ')'; x.beginPath(); x.arc(px, py, 1.5 + r(i + 801) * 3.2, 0, 6.2832); x.fill(); }
    x.textBaseline = 'alphabetic'; x.textAlign = 'center'; x.fillStyle = '#f5d36b'; x.font = '800 21px ' + BODY;
    var t = 'MERRY CHRISTMAS', w = 0; for (i = 0; i < t.length; i++) w += x.measureText(t[i]).width + 3; x.textAlign = 'left'; spaced(x, t, 572 - w / 2, CH - 72, 3); }
  function drawGame(x, d, la, lh){ var c1 = glow(d.ac), c2 = glow(d.hc); stage(x, c1, c2);
    pill(x, LG.toUpperCase(), 72, 76, false, false); pill(x, d.tag.toUpperCase(), CW - 72, 76, true, d.live);
    var score = d.as != null && d.hs != null && (d.done || d.live), aw = score && +d.as > +d.hs, hw = score && +d.hs > +d.as;
    function row(S, im, y, pts, win, ab){ disc(x, im, 190, y, 112, ab); var max = score ? 430 : 690, X = 336; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
      if (S.rank) { x.font = '800 40px ' + DISP; x.fillStyle = 'rgba(255,214,102,.95)'; x.fillText(S.rank, X, y - 44); }
      x.fillStyle = score && !win && d.done ? 'rgba(255,255,255,.74)' : '#fff'; var sz = fit(x, S.name, '800', 76, max); x.fillText(S.name, X, y + (S.rank ? 30 : 14) + (76 - sz) * .2);
      if (S.rec) { x.font = '500 34px ' + BODY; x.fillStyle = 'rgba(255,255,255,.72)'; x.fillText(clip(x, S.rec, max), X, y + (S.rank ? 82 : 66)); }
      if (score) { x.textAlign = 'right'; x.fillStyle = win || !d.done ? '#fff' : 'rgba(255,255,255,.5)'; fit(x, String(pts), '800', 168, 250); x.fillText(String(pts), CW - 76, y + 58); } }
    row(d.A, la, 400, d.as, aw, d.aAb); row(d.H, lh, 720, d.hs, hw, d.hAb);
    x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 2; x.beginPath(); x.moveTo(336, 560); x.lineTo(CW - 76, 560); x.stroke();
    x.font = '800 26px ' + BODY; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#070a10'; rr(x, 148, 536, 84, 48, 24); x.fillStyle = 'rgba(255,255,255,.14)'; x.fill(); x.fillStyle = 'rgba(255,255,255,.85)'; x.fillText('AT', 190, 561);
    var L = d.lines.filter(Boolean).slice(0, 3); if (L.length) { var ph = 78 + L.length * 62, py = 902 + (3 - L.length) * 20; rr(x, 60, py, CW - 120, ph, 38); x.fillStyle = 'rgba(8,12,20,.42)'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.16)'; x.stroke();
      x.textAlign = 'center'; x.textBaseline = 'alphabetic'; L.forEach(function(s, i){ if (i === 0) { x.fillStyle = '#fff'; fit(x, s, '800', 46, CW - 200); } else { x.fillStyle = 'rgba(255,255,255,.8)'; fit(x, s, '600', 36, CW - 200, BODY); } x.fillText(s, CW / 2, py + 82 + i * 62); }); }
    foot(x); }
  function drawTeam(x, d, im){ var c1 = glow(d.col), c2 = mix(c1, [0, 0, 0], 0.45); stage(x, c1, c2);
    pill(x, LG.toUpperCase(), 72, 76, false, false); disc(x, im, CW / 2, 330, 168, d.name);
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'; if (d.eyebrow) { x.font = '800 30px ' + BODY; x.fillStyle = 'rgba(255,255,255,.78)'; var e = d.eyebrow.toUpperCase(), w = 0; for (var i = 0; i < e.length; i++) w += x.measureText(e[i]).width + 5; x.textAlign = 'left'; spaced(x, e, (CW - w) / 2, 592, 5); x.textAlign = 'center'; }
    x.fillStyle = '#fff'; fit(x, d.name, '800', 104, CW - 150); x.fillText(d.name, CW / 2, 694);
    if (d.chips.length) { var cw = Math.min(220, (CW - 144 - (d.chips.length - 1) * 16) / d.chips.length), X0 = (CW - (cw * d.chips.length + 16 * (d.chips.length - 1))) / 2;
      d.chips.forEach(function(c, i){ var X = X0 + i * (cw + 16); rr(x, X, 742, cw, 118, 26); x.fillStyle = 'rgba(8,12,20,.42)'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.16)'; x.stroke();
        x.fillStyle = '#fff'; fit(x, c[0], '800', 52, cw - 28); x.fillText(c[0], X + cw / 2, 800); x.fillStyle = 'rgba(255,255,255,.7)'; fit(x, c[1].toUpperCase(), '700', 22, cw - 20, BODY); x.fillText(c[1].toUpperCase(), X + cw / 2, 838); }); }
    var top = d.chips.length ? 892 : 770, ph = d.chips.length ? 150 : 200; d.nums.forEach(function(n, i){ var X = 72 + (i % 2) * 476, Y = top + Math.floor(i / 2) * (ph + 16), w = 460; rr(x, X, Y, w, ph, 30); x.fillStyle = 'rgba(255,255,255,.09)'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.16)'; x.stroke();
      x.textAlign = 'left'; x.fillStyle = 'rgba(255,255,255,.72)'; x.font = '800 22px ' + BODY; spaced(x, clip(x, n[0].toUpperCase(), w - 110), X + 28, Y + 44, 3);
      x.fillStyle = '#fff'; fit(x, n[1], '800', 62, w - 56); x.fillText(n[1], X + 28, Y + (ph > 160 ? 122 : 104)); if (n[2]) { x.fillStyle = 'rgba(255,255,255,.7)'; x.font = '500 24px ' + BODY; x.fillText(clip(x, n[2], w - 56), X + 28, Y + ph - 16); } });
    foot(x); }
  function render(d){ var fonts = D.fonts && D.fonts.load ? Promise.all([D.fonts.load('800 76px "Inter Tight"'), D.fonts.load('800 28px Inter'), D.fonts.load('500 34px Inter')]).catch(function(){}) : Promise.resolve();
    var pics = d.kind === 'game' ? [logo(d.A.img), logo(d.H.img)] : [logo(d.img)];
    return Promise.all([fonts].concat(pics)).then(function(r){ var c = D.createElement('canvas'); c.width = CW; c.height = CH; var x = c.getContext('2d'); if (d.kind === 'game') drawGame(x, d, r[1], r[2]); else drawTeam(x, d, r[1]); xmasTouch(x);
      return new Promise(function(res, rej){ try { c.toBlob(function(b){ b ? res(b) : rej(new Error('no picture')); }, 'image/png'); } catch (e) { rej(e); } }); }); }

  /* ---------- the sheet ---------- */
  var ov = null, back = null, url = '';
  function close(){ if (!ov) return; var o = ov; ov = null; o.classList.remove('in'); setTimeout(function(){ o.remove(); if (url) { URL.revokeObjectURL(url); url = ''; } }, 200); D.removeEventListener('keydown', onKey, true); if (back && back.isConnected) back.focus(); }
  function onKey(e){ if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab' && ov) { var f = ov.querySelectorAll('button, a[href]'); if (!f.length) return; var a = f[0], z = f[f.length - 1]; if (e.shiftKey && D.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a.focus(); } } }
  function open(kind, from){ if (ov) return; var d = kind === 'game' ? gameData() : teamData(); if (!d) return; back = from;
    ov = D.createElement('div'); ov.className = 'sh-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Share picture');
    ov.innerHTML = '<div class="sh-box"><div class="sh-msg" role="status">Drawing the card…</div><div class="sh-act"><button type="button" data-a="x">Close</button></div></div>';
    D.body.appendChild(ov); requestAnimationFrame(function(){ if (ov) ov.classList.add('in'); }); D.addEventListener('keydown', onKey, true); ov.querySelector('button').focus();
    ov.addEventListener('click', function(e){ if (e.target === ov || (e.target.closest && e.target.closest('[data-a="x"]'))) close(); });
    var mine = ov; render(d).then(function(blob){ if (ov !== mine) return; url = URL.createObjectURL(blob); var name = (d.title || 'card').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) + '.png', file = null;
      try { file = new File([blob], name, { type: 'image/png' }); } catch (e) {}
      var can = false; try { can = !!(file && navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) {}
      var box = ov.querySelector('.sh-box'); box.innerHTML = '<img alt="' + d.title.replace(/[<>&"]/g, '') + '" src="' + url + '"><div class="sh-act">' + (can ? '<button type="button" class="go" data-a="s">' + ICON + 'Share</button>' : '')
        + '<a class="' + (can ? '' : 'go') + '" href="' + url + '" download="' + name + '">Save picture</a><button type="button" data-a="c">Copy link</button><button type="button" data-a="x">Close</button></div><div class="sh-msg" role="status"></div>';
      var msg = box.querySelector('.sh-msg'); (box.querySelector('.go') || box.querySelector('button')).focus();
      box.addEventListener('click', function(e){ var b = e.target.closest && e.target.closest('[data-a]'); if (!b) return;
        if (b.dataset.a === 's') { navigator.share({ files: [file], title: d.title, text: d.title }).catch(function(){}); }
        else if (b.dataset.a === 'c') { var link = location.href; (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(link) : Promise.reject()).then(function(){ msg.textContent = 'Link copied.'; }, function(){ msg.textContent = link; }); } });
    }).catch(function(){ if (ov !== mine) return; var m = ov.querySelector('.sh-msg'); if (m) m.textContent = 'Could not draw the card on this browser.'; }); }
  D.addEventListener('click', function(e){ var b = e.target.closest && e.target.closest('.sh-btn, .sh-tb'); if (!b) return; e.preventDefault(); e.stopPropagation(); open(b.dataset.sh, b); }, true);

  function start(){ view = D.getElementById('view'); if (!view) return; var s = D.createElement('style'); s.id = 'jsh-share'; s.textContent = css; D.head.appendChild(s);
    new MutationObserver(place).observe(view, { childList: true, subtree: true }); addEventListener('hashchange', function(){ close(); setTimeout(place, 0); }); if (window.jshDrawn) jshDrawn.on(place); place(); }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
/* share:end */
