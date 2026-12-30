
(function(){
'use strict';
/* =====================================================================================================================
   CBB Hardwood - Jamo Sports Hub · College Basketball (2026-11-01, Jamo: "It's College basketball season. Let's make a CBB
   Hub following the other 3 hubs. Let's also include a fun March Madness Bracket Predictor. Jamo's Bracketology").
   One page app, built like the NFL and NBA hubs: p1.html (styles + chrome, made from the NBA hub's by mk_p1.pl), the data
   blocks from fetch_cbb.mjs, then these parts concatenated by build.sh:
     p2a.js  data, helpers, settings and theme, the model (power rating, win chances, projected records)
     p2b.js  pages: scoreboard, schedule, rankings, standings, teams, team, game, settings
     p2br.js Jamo's Bracketology: the projected field of 68 and the bracket predictor
     p2c.js  live scores, the header ticker, search, the phone tab bar, the router and start-up
   ===================================================================================================================== */
const AS_OF = 'Wed Dec 30, 2026 · 6:35 AM ET';
const AS_OF_DATE = '2026-12-30';
const $ = s => document.querySelector(s);
const view = document.getElementById('view');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const enc = s => encodeURIComponent(s);
const dec = s => { try { return decodeURIComponent(s); } catch (e) { return s; } };
const txt = id => { const el = document.getElementById(id); return el ? el.textContent : ''; };
const jsonOf = (id, d) => { try { return JSON.parse(txt(id)) || d; } catch (e) { return d; } };
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const pct = x => x == null || isNaN(x) ? '—' : (x >= .995 && x < 1 ? '>99' : x <= .005 && x > 0 ? '<1' : Math.round(x * 100)) + '%';
const num1 = x => x == null || isNaN(x) ? '—' : (Math.round(x * 10) / 10).toFixed(1);
const sgn1 = x => x == null || isNaN(x) ? '—' : (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(Math.round(x * 10) / 10).toFixed(1);
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

/* ---------- settings (shared light/dark and time zone with the other hubs through the top bar: key cbb-settings) ---------- */
const SETTINGS = Object.assign({theme: 'auto', fav: null, tint: true, tz: 'MT', ticker: 'on'}, lsGet('cbb-settings', {}));
function saveSettings(){ lsSet('cbb-settings', SETTINGS); }
function isDarkMode(){ if (SETTINGS.theme === 'dark') return true; if (SETTINGS.theme === 'light') return false; return !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); }
function applyTheme(){ const r = document.documentElement; if (SETTINGS.theme === 'auto') r.removeAttribute('data-theme'); else r.dataset.theme = SETTINGS.theme; }
applyTheme();
/* the light/dark switch in the top bar (sports-hub/hubbar.html, 2026-11-12, Jamo: "Put light/dark theme switch toggle at
   top of screen"): takes the new theme, saves it, and redraws the page in place so logos pick the right art */
window.addEventListener('jsh-theme', e=>{ try{ SETTINGS.theme=e.detail==='light'?'light':'dark'; saveSettings(); applyTheme(); window.__jshThemeAck=SETTINGS.theme; const y=window.scrollY; route(); window.scrollTo(0,y); }catch(x){} });
const TZS = {ET: 'America/New_York', CT: 'America/Chicago', MT: 'America/Denver', PT: 'America/Los_Angeles'};
const tzName = () => TZS[SETTINGS.tz] ? SETTINGS.tz : 'MT';
const fmtIn = (o, t) => new Intl.DateTimeFormat('en-US', Object.assign({timeZone: TZS[tzName()]}, o)).format(new Date(t));
const etToday = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
let todayStr = etToday();
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dObj = d => new Date(d + 'T12:00:00Z');
const fmtDate = (d, withDow) => { const x = dObj(d); return (withDow === false ? '' : DOW[x.getUTCDay()] + ', ') + MON[x.getUTCMonth()] + ' ' + x.getUTCDate(); };
const fmtDateLong = d => { const x = dObj(d); return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][x.getUTCDay()] + ', ' + MON[x.getUTCMonth()] + ' ' + x.getUTCDate(); };

/* ---------- colors ---------- */
const hexRgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : null; };
const rgbHex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/* a team color that reads on this theme's surfaces: very dark colors lift in dark mode, very light ones deepen in light mode */
function uiColor(t){ let c = hexRgb(t && t.color) || [100, 116, 139]; const alt = hexRgb(t && t.alt); const dark = isDarkMode();
  if (dark && lum(c) < .03 && alt && lum(alt) > .06 && lum(alt) < .75) c = alt;
  if (!dark && lum(c) > .6 && alt && lum(alt) < .4) c = alt;
  for (let n = 0; n < 10 && (dark ? lum(c) < .06 : lum(c) > .5); n++) c = mix(c, dark ? [255, 255, 255] : [0, 0, 0], .15);
  return rgbHex(c); }

/* ---------- data ---------- */
const TEAMS = jsonOf('d-teams', []);
const T = {}; TEAMS.forEach(t => { T[t.id] = t; });
const CONFS = jsonOf('d-confs', []);
const CF = {}; CONFS.forEach(c => { CF[c.id] = c; });
const OTHERS = jsonOf('d-others', {});
const RT = jsonOf('d-ratings', {teams: {}, hca: 3.2, sd: 11});
const HCA = RT.hca || 3.2, SD = RT.sd || 11;
const POLLS = jsonOf('d-polls', {});
/* a team object for any id, including opponents outside Division I */
const OTHER_CACHE = {};
function team(id){ id = String(id); return T[id] || OTHER_CACHE[id] || (OTHER_CACHE[id] = {id, ab: '', loc: OTHERS[id] || 'Non-D-I', short: OTHERS[id] || 'Non-D-I', full: OTHERS[id] || 'Non-D-I opponent', nick: '', color: '#64748b', alt: '#94a3b8', conf: '', other: true}); }
const confOf = id => CF[team(id).conf] || null;
const confShort = id => { const c = confOf(id); return c ? c.short : ''; };
TEAMS.forEach(t => { const r = RT.teams[t.id]; t.r = r ? r.r : -8; t.pr = r ? r.pr : -8; });
const POWER = TEAMS.slice().sort((a, b) => b.r - a.r); POWER.forEach((t, i) => { t.prank = i + 1; });
/* games: id|date|time|away|home|as|hs|st|neutral|conf|note|tv|spread|total|ar|hr|ot (spread = home line, ET date and time) */
const G = [], GI = {};
txt('d-sched').split('\n').forEach(l => { const p = l.split('|'); if (p.length < 12) return;
  const g = {id: p[0], date: p[1], time: p[2], away: p[3], home: p[4], as: p[5] === '' ? null : +p[5], hs: p[6] === '' ? null : +p[6], st: p[7], neutral: p[8] === 'N', conf: p[9] === 'C', note: p[10], tv: p[11],
    spread: p[12] === '' || p[12] == null ? null : +p[12], total: p[13] === '' || p[13] == null ? null : +p[13], ar: +p[14] || 0, hr: +p[15] || 0, ot: +p[16] || 0};
  g.played = g.st === 'FINAL' && g.as != null && g.hs != null; g.live = /IN_PROGRESS|HALFTIME|END_PERIOD/.test(g.st); g.off = /POSTPONED|CANCELED|CANCELLED/.test(g.st);
  G.push(g); GI[g.id] = g; });
const DATES = [...new Set(G.map(g => g.date))].sort();
const byTip = (a, b) => (kickMs(a) || 0) - (kickMs(b) || 0);
/* the kickoff instant from the ET date and time ("7:00 PM"); daylight time ends Nov 1 2026 and starts Mar 14 2027 */
function kickMs(g){ const m = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(g.time || ''); if (!m) return null; const h = (+m[1]) % 12 + (m[3] === 'PM' ? 12 : 0); const off = g.date >= '2026-11-01' && g.date < '2027-03-14' ? '-05:00' : '-04:00'; const t = Date.parse(g.date + 'T' + String(h).padStart(2, '0') + ':' + m[2] + ':00' + off); return isNaN(t) ? null : t; }
const kick = g => { if (g.off) return g.st.charAt(0) + g.st.slice(1).toLowerCase(); const k = kickMs(g); return k ? fmtIn({hour: 'numeric', minute: '2-digit'}, k) + ' ' + tzName() : 'Time TBA'; };
/* the day a game falls on in Jamo's time zone (a 10 PM ET tip is still the same day in Mountain time) */
const localDay = g => { const k = kickMs(g); return k ? new Intl.DateTimeFormat('en-CA', {timeZone: TZS[tzName()], year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(k)) : g.date; };

/* ---------- the model ---------- */
const PHI = z => { const t = 1 / (1 + .2316419 * Math.abs(z)); const d = .3989423 * Math.exp(-z * z / 2); const p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
const rating = id => { const t = T[id]; return t ? t.r : -14; };   /* non-D-I opponents play like a team 14 points under average */
/* home margin the model expects, and the home team's win chance */
const margin = g => rating(g.home) - rating(g.away) + (g.neutral ? 0 : HCA);
const homeWin = g => PHI(margin(g) / SD);
const winVs = (a, b) => PHI((rating(a) - rating(b)) / SD);   /* neutral floor, a over b */
function record(id, confOnly){ let w = 0, l = 0; G.forEach(g => { if (!g.played || (confOnly && !g.conf)) return; if (g.home !== id && g.away !== id) return; const won = g.home === id ? g.hs > g.as : g.as > g.hs; if (won) w++; else l++; }); return {w, l}; }
const REC = {}, CREC = {};
function recalcRecords(){ TEAMS.forEach(t => { REC[t.id] = {w: 0, l: 0}; CREC[t.id] = {w: 0, l: 0}; });
  G.forEach(g => { if (!g.played) return; const hw = g.hs > g.as; [[g.home, hw], [g.away, !hw]].forEach(([id, won]) => { if (!REC[id]) return; REC[id][won ? 'w' : 'l']++; if (g.conf) CREC[id][won ? 'w' : 'l']++; }); }); }
recalcRecords();
const recStr = id => REC[id] ? REC[id].w + '-' + REC[id].l : '';
/* projected final records: current wins plus the win chances of every game left */
function projRec(id){ let w = REC[id] ? REC[id].w : 0, cw = CREC[id] ? CREC[id].w : 0, gl = 0, cgl = 0;
  G.forEach(g => { if (g.played || g.off || (g.home !== id && g.away !== id)) return; if (g.note && /tournament|championship|ncaa|nit|cbi/i.test(g.note) && !g.conf) return; const p = g.home === id ? homeWin(g) : 1 - homeWin(g); w += p; gl++; if (g.conf) { cw += p; cgl++; } });
  const r = REC[id] || {w: 0, l: 0}, c = CREC[id] || {w: 0, l: 0}; return {w, l: r.w + r.l + gl - w, cw, cl: c.w + c.l + cgl - cw}; }
const PROJ = {}; function recalcProj(){ TEAMS.forEach(t => { PROJ[t.id] = projRec(t.id); }); } recalcProj();
/* polls */
const AP = {}, COACH = {}; ((POLLS.ap && POLLS.ap.ranks) || []).forEach(x => { AP[x.id] = x.rk; }); ((POLLS.coaches && POLLS.coaches.ranks) || []).forEach(x => { COACH[x.id] = x.rk; });
const apRank = id => AP[id] || 0;

/* ---------- favorite: BYU unless changed in Settings (Weber State is never a built-in favorite) ---------- */
const favId = () => T[SETTINGS.fav] ? SETTINGS.fav : '252';
const isFavTeam = id => id === favId();
const isFav = g => isFavTeam(g.home) || isFavTeam(g.away);

/* ---------- logos (ESPN's) ---------- */
const LOGO = 'https://a.espncdn.com/i/teamlogos/ncaa/500';
function logoOf(t){ t = typeof t === 'string' ? team(t) : t; if (!t || t.other) return null; const d = isDarkMode() ? '-dark' : ''; return {icon: 'https://a.espncdn.com/combiner/i?img=/i/teamlogos/ncaa/500' + d + '/' + t.id + '.png&w=64&h=64', wm: LOGO + d + '/' + t.id + '.png'}; }
document.addEventListener('error', e => { const img = e.target; if (!(img instanceof HTMLImageElement)) return; const s = img.getAttribute('src') || ''; if (s.includes('500-dark/')) img.src = s.replace('500-dark/', '500/'); else if (s.includes('teamlogos/ncaa')) img.style.visibility = 'hidden'; }, true);
const logoImg = (t, cls) => { const l = logoOf(t); return l ? '<img class="' + (cls || 'sw sw-logo') + '" src="' + l.icon + '" alt="" loading="lazy">' : '<span class="sw" style="width:8px;height:14px;border-radius:2px;background:' + uiColor(team(t.id || t)) + ';flex:none"></span>'; };
function mono(t){ const l = logoOf(t); return l ? '<div class="mono logo"><img src="' + l.wm + '" alt="' + esc(t.full) + '" loading="lazy"></div>' : '<div class="mono">' + esc((t.short || '?').slice(0, 2)) + '</div>'; }
const tname = id => { const t = team(id); return t.short || t.loc || t.full; };
const rk = id => apRank(id) ? '<span class="rk" style="color:var(--ink-3);font-size:.82em;font-weight:700;margin-right:4px">' + apRank(id) + '</span>' : '';
const teamLink = (id, label) => { const t = team(id); return t.other ? '<span>' + esc(label || tname(id)) + '</span>' : '<a class="tl" href="#/team/' + enc(t.id) + '">' + esc(label || tname(id)) + '</a>'; };
const chip = id => logoImg(team(id)) + rk(id) + teamLink(id);
function tile(l, v, sub, cls){ return '<div class="tile' + (cls ? ' ' + cls : '') + '"><div class="lbl">' + esc(l) + '</div><div class="val' + (String(v).length > 9 ? ' sm' : '') + '">' + v + '</div>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div>'; }
function setNav(r){ document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === r)); }
function backBar(fallback, crumbs){ return '<div class="crumb bb"><a href="' + esc(fallback) + '" class="backbtn" data-fallback="' + esc(fallback) + '">&lsaquo; Back</a>' + (crumbs ? '<span class="bb-t">' + crumbs + '</span>' : '') + '</div>'; }
function pageHead(eyebrow, title, sub){ return '<div class="page-head"><div><div class="eyebrow">' + eyebrow + '</div><h1>' + title + '</h1>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div></div>'; }
function toast(msg){ const t = $('#toast'); if (!t) return; t.textContent = msg; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2600); }
/* ---------- pages: scoreboard, schedule, rankings, standings, teams, team, game, settings ---------- */
const LIVE_ST = /IN_PROGRESS|HALFTIME|END_PERIOD/;
let SHOWN = {};   /* last drawn score per game side, for the little bump when it changes */
function scoreSpan(g, s, v, cls){ const k = g.id + s; const bump = SHOWN[k] != null && SHOWN[k] !== v; SHOWN[k] = v; return '<span class="sc-num' + (cls ? ' ' + cls : '') + (bump ? ' tick' : '') + '">' + (v == null ? '' : v) + '</span>'; }
const fav1 = () => team(favId());
const spreadText = g => { if (g.spread == null) return ''; if (g.spread === 0) return 'Pick ’em'; const f = g.spread < 0 ? g.home : g.away; return tname(f) + ' −' + Math.abs(g.spread); };
const modelText = g => { const m = margin(g); const f = m >= 0 ? g.home : g.away; return Math.abs(m) < .5 ? 'toss-up' : tname(f) + ' by ' + num1(Math.abs(m)); };
const winnerSide = g => g.played || g.live ? (g.as > g.hs ? 'a' : g.hs > g.as ? 'h' : null) : null;
const interest = g => (isFav(g) ? 1000 : 0) + (g.ar && g.hr ? 300 : (g.ar || g.hr) ? 150 - Math.min(g.ar || 99, g.hr || 99) : 0) + (g.live ? 80 : 0) - Math.abs(margin(g)) + (rating(g.home) + rating(g.away)) / 2;
const isTop25 = g => !!(g.ar || g.hr || apRank(g.away) || apRank(g.home));

function gameCard(g){ const a = team(g.away), h = team(g.home); const ws = winnerSide(g); const done = g.played || g.live;
  const side = (t, x) => { const v = x === 'a' ? g.as : g.hs; const sc = done ? '<span class="rsc ' + (ws ? (ws === x ? 'w' : 'l') : '') + '">' + (g.played && ws === x ? '<span class="wcar">&#9656;</span>' : '') + scoreSpan(g, x, v) + '</span>'
      : (g.spread != null ? (n => '<span class="rsc odds' + (n < 0 ? ' fav' : '') + '">' + (n === 0 ? 'PK' : (n > 0 ? '+' : '') + n) + '</span>')(x === 'h' ? g.spread : -g.spread) : '');
    const r = (x === 'a' ? g.ar : g.hr) || apRank(t.id);
    return '<div class="row ' + (g.played && ws === x ? 'w' : '') + '">' + logoImg(t) + '<span class="nm">' + (x === 'h' && !g.neutral ? '@ ' : '') + (r ? '<span class="dim" style="font-weight:700;margin-right:4px">' + r + '</span>' : '') + teamLink(t.id) + '</span><span class="rec">' + (t.other ? '' : recStr(t.id)) + '</span>' + sc + '</div>'; };
  let st;
  if (g.played) st = '<div class="st"><b>Final' + (g.ot ? '/' + (g.ot > 1 ? g.ot : '') + 'OT' : '') + '</b>' + (ws ? '<br><span class="wn"><span class="cb-wt">' + esc(tname(ws === 'a' ? g.away : g.home)) + ' </span>by ' + Math.abs(g.as - g.hs) + '</span>' : '') + '</div>';
  else if (g.live) st = '<div class="st"><b><span class="livedot"></span>' + esc(g.clk || 'Live') + '</b>' + woTag(g) + (LIVE.last ? '' : '<br><span class="dim">as of the last update</span>') + '</div>';
  else st = '<div class="st"><b class="kick">' + esc(kick(g)) + '</b>' + (g.tv ? '<br><span class="dim net" title="' + esc(g.tv) + '">' + esc(g.tv.split(',')[0]) + '</span>' : '') + '</div>';
  const both = !a.other && !h.other; const p = homeWin(g);
  const ln = '<div class="ln">' + (g.played ? (both ? '<span class="dim">Model had</span> ' + esc(modelText(g)) : '') + (g.spread != null ? (both ? '<span class="cb-br"><br></span>' : '') + '<span class="dim">Line</span> ' + esc(spreadText(g)) : '')
      : (g.spread != null ? '<span class="dim">Line</span> <span class="mk">' + esc(spreadText(g)) + '</span>' + (g.total != null ? ' · ' + g.total : '') + (both ? '<span class="cb-br"><br></span>' : '<br>') : '') + (both ? '<span class="dim">Model</span> ' + esc(modelText(g)) + ' · ' + pct(Math.max(p, 1 - p)) : '<span class="dim">vs. a non-D-I opponent</span>'))
    + (g.note ? '<br><span class="dim">' + esc(g.note) + '</span>' : '') + dpTag(g) + '</div>';
  return '<div class="gm click' + (g.live ? ' islive' : '') + (g.played ? ' final' : '') + (isFav(g) ? ' fav' : '') + '" style="--ca:' + uiColor(a) + ';--ch:' + uiColor(h) + '" data-href="#/game/' + g.id + '" role="link" tabindex="0"><div class="tm">' + side(a, 'a') + side(h, 'h') + '</div>' + st + ln + '<div class="arrow">›</div>' + bbRowLiveHTML(g) + '</div>'; }

/* ---------- scoreboard ---------- */
function nearestDate(d){ if (d && DATES.includes(d)) return d; const t = d || todayStr; return DATES.find(x => x >= t) || DATES[DATES.length - 1] || todayStr; }
function dateStrip(active, base){ const i = DATES.indexOf(active); const lo = Math.max(0, i - 3), hi = Math.min(DATES.length, i + 4); const win = DATES.slice(lo, hi); const prev = DATES[i - 1], next = DATES[i + 1]; const cnt = d => G.filter(g => g.date === d).length;
  return '<div class="days">' + (prev ? '<a class="arrow" href="' + base + prev + '" title="Previous game day">&lsaquo;</a>' : '') + win.map(d => '<a href="' + base + d + '" class="' + (d === active ? 'on' : '') + (d === todayStr ? ' today' : '') + '" title="' + esc(fmtDateLong(d)) + '"><span class="d1">' + (d === todayStr ? 'Today' : DOW[dObj(d).getUTCDay()]) + '</span><span class="d2">' + MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8)) + '</span><span class="d3">' + cnt(d) + ' game' + (cnt(d) === 1 ? '' : 's') + '</span></a>').join('') + (next ? '<a class="arrow" href="' + base + next + '" title="Next game day">&rsaquo;</a>' : '')
    + '<label title="Jump to a date">&#128197;<input type="date" data-base="' + esc(base) + '" min="' + (DATES[0] || '') + '" max="' + (DATES[DATES.length - 1] || '') + '" value="' + active + '" aria-label="Jump to a date"></label></div>'; }
document.addEventListener('change', e => { const inp = e.target.closest && e.target.closest('.days input[type=date]'); if (!inp || !inp.value) return; location.hash = inp.dataset.base + nearestDate(inp.value); });
function sbCd(ms){ let s = Math.max(0, Math.floor((ms - Date.now()) / 1000)); const d = Math.floor(s / 86400); s %= 86400; const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; const p = n => String(n).padStart(2, '0'); return (d ? d + '<span class="u">d</span>' : '') + p(h) + '<i>:</i>' + p(m) + '<i>:</i>' + p(x); }
let SB_TIMER = null;
function sbStart(){ if (!SB_TIMER && document.querySelector('[data-sbcd]')) SB_TIMER = setInterval(() => { const els = document.querySelectorAll('[data-sbcd]'); if (!els.length) { clearInterval(SB_TIMER); SB_TIMER = null; return; } els.forEach(el => { const k = +el.dataset.sbcd; el.innerHTML = k - Date.now() <= 0 ? 'Tip-off' : sbCd(k); }); }, 1000); }
/* the favorite's next game (or the one on this day), for the right side of the scoreboard header */
function favNext(fromDay){ const id = favId(); return G.filter(g => (g.home === id || g.away === id) && !g.off && (g.live || (!g.played && g.date >= fromDay))).sort(byTip)[0] || null; }
function sbNextHTML(d){ const g = favNext(d); if (!g) return ''; const id = favId(); const home = g.home === id; const opp = home ? g.away : g.home; const k = kickMs(g);
  const p = home ? homeWin(g) : 1 - homeWin(g);
  return '<a class="sbn" href="#/game/' + g.id + '" style="display:block;color:inherit"><div class="sbh-eb">' + esc(tname(id)) + (g.live ? ' · live now' : ' · next up') + '</div><div style="display:flex;align-items:center;gap:10px;margin:8px 0 6px">' + logoImg(team(id), 'sw sw-logo') + '<b style="font-size:17px">' + (g.neutral ? 'vs ' : home ? 'vs ' : 'at ') + rk(opp) + esc(tname(opp)) + '</b></div>'
    + (g.live ? '<div style="font:800 26px/1 var(--num,Orbitron),sans-serif">' + (home ? g.hs : g.as) + ' - ' + (home ? g.as : g.hs) + ' <span style="font-size:13px;color:#ff6b81">' + esc(g.clk || '') + '</span></div>'
      : (k && k > Date.now() ? '<div class="sbh-cd" data-sbcd="' + k + '" style="font:800 24px/1 var(--num,Orbitron),sans-serif">' + sbCd(k) + '</div>' : '<div>' + esc(kick(g)) + '</div>'))
    + '<div class="dim" style="margin-top:6px;font-size:12.5px">' + esc(fmtDate(g.date)) + ' · ' + esc(kick(g)) + (g.tv ? ' · ' + esc(g.tv.split(',')[0]) : '') + (team(opp).other ? '' : ' · model ' + pct(p) + ' to win') + '</div></a>'; }
const SCORE_FILTERS = [['all', 'All games'], ['top25', 'Top 25'], ['mine', 'Your teams'], ['close', 'Close ones'], ['conf', 'Conference games']];
let SCORE_ALL = false;
function renderScores(d, filter){ setNav('scores'); d = nearestDate(d); filter = SCORE_FILTERS.some(f => f[0] === filter) ? filter : 'all';
  const gs = G.filter(g => g.date === d); const played = gs.filter(g => g.played).length, liveN = gs.filter(g => g.live).length, left = gs.length - played - liveN;
  const rankedN = gs.filter(g => (g.ar || apRank(g.away)) && (g.hr || apRank(g.home))).length;
  const chips = []; if (liveN) chips.push('<span class="sb-chip live"><i></i>' + liveN + ' live</span>'); if (played) chips.push('<span class="sb-chip" style="--c:#3ddc84"><i></i>' + played + ' final</span>'); if (left) chips.push('<span class="sb-chip" style="--c:#7fb2ff"><i></i>' + left + ' to tip</span>'); if (rankedN) chips.push('<span class="sb-chip" style="--c:#fbbf24"><i></i>' + rankedN + ' ranked vs. ranked</span>');
  const nu = sbNextHTML(d); setTimeout(sbStart, 0);
  let html = '<section class="sbh' + (nu ? '' : ' solo') + '"><div class="sbh-l"><div class="sbh-eb">College basketball &middot; Scoreboard</div><h1>' + esc(d === todayStr ? 'Today, ' + fmtDate(d, false) : fmtDateLong(d)) + '</h1><div class="sbh-sub">' + (gs.length ? gs.length + ' game' + (gs.length === 1 ? '' : 's') + ' · times ' + tzName() : 'No games') + '</div>' + (chips.length ? '<div class="sbh-chips">' + chips.join('') + '</div>' : '') + '</div>' + (nu ? '<div class="sbh-r">' + nu + '</div>' : '') + '<div class="sbh-nav">' + dateStrip(d, '#/scores/') + '</div></section>';
  html += gnScoresHTML(d);
  html += '<div class="toolbar"><div class="seg">' + SCORE_FILTERS.map(f => '<a href="#/scores/' + d + '/' + f[0] + '" class="' + (f[0] === filter ? 'on' : '') + '">' + esc(f[1]) + '</a>').join('') + '</div></div>';
  const pass = filter === 'top25' ? isTop25 : filter === 'mine' ? isFav : filter === 'close' ? (g => !team(g.home).other && !team(g.away).other && Math.abs(g.spread != null ? g.spread : margin(g)) <= 5) : filter === 'conf' ? (g => g.conf) : (() => true);
  const list = gs.filter(pass).sort((a, b) => (b.live - a.live) || (isFav(b) - isFav(a)) || (filter === 'all' ? interest(b) - interest(a) : byTip(a, b)));
  if (!list.length) html += '<div class="note">' + (gs.length ? 'No games here for this filter.' : 'No Division I games on this day.') + '</div>';
  else { const cap = filter === 'all' && !SCORE_ALL ? 30 : 400; html += '<div class="games">' + list.slice(0, cap).map(gameCard).join('') + '</div>';
    if (list.length > cap) html += '<div style="text-align:center;margin:14px 0"><button type="button" class="btn" id="sc-all">Show all ' + list.length + ' games</button></div>';
    else if (filter === 'all' && list.length > 30) html += '<p class="mini" style="text-align:center">Biggest games first: your teams, then ranked matchups, then the closest projections.</p>'; }
  view.innerHTML = html; }
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#sc-all')) { SCORE_ALL = true; route(); } });

/* ---------- schedule: the week's best games ---------- */
function renderSchedule(){ setNav('schedule'); const days = []; for (let i = 0; i < 8; i++) days.push(addDays(todayStr, i));
  let html = pageHead('College basketball · ' + esc(fmtDate(todayStr, false)) + ' to ' + esc(fmtDate(addDays(todayStr, 7), false)), 'This week’s best games', 'Your teams and every game with a ranked team, day by day, times ' + tzName() + '. The full slate for any day is on the Scoreboard.');
  let any = 0;
  days.forEach(d => { const gs = G.filter(g => g.date === d && (isFav(g) || isTop25(g))).sort((a, b) => (isFav(b) - isFav(a)) || byTip(a, b)); if (!gs.length) return; any++;
    html += '<div class="daygrp' + (d === todayStr ? ' today' : '') + '"><h3>' + esc(fmtDateLong(d)) + ' <span class="cnt">' + gs.length + ' game' + (gs.length === 1 ? '' : 's') + '</span> <a class="mini" href="#/scores/' + d + '">full slate ›</a></h3><div class="games">' + gs.map(gameCard).join('') + '</div></div>'; });
  if (!any) html += '<div class="note">No ranked teams play in the next week.</div>';
  view.innerHTML = html; }

