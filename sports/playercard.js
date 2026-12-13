/* Player cards (polish/playercard.js, 2026-12-12, Jamo: "Build all four" design directions; no. 2 = player cards).
   A collectible-style card for any NBA or NFL player: photo, team colors, number, this season's key numbers, the
   player's best league rank when it is top 20, and the bio line. "Share card" draws the same card as a picture
   (1080 x 1512) for the phone's share sheet, or saves it.
   Data: /sports/cards.json, written by sports-hub/cards/build_cards.pl from the hubs' own roster and stat files and
   fetched the first time a card is asked for. Nothing on a card is typed by hand or invented.
   Where it opens from:
     - NBA and NFL player pages: a "Player card" button under the player's name;
     - anything with data-pc-href="/nba/#/player/TEAM/Name" (Mystery Player's result, Catch me up's player rows);
     - window.JSHCard.open('nba', 'Lauri Markkanen', 'UTAH').
   A photo the browser will not let a picture use is left off the shared picture (the team logo stands in). */
(function(){
  var D = document, W = window; if (W.JSHCard) return;
  var esc = function(x){ return String(x == null ? '' : x).replace(/[&<>"]/g, function(c){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); };
  var key = function(s){ var t = String(s || ''); try { t = t.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (x) {} return t.toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var LG = {nba: 'NBA', nfl: 'NFL'};
  var DATA = null, WAIT = null;
  function load(){ if (DATA) return Promise.resolve(DATA); if (WAIT) return WAIT;
    WAIT = fetch('/sports/cards.json').then(function(r){ return r.ok ? r.json() : null; }).then(function(j){ if (!j || !j.p) { WAIT = null; return null; }
      var ix = {}; j.p.forEach(function(p){ var k = p.l + '|' + key(p.n); (ix[k] = ix[k] || []).push(p); }); j.ix = ix; DATA = j; return j; }).catch(function(){ WAIT = null; return null; });
    return WAIT; }
  function find(j, lg, name, team){ var list = (j.ix[lg + '|' + key(name)] || []); if (!list.length) return null; var t = String(team || '').toUpperCase(); return list.filter(function(p){ return p.t === t; })[0] || (list.length === 1 || !t ? list[0] : null); }
  function parse(href){ var m = /\/(nba|nfl)\/#\/player\/([^\/]+)\/([^\/?#]+)/.exec(String(href || '')); if (!m) return null; try { return {lg: m[1], team: decodeURIComponent(m[2]), name: decodeURIComponent(m[3])}; } catch (x) { return null; } }

  /* colors: a frame color that carries white type, and a second tone for the edge */
  function rgb(c){ var m = /^#?([0-9a-f]{6})$/i.exec(String(c || '')); if (!m) return null; var n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function hex(v){ return '#' + v.map(function(x){ return ('0' + Math.max(0, Math.min(255, Math.round(x))).toString(16)).slice(-2); }).join(''); }
  function lum(v){ return (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) / 255; }
  function mix(a, b, k){ return a.map(function(x, i){ return x + (b[i] - x) * k; }); }
  function tones(p, j){ var t = (j.t[p.l] || {})[p.t] || [], a = rgb(t[2]) || [51, 65, 85], b = rgb(t[3]) || [148, 163, 184];
    if (lum(a) > 0.62 && lum(b) < 0.5) { var s = a; a = b; b = s; }                 /* a pale primary gives way to the second color */
    while (lum(a) > 0.42) a = mix(a, [0, 0, 0], 0.18);
    if (lum(a) < 0.07) a = mix(a, [70, 86, 120], 0.45);                             /* black and near-black teams get a steel tone so the card is not a void */
    var edge = lum(b) < 0.12 ? mix(a, [255, 255, 255], 0.45) : b;
    return {c1: hex(a), c2: hex(edge), deep: hex(mix(a, [8, 11, 20], 0.72)), team: t}; }
  function bio(p){ var out = []; if (p.ht) out.push(p.ht); if (p.wt) out.push(p.wt + ' lb'); if (p.age) out.push('Age ' + p.age); if (p.exp != null) out.push(p.exp === 0 ? 'Rookie' : p.exp + (p.exp === 1 ? ' season' : ' seasons')); if (p.col) out.push(p.col); return out; }
  function names(p){ var parts = String(p.n).split(' '); if (parts.length < 2) return ['', p.n]; var last = parts.slice(1).join(' '); return [parts[0], last]; }
  function logo(p, big){ return '/' + p.l + '/img/logos/' + p.t + '-dark' + (big ? '-lg' : '') + '.png'; }

  var CSS = '.pc-back{position:fixed;inset:0;z-index:2147483200;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px 16px calc(16px + env(safe-area-inset-bottom,0px));background:rgba(3,6,14,.78);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);opacity:0;transition:opacity .2s ease;overflow:auto}'
    + '.pc-back.on{opacity:1}'
    + '.pc-stage{perspective:1100px;width:min(350px,90vw,calc((100vh - 150px) * .714));flex:none}'
    + '.pc{position:relative;aspect-ratio:5/7;border-radius:22px;padding:7px;background:linear-gradient(150deg,var(--c2) 0%,var(--c1) 38%,var(--c1) 62%,var(--c2) 100%);box-shadow:0 30px 70px -20px rgba(0,0,0,.85),0 0 0 1px rgba(255,255,255,.14) inset;transform:rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg)) scale(.94);opacity:.4;transition:transform .35s cubic-bezier(.2,.8,.2,1),opacity .3s ease;color:#fff;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;user-select:none;-webkit-user-select:none;touch-action:none}'
    + '.pc-back.on .pc{transform:rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));opacity:1}.pc.tilt{transition:none}'
    + '.pc-in{position:relative;height:100%;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;background:radial-gradient(120% 70% at 50% 18%,var(--c1) 0%,var(--deep) 62%,#080b14 100%)}'
    + '.pc-hd{display:flex;align-items:center;gap:8px;padding:10px 12px 0;font-size:11.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}'
    + '.pc-hd img{width:30px;height:30px;object-fit:contain;filter:drop-shadow(0 2px 6px rgba(0,0,0,.5))}.pc-hd .no{margin-left:auto;font-family:"Inter Tight",Inter,sans-serif;font-size:22px;letter-spacing:-.02em;line-height:1}'
    + '.pc-ph{position:relative;flex:1 1 0;min-height:34%;display:flex;align-items:flex-end;justify-content:center;margin-top:2px}'
    + '.pc-ph .bg{position:absolute;right:-6%;top:-4%;font-family:"Inter Tight",Inter,sans-serif;font-size:150px;font-weight:800;line-height:1;letter-spacing:-.06em;color:rgba(255,255,255,.09);pointer-events:none}'
    + '.pc-ph img.shot{position:relative;max-width:104%;max-height:100%;width:auto;height:100%;object-fit:contain;object-position:bottom;filter:drop-shadow(0 10px 22px rgba(0,0,0,.55))}.pc-ph img.big{position:relative;width:58%;height:auto;max-height:86%;object-fit:contain;align-self:center;filter:drop-shadow(0 10px 22px rgba(0,0,0,.55))}'
    + '.pc-bd{position:relative;padding:9px 12px 11px;background:linear-gradient(180deg,rgba(8,11,20,.0),rgba(8,11,20,.86) 16%,#080b14);margin-top:-18px}'
    + '.pc-nm small{display:block;font-size:13px;font-weight:700;letter-spacing:.02em;color:rgba(255,255,255,.82)}.pc-nm b{display:block;font-family:"Inter Tight",Inter,sans-serif;font-size:27px;font-weight:800;letter-spacing:-.03em;line-height:1.02;text-transform:uppercase;overflow-wrap:anywhere}.pc-nm b.l1{font-size:22px}.pc-nm b.l2{font-size:18px}'
    + '.pc-pos{margin-top:3px;font-size:12px;font-weight:700;color:var(--c2)}'
    + '.pc-st{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:9px}.pc-st div{padding:7px 4px 6px;border-radius:11px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.1);text-align:center}'
    + '.pc-st b{display:block;font-family:"Inter Tight",Inter,sans-serif;font-size:21px;font-weight:800;line-height:1;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.pc-st span{display:block;margin-top:3px;font-size:11px;font-weight:800;letter-spacing:.08em;color:rgba(255,255,255,.66)}'
    + '.pc-x{margin-top:7px;font-size:11.5px;font-weight:600;color:rgba(255,255,255,.8);font-variant-numeric:tabular-nums}.pc-x b{color:#fff;font-weight:800}.pc-x i{font-style:normal;opacity:.4;margin:0 5px}'
    + '.pc-rk{margin-top:7px;padding:6px 9px;border-radius:9px;background:linear-gradient(90deg,rgba(251,191,36,.26),rgba(251,191,36,.08));border:1px solid rgba(251,191,36,.42);font-size:12px;font-weight:800;color:#ffe6a3}.pc-rk small{display:inline-block;margin-left:6px;font-size:11px;font-weight:600;color:rgba(255,230,163,.75)}'
    + '.pc-bio{margin-top:7px;font-size:11px;font-weight:600;color:rgba(255,255,255,.66)}'
    + '.pc-foil{position:absolute;inset:0;border-radius:16px;pointer-events:none;mix-blend-mode:screen;background:linear-gradient(115deg,transparent 32%,rgba(255,255,255,.3) 46%,rgba(140,210,255,.22) 50%,rgba(255,190,240,.18) 54%,transparent 68%);background-size:260% 260%;background-position:var(--fx,120%) var(--fy,50%);opacity:.9}'
    + '.pc-back.on .pc-foil.sweep{animation:pcSweep 1.25s .15s ease-out both}@keyframes pcSweep{from{background-position:120% 50%}to{background-position:-20% 50%}}'
    + '.pc-act{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;flex:none}'
    + '.pc-b{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:999px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.1);color:#fff;font:800 14px/1 Inter,system-ui,sans-serif;text-decoration:none;cursor:pointer}'
    + '.pc-b.pri{background:#fff;border-color:#fff;color:#0b101d}.pc-b:hover{background:rgba(255,255,255,.2)}.pc-b.pri:hover{background:#e8edf5}.pc-b:focus-visible,.pc-open:focus-visible{outline:2px solid #8fb4ff;outline-offset:2px}.pc-b[disabled]{opacity:.6;cursor:default}'
    + '.pc-msg{min-height:18px;font:600 13px/1.3 Inter,system-ui,sans-serif;color:rgba(255,255,255,.8);text-align:center;flex:none}'
    + '.pc-open{display:inline-flex;align-items:center;gap:8px;min-height:40px;margin-top:10px;padding:0 15px;border-radius:999px;border:1px solid rgba(251,191,36,.5);background:linear-gradient(100deg,rgba(251,191,36,.2),rgba(251,191,36,.06));color:inherit;font:800 13.5px/1 Inter,system-ui,sans-serif;cursor:pointer;position:relative;z-index:2}'
    + '.pc-open svg{width:16px;height:16px}.pc-open:hover{border-color:rgba(251,191,36,.9)}'
    + '[data-pc-href]{cursor:pointer}.pc-tap{text-decoration:underline;text-decoration-style:dotted;text-decoration-color:rgba(251,191,36,.8);text-underline-offset:4px;border-radius:4px}.pc-tap:focus-visible{outline:2px solid #8fb4ff;outline-offset:2px}'
    + '@media (max-height:640px){.pc-stage{width:min(300px,80vw,calc((100vh - 130px) * .714))}}'
    + '@media (prefers-reduced-motion:reduce){.pc-back,.pc{transition:none}.pc{transform:none;opacity:1}.pc-back.on .pc-foil.sweep{animation:none}}';
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2.5"/><circle cx="12" cy="9.5" r="2.6"/><path d="M8.5 16.5h7"/></svg>';
  function css(){ if (D.getElementById('pc-css')) return; var s = D.createElement('style'); s.id = 'pc-css'; s.textContent = CSS; (D.head || D.documentElement).appendChild(s); }

  function cardHTML(p, j){ var c = tones(p, j), nm = names(p), b = bio(p), tm = c.team[0] || p.t;
    var shot = p.img ? '<img class="shot" src="' + esc(p.img) + '" alt="" onerror="this.onerror=null;this.className=\'big\';this.src=\'' + logo(p, true) + '\'">' : '<img class="big" src="' + logo(p, true) + '" alt="">';
    return '<div class="pc" style="--c1:' + c.c1 + ';--c2:' + c.c2 + ';--deep:' + c.deep + '"><div class="pc-in">'
      + '<div class="pc-hd"><img src="' + logo(p) + '" alt=""><span>' + LG[p.l] + '</span>' + (p.no != null ? '<span class="no">#' + esc(p.no) + '</span>' : '') + '</div>'
      + '<div class="pc-ph">' + (p.no != null ? '<span class="bg" aria-hidden="true">' + esc(p.no) + '</span>' : '') + shot + '</div>'
      + '<div class="pc-bd"><div class="pc-nm">' + (nm[0] ? '<small>' + esc(nm[0]) + '</small>' : '') + '<b' + (nm[1].length > 19 ? ' class="l2"' : nm[1].length > 14 ? ' class="l1"' : '') + '>' + esc(nm[1]) + '</b></div><div class="pc-pos">' + esc([p.pos, tm].filter(Boolean).join(' · ')) + '</div>'
      + (p.s ? '<div class="pc-st">' + p.s.map(function(s){ return '<div><b>' + esc(s[1]) + '</b><span>' + esc(s[0]) + '</span></div>'; }).join('') + '</div>' : '')
      + (p.x && p.x.length ? '<div class="pc-x">' + p.x.map(function(s){ return esc(s[0]) + ' <b>' + esc(s[1]) + '</b>'; }).join('<i>·</i>') + '</div>' : '')
      + (p.r ? '<div class="pc-rk">' + esc(p.r) + (p.rq ? '<small>' + esc(p.rq.replace(/^players with /, '')) + '</small>' : '') + '</div>' : '')
      + '<div class="pc-bio">' + esc((p.s ? [(p.per === 'a game' ? 'Per game' : 'This season') + (p.gp ? ', ' + p.gp + (p.gp === 1 ? ' game' : ' games') : '')] : []).concat(b).join(' · ')) + '</div></div>'
      + '<i class="pc-foil sweep" aria-hidden="true"></i></div></div>'; }

  /* ---------- the picture: the same card drawn on a canvas ---------- */
  function img(src, cors){ return new Promise(function(res){ if (!src) return res(null); var im = new Image(); if (cors) im.crossOrigin = 'anonymous'; im.onload = function(){ res(im); }; im.onerror = function(){ res(null); }; im.src = src; }); }
  function rr(x, X, Y, w, h, r){ x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
  function fit(x, s, weight, size, max, fam){ do { x.font = weight + ' ' + size + 'px ' + fam; if (x.measureText(s).width <= max) break; size -= 2; } while (size > 20); return size; }
  function picture(p, j){ var c = tones(p, j), Wd = 1080, H = 1512, cv = D.createElement('canvas'); cv.width = Wd; cv.height = H; var x = cv.getContext('2d');
    var DISP = '"Inter Tight", Inter, system-ui, sans-serif', BODY = 'Inter, system-ui, sans-serif', nm = names(p), tm = c.team[0] || p.t;
    return Promise.all([img(logo(p), false), img(p.img, true), img(logo(p, true), false)]).then(function(im){ var lg = im[0], shot = im[1], lgBig = im[2] || im[0];
      var draw = function(withShot){
        var g = x.createLinearGradient(0, 0, Wd, H); g.addColorStop(0, c.c2); g.addColorStop(0.38, c.c1); g.addColorStop(0.62, c.c1); g.addColorStop(1, c.c2); x.fillStyle = g; rr(x, 0, 0, Wd, H, 70); x.fill();
        x.save(); rr(x, 24, 24, Wd - 48, H - 48, 52); x.clip();
        var r = x.createRadialGradient(Wd / 2, 300, 40, Wd / 2, 300, 1150); r.addColorStop(0, c.c1); r.addColorStop(0.55, c.deep); r.addColorStop(1, '#080b14'); x.fillStyle = r; x.fillRect(0, 0, Wd, H);
        if (p.no != null) { x.fillStyle = 'rgba(255,255,255,.09)'; x.font = '800 470px ' + DISP; x.textAlign = 'right'; x.textBaseline = 'top'; x.fillText(String(p.no), Wd - 40, 70); }
        var top = 150, bottom = 830;
        if (withShot && shot) { var k = Math.min((Wd * 1.02) / shot.width, (bottom - top) / shot.height), w = shot.width * k, h = shot.height * k; x.drawImage(shot, (Wd - w) / 2, bottom - h, w, h); }
        else if (lgBig) { var k2 = Math.min(560 / lgBig.width, 560 / lgBig.height); x.drawImage(lgBig, (Wd - lgBig.width * k2) / 2, top + (bottom - top - lgBig.height * k2) / 2, lgBig.width * k2, lgBig.height * k2); }
        var f = x.createLinearGradient(0, 700, 0, 880); f.addColorStop(0, 'rgba(8,11,20,0)'); f.addColorStop(1, '#080b14'); x.fillStyle = f; x.fillRect(0, 700, Wd, 180); x.fillStyle = '#080b14'; x.fillRect(0, 878, Wd, H);
        x.textBaseline = 'alphabetic'; x.textAlign = 'left';
        if (lg) { var k3 = Math.min(92 / lg.width, 92 / lg.height); x.drawImage(lg, 62, 58, lg.width * k3, lg.height * k3); }
        x.fillStyle = '#fff'; x.font = '800 34px ' + BODY; x.fillText(LG[p.l], 176, 118);
        if (p.no != null) { x.textAlign = 'right'; x.font = '800 68px ' + DISP; x.fillText('#' + p.no, Wd - 62, 128); x.textAlign = 'left'; }
        var y = 884; if (nm[0]) { x.fillStyle = 'rgba(255,255,255,.82)'; x.font = '700 40px ' + BODY; x.fillText(nm[0], 62, y); y += 14; }
        x.fillStyle = '#fff'; var sz = fit(x, nm[1].toUpperCase(), '800', 96, Wd - 124, DISP); y += sz * 0.92; x.fillText(nm[1].toUpperCase(), 62, y);
        y += 50; x.fillStyle = c.c2; x.font = '700 36px ' + BODY; x.fillText([p.pos, tm].filter(Boolean).join(' · '), 62, y);
        if (p.s) { y += 30; var bw = (Wd - 124 - 36) / 3; p.s.forEach(function(s, i){ var X = 62 + i * (bw + 18); x.fillStyle = 'rgba(255,255,255,.09)'; rr(x, X, y, bw, 140, 30); x.fill(); x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 2; x.stroke();
            x.textAlign = 'center'; x.fillStyle = '#fff'; fit(x, String(s[1]), '800', 68, bw - 30, DISP); x.fillText(String(s[1]), X + bw / 2, y + 78); x.fillStyle = 'rgba(255,255,255,.66)'; x.font = '800 28px ' + BODY; x.fillText(String(s[0]), X + bw / 2, y + 120); }); x.textAlign = 'left'; y += 140; }
        if (p.x && p.x.length) { y += 48; x.fillStyle = 'rgba(255,255,255,.82)'; var line = p.x.map(function(s){ return s[0] + ' ' + s[1]; }).join('   ·   '); fit(x, line, '700', 32, Wd - 124, BODY); x.fillText(line, 62, y); }
        if (p.r) { y += 24; x.fillStyle = 'rgba(251,191,36,.2)'; rr(x, 62, y, Wd - 124, 68, 22); x.fill(); x.strokeStyle = 'rgba(251,191,36,.5)'; x.lineWidth = 2; x.stroke(); x.fillStyle = '#ffe6a3'; var rt = p.r + (p.rq ? ' (' + p.rq + ')' : ''); fit(x, rt, '800', 34, Wd - 170, BODY); x.fillText(rt, 86, y + 46); y += 68; }
        x.fillStyle = 'rgba(255,255,255,.6)'; var bl = (p.s ? [(p.per === 'a game' ? 'Per game' : 'This season') + (p.gp ? ', ' + p.gp + (p.gp === 1 ? ' game' : ' games') : '')] : []).concat(bio(p)).join('  ·  '); fit(x, bl, '600', 28, Wd - 124, BODY); x.fillText(bl, 62, H - 112);
        x.fillStyle = 'rgba(255,255,255,.86)'; x.font = '800 28px ' + BODY; x.fillText('JAMO SPORTS HUB', 62, H - 58); x.textAlign = 'right'; x.fillStyle = 'rgba(255,255,255,.6)'; x.font = '600 28px ' + BODY; x.fillText('djgolding.com/sports', Wd - 62, H - 58);
        x.restore(); };
      var blob = function(){ return new Promise(function(res){ try { cv.toBlob(function(b){ res(b); }, 'image/png'); } catch (e) { res(null); } }); };
      draw(true); return blob().then(function(b){ if (b) return b; draw(false); return blob(); }); }); }

  /* ---------- the overlay ---------- */
  var cur = null;
  function close(){ if (!cur) return; var c = cur; cur = null; D.removeEventListener('keydown', c.key, true); c.back.classList.remove('on'); if (!c.keepLock) D.documentElement.style.overflow = c.ov || '';
    setTimeout(function(){ if (c.back.parentNode) c.back.parentNode.removeChild(c.back); }, 220); try { if (c.from && c.from.isConnected) c.from.focus(); } catch (x) {} }
  function show(p, j, from){ close(); css();
    var back = D.createElement('div'); back.className = 'pc-back'; back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-label', p.n + ' player card');
    var page = '/' + p.l + '/#/player/' + encodeURIComponent(p.t) + '/' + encodeURIComponent(p.n), here = location.pathname.indexOf('/' + p.l + '/') === 0 && key(decodeURIComponent(location.hash)).indexOf(key(p.n)) >= 0 && /^#\/player\//.test(location.hash);
    back.innerHTML = '<div class="pc-stage">' + cardHTML(p, j) + '</div><div class="pc-act"><button type="button" class="pc-b pri" data-pc-share>Share card</button>' + (here ? '' : '<a class="pc-b" href="' + esc(page) + '">Player page ›</a>') + '<button type="button" class="pc-b" data-pc-close>Close</button></div><div class="pc-msg" role="status" aria-live="polite"></div>';
    D.body.appendChild(back);
    var c = cur = {back: back, from: from || D.activeElement, ov: D.documentElement.style.overflow, keepLock: D.documentElement.style.overflow === 'hidden'}; D.documentElement.style.overflow = 'hidden';
    var card = back.querySelector('.pc'), foil = back.querySelector('.pc-foil'), msg = back.querySelector('.pc-msg'), still = W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches;
    /* the sheen follows the pointer (and the card tips toward a mouse); a finger drags the sheen across */
    if (!still) { var move = function(e){ var r = card.getBoundingClientRect(), px = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), py = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
        foil.classList.remove('sweep'); card.style.setProperty('--fx', (110 - px * 120).toFixed(1) + '%'); card.style.setProperty('--fy', (py * 100).toFixed(1) + '%');
        if (e.pointerType === 'mouse') { card.classList.add('tilt'); card.style.setProperty('--ry', ((px - 0.5) * 14).toFixed(2) + 'deg'); card.style.setProperty('--rx', ((0.5 - py) * 12).toFixed(2) + 'deg'); } };
      card.addEventListener('pointermove', move); card.addEventListener('pointerleave', function(){ card.classList.remove('tilt'); card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); }); }
    c.key = function(e){ if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key === 'Tab') { var f = back.querySelectorAll('button,a[href]'), a = f[0], z = f[f.length - 1]; if (e.shiftKey && D.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a.focus(); } else if (!back.contains(D.activeElement)) { e.preventDefault(); a.focus(); } } };
    D.addEventListener('keydown', c.key, true);
    back.addEventListener('click', function(e){ var t = e.target; if (t === back || (t.closest && t.closest('[data-pc-close]'))) { e.stopPropagation(); close(); return; } if (t.closest && t.closest('a.pc-b')) { cur && (cur.keepLock = false); D.documentElement.style.overflow = ''; if (W.JSHCatchUp) JSHCatchUp.close(); close(); return; }
      var sh = t.closest && t.closest('[data-pc-share]'); if (!sh || sh.disabled) return; e.stopPropagation(); sh.disabled = true; msg.textContent = 'Making the picture…';
      picture(p, j).then(function(b){ sh.disabled = false; if (!b) { msg.textContent = 'This browser could not make the picture.'; return; }
        var file = null, name = key(p.n) + '-card.png'; try { file = new File([b], name, {type: 'image/png'}); } catch (x) {}
        var text = p.n + ' · ' + (tones(p, j).team[0] || p.t) + ' · Jamo Sports Hub', url = 'https://djgolding.com' + page;
        if (file && navigator.canShare && navigator.canShare({files: [file]})) { navigator.share({files: [file], title: p.n, text: text + '\n' + url}).then(function(){ msg.textContent = ''; }, function(){ msg.textContent = ''; }); return; }
        var a = D.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = name; D.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(u); }, 4000); msg.textContent = 'Saved the card as a picture.'; }); });
    var go = function(){ if (!back.isConnected || back.classList.contains('on')) return; back.classList.add('on'); try { back.querySelector('[data-pc-share]').focus({preventScroll: true}); } catch (x) {} };
    requestAnimationFrame(go); setTimeout(go, 80); }   /* the timer covers a tab that is not painting */
  function wait(from){ close(); css(); var back = D.createElement('div'); back.className = 'pc-back on'; back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-label', 'Player card');
    back.innerHTML = '<div class="pc-stage"><div class="pc" style="--c1:#263248;--c2:#55627c;--deep:#0d1320;opacity:1;transform:none"><div class="pc-in"><div class="pc-ph"></div><div class="pc-bd"><div class="pc-bio jsh-load" role="status">Loading the card…</div></div></div></div></div><div class="pc-act"><button type="button" class="pc-b" data-pc-close>Close</button></div>';
    D.body.appendChild(back); var c = cur = {back: back, from: from || D.activeElement, ov: D.documentElement.style.overflow, keepLock: D.documentElement.style.overflow === 'hidden', waiting: true}; D.documentElement.style.overflow = 'hidden';
    c.key = function(e){ if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }; D.addEventListener('keydown', c.key, true);
    back.addEventListener('click', function(e){ if (e.target === back || (e.target.closest && e.target.closest('[data-pc-close]'))) { e.stopPropagation(); close(); } }); return c; }
  function open(lg, name, team, from){ if (!LG[lg] || !name) return Promise.resolve(false); var w = DATA ? null : wait(from), el = from || D.activeElement;
    return load().then(function(j){ if (w && cur !== w) return false;   /* closed while waiting */
      var p = j && find(j, lg, name, team); if (!p) { if (w) close(); return false; } if (w) { cur = null; D.removeEventListener('keydown', w.key, true); if (w.back.parentNode) w.back.parentNode.removeChild(w.back); D.documentElement.style.overflow = w.ov || ''; }
      show(p, j, el); return true; }); }

  /* anything carrying data-pc-href opens that player's card */
  D.addEventListener('click', function(e){ var t = e.target && e.target.closest ? e.target.closest('[data-pc-href]') : null; if (!t) return; var q = parse(t.getAttribute('data-pc-href')); if (!q) return; e.preventDefault(); e.stopPropagation(); open(q.lg, q.name, q.team, t); }, true);
  D.addEventListener('keydown', function(e){ if (e.key !== 'Enter' && e.key !== ' ') return; var t = e.target; if (!t || !t.matches || !t.matches('[data-pc-href][role="button"]')) return; e.preventDefault(); t.click(); });
  W.addEventListener('hashchange', function(){ if (cur) close(); });

  /* mark(root): every [data-pc-try="lg|TEAM|Name"] under root whose player has a card becomes a button that opens it */
  function mark(root){ var els = (root || D).querySelectorAll('[data-pc-try]'); if (!els.length) return; load().then(function(j){ if (!j) return; css();
    Array.prototype.forEach.call(els, function(el){ var v = String(el.getAttribute('data-pc-try') || '').split('|'); if (v.length < 3 || !LG[v[0]]) return; var p = find(j, v[0], v.slice(2).join('|'), v[1]); if (!p) return;
      el.setAttribute('data-pc-href', '/' + p.l + '/#/player/' + encodeURIComponent(p.t) + '/' + encodeURIComponent(p.n)); el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0'); el.setAttribute('aria-label', p.n + ', open the player card'); el.classList.add('pc-tap'); }); }); }

  /* NBA and NFL player pages: a "Player card" button under the name, once the card is known to exist */
  function place(){ var q = parse(location.pathname + location.hash); if (!q) return; var ttl = D.querySelector('#view > .thead .ttl'); if (!ttl || ttl.querySelector('.pc-open')) return;
    var sig = q.lg + '|' + q.team + '|' + q.name; if (ttl.getAttribute('data-pc-try') === sig) return; ttl.setAttribute('data-pc-try', sig);
    load().then(function(j){ if (!j || !find(j, q.lg, q.name, q.team) || !ttl.isConnected || ttl.querySelector('.pc-open')) return; css();
      var b = D.createElement('button'); b.type = 'button'; b.className = 'pc-open'; b.setAttribute('data-pc-href', '/' + q.lg + '/#/player/' + encodeURIComponent(q.team) + '/' + encodeURIComponent(q.name)); b.innerHTML = ICON + 'Player card'; ttl.appendChild(b); }); }
  var due = 0; function soon(){ if (due) return; due = setTimeout(function(){ due = 0; try { place(); } catch (x) {} }, 400); }
  function start(){ if (!/^\/(nba|nfl)\//.test(location.pathname)) return; place(); try { new MutationObserver(soon).observe(D.getElementById('view') || D.body, {childList: true, subtree: true}); } catch (x) {} W.addEventListener('hashchange', soon); }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();

  W.JSHCard = {open: open, close: close, load: load, css: css, mark: mark};
})();