/* ---------- rankings ---------- */
const mv = x => x.prev == null || x.prev === x.rk ? '<span class="dim">–</span>' : x.prev > 25 || !x.prev ? '<span style="color:var(--good)">new</span>' : x.prev > x.rk ? '<span style="color:var(--good)">▲' + (x.prev - x.rk) + '</span>' : '<span style="color:var(--bad)">▼' + (x.rk - x.prev) + '</span>';
let PW_ALL = false;
function renderRankings(mode, key){ setNav('rankings'); if (mode === 'stats') return anRenderRankStats(key); mode = ['ap', 'coaches', 'power'].includes(mode) ? mode : 'ap';
  let html = pageHead('College basketball · rankings', mode === 'power' ? 'Power rankings' : (POLLS[mode] ? esc(POLLS[mode].name) : 'Polls'), mode === 'power' ? 'The hub’s own rating: points better than an average Division I team on a neutral floor. It starts from last season’s results and leans on this season’s more with every game.' : (POLLS[mode] ? esc(POLLS[mode].week || '') + (POLLS[mode].date ? ' · released ' + esc(fmtDate(String(POLLS[mode].date).slice(0, 10))) : '') : ''));
  html += '<div class="seg" style="margin:0 0 14px">' + [['ap', 'AP Top 25'], ['coaches', 'Coaches poll'], ['power', 'Hub power'], ['stats', 'Team stats']].map(m => '<a href="#/rankings/' + m[0] + '" class="' + (m[0] === mode ? 'on' : '') + '">' + m[1] + '</a>').join('') + '</div>';
  if (mode !== 'power') { const P = POLLS[mode]; if (!P) { view.innerHTML = html + '<div class="note">This poll hasn’t been released yet.</div>'; return; }
    html += '<div class="tblwrap"><table class="tbl"><thead><tr><th class="r">#</th><th>Team</th><th class="r">Record</th><th class="r">Move</th><th class="r">Points</th><th>Conference</th><th class="r">Hub power</th></tr></thead><tbody>'
      + P.ranks.map(x => { const t = team(x.id); return '<tr class="click' + (isFavTeam(x.id) ? ' me' : '') + '" data-href="#/team/' + enc(x.id) + '"><td class="r"><b>' + x.rk + '</b></td><td class="nw">' + logoImg(t) + ' ' + teamLink(x.id, t.short) + '</td><td class="r">' + (recStr(x.id) || esc(x.rec)) + '</td><td class="r">' + mv(x) + '</td><td class="r">' + x.pts + (x.fpv ? ' <span class="dim">(' + x.fpv + ')</span>' : '') + '</td><td>' + esc(confShort(x.id)) + '</td><td class="r">' + (t.prank ? '#' + t.prank : '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    if (P.others && P.others.length) html += '<p class="mini" style="margin-top:10px"><b>Others receiving votes:</b> ' + P.others.slice(0, 30).map(o => esc(tname(o.id)) + ' ' + o.pts).join(', ') + '</p>'; }
  else { const list = POWER.slice(0, PW_ALL ? 400 : 75), rmax = Math.max(1, ...POWER.slice(0, 75).map(t => Math.abs(t.r)));
    html += '<div class="tblwrap"><table class="tbl"><thead><tr><th class="r">#</th><th>Team</th><th>Conference</th><th class="r">Record</th><th class="r">Rating</th><th class="r">AP</th><th class="r">Projected</th></tr></thead><tbody>'
      + list.map(t => { const p = PROJ[t.id]; return '<tr class="click' + (isFavTeam(t.id) ? ' me' : '') + '" data-href="#/team/' + enc(t.id) + '"><td class="r"><b>' + t.prank + '</b></td><td class="nw">' + logoImg(t) + ' ' + teamLink(t.id, t.short) + '</td><td>' + esc(confShort(t.id)) + '</td><td class="r">' + recStr(t.id) + '</td><td class="r">' + JSHViz.bar(t.r, rmax, sgn1(t.r)) + '</td><td class="r">' + (apRank(t.id) || '') + '</td><td class="r">' + (p ? Math.round(p.w) + '-' + Math.round(p.l) : '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    if (!PW_ALL) html += '<div style="text-align:center;margin:14px 0"><button type="button" class="btn" id="pw-all">Show all ' + POWER.length + ' teams</button></div>'; }
  view.innerHTML = html; }
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#pw-all')) { PW_ALL = true; route(); } });

/* ---------- standings ---------- */
function confTeams(cid){ return TEAMS.filter(t => t.conf === cid); }
function confStrength(){ return CONFS.map(c => { const ts = confTeams(c.id); const avg = ts.reduce((s, t) => s + t.r, 0) / (ts.length || 1); return {c, n: ts.length, avg, best: ts.slice().sort((a, b) => b.r - a.r)[0]}; }).filter(x => x.n).sort((a, b) => b.avg - a.avg); }
function renderStandings(cid){ setNav('standings'); if (cid === 'all') return renderConfList(); const fc = team(favId()).conf; cid = CF[cid] ? cid : (CF[fc] ? fc : (CONFS[0] || {}).id);
  /* 12-22 graphics: last five results as dots and a bar under the power rating (JSHViz, sports-hub/polish/viz.js) */
  const formRes = id => G.filter(g => g.played && (g.home === id || g.away === id)).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0).map(g => (g.home === id ? g.hs > g.as : g.as > g.hs) ? 'W' : 'L');
  const rmax = Math.max(1, ...POWER.slice(0, 75).map(t => Math.abs(t.r)));
  const c = CF[cid]; const ts = confTeams(cid).sort((a, b) => { const A = CREC[a.id], B = CREC[b.id]; const pa = A.w + A.l ? A.w / (A.w + A.l) : -1, pb = B.w + B.l ? B.w / (B.w + B.l) : -1; return (pb - pa) || (PROJ[b.id].cw - PROJ[a.id].cw) || (b.r - a.r); });
  let html = pageHead('College basketball · standings', esc(c.name), 'Conference record first, then the hub’s projection of the final conference record (every game left, by the power rating). The projected champion gets the automatic bid in Jamo’s Bracketology until the conference tournament decides it.');
  html += '<div class="seg" style="margin:0 0 14px;flex-wrap:wrap;align-items:center"><select id="st-conf" aria-label="Conference">' + CONFS.slice().sort((a, b) => a.short.localeCompare(b.short)).map(x => '<option value="' + x.id + '"' + (x.id === cid ? ' selected' : '') + '>' + esc(x.short) + '</option>').join('') + '</select><a href="#/standings/all" class="">Every conference</a></div>';
  html += '<div class="tblwrap"><table class="tbl"><thead><tr><th class="r">#</th><th>Team</th><th class="r">Conf</th><th class="r">Overall</th><th class="vz-h">Last 5</th><th class="r">Power</th><th class="r">Proj. conf</th><th class="r">Proj. overall</th><th class="r">AP</th></tr></thead><tbody>'
    + ts.map((t, i) => { const C = CREC[t.id], p = PROJ[t.id]; return '<tr class="click' + (isFavTeam(t.id) ? ' me' : '') + '" data-href="#/team/' + enc(t.id) + '"><td class="r">' + (i + 1) + '</td><td class="nw">' + logoImg(t) + ' ' + teamLink(t.id, t.short) + '</td><td class="r"><b>' + C.w + '-' + C.l + '</b></td><td class="r">' + recStr(t.id) + '</td><td class="vz-c">' + JSHViz.form(formRes(t.id)) + '</td><td class="r">' + JSHViz.bar(t.r, rmax, sgn1(t.r)) + '</td><td class="r">' + Math.round(p.cw) + '-' + Math.round(p.cl) + '</td><td class="r">' + Math.round(p.w) + '-' + Math.round(p.l) + '</td><td class="r">' + (apRank(t.id) || '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  view.innerHTML = html; }
function renderConfList(){ let html = pageHead('College basketball · standings', 'Every conference', 'Ranked by the average power rating of their teams. Tap one for its standings.');
  html += '<div class="tblwrap"><table class="tbl"><thead><tr><th class="r">#</th><th>Conference</th><th class="r">Teams</th><th class="r">Avg. rating</th><th>Best team</th><th class="r">Ranked</th></tr></thead><tbody>'
    + confStrength().map((x, i) => '<tr class="click" data-href="#/standings/' + x.c.id + '"><td class="r">' + (i + 1) + '</td><td><b>' + esc(x.c.short) + '</b></td><td class="r">' + x.n + '</td><td class="r">' + sgn1(x.avg) + '</td><td class="nw">' + (x.best ? logoImg(x.best) + ' ' + esc(x.best.short) : '') + '</td><td class="r">' + (confTeams(x.c.id).filter(t => apRank(t.id)).length || '') + '</td></tr>').join('') + '</tbody></table></div>';
  view.innerHTML = html; }
document.addEventListener('change', e => { if (e.target.id === 'st-conf') location.hash = '#/standings/' + e.target.value; });

/* ---------- teams ---------- */
function renderTeams(){ setNav('teams'); const fc = team(favId()).conf; const list = CONFS.slice().sort((a, b) => (b.id === fc) - (a.id === fc) || a.short.localeCompare(b.short));
  let html = pageHead('College basketball', 'Teams', TEAMS.length + ' Division I teams in ' + CONFS.length + ' conferences. Yours first.');
  list.forEach(c => { const ts = confTeams(c.id).sort((a, b) => a.short.localeCompare(b.short)); if (!ts.length) return;
    html += '<div class="sec"><h2>' + esc(c.short) + '</h2><span class="muted">' + ts.length + ' teams · <a href="#/standings/' + c.id + '">standings</a></span></div><div class="tchips">' + ts.map(t => '<a class="tchip' + (isFavTeam(t.id) ? ' me' : '') + '" href="#/team/' + enc(t.id) + '" style="--tc:' + uiColor(t) + '">' + logoImg(t) + '<span><b>' + esc(t.short) + '</b><small>' + recStr(t.id) + ' · #' + t.prank + '</small></span></a>').join('') + '</div>'; });
  view.innerHTML = html; }

/* ---------- team page ---------- */
function teamGamesOf(id){ return G.filter(g => g.home === id || g.away === id).sort(byTip); }
function renderTeam(id){ setNav('teams'); id = String(id || ''); const t = T[id]; if (!t) { view.innerHTML = '<div class="note">No team found. <a href="#/teams">See every team.</a></div>'; return; }
  const c = CF[t.conf]; const R0 = REC[id], C0 = CREC[id], p = PROJ[id]; const gs = teamGamesOf(id); const nx = gs.find(g => g.live || (!g.played && !g.off));
  let html = backBar('#/teams', '<a href="#/teams">Teams</a>' + (c ? '<span class="dim"> › </span><a href="#/standings/' + c.id + '">' + esc(c.short) + '</a>' : ''));
  html += '<div class="thead hero th-team" style="--team:' + uiColor(t) + '"><div class="bar" style="background:' + uiColor(t) + '"></div>' + (logoOf(t) ? '<img class="thead-wm" src="' + logoOf(t).wm + '" alt="">' : '') + mono(t) + '<div class="ttl"><div class="eyebrow">' + esc(c ? c.name : 'Division I') + '</div><h1>' + esc(t.full) + '</h1><div class="meta"><span>' + R0.w + '-' + R0.l + ' overall</span><span>' + C0.w + '-' + C0.l + ' in conference</span><span>Finished last season rated ' + sgn1(t.pr / .55) + '</span></div></div>'
    + '<div class="ranks"><div class="rb"><div class="v">' + (apRank(id) || '—') + '</div><div class="k">AP</div></div><div class="rb"><div class="v">' + t.prank + '</div><div class="k">Power</div></div><div class="rb"><div class="v">' + Math.round(p.w) + '-' + Math.round(p.l) + '</div><div class="k">Projected</div></div></div></div>';
  html += '<div class="grid g4" style="margin-top:14px">' + JSHViz.tileAdd(tile('Record', R0.w + '-' + R0.l, C0.w + C0.l ? C0.w + '-' + C0.l + ' in the ' + esc(c ? c.short : 'conference') : 'conference play not started'), R0.w + R0.l ? JSHViz.form(gs.filter(g => g.played).map(g => (g.home === id ? g.hs > g.as : g.as > g.hs) ? 'W' : 'L')) : '') + JSHViz.tileAdd(tile('Power rating', sgn1(t.r), '#' + t.prank + ' of ' + TEAMS.length), JSHViz.meter(t.prank, TEAMS.length, 'Power rating')) + tile('Projected finish', Math.round(p.w) + '-' + Math.round(p.l), Math.round(p.cw) + '-' + Math.round(p.cl) + ' in conference') + tile('Bracketology', bracketTag(id), '<a href="#/bracket">the projected field ›</a>') + '</div>';
  html += teamSeasonHTML(id);
  html += anTeamSlot(id);
  html += cbseasonHTML(id);   /* 2026-12-10 Season analytics (p2season.js): game-by-game bars, splits, against the field, surprises; files under the Stats tab */
  if (nx) html += '<div class="sec"><h2>Next up</h2></div><div class="games">' + gameCard(nx) + '</div>';
  html += teamDraftHTML(id);
  html += '<div class="sec"><h2>2026-27 schedule</h2><span class="muted">' + gs.length + ' games · times ' + tzName() + '</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th>Date</th><th>Opponent</th><th>Result</th><th class="r">Win chance</th><th>TV</th></tr></thead><tbody>'
    + gs.map(g => { const home = g.home === id, opp = home ? g.away : g.home; const pw = home ? homeWin(g) : 1 - homeWin(g); const mine = home ? g.hs : g.as, theirs = home ? g.as : g.hs;
      const res = g.played ? '<b style="color:var(--' + (mine > theirs ? 'good' : 'bad') + ')">' + (mine > theirs ? 'W' : 'L') + '</b> ' + mine + '-' + theirs + (g.ot ? ' (OT)' : '') : g.live ? '<span class="livedot"></span>' + mine + '-' + theirs : g.off ? esc(kick(g)) : esc(kick(g));
      return '<tr class="click' + (g.conf ? '' : '') + '" data-href="#/game/' + g.id + '"><td class="nw">' + esc(fmtDate(g.date)) + '</td><td class="nw">' + (g.neutral ? 'vs ' : home ? 'vs ' : '@ ') + logoImg(team(opp)) + ' ' + rk(opp) + teamLink(opp) + (g.conf ? ' <span class="dim">*</span>' : '') + '</td><td class="nw">' + res + '</td><td class="r">' + (g.played || team(opp).other ? '' : pct(pw)) + '</td><td class="dim">' + esc((g.tv || '').split(',')[0]) + '</td></tr>'; }).join('') + '</tbody></table></div><p class="mini">* conference game. Win chances are the hub’s own, from the power rating with home court worth ' + HCA + ' points.</p>';
  html += teamPlayersHTML(id);
  if (c) { const ts = confTeams(c.id).sort((a, b) => PROJ[b.id].cw - PROJ[a.id].cw).slice(0, 8);
    html += '<div class="sec"><h2>' + esc(c.short) + ' race</h2><span class="muted">projected conference records · <a href="#/standings/' + c.id + '">full standings</a></span></div><div class="tblwrap"><table class="tbl"><tbody>' + ts.map((x, i) => '<tr class="click' + (x.id === id ? ' me' : '') + '" data-href="#/team/' + x.id + '"><td class="r">' + (i + 1) + '</td><td class="nw">' + logoImg(x) + ' ' + esc(x.short) + '</td><td class="r">' + CREC[x.id].w + '-' + CREC[x.id].l + '</td><td class="r"><b>' + Math.round(PROJ[x.id].cw) + '-' + Math.round(PROJ[x.id].cl) + '</b> <span class="dim">proj.</span></td></tr>').join('') + '</tbody></table></div>'; }
  view.innerHTML = html; tpsFill(id); anTeamFill(id); teamLeadersFill(id); }

/* ---------- game page ---------- */
/* the hub's own live win chance (sports-hub/polish/winodds.js, 2026-11-10, Jamo picked "Our own live win odds"): woNow for
   a live game, woTag for score rows, woHTML for the line through the game (starts from the hub's pick, margin(g)) */
function woNow(g){ if (!g.live || !window.JSHOdds || team(g.home).other || team(g.away).other) return null; const ph = JSHOdds.now({lg: 'cbb', mu: margin(g), sd: SD, as: g.as, hs: g.hs, per: g.per, det: g.clk}); return {id: ph >= 0.5 ? g.home : g.away, p: Math.max(ph, 1 - ph)}; }
function woTag(g){ const w = woNow(g); return w ? '<span class="wo-tag" title="Hub win chance">' + (team(w.id).ab ? '<span class="cb-wt">' + esc(team(w.id).short || tname(w.id)) + '</span><span class="cb-ab">' + esc(team(w.id).ab) + '</span>' : esc(tname(w.id))) + ' ' + JSHOdds.pc(w.p) + '</span>' : ''; }
function woHTML(g){ if (!(g.played || g.live) || !window.JSHOdds) return ''; const a = team(g.away), h = team(g.home); return '<div class="wo" data-lg="cbb" data-id="' + esc(g.id) + '" data-mu="' + margin(g).toFixed(2) + '" data-sd="' + SD + '"' + (g.live ? ' data-live="1"' : '') + ' data-a="' + esc(a.short) + '" data-h="' + esc(h.short) + '" data-an="' + esc(a.short || a.full) + '" data-hn="' + esc(h.short || h.full) + '" data-ac="' + esc(uiColor(a)) + '" data-hc="' + esc(uiColor(h)) + '"></div>'; }
/* Follow a game (sports-hub/polish/follow.js, 2026-11-10): what the Follow button needs to know about a game */
window.JSH_GAME = function(id){ const g = GI[id]; if (!g) return null; const a = team(g.away), h = team(g.home); const la = logoOf(a), lh = logoOf(h); return {lg: 'cbb', eid: String(g.id), gid: String(g.id), live: !!(g.live && LIVE.last && Date.now() - LIVE.last < 90000), as: g.as, hs: g.hs, det: g.clk, per: g.per, a: a.short || a.full, h: h.short || h.full, an: a.full || a.short, hn: h.full || h.short, ac: uiColor(a), hc: uiColor(h), al: la ? la.icon : '', hl: lh ? lh.icon : '', mu: +margin(g).toFixed(2), sd: SD, href: '/cbb/#/game/' + encodeURIComponent(g.id), ln: (g.spread==null||isNaN(g.spread))?null:-g.spread, done: !!g.played, d: String(g.date||'')}; }; /* 2026-12-10 season badges (Jamo: "Update the hub some more"): this team's played games for /sports/badges.js, which turns them into earned badges on the team page. Every badge comes from these scores; nothing else is read. */ window.JSH_SEASON = function(id){ id = String(id || ''); if (!T[id]) return null; return {lg: 'cbb', games: teamGamesOf(id).filter(g => g.played).map(g => { const home = g.home === id; const oid = home ? g.away : g.home; const o = team(oid); const r = REC[oid]; let ats = null; if (g.spread != null && !isNaN(g.spread)) { const m = (g.hs - g.as) + g.spread; ats = m === 0 ? 'P' : ((m > 0) === home ? 'W' : 'L'); } return {d: g.date, home, neutral: !!g.neutral, opp: o.short || o.full || o.loc || 'Opponent', rk: apRank(oid) || 0, ow: r ? r.w : 0, ol: r ? r.l : 0, pf: home ? g.hs : g.as, pa: home ? g.as : g.hs, ats}; })}; };
function renderGame(id){ setNav('scores'); const g = GI[id]; if (!g) { view.innerHTML = '<div class="note">Game not found. <a href="#/scores">Back to the scoreboard.</a></div>'; return; }
  const a = team(g.away), h = team(g.home); const ws = winnerSide(g); const done = g.played || g.live; const p = homeWin(g); const both = !a.other && !h.other;
  const side = (t, x) => '<div class="side' + (x === 'h' ? ' home' : '') + '"><a class="monolink" href="' + (t.other ? '#/scores' : '#/team/' + enc(t.id)) + '">' + mono(t) + '</a><div><div class="nm">' + rk(t.id) + (t.other ? esc(t.short || t.full) : '<a href="#/team/' + enc(t.id) + '">' + esc(t.short || t.full) + '</a>') + '</div><div class="rec">' + (t.other ? 'outside Division I' : recStr(t.id) + ' · ' + esc(confShort(t.id))) + '</div></div></div>';
  let html = backBar('#/scores/' + g.date, '<a href="#/scores/' + g.date + '">' + esc(fmtDate(g.date)) + '</a>');
  const gp = both && !done ? JSHViz.pre(p) : {cls: '', st: ''};   /* 12-23: before tip-off the header shows each side’s win chance (phones) */
  html += '<div class="ghead' + gp.cls + '" style="background:linear-gradient(100deg,color-mix(in srgb,' + uiColor(a) + ' 30%,var(--surface)) 0%,var(--surface) 40%,var(--surface) 60%,color-mix(in srgb,' + uiColor(h) + ' 30%,var(--surface)) 100%)' + gp.st + '">' + side(a, 'a')
    + '<div class="mid">' + (done ? '<div class="sc">' + scoreSpan(g, 'a', g.as, ws === 'a' ? 'w' : '') + ' <span class="dim">–</span> ' + scoreSpan(g, 'h', g.hs, ws === 'h' ? 'w' : '') + '</div><div class="when">' + (g.played ? 'Final' + (g.ot ? '/' + (g.ot > 1 ? g.ot : '') + 'OT' : '') : '<span class="livedot"></span>' + esc(g.clk || 'Live')) + '</div>' : '<div class="sc" style="font-size:26px">' + esc(kick(g)) + '</div><div class="when">' + esc(fmtDateLong(g.date)) + '</div>')
    + '<div class="dim" style="margin-top:6px">' + (g.neutral ? 'Neutral site' : esc(tname(g.away)) + ' at ' + esc(tname(g.home))) + (g.tv ? ' · ' + esc(g.tv) : '') + '</div>' + (g.note ? '<div class="dim">' + esc(g.note) + '</div>' : '') + '</div>' + side(h, 'h') + '</div>';
  html += '<div id="gpbp"></div>';
  if (both) { const m = margin(g); const fav = m >= 0 ? g.home : g.away;
    html += '<div class="grid g3" style="margin-top:14px">' + tile('Model', esc(tname(fav)) + ' by ' + num1(Math.abs(m)), pct(m >= 0 ? p : 1 - p) + ' to win' + (g.neutral ? ' · neutral floor' : ' · home court ' + HCA)) + tile('Line', g.spread != null ? esc(spreadText(g)) : '—', g.total != null ? 'total ' + g.total : 'no line posted yet') + tile('Power', sgn1(a.r) + ' / ' + sgn1(h.r), esc(a.short) + ' #' + a.prank + ' · ' + esc(h.short) + ' #' + h.prank) + '</div>';
    if (g.spread != null && !g.played) { const edge = -g.spread - m; html += '<p class="mini" style="margin-top:8px">The model and the market ' + (Math.abs(edge) < 1.5 ? 'agree within a point and a half.' : 'differ by ' + num1(Math.abs(edge)) + ' points: the model likes ' + esc(tname(edge > 0 ? g.away : g.home)) + ' more than the line does.') + '</p>'; } }
  if (both) html += woHTML(g);
  html += anGameSlot(g);
  html += '<div class="gn-links"><a class="btn gn-open" href="#/gamenight/' + enc(g.id) + '">Game night screen &rsaquo;</a></div>';
  html += gameDraftHTML(g);
  html += '<div id="gshot">' + (done ? csHTML(g) : '') + '</div>'; // shot charts (p2shot.js, 2026-12-03)
  html += '<div id="gbox"></div>';
  const form = id2 => { const gs = teamGamesOf(id2).filter(x => x.played).slice(-5); return gs.length ? gs.map(x => { const home = x.home === id2; const won = home ? x.hs > x.as : x.as > x.hs; return '<span class="pill ' + (won ? 'good' : 'bad') + '" title="' + esc(fmtDate(x.date) + ' ' + (home ? 'vs ' : 'at ') + tname(home ? x.away : x.home)) + '">' + (won ? 'W' : 'L') + '</span>'; }).join(' ') : '<span class="dim">no games yet</span>'; };
  if (both) html += '<div class="sec"><h2>Form</h2><span class="muted">last five</span></div><div class="grid g2"><div class="card"><div class="bd">' + logoImg(a) + ' <b>' + esc(a.short) + '</b> &nbsp;' + form(a.id) + '</div></div><div class="card"><div class="bd">' + logoImg(h) + ' <b>' + esc(h.short) + '</b> &nbsp;' + form(h.id) + '</div></div></div>';
  view.innerHTML = html; bbFill(g); if (done) { if (BB_SUM[g.id]) boxFill(g); loadBox(g); } anGameFill(g); }
/* the box score from the live relay (ESPN's summary, trimmed): team stats and every player's line */
/* 12-30: the answer already in hand is drawn with the page (it used to empty the box score and fill it again on every refresh) */
async function boxGet(g, fresh){ if (!LIVE.on) return null; try { const r = await (window.jshGet || fetch)(LIVE_API + '/game?event=' + enc(g.id), {cache: 'no-store', max: fresh ? 0 : 8000}); if (!r.ok) return null; return BB_SUM[g.id] = await r.json(); } catch (e) { return null; } }
async function loadBox(g){ const el = $('#gbox'); if (!el) return; const o = BB_SUM[g.id], j = await boxGet(g); if (!j || !document.body.contains(el) || (el.firstChild && window.jshSame && jshSame(o, j))) return; const drawn = !!el.firstChild; bbFill(g); csFill(g); boxFill(g, el); if (window.jshDrawn && !drawn) jshDrawn(); }
function boxFill(g, box){ const el = box || $('#gbox'), j = BB_SUM[g.id]; if (!el || !j) return; try { const teams = j.teams || []; if (!teams.length) return;
    el.innerHTML = '<div class="sec"><h2>Box score</h2><span class="muted">from ESPN</span></div>' + teams.map(tb => { const t = team(tb.id); const cols = tb.labels || []; const show = ['MIN', 'PTS', 'REB', 'AST', 'FG', '3PT', 'FT', 'STL', 'BLK', 'TO']; const ix = show.map(s => cols.indexOf(s));
      return '<div class="card" style="margin-bottom:12px"><div class="hd"><h3>' + logoImg(t) + ' ' + esc(t.short || tb.name || '') + '</h3><span class="mini">' + esc(tb.line || '') + '</span></div><div class="tblwrap" style="border:0"><table class="tbl"><thead><tr><th>Player</th>' + show.map((s, i) => ix[i] >= 0 ? '<th class="r">' + s + '</th>' : '').join('') + '</tr></thead><tbody>'
        + (tb.players || []).map(pl => '<tr><td class="nw">' + esc(pl.n) + (pl.st ? ' <span class="dim">' + esc(pl.pos || '') + '</span>' : '') + '</td>' + show.map((s, i) => ix[i] >= 0 ? '<td class="r">' + esc((pl.s || [])[ix[i]] == null ? '' : pl.s[ix[i]]) + '</td>' : '').join('') + '</tr>').join('') + '</tbody></table></div></div>'; }).join('');
  } catch (e) { /* no box score yet */ } }

/* ---------- settings ---------- */
function renderSettings(){ setNav('settings'); const segs = (k, opts) => '<div class="seg" data-set="' + k + '">' + opts.map(o => '<button type="button" data-v="' + o[0] + '" class="' + (String(SETTINGS[k]) === o[0] ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</div>';
  let html = pageHead('CBB Hardwood', 'Settings', 'Saved on this device. Light or dark and the time zone carry over to the college football, NFL and NBA pages too.');
  html += '<div class="card"><div class="bd" style="display:grid;gap:16px">'
    + '<div><div class="lbl" style="margin-bottom:6px">Theme</div>' + segs('theme', [['auto', 'Match my device'], ['light', 'Light'], ['dark', 'Dark']]) + '</div>'
    + '<div><div class="lbl" style="margin-bottom:6px">Your team</div><select id="set-fav">' + (SETTINGS.fav ? '' : '<option value="" selected>Choose a team</option>') + TEAMS.slice().sort((a, b) => a.short.localeCompare(b.short)).map(t => '<option value="' + t.id + '"' + (SETTINGS.fav && t.id === SETTINGS.fav ? ' selected' : '') + '>' + esc(t.full) + '</option>').join('') + '</select></div>'
    + '<div><div class="lbl" style="margin-bottom:6px">Time zone</div>' + segs('tz', [['ET', 'Eastern'], ['CT', 'Central'], ['MT', 'Mountain'], ['PT', 'Pacific']]) + '</div>'
    + '<div><div class="lbl" style="margin-bottom:6px">Score strip under the header</div>' + segs('ticker', [['on', 'On'], ['off', 'Off']]) + '</div>'
    + '<div><div class="lbl" style="margin-bottom:6px">Color pages in your team’s colors</div>' + segs('tint', [['true', 'Yes'], ['false', 'No']]) + '</div></div></div>';
  view.innerHTML = html; }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-set] [data-v]'); if (!b) return; const k = b.closest('[data-set]').dataset.set; let v = b.dataset.v; if (v === 'true') v = true; else if (v === 'false') v = false; SETTINGS[k] = v; saveSettings(); applyTheme(); route(); });
document.addEventListener('change', e => { if (e.target.id === 'set-fav') { if (!e.target.value) return; SETTINGS.fav = e.target.value; saveSettings(); recalcProj(); route(); toast('Your team: ' + team(SETTINGS.fav).full); } });
/* ---------- Jamo's Bracketology (2026-11-01, Jamo: "include a fun March Madness Bracket Predictor. Jamo's Bracketology") ----------
   #/bracket        the projected field of 68 if the season ended today: seed lines, the bubble, bids by conference
   #/bracket/mine   Jamo's bracket: pick every game (tap a team), or fill it with the favorites or a simulation
   #/bracket/odds   every team's chance to reach each round, from 10,000 simulated tournaments of the projected field
   How the field is picked (the hub's own method, nothing official):
   - automatic bids: each conference's projected champion (best projected conference record, ties to the power rating);
     once a conference tournament final is played, its winner
   - at-large: the best remaining teams by a selection score - the power rating, plus a little for record and for wins over
     teams in the hub's top 50 (both count for more as the season goes on)
   - seeds: the 68 by selection score on the usual S-curve across four regions; the last four at-large teams and the four
     lowest automatic qualifiers play First Four games for 11 and 16 seeds
   Win chances: the power rating difference on a neutral floor, spread 11 points. */
const REGIONS = ['East', 'South', 'Midwest', 'West'];
const PAIRS = [[1, 16], [8, 9], [5, 12], [4, 13], [6, 11], [3, 14], [7, 10], [2, 15]];
const ROUND_NAMES = ['Round of 64', 'Round of 32', 'Sweet 16', 'Elite Eight', 'Final Four', 'Championship'];
function top50Wins(id){ const top = new Set(POWER.slice(0, 50).map(t => t.id)); let n = 0; G.forEach(g => { if (!g.played) return; if (g.home === id && g.hs > g.as && top.has(g.away)) n++; if (g.away === id && g.as > g.hs && top.has(g.home)) n++; }); return n; }
function selScore(id){ const t = T[id], r = REC[id]; const gp = r.w + r.l; const k = Math.min(1, gp / 20); return t.r + k * ((r.w - r.l) * .35 + top50Wins(id) * .8); }
/* a conference tournament final already played names its champion */
function confChamp(cid){ const g = G.filter(x => x.played && /tournament/i.test(x.note || '') && /final|championship/i.test(x.note || '') && !/semi|quarter/i.test(x.note || '') && team(x.home).conf === cid && team(x.away).conf === cid).sort(byTip).pop(); return g ? (g.hs > g.as ? g.home : g.away) : null; }
let FIELD_CACHE = null;
function projectField(){ if (FIELD_CACHE) return FIELD_CACHE; const S = {}; TEAMS.forEach(t => { S[t.id] = selScore(t.id); });
  const auto = []; CONFS.forEach(c => { const ts = confTeams(c.id); if (ts.length < 6) return; const champ = confChamp(c.id); const pick = champ ? T[champ] : ts.slice().sort((a, b) => (PROJ[b.id].cw - PROJ[a.id].cw) || (b.r - a.r))[0]; if (pick) auto.push({id: pick.id, cid: c.id, decided: !!champ}); });
  const autoIds = new Set(auto.map(x => x.id)); const nAt = 68 - auto.length;
  const pool = TEAMS.filter(t => !autoIds.has(t.id)).sort((a, b) => S[b.id] - S[a.id]);
  const atl = pool.slice(0, nAt).map(t => t.id), bubble = pool.slice(nAt, nAt + 8).map(t => t.id);
  const all = auto.map(x => x.id).concat(atl).sort((a, b) => S[b] - S[a]);
  const lastIn = atl.slice(-4), lowAuto = auto.map(x => x.id).sort((a, b) => S[a] - S[b]).slice(0, 4);
  const ff = new Set(lastIn.concat(lowAuto)); const main = all.filter(id => !ff.has(id));
  /* seed lines: 4 per line; line 11 and line 16 each hold two teams and two First Four slots */
  const lines = []; let i = 0; for (let s = 1; s <= 16; s++) { const take = s === 11 || s === 16 ? 2 : 4; const row = main.slice(i, i + take); i += take; if (s === 11) row.push({ff: lastIn.slice(0, 2)}, {ff: lastIn.slice(2, 4)}); if (s === 16) row.push({ff: lowAuto.slice(0, 2)}, {ff: lowAuto.slice(2, 4)}); lines.push(row); }
  /* S-curve: odd lines left to right, even lines right to left */
  const R = REGIONS.map(() => ({})); lines.forEach((row, li) => { const order = li % 2 ? [3, 2, 1, 0] : [0, 1, 2, 3]; row.forEach((x, k) => { R[order[k]][li + 1] = x; }); });
  FIELD_CACHE = {at: AS_OF, auto, autoIds: [...autoIds], atl, lastIn, firstOut: bubble.slice(0, 4), nextOut: bubble.slice(4, 8), regions: R, S, lines}; return FIELD_CACHE; }
const slotIds = x => x && x.ff ? x.ff : x ? [x] : [];
const seedOf = (F, id) => { for (let r = 0; r < 4; r++) for (const s in F.regions[r]) if (slotIds(F.regions[r][s]).includes(id)) return {r, s: +s}; return null; };
function bracketTag(id){ const F = projectField(); const so = seedOf(F, id); if (so) return so.s + ' seed · ' + REGIONS[so.r]; if (F.firstOut.includes(id)) return 'First four out'; if (F.nextOut.includes(id)) return 'Next four out'; return 'Not in the field'; }

/* ---------- the bracket structure: First Four, then 63 games ---------- */
function bracketGames(F){ const games = {};
  /* First Four: keys ff-<region>-<seed> */
  F.regions.forEach((R, r) => { for (const s in R) if (R[s] && R[s].ff) games['ff-' + r + '-' + s] = {k: 'ff-' + r + '-' + s, round: -1, r, seeds: [+s, +s], teams: R[s].ff.slice()}; });
  F.regions.forEach((R, r) => { PAIRS.forEach((p, i) => { games['r' + r + '-0-' + i] = {k: 'r' + r + '-0-' + i, round: 0, r, i, srcs: p.map(s => R[s] && R[s].ff ? {ff: 'ff-' + r + '-' + s, seed: s} : {team: R[s], seed: s})}; });
    for (let rd = 1; rd < 4; rd++) for (let i = 0; i < 8 >> rd; i++) games['r' + r + '-' + rd + '-' + i] = {k: 'r' + r + '-' + rd + '-' + i, round: rd, r, i, srcs: [{g: 'r' + r + '-' + (rd - 1) + '-' + 2 * i}, {g: 'r' + r + '-' + (rd - 1) + '-' + (2 * i + 1)}]}; });
  games['f4-0'] = {k: 'f4-0', round: 4, srcs: [{g: 'r0-3-0'}, {g: 'r1-3-0'}]}; games['f4-1'] = {k: 'f4-1', round: 4, srcs: [{g: 'r2-3-0'}, {g: 'r3-3-0'}]};
  games['ch'] = {k: 'ch', round: 5, srcs: [{g: 'f4-0'}, {g: 'f4-1'}]}; return games; }
/* who stands in a slot, given the picks so far (null when an earlier game isn't picked yet) */
function slotTeam(GM, src, picks){ if (src.team) return src.team; if (src.ff) return picks[src.ff] || null; if (src.g) return picks[src.g] || null; return null; }
function seedIn(F, id){ const so = seedOf(F, id); return so ? so.s : ''; }

/* ---------- Jamo's bracket (saved on this device with the field it was made from) ---------- */
let MYB = lsGet('cbb-bracket', null);
function myField(){ if (!MYB || !MYB.field) { MYB = {field: JSON.parse(JSON.stringify(projectField())), picks: {}, made: Date.now()}; delete MYB.field.S; saveMyb(); } return MYB.field; }
function saveMyb(){ lsSet('cbb-bracket', MYB); }
function clearAfter(GM, key, picks){ /* a changed pick removes later picks that leaned on the team that's now out */
  Object.values(GM).forEach(g => { if (!g.srcs || !picks[g.k]) return; const ids = g.srcs.map(s => slotTeam(GM, s, picks)); if (!ids.includes(picks[g.k])) { delete picks[g.k]; clearAfter(GM, g.k, picks); } }); }
const pWin = (a, b) => winVs(a, b);
function fillBracket(mode){ const F = myField(); const GM = bracketGames(F); const picks = {}; const order = Object.values(GM).sort((x, y) => x.round - y.round);
  order.forEach(g => { const ids = g.teams ? g.teams : g.srcs.map(s => slotTeam(GM, s, picks)); if (!ids[0] || !ids[1]) return; const p = pWin(ids[0], ids[1]); picks[g.k] = mode === 'chalk' ? (p >= .5 ? ids[0] : ids[1]) : (Math.random() < p ? ids[0] : ids[1]); });
  MYB.picks = picks; saveMyb(); }
/* 10,000 tournaments of the projected field: how far each team gets */
let ODDS = null;
function simOdds(){ if (ODDS && ODDS.at === AS_OF) return ODDS; const F = projectField(); const GM = bracketGames(F); const order = Object.values(GM).sort((x, y) => x.round - y.round); const N = 10000; const reach = {};
  const bump = (id, rd) => { (reach[id] = reach[id] || [0, 0, 0, 0, 0, 0, 0])[rd]++; };
  for (let n = 0; n < N; n++) { const picks = {}; order.forEach(g => { const ids = g.teams ? g.teams : g.srcs.map(s => slotTeam(GM, s, picks)); const w = Math.random() < pWin(ids[0], ids[1]) ? ids[0] : ids[1]; picks[g.k] = w; if (g.round >= 0) bump(w, g.round + 1); });
    order.filter(g => g.round === 0).forEach(g => g.srcs.forEach(s => { const id = slotTeam(GM, s, picks); if (id) bump(id, 0); })); }
  const rows = Object.keys(reach).map(id => ({id, p: reach[id].map(v => v / N)})); ODDS = {at: AS_OF, rows}; return ODDS; }

/* ---------- page ---------- */
const BR_TABS = [['field', 'Projected field'], ['mine', 'My bracket'], ['odds', 'Title odds']];
function renderBracket(tab, sub){ setNav('bracket'); tab = BR_TABS.some(t => t[0] === tab) ? tab : 'field';
  const F = projectField(); const gp = G.filter(g => g.played).length;
  let html = '<section class="brh"><div class="brh-in"><div class="brh-eb">Jamo’s Bracketology · 2027 NCAA Tournament</div><h1>Jamo’s <b>Bracketology</b></h1><p>' + (tab === 'mine' ? 'Your bracket: tap a team to send it on. Picks save on this device.' : 'The field of 68 if the season ended today, by the hub’s own math' + (gp < 200 ? ' (early: it leans on last season’s ratings until more games are played)' : '') + '. Selection Sunday is March 14, 2027.') + '</p>'
    + '<div class="brh-tabs">' + BR_TABS.map(t => '<a href="#/bracket/' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</a>').join('') + '</div></div></section>';
  if (tab === 'field') html += fieldHTML(F); else if (tab === 'mine') html += mineHTML(sub); else html += oddsHTML();
  view.innerHTML = html; }
const brTeam = (F, id, opts) => { const t = team(id); return '<span class="brt' + (isFavTeam(id) ? ' me' : '') + '">' + logoImg(t) + '<a href="#/team/' + enc(id) + '">' + esc(t.short) + '</a>' + (opts && opts.rec ? ' <span class="dim">' + recStr(id) + '</span>' : '') + (F.autoIds.includes(id) ? ' <span class="aq" title="automatic bid: projected ' + esc(confShort(id)) + ' champion">AQ</span>' : '') + '</span>'; };
function fieldHTML(F){ let h = '';
  const mine = [favId()].map(id => '<div class="tile"><div class="lbl">' + esc(team(id).short) + '</div><div class="val sm">' + esc(bracketTag(id)) + '</div><div class="sub">#' + team(id).prank + ' in the power rating · ' + recStr(id) + '</div></div>').join('');
  h += '<div class="grid" style="margin-top:14px">' + mine + '</div>';
  h += '<div class="sec"><h2>Seed list</h2><span class="muted">S-curve · AQ = automatic bid</span></div><div class="tblwrap"><table class="tbl brlines"><thead><tr><th class="r">Seed</th><th>' + REGIONS.join('</th><th>') + '</th></tr></thead><tbody>'
    + F.lines.map((row, li) => '<tr><td class="r"><b>' + (li + 1) + '</b></td>' + REGIONS.map((_, r) => { const x = F.regions[r][li + 1]; return '<td class="nw">' + (x && x.ff ? '<span class="ffpair"><span class="ffl">First Four</span>' + x.ff.map(id => brTeam(F, id)).join('<span class="dim"> / </span>') + '</span>' : x ? brTeam(F, x, {rec: true}) : '') + '</td>'; }).join('') + '</tr>').join('') + '</tbody></table></div>';
  const list = (title, ids, cls) => '<div class="card ' + (cls || '') + '"><div class="hd"><h3>' + title + '</h3></div><div class="bd brlist">' + ids.map(id => '<div>' + brTeam(F, id, {rec: true}) + '<span class="dim">#' + team(id).prank + ' · ' + esc(confShort(id)) + '</span></div>').join('') + '</div></div>';
  h += '<div class="sec"><h2>The bubble</h2><span class="muted">the last at-large teams in, and the first ones left out</span></div><div class="grid g3">' + list('Last four in', F.lastIn, 'bub-in') + list('First four out', F.firstOut, 'bub-out') + list('Next four out', F.nextOut, 'bub-out') + '</div>';
  const per = {}; F.autoIds.concat(F.atl).forEach(id => { const c = team(id).conf; (per[c] = per[c] || []).push(id); });
  const multi = Object.keys(per).filter(c => per[c].length > 1).sort((a, b) => per[b].length - per[a].length);
  h += '<div class="sec"><h2>Bids by conference</h2><span class="muted">' + multi.length + ' leagues with more than one</span></div><div class="tblwrap"><table class="tbl"><tbody>' + multi.map(c => '<tr><td class="nw"><b>' + esc((CF[c] || {}).short || c) + '</b></td><td class="r"><b>' + per[c].length + '</b></td><td>' + per[c].sort((a, b) => F.S[b] - F.S[a]).map(id => esc(team(id).short) + ' <span class="dim">(' + seedIn(F, id) + ')</span>').join(', ') + '</td></tr>').join('') + '</tbody></table></div>';
  h += '<p class="mini" style="margin-top:12px">How it’s built: each conference’s projected champion takes the automatic bid (a played conference tournament final settles it). The best remaining teams by the hub’s selection score - the power rating, plus a little for record and for wins over the hub’s top 50 as the season goes on - take the at-large spots. Seeds follow the S-curve. The real committee also weighs the NET and quadrant wins and keeps conference teams apart early; this is Jamo’s version.</p>';
  h += '<div style="margin:16px 0"><a class="btn primary" href="#/bracket/mine">Fill out my bracket ›</a></div>';
  return h; }
function oddsHTML(){ const O = simOdds(); const F = projectField(); const rows = O.rows.slice().sort((a, b) => b.p[6] - a.p[6] || b.p[4] - a.p[4]).slice(0, 40);
  return '<div class="sec"><h2>Title odds</h2><span class="muted">10,000 simulated tournaments of today’s projected field</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th>Team</th><th class="r">Seed</th><th class="r">Round of 32</th><th class="r">Sweet 16</th><th class="r">Elite Eight</th><th class="r">Final Four</th><th class="r">Title game</th><th class="r">Champion</th></tr></thead><tbody>'
    + rows.map(x => '<tr class="click' + (isFavTeam(x.id) ? ' me' : '') + '" data-href="#/team/' + x.id + '"><td class="nw">' + brTeam(F, x.id) + '</td><td class="r">' + seedIn(F, x.id) + ' <span class="dim">' + (seedOf(F, x.id) ? REGIONS[seedOf(F, x.id).r].slice(0, 2) : '') + '</span></td>' + [1, 2, 3, 4, 5, 6].map(k => '<td class="r">' + pct(x.p[k]) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>'
    + [favId()].filter(id => !rows.some(x => x.id === id)).map(id => { const x = O.rows.find(y => y.id === id); return '<p class="mini">' + esc(team(id).short) + ': ' + (x ? pct(x.p[3]) + ' to reach the Sweet 16, ' + pct(x.p[6]) + ' to win it all.' : 'not in today’s projected field.') + '</p>'; }).join(''); }

let BR_REG = 0;
function mineHTML(sub){ const F = myField(); const GM = bracketGames(F); const picks = MYB.picks; if (sub != null && /^[0-5]$/.test(sub)) BR_REG = +sub;
  const done = Object.keys(picks).length, total = Object.keys(GM).length; const champ = picks.ch;
  const fresh = JSON.stringify(projectField().regions) === JSON.stringify(F.regions);
  let h = '<div class="br-tools"><button type="button" class="btn" data-br="chalk">Fill with the favorites</button><button type="button" class="btn" data-br="sim">Simulate it</button><button type="button" class="btn" data-br="clear">Clear picks</button>' + (fresh ? '' : '<button type="button" class="btn primary" data-br="latest" title="Your bracket uses the field from ' + esc(new Date(MYB.made).toLocaleDateString()) + '">Use today’s projected field</button>') + '<span class="mini">' + done + ' of ' + total + ' games picked</span></div>';
  if (champ) h += '<div class="br-champ" style="--tc:' + uiColor(team(champ)) + '">' + mono(team(champ)) + '<div><div class="brh-eb">Your national champion</div><b>' + esc(team(champ).full) + '</b><div class="dim">' + seedIn(F, champ) + ' seed · ' + esc(REGIONS[(seedOf(F, champ) || {r: 0}).r]) + ' · the model gave them ' + pct(((simOdds().rows.find(x => x.id === champ) || {p: []}).p[6]) || 0) + ' before the first tip</div></div></div>';
  h += '<div class="seg br-regs" style="margin:12px 0;flex-wrap:wrap">' + REGIONS.map((r, i) => '<a href="#/bracket/mine/' + i + '" class="' + (BR_REG === i ? 'on' : '') + '">' + r + '</a>').join('') + '<a href="#/bracket/mine/4" class="' + (BR_REG === 4 ? 'on' : '') + '">Final Four</a><a href="#/bracket/mine/5" class="' + (BR_REG === 5 ? 'on' : '') + '">First Four</a></div>';
  const box = g => { const ids = g.teams ? g.teams : g.srcs.map(s => slotTeam(GM, s, picks)); const p = ids[0] && ids[1] ? pWin(ids[0], ids[1]) : null;
    return '<div class="brg' + (picks[g.k] ? ' picked' : '') + '">' + [0, 1].map(k => { const id = ids[k]; if (!id) return '<div class="brs empty"><span class="dim">' + (g.srcs && g.srcs[k] && g.srcs[k].ff ? 'First Four winner' : 'Winner of an earlier game') + '</span></div>';
      const t = team(id); const on = picks[g.k] === id, out = picks[g.k] && !on; return '<button type="button" class="brs' + (on ? ' on' : '') + (out ? ' out' : '') + (isFavTeam(id) ? ' me' : '') + '" data-pick="' + g.k + '" data-id="' + id + '" style="--tc:' + uiColor(t) + '"><span class="brsd">' + seedIn(F, id) + '</span>' + logoImg(t) + '<span class="brn">' + esc(t.short) + '</span><span class="brp">' + (p == null ? '' : pct(k ? 1 - p : p)) + '</span></button>'; }).join('') + '</div>'; };
  if (BR_REG < 4) { const r = BR_REG; h += '<div class="brcols">' + [0, 1, 2, 3].map(rd => '<div class="brcol"><div class="brcol-h">' + ROUND_NAMES[rd] + '</div><div class="brcol-g">' + Object.values(GM).filter(g => g.r === r && g.round === rd).sort((a, b) => a.i - b.i).map(box).join('') + '</div></div>').join('') + '</div>'; }
  else if (BR_REG === 4) h += '<div class="brcols f4"><div class="brcol"><div class="brcol-h">Final Four · ' + REGIONS[0] + ' vs ' + REGIONS[1] + '</div>' + box(GM['f4-0']) + '</div><div class="brcol"><div class="brcol-h">Final Four · ' + REGIONS[2] + ' vs ' + REGIONS[3] + '</div>' + box(GM['f4-1']) + '</div><div class="brcol"><div class="brcol-h">National championship</div>' + box(GM['ch']) + '</div></div>';
  else h += '<div class="brcols f4">' + Object.values(GM).filter(g => g.round === -1).map(g => '<div class="brcol"><div class="brcol-h">' + REGIONS[g.r] + ' · for the ' + g.seeds[0] + ' seed</div>' + box(g) + '</div>').join('') + '</div>';
  h += '<p class="mini" style="margin-top:12px">Win chances are the hub’s, for a neutral floor. “Simulate it” rolls every game by those chances, so upsets happen about as often as they should. Your bracket keeps the field it was made with; when the projection changes, “Use today’s projected field” starts over with the new one.</p>';
  return h; }
document.addEventListener('click', e => { const t = e.target.closest ? e.target : null; if (!t) return;
  const b = t.closest('[data-pick]'); if (b) { const F = myField(); const GM = bracketGames(F); const k = b.dataset.pick, id = b.dataset.id; if (MYB.picks[k] === id) delete MYB.picks[k]; else MYB.picks[k] = id; clearAfter(GM, k, MYB.picks); saveMyb();
    const y = window.scrollY; renderBracket('mine'); window.scrollTo(0, y); if (k === 'ch' && MYB.picks.ch) celebrate(); return; }
  const a = t.closest('[data-br]'); if (a) { const m = a.dataset.br; if (m === 'clear') { MYB.picks = {}; saveMyb(); } else if (m === 'latest') { MYB = null; myField(); } else { fillBracket(m === 'chalk' ? 'chalk' : 'sim'); if (m === 'sim') toast('Simulated: ' + team(MYB.picks.ch).short + ' cut down the nets'); }
    const y = window.scrollY; renderBracket('mine'); window.scrollTo(0, y); if (m === 'sim' || m === 'chalk') celebrate(); } });
/* confetti in the champion's colors */
function celebrate(){ if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const c = MYB && MYB.picks.ch && team(MYB.picks.ch); if (!c) return; const cols = [uiColor(c), c.alt || '#ffffff', '#ffd54a', '#ffffff'];
  for (let i = 0; i < 70; i++) { const p = document.createElement('div'); p.style.cssText = 'position:fixed;left:50%;top:30%;width:8px;height:12px;border-radius:2px;z-index:9999;pointer-events:none;background:' + cols[i % cols.length]; document.body.appendChild(p);
    const ang = Math.random() * Math.PI * 2, v = 200 + Math.random() * 380; const an = p.animate([{transform: 'translate(-50%,0) rotate(0)', opacity: 1}, {transform: 'translate(' + Math.cos(ang) * v + 'px,' + (Math.sin(ang) * v + 420) + 'px) rotate(' + (Math.random() * 900 - 450) + 'deg)', opacity: 0}], {duration: 1500 + Math.random() * 900, easing: 'cubic-bezier(.2,.7,.4,1)'}); an.onfinish = () => p.remove(); } }
/* ---------- TV guide (2026-11-01, Jamo: "TV GUIDE FOR CBB"): each night's televised college games laid out by network and
   tip-off, in the same neon control-room look as the NBA and college football guides (ported from ../nba-hub/p2tv.js; the
   styles come with p1.html, scoped to body.tvmode). Broadcast and cable networks go on the grid. A busy night has 150 games
   and most stream (ESPN+, conference channels) or have no TV listed, so those lists show your teams and ranked games first
   and fold the rest away. ---------- */
const TV_SLOT = 120;   // minutes a college game holds its network on the grid (the usual 2-hour broadcast window)
const TV_TRIM = 20;    // a network's next game may tip this much before that window closes; the earlier block is cut short instead of opening a lane
/* networks drawn on the grid, top to bottom: key, full name, wordmark (styles in p1.html) */
const TV_NETS = [
  ['ABC', 'ABC', '<span class="nw-abc">abc</span>'],
  ['CBS', 'CBS', '<span class="nw-cbs"><svg viewBox="0 0 26 16" aria-hidden="true"><ellipse cx="13" cy="8" rx="11.6" ry="6.6" fill="none" stroke="currentColor" stroke-width="2.6"/><circle cx="13" cy="8" r="4.1" fill="currentColor"/></svg>CBS</span>'],
  ['FOX', 'FOX', '<span class="nw-fox">FOX</span>'],
  ['NBC', 'NBC', '<span class="nw-nbc">NBC</span>'],
  ['CW', 'The CW', '<span class="nw-cw">CW</span>'],
  ['ESPN', 'ESPN', '<span class="nw-espn">ESPN</span>'],
  ['ESPN2', 'ESPN2', '<span class="nw-espn">ESPN2</span>'],
  ['ESPNU', 'ESPNU', '<span class="nw-espn">ESPNU</span>'],
  ['ESPNEWS', 'ESPNEWS', '<span class="nw-espn sm">ESPNEWS</span>'],
  ['TNT', 'TNT', '<span class="nw-tnt">TNT</span>'],
  ['truTV', 'truTV', '<span class="nw-tru">truTV</span>'],
  ['FS1', 'FS1', '<span class="nw-fs">FS1</span>'],
  ['FS2', 'FS2', '<span class="nw-fs">FS2</span>'],
  ['USA', 'USA Network', '<span class="nw-usa">USA</span>'],
  ['ACCN', 'ACC Network', '<span class="nw-two acc"><b>ACCN</b>ACC NETWORK</span>'],
  ['SECN', 'SEC Network', '<span class="nw-two secn"><b>SEC</b>NETWORK</span>'],
  ['BTN', 'Big Ten Network', '<span class="nw-two b1g"><b>B1G</b>NETWORK</span>'],
  ['CBSSN', 'CBS Sports Network', '<span class="nw-two cbssn"><b>CBS SPORTS</b>NETWORK</span>'],
  ['Peacock', 'Peacock', '<span class="nw-peacock">peacock<i></i></span>'],
  ['Prime', 'Prime Video', '<span class="nw-prime">prime video</span>'],
];
/* a network name from the feed, lower-cased -> grid row */
const TV_ALIAS = {'abc':'ABC','cbs':'CBS','fox':'FOX','nbc':'NBC','cw':'CW','the cw':'CW','cw network':'CW','espn':'ESPN','espn deportes':'ESPN','espn2':'ESPN2','espnu':'ESPNU','espnews':'ESPNEWS','tnt':'TNT','trutv':'truTV','fs1':'FS1','fs2':'FS2','usa':'USA','usa net':'USA','usa network':'USA','acc network':'ACCN','accn':'ACCN','sec network':'SECN','secn':'SECN','big ten network':'BTN','btn':'BTN','cbs sports network':'CBSSN','cbssn':'CBSSN','peacock':'Peacock','prime video':'Prime','amazon prime video':'Prime','prime':'Prime'};
/* streaming services: listed under the grid instead of drawn on it */
const TV_STREAM = {'espn+':'ESPN+','sec network+':'SECN+','secn+':'SECN+','acc network extra':'ACCNX','accnx':'ACCNX','mountain west+':'MW+','mw+':'MW+','b1g+':'B1G+','youtube':'YouTube'};
const TV_PILL = {'ESPN+':'espn','SECN+':'secn','ACCNX':'acc','MW+':'mw'};
const TV_TZ = {ET: ['Eastern', 0], CT: ['Central', -60], MT: ['Mountain', -120], PT: ['Pacific', -180]};
let TV_VIEW = {key:null, left:0};   // sideways scroll of the grid, kept across live refreshes of the same night
let TV_LAST = {hash:null, day:null}; // the night on screen, so a live refresh never swaps it out from under the viewer
let TVX_TIMER = null;

/* the feed can list several outlets ("ESPN+, Patriot League TV"): a grid network wins, else the first one streams */
function tvNet(tv){ const parts=String(tv||'').split(/\s*[&\/,]\s*/).map(s=>s.trim()).filter(Boolean); if(!parts.length) return null;
  for(const p of parts){ const k=TV_ALIAS[p.toLowerCase()]; if(k) return {key:k, grid:true}; }
  return {key:TV_STREAM[parts[0].toLowerCase()]||parts[0], grid:false}; }
const tvShort = tv => { const n=tvNet(tv); return n ? n.key : ''; };
function tvMins(t){ const m=String(t||'').match(/^(\d{1,2}):(\d{2}) (AM|PM)$/); return m ? ((+m[1])%12+(m[3]==='PM'?12:0))*60+(+m[2]) : null; }
function tvAddDay(d, n){ const p=d.split('-').map(Number); return new Date(Date.UTC(p[0], p[1]-1, p[2]+n)).toISOString().slice(0,10); }
/* the TV night a game belongs to: anything tipping before 6 AM Eastern (Hawaii, late West Coast) is the tail of the previous night */
function tvSlot(date, time){ const m=tvMins(time); if(m==null) return {day:date, m:null}; return m<360 ? {day:tvAddDay(date,-1), m:m+1440} : {day:date, m}; }
const tvTz = () => TV_TZ[tzName()] || TV_TZ.MT;
/* minutes after midnight Eastern -> a clock in Jamo's time zone (US zones change clocks together) */
function tvClock(m){ m+=tvTz()[1]; m=((m%1440)+1440)%1440; const h=Math.floor(m/60); return ((h%12)||12)+':'+String(m%60).padStart(2,'0')+' '+(h>=12?'PM':'AM'); }
/* Eastern offset for a date, the same switch kickMs uses */
const tvOffset = d => (d>='2026-11-01'&&d<'2027-03-14') ? '-05:00' : '-04:00';
function tvNowMins(day){ const base=Date.parse(day+'T00:00:00'+tvOffset(day)); return isNaN(base) ? null : (Date.now()-base)/60000; }
function tvTonight(){ const d0=new Date(Date.now()-4*3600e3).toISOString().slice(0,10); for(const d of [tvAddDay(d0,-1), d0, tvAddDay(d0,1)]){ const m=tvNowMins(d); if(m!=null&&m>=360&&m<1800) return d; } return todayStr; }
function tvGames(){ return G.map(g=>{ const s=tvSlot(g.date, g.time); return {g, day:s.day, m:s.m, net:tvNet(g.tv)}; }); }
function tvOff(x){ return !!x.g.off; }
function tvOnGrid(x){ return !!(x.net&&x.net.grid&&x.m!=null&&!tvOff(x)); }
/* a game on right now wins; then tonight if anything is on; then the next night with a televised game */
function tvDefaultDay(items){
  const live=items.find(x=>x.g.live); if(live) return live.day;
  const night=tvTonight(); if(items.some(x=>x.day===night)) return night;
  const nat=[...new Set(items.filter(x=>x.day>night&&tvOnGrid(x)).map(x=>x.day))].sort()[0]; if(nat) return nat;
  const any=[...new Set(items.filter(x=>x.day>night).map(x=>x.day))].sort()[0]; return any || nearestDate(todayStr); }
/* same-slot tiebreak: your teams first, then the better game */
const tvPri = x => interest(x.g);
/* the games a long list shows before "show all": your teams, ranked teams, and anything live */
const tvKey = x => isFav(x.g) || isTop25(x.g) || x.g.live;
function tvBarColor(t){ const rgb=hexRgb(t&&t.color); if(!rgb) return uiColor(t); if(lum(rgb)>0.5){ const alt=hexRgb(t.alt); if(alt&&lum(alt)<0.3) return rgbHex(alt); } return rgbHex(rgb); }
const tvContrast = (a, b) => { const l1=lum(a)+0.05, l2=lum(b)+0.05; return l1>l2 ? l1/l2 : l2/l1; };
function tvInk(bg){ const c=hexRgb(bg); if(!c) return '#FFFFFF'; return tvContrast(c,[255,255,255])>=tvContrast(c,[18,26,36]) ? '#FFFFFF' : '#121A24'; }
function tvName(t){ const r=t.other?0:apRank(t.id); return (r?'<small class="tvg-rk">'+r+'</small>':'')+esc(t.short||t.loc||t.full); }
/* logos sit on white circles in the control room, so always the regular art (the dark-mode art is white) */
function tvLogoSrc(t){ return (t&&!t.other) ? 'https://a.espncdn.com/combiner/i?img=/i/teamlogos/ncaa/500/'+t.id+'.png&w=64&h=64' : ''; }
function tvSeason(day){ const gs=G.filter(g=>tvSlot(g.date, g.time).day===day); if(!gs.length) return '';
  if(gs.some(g=>/ncaa|men'?s basketball championship/i.test(g.note||''))) return 'NCAA Tournament';
  if(gs.some(g=>/\bnit\b/i.test(g.note||''))) return 'Postseason';
  if(gs.some(g=>g.conf&&/tournament|championship/i.test(g.note||''))) return 'Conference tournaments';
  return 'Regular season'; }

function tvBlock(x, start, span){
  const pos='left:'+((x.m-start)/span*100).toFixed(3)+'%;width:calc('+((x.end-x.m)/span*100).toFixed(3)+'% - 5px)';
  const g=x.g, a=team(g.away), h=team(g.home); const done=(g.played||g.live)&&g.as!=null&&g.hs!=null; const lead=(done&&g.as!==g.hs)?(g.as>g.hs?'a':'h'):null;
  const kickLbl=tvClock(x.m)+' '+tzName(); const delayed=g.st==='DELAYED';
  const logo=t=>{ const src=tvLogoSrc(t); if(src) return '<span class="tvg-lg"><img src="'+src+'" alt="" loading="lazy"></span>'; const bg=uiColor(t); return '<span class="tvg-lg"><span class="tvg-mono" style="background:'+bg+';color:'+tvInk(bg)+'">'+esc((t.short||'?').slice(0,3).toUpperCase())+'</span></span>'; };
  const bar=(t, s)=>{ const lose=g.played&&lead&&lead!==s; let bg=tvBarColor(t); const rgb=lose&&hexRgb(bg); if(rgb) bg=rgbHex(mix(rgb,[0,0,0],0.35)); return '<span class="tvg-bar'+(lose?' lose':'')+'" style="background:'+bg+';color:'+tvInk(bg)+'">'+(s==='h'?'<span class="tvg-at">'+(g.neutral?'vs':'@')+'</span>':'')+'<span class="tvg-nm">'+tvName(t)+'</span>'+(done?'<b class="tvg-sc">'+scoreSpan(g, s, s==='a'?g.as:g.hs)+'</b>':'')+'</span>'; };
  const strip = (g.live&&done) ? '<span class="tvg-strip live"><span class="livedot"></span>'+esc(g.clk||'In progress')+'</span>' : g.played ? '<span class="tvg-strip">Final'+(g.ot?'/OT':'')+'</span>' : delayed ? '<span class="tvg-strip warn">Delayed</span>' : '';
  const line = g.spread!=null ? spreadText(g)+(g.total!=null?' · O/U '+g.total:'') : '';
  const tag = g.note ? g.note+' · ' : '';
  const tip='<b>'+esc(a.full)+(g.neutral?' vs ':' at ')+esc(h.full)+'</b><br>'+esc(tag)+esc(kickLbl)+' · '+esc(g.tv)+(done?'<br>'+(g.played?'Final ':esc(g.clk||'In progress')+' · ')+g.as+'-'+g.hs:(delayed?'<br>Delayed':'')+(line?'<br>'+esc(line):''));
  const state=(g.live&&done)?', live, '+(g.clk||'in progress')+', '+g.as+' to '+g.hs : g.played?', final, '+g.as+' to '+g.hs : delayed?', delayed':'';
  const aria=a.full+(g.neutral?' vs ':' at ')+h.full+', '+kickLbl+', '+g.tv+state;
  return '<a class="tvg'+((g.live&&done)?' live':'')+(g.played?' done':'')+(isFav(g)?' fav':'')+'" href="#/game/'+g.id+'" style="'+pos+'" data-tip="'+esc(tip)+'" aria-label="'+esc(aria)+'">'+logo(a)+'<span class="tvg-bars">'+bar(a,'a')+bar(h,'h')+strip+'</span>'+logo(h)+'</a>'; }

function tvRow(x){
  const g=x.g; const st = tvOff(x) ? g.st.charAt(0)+g.st.slice(1).toLowerCase() : (x.m==null ? 'TBA' : tvClock(x.m));
  const pill = x.net ? '<span class="tvp '+(x.net.grid?'onair':(TV_PILL[x.net.key]||''))+'" title="'+esc(g.tv)+'">'+esc(x.net.key)+'</span>' : '<span class="tvp none" title="No TV or stream listed yet">No TV</span>';
  const a=team(g.away), h=team(g.home); const done=(g.played||g.live)&&g.as!=null&&g.hs!=null;
  return '<a class="tvs'+(isFav(g)?' fav':'')+'" href="#/game/'+g.id+'"><span class="tvs-t'+(tvOff(x)?' off':'')+'">'+esc(st)+'</span>'+pill+'<span class="tvs-m">'+tvName(a)+' <span class="dim">'+(g.neutral?'vs':'@')+'</span> '+tvName(h)+'</span>'+(done?'<span class="tvs-sc'+(g.live?' live':'')+'">'+g.as+'-'+g.hs+(g.played?' <span class="dim">F</span>':'')+'</span>':'')+'</a>'; }

function tvStick(){ const f=document.getElementById('tvframe'); if(!f) return; const t=document.querySelector('.top'); const cs=t&&getComputedStyle(t); f.style.setProperty('--tvtop', ((t&&(cs.position==='sticky'||cs.position==='fixed'))?Math.max(0, Math.round(t.getBoundingClientRect().height+(parseFloat(cs.top)||0))):0)+'px'); }
if(window.ResizeObserver){ const t=document.querySelector('.top'); if(t) new ResizeObserver(tvStick).observe(t); }
window.addEventListener('resize', ()=>{ tvStick(); tvAxisClear(); });
function tvScrollTo(m, smooth){ const f=document.getElementById('tvframe'), wrap=document.getElementById('tvwrap'); if(!f||!wrap) return; const start=+f.dataset.start, span=+f.dataset.span; const lanes=wrap.querySelector('.tvlanes'); if(!lanes||!span) return;
  const lw=lanes.getBoundingClientRect().width, hourPx=lw/(span/60);
  let x=m==null ? 0 : Math.max(0, (m-start)/span*lw); x=Math.min(x, Math.max(0, wrap.scrollWidth-wrap.clientWidth)); x=Math.floor(x/hourPx)*hourPx;
  const anim=!!smooth && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  try{ wrap.scrollTo({left:x, behavior:anim?'smooth':'auto'}); }catch(e){ wrap.scrollLeft=x; } }
function tvAxisClear(){ const lab=document.getElementById('tvnowlab'); const L=(lab&&!lab.hidden)?[lab.offsetLeft-lab.offsetWidth/2-3, lab.offsetLeft+lab.offsetWidth/2+3]:null;
  document.querySelectorAll('.tvax').forEach(ax=>{ const a=ax.offsetLeft, b=a+ax.offsetWidth; ax.classList.toggle('under', !!L && a<L[1] && b>L[0]); }); }
function tvNowTick(){ const f=document.getElementById('tvframe'); if(!f) return; const start=+f.dataset.start, span=+f.dataset.span; const m=tvNowMins(f.dataset.day); const on=m!=null&&m>=start&&m<=start+span;
  ['tvnow','tvnowlab'].forEach(id=>{ const el=document.getElementById(id); if(!el) return; el.hidden=!on; if(on) el.style.left=((m-start)/span*100).toFixed(3)+'%'; });
  tvAxisClear(); }
setInterval(tvNowTick, 30000);
function tvCenter(sel){ const on=document.querySelector(sel); if(!on) return; const s=on.parentElement; if(s.scrollWidth<=s.clientWidth) return; s.scrollLeft += on.getBoundingClientRect().left - s.getBoundingClientRect().left - (s.clientWidth-on.offsetWidth)/2; }

/* control-room deck under the hero: a countdown to the next televised tip-off (or the live count) and the night's counters */
function tvxNext(){ const now=Date.now(); let best=null; G.forEach(g=>{ if(g.played||g.live||g.off) return; const n=tvNet(g.tv); if(!n||!n.grid) return; const k=kickMs(g); if(k==null||k<now) return; if(!best||k<best.k||(k===best.k&&interest(g)>interest(best.g))) best={g,k}; }); return best; }
function tvxFmt(ms){ if(!(ms>0)) ms=0; const s=Math.floor(ms/1000); const d=Math.floor(s/86400), h=Math.floor(s%86400/3600), m=Math.floor(s%3600/60), x=s%60; const p=n=>String(n).padStart(2,'0'); return (d?'<span class="d">'+d+'<i>d</i></span>':'')+'<span>'+p(h)+'</span><i>:</i><span>'+p(m)+'</span><i>:</i><span>'+p(x)+'</span>'; }
function tvxTick(){ const el=document.getElementById('tvx-count'); if(!el){ if(!(location.hash||'').startsWith('#/tv')){ clearInterval(TVX_TIMER); TVX_TIMER=null; } return; } const left=+el.dataset.t-Date.now(); el.innerHTML=tvxFmt(left); if(left<=0) el.closest('.tvx-next')?.classList.add('kicked'); }
function tvxLogo(t){ const src=tvLogoSrc(t); return src ? '<img class="tvx-lg" src="'+src+'" alt="" loading="lazy">' : '<span class="tvx-lg wsw" style="background:'+uiColor(t)+'"></span>'; }
function tvDeckHTML(grid, stream, onDay, rows){ const liveN=onDay.filter(x=>x.g.live).length; const nx=tvxNext();
  const stat=(n,l)=>'<div class="tvx-stat"><b>'+n+'</b><span>'+l+'</span></div>';
  let next='';
  if(liveN){ next='<div class="tvx-next live"><div class="tvx-lbl"><span class="livedot"></span>Live now</div><div class="tvx-count">'+liveN+'<small> game'+(liveN===1?'':'s')+'</small></div><div class="tvx-game">scores move on their own &middot; tap a game on the grid</div></div>'; }
  else if(nx){ const g=nx.g, a=team(g.away), h=team(g.home);
    next='<a class="tvx-next" href="#/game/'+g.id+'"><div class="tvx-lbl">Next tip-off on TV</div><div class="tvx-count" id="tvx-count" data-t="'+nx.k+'">'+tvxFmt(nx.k-Date.now())+'</div><div class="tvx-game">'+tvxLogo(a)+'<b>'+tvName(a)+'</b><span class="tvx-at">'+(g.neutral?'vs':'at')+'</span>'+tvxLogo(h)+'<b>'+tvName(h)+'</b><span class="tvx-meta">'+esc(fmtDate(g.date).slice(0,3))+' '+esc(kick(g))+' &middot; '+esc(tvShort(g.tv))+'</span></div></a>'; }
  return '<div class="tvx-deck'+(next?'':' solo')+'">'+next+'<div class="tvx-stats">'+stat(grid.length,'on TV')+stat(stream.length,'streaming')+stat(onDay.length,'games')+stat(rows.length,'networks')+'</div></div>'; }

/* a long list: the key games show, the rest fold under "show all" */
function tvList(title, sub, arr, byTime){ const s=arr.slice().sort(byTime); const top=s.filter(tvKey), more=s.filter(x=>!tvKey(x)); const show=top.length ? top : more.slice(0,8), fold=top.length ? more : more.slice(8);
  return '<div class="card tvcard"><div class="hd"><h3>'+title+'</h3><span class="mini">'+sub+'</span></div><div class="bd"><div class="tvsl">'+show.map(tvRow).join('')+'</div>'
    +(fold.length?'<details class="tvmore"><summary>'+(show.length?'Show '+fold.length+' more':'Show all '+fold.length)+'</summary><div class="tvsl">'+fold.map(tvRow).join('')+'</div></details>':'')+'</div></div>'; }

function renderTV(key, isQuiet){ setNav('tv'); document.body.classList.add('tvmode');
  const items=tvGames(); let day=null;
  if(/^\d{4}-\d{2}-\d{2}$/.test(key||'')) day=key;
  if(!day && isQuiet && TV_LAST.hash===location.hash && TV_LAST.day) day=TV_LAST.day;
  if(!day) day=tvDefaultDay(items);
  const onDay=items.filter(x=>x.day===day);
  const grid=onDay.filter(tvOnGrid);
  const stream=onDay.filter(x=>x.net&&!x.net.grid&&!tvOff(x));
  const rest=onDay.filter(x=>!grid.includes(x)&&!stream.includes(x));
  const byTime=(p,q)=>(p.m==null?1e9:p.m)-(q.m==null?1e9:q.m) || tvPri(q)-tvPri(p);
  const byNet={}; grid.slice().sort(byTime).forEach(x=>(byNet[x.net.key]=byNet[x.net.key]||[]).push(x));
  const rows=TV_NETS.filter(n=>byNet[n[0]]).map(n=>{ const lanes=[]; byNet[n[0]].forEach(x=>{ x.end=x.m+TV_SLOT; const lane=lanes.find(L=>L[L.length-1].end-TV_TRIM<=x.m); if(lane){ const prev=lane[lane.length-1]; if(prev.end>x.m) prev.end=x.m; lane.push(x); } else lanes.push([x]); }); return {n, lanes}; });
  let start=0, span=0;
  if(grid.length){ let lo=Math.floor(Math.min(...grid.map(x=>x.m))/60)*60, hi=Math.ceil(Math.max(...grid.map(x=>x.end))/60)*60; if(hi-lo<360){ lo=Math.max(0, lo-Math.floor((360-(hi-lo))/120)*60); hi=lo+360; } start=lo; span=hi-lo; }
  const hours=span/60, tz=tvTz();
  const nowM=tvNowMins(day); const nowIn=!!span && nowM!=null && nowM>=start && nowM<=start+span; const nowPc=nowIn ? ((nowM-start)/span*100).toFixed(3) : '0';
  const season=tvSeason(day);
  const tally=[grid.length?grid.length+' on TV':'', stream.length?stream.length+' streaming':'', rest.length?rest.length+' no TV listed':''].filter(Boolean);

  let html='<div class="tvhero"><div class="tvhero-txt"><div class="eyebrow">College hoops on TV</div><h1 class="tvlogo"><span>TV</span><span>Guide</span></h1>'
    +'<div class="sub"><b>'+esc(fmtDateLong(day))+'</b>'+(season?' · '+esc(season):'')+'<br>'+(tally.length?tally.join(' · ')+' · ':'')+'times in '+esc(tz[0])+' <a href="#/settings">change</a></div></div></div>';
  html+=tvDeckHTML(grid, stream, onDay, rows);
  html+='<div class="tvbar">'+dateStrip(DATES.includes(day)?day:nearestDate(day),'#/tv/')+(nowIn?'<button class="btn sm" id="tv-now" type="button"><span class="livedot"></span>Jump to now</button>':'')+'</div>';

  if(grid.length){
    let axis='', lines='';
    for(let i=0;i<hours;i++){ const pc=(i/hours*100).toFixed(3); axis+='<span class="tvax" style="left:'+pc+'%">'+esc(tvClock(start+i*60).replace(':00 ',' '))+'</span>'; lines+=(i?'<i class="tvl" style="left:'+pc+'%"></i>':'')+'<i class="tvl half" style="left:'+((i+0.5)/hours*100).toFixed(3)+'%"></i>'; }
    html+='<div class="tvframe" id="tvframe" style="--hours:'+hours+'" data-day="'+day+'" data-start="'+start+'" data-span="'+span+'">';
    html+='<div class="tvhead" id="tvhead" aria-hidden="true"><div class="tvhead-in"><div class="tvcorner"><span>'+esc(DOW[dObj(day).getUTCDay()])+'</span><span class="dim">'+esc(tzName())+'</span></div><div class="tvaxis">'+axis+'<span class="tvnowlab" id="tvnowlab" style="left:'+nowPc+'%"'+(nowIn?'':' hidden')+'>Now</span></div></div></div>';
    html+='<div class="tvwrap" id="tvwrap" tabindex="0" role="region" aria-label="TV grid for '+esc(fmtDateLong(day))+', networks down the side and tip-off times across"><div class="tvgrid">';
    html+='<div class="tvlines" aria-hidden="true">'+lines+'</div><div class="tvnowl" aria-hidden="true"><i id="tvnow" style="left:'+nowPc+'%"'+(nowIn?'':' hidden')+'></i></div>';
    rows.forEach((r,i)=>{ html+='<div class="tvrow'+(i%2?' alt':'')+'"><div class="tvnet" title="'+esc(r.n[1])+'"><span class="nwt">'+r.n[2]+'</span></div><div class="tvlanes">'+r.lanes.map(L=>'<div class="tvlane">'+L.map(x=>tvBlock(x, start, span)).join('')+'</div>').join('')+'</div></div>'; });
    html+='</div></div></div>';
    html+='<div class="mini tvfoot">Each block covers the usual 2-hour broadcast window and is cut short when that network\'s next game tips off. Tap a game for the matchup, the line and live scores.</div>';
  } else html+='<div class="note">'+(onDay.length?'No game this day is on a TV network. '+(stream.length?'The streaming games are listed below.':'What is known is listed below.'):'No games on this date. Pick another day above.')+'</div>';

  if(stream.length){ const cnt={}; stream.forEach(x=>{ cnt[x.net.key]=(cnt[x.net.key]||0)+1; }); const nets=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]); html+=tvList('Streaming &amp; conference channels', nets.slice(0,6).map(esc).join(' · ')+(nets.length>6?' · more':''), stream, byTime); }
  if(rest.length){ const offN=rest.filter(tvOff).length; html+=tvList('No TV listed', 'often a school stream; listings fill in closer to tip-off'+(offN?' · '+offN+' postponed or canceled':''), rest, byTime); }

  const vkey=day; const prev=document.getElementById('tvwrap');
  if(prev&&TV_VIEW.key===vkey) TV_VIEW.left=prev.scrollLeft;
  view.innerHTML=html; TV_LAST={hash:location.hash, day}; if(!TVX_TIMER) TVX_TIMER=setInterval(tvxTick,1000);
  tvCenter('.tvbar .days .on');
  const wrap=document.getElementById('tvwrap'), head=document.getElementById('tvhead');
  if(wrap&&head){
    tvStick();
    wrap.addEventListener('scroll', ()=>{ head.scrollLeft=wrap.scrollLeft; TV_VIEW.left=wrap.scrollLeft; }, {passive:true});
    head.addEventListener('wheel', e=>{ const max=wrap.scrollWidth-wrap.clientWidth; if(max<=0||Math.abs(e.deltaX)>Math.abs(e.deltaY)) return; if((e.deltaY>0&&wrap.scrollLeft>=max-1)||(e.deltaY<0&&wrap.scrollLeft<=0)) return; e.preventDefault(); wrap.scrollLeft+=e.deltaY; }, {passive:false});
    wrap.addEventListener('focusin', e=>{ const b=e.target.closest&&e.target.closest('.tvg'); if(!b) return; const net=b.closest('.tvrow').querySelector('.tvnet'); const nr=net.getBoundingClientRect().right, br=b.getBoundingClientRect(), wr=wrap.getBoundingClientRect(); if(br.left<nr+4) wrap.scrollLeft-=nr+4-br.left; else if(br.right>wr.right-4) wrap.scrollLeft+=Math.min(br.right-wr.right+4, br.left-nr-4); });
    if(TV_VIEW.key===vkey) wrap.scrollLeft=TV_VIEW.left;
    else { TV_VIEW={key:vkey, left:0}; const first=grid.filter(tvKey).map(x=>x.m).sort((p,q)=>p-q)[0]; tvScrollTo(nowIn ? nowM-40 : first!=null ? first-30 : null); }   /* opens on now, else the first game worth watching */
    head.scrollLeft=wrap.scrollLeft;
    tvAxisClear();
  }
  const jb=document.getElementById('tv-now'); if(jb) jb.onclick=()=>{ const m=tvNowMins(day); if(m!=null) tvScrollTo(m-40, true); }; }
window.addEventListener('hashchange', ()=>{ if(!(location.hash||'').startsWith('#/tv')) document.body.classList.remove('tvmode'); });
/* ---------- NBA draft prospects (2026-11-01, Jamo: "add draft prospects to each game like we do for college football and
   also have nba mock draft"). The 2027 big board is ../nba-hub/board27.txt (fetch_draft27.pl: Tankathon's board blended
   with a four-board consensus top 30, plus where Tankathon's mock has each player), embedded as d-board. Game pages get an
   "NBA draft prospects" card, team pages a section, scoreboard cards a small tag, and #/draft ranks the coming games by
   draft talent (#/draft/board = the whole board). The mock draft itself is on the NBA hub (/nba/#/draft/mock). ---------- */
const BOARD = []; let BOARD_ASOF = '';
txt('d-board').split('\n').forEach(l => { l = l.trim(); if (!l) return; if (l[0] === '#') { BOARD_ASOF = l.split('|')[1] || ''; return; } const p = l.split('|'); if (p.length < 9 || !+p[0]) return;
  BOARD.push({rk: +p[0], n: p[1], pos: p[2], school: p[3], tid: p[4], ht: p[5], wt: p[6], cls: p[7], age: p[8], cons: +p[9] || 0, tank: +p[10] || 0, mock: +p[11] || 0, mockT: p[12] || ''}); });
const BOARD_BY = {}; BOARD.forEach(b => { if (b.tid) (BOARD_BY[b.tid] = BOARD_BY[b.tid] || []).push(b); });
const prospectsOf = id => BOARD_BY[id] || [];
const NBA_NICK = {ATL: 'Hawks', BKN: 'Nets', BOS: 'Celtics', CHA: 'Hornets', CHI: 'Bulls', CLE: 'Cavaliers', DAL: 'Mavericks', DEN: 'Nuggets', DET: 'Pistons', GS: 'Warriors', HOU: 'Rockets', IND: 'Pacers', LAC: 'Clippers', LAL: 'Lakers', MEM: 'Grizzlies', MIA: 'Heat', MIL: 'Bucks', MIN: 'Timberwolves', NO: 'Pelicans', NY: 'Knicks', OKC: 'Thunder', ORL: 'Magic', PHI: '76ers', PHX: 'Suns', POR: 'Trail Blazers', SA: 'Spurs', SAC: 'Kings', TOR: 'Raptors', UTAH: 'Jazz', WSH: 'Wizards'};
const CLS_SHORT = {Freshman: 'Fr', Sophomore: 'So', Junior: 'Jr', Senior: 'Sr', International: 'Intl'};
const lastName = n => String(n).replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i, '').split(' ').slice(1).join(' ') || n;
/* draft talent of a game: a top pick counts most, and a game counts double when both rosters have prospects (a
   matchup to scout, not a mismatch) */
const gameDraft = g => prospectsOf(g.away).concat(prospectsOf(g.home)).sort((x, y) => x.rk - y.rk);
const gameDraftScore = g => gameDraft(g).reduce((s, b) => s + Math.max(0, 80 - b.rk), 0) * (prospectsOf(g.away).length && prospectsOf(g.home).length ? 2 : 1);
/* the small line on a scoreboard card */
/* 11-27 audit: white numbers on a light team color (Carolina blue, maize, orange) read at 1.5-3:1; light colors get dark numbers */
const chipInk = c => { const rgb = hexRgb(c); return rgb && lum(rgb) > .2 ? '#111827' : '#fff'; };
function dpTag(g){ const ps = gameDraft(g); if (!ps.length) return ''; const b = ps[0];
  return '<br><span class="dp-tag" title="' + esc('NBA draft prospects: ' + ps.map(x => '#' + x.rk + ' ' + x.n).join(', ')) + '"><i></i>No. ' + b.rk + ' ' + esc(lastName(b.n)) + (ps.length > 1 ? ' + ' + (ps.length - 1) + ' more' : '') + '</span>'; }
const nbaLogo = ab => '<img class="dp-nba" src="/nba/img/logos/' + esc(ab) + '.png" alt="" loading="lazy" onerror="this.remove()">';
function dpMock(b){ return b.mock ? '<span class="dp-mock" title="Tankathon mock draft">' + (b.mockT ? nbaLogo(b.mockT) : '') + 'Mock No. ' + b.mock + (NBA_NICK[b.mockT] ? ' · ' + NBA_NICK[b.mockT] : '') + '</span>' : '<span class="dp-mock dim">not in the mock’s 60</span>'; }
/* one prospect row: board rank, name, the basics, and the mock pick */
function dpRow(b){ const meta = [b.pos, b.ht, CLS_SHORT[b.cls] || b.cls, b.age ? b.age + ' at draft' : ''].filter(Boolean).join(' · ');
  return '<div class="dp-row' + (b.rk <= 14 ? ' lot' : '') + '"><span class="dp-rk" title="Big board rank">' + b.rk + '</span><span class="dp-who"><b>' + esc(b.n) + '</b><span class="dim">' + esc(meta) + '</span></span>' + dpMock(b) + '</div>'; }
function dpTeamCard(t){ const ps = prospectsOf(t.id); return '<div class="card dp-card" style="--dpc:' + uiColor(t) + '"><div class="hd"><h3>' + logoImg(t) + ' ' + esc(t.short || t.full) + '</h3><span class="mini">' + (ps.length ? ps.length + ' on the board' : 'none on the top ' + BOARD.length) + '</span></div><div class="bd">' + (ps.length ? ps.map(dpRow).join('') : '<div class="mini">No one from this roster is on the 2027 big board yet.</div>') + '</div></div>'; }
const dpSource = () => 'Big board: Tankathon (updated ' + esc(BOARD_ASOF) + ') averaged with a four-board consensus top 30 (Oct 18). Mock picks: Tankathon’s mock, in today’s standings order.';
/* game page: both rosters' prospects (nothing when neither team has one) */
function gameDraftHTML(g){ const a = team(g.away), h = team(g.home); if (!gameDraft(g).length) return '';
  return '<div class="sec"><h2>NBA draft prospects</h2><span class="muted">2027 big board · <a href="#/draft/board">full board</a> · <a href="/nba/#/draft/mock">NBA mock draft</a></span></div><div class="grid g2">' + dpTeamCard(a) + dpTeamCard(h) + '</div><p class="mini">' + dpSource() + '</p>'; }
/* team page section */
function teamDraftHTML(id){ const ps = prospectsOf(id); if (!ps.length) return '';
  return '<div class="sec"><h2>NBA draft prospects</h2><span class="muted">' + ps.length + ' on the 2027 big board · <a href="/nba/#/draft/mock">NBA mock draft</a></span></div><div class="card dp-card"><div class="bd">' + ps.map(dpRow).join('') + '</div></div>'; }

/* #/draft (games to scout this week) and #/draft/board */
function renderDraft(mode){ setNav('draft'); mode = mode === 'board' ? 'board' : 'watch';
  const seg = '<div class="seg"><a href="#/draft" class="' + (mode === 'watch' ? 'on' : '') + '">Games to scout</a><a href="#/draft/board" class="' + (mode === 'board' ? 'on' : '') + '">Big board</a><a href="/nba/#/draft/mock">NBA mock draft ›</a></div>';
  let html = '<div class="page-head"><div><div class="eyebrow">2027 NBA Draft</div><h1>' + (mode === 'board' ? 'The big board' : 'Games to scout') + '</h1><div class="sub">' + (mode === 'board' ? 'The top ' + BOARD.length + ' prospects for the 2027 draft and where they play.' : 'The coming week’s games with the most NBA talent on the floor. A top pick counts most.') + '</div></div>' + seg + '</div>';
  if (!BOARD.length) { view.innerHTML = html + '<div class="note">The big board has not loaded.</div>'; return; }
  if (mode === 'board') {
    html += '<div class="tblwrap"><table class="tbl dp-tbl"><thead><tr><th class="rk">#</th><th>Prospect</th><th>Pos</th><th>Ht / Wt</th><th>School</th><th>Class / age</th><th class="r" title="Average rank on four big boards (Oct 18)">Consensus</th><th class="r">Tankathon</th><th>Mock pick</th></tr></thead><tbody>'
      + BOARD.map(b => { const t = b.tid ? team(b.tid) : null; const mine = b.tid && isFavTeam(b.tid);
        return '<tr class="' + (t ? 'click' : '') + (mine ? ' me' : '') + '"' + (t ? ' data-href="#/team/' + enc(b.tid) + '"' : '') + '><td class="rk num">' + b.rk + '</td><td class="nw"><b>' + esc(b.n) + '</b></td><td>' + esc(b.pos) + '</td><td class="nw">' + esc(b.ht) + (b.wt ? ' <span class="dim">' + esc(b.wt) + '</span>' : '') + '</td><td class="nw">' + (t ? logoImg(t) + ' ' + rk(b.tid) + esc(t.short) : esc(b.school) + ' <span class="dim">pro</span>') + '</td><td class="nw">' + esc(CLS_SHORT[b.cls] || b.cls) + (b.age ? ' <span class="dim">' + esc(b.age) + '</span>' : '') + '</td><td class="r">' + (b.cons || '<span class="dim">—</span>') + '</td><td class="r">' + (b.tank || '<span class="dim">—</span>') + '</td><td class="nw">' + (b.mock ? (b.mockT ? nbaLogo(b.mockT) : '') + b.mock + (NBA_NICK[b.mockT] ? ' <span class="dim">' + NBA_NICK[b.mockT] + '</span>' : '') : '<span class="dim">—</span>') + '</td></tr>'; }).join('')
      + '</tbody></table></div><p class="mini">' + dpSource() + ' Ages are at the 2027 draft. Tap a row for the team.</p>';
  } else {
    const lo = todayStr, hi = addDays(todayStr, 7);
    const games = G.filter(g => !g.off && !g.played && g.date >= lo && g.date <= hi && gameDraft(g).length).sort((x, y) => gameDraftScore(y) - gameDraftScore(x) || byTip(x, y)).slice(0, 16);
    const fav = team(favId()), fp = prospectsOf(fav.id);
    if (fp.length) { const nx = teamGamesOf(fav.id).find(g => g.live || (!g.played && !g.off));
      html += '<div class="card dp-card dp-fav" style="--dpc:' + uiColor(fav) + '"><div class="hd"><h3>' + logoImg(fav) + ' ' + esc(fav.short) + '’s prospects</h3><span class="mini">' + (nx ? 'next: ' + esc(fmtDate(nx.date)) + ' ' + (nx.home === fav.id ? 'vs ' : 'at ') + esc(tname(nx.home === fav.id ? nx.away : nx.home)) : '') + '</span></div><div class="bd">' + fp.map(dpRow).join('') + '</div></div>'; }
    html += games.length ? '<div class="dp-games">' + games.map(g => { const a = team(g.away), h = team(g.home); const ps = gameDraft(g);
        return '<a class="card dp-game click" href="#/game/' + g.id + '" style="--ca:' + uiColor(a) + ';--ch:' + uiColor(h) + '"><div class="dp-gh"><span class="dp-gt">' + logoImg(a) + rk(a.id) + esc(a.short) + ' <span class="dim">' + (g.neutral ? 'vs' : 'at') + '</span> ' + logoImg(h) + rk(h.id) + esc(h.short) + '</span><span class="mini">' + esc(fmtDate(g.date)) + ' · ' + esc(kick(g)) + (g.tv ? ' · ' + esc(g.tv.split(',')[0]) : '') + '</span></div>'
          + '<div class="dp-chips">' + ps.map(b => '<span class="dp-chip' + (b.rk <= 14 ? ' lot' : '') + '" style="--c:' + uiColor(team(b.tid)) + ';--ct:' + chipInk(uiColor(team(b.tid))) + '"><b>' + b.rk + '</b>' + esc(b.n) + '<span class="dim">' + esc(b.pos) + '</span></span>').join('') + '</div></a>'; }).join('') + '</div>'
      : '<div class="note">No games with players on the big board in the next week.</div>';
    html += '<p class="mini">' + dpSource() + ' <a href="#/draft/board">See the whole board ›</a></p>';
  }
  view.innerHTML = html; }
/* ---------- Game night (2026-11-05, Jamo: "BYU basketball game night with a Marriott Center scoreboard") ----------
   #/gamenight[/<id>]: a full-screen board after the Marriott Center's center-hung scoreboard (2015 renovation: a navy crown
   ring reading BRIGHAM YOUNG / MARRIOTT CENTER around the Y, four curved video screens, an LED ribbon ring, underbelly
   screens). No sponsor logos. The face screens are the two teams in their colors; the pod over the seam is the clock; the
   ribbon runs the latest plays; the underbelly holds the score by half, team stats and leaders (the relay's /game summary,
   every 20 s while live). ?gndemo=1 replays the favorite's last final as if it were live, for checking the layout. */
const GN_DEMO = /[?&]gndemo=1\b/.test(location.search);
const GN = {id: null, sum: null, timer: null, busy: false, parts: {}, shown: {}, demo: null};
function mcColor(t){ const c = hexRgb(t && t.color); if (!c) return '#4a5563'; if (lum(c) > .42) return rgbHex(mix(c, [18, 26, 36], .45)); if (lum(c) < .012) return rgbHex(mix(c, [255, 255, 255], .14)); return rgbHex(c); }
function mcLogo(t){ if (!t || t.other) return ''; return 'https://a.espncdn.com/combiner/i?img=/i/teamlogos/ncaa/500/' + t.id + '.png&w=160&h=160'; }
/* the team the board belongs to: your team when it plays, else the home team */
function mcCrownTeam(g){ return isFavTeam(g.home) ? team(g.home) : isFavTeam(g.away) ? team(g.away) : team(g.home); }
function mcSchool(t){ return t.id === '252' ? 'BRIGHAM YOUNG' : t.id === '2692' ? 'WEBER STATE' : String(t.loc || t.short || t.full || '').toUpperCase(); }
function mcVenue(g, sum, ct){ if (sum && sum.venue && sum.venue.n) return sum.venue.n.toUpperCase(); if (ct.id === '252' && g.home === '252' && !g.neutral) return 'MARRIOTT CENTER'; if (ct.id === '2692' && g.home === '2692' && !g.neutral) return 'DEE EVENTS CENTER'; return 'GAME NIGHT'; }
/* clock: minutes left in regulation (two 20-minute halves) or in overtime, from ESPN's "12:34 - 2nd Half" style detail */
function mcDet(g, sum){ return String((sum && sum.det) || g.clk || ''); }
function mcRem(g, sum){ const c = mcDet(g, sum); if (/halftime|end of (the )?1st/i.test(c)) return 20; if (/end of (the )?(2nd|\d*\s*OT)/i.test(c)) return 0;
  let m = c.match(/(\d+):(\d+(?:\.\d+)?)\s*-\s*(1st|2nd)/i); if (m) return (/1st/i.test(m[3]) ? 20 : 0) + +m[1] + +m[2] / 60;
  m = c.match(/^(\d+(?:\.\d+)?)\s*-\s*(1st|2nd)/i); if (m) return (/1st/i.test(m[2]) ? 20 : 0) + +m[1] / 60;
  m = c.match(/(\d+):(\d+(?:\.\d+)?)\s*-\s*\d*\s*OT/i); if (m) return +m[1] + +m[2] / 60; return null; }
function mcPod(g, sum){ const c = mcDet(g, sum); if (/halftime/i.test(c)) return ['HALF', '']; if (/end of (the )?1st/i.test(c)) return ['END 1ST', ''];
  let m = c.match(/^((?:\d+:)?\d+(?:\.\d+)?)\s*-\s*(1st|2nd|\d*\s*OT)/i); if (m) return [m[2].replace(/\s+/g, '').toUpperCase(), m[1]];
  return ['LIVE', c.split(' - ')[0] || '']; }
/* live win chance: the pregame model margin fades as the clock runs and the real margin takes over (as on the NBA screen) */
function mcWin(g, sum){ if (g.played) return {p: g.hs > g.as ? 1 : 0, done: true}; const pre = homeWin(g); if (!g.live) return {p: pre}; const rem = mcRem(g, sum); if (rem == null) return {p: pre};
  const f = Math.min(1, Math.max(0, rem / 40)); const mu = (g.hs - g.as) + margin(g) * f; const sd = Math.max(2.5, SD * Math.sqrt(f)); return {p: PHI(mu / sd), live: true}; }
function mcWinHTML(g, sum){ const a = team(g.away), h = team(g.home); const us = isFavTeam(g.home) ? g.home : isFavTeam(g.away) ? g.away : g.home; const w = mcWin(g, sum); const ph = Math.round(w.p * 1000) / 10; const pUs = us === g.home ? w.p : 1 - w.p;
  return '<div class="gn-wp"><div class="gn-wp-l"><b>' + esc(tname(us)) + ' ' + (w.done ? (pUs > .5 ? 'won' : 'lost') : pct(pUs) + ' to win') + '</b><span class="mini">' + (w.done ? 'final' : w.live ? 'live estimate from the score, the clock and the pregame rating gap' : 'before tip-off, from this page’s power ratings') + '</span></div>'
    + '<div class="gn-bar"><span style="width:' + (100 - ph) + '%;background:' + mcColor(a) + '">' + esc(100 - ph < 24 ? '' : tname(a.id)) + '</span><span style="width:' + ph + '%;background:' + mcColor(h) + '">' + esc(ph < 24 ? '' : tname(h.id)) + '</span></div></div>'; }
/* team box rows from the relay summary */
function mcTeamBox(sum, id){ return sum && (sum.teams || []).find(t => String(t.id) === String(id)) || null; }
function mcLeaders(sum, id){ const tb = mcTeamBox(sum, id); if (!tb) return []; const L = tb.labels || []; const out = [];
  [['PTS', 'pts'], ['REB', 'reb'], ['AST', 'ast']].forEach(([lab, k]) => { const i = L.indexOf(lab); if (i < 0) return; let best = null, bv = -1; (tb.players || []).forEach(p => { const v = +((p.s || [])[i]) || 0; if (v > bv) { bv = v; best = p; } }); if (best && bv > 0) out.push({k, lab, n: best.n, v: bv, id: best.id}); });
  return out; }
const mcShort = n => { const a = String(n || '').split(' '); return a.length > 1 ? a[0][0] + '. ' + a.slice(1).join(' ') : n; };
/* season averages (players.json, loaded by the team-page code) */
function mcSeasonOf(pid){ const j = PL_DATA; if (!j || !pid) return null; const r = PL_BYID[String(pid)]; return r || null; }
function mcAvg(r, k){ return r && r.gp ? r[k] / r.gp : null; }

function mcFaces(g, sum){ const a = team(g.away), h = team(g.home); const on = g.played || g.live; const ws = g.played ? (g.as > g.hs ? 'a' : g.hs > g.as ? 'h' : '') : '';
  const face = (t, x) => { const sc = x === 'a' ? g.as : g.hs; const k = g.id + x; const bump = GN.shown[k] != null && GN.shown[k] !== sc; GN.shown[k] = sc; const r = apRank(t.id) || (x === 'a' ? g.ar : g.hr);
    return '<div class="mc-face ' + x + (ws && ws !== x ? ' dim' : '') + '" style="--tc:' + mcColor(t) + '">' + (mcLogo(t) ? '<span class="mc-disc"><img src="' + mcLogo(t) + '" alt=""></span>' : '<span class="mc-disc mc-txt">' + esc((t.short || '?').slice(0, 3).toUpperCase()) + '</span>')
      + '<span class="mc-tn">' + (r ? '<em>' + r + '</em>' : '') + esc((t.other ? (t.short || 'Opponent') : t.short).toUpperCase()) + '</span><span class="mc-rec">' + (t.other ? 'non-D-I' : esc(recStr(t.id)) + (confShort(t.id) ? ' · ' + esc(confShort(t.id)) : '')) + '</span>'
      + (on ? '<span class="mc-sc' + (bump ? ' bump' : '') + '">' + (sc == null ? 0 : sc) + '</span>' : '') + '</div>'; };
  let pod; const k = kickMs(g);
  if (g.played) pod = '<span class="mc-pl">FINAL</span><b class="mc-clk">' + (g.ot ? (g.ot > 1 ? g.ot : '') + 'OT' : '&nbsp;') + '</b>';
  else if (g.live) { const p = mcPod(g, sum); pod = '<span class="mc-pl"><i class="mc-dot"></i>' + esc(p[0]) + '</span><b class="mc-clk">' + esc(p[1] || '0:00') + '</b>'; }
  else pod = '<span class="mc-pl">TIP-OFF</span>' + (k && k > Date.now() ? '<b class="mc-clk mc-cd" data-sbcd="' + k + '">' + sbCd(k) + '</b>' : '<b class="mc-clk">' + esc(kick(g).replace(' ' + tzName(), '')) + '</b>');
  return face(a, 'a') + '<div class="mc-seam" aria-hidden="true"></div>' + face(h, 'h') + '<div class="mc-pod">' + pod + '</div>'; }
function mcRibbon(g, sum, ct){ const a = team(g.away), h = team(g.home); let items = [];
  const plays = sum && sum.plays || [];
  if ((g.live || g.played) && plays.length) items = plays.slice().reverse().map(p => { const t = p.tm ? team(p.tm) : null; return (t && !t.other ? '<b>' + esc(t.ab || t.short) + '</b> ' : '') + esc(p.x) + (p.s ? ' <em>' + esc(tname(g.away)) + ' ' + p.as + ', ' + esc(tname(g.home)) + ' ' + p.hs + '</em>' : ''); });
  else if (g.played) items = ['FINAL', esc(tname(g.away)) + ' ' + g.as + ', ' + esc(tname(g.home)) + ' ' + g.hs];
  else { items = [esc((ct.id === '252' ? 'BYU' : ct.short || ct.full).toUpperCase()) + ' BASKETBALL']; if (ct.id === '252') items.push('RISE AND SHOUT');
    items.push(esc(tname(g.away).toUpperCase()) + ' AT ' + esc(tname(g.home).toUpperCase())); items.push('TIP-OFF ' + esc(kick(g))); if (g.tv) items.push(esc(g.tv.split(',')[0])); }
  const run = items.map(x => '<span>' + x + '</span>').join('<i>&#9670;</i>') + '<i>&#9670;</i>';
  return '<div class="mc-marq">' + run + run + '</div>'; }
function mcBelly(g, sum){ const a = team(g.away), h = team(g.home); const ab = t => esc(t.other ? (t.short || 'OPP').slice(0, 4).toUpperCase() : t.ab);
  const head = lab => '<div class="mc-ph"><span style="--tc:' + mcColor(a) + '">' + ab(a) + '</span><em>' + lab + '</em><span style="--tc:' + mcColor(h) + '">' + ab(h) + '</span></div>';
  const row = (l, x, y, hi) => '<div class="mc-tr"><b' + (hi === 'a' ? ' class="hi"' : '') + '>' + x + '</b><em>' + l + '</em><b' + (hi === 'h' ? ' class="hi"' : '') + '>' + y + '</b></div>';
  if (!(g.live || g.played)) {
    const m = margin(g); const fav = m >= 0 ? g.home : g.away; const both = !a.other && !h.other;
    let html = '<div class="mc-pn">' + head(localDay(g) === todayStr ? 'TONIGHT' : 'GAME INFO') + row('TIP-OFF', esc(fmtDate(g.date, false)), esc(kick(g).replace(' ' + tzName(), '')) + ' ' + tzName()) + row('TV', '', esc((g.tv || 'not listed').split(',')[0]))
      + (g.spread != null ? row('LINE', '', esc(spreadText(g)) + (g.total != null ? ' · ' + g.total : '')) : '') + (both ? row('MODEL', '', esc(tname(fav)) + ' ' + pct(m >= 0 ? homeWin(g) : 1 - homeWin(g))) : '')
      + row('RECORD', a.other ? '—' : recStr(a.id), h.other ? '—' : recStr(h.id)) + (both ? row('POWER', '#' + a.prank, '#' + h.prank) : '') + '</div>';
    html += '<div class="mc-pn">' + head('PLAYERS TO WATCH') + mcWatch(g) + '</div>';
    return html; }
  const ls = sum && sum.ls || {}; const la = ls[g.away] || [], lh = ls[g.home] || []; const n = Math.max(2, la.length, lh.length);
  const per = i => i === 0 ? '1ST' : i === 1 ? '2ND' : (i - 1 > 1 ? (i - 1) : '') + 'OT';
  let html = '<div class="mc-pn">' + head('SCORE BY HALF') + (la.length || lh.length ? Array.from({length: n}, (_, i) => row(per(i), la[i] == null ? '—' : la[i], lh[i] == null ? '—' : lh[i], la[i] > lh[i] ? 'a' : lh[i] > la[i] ? 'h' : '')).join('') + row('TOTAL', g.as == null ? 0 : g.as, g.hs == null ? 0 : g.hs, g.as > g.hs ? 'a' : g.hs > g.as ? 'h' : '') : '<div class="mc-wait">Half scores show once the box score is in.</div>') + '</div>';
  const ta = sum && sum.ts && sum.ts[g.away], th = sum && sum.ts && sum.ts[g.home];
  if (ta && th) { const hiPct = (x, y) => +x > +y ? 'a' : +y > +x ? 'h' : ''; const lo = (x, y) => +x < +y ? 'a' : +y < +x ? 'h' : '';
    html += '<div class="mc-pn">' + head('TEAM STATS') + row('FG', esc(ta.fg) + ' <small>' + esc(ta.fgp) + '%</small>', esc(th.fg) + ' <small>' + esc(th.fgp) + '%</small>', hiPct(ta.fgp, th.fgp)) + row('3PT', esc(ta.tp) + ' <small>' + esc(ta.tpp) + '%</small>', esc(th.tp) + ' <small>' + esc(th.tpp) + '%</small>', hiPct(ta.tpp, th.tpp))
      + row('FT', esc(ta.ft), esc(th.ft), '') + row('REB', esc(ta.reb), esc(th.reb), hiPct(ta.reb, th.reb)) + row('AST', esc(ta.ast), esc(th.ast), hiPct(ta.ast, th.ast)) + row('TO', esc(ta.to), esc(th.to), lo(ta.to, th.to))
      + (ta.pip || th.pip ? row('PAINT', esc(ta.pip || 0), esc(th.pip || 0), hiPct(ta.pip, th.pip)) : '') + '</div>'; }
  const ld = [a, h].map(t => mcLeaders(sum, t.id));
  if (ld[0].length || ld[1].length) { html += '<div class="mc-pn mc-lead">' + head('LEADERS') + ['pts', 'reb', 'ast'].map(k => { const x = ld[0].find(o => o.k === k), y = ld[1].find(o => o.k === k); if (!x && !y) return '';
      const cell = o => { if (!o) return '—'; const s = mcSeasonOf(o.id); const av = mcAvg(s, o.k); return '<span class="mc-ln">' + esc(mcShort(o.n)) + '</span> <span class="mc-lv">' + o.v + '</span>' + (av != null && s.gp > 1 ? '<small>avg ' + num1(av) + '</small>' : ''); };
      return row(k.toUpperCase(), cell(x), cell(y), ''); }).join('') + '</div>'; }
  return html; }
/* before tip-off: each team's top three scorers this season (players.json) */
function mcWatch(g){ if (!PL_DATA) { plLoad().then(() => { if (/^#\/gamenight/.test(location.hash)) gnPaint(true); }); return '<div class="mc-wait">Loading season stats…</div>'; }
  const side = id => { const t = team(id); if (t.other) return '<div class="mc-wcol"><div class="mc-wait">' + esc(t.short || 'Opponent') + ': no D-I stats</div></div>';
    const rs = plTeamRows(id).filter(r => r.gp).sort((x, y) => y.pts / y.gp - x.pts / x.gp).slice(0, 3);
    return '<div class="mc-wcol">' + (rs.length ? rs.map(r => '<div class="mc-wp"><span class="mc-ln">' + esc(mcShort(r.n)) + '</span><span class="mc-wv">' + num1(r.pts / r.gp) + '<small>PTS</small> ' + num1(r.reb / r.gp) + '<small>REB</small> ' + num1(r.ast / r.gp) + '<small>AST</small></span></div>').join('') : '<div class="mc-wait">No games played yet.</div>') + '</div>'; };
  return '<div class="mc-watch">' + side(g.away) + side(g.home) + '</div><div class="mc-foot">season averages · ' + (PL_DATA.n ? 'ESPN season stats' : '') + '</div>'; }
function mcCrown(g, sum){ const ct = mcCrownTeam(g); const lg = mcLogo(ct); return '<span class="mc-cw">' + esc(mcSchool(ct)) + '</span><span class="mc-badge">' + (lg ? '<img src="' + lg + '" alt="">' : '') + '</span><span class="mc-cw">' + esc(mcVenue(g, sum, ct)) + '</span>'; }
/* the whole board; lite = the scoreboard-page version (no underbelly) */
function mcBoardHTML(g, sum, lite){ const a = team(g.away), h = team(g.home); const ct = mcCrownTeam(g);
  return '<section class="mcb' + (g.live ? ' is-live' : '') + (lite ? ' lite' : '') + '" style="--cr:' + mcColor(ct) + '" aria-label="Game night scoreboard: ' + esc(a.full + ' at ' + h.full) + '">'
    + '<div class="mc-rig" aria-hidden="true"><i></i><i></i><i></i></div>'
    + '<div class="mc-crown" id="mc-crown">' + mcCrown(g, sum) + '</div>'
    + '<div class="mc-drum" id="mc-drum">' + mcFaces(g, sum) + '</div>'
    + '<div class="mc-ring" id="mc-ring" aria-hidden="true">' + mcRibbon(g, sum, ct) + '</div>'
    + (lite ? '' : '<div class="mc-belly" id="mc-belly">' + mcBelly(g, sum) + '</div>') + '</section>'; }

/* ---------- the page ---------- */
let GN_WAKE = null;
function gnWake(on){ try { if (on && !GN_WAKE && navigator.wakeLock && !document.hidden) { navigator.wakeLock.request('screen').then(l => { GN_WAKE = l; l.addEventListener('release', () => { GN_WAKE = null; }); }).catch(() => {}); } else if (!on && GN_WAKE) { GN_WAKE.release(); GN_WAKE = null; } } catch (e) {} }
window.addEventListener('hashchange', () => { if (!/^#\/gamenight/.test(location.hash)) { gnWake(false); clearTimeout(GN.timer); GN.timer = null; } });
function gnPick(id){ const gs = G.filter(g => g.home === id || g.away === id).sort(byTip); return gs.find(g => g.live) || gs.find(g => !g.played && !g.off && localDay(g) >= todayStr) || gs.filter(g => g.played).pop() || null; }
/* demo: the favorite's last final replayed as a live game in the second half */
function gnDemoGame(){ const id = favId(); const last = G.filter(g => (g.home === id || g.away === id) && g.played).sort(byTip).pop() || G.filter(g => isFav(g) && g.played).sort(byTip).pop(); if (!last) return null; if (!GN.demo) GN.demo = Object.assign({}, last, {played: false, live: true, clk: '8:42 - 2nd Half', demoOf: last.id}); return GN.demo; }
function gnGame(id){ if (GN_DEMO) return gnDemoGame(); return id && GI[id] || null; }
function renderGameNight(id){ setNav('gamenight'); let g = gnGame(id);
  if (!g) { g = gnPick(favId()); if (!g) { view.innerHTML = '<div class="note">No ' + esc(tname(favId())) + ' game on the schedule. <a href="#/scores">Back to the scoreboard.</a></div>'; return; } try { history.replaceState(history.state, '', location.pathname + location.search + '#/gamenight/' + enc(g.id)); } catch (e) {} }
  if (GN.id !== g.id) { GN.id = g.id; GN.sum = null; GN.parts = {}; }
  const us = isFavTeam(g.home) ? g.home : isFavTeam(g.away) ? g.away : g.home;
  let html = backBar('#/game/' + enc(g.demoOf || g.id), '<a href="#/game/' + enc(g.demoOf || g.id) + '">Game page</a> &middot; ' + esc(fmtDateLong(g.date))) + '<div class="eyebrow" hidden>Game night' + (GN_DEMO ? ' &middot; practice mode (a replay of the last final)' : g.live ? ' &middot; updates live' : '') + '</div>';
  html += '<div id="gn-root">' + mcBoardHTML(g, GN.sum) + '<div id="gn-win">' + mcWinHTML(g, GN.sum) + '</div></div>';
  html += '<div class="gn-links"><a class="btn" href="#/game/' + enc(g.demoOf || g.id) + '">Full game page &amp; box score</a>' + (team(us).other ? '' : '<a class="btn" href="#/team/' + enc(us) + '">' + esc(tname(us)) + ' roster &amp; stats</a>') + '<a class="btn" href="#/scores/' + g.date + '">Scoreboard</a></div>';
  view.innerHTML = html; if (g.live && !GN.sum) { const b = $('.mcb'); if (b) b.classList.add('jt-wait'); }   /* 12-30: room for what the live box score adds to the board (hubbar.html) */ gnWake(!g.played); setTimeout(sbStart, 0); plLoad(); gnLoad(); }
/* repaint only the parts that changed, so the ribbon keeps scrolling and the page never jumps */
function gnPaint(force){ const g = gnGame(GN.id); if (!g || !$('#gn-root')) return; const ct = mcCrownTeam(g);
  const parts = {'mc-crown': mcCrown(g, GN.sum), 'mc-drum': mcFaces(g, GN.sum), 'mc-ring': mcRibbon(g, GN.sum, ct), 'mc-belly': mcBelly(g, GN.sum), 'gn-win': mcWinHTML(g, GN.sum)};
  const KEEP = uiSnap(), y0 = window.scrollY;
  Object.keys(parts).forEach(k => { const el = document.getElementById(k); if (el && (force || GN.parts[k] !== parts[k])) { el.innerHTML = parts[k]; GN.parts[k] = parts[k]; } });
  const b = $('.mcb'); if (b) b.classList.toggle('is-live', !!g.live); uiRestore(KEEP, y0); setTimeout(sbStart, 0); }
async function gnLoad(){ clearTimeout(GN.timer); GN.timer = null; const g = gnGame(GN.id); if (!g || !LIVE.on) return; const k = kickMs(g) || 0;
  const want = g.live || g.played || (k - Date.now() < 30 * 60e3); if (!want) { GN.timer = setTimeout(gnLoad, 5 * 60e3); return; }
  if (!GN.busy && !document.hidden) { GN.busy = true; try { const r = await (window.jshGet || fetch)(LIVE_API + '/game?event=' + enc(g.demoOf || g.id), {cache: 'no-store'}); if (r.ok) { const s = await r.json(); if (s && s.teams) { GN.sum = s; gnApply(g, s); } } } catch (e) {} GN.busy = false; }
  if (!/^#\/gamenight/.test(location.hash)) return; { const b = $('.mcb'); if (b) b.classList.remove('jt-wait'); } gnPaint(); if (!g.played || GN_DEMO) GN.timer = setTimeout(gnLoad, g.live ? 20e3 : 60e3); }
/* the summary is newer than the 30-second scoreboard poll: take its score and clock */
function gnApply(g, s){ if (GN_DEMO) { if (g.as == null) { g.as = 0; g.hs = 0; } const ls = s.ls || {}; const tot = id => (ls[id] || []).reduce((x, y) => x + y, 0); const fa = tot(g.away), fh = tot(g.home); if (fa || fh) { g.as = Math.round(fa * .8); g.hs = Math.round(fh * .8); } s.det = g.clk; return; }
  const ls = s.ls || {}; const tot = id => (ls[id] || []).reduce((x, y) => x + y, 0); const as = tot(g.away), hs = tot(g.home);
  if (s.st === 'FINAL') { if (!g.played) { g.played = true; g.live = false; g.st = 'FINAL'; g.clk = ''; g.ot = Math.max(0, (Math.max((ls[g.away] || []).length, (ls[g.home] || []).length) || 2) - 2); recalcRecords(); } if (as || hs) { g.as = as; g.hs = hs; } gnWake(false); }
  else if (LIVE_ST.test(s.st)) { g.live = true; g.clk = s.det || g.clk; if (as || hs) { g.as = as; g.hs = hs; } } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && /^#\/gamenight/.test(location.hash) && GN.id) gnLoad(); });
/* the board atop the scoreboard on a day your team plays */
function gnScoresHTML(d){ const id = favId(); if (d !== todayStr && !GN_DEMO) return ''; const g = GN_DEMO ? gnDemoGame() : G.filter(x => (x.home === id || x.away === id) && !x.off && localDay(x) === todayStr).sort(byTip)[0]; if (!g) return '';
  return '<div class="mc-home">' + mcBoardHTML(g, GN.id === g.id ? GN.sum : null, true) + '<div class="gn-links" style="justify-content:center"><a class="btn" href="#/gamenight/' + enc(g.id) + '">Open Game night &rsaquo;</a></div></div>'; }
/* ---------- Roster & player stats on team pages (2026-11-05) ----------
   Season totals for every D-I player come from /cbb/data/players.json (fetch_players.mjs, ESPN, every refresh), loaded only
   when a team page or Game night needs it; the roster (jersey, position, height, class, hometown, injuries) comes from the
   live relay's /roster (six-hour cache). Per game or season totals, tap a column to sort. Starts folded (fold.js). */
let PL_DATA = null, PL_BYID = {}, PL_P = null;
function plLoad(){ if (PL_DATA) return Promise.resolve(PL_DATA); if (PL_P) return PL_P;
  PL_P = fetch('/cbb/data/players.json').then(r => r.ok ? r.json() : null).catch(() => null).then(j => { PL_P = null; if (j && j.t && j.cols) { PL_DATA = j; PL_BYID = {}; Object.keys(j.t).forEach(tid => j.t[tid].forEach(r => { const o = plObj(r); o.tid = tid; PL_BYID[o.id] = o; })); } return PL_DATA; });
  return PL_P; }
function plObj(r){ const o = {}; PL_DATA.cols.forEach((k, i) => { o[k] = r[i]; }); return o; }
const plTeamRows = id => PL_DATA && PL_DATA.t[id] ? PL_DATA.t[id].map(plObj) : [];
const RO = {}, RO_P = {};
function roLoad(id){ if (RO[id]) return Promise.resolve(RO[id]); if (RO_P[id]) return RO_P[id]; if (!LIVE.on) return Promise.resolve(null);
  RO_P[id] = fetch(LIVE_API + '/roster?team=' + enc(id)).then(r => r.ok ? r.json() : null).catch(() => null).then(j => { delete RO_P[id]; if (j && j.ath) RO[id] = j; return RO[id] || null; }); return RO_P[id]; }
const TPS = Object.assign({k: 'pts', dir: -1, tot: false}, lsGet('cbb-tps', {}));
const TPS_PG = [['gp', 'GP', 'i'], ['min', 'MIN', 'a'], ['pts', 'PTS', 'a'], ['reb', 'REB', 'a'], ['ast', 'AST', 'a'], ['stl', 'STL', 'a'], ['blk', 'BLK', 'a'], ['to', 'TO', 'a', 1], ['fgp', 'FG%', 'p'], ['tpm', '3PM', 'a'], ['tpp', '3P%', 'p'], ['ftp', 'FT%', 'p']];
const TPS_TOT = [['gp', 'GP', 'i'], ['min', 'MIN', 'i'], ['pts', 'PTS', 'i'], ['reb', 'REB', 'i'], ['ast', 'AST', 'i'], ['stl', 'STL', 'i'], ['blk', 'BLK', 'i'], ['to', 'TO', 'i', 1], ['fg', 'FG', 'm'], ['tp', '3PT', 'm'], ['ft', 'FT', 'm'], ['dd', 'DBL-DBL', 'i']];
const PAIR = {fg: ['fgm', 'fga'], tp: ['tpm', 'tpa'], ft: ['ftm', 'fta'], fgp: ['fgm', 'fga'], tpp: ['tpm', 'tpa'], ftp: ['ftm', 'fta']};
/* the number a cell sorts by, and the text it shows */
function tpsVal(p, c){ const s = p.s; if (!s || !s.gp) return null; const k = c[0], f = c[2];
  if (f === 'p') { const q = PAIR[k]; return s[q[1]] ? s[q[0]] / s[q[1]] : null; } if (f === 'm') return s[PAIR[k][0]]; if (f === 'a') return s[k] / s.gp; return s[k]; }
function tpsTxt(p, c){ const v = tpsVal(p, c); if (v == null) return '—'; const f = c[2]; if (f === 'p') return (v * 100).toFixed(1); if (f === 'a') return num1(v); if (f === 'm') { const q = PAIR[c[0]]; return p.s[q[0]] + '-' + p.s[q[1]]; } return String(v); }
function tpsPlayers(id){ const stats = plTeamRows(id); const ro = RO[id]; const byId = {}; stats.forEach(s => { byId[s.id] = s; });
  const list = []; const seen = new Set();
  (ro && ro.ath || []).forEach(r => { seen.add(String(r.id)); list.push({id: String(r.id), n: r.n, no: r.no, pos: r.pos, ht: r.ht, cls: r.cls, from: r.from, inj: r.inj, s: byId[r.id] || null}); });
  stats.forEach(s => { if (!seen.has(String(s.id))) list.push({id: String(s.id), n: s.n, no: '', pos: s.pos, ht: '', cls: '', from: '', inj: '', s}); });
  return list; }
function tpsTableHTML(id){ const cols = TPS.tot ? TPS_TOT : TPS_PG; const sk = cols.some(c => c[0] === TPS.k) ? TPS.k : 'pts'; const col = cols.find(c => c[0] === sk); const dir = TPS.dir || -1;
  const ps = tpsPlayers(id); if (!ps.length) return '<div class="note">' + (PL_DATA || RO[id] ? 'No roster or stats for this team yet.' : 'Couldn’t load the roster and stats right now. Try again in a minute.') + '</div>';
  const played = ps.filter(p => p.s && p.s.gp), rest = ps.filter(p => !(p.s && p.s.gp));
  played.sort((x, y) => { const a = tpsVal(x, col), b = tpsVal(y, col); if (a == null && b == null) return 0; if (a == null) return 1; if (b == null) return -1; return (a - b) * dir || x.n.localeCompare(y.n); });
  rest.sort((x, y) => (+x.no || 99) - (+y.no || 99));
  const row = p => '<tr' + (p.s && p.s.gp ? '' : ' class="tps-dnp"') + '><td class="tps-pl"' + (p.from ? ' title="' + esc(p.from) + '"' : '') + '><span class="tps-no">' + (p.no ? '#' + esc(p.no) : '') + '</span><span class="tps-who"><a class="tl" href="#/player/' + enc(p.id) + '"><b>' + esc(p.n) + '</b></a><span class="tps-sub">' + esc([p.pos, p.cls, p.ht].filter(Boolean).join(' · ')) + (p.inj ? ' <span class="pill bad">' + esc(p.inj) + '</span>' : '') + (p.s && p.s.gp ? '' : ' <i>hasn’t played</i>') + '</span></span></td>'
    + cols.map(c => '<td class="r' + (c[0] === sk ? ' srt' : '') + '">' + tpsTxt(p, c) + '</td>').join('') + '</tr>';
  const head = '<tr><th class="tps-pl">Player</th>' + cols.map(c => '<th class="r sort' + (c[0] === sk ? ' sorted' + (dir > 0 ? ' asc' : '') : '') + '" data-tpk="' + c[0] + '">' + c[1] + '</th>').join('') + '</tr>';
  return '<div class="tblwrap"><table class="tbl tps"><thead>' + head + '</thead><tbody>' + played.map(row).join('') + rest.map(row).join('') + '</tbody></table></div>'; }
function tpsInner(id){ const ro = RO[id]; const n = PL_DATA ? plTeamRows(id).length : 0;
  return '<div class="tps-bar"><div class="seg"><button type="button" data-tpm="0" class="' + (TPS.tot ? '' : 'on') + '">Per game</button><button type="button" data-tpm="1" class="' + (TPS.tot ? 'on' : '') + '">Season totals</button></div>'
    + (ro && ro.coach ? '<span class="muted">Head coach ' + esc(ro.coach) + '</span>' : '') + '</div>' + tpsTableHTML(id)
    + '<p class="mini">Season stats from ESPN, updated with every refresh' + (n ? '' : ' (none yet this season)') + '; roster from ESPN. Tap a column to sort. Shooting percentages need at least one attempt.</p>'; }
function teamPlayersHTML(id){ const ready = PL_DATA && RO[id];
  return '<div class="sec" id="s-pstats"><h2>Roster &amp; player stats</h2><span class="muted">' + esc(tname(id)) + ' this season</span></div><div id="tps" data-team="' + esc(id) + '">' + (ready ? tpsInner(id) : '<div class="note">Loading the roster and season stats…</div>') + '</div>'; }
function tpsFill(id){ Promise.all([plLoad(), roLoad(id)]).then(() => { const el = $('#tps'); if (el && el.dataset.team === id) el.innerHTML = tpsInner(id); }); }
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('#tps [data-tpk], #tps [data-tpm]'); if (!t) return; const el = $('#tps'); if (!el) return;
  if (t.dataset.tpm != null) TPS.tot = t.dataset.tpm === '1';
  else { const k = t.dataset.tpk; if (TPS.k === k) TPS.dir = -TPS.dir; else { TPS.k = k; const c = (TPS.tot ? TPS_TOT : TPS_PG).find(x => x[0] === k); TPS.dir = c && c[3] ? 1 : -1; } }
  lsSet('cbb-tps', TPS); el.innerHTML = tpsInner(el.dataset.team); });
/* ---------- analytics: team stat ranks, the short version, the tale of the tape, player pages (2026-11-12) ----------
   Jamo's analytics upgrade (he picked: stat ranks everywhere, matchup edges on game pages, deeper player analytics and
   a plain-English read; one hub at a time, "Do CBB next"). College basketball had none of it and no player pages.
   Where the numbers come from, and what that allows:
   - Team stats are added up from the season totals of every D-I player (/cbb/data/players.json, the file the roster
     table already loads) plus points for and against from the schedule. There are no opponent box scores for 365
     teams, so the defense side is points allowed, steals and blocks; nothing here is per possession.
   - Every stat is ranked across Division I (ties share a rank; green is the top 50, red the bottom 50).
   - Team page: "The short version" (a few lines assembled from the ranks, no AI) and a "Where they rank" card.
   - Rankings > Team stats: every team for one stat at a time.
   - Game page: a tale of the tape (each team's number and rank, who has the edge) with the widest gaps spelled out,
     including each offense against the other defense.
   - Player page (#/player/<ESPN id>): photo, number, season averages, and where he stands among D-I rotation players
     and at his position in each key number, with a bar. Roster names link to it.
   All of it waits for players.json; pages show a slot that fills when the file lands (it is cached after that).
   A stat row is [key, name, group, lower is better, format, short name, 1 = style only (no good or bad), word for a sentence]. */
const AN_STATS = [
  ['ppg', 'Points per game', 'Offense', 0, '1', 'Points', 0, 'scoring'], ['efg', 'Effective field goal %', 'Offense', 0, '%', 'Shooting', 0, 'shooting'],
  ['tpp', '3-point %', 'Offense', 0, '%', '3-point %', 0, 'three-point shooting'], ['tpmg', 'Threes made per game', 'Offense', 0, '1', 'Threes made', 0, 'three-point volume'],
  ['tpar', 'Threes per shot', 'Offense', 0, '%', 'Threes per shot', 1, ''], ['ftp', 'Free throw %', 'Offense', 0, '%', 'Free throws', 0, 'free-throw shooting'],
  ['ftr', 'Free throws per shot', 'Offense', 0, '3', 'Getting to the line', 0, 'trips to the line'], ['apg', 'Assists per game', 'Offense', 0, '1', 'Assists', 0, 'passing'],
  ['topg', 'Turnovers per game', 'Offense', 1, '1', 'Turnovers', 0, 'ball security'], ['ato', 'Assists per turnover', 'Offense', 0, '2', 'Assist/turnover', 0, 'assist-to-turnover ratio'],
  ['papg', 'Points allowed per game', 'Defense', 1, '1', 'Points allowed', 0, 'scoring defense'], ['rpg', 'Rebounds per game', 'Defense', 0, '1', 'Rebounds', 0, 'rebounding'],
  ['spg', 'Steals per game', 'Defense', 0, '1', 'Steals', 0, 'knack for steals'], ['bpg', 'Blocks per game', 'Defense', 0, '1', 'Blocks', 0, 'shot blocking'],
  ['mov', 'Scoring margin per game', 'Overall', 0, 's', 'Scoring margin', 0, 'scoring margin']];
const AN_BY = {}; AN_STATS.forEach(d => { AN_BY[d[0]] = d; });
const AN_GROUPS = [['Offense', 'Offense'], ['Defense', 'Defense and the glass'], ['Overall', 'Overall']];
let AN_CACHE = null;
const anFmt = (d, v) => v == null || !isFinite(v) ? '—' : d[4] === '%' ? (v * 100).toFixed(1) + '%' : d[4] === '2' ? v.toFixed(2) : d[4] === '3' ? v.toFixed(3).replace(/^0/, '') : d[4] === 's' ? sgn1(v) : num1(v);
const anPoss = n => n + (/s$/i.test(n) ? '’' : '’s');
/* every D-I team's numbers and ranks (needs players.json; null until it is loaded) */
function anRanks(){ if (!PL_DATA) return null; const key = String(PL_DATA.asof || '') + '|' + G.filter(g => g.played).length; if (AN_CACHE && AN_CACHE.key === key) return AN_CACHE;
  const rows = TEAMS.map(t => { const ps = plTeamRows(t.id); const s = {pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, to: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0}; let gp = 0;
    ps.forEach(p => { gp = Math.max(gp, p.gp || 0); Object.keys(s).forEach(k => { s[k] += p[k] || 0; }); });
    let n = 0, pf = 0, pa = 0; G.forEach(g => { if (!g.played || (g.home !== t.id && g.away !== t.id)) return; n++; const home = g.home === t.id; pf += home ? g.hs : g.as; pa += home ? g.as : g.hs; });
    const v = {}; if (n) { v.ppg = pf / n; v.papg = pa / n; v.mov = (pf - pa) / n; }
    if (gp) { if (s.fga) { v.efg = (s.fgm + 0.5 * s.tpm) / s.fga; v.tpar = s.tpa / s.fga; v.ftr = s.fta / s.fga; } if (s.tpa) v.tpp = s.tpm / s.tpa; if (s.fta) v.ftp = s.ftm / s.fta;
      v.tpmg = s.tpm / gp; v.apg = s.ast / gp; v.topg = s.to / gp; if (s.to) v.ato = s.ast / s.to; v.rpg = s.reb / gp; v.spg = s.stl / gp; v.bpg = s.blk / gp; }
    return {id: t.id, v, gp, n, top: ps.slice().sort((a, b) => (b.pts / (b.gp || 1)) - (a.pts / (a.gp || 1)))[0] || null, pts: s.pts}; });
  const by = {}; AN_STATS.forEach(d => { const list = rows.filter(x => x.v[d[0]] != null && isFinite(x.v[d[0]])).map(x => ({id: x.id, v: x.v[d[0]]})).sort((a, b) => d[3] ? a.v - b.v : b.v - a.v); const m = {};
    list.forEach((x, i) => { m[x.id] = {v: x.v, r: i && Math.abs(list[i - 1].v - x.v) < 1e-9 ? m[list[i - 1].id].r : i + 1}; }); by[d[0]] = {m, n: list.length, list}; });
  const info = {}; rows.forEach(x => { info[x.id] = x; });
  return AN_CACHE = {key, by, info}; }
const anCls = (r, n) => r <= 50 ? ' top' : r > n - 50 ? ' low' : '';
function anTeamRanksHTML(id){ const A = anRanks(); if (!A || !A.info[id] || !(A.info[id].gp || A.info[id].n)) return ''; const t = team(id);
  const grp = g => '<div class="srk-g"><div class="srk-h">' + g[1] + '</div>' + AN_STATS.filter(d => d[2] === g[0]).map(d => { const R = A.by[d[0]], e = R.m[id]; if (!e) return '';
    return '<a class="srk-r" href="#/rankings/stats/' + d[0] + '"><span class="k">' + esc(d[1]) + '</span><span class="v">' + esc(anFmt(d, e.v)) + '</span><span class="r' + (d[6] ? '' : anCls(e.r, R.n)) + '">' + ordinal(e.r) + '</span></a>'; }).join('') + '</div>';
  return '<div class="card srk" id="s-ranks"><div class="hd"><h3>Where ' + esc(tname(id)) + ' ranks in Division I</h3><span class="mini">out of ' + A.by.ppg.n + ' teams · green is the top 50, red the bottom 50 · tap a stat for the full list</span></div><div class="bd"><div class="srk-grid">' + AN_GROUPS.map(grp).join('') + '</div></div></div>'; }
function anTeamReadHTML(id){ const A = anRanks(); if (!A) return ''; const I = A.info[id]; if (!I || !I.n) return ''; const n = A.by.ppg.n; const r = k => A.by[k].m[id] ? A.by[k].m[id].r : null;
  const tier = x => x <= 25 ? 'one of the best in the country' : x <= 75 ? 'strong' : x <= n * 0.58 ? 'about average' : x <= n * 0.82 ? 'below average' : 'near the bottom';
  const L = [['efg', 'shooting'], ['tpp', 'three-point shooting'], ['ftp', 'free throws'], ['ftr', 'getting to the line'], ['apg', 'sharing the ball'], ['topg', 'taking care of the ball'], ['rpg', 'rebounding'], ['spg', 'getting steals'], ['bpg', 'blocking shots']];
  const ranked = L.map(x => ({w: x[1], r: r(x[0])})).filter(x => x.r); const best = ranked.slice().sort((x, y) => x.r - y.r).filter(x => x.r <= 40).slice(0, 3), worst = ranked.slice().sort((x, y) => y.r - x.r).filter(x => x.r > n - 60).slice(0, 2);
  let txt = ''; if (r('ppg')) txt += '<b>Offense:</b> ' + tier(r('ppg')) + ' (' + ordinal(r('ppg')) + ' in points).'; if (r('papg')) txt += ' <b>Defense:</b> ' + tier(r('papg')) + ' (' + ordinal(r('papg')) + ' in points allowed).';
  if (best.length) txt += ' <b>Best at:</b> ' + best.map(x => x.w + ' (' + ordinal(x.r) + ')').join(', ') + '.'; if (worst.length) txt += ' <b>Soft spots:</b> ' + worst.map(x => x.w + ' (' + ordinal(x.r) + ')').join(', ') + '.';
  if (r('tpar') && r('tpar') <= 40) txt += ' Lives at the three-point line (' + ordinal(r('tpar')) + ' in threes per shot).'; else if (r('tpar') && r('tpar') > n - 40) txt += ' Rarely shoots threes (' + ordinal(r('tpar')) + ' in threes per shot).';
  if (I.top && I.top.gp && I.pts) { const ppg = I.top.pts / I.top.gp, sh = I.top.pts / I.pts; txt += ' ' + (sh >= 0.27 ? 'Leans on ' : 'Leading scorer: ') + '<a href="#/player/' + enc(I.top.id) + '">' + esc(I.top.n) + '</a>' + (sh >= 0.27 ? ' (' + num1(ppg) + ' a game, ' + Math.round(sh * 100) + '% of the points).' : ', ' + num1(ppg) + ' a game.'); }
  const close = G.filter(g => g.played && (g.home === id || g.away === id) && Math.abs(g.hs - g.as) <= 5), cw = close.filter(g => (g.home === id ? g.hs - g.as : g.as - g.hs) > 0).length; if (close.length >= 2) txt += ' ' + cw + '-' + (close.length - cw) + ' in games decided by 5 or fewer.';
  return txt ? '<div class="sec" id="s-read"><h2>The short version</h2><span class="muted">' + I.n + ' game' + (I.n === 1 ? '' : 's') + ' so far' + (I.n < 6 ? ' · early numbers swing a lot' : '') + ' · ranks are out of ' + n + ' D-I teams</span></div><div class="note tread">' + txt + '</div>' : ''; }
/* the team page slot: the read and the rank card, once the stats file is in */
function anTeamSlot(id){ const A = anRanks(); return '<div id="an-team" data-team="' + esc(id) + '">' + (A ? anTeamReadHTML(id) + anTeamRanksHTML(id) : '') + '</div>'; }
function anTeamFill(id){ if (PL_DATA) return; plLoad().then(() => { const el = $('#an-team'); if (el && el.dataset.team === String(id) && PL_DATA) el.innerHTML = anTeamReadHTML(id) + anTeamRanksHTML(id); }); }

/* Rankings > Team stats: all of Division I for one stat */
function anRankPageHTML(key){ const A = anRanks(); if (!A) return '<div class="note">Loading team stats…</div>'; const d = AN_BY[key] || AN_STATS[0], R = A.by[d[0]], fav = favId();
  let html = '<div class="srk-picks">' + AN_GROUPS.map(g => '<div class="srk-pick"><span class="srk-h">' + g[1] + '</span><div class="srk-chips">' + AN_STATS.filter(x => x[2] === g[0]).map(x => '<a class="srk-chip' + (x[0] === d[0] ? ' on' : '') + '" href="#/rankings/stats/' + x[0] + '">' + esc(x[5]) + '</a>').join('') + '</div></div>').join('') + '</div>';
  html += '<div class="sec"><h2>' + esc(d[1]) + '</h2><span class="muted">' + (d[3] ? 'fewest first' : 'most first') + ' · ' + R.n + ' D-I teams</span></div>';
  if (!R.n) return html + '<div class="note">No games yet. This fills in once the season starts.</div>';
  return html + '<div class="tblwrap"><table class="tbl"><thead><tr><th class="r">#</th><th>Team</th><th class="r">' + esc(d[5]) + '</th><th class="r">Games</th><th class="r">Record</th><th>Conference</th></tr></thead><tbody>'
    + R.list.map(x => '<tr class="click' + (x.id === fav ? ' me' : '') + '" data-href="#/team/' + enc(x.id) + '"><td class="r">' + R.m[x.id].r + '</td><td class="nw">' + logoImg(team(x.id)) + ' ' + rk(x.id) + esc(tname(x.id)) + '</td><td class="r"><b>' + esc(anFmt(d, x.v)) + '</b></td><td class="r dim">' + A.info[x.id].n + '</td><td class="r dim">' + recStr(x.id) + '</td><td class="dim">' + esc(confShort(x.id)) + '</td></tr>').join('') + '</tbody></table></div>'
    + '<p class="mini">Shooting, passing, rebounding, steals and blocks are added up from every player’s season totals (ESPN); points for and against come from the schedule. Per game, not per possession.</p>'; }
function anRenderRankStats(key){ const d = AN_BY[key] || AN_STATS[0];
  let html = pageHead('College basketball · rankings', 'Team stats', 'Where every Division I team ranks in each stat. Pick a stat, then tap a team for its page.');
  html += '<div class="seg" style="margin:0 0 14px">' + [['ap', 'AP Top 25'], ['coaches', 'Coaches poll'], ['power', 'Hub power'], ['stats', 'Team stats']].map(m => '<a href="#/rankings/' + m[0] + '" class="' + (m[0] === 'stats' ? 'on' : '') + '">' + m[1] + '</a>').join('') + '</div>';
  view.innerHTML = html + '<div id="an-rank" data-key="' + esc(d[0]) + '">' + anRankPageHTML(d[0]) + '</div>'; anRankFill(d[0]); }
function anRankFill(key){ if (PL_DATA) return; plLoad().then(() => { const el = $('#an-rank'); if (el && PL_DATA) el.innerHTML = anRankPageHTML(el.dataset.key); }); }

/* game page: the tale of the tape */
function anGameInner(g){ const A = anRanks(); if (!A) return ''; const a = team(g.away), h = team(g.home); if (a.other || h.other) return ''; const ia = A.info[a.id], ih = A.info[h.id]; if (!ia || !ih || !ia.n || !ih.n) return '';
  const ab = t => t.ab || t.short || tname(t.id); const rows = AN_STATS.filter(d => !d[6]).map(d => { const R = A.by[d[0]], ea = R.m[a.id], eh = R.m[h.id]; return ea && eh ? {d, ea, eh, gap: eh.r - ea.r} : null; }).filter(Boolean);
  const edges = rows.map(x => ({gap: Math.abs(x.gap), who: x.gap > 0 ? a : h, txt: '<b>' + esc(anPoss(tname((x.gap > 0 ? a : h).id))) + '</b> ' + x.d[7] + ' (' + ordinal((x.gap > 0 ? x.ea : x.eh).r) + ') to ' + esc(anPoss(tname((x.gap > 0 ? h : a).id))) + ' (' + ordinal((x.gap > 0 ? x.eh : x.ea).r) + ')'}));
  [[a, h], [h, a]].forEach(([o, d]) => { const ro = A.by.ppg.m[o.id], rd = A.by.papg.m[d.id]; if (!ro || !rd) return; const gap = rd.r - ro.r; edges.push({gap: Math.abs(gap), who: gap > 0 ? o : d, txt: gap > 0 ? '<b>' + esc(anPoss(tname(o.id))) + '</b> offense (' + ordinal(ro.r) + ' in points) against ' + esc(anPoss(tname(d.id))) + ' defense (' + ordinal(rd.r) + ' in points allowed)' : '<b>' + esc(anPoss(tname(d.id))) + '</b> defense (' + ordinal(rd.r) + ' in points allowed) against ' + esc(anPoss(tname(o.id))) + ' offense (' + ordinal(ro.r) + ' in points)'}); });
  const top = edges.filter(x => x.gap >= 60).sort((x, y) => y.gap - x.gap).slice(0, 3); const few = Math.min(ia.n, ih.n) < 6;
  return '<div class="card edg" style="margin-top:14px"><div class="hd"><h3>Tale of the tape</h3><span class="mini">each team’s number and its rank in Division I, out of ' + A.by.ppg.n + (few ? ' · only ' + Math.min(ia.n, ih.n) + ' game' + (Math.min(ia.n, ih.n) === 1 ? '' : 's') + ' in for one side, so early numbers' : '') + '</span></div><div class="bd">'
    + (top.length ? '<div class="edg-top"><div class="edg-h">Biggest edges</div>' + top.map(x => '<div class="edg-b" style="--ec:' + uiColor(x.who) + '">' + x.txt + '</div>').join('') + '</div>' : '')
    + '<div class="tape"><div class="tape-r tape-hd"><span></span><span>' + esc(ab(a)) + '</span><span>' + esc(ab(h)) + '</span><span>Edge</span></div>' + rows.map(x => { const who = Math.abs(x.gap) < 40 ? null : (x.gap > 0 ? a : h), big = Math.abs(x.gap) >= 120;
      return '<div class="tape-r"><span class="k">' + esc(x.d[5]) + '</span><span class="v">' + esc(anFmt(x.d, x.ea.v)) + '<small>' + ordinal(x.ea.r) + '</small></span><span class="v">' + esc(anFmt(x.d, x.eh.v)) + '<small>' + ordinal(x.eh.r) + '</small></span><span class="e' + (who ? (big ? ' big' : ' on') : '') + '"' + (who ? ' style="--ec:' + uiColor(who) + '"' : '') + '>' + (who ? esc(ab(who)) : 'even') + '</span></div>'; }).join('') + '</div></div></div>'; }
function anGameSlot(g){ const a = team(g.away), h = team(g.home); if (a.other || h.other) return ''; return '<div id="an-game" data-id="' + esc(g.id) + '">' + anGameInner(g) + '</div>'; }
function anGameFill(g){ if (PL_DATA) return; plLoad().then(() => { const el = $('#an-game'); if (el && el.dataset.id === String(g.id) && PL_DATA) el.innerHTML = anGameInner(g); }); }

/* ---------- player pages ---------- */
/* [key, name, value from a player's totals, lower is better, format] */
const AN_PSTATS = [['ppg', 'Points', p => p.pts / p.gp, 0, '1'], ['rpg', 'Rebounds', p => p.reb / p.gp, 0, '1'], ['apg', 'Assists', p => p.ast / p.gp, 0, '1'], ['spg', 'Steals', p => p.stl / p.gp, 0, '1'], ['bpg', 'Blocks', p => p.blk / p.gp, 0, '1'],
  ['ts', 'True shooting %', p => p.fga >= 3 * p.gp && p.fga + 0.44 * p.fta > 0 ? p.pts / (2 * (p.fga + 0.44 * p.fta)) : null, 0, '%'], ['tpp', '3-point %', p => p.tpa >= 1.5 * p.gp ? p.tpm / p.tpa : null, 0, '%'],
  ['ftp', 'Free throw %', p => p.fta >= 1.5 * p.gp ? p.ftm / p.fta : null, 0, '%'], ['ato', 'Assists per turnover', p => p.to ? p.ast / p.to : null, 0, '2'], ['topg', 'Turnovers', p => p.to / p.gp, 1, '1'], ['mpg', 'Minutes', p => p.min / p.gp, 0, '1']];
let AN_POOL = null;
const anPosOf = p => { const x = String(p.pos || '').charAt(0).toUpperCase(); return x === 'G' || x === 'F' || x === 'C' ? x : ''; };
const AN_POSN = {G: 'guards', F: 'forwards', C: 'centers'};
const anOrd = n => n >= 1000 ? n.toLocaleString() + ordinal(n).replace(/^\d+/, '') : ordinal(n);   /* 3,003rd */
/* rotation players: at least half his team's games and 10 minutes a night; each stat's values sorted best first, overall and by position */
function anPool(){ if (!PL_DATA) return null; if (AN_POOL && AN_POOL.asof === PL_DATA.asof) return AN_POOL; const tg = {}; Object.keys(PL_DATA.t).forEach(tid => { tg[tid] = Math.max(0, ...plTeamRows(tid).map(p => p.gp || 0)); });
  const list = Object.values(PL_BYID).filter(p => p.gp && p.gp >= Math.max(1, Math.ceil(0.5 * (tg[p.tid] || 0))) && p.min / p.gp >= 10); const all = {}, pos = {};
  AN_PSTATS.forEach(s => { const vals = list.map(p => ({v: s[2](p), g: anPosOf(p)})).filter(x => x.v != null && isFinite(x.v)); const srt = a => a.sort((x, y) => s[3] ? x - y : y - x);
    all[s[0]] = srt(vals.map(x => x.v)); pos[s[0]] = {}; ['G', 'F', 'C'].forEach(g => { pos[s[0]][g] = srt(vals.filter(x => x.g === g).map(x => x.v)); }); });
  return AN_POOL = {asof: PL_DATA.asof, n: list.length, ids: new Set(list.map(p => String(p.id))), all, pos}; }
/* place among a best-first list: 1 + how many are strictly better */
function anPlace(arr, v, low){ let b = 0; for (const x of arr) { if (low ? x < v - 1e-12 : x > v + 1e-12) b++; else break; } return {r: b + 1, n: arr.length}; }
function anPlayerHTML(p){ const t = team(p.tid), ro = RO[p.tid], r = ro && (ro.ath || []).find(x => String(x.id) === String(p.id)) || {}; const P = anPool(), g = anPosOf(p), qual = P.ids.has(String(p.id)), gp = p.gp || 0;
  const per = k => gp ? num1(p[k] / gp) : '—', pc = (m, a) => a ? (100 * m / a).toFixed(1) + '%' : '—'; const ini = String(p.n).split(/\s+/).map(x => x.charAt(0)).join('').slice(0, 2).toUpperCase();
  let html = backBar('#/team/' + enc(p.tid), '<a href="#/team/' + enc(p.tid) + '">' + esc(tname(p.tid)) + '</a><span class="dim"> › </span>roster');
  html += '<div class="thead hero plh" style="--team:' + uiColor(t) + '"><div class="bar" style="background:' + uiColor(t) + '"></div><div class="plh-ph"><i>' + esc(ini) + '</i><img src="https://a.espncdn.com/combiner/i?img=/i/headshots/mens-college-basketball/players/full/' + esc(p.id) + '.png&amp;w=350&amp;h=254" alt="' + esc(p.n) + '" onload="var i=this.previousElementSibling;if(i)i.remove()" onerror="this.remove()"></div>'
    + '<div class="ttl"><div class="eyebrow">' + esc([t.full || tname(p.tid), r.pos || p.pos, r.cls].filter(Boolean).join(' · ')) + '</div><h1>' + (r.no ? '<span class="plh-no">#' + esc(r.no) + ' </span>' : '') + esc(p.n) + '</h1><div class="meta">' + [r.ht, r.from, r.inj ? '<span class="pill bad">' + esc(r.inj) + '</span>' : ''].filter(Boolean).map(x => '<span>' + (x.charAt(0) === '<' ? x : esc(x)) + '</span>').join('') + '</div></div>'
    + '<div class="ranks"><div class="rb"><div class="v">' + per('pts') + '</div><div class="k">Points</div></div><div class="rb"><div class="v">' + per('reb') + '</div><div class="k">Rebounds</div></div><div class="rb"><div class="v">' + per('ast') + '</div><div class="k">Assists</div></div></div></div>';
  if (!gp) return html + '<div class="note">' + esc(p.n) + ' hasn’t played yet this season.</div>';
  html += '<div class="grid g4" style="margin-top:14px">' + tile('Games', String(gp), per('min') + ' minutes a game') + tile('Shooting', pc(p.fgm, p.fga), p.fgm + ' of ' + p.fga + ' from the field') + tile('Threes', pc(p.tpm, p.tpa), p.tpm + ' of ' + p.tpa + ' · ' + per('tpm') + ' made a game') + tile('Free throws', pc(p.ftm, p.fta), p.ftm + ' of ' + p.fta) + '</div>'
    + '<div class="grid g4" style="margin-top:10px">' + tile('Steals', per('stl'), 'a game') + tile('Blocks', per('blk'), 'a game') + tile('Turnovers', per('to'), 'a game') + tile('Double-doubles', String(p.dd || 0), 'this season') + '</div>';
  const bars = AN_PSTATS.map(s => { const v = s[2](p); if (v == null || !isFinite(v) || !P.all[s[0]].length) return ''; const o = anPlace(P.all[s[0]], v, s[3]), q = g && P.pos[s[0]][g].length ? anPlace(P.pos[s[0]][g], v, s[3]) : null; const pct = o.n > 1 ? 1 - (o.r - 1) / (o.n - 1) : 1;
    return '<div class="anb"><span class="l">' + esc(s[1]) + '</span><span class="t"><i class="' + (pct >= 0.8 ? 'good' : pct <= 0.2 ? 'bad' : '') + '" style="width:' + Math.max(2, Math.round(pct * 100)) + '%"></i></span><span class="v"><b>' + (s[4] === '%' ? (v * 100).toFixed(1) + '%' : s[4] === '2' ? v.toFixed(2) : num1(v)) + '</b><small>' + anOrd(o.r) + ' of ' + o.n.toLocaleString() + (q ? ' · ' + anOrd(q.r) + ' of ' + q.n.toLocaleString() + ' ' + AN_POSN[g] : '') + '</small></span></div>'; }).join('');
  html += '<div class="sec" id="s-analytics"><h2>How he ranks</h2><span class="muted">against ' + P.n.toLocaleString() + ' D-I rotation players' + (g ? ' and against ' + AN_POSN[g] : '') + ' · season to date</span></div><div class="card"><div class="bd" style="padding-top:14px">'
    + (qual ? '' : '<div class="mini" style="margin-bottom:8px">Not enough minutes to count as a rotation player yet, so these places are for reference.</div>') + (gp < 5 ? '<div class="mini" style="margin-bottom:8px">Only ' + gp + ' game' + (gp === 1 ? '' : 's') + ' in: early numbers swing a lot.</div>' : '') + '<div class="anbs">' + bars + '</div>'
    + '<p class="mini" style="margin:10px 0 0">A full bar is the best in Division I. Rotation players have played at least half their team’s games and 10 minutes a night. True shooting counts threes and free throws; the shooting bars need a few attempts a game.</p></div></div>';
  const mates = plTeamRows(p.tid).filter(x => x.gp); const place = k => 1 + mates.filter(x => x[k] / x.gp > p[k] / gp).length; const on = [['pts', 'points'], ['reb', 'rebounds'], ['ast', 'assists'], ['stl', 'steals'], ['blk', 'blocks'], ['min', 'minutes']].map(x => [place(x[0]), x[1]]).filter(x => x[0] <= 3).sort((x, y) => x[0] - y[0]);
  if (on.length) html += '<p class="mini" style="margin-top:10px">On ' + esc(tname(p.tid)) + ': ' + on.map(x => ordinal(x[0]) + ' in ' + x[1]).join(', ') + ' per game. <a href="#/team/' + enc(p.tid) + '">Full roster and stats ›</a></p>';
  return html + '<p class="mini">Season stats from ESPN, updated with every refresh; roster details from ESPN.</p>'; }
function renderPlayer(pid){ setNav('teams'); pid = String(pid || ''); const h0 = location.hash; const draw = () => { const p = PL_BYID[pid]; view.innerHTML = p ? anPlayerHTML(p) : backBar('#/teams', '<a href="#/teams">Teams</a>') + '<div class="note">No season stats for this player yet. <a href="#/teams">See every team.</a></div>'; };
  /* with the stats file in hand the page draws at once (a live refresh redraws it without a flash); the roster's
     number, class, height and hometown fill in when that arrives */
  if (PL_DATA) { draw(); const p = PL_BYID[pid]; if (p && !RO[p.tid] && LIVE.on) roLoad(p.tid).then(() => { if (location.hash === h0 && RO[p.tid]) draw(); }); return; }
  if (!PL_DATA) view.innerHTML = '<div class="note">Loading the player…</div>';
  plLoad().then(() => { const p = PL_BYID[pid]; return p ? roLoad(p.tid) : null; }).then(() => { if (location.hash === h0) { draw(); applyPageTheme(); } }); }
/* ---------- basketball play-by-play (2026-11-23, Jamo: "Do the same play-by-play upgrade for the NBA and CBB") ----------
   Shared by the NBA and CBB hubs: each build concatenates this file into its app (inside the app's closure) and passes
   its own helpers as A = {name(g, 'a'|'h'), logo(g, 'a'|'h'), per(p)}. The feeds (/api/nba/game, /api/cbb/game) send
   pbp = the last 40 plays, oldest first: {per, clk, ha:'a'|'h'|'', tx, as, hs, pt (points scored), mi (missed shot)}.
   - bbRowLiveHTML(g): under a live scoreboard row, the last play and a "Play-by-play ›" link that lands on the list
   - bbCardHTML(g, j, A): the Live card at the top of a live game page: last play, the current run, the latest plays
   - bbListHTML(g, j, A): the plays, newest first; 8 shown, a button opens all 40 */
const BB_ALL = {};
let BB_JUMP = null;
function bbClean(s){ return String(s || '').replace(/^\s*\(\d{1,2}:\d{2}\)\s*/, ''); }
/* the run going on now: points by the side that scored last, since the other side last scored (7 or more to count) */
function bbRun(ps){ let prev = null; const ev = [];
  (ps || []).forEach(p => { if (p.as == null || p.hs == null) return; const a = +p.as, h = +p.hs; if (prev) { if (a > prev.a) ev.push(['a', a - prev.a]); if (h > prev.h) ev.push(['h', h - prev.h]); } prev = {a, h}; });
  if (!ev.length) return null; const side = ev[ev.length - 1][0]; let pts = 0; for (let i = ev.length - 1; i >= 0 && ev[i][0] === side; i--) pts += ev[i][1];
  return pts >= 7 ? {side, pts} : null; }
const BB_DULL = /subbing (in|out)|enters the game|timeout|^end of|^start of/i;   // not worth a line on the scoreboard
function bbRowLiveHTML(g){ if (!g || !g.live) return ''; const lp = BB_DULL.test(g.last || '') ? '' : g.last;
  return '<div class="gmlive"><div class="gml-bot">' + (lp ? '<div class="gml-last"><b>Last play</b>' + esc(bbClean(lp)) + '</div>' : '<div class="gml-last"></div>') + (window.JSHOdds && JSHOdds.spark ? JSHOdds.spark(g.id) : '') + '<a class="gml-pbp" href="#/game/' + g.id + '" data-bbpbp="' + g.id + '">Play-by-play &rsaquo;</a></div></div>'; }
function bbListHTML(g, j, A){ const ps = (j && j.pbp) || []; if (!ps.length) return '';
  const all = !!BB_ALL[g.id]; const list = ps.slice().reverse(); const show = all ? list : list.slice(0, 8);
  const row = p => '<li class="pbp-p' + (p.pt ? ' sc' : '') + (p.mi ? ' miss' : '') + '">' + (p.ha ? A.logo(g, p.ha) : '<span class="pbp-lg none"></span>') + '<div class="pbp-b"><div class="pbp-k"><b>' + esc(A.per(p)) + ' ' + esc(p.clk || '') + '</b>'
    + (p.as != null && p.hs != null ? '<span class="bb-sc">' + esc(String(p.as)) + '-' + esc(String(p.hs)) + '</span>' : '') + (p.pt ? '<span class="pbp-yd">+' + p.pt + '</span>' : '') + '</div><div class="pbp-t">' + esc(bbClean(p.tx)) + '</div></div></li>';
  return '<div class="pbp" id="pbp"><div class="pbp-h"><div class="eyebrow">Play-by-play</div><span class="mini">newest first · score after each play</span></div><ol class="pbp-l">' + show.map(row).join('') + '</ol>'
    + (list.length > 8 ? '<button class="btn sm pbp-more" type="button" data-bball="' + g.id + '">' + (all ? 'Show fewer plays' : 'Show the last ' + list.length + ' plays') + '</button>' : '') + '</div>'; }
function bbCardHTML(g, j, A){ if (!g || !g.live) return ''; const ps = (j && j.pbp) || []; const last = ps.length ? ps[ps.length - 1] : null; const run = bbRun(ps);
  const lastTx = last ? bbClean(last.tx) : bbClean(g.last);
  const now = (lastTx ? '<div class="pbp-last"><b>Last play</b>' + (last && last.ha ? esc(A.name(g, last.ha)) + ': ' : '') + esc(lastTx) + '</div>' : '')
    + (run ? '<div class="bb-run">' + A.logo(g, run.side) + '<span><b>' + esc(A.name(g, run.side)) + '</b> on a ' + run.pts + '-0 run</span></div>' : '');
  return '<div class="card pv live pbpcard' + (j ? '' : ' pbp-wait') + '" style="margin-top:14px"><div class="hd"><h3><span class="livedot"></span>Live</h3><span class="mini">' + esc(g.clk || (j && j.det) || 'In progress') + '</span></div><div class="bd">'
    + (now ? '<div class="pbp-now">' + now + '</div>' : '') + (j ? bbListHTML(g, j, A) || '<div class="mini">No plays yet.</div>' : '<div class="mini">Loading the plays…</div>') + '</div></div>'; }
function bbJump(){ let n = 0; const tick = () => { if (!BB_JUMP) return; if ((location.hash || '').indexOf('#/game/' + BB_JUMP) !== 0) { if (++n > 8) BB_JUMP = null; else setTimeout(tick, 150); return; }
    const el = document.querySelector('#pbp .pbp-l') || (n > 20 ? document.querySelector('.pbpcard') : null); if (el) { BB_JUMP = null; const box = el.closest('.pbpcard') || el.closest('.pbp') || el; try { box.scrollIntoView({block: 'start', behavior: 'auto'}); } catch (e) {} return; }
    if (++n > 40) { BB_JUMP = null; return; } setTimeout(tick, 250); }; setTimeout(tick, 60); }
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-bbpbp],[data-bball]'); if (!t) return;
  if (t.dataset.bball) { BB_ALL[t.dataset.bball] = !BB_ALL[t.dataset.bball]; bbRedraw(t.dataset.bball); return; }
  e.stopPropagation(); BB_JUMP = t.dataset.bbpbp; bbJump(); }, true);
/* CBB hooks for the shared basketball play-by-play (sports-hub/polish/bbpbp.js, 2026-11-23). The game page has no live
   summary of its own: loadBox() fetches /api/cbb/game each time the page draws, keeps it in BB_SUM, and bbFill() draws the
   Live card (or, after the final, the play list) into #gpbp right under the score. */
const BBA = { name: (g, s) => tname(s === 'a' ? g.away : g.home),
  logo: (g, s) => '<span class="pbp-lgw">' + logoImg(team(s === 'a' ? g.away : g.home)) + '</span>',
  per: p => p.per === 1 ? '1st' : p.per === 2 ? '2nd' : 'OT' + (p.per > 3 ? p.per - 2 : '') };
const BB_SUM = {};
function bbFill(g){ const el = document.getElementById('gpbp'); if (!el || !g) return; const j = BB_SUM[g.id];
  el.innerHTML = g.live ? bbCardHTML(g, j, BBA) : (j && j.pbp && j.pbp.length ? '<div class="card" style="margin-top:14px"><div class="bd">' + bbListHTML(g, j, BBA) + '</div></div>' : ''); }
function bbRedraw(id){ bbFill(GI[id]); }
/* =========================================================
   Shot charts on college game pages (2026-12-03, Jamo asked for "the drive chart and shot charts").
   The live relay (/api/cbb/game) sends every field-goal try as [side, athlete id, x, y, made, points, half, game seconds, rim try],
   with ESPN's spots in feet and the rim at (25, 0). loadBox() keeps the summary in BB_SUM; renderGame() puts #gshot
   right above the box score and csFill() draws it. Built like the NBA hub's (nba-hub/p2b9.js) on a college court:
   the 22 ft 1¾ in arc, the 12-foot lane, halves instead of quarters. Tap (or hover) a shot to see who took it and when.
   ========================================================= */
const CSF = {g: '', per: 'all', a: '', h: ''}; // filters: half, and one player per team
const CS_K = 10, CSX = x => (x * CS_K).toFixed(1), CSY = y => ((41.75 - y) * CS_K).toFixed(1);
function csClock(t){ let per, left; if (t <= 2400) { per = Math.max(1, Math.min(2, Math.ceil(t / 1200))); left = per * 1200 - t; } else { per = 2 + Math.ceil((t - 2400) / 300); left = 2400 + (per - 2) * 300 - t; }
  return (per === 1 ? '1st half' : per === 2 ? '2nd half' : per === 3 ? 'OT' : (per - 2) + 'OT') + ' ' + Math.floor(left / 60) + ':' + String(Math.round(left % 60)).padStart(2, '0'); }
/* two team colors that can be told apart: each team's own, unless they are too close, then the site's two series colors */
function csColors(a, h){ const ca = uiColor(a), ch = uiColor(h); const x = hexRgb(ca), y = hexRgb(ch); if (x && y && Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) > 110) return {a: ca, h: ch}; return {a: 'var(--s2)', h: 'var(--s1)'}; }
/* zones by where the shot came from (feet from the rim) and whether it was a three */
function csZone(s){ const x = s[2], y = s[3]; if (x == null) return null; if (s[5] === 3) return (y <= 8 && Math.abs(x - 25) >= 20) ? 'c3' : 'ab3'; if (s[8] === 1 || (s[8] == null && Math.hypot(x - 25, y) <= 4)) return 'ra'; if (Math.abs(x - 25) <= 6 && y <= 13.75) return 'paint'; return 'mid'; }
const CS_ZONES = [['ra', 'At the rim', 'layups, dunks and tip-ins (ESPN places college layups loosely, so the type decides, not the spot)'], ['paint', 'Paint', 'the rest of the lane'], ['mid', 'Mid-range', 'other twos'], ['c3', 'Corner 3', 'from the corners'], ['ab3', 'Above the break 3', 'every other three']];
/* the college half court in feet, rim at the bottom: baseline 5.25 ft behind the rim, half court 41.75 ft out */
function csCourt(){ return '<g class="cl"><rect x="1" y="1" width="498" height="468"/><rect x="' + CSX(19) + '" y="' + CSY(13.75) + '" width="120" height="190"/><circle cx="' + CSX(25) + '" cy="' + CSY(13.75) + '" r="60"/>'
  + '<path d="M' + CSX(21) + ' ' + CSY(0) + ' A40 40 0 0 1 ' + CSX(29) + ' ' + CSY(0) + '"/><line x1="' + CSX(22) + '" y1="' + CSY(-1.25) + '" x2="' + CSX(28) + '" y2="' + CSY(-1.25) + '"/><circle cx="' + CSX(25) + '" cy="' + CSY(0) + '" r="7.5"/>'
  + '<path d="M' + CSX(3.35) + ' ' + CSY(-5.25) + ' V' + CSY(4.66) + ' A221.5 221.5 0 0 1 ' + CSX(46.65) + ' ' + CSY(4.66) + ' V' + CSY(-5.25) + '"/><path d="M' + CSX(19) + ' ' + CSY(41.75) + ' A60 60 0 0 0 ' + CSX(31) + ' ' + CSY(41.75) + '"/></g>'; }
function csSVG(list, color, names, side){ let s = '<svg class="courtsvg" viewBox="0 0 500 470" role="img" aria-label="Shot chart">' + csCourt();
  const say = x => (names[x[1]] || 'Unknown') + ': ' + Math.round(Math.hypot(x[2] - 25, x[3])) + '-foot ' + (x[5] === 3 ? 'three' : 'two') + ', ' + (x[4] ? 'made' : 'missed') + ' · ' + csClock(x[7]);
  list.filter(x => !x[4] && x[2] != null).forEach(x => { const cx = +CSX(x[2]), cy = +CSY(Math.min(41, x[3])); s += '<g class="ms" data-cs="' + side + '" data-say="' + esc(say(x)) + '"><title>' + esc(say(x)) + '</title><circle cx="' + cx + '" cy="' + cy + '" r="9" fill="transparent" stroke="none"/><path d="M' + (cx - 4.5) + ' ' + (cy - 4.5) + ' L' + (cx + 4.5) + ' ' + (cy + 4.5) + ' M' + (cx + 4.5) + ' ' + (cy - 4.5) + ' L' + (cx - 4.5) + ' ' + (cy + 4.5) + '"/></g>'; });
  list.filter(x => x[4] && x[2] != null).forEach(x => { s += '<circle class="mk" cx="' + CSX(x[2]) + '" cy="' + CSY(Math.min(41, x[3])) + '" r="6.5" fill="' + color + '" data-cs="' + side + '" data-say="' + esc(say(x)) + '"><title>' + esc(say(x)) + '</title></circle>'; });
  return s + '</svg>'; }
function csZoneTable(list){ const z = {}; CS_ZONES.forEach(r => { z[r[0]] = {m: 0, a: 0}; }); list.forEach(x => { const k = csZone(x); if (k) { z[k].a++; if (x[4]) z[k].m++; } }); const tot = CS_ZONES.reduce((n, r) => n + z[r[0]].a, 0) || 1;
  return '<table class="tbl zones"><thead><tr><th>Zone</th><th class="r">FG</th><th class="r">Pct</th><th class="r">Share</th></tr></thead><tbody>' + CS_ZONES.map(r => { const o = z[r[0]]; return '<tr><td title="' + esc(r[2]) + '">' + esc(r[1]) + '</td><td class="r">' + o.m + '-' + o.a + '</td><td class="r">' + (o.a ? Math.round(100 * o.m / o.a) + '%' : '<span class="dim">—</span>') + '</td><td class="r"><span class="dim">' + Math.round(100 * o.a / tot) + '%</span></td></tr>'; }).join('') + '</tbody></table>'; }
function csHTML(g){ const j = BB_SUM[g.id]; const shots = (j && j.shots) || []; if (shots.filter(x => x[2] != null).length < 10) return '';
  if (CSF.g !== g.id) { CSF.g = g.id; CSF.per = 'all'; CSF.a = ''; CSF.h = ''; }
  const a = team(g.away), h = team(g.home); const col = csColors(a, h); const per = Math.max(2, (j && j.per) || 2, ...shots.map(x => x[6]));
  const names = {}; (j.teams || []).forEach(tb => (tb.players || []).forEach(p => { if (p.id) names[p.id] = p.n; }));
  const inPer = x => CSF.per === 'all' || (CSF.per === 'ot' ? x[6] > 2 : x[6] === +CSF.per);
  const court = (sd, t) => { const all = shots.filter(x => x[0] === sd); const who = {}; all.forEach(x => { if (!x[1]) return; const o = who[x[1]] = who[x[1]] || {m: 0, a: 0}; o.a++; if (x[4]) o.m++; }); const pick = who[CSF[sd]] ? CSF[sd] : '';
    const list = all.filter(x => inPer(x) && (!pick || x[1] === pick)); const m = list.filter(x => x[4]).length, a3 = list.filter(x => x[5] === 3), m3 = a3.filter(x => x[4]).length;
    return '<div class="court"><h4><span>' + logoImg(t) + ' ' + esc(t.short || t.full) + ' <span class="dim small">' + m + '-' + list.length + (list.length ? ' · ' + Math.round(100 * m / list.length) + '%' : '') + ' · 3PT ' + m3 + '-' + a3.length + '</span></span>'
      + '<select data-csw="' + sd + '" aria-label="' + esc(t.short || t.full) + ' shooter"><option value="">Everyone</option>' + Object.keys(who).sort((x, y) => who[y].a - who[x].a).map(id => '<option value="' + esc(id) + '"' + (id === pick ? ' selected' : '') + '>' + esc(names[id] || 'Player ' + id) + ' (' + who[id].m + '-' + who[id].a + ')</option>').join('') + '</select></h4>'
      + csSVG(list, sd === 'a' ? col.a : col.h, names, sd) + '<div class="mini cs-read" data-csr="' + sd + '">Tap a shot to see who took it.</div>' + csZoneTable(list) + '</div>'; };
  const pers = [['all', 'All'], ['1', '1st half'], ['2', '2nd half']].concat(per > 2 ? [['ot', 'OT']] : []);
  return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Shot charts</h3><span class="mini">every field-goal try · filled = made, × = missed</span></div><div class="bd">'
    + '<div class="shotbar"><div class="seg">' + pers.map(p => '<button type="button" data-csp="' + p[0] + '" class="' + (CSF.per === p[0] ? 'on' : '') + '">' + p[1] + '</button>').join('') + '</div>' + (g.live ? '<span class="mini">through the latest play</span>' : '') + '</div>'
    + '<div class="courts">' + court('a', a) + court('h', h) + '</div><div class="mini" style="margin-top:8px">Spots come from ESPN\'s play-by-play, rounded to the foot, so a shot on the line can sit a step off it.</div></div></div>'; }
function csFill(g){ const el = document.getElementById('gshot'); if (el && g) el.innerHTML = csHTML(g); }
function csGame(){ const el = document.getElementById('gshot'); return el && CSF.g && GI[CSF.g] ? GI[CSF.g] : null; }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-csp]'); if (b) { CSF.per = b.dataset.csp; const g = csGame(); if (g) csFill(g); return; }
  const s = e.target.closest && e.target.closest('#gshot [data-say]'); if (s) { const r = document.querySelector('#gshot [data-csr="' + s.dataset.cs + '"]'); if (r) r.textContent = s.dataset.say; } });
document.addEventListener('change', e => { const s = e.target.closest && e.target.closest('select[data-csw]'); if (!s) return; CSF[s.dataset.csw] = s.value; const g = csGame(); if (g) csFill(g); });
/* ---------- team page: "This season" (2026-11-23, Jamo: "Enhance BYU basketball team page and data as well") ----------
   Every team page (BYU first in mind) gets, under "The short version":
   - In the polls: AP and Coaches spots with the move from last week, points, and "receiving votes" when unranked
   - Season so far: each result with the margin and the opponent's power rank, plus the best win and worst loss
   - Team leaders: points, rebounds, assists and threes per game (players.json, filled in once it loads)
   - The road ahead: the next five games with the hub's win chance, the toughest game left and wins expected the rest of the way */
function tsPollHTML(id){ const one = (P, nm) => { if (!P || !P.ranks) return ''; const x = P.ranks.find(r => r.id === id);
    if (x) { const mv = x.prev ? x.prev - x.rk : null; const arrow = mv == null ? '<span class="ts-mv new">new</span>' : mv > 0 ? '<span class="ts-mv up">▲ ' + mv + '</span>' : mv < 0 ? '<span class="ts-mv dn">▼ ' + (-mv) + '</span>' : '<span class="ts-mv">same</span>';
      return '<div class="ts-poll"><div class="ts-k">' + nm + '</div><div class="ts-v">No. ' + x.rk + '</div><div class="ts-s">' + arrow + ' · ' + x.pts + ' pts' + (x.fpv ? ' · ' + x.fpv + ' first-place' : '') + '</div></div>'; }
    const o = (P.others || []).find(r => r.id === id);
    return '<div class="ts-poll"><div class="ts-k">' + nm + '</div><div class="ts-v dim">' + (o ? 'Votes' : 'Unranked') + '</div><div class="ts-s">' + (o ? o.pts + ' pts · receiving votes' : 'not in the top 25') + '</div></div>'; };
  const ap = one(POLLS.ap, 'AP Top 25'), co = one(POLLS.coaches, 'Coaches'); if (!ap && !co) return '';
  return '<div class="card ts-card"><div class="hd"><h3>In the polls</h3><span class="mini">' + esc((POLLS.ap && POLLS.ap.week) || '') + '</span></div><div class="bd ts-polls">' + ap + co + '<div class="ts-poll"><div class="ts-k">Hub power</div><div class="ts-v">No. ' + T[id].prank + '</div><div class="ts-s">of ' + TEAMS.length + ' · rating ' + sgn1(T[id].r) + '</div></div></div></div>'; }
function tsResultsHTML(id){ const gs = teamGamesOf(id).filter(g => g.played); if (!gs.length) return '';
  const row = g => { const home = g.home === id, opp = home ? g.away : g.home, o = team(opp); const mine = home ? g.hs : g.as, th = home ? g.as : g.hs, w = mine > th;
    return '<tr class="click" data-href="#/game/' + g.id + '"><td class="nw dim">' + esc(fmtDate(g.date)).replace(/^(\w+, )/, '<span class="ts-wd">$1</span>') + '</td><td class="nw">' + (g.neutral ? 'vs ' : home ? 'vs ' : '@ ') + logoImg(o) + ' ' + rk(opp) + esc(o.short || tname(opp)) + '</td><td class="nw"><b style="color:var(--' + (w ? 'good' : 'bad') + ')">' + (w ? 'W' : 'L') + '</b> ' + mine + '-' + th + (g.ot ? ' (OT)' : '') + '</td><td class="r dim">' + (w ? '+' : '') + (mine - th) + '</td><td class="r dim">' + (o.other ? 'non-D-I' : '#' + o.prank) + '</td></tr>'; };
  const res = gs.map(g => { const home = g.home === id, opp = home ? g.away : g.home; const mine = home ? g.hs : g.as, th = home ? g.as : g.hs; return {g, o: team(opp), w: mine > th, m: mine - th}; });
  const wins = res.filter(x => x.w && !x.o.other).sort((a, b) => b.o.r - a.o.r), losses = res.filter(x => !x.w).sort((a, b) => (a.o.other ? -99 : a.o.r) - (b.o.other ? -99 : b.o.r));
  const avgM = res.reduce((s, x) => s + x.m, 0) / res.length;
  const note = [wins.length ? 'Best win: <b>' + esc(wins[0].o.short) + '</b> (#' + wins[0].o.prank + ' in the hub’s power ratings), by ' + wins[0].m : '', losses.length ? 'Worst loss: <b>' + esc(losses[0].o.short || tname(losses[0].g.home === id ? losses[0].g.away : losses[0].g.home)) + '</b>' + (losses[0].o.other ? ' (non-D-I)' : ' (#' + losses[0].o.prank + ')') + ', by ' + (-losses[0].m) : 'No losses yet', 'Average margin ' + (avgM >= 0 ? '+' : '') + num1(avgM)].filter(Boolean).join(' · ');
  return '<div class="card ts-card"><div class="hd"><h3>Season so far</h3><span class="mini">' + res.filter(x => x.w).length + '-' + res.filter(x => !x.w).length + ' · opponent rank is the hub’s power rank</span></div><div class="bd"><p class="mini ts-note">' + note + '</p><div class="tblwrap" style="border:0"><table class="tbl"><tbody>' + gs.slice().reverse().map(row).join('') + '</tbody></table></div></div></div>'; }
function tsAheadHTML(id){ const gs = teamGamesOf(id).filter(g => !g.played && !g.live && !g.off); if (!gs.length) return '';
  const wp = g => { const home = g.home === id; return home ? homeWin(g) : 1 - homeWin(g); }; const di = gs.filter(g => !team(g.home === id ? g.away : g.home).other);
  const exp = gs.reduce((s, g) => s + wp(g), 0); const tough = di.slice().sort((a, b) => wp(a) - wp(b))[0];
  const row = g => { const home = g.home === id, opp = home ? g.away : g.home, o = team(opp); const p = wp(g);
    return '<tr class="click" data-href="#/game/' + g.id + '"><td class="nw dim">' + esc(fmtDate(g.date)) + '</td><td class="nw">' + (g.neutral ? 'vs ' : home ? 'vs ' : '@ ') + logoImg(o) + ' ' + rk(opp) + esc(o.short || tname(opp)) + (g.conf ? ' <span class="dim">*</span>' : '') + '</td><td class="r"><b style="color:var(--' + (p >= .6 ? 'good' : p < .4 ? 'bad' : 'ink') + ')">' + pct(p) + '</b></td></tr>'; };
  return '<div class="card ts-card"><div class="hd"><h3>The road ahead</h3><span class="mini">' + gs.length + ' games left · hub win chance</span></div><div class="bd"><p class="mini ts-note">About <b>' + Math.round(exp) + ' more wins</b> expected' + (tough ? ' · toughest left: <b>' + esc(team(tough.home === id ? tough.away : tough.home).short) + '</b> on ' + esc(fmtDate(tough.date)) + ' (' + pct(wp(tough)) + ')' : '') + '</p><div class="tblwrap" style="border:0"><table class="tbl"><tbody>' + gs.slice(0, 5).map(row).join('') + '</tbody></table></div><p class="mini">* conference game · the full list is in Schedule.</p></div></div>'; }
function teamSeasonHTML(id){ const t = T[id]; if (!t) return '';
  return '<div class="sec"><h2>This season</h2><span class="muted">' + esc(t.short) + ' so far and what’s next</span></div><div class="grid g2 ts-grid">' + tsPollHTML(id) + '<div class="card ts-card" id="ts-lead" data-id="' + esc(id) + '"><div class="hd"><h3>Team leaders</h3><span class="mini">per game</span></div><div class="bd mini">Loading player stats…</div></div>' + tsResultsHTML(id) + tsAheadHTML(id) + '</div>'; }
function teamLeadersFill(id){ plLoad().then(() => { const el = document.getElementById('ts-lead'); if (!el || el.dataset.id !== id) return; const rows = plTeamRows(id).filter(p => p.gp > 0); if (!rows.length) { el.querySelector('.bd').textContent = 'No player stats yet.'; return; }
    const pg = (p, k) => p[k] / p.gp; const best = (k, per) => rows.slice().sort((a, b) => (per ? pg(b, k) - pg(a, k) : b[k] - a[k]))[0];
    const cats = [['pts', 'Points', 1], ['reb', 'Rebounds', 1], ['ast', 'Assists', 1], ['tpm', 'Threes', 1]];
    el.querySelector('.bd').outerHTML = '<div class="bd ts-lead">' + cats.map(([k, l]) => { const p = best(k, 1); const extra = k === 'tpm' && p.tpa ? ' · ' + Math.round(100 * p.tpm / p.tpa) + '%' : k === 'pts' && p.fga ? ' · ' + Math.round(100 * p.fgm / p.fga) + '% FG' : '';
      return '<a class="ts-ld" href="#/player/' + enc(p.id) + '"><span class="ts-k">' + l + '</span><b>' + num1(pg(p, k)) + '</b><span class="ts-s">' + esc(p.n) + ' <span class="dim">' + esc(p.pos || '') + extra + '</span></span></a>'; }).join('') + '</div>'; }); }
/* ---------- team page: "Season analytics" (2026-12-10, Jamo: "Keep going, update the hub some more") ----------
   College hoops team pages had no Stats tab. This section (heading "Season analytics", so the shared tabs file it under
   Stats) adds what the schedule says about a team, all counted from this season's final scores:
   - Game by game: one bar per game, up for a win, down for a loss, height = the margin (tap a bar for the game)
   - Where they win: home, road, neutral site, close games (5 or fewer, or overtime) and the last five
   - Against the field: records against the hub's power top 50, 51-100 and the rest, schedule strength with its D-I rank
   - Surprises: the least likely win and the most likely loss, by the hub's current ratings (win chance from today's numbers)
   Non-D-I opponents count as the hub already rates them (14 points under an average D-I team, see rating() in p2a.js). */
let CBX_SOS = null;
function cbxGames(id){ return teamGamesOf(id).filter(g => g.played).map(g => { const home = g.home === id, opp = home ? g.away : g.home; const mine = home ? g.hs : g.as, th = home ? g.as : g.hs;
  return {g, home, opp, o: team(opp), mine, th, m: mine - th, w: mine > th, p: home ? homeWin(g) : 1 - homeWin(g)}; }); }
function cbxSos(){ if (CBX_SOS) return CBX_SOS; const m = {};
  TEAMS.forEach(t => { const gs = teamGamesOf(t.id).filter(g => g.played); if (!gs.length) return; m[t.id] = gs.reduce((s, g) => s + rating(g.home === t.id ? g.away : g.home), 0) / gs.length; });
  const ids = Object.keys(m).sort((a, b) => m[b] - m[a]); const r = {}; ids.forEach((x, i) => { r[x] = i + 1; }); CBX_SOS = {v: m, r, n: ids.length}; return CBX_SOS; }
function cbxRec(list){ const w = list.filter(x => x.w).length; return w + '-' + (list.length - w); }
function cbxAvg(list){ return list.length ? list.reduce((s, x) => s + x.m, 0) / list.length : null; }
function cbxChart(R){ const cap = Math.max(10, Math.min(40, Math.max(...R.map(x => Math.abs(x.m)))));
  const bar = x => { const h = Math.max(6, Math.round(100 * Math.min(Math.abs(x.m), cap) / cap)); const lbl = fmtDate(x.g.date, false) + ', ' + (x.g.neutral ? 'vs ' : x.home ? 'vs ' : 'at ') + (x.o.short || x.o.full || 'opponent') + ': ' + (x.w ? 'won ' : 'lost ') + x.mine + '-' + x.th + (x.g.ot ? ' in overtime' : '');
    return '<a class="cbx-b ' + (x.w ? 'w' : 'l') + '" href="#/game/' + x.g.id + '" title="' + esc(lbl) + '" aria-label="' + esc(lbl) + '"><i style="height:' + h + '%"></i></a>'; };
  const big = R.slice().sort((a, b) => b.m - a.m)[0], worst = R.slice().sort((a, b) => a.m - b.m)[0];
  return '<div class="card cbx-wide"><div class="hd"><h3>Game by game</h3><span class="mini">bar height is the margin · tap a bar for the game</span></div><div class="bd">'
    + '<div class="cbx-chart" role="list">' + R.map(x => '<span role="listitem" class="cbx-c">' + bar(x) + '</span>').join('') + '</div>'
    + '<div class="cbx-axis"><span>' + esc(fmtDate(R[0].g.date, false)) + '</span><span>' + esc(fmtDate(R[R.length - 1].g.date, false)) + '</span></div>'
    + '<p class="cbx-note">Biggest win: <b>' + (big.w ? 'by ' + big.m + '</b> ' + (big.home || big.g.neutral ? 'vs ' : 'at ') + esc(big.o.short || 'opponent') : '—</b>') + (worst.w ? '' : ' · Worst loss: <b>by ' + (-worst.m) + '</b> ' + (worst.home || worst.g.neutral ? 'vs ' : 'at ') + esc(worst.o.short || 'opponent')) + '</p></div></div>'; }
function cbxRow(k, list, sub){ const a = cbxAvg(list); return '<tr><td>' + k + (sub ? ' <span class="dim">' + sub + '</span>' : '') + '</td><td class="r"><b>' + (list.length ? cbxRec(list) : '—') + '</b></td><td class="r ' + (a == null ? 'dim' : a > 0 ? 'cbx-up' : a < 0 ? 'cbx-dn' : '') + '">' + (a == null ? '—' : sgn1(a)) + '</td></tr>'; }
function cbseasonHTML(id){ const t = T[id]; if (!t) return ''; const R = cbxGames(id); if (R.length < 3) return '';
  const H = R.filter(x => x.home && !x.g.neutral), A = R.filter(x => !x.home && !x.g.neutral), N = R.filter(x => x.g.neutral);
  const C = R.filter(x => Math.abs(x.m) <= 5 || x.g.ot), L5 = R.slice(-5);
  const splits = '<div class="card"><div class="hd"><h3>Where they win</h3><span class="mini">record · average margin</span></div><div class="bd"><table class="tbl cbx-t"><tbody>'
    + cbxRow('Home', H) + cbxRow('Road', A) + cbxRow('Neutral site', N) + cbxRow('Close games', C, '5 or fewer, or OT') + cbxRow('Last five', L5) + cbxRow('Whole season', R)
    + '</tbody></table></div></div>';
  const S = cbxSos(), di = R.filter(x => !x.o.other), t50 = di.filter(x => x.o.prank <= 50), t100 = di.filter(x => x.o.prank > 50 && x.o.prank <= 100), rest = di.filter(x => x.o.prank > 100), non = R.filter(x => x.o.other);
  const tough = di.slice().sort((a, b) => a.o.prank - b.o.prank)[0];
  const field = '<div class="card"><div class="hd"><h3>Against the field</h3><span class="mini">opponents by the hub’s power rank</span></div><div class="bd"><table class="tbl cbx-t"><tbody>'
    + cbxRow('Top 50', t50) + cbxRow('51 to 100', t100) + cbxRow('101 and below', rest) + (non.length ? cbxRow('Non-Division I', non) : '')
    + '</tbody></table><p class="cbx-note">Schedule strength: <b>' + myOrdC(S.r[id]) + ' toughest</b> of ' + S.n + ' (average opponent rated ' + sgn1(S.v[id]) + ')' + (tough ? '. Best opponent so far: <b>' + esc(tough.o.short) + '</b> (#' + tough.o.prank + ')' : '') + '.</p></div></div>';
  const up = R.filter(x => x.w && x.p < 0.5).sort((a, b) => a.p - b.p), bad = R.filter(x => !x.w && x.p > 0.5).sort((a, b) => b.p - a.p);
  const one = (x, kind) => '<div class="cbx-s"><div class="ts-k">' + kind + '</div><a class="cbx-sg" href="#/game/' + x.g.id + '">' + (x.w ? 'Beat ' : 'Lost to ') + esc(x.o.short || 'opponent') + ' ' + x.mine + '-' + x.th + '</a><div class="ts-s">' + esc(fmtDate(x.g.date, false)) + ' · ' + (x.g.neutral ? 'neutral site' : x.home ? 'home' : 'road') + ' · win chance ' + Math.round(100 * x.p) + '% by today’s ratings</div></div>';
  const surpr = '<div class="card"><div class="hd"><h3>Surprises</h3><span class="mini">' + up.length + ' upset win' + (up.length === 1 ? '' : 's') + ' · ' + bad.length + ' upset loss' + (bad.length === 1 ? '' : 'es') + '</span></div><div class="bd cbx-sur">'
    + (up.length ? one(up[0], 'Least likely win') : '<p class="cbx-note">No wins as the underdog yet.</p>') + (bad.length ? one(bad[0], 'Most likely loss') : '<p class="cbx-note">No losses as the favorite.</p>')
    + '<p class="cbx-note">An upset is a game won by the team the hub’s current ratings make the underdog.</p></div></div>';
  return '<div class="sec" id="s-cbx"><h2>Season analytics</h2><span class="muted">from every final score this season · ' + R.length + ' games</span></div><div class="grid g2 cbx-grid">' + cbxChart(R) + splits + field + surpr + '</div>'; }
function myOrdC(n){ return n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({1: 'st', 2: 'nd', 3: 'rd'})[n % 10] || 'th'); }
(function(){ const s = document.createElement('style'); s.textContent = '.cbx-grid{align-items:start}.cbx-wide{grid-column:1/-1}'
  + '.cbx-chart{display:flex;align-items:stretch;justify-content:space-between;gap:4px;height:150px;padding:0 2px;background:linear-gradient(var(--line),var(--line)) 0 50%/100% 1px no-repeat}'
  + '.cbx-c{flex:1 1 0;min-width:4px;max-width:48px;display:flex}.cbx-b{flex:1;display:flex;flex-direction:column;border-radius:4px}.cbx-b:focus-visible{outline:2px solid var(--accent);outline-offset:1px}'
  + '.cbx-b.w{justify-content:flex-end;height:50%}.cbx-b.l{justify-content:flex-start;height:50%;margin-top:auto}'
  + '.cbx-b i{display:block;width:100%;border-radius:4px;transition:filter .15s}.cbx-b.w i{background:var(--good)}.cbx-b.l i{background:var(--bad)}.cbx-b:hover i{filter:brightness(1.18)}'
  + '.cbx-axis{display:flex;justify-content:space-between;margin-top:6px;font-size:12px;color:var(--ink-3)}'
  + '.cbx-note{margin:10px 0 0;font-size:13px;line-height:1.45;color:var(--ink-2)}.cbx-t td{padding:8px 6px}.cbx-up{color:var(--good);font-weight:700}.cbx-dn{color:var(--bad);font-weight:700}'
  + '.cbx-sur{display:flex;flex-direction:column;gap:10px}.cbx-s{padding:10px 12px;border-radius:12px;background:var(--surface-2)}.cbx-sg{display:block;margin:3px 0 2px;font-weight:800;font-size:15px;color:var(--ink)}';
  document.head.appendChild(s); })();
/* ---------- live scores (the site's /api/cbb relay of ESPN, 30 s at the edge) ---------- */
const LIVE_API = (/(^|\.)djgolding\.com$/.test(location.hostname)) ? '/api/cbb' : 'https://djgolding.com/api/cbb';
const LIVE = {on: typeof fetch === 'function' && location.protocol !== 'file:', last: 0, timer: null, busy: false};
function liveDates(){ const ds = []; const y = addDays(todayStr, -1); if (G.some(g => g.date === y && !g.played && !g.off)) ds.push(y); if (DATES.includes(todayStr)) ds.push(todayStr); return ds; }
let HOLD = 0;   /* 12-30: 1 while a page opened on a live game waits for its first answers (holdOpen, at the end) */
async function livePoll(){ if (!LIVE.on || LIVE.busy || document.hidden) return; todayStr = etToday(); const ds = liveDates(); if (!ds.length) return; LIVE.busy = true; let changed = false; const ids = [];
  for (const d of ds) { try { const r = await (window.jshGet || fetch)(LIVE_API + '/scoreboard?date=' + d.replace(/-/g, ''), {cache: 'no-store', max: HOLD ? 8000 : 0}); if (!r.ok) continue; const j = await r.json();
      (j.games || []).forEach(e => { const g = GI[e.id]; if (!g) return; const as = e.away.s === '' || e.away.s == null ? null : +e.away.s, hs = e.home.s === '' || e.home.s == null ? null : +e.home.s;
        const fin = e.st === 'FINAL', lv = LIVE_ST.test(e.st); if (lv) g.last = e.last || '';
        if (fin && (!g.played || g.as !== as || g.hs !== hs)) { g.as = as; g.hs = hs; g.played = true; g.live = false; g.st = 'FINAL'; g.ot = Math.max(0, (e.per || 2) - 2); g.clk = ''; changed = true; ids.push(g.id); }
        else if (lv && (g.as !== as || g.hs !== hs || g.clk !== e.det || !g.live)) { g.as = as; g.hs = hs; g.live = true; g.clk = e.det; changed = true; ids.push(g.id); } }); LIVE.last = Date.now(); } catch (e) {} }
  LIVE.busy = false; if (changed) { recalcRecords(); await quiet(ids); } liveStamp(); liveSchedule(); }
function liveSchedule(){ clearTimeout(LIVE.timer); const now = Date.now(); const soon = G.some(g => (g.date === todayStr || g.live) && !g.played && !g.off && ((kickMs(g) || 0) - now < 20 * 60e3)); LIVE.timer = setTimeout(livePoll, soon ? 30e3 : 5 * 60e3); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) livePoll(); });
function liveStamp(){ const s = $('#livestamp'); if (!s) return; const n = G.filter(g => g.live).length; s.innerHTML = LIVE.last ? (n ? '<span class="livedot"></span>' + n + ' live · ' : '<span class="ok"></span>') + 'scores checked ' + fmtIn({hour: 'numeric', minute: '2-digit'}, LIVE.last) : ''; }
/* redraw the current page in place (scores, team and game pages show live numbers) without jumping */
/* keep:start - keep the reader's place through quiet live re-renders (2026-10-10): expanded <details> (a recap's
   "Read the full recap"), rows scrolled sideways, and the words being read stay where they were. Shared by the four
   hubs; sports-hub/keep/apply.pl puts this block in each one.
   12-30: the place used to be the first card touching the top of the screen, so a line added inside that card, or a
   scoreboard that is not a card, still moved what was being read (iPhones do not correct for that by themselves, Chrome
   does). Now it is the words nearest the reading line, by their own text without the numbers; the card is the fallback.
   At the very top of a page nothing is moved. Lists with their own scrolling keep their place too. */
function uiCardKey(c){ const h=c.querySelector('h3,h2'); return (c.getAttribute('href')||'')+'|'+(h?h.textContent.trim().slice(0,60):''); }
function uiWords(){ const m=new Map(), w=document.createTreeWalker(view, NodeFilter.SHOW_TEXT); let n; while((n=w.nextNode())){ const v=n.nodeValue; if(v.length<4||!/[A-Za-z]{3}/.test(v)) continue; const k=n.parentNode.nodeName+'|'+v.replace(/[\d:.%+\-\u2013\u2212]+/g,'#').replace(/\s+/g,' ').trim().slice(0,70); m.set(k, m.has(k)?null:n.parentNode); } return m; }
function uiSnap(){ const s={det:{},sx:[],anchor:null,words:[]}; const seen={};
  view.querySelectorAll('details').forEach(d=>{ const c=d.closest('.card'); const k=(c?uiCardKey(c):'')+'|'+d.className; seen[k]=(seen[k]||0)+1; s.det[k+'#'+seen[k]]=d.open; });
  const box=[]; view.querySelectorAll('*').forEach(el=>{ if((el.scrollLeft>0||el.scrollTop>0)&&typeof el.className==='string'&&el.className){ const c1=el.className.split(' ')[0]; const all=view.getElementsByClassName(c1); s.sx.push({c:c1,i:Array.prototype.indexOf.call(all,el),x:el.scrollLeft,y:el.scrollTop}); if(el.scrollTop>0) box.push(el); } });
  if(window.scrollY<=60) return s;
  const H=window.innerHeight; uiWords().forEach((el,k)=>{ if(!el) return; const r=el.getBoundingClientRect(); if(r.height&&r.top>=96&&r.top<=H*.8&&!box.some(b=>b.contains(el))) s.words.push({k,top:r.top}); });
  s.words.sort((a,b)=>Math.abs(a.top-H*.3)-Math.abs(b.top-H*.3)); s.words.length=Math.min(s.words.length,14);
  const pin=Math.min(140, H/4); const cs=view.querySelectorAll('.card'); const cnt={};
  for(const c of cs){ const k=uiCardKey(c); cnt[k]=(cnt[k]||0)+1; const r=c.getBoundingClientRect(); if(r.bottom>pin){ s.anchor={k:k+'#'+cnt[k], top:r.top}; break; } }
  return s; }
function uiRestore(s,y){ const seen={}; const by=d=>{ if(Math.abs(d)>1){ try{ window.scrollBy({top:d,behavior:'instant'}); }catch(e){ window.scrollBy(0,d); } } };
  view.querySelectorAll('details').forEach(d=>{ const c=d.closest('.card'); const k=(c?uiCardKey(c):'')+'|'+d.className; seen[k]=(seen[k]||0)+1; const v=s.det[k+'#'+seen[k]]; if(v!=null&&d.open!==v) d.open=v; });
  s.sx.forEach(o=>{ const el=view.getElementsByClassName(o.c)[o.i]; if(el){ if(o.x) el.scrollLeft=o.x; if(o.y) el.scrollTop=o.y; } });
  /* the middle one of the five nearest words still on the page: one that really moved (a leader list in a new order) does not count */
  if(s.words.length){ const m=uiWords(), d=[]; for(const o of s.words){ const el=m.get(o.k); if(!el) continue; const r=el.getBoundingClientRect(); if(r.height) d.push(r.top-o.top); if(d.length===5) break; } if(d.length){ d.sort((a,b)=>a-b); by(d[d.length>>1]); return; } }
  let done=false; if(s.anchor){ const cnt={}; for(const c of view.querySelectorAll('.card')){ const k=uiCardKey(c); cnt[k]=(cnt[k]||0)+1; if(k+'#'+cnt[k]===s.anchor.k){ by(c.getBoundingClientRect().top-s.anchor.top); done=true; break; } } }
  if(!done&&Math.abs(window.scrollY-y)>1){ try{ window.scrollTo({top:y,behavior:'instant'}); }catch(e){ window.scrollTo(0,y); } } }
/* a game page only redraws when that game changed (other games' live scores just update the ticker) */
function quietSkip(ids){ const m=(location.hash||'').match(/^#\/game\/([^\/#?]+)/); if(!m) return false; let id=m[1]; try{ id=decodeURIComponent(id); }catch(e){} return !(ids||[]).some(x=>String(x)===id); }
/* keep:end */
async function quiet(ids){ const h = location.hash || '#/'; renderTicker(); if (!/^#\/(|scores|schedule|tv|team|game|gamenight|rankings|standings)(\/|$)/.test(h.replace(/^#\/?$/, '#/scores')) || (ids && quietSkip(ids))) return;
  /* 12-30: a live game's page is redrawn once, with its new play-by-play already in hand, and what is being read stays where it is */
  const m = /^#\/game\/([^\/#?]+)/.exec(h), g = m && GI[dec(m[1])]; if (g && (g.live || g.played)) { await Promise.race([boxGet(g, !HOLD), new Promise(z => setTimeout(z, 2500))]); if ((location.hash || '#/') !== h) return; }
  if (HOLD) return; const y = window.scrollY, KEEP = uiSnap(); view.style.minHeight = view.offsetHeight + 'px'; routeInner(true); if (window.jshDrawn) jshDrawn(); uiRestore(KEEP, y); view.style.minHeight = ''; }

/* ---------- the score strip under the header: your teams, live games, then ranked teams today ---------- */
function renderTicker(){ const el = $('#ticker'); if (!el) return; if (SETTINGS.ticker === 'off') { el.hidden = true; return; }
  const day = G.filter(g => g.date === todayStr || (g.live && g.date === addDays(todayStr, -1)));
  let gs = day.filter(g => isFav(g) || g.live || isTop25(g)).sort((a, b) => (isFav(b) - isFav(a)) || (b.live - a.live) || byTip(a, b)).slice(0, 30);
  if (!gs.length) gs = G.filter(g => isFav(g) && !g.played && g.date > todayStr).sort(byTip).slice(0, 2);
  if (!gs.length) { el.hidden = true; return; }
  el.innerHTML = '<div class="tick-in">' + gs.map(g => { const a = team(g.away), h = team(g.home); const tl = (g.played || g.live) && g.as !== g.hs ? (g.as > g.hs ? 'a' : 'h') : null;
    const sc = g.played || g.live ? '<span class="sc-num ' + (tl === 'a' ? 'w' : tl ? 'l' : '') + '">' + g.as + '</span><span class="dash">-</span><span class="sc-num ' + (tl === 'h' ? 'w' : tl ? 'l' : '') + '">' + g.hs + '</span>' : '<span class="tk-time">' + esc(kick(g).replace(' ' + tzName(), '')) + '</span>';
    const st = g.live ? '<span class="tk-live">' + esc(g.clk || 'live') + '</span>' : g.played ? '<span class="tk-fin">F' + (g.ot ? '/OT' : '') + '</span>' : '<span class="tk-day">' + (g.date === todayStr ? '' : DOW[dObj(g.date).getUTCDay()]) + '</span>';
    const lg = t => logoOf(t) ? '<img class="tk-logo" src="' + logoOf(t).icon + '" alt="" loading="lazy">' : '<span class="tk-sw" style="background:' + uiColor(t) + '"></span>';
    const ab = t => t.other ? (t.short || '').slice(0, 10) : t.ab;
    return '<a class="tk' + (g.live ? ' islive' : '') + (isFav(g) ? ' fav' : '') + '" href="#/game/' + g.id + '" title="' + esc(a.full + ' at ' + h.full) + '">' + lg(a) + '<span class="tk-ab">' + esc(ab(a)) + '</span>' + sc + lg(h) + '<span class="tk-ab">' + esc(ab(h)) + '</span>' + st + '</a>'; }).join('') + '</div>';
  el.hidden = false; }

/* ---------- page colors: the team whose page this is, else your team (the shared stage layer paints the gradient) ---------- */
function pageTeam(){ const p = (location.hash || '').replace(/^#\/?/, '').split('/'); const fav = SETTINGS.tint !== false ? T[favId()] : null;
  if (p[0] === 'team' && T[p[1]]) return T[p[1]]; if (p[0] === 'player' && PL_BYID[p[1]] && T[PL_BYID[p[1]].tid]) return T[PL_BYID[p[1]].tid]; if (p[0] === 'game' && GI[p[1]]) { const g = GI[p[1]]; if (isFav(g)) return T[isFavTeam(g.home) ? g.home : g.away]; return T[g.home] || T[g.away] || fav; } return fav; }
function applyPageTheme(){ const t = pageTeam(); const b = document.body; if (!t) { b.classList.remove('themed', 'wm'); return; } const dark = isDarkMode(); const c = hexRgb(t.color) || [0, 71, 186];
  let e = dark ? (lum(c) < .03 ? mix(c, [255, 255, 255], .25) : c) : mix(c, [255, 255, 255], .5); for (let n = 0; n < 24 && (dark ? lum(e) > .05 : lum(e) < .58); n++) e = mix(e, dark ? [0, 0, 0] : [255, 255, 255], .08);
  const start = dark ? '#000000' : '#EEF1F5'; b.style.setProperty('--pbg', 'linear-gradient(165deg,' + start + ' 0%,' + start + ' 26%,' + rgbHex(e) + ' 100%)'); b.style.setProperty('--pc', uiColor(t)); const l = logoOf(t); if (l) b.style.setProperty('--wm', 'url("' + l.wm + '")'); b.classList.add('themed'); b.classList.toggle('wm', !!l); }

/* ---------- phones: the bottom tab bar, like the other hubs (Scores, your team, Rankings, Bracketology, More) ---------- */
const BT_GROUP = r => ['', 'scores', 'schedule', 'game', 'gamenight', 'tv'].includes(r) ? 'scores' : ['rankings', 'standings'].includes(r) ? 'rank' : r === 'bracket' ? 'bracket' : r === 'team' ? 'team' : 'more';
const BT_ICON = {scores: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
  rank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  bracket: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h5v6h4M3 17h5v-6M12 11h4v4h5M16 15v4h-3"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'};
function btBuild(){ if ($('#btab')) return; const t = team(favId()); const item = (k, lab, href, ic) => '<a class="bt-i" data-k="' + k + '" href="' + href + '">' + ic + '<span>' + esc(lab) + '</span></a>';
  const nav = document.createElement('nav'); nav.id = 'btab'; nav.className = 'btab'; nav.setAttribute('aria-label', 'College basketball sections');
  nav.innerHTML = item('scores', 'Scores', '#/scores', BT_ICON.scores) + item('team', t.short, '#/team/' + enc(t.id), logoOf(t) ? '<img src="' + logoOf(t).icon + '" alt="">' : '') + item('rank', 'Rankings', '#/rankings', BT_ICON.rank) + item('bracket', 'Bracket', '#/bracket', BT_ICON.bracket)
    + '<button type="button" class="bt-i" data-k="more" aria-haspopup="dialog" aria-expanded="false">' + BT_ICON.more + '<span>More</span></button>';
  document.body.appendChild(nav); document.body.classList.add('has-btab'); btMark(); }
function btMark(){ const nav = $('#btab'); if (!nav) return; const p = (location.hash || '#/').replace(/^#\/?/, '').split('/'); let k = BT_GROUP(p[0] || ''); if (k === 'team') k = p[1] === favId() ? 'team' : 'more'; nav.querySelectorAll('.bt-i').forEach(a => a.classList.toggle('on', a.dataset.k === k)); }
function btSheet(open){ let s = $('#bsheet'); const b = $('#btab [data-k="more"]'); if (!open) { if (s) s.hidden = true; if (b) b.setAttribute('aria-expanded', 'false'); return; }
  if (!s) { s = document.createElement('div'); s.id = 'bsheet'; s.className = 'bsheet'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-label', 'All college basketball pages'); document.body.appendChild(s); }
  const links = [...document.querySelectorAll('#nav a[data-r]')].map(a => '<a href="' + esc(a.getAttribute('href')) + '">' + esc(a.textContent.replace(/^\W+/, '').trim()) + '</a>').join('');
  s.innerHTML = '<div class="bs-back" data-close="1"></div><div class="bs-panel"><div class="bs-grab"></div><div class="bs-h"><b>All college basketball pages</b><button type="button" class="bs-x" data-close="1" aria-label="Close">&times;</button></div><div class="bs-g"><div class="bs-ls">' + links + '</div></div></div>';
  s.hidden = false; if (b) b.setAttribute('aria-expanded', 'true'); }
document.addEventListener('click', e => { const m = e.target.closest && e.target.closest('#btab [data-k="more"]'); if (m) { const s = $('#bsheet'); btSheet(!s || s.hidden); return; } const s = $('#bsheet'); if (s && !s.hidden && (e.target.closest('[data-close]') || e.target.closest('.bs-ls a'))) btSheet(false); });

/* ---------- clicks: whole cards and table rows open their page; Back goes back ---------- */
document.addEventListener('click', e => { const t = e.target.closest ? e.target : null; if (!t) return;
  const bb = t.closest('.backbtn'); if (bb) { if (NAVS > 0) { e.preventDefault(); history.back(); } return; }
  if (t.closest('a,button,input,select,label')) return; const c = t.closest('[data-href]'); if (c) location.hash = c.dataset.href; });
document.addEventListener('keydown', e => { if (e.key !== 'Enter') return; const c = e.target.closest && e.target.closest('[data-href][tabindex]'); if (c) location.hash = c.dataset.href; });

/* ---------- voice search (sports-hub/polish/voice.js) ---------- */
window.JSH_VOICE = {teams: () => TEAMS.map(t => ({n: t.full, alt: [t.short, t.loc, t.nick, t.ab].filter(Boolean), sub: confShort(t.id), href: '#/team/' + enc(t.id), logo: (logoOf(t) || {}).icon})), players: () => []};

/* ---------- router ---------- */
function routeInner(isQuiet){ const h = location.hash || '#/'; const p = h.replace(/^#\/?/, '').split('/').map(dec); const r = p[0] || '';
  if (!isQuiet) window.scrollTo(0, 0);
  try { if (r === '' || r === 'scores') renderScores(p[1], p[2]); else if (r === 'schedule') renderSchedule(); else if (r === 'rankings') renderRankings(p[1], p[2]); else if (r === 'standings') renderStandings(p[1]); else if (r === 'bracket') renderBracket(p[1], p[2]); else if (r === 'tv') renderTV(p[1], isQuiet); else if (r === 'draft') renderDraft(p[1]);
    else if (r === 'teams') renderTeams(); else if (r === 'team') renderTeam(p[1]); else if (r === 'game') renderGame(p[1]); else if (r === 'gamenight') { if (isQuiet && GN.id && $('#gn-root')) gnPaint(); else renderGameNight(p[1]); } else if (r === 'player') renderPlayer(p[1]); else if (r === 'settings') renderSettings(); else renderScores(); }
  catch (err) { console.error(err); view.innerHTML = '<div class="note">Something went wrong drawing this page (' + esc(err.message || err) + '). <a href="#/scores">Back to the scoreboard.</a></div>'; } }
function route(){ HOLD = 0; routeInner(false); applyPageTheme(); renderTicker(); btMark(); btSheet(false); if (window.jshDrawn) jshDrawn(); }
let NAVS = -1;   /* page changes inside the hub this visit: Back steps back through them, else opens the parent page */
window.addEventListener('hashchange', () => { NAVS++; route(); });
/* 12-05 audit: the stamp is written in Eastern time; show it in the reader's zone like the other hubs ("8:11 AM ET" read as 6:11 MT) */
function asofLocal(){ const m = /^(.*?)(\d{1,2}):(\d{2}) ([AP]M) ET$/.exec(AS_OF); if (!m || !AS_OF_DATE) return AS_OF; const h = (+m[2]) % 12 + (m[4] === 'PM' ? 12 : 0);
  const et = new Date(AS_OF_DATE + 'T12:00:00Z'); const off = (new Date(et.toLocaleString('en-US', { timeZone: 'America/New_York' })) - new Date(et.toLocaleString('en-US', { timeZone: 'UTC' }))) / 36e5;
  const t = Date.UTC(+AS_OF_DATE.slice(0, 4), +AS_OF_DATE.slice(5, 7) - 1, +AS_OF_DATE.slice(8, 10), h - off, +m[3]);
  return fmtIn({ weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }, t) + ' · ' + fmtIn({ hour: 'numeric', minute: '2-digit' }, t) + ' ' + tzName(); }
function asofBar(){ const a = $('#asof'); if (a) a.innerHTML = '<span>Updated <b>' + esc(asofLocal()) + '</b> · times in ' + tzName() + '</span><span id="livestamp"></span>'; }
/* 11-28 (smoothness): the mark goes on before the first paint - it used to arrive with the bar a moment later, so a phone drew the top tab row, then dropped it, and the whole page hopped up */
/* 12-30 (Jamo: "Fix the live game page shift too"): a page opened straight on a game in progress used to be drawn three times in a
   second - as a game still to come, again when the scoreboard answered, again when the play-by-play did. It now waits for both
   (they are asked for before this code even loads, see hubbar.html) and is drawn once; after HOLD_MS it is drawn with what is here. */
const HOLD_MS = 1600;
function holdGame(){ if (!LIVE.on || document.hidden || GN_DEMO) return null; const m = /^#\/(game|gamenight)(?:\/([^\/#?]+))?(?=$|[#?])/.exec(location.hash || ''); if (!m) return null; const g = m[2] ? GI[dec(m[2])] : m[1] === 'gamenight' ? gnPick(favId()) : null; if (!g || g.played || g.off) return null; const k = kickMs(g), n = Date.now(); return g.live || (k != null && n > k && n - k < 4 * 3600e3) ? {g, night: m[1] === 'gamenight'} : null; }
async function holdOpen(x){ HOLD = 1; if(window.jshBoard) jshBoard(); const go = () => { if (HOLD) route(); }; const t = setTimeout(go, HOLD_MS); try { await Promise.all([livePoll(), boxGet(x.g)]); if (x.night && HOLD && BB_SUM[x.g.id]) { GN.id = x.g.id; GN.parts = {}; GN.sum = BB_SUM[x.g.id]; gnApply(x.g, GN.sum); } } catch (e) {} clearTimeout(t); go(); }
document.body.classList.add('has-btab'); asofBar(); { const x = holdGame(); if (x) { renderTicker(); holdOpen(x); } else { route(); if (LIVE.on) setTimeout(livePoll, 50); } } setTimeout(btBuild, 0);
})();
