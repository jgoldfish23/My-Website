
(function(){
'use strict';
/* =========================================================
   Jamo Sports Hub · NBA Courtside Zone — 2026-27 NBA hub (formerly its own site)
   ========================================================= */
const AS_OF = 'Wed Dec 30, 2026 · 7:02 PM ET';
const AS_OF_DATE = '2026-12-30';
const SEASON = 2027;            // ESPN names a season by the year it ends
const SEASON_LABEL = '2026-27';
const PREV_LABEL = '2025-26';
const HOME = 'UTAH';            // the house team
const HCA = 2.2;                // home-court points
const SD = 12;                  // std dev of the final margin around the projection
const PRIOR_W = 10;             // the preseason rating counts as this many games
const CAP = 25;                 // margin cap (garbage time says little)
const B2B = 1.5;                // points a team gives up on the second night of a back-to-back
const SIMS = 1000;              // Monte Carlo runs behind the playoff and lottery odds
const GAMES = 82;

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const enc = s => encodeURIComponent(s);
const dec = s => { try { return decodeURIComponent(s); } catch(e){ return s; } };
const num1 = x => (x==null||isNaN(x)) ? '—' : (Math.round(x*10)/10).toFixed(1);
const ordinal = n => { const s=['th','st','nd','rd'], v=n%100; return n+(s[(v-20)%10]||s[v]||s[0]); };
const sgn = x => x > 0 ? '+' + num1(x) : num1(x);
const pct = p => Math.round(p*100) + '%';
const pct1 = p => !p?'0%':p>=0.995?'99+%':p<0.005?'<1%':(Math.round(p*1000)/10).toFixed(p<0.1||p>0.9?1:0)+'%';
const pct3 = x => x==null||isNaN(x) ? '—' : x.toFixed(3).replace(/^0/,'');
function erf(x){ const t=1/(1+0.3275911*Math.abs(x)); const y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x); return x>=0?y:-y; }
const cdf = z => 0.5*(1+erf(z/Math.SQRT2));
const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function fmtDate(d, dow=true){ const [y,m,dd]=d.split('-').map(Number); const dt=new Date(y,m-1,dd); return (dow?DOW[dt.getDay()]+', ':'')+MON[m-1]+' '+dd; }
const DOWL = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
function fmtDateLong(d){ const [y,m,dd]=d.split('-').map(Number); const dt=new Date(y,m-1,dd); return DOWL[dt.getDay()]+', '+MON[m-1]+' '+dd+', '+y; }
function dowOf(d){ const [y,m,dd]=d.split('-').map(Number); return new Date(y,m-1,dd).getDay(); }
const ymd = dt => dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');
const todayStr = ymd(new Date());
function addDays(d, n){ const [y,m,dd]=d.split('-').map(Number); return ymd(new Date(y,m-1,dd+n)); }
function daysBetween(a,b){ return Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000); }
function loadJSON(id){ const el=document.getElementById(id); if(!el) return null; try { return JSON.parse(el.textContent); } catch(e){ console.warn('bad json',id,e); return null; } }
function loadText(id){ const el=document.getElementById(id); return el ? el.textContent : ''; }
const dkey = n => String(n||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g,'').replace(/[^a-z]/g,'');

/* ---------- data: teams ---------- */
const ALIAS = {UTA:'UTAH', GSW:'GS', NOP:'NO', NOR:'NO', SAS:'SA', NYK:'NY', WAS:'WSH', PHO:'PHX', BRK:'BKN', CHO:'CHA'};
const norm = ab => ALIAS[ab] || ab;
const T = {}; const TEAMS = [];
(loadJSON('d-teams')||[]).forEach(t => { const o = Object.assign({}, t, {disp:t.nick, rating:0, prior:0}); T[o.ab]=o; TEAMS.push(o); });
TEAMS.sort((a,b)=>a.ab.localeCompare(b.ab)).forEach((t,i)=>t.idx=i);
const CONFS = ['East','West'];
const DIVS = {East:['Atlantic','Central','Southeast'], West:['Northwest','Pacific','Southwest']};
const CONF_LONG = {East:'Eastern Conference', West:'Western Conference'};
const DIV_KEYS = DIVS.East.concat(DIVS.West);
const divKey = t => t.div ? t.div : '';
const divTeams = key => TEAMS.filter(t=>t.div===key);
const confTeams = c => TEAMS.filter(t=>t.conf===c);
const OTHER_CACHE = {};
function team(ab){ ab=norm(ab); return T[ab] || OTHER_CACHE[ab] || (OTHER_CACHE[ab]={ab, nick:ab, disp:ab==='TBD'?'TBD':ab, full:ab==='TBD'?'To be decided':ab, loc:'', color:'#8A94A0', alt:'#CCD3DA', rating:0, prior:0, conf:'', div:'', other:true, idx:-1}); }
const tshort = ab => team(ab).disp;
const tfull = ab => team(ab).full;
const HOMET = T[HOME] || TEAMS[0];

/* ---------- data: schedule + lines ---------- */
// sched rows: stype|date|time|eid|away|home|as|hs|status|N|venue|city|tv|tvl|spread|total|mlA|mlH|oS|oT|oA|oH|note|kind|series|als|hls|detail
const G = [], GI = {}, PLACEHOLDERS = [];
{ const n = v => (v===''||v==null) ? null : +v;
  loadText('d-sched').split('\n').forEach(l=>{ l=l.replace(/\r$/,''); if(!l) return; const p=l.split('|'); if(p.length<26) return; const stype=+p[0]; const away=norm(p[4]), home=norm(p[5]); const st=p[8];
    const known = T[away]&&T[home];
    if(!known && !(stype===1 && (T[away]||T[home]))){ PLACEHOLDERS.push({id:p[3], stype, date:p[1], time:p[2]||'TBD', venue:p[10], city:p[11], tv:p[12], note:p[22], kind:p[23], away, home}); return; }
    const g={id:p[3], stype, pre:stype===1, po:stype===3, pin:stype===5, date:p[1], time:p[2]||'TBD', away, home, as:null, hs:null, played:false, live:false, status:st, neutral: p[9]==='N' ? (p[10]+(p[11]?' · '+p[11]:'')) : null, venue:p[10], city:p[11], tv:p[12], tvl:p[13], spread:null, total:null, mlA:null, mlH:null, oS:null, oT:null, oA:null, oH:null, note:p[22]||'', kind:p[23]||'', series:p[24]||'', als:[], hls:[], det:p[27]||'', src:'', other:!known};
    if(st==='FINAL'){ g.as=+p[6]; g.hs=+p[7]; g.played=true; g.als=(p[25]||'').split(/[;\s]+/).filter(x=>x!=='').map(Number); g.hls=(p[26]||'').split(/[;\s]+/).filter(x=>x!=='').map(Number); g.ot=Math.max(0,g.als.length-4); }
    else if(st==='POSTPONED') g.time='Postponed'; else if(st==='DELAYED') g.time='Delayed'; else if(st==='CANCELED') g.time='Canceled';
    else if(st==='IN_PROGRESS'||st==='HALFTIME'||st==='END_PERIOD'){ if(p[6]!==''){ g.as=+p[6]; g.hs=+p[7]; g.live=true; g.clk=p[27]||''; g.als=(p[25]||'').split(/[;\s]+/).filter(x=>x!=='').map(Number); g.hls=(p[26]||'').split(/[;\s]+/).filter(x=>x!=='').map(Number); } }
    g.spread=n(p[14]); g.total=n(p[15]); g.mlA=n(p[16]); g.mlH=n(p[17]); g.oS=n(p[18]); g.oT=n(p[19]); g.oA=n(p[20]); g.oH=n(p[21]); if(g.spread!=null||g.total!=null) g.src='DraftKings';
    if(known){ const ta=T[away], th=T[home]; g.conf = ta.conf===th.conf; g.div = g.conf && ta.div===th.div; }
    g.counts = stype===2 && g.kind!=='cupf' && known;        // counts in the standings
    g.rated = !g.pre && known;                                 // feeds the power ratings
    G.push(g); GI[g.id]=g; }); }
/* game summaries for the next two days carry line history; when the scoreboard shows no line, use theirs */
const GINFO={};
{ const n=v=>(v===''||v==null)?null:+v; loadText('d-gameinfo').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p[0]!=='M'||p.length<11) return; GINFO[p[1]]={oS:n(p[2]),cS:n(p[3]),oT:n(p[4]),cT:n(p[5]),oA:n(p[6]),cA:n(p[7]),oH:n(p[8]),cH:n(p[9]),prob:n(p[10]),book:(p[11]||'').replace(/^Draft\s+Kings$/i,'DraftKings')}; });
  G.forEach(g=>{ const gi=GINFO[g.id]; if(!gi||g.spread!=null||gi.cS==null) return; g.spread=gi.cS; if(g.total==null) g.total=gi.cT; if(g.mlA==null) g.mlA=gi.cA; if(g.mlH==null) g.mlH=gi.cH; if(g.oS==null) g.oS=gi.oS; if(g.oT==null) g.oT=gi.oT; g.src=gi.book||'DraftKings'; }); }
function timeMins(g){ const m=String(g.time||'').match(/^(\d{1,2}):(\d{2}) (AM|PM)$/); if(!m) return 9999; return ((+m[1])%12+(m[3]==='PM'?12:0))*60+(+m[2]); }
const byTip = (a,b) => a.date<b.date?-1:a.date>b.date?1:(timeMins(a)-timeMins(b));
const DATES = [...new Set(G.map(g=>g.date))].sort();
const REG = G.filter(g=>g.counts);
const OPENER = (REG.slice().sort(byTip)[0]||{}).date || DATES[0] || todayStr;
const REG_END = REG.length ? REG.map(g=>g.date).sort().slice(-1)[0] : OPENER;
/* a postponed game keeps its original row in ESPN's schedule, and its makeup arrives as a new game, so only the makeup
   counts; a game postponed and not yet rescheduled is covered by the phantom games that bring every team to 82 */
const onSchedule = g => g.time!=='Canceled' && g.time!=='Postponed';
const REG_DONE = REG.length>0 && REG.every(g=>g.played||!onSchedule(g));
const SEASON_ON = REG.some(g=>g.played||g.live);
function currentDate(){ if(DATES.includes(todayStr)) return todayStr; const next=DATES.find(d=>d>todayStr); return next || DATES[DATES.length-1] || todayStr; }
const CUR_DATE = currentDate();
const isNational = g => !!g.tv;
const NETWORKS = ['ESPN','ABC','NBC','Peacock','Prime Video','NBA TV','NBCSN','ESPN2','TNT'];

/* history: 2023-24 .. 2025-26 */
const HIST = [];
loadText('d-history').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length<7||!+p[0]) return; HIST.push({season:+p[0], stype:+p[1], date:p[2], away:norm(p[3]), home:norm(p[4]), as:+p[5], hs:+p[6], neutral:p[7]==='N', kind:p[8]||'', note:p[9]||''}); });
const PREV = HIST.filter(h=>h.season===SEASON-1);

const ESPN_STAND = loadJSON('d-standings') || {};
const CUP = loadJSON('d-cup') || {groups:{}};
const CUP_GROUP = {}; Object.entries(CUP.groups||{}).forEach(([g,list])=>list.forEach(ab=>{ CUP_GROUP[norm(ab)]=g; }));

/* ---------- rest: back-to-backs and days off ---------- */
const teamGames = {}; G.forEach(g=>{ if(g.pre||g.other) return; (teamGames[g.away]=teamGames[g.away]||[]).push(g); (teamGames[g.home]=teamGames[g.home]||[]).push(g); });
Object.values(teamGames).forEach(list=>list.sort(byTip));
G.forEach(g=>{ g.restA=null; g.restH=null; });
Object.keys(teamGames).forEach(ab=>{ const list=teamGames[ab]; for(let i=0;i<list.length;i++){ const g=list[i]; const r=i?daysBetween(list[i-1].date,g.date):null; if(g.away===ab) g.restA=r; else g.restH=r; } });
G.forEach(g=>{ g.b2bA=g.restA===1; g.b2bH=g.restH===1; });

/* ---------- model: power ratings ---------- */
function capMargin(m){ const s=Math.sign(m), a=Math.abs(m); return s*(a<=CAP ? a : CAP + (a-CAP)*0.25); }
/* Last season, fit with the same margin-plus-opponent method (play-in and playoffs included). */
(function lastSeason(){ const gm={}; PREV.forEach(p=>{ if(!T[p.away]||!T[p.home]) return; (gm[p.away]=gm[p.away]||[]).push(p); (gm[p.home]=gm[p.home]||[]).push(p); }); const names=Object.keys(gm); const r={}; names.forEach(n=>r[n]=0); for(let it=0;it<25;it++){ const next={}; names.forEach(n=>{ let sum=0,cnt=0; gm[n].forEach(p=>{ const home=p.home===n; const opp=home?p.away:p.home; let m=capMargin(home?p.hs-p.as:p.as-p.hs); if(!p.neutral) m += home?-HCA:HCA; sum += m + (r[opp]||0); cnt++; }); next[n]=sum/(cnt+2); }); names.forEach(n=>r[n]=next[n]); } TEAMS.forEach(t=>{ t.rPrev = r[t.ab]!=null ? r[t.ab] : null; }); })();
/* The preseason prior: last season (this page's own fit), regressed toward the middle, then nudged toward what the
   betting market says about the opening weeks. ESPN BPI is not used (nobpi.pl, 2026-10-18, Jamo's call; its data, loader and fetch were removed 2026-12-08). */
const MKT = {};
(function prior(){
  TEAMS.forEach(t=>{ const last = t.rPrev!=null ? t.rPrev : 0; t.base = 0.62*last; });
  const lined = G.filter(g=>g.rated && g.spread!=null && g.date<=addDays(OPENER,21));
  const r={}; TEAMS.forEach(t=>{ r[t.ab]=t.base; MKT[t.ab]={n:0,r:null}; });
  lined.forEach(g=>{ MKT[g.away].n++; MKT[g.home].n++; });
  const K=1.5;
  for(let it=0;it<30;it++){ const next={}; TEAMS.forEach(t=>{ let sum=0,n=0; lined.forEach(g=>{ if(g.home!==t.ab&&g.away!==t.ab) return; const home=g.home===t.ab; let m=-g.spread; if(!g.neutral) m-=HCA; if(g.b2bH) m+=B2B; if(g.b2bA) m-=B2B; sum += (home?m:-m) + r[home?g.away:g.home]; n++; }); next[t.ab]=(K*t.base+sum)/(K+n); }); TEAMS.forEach(t=>{ r[t.ab]=next[t.ab]; }); }
  TEAMS.forEach(t=>{ MKT[t.ab].r=r[t.ab]; t.prior=r[t.ab]; t.basis = MKT[t.ab].n ? 'market' : 'last'; });
})();
TEAMS.forEach(t=>{ t.rating=t.prior; });
const ratedGames = ab => (teamGames[ab]||[]).filter(g=>g.rated&&g.played);
/* 2026-12-11 (Jamo: "Update the nba analytics. Also make them smarter"): SHOOTING LUCK in the power rating. A walk-forward test of this
   season (355 games; every game day scored with ratings fit only on the days before it, alternate days checked separately) found that
   treating opponents' three-point percentage as luck (a defense controls how many threes it gives up, much less how many go in) and half
   of a team's own free-throw percentage as luck makes the ratings predict better on BOTH halves: margin error 14.52 -> 14.40 and
   13.64 -> 13.46 points, log loss 0.658 -> 0.646 and 0.583 -> 0.582 (the line-blended win chance: 0.647 -> 0.641 and 0.577 -> 0.577).
   For each side of each game the margin gets 3 x (opponent threes made - opponent threes tried x league 3P%) added back, less half of
   (own free throws made - own tries x league FT%); league rates come from the days before that game, so no later result leaks in.
   Going further (more of either, own threes, opponents' free throws) or changing PRIOR_W helped one half and hurt the other, so no. */
const LUCK_O3 = 1, LUCK_FT = 0.5;
const SHOT_ADJ = (function(){ const rows=[]; loadText('d-teamgames').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length<6) return; const v=s=>s.split(',').map(Number); const A=v(p[4]), H=v(p[5]); if(!A[1]||!H[1]) return; rows.push({id:p[0], date:p[1], A, H}); });
  rows.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0); const out={}; let tm=0, ta=0, fm=0, fa=0, i=0;
  while(i<rows.length){ const d=rows[i].date, lt=ta>=500?tm/ta:0.36, lf=fa>=500?fm/fa:0.78; let j=i; const x3=s=>s[2]-s[3]*lt, xf=s=>s[4]-s[5]*lf;
    for(; j<rows.length&&rows[j].date===d; j++){ const r=rows[j]; out[r.id]={h:LUCK_O3*3*x3(r.A)-LUCK_FT*xf(r.H), a:LUCK_O3*3*x3(r.H)-LUCK_FT*xf(r.A)}; }
    for(let k=i;k<j;k++){ const r=rows[k]; [r.A,r.H].forEach(s=>{ tm+=s[2]; ta+=s[3]; fm+=s[4]; fa+=s[5]; }); } i=j; }
  return out; })();
function shotAdj(g, home){ const x=SHOT_ADJ[g.id]; return x ? (home ? x.h : x.a) : 0; }
/* 2026-12-12 (Jamo: "Improve nba analytics some more, make them smarter and more accurate"): WHO'S MISSING. make_avail.mjs gives
   every regular a value from his box scores (Game Score per minute above a fill-in's, times his minutes; Wembanyama ~17, Doncic ~13,
   a solid starter 2-4) and lists the regulars who sat out each final. A walk-forward test of this season (355 games, every game day
   scored with ratings fit only on the days before it, alternate days checked separately) found that counting 0.3 points per value
   point both ways - adding a missing player's value back to that night's result before it goes into the rating (so the rating means
   "with its regulars") and taking today's injured players out of each upcoming game - predicts better on BOTH halves: margin error
   14.08 -> 13.98 and 14.20 -> 13.97 points, log loss 0.626 -> 0.622 and 0.577 -> 0.571 (the line-blended win chance 0.621 -> 0.621
   and 0.574 -> 0.572; the line already knows who is hurt). 0.25 to 0.35 all helped, so 0.3 is not a knife's edge. Taking the
   back-to-back out of past results the same way also helped both halves a little, so it is in. Minutes-only values and on-court
   plus-minus values helped one half and hurt the other. The test knew exactly who sat; a pregame injury report knows less. */
const AV_K = 0.3;
const AVAIL = { g:{}, p:{} };
loadText('d-avail').split('\n').forEach(l=>{ const p=l.trim().split('|'); const li=s=>(s||'').split(';').filter(Boolean).map(x=>{ const [n,v]=x.split('~'); return {n, v:+v}; });
  if(p[0]==='G'&&p.length>=4) AVAIL.g[p[1]]={a:+p[2]||0, h:+p[3]||0, al:li(p[4]), hl:li(p[5])};
  else if(p[0]==='P'&&p.length>=7) AVAIL.p[norm(p[1])+'|'+dkey(p[3])]={id:p[2], n:p[3], v:+p[4]||0, mpg:+p[5], gp:+p[6]}; });
const AV_INJ = {}; loadText('d-injuries').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length<6) return; const ab=norm(p[0]); (AV_INJ[ab]=AV_INJ[ab]||[]).push({n:p[2], status:p[4]||'', ret:p[7]||'', note:p[9]||''}); });
/* how likely a listed player is to sit on a given date: Out / Suspension = sits until the expected return date (no date: the next
   10 days); Day-To-Day = 75% before the expected return, and on that date 75% if the note says doubtful, 40% if questionable;
   a note saying he is expected to play or available = plays */
function outChance(x, date){ if(/expected to play|is available|will be available|will play|cleared to (play|return)|has been activated|is probable|will suit up/i.test(x.note)) return 0;
  /* a game-day tag from the newest note (fetch_nba.mjs gameDayStatus, 12-14) covers the next game, not the whole stretch to the return date */
  if(x.date&&date<=addDays(x.date,1)){ if(/^questionable/i.test(x.status)) return 0.4; if(/^doubtful/i.test(x.status)) return 0.75; if(/^probable/i.test(x.status)) return 0.1; }
  const out=/^(out|susp)/i.test(x.status); if(x.ret){ if(date<x.ret) return out?1:0.75; if(date===x.ret&&!out) return /doubtful/i.test(x.note)?0.75:/questionable/i.test(x.note)?0.4:0; return 0; }
  return out&&date<=addDays(todayStr,10)?1:0; }
/* the regulars a team is expected to be without on a date (upcoming games) or was without (finals): [{n, v (points), w (chance)}] */
function outFor(ab, g){ ab=norm(ab); if(g&&g.played){ const x=AVAIL.g[g.id]; if(!x) return []; const l=g.home===ab?x.hl:g.away===ab?x.al:[]; return l.map(o=>({n:o.n, v:AV_K*o.v, w:1})); }
  const date=g?g.date:todayStr; return (AV_INJ[ab]||[]).map(x=>{ const pv=AVAIL.p[ab+'|'+dkey(x.n)]; if(!pv||!pv.v) return null; const w=outChance(x,date); return w>0?{n:pv.n, v:AV_K*pv.v*w, w, status:x.status}:null; }).filter(Boolean).sort((p,q)=>q.v-p.v); }
const outPts = (ab, g) => outFor(ab, g).reduce((s,o)=>s+o.v, 0);
/* injury toll: points a game each team's missing regulars have cost it this season, and its rank (1 = hit hardest) */
let TOLL=null; function injToll(ab){ if(!TOLL){ TOLL={}; const arr=TEAMS.map(t=>{ const gs=ratedGames(t.ab); const tot=gs.reduce((s,g)=>{ const x=AVAIL.g[g.id]; return s+(x?AV_K*(g.home===t.ab?x.h:x.a):0); },0); return {ab:t.ab, avg:gs.length?tot/gs.length:0, gp:gs.length}; }).sort((p,q)=>q.avg-p.avg); arr.forEach((x,i)=>{ x.rank=i+1; TOLL[x.ab]=x; }); } return TOLL[norm(ab)]||null; }
/* a final's margin as if both teams had their regulars and neither was on a back-to-back (what goes into the rating) */
function availAdj(g, home){ let m=0; const x=AVAIL.g[g.id]; if(x) m+=AV_K*(home?(x.h-x.a):(x.a-x.h)); if(g.b2bH) m+=home?B2B:-B2B; if(g.b2bA) m+=home?-B2B:B2B; return m; }
(function fit(){ for(let it=0;it<20;it++){ const next={}; TEAMS.forEach(t=>{ let sum=0,n=0; ratedGames(t.ab).forEach(g=>{ const home=g.home===t.ab; const opp=team(home?g.away:g.home); let m=home?(g.hs-g.as):(g.as-g.hs); m+=shotAdj(g,home); m+=availAdj(g,home); m=capMargin(m); if(!g.neutral) m += home?-HCA:HCA; sum += m + opp.rating; n++; }); next[t.ab]=(PRIOR_W*t.prior+sum)/(PRIOR_W+n); }); TEAMS.forEach(t=>t.rating=next[t.ab]); } })();
const POWER = TEAMS.slice().sort((a,b)=>b.rating-a.rating); POWER.forEach((t,i)=>t.prank=i+1);
/* 2026-11-30 (Jamo: "Make all the stats, analytics, and app smarter"): a walk-forward test of this season (218 games, every game
   scored with ratings fit only on the games before it, tuned on alternate dates and checked on the others) showed an even split
   between the hub's rating and the betting line beats either alone on both halves (log loss 0.592 ratings, 0.591 line, 0.587 half and
   half). So the hub's WIN CHANCE (pHome, the live win odds' starting point mu) blends them when a line is posted. The rating, the model
   spread and the model-vs-market edge are the hub's own as before. Re-tuning home court, shrinkage and the margin cap overfit (worse on
   the held-out half), so they stay. */
const W_RATING = 0.5;
function proj(g){ const h=team(g.home), a=team(g.away); let diff = h.rating - a.rating + (g.neutral?0:HCA); if(g.b2bH) diff-=B2B; if(g.b2bA) diff+=B2B; const outH=h.other?0:outPts(h.ab,g), outA=a.other?0:outPts(a.ab,g); diff -= outH - outA; const mu = (g.spread!=null&&!g.played) ? W_RATING*diff + (1-W_RATING)*(-g.spread) : diff; const ph = cdf(mu/SD); const out={diff, mu, outH, outA, modelSpread:-diff, pHome:ph, pAway:1-ph, pModel:cdf(diff/SD), blended:mu!==diff}; if(g.spread!=null){ out.edge = diff + g.spread; out.mktPHome = cdf(-g.spread/SD); } return out; }
/* who's out, in words, for game pages: "the Jazz are without Jaren Jackson Jr. (out, about 0.6 points)" */
function outWords(g){ const sides=[team(g.away),team(g.home)].filter(t=>!t.other).map(t=>({t, list:outFor(t.ab,g).filter(o=>o.v>=0.1)})); if(!sides.some(x=>x.list.length)) return '';
  const nm=o=>esc(o.n)+' <span class="dim">('+(g.played?'':o.w<1?esc(String(o.status||'day-to-day').toLowerCase())+', ':'out, ')+'about '+num1(o.v)+(o.v>=0.95&&o.v<1.05?' point':' points')+')</span>';
  const one=x=>{ const l=x.list.slice(0,4); const more=x.list.length-l.length; return 'the '+esc(x.t.disp)+(g.played?' played without ':' are without ')+l.map(nm).join(', ')+(more>0?' and '+more+' more':''); };
  const withL=sides.filter(x=>x.list.length), none=sides.filter(x=>!x.list.length);
  return withL.map(one).join('; ')+(none.length&&!g.played?'; the '+esc(none[0].t.disp)+' have no regulars listed':'')+'.'; }
function covered(g, side){ if(!g.played||g.spread==null) return null; const m=(g.hs-g.as)+g.spread; if(m===0) return 'P'; const homeCov=m>0; return (side==='home')===homeCov?'W':'L'; }
function ouResult(g){ if(!g.played||g.total==null) return null; const t=g.hs+g.as; return t===g.total?'P':(t>g.total?'O':'U'); }
function winner(g){ if(!g.played) return null; return g.hs>g.as?g.home:(g.as>g.hs?g.away:null); }

/* ---------- team seasons ---------- */
const statCache = {};
function stats(ab){ if(statCache[ab]) return statCache[ab]; const t=team(ab); const all=(teamGames[ab]||[]); const gs=all.filter(g=>g.counts);
  const s={w:0,l:0,cw:0,cl:0,dw:0,dl:0,pf:0,pa:0,hw:0,hl:0,aw:0,al:0,ats:{w:0,l:0,p:0},ou:{o:0,u:0,p:0},close:{w:0,l:0},ot:{w:0,l:0},b2b:{w:0,l:0},over500:{w:0,l:0},played:[],upcoming:[],streak:'—',last:null,l10:'',sosPlayed:null,sosAll:null,sosRemain:null,expWins:0,phantom:0,dist:null,po:[],cup:{w:0,l:0,pf:0,pa:0}};
  let sPl=[],sAll=[],sRem=[]; let streakType=null,streakN=0; const res=[];
  gs.forEach(g=>{ const home=g.home===ab; const opp=team(home?g.away:g.home); sAll.push(opp.rating);
    if(g.played){ const pf=home?g.hs:g.as, pa=home?g.as:g.hs; const win=pf>pa; s.pf+=pf; s.pa+=pa; if(win) s.w++; else s.l++; if(g.div){ win?s.dw++:s.dl++; } if(g.conf){ win?s.cw++:s.cl++; } if(!g.neutral){ if(home){ win?s.hw++:s.hl++; } else { win?s.aw++:s.al++; } } if(Math.abs(pf-pa)<=5){ win?s.close.w++:s.close.l++; } if(g.ot){ win?s.ot.w++:s.ot.l++; } if(home?g.b2bH:g.b2bA){ win?s.b2b.w++:s.b2b.l++; } if(g.kind==='cup'){ win?s.cup.w++:s.cup.l++; s.cup.pf+=pf; s.cup.pa+=pa; }
      const c=covered(g, home?'home':'away'); if(c==='W') s.ats.w++; else if(c==='L') s.ats.l++; else if(c==='P') s.ats.p++; const ou=ouResult(g); if(ou==='O') s.ou.o++; else if(ou==='U') s.ou.u++; else if(ou==='P') s.ou.p++;
      sPl.push(opp.rating); const st=win?'W':'L'; if(streakType===st) streakN++; else { streakType=st; streakN=1; } s.played.push(g); s.last=g; res.push(win); }
    else if(onSchedule(g)){ const p=proj(g); const pw=home?p.pHome:p.pAway; s.expWins+=pw; sRem.push(opp.rating); s.upcoming.push({pw, g}); } });
  all.filter(g=>g.po||g.pin).sort(byTip).forEach(g=>s.po.push(g));
  s.streak = streakType ? streakType+streakN : '—'; const l10=res.slice(-10); s.l10 = l10.length ? l10.filter(x=>x).length+'-'+l10.filter(x=>!x).length : '—';
  const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null; s.sosPlayed=avg(sPl); s.sosAll=avg(sAll); s.sosRemain=avg(sRem);
  s.gp=s.w+s.l; s.pct=s.gp?s.w/s.gp:0; s.margin = s.gp ? (s.pf-s.pa)/s.gp : null; s.ppg=s.gp?s.pf/s.gp:null; s.oppg=s.gp?s.pa/s.gp:null;
  /* the last two games of every team's 82 are set after NBA Cup group play: count them against an average team */
  s.phantom = Math.max(0, GAMES - gs.filter(g=>g.played||onSchedule(g)).length); const pPh=cdf(t.rating/SD);
  let dist=[1]; const addP=pw=>{ const nd=new Array(dist.length+1).fill(0); dist.forEach((v,k)=>{ nd[k]+=v*(1-pw); nd[k+1]+=v*pw; }); dist=nd; };
  s.upcoming.forEach(u=>addP(u.pw)); for(let i=0;i<s.phantom;i++) addP(pPh);
  s.dist=dist.map((p,k)=>({wins:s.w+k,p})); s.expWins += s.phantom*pPh;
  s.projW = s.w+s.expWins; s.projL = GAMES - s.projW; statCache[ab]=s; return s; }
function clearStats(){ Object.keys(statCache).forEach(k=>delete statCache[k]); SIM=null; STANDINGS=null; RATING_HIST_CLEAR(); }
const SOS_RANK = {}; { const arr=TEAMS.map(t=>({n:t.ab,v:stats(t.ab).sosAll??-99})).sort((a,b)=>b.v-a.v); arr.forEach((x,i)=>SOS_RANK[x.n]=i+1); }
const SOS_REMAIN_RANK = {}; { const arr=TEAMS.map(t=>({n:t.ab,v:stats(t.ab).sosRemain??-99})).sort((a,b)=>b.v-a.v); arr.forEach((x,i)=>SOS_REMAIN_RANK[x.n]=i+1); }

/* ---------- standings and the NBA tiebreakers ---------- */
function blankRec(){ return {w:0,l:0,pf:0,pa:0,dw:0,dl:0,cw:0,cl:0,h2h:{},vs:{}}; }
const pctOf = (w,l) => (w+l) ? w/(w+l) : 0;
function buildRecords(results){ const R={}; TEAMS.forEach(t=>R[t.ab]=blankRec());
  results.forEach(g=>{ const a=R[g.away], h=R[g.home]; if(!a||!h) return; const ta=T[g.away], th=T[g.home]; const conf=ta.conf===th.conf, div=conf&&ta.div===th.div; a.pf+=g.as; a.pa+=g.hs; h.pf+=g.hs; h.pa+=g.as; a.h2h[g.home]=a.h2h[g.home]||{w:0,l:0}; h.h2h[g.away]=h.h2h[g.away]||{w:0,l:0};
    const hw=g.hs>g.as; const W=hw?h:a, L=hw?a:h, wab=hw?g.home:g.away, lab=hw?g.away:g.home; W.w++; L.l++; W.h2h[lab].w++; L.h2h[wab].l++; if(div){ W.dw++; L.dl++; } if(conf){ W.cw++; L.cl++; } });
  TEAMS.forEach(t=>{ const r=R[t.ab]; r.pct=pctOf(r.w,r.l); r.dpct=pctOf(r.dw,r.dl); r.cpct=pctOf(r.cw,r.cl); r.diff=r.pf-r.pa; r.gp=r.w+r.l; });
  return R; }
/* Tiebreaker steps return a number (higher wins) or null when the step does not apply to this group. */
function h2hAmong(ab, group, R){ let w=0,l=0; group.forEach(o=>{ if(o===ab) return; const h=R[ab].h2h[o]; if(h){ w+=h.w; l+=h.l; } }); return (w+l)? w/(w+l) : null; }
function vsSet(ab, set, R){ let w=0,l=0; set.forEach(o=>{ if(o===ab) return; const h=R[ab].h2h[o]; if(h){ w+=h.w; l+=h.l; } }); return (w+l)? w/(w+l) : 0.5; }
const STEP = {
  h2h:(ab,g,R)=>h2hAmong(ab,g,R),
  leader:(ab,g,R,ctx)=>ctx.leaders ? (ctx.leaders.has(ab)?1:0) : null,
  div:(ab,g,R)=>g.every(x=>T[x].div===T[ab].div) ? R[ab].dpct : null,
  conf:(ab,g,R)=>R[ab].cpct,
  poOwn:(ab,g,R,ctx)=>ctx.elig ? vsSet(ab, ctx.elig[T[ab].conf], R) : null,
  poOther:(ab,g,R,ctx)=>ctx.elig ? vsSet(ab, ctx.elig[T[ab].conf==='East'?'West':'East'], R) : null,
  diff:(ab,g,R)=>R[ab].diff };
const TWO = ['h2h','leader','div','conf','poOwn','poOther','diff'], MULTI = ['leader','h2h','div','conf','poOwn','poOther','diff'];
function breakTie(group, R, ctx, depth){ if(group.length<=1) return group.slice(); depth=depth||0; if(depth>8) return group.slice().sort((a,b)=>team(b).rating-team(a).rating);
  const steps = group.length===2 ? TWO : MULTI;
  for(const k of steps){ const vals=group.map(ab=>STEP[k](ab,group,R,ctx)); if(vals.some(v=>v==null)) continue; const distinct=[...new Set(vals)].sort((a,b)=>b-a); if(distinct.length===1) continue;
    return distinct.flatMap(v=>{ const tier=group.filter((ab,i)=>vals[i]===v); return breakTie(tier,R,ctx,depth+1); }); }
  return group.slice().sort((a,b)=>team(b).rating-team(a).rating); }
function orderByPct(list, R, ctx){ const byPct={}; list.forEach(ab=>{ const k=R[ab].pct.toFixed(6); (byPct[k]=byPct[k]||[]).push(ab); }); return Object.keys(byPct).sort((a,b)=>+b-+a).flatMap(k=>byPct[k].length===1?byPct[k]:breakTie(byPct[k],R,ctx)); }
function seedLeague(R){ const out={conf:{}, seedOf:{}, divRank:{}, leaders:new Set()};
  /* playoff-eligible (top ten, ties included) for the "record against playoff teams" steps */
  const elig={}; CONFS.forEach(c=>{ const list=confTeams(c).map(t=>t.ab).sort((a,b)=>R[b].pct-R[a].pct); const cut=list[9]?R[list[9]].pct:0; elig[c]=new Set(list.filter(ab=>R[ab].pct>=cut)); });
  const ctxDiv={elig};
  DIV_KEYS.forEach(d=>{ const ord=orderByPct(divTeams(d).map(t=>t.ab),R,ctxDiv); ord.forEach((ab,i)=>out.divRank[ab]=i+1); if(ord[0]) out.leaders.add(ord[0]); });
  const ctx={elig, leaders:out.leaders};
  CONFS.forEach(c=>{ const ord=orderByPct(confTeams(c).map(t=>t.ab),R,ctx); out.conf[c]={order:ord}; ord.forEach((ab,i)=>out.seedOf[ab]=i+1); });
  return out; }
let STANDINGS=null;
function standingsNow(){ if(STANDINGS) return STANDINGS; const res=G.filter(g=>g.played&&g.counts).map(g=>({away:g.away,home:g.home,as:g.as,hs:g.hs})); const R=buildRecords(res); const st=seedLeague(R);
  if(!SEASON_ON){ /* nothing played yet: order by the projection so the table reads as a preview */ const sm=sim(); CONFS.forEach(c=>{ st.conf[c].order=confTeams(c).map(t=>t.ab).sort((a,b)=>stats(b).projW-stats(a).projW||sm.t[b].po-sm.t[a].po); st.conf[c].order.forEach((ab,i)=>st.seedOf[ab]=i+1); }); DIV_KEYS.forEach(d=>{ divTeams(d).map(t=>t.ab).sort((a,b)=>stats(b).projW-stats(a).projW).forEach((ab,i)=>st.divRank[ab]=i+1); }); }
  /* ESPN publishes official seeds once the season is under way; use them when every team has one */
  const espnAll = SEASON_ON && TEAMS.every(t=>ESPN_STAND[t.ab]&&ESPN_STAND[t.ab].seed); if(espnAll){ TEAMS.forEach(t=>{ st.seedOf[t.ab]=ESPN_STAND[t.ab].seed; }); CONFS.forEach(c=>{ st.conf[c].order=confTeams(c).map(t=>t.ab).sort((a,b)=>st.seedOf[a]-st.seedOf[b]); }); }
  st.R=R; return STANDINGS=st; }
function gamesBack(ab, conf){ const st=standingsNow(); const lead=st.conf[conf].order[0]; const a=st.R[lead], b=st.R[ab]; return ((a.w-b.w)+(b.l-a.l))/2; }
function clinchOf(ab){ const s=ESPN_STAND[ab]; return s&&s.clinch?s.clinch:''; }
const CLINCH_LBL = {x:'clinched a playoff spot', y:'clinched the division', z:'clinched the top seed in the conference', '*':'clinched the best record in the league', xp:'reached the playoffs through the play-in', pb:'clinched a play-in spot', e:'eliminated from playoff contention', o:'eliminated from playoff contention'};

/* ---------- simulation: the rest of the season, the play-in, the playoffs and the lottery ---------- */
let SIM=null;
/* The league's tie order on the simulation's arrays, the same rules as breakTie(): two-team ties go to head-to-head
   first, ties of three or more to the division leader first, and when a step splits a tie each piece starts over from
   the top. (The record-against-playoff-teams steps are left out here.) A.* are the season's running tallies. */
const SIM_TWO = ['h2h','leader','div','conf','diff'], SIM_MULTI = ['leader','h2h','div','conf','diff'];
function simStep(k, i, grp, leaders, A){
  if(k==='h2h'){ let w=0,l=0; for(const o of grp){ if(o===i) continue; w+=A.H[i*A.N+o]; l+=A.H[o*A.N+i]; } return (w+l)?w/(w+l):null; }
  if(k==='leader') return leaders ? (leaders.has(i)?1:0) : null;
  if(k==='div') return grp.every(x=>A.div[x]===A.div[i]) ? pctOf(A.DW[i],A.DL[i]) : null;
  if(k==='conf') return pctOf(A.CW[i],A.CL[i]);
  return A.PD[i]; }
function simTieOrder(grp, leaders, A, depth){ if(grp.length<2) return grp.slice(); depth=depth||0;
  const last=()=>grp.slice().sort((x,y)=>(A.rr[y]-A.rr[x])||(x-y)); if(depth>8) return last();
  for(const k of (grp.length===2?SIM_TWO:SIM_MULTI)){ const vals=grp.map(i=>simStep(k,i,grp,leaders,A)); if(vals.some(v=>v==null)) continue; const d=[...new Set(vals)].sort((a,b)=>b-a); if(d.length===1) continue;
    return d.flatMap(v=>simTieOrder(grp.filter((x,j)=>vals[j]===v), leaders, A, depth+1)); }
  return last(); }
/* Saved odds (2026-11-27, Jamo: "faster first load" + "save the NFL season simulation on the phone"). The season
   simulation is the slowest part of opening this page (about 2 s of a mid-range phone's 3). Its answer only changes when its
   inputs do, so it is keyed by a fingerprint of everything it reads (results, the games left with their projections, the
   ratings, the settings and the simulation's own code): the publish step works it out once and ships it in the page
   (block d-pre-<name>, scripts/precalc.cjs), and the phone keeps its last answer (localStorage jsh-sim-<name>). Either is
   used only when the fingerprint matches exactly, so a new score, line or code change always means a fresh run. */
function simKeyOf(parts){ const s=JSON.stringify(parts); let h1=0xdeadbeef^s.length, h2=0x41c6ce57^s.length; for(let i=0;i<s.length;i++){ const c=s.charCodeAt(i); h1=Math.imul(h1^c,2654435761); h2=Math.imul(h2^c,1597334677); }
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909); h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909); return (h2>>>0).toString(36)+'.'+(h1>>>0).toString(36); }
function simSaved(name, key){ try{ const el=document.getElementById('d-pre-'+name); if(el&&el.textContent){ const o=JSON.parse(el.textContent); if(o&&o.k===key) return o.s; } }catch(e){}
  try{ const o=JSON.parse(localStorage.getItem('jsh-sim-'+name)||'null'); if(o&&o.k===key) return o.s; }catch(e){} return null; }
function simKeep(name, key, s){ const W=window; (W.__jshPre=W.__jshPre||{})[name]={k:key,s}; try{ const el=document.getElementById('d-pre-'+name); if(el&&el.textContent&&JSON.parse(el.textContent).k===key) return; }catch(e){}
  try{ localStorage.setItem('jsh-sim-'+name, JSON.stringify({k:key,s})); }catch(e){} }
let spareN=null; function randn(){ if(spareN!=null){ const v=spareN; spareN=null; return v; } let u=0,v=0; while(u===0) u=Math.random(); while(v===0) v=Math.random(); const r=Math.sqrt(-2*Math.log(u)); spareN=r*Math.sin(2*Math.PI*v); return r*Math.cos(2*Math.PI*v); }
/* the draft lottery is the 3-2-1 system (2027-2029 drafts): lot321() and pick27Owners() in p2draft.js */
function sim(){ if(SIM) return SIM; const N=TEAMS.length, n=SIMS; const I={}; TEAMS.forEach((t,i)=>I[t.ab]=i);
  const conf=TEAMS.map(t=>t.conf==='East'?0:1), div=TEAMS.map(t=>DIV_KEYS.indexOf(t.div)), rating=TEAMS.map(t=>t.rating);
  const bW=new Int16Array(N), bL=new Int16Array(N), bCW=new Int16Array(N), bCL=new Int16Array(N), bDW=new Int16Array(N), bDL=new Int16Array(N), bPD=new Int32Array(N), bH=new Int16Array(N*N);
  const todo=[];
  G.forEach(g=>{ if(!g.counts) return; const a=I[g.away], h=I[g.home]; if(a==null||h==null) return; const sameC=conf[a]===conf[h], sameD=div[a]===div[h];
    if(g.played){ const hw=g.hs>g.as; const w=hw?h:a, l=hw?a:h; bW[w]++; bL[l]++; if(sameC){ bCW[w]++; bCL[l]++; } if(sameD){ bDW[w]++; bDL[l]++; } bPD[h]+=g.hs-g.as; bPD[a]+=g.as-g.hs; bH[w*N+l]++; }
    else if(onSchedule(g)){ todo.push([a,h,(g.neutral?0:HCA)-(g.b2bH?B2B:0)+(g.b2bA?B2B:0)-outPts(g.home,g)+outPts(g.away,g),sameC?1:0,sameD?1:0]); } });
  const miss=TEAMS.map(t=>stats(t.ab).phantom);
  /* nobody knows a team's true strength: each simulated season draws its own version of every rating, with a spread
     of about 3 points before the season that narrows as games are played */
  const sig=TEAMS.map(t=>3*Math.sqrt(PRIOR_W/(PRIOR_W+ratedGames(t.ab).length))); const rr=new Float64Array(N);
  const KEY=simKeyOf([n,HCA,B2B,SD,GAMES,TEAMS.map(t=>t.ab),conf,div,rating,sig,miss,Array.from(bW),Array.from(bL),Array.from(bCW),Array.from(bCL),Array.from(bDW),Array.from(bDL),Array.from(bPD),Array.from(bH),todo,[sim,simStep,simTieOrder,lot321,pick27Owners].map(String)]);
  { const s=simSaved('nba',KEY); if(s&&s.t){ s.at=Date.now(); return SIM=s; } }
  const acc=TEAMS.map(()=>({po:0,top6:0,pin:0,div:0,seeds:new Float64Array(16),r1:0,r2:0,cf:0,title:0,wins:new Float64Array(GAMES+1),pick:0,no1:0,top4:0,top5:0,lot:0,own:{}}));
  const W=new Int16Array(N), L=new Int16Array(N), CW=new Int16Array(N), CL=new Int16Array(N), DW=new Int16Array(N), DL=new Int16Array(N), PD=new Int32Array(N), H=new Int16Array(N*N);
  const pct=i=>{ const g=W[i]+L[i]; return g?W[i]/g:0; };
  const TA={N,H,div,DW,DL,CW,CL,PD,rr}; const tieOrder=(grp,leaders)=>simTieOrder(grp,leaders,TA);
  const rank=(list,leaders)=>{ const s=list.slice().sort((x,y)=>pct(y)-pct(x)); const out=[]; let i=0; while(i<s.length){ let j=i+1; while(j<s.length&&pct(s[j])===pct(s[i])) j++; out.push(...tieOrder(s.slice(i,j),leaders)); i=j; } return out; };
  const game=(hi,lo,home)=>{ const d=rr[hi]-rr[lo]+(home===hi?HCA:home===lo?-HCA:0); return Math.random()<cdf(d/SD)?hi:lo; };
  const series=(hi,lo)=>{ let a=0,b=0; const homes=[hi,hi,lo,lo,hi,lo,hi]; for(let k=0;k<7&&a<4&&b<4;k++){ game(hi,lo,homes[k])===hi?a++:b++; } return a===4?hi:lo; };
  const DIVL=DIV_KEYS.map((d,k)=>TEAMS.map((t,i)=>i).filter(i=>div[i]===k));
  const CONFL=[0,1].map(c=>TEAMS.map((t,i)=>i).filter(i=>conf[i]===c));
  for(let it=0;it<n;it++){ W.set(bW); L.set(bL); CW.set(bCW); CL.set(bCL); DW.set(bDW); DL.set(bDL); PD.set(bPD); H.set(bH); for(let i=0;i<N;i++) rr[i]=rating[i]+sig[i]*randn();
    for(let k=0;k<todo.length;k++){ const g=todo[k]; const m=rr[g[1]]-rr[g[0]]+g[2]+SD*randn(); const hw=m>0; const w=hw?g[1]:g[0], l=hw?g[0]:g[1]; W[w]++; L[l]++; if(g[3]){ CW[w]++; CL[l]++; } if(g[4]){ DW[w]++; DL[l]++; } const mm=Math.round(Math.abs(m))||1; PD[w]+=mm; PD[l]-=mm; H[w*N+l]++; }
    for(let i=0;i<N;i++){ const pm=cdf(rr[i]/SD); for(let k=0;k<miss[i];k++){ if(Math.random()<pm) W[i]++; else L[i]++; } acc[i].wins[Math.min(GAMES,W[i])]++; }
    const leaders=new Set(); DIVL.forEach(list=>{ const o=rank(list,null); leaders.add(o[0]); acc[o[0]].div++; });
    const exit=new Int8Array(N); const lottery=[]; const lotTier=new Map(); let champs=[];
    for(let c=0;c<2;c++){ const s=rank(CONFL[c],leaders); s.forEach((i,k)=>{ acc[i].seeds[k+1]++; if(k<6){ acc[i].top6++; acc[i].po++; } else if(k<10) acc[i].pin++; });
      const a78=game(s[6],s[7],s[6]); const l78=a78===s[6]?s[7]:s[6]; const w910=game(s[8],s[9],s[8]); const l910=w910===s[8]?s[9]:s[8]; const a8=game(l78,w910,l78); const out8=a8===l78?w910:l78;
      acc[a78].po++; acc[a8].po++; for(let k=10;k<15;k++){ lottery.push(s[k]); lotTier.set(s[k],3); } lottery.push(s[8],s[9],l78); lotTier.set(s[8],2); lotTier.set(s[9],2); lotTier.set(l78,1);
      const bracket=[s[0],a8,s[3],s[4],s[2],s[5],s[1],a78]; const seedOf=new Map(s.map((i,k)=>[i,k])); seedOf.set(a78,6); seedOf.set(a8,7);
      const byS=(x,y)=>seedOf.get(x)<=seedOf.get(y)?[x,y]:[y,x];
      const r1=[]; for(let k=0;k<8;k+=2){ const [hi,lo]=byS(bracket[k],bracket[k+1]); const w=series(hi,lo); r1.push(w); acc[w].r1++; }
      const r2=[]; for(let k=0;k<4;k+=2){ const [hi,lo]=byS(r1[k],r1[k+1]); const w=series(hi,lo); r2.push(w); acc[w].r2++; }
      const [hi,lo]=byS(r2[0],r2[1]); const cw=series(hi,lo); acc[cw].cf++; champs.push(cw); }
    const [f1,f2]=champs; const hi=(W[f1]>W[f2]||(W[f1]===W[f2]&&rr[f1]>=rr[f2]))?f1:f2, lo=hi===f1?f2:f1; acc[series(hi,lo)].title++;
    /* lottery: the 3-2-1 drawing, all 16 lottery picks drawn (p2draft.js); everyone else picks by record. Then who holds each pick. */
    const order=lot321(lottery, lotTier, W); const inPO=TEAMS.map((t,i)=>i).filter(i=>!lotTier.has(i)).sort((x,y)=>W[x]-W[y]||Math.random()-0.5);
    const P={}; order.concat(inPO).forEach((i,k)=>{ acc[i].pick+=k+1; if(k===0) acc[i].no1++; if(k<4) acc[i].top4++; if(k<5) acc[i].top5++; P[TEAMS[i].ab]=k+1; });
    const own=pick27Owners(P); TEAMS.forEach((t,i)=>{ const w=own[t.ab]||t.ab; acc[i].own[w]=(acc[i].own[w]||0)+1; });
    lottery.forEach(i=>acc[i].lot++); }
  const out={}; TEAMS.forEach((t,i)=>{ const a=acc[i]; out[t.ab]={po:a.po/n, top6:a.top6/n, pin:a.pin/n, div:a.div/n, seeds:Array.from(a.seeds,x=>x/n), r1:a.r1/n, r2:a.r2/n, cf:a.cf/n, title:a.title/n, wins:Array.from(a.wins,x=>x/n), pick:a.pick/n, no1:a.no1/n, top4:a.top4/n, top5:a.top5/n, lot:a.lot/n, own:Object.fromEntries(Object.entries(a.own).map(([k,v])=>[k,v/n]))}; });
  SIM={n, t:out, at:Date.now()}; simKeep('nba', KEY, {n, t:out}); return SIM; }
/* the publish step (scripts/precalc.cjs) asks for the odds it should ship in the page */
window.__jshPrecalc = function(){ sim(); try{ if(typeof lotteryOdds==='function'){ lotteryOdds(); } }catch(e){} return window.__jshPre||{}; };
const simOf = ab => sim().t[ab];

/* ---------- rating history: re-run the model through each Sunday ---------- */
let RATING_HIST={};
function RATING_HIST_CLEAR(){ RATING_HIST={}; }
function fitRatings(maxDate){ if(RATING_HIST[maxDate]) return RATING_HIST[maxDate]; const r={}; TEAMS.forEach(t=>{ r[t.ab]=t.prior; }); for(let it=0;it<16;it++){ const next={}; TEAMS.forEach(t=>{ let sum=0,n=0; ratedGames(t.ab).forEach(g=>{ if(g.date>maxDate) return; const home=g.home===t.ab; const opp=home?g.away:g.home; let m=home?(g.hs-g.as):(g.as-g.hs); m+=shotAdj(g,home); m+=availAdj(g,home); m=capMargin(m); if(!g.neutral) m += home?-HCA:HCA; sum += m + (r[opp]!=null?r[opp]:0); n++; }); next[t.ab]=(PRIOR_W*t.prior+sum)/(PRIOR_W+n); }); TEAMS.forEach(t=>{ r[t.ab]=next[t.ab]; }); } return RATING_HIST[maxDate]=r; }
function snapshotDates(){ const played=G.filter(g=>g.rated&&g.played).map(g=>g.date).sort(); if(!played.length) return []; const out=[]; let d=played[0]; while(dowOf(d)!==0) d=addDays(d,1); const last=played[played.length-1]; while(d<last){ out.push(d); d=addDays(d,7); } out.push(last); return [...new Set(out)]; }
function ratingSeries(ab){ const out=[{w:0, d:'', r:team(ab).prior}]; snapshotDates().forEach((d,i)=>{ const r=fitRatings(d); if(r[ab]!=null) out.push({w:i+1, d, r:r[ab]}); }); return out; }
function weekAgoRank(ab){ const played=G.filter(g=>g.rated&&g.played); if(!played.length) return null; const cut=addDays(todayStr,-7); const r=played.some(g=>g.date<=cut)?fitRatings(cut):null; const arr=TEAMS.map(t=>({ab:t.ab, r: r?r[t.ab]:t.prior})).sort((a,b)=>b.r-a.r); return arr.findIndex(x=>x.ab===ab)+1; }

/* ---------- formatting helpers ---------- */
const lineNum = n => Number.isInteger(n)?String(n):n.toFixed(1);
function spreadStr(g, opts={}){ if(g.spread==null) return '—'; const s=g.spread; if(s===0) return 'PK'; const fav = s<0? g.home : g.away; return (opts.short?tshort(fav):team(fav).disp)+' -'+lineNum(Math.abs(s)); }
function modelStr(g, opts={}){ const p=proj(g); const d=p.diff; if(Math.abs(d)<0.05) return 'PK'; const fav=d>0?g.home:g.away; return (opts.short?tshort(fav):team(fav).disp)+' -'+num1(Math.abs(d)); }
function mlStr(v){ if(v==null) return '—'; return (v>0?'+':'')+v; }
const TVMAP={'ABC/ESPN':'ABC','ESPN/ABC':'ABC','Prime Video':'Prime','Amazon Prime Video':'Prime','NBA TV':'NBA TV','Peacock/NBCSN':'Peacock','NBCSN':'NBCSN'};
function tvShort(tv){ if(!tv) return ''; return TVMAP[tv] || String(tv).split('/')[0].trim(); }
function localTv(g, ab){ const p=String(g.tvl||'').split(';'); return (ab===g.home?p[0]:p[1])||''; }
function tvFor(g, ab){ return g.tv ? tvShort(g.tv) : (ab ? localTv(g,ab) : ''); }
function recStr(ab){ const s=stats(ab); return s.w+'-'+s.l; }
function divRecStr(ab){ const s=stats(ab); return s.dw+'-'+s.dl; }
function confRecStr(ab){ const s=stats(ab); return s.cw+'-'+s.cl; }
function seedPill(seed, title){ if(!seed) return ''; const cls = seed<=6 ? (seed===1?' bye':'') : seed<=10 ? ' pin' : ' out'; return '<span class="seedpill'+cls+'"'+(title?' title="'+esc(title)+'"':'')+'>'+seed+'</span>'; }
function seedBadge(t){ if(!SEASON_ON) return ''; const st=standingsNow(); const sd=st.seedOf[t.ab]; if(!sd||sd>10) return ''; return seedPill(sd, ordinal(sd)+' in the '+t.conf+(sd>6?' (play-in)':'')); }
function chip(ab, opts={}){ const t=team(ab); const nm = opts.short? t.ab : t.disp; const lg=logoOf(t); const inner=(lg?'<img class="sw sw-logo" src="'+lg.icon+'" alt="" loading="lazy">':'<span class="sw" style="background:'+uiColor(t)+'"></span>')+'<span class="nm">'+esc(nm)+'</span>'+(opts.seed?' '+seedBadge(t):''); if(t.other||opts.nolink) return '<span class="chip">'+inner+'</span>'; return '<span class="chip"><a href="#/team/'+enc(t.ab)+'">'+inner+'</a></span>'; }
function mono(t){ const lg=logoOf(t); if(lg) return '<div class="mono logo"><img src="'+lg.wm+'" alt="'+esc(t.disp)+'" loading="lazy"></div>'; const bg=uiColor(t); return '<div class="mono" style="background:'+bg+';color:'+monoInk(bg)+'">'+esc(t.ab)+'</div>'; }
function uiColor(t){ const raw=(t&&t.color)||'#8A94A0'; const c=hexRgb(raw); if(!c) return esc(raw); const dark=isDarkMode(); const L=lum(c); if(dark&&L<0.045) return rgbHex(mix(c,[255,255,255],0.34)); if(!dark&&L>0.8) return rgbHex(mix(c,[18,26,36],0.3)); return esc(raw); }
function monoInk(hex){ const c=hexRgb(hex); if(!c) return '#FFFFFF'; return contrast(c,[255,255,255])>=2.4?'#FFFFFF':'#121A24'; }
function pillATS(c){ if(c==='W') return '<span class="pill win">Cover</span>'; if(c==='L') return '<span class="pill loss">No cover</span>'; if(c==='P') return '<span class="pill push">Push</span>'; return ''; }
function edgeCell(g){ const p=proj(g); if(p.edge==null) return '<span class="dim">—</span>'; const e=p.edge; const who = e>0? g.home : g.away; const cls = Math.abs(e)>=3?'pos':(Math.abs(e)>=1.5?'':'zero'); return '<span class="'+cls+'">'+esc(tshort(who))+' '+sgn(Math.abs(e))+'</span>'; }
function venue(g){ if(g.neutral) return g.neutral+' (neutral site)'; return g.venue ? g.venue+(g.city?' · '+g.city:'') : (team(g.home).arena||''); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(toast._t); toast._t=setTimeout(()=>t.classList.remove('show'),2200); }
function tile(l,v,sub,cls){ return '<div class="tile'+(cls?' '+cls:'')+'"><div class="lbl">'+esc(l)+'</div><div class="val'+(String(v).length>9?' sm':'')+'">'+esc(v)+'</div><div class="sub">'+esc(sub||'')+'</div></div>'; }
function heat(p){ const c = p>=0.75?'var(--good-soft)':p>=0.4?'var(--gold-soft)':p>=0.15?'var(--surface-3)':'transparent'; const ink = p>=0.75?'var(--good)':p>=0.4?'var(--gold-text)':'var(--ink-2)'; return '<span class="heat" style="background:'+c+';color:'+ink+'">'+pct1(p)+'</span>'; }
/* what kind of game this is, in a few words */
const PO_ROUND = n => { const m=String(n||'').match(/^(East|West)\s+(.+?)\s+-\s+Game\s+(\d+)/i); if(m) return {conf:m[1], round:m[2], game:+m[3]}; const f=String(n||'').match(/^NBA Finals\s+-\s+Game\s+(\d+)/i); if(f) return {conf:'', round:'NBA Finals', game:+f[1]}; return null; };
function gameKind(g){ if(g.pre) return 'Preseason'+(g.note?' · '+g.note:''); if(g.pin){ const m=String(g.note).match(/Play-In\s+-\s+(East|West)\s+-\s+(.+)$/i); return m?m[1]+' play-in · '+m[2]:'Play-in'; } if(g.po){ const r=PO_ROUND(g.note); return r?(r.conf?r.conf+' ':'')+r.round+' · Game '+r.game:(g.note||'Playoffs'); } if(g.kind==='cup') return 'NBA Cup · '+(CUP_GROUP[g.home]||'group play'); if(g.kind==='cupko') return g.note.replace(/^NBA Cup - /,'NBA Cup ').replace(/s$/,''); if(g.kind==='cupf') return 'NBA Cup Championship'; return g.note||''; }
const IS_PLAYOFF = g => g.po||g.pin;

/* ---------- tooltip ---------- */
let tipEl=null; function showTip(html,x,y){ if(!tipEl){ tipEl=document.createElement('div'); tipEl.className='tip'; document.body.appendChild(tipEl);} tipEl.innerHTML=html; tipEl.style.left=(x+12)+'px'; tipEl.style.top=(y+12)+'px'; tipEl.hidden=false; } function hideTip(){ if(tipEl) tipEl.hidden=true; }
/* tooltips follow a real mouse only; a phone tap used to leave one stuck on screen (tip_fix, 2026-10-18) */
const TIP_HOVER = !window.matchMedia || window.matchMedia('(hover: hover) and (pointer: fine)').matches;
document.addEventListener('pointermove', e=>{ if(e.pointerType!=='mouse'||!TIP_HOVER){ hideTip(); return; } const el=e.target.closest&&e.target.closest('[data-tip]'); if(el){ showTip(el.getAttribute('data-tip'), e.clientX, e.clientY); } else hideTip(); });
['touchstart','scroll','wheel'].forEach(ev=>document.addEventListener(ev, hideTip, {passive:true, capture:true}));
document.addEventListener('pointerdown', e=>{ if(e.pointerType!=='mouse') hideTip(); }, true);
window.addEventListener('hashchange', hideTip); window.addEventListener('blur', hideTip);

/* ---------- charts ---------- */
function winDist(ab){ return simOf(ab).wins.map((p,k)=>({wins:k,p})); }
function mostLikelyWins(ab){ return winDist(ab).slice().sort((a,b)=>b.p-a.p)[0].wins; }
function winDistChart(ab){ const all=winDist(ab); if(stats(ab).upcoming.length+stats(ab).phantom===0) return '<div class="mini">No games left to project.</div>'; let lo=0, hi=all.length-1; while(lo<hi&&all[lo].p<0.004) lo++; while(hi>lo&&all[hi].p<0.004) hi--; const d=all.slice(lo,hi+1); const W=520,H=150,pl=28,pb=26,pt=8; const max=Math.max(...d.map(x=>x.p)); const bw=(W-pl-8)/d.length; let out='<svg class="chart bars" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Chance of each final win total">'; [0,0.5,1].map(f=>f*max).forEach(v=>{ const y=pt+(H-pt-pb)*(1-v/max); out+='<line class="grid" x1="'+pl+'" x2="'+(W-8)+'" y1="'+y+'" y2="'+y+'"/><text x="'+(pl-4)+'" y="'+(y+4)+'" text-anchor="end">'+Math.round(v*100)+'%</text>'; }); const step=d.length>30?5:d.length>16?2:1; d.forEach((x,i)=>{ const h=(H-pt-pb)*(x.p/max); const y=pt+(H-pt-pb)-h; const cx=pl+i*bw; const most = x.p===max; out+='<rect class="'+(most?'gold':'s1')+'" x="'+(cx+(bw>6?1:0.3))+'" y="'+y+'" width="'+Math.max(1,bw-(bw>6?2:0.6))+'" height="'+h+'" rx="'+(bw>6?2:0)+'" data-tip="<b>'+x.wins+' wins</b>: '+pct1(x.p)+'"/>'; if(x.wins%step===0) out+='<text x="'+(cx+bw/2)+'" y="'+(H-8)+'" text-anchor="middle">'+x.wins+'</text>'; }); out+='<line class="axis" x1="'+pl+'" x2="'+(W-8)+'" y1="'+(H-pb)+'" y2="'+(H-pb)+'"/></svg>'; return out; }
function marginChart(ab){ const s=stats(ab); const gs=s.played.slice(-30); if(!gs.length) return '<div class="mini">No games played yet.</div>'; const W=520,H=150,pl=30,pb=14,pt=10; const vals=gs.map(g=>{ const home=g.home===ab; return {m:(home?g.hs-g.as:g.as-g.hs), g, opp: home?g.away:g.home}; }); const mx=Math.max(15,...vals.map(v=>Math.abs(v.m))); const bw=Math.min(40,(W-pl-8)/vals.length); const y0=pt+(H-pt-pb)/2; let out='<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Scoring margin by game">'; [-mx,0,mx].forEach(v=>{ const y=y0-(H-pt-pb)/2*(v/mx); out+='<line class="'+(v===0?'axis':'grid')+'" x1="'+pl+'" x2="'+(W-8)+'" y1="'+y+'" y2="'+y+'"/><text x="'+(pl-4)+'" y="'+(y+4)+'" text-anchor="end">'+(v>0?'+':'')+v+'</text>'; }); vals.forEach((v,i)=>{ const h=Math.abs(v.m)/mx*(H-pt-pb)/2; const x=pl+i*bw+1; const y=v.m>=0? y0-h : y0; out+='<rect class="'+(v.m>0?'win':v.m<0?'loss':'push')+'" x="'+x+'" y="'+y+'" width="'+Math.max(1,bw-2)+'" height="'+Math.max(h,1)+'" rx="2" data-tip="<b>'+esc(fmtDate(v.g.date,false))+(v.g.home===ab?' vs ':' at ')+esc(tshort(v.opp))+'</b><br>'+(v.m>0?'W':'L')+' '+(v.g.home===ab?v.g.hs+'-'+v.g.as:v.g.as+'-'+v.g.hs)+' ('+(v.m>0?'+':'')+v.m+')"/>'; }); out+='</svg>'; return out; }
function confStrip(t){ const peers=confTeams(t.conf).sort((a,b)=>b.rating-a.rating); const W=520,H=64; const lo=Math.min(...peers.map(x=>x.rating))-2, hi=Math.max(...peers.map(x=>x.rating))+2; const X=v=>16+(W-32)*(v-lo)/(hi-lo); let out='<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Power rating compared with the conference"><line class="axis" x1="16" x2="'+(W-16)+'" y1="34" y2="34"/>'; [lo+2,hi-2].forEach(v=>{ out+='<text x="'+X(v)+'" y="56" text-anchor="middle">'+num1(v)+'</text>'; }); peers.forEach(p=>{ if(p.ab===t.ab) return; const same=p.div===t.div; out+='<circle class="dot" cx="'+X(p.rating)+'" cy="34" r="'+(same?6:4.5)+'"'+(same?' style="fill:var(--s1)"':'')+' data-tip="<b>'+esc(p.disp)+'</b> '+num1(p.rating)+(same?' · '+esc(p.div):'')+'"/>'; }); out+='<circle class="dotme" cx="'+X(t.rating)+'" cy="34" r="7" data-tip="<b>'+esc(t.disp)+'</b> '+num1(t.rating)+'"/><text class="lbl" x="'+X(t.rating)+'" y="18" text-anchor="middle">'+esc(t.disp)+' '+num1(t.rating)+'</text></svg>'; return out; }
function remainStrip(ab){ const gs=(teamGames[ab]||[]).filter(g=>g.counts).slice().sort(byTip); if(!gs.length) return ''; const lo=-12, hi=12; let out='<div class="strip many">'; gs.forEach(g=>{ const home=g.home===ab; const opp=team(home?g.away:g.home); const h=Math.max(6, (opp.rating-lo)/(hi-lo)*54); let cls='u'; if(g.played){ const pf=home?g.hs:g.as, pa=home?g.as:g.hs; cls = pf>pa?'w':'l'; } const p=proj(g); const pw=home?p.pHome:p.pAway; out+='<div class="bar '+cls+'" style="height:'+h+'px" data-tip="<b>'+esc(fmtDate(g.date,false))+(home?' vs ':' at ')+esc(opp.disp)+'</b><br>Opp rating '+num1(opp.rating)+(g.played?'':'<br>Win chance '+pct(pw))+((home?g.b2bH:g.b2bA)?'<br>2nd night of a back-to-back':'')+'"></div>'; }); out+='</div>'; return out; }
function sparkHTML(pts, color){ if(pts.length<2) return ''; const w=260, h=64, pad=6; const xs=pts.map(p=>p.w), ys=pts.map(p=>p.r); const x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys); const dx=(x1-x0)||1, dy=(y1-y0)||1; const px=p=>pad+(p.w-x0)/dx*(w-2*pad), py=p=>h-pad-(p.r-y0)/dy*(h-2*pad); const d=pts.map((p,i)=>(i?'L':'M')+num1(px(p))+' '+num1(py(p))).join(' '); const last=pts[pts.length-1]; return '<svg class="spark" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="rating by week"><path pathLength="1" d="'+d+'" fill="none" stroke="'+esc(color)+'" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>'+pts.map(p=>'<circle cx="'+num1(px(p))+'" cy="'+num1(py(p))+'" r="'+(p===last?3.4:2)+'" fill="'+esc(color)+'"><title>'+(p.d?'Through '+fmtDate(p.d,false):'Preseason')+': '+num1(p.r)+'</title></circle>').join('')+'</svg>'; }
function ratingChartHTML(ab){ const pts=ratingSeries(ab); if(pts.length<2) return ''; const t=team(ab); const first=pts[0].r, last=pts[pts.length-1].r; const move=last-first; return '<div class="card" style="margin-top:12px"><div class="hd"><h3>Rating by week</h3><span class="mini">preseason '+num1(first)+' → now '+num1(last)+' <span class="'+(move>0?'pos':move<0?'neg':'dim')+'">'+(move>0?'+':'')+num1(move)+'</span></span></div><div class="bd">'+sparkHTML(pts, uiColor(t))+'<div class="mini">Each point re-runs the model using only the games played through that Sunday.</div></div></div>'; }
function barRow(label, p, color){ return '<div class="bar-h" style="margin-top:4px"><span style="width:74px" class="mini">'+esc(label)+'</span><div class="trk"><span style="width:'+(p*100)+'%'+(color?';background:'+color:'')+'"></span></div><b style="width:52px;text-align:right">'+pct1(p)+'</b></div>'; }
function oddsBars(ab){ const s=simOf(ab); return barRow('Playoffs',s.po)+barRow('Top six',s.top6)+barRow('Play-in',s.pin)+barRow('Division',s.div)+barRow('2nd round',s.r1)+barRow('Conf. finals',s.r2)+barRow('NBA Finals',s.cf)+barRow('Title',s.title,'var(--gold)'); }
function wpChart(wp, a, h){ if(!wp||wp.length<3) return ''; const W=520,H=90,pl=6,pr=6,pt=6,pb=6; const n=wp.length; const X=i=>pl+(W-pl-pr)*i/(n-1), Y=v=>pt+(H-pt-pb)*(1-v/100); let d=''; wp.forEach((v,i)=>{ d+=(i?'L':'M')+num1(X(i))+' '+num1(Y(v)); }); return '<svg class="wp" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Win probability through the game"><line class="grid" x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y(50)+'" y2="'+Y(50)+'"/><text x="'+(pl+2)+'" y="'+(pt+10)+'">'+esc(tshort(h))+'</text><text x="'+(pl+2)+'" y="'+(H-pb-2)+'">'+esc(tshort(a))+'</text><path pathLength="1" d="'+d+'" fill="none" stroke="var(--s1)" stroke-width="2"/></svg>'; }

/* ---------- rosters, depth charts, injuries, team and player stats, draft ---------- */
const ROST = loadJSON('d-rosters') || {}; const PLAYER = {};
Object.keys(ROST).forEach(ab=>ROST[ab].forEach(p=>{ p.team=ab; PLAYER[p.id]=p; }));
const DEPTH_RAW = loadJSON('d-depth') || {};
const POS_ORDER = {PG:1,SG:2,G:3,SF:4,GF:5,F:6,PF:7,FC:8,C:9};
const POS_LONG = {PG:'Point guard',SG:'Shooting guard',SF:'Small forward',PF:'Power forward',C:'Center',G:'Guard',F:'Forward',GF:'Guard-forward',FC:'Forward-center'};
const DEPTH_POS = ['PG','SG','SF','PF','C'];
function depthOf(ab){ const d=DEPTH_RAW[ab]; if(!d) return null; const out=DEPTH_POS.filter(pos=>d[pos]).map(pos=>({pos, players:d[pos].map(id=>PLAYER[id]).filter(Boolean)})).filter(x=>x.players.length); return out.length?out:null; }
function startersOf(ab){ const d=depthOf(ab); const out=[]; if(d) d.forEach(x=>{ const p=x.players.find(pl=>!out.includes(pl)); if(p) out.push(Object.assign({slot:x.pos},p)); }); return out; }
const INJ = {}, INJ_BY_NAME = {};
loadText('d-injuries').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length<6) return; const ab=norm(p[0]); if(!T[ab]) return; const o={team:ab, id:p[1], n:p[2], pos:p[3], status:p[4], type:p[5], detail:p[6], ret:p[7], date:p[8], note:p[9]||''}; (INJ[ab]=INJ[ab]||[]).push(o); INJ_BY_NAME[ab+'|'+dkey(o.n)]=o; });
const injOf = (ab, name) => INJ_BY_NAME[ab+'|'+dkey(name)] || null;
const INJ_ORDER = {'Out':0,'Out For Season':0,'Doubtful':1,'Questionable':2,'Day-To-Day':3,'Probable':4,'Suspension':5};
const badStatus = s => /^out|doubtful|suspen/i.test(s||'');
/* team and opponent per-game stats (this season once it has started, else last season): the raw material for
   the four factors, pace and efficiency ratings */
const TSD = loadJSON('d-teamstats') || {};
const TS_CUR = (TSD.cur&&TSD.cur.teams&&Object.keys(TSD.cur.teams).length>=28) ? TSD.cur : null;
const TS_SRC = TS_CUR || TSD.prev || {season:null, teams:{}};
const TSTAT_LABEL = TS_SRC.season===SEASON ? SEASON_LABEL : PREV_LABEL;
const possOf = s => s.fga + 0.44*s.fta - s.oreb + s.tov;
function advOf(x){ if(!x||!x.t||!x.o) return null; const t=x.t, o=x.o; const pace=(possOf(t)+possOf(o))/2; if(!(pace>0)) return null; const ortg=100*t.pts/pace, drtg=100*o.pts/pace;
  return {gp:t.gp, pace, ortg, drtg, net:ortg-drtg, ppg:t.pts, oppg:o.pts,
    efg:(t.fgm+0.5*t.tpm)/t.fga, tov:t.tov/(t.fga+0.44*t.fta+t.tov), orb:t.oreb/(t.oreb+o.dreb), ftr:t.ftm/t.fga,
    oefg:(o.fgm+0.5*o.tpm)/o.fga, otov:o.tov/(o.fga+0.44*o.fta+o.tov), drb:t.dreb/(t.dreb+o.oreb), oftr:o.ftm/o.fga,
    ts:t.pts/(2*(t.fga+0.44*t.fta)), ots:o.pts/(2*(o.fga+0.44*o.fta)), tpar:t.tpa/t.fga, otpar:o.tpa/o.fga, tpp:t.tpa?t.tpm/t.tpa:0, otpp:o.tpa?o.tpm/o.tpa:0,
    astr:t.fgm?t.ast/t.fgm:0, stl:t.stl, blk:t.blk, reb:t.reb, stlr:100*t.stl/pace, blkr:o.fga?t.blk/(o.fga-o.tpa):0, pf:t.pf, fga:t.fga, fta:t.fta, tpa:t.tpa}; }
const TADV = {}; TEAMS.forEach(t=>{ TADV[t.ab]=advOf(TS_SRC.teams&&TS_SRC.teams[t.ab]); });
const teamAdv = ab => TADV[ab] || null;
/* league ranks for every metric (1 = best; ties share a rank). Lower is better for these: */
const ADV_LOW = {drtg:1, tov:1, oefg:1, oftr:1, ots:1, otpp:1, pf:1, oppg:1};
const ADV_RANK = {};
function advRank(ab, k){ if(!ADV_RANK[k]){ const vals=TEAMS.map(t=>TADV[t.ab]&&TADV[t.ab][k]).filter(v=>v!=null); const m={}; TEAMS.forEach(t=>{ const v=TADV[t.ab]&&TADV[t.ab][k]; if(v!=null) m[t.ab]=1+vals.filter(o=>ADV_LOW[k]?o<v:o>v).length; }); ADV_RANK[k]=m; } return ADV_RANK[k][ab]||null; }
function advLeague(k){ const vals=TEAMS.map(t=>TADV[t.ab]&&TADV[t.ab][k]).filter(v=>v!=null); return vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:null; }
/* player season averages (per game): [name, team, pos, gp, min, pts, reb, ast, stl, blk, to, fg%, 3pm, 3pa, 3p%, ft%, dd2, td3, fgm, fga, ftm, fta, pf] */
const PS = loadJSON('d-pstats') || {cur:{p:{}}, prev:{p:{}}};
const PK = ['n','team','pos','gp','min','pts','reb','ast','stl','blk','to','fgp','tpm','tpa','tpp','ftp','dd','td','fgm','fga','ftm','fta','pf'];
function psRow(row, season){ if(!row) return null; const o={}; PK.forEach((k,i)=>o[k]=row[i]); o.team=norm(o.team); o.season=season; return o; }
const PS_CUR = {}, PS_PREV = {}; Object.entries((PS.cur||{}).p||{}).forEach(([id,r])=>PS_CUR[id]=psRow(r,SEASON)); Object.entries((PS.prev||{}).p||{}).forEach(([id,r])=>PS_PREV[id]=psRow(r,SEASON-1));
const HAS_CUR_PS = Object.keys(PS_CUR).length>50;
const psById = id => PS_CUR[id] || null, psPrevById = id => PS_PREV[id] || null;
function psLine(o, short){ if(!o) return ''; return num1(o.pts)+' pts, '+num1(o.reb)+' reb, '+num1(o.ast)+' ast'+(short?'':' in '+num1(o.min)+' min'); }
const DRAFT = loadJSON('d-draft') || {year:SEASON-1, picks:[]};
const DRAFT_BY_TEAM = {}; const DRAFT_BY_NAME = {};
(DRAFT.picks||[]).forEach(p=>{ p.ab=norm(p.ab); (DRAFT_BY_TEAM[p.ab]=DRAFT_BY_TEAM[p.ab]||[]).push(p); if(p.n) DRAFT_BY_NAME[dkey(p.n)]=p; });
const draftPick = name => DRAFT_BY_NAME[dkey(name)] || null;
function rookies(ab){ return (ROST[ab]||[]).filter(p=>p.exp===0); }

/* ---------- salaries and the cap ---------- */
/* salaries.json rows by athlete id: [this season's pay or null (not posted yet), flag, years left counting this one,
   [[season, pay], ...]]; flag '' = reported by ESPN, 'rk' = first-round pick at the rookie scale (estimate), 'tw' = two-way */
const SALD = loadJSON('d-salaries') || {};
const SAL = (SALD.season===SEASON && SALD.p) ? SALD.p : {};
/* official league figures by season (ESPN's year): cap, tax line, aprons, minimum team salary, mid-level exceptions.
   tmle (the taxpayer mid-level) is also the width of each luxury-tax bracket. */
const CAP_TABLE = {
  2026:{cap:154647000, tax:187895000, ap1:195945000, ap2:207824000, floor:139182000, mle:14104000, tmle:5685000, rmle:8781000},
  2027:{cap:164961000, tax:200428000, ap1:209015000, ap2:221686000, floor:148465000, mle:15044000, tmle:6064000, rmle:9366000}};
const CAPL = CAP_TABLE[SEASON] || null;
const HAS_SAL = !!CAPL && (Object.keys(SAL).length > 200 || Object.keys(CT).length > 200);
/* Basketball-Reference contracts (contracts.json, fetch_contracts.mjs; 2026-11-03): id -> [[this season's pay and the next
   five], options by year ('p' player, 't' team, 'e' early termination, '.' none), guaranteed money left]. They carry this
   summer's new deals that ESPN has not posted, and ESPN's figure is sometimes a player's old contract, so a Basketball-Reference
   salary wins and ESPN's fills the rest. */
const CTD = loadJSON('d-contracts') || {};
const CT = (CTD.season===SEASON && CTD.p) ? CTD.p : {};
const CT_TX = (CTD.season===SEASON && CTD.tx) ? CTD.tx : {};
function salOf(id){ const r=SAL[id], k=CT[id]; const kb=!!(k&&k[0][0]>0); if(!r&&!kb) return null;
  return {s:kb?k[0][0]:r[0], f:(r&&r[1])||'', left:kb?k[0].filter(v=>v>0).length:((r&&r[2])||0), h:(r&&r[3])||[], yrs:kb?k[0]:null, opt:kb?k[1]:'', src:kb?'bbref':'espn'}; }
const paidIn = (c, season) => { const e=c&&c.h.find(x=>x[0]===season); return e?e[1]:0; };
const careerPay = c => c ? c.h.reduce((s,x)=>s+x[1],0) + (c.f==='rk'?c.s:0) : 0;
const PAY_CACHE = {};
/* a team's payroll as reported so far: standard contracts with a posted (or rookie-scale) salary. "miss" are roster players
   whose pay ESPN has not posted; "vets" among them earned NBA money in one of the last two seasons, so most are new deals. */
function payroll(ab){ if(PAY_CACHE[ab]) return PAY_CACHE[ab]; const rows=(ROST[ab]||[]).map(p=>({p, c:salOf(p.id)})); const on=rows.filter(x=>x.c&&x.c.s>0).sort((a,b)=>b.c.s-a.c.s); const miss=rows.filter(x=>!x.c||x.c.s==null); const vets=miss.filter(x=>paidIn(x.c,SEASON-1)>0||paidIn(x.c,SEASON-2)>0);
  return PAY_CACHE[ab]={ab, pay:on.reduce((s,x)=>s+x.c.s,0), on, est:on.filter(x=>x.c.f==='rk'), tw:rows.filter(x=>x.c&&x.c.f==='tw'), miss, vets}; }
const TIERS = {ap2:{lbl:'Over the second apron', short:'2nd apron'}, ap1:{lbl:'Over the first apron', short:'1st apron'}, tax:{lbl:'Paying the luxury tax', short:'Taxpayer'}, over:{lbl:'Over the cap', short:'Over cap'}, room:{lbl:'Under the cap', short:'Cap room'}, floor:{lbl:'Under the salary floor', short:'Below floor'}, tbd:{lbl:'Waiting on new deals', short:'Pending'}};
/* a payroll with deals still to be posted is a floor: it can prove a team is over a line, never that it is under one */
const teamTier = x => { const k=tierKey(x.pay); return x.vets.length&&(k==='room'||k==='floor') ? 'tbd' : k; };
function tierKey(pay){ const c=CAPL; return !c?'':pay>c.ap2?'ap2':pay>c.ap1?'ap1':pay>c.tax?'tax':pay>c.cap?'over':pay>=c.floor?'room':'floor'; }
/* luxury tax: every dollar over the line is taxed at a rate that climbs by bracket (repeaters pay a dollar more at each step) */
function taxBill(pay, repeater){ const c=CAPL; if(!c||pay<=c.tax) return 0; const base=repeater?[2.5,2.75,3.5,4.25]:[1.5,1.75,2.5,3.25]; let over=pay-c.tax, bill=0, i=0; while(over>0){ const chunk=Math.min(over,c.tmle); bill+=chunk*(i<4?base[i]:base[3]+0.5*(i-3)); over-=chunk; i++; } return bill; }
function moneyM(v, d){ if(v==null||isNaN(v)) return '—'; const a=Math.abs(v), s=v<0?'-':''; if(a<1e6) return s+'$'+Math.round(a/1e3)+'K'; return s+'$'+(a/1e6).toFixed(d==null?1:d)+'M'; }
const moneyFull = v => v==null||isNaN(v) ? '—' : (v<0?'-':'')+'$'+Math.round(Math.abs(v)).toLocaleString('en-US');
const capPct = v => CAPL&&v ? (100*v/CAPL.cap).toFixed(1)+'%' : '—';

/* ---------- box scores (ESPN game summaries, the last week) ---------- */
const BOX={}; let BOXL=['MIN','PTS','FG','3PT','FT','REB','AST','TO','STL','BLK','OREB','DREB','PF','+/-'];
{ const byIdx={}; loadText('d-box').split('\n').forEach(l=>{ l=l.replace(/\r$/,''); if(!l) return; const p=l.split('|'); if(p[0]==='L'){ BOXL=(p[1]||'').split(';'); return; } if(p[0]==='G'){ byIdx[p[1]]=BOX[p[2]]={eid:p[2], date:p[3], away:norm(p[4]), home:norm(p[5]), team:{A:{},H:{}}, players:{A:[],H:[]}, dnp:{A:[],H:[]}, wp:null}; return; } const b=byIdx[p[1]]; if(!b) return;
  if(p[0]==='T'){ const o=b.team[p[2]]||(b.team[p[2]]={}); (p[3]||'').split(';').forEach(kv=>{ const i=kv.indexOf('='); if(i>0) o[kv.slice(0,i)]=kv.slice(i+1); }); }
  else if(p[0]==='P'){ (b.players[p[2]]=b.players[p[2]]||[]).push({n:p[3],pos:p[4],id:p[5],st:p[6]==='1',s:(p[7]||'').split(';')}); }
  else if(p[0]==='D'){ b.dnp[p[2]]=(p[3]||'').split(';').filter(Boolean).map(x=>{ const i=x.lastIndexOf(':'); return {n:i>0?x.slice(0,i):x, why:i>0?x.slice(i+1):''}; }); }
  else if(p[0]==='W'){ b.wp=(p[2]||'').split(';').map(Number); } }); }
const bnum = v => { const n=parseFloat(String(v==null?'':v).replace(/,/g,'')); return isNaN(n)?0:n; };
const bfrac = v => { const m=String(v||'').match(/(-?[\d.]+)\s*[-\/]\s*(-?[\d.]+)/); return m?[+m[1],+m[2]]:[0,0]; };
const BI = lab => BOXL.indexOf(lab);
const BOX_BY_TEAM={}; Object.values(BOX).forEach(b=>{ (BOX_BY_TEAM[b.away]=BOX_BY_TEAM[b.away]||[]).push(b); (BOX_BY_TEAM[b.home]=BOX_BY_TEAM[b.home]||[]).push(b); });
function boxFor(g){ return BOX[g.id]||null; }
function boxSide(b,ab){ return b.home===ab?'H':(b.away===ab?'A':null); }
function bstat(p, lab){ const i=BI(lab); return i<0?'':(p.s[i]??''); }
function statLineOf(p){ const pts=bnum(bstat(p,'PTS')), reb=bnum(bstat(p,'REB')), ast=bnum(bstat(p,'AST')); const bits=[pts+' pts']; if(reb) bits.push(reb+' reb'); if(ast) bits.push(ast+' ast'); const stl=bnum(bstat(p,'STL')), blk=bnum(bstat(p,'BLK')); if(stl>=3) bits.push(stl+' stl'); if(blk>=3) bits.push(blk+' blk'); const fg=bstat(p,'FG'); if(fg) bits.push(fg+' FG'); return bits.join(', '); }
function isDoubleDouble(p){ return ['PTS','REB','AST','STL','BLK'].filter(k=>bnum(bstat(p,k))>=10).length; }

/* ---------- game info: line movement, predictor, headlines, leaders ---------- */
const HEADLINES={}, LEADERS={};
loadText('d-headlines').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length<2) return; HEADLINES[p[0]]=p[1]; });
loadText('d-leaders').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length<6) return; const arr=(LEADERS[p[0]]=LEADERS[p[0]]||[]); const tm=norm(p[1]); if(arr.some(x=>x.team===tm&&x.cat===p[2])) return; arr.push({team:tm,cat:p[2],n:p[3],pos:p[4],v:p[5],id:p[6]||''}); });
const ginfo = g => GINFO[g.id] || null;
const headlineFor = g => HEADLINES[g.id] || '';
function leadersFor(g, ab){ return (LEADERS[g.id]||[]).filter(x=>x.team===ab); }
const WATCH = loadJSON('d-watch') || {stories:{}, rivalries:{}, coaches:{}};
const PREVIEWS = loadJSON('d-previews') || {};
const pairKey=(a,b)=>[a,b].sort().join('|');
function seriesAll(a,b){ const past=HIST.filter(x=>(x.away===a&&x.home===b)||(x.away===b&&x.home===a)); const now=G.filter(g=>g.played&&!g.pre&&((g.away===a&&g.home===b)||(g.away===b&&g.home===a))).map(g=>({season:SEASON, stype:g.stype, date:g.date, away:g.away, home:g.home, as:g.as, hs:g.hs, neutral:!!g.neutral, kind:g.kind, note:g.note, id:g.id})); return now.concat(past).sort((x,y)=>x.date<y.date?1:-1); }
function seriesRecord(list, ab){ let w=0,l=0; list.forEach(g=>{ const mine=g.home===ab?g.hs:g.as, theirs=g.home===ab?g.as:g.hs; if(mine>theirs) w++; else if(mine<theirs) l++; }); return {w,l}; }
function lastGameBefore(ab,date){ return (teamGames[ab]||[]).filter(g=>g.date<date).sort((a,b)=>a.date<b.date?1:-1)[0]||null; }
function streakBefore(ab,date){ const gs=(teamGames[ab]||[]).filter(g=>g.played&&g.date<date&&(g.counts||IS_PLAYOFF(g))).sort((a,b)=>a.date<b.date?1:-1); let t=null,n=0; for(const g of gs){ const home=g.home===ab; const pf=home?g.hs:g.as, pa=home?g.as:g.hs; const s=pf>pa?'W':'L'; if(t===null) t=s; if(s!==t) break; n++; } return {type:t,n}; }
/* players facing the team they played for last season */
function reunions(g){ const out=[]; [[g.away,g.home],[g.home,g.away]].forEach(([ab,opp])=>{ (ROST[ab]||[]).forEach(p=>{ const pr=psPrevById(p.id); if(pr&&pr.team===opp&&pr.gp>=10) out.push({p, ab, opp, prev:pr}); }); }); return out.sort((x,y)=>y.prev.pts-x.prev.pts); }

/* ---------- views: scoreboard ---------- */
const view = $('#view');
function setNav(r){ document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on', a.dataset.r===r)); }
function nearestDate(d){ if(!d||!/^\d{4}-\d{2}-\d{2}$/.test(d)) return CUR_DATE; if(DATES.includes(d)) return d; return DATES.find(x=>x>=d) || DATES[DATES.length-1] || CUR_DATE; }
function dateStrip(active, base){ const i=DATES.indexOf(active); const lo=Math.max(0,i-3), hi=Math.min(DATES.length,i+4); const win=DATES.slice(lo,hi); const prev=DATES[i-1], next=DATES[i+1]; const cnt=d=>G.filter(g=>g.date===d).length;
  return '<div class="days">'+(prev?'<a class="arrow" href="'+base+prev+'" title="Previous game day">&lsaquo;</a>':'')+win.map(d=>'<a href="'+base+d+'" class="'+(d===active?'on':'')+(d===todayStr?' today':'')+'" title="'+esc(fmtDateLong(d))+'"><span class="d1">'+(d===todayStr?'Today':DOW[dowOf(d)])+'</span><span class="d2">'+MON[+d.slice(5,7)-1]+' '+(+d.slice(8))+'</span><span class="d3">'+cnt(d)+' game'+(cnt(d)===1?'':'s')+'</span></a>').join('')+(next?'<a class="arrow" href="'+base+next+'" title="Next game day">&rsaquo;</a>':'')+'<label title="Jump to a date">&#128197;<input type="date" data-base="'+esc(base)+'" min="'+(DATES[0]||'')+'" max="'+(DATES[DATES.length-1]||'')+'" value="'+active+'" aria-label="Jump to a date"></label></div>'; }
document.addEventListener('change', e=>{ const inp=e.target.closest('.days input[type=date]'); if(!inp||!inp.value) return; location.hash=inp.dataset.base+nearestDate(inp.value); });
function gameTag(g){ const k=gameKind(g); if(k) return k; const bits=[]; if(g.div) bits.push(team(g.home).div); else if(g.conf) bits.push(team(g.home).conf); if(g.neutral) bits.push(g.city||'Neutral site'); return bits.filter(Boolean).join(' · '); }
function restTag(g, side){ const b2b = side==='h'?g.b2bH:g.b2bA; const r = side==='h'?g.restH:g.restA; if(g.played||g.pre) return ''; if(b2b) return '<span class="b2b" title="Second night of a back-to-back">B2B</span>'; if(r!=null&&r>=4&&SEASON_ON) return '<span class="rest" title="'+(r-1)+' days off">'+(r-1)+'d rest</span>'; return ''; }
function gameRow(g){ const a=team(g.away), h=team(g.home); const p=proj(g); const tag=gameTag(g); const done=g.played||g.live; const lead=(done&&g.as!=null&&g.hs!=null&&g.as!==g.hs)?(g.as>g.hs?'a':'h'):null; const wside=g.played?lead:null;
  /* Each team carries its own score on its own line: the winner in full ink behind a caret, the loser dimmed.
     Games that have not tipped show that team's side of the spread there instead. */
  const side=(t,x)=>{ const sc = done ? '<span class="rsc '+(lead?(lead===x?'w':'l'):'')+'">'+(wside===x?'<span class="wcar">&#9656;</span>':'')+scoreSpan(g,x,x==='a'?g.as:g.hs)+'</span>'
      : (g.spread!=null ? (n=>'<span class="rsc odds'+(n<0?' fav':'')+'">'+(n===0?'PK':(n>0?'+':'')+lineNum(n))+'</span>')(x==='h'?g.spread:-g.spread) : '');
    const rec = g.pre ? '' : IS_PLAYOFF(g) ? seedBadge(t) : (t.other?'':recStr(t.ab));
    return '<div class="row '+(wside===x?'w':'')+'">'+(logoOf(t)?'<img class="sw sw-logo" src="'+logoOf(t).icon+'" alt="" loading="lazy">':'<span class="sw" style="width:8px;height:14px;border-radius:2px;background:'+uiColor(t)+';flex:none"></span>')+'<span class="nm">'+(x==='h'&&!g.neutral?'@ ':'')+(t.other?esc(t.disp):'<a class="tl" href="#/team/'+enc(t.ab)+'">'+esc(t.disp)+'</a>')+'</span>'+restTag(g,x)+'<span class="rec">'+rec+'</span>'+sc+'</div>'; };
  let status='';
  if(g.played){ status='<div class="st"><b>Final'+(g.ot?'/'+(g.ot>1?g.ot:'')+'OT':'')+'</b>'+(wside?'<br><span class="wn">'+esc(tshort(wside==='a'?g.away:g.home))+' by '+Math.abs(g.as-g.hs)+'</span>':'')+'</div>'; }
  else if(g.live){ status='<div class="st"><b><span class="livedot"></span>'+esc(g.clk||'In progress')+'</b>'+woTag(g)+'<br><span class="dim">'+(LIVE.last?'live':'score when this page was built')+'</span></div>'; }
  else { status='<div class="st"><b class="kick">'+esc(kick(g))+'</b>'+(g.tv?'<br><span class="dim net" title="'+esc(g.tv)+'">'+esc(tvShort(g.tv))+'</span>':'')+'</div>'; }
  let lineCol;
  if(g.played){ const c=covered(g,'home'), ou=ouResult(g);
    lineCol='<div class="ln">'+(g.series?'<b>'+esc(g.series)+'</b><br>':'')+(g.spread!=null?'<span class="dim">Closed</span> <span class="mk">'+esc(spreadStr(g,{short:true}))+'</span> · <b>'+(c==='P'?'push':esc(tshort(c==='W'?g.home:g.away))+' covered')+'</b>':'<span class="dim">No closing line</span>')+(g.total!=null?'<br><span class="dim">O/U</span> '+g.total+' · '+(ou==='O'?'Over':ou==='U'?'Under':'push'):'')+(g.pre||g.other?'':'<br><span class="dim">Model had</span> '+esc(modelStr(g,{short:true})))+'</div>'; }
  else if(g.live){ lineCol='<div class="ln">'+(g.spread!=null?'<span class="dim">Line</span> <span class="mk">'+esc(spreadStr(g,{short:true}))+'</span>'+(g.total!=null?' · '+g.total:''):'<span class="dim">No line</span>')+(g.pre||g.other?'':'<br><span class="dim">Model had</span> '+esc(modelStr(g,{short:true})))+'</div>'; }
  else { lineCol='<div class="ln">'+(g.pre||g.other?'<span class="dim">Preseason</span>':(p.edge!=null?'<span class="dim">Edge</span> '+edgeCell(g):'<span class="dim">No line yet</span> · <span class="dim">model</span> '+esc(modelStr(g,{short:true}))))+(g.total!=null?'<br><span class="dim">O/U</span> '+g.total:'')+(tag&&!g.pre?'<br><span class="dim">'+esc(tag)+'</span>':'')+'</div>'; }
  return '<div class="gm click'+(g.live?' islive':'')+(g.played?' final':'')+(isFav(g)?' fav':'')+'" style="--ca:'+uiColor(a)+';--ch:'+uiColor(h)+'" data-href="#/game/'+g.id+'" role="link" tabindex="0"><div class="tm">'+side(a,'a')+side(h,'h')+'</div>'+status+lineCol+'<div class="arrow">›</div>'+bbRowLiveHTML(g)+gameNoteHTML(g)+'</div>'; }
const SCORE_FILTERS=[['all','All games'],['national','National TV'],['close','Close lines'],['lines','Has a line'],['east','East'],['west','West'],['cup','NBA Cup'],['b2b','Back-to-backs']];
function scoreFilter(filter){ return g=>{ if(filter==='national') return isNational(g); if(filter==='lines') return g.spread!=null; if(filter==='close') return g.spread!=null&&Math.abs(g.spread)<=4; if(filter==='east') return team(g.home).conf==='East'||team(g.away).conf==='East'; if(filter==='west') return team(g.home).conf==='West'||team(g.away).conf==='West'; if(filter==='cup') return /^cup/.test(g.kind); if(filter==='b2b') return g.b2bA||g.b2bH; return true; }; }
function renderScores(d, filter){ setNav('scores'); d = nearestDate(d); filter = SCORE_FILTERS.some(f=>f[0]===filter)?filter:'all'; const gs = G.filter(g=>g.date===d).sort((a,b)=>timeMins(a)-timeMins(b)||interest(b)-interest(a)); const played=gs.filter(g=>g.played).length; const liveN=gs.filter(g=>g.live).length; const natN=gs.filter(isNational).length; const pre=gs.length&&gs.every(g=>g.pre);
  const shown=gs.filter(scoreFilter(filter)); const avail=SCORE_FILTERS.filter(f=>f[0]==='all'||gs.some(scoreFilter(f[0])));
  let html=sbHeroHTML(d, gs)+owBandHTML();
  html+='<div class="toolbar"><div class="seg">'+avail.map(x=>'<a href="#/scores/'+d+'/'+x[0]+'" class="'+(filter===x[0]?'on':'')+'">'+x[1]+'</a>').join('')+'</div><button class="btn sm" id="dense-btn" type="button" title="Switch between compact one-line rows and full rows">'+(isDense()?'Full rows':'Compact')+'</button>'+''+(gs.some(g=>!g.played&&!g.pre)?'':'')+(played>=2?'<a class="btn sm" href="#/digest/'+d+'">Night in review</a>':'')+'<span class="mini">Lines are home-team spreads from DraftKings via ESPN; "Model" is this page\'s projection with home court and back-to-backs counted. "Edge" is where the model disagrees with the market.</span></div>';
  if(filter==='all'){ html+=homeBandHTML(d, watchStrip(gs))+(todayStr>OW_END?seasonBandHTML(d):''); if(gs.some(rootPlayable)) html+=rootBlockHTML(favAb(), d, 'compact'); else if(!SEASON_ON&&d<OPENER&&rootFirstOwn(favAb())) html+=rootBlockHTML(favAb(), rootFirstOwn(favAb()), 'compact'); }
  const ph=PLACEHOLDERS.filter(p=>p.date===d); if(ph.length) html+='<div class="note" style="margin-bottom:10px">'+ph.map(p=>esc(p.note||'Game')+(p.venue?' at '+esc(p.venue)+(p.city?', '+esc(p.city):''):'')+(p.tv?' · '+esc(tvShort(p.tv)):'')).join('; ')+'. Matchups are set when the earlier rounds finish.</div>';
  if(!gs.length) html+='<div class="note">No games on '+esc(fmtDateLong(d))+'.</div>';
  else html+='<div class="daygrp'+(d===todayStr?' today':'')+'"><h3>'+esc(fmtDateLong(d))+(d===todayStr?' <span class="pill gold" style="margin-left:4px">Today</span>':'')+' <span class="cnt">'+shown.length+' game'+(shown.length===1?'':'s')+(filter!=='all'?' · filtered':'')+'</span></h3><div class="gmlist">'+shown.map(gameRowAny).join('')+'</div></div>';
  if(!shown.length && gs.length) html+='<div class="note">No games match that filter.</div>';
  view.innerHTML=html; }
/* before opening night: a countdown and the first tip-offs */
function seasonBandHTML(d){ if(SEASON_ON||todayStr>=OPENER) return ''; const days=daysBetween(todayStr,OPENER); const openers=G.filter(g=>g.counts&&g.date===OPENER).sort(byTip); const mine=REG.filter(g=>g.home===favAb()||g.away===favAb()).sort(byTip)[0]; const preFirst=G.filter(g=>g.pre).sort(byTip)[0];
  return '<div class="openband"><div><div class="eyebrow">'+esc(SEASON_LABEL)+' season</div><div class="big">Opening night: '+esc(fmtDate(OPENER))+'</div><div class="mini" style="margin-top:6px">'+openers.map(g=>'<a href="#/game/'+g.id+'">'+esc(tshort(g.away))+' at '+esc(tshort(g.home))+'</a> '+esc(kick(g))+(g.tv?' <span class="dim">'+esc(tvShort(g.tv))+'</span>':'')).join(' · ')+'</div>'+(mine?'<div class="mini" style="margin-top:4px">'+esc(team(favAb()).disp)+' open '+(mine.home===favAb()?'at home against the ':'at ')+'<a href="#/game/'+mine.id+'">'+esc(mine.home===favAb()?team(mine.away).full:team(mine.home).full)+'</a> on '+esc(fmtDate(mine.date))+'.</div>':'')+(preFirst&&preFirst.date>=todayStr?'<div class="mini" style="margin-top:4px">Preseason tips off '+esc(fmtDate(preFirst.date))+'.</div>':'')+'</div><div class="cd">'+days+'<small>day'+(days===1?'':'s')+' to go</small></div></div>'; }

/* ---------- schedule ---------- */
function renderSchedule(mode, key){ setNav('schedule'); mode=['team','div','national','cup','pre'].includes(mode)?mode:'team'; let html='<div class="page-head"><div><div class="eyebrow">Schedule</div><h1>'+esc(SEASON_LABEL)+' schedule</h1><div class="sub">All '+REG.length+' regular-season games set so far, '+esc(fmtDate(OPENER))+' through '+esc(fmtDate(REG_END))+', plus the preseason and the postseason as it is set. The last two games for each team are scheduled once NBA Cup group play ends.</div></div></div>'; const teamsSorted=TEAMS.slice().sort((a,b)=>a.full.localeCompare(b.full));
  html+='<div class="toolbar"><div class="seg"><a href="#/schedule/team" class="'+(mode==='team'?'on':'')+'">By team</a><a href="#/schedule/div" class="'+(mode==='div'?'on':'')+'">By division</a><a href="#/schedule/national" class="'+(mode==='national'?'on':'')+'">National TV</a><a href="#/schedule/cup" class="'+(mode==='cup'?'on':'')+'">NBA Cup</a><a href="#/schedule/pre" class="'+(mode==='pre'?'on':'')+'">Preseason</a></div>';
  const byMonth=(gs)=>{ const out={}; gs.forEach(g=>{ const k=g.date.slice(0,7); (out[k]=out[k]||[]).push(g); }); return out; };
  const monthName=k=>['January','February','March','April','May','June','July','August','September','October','November','December'][+k.slice(5)-1]+' '+k.slice(0,4);
  if(mode==='team'){ key = key && T[norm(key)] ? norm(key) : favAb(); html+='<select id="sel-team">'+teamsSorted.map(t=>'<option value="'+t.ab+'" '+(t.ab===key?'selected':'')+'>'+esc(t.full)+'</option>').join('')+'</select></div>'; html+=teamSchedule(key, true); }
  else if(mode==='div'){ key = key && DIV_KEYS.includes(key) ? key : team(favAb()).div; html+='<select id="sel-div">'+DIV_KEYS.map(d=>'<option value="'+esc(d)+'" '+(d===key?'selected':'')+'>'+esc(d)+'</option>').join('')+'</select></div>'; const gs=G.filter(g=>!g.pre&&!g.other&&(team(g.away).div===key||team(g.home).div===key)&&(team(g.away).div===team(g.home).div)).sort(byTip); html+='<div class="note" style="margin-bottom:12px">Games inside the '+esc(key)+' Division: each pair meets four times, and division record is a tiebreaker.</div>'; const bm=byMonth(gs); Object.keys(bm).sort().forEach(k=>{ html+='<div class="daygrp"><h3>'+esc(monthName(k))+' <span class="cnt">'+bm[k].length+' games</span></h3><div class="gmlist">'+bm[k].map(gameRowAny).join('')+'</div></div>'; }); }
  else if(mode==='national'){ html+='</div>'; const gs=G.filter(g=>isNational(g)&&!g.pre).sort(byTip); const nets={}; gs.forEach(g=>{ const k=tvShort(g.tv); nets[k]=(nets[k]||0)+1; }); html+='<div class="note" style="margin-bottom:12px">'+gs.length+' games on national TV: '+Object.keys(nets).sort((a,b)=>nets[b]-nets[a]).map(k=>esc(k)+' '+nets[k]).join(' · ')+'. Local broadcasts show on each team\'s schedule when ESPN lists them.</div>'; const bm=byMonth(gs); Object.keys(bm).sort().forEach(k=>{ html+='<div class="daygrp"><h3>'+esc(monthName(k))+' <span class="cnt">'+bm[k].length+' games</span></h3><div class="gmlist">'+bm[k].map(gameRowAny).join('')+'</div></div>'; }); }
  else if(mode==='cup'){ html+='</div>'; const gs=G.filter(g=>/^cup/.test(g.kind)).sort(byTip); html+='<div class="note" style="margin-bottom:12px">Group play runs on Tuesdays and Fridays in November; every group game also counts in the standings. <a href="#/standings/cup">See the group tables &rsaquo;</a></div>'; const ph=PLACEHOLDERS.filter(p=>/^cup/.test(p.kind)); const bm=byMonth(gs); Object.keys(bm).sort().forEach(k=>{ html+='<div class="daygrp"><h3>'+esc(monthName(k))+' <span class="cnt">'+bm[k].length+' games</span></h3><div class="gmlist">'+bm[k].map(gameRowAny).join('')+'</div></div>'; }); if(ph.length) html+='<div class="daygrp"><h3>Knockout rounds</h3><div class="note">'+ph.map(p=>esc(fmtDate(p.date))+': '+esc(p.note)+(p.venue?' at '+esc(p.venue)+(p.city?', '+esc(p.city):''):'')+(p.tv?' ('+esc(tvShort(p.tv))+')':'')).join('<br>')+'</div></div>'; }
  else { html+='</div>'; const gs=G.filter(g=>g.pre).sort(byTip); const bm={}; gs.forEach(g=>{ (bm[g.date]=bm[g.date]||[]).push(g); }); html+='<div class="note" style="margin-bottom:12px">'+gs.length+' preseason games. They do not count in the standings or the power ratings.</div>'; Object.keys(bm).sort().forEach(d=>{ html+='<div class="daygrp"><h3>'+esc(fmtDateLong(d))+'</h3><div class="gmlist">'+bm[d].map(gameRowAny).join('')+'</div></div>'; }); }
  view.innerHTML=html; const st=$('#sel-team'); if(st) st.onchange=e=>location.hash='#/schedule/team/'+enc(e.target.value); const sd=$('#sel-div'); if(sd) sd.onchange=e=>location.hash='#/schedule/div/'+enc(e.target.value); }
function teamSchedule(ab, withHead){ const s=stats(ab); const t=team(ab); let nextDone=false; const gs=(teamGames[ab]||[]).slice().sort(byTip); const pre=G.filter(g=>g.pre&&(g.home===ab||g.away===ab)).sort(byTip); let html='';
  if(withHead) html+='<div class="sec"><h2>'+chip(ab)+'</h2><span class="muted">'+recStr(ab)+' · '+divRecStr(ab)+' in the '+esc(t.div)+' · projected '+num1(s.projW)+'-'+num1(s.projL)+' · '+gs.filter(g=>g.counts&&(g.home===ab?g.b2bH:g.b2bA)).length+' back-to-backs</span></div>';
  if(pre.length&&pre.some(g=>!g.played)) html+='<div class="note" style="margin-bottom:10px"><b>Preseason:</b> '+pre.map(g=>'<a href="#/game/'+g.id+'">'+esc(fmtDate(g.date,false))+' '+(g.home===ab?'vs ':'at ')+esc(tshort(g.home===ab?g.away:g.home))+'</a>'+(g.played?' '+(g.home===ab?g.hs+'-'+g.as:g.as+'-'+g.hs):'')+(g.neutral&&g.city?' <span class="dim">('+esc(g.city)+')</span>':'')).join(' · ')+'</div>';
  html+='<div class="tblwrap"><table class="tbl"><thead><tr><th>Date</th><th>Opponent</th><th>Result / Tip</th><th>TV</th><th>Line</th><th>ATS</th><th class="r">O/U</th><th class="r">Model</th><th class="r">Win %</th><th class="r">Opp rating</th></tr></thead><tbody>';
  let month=''; const rows=[];
  gs.forEach(g=>{ const m=g.date.slice(0,7); if(m!==month){ month=m; rows.push('<tr><td colspan="10" class="mini" style="background:var(--surface-3);font-weight:600;letter-spacing:.06em;text-transform:uppercase">'+['January','February','March','April','May','June','July','August','September','October','November','December'][+m.slice(5)-1]+'</td></tr>'); }
    const home=g.home===ab; const opp=team(home?g.away:g.home); const p=proj(g); const pw=home?p.pHome:p.pAway; let res='';
    if(g.played){ const pf=home?g.hs:g.as, pa=home?g.as:g.hs; res='<span class="pill '+(pf>pa?'win':'loss')+'">'+(pf>pa?'W':'L')+'</span> <b>'+pf+'-'+pa+'</b>'+(g.ot?' <span class="dim">'+(g.ot>1?g.ot:'')+'OT</span>':''); }
    else if(g.live) res='<span class="livedot"></span><b>'+(home?g.hs+'-'+g.as:g.as+'-'+g.hs)+'</b> <span class="dim">'+esc(g.clk||'live')+'</span>';
    else res='<span class="muted">'+esc(DOW[dowOf(g.date)])+' '+esc(kick(g))+'</span>';
    const c=covered(g, home?'home':'away'); const ou=ouResult(g); const isNext=!g.played&&!g.live&&!nextDone; if(isNext) nextDone=true; const b2b=home?g.b2bH:g.b2bA;
    const tag = IS_PLAYOFF(g) ? ' <span class="tag">'+esc(g.pin?'play-in':(PO_ROUND(g.note)||{}).round||'playoffs')+'</span>' : g.kind==='cup' ? ' <span class="tag cup">Cup</span>' : /^cup/.test(g.kind) ? ' <span class="tag cup">'+esc(gameKind(g).replace('NBA Cup ',''))+'</span>' : g.div ? ' <span class="tag">div</span>' : '';
    rows.push('<tr class="click'+(isNext?' nx':'')+'" data-href="#/game/'+g.id+'"><td class="nw">'+esc(fmtDate(g.date))+'</td><td>'+(g.neutral?'<span class="dim">vs</span> ':home?'<span class="dim">vs</span> ':'<span class="dim">at</span> ')+chip(opp.ab)+tag+(b2b&&!g.played?'<span class="b2b" title="Second night of a back-to-back">B2B</span>':'')+(g.neutral&&g.city?' <span class="dim small">'+esc(g.city)+'</span>':'')+'</td><td>'+res+'</td><td class="muted small">'+esc(tvFor(g,ab))+'</td><td>'+esc(spreadStr(g,{short:true}))+(g.total!=null?' <span class="dim">· '+g.total+'</span>':'')+'</td><td>'+(c?pillATS(c):'')+'</td><td class="r">'+(ou?(ou==='O'?'<span class="pos">Over</span>':ou==='U'?'<span class="neg">Under</span>':'Push'):'')+'</td><td class="r">'+esc(modelStr(g,{short:true}))+'</td><td class="r">'+(g.played?'':pct(pw))+'</td><td class="r">'+num1(opp.rating)+'</td></tr>'); });
  if(s.phantom) rows.push('<tr><td colspan="10" class="muted small">'+s.phantom+' more game'+(s.phantom>1?'s':'')+' to be scheduled after NBA Cup group play (counted in the projection against an average opponent).</td></tr>');
  html+=rows.join('')+'</tbody></table></div>'; return html; }

/* ---------- standings ---------- */
function standingsTable(conf){ const st=standingsNow(); const list=st.conf[conf].order; const sm=sim(); const lead=list[0];
  let html='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">'+(SEASON_ON?'Seed':'#')+'</th><th>Team</th><th class="c">W-L</th><th class="vz-h">Last 5</th><th class="r">Pct</th><th class="r">GB</th><th class="c">Home</th><th class="c">Road</th><th class="c">Div</th><th class="c">Conf</th><th class="c">L10</th><th class="c">Strk</th><th class="r">PPG</th><th class="r">Opp</th><th class="r">Diff</th><th class="c">ATS</th><th class="r">Rating</th><th class="r">Proj.</th><th class="r pct">Playoffs</th><th class="r pct">Top 6</th></tr></thead><tbody>';
  list.forEach((ab,i)=>{ const t=T[ab], s=stats(ab), o=sm.t[ab]; const cl=clinchOf(ab); const seed=i+1; const gb=SEASON_ON&&i?gamesBack(ab,conf):null; const cls=(seed<=6?' inpo':seed<=10?' inpi':'')+(seed===6?' cut6':seed===10?' cut10':'')+(SETTINGS.fav===ab?' hl':'');
    html+='<tr class="click'+cls+'" data-href="#/team/'+enc(ab)+'"><td class="rk">'+(SEASON_ON?seedPill(seed):seed)+'</td><td>'+chip(ab)+(cl?'<span class="clinch" title="'+esc(CLINCH_LBL[cl]||cl)+'">'+esc(cl)+'</span>':'')+'</td><td class="c"><b>'+s.w+'-'+s.l+'</b></td><td class="vz-c">'+JSHViz.form(formRes(ab))+'</td><td class="r">'+(s.gp?pct3(s.pct):'.000')+'</td><td class="r gb">'+(gb==null?'—':gb===0?'—':(gb%1?gb.toFixed(1):gb))+'</td><td class="c muted">'+s.hw+'-'+s.hl+'</td><td class="c muted">'+s.aw+'-'+s.al+'</td><td class="c muted">'+divRecStr(ab)+'</td><td class="c muted">'+confRecStr(ab)+'</td><td class="c muted">'+esc(s.l10)+'</td><td class="c muted">'+esc(s.streak)+'</td><td class="r">'+(s.ppg==null?'—':num1(s.ppg))+'</td><td class="r">'+(s.oppg==null?'—':num1(s.oppg))+'</td><td class="r '+(s.margin>0?'pos':s.margin<0?'neg':'')+'">'+(s.margin==null?'—':JSHViz.bar(s.margin,marginMax(),sgn(s.margin)))+'</td><td class="c muted">'+s.ats.w+'-'+s.ats.l+(s.ats.p?'-'+s.ats.p:'')+'</td><td class="r">'+num1(t.rating)+' <span class="dim">#'+t.prank+'</span></td><td class="r">'+Math.round(s.projW)+'-'+Math.round(s.projL)+'</td><td class="r pct">'+heat(o.po)+'</td><td class="r pct">'+heat(o.top6)+'</td></tr>'; });
  html+='</tbody></table></div>'; return html; }
/* 12-22 graphics: a team’s last five results as dots (JSHViz, sports-hub/polish/viz.js), and the biggest margin for the bars */
function formRes(ab){ return stats(ab).played.map(g=>{ const h=g.home===ab, pf=h?g.hs:g.as, pa=h?g.as:g.hs; return pf>pa?'W':'L'; }); }
function marginMax(){ return Math.max(1,...TEAMS.map(t=>Math.abs(stats(t.ab).margin||0))); }
function divisionTable(d){ const st=standingsNow(); const list=divTeams(d).map(t=>t.ab).sort((a,b)=>(st.divRank[a]||9)-(st.divRank[b]||9)); const sm=sim(); let html='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th class="c">W-L</th><th class="vz-h">Last 5</th><th class="r">Pct</th><th class="c">Div</th><th class="c">L10</th><th class="r">Rating</th><th class="r">Proj.</th><th class="r pct">Division</th><th class="r pct">Playoffs</th></tr></thead><tbody>'; list.forEach((ab,i)=>{ const s=stats(ab), o=sm.t[ab]; html+='<tr class="click'+(SETTINGS.fav===ab?' hl':'')+'" data-href="#/team/'+enc(ab)+'"><td class="rk">'+(i+1)+'</td><td>'+chip(ab,{seed:true})+'</td><td class="c"><b>'+s.w+'-'+s.l+'</b></td><td class="vz-c">'+JSHViz.form(formRes(ab))+'</td><td class="r">'+(s.gp?pct3(s.pct):'.000')+'</td><td class="c muted">'+divRecStr(ab)+'</td><td class="c muted">'+esc(s.l10)+'</td><td class="r">'+num1(T[ab].rating)+'</td><td class="r">'+Math.round(s.projW)+'-'+Math.round(s.projL)+'</td><td class="r pct">'+heat(o.div)+'</td><td class="r pct">'+heat(o.po)+'</td></tr>'; }); return html+'</tbody></table></div>'; }
function renderStandings(mode){ setNav('standings'); mode=['conf','East','West','div','league','cup'].includes(mode)?mode:'conf';
  const sub = mode==='cup' ? 'Six groups of five. Group winners and the best second-place team in each conference go to the knockout rounds. Group games count in the regular-season standings too.' : (SEASON_ON?'Sorted with the league\'s tiebreakers (head-to-head, division leader, division record, conference record, record against playoff-bound teams, point differential). Seeds 1-6 are in the playoffs; 7-10 go to the play-in. ':'The season starts '+fmtDate(OPENER)+'. Until then teams are listed by projected wins. ')+'"Playoffs" and "Top 6" are the share of '+SIMS.toLocaleString()+' simulated seasons in which the team gets there (the play-in counts toward playoffs only if it is won).';
  let html='<div class="page-head"><div><div class="eyebrow">Standings</div><h1>'+(mode==='cup'?'NBA Cup groups':mode==='div'?'Division standings':mode==='league'?'League standings':mode==='conf'?'Conference standings':esc(CONF_LONG[mode]))+'</h1><div class="sub">'+esc(sub)+'</div></div></div>';
  html+='<div class="toolbar"><div class="seg"><a href="#/standings/conf" class="'+(mode==='conf'?'on':'')+'">Conference</a><a href="#/standings/East" class="'+(mode==='East'?'on':'')+'">East</a><a href="#/standings/West" class="'+(mode==='West'?'on':'')+'">West</a><a href="#/standings/div" class="'+(mode==='div'?'on':'')+'">Division</a><a href="#/standings/league" class="'+(mode==='league'?'on':'')+'">League</a><a href="#/standings/cup" class="'+(mode==='cup'?'on':'')+'">NBA Cup</a></div>'+(mode!=='cup'?'<span class="mini">x = clinched playoffs · y = division · z = top seed · * = best record · pb = play-in spot · e = eliminated</span>':'')+'</div>';
  if(mode==='cup') html+=cupHTML();
  else if(mode==='div'){ CONFS.forEach(c=>{ html+='<div class="confhead"><h3>'+esc(CONF_LONG[c])+'</h3></div><div class="divgrid">'+DIVS[c].map(d=>'<div><div class="eyebrow" style="margin:0 0 6px">'+esc(d)+'</div>'+divisionTable(d)+'</div>').join('')+'</div>'; }); }
  else if(mode==='league'){ const sm=sim(); const list=TEAMS.slice().sort((a,b)=>stats(b.ab).pct-stats(a.ab).pct||stats(b.ab).projW-stats(a.ab).projW); html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th>Conf</th><th class="c">W-L</th><th class="vz-h">Last 5</th><th class="r">Pct</th><th class="r">Diff</th><th class="r">Rating</th><th class="r">Proj.</th><th class="r pct">Playoffs</th><th class="r pct">Title</th></tr></thead><tbody>'+list.map((t,i)=>{ const s=stats(t.ab), o=sm.t[t.ab]; return '<tr class="click'+(SETTINGS.fav===t.ab?' hl':'')+'" data-href="#/team/'+enc(t.ab)+'"><td class="rk">'+(i+1)+'</td><td>'+chip(t.ab,{seed:true})+'</td><td class="muted">'+esc(t.conf)+'</td><td class="c"><b>'+s.w+'-'+s.l+'</b></td><td class="vz-c">'+JSHViz.form(formRes(t.ab))+'</td><td class="r">'+(s.gp?pct3(s.pct):'.000')+'</td><td class="r '+(s.margin>0?'pos':s.margin<0?'neg':'')+'">'+(s.margin==null?'—':JSHViz.bar(s.margin,marginMax(),sgn(s.margin)))+'</td><td class="r">'+num1(t.rating)+'</td><td class="r">'+Math.round(s.projW)+'-'+Math.round(s.projL)+'</td><td class="r pct">'+heat(o.po)+'</td><td class="r pct">'+heat(o.title)+'</td></tr>'; }).join('')+'</tbody></table></div>'; }
  else { const confs = mode==='conf'?CONFS:[mode]; confs.forEach(c=>{ html+='<div class="confhead"><h3>'+esc(CONF_LONG[c])+'</h3><span class="muted">'+(SEASON_ON?'solid line: top six · dashed: play-in':'projected order')+'</span></div>'+standingsTable(c)+'<div style="margin:14px 0 22px">'+playoffSummary(c)+'</div>'; }); }
  view.innerHTML=html; }
function playoffSummary(conf){ const st=standingsNow(); const order=st.conf[conf].order; const sm=sim(); const top=order.slice(0,10);
  let html='<div class="card"><div class="hd"><h3>'+esc(conf)+' playoff picture</h3><span class="mini">'+(SEASON_ON?'if the season ended today':'projected')+' · <a href="#/playoffs/'+conf+'">full picture &rsaquo;</a></span></div><div class="bd">';
  html+=top.map((ab,i)=>'<div class="dpl"><span class="rk">'+seedPill(i+1)+'</span><span class="who"><b>'+chip(ab)+'</b> <span class="dim">'+recStr(ab)+' · '+(i<6?'playoffs':'play-in')+(clinchOf(ab)?' · '+esc(CLINCH_LBL[clinchOf(ab)]||clinchOf(ab)):'')+'</span></span><span class="small">'+heat(sm.t[ab].po)+'</span></div>').join('');
  const hunt=order.slice(10).filter(ab=>sm.t[ab].po>=0.03).slice(0,4); if(hunt.length) html+='<div class="eyebrow" style="margin-top:10px">Chasing the play-in</div>'+hunt.map(ab=>'<div class="dpl"><span class="rk">'+seedPill(order.indexOf(ab)+1)+'</span><span class="who">'+chip(ab)+' <span class="dim">'+recStr(ab)+'</span></span><span class="small">'+heat(sm.t[ab].po)+'</span></div>').join('');
  return html+'</div></div>'; }
/* NBA Cup: group tables from the games tagged as group play */
function cupTable(g){ const teams=(CUP.groups[g]||[]).map(norm).filter(ab=>T[ab]); const rec={}; teams.forEach(ab=>rec[ab]={w:0,l:0,pf:0,pa:0,left:0,h2h:{}}); G.filter(x=>x.kind==='cup'&&CUP_GROUP[x.home]===g).forEach(x=>{ const a=rec[x.away], h=rec[x.home]; if(!a||!h) return; if(!x.played){ a.left++; h.left++; return; } a.pf+=x.as; a.pa+=x.hs; h.pf+=x.hs; h.pa+=x.as; if(x.hs>x.as){ h.w++; a.l++; h.h2h[x.away]=1; a.h2h[x.home]=0; } else { a.w++; h.l++; a.h2h[x.home]=1; h.h2h[x.away]=0; } });
  const order=teams.slice().sort((x,y)=>{ const a=rec[x], b=rec[y]; if(a.w!==b.w) return b.w-a.w; if(a.l!==b.l) return a.l-b.l; if(a.h2h[y]!=null) return a.h2h[y]?-1:1; const da=a.pf-a.pa, db=b.pf-b.pa; if(da!==db) return db-da; if(a.pf!==b.pf) return b.pf-a.pf; return team(y).rating-team(x).rating; });
  return {order, rec}; }
function cupHTML(){ const groups=Object.keys(CUP.groups||{}); if(!groups.length) return '<div class="note">NBA Cup groups have not been loaded.</div>'; const played=G.some(g=>g.kind==='cup'&&g.played); let html='<div class="cupgrid">';
  const wild={East:[],West:[]};
  groups.forEach(g=>{ const {order,rec}=cupTable(g); const c=g.split(' ')[0]; if(order[1]) wild[c].push({ab:order[1], r:rec[order[1]], g}); html+='<div class="card"><div class="hd"><h3>'+esc(g)+'</h3><span class="mini">'+(played?'group play':'the draw')+'</span></div><div class="bd" style="padding:0"><table class="tbl"><thead><tr><th>Team</th><th class="c">W-L</th><th class="r">PD</th><th class="c">Left</th></tr></thead><tbody>'+order.map((ab,i)=>{ const r=rec[ab]; return '<tr class="click'+(i===0&&played?' inpo':'')+(SETTINGS.fav===ab?' hl':'')+'" data-href="#/team/'+enc(ab)+'"><td>'+chip(ab)+'</td><td class="c"><b>'+r.w+'-'+r.l+'</b></td><td class="r '+(r.pf-r.pa>0?'pos':r.pf-r.pa<0?'neg':'')+'">'+(r.pf-r.pa>0?'+':'')+(r.pf-r.pa)+'</td><td class="c muted">'+r.left+'</td></tr>'; }).join('')+'</tbody></table></div></div>'; });
  html+='</div>';
  if(played){ html+='<div class="grid g2" style="margin-top:14px">'+CONFS.map(c=>{ const w=wild[c].sort((x,y)=>(y.r.w-x.r.w)||((y.r.pf-y.r.pa)-(x.r.pf-x.r.pa))||(y.r.pf-x.r.pf)); return '<div class="card"><div class="hd"><h3>'+esc(c)+' wild card</h3><span class="mini">best second-place team advances</span></div><div class="bd">'+w.map((x,i)=>'<div class="dpl"><span class="rk">'+(i+1)+'</span><span class="who">'+chip(x.ab)+' <span class="dim">'+x.r.w+'-'+x.r.l+', '+(x.r.pf-x.r.pa>0?'+':'')+(x.r.pf-x.r.pa)+' · '+esc(x.g)+'</span></span>'+(i===0?'<span class="pill gold">in</span>':'')+'</div>').join('')+'</div></div>'; }).join('')+'</div>'; }
  const ko=G.filter(g=>g.kind==='cupko'||g.kind==='cupf').sort(byTip); const ph=PLACEHOLDERS.filter(p=>/^cup/.test(p.kind));
  html+='<div class="sec"><h2>Knockout rounds</h2><span class="muted">quarterfinals at the higher seed; semifinals and the final at a neutral site</span></div>'+(ko.length?'<div class="gmlist">'+ko.map(gameRowAny).join('')+'</div>':'')+(ph.length?'<div class="note" style="margin-top:8px">'+ph.map(p=>esc(fmtDate(p.date))+': '+esc(p.note)+(p.venue?' at '+esc(p.venue)+(p.city?', '+esc(p.city):''):'')).join('<br>')+'</div>':'');
  html+='<div class="mini" style="margin-top:10px">Group order here: record, then head-to-head, point differential, points scored. The league\'s own order also looks at last season\'s record before a draw; the final does not count in the standings.</div>';
  return html; }

/* ---------- power rankings ---------- */
function renderRankings(kind, arg){ setNav('rankings'); const kinds=[['power','Power ratings'],['analytics','Team analytics'],['odds','Title odds']]; kind=kinds.some(k=>k[0]===kind)?kind:'power'; const sm=sim();
  let html='<div class="page-head"><div><div class="eyebrow">Power rankings</div><h1>'+esc(kinds.find(k=>k[0]===kind)[1])+'</h1><div class="sub">'+(kind==='power'?'This page\'s ratings: points better than an average team on a neutral floor. The starting point is last season regressed toward the middle and nudged toward the betting lines for the opening weeks; every '+SEASON_LABEL+' result is blended in with opponent strength and home court accounted for.':kind==='analytics'?'How every team scores and defends, per 100 possessions ('+TSTAT_LABEL+'): offensive and defensive ratings (also adjusted for schedule), the last ten games, shot luck, pace, and Dean Oliver\'s four factors on both ends.':'Chance of reaching each round and winning the title, from '+SIMS.toLocaleString()+' simulations of the rest of the season, the play-in and the playoffs.')+'</div></div></div>';
  html+='<div class="toolbar"><div class="seg">'+kinds.map(k=>'<a href="#/rankings/'+k[0]+'" class="'+(kind===k[0]?'on':'')+'">'+k[1]+'</a>').join('')+'</div></div>';
  if(kind==='analytics'){ html+=leagueAnalyticsHTML(arg); view.innerHTML=html; return; }
  if(kind==='power'){ html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th>Division</th><th>Record</th><th class="r">Rating</th><th class="r">Δ 7 days</th><th class="r">SOS</th><th class="r">Margin</th><th class="r">Proj.</th><th class="r pct">Playoffs</th><th class="r pct">Title</th><th>Next</th></tr></thead><tbody>'; const rmax=Math.max(1,...POWER.map(t=>Math.abs(t.rating))); POWER.forEach(t=>{ const s=stats(t.ab); const nxt=s.upcoming[0]; const lw=SEASON_ON?weekAgoRank(t.ab):null; const dm = lw? lw-t.prank : 0; html+='<tr class="click'+(SETTINGS.fav===t.ab?' hl':'')+'" data-href="#/team/'+enc(t.ab)+'"><td class="rk num">'+t.prank+'</td><td>'+chip(t.ab)+'</td><td class="muted">'+esc(t.div)+'</td><td>'+recStr(t.ab)+'</td><td class="r">'+JSHViz.bar(t.rating,rmax,sgn(t.rating))+'</td><td class="r '+(dm>0?'pos':dm<0?'neg':'zero')+'">'+(!lw||dm===0?'—':(dm>0?'▲'+dm:'▼'+(-dm)))+'</td><td class="r muted">'+SOS_RANK[t.ab]+'</td><td class="r muted">'+(s.margin==null?'—':sgn(s.margin))+'</td><td class="r">'+Math.round(s.projW)+'-'+Math.round(s.projL)+'</td><td class="r pct">'+heat(sm.t[t.ab].po)+'</td><td class="r pct">'+heat(sm.t[t.ab].title)+'</td><td class="muted small">'+(nxt?(nxt.g.home===t.ab?'vs ':'at ')+esc(tshort(nxt.g.home===t.ab?nxt.g.away:nxt.g.home))+' · '+esc(fmtDate(nxt.g.date,false)):(s.upcoming.length?'':'season over'))+'</td></tr>'; }); html+='</tbody></table></div><div class="mini" style="margin-top:8px">Δ 7 days compares with the ratings a week ago. Before any games, the rating is the preseason starting point: '+esc(SEASON_ON?'':'hover a team page for how it was built.')+'</div>'; }
  else { const rows=TEAMS.slice().sort((a,b)=>sm.t[b.ab].title-sm.t[a.ab].title||sm.t[b.ab].cf-sm.t[a.ab].cf||sm.t[b.ab].po-sm.t[a.ab].po); html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th>Record</th><th class="r">Rating</th><th class="r pct">Playoffs</th><th class="r pct">Top 6</th><th class="r pct">Division</th><th class="r pct">2nd round</th><th class="r pct">Conf. finals</th><th class="r pct">Finals</th><th class="r pct">Title</th><th class="r">Exp. wins</th></tr></thead><tbody>'; rows.forEach((t,i)=>{ const o=sm.t[t.ab]; const ew=o.wins.reduce((s,p,k)=>s+p*k,0); html+='<tr class="click'+(SETTINGS.fav===t.ab?' hl':'')+'" data-href="#/team/'+enc(t.ab)+'"><td class="rk num">'+(i+1)+'</td><td>'+chip(t.ab)+'</td><td>'+recStr(t.ab)+'</td><td class="r">'+sgn(t.rating)+'</td><td class="r pct">'+heat(o.po)+'</td><td class="r pct">'+heat(o.top6)+'</td><td class="r pct">'+heat(o.div)+'</td><td class="r pct">'+heat(o.r1)+'</td><td class="r pct">'+heat(o.r2)+'</td><td class="r pct">'+heat(o.cf)+'</td><td class="r pct">'+heat(o.title)+'</td><td class="r">'+num1(ew)+'</td></tr>'; }); html+='</tbody></table></div><div class="mini" style="margin-top:8px">Simulated with this page\'s ratings: every remaining game drawn from the model, seeds settled with the league\'s tiebreakers, the play-in played, then best-of-seven series with home court (games 1, 2, 5 and 7) going to the higher seed.</div>'; }
  view.innerHTML=html; }

/* ---------- league leaders ---------- */
const LEADER_CATS=[['pts','Points','PPG'],['reb','Rebounds','RPG'],['ast','Assists','APG'],['stl','Steals','SPG'],['blk','Blocks','BPG'],['tpm','3-pointers made','3PM'],['fgp','Field goal %','FG%'],['tpp','3-point %','3P%'],['ftp','Free throw %','FT%'],['min','Minutes','MPG'],['dd','Double-doubles','DD'],['td','Triple-doubles','TD']];
function leaderPool(){ const src = HAS_CUR_PS ? PS_CUR : PS_PREV; return Object.entries(src).map(([id,o])=>Object.assign({id},o)); }
function qualified(list, cat){ const maxGp=Math.max(1,...list.map(p=>p.gp||0)); const need=Math.max(1,Math.floor(maxGp*0.7)); return list.filter(p=>{ if((p.gp||0)<need) return false; if(cat==='fgp') return p.pts>=10; if(cat==='tpp') return p.tpa>=3; if(cat==='ftp') return p.pts>=12; return true; }); }
function renderLeaders(cat, tm){ setNav('leaders'); const pool=leaderPool(); const lbl=HAS_CUR_PS?SEASON_LABEL:PREV_LABEL; const fav=favAb();
  let html='<div class="page-head"><div><div class="eyebrow">Leaders</div><h1>'+esc(lbl)+' league leaders</h1><div class="sub">Per-game averages from ESPN'+(HAS_CUR_PS?'':'. The '+esc(SEASON_LABEL)+' season has not started, so these are last season\'s final numbers; players are shown with the team they finished last season on')+'. Averages require 70% of games played; shooting percentages need real volume.</div></div></div>';
  if(!pool.length){ view.innerHTML=html+'<div class="note">No player stats loaded.</div>'; return; }
  if(!cat||cat==='all'){ html+='<div class="ldrgrid">'+LEADER_CATS.map(([k,name,abbr])=>{ const list=qualified(pool,k).filter(p=>p[k]!=null&&p[k]!=='').sort((a,b)=>b[k]-a[k]).slice(0,10); return '<div class="card ldrcard"><div class="hd"><h3><a href="#/leaders/'+k+'" style="color:inherit">'+esc(name)+'</a></h3><span class="mini">'+esc(abbr)+'</span></div><div class="bd">'+list.map((p,i)=>'<div class="row'+(p.team===fav?' me':'')+'"><span class="rk">'+(i+1)+'</span><span class="who">'+(T[p.team]?chipLogo(p.team):'')+playerLink(p.team,p.n)+'<span class="mini">'+esc(p.team)+'</span></span><span class="v">'+fmtStat(k,p[k])+'</span></div>').join('')+'</div></div>'; }).join('')+'</div>'+advancedLeadersHTML(); }
  html+='<div class="sec"><h2>Every player</h2><span class="muted">sortable by any column · pick a team to narrow it</span></div>';
  const sortK=LEADER_CATS.some(c=>c[0]===cat)?cat:'pts'; const tSel=tm&&T[norm(tm)]?norm(tm):''; let list=(tSel?pool.filter(p=>p.team===tSel):qualified(pool,sortK==='fgp'||sortK==='tpp'||sortK==='ftp'?sortK:'pts').concat(pool.filter(p=>p.gp&&p.gp<Math.floor(Math.max(...pool.map(x=>x.gp||0))*0.7)&&p.pts>=12))).filter((p,i,a)=>a.indexOf(p)===i); list=list.sort((a,b)=>(b[sortK]||0)-(a[sortK]||0)).slice(0,tSel?40:150);
  html+='<div class="toolbar"><select id="ldr-team"><option value="">All teams (qualified)</option>'+TEAMS.slice().sort((a,b)=>a.full.localeCompare(b.full)).map(t=>'<option value="'+t.ab+'"'+(t.ab===tSel?' selected':'')+'>'+esc(t.full)+'</option>').join('')+'</select><span class="mini">'+list.length+' players</span></div>';
  const cols=[['gp','GP'],['min','MIN'],['pts','PTS'],['reb','REB'],['ast','AST'],['stl','STL'],['blk','BLK'],['to','TO'],['fgp','FG%'],['tpm','3PM'],['tpp','3P%'],['ftp','FT%'],['dd','DD'],['td','TD']];
  html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Player</th><th>Team</th>'+cols.map(c=>'<th class="r'+(LEADER_CATS.some(x=>x[0]===c[0])?' sort':'')+(c[0]===sortK?' sorted':'')+'"'+(LEADER_CATS.some(x=>x[0]===c[0])?' data-sort="'+c[0]+'"':'')+'>'+c[1]+'</th>').join('')+'</tr></thead><tbody>'+list.map((p,i)=>'<tr'+(p.team===fav?' class="hl"':'')+'><td class="rk">'+(i+1)+'</td><td><b>'+playerLink(p.team,p.n)+'</b> <span class="dim">'+esc(p.pos||'')+'</span></td><td>'+(T[p.team]?chip(p.team,{short:true}):esc(p.team||''))+'</td>'+cols.map(c=>'<td class="r'+(c[0]===sortK?' ':'')+'">'+(c[0]===sortK?'<b>':'')+fmtStat(c[0],p[c[0]])+(c[0]===sortK?'</b>':'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  view.innerHTML=html; const sel=$('#ldr-team'); if(sel) sel.onchange=()=>{ location.hash='#/leaders/'+sortK+'/'+(sel.value||''); }; document.querySelectorAll('th[data-sort]').forEach(th=>th.onclick=()=>{ location.hash='#/leaders/'+th.dataset.sort+(tSel?'/'+tSel:''); }); }
function fmtStat(k,v){ if(v==null||v==='') return '—'; if(k==='fgp'||k==='tpp'||k==='ftp') return num1(v); if(k==='gp'||k==='dd'||k==='td') return String(v); return num1(v); }
function chipLogo(ab){ const lg=logoOf(team(ab)); return lg?'<img class="sw-logo" src="'+lg.icon+'" alt="" loading="lazy" style="margin-right:6px">':''; }

/* ---------- playoff picture ---------- */
/* chance the higher seed wins a best-of-seven with home court in games 1, 2, 5 and 7 */
function seriesProb(hi, lo){ const h=team(hi), l=team(lo); const pH=cdf((h.rating-l.rating+HCA)/SD), pA=cdf((h.rating-l.rating-HCA)/SD); const home=[1,1,0,0,1,0,1]; const memo={}; const P=(a,b)=>{ if(a===4) return 1; if(b===4) return 0; const k=a+'-'+b; if(memo[k]!=null) return memo[k]; const p=home[a+b]?pH:pA; return memo[k]=p*P(a+1,b)+(1-p)*P(a,b+1); }; return P(0,0); }
function gameProb(hi, lo, homeAb){ const d=team(hi).rating-team(lo).rating+(homeAb===hi?HCA:homeAb===lo?-HCA:0); return cdf(d/SD); }
function bracketHTML(conf){ const st=standingsNow(); const s=st.conf[conf].order; if(s.length<10) return ''; const sm=sim();
  const tm=(ab,seed,p,label)=>'<div class="tm'+(p>=0.5?' w':'')+'"><span class="sd">'+seed+'</span>'+(logoOf(team(ab))?'<img class="sw sw-logo" src="'+logoOf(team(ab)).icon+'" alt="">':'')+'<a href="#/team/'+enc(ab)+'">'+esc(tshort(ab))+'</a><span class="pw">'+(label||pct(p))+'</span></div>';
  const g78=gameProb(s[6],s[7],s[6]), g910=gameProb(s[8],s[9],s[8]);
  const mtS=(a,b)=>{ const p=seriesProb(a,b); return '<div class="mt">'+tm(b,s.indexOf(b)+1,1-p)+tm(a,s.indexOf(a)+1,p)+'</div>'; };
  let html='<div class="bracket"><div class="rnd"><h4>Play-in</h4><div class="mt">'+tm(s[7],8,1-g78)+tm(s[6],7,g78)+'<div class="mini">winner is the 7 seed</div></div><div class="mt">'+tm(s[9],10,1-g910)+tm(s[8],9,g910)+'<div class="mini">loser is out</div></div><div class="mt bye"><div class="mini">loser of 7-8 hosts the winner of 9-10 for the 8 seed</div></div></div>';
  html+='<div class="rnd"><h4>First round</h4>'+mtS(s[0],s[7])+mtS(s[3],s[4])+mtS(s[2],s[5])+mtS(s[1],s[6])+'<div class="mini">7 and 8 are placeholders until the play-in; best of seven</div></div>';
  html+='<div class="rnd"><h4>Conference semis</h4><div class="mt bye"><div class="mini">1/8 winner vs 4/5 winner</div></div><div class="mt bye"><div class="mini">2/7 winner vs 3/6 winner</div></div></div>';
  html+='<div class="rnd"><h4>Most likely champion</h4>'+confTeams(conf).map(t=>({t,p:sm.t[t.ab].cf})).sort((a,b)=>b.p-a.p).slice(0,4).map(x=>'<div class="mt"><div class="tm"><span class="sd">'+(st.seedOf[x.t.ab]||'–')+'</span>'+(logoOf(x.t)?'<img class="sw sw-logo" src="'+logoOf(x.t).icon+'" alt="">':'')+'<a href="#/team/'+enc(x.t.ab)+'">'+esc(x.t.disp)+'</a><span class="pw">'+pct1(x.p)+'</span></div></div>').join('')+'</div></div>';
  return html; }
function renderPlayoffs(conf){ setNav('playoffs'); const st=standingsNow(); const sm=sim(); const fav=T[favAb()]; conf=CONFS.includes(conf)?conf:(fav?fav.conf:'West'); const post=G.filter(g=>IS_PLAYOFF(g)).sort(byTip);
  let html='<div class="page-head"><div><div class="eyebrow">Playoff picture</div><h1>'+(REG_DONE?'The bracket':'The race for 20 spots')+'</h1><div class="sub">Per conference, seeds 1 to 6 go straight to the playoffs and 7 to 10 play in: 7 hosts 8 for the 7 seed, 9 hosts 10, and the loser of the first game hosts the winner of the second for the 8 seed. '+(REG_DONE?'Seeds are final.':'Odds come from playing out the rest of the schedule '+SIMS.toLocaleString()+' times with this page\'s ratings and the league\'s tiebreakers.')+'</div></div><div class="seg"><a href="#/playoffs/East" class="'+(conf==='East'?'on':'')+'">East</a><a href="#/playoffs/West" class="'+(conf==='West'?'on':'')+'">West</a></div></div>';
  const top=TEAMS.slice().sort((a,b)=>sm.t[b.ab].title-sm.t[a.ab].title)[0]; const lock=TEAMS.filter(t=>sm.t[t.ab].po>=0.99).length; const bubble=TEAMS.filter(t=>sm.t[t.ab].po>=0.3&&sm.t[t.ab].po<=0.7).length;
  html+='<div class="grid g4" style="margin-bottom:14px">'+tile('Title favorite', top.disp, pct1(sm.t[top.ab].title)+' to win it all')+tile('Locks', String(lock), '99%+ to make the playoffs')+tile('On the bubble', String(bubble), 'between 30% and 70%')+(fav?tile(fav.disp, pct1(sm.t[fav.ab].po), 'playoff odds · '+pct1(sm.t[fav.ab].pin)+' play-in · '+pct1(sm.t[fav.ab].lot)+' lottery'):tile('Games left', String(REG.filter(g=>!g.played).length), 'in the regular season'))+'</div>';
  if(post.length){ const byR={}; post.forEach(g=>{ const k=g.pin?'Play-in':((PO_ROUND(g.note)||{}).round||'Playoffs'); (byR[k]=byR[k]||[]).push(g); }); html+='<div class="sec"><h2>Postseason games</h2><span class="muted">as scheduled</span></div>'; Object.keys(byR).forEach(k=>{ html+='<div class="daygrp"><h3>'+esc(k)+'</h3><div class="gmlist">'+byR[k].map(gameRowAny).join('')+'</div></div>'; }); }
  const order=st.conf[conf].order;
  html+='<div class="sec"><h2>'+esc(CONF_LONG[conf])+'</h2><span class="muted">'+(REG_DONE?'final seeding':SEASON_ON?'if the season ended today':'projected order')+'</span></div>';
  html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">Seed</th><th>Team</th><th>Record</th><th class="c">Div</th><th class="c">Conf</th><th class="r">Rating</th><th class="r pct">Playoffs</th><th class="r pct">Top 6</th><th class="r pct">Play-in</th><th class="r pct">Division</th><th class="r pct">2nd round</th><th class="r pct">Conf. finals</th><th class="r pct">Finals</th><th class="r pct">Title</th><th class="r">Proj.</th><th>Next</th></tr></thead><tbody>';
  order.forEach((ab,i)=>{ const t=T[ab], s=stats(ab), o=sm.t[ab]; const cl=clinchOf(ab); const nxt=s.upcoming[0]; const seed=i+1; html+='<tr class="click'+(seed<=6?' inpo':seed<=10?' inpi':'')+(seed===6?' cut6':seed===10?' cut10':'')+(SETTINGS.fav===ab?' hl':'')+'" data-href="#/team/'+enc(ab)+'"><td class="rk">'+seedPill(seed)+'</td><td>'+chip(ab)+(cl?'<span class="clinch" title="'+esc(CLINCH_LBL[cl]||cl)+'">'+esc(cl)+'</span>':'')+'</td><td>'+recStr(ab)+'</td><td class="c muted">'+divRecStr(ab)+'</td><td class="c muted">'+confRecStr(ab)+'</td><td class="r">'+sgn(t.rating)+'</td><td class="r pct">'+heat(o.po)+'</td><td class="r pct">'+heat(o.top6)+'</td><td class="r pct">'+heat(o.pin)+'</td><td class="r pct">'+heat(o.div)+'</td><td class="r pct">'+heat(o.r1)+'</td><td class="r pct">'+heat(o.r2)+'</td><td class="r pct">'+heat(o.cf)+'</td><td class="r pct">'+heat(o.title)+'</td><td class="r">'+Math.round(s.projW)+'-'+Math.round(s.projL)+'</td><td class="muted small">'+(nxt?(nxt.g.home===ab?'vs ':'at ')+esc(tshort(nxt.g.home===ab?nxt.g.away:nxt.g.home)):'—')+'</td></tr>'; });
  html+='</tbody></table></div>';
  if(!post.some(g=>g.po)){ html+='<div class="sec"><h2>Projected bracket</h2><span class="muted">today\'s order, with the model\'s chance in each game or series</span></div>'+bracketHTML(conf); }
  html+='<div class="sec"><h2>Seed odds</h2><span class="muted">chance of finishing in each spot</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th>Team</th>'+[1,2,3,4,5,6,7,8,9,10].map(n=>'<th class="r">'+n+'</th>').join('')+'<th class="r">11-15</th></tr></thead><tbody>'+confTeams(conf).sort((a,b)=>stats(b.ab).projW-stats(a.ab).projW).map(t=>{ const o=sm.t[t.ab]; const out=o.seeds.slice(11).reduce((x,y)=>x+y,0); return '<tr class="click'+(SETTINGS.fav===t.ab?' hl':'')+'" data-href="#/team/'+enc(t.ab)+'"><td>'+chip(t.ab)+'</td>'+[1,2,3,4,5,6,7,8,9,10].map(n=>'<td class="r">'+(o.seeds[n]>=0.005?heat(o.seeds[n]):'<span class="dim">—</span>')+'</td>').join('')+'<td class="r">'+heat(out)+'</td></tr>'; }).join('')+'</tbody></table></div>';
  html+='<div class="mini" style="margin-top:12px">Tiebreakers follow the league\'s order: head-to-head, division leader, division record (same division only), conference record, record against playoff-bound teams in each conference, then point differential. Multi-team ties start with the division-leader step. Home court in every round goes to the better record.</div>';
  view.innerHTML=html; }

/* ---------- draft: the lottery, lotteryOrderNow() and renderDraft() moved to p2draft.js (3-2-1 lottery, 2026-10-18) ---------- */
function rookieLine(ab, p){ const r=findRostered(p.n); const cur=r?psById(r.id):null; const where=r?(r.team===ab?'on the roster':'now with the '+team(r.team).disp):'not on an NBA roster'; return '<div class="dpl"><span class="rk">'+(p.r===1?'<b>No. '+p.ov+'</b>':'Rd 2 · '+p.ov)+'</span><span class="who"><b>'+(r?playerLink(r.team,r.n):esc(p.n||'pick '+p.ov))+'</b> <span class="dim">'+esc(p.pos)+(p.col?' · '+esc(p.col):'')+'</span><div class="mini">'+esc(where)+(cur?' · '+esc(psLine(cur,true)):'')+(p.traded&&p.note?' · <span class="dim">'+esc(p.note)+'</span>':'')+'</div></span>'+(p.ov<=5?'<span class="pill gold">Top 5</span>':p.r===1&&p.ov<=14?'<span class="pill acc">Lottery</span>':'')+'</div>'; }
function findRostered(name){ const k=dkey(name); for(const ab of Object.keys(ROST)){ const p=ROST[ab].find(x=>dkey(x.n)===k); if(p) return p; } return null; }

/* ---------- teams ---------- */
function renderTeams(){ setNav('teams'); const sm=sim(); let html='<div class="page-head"><div><div class="eyebrow">Teams</div><h1>30 teams, 6 divisions</h1><div class="sub">Listed in power-rating order within each division. Every team page has the schedule, results against the line, projections, playoff and lottery odds, team and player stats, injuries, the depth chart and the roster.</div></div></div>'; const cid=k=>'c-'+k.replace(/[^A-Za-z0-9]+/g,'-'); html+='<div class="toolbar" style="position:sticky;top:96px;z-index:5;background:var(--bg);padding:6px 0"><div class="wk">'+DIV_KEYS.map(k=>'<button class="jump" data-target="'+cid(k)+'">'+esc(k)+'</button>').join('')+'</div></div>';
  CONFS.forEach(c=>{ html+='<div class="confhead"><h3>'+esc(CONF_LONG[c])+'</h3></div>'; DIVS[c].forEach(d=>{ const ts=divTeams(d).sort((a,b)=>b.rating-a.rating); html+='<div class="confhead" id="'+cid(d)+'" style="margin-top:10px"><h3 style="font-size:19px">'+esc(d)+'</h3></div><div class="teamgrid">'+ts.map(t=>'<a href="#/team/'+enc(t.ab)+'"><span class="trk">'+t.prank+'</span>'+(logoOf(t)?'<img class="sw sw-logo" src="'+logoOf(t).icon+'" alt="" loading="lazy">':'<span class="sw" style="background:'+uiColor(t)+'"></span>')+'<span><div class="n">'+esc(t.full)+'</div><div class="m">'+(SEASON_ON?recStr(t.ab):(t.rec26?PREV_LABEL.slice(2)+': '+t.rec26:''))+' · rating '+sgn(t.rating)+' · playoffs '+pct1(sm.t[t.ab].po)+'</div></span></a>').join('')+'</div>'; }); });
  view.innerHTML=html; }

/* ---------- team page ---------- */
function injuriesHTML(ab, opts={}){ const list=(INJ[ab]||[]).slice().sort((a,b)=>(INJ_ORDER[a.status]??9)-(INJ_ORDER[b.status]??9)||a.n.localeCompare(b.n)); if(!list.length) return opts.card?'<div class="note">No one listed on the '+esc(tshort(ab))+' injury report.</div>':''; const rows=list.slice(0,opts.max||list.length).map(x=>'<div class="dpl"><span class="rk"><span class="pill injpill '+(badStatus(x.status)?'loss':/questionable|day/i.test(x.status)?'gold':'line')+'">'+esc(x.status)+'</span></span><span class="who"><b>'+playerLink(ab,x.n)+'</b> <span class="dim">'+esc(x.pos)+(x.type?' · '+esc(x.type):'')+(x.detail?' ('+esc(x.detail)+')':'')+'</span>'+(x.note?'<div class="mini">'+esc(x.note)+'</div>':'')+(x.ret?'<div class="mini dim">expected back '+esc(fmtDate(x.ret,false))+'</div>':'')+'</span></div>').join(''); return opts.card?'<div class="card"><div class="bd" style="padding-top:8px">'+rows+(list.length>(opts.max||99)?'<div class="mini" style="margin-top:6px">'+(list.length-opts.max)+' more listed</div>':'')+'</div></div>':rows; }
function playerLine(pl, opts={}){ const inj=injOf(pl.team, pl.n); const pk=draftPick(pl.n); const cur=psById(pl.id), prev=psPrevById(pl.id); const meta=[pl.age?'age '+pl.age:'', pl.ht, pl.wt?pl.wt+' lb':'', pl.exp===0?'':(pl.exp!=null?pl.exp+' yr'+(pl.exp===1?'':'s'):''), pl.col].filter(Boolean).map(esc).join(' · '); const line=cur?psLine(cur,true):prev?PREV_LABEL.slice(2)+': '+psLine(prev,true)+(prev.team&&prev.team!==pl.team?' ('+prev.team+')':''):''; return '<div class="pl '+(opts.bk?'bk':'')+'"><div class="n">'+(opts.label?'<span class="no">'+esc(opts.label)+'</span>':'')+(pl.no?'<span class="no">#'+esc(pl.no)+'</span>':'')+'<span class="nm">'+playerLink(pl.team,pl.n)+'</span>'+(pl.exp===0?'<span class="rookie">Rookie'+(pk?' · No. '+pk.ov:'')+'</span>':'')+(inj?'<span class="pill injpill '+(badStatus(inj.status)?'loss':'gold')+'" style="margin-left:6px">'+esc(inj.status)+'</span>':'')+'</div><div class="m">'+meta+'</div>'+(line?'<div class="s"><span class="k">'+(cur?SEASON_LABEL:'')+'</span>'+esc(line)+'</div>':'')+'</div>'; }
function depthChartHTML(ab){ const d=depthOf(ab); if(!d) return '<div class="note">Depth chart not available for '+esc(tshort(ab))+'.</div>'; let html='<div class="dc">'; d.forEach(p=>{ html+='<div class="dcp"><div class="p"><span class="pos" title="'+esc(POS_LONG[p.pos]||p.pos)+'">'+esc(POS_LONG[p.pos]||p.pos)+'</span><span class="lvl">starter · bench</span></div>'; p.players.slice(0,3).forEach((pl,i)=>{ html+=playerLine(pl,{bk:i>0}); }); html+='</div>'; }); return html+'</div><div class="mini" style="margin-top:8px">Order from ESPN\'s depth chart; averages are this season\'s once it starts, last season\'s until then (with the team he played for if it was somewhere else).</div>'; }
function rosterHTML(ab){ const list=(ROST[ab]||[]).slice().sort((a,b)=>{ const pa=psById(a.id)||psPrevById(a.id), pb=psById(b.id)||psPrevById(b.id); return ((pb&&pb.min)||0)-((pa&&pa.min)||0)||a.n.localeCompare(b.n); }); if(!list.length) return '<div class="note">Roster not available.</div>'; const lbl=HAS_CUR_PS?SEASON_LABEL:PREV_LABEL;
  return '<div class="tblwrap"><table class="tbl"><thead><tr><th>#</th><th>Player</th><th>Pos</th><th class="r">Age</th><th>Ht</th><th class="r">Wt</th><th class="r">Exp</th><th>College</th><th class="r">GP</th><th class="r">MIN</th><th class="r">PTS</th><th class="r">REB</th><th class="r">AST</th><th class="r">FG%</th><th class="r">3P%</th><th>Status</th></tr></thead><tbody>'+list.map(p=>{ const inj=injOf(ab,p.n); const pk=draftPick(p.n); const s=psById(p.id)||(HAS_CUR_PS?null:psPrevById(p.id)); const elsewhere=s&&!HAS_CUR_PS&&s.team&&s.team!==ab; return '<tr><td class="muted">'+esc(p.no||'')+'</td><td><b>'+playerLink(ab,p.n)+'</b>'+(p.exp===0?'<span class="rookie">Rookie'+(pk?' · No. '+pk.ov:'')+'</span>':'')+(elsewhere?' <span class="dim small">'+esc(s.team)+' in '+esc(lbl.slice(2))+'</span>':'')+'</td><td>'+esc(p.pos)+'</td><td class="r">'+(p.age||'')+'</td><td class="small nw">'+esc(p.ht||'')+'</td><td class="r">'+(p.wt||'')+'</td><td class="r">'+(p.exp==null?'':p.exp===0?'R':p.exp)+'</td><td class="small">'+esc(p.col||'')+'</td><td class="r">'+(s?s.gp:'')+'</td><td class="r">'+(s?num1(s.min):'')+'</td><td class="r">'+(s?'<b>'+num1(s.pts)+'</b>':'')+'</td><td class="r">'+(s?num1(s.reb):'')+'</td><td class="r">'+(s?num1(s.ast):'')+'</td><td class="r">'+(s?num1(s.fgp):'')+'</td><td class="r">'+(s&&s.tpa?num1(s.tpp):'')+'</td><td class="small">'+(inj?'<span class="pill injpill '+(badStatus(inj.status)?'loss':'gold')+'">'+esc(inj.status)+'</span>':'')+'</td></tr>'; }).join('')+'</tbody></table></div><div class="mini" style="margin-top:8px">Averages: '+esc(lbl)+(HAS_CUR_PS?'':' (the new season has not started)')+'. Sorted by minutes.</div>'; }
function priorNote(t){ const bits=[]; if(t.rPrev!=null) bits.push('last season ('+(t.rec26||'—')+', rated '+sgn(t.rPrev)+') regressed toward the middle ('+sgn(t.base)+')'); if(MKT[t.ab]&&MKT[t.ab].n) bits.push('the betting lines on '+MKT[t.ab].n+' opening-weeks game'+(MKT[t.ab].n>1?'s':'')); return 'Preseason rating '+sgn(t.prior)+', built from '+bits.join(' and ')+'.'; }
/* "Mark it down" (2026-10-18): Jamo's Sept. 7 call, tracked against this page's simulated seasons */
function markItDownHTML(ab, o){ if(ab!=='UTAH'||!o) return ''; const W=o.wins||[]; const ew=W.reduce((a,p,k)=>a+p*k,0), p44=W.reduce((a,p,k)=>a+(k>=44?p:0),0);
  const st=o.po>=0.5?'on track':o.po>=0.3?'in the hunt':'needs a run'; const first=G.filter(g=>!g.pre&&(g.home===ab||g.away===ab)).sort(byTip)[0];
  return '<div class="card mk-card" style="margin-top:14px"><div class="hd"><h3>Mark it down</h3><span class="mini">Jamo, Sept. 7</span></div><div class="bd">'
    +'<div class="mk-q">“The Jazz make the 2026-27 playoffs. Mark it down.”</div><div class="mini">It counts with a top-6 seed or a play-in win. The play-in alone doesn’t count.</div>'
    /* 12-08 tighten: one status line instead of four tiles (record and projected wins sit in the key numbers right above) */
    +'<div class="mk-st"><b class="'+(o.po>=0.5?'gold':'')+'">'+pct1(o.po)+'</b><span>to make it · <b>'+esc(st)+'</b> · top six '+pct1(o.top6)+' · 44+ wins '+pct1(p44)+(SEASON_ON?'':(first?' · opener '+esc(fmtDate(first.date,false)):''))+'</span></div>'
    +'<div class="mini" style="margin-top:8px">The season preview picked 38-44 and a play-in trip. From '+SIMS.toLocaleString()+' simulated seasons, updated with every game.</div></div></div>'; }
/* 12-10 team header clean-up (Jamo: “Apply the same header clean-up to the Jazz page”): this season’s record first, and the next game */
function thRec(ab){ if(!SEASON_ON) return ''; const s=stats(ab), t=T[ab]; if(!(s.w+s.l)) return ''; return '<span class="th-rec"><b>'+s.w+'-'+s.l+'</b> · '+s.cw+'-'+s.cl+' in the '+esc(t.conf)+'</span>'; }
function thNext(ab){ const u=stats(ab).upcoming[0]; if(!u) return ''; const g=u.g, home=g.home===ab, opp=home?g.away:g.home;
  const when=g.live?'':(g.date===todayStr?'Today':fmtDate(g.date))+' · '+tzTime(g.time)+(g.tv?' · '+tvShort(g.tv):'');
  const odds=(!g.live&&u.pw!=null&&isFinite(u.pw))?' · '+Math.round(u.pw*100)+'% to win':'';
  return '<a class="th-next" href="'+(ab==='UTAH'?'#/gamenight':'#/game/'+enc(g.id))+'"><span class="k">'+(g.live?'Live now':'Next up')+'</span><span>'+(home?'vs ':'at ')+esc(tshort(opp))+'</span>'+(when||odds?'<span class="th-w">'+esc(when)+odds+'</span>':'')+'</a>'; }
function renderTeam(ab){ setNav('teams'); ab=norm(ab||''); const t=T[ab]; if(!t){ view.innerHTML='<div class="note">No team called "'+esc(ab)+'". <a href="#/teams">See all teams.</a></div>'; return; } const s=stats(ab); const sm=sim(); const o=sm.t[ab]; const st=standingsNow(); const seed=st.seedOf[ab]; const dr=st.divRank[ab]; const cl=clinchOf(ab);
  let html=backBar('#/teams', '<a href="#/teams">Teams</a><span class="dim"> &rsaquo; </span><a href="#/standings/'+t.conf+'">'+esc(t.conf)+' · '+esc(t.div)+'</a>')+'<div class="thead hero th-team" style="--team:'+uiColor(t)+'"><div class="bar" style="background:'+uiColor(t)+'"></div>'+(logoOf(t)?'<img class="thead-wm" src="'+logoOf(t).wm+'" alt="">':'')+mono(t)+'<div class="ttl"><div class="eyebrow">'+esc(t.conf)+'<span class="th-cf">ern Conference</span> · '+esc(t.div)+(cl?' · '+esc(CLINCH_LBL[cl]||cl):'')+(CUP_GROUP[ab]?'<span class="th-cup"> · NBA Cup '+esc(CUP_GROUP[ab])+'</span>':'')+'</div><h1>'+esc(t.full)+'</h1><div class="meta">'+thRec(ab)+'<span>'+esc(t.coach||'Head coach TBA')+(t.coach?', head coach':'')+'</span><span>'+esc(t.arena||'')+(t.city?' · <span class="nw">'+esc(t.city)+'</span>':'')+'</span><span'+(SEASON_ON?' class="th-prev"':'')+'>'+esc(PREV_LABEL)+': '+esc(t.rec26||'—')+(t.seed26?', '+ordinal(t.seed26)+' in the '+esc(t.conf):'')+'</span></div>'+thNext(ab)+'</div><div class="ranks"><div class="rb"><div class="v">'+t.prank+'</div><div class="k">Power</div>'+JSHViz.meter(t.prank,30,'Power rating')+'</div><div class="rb"><div class="v">'+(seed&&SEASON_ON?seed:(dr?ordinal(dr):'—'))+'</div><div class="k">'+(seed&&SEASON_ON?'Seed':'In div')+'</div></div><div class="rb"><div class="v">'+pct1(o.po)+'</div><div class="k">Playoffs</div></div>'+'</div></div>';
  html+='<div class="subnav">'+[['s-over','Overview'],['s-sched','Schedule'],['s-analytics','Projections'],['s-odds','Odds'],['s-stats','Analytics'],['s-players','Player analytics'],['s-money','Salary'],['s-inj','Injuries'],['s-depth','Depth chart'],['s-roster','Roster'],['s-draft','Draft']].map(x=>'<a href="#/team/'+enc(ab)+'#'+x[0]+'" data-sec="'+x[0]+'">'+x[1]+'</a>').join('')+'<a href="#/root/'+enc(ab)+'">Rooting guide</a><a href="#/compare/'+enc(ab)+'">Compare</a></div>';
  html+='<div id="s-over" class="grid g6" style="margin-top:8px">'+JSHViz.tileAdd(tile('Record',recStr(ab), SEASON_ON?divRecStr(ab)+' division · '+confRecStr(ab)+' conference':'season starts '+fmtDate(OPENER,false)), s.played.length?JSHViz.form(formRes(ab)):'')+tile('Against the spread',(s.ats.w+s.ats.l+s.ats.p)?s.ats.w+'-'+s.ats.l+(s.ats.p?'-'+s.ats.p:''):'—', (s.ats.w+s.ats.l)?'covering '+pct(s.ats.w/(s.ats.w+s.ats.l)):'no closing lines yet')+tile('Over / under',(s.ou.o+s.ou.u+s.ou.p)?s.ou.o+'-'+s.ou.u+(s.ou.p?'-'+s.ou.p:''):'—', (s.ou.o+s.ou.u)?'overs to unders':'no totals graded yet')+tile('Points',s.gp?num1(s.ppg)+' / '+num1(s.oppg):(t.ppg26?num1(t.ppg26)+' / '+num1(t.opp26):'—'),s.gp?'scored / allowed per game':PREV_LABEL+' scored / allowed')+tile('Power rating',sgn(t.rating), '#'+t.prank+' of 30')+tile('Projected finish',Math.round(s.projW)+'-'+Math.round(s.projL),'most likely '+mostLikelyWins(ab)+' wins')+'</div>';
  html+='<div class="grid g6" style="margin-top:10px">'+tile('Playoff odds',pct1(o.po), pct1(o.top6)+' top six · '+pct1(o.pin)+' play-in', o.po>=0.5?'gold':'')+tile('Title',pct1(o.title), pct1(o.cf)+' to reach the Finals')+tile('Schedule strength',s.sosAll!=null?sgn(s.sosAll):'—',(SOS_RANK[ab]?'#'+SOS_RANK[ab]+' hardest · ':'')+'avg opp rating')+tile('Back-to-backs',String((teamGames[ab]||[]).filter(g=>g.counts&&(g.home===ab?g.b2bH:g.b2bA)).length),SEASON_ON?(s.b2b.w+s.b2b.l?s.b2b.w+'-'+s.b2b.l+' on the second night':'none played yet'):'on the schedule')+tile('Home / road',s.hw+'-'+s.hl+' / '+s.aw+'-'+s.al,'home record / road record')+tile('Last 10',s.l10,s.streak!=='—'?'streak: '+s.streak:(o.lot>0.5?pct1(o.lot)+' to land in the lottery':''))+'</div>';
  html+=markItDownHTML(ab, o)+teamReadHTML(ab);
  if(!SEASON_ON) html+='<div class="note" style="margin-top:10px">'+esc(priorNote(t))+'</div>';
  if(ab===favAb()){ const rd=SEASON_ON?rootSlate(todayStr):rootFirstOwn(ab); if(rd) html+='<div style="margin-top:14px">'+rootBlockHTML(ab, rd, 'compact')+'</div>'; }
  const nxt=s.upcoming[0]; const preNext=G.filter(g=>g.pre&&!g.played&&(g.home===ab||g.away===ab)&&g.date>=todayStr).sort(byTip)[0];
  if(preNext&&(!nxt||preNext.date<nxt.g.date)){ html+='<div class="sec"><h2>Next up</h2><span class="muted">preseason</span></div><div class="gmlist">'+gameRow(preNext)+'</div>'; }
  if(nxt){ html+='<div class="sec"><h2>'+(preNext&&preNext.date<nxt.g.date?'Season opener':'Next up')+'</h2><span class="muted">'+esc(fmtDateLong(nxt.g.date))+'</span></div><div class="gmlist">'+gameRow(nxt.g)+'</div>'; } else if(s.po.length){ html+='<div class="sec"><h2>Postseason</h2></div><div class="gmlist">'+s.po.map(gameRow).join('')+'</div>'; }
  html+='<div id="s-sched" class="sec"><h2>'+esc(SEASON_LABEL)+' schedule</h2><span class="muted">Click a game for the full breakdown.</span></div>'+teamSchedule(ab,false);
  html+='<div id="s-analytics" class="sec"><h2>Projections</h2><span class="muted">from this page\'s power ratings, not the sportsbook</span></div>';
  html+='<div class="grid g2"><div class="card"><div class="hd"><h3>Where the season lands</h3><span class="mini">chance of each final win total</span></div><div class="bd">'+winDistChart(ab)+'<div class="mini" style="margin-top:6px">Expected wins: <b>'+num1(s.projW)+'</b>. Most likely finish is highlighted. The spread includes the chance the rating itself is off.</div></div></div><div class="card"><div class="hd"><h3>Scoring margin by game</h3><span class="mini">last 30 · green = win, red = loss</span></div><div class="bd">'+marginChart(ab)+'</div></div></div>';
  html+='<div class="grid g2" style="margin-top:14px"><div class="card"><div class="hd"><h3>Rating vs. the '+esc(t.conf)+'</h3><span class="mini">purple dots are the '+esc(t.div)+'</span></div><div class="bd">'+confStrip(t)+'</div></div><div class="card"><div class="hd"><h3>Schedule difficulty</h3><span class="mini">bar height = opponent rating · hover for detail</span></div><div class="bd">'+remainStrip(ab)+'<div class="legend" style="margin-top:8px"><span><i style="background:var(--good)"></i>Win</span><span><i style="background:var(--bad)"></i>Loss</span><span><i style="background:var(--s1);opacity:.55"></i>Upcoming</span></div></div></div></div>';
  if(s.played.length){ html+='<div class="card" style="margin-top:14px"><div class="hd"><h3>Results vs. expectations</h3><span class="mini">last 15 · what the market and the model expected before tip-off</span></div><div class="bd"><div class="tblwrap"><table class="tbl"><thead><tr><th>Game</th><th>Score</th><th class="r">Margin</th><th class="r">Closing line</th><th class="r">vs line</th><th class="r">Total</th><th class="r">Opp rating</th></tr></thead><tbody>'; s.played.slice(-15).reverse().forEach(g=>{ const home=g.home===ab; const opp=team(home?g.away:g.home); const pf=home?g.hs:g.as, pa=home?g.as:g.hs; const m=pf-pa; const lineTeam = g.spread==null?null:(home?g.spread:-g.spread); const vsLine = lineTeam==null?null: m+lineTeam; html+='<tr class="click" data-href="#/game/'+g.id+'"><td>'+esc(fmtDate(g.date,false))+' '+(home?'vs ':'at ')+chip(opp.ab)+'</td><td>'+(m>0?'<span class="pos">W</span>':'<span class="neg">L</span>')+' '+pf+'-'+pa+'</td><td class="r '+(m>0?'pos':'neg')+'">'+(m>0?'+':'')+m+'</td><td class="r">'+(lineTeam==null?'—':(lineTeam>0?'+':'')+lineTeam)+'</td><td class="r">'+(vsLine==null?'—':'<span class="'+(vsLine>0?'pos':vsLine<0?'neg':'zero')+'">'+(vsLine>0?'+':'')+num1(vsLine)+'</span>')+'</td><td class="r">'+(g.total!=null?(pf+pa)+' <span class="dim">/ '+g.total+'</span>':'—')+'</td><td class="r">'+num1(opp.rating)+'</td></tr>'; }); html+='</tbody></table></div></div></div>'; }
  html+=ratingChartHTML(ab);
  html+='<div id="s-odds" class="sec"><h2>Odds</h2><span class="muted">from '+SIMS.toLocaleString()+' simulated seasons</span></div><div class="grid g2"><div class="card"><div class="hd"><h3>Chances</h3></div><div class="bd">'+oddsBars(ab)+'<div class="mini" style="margin-top:8px">Lottery: <b>'+pct1(o.lot)+'</b> · average draft slot <b>'+num1(o.pick)+'</b> · top-four pick '+pct1(o.top4)+'.</div></div></div><div class="card"><div class="hd"><h3>Seed</h3><span class="mini">chance of each spot in the '+esc(t.conf)+'</span></div><div class="bd">'+[1,2,3,4,5,6,7,8,9,10].map(n=>barRow(ordinal(n)+(n>6?' (PI)':''),o.seeds[n])).join('')+barRow('11th-15th',o.seeds.slice(11).reduce((a,b)=>a+b,0),'var(--ink-3)')+'</div></div></div>';
  html+='<div id="s-stats" class="sec"><h2>Team analytics</h2><span class="muted">efficiency, the four factors and style, from ESPN\'s team and opponent stats</span></div>'+teamAnalyticsHTML(ab);
  const pst=teamPlayerStatsHTML(ab);
  if(pst) html+='<div id="s-pstats" class="sec"><h2>Player stats</h2><span class="muted">everyone who has played for the '+esc(t.disp)+' this season</span></div>'+pst;
  html+='<div id="s-players" class="sec"><h2>Player analytics</h2><span class="muted">rate stats, usage and efficiency for the current roster</span></div>'+(pst?'':playerStatsCard(ab))+rosterAnalyticsHTML(ab);
  html+=teamMoneyHTML(ab);
  html+='<div id="s-inj" class="sec"><h2>Injury report</h2><span class="muted">'+((INJ[ab]||[]).length)+' listed · from ESPN</span></div>'+injuriesHTML(ab,{card:true,max:14});
  html+='<div id="s-depth" class="sec"><h2>Depth chart</h2><span class="muted">'+esc(t.disp)+' by position, injuries flagged</span></div>'+depthChartHTML(ab);
  html+='<div id="s-roster" class="sec"><h2>Roster</h2><span class="muted">'+((ROST[ab]||[]).length)+' players</span></div>'+rosterHTML(ab);
  html+=teamDraftHTML(ab);
  view.innerHTML=html; }
function playerStatsCard(ab){ const list=(ROST[ab]||[]).map(p=>({p, s:psById(p.id)})).filter(x=>x.s).sort((a,b)=>b.s.pts-a.s.pts); if(!list.length) return ''; const top=list.slice(0,6); return '<div class="card" style="margin-top:12px"><div class="hd"><h3>Top scorers</h3><span class="mini">'+esc(SEASON_LABEL)+'</span></div><div class="bd"><div class="ldgrid">'+top.map(x=>'<div class="ldr-row"><b>'+playerLink(ab,x.p.n)+'</b> <span class="dim">'+esc(x.p.pos)+' · '+x.s.gp+' g</span><div class="mini">'+esc(psLine(x.s))+', '+num1(x.s.fgp)+'% FG</div></div>').join('')+'</div></div></div>'; }
/* Player stats table (2026-10-26, Jamo: "add player stats to the CFB and NBA team pages"): every player who has played for
   the team this season, summed from the hub's own box-score lines (playerseason.json from fetch_nba.mjs - ESPN's season
   player stats trail by a game). Per game or totals; tap a column to sort. Replaces the six-name "Top scorers" card. */
const PSEA = loadJSON('d-pseason') || {};
let PST_MODE = 'pg', PST_SORT = 'pts';
function pstRows(ab){ const C = PSEA.cols || [], P = PSEA.p || {}; return Object.entries(P).filter(([k, r]) => r[1] === ab).map(([k, r]) => { const o = {id:k.split('|')[0]}; C.forEach((c, i) => o[c] = r[i]); return o; }); }
function pstInner(ab){ const rows = pstRows(ab); if (!rows.length) return ''; const tot = PST_MODE === 'tot';
  const per = (o, k) => tot ? o[k] : o[k] / o.gp, rate = (m, a) => a ? m / a : null, pc = v => v == null ? '—' : (100 * v).toFixed(1);
  const ts = o => rate(o.pts, 2 * (o.fga + 0.44 * o.fta));
  const cols = [['gp','GP',o=>o.gp,o=>o.gp], ['min','MIN',o=>tot?Math.round(o.min):num1(per(o,'min')),o=>per(o,'min')], ['pts','PTS',o=>tot?o.pts:num1(per(o,'pts')),o=>per(o,'pts')],
    ['reb','REB',o=>tot?o.reb:num1(per(o,'reb')),o=>per(o,'reb')], ['ast','AST',o=>tot?o.ast:num1(per(o,'ast')),o=>per(o,'ast')], ['stl','STL',o=>tot?o.stl:num1(per(o,'stl')),o=>per(o,'stl')],
    ['blk','BLK',o=>tot?o.blk:num1(per(o,'blk')),o=>per(o,'blk')], ['to','TO',o=>tot?o.to:num1(per(o,'to')),o=>per(o,'to')],
    ['fgp','FG%',o=>pc(rate(o.fgm,o.fga)),o=>rate(o.fgm,o.fga)], ['tpm','3PM',o=>tot?o.tpm:num1(per(o,'tpm')),o=>per(o,'tpm')], ['tpp','3P%',o=>pc(rate(o.tpm,o.tpa)),o=>rate(o.tpm,o.tpa)],
    ['ftp','FT%',o=>pc(rate(o.ftm,o.fta)),o=>rate(o.ftm,o.fta)], ['ts','TS%',o=>pc(ts(o)),ts], ['pm','+/-',o=>tot?(o.pm>0?'+':'')+o.pm:sgn(per(o,'pm')),o=>per(o,'pm')]];
  const sc = cols.find(c => c[0] === PST_SORT) || cols[2]; rows.sort((a, b) => (sc[3](b) ?? -1e9) - (sc[3](a) ?? -1e9) || b.pts - a.pts);
  const onRoster = new Set((ROST[ab] || []).map(p => String(p.id)));
  return '<div class="toolbar" style="margin-top:10px"><div class="seg"><a href="#" data-pstm="pg" class="'+(tot?'':'on')+'">Per game</a><a href="#" data-pstm="tot" class="'+(tot?'on':'')+'">Totals</a></div><span class="mini">through '+esc(fmtDate(PSEA.through, false))+' · tap a column to sort</span></div>'
    + '<div class="tblwrap"><table class="tbl"><thead><tr><th>Player</th>'+cols.map(c => '<th class="r'+(c[0]===sc[0]?' on':'')+'" data-pst="'+c[0]+'" style="cursor:pointer">'+c[1]+'</th>').join('')+'</tr></thead><tbody>'
    + rows.map(o => '<tr><td>'+playerLink(ab, o.n)+(onRoster.size && !onRoster.has(o.id) ? ' <span class="dim small">no longer here</span>' : '')+'</td>'+cols.map(c => '<td class="r">'+(c[0]===sc[0]?'<b>'+c[2](o)+'</b>':c[2](o))+'</td>').join('')+'</tr>').join('') + '</tbody></table></div>'; }
function teamPlayerStatsHTML(ab){ const h = pstInner(ab); return h ? '<div class="card" style="margin-top:12px"><div class="bd" id="pst-wrap" data-ab="'+esc(ab)+'">'+h+'</div></div>' : ''; }
document.addEventListener('click', e => { const w = document.getElementById('pst-wrap'); if (!w || !w.contains(e.target)) return; const th = e.target.closest('[data-pst]'), m = e.target.closest('[data-pstm]'); if (!th && !m) return; e.preventDefault();
  if (th) PST_SORT = th.dataset.pst; if (m) PST_MODE = m.dataset.pstm; w.innerHTML = pstInner(w.dataset.ab); });
/* teamDraftHTML() moved to p2draft.js */

/* ---------- what to watch ---------- */
const DAYNOTES={}; DATES.forEach(d=>{ const gs=G.filter(g=>g.date===d&&g.spread!=null&&!g.played&&!g.live&&!g.pre); if(gs.length<2) return; const closest=gs.slice().sort((a,b)=>Math.abs(a.spread)-Math.abs(b.spread))[0]; const tot=gs.filter(g=>g.total!=null); const hi=tot.slice().sort((a,b)=>b.total-a.total)[0]; const lo=tot.slice().sort((a,b)=>a.total-b.total)[0]; const big=gs.slice().sort((a,b)=>Math.abs(b.spread)-Math.abs(a.spread))[0]; DAYNOTES[d]={closest:closest&&closest.id, hi:hi&&hi.id, lo:lo&&lo.id, big:big&&big.id}; });
function topScorer(ab){ const list=(ROST[ab]||[]).map(p=>({p, s:psById(p.id)||psPrevById(p.id)})).filter(x=>x.s&&x.s.gp>=10).sort((a,b)=>b.s.pts-a.s.pts); return list[0]||null; }
function stakesText(g){ if(g.pre||IS_PLAYOFF(g)||g.other) return ''; const sm=sim(); const a=team(g.away), h=team(g.home); const oa=sm.t[a.ab], oh=sm.t[h.ab]; const bits=[];
  if(g.kind==='cup'){ const grp=CUP_GROUP[g.home]; const ra=stats(a.ab).cup, rh=stats(h.ab).cup; bits.push('an NBA Cup group game in '+grp+(ra.w+ra.l+rh.w+rh.l?' ('+a.disp+' '+ra.w+'-'+ra.l+', '+h.disp+' '+rh.w+'-'+rh.l+' in group play)':'')+'; it counts in the standings too'); }
  if(!SEASON_ON) { if(oa.title>=0.08&&oh.title>=0.08) bits.push('two of the preseason title contenders ('+pct1(oa.title)+' and '+pct1(oh.title)+')'); return bits.length?bits[0].charAt(0).toUpperCase()+bits[0].slice(1)+(bits[1]?'; '+bits[1]:'')+'.':''; }
  const bub=[a,h].filter(t=>sm.t[t.ab].po>=0.25&&sm.t[t.ab].po<=0.75); if(bub.length===2&&!REG_DONE) bits.push('both teams are on the playoff bubble ('+pct1(oa.po)+' and '+pct1(oh.po)+')'); else if(bub.length===1&&!REG_DONE) bits.push('the '+bub[0].disp+' sit on the playoff bubble at '+pct1(sm.t[bub[0].ab].po));
  if(g.conf){ const st=standingsNow(); const sa=st.seedOf[a.ab], sh=st.seedOf[h.ab]; if(sa&&sh&&sa<=2&&sh<=3||sa<=3&&sh<=2) bits.push('a fight for the top of the '+a.conf); else if(sa>=6&&sa<=11&&sh>=6&&sh<=11) bits.push('a direct play-in race game ('+ordinal(sa)+' vs '+ordinal(sh)+' in the '+a.conf+')'); }
  if(oa.title>=0.08&&oh.title>=0.08) bits.push('two title contenders ('+pct1(oa.title)+' and '+pct1(oh.title)+')');
  if(oa.lot>=0.9&&oh.lot>=0.9&&!REG_DONE) bits.push('two lottery teams: the loser helps its draft odds');
  return bits.length?bits[0].charAt(0).toUpperCase()+bits[0].slice(1)+(bits[1]?'; '+bits[1]:'')+'.':''; }
function watchItems(g){ const a=team(g.away), h=team(g.home); const items=[]; const add=(tag,text,w)=>items.push({tag,text,w:w||0}); if(g.other) return items;
  const story=WATCH.stories&&WATCH.stories[g.id]; if(story) add('Story',esc(story),100);
  const rv=WATCH.rivalries&&WATCH.rivalries[pairKey(a.ab,h.ab)]; if(rv) add('Rivalry',esc(rv),88); else if(g.div&&!g.pre) add('Division',esc(h.div)+' game: division rivals meet four times a year, and division record is a tiebreaker.',26);
  const stk=stakesText(g); if(stk) add(g.kind==='cup'?'NBA Cup':'Stakes',esc(stk),80);
  if(g.po){ const r=PO_ROUND(g.note); if(g.series) add('Series',esc(g.series)+(r?' ('+esc((r.conf?r.conf+' ':'')+r.round)+', Game '+r.game+')':'')+'.',95); }
  if(g.pin) add('Play-in',esc(gameKind(g))+'.',95);
  /* first regular-season game */
  [a,h].forEach(t=>{ const first=(teamGames[t.ab]||[]).filter(x=>x.counts).sort(byTip)[0]; if(first&&first.id===g.id) add('Opener','Season opener for the '+esc(t.disp)+(t.rec26?' after going '+esc(t.rec26)+' last season':'')+'.',62); });
  /* reunions: players against the team they played for last season */
  reunions(g).slice(0,2).forEach(x=>add('Reunion',playerLink(x.ab,x.p.n)+' faces the '+esc(team(x.opp).disp)+', where he played last season ('+esc(psLine(x.prev,true))+').',x.prev.pts>=15?66:48));
  /* rookie debuts for lottery picks */
  [a,h].forEach(t=>{ rookies(t.ab).forEach(p=>{ const pk=draftPick(p.n); if(!pk||pk.ov>10) return; const first=(teamGames[t.ab]||[]).filter(x=>x.counts).sort(byTip)[0]; const cur=psById(p.id); if(first&&first.id===g.id) add('Rookie','No. '+pk.ov+' pick '+playerLink(t.ab,p.n)+' ('+esc(p.pos)+(pk.col?', '+esc(pk.col):'')+') makes his regular-season debut.',70); else if(cur&&cur.gp>=3&&cur.pts>=12) add('Rookie','No. '+pk.ov+' pick '+playerLink(t.ab,p.n)+' is averaging '+esc(psLine(cur,true))+'.',44); }); });
  const prev=seriesAll(a.ab,h.ab).filter(x=>x.date<g.date); if(prev.length){ const p=prev[0]; const win=p.hs>p.as?team(p.home):team(p.away); const ws=Math.max(p.hs,p.as), ls=Math.min(p.hs,p.as); add('Rematch','The '+esc(win.disp)+' won the last meeting '+ws+'-'+ls+(p.neutral?' on a neutral floor':(p.home===win.ab?' at home':' on the road'))+(p.stype===3?' in the '+esc(p.note||'playoffs'):p.stype===5?' in the play-in':'')+' ('+esc(fmtDate(p.date,false))+(p.season!==SEASON?', '+(p.season-1)+'-'+String(p.season).slice(2):'')+').',p.stype===3?72:52); const po=prev.filter(x=>x.stype===3&&x.season===SEASON-1); if(po.length&&p.stype!==3){ const last=po[0]; const w2=last.hs>last.as?team(last.home):team(last.away); add('Rematch','They met in last season\'s playoffs ('+esc((last.note||'').replace(/ - Game \d+$/,''))+'); the '+esc(w2.disp)+' won the last game of it.',74); } }
  [a,h].forEach(t=>{ const x=topScorer(t.ab); if(x){ const cur=psById(x.p.id); add('Player',playerLink(t.ab,x.p.n)+' <span class="dim">('+esc(t.disp)+')</span>: '+esc(psLine(x.s,true))+(cur?'':' last season'),40); } });
  [a,h].forEach(t=>{ const bad=(INJ[t.ab]||[]).filter(x=>/^(Out|Doubtful)/i.test(x.status)).map(x=>{ const r=(ROST[t.ab]||[]).find(p=>dkey(p.n)===dkey(x.n)); const s=r?(psById(r.id)||psPrevById(r.id)):null; return {x,s}; }).sort((p,q)=>((q.s&&q.s.pts)||0)-((p.s&&p.s.pts)||0)); if(bad.length&&!g.played) add('Injuries','The '+esc(t.disp)+' are without '+bad.slice(0,3).map(({x,s})=>esc(x.n)+' <span class="dim">('+esc(x.status.toLowerCase())+(s&&s.pts>=8?', '+num1(s.pts)+' ppg':'')+')</span>').join(', ')+(bad.length>3?' and '+(bad.length-3)+' more':'')+'.',bad.some(b=>b.s&&b.s.pts>=15)?64:46); });
  if(!g.played&&!g.pre){ const ra=g.restA, rh=g.restH; if(g.b2bA&&!g.b2bH) add('Rest','The '+esc(a.disp)+' are on the second night of a back-to-back'+(rh&&rh>=3?'; the '+esc(h.disp)+' have had '+(rh-1)+' days off':'')+'. The model docks them '+B2B+' points.',58); else if(g.b2bH&&!g.b2bA) add('Rest','The '+esc(h.disp)+' are on the second night of a back-to-back'+(ra&&ra>=3?'; the '+esc(a.disp)+' have had '+(ra-1)+' days off':'')+'. The model docks them '+B2B+' points.',58); else if(g.b2bA&&g.b2bH) add('Rest','Both teams are on the second night of a back-to-back.',30);
    const roadA=(teamGames[a.ab]||[]).filter(x=>x.date<g.date&&x.date>=addDays(g.date,-10)&&x.counts).sort(byTip); let trip=0; for(let i=roadA.length-1;i>=0&&roadA[i].away===a.ab;i--) trip++; if(trip>=3) add('Rest','The '+esc(a.disp)+' are '+(trip+1)+' games into a road trip.',34); }
  [a,h].forEach(t=>{ const s=streakBefore(t.ab,g.date); if(s.n>=4) add('Streak','The '+esc(t.disp)+' have '+(s.type==='W'?'won':'lost')+' '+s.n+' straight.',s.n>=6?50:42); });
  const dn=DAYNOTES[g.date]; if(dn&&!g.played&&!g.live){ if(dn.closest===g.id) add('Line','Closest line on the board today ('+esc(spreadStr(g,{short:true}))+').',55); if(dn.hi===g.id) add('Line','Highest total on the board today ('+g.total+').',50); if(dn.lo===g.id) add('Line','Lowest total on the board today ('+g.total+').',48); if(dn.big===g.id) add('Line','Biggest spread of the day ('+esc(spreadStr(g,{short:true}))+').',30); }
  const pj=proj(g); if(pj.edge!=null&&Math.abs(pj.edge)>=3&&!g.played&&!g.live&&!g.pre) add('Line','This page\'s model disagrees with the market by '+num1(Math.abs(pj.edge))+' points, leaning '+esc(tshort(pj.edge>0?g.home:g.away))+'.',58);
  const mv=moveNote(g); if(mv) add('Line move',mv,52);
  if(g.neutral&&!/^cup/.test(g.kind)) add('Venue','Played at '+esc(g.venue||'a neutral site')+(g.city?' in '+esc(g.city):'')+(g.note?' ('+esc(g.note)+')':'')+'.',60);
  if(isNational(g)&&!g.pre) add('TV','On national TV: '+esc(g.tv)+'.',12);
  items.sort((x,y)=>y.w-x.w); return items; }
const TAGCLS={'Line move':'acc',Injuries:'loss',Story:'gold',Rivalry:'gold',Division:'acc',Opener:'gold',Rematch:'acc',Stakes:'gold','NBA Cup':'gold',Series:'gold','Play-in':'gold',Player:'line',Rest:'line',Streak:'line',Line:'line',Reunion:'acc',Rookie:'acc',Venue:'line',TV:'line'};
/* "What to watch" shares the preview's row layout and drops the angle already used as the preview's opening line */
function watchHTML(g){ let items=watchItems(g); if(!g.played&&!g.live){ const hand=PREVIEWS[g.id]; const lede=pvTxt(hand&&hand.angle?hand.angle:storyline(g)); items=items.filter(it=>{ const t=pvTxt(it.text); return !(t===lede||(t&&lede.startsWith(t))||(lede&&t.startsWith(lede))); }); } if(!items.length) return '';
  return '<div class="card pv2" style="margin-top:14px"><div class="hd"><h3>What to watch</h3><span class="mini">'+items.length+' angle'+(items.length>1?'s':'')+'</span></div><div class="bd">'+keyRowsHTML(items.map(it=>({tag:it.tag,text:it.text,cls:TAGCLS[it.tag]})))+'</div></div>'; }
function interest(g){ if(g.other) return -5; const a=team(g.away), h=team(g.home); let s=0; if(WATCH.stories&&WATCH.stories[g.id]) s+=4; if(WATCH.rivalries&&WATCH.rivalries[pairKey(a.ab,h.ab)]) s+=1.5; if(g.div) s+=0.6; if(g.po) s+=8; if(g.pin) s+=7; if(/^cup/.test(g.kind)) s+=g.kind==='cup'?1:5; if(g.spread!=null&&Math.abs(g.spread)<=3) s+=2; else if(g.spread!=null&&Math.abs(g.spread)<=6) s+=1; s+=Math.max(-2,(a.rating+h.rating)/4); if(isNational(g)) s+=1.5; if(g.pre) s-=4; if(SEASON_ON&&!REG_DONE){ try{ const sm=sim(); s+=2*Math.min(sm.t[a.ab].po,1-sm.t[a.ab].po)+2*Math.min(sm.t[h.ab].po,1-sm.t[h.ab].po); }catch(e){} } if(isFav(g)) s+=2.5; if(g.live) s+=6; else if(g.played) s-=6; return s; }
function hook(g){ const a=team(g.away), h=team(g.home); if(g.played){ const w=g.hs>g.as?h:a; const c=covered(g,'home'); return 'The '+esc(w.disp)+' won by '+Math.abs(g.hs-g.as)+(g.ot?' in '+(g.ot>1?g.ot+' overtimes':'overtime'):'')+(c?', and '+(c==='P'?'the line pushed':(c==='W'?tshort(g.home):tshort(g.away))+' covered'):'')+'.'; } const st=WATCH.stories&&WATCH.stories[g.id]; if(st) return st.split(/(?<=\.)\s/)[0]; const it=watchItems(g).filter(x=>x.tag!=='Player'&&x.tag!=='Division'&&x.tag!=='TV')[0]; if(it) return unesc(it.text); const pj=proj(g); return pj.edge!=null ? 'Model: '+modelStr(g,{short:true})+' vs market '+spreadStr(g,{short:true}) : (g.pre?'Preseason.':'Model: '+modelStr(g,{short:true})); }
function watchStrip(gs){ const next=gs.filter(g=>!g.played&&!g.live); if(next.length) gs=next; else if(gs.some(g=>g.live)) return ''; const top=gs.filter(g=>!g.other).map(g=>({g,s:interest(g)})).sort((x,y)=>y.s-x.s).slice(0,5); if(top.length<2) return ''; return '<div class="sec" style="margin-top:4px"><h2>Games to watch</h2><span class="muted">the day\'s best angles'+(gs.some(g=>!g.played&&!g.pre)?' &middot; <a href="#/previews/'+gs[0].date+'">all previews &rsaquo;</a>':'')+'</span></div><div class="grid g5 watchgrid">'+top.map(({g})=>{ const a=team(g.away),h=team(g.home); return '<a class="card wcard" href="#/game/'+g.id+'" style="border-top:3px solid '+uiColor(h)+'"><div class="wm">'+esc(a.disp)+' <span class="dim">'+(g.neutral?'vs':'at')+'</span> '+esc(h.disp)+'</div><div class="wt">'+(g.played?'Final '+g.as+'-'+g.hs:g.live?'Live '+g.as+'-'+g.hs:esc(DOW[dowOf(g.date)])+' '+esc(kick(g))+(g.tv?' · '+esc(tvShort(g.tv)):''))+(g.spread!=null&&!g.played?' · '+esc(spreadStr(g,{short:true})):'')+'</div><div class="wh">'+esc(hook(g))+'</div></a>'; }).join('')+'</div>'; }

/* ---------- box score ---------- */
const BXCOLS=['MIN','PTS','REB','AST','STL','BLK','TO','FG','3PT','FT','+/-'];
function linescoreHTML(g, live){ const a=team(g.away), h=team(g.home); let rows; if(live&&live.ls&&live.ls.length===2){ rows=[[a,live.ls.find(x=>x.ha==='away')||{ls:[],s:''}],[h,live.ls.find(x=>x.ha==='home')||{ls:[],s:''}]].map(([t,r])=>({t, ls:r.ls, tot:r.s})); } else { if(!g.als||!g.als.length) return ''; rows=[{t:a,ls:g.als,tot:g.as},{t:h,ls:g.hls,tot:g.hs}]; } const per=Math.max(4,...rows.map(r=>r.ls.length)); const heads=[]; for(let i=0;i<per;i++) heads.push(i<4?String(i+1):'OT'+(i>4?i-3:'')); return '<table class="tbl bx qtr" style="margin-top:0"><thead><tr><th></th>'+heads.map(x=>'<th>'+x+'</th>').join('')+'<th>T</th></tr></thead><tbody>'+rows.map(r=>'<tr><td><b>'+esc(r.t.ab)+'</b></td>'+heads.map((x,i)=>'<td>'+esc(r.ls[i]??'')+'</td>').join('')+'<td><b>'+esc(String(r.tot))+'</b></td></tr>').join('')+'</tbody></table>'; }
function playerTable(ab, list, dnp){ if(!list||!list.length) return '<div class="mini">No player stats posted.</div>'; const idx=BXCOLS.map(c=>BI(c)); const starters=list.filter(p=>p.st), bench=list.filter(p=>!p.st); const row=(p,first)=>{ const pm=bstat(p,'+/-'); const n=bnum(pm); return '<tr'+(first?' class="bench"':'')+'><td><b>'+playerLink(ab,p.n)+'</b> <span class="dim">'+esc(p.pos||'')+'</span>'+(isDoubleDouble(p)>=3?' <span class="pill gold">triple-double</span>':isDoubleDouble(p)===2?' <span class="pill acc">double-double</span>':'')+'</td>'+BXCOLS.map((c,i)=>c==='+/-'?'<td class="r pm '+(n>0?'pos':n<0?'neg':'')+'">'+esc(pm)+'</td>':'<td class="r">'+(c==='PTS'?'<b>':'')+esc(idx[i]<0?'':(p.s[idx[i]]??''))+(c==='PTS'?'</b>':'')+'</td>').join('')+'</tr>'; };
  return '<table class="tbl bx"><thead><tr><th>Player</th>'+BXCOLS.map(c=>'<th class="r">'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+starters.map(p=>row(p,false)).join('')+bench.map((p,i)=>row(p,i===0&&starters.length>0)).join('')+'</tbody></table>'+(dnp&&dnp.length?'<div class="dnp">Did not play: '+dnp.map(x=>esc(x.n)+(x.why?' <span class="dim">('+esc(x.why)+')</span>':'')).join(', ')+'</div>':''); }
const TSROWS=[['fg','Field goals',''],['fgp','Field goal %','hi'],['tp','3-pointers',''],['tpp','3-point %','hi'],['ft','Free throws',''],['ftp','Free throw %','hi'],['reb','Rebounds','hi'],['oreb','Offensive rebounds','hi'],['dreb','Defensive rebounds','hi'],['ast','Assists','hi'],['stl','Steals','hi'],['blk','Blocks','hi'],['tto','Turnovers','lo'],['topts','Points off turnovers','hi'],['pip','Points in the paint','hi'],['fbp','Fast-break points','hi'],['pf','Fouls','lo'],['lead','Largest lead','hi'],['lc','Lead changes',''],['tech','Technicals','']];
function boxScoreHTML(g){ const b=boxFor(g); if(!b) return ''; const a=team(g.away), h=team(g.home); const ta=b.team.A||{}, th=b.team.H||{}; if(!Object.keys(ta).length&&!Object.keys(th).length&&!(b.players.A||[]).length) return '';
  const rows=[]; TSROWS.forEach(([k,l,dir])=>{ const va=ta[k], vh=th[k]; if(va==null&&vh==null) return; let ba=false,bh=false; if(dir){ const na=bnum(va), nh=bnum(vh); if(na!==nh){ const aw = dir==='hi'? na>nh : na<nh; ba=aw; bh=!aw; } } rows.push([l,va??'—',vh??'—',ba,bh]); });
  let html='<div class="sec" id="s-box"><h2>'+(g.played?'Box score':'Live box score')+'</h2><span class="muted">from ESPN</span></div>'+bxKeysHTML(g,a,h,ta,th);
  const lsc=(!LIVE.sum[g.id]&&g.als.length)?linescoreHTML(g):'';
  if(lsc) html+='<div class="card" style="margin-bottom:12px"><div class="hd"><h3>Scoring</h3></div><div class="bd">'+lsc+'</div></div>';
  html+='<div class="grid bxgrid">';
  [[a,'A'],[h,'H']].forEach(([t,side])=>{ const pl=b.players[side]||[]; html+='<div class="card bxteam"><div class="hd">'+(logoOf(t)?'<img class="bxlogo" src="'+logoOf(t).icon+'" alt="">':'')+'<h3>'+esc(t.disp)+'</h3><span class="mini">'+(side==='A'?g.as:g.hs)+' points</span></div><div class="bd bxp">'+bxTopHTML(t,pl)+playerTable(t.ab,pl,b.dnp[side])+'</div></div>'; });
  return html+'</div><details class="bxmore"><summary>Every team stat</summary><div class="tblwrap"><table class="tbl bx ts"><thead><tr><th class="r">'+esc(a.ab)+'</th><th class="c"></th><th>'+esc(h.ab)+'</th></tr></thead><tbody>'+rows.map(r=>'<tr><td class="r'+(r[3]?' win':'')+'">'+esc(String(r[1]))+'</td><td class="c k">'+esc(r[0])+'</td><td class="'+(r[4]?'win':'')+'">'+esc(String(r[2]))+'</td></tr>').join('')+'</tbody></table></div></details>'; }
function bxKeysHTML(g, a, h, ta, th){ const ca=uiColor(a), ch=uiColor(h); const keys=[];
  const add=(lab, va, vh, na, nh)=>{ if((va==null||va==='')&&(vh==null||vh==='')) return; keys.push({lab, va:va==null?'—':String(va), vh:vh==null?'—':String(vh), na:na||0, nh:nh||0}); };
  add('Field goals', (ta.fg||'—')+(ta.fgp?' · '+ta.fgp+'%':''), (th.fg||'—')+(th.fgp?' · '+th.fgp+'%':''), bnum(ta.fgp), bnum(th.fgp));
  add('3-pointers', (ta.tp||'—')+(ta.tpp?' · '+ta.tpp+'%':''), (th.tp||'—')+(th.tpp?' · '+th.tpp+'%':''), bfrac(ta.tp)[0], bfrac(th.tp)[0]);
  add('Free throws', (ta.ft||'—'), (th.ft||'—'), bfrac(ta.ft)[0], bfrac(th.ft)[0]);
  add('Rebounds', ta.reb, th.reb, bnum(ta.reb), bnum(th.reb));
  add('Assists', ta.ast, th.ast, bnum(ta.ast), bnum(th.ast));
  add('Turnovers', ta.tto||ta.to, th.tto||th.to, bnum(ta.tto||ta.to), bnum(th.tto||th.to));
  add('Paint points', ta.pip, th.pip, bnum(ta.pip), bnum(th.pip));
  add('Largest lead', ta.lead, th.lead, bnum(ta.lead), bnum(th.lead));
  if(!keys.length) return '';
  const lg=t=>logoOf(t)?'<img src="'+logoOf(t).icon+'" alt="">':'<i style="background:'+uiColor(t)+'"></i>';
  return '<div class="bxkeys"><div class="bxk-head"><span>'+lg(a)+esc(a.disp)+'</span><em>'+(g.played?'final':'so far')+'</em><span>'+esc(h.disp)+lg(h)+'</span></div><div class="bxk-grid">'+keys.map(k=>{ const tot=k.na+k.nh; const pa=tot?Math.min(95,Math.max(5,Math.round(100*k.na/tot))):50; return '<div class="bxk"><div class="bxk-t"><span>'+esc(k.va)+'</span><em>'+esc(k.lab)+'</em><span>'+esc(k.vh)+'</span></div><div class="bxk-b"><i style="width:'+pa+'%;background:'+ca+'"></i><i style="width:'+(100-pa)+'%;background:'+ch+'"></i></div></div>'; }).join('')+'</div></div>'; }
function bxTopHTML(t, pl){ if(!pl||!pl.length) return ''; const best=lab=>pl.slice().sort((x,y)=>bnum(bstat(y,lab))-bnum(bstat(x,lab)))[0]; const items=[]; const p=best('PTS'); if(p) items.push(['Scoring', p, statLineOf(p)]); const r=best('REB'); if(r&&r!==p&&bnum(bstat(r,'REB'))>=6) items.push(['Rebounding', r, bstat(r,'REB')+' reb'+(bnum(bstat(r,'OREB'))?' ('+bstat(r,'OREB')+' off.)':'')+', '+bstat(r,'PTS')+' pts']); const a=best('AST'); if(a&&a!==p&&bnum(bstat(a,'AST'))>=5) items.push(['Playmaking', a, bstat(a,'AST')+' ast, '+bstat(a,'TO')+' TO, '+bstat(a,'PTS')+' pts']); const pm=best('+/-'); if(pm&&bnum(bstat(pm,'+/-'))>=10&&pm!==p) items.push(['Plus-minus', pm, bstat(pm,'+/-')+' in '+bstat(pm,'MIN')+' min']); return '<div class="bxtop">'+items.map(x=>'<div class="bxt"><span class="k">'+esc(x[0])+'</span><b>'+playerLink(t.ab,x[1].n)+'</b><span class="v">'+esc(x[2])+'</span></div>').join('')+'</div>'; }
/* One line of why the game matters, folded into the scoreboard row: the hand-written angle or the
   generated storyline before tip-off, the ESPN headline afterwards. */
function gameNoteHTML(g){ if(g.other) return ''; let txt=''; if(g.played){ const hl=headlineFor(g); txt=esc(hl||unesc(hook(g))); } else { const hand=PREVIEWS[g.id]; txt=esc((hand&&hand.angle)?hand.angle:storyline(g)); } return txt?'<div class="gmnote">'+txt+'</div>':''; }

/* ---------- players ---------- */
function playerLink(ab, name, label){ if(!ab||!name||!T[norm(ab)]) return esc(label||name||''); return '<a class="plink" href="#/player/'+enc(norm(ab))+'/'+enc(name)+'">'+esc(label||name)+'</a>'; }
/* player trends (sports-hub/polish/trend.js, 2026-11-10, Jamo picked "Player trends"): points, rebounds and assists over
   the last 10 games, hot or cold only when the last 5 really stand out, and home and away averages */
/* the page keeps only a few box scores per team, so trends normally come from the full ESPN game log (loadGameLog) */
const NBA_TR=[{k:'pts',l:'Points',d:1,min:3},{k:'reb',l:'Rebounds',d:1,min:1.5},{k:'ast',l:'Assists',d:1,min:1.5}];
function trendFromLog(ev, L){ if(!window.JSHTrend) return ''; const iP=L.indexOf('PTS'), iR=L.indexOf('REB'), iA=L.indexOf('AST'); const rows=ev.slice().sort((x,y)=>String(x.date)<String(y.date)?1:-1).map(e=>({date:e.date?fmtDate(e.date,false):'', home:!!e.home, opp:String(e.opp||''), v:{pts:(e.s||[])[iP], reb:(e.s||[])[iR], ast:(e.s||[])[iA]}})); return JSHTrend.html(rows, NBA_TR); }
function playerTrendHTML(ab, log){ if(!window.JSHTrend||!log.length) return ''; const rows=log.filter(x=>x.g).map(x=>{ const home=x.g.home===ab; return {date:fmtDate(x.b.date,false), home, neutral:!!x.g.neutral, opp:tshort(home?x.g.away:x.g.home), v:{pts:bstat(x.p,'PTS'), reb:bstat(x.p,'REB'), ast:bstat(x.p,'AST')}}; }); return JSHTrend.html(rows,[{k:'pts',l:'Points',d:1,min:3},{k:'reb',l:'Rebounds',d:1,min:1.5},{k:'ast',l:'Assists',d:1,min:1.5}]); }
function playerLog(ab, name){ const key=dkey(name); const out=[]; (BOX_BY_TEAM[ab]||[]).forEach(b=>{ const side=boxSide(b,ab); if(!side) return; const g=GI[b.eid]; const hit=(b.players[side]||[]).find(p=>dkey(p.n)===key); if(hit) out.push({b,g,p:hit}); }); return out.sort((x,y)=>x.b.date<y.b.date?1:-1); }
function psCard(title, o, note){ if(!o) return ''; return '<div class="card"><div class="hd"><h3>'+esc(title)+'</h3><span class="mini">'+esc(note||'')+'</span></div><div class="bd"><div class="stat3">'+[['PTS',o.pts],['REB',o.reb],['AST',o.ast],['STL',o.stl],['BLK',o.blk],['MIN',o.min],['FG%',o.fgp],['3P%',o.tpa?o.tpp:null],['FT%',o.ftp]].map(x=>'<div><b>'+(x[1]==null||x[1]===''?'—':num1(x[1]))+'</b><span>'+x[0]+'</span></div>').join('')+'</div><div class="mini" style="margin-top:8px">'+o.gp+' games · '+num1(o.tpm)+' threes a game on '+num1(o.tpa)+' tries · '+num1(o.to)+' turnovers'+(o.dd?' · '+o.dd+' double-double'+(o.dd>1?'s':''):'')+(o.td?' · '+o.td+' triple-double'+(o.td>1?'s':''):'')+'</div></div></div>'; }
/* the Player card button, drawn with the page (12-29). Every player on a roster has a card (cards.json is made from rosters.json); on an old team's page it opens the card from his team now */
function pcBtn(ab, info, name){ let t=ab, p=info; if(!p){ const k=dkey(name); t=Object.keys(ROST).find(x=>(p=(ROST[x]||[]).find(q=>dkey(q.n)===k))); } return p?'<button type="button" class="pc-open" data-pc-href="/nba/#/player/'+enc(t)+'/'+enc(p.n)+'">Player card</button>':''; }
function renderPlayer(ab, name){ setNav('teams'); ab=norm(ab||''); const t=T[ab]; if(!t){ view.innerHTML='<div class="note">No team called "'+esc(ab)+'". <a href="#/teams">See all teams.</a></div>'; return; } const info=(ROST[ab]||[]).find(p=>dkey(p.n)===dkey(name))||null; const log=playerLog(ab,name); const inj=injOf(ab,name); const pk=draftPick(name); const cur=info?psById(info.id):null; const prev=info?psPrevById(info.id):null; let slot=''; const d=depthOf(ab); if(d){ const st=startersOf(ab).find(p=>dkey(p.n)===dkey(name)); if(st) slot='starting '+(POS_LONG[st.slot]||st.slot).toLowerCase(); else d.forEach(x=>x.players.forEach((pl,i)=>{ if(!slot&&dkey(pl.n)===dkey(name)) slot=(i===0?'starting ':'backup ')+(POS_LONG[x.pos]||x.pos).toLowerCase(); })); }
  if(!log.length&&!info){ const ps=Object.entries(PS_PREV).find(([id,o])=>dkey(o.n)===dkey(name)); view.innerHTML=backBar('#/team/'+enc(ab), '<a href="#/team/'+enc(ab)+'">'+esc(t.disp)+'</a>')+'<div class="note">'+esc(name)+' is not on the '+esc(t.disp)+' roster right now'+(ps?'; last season he averaged '+esc(psLine(ps[1]))+(ps[1].team?' with '+esc(team(ps[1].team).full):''):'')+'.</div>'; return; }
  const shot = info&&info.hs ? '<div class="phero-shot"><img src="https://a.espncdn.com/i/headshots/nba/players/full/'+esc(info.id)+'.png" alt="" decoding="async" fetchpriority="high"></div>' : mono(t);
  let html=backBar('#/team/'+enc(ab), '<a href="#/team/'+enc(ab)+'">'+esc(t.disp)+'</a><span class="dim"> &rsaquo; </span>roster');
  html+='<div class="thead hero phero'+(info&&info.hs?' has-shot':'')+'" style="--team:'+uiColor(t)+'"><div class="bar" style="background:'+uiColor(t)+'"></div>'+(logoOf(t)?'<img class="thead-wm" src="'+logoOf(t).wm+'" alt="">':'')+(info&&info.hs&&info.no?'<span class="phero-no" aria-hidden="true">'+esc(info.no)+'</span>':'')+shot+'<div class="ttl"><div class="eyebrow">'+esc(t.full)+(info?' · '+esc(POS_LONG[info.pos]||info.pos):'')+(slot?' · '+esc(slot):'')+'</div><h1>'+(info&&info.no?'<span class="dim">#'+esc(info.no)+'</span> ':'')+esc(info?info.n:name)+'</h1><div class="meta">'+[info&&info.age?'Age '+info.age:'', info&&info.ht?esc(info.ht):'', info&&info.wt?info.wt+' lb':'', info?(info.exp===0?'Rookie':info.exp+' season'+(info.exp===1?'':'s')):'', info&&info.col?esc(info.col):'', pk?'No. '+pk.ov+' pick in '+(DRAFT.year||SEASON-1):''].filter(Boolean).map(x=>'<span>'+x+'</span>').join('')+'</div>'+pcBtn(ab, info, name)+'</div><div class="ranks">'+(inj?'<div class="rb'+(badStatus(inj.status)?' bad':'')+'"><div class="v" style="font-size:16px">'+esc(inj.status)+'</div><div class="k">'+esc(inj.type||'injury')+'</div></div>':'')+(cur?'<div class="rb"><div class="v">'+num1(cur.pts)+'</div><div class="k">PPG</div></div>':prev?'<div class="rb"><div class="v">'+num1(prev.pts)+'</div><div class="k">PPG '+esc(PREV_LABEL.slice(2))+'</div></div>':'')+'</div></div>';
  if(inj&&(inj.note||inj.ret)) html+='<div class="note" style="margin-top:10px">'+esc(inj.note||'')+(inj.ret?' <span class="dim">Expected back '+esc(fmtDate(inj.ret,false))+'.</span>':'')+'</div>';
  if(cur||prev){ html+='<div class="sec"><h2>Averages</h2><span class="muted">per game, from ESPN</span></div><div class="grid g2">'+(cur?psCard(SEASON_LABEL, cur, t.disp):'')+(prev?psCard(PREV_LABEL, prev, prev.team&&prev.team!==ab?'with the '+team(prev.team).disp:''):'')+'</div>'; const src=cur&&cur.gp>=5?cur:prev; if(src) html+=plAnalyticsHTML(info.id, src===cur); /* p2pl.js: percentile bars (with PER, plus-minus, win shares) and a Compare button */ }
  html+=playerContractHTML(info, ab);
  html+=(info&&LIVE.on)?'<div id="tr-slot"></div>':playerTrendHTML(ab, log);
  if(log.length){ html+='<div class="sec" id="rg-h"><h2>Recent games</h2><span class="muted">from the box scores on this page</span></div><div class="tblwrap" id="rg-t"><table class="tbl"><thead><tr><th>Date</th><th>Opponent</th><th>Result</th>'+BXCOLS.map(c=>'<th class="r">'+c+'</th>').join('')+'</tr></thead><tbody>'+log.map(x=>{ const g=x.g; const home=g&&g.home===ab; const opp=g?team(home?g.away:g.home):null; const pf=g?(home?g.hs:g.as):null, pa=g?(home?g.as:g.hs):null; return '<tr'+(g?' class="click" data-href="#/game/'+g.id+'"':'')+'><td class="small nw">'+esc(fmtDate(x.b.date,false))+'</td><td>'+(opp?(home?'vs ':'at ')+chip(opp.ab,{short:true}):'—')+'</td><td class="small nw">'+(pf!=null?(pf>pa?'<span class="pos">W</span>':'<span class="neg">L</span>')+' '+pf+'-'+pa:'—')+'</td>'+BXCOLS.map(c=>'<td class="r">'+esc(bstat(x.p,c))+'</td>').join('')+'</tr>'; }).join('')+'</tbody></table></div>'; }
  if(info&&LIVE.on){ html+='<div class="sec"><h2>Game log</h2><span class="muted" id="gl-note">loading the full log from ESPN…</span></div><div id="gl-body"></div>'; }
  view.innerHTML=html; if(info&&LIVE.on) loadGameLog(info); }
/* ESPN writes the winner's score first; every other table here puts his team first, so a loss read 118-114 in one list and 114-118 in the other */
function glScore(e){ const m=/^(\d+)-(\d+)(.*)$/.exec(String(e.score||'')); if(!m||!e.res) return e.score||''; const hi=Math.max(+m[1],+m[2]), lo=Math.min(+m[1],+m[2]); return (e.res==='W'?hi+'-'+lo:lo+'-'+hi)+m[3]; }
async function loadGameLog(info){ const body=document.getElementById('gl-body'), note=document.getElementById('gl-note'); if(!body) return; try{ const r=await fetch(LIVE_API+'/player?id='+enc(info.id), {cache:'no-store'}); if(!r.ok) throw new Error('HTTP '+r.status); const j=await r.json(); if(!document.body.contains(body)) return; const ev=j.events||[]; if(!ev.length){ note.textContent='no games logged yet'; return; } const L=j.labels||[]; note.textContent=(j.season?(j.season-1)+'-'+String(j.season).slice(2)+' · ':'')+ev.length+' game'+(ev.length>1?'s':'')+(j.type?' · '+j.type:''); const want=['MIN','PTS','REB','AST','STL','BLK','TO','FG','3PT','FT']; const ix=want.map(w=>L.indexOf(w)); body.innerHTML='<div class="tblwrap"><table class="tbl"><thead><tr><th>Date</th><th>Opponent</th><th>Result</th>'+want.map((w,i)=>ix[i]>=0?'<th class="r">'+w+'</th>':'').join('')+'</tr></thead><tbody>'+ev.map(e=>{ const g=GI[e.id]; return '<tr'+(g?' class="click" data-href="#/game/'+esc(e.id)+'"':'')+'><td class="small nw">'+esc(e.date?fmtDate(e.date,false):'')+'</td><td>'+(e.home?'vs ':'at ')+(T[norm(e.opp)]?chip(norm(e.opp),{short:true}):esc(e.opp||''))+'</td><td class="small nw">'+(e.res?'<span class="'+(e.res==='W'?'pos':'neg')+'">'+esc(e.res)+'</span> ':'')+esc(glScore(e))+'</td>'+want.map((w,i)=>ix[i]>=0?'<td class="r">'+esc((e.s||[])[ix[i]]??'')+'</td>':'').join('')+'</tr>'; }).join('')+'</tbody></table></div>'; /* 12-29: the full log covers the short list above it */ ['rg-h','rg-t'].forEach(id=>{ const x=document.getElementById(id); if(x) x.remove(); }); const ts=document.getElementById('tr-slot'); if(ts) ts.outerHTML=trendFromLog(ev,L); }catch(err){ if(note) note.textContent='the full game log is not available right now'; } }

/* ---------- line movement, injuries, series ---------- */
function moveArrow(open, cur, favLabel){ if(open==null||cur==null||open===cur) return ''; const d=Math.abs(cur-open); const dir = cur<open ? 'toward '+favLabel[0] : 'toward '+favLabel[1]; return '<span class="mv '+(cur<open?'dn':'up')+'">'+(cur<open?'▼':'▲')+' '+num1(d)+'</span> <span class="dim">'+esc(dir)+'</span>'; }
function lineMoveHTML(g){ const gi=ginfo(g)||{}; const a=team(g.away), h=team(g.home); const oS=gi.oS??g.oS, cS=gi.cS??g.spread, oT=gi.oT??g.oT, cT=gi.cT??g.total, oH=gi.oH??g.oH, cH=gi.cH??g.mlH; const bits=[];
  if(oS!=null&&cS!=null){ const fmt=v=>v===0?'PK':(v<0?tshort(h.ab)+' -'+num1(-v):tshort(a.ab)+' -'+num1(v)); bits.push('<div><span class="k">Spread</span>opened <b>'+esc(fmt(oS))+'</b> · now <b>'+esc(fmt(cS))+'</b>'+(oS!==cS?' '+moveArrow(oS,cS,[tshort(h.ab),tshort(a.ab)]):' <span class="dim">no move</span>')+'</div>'); }
  if(oT!=null&&cT!=null){ bits.push('<div><span class="k">Total</span>opened <b>'+num1(oT)+'</b> · now <b>'+num1(cT)+'</b>'+(oT!==cT?' '+moveArrow(oT,cT,['the under','the over']):' <span class="dim">no move</span>')+'</div>'); }
  if(oH!=null&&cH!=null&&oH!==cH) bits.push('<div><span class="k">Money</span>'+esc(tshort(h.ab))+' '+mlStr(oH)+' → '+mlStr(cH)+'</div>');
  if(!bits.length) return '';
  return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Line movement</h3><span class="mini">'+esc(gi.book||g.src||'sportsbook')+' · open to now</span></div><div class="bd"><div class="mvlist">'+bits.join('')+'</div>'+'</div></div>'; }
function moveNote(g){ const gi=ginfo(g)||{}; const oS=gi.oS??g.oS, cS=gi.cS??g.spread; if(oS==null||cS==null||oS===cS||g.played) return ''; const d=Math.abs(cS-oS); const toward = cS<oS ? team(g.home) : team(g.away); return 'The line has moved '+(d%1?num1(d):String(d))+' point'+(d===1?'':'s')+' toward the '+tshort(toward.ab)+' since it opened.'; }
function gameInjuryHTML(g){ const a=team(g.away), h=team(g.home); const lists=[a,h].map(t=>({t, list:(INJ[t.ab]||[]).slice().sort((x,y)=>(INJ_ORDER[x.status]??9)-(INJ_ORDER[y.status]??9))})); if(!lists.some(x=>x.list.length)) return ''; return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Injury report</h3><span class="mini">from ESPN</span></div><div class="bd">'+lists.map(({t,list})=>{ if(!list.length) return '<div class="dteam">'+chip(t.ab)+' <span class="mini">no one listed</span></div>'; return '<div class="dteam">'+chip(t.ab)+'</div>'+list.slice(0,7).map(x=>'<div class="dpl inj"><span class="rk"><span class="pill injpill '+(badStatus(x.status)?'loss':/questionable|day/i.test(x.status)?'gold':'line')+'">'+esc(x.status)+'</span></span><span class="who"><b>'+playerLink(t.ab,x.n)+'</b> <span class="dim">'+esc(x.pos)+(x.type?' · '+esc(x.type):'')+'</span></span></div>').join('')+(list.length>7?'<div class="mini" style="margin:2px 0 6px"><a href="#/team/'+enc(t.ab)+'#s-inj">'+(list.length-7)+' more &rsaquo;</a></div>':''); }).join('')+'</div></div>'; }
/* 12-14: a Jazz preview is written the day before; injury news that came in after it was posted shows right under it,
   live from the feed, so the article never reads "out" for a player who has since been upgraded (no "injur" in the title: the phone tab sorter, sports-hub/polish/tabs.js, would file it under Players) */
function injSinceHTML(g){ if(g.played||g.live) return ''; const A=typeof ARTICLES!=='undefined'&&ARTICLES[g.id], P=A&&A.preview; if(!P||!P.body) return '';
  const since=String(P.posted||'').slice(0,10); if(!since) return '';
  const rows=[team(g.away),team(g.home)].flatMap(t=>(INJ[t.ab]||[]).filter(x=>x.date&&x.date>since).map(x=>({t,x}))); if(!rows.length) return '';
  const last=rows.map(r=>r.x.date).sort().pop();
  return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Status updates since this preview</h3><span class="mini">'+esc(fmtDate(last,false))+' · from ESPN</span></div><div class="bd">'+rows.map(({t,x})=>'<div class="dpl inj"><span class="rk"><span class="pill injpill '+(badStatus(x.status)?'loss':/questionable|day/i.test(x.status)?'gold':'line')+'">'+esc(x.status)+'</span></span><span class="who"><b>'+playerLink(t.ab,x.n)+'</b> <span class="dim">'+esc(tshort(t.ab))+(x.type?' · '+esc(x.type):'')+'</span>'+(x.note?'<div class="mini">'+esc(x.note)+'</div>':'')+'</span></div>').join('')+'</div></div>'; }
function h2hHistoryHTML(g){ const a=team(g.away), h=team(g.home); const gs=seriesAll(a.ab,h.ab); const now=gs.filter(x=>x.season===SEASON&&x.stype===2); const left=G.filter(x=>x.counts&&!x.played&&((x.away===a.ab&&x.home===h.ab)||(x.away===h.ab&&x.home===a.ab))).length; if(!gs.length) return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Series history</h3></div><div class="bd"><div class="mini">No meetings in the last three seasons.'+(left?' They meet '+left+' time'+(left>1?'s':'')+' this season.':'')+'</div></div></div>'; const rec=seriesRecord(gs, h.ab); const lead = rec.w===rec.l ? 'Even at '+rec.w+'-'+rec.l : (rec.w>rec.l?esc(h.disp)+' lead '+rec.w+'-'+rec.l:esc(a.disp)+' lead '+rec.l+'-'+rec.w); const nr=seriesRecord(now,h.ab);
  return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Series history</h3><span class="mini">'+gs.length+' meeting'+(gs.length>1?'s':'')+' in the last four seasons</span></div><div class="bd"><div class="lo-r" style="margin-bottom:6px">'+lead+' over that stretch.'+(now.length||left?' This season: '+(now.length?(nr.w===nr.l?nr.w+'-'+nr.l:(nr.w>nr.l?esc(tshort(h.ab))+' '+nr.w+'-'+nr.l:esc(tshort(a.ab))+' '+nr.l+'-'+nr.w)):'first meeting')+(left?', '+left+' to play':'')+'.':'')+'</div>'+gs.slice(0,8).map(x=>{ const w=x.hs>x.as?team(x.home):team(x.away); const ws=Math.max(x.hs,x.as), ls=Math.min(x.hs,x.as); return '<div class="mini"><span class="k" style="display:inline-block;width:74px">'+esc(fmtDate(x.date,false))+' \''+String(x.date).slice(2,4)+'</span><b>'+esc(tshort(w.ab))+'</b> '+ws+'-'+ls+' <span class="dim">'+(x.neutral?'neutral floor':(x.home===w.ab?'at home':'on the road'))+'</span>'+(x.stype===3?' <span class="pill gold">'+esc((x.note||'playoffs').replace(/ - Game \d+$/,''))+'</span>':x.stype===5?' <span class="pill gold">play-in</span>':/^cup/.test(x.kind)?' <span class="pill acc">NBA Cup</span>':'')+'</div>'; }).join('')+'</div></div>'; }

/* ---------- previews, recaps, the game page ---------- */
const CATL = {points:'Pts',rebounds:'Reb',assists:'Ast'};
function unesc(s){ return String(s).replace(/<[^>]+>/g,'').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>'); }
function leadersHTML(g, ab){ const L=leadersFor(g,ab); if(!L.length) return ''; return '<div class="ldr">'+L.map(x=>'<div><span class="k">'+esc(CATL[x.cat]||x.cat)+'</span><b>'+playerLink(ab,x.n)+'</b> <span class="dim">'+esc(x.pos)+'</span> '+esc(x.v)+'</div>').join('')+'</div>'; }
function resultStr(g, ab){ const home=g.home===ab; const pf=home?g.hs:g.as, pa=home?g.as:g.hs; const opp=team(home?g.away:g.home); return (pf>pa?'<span class="pos">W</span>':'<span class="neg">L</span>')+' '+pf+'-'+pa+(g.ot?' <span class="dim">'+(g.ot>1?g.ot:'')+'OT</span>':'')+' '+(g.neutral||home?'vs':'at')+' '+esc(tshort(opp.ab)); }
function boxLineHTML(g,ab){ const b=boxFor(g); if(!b) return ''; const side=boxSide(b,ab); if(!side) return ''; const ts=b.team[side]||{}; if(!ts.fg) return ''; return '<div class="lo-b"><span class="k">Team</span>'+esc(ts.fg)+' FG ('+esc(ts.fgp||'')+'%) · '+esc(ts.tp||'')+' from three · '+esc(ts.reb||0)+' reb · '+esc(ts.ast||0)+' ast · '+esc(ts.tto||ts.to||0)+' TO</div>'; }
function lastOutHTML(t, g){ const lg=lastGameBefore(t.ab,g.date); let html='<div class="lo"><div class="lo-t">'+chip(t.ab)+'<span class="mini"> last time out</span></div>'; if(!lg||!lg.played){ html+='<div class="mini">'+(lg&&lg.live?'Was still playing '+esc(tshort(lg.home===t.ab?lg.away:lg.home))+' when this page was built.':'Nothing played yet in '+esc(SEASON_LABEL)+(t.rec26?'; went '+esc(t.rec26)+' last season':'')+'.')+'</div></div>'; return html; } const home=lg.home===t.ab; const hl=headlineFor(lg); const rest=daysBetween(lg.date,g.date); html+='<div class="lo-r"><a href="#/game/'+lg.id+'">'+resultStr(lg,t.ab)+'</a> <span class="dim">'+esc(fmtDate(lg.date,false))+'</span> '+(lg.spread!=null?'<span class="dim">('+esc(spreadStr(lg,{short:true}))+')</span> ':'')+pillATS(covered(lg,home?'home':'away'))+(rest===1?' <span class="b2b">B2B</span>':rest>=4?' <span class="rest">'+(rest-1)+'d rest</span>':'')+'</div>'+(hl?'<div class="lo-h">'+esc(hl)+'</div>':'')+boxLineHTML(lg,t.ab)+leadersHTML(lg,t.ab)+'</div>'; return html; }
function implied(g){ if(g.total==null||g.spread==null) return null; return {home:Math.max(0,(g.total-g.spread)/2), away:Math.max(0,(g.total+g.spread)/2)}; }
function paceTotal(g){ const vals=[]; [g.away,g.home].forEach(n=>{ const s=stats(n); if(s.gp>=3) vals.push((s.pf+s.pa)/s.gp); else if(team(n).ppg26&&team(n).opp26) vals.push(team(n).ppg26+team(n).opp26); }); return vals.length===2? (vals[0]+vals[1])/2 : null; }
function projScore(g){ const p=proj(g); const pace=paceTotal(g); const tot = g.total!=null? g.total : (pace!=null? Math.min(250,Math.max(200,pace)) : 228); let h=Math.round((tot+p.diff)/2), a=Math.round((tot-p.diff)/2); if(h===a){ if(p.diff>0) h++; else a++; } return {h,a,tot,pace}; }
function starLine(t, g){ const x=topScorer(t.ab); if(!x) return null; const inj=injOf(t.ab,x.p.n); const cur=psById(x.p.id); return {n:x.p.n, line:(inj?inj.status.toLowerCase()+(inj.type?' ('+inj.type.toLowerCase()+')':'')+' · ':'')+psLine(x.s,true)+(cur?'':' last season')}; }
function previewKeys(g){ const a=team(g.away), h=team(g.home); const keys=[]; const add=(tag,text)=>keys.push({tag,text}); const p=proj(g); if(g.other) return keys;
  const qa=starLine(a,g), qh=starLine(h,g); if(qa||qh) add('Stars', [qa?'<b>'+playerLink(a.ab,qa.n)+'</b> ('+esc(tshort(a.ab))+')'+(qa.line?': '+esc(qa.line):''):null, qh?'<b>'+playerLink(h.ab,qh.n)+'</b> ('+esc(tshort(h.ab))+')'+(qh.line?': '+esc(qh.line):''):null].filter(Boolean).join(' &middot; '));
  [a,h].forEach(t=>{ const lg=lastGameBefore(t.ab,g.date); if(!lg||!lg.played||lg.pre) return; const home=lg.home===t.ab; const pf=home?lg.hs:lg.as, pa=home?lg.as:lg.hs; const opp=team(home?lg.away:lg.home); const sp=lg.spread==null?null:(home?lg.spread:-lg.spread); if(sp!=null&&sp<=-8&&pf>pa&&pf-pa<=3) add('Form', 'The '+esc(t.disp)+' were '+Math.abs(sp)+'-point favorites and beat '+esc(tshort(opp.ab))+' by only '+(pf-pa)+'.'); else if(sp!=null&&sp<=-5&&pf<pa) add('Form', 'The '+esc(t.disp)+' lost outright to the '+esc(tshort(opp.ab))+' as '+Math.abs(sp)+'-point favorites.'); else if(sp!=null&&sp>=6&&pf>pa) add('Form', 'The '+esc(t.disp)+' won as '+sp+'-point underdogs at '+esc(tshort(opp.ab))+'.'); else if(pf-pa>=20) add('Form', 'The '+esc(t.disp)+' won by '+(pf-pa)+' last time out against the '+esc(opp.disp)+'.'); });
  if(!g.played){ if(g.b2bA!==g.b2bH) add('Rest', 'The '+esc((g.b2bA?a:h).disp)+' are on the second night of a back-to-back; the '+esc((g.b2bA?h:a).disp)+' '+((g.b2bA?g.restH:g.restA)>=2?'had '+((g.b2bA?g.restH:g.restA)-1)+' day'+(((g.b2bA?g.restH:g.restA)-1)===1?'':'s')+' off':'did not play yesterday')+'. Worth about '+B2B+' points in the model.'); }
  const sa=stats(a.ab), sh=stats(h.ab); if(sa.gp>=3&&sh.gp>=3){ const d=sa.oppg<=sh.oppg?a:h; const s=d===a?sa:sh; if(s.oppg<=108) add('Defense', 'The '+esc(d.disp)+' are allowing '+num1(s.oppg)+' points a game.'); const o=sa.ppg>=sh.ppg?a:h; const so=o===a?sa:sh; if(so.ppg>=120) add('Offense', 'The '+esc(o.disp)+' are scoring '+num1(so.ppg)+' a game.'); }
  const sm=sim(); if(SEASON_ON&&!REG_DONE&&g.counts){ const pa=sm.t[a.ab], ph=sm.t[h.ab]; const bub=[[a,pa],[h,ph]].filter(x=>x[1].po>=0.2&&x[1].po<=0.8); if(bub.length) add('Stakes', bub.map(([t,o],i)=>(i?'the ':'The ')+esc(t.disp)+' are at '+pct1(o.po)+' to make the playoffs ('+pct1(o.top6)+' top six)').join('; ')+'.'); }
  reunions(g).slice(0,1).forEach(x=>add('Reunion', playerLink(x.ab,x.p.n)+' against the '+esc(team(x.opp).disp)+', his team last season.'));
  const mv=moveNote(g); if(mv) add('Line move', mv);
  { const inj=[a,h].flatMap(t=>(INJ[t.ab]||[]).filter(x=>/^(Out|Doubtful)/i.test(x.status)).slice(0,3)); if(inj.length) add('Injuries', inj.map(x=>esc(x.n)+' <span class="dim">('+esc(tshort(x.team))+', '+esc(String(x.status).toLowerCase())+')</span>').join(' · ')); }
  const im=implied(g); const ps=projScore(g); if(im) add('Market', 'The line implies roughly '+esc(tshort(g.home))+' '+num1(im.home)+', '+esc(tshort(g.away))+' '+num1(im.away)+'. This page\'s model has it '+esc(tshort(g.home))+' '+ps.h+', '+esc(tshort(g.away))+' '+ps.a+(p.edge!=null&&Math.abs(p.edge)>=1.5?', leaning '+esc(tshort(p.edge>0?g.home:g.away))+' by '+num1(Math.abs(p.edge))+' against the number':', in line with the market')+'.'); else add('Market', 'No line posted yet. The model projects '+esc(tshort(g.home))+' '+ps.h+', '+esc(tshort(g.away))+' '+ps.a+'.');
  if(ps.pace!=null&&g.total!=null&&Math.abs(ps.pace-g.total)>=8&&sa.gp>=5) add('Pace', 'These two have played in games averaging '+num1(ps.pace)+' total points, against a posted total of '+g.total+'.');
  return keys; }
function storyline(g){ if(g.other) return ''; const a=team(g.away), h=team(g.home); const hand=PREVIEWS[g.id]&&PREVIEWS[g.id].angle; if(hand) return hand.split(/(?<=\.)\s/)[0]; const items=watchItems(g); const txt=x=>unesc(x.text).replace(/\s+/g,' ').trim(); const pick=t=>items.find(x=>x.tag===t); for(const tag of ['Series','Play-in','Rivalry','Stakes','NBA Cup','Opener','Reunion','Rookie','Rematch','Venue','Streak']){ const x=pick(tag); if(x) return txt(x); } const dn=DAYNOTES[g.date]; if(dn&&!g.played&&!g.live){ if(dn.closest===g.id) return 'The closest line on the board today ('+spreadStr(g,{short:true})+').'; if(dn.hi===g.id) return 'The highest total on the board today ('+g.total+').'; } if(g.pre) return 'Preseason: a first look at '+(a.rec26&&h.rec26?'both rotations':'the new rosters')+'.'; const p=proj(g); const fav=p.diff>0?h:a; const mar=Math.abs(p.diff); const x=topScorer(fav.ab); if(p.edge!=null&&Math.abs(p.edge)>=3) return 'The model and the market disagree by '+num1(Math.abs(p.edge))+' points here, leaning '+tshort(p.edge>0?g.home:g.away)+'.'; if(g.spread!=null&&Math.abs(g.spread)<=2.5) return 'Close to a coin flip: '+spreadStr(g,{short:true})+', and the model has '+modelStr(g,{short:true})+'.'; if(mar>=10) return 'The '+fav.disp+' are heavy favorites ('+modelStr(g,{short:true})+')'+(x?'; '+x.p.n+' is the one to watch':'')+'.'; return 'The model has the '+fav.disp+' by '+num1(mar)+(x?', with '+x.p.n+' the name to watch':'')+'.'; }
/* model projection beside what the betting line implies, then the lean against the spread (2026-10-04, as on the college hub) */
function pickHTML(g){ const p=proj(g); const ps=projScore(g); const hand=PREVIEWS[g.id]; const im=implied(g); const fav=p.diff>0?g.home:g.away;
  const col=(lbl,big,sub)=>'<div class="pk2"><div class="eyebrow">'+lbl+'</div>'+big+'<div class="mini">'+sub+'</div></div>';
  const score=(A,H)=>'<div class="scoreproj">'+esc(tshort(g.away))+' '+A+' <span class="dim">&middot;</span> '+esc(tshort(g.home))+' '+H+'</div>';
  let ats='';
  if(g.spread!=null){ const e=p.edge; const who=e>0?g.home:g.away; const mkt=g.spread<0?g.home:g.away; const n=halfStr(Math.abs(g.spread)); let side, conf, cls='line';
    if(Math.abs(e)>=3){ side=tshort(who)+' '+(who===mkt?'-'+n:'+'+n); conf='Strong lean: '+num1(Math.abs(e))+' points off the market'; cls='gold'; }
    else if(Math.abs(e)>=1.5){ side=tshort(who)+' '+(who===mkt?'-'+n:'+'+n); conf='Slight lean: '+num1(Math.abs(e))+' points off the market'; cls='acc'; }
    else { side='Pass'; conf='The market has this priced about right'; }
    ats=col('Against the spread', '<div class="big"><span class="pill '+cls+'">'+esc(side)+'</span></div>', esc(conf)); }
  return '<div class="pick pick2">'+col('Model projection', score(ps.a,ps.h), pct(Math.max(p.pHome,p.pAway))+' '+esc(tshort(fav))+' to win')
    +(im?col('Betting line implies', score(halfStr(im.away),halfStr(im.home)), esc(spreadStr(g,{short:true}))+' &middot; total '+g.total):col('Betting line', '<div class="scoreproj dim">Not posted yet</div>', 'the model goes it alone for now'))
    +ats+(hand&&hand.pick?'<div class="pnote"><div class="eyebrow">The call</div>'+esc(hand.pick)+'</div>':'')+'</div>'; }
/* the story line up top, the numbers next, then each side's last game and the keys as aligned rows (2026-10-04) */
function previewHTML(g){ const a=team(g.away), h=team(g.home); const hand=PREVIEWS[g.id]; const lede=hand&&hand.angle?hand.angle:storyline(g); const showPick=!(g.pre||g.other);
  let keys=previewKeys(g); if(showPick) keys=keys.filter(k=>k.tag!=='Market');
  /* stakes and injuries already in "What to watch" are not repeated as keys */
  const wt=new Set(watchItems(g).map(it=>it.tag)); keys=keys.filter(k=>!(/^(Stakes|Injuries)$/.test(k.tag)&&wt.has(k.tag)));
  return '<div class="card pv pv2"><div class="hd"><h3>Game preview</h3><span class="mini">'+esc(fmtDate(g.date))+' &middot; '+esc(kick(g))+(g.tv?' &middot; '+esc(tvShort(g.tv)):'')+'</span></div><div class="bd">'
    +'<p class="pv-lede'+(hand&&hand.angle?'':' gen')+'">'+esc(lede)+'</p>'+(showPick?pickHTML(g):'')
    +'<div class="pv-sec">Last time out</div><div class="pvgrid">'+lastOutHTML(a,g)+lastOutHTML(h,g)+'</div>'
    +(keys.length?'<div class="pv-sec">Keys to the game</div>'+keyRowsHTML(keys.map(k=>({tag:k.tag,text:k.text,cls:TAGCLS[k.tag]}))):'')+'</div></div>'; }
const halfStr = x => { const r=Math.round(x*2)/2; return Number.isInteger(r)?String(r):r.toFixed(1); };
const pvTxt = s => unesc(String(s||'')).replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
function keyRowsHTML(list){ return '<div class="pv-keys">'+list.map(k=>'<div class="pkey"><div class="pkey-t"><span class="pill '+(k.cls||'line')+'">'+esc(k.tag)+'</span></div><div class="pkey-x">'+k.text+'</div></div>').join('')+'</div>'; }
function recapHTML(g){ const a=team(g.away), h=team(g.home); const hl=headlineFor(g); const la=leadersHTML(g,a.ab), lh=leadersHTML(g,h.ab); const b=boxFor(g); if(!hl&&!la&&!lh&&!b) return ''; return '<div class="card pv"><div class="hd"><h3>How it went</h3><span class="mini">final '+g.as+'-'+g.hs+(g.ot?' ('+(g.ot>1?g.ot:'')+'OT)':'')+(g.spread!=null?' &middot; '+esc(spreadStr(g,{short:true})):'')+'</span></div><div class="bd">'+(hl?'<div class="angle">'+esc(hl)+'</div>':'')+(g.als.length&&!boxFor(g)?linescoreHTML(g):'')+'<div class="pvgrid">'+[a,h].map(t=>{ const L=t===a?la:lh; return '<div class="lo"><div class="lo-t">'+chip(t.ab)+'<span class="mini"> '+(t===a?g.as:g.hs)+' points</span></div>'+boxLineHTML(g,t.ab)+(L||'<div class="mini">No stat leaders recorded.</div>')+'</div>'; }).join('')+'</div></div></div>'; }
function pcard(g){ const a=team(g.away), h=team(g.home); const p=proj(g); const ps=projScore(g); const hand=PREVIEWS[g.id]; const blurb = hand&&hand.angle ? hand.angle : storyline(g); const e=p.edge; return '<a class="card pcard" href="#/game/'+g.id+'" style="border-top-color:'+uiColor(h)+'"><div class="bd"><div class="wm">'+esc(a.disp)+' <span class="dim">'+(g.neutral?'vs':'at')+'</span> '+esc(h.disp)+'</div><div class="wt">'+esc(DOW[dowOf(g.date)])+' '+esc(kick(g))+(g.tv?' &middot; '+esc(tvShort(g.tv)):'')+(g.spread!=null?' &middot; '+esc(spreadStr(g,{short:true}))+(g.total!=null?' &middot; o/u '+g.total:''):' &middot; no line')+'</div><div class="pc-row"><span><span class="eyebrow">Model</span> '+esc(tshort(a.ab))+' '+ps.a+', '+esc(tshort(h.ab))+' '+ps.h+'</span>'+(e!=null?(Math.abs(e)>=3?'<span class="pill gold">':Math.abs(e)>=1.5?'<span class="pill acc">':'<span class="pill line">')+(Math.abs(e)<1.5?'Priced right':'Lean '+esc(tshort(e>0?g.home:g.away))+' '+sgn(Math.abs(e)))+'</span>':'')+'</div><div class="wh">'+esc(blurb)+'</div></div></a>'; }
function renderPreviews(d){ setNav('previews'); d=nearestDate(d); const gs=G.filter(g=>g.date===d&&!g.other).map(g=>({g,s:interest(g)+(g.spread!=null?0.5:0)})).sort((x,y)=>y.s-x.s).map(x=>x.g); const upcoming=gs.filter(g=>!g.played); const done=gs.filter(g=>g.played); const lines=upcoming.filter(g=>g.spread!=null).length;
  let html='<div class="page-head"><div><div class="eyebrow">Previews</div><h1>'+esc(fmtDateLong(d))+'</h1><div class="mini" style="margin-top:4px"><a href="#/scores/'+d+'">&lsaquo; Scoreboard</a>'+(done.length>=2?' · <a href="#/digest/'+d+'">Night in review &rsaquo;</a>':'')+'</div><div class="sub">'+(upcoming.length? upcoming.length+' game'+(upcoming.length>1?'s':'')+' still to play, '+lines+' with a posted line. Ranked by how interesting they look: stakes, closeness, storylines and ratings. Each card opens the full preview with the last game, keys to the game and the model\'s call.' : 'Every game is final. Headlines and stat leaders from each one.')+'</div></div>'+dateStrip(d,'#/previews/')+'</div>';
  if(upcoming.length){ const top=upcoming.slice(0,6); html+='<div class="sec"><h2>Marquee</h2><span class="muted">the games to plan the night around</span></div><div class="grid g2">'+top.map(g=>pcard(g)).join('')+'</div>'; const rest=upcoming.slice(6); if(rest.length){ html+='<div class="sec"><h2>The rest of the slate</h2><span class="muted">'+rest.length+' more, most interesting first</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th>Matchup</th><th>Tip</th><th>Line</th><th class="r">Model</th><th class="r">Edge</th><th>Projected</th><th>One thing</th></tr></thead><tbody>'+rest.map(g=>{ const ps=projScore(g); return '<tr class="click" data-href="#/game/'+g.id+'"><td>'+chip(g.away,{short:true})+' <span class="dim">'+(g.neutral?'vs':'at')+'</span> '+chip(g.home,{short:true})+'</td><td class="small nw">'+esc(kick(g))+(g.tv?' <span class="dim">'+esc(tvShort(g.tv))+'</span>':'')+'</td><td class="nw">'+esc(spreadStr(g,{short:true}))+(g.total!=null?' <span class="dim">o/u '+g.total+'</span>':'')+'</td><td class="r nw">'+esc(modelStr(g,{short:true}))+'</td><td class="r">'+edgeCell(g)+'</td><td class="small nw">'+esc(tshort(g.away))+' '+ps.a+', '+esc(tshort(g.home))+' '+ps.h+'</td><td class="small one">'+esc(storyline(g))+'</td></tr>'; }).join('')+'</tbody></table></div>'; } }
  if(done.length){ html+='<div class="sec"><h2>'+(upcoming.length?'Already final':'Results')+'</h2><span class="muted">'+done.length+' game'+(done.length>1?'s':'')+'</span></div><div class="grid g2">'+done.map(g=>{ const hl=headlineFor(g); const c=covered(g,'home'); return '<a class="card pcard" href="#/game/'+g.id+'" style="border-top-color:'+uiColor(team(g.home))+'"><div class="bd"><div class="wm"><span class="'+(g.as>g.hs?'rw':'rl')+'">'+esc(tshort(g.away))+' '+g.as+'</span> <span class="dim">'+(g.neutral?'vs':'at')+'</span> <span class="'+(g.hs>g.as?'rw':'rl')+'">'+esc(tshort(g.home))+' '+g.hs+'</span>'+(g.ot?' <span class="dim">'+(g.ot>1?g.ot:'')+'OT</span>':'')+'</div><div class="wt"><b>'+esc(tshort(g.as>g.hs?g.away:g.home))+' by '+Math.abs(g.as-g.hs)+'</b> &middot; '+(g.spread!=null?esc(spreadStr(g,{short:true}))+' &middot; '+(c==='P'?'push':(c==='W'?esc(tshort(g.home)):esc(tshort(g.away)))+' covered'):'no line')+'</div><div class="wh">'+esc(hl||unesc(hook(g)))+'</div></div></a>'; }).join('')+'</div>'; }
  if(!gs.length) html+='<div class="note">No games on this date.</div>';
  view.innerHTML=html; }
function renderGame(id){ const g=GI[id]; if(!g){ const ph=PLACEHOLDERS.find(p=>p.id===id); view.innerHTML='<div class="note">'+(ph?esc(ph.note||'This game')+' on '+esc(fmtDateLong(ph.date))+' is not set yet. ':'Game not found. ')+'<a href="#/scores">Back to the scoreboard.</a></div>'; return; } setNav('scores'); const a=team(g.away), h=team(g.home); const p=proj(g); const sa=a.other?null:stats(a.ab), sh=h.other?null:stats(h.ab);
  let html=backBar('#/scores/'+g.date, '<a href="#/scores/'+g.date+'">'+esc(fmtDateLong(g.date))+'</a>'+(gameTag(g)?' · '+esc(gameTag(g)):''));
  const side=(t,rec,home)=>'<div class="side'+(home?' home':'')+'">'+(t.other?mono(t):'<a class="monolink" href="#/team/'+enc(t.ab)+'" title="'+esc(t.full)+' team page">'+mono(t)+'</a>')+'<div><div class="nm">'+(t.other?esc(t.full):'<a href="#/team/'+enc(t.ab)+'">'+esc(t.full)+'</a>')+'</div><div class="rec">'+rec+'</div>'+(t.other?'':'<div class="mini"><a href="#/team/'+enc(t.ab)+'">Team page &rsaquo;</a></div>')+'</div></div>';
  const recOf=t=>t.other?'':(g.pre?esc(t.div||'')+' · rating '+sgn(t.rating):(IS_PLAYOFF(g)&&standingsNow().seedOf[t.ab]?ordinal(standingsNow().seedOf[t.ab])+' seed · ':'')+recStr(t.ab)+' · '+esc(t.div)+' · rating '+sgn(t.rating));
  const gp=(!g.played&&!g.live&&p&&!a.other&&!h.other)?JSHViz.pre(p.pHome):{cls:'',st:''};   /* 12-23: before tip-off the header shows each side’s win chance (phones) */
  html+='<div class="ghead hero'+(g.live?' live':g.played?' final':'')+gp.cls+'" style="'+gheadStyle(a,h)+gp.st+'">'+(logoOf(a)?'<img class="ghead-wm l" src="'+logoOf(a).wm+'" alt="">':'')+(logoOf(h)?'<img class="ghead-wm r" src="'+logoOf(h).wm+'" alt="">':'')+side(a,recOf(a),false)+'<div class="mid">'+(g.played?'<div class="sc">'+scoreSpan(g,'a',g.as,g.as>g.hs?'w':'l')+' – '+scoreSpan(g,'h',g.hs,g.hs>g.as?'w':'l')+'</div><div class="when">Final'+(g.ot?' / '+(g.ot>1?g.ot:'')+'OT':'')+' · <b>'+esc(tshort(g.as>g.hs?g.away:g.home))+'</b> by '+Math.abs(g.as-g.hs)+'</div>':g.live?'<div class="sc">'+scoreSpan(g,'a',g.as)+' - '+scoreSpan(g,'h',g.hs)+'</div><div class="when"><span class="livedot"></span>'+esc(g.clk||'In progress')+'</div>':'<div class="sc" style="font-size:30px">'+esc(kick(g))+' <span class="tzl">'+tzInfo().lbl+'</span></div><div class="when">'+esc(g.tv||localTv(g,g.home)||'Local TV · NBA League Pass')+'</div>')+'<div class="when">'+esc(venue(g))+'</div>'+(g.series?'<div class="when"><b>'+esc(g.series)+'</b></div>':'')+'</div>'+side(h,recOf(h),true)+'</div>';
  html+=bbCardHTML(g, LIVE.sum[g.id], BBA);
  if(!g.pre&&!g.other){ const fav = p.diff>0?h:a; html+='<div class="grid g6" style="margin-top:14px">'+tile(g.played?'Closing spread':'Spread', spreadStr(g,{short:true}), g.src?('source: '+g.src):'no line posted')+tile('Total', g.total??'—', g.played?((g.as+g.hs)+' scored'+(g.total!=null?' → '+(ouResult(g)==='O'?'over':ouResult(g)==='U'?'under':'push'):'')):'over / under')+tile('Moneyline', g.mlA!=null?mlStr(g.mlA)+' / '+mlStr(g.mlH):'—', tshort(g.away)+' / '+tshort(g.home))+tile('Model line', modelStr(g,{short:true}), 'ratings + '+(g.neutral?'no home court':HCA+' home court')+(g.b2bA||g.b2bH?' + rest':'')+((p.outH||p.outA)?' + injuries':''))+tile(g.played?'Pregame win prob.':'Win probability', pct(Math.max(p.pHome,p.pAway))+' '+tshort((p.pHome>=0.5?h:a).ab), g.spread!=null?'market implied '+pct(Math.max(p.mktPHome,1-p.mktPHome)):'')+(g.live? tile('Live score', g.as+'-'+g.hs, LIVE.last?'updating live':'when this page was built') : tile('Edge', p.edge!=null? (Math.abs(p.edge)<0.05?'None':tshort(p.edge>0?g.home:g.away)+' '+sgn(Math.abs(p.edge))) : '—', p.edge!=null?(g.played?'model vs closing line':Math.abs(p.edge)>=3?'strong lean':Math.abs(p.edge)>=1.5?'slight lean':'model agrees with market'):'needs a posted line'))+'</div>'; }
  if(g.played||g.live){ const lc=liveCardHTML(g); html+=woHTML(g)+(lc?'<div style="margin-top:14px">'+lc+'</div>':'')+boxScoreHTML(g)+gameDetailSlot(g); }
  if(g.other){ view.innerHTML=html+'<div class="note" style="margin-top:14px">A preseason exhibition against a club from outside the NBA.</div>'; return; }
  html+='<div class="grid gside" style="margin-top:14px"><div class="gmain">'+articleHTML(g)+injSinceHTML(g)+(g.played?recapHTML(g):(g.live?'':previewHTML(g)))+watchHTML(g)+(g.played?'':matchupHTML(g))+(g.pre?'':'<div class="card" style="margin-top:14px"><div class="hd"><h3>The read</h3></div><div class="bd">'+narrative(g)+'</div></div>')+'</div><div class="gaside">'+(g.played?'':lineMoveHTML(g))+(g.played?'':gameInjuryHTML(g))+h2hHistoryHTML(g)+betButtonsHTML(g)+'<div class="card"><div class="hd"><h3>Head to head</h3><div class="legend"><span><i style="background:var(--s2)"></i>'+esc(a.disp)+'</span><span><i style="background:var(--s1)"></i>'+esc(h.disp)+'</span></div></div><div class="bd">'+compareHTML(a,h,sa,sh)+'</div></div><div class="card"><div class="hd"><h3>Form</h3><span class="mini">last five</span></div><div class="bd">'+formHTML(a)+formHTML(h)+'</div></div></div></div>';
  if(!g.played&&(depthOf(a.ab)||depthOf(h.ab))){ html+='<div class="sec"><h2>Projected starters</h2><span class="muted">from each depth chart, injuries flagged</span></div><div class="grid g2">'+lineupCard(a)+lineupCard(h)+'</div>'; }
  view.innerHTML=html; loadGameDetail(g); }
function narrative(g){ const a=team(g.away), h=team(g.home); const p=proj(g); const parts=[]; const fav=p.diff>0?h:a; const rest=(g.b2bA||g.b2bH)?' and '+(g.b2bA&&g.b2bH?'both teams on a back-to-back':'the '+esc((g.b2bA?a:h).disp)+' on the second night of a back-to-back'):'';
  parts.push('<p>On ratings alone, the <b>'+esc(fav.disp)+'</b> are '+num1(Math.abs(p.diff))+' points better here'+(g.neutral?' on a neutral floor':(fav===h?' with home court counted':' even after giving the '+esc(h.disp)+' '+HCA+' points for home court'))+rest+', which works out to a '+pct(Math.max(p.pModel!=null?p.pModel:p.pHome,1-(p.pModel!=null?p.pModel:p.pHome)))+' chance to win.</p>');
  { const w=outWords(g); if(w) parts.push('<p><b>'+(g.played?'Missing that night':'Who\'s out')+':</b> '+w.charAt(0).toUpperCase()+w.slice(1)+(g.played?' The model counted that.':' That is already in the numbers above; a player listed day-to-day counts as partly out.')+'</p>'); }
  if(g.live) parts.unshift('<p><b>This game is underway.</b> It stood '+g.as+'-'+g.hs+' when the page last updated, so the numbers below are the pregame picture.</p>');
  if(g.spread!=null && !g.played && !g.live){ const e=p.edge; const who=e>0?h:a; if(Math.abs(e)<1.5) parts.push('<p>The market has it about the same ('+esc(spreadStr(g))+'). No real disagreement.</p>'); else parts.push('<p>The market says '+esc(spreadStr(g))+'. This page\'s model leans <b>'+esc(who.disp)+'</b> by '+num1(Math.abs(e))+' points relative to that number'+(Math.abs(e)>=3?', which is a meaningful gap':', a modest gap')+'. The model counts who is on the injury report, but late scratches and rest nights still move lines after this page is built.</p>'); }
  if(g.played){ const m=g.hs-g.as; const w=m>0?h:a; parts.push('<p>The <b>'+esc(w.disp)+'</b> won by '+Math.abs(m)+(g.ot?' in '+(g.ot>1?g.ot+' overtimes':'overtime'):'')+'. '+(g.spread!=null?('Against the closing line ('+esc(spreadStr(g))+'), '+(covered(g,'home')==='P'?'it was a push':'the '+(covered(g,'home')==='W'?esc(h.disp):esc(a.disp))+' covered')+'. '):'')+(p.diff!==0?'The model had '+esc(modelStr(g))+', so it '+((p.diff>0)===(m>0)?'picked the winner':'was on the wrong side')+'.':'')+'</p>'); }
  const sa=stats(a.ab), sh=stats(h.ab); const bits=[]; if(sa.gp&&sh.gp){ bits.push('The '+esc(a.disp)+' are scoring '+num1(sa.ppg)+' and allowing '+num1(sa.oppg)+'; the '+esc(h.disp)+' are scoring '+num1(sh.ppg)+' and allowing '+num1(sh.oppg)+'.'); } else if(a.ppg26&&h.ppg26) bits.push('Last season the '+esc(a.disp)+' scored '+num1(a.ppg26)+' and allowed '+num1(a.opp26)+' a game; the '+esc(h.disp)+' '+num1(h.ppg26)+' and '+num1(h.opp26)+'.');
  const sosA=SOS_RANK[a.ab], sosH=SOS_RANK[h.ab]; if(sosA&&sosH&&SEASON_ON) bits.push('Schedule strength: '+esc(a.disp)+' #'+sosA+', '+esc(h.disp)+' #'+sosH+' of 30.'); if(!REG_DONE&&g.counts){ const sm=sim(); bits.push('Playoff odds today: '+esc(a.disp)+' '+pct1(sm.t[a.ab].po)+', '+esc(h.disp)+' '+pct1(sm.t[h.ab].po)+'.'); } if(bits.length) parts.push('<p>'+bits.join(' ')+'</p>'); return parts.join(''); }
function compareHTML(a,h,sa,sh){ const rows=[]; const add=(k,va,vh,fmt,hi,base)=>rows.push({k,va,vh,fmt:fmt||(x=>x==null?'—':String(x)),hi:hi!==false,base}); add('Power rating',a.rating,h.rating,x=>sgn(x),true,'rating'); add('Record',sa?sa.w:null,sh?sh.w:null,(x,t)=>t?t.w+'-'+t.l:'—'); if(sa&&sh&&sa.gp&&sh.gp){ add('Points / game',sa.ppg,sh.ppg,x=>num1(x)); add('Allowed / game',sa.oppg,sh.oppg,x=>num1(x),false); add('Avg margin',sa.margin,sh.margin,x=>sgn(x),true,'rating'); add('ATS',sa.ats.w,sh.ats.w,(x,t)=>t?t.ats.w+'-'+t.ats.l:'—'); } else { add(PREV_LABEL+' record',a.rec26?+a.rec26.split('-')[0]:null,h.rec26?+h.rec26.split('-')[0]:null,(x,t)=>x==null?'—':x+'-'+(GAMES-x)); }
  const av=(ab,k)=>{ const x=teamAdv(ab); return x?x[k]:null; }; add('Off. rating',av(a.ab,'ortg'),av(h.ab,'ortg'),x=>x==null?'—':num1(x)); add('Def. rating',av(a.ab,'drtg'),av(h.ab,'drtg'),x=>x==null?'—':num1(x),false); add('Net rating',av(a.ab,'net'),av(h.ab,'net'),x=>x==null?'—':sgn(x),true,'rating'); add('Pace',av(a.ab,'pace'),av(h.ab,'pace'),x=>x==null?'—':num1(x)); add('Effective FG %',av(a.ab,'efg'),av(h.ab,'efg'),x=>x==null?'—':fpct(x)); add('Turnover %',av(a.ab,'tov'),av(h.ab,'tov'),x=>x==null?'—':fpct(x),false);
  add('Proj. record',sa?sa.projW:null,sh?sh.projW:null,(x,t)=>t?Math.round(t.projW)+'-'+Math.round(t.projL):'—'); try{ const sm=sim(); add('Playoff odds',sm.t[a.ab].po,sm.t[h.ab].po,x=>x==null?'—':pct1(x),true,'p'); }catch(e){}
  let html='<div class="cmp">'; rows.forEach(r=>{ const va=r.va, vh=r.vh; let wa=0,wh=0; if(va!=null&&vh!=null){ const f=v=>{ const lo=Math.min(va,vh), hiV=Math.max(va,vh); const base = r.base==='rating' ? (v+15)/30 : r.base==='p' ? v : (r.hi===false ? (v>0 ? lo/v : 1) : (v/(hiV||1))); return Math.max(0.06,Math.min(1,base)); }; wa=f(va); wh=f(vh); } html+='<div class="rowv a"><span class="v">'+esc(r.fmt(va,sa))+'</span><div class="b a" style="flex:1"><span style="width:'+(wa*100)+'%"></span></div></div><div class="k">'+esc(r.k)+'</div><div class="rowv h"><div class="b h" style="flex:1"><span style="width:'+(wh*100)+'%"></span></div><span class="v">'+esc(r.fmt(vh,sh))+'</span></div>'; }); html+='</div><div class="mini" style="margin-top:6px">Efficiency, pace and shooting: '+esc(TSTAT_LABEL)+'.</div>'; return html; }
function formHTML(t){ if(t.other) return ''; const s=stats(t.ab); let html='<div style="margin:6px 0 12px"><div><b>'+esc(t.disp)+'</b> <span class="muted">'+recStr(t.ab)+' · '+s.ats.w+'-'+s.ats.l+' ATS · L10 '+esc(s.l10)+'</span></div>'; if(!s.played.length) html+='<div class="mini">No games played yet. Opens '+(s.upcoming[0]?(s.upcoming[0].g.home===t.ab?'vs ':'at ')+esc(tshort(s.upcoming[0].g.home===t.ab?s.upcoming[0].g.away:s.upcoming[0].g.home))+' on '+esc(fmtDate(s.upcoming[0].g.date,false)):'')+'.</div>'; s.played.slice(-5).reverse().forEach(g=>{ const home=g.home===t.ab; const opp=team(home?g.away:g.home); const pf=home?g.hs:g.as, pa=home?g.as:g.hs; html+='<div class="mini"><a href="#/game/'+g.id+'">'+(pf>pa?'<span class="pos">W</span>':'<span class="neg">L</span>')+' '+pf+'-'+pa+' '+(home?'vs':'at')+' '+esc(tshort(opp.ab))+'</a> '+(g.spread!=null?'<span class="dim">('+esc(spreadStr(g,{short:true}))+')</span> ':'')+pillATS(covered(g,home?'home':'away'))+'</div>'; }); return html+'</div>'; }
function lineupCard(t){ const st=startersOf(t.ab); if(!st.length) return '<div class="card"><div class="hd"><h3>'+esc(t.disp)+'</h3></div><div class="bd mini">Depth chart not available.</div></div>'; let html='<div class="card"><div class="hd"><h3>'+esc(t.disp)+'</h3><a class="mini" href="#/team/'+enc(t.ab)+'#s-depth">full depth chart</a></div><div class="bd">'; st.forEach(p=>{ html+=playerLine(p,{label:p.slot}); }); return html+'</div></div>'; }
function renderCompare(an, bn){ setNav('compare'); const list=TEAMS.slice().sort((x,y)=>x.full.localeCompare(y.full)); const a=T[norm(an||'')]||T[favAb()]||POWER[0], b=T[norm(bn||'')]||(POWER[0]===a?POWER[1]:POWER[0]); let html='<div class="page-head"><div><div class="eyebrow">Compare</div><h1>Head to head, any two teams</h1><div class="sub">A projected line for any matchup, plus the numbers side by side. Home court counts for the team you put second; the neutral number ignores it.</div></div></div>'; const sel=(id,cur)=>'<select id="'+id+'" style="min-width:220px">'+list.map(t=>'<option value="'+t.ab+'"'+(t.ab===cur.ab?' selected':'')+'>'+esc(t.full)+'</option>').join('')+'</select>'; html+='<div class="toolbar">'+sel('cmp-a',a)+'<span class="dim">at</span>'+sel('cmp-b',b)+'<button class="btn primary" id="cmp-go">Compare</button></div>'; const diff=b.rating-a.rating+HCA, nd=b.rating-a.rating; const ph=cdf(diff/SD), pn=cdf(nd/SD); const fav=diff>0?b:a, favN=nd>0?b:a; const sa=stats(a.ab), sb=stats(b.ab);
  html+='<div class="grid g4" style="margin-bottom:14px">'+tile('At '+tshort(b.ab), tshort(fav.ab)+' -'+num1(Math.abs(diff)), pct(Math.max(ph,1-ph))+' to win')+tile('Neutral floor', tshort(favN.ab)+' -'+num1(Math.abs(nd)), pct(Math.max(pn,1-pn))+' to win')+tile('Best of seven', tshort((b.rating>=a.rating?b:a).ab), pct(seriesProb(b.rating>=a.rating?b.ab:a.ab, b.rating>=a.rating?a.ab:b.ab))+' with home court')+tile('Records', recStr(a.ab)+' / '+recStr(b.ab), 'this season')+'</div>';
  html+='<div class="grid gside"><div><div class="card"><div class="hd"><h3>Side by side</h3><div class="legend"><span><i style="background:var(--s2)"></i>'+esc(a.disp)+'</span><span><i style="background:var(--s1)"></i>'+esc(b.disp)+'</span></div></div><div class="bd">'+compareHTML(a,b,sa,sb)+'</div></div>'; const gs=seriesAll(a.ab,b.ab); if(gs.length){ const rec=seriesRecord(gs,b.ab); html+='<div class="card" style="margin-top:14px"><div class="hd"><h3>They have met</h3><span class="mini">'+gs.length+' time'+(gs.length>1?'s':'')+' in the last four seasons</span></div><div class="bd"><div class="lo-r" style="margin-bottom:6px">'+(rec.w===rec.l?'Even at '+rec.w+'-'+rec.l:(rec.w>rec.l?esc(b.disp)+' lead '+rec.w+'-'+rec.l:esc(a.disp)+' lead '+rec.l+'-'+rec.w))+'</div>'+gs.slice(0,8).map(x=>{ const w=x.hs>x.as?team(x.home):team(x.away); return '<div class="mini"><span class="k" style="display:inline-block;width:74px">'+esc(fmtDate(x.date,false))+' \''+String(x.date).slice(2,4)+'</span><b>'+esc(tshort(w.ab))+'</b> '+Math.max(x.hs,x.as)+'-'+Math.min(x.hs,x.as)+(x.stype===3?' <span class="pill gold">'+esc((x.note||'playoffs').replace(/ - Game \d+$/,''))+'</span>':'')+'</div>'; }).join('')+'</div></div>'; }
  html+='</div><div>'+ratingChartHTML(a.ab)+ratingChartHTML(b.ab)+'</div></div>'; view.innerHTML=html; const go=()=>{ location.hash='#/compare/'+enc($('#cmp-a').value)+'/'+enc($('#cmp-b').value); }; $('#cmp-go').onclick=go; $('#cmp-a').onchange=go; $('#cmp-b').onchange=go; }

/* ---------- nightly digest ---------- */
function digestDate(){ const done=[...new Set(G.filter(g=>g.played&&!g.other).map(g=>g.date))].sort(); return done[done.length-1]||CUR_DATE; }
function renderDigest(dd){ setNav('digest'); const days=[...new Set(G.filter(g=>g.played&&!g.other).map(g=>g.date))].sort(); const d=days.includes(dd)?dd:digestDate(); const gs=G.filter(g=>g.date===d&&g.played&&!g.other); const withLine=gs.filter(g=>g.spread!=null);
  let html='<div class="page-head"><div><div class="eyebrow">Night in review</div><h1>'+esc(fmtDateLong(d))+'</h1><div class="sub">Written from the final scores and box scores: the upsets, the big nights, how the ratings moved and, at the bottom, how the market and this page\'s model came out.</div></div>'+(days.length?dateStripFrom(days,d,'#/digest/'):'')+'</div>';
  if(!gs.length){ view.innerHTML=html+'<div class="note">No finals yet on '+esc(fmtDateLong(d))+'. The digest writes itself as games finish.</div>'; return; }
  const dogWins=withLine.filter(g=>{ const homeFav=g.spread<0; const homeWon=g.hs>g.as; return Math.abs(g.spread)>=5 && homeFav!==homeWon; }).sort((a,b)=>Math.abs(b.spread)-Math.abs(a.spread));
  const cover=g=>{ const m=(g.hs-g.as)+g.spread; return {m, side:m>0?g.home:g.away}; }; const blowouts=withLine.slice().sort((a,b)=>Math.abs(cover(b).m)-Math.abs(cover(a).m)); const totals=gs.filter(g=>g.total!=null); const overs=totals.filter(g=>g.as+g.hs>g.total).length, unders=totals.filter(g=>g.as+g.hs<g.total).length; const favCover=withLine.filter(g=>{ const c=cover(g); return c.m!==0 && ((g.spread<0)===(c.side===g.home)); }).length;
  const pre=fitRatings(addDays(d,-1)); const preEdge=g=>{ const rh=pre[g.home], ra=pre[g.away]; if(rh==null||ra==null) return null; let diff=rh-ra+(g.neutral?0:HCA); if(g.b2bH) diff-=B2B; if(g.b2bA) diff+=B2B; return diff+g.spread; };
  const model=withLine.filter(g=>!g.pre).map(g=>({g,e:preEdge(g)})).filter(x=>x.e!=null&&Math.abs(x.e)>=1.5).map(({g,e})=>{ const pick=e>0?g.home:g.away; const c=cover(g); return {g,pick,hit:c.m===0?null:c.side===pick,edge:Math.abs(e)}; }); const mw=model.filter(x=>x.hit===true).length, ml=model.filter(x=>x.hit===false).length; const best=model.filter(x=>x.hit).sort((a,b)=>b.edge-a.edge)[0], worst=model.filter(x=>x.hit===false).sort((a,b)=>b.edge-a.edge)[0];
  const suWins=gs.filter(g=>!g.pre).filter(g=>{ const rh=pre[g.home], ra=pre[g.away]; const df=rh-ra+(g.neutral?0:HCA); return (df>0)===(g.hs>g.as); }).length; const suN=gs.filter(g=>!g.pre).length;
  const hi=gs.slice().sort((a,b)=>(b.as+b.hs)-(a.as+a.hs))[0]; const close=gs.slice().sort((a,b)=>Math.abs(a.hs-a.as)-Math.abs(b.hs-b.as))[0]; const ots=gs.filter(g=>g.ot);
  const now=fitRatings(d); const movers=TEAMS.filter(t=>gs.some(g=>g.home===t.ab||g.away===t.ab)).map(t=>({t, d:now[t.ab]-pre[t.ab]})).sort((a,b)=>b.d-a.d); const nowRank={}; TEAMS.map(t=>t.ab).sort((x,y)=>now[y]-now[x]).forEach((ab,i)=>nowRank[ab]=i+1);
  const card=(title,sub,body)=>'<div class="card"><div class="hd"><h3>'+title+'</h3>'+(sub?'<span class="mini">'+sub+'</span>':'')+'</div><div class="bd">'+body+'</div></div>';
  const dgr=o=>'<div class="dgr'+(o.href?' click':'')+'"'+(o.href?' data-href="'+o.href+'"':'')+'><span class="who">'+(o.k?'<span class="k">'+esc(o.k)+'</span>':'')+o.who+'</span><span class="val">'+(o.val||'')+'</span><span class="meta">'+(o.meta||'')+'</span></div>';
  const wrap=rows=>rows.length?'<div class="dgl">'+rows.join('')+'</div>':'';
  const winOf=g=>team(g.hs>g.as?g.home:g.away), loseOf=g=>team(g.hs>g.as?g.away:g.home);
  const scoreOf=g=>Math.max(g.as,g.hs)+'-'+Math.min(g.as,g.hs)+(g.ot?' '+(g.ot>1?g.ot:'')+'OT':'');
  const res=g=>esc(tshort(winOf(g).ab))+' '+scoreOf(g)+' over '+esc(tshort(loseOf(g).ab));
  html+='<div class="grid g4" style="margin-bottom:14px">'+tile('Games', String(gs.length), withLine.length+' had a posted line')+tile('Upsets', String(dogWins.length), 'underdogs of 5 or more that won')+(hi?tile('Highest scoring', (hi.as+hi.hs)+' pts', tshort(hi.away)+' at '+tshort(hi.home)):'')+(close?tile('Closest finish', Math.abs(close.hs-close.as)+' pt'+(Math.abs(close.hs-close.as)===1?'':'s'), tshort(close.away)+' at '+tshort(close.home)):'')+'</div>';
  /* the big individual nights, from the box scores (or ESPN's per-game leaders when a box is missing) */
  const perf=[]; gs.forEach(g=>{ const b=boxFor(g); if(b){ ['A','H'].forEach(sd=>(b.players[sd]||[]).forEach(p=>{ const ab=sd==='A'?g.away:g.home; const pts=bnum(bstat(p,'PTS')), reb=bnum(bstat(p,'REB')), ast=bnum(bstat(p,'AST')); const dd=isDoubleDouble(p); const score=pts+1.2*reb+1.5*ast+bnum(bstat(p,'STL'))*2+bnum(bstat(p,'BLK'))*2+(dd>=3?15:dd===2?4:0); perf.push({g,ab,p,score,dd,line:statLineOf(p)}); })); } else { const L=LEADERS[g.id]||[]; L.filter(x=>x.cat==='points').forEach(x=>{ perf.push({g,ab:x.team,p:{n:x.n},score:bnum(x.v),dd:0,line:x.v}); }); } });
  const bigs=perf.sort((a,b)=>b.score-a.score).slice(0,6);
  html+='<div class="grid g2">';
  html+=card('Big nights', 'the best stat lines', bigs.length?wrap(bigs.map(x=>dgr({href:'#/game/'+x.g.id, k:x.dd>=3?'Triple-double':x.dd===2?'Double-double':'', who:chipLogo(x.ab)+playerLink(x.ab,x.p.n), val:esc(x.line.split(',')[0]), meta:esc(x.line)+' · '+res(x.g)}))):'<div class="mini">No box scores yet.</div>');
  html+=card('Biggest upsets', dogWins.length+' underdog'+(dogWins.length===1?'':'s')+' of 5 or more won', dogWins.length?wrap(dogWins.slice(0,5).map(g=>dgr({href:'#/game/'+g.id, who:chip(winOf(g).ab,{short:true}), val:scoreOf(g), meta:'over '+esc(tshort(loseOf(g).ab))+' · closing line '+esc(spreadStr(g,{short:true}))}))):'<div class="mini">Chalk held: no underdog of five or more won.</div>');
  html+='</div><div class="grid g2" style="margin-top:14px">';
  { const rows=[]; if(hi) rows.push(dgr({href:'#/game/'+hi.id, k:'Highest scoring', who:chip(winOf(hi).ab,{short:true}), val:(hi.as+hi.hs)+' pts', meta:res(hi)})); if(close) rows.push(dgr({href:'#/game/'+close.id, k:'Closest finish', who:chip(winOf(close).ab,{short:true}), val:'by '+Math.abs(close.hs-close.as), meta:res(close)})); if(ots.length) rows.push(dgr({href:'#/game/'+ots[0].id, k:'Overtime', who:chip(winOf(ots[0]).ab,{short:true}), val:scoreOf(ots[0]), meta:res(ots[0])+(ots.length>1?' · plus '+(ots.length-1)+' more':'')})); const blow=gs.slice().sort((a,b)=>Math.abs(b.hs-b.as)-Math.abs(a.hs-a.as))[0]; if(blow&&Math.abs(blow.hs-blow.as)>=20) rows.push(dgr({href:'#/game/'+blow.id, k:'Blowout', who:chip(winOf(blow).ab,{short:true}), val:'by '+Math.abs(blow.hs-blow.as), meta:res(blow)})); html+=card('Odds and ends', 'the night in a few lines', rows.length?wrap(rows):'<div class="mini">Nothing unusual to report.</div>'); }
  { const up=movers.filter(x=>x.d>0.05).slice(0,4), down=movers.filter(x=>x.d<-0.05).slice(-4).reverse(); const mrow=x=>{ const g=gs.find(y=>y.home===x.t.ab||y.away===x.t.ab); return dgr({href:'#/team/'+enc(x.t.ab), who:chip(x.t.ab,{short:true}), val:'<span class="'+(x.d>0?'pos':'neg')+'">'+(x.d>0?'+':'')+num1(x.d)+'</span>', meta:'rating now '+sgn(now[x.t.ab])+', #'+nowRank[x.t.ab]+(g?' · '+resultStr(g,x.t.ab):'')}); }; html+=card('Ratings moved', 'biggest gains and drops', (up.length||down.length)?wrap(up.map(mrow).concat(down.map(mrow))):'<div class="mini">No meaningful moves.</div>'); }
  html+='</div>';
  const mine=[SETTINGS.fav,HOME].filter((v,i,arr)=>v&&T[v]&&arr.indexOf(v)===i); const teamPara=ab=>{ const t=T[ab]; const g=gs.find(x=>x.home===ab||x.away===ab); const o=simOf(ab); const nxt=stats(ab).upcoming[0]; if(!g) return '<p>The <b>'+esc(t.disp)+'</b> did not play. They sit '+recStr(ab)+', '+ordinal(t.prank)+' in these ratings, with playoff odds of '+pct1(o.po)+'.'+(nxt?' Next: '+(nxt.g.home===ab?'vs ':'at ')+esc(tshort(nxt.g.home===ab?nxt.g.away:nxt.g.home))+' on '+esc(fmtDate(nxt.g.date,false))+'.':'')+'</p>'; const home=g.home===ab; const pf=home?g.hs:g.as, pa=home?g.as:g.hs; const opp=team(home?g.away:g.home); const c=g.spread!=null?covered(g,home?'home':'away'):null; const b=boxFor(g); const top=b?(b.players[boxSide(b,ab)]||[]).slice().sort((x,y)=>bnum(bstat(y,'PTS'))-bnum(bstat(x,'PTS')))[0]:null; return '<p>The <b>'+esc(t.disp)+'</b> '+(pf>pa?'beat':'lost to')+' the '+esc(opp.disp)+' '+pf+'-'+pa+(g.ot?' in overtime':'')+(home?' at home':' on the road')+(g.spread!=null?' as a '+esc(spreadStr(g,{short:true}))+' line'+(c==='W'?', and covered':c==='L'?', and did not cover':', a push'):'')+'.'+(top?' '+esc(top.n)+' led the way with '+esc(statLineOf(top))+'.':'')+' That makes it '+recStr(ab)+' with playoff odds of '+pct1(o.po)+'.'+(nxt?' Next: '+(nxt.g.home===ab?'vs ':'at ')+esc(tshort(nxt.g.home===ab?nxt.g.away:nxt.g.home))+' on '+esc(fmtDate(nxt.g.date,false))+'.':'')+'</p>'; };
  if(mine.length) html+='<div class="sec"><h2>Your teams</h2><span class="muted">'+(mine.length>1?'your favorite and the Jazz':esc(team(mine[0]).disp))+'</span></div><div class="card"><div class="bd" style="padding-top:10px">'+mine.map(teamPara).join('')+'</div></div>';
  html+='<div class="sec"><h2>Betting recap</h2><span class="muted">closing lines, covers and how the model graded out</span></div>';
  html+='<div class="grid g4" style="margin-bottom:14px">'+tile('Favorites', favCover+'-'+(withLine.length-favCover), 'against the spread')+tile('Over / under', overs+' / '+unders, totals.length+' games with a total')+tile('Model ATS', mw+'-'+ml, (mw+ml)?Math.round(100*mw/(mw+ml))+'% on leans of 1.5 or more':'no qualifying leans')+tile('Model straight up', suWins+'-'+(suN-suWins), suN?Math.round(100*suWins/suN)+'% of games':'no games')+'</div>';
  html+='<div class="grid g2">'+card('Best covers', 'margin against the number', blowouts.length?wrap(blowouts.slice(0,5).map(g=>{ const c=cover(g); return dgr({href:'#/game/'+g.id, who:chip(c.side,{short:true}), val:c.m===0?'push':'by '+num1(Math.abs(c.m)), meta:esc(spreadStr(g,{short:true}))+' · final '+g.as+'-'+g.hs}); })):'<div class="mini">No closing lines were posted for these games.</div>');
  { const rows=[]; if(best) rows.push(dgr({href:'#/game/'+best.g.id, k:'Best call', who:chip(best.pick,{short:true}), val:'edge '+num1(best.edge), meta:esc(spreadStr(best.g,{short:true}))+' · final '+best.g.as+'-'+best.g.hs})); if(worst) rows.push(dgr({href:'#/game/'+worst.g.id, k:'Worst call', who:chip(worst.pick,{short:true}), val:'edge '+num1(worst.edge), meta:esc(spreadStr(worst.g,{short:true}))+' · final '+worst.g.as+'-'+worst.g.hs})); html+=card('Model report', (mw+ml)+' lean'+((mw+ml)===1?'':'s')+' graded', rows.length?wrap(rows):'<div class="mini">No games had a lean of 1.5 points or more.</div>'); }
  html+='</div><div class="mini" style="margin-top:10px">Covers use the closing line stored with each game. Model leans count games where this page differed from the market by at least 1.5 points, graded on the ratings as they stood the day before.</div>';
  view.innerHTML=html; }
function dateStripFrom(days, active, base){ const i=days.indexOf(active); const lo=Math.max(0,i-3), hi=Math.min(days.length,i+4); const prev=days[i-1], next=days[i+1]; return '<div class="days">'+(prev?'<a class="arrow" href="'+base+prev+'">&lsaquo;</a>':'')+days.slice(lo,hi).map(d=>'<a href="'+base+d+'" class="'+(d===active?'on':'')+'"><span class="d1">'+DOW[dowOf(d)]+'</span><span class="d2">'+MON[+d.slice(5,7)-1]+' '+(+d.slice(8))+'</span><span class="d3">'+G.filter(g=>g.date===d&&g.played).length+' final</span></a>').join('')+(next?'<a class="arrow" href="'+base+next+'">&rsaquo;</a>':'')+'</div>'; }

/* ---------- bet tracker ---------- */
let BETS = [];
function loadBets(){ try{ const raw=localStorage.getItem('nba-bets'); if(raw){ const o=JSON.parse(raw); if(Array.isArray(o)) BETS=o; } }catch(e){} }
function saveBets(){ try{ localStorage.setItem('nba-bets', JSON.stringify(BETS)); }catch(e){} }
loadBets();
const BET_TYPES={spread:'Spread',total:'Total',ml:'Moneyline'};
function payout(odds){ const o=+odds||-110; return o>0 ? o/100 : 100/Math.abs(o); }
function betLabel(b){ const g=GI[b.game]; if(!g) return b.type; if(b.type==='spread'){ const t=b.side==='home'?g.home:g.away; const n=+b.line; return tshort(t)+' '+(n>0?'+'+num1(n):num1(n)); } if(b.type==='total') return (b.side==='over'?'Over ':'Under ')+num1(b.line); return tshort(b.side==='home'?g.home:g.away)+' '+mlStr(b.odds); }
function gradeBet(b){ const g=GI[b.game]; if(!g||!g.played) return null; const margin = b.side==='home' ? g.hs-g.as : g.as-g.hs; if(b.type==='spread'){ const v=margin+(+b.line); return v>0?'W':(v===0?'P':'L'); } if(b.type==='total'){ const tot=g.as+g.hs; if(tot===+b.line) return 'P'; return (b.side==='over')===(tot>+b.line)?'W':'L'; } return margin>0?'W':'L'; }
function betUnits(b){ const r=gradeBet(b); if(r===null||r==='P') return 0; const u=+b.units||1; return r==='W' ? u*payout(b.odds) : -u; }
function betTally(list){ const t={w:0,l:0,p:0,open:0,units:0,risk:0}; list.forEach(b=>{ const r=gradeBet(b); if(r===null){ t.open++; t.risk+=+b.units||1; return; } if(r==='W') t.w++; else if(r==='L') t.l++; else t.p++; t.units+=betUnits(b); }); return t; }
function addBet(gameId, type, side, opts){ const g=GI[gameId]; if(!g) return; opts=opts||{}; let line=0, odds=-110; if(type==='spread'){ if(g.spread==null) { toast('No spread posted for that game yet'); return; } line = side==='home' ? g.spread : -g.spread; } else if(type==='total'){ if(g.total==null){ toast('No total posted for that game yet'); return; } line = g.total; } else { odds = side==='home' ? (g.mlH!=null?g.mlH:-110) : (g.mlA!=null?g.mlA:-110); } const b={id:'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,6), game:gameId, type, side, line, odds:+odds, units:+opts.units||1, at:Date.now()}; BETS.push(b); saveBets(); toast('Logged: '+betLabel(b)); return b; }
function removeBet(id){ const i=BETS.findIndex(b=>b.id===id); if(i<0) return; BETS.splice(i,1); saveBets(); }
function betButtonsHTML(g){ if(g.played||g.live||g.pre) return ''; const a=team(g.away), h=team(g.home); const bits=[]; if(g.spread!=null){ bits.push('<button class="btn sm" data-bet="'+g.id+'|spread|away">'+esc(tshort(a.ab))+' '+(g.spread>0?'-'+num1(g.spread):'+'+num1(-g.spread))+'</button>'); bits.push('<button class="btn sm" data-bet="'+g.id+'|spread|home">'+esc(tshort(h.ab))+' '+(g.spread<0?'-'+num1(-g.spread):'+'+num1(g.spread))+'</button>'); } if(g.total!=null){ bits.push('<button class="btn sm" data-bet="'+g.id+'|total|over">Over '+num1(g.total)+'</button>'); bits.push('<button class="btn sm" data-bet="'+g.id+'|total|under">Under '+num1(g.total)+'</button>'); } if(g.mlA!=null&&g.mlH!=null){ bits.push('<button class="btn sm" data-bet="'+g.id+'|ml|away">'+esc(tshort(a.ab))+' '+mlStr(g.mlA)+'</button>'); bits.push('<button class="btn sm" data-bet="'+g.id+'|ml|home">'+esc(tshort(h.ab))+' '+mlStr(g.mlH)+'</button>'); } if(!bits.length) return ''; const mine=BETS.filter(b=>b.game===g.id); return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Track a bet</h3><span class="mini">one unit each · <a href="#/my/bets">your card</a></span></div><div class="bd"><div class="betbtns">'+bits.join('')+'</div>'+(mine.length?'<div class="mini" style="margin-top:8px">Already logged: '+mine.map(b=>esc(betLabel(b))).join(', ')+'</div>':'')+'</div></div>'; }
document.addEventListener('click', e=>{ const b=e.target.closest('[data-bet]'); if(!b) return; e.preventDefault(); const [gid,type,side]=b.dataset.bet.split('|'); addBet(gid,type,side); route(); });
function renderBets(){ setNav('my'); const graded=BETS.filter(b=>gradeBet(b)!==null).sort((a,b)=>b.at-a.at); const open=BETS.filter(b=>gradeBet(b)===null).sort((a,b)=>{ const ga=GI[a.game], gb=GI[b.game]; return (ga?ga.date:'')<(gb?gb.date:'')?-1:1; }); const t=betTally(BETS); const pct2=(t.w+t.l)?Math.round(100*t.w/(t.w+t.l)):0;
  let html='<div class="page-head"><div><div class="eyebrow">My card</div><h1>Bet tracker</h1><div class="sub">Log a pick from any game page or the form below and this grades it from the final score. One unit per bet unless you say otherwise; prices are the ones showing when you logged it. Everything stays in this browser.</div></div></div>'; 
  html+='<div class="grid g4" style="margin-bottom:14px">'+tile('Record', t.w+'-'+t.l+(t.p?'-'+t.p:''), (t.w+t.l)?pct2+'% of graded bets':'nothing graded yet')+tile('Units', (t.units>0?'+':'')+num1(t.units), t.units>0?'up on the season':(t.units<0?'down on the season':'even'))+tile('Open', String(t.open), t.risk?num1(t.risk)+' units at risk':'nothing pending')+tile('Bets logged', String(BETS.length), 'all time')+'</div>';
  const upcoming=G.filter(g=>!g.played&&!g.live&&!g.pre&&(g.spread!=null||g.total!=null)).sort(byTip).slice(0,80);
  html+='<div class="card"><div class="hd"><h3>Add a bet</h3><span class="mini">or use the buttons on any game page</span></div><div class="bd">'+(upcoming.length?'<div class="toolbar" style="margin:0"><select id="bet-game" style="min-width:260px">'+upcoming.map(g=>'<option value="'+esc(g.id)+'">'+esc(tshort(g.away)+' at '+tshort(g.home))+' · '+esc(fmtDate(g.date,false))+'</option>').join('')+'</select><select id="bet-pick" style="min-width:200px"></select><input id="bet-units" type="number" min="0.5" step="0.5" value="1" style="width:80px"><button class="btn primary" id="bet-add">Log it</button></div>':'<div class="mini">No upcoming games have a posted line yet.</div>')+'</div></div>';
  const rowsFor=(list,graded)=>'<div class="tblwrap"><table class="tbl"><thead><tr><th>Pick</th><th>Game</th><th>Tip</th>'+(graded?'<th>Result</th><th class="r">Units</th>':'<th class="r">Units</th><th>Model</th>')+'<th></th></tr></thead><tbody>'+list.map(b=>{ const g=GI[b.game]; if(!g) return ''; const r=gradeBet(b); const p=proj(g); const res=r==='W'?'<span class="pill win">Win</span>':r==='L'?'<span class="pill loss">Loss</span>':r==='P'?'<span class="pill push">Push</span>':''; const u=betUnits(b); return '<tr><td><b>'+esc(betLabel(b))+'</b> <span class="dim">'+esc(BET_TYPES[b.type])+'</span></td><td>'+chip(g.away,{short:true})+' <span class="dim">at</span> '+chip(g.home,{short:true})+(g.played?' <span class="dim">'+g.as+'-'+g.hs+'</span>':'')+'</td><td class="small nw">'+esc(fmtDate(g.date,false))+(g.played?'':' · '+esc(kick(g)))+'</td>'+(graded?'<td>'+res+'</td><td class="r '+(u>0?'pos':u<0?'neg':'')+'">'+(u>0?'+':'')+num1(u)+'</td>':'<td class="r">'+num1(b.units)+'</td><td class="small">'+esc(modelStr(g,{short:true}))+(p.edge!=null?' <span class="dim">edge '+sgn(p.edge)+'</span>':'')+'</td>')+'<td><button class="btn sm danger" data-delbet="'+b.id+'">Remove</button></td></tr>'; }).join('')+'</tbody></table></div>';
  html+='<div class="sec"><h2>Open bets</h2><span class="muted">'+open.length+' waiting on a result</span></div>'+(open.length?rowsFor(open,false):'<div class="note">Nothing open. Log a pick above or from a game page.</div>');
  html+='<div class="sec"><h2>Graded</h2><span class="muted">'+graded.length+' settled</span></div>'+(graded.length?rowsFor(graded,true):'<div class="note">Nothing graded yet. Bets settle as soon as the final lands, which happens automatically while live scores are on.</div>');
  if(graded.length){ const byType={}; graded.forEach(b=>{ const k=BET_TYPES[b.type]; const o=byType[k]=byType[k]||{w:0,l:0,p:0,u:0}; const r=gradeBet(b); if(r==='W')o.w++; else if(r==='L')o.l++; else o.p++; o.u+=betUnits(b); }); html+='<div class="card" style="margin-top:14px"><div class="hd"><h3>By bet type</h3></div><div class="bd"><div class="ldgrid">'+Object.keys(byType).map(k=>{ const o=byType[k]; return '<div class="ldr-row"><span class="k">'+esc(k)+'</span><b>'+o.w+'-'+o.l+(o.p?'-'+o.p:'')+'</b><div class="mini">'+(o.u>0?'+':'')+num1(o.u)+' units</div></div>'; }).join('')+'</div></div></div>'; }
  html+='<div class="mini" style="margin-top:10px">Units assume a win pays the price you logged and a loss costs one unit. Pushes count as neither.</div>'; view.innerHTML=html;
  const sel=$('#bet-game'), pick=$('#bet-pick'); const fill=()=>{ const g=GI[sel.value]; if(!g){ pick.innerHTML=''; return; } const a=team(g.away), h=team(g.home); const o=[]; if(g.spread!=null){ o.push(['spread|away', tshort(a.ab)+' '+(g.spread>0?'-'+num1(g.spread):'+'+num1(-g.spread))]); o.push(['spread|home', tshort(h.ab)+' '+(g.spread<0?'-'+num1(-g.spread):'+'+num1(g.spread))]); } if(g.total!=null){ o.push(['total|over','Over '+num1(g.total)]); o.push(['total|under','Under '+num1(g.total)]); } if(g.mlA!=null&&g.mlH!=null){ o.push(['ml|away', tshort(a.ab)+' '+mlStr(g.mlA)]); o.push(['ml|home', tshort(h.ab)+' '+mlStr(g.mlH)]); } pick.innerHTML=o.map(x=>'<option value="'+x[0]+'">'+esc(x[1])+'</option>').join(''); }; if(sel){ sel.onchange=fill; fill(); } const add=$('#bet-add'); if(add) add.onclick=()=>{ const [type,side]=(pick.value||'').split('|'); if(!type) return; addBet(sel.value, type, side, {units:$('#bet-units').value}); renderBets(); }; document.querySelectorAll('[data-delbet]').forEach(b=>b.onclick=()=>{ removeBet(b.dataset.delbet); renderBets(); }); }

/* ---------- settings: theme, time zone, favorite team ---------- */
const SETTINGS={theme:'auto', fav:null, tint:true, tz:'MT', ticker:'on', dense:'auto'};
const TZS={ET:{off:0,lbl:'ET',name:'Eastern'},CT:{off:-1,lbl:'CT',name:'Central'},MT:{off:-2,lbl:'MT',name:'Mountain'},PT:{off:-3,lbl:'PT',name:'Pacific'}};
function tzInfo(){ return TZS[SETTINGS.tz]||TZS.MT; }
function tzTime(t){ if(!t) return 'TBD'; const m=String(t).match(/^(\d{1,2}):(\d{2}) (AM|PM)$/); if(!m) return t; let mins=((+m[1])%12+(m[3]==='PM'?12:0))*60+(+m[2])+tzInfo().off*60; mins=((mins%1440)+1440)%1440; const hh=Math.floor(mins/60), mm=mins%60; return ((hh%12)||12)+':'+String(mm).padStart(2,'0')+' '+(hh>=12?'PM':'AM'); }
function kick(g){ return tzTime(g.time); }
function asOfDisp(){ return AS_OF.replace(/(\d{1,2}:\d{2} [AP]M) ET/, (m,t)=>tzTime(t)+' '+tzInfo().lbl); }
function loadSettings(){ try{ const raw=localStorage.getItem('nba-settings'); if(raw){ const o=JSON.parse(raw); if(o&&typeof o==='object') Object.assign(SETTINGS,o); } }catch(e){} if(SETTINGS.fav&&!T[SETTINGS.fav]) SETTINGS.fav=null; if(!['auto','light','dark'].includes(SETTINGS.theme)) SETTINGS.theme='auto'; if(!TZS[SETTINGS.tz]) SETTINGS.tz='MT'; }
function saveSettings(){ try{ localStorage.setItem('nba-settings', JSON.stringify(SETTINGS)); }catch(e){} }
/* the team the site follows: the favorite, or the Jazz when none is picked */
function favAb(){ return (SETTINGS.fav&&T[SETTINGS.fav]) ? SETTINGS.fav : HOME; }
function hexRgb(h){ h=String(h||'').replace('#','').trim(); if(h.length===3) h=h.split('').map(c=>c+c).join(''); if(!/^[0-9a-fA-F]{6}$/.test(h)) return null; const n=parseInt(h,16); return [(n>>16)&255,(n>>8)&255,n&255]; }
const rgbHex=c=>'#'+c.map(x=>Math.max(0,Math.min(255,Math.round(x))).toString(16).padStart(2,'0')).join('');
function lum(c){ const f=v=>{ v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); }; return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2]); }
const mix=(a,b,t)=>[0,1,2].map(i=>a[i]+(b[i]-a[i])*t);
function contrast(a,b){ const l1=lum(a)+0.05, l2=lum(b)+0.05; return l1>l2?l1/l2:l2/l1; }
const sat=c=>Math.max(...c)-Math.min(...c);
function isDarkMode(){ if(SETTINGS.theme==='dark') return true; if(SETTINGS.theme==='light') return false; return !!(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches); }
function applyTheme(){ const root=document.documentElement; if(SETTINGS.theme==='auto') root.removeAttribute('data-theme'); else root.dataset.theme=SETTINGS.theme; try{ document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.remove()); const m=document.createElement('meta'); m.name='theme-color'; m.content=isDarkMode()?'#000000':'#EFF1F4'; document.head.appendChild(m); }catch(e){} applyTint(); applyPageTheme(); applyBrandmark(); }
/* the light/dark switch in the top bar (sports-hub/hubbar.html, 2026-11-12, Jamo: "Put light/dark theme switch toggle at
   top of screen"): takes the new theme, saves it, and redraws the page in place so logos pick the right art */
window.addEventListener('jsh-theme', e=>{ try{ SETTINGS.theme=e.detail==='light'?'light':'dark'; saveSettings(); applyTheme(); window.__jshThemeAck=SETTINGS.theme; const y=window.scrollY; route(); window.scrollTo(0,y); }catch(x){} });
function applyBrandmark(){ const el=document.getElementById('brandmark'); if(!el) return; const lg=logoOf(team(favAb())); if(lg){ el.src=lg.icon; el.alt=''; el.hidden=false; } else el.hidden=true; }
const TINT_KEYS=['--accent','--accent-ink','--accent-soft','--accent-text','--gold','--gold-text','--gold-soft','--accent-fill','--accent-fill-ink'];
/* The base palette is already the Jazz's (Mountain Purple, Sky Blue, Midnight Black); another favorite re-tints it. */
function applyTint(){ const root=document.documentElement; TINT_KEYS.forEach(k=>root.style.removeProperty(k)); const t=SETTINGS.fav&&T[SETTINGS.fav]; if(!t||!SETTINGS.tint||t.ab===HOME) return; const dark=isDarkMode(); const surf=hexRgb(dark?'#111214':'#FFFFFF'); const white=[255,255,255], black=[18,26,36]; const toward=dark?white:black; let c1=hexRgb(t.color); if(!c1) return; let c2=hexRgb(t.alt); if(!c2||sat(c2)<28||contrast(c2,c1)<1.5) c2=mix(c1, dark?white:black, 0.45); const push=(c,min)=>{ let x=c, n=0; while(contrast(x,surf)<min&&n<14){ x=mix(x,toward,0.12); n++; } return x; }; const accent=push(c1,2.4); const accentInk=contrast(accent,white)>=3?white:black; const atext=push(c1,4.5); const gold=push(c2,2.6); const gtext=push(c2,4.5); const soft=c=>rgbHex(mix(c,surf,dark?0.78:0.86)); const set=(k,v)=>root.style.setProperty(k,v); set('--accent',rgbHex(accent)); set('--accent-ink',rgbHex(accentInk)); set('--accent-soft',soft(accent)); set('--accent-text',rgbHex(atext)); set('--gold',rgbHex(gold)); set('--gold-text',rgbHex(gtext)); set('--gold-soft',soft(gold));
  /* selected buttons and chips: white or ink, whichever reaches 4.5:1; if neither does, the fill deepens until white does */
  let fill=accent, fillInk=accentInk; if(contrast(fill,fillInk)<4.5){ if(contrast(fill,black)>=4.5) fillInk=black; else { fillInk=white; for(let n=0;n<20&&contrast(fill,white)<4.5;n++) fill=mix(fill,[0,0,0],0.1); } } set('--accent-fill',rgbHex(fill)); set('--accent-fill-ink',rgbHex(fillInk)); }
if(window.matchMedia){ try{ window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', ()=>{ applyTheme(); route(); }); }catch(e){} }
function favGame(d){ const ab=favAb(); const list=(teamGames[ab]||[]).concat(G.filter(g=>g.pre&&(g.home===ab||g.away===ab))); return list.find(g=>g.date===d) || list.filter(g=>g.date>d&&!g.played).sort(byTip)[0] || null; }
function favCardHTML(d){ const t=team(favAb()); if(!t||t.other) return ''; const g=favGame(d); const o=simOf(t.ab); let body; if(!g){ body='<div class="mini">No games left. '+esc(t.disp)+' finished '+recStr(t.ab)+'.</div>'; } else { const home=g.home===t.ab; const oo=team(home?g.away:g.home); const p=proj(g); const pw=home?p.pHome:p.pAway; const today=g.date===d; body='<div class="favline"><a href="#/game/'+g.id+'"><b>'+(g.neutral?'vs ':home?'vs ':'at ')+esc(oo.disp)+'</b></a> <span class="dim">'+(g.played?'Final '+(home?g.hs:g.as)+'-'+(home?g.as:g.hs):g.live?'Live '+(home?g.hs:g.as)+'-'+(home?g.as:g.hs):(today?'':esc(fmtDate(g.date,true))+' · ')+esc(kick(g))+(tvFor(g,t.ab)?' · '+esc(tvFor(g,t.ab)):''))+'</span>'+(g.pre?' <span class="pill line">preseason</span>':'')+'</div><div class="mini">'+(g.spread!=null?esc(spreadStr(g,{short:true}))+(g.total!=null?' · o/u '+g.total:'')+' · ':'')+(g.pre?'':'model '+esc(modelStr(g,{short:true}))+' · '+pct(pw)+' to win · ')+'playoffs '+pct1(o.po)+' · <a href="#/game/'+g.id+'">'+(g.played?'recap':'preview')+' &rsaquo;</a></div>'; } return '<div class="favcard" style="border-left:6px solid '+uiColor(t)+'"><div class="favhd">'+(logoOf(t)?'<img class="sw sw-logo fav-logo" src="'+logoOf(t).icon+'" alt="">':'<span class="fav-sw"><span style="background:'+uiColor(t)+'"></span><span style="background:'+esc(t.alt)+'"></span></span>')+'<a href="#/team/'+enc(t.ab)+'"><b>'+esc(t.disp)+'</b></a> <span class="dim">'+(SEASON_ON?recStr(t.ab):PREV_LABEL.slice(2)+': '+esc(t.rec26||''))+'</span><a class="mini" href="#/settings" style="margin-left:auto">change</a></div>'+body+'</div>'; }
/* on a phone the keyboard covers the lower half of the screen: lift a search box to just under the pinned header so its
   suggestions have room to show (desktop untouched) */
function liftPicker(el){ if(window.innerWidth>720) return; setTimeout(()=>{ window.scrollTo(0, Math.max(0, window.scrollY+el.getBoundingClientRect().top-8)); const t=document.querySelector('.top'); const pin=t?Math.max(0, t.getBoundingClientRect().bottom):0; window.scrollTo(0, Math.max(0, window.scrollY-pin-12)); }, 300); }
function renderSettings(){ setNav('settings'); const t=SETTINGS.fav&&T[SETTINGS.fav]; let html='<div class="page-head"><div><div class="eyebrow">Settings</div><h1>Make it yours</h1><div class="sub">Pick a look and a favorite team. Choices are saved in this browser.</div></div></div>';
  html+='<div class="grid g2"><div class="card"><div class="hd"><h3>Appearance</h3><span class="mini">'+(isDarkMode()?'showing dark':'showing light')+'</span></div><div class="bd"><div class="seg" id="theme-seg">'+[['auto','Match device'],['light','Light'],['dark','Dark']].map(x=>'<button data-t="'+x[0]+'" class="'+(SETTINGS.theme===x[0]?'on':'')+'">'+x[1]+'</button>').join('')+'</div><div class="mini" style="margin-top:8px">Match device follows the light or dark setting on your phone or computer.</div><div class="eyebrow" style="margin-top:16px">Time zone</div><div class="seg" id="tz-seg">'+Object.keys(TZS).map(k=>'<button data-tz="'+k+'" class="'+(SETTINGS.tz===k?'on':'')+'">'+TZS[k].name+'</button>').join('')+'</div><div class="mini" style="margin-top:8px">Every tip-off time on the site shows in this zone.</div><div class="eyebrow" style="margin-top:16px">Score ticker</div><div class="seg" id="tick-seg">'+[['on','On'],['off','Off']].map(x=>'<button data-k="'+x[0]+'" class="'+((SETTINGS.ticker||'on')===x[0]?'on':'')+'">'+x[1]+'</button>').join('')+'</div><div class="mini" style="margin-top:8px">A strip of live and upcoming scores under the menu on every page.</div><div class="eyebrow" style="margin-top:16px">Scoreboard rows</div><div class="seg" id="dense-seg">'+[['auto','Auto'],['on','Compact'],['off','Full']].map(x=>'<button data-d="'+x[0]+'" class="'+((SETTINGS.dense||'auto')===x[0]?'on':'')+'">'+x[1]+'</button>').join('')+'</div><div class="mini" style="margin-top:8px">Auto uses compact one-line rows on phones and full rows on bigger screens.</div></div></div>';
  html+='<div class="card"><div class="hd"><h3>Favorite team</h3>'+(t?'<span class="mini">'+chip(t.ab)+'</span>':'')+'</div><div class="bd"><div class="search" style="max-width:100%"><input id="favq" type="search" placeholder="Search teams…" autocomplete="off" style="width:100%"><div id="favres" class="search-res" hidden style="left:0;right:auto;width:min(100%,380px)"></div></div>';
  if(t){ html+='<div class="favprev" style="border-left:6px solid '+uiColor(t)+'"><span class="fav-sw"><span style="background:'+uiColor(t)+'"></span><span style="background:'+esc(t.alt)+'"></span></span><div><b>'+esc(t.full)+'</b><div class="mini">'+esc(t.conf+' · '+t.div)+(t.coach?' · '+esc(t.coach):'')+'</div></div></div><div style="margin-top:10px;display:flex;gap:12px;flex-wrap:wrap;align-items:center"><label class="mini" style="display:flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" id="tint" '+(SETTINGS.tint?'checked':'')+'> Color the site in '+esc(t.disp)+' colors</label><button class="btn sm" id="fav-clear">Clear favorite</button></div><div class="mini" style="margin-top:10px">The site already wears the Jazz\'s colors (Mountain Purple, Sky Blue, Midnight Black). Another favorite re-tints the accents, nudged where needed so text stays readable, and its games lead the scoreboard, the ticker and the nightly digest.</div>'; }
  else html+='<div class="mini" style="margin-top:10px">No favorite picked, so the site follows the Jazz. Pick a team and its games lead the scoreboard, the ticker and the nightly digest.</div>';
  html+='</div></div></div>';
  html+='<div class="card" style="margin-top:14px"><div class="hd"><h3>Preview</h3><span class="mini">how the accents look right now</span></div><div class="bd"><div class="toolbar" style="margin:0"><div class="seg"><a class="on" href="#/settings">Selected</a><a href="#/settings">Option</a><a href="#/settings">Option</a></div><span class="pill gold">Lottery</span><span class="pill acc">Division</span><span class="pill line">Line</span><button class="btn primary" type="button">Primary button</button><a href="#/settings">A text link</a></div>'+favCardHTML(CUR_DATE)+'</div></div>';
  view.innerHTML=html;
  document.querySelectorAll('#theme-seg button').forEach(b=>b.onclick=()=>{ SETTINGS.theme=b.dataset.t; saveSettings(); applyTheme(); renderSettings(); });
  document.querySelectorAll('#tick-seg button').forEach(b=>b.onclick=()=>{ SETTINGS.ticker=b.dataset.k; saveSettings(); renderTicker(); renderSettings(); });
  document.querySelectorAll('#dense-seg button').forEach(b=>b.onclick=()=>{ SETTINGS.dense=b.dataset.d; saveSettings(); renderSettings(); });
  document.querySelectorAll('#tz-seg button').forEach(b=>b.onclick=()=>{ SETTINGS.tz=b.dataset.tz; saveSettings(); asofBar(); renderSettings(); toast('Tip-offs now in '+TZS[SETTINGS.tz].name+' time'); });
  const q=$('#favq'), res=$('#favres'); if(q){ q.addEventListener('focus', ()=>liftPicker(q)); q.oninput=()=>{ const v=q.value.trim().toLowerCase(); if(!v){ res.hidden=true; return; } const hits=TEAMS.filter(x=>x.full.toLowerCase().includes(v)||x.ab.toLowerCase().includes(v)).sort((a,b)=>(a.full.toLowerCase().startsWith(v)?0:1)-(b.full.toLowerCase().startsWith(v)?0:1)||a.full.localeCompare(b.full)).slice(0,10); res.innerHTML=hits.map(x=>'<button data-n="'+x.ab+'">'+chip(x.ab,{nolink:true})+' <span class="mini">'+esc(x.div)+'</span></button>').join('')||'<div class="mini" style="padding:8px">No match</div>'; res.hidden=false; res.querySelectorAll('button').forEach(b=>b.onclick=()=>{ SETTINGS.fav=b.dataset.n; SETTINGS.tint=true; saveSettings(); applyTheme(); toast('Favorite team: '+T[SETTINGS.fav].full); renderSettings(); }); }; q.onkeydown=e=>{ if(e.key==='Enter'){ const b=res.querySelector('button'); if(b) b.click(); } }; }
  const tint=$('#tint'); if(tint) tint.onchange=()=>{ SETTINGS.tint=tint.checked; saveSettings(); applyTheme(); };
  const clr=$('#fav-clear'); if(clr) clr.onclick=()=>{ SETTINGS.fav=null; saveSettings(); applyTheme(); renderSettings(); }; }
loadSettings();

/* =========================================================
   Analytics: team efficiency and the four factors, luck, trends; player rate stats and percentiles
   ========================================================= */
const fpct = (v,d) => v==null||isNaN(v) ? '—' : (100*v).toFixed(d==null?1:d);
const fratio = v => v==null||isNaN(v) ? '—' : v.toFixed(3).replace(/^0/,'');
const lastName = n => { const w=String(n||'').split(' ').filter(x=>!/^(jr|sr|ii|iii|iv|v)\.?$/i.test(x)); return w[w.length-1]||n; };
/* one compact team line per final this season (for trends and splits) */
const TG = {}, TG_BY_TEAM = {};
loadText('d-teamgames').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length<6) return; const obj=s=>{ const v=s.split(',').map(Number); return {fgm:v[0],fga:v[1],tpm:v[2],tpa:v[3],ftm:v[4],fta:v[5],oreb:v[6],dreb:v[7],reb:v[6]+v[7],ast:v[8],stl:v[9],blk:v[10],tov:v[11],pf:v[12],pts:v[13]}; }; const g={eid:p[0], date:p[1], away:norm(p[2]), home:norm(p[3]), A:obj(p[4]), H:obj(p[5])}; if(!g.A.fga||!g.H.fga) return; TG[g.eid]=g; [g.away,g.home].forEach(ab=>{ (TG_BY_TEAM[ab]=TG_BY_TEAM[ab]||[]).push(g); }); });
Object.values(TG_BY_TEAM).forEach(l=>l.sort((a,b)=>a.date<b.date?-1:1));
function tgSide(g, ab){ return g.home===ab ? {t:g.H, o:g.A} : {t:g.A, o:g.H}; }
/* sum a set of team games into one line (possession-weighted, so ratings over a stretch are exact) */
function tgSum(list, ab){ const keys=['fgm','fga','tpm','tpa','ftm','fta','oreb','dreb','reb','ast','stl','blk','tov','pf','pts']; const t={}, o={}; keys.forEach(k=>{ t[k]=0; o[k]=0; }); list.forEach(g=>{ const s=tgSide(g,ab); keys.forEach(k=>{ t[k]+=s.t[k]; o[k]+=s.o[k]; }); }); const n=list.length||1; keys.forEach(k=>{ t[k]/=n; o[k]/=n; }); t.gp=list.length; return advOf({t,o}); }
/* Once this season has started, team analytics follow the box scores whenever they hold more games: ESPN's season
   team totals can trail by a game (2026-10-26: the Jazz showed 3 games after their 4th), and the trend chart below
   already reads these same lines, so tiles, four factors, ranks and the chart now agree. */
if (TS_CUR) { TEAMS.forEach(t=>{ const l=TG_BY_TEAM[t.ab]; if(l&&l.length&&(!TADV[t.ab]||l.length>TADV[t.ab].gp)) TADV[t.ab]=tgSum(l,t.ab); }); Object.keys(ADV_RANK).forEach(k=>delete ADV_RANK[k]); }

/* 2026-12-11 smarter analytics (Jamo: "Update the nba analytics. Also make them smarter"), added to each team's TADV line:
   anet/aortg/adrtg = SCHEDULE-ADJUSTED ratings per 100 (each game's offense and defense set against the opponent's, home court
   taken out, possession-weighted, shrunk by ADJ_SHRINK games toward average); sched = anet - net (plus = a tougher schedule than
   average); l10 = net rating over the last 10 games; shl = SHOT LUCK per 100, the same pieces the power rating takes out (opponents'
   3P% vs the league, half of the team's own FT%), plus = the bounces have gone its way. */
const ADJ_SHRINK = 2;
(function smartEff(){ if(!TS_CUR) return; const rows=Object.values(TG).filter(g=>T[g.home]&&T[g.away]); if(rows.length<30) return;
  let tp=0, ta=0, fm=0, fa=0; rows.forEach(g=>[g.A,g.H].forEach(s=>{ tp+=s.tpm; ta+=s.tpa; fm+=s.ftm; fa+=s.fta; })); const L3=ta?tp/ta:0.36, LF=fa?fm/fa:0.78;
  const gl=rows.map(g=>{ const pace=(possOf(g.A)+possOf(g.H))/2; const gi=GI[g.eid]; return {h:g.home, a:g.away, w:pace, oh:100*g.H.pts/pace, oa:100*g.A.pts/pace, s:gi&&gi.neutral?0:1}; }).filter(r=>r.w>0);
  const W=gl.reduce((x,r)=>x+r.w,0); if(!W) return; const lg=gl.reduce((x,r)=>x+(r.oh+r.oa)*r.w,0)/(2*W); const hc=HCA*100/(W/gl.length)/2;
  const O={}, D={}; TEAMS.forEach(t=>{ O[t.ab]=0; D[t.ab]=0; });
  for(let it=0; it<30; it++){ const so={}, sd={}, sw={}; TEAMS.forEach(t=>{ so[t.ab]=0; sd[t.ab]=0; sw[t.ab]=0; });
    gl.forEach(r=>{ so[r.h]+=r.w*(r.oh-lg-D[r.a]-hc*r.s); sd[r.a]+=r.w*(r.oh-lg-O[r.h]-hc*r.s); so[r.a]+=r.w*(r.oa-lg-D[r.h]+hc*r.s); sd[r.h]+=r.w*(r.oa-lg-O[r.a]+hc*r.s); sw[r.h]+=r.w; sw[r.a]+=r.w; });
    TEAMS.forEach(t=>{ const n=sw[t.ab]+ADJ_SHRINK*100; O[t.ab]=so[t.ab]/n; D[t.ab]=sd[t.ab]/n; }); }
  TEAMS.forEach(t=>{ const a=TADV[t.ab], l=TG_BY_TEAM[t.ab]; if(!a||!l||!l.length) return;
    a.aortg=lg+O[t.ab]; a.adrtg=lg+D[t.ab]; a.anet=O[t.ab]-D[t.ab]; a.sched=a.anet-a.net;
    if(l.length>=10){ const x=tgSum(l.slice(-10),t.ab); if(x) a.l10=x.net; }
    let lk=0, ps=0; l.forEach(g=>{ const s=tgSide(g,t.ab); lk+=-LUCK_O3*3*(s.o.tpm-s.o.tpa*L3)+LUCK_FT*(s.t.ftm-s.t.fta*LF); ps+=(possOf(s.t)+possOf(s.o))/2; });
    if(ps>0){ a.shl=100*lk/ps; a.lnet=a.net-a.shl; } });
  ADV_LOW.adrtg=1; Object.keys(ADV_RANK).forEach(k=>delete ADV_RANK[k]); })();

/* ---------- Pythagorean record: what the scoring margin says the record should be ---------- */
const PYTH = 14;
function pythWins(pf, pa, gp){ if(!gp||!pf||!pa) return null; const x=Math.pow(pf,PYTH), y=Math.pow(pa,PYTH); return gp*x/(x+y); }
function luckOf(ab){ const s=stats(ab); if(s.gp>=5){ const exp=pythWins(s.pf,s.pa,s.gp); return {season:SEASON_LABEL, w:s.w, l:s.l, exp, luck:s.w-exp}; } const t=team(ab); if(t.rec26&&t.ppg26&&t.opp26){ const [w,l]=t.rec26.split('-').map(Number); const exp=pythWins(t.ppg26,t.opp26,w+l); return {season:PREV_LABEL, w, l, exp, luck:w-exp}; } return null; }

/* ---------- small chart helpers ---------- */
function factorBar(ab, k, fmt){ const vals=TEAMS.map(t=>TADV[t.ab]&&TADV[t.ab][k]).filter(v=>v!=null); if(!vals.length||!TADV[ab]) return ''; const lo=Math.min(...vals), hi=Math.max(...vals); const v=TADV[ab][k]; const pos=hi>lo?(v-lo)/(hi-lo):0.5; const r=advRank(ab,k); const good=r<=10, bad=r>=21; const avg=advLeague(k); const apos=hi>lo?(avg-lo)/(hi-lo):0.5; const lowBetter=!!ADV_LOW[k];
  return '<div class="fx-bar" data-tip="League range '+esc(fmt(lo))+' to '+esc(fmt(hi))+' · average '+esc(fmt(avg))+(lowBetter?' · lower is better':'')+'"><span class="avg" style="left:'+(apos*100)+'%"></span><span class="me '+(good?'good':bad?'bad':'')+'" style="left:'+(pos*100)+'%"></span></div>'; }
function rankPill(r){ if(!r) return ''; return '<span class="rk-pill '+(r<=10?'good':r>=21?'bad':'')+'">'+ordinal(r)+'</span>'; }
/* scatter with optional logos: points [{x,y,img,label,tip,href,hl}] */
function scatterSVG(pts, o){ if(pts.length<3) return ''; const W=o.W||560, H=o.H||380, pl=46, pr=16, pt=16, pb=40; const xs=pts.map(p=>p.x), ys=pts.map(p=>p.y); let x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys); const px=(x1-x0)*0.08||1, py=(y1-y0)*0.08||1; x0-=px; x1+=px; y0-=py; y1+=py; const X=v=>pl+(W-pl-pr)*(v-x0)/(x1-x0); const Y=v=>o.invY? pt+(H-pt-pb)*(v-y0)/(y1-y0) : H-pb-(H-pt-pb)*(v-y0)/(y1-y0);
  let s='<svg class="chart scatter" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(o.aria||'scatter chart')+'">';
  const ticks=(a,b,n)=>{ const out=[]; const step=(b-a)/n; for(let i=0;i<=n;i++) out.push(a+step*i); return out; };
  ticks(x0,x1,4).forEach(v=>{ s+='<line class="grid" x1="'+X(v)+'" x2="'+X(v)+'" y1="'+pt+'" y2="'+(H-pb)+'"/><text x="'+X(v)+'" y="'+(H-pb+14)+'" text-anchor="middle">'+esc(o.xfmt(v))+'</text>'; });
  ticks(y0,y1,4).forEach(v=>{ s+='<line class="grid" x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y(v)+'" y2="'+Y(v)+'"/><text x="'+(pl-6)+'" y="'+(Y(v)+4)+'" text-anchor="end">'+esc(o.yfmt(v))+'</text>'; });
  if(o.refX!=null) s+='<line class="axis" x1="'+X(o.refX)+'" x2="'+X(o.refX)+'" y1="'+pt+'" y2="'+(H-pb)+'" stroke-dasharray="4 4"/>';
  if(o.refY!=null) s+='<line class="axis" x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y(o.refY)+'" y2="'+Y(o.refY)+'" stroke-dasharray="4 4"/>';
  if(o.quad) o.quad.forEach(q=>{ s+='<text class="quad" x="'+(q.r?W-pr-6:pl+6)+'" y="'+(q.b?H-pb-6:pt+12)+'" text-anchor="'+(q.r?'end':'start')+'">'+esc(q.t)+'</text>'; });
  s+='<text x="'+((pl+W-pr)/2)+'" y="'+(H-6)+'" text-anchor="middle" class="axl">'+esc(o.xl)+'</text><text x="12" y="'+((pt+H-pb)/2)+'" text-anchor="middle" class="axl" transform="rotate(-90 12 '+((pt+H-pb)/2)+')">'+esc(o.yl)+'</text>';
  pts.slice().sort((a,b)=>(a.hl?1:0)-(b.hl?1:0)).forEach(p=>{ const cx=X(p.x), cy=Y(p.y); const tip=' data-tip="'+esc(p.tip||p.label||'')+'"'; const open=p.href?'<a href="'+esc(p.href)+'">':'', close=p.href?'</a>':''; if(p.img){ const sz=p.hl?30:22; s+=open+'<g'+tip+'><circle cx="'+cx+'" cy="'+cy+'" r="'+(sz/2+2)+'" class="'+(p.hl?'dothl':'dotbg')+'"/><image href="'+esc(p.img)+'" x="'+(cx-sz/2)+'" y="'+(cy-sz/2)+'" width="'+sz+'" height="'+sz+'"/></g>'+close; } else { s+=open+'<circle cx="'+cx+'" cy="'+cy+'" r="'+(p.hl?6:4)+'" class="'+(p.hl?'dotme':'dot')+'"'+tip+'/>'+(p.hl&&p.label?'<text class="lbl" x="'+(cx+8)+'" y="'+(cy+4)+'">'+esc(p.label)+'</text>':'')+close; } });
  return s+'</svg>'; }

/* ---------- team analytics ---------- */
const FACTOR_ROWS = [['efg','Effective FG%','oefg','Opp. effective FG%',v=>fpct(v)+'%'],['tov','Turnover %','otov','Opp. turnover %',v=>fpct(v)+'%'],['orb','Off. rebound %','drb','Def. rebound %',v=>fpct(v)+'%'],['ftr','Free throw rate','oftr','Opp. free throw rate',v=>fratio(v)]];
function fourFactorsHTML(ab){ const a=teamAdv(ab); if(!a) return ''; const row=(k,l,fmt)=>'<tr><td>'+esc(l)+'</td><td class="r"><b>'+esc(fmt(a[k]))+'</b></td><td class="c">'+rankPill(advRank(ab,k))+'</td><td class="fxcell">'+factorBar(ab,k,fmt)+'</td></tr>';
  return '<div class="grid g2"><div class="card"><div class="hd"><h3>Offense: the four factors</h3><span class="mini">'+esc(TSTAT_LABEL)+'</span></div><div class="bd" style="padding:0 6px 8px"><table class="tbl fx"><tbody>'+FACTOR_ROWS.map(r=>row(r[0],r[1],r[4])).join('')+'</tbody></table></div></div><div class="card"><div class="hd"><h3>Defense: the four factors</h3><span class="mini">what opponents do against them</span></div><div class="bd" style="padding:0 6px 8px"><table class="tbl fx"><tbody>'+FACTOR_ROWS.map(r=>row(r[2],r[3],r[4])).join('')+'</tbody></table></div></div></div><div class="mini" style="margin-top:6px">Dean Oliver\'s four factors, in rough order of importance: shooting (eFG% counts a three as 1.5 makes), turnovers per possession, share of misses rebounded, and free throws made per shot. The marker sits in the range from the league\'s worst to best; the tick is the league average.</div>'; }
function efficiencyTiles(ab){ const a=teamAdv(ab); if(!a) return ''; const lk=luckOf(ab); return '<div class="grid g6">'+tile('Offensive rating', num1(a.ortg), ordinal(advRank(ab,'ortg'))+' · points per 100')+tile('Defensive rating', num1(a.drtg), ordinal(advRank(ab,'drtg'))+' · allowed per 100')+tile('Net rating', sgn(a.net), ordinal(advRank(ab,'net'))+' of 30', a.net>=5?'gold':'')+tile('Pace', num1(a.pace), ordinal(advRank(ab,'pace'))+' fastest · possessions a game')+tile('True shooting', fpct(a.ts)+'%', ordinal(advRank(ab,'ts'))+' · allowed '+fpct(a.ots)+'%')+(lk?tile('Luck', (lk.luck>0?'+':'')+num1(lk.luck)+' W', lk.w+'-'+lk.l+' vs '+num1(lk.exp)+' expected ('+lk.season.slice(2)+')'):tile('3-point rate', fpct(a.tpar)+'%', 'of shots are threes'))+'</div>'+smartTiles(ab); }
function smartTiles(ab){ const a=teamAdv(ab); if(!a||a.anet==null) return ''; return '<div class="grid g3" style="margin-top:10px">'+tile('Schedule-adjusted net', sgn(a.anet), ordinal(advRank(ab,'anet'))+' · '+(Math.abs(a.sched)<0.75?'an average schedule':a.sched>0?'a tough schedule ('+sgn(a.sched)+')':'a soft schedule ('+sgn(a.sched)+')'), a.anet>=5?'gold':'')+(a.l10!=null?tile('Last 10 games', sgn(a.l10), 'net rating · season '+sgn(a.net)):'')+(a.shl!=null?tile('Shot luck', sgn(a.shl), 'per 100 · opponents shoot '+fpct(a.otpp)+'% from three'):'')+'</div>'; }
function styleHTML(ab){ const a=teamAdv(ab); if(!a) return ''; const rows=[['tpar','Threes per shot',v=>fpct(v)+'%'],['tpp','3-point %',v=>fpct(v)+'%'],['astr','Assisted baskets',v=>fpct(v)+'%'],['ftr','Free throws per shot',v=>fratio(v)],['stlr','Steals per 100',v=>num1(v)],['blkr','Block rate (2s)',v=>fpct(v)+'%'],['otpar','Opp. threes per shot',v=>fpct(v)+'%'],['otpp','Opp. 3-point %',v=>fpct(v)+'%']]; return '<div class="card"><div class="hd"><h3>Style</h3><span class="mini">how they play · rank of 30</span></div><div class="bd"><div class="ldgrid">'+rows.map(r=>'<div class="ldr-row"><span class="k">'+esc(r[1])+'</span><b>'+esc(r[2](a[r[0]]))+'</b> '+rankPill(advRank(ab,r[0]))+factorBar(ab,r[0],r[2])+'</div>').join('')+'</div></div></div>'; }
/* this season, game by game: net rating per game and a rolling ten-game line */
function trendHTML(ab){ const list=TG_BY_TEAM[ab]||[]; if(list.length<3) return ''; const pts=list.map((g,i)=>{ const one=advOf(tgSide(g,ab)); const win=list.slice(Math.max(0,i-9),i+1); const roll=tgSum(win,ab); return {g, net:one?one.net:0, roll:roll?roll.net:0}; }); const W=560,H=170,pl=30,pr=10,pt=10,pb=18; const mx=Math.max(20,...pts.map(p=>Math.abs(p.net))); const X=i=>pl+(W-pl-pr)*(pts.length===1?0.5:i/(pts.length-1)); const Y=v=>pt+(H-pt-pb)*(1-(v+mx)/(2*mx)); const bw=Math.max(1.5,(W-pl-pr)/pts.length-1.5);
  let s='<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Net rating by game with a ten-game rolling average">'; [-mx/2,0,mx/2].forEach(v=>{ s+='<line class="'+(v===0?'axis':'grid')+'" x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y(v)+'" y2="'+Y(v)+'"/><text x="'+(pl-4)+'" y="'+(Y(v)+4)+'" text-anchor="end">'+(v>0?'+':'')+Math.round(v)+'</text>'; });
  pts.forEach((p,i)=>{ const y=Y(Math.max(0,p.net)), h=Math.abs(Y(p.net)-Y(0)); s+='<rect class="'+(p.net>=0?'win':'loss')+'" opacity=".35" x="'+(X(i)-bw/2)+'" y="'+(p.net>=0?Y(p.net):Y(0))+'" width="'+bw+'" height="'+Math.max(1,h)+'" data-tip="<b>'+esc(fmtDate(p.g.date,false))+' '+(p.g.home===ab?'vs ':'at ')+esc(tshort(p.g.home===ab?p.g.away:p.g.home))+'</b><br>net rating '+sgn(p.net)+' · 10-game '+sgn(p.roll)+'"/>'; });
  s+='<path d="'+pts.map((p,i)=>(i?'L':'M')+num1(X(i))+' '+num1(Y(p.roll))).join(' ')+'" fill="none" stroke="var(--s1)" stroke-width="2.5" stroke-linejoin="round"/></svg>';
  const last10=tgSum(list.slice(-10),ab), all=tgSum(list,ab); const home=tgSum(list.filter(g=>g.home===ab),ab), road=tgSum(list.filter(g=>g.away===ab),ab);
  const cell=(x,k,fmt)=>x?fmt(x[k]):'—'; const row=(l,x)=>'<tr><td>'+esc(l)+'</td><td class="r">'+(x?x.gp:'')+'</td><td class="r">'+cell(x,'ortg',num1)+'</td><td class="r">'+cell(x,'drtg',num1)+'</td><td class="r"><b>'+cell(x,'net',sgn)+'</b></td><td class="r">'+cell(x,'pace',num1)+'</td><td class="r">'+cell(x,'efg',v=>fpct(v))+'</td><td class="r">'+cell(x,'oefg',v=>fpct(v))+'</td></tr>';
  return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Game by game</h3><span class="mini">net rating each game (bars) and over the last ten (line)</span></div><div class="bd">'+s+'<div class="tblwrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>Split</th><th class="r">G</th><th class="r">ORtg</th><th class="r">DRtg</th><th class="r">Net</th><th class="r">Pace</th><th class="r">eFG%</th><th class="r">Opp eFG%</th></tr></thead><tbody>'+row('Season',all)+row('Last 10',last10)+row('Home',home)+row('Road',road)+'</tbody></table></div></div></div>'; }
function teamAnalyticsHTML(ab){ const a=teamAdv(ab); if(!a) return '<div class="note">Team stats are not loaded yet.</div>'; return '<div class="mini" style="margin:-4px 0 10px">'+(TS_CUR?'This season\'s numbers.':'The '+esc(SEASON_LABEL)+' season has not started, so these are '+esc(PREV_LABEL)+' numbers; rosters have changed since.')+' Ratings are per 100 possessions; ranks are out of 30.</div>'+efficiencyTiles(ab)+teamRanksHTML(ab)+'<div style="margin-top:14px">'+fourFactorsHTML(ab)+'</div><div style="margin-top:14px">'+styleHTML(ab)+'</div>'+trendHTML(ab); }
/* league table and the efficiency map */
const LEAGUE_COLS=[['net','Net',sgn],['anet','Adj net',sgn],['l10','Last 10',sgn],['shl','Shot luck',sgn],['ortg','ORtg',num1],['drtg','DRtg',num1],['pace','Pace',num1],['efg','eFG%',v=>fpct(v)],['tov','TOV%',v=>fpct(v)],['orb','ORB%',v=>fpct(v)],['ftr','FT rate',v=>fratio(v)],['oefg','Opp eFG%',v=>fpct(v)],['otov','Opp TOV%',v=>fpct(v)],['drb','DRB%',v=>fpct(v)],['oftr','Opp FT rate',v=>fratio(v)],['tpar','3PA rate',v=>fpct(v)],['ts','TS%',v=>fpct(v)],['ppg','PPG',num1],['oppg','Opp PPG',num1],['tpp','3P%',v=>fpct(v)],['otpp','Opp 3P%',v=>fpct(v)],['astr','AST%',v=>fpct(v)],['stlr','STL/100',num1],['blkr','BLK%',v=>fpct(v)]];   /* 2026-11-12: seven more columns, so every row of the team rank card has a full list */
function leagueAnalyticsHTML(sortK){ sortK=LEAGUE_COLS.some(c=>c[0]===sortK)?sortK:'net'; const list=TEAMS.filter(t=>TADV[t.ab]).sort((a,b)=>{ const va=TADV[a.ab][sortK], vb=TADV[b.ab][sortK]; if(va==null) return vb==null?0:1; if(vb==null) return -1; return ADV_LOW[sortK]?va-vb:vb-va; }); const fav=favAb(); const lgO=advLeague('ortg');
  const pts=list.map(t=>({x:TADV[t.ab].ortg, y:TADV[t.ab].drtg, img:(logoOf(t)||{}).icon, tip:'<b>'+esc(t.full)+'</b><br>ORtg '+num1(TADV[t.ab].ortg)+' · DRtg '+num1(TADV[t.ab].drtg)+' · net '+sgn(TADV[t.ab].net), href:'#/team/'+enc(t.ab), hl:t.ab===fav}));
  let html='<div class="card"><div class="hd"><h3>Efficiency map</h3><span class="mini">'+esc(TSTAT_LABEL)+' · right is better offense, up is better defense</span></div><div class="bd">'+scatterSVG(pts,{W:820,H:500,xl:'Offensive rating (points per 100 possessions)', yl:'Defensive rating (allowed per 100)', xfmt:v=>num1(v), yfmt:v=>num1(v), invY:true, refX:lgO, refY:advLeague('drtg'), quad:[{t:'Good offense, good defense',r:true},{t:'Good defense only'},{t:'Good offense only',r:true,b:true},{t:'Struggling at both ends',b:true}], aria:'Offensive against defensive rating for every team'})+'</div></div>';
  html+='<div class="sec"><h2>Team analytics</h2><span class="muted">click a column to sort · ranks shaded green (top ten) and red (bottom ten)</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th class="r">Pyth W-L</th><th class="r">Luck</th>'+LEAGUE_COLS.map(c=>'<th class="r sort'+(c[0]===sortK?' sorted':'')+'" data-asort="'+c[0]+'">'+c[1]+'</th>').join('')+'</tr></thead><tbody>'+list.map((t,i)=>{ const a=TADV[t.ab]; const lk=luckOf(t.ab); return '<tr class="click'+(t.ab===fav?' hl':'')+'" data-href="#/team/'+enc(t.ab)+'"><td class="rk">'+(i+1)+'</td><td>'+chip(t.ab)+'</td><td class="r muted">'+(lk?Math.round(lk.exp)+'-'+Math.round(lk.w+lk.l-lk.exp):'—')+'</td><td class="r '+(lk&&lk.luck>=2?'pos':lk&&lk.luck<=-2?'neg':'')+'">'+(lk?(lk.luck>0?'+':'')+num1(lk.luck):'—')+'</td>'+LEAGUE_COLS.map(c=>{ const r=advRank(t.ab,c[0]), v=a[c[0]]; const cls=v==null?'':c[0]==='shl'?(v>=2?'pos':v<=-2?'neg':''):(r&&r<=10?'pos':r&&r>=21?'neg':''); return '<td class="r'+(c[0]===sortK?' b':'')+'"><span class="'+cls+'" style="font-weight:'+(c[0]===sortK?700:400)+'">'+(v==null?'—':esc(c[2](v)))+'</span></td>'; }).join('')+'</tr>'; }).join('')+'</tbody></table></div><div class="mini" style="margin-top:8px">Pace is possessions per game. The four factors: eFG% (shooting, a three counting as 1.5 makes), TOV% (turnovers per possession), ORB%/DRB% (share of available rebounds), FT rate (free throws made per field-goal try). "Luck" is actual wins minus the wins a Pythagorean formula expects from points scored and allowed (exponent '+PYTH+'); big gaps tend to shrink.</div>';
  html+='<div class="mini" style="margin-top:6px"><b>Adj net</b> is net rating with the schedule taken out: every game’s offense and defense judged against that opponent’s, home court removed. <b>Last 10</b> is net rating over the last ten games. <b>Shot luck</b> is points per 100 possessions that came from opponents’ three-point shooting being off the league rate (a defense controls how many threes it gives up, much less how many fall) and half of the team’s own free-throw shooting; plus means the bounces have gone its way. The power rating takes the same shot luck out.</div>';
  return html; }
document.addEventListener('click', e=>{ const th=e.target.closest('th[data-asort]'); if(!th) return; location.hash='#/rankings/analytics/'+th.dataset.asort; });

/* ---------- player rate stats ---------- */
function teamLineFor(ab, season){ const src = season===SEASON ? TSD.cur : season===SEASON-1 ? TSD.prev : null; const x=src&&src.teams&&src.teams[ab]; return x||null; }
const PADV_CACHE = new Map();
function pAdv(o){ if(!o) return null; if(PADV_CACHE.has(o)) return PADV_CACHE.get(o); const tm=teamLineFor(o.team, o.season); const t=tm&&tm.t, op=tm&&tm.o; const min=o.min||0; const tsa=(o.fga||0)+0.44*(o.fta||0);
  const r={ ts: tsa? o.pts/(2*tsa) : null, efg: o.fga? ((o.fgm||0)+0.5*(o.tpm||0))/o.fga : null, tpar: o.fga? (o.tpa||0)/o.fga : null, ftr: o.fga? (o.fta||0)/o.fga : null, astto: o.to? o.ast/o.to : null, tovp: (tsa+(o.to||0))? (o.to||0)/(tsa+(o.to||0)) : null,
    p36: min? o.pts*36/min : null, r36: min? o.reb*36/min : null, a36: min? o.ast*36/min : null,
    gmsc: o.pts + 0.4*(o.fgm||0) - 0.7*(o.fga||0) - 0.4*((o.fta||0)-(o.ftm||0)) + 0.4*o.reb + o.stl + 0.7*o.ast + 0.7*o.blk - 0.4*(o.pf||0) - o.to };
  if(t&&op&&min){ const tmMin=240; r.usg = (t.fga+0.44*t.fta+t.tov) ? (o.fga+0.44*o.fta+o.to)*(tmMin/5)/(min*(t.fga+0.44*t.fta+t.tov)) : null; const den=(min/(tmMin/5))*t.fgm-(o.fgm||0); r.astp = den>0 ? o.ast/den : null; r.rebp = (t.reb+op.reb) ? o.reb*(tmMin/5)/(min*(t.reb+op.reb)) : null; r.stlp = possOf(op) ? o.stl*(tmMin/5)/(min*possOf(op)) : null; r.blkp = (op.fga-op.tpa)>0 ? o.blk*(tmMin/5)/(min*(op.fga-op.tpa)) : null; }
  PADV_CACHE.set(o,r); return r; }
/* the comparison pool: regular rotation players from the same season */
const POOL_CACHE = {};
function playerPool(season){ if(POOL_CACHE[season]) return POOL_CACHE[season]; const src=season===SEASON?PS_CUR:PS_PREV; const list=Object.entries(src).map(([id,o])=>Object.assign({id},o)); const maxGp=Math.max(1,...list.map(o=>o.gp||0)); const pool=list.filter(o=>(o.min||0)>=15&&(o.gp||0)>=Math.max(Math.min(5,Math.ceil(maxGp*0.6)),Math.floor(maxGp*0.4))); /* early season: 60% of the games so far, up to 5 (a flat 5 emptied the Player stats page in week 1, 2026-10-28) */ return POOL_CACHE[season]={pool, maxGp}; }
const PCTL_CACHE = {};
function pctile(season, k, v, lowBetter){ if(v==null) return null; const key=season+'|'+k; if(!PCTL_CACHE[key]){ PCTL_CACHE[key]=playerPool(season).pool.map(o=>{ const a=pAdv(o); return k in a ? a[k] : o[k]; }).filter(x=>x!=null&&!isNaN(x)).sort((a,b)=>a-b); } const arr=PCTL_CACHE[key]; if(!arr.length) return null; let below=0; while(below<arr.length&&arr[below]<v) below++; const p=below/arr.length; return lowBetter?1-p:p; }
const PBARS=[['pts','Scoring','per game',v=>num1(v)],['ts','Efficiency','true shooting',v=>fpct(v)+'%'],['usg','Usage','share of possessions',v=>fpct(v)+'%'],['astp','Playmaking','assist %',v=>fpct(v)+'%'],['rebp','Rebounding','rebound %',v=>fpct(v)+'%'],['tovp','Ball security','turnovers per use',v=>fpct(v)+'%',true],['stlp','Steals','steal %',v=>fpct(v,1)+'%'],['blkp','Rim protection','block %',v=>fpct(v,1)+'%'],['tpar','Three-point volume','share of shots',v=>fpct(v)+'%'],['ftr','Getting to the line','FTA per shot',v=>fratio(v)],['gmsc','Overall','Game Score',v=>num1(v)]];
function playerAnalyticsHTML(o, label){ if(!o) return ''; const a=pAdv(o); const qual=playerPool(o.season).pool.some(x=>x.n===o.n&&x.team===o.team);
  const bars=PBARS.map(([k,l,sub,fmt,low])=>{ const v=k in a?a[k]:o[k]; if(v==null||isNaN(v)) return ''; const p=pctile(o.season,k,v,low); if(p==null) return ''; const cls=p>=0.8?'good':p<=0.2?'bad':''; return '<div class="pbar"><span class="pl">'+esc(l)+'<small>'+esc(sub)+'</small></span><span class="pv">'+esc(fmt(v))+'</span><span class="pt"><i class="'+cls+'" style="width:'+Math.max(2,Math.round(p*100))+'%"></i></span><span class="pp">'+Math.round(p*100)+'</span></div>'; }).join('');
  return '<div class="card"><div class="hd"><h3>Percentiles</h3><span class="mini">'+esc(label||'')+' · against rotation players (15+ minutes)</span></div><div class="bd">'+(qual?'':'<div class="mini" style="margin-bottom:6px">Not enough minutes to qualify for the comparison pool; percentiles are shown for reference.</div>')+'<div class="pbars">'+bars+'</div><div class="stat3" style="margin-top:12px">'+[['Per 36: PTS',a.p36],['REB',a.r36],['AST',a.a36],['eFG%',a.efg!=null?100*a.efg:null],['AST/TO',a.astto],['Game Score',a.gmsc]].map(x=>'<div><b>'+(x[1]==null?'—':num1(x[1]))+'</b><span>'+esc(x[0])+'</span></div>').join('')+'</div><div class="mini" style="margin-top:8px">True shooting counts threes and free throws; usage is the share of team possessions a player finishes while on the floor; assist, rebound, steal and block rates are per chance while on the floor. Game Score is John Hollinger\'s one-number box score summary (about 10 is average).</div></div></div>'; }
function rosterAnalyticsHTML(ab){ const cur=HAS_CUR_PS; const list=(ROST[ab]||[]).map(p=>({p, o:cur?psById(p.id):psPrevById(p.id)})).filter(x=>x.o&&x.o.gp>=Math.min(5,Math.max(2,Math.ceil(0.6*((TG_BY_TEAM[ab]||[]).length||9))))).sort((a,b)=>(b.o.min*b.o.gp)-(a.o.min*a.o.gp)); if(!list.length) return ''; const fav=favAb();
  const totalMin=list.reduce((s,x)=>s+x.o.min*x.o.gp,0);
  const pool=playerPool(cur?SEASON:SEASON-1).pool; const lgTS=pool.length?pool.reduce((s,o)=>s+(pAdv(o).ts||0),0)/pool.length:null;
  const pts=list.filter(x=>x.o.min>=10).map(x=>{ const a=pAdv(x.o); return {x:100*(a.usg||0), y:100*(a.ts||0), label:lastName(x.p.n), hl:true, tip:'<b>'+esc(x.p.n)+'</b><br>usage '+fpct(a.usg)+'% · TS '+fpct(a.ts)+'% · '+num1(x.o.pts)+' ppg', href:'#/player/'+enc(ab)+'/'+enc(x.p.n)}; }).filter(p=>p.x>0&&p.y>0);
  const bg=pool.filter(o=>o.team!==ab).map(o=>{ const a=pAdv(o); return {x:100*(a.usg||0), y:100*(a.ts||0), tip:esc(o.n)+' ('+esc(o.team)+')'}; }).filter(p=>p.x>0&&p.y>0);
  const cols=[['MIN',x=>num1(x.o.min)],['PTS',x=>num1(x.o.pts)],['TS%',x=>fpct(pAdv(x.o).ts)],['eFG%',x=>fpct(pAdv(x.o).efg)],['USG%',x=>fpct(pAdv(x.o).usg)],['AST%',x=>fpct(pAdv(x.o).astp)],['REB%',x=>fpct(pAdv(x.o).rebp)],['TOV%',x=>fpct(pAdv(x.o).tovp)],['STL%',x=>fpct(pAdv(x.o).stlp,1)],['BLK%',x=>fpct(pAdv(x.o).blkp,1)],['3PA rate',x=>fpct(pAdv(x.o).tpar)],['GmSc',x=>num1(pAdv(x.o).gmsc)]];
  let html='<div class="card" style="margin-top:14px"><div class="hd"><h3>Rate stats</h3><span class="mini">'+esc(cur?SEASON_LABEL:PREV_LABEL)+(cur?'':' (with the team he played for then)')+' · sorted by total minutes</span></div><div class="bd"><div class="tblwrap"><table class="tbl"><thead><tr><th>Player</th>'+cols.map(c=>'<th class="r">'+c[0]+'</th>').join('')+'</tr></thead><tbody>'+list.map(x=>'<tr class="click" data-href="#/player/'+enc(ab)+'/'+enc(x.p.n)+'"><td><b>'+esc(x.p.n)+'</b> <span class="dim">'+esc(x.p.pos)+(x.o.team!==ab?' · '+esc(x.o.team):'')+'</span></td>'+cols.map(c=>'<td class="r">'+c[1](x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  html+='<div class="grid g2" style="margin-top:12px"><div><div class="eyebrow" style="margin-bottom:4px">Usage vs. efficiency</div>'+scatterSVG(bg.map(p=>Object.assign(p,{hl:false})).concat(pts),{W:520,H:340,xl:'Usage % (share of possessions used)',yl:'True shooting %',xfmt:v=>Math.round(v)+'%',yfmt:v=>Math.round(v)+'%',refY:lgTS!=null?100*lgTS:null,aria:'Usage against true shooting'})+'<div class="mini">Gray dots are every rotation player in the league; the upper right is where stars live.</div></div>';
  const maxSh=list.length?list[0].o.min*list[0].o.gp/totalMin:1;
  html+='<div><div class="eyebrow" style="margin-bottom:6px">Who gets the minutes</div>'+list.slice(0,10).map(x=>{ const sh=x.o.min*x.o.gp/totalMin; return '<div class="bar-h" style="margin-top:5px"><span style="width:118px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" class="mini">'+esc(x.p.n)+'</span><div class="trk"><span style="width:'+Math.round(100*sh/maxSh)+'%"></span></div><b style="width:44px;text-align:right">'+Math.round(sh*100)+'%</b></div>'; }).join('')+'<div class="mini" style="margin-top:6px">Share of all minutes the players on today\'s roster logged'+(cur?'':' last season (for any team)')+'.</div></div></div></div></div>';
  return html; }

/* ---------- one rank card, the short version, biggest edges (2026-11-12, analytics upgrade; Jamo picked stat ranks
   everywhere, matchup edges, deeper player analytics and a plain-English read, one hub at a time: "Do NBA next") ----------
   This hub already ranked its advanced numbers (advRank, the four factors, the Team analytics table) and had a matchup
   card on game pages, so this fills the gaps, all from those same ranks (nothing is written by AI):
   - teamRanksHTML: every key number with its rank of 30 in one card on the team's Analytics section (green top 10, red
     bottom 10, the hub's own split); each row opens the league table sorted by that stat. Pace, threes per shot and
     assisted baskets are style, not good or bad, so they stay gray.
   - teamReadHTML: "The short version" on the team overview: where the offense and defense stand, what the team is
     best and worst at, how it plays, its record in close games and whether it is trending up or down.
   - nbaEdgesHTML: the up-to-three widest rank gaps, spelled out at the top of the game page's matchup card.
   A row is [stat key in TADV, name, group, how to print it, 1 = style only]. */
const NBA_RK_ROWS=[['ppg','Points per game','Offense',num1],['ortg','Points per 100 possessions','Offense',num1],['efg','Effective field goal %','Offense',v=>fpct(v)+'%'],['tpp','3-point %','Offense',v=>fpct(v)+'%'],
  ['tpar','Threes per shot','Offense',v=>fpct(v)+'%',1],['ftr','Free throws per shot','Offense',fratio],['tov','Turnovers per possession','Offense',v=>fpct(v)+'%'],['orb','Offensive rebound %','Offense',v=>fpct(v)+'%'],['astr','Assisted baskets','Offense',v=>fpct(v)+'%',1],
  ['oppg','Points allowed per game','Defense',num1],['drtg','Points allowed per 100','Defense',num1],['oefg','Opponent effective FG%','Defense',v=>fpct(v)+'%'],['otpp','Opponent 3-point %','Defense',v=>fpct(v)+'%'],
  ['otov','Turnovers forced per possession','Defense',v=>fpct(v)+'%'],['drb','Defensive rebound %','Defense',v=>fpct(v)+'%'],['oftr','Opponent free throws per shot','Defense',fratio],['stlr','Steals per 100','Defense',num1],['blkr','Block rate','Defense',v=>fpct(v)+'%'],
  ['net','Net rating','Overall',sgn],['pace','Pace','Overall',num1,1],['ts','True shooting %','Overall',v=>fpct(v)+'%']];
const nbaPoss=n=>n+(/s$/i.test(n)?'’':'’s');
function teamRanksHTML(ab){ const a=teamAdv(ab); if(!a) return '';
  const grp=g=>'<div class="srk-g"><div class="srk-h">'+g+'</div>'+NBA_RK_ROWS.filter(d=>d[2]===g).map(d=>{ const v=a[d[0]], r=advRank(ab,d[0]); if(v==null||isNaN(v)||!r) return '';
    return '<a class="srk-r" href="#/rankings/analytics/'+d[0]+'"><span class="k">'+esc(d[1])+'</span><span class="v">'+esc(d[3](v))+'</span><span class="r'+(d[4]?'':r<=10?' top':r>=21?' low':'')+'">'+ordinal(r)+'</span></a>'; }).join('')+'</div>';
  return '<div class="card srk" id="s-ranks" style="margin-top:14px"><div class="hd"><h3>Where the '+esc(tshort(ab))+' rank in the NBA</h3><span class="mini">'+esc(TSTAT_LABEL)+' · out of 30 · green is top 10, red is bottom 10 · tap a stat for the full list</span></div><div class="bd"><div class="srk-grid">'+grp('Offense')+grp('Defense')+grp('Overall')+'</div></div></div>'; }
function teamReadHTML(ab){ const a=teamAdv(ab); if(!a||!TS_CUR) return ''; const r=k=>advRank(ab,k);
  const tier=x=>x<=4?'one of the best in the league':x<=10?'strong':x<=20?'about average':x<=26?'below average':'near the bottom';
  const L=[['efg','shooting'],['tpp','three-point shooting'],['tov','taking care of the ball'],['orb','offensive rebounding'],['ftr','getting to the line'],['oefg','defending shots'],['otpp','defending the three'],['otov','forcing turnovers'],['drb','defensive rebounding'],['oftr','keeping teams off the line'],['blkr','protecting the rim'],['stlr','getting steals']];
  const ranked=L.map(x=>({w:x[1], r:r(x[0])})).filter(x=>x.r); const best=ranked.slice().sort((x,y)=>x.r-y.r).filter(x=>x.r<=5).slice(0,3), worst=ranked.slice().sort((x,y)=>y.r-x.r).filter(x=>x.r>=26).slice(0,2);
  let txt=''; if(r('ortg')) txt+='<b>Offense:</b> '+tier(r('ortg'))+' ('+ordinal(r('ortg'))+' in points per 100 possessions).'; if(r('drtg')) txt+=' <b>Defense:</b> '+tier(r('drtg'))+' ('+ordinal(r('drtg'))+' in points allowed per 100).';
  if(best.length) txt+=' <b>Best at:</b> '+best.map(x=>x.w+' ('+ordinal(x.r)+')').join(', ')+'.'; if(worst.length) txt+=' <b>Soft spots:</b> '+worst.map(x=>x.w+' ('+ordinal(x.r)+')').join(', ')+'.';
  if(r('pace')&&r('pace')<=5) txt+=' Plays fast ('+ordinal(r('pace'))+' in pace).'; else if(r('pace')>=26) txt+=' Plays slow ('+ordinal(r('pace'))+' in pace).';
  if(r('tpar')&&r('tpar')<=5) txt+=' Lives at the three-point line ('+ordinal(r('tpar'))+' in threes per shot).'; else if(r('tpar')>=26) txt+=' Rarely shoots threes ('+ordinal(r('tpar'))+' in threes per shot).';
  const close=(teamGames[ab]||[]).filter(g=>g.counts&&g.played&&Math.abs(g.hs-g.as)<=5), cw=close.filter(g=>(g.home===ab?g.hs-g.as:g.as-g.hs)>0).length; if(close.length>=2) txt+=' '+cw+'-'+(close.length-cw)+' in games decided by 5 or fewer.';
  if(a.anet!=null&&Math.abs(a.sched)>=1.5) txt+=' Has played a '+(a.sched>0?'tough':'soft')+' schedule: adjusted for opponents, its net rating is '+sgn(a.anet)+' ('+ordinal(advRank(ab,'anet'))+'), against '+sgn(a.net)+' as played.';
  if(a.shl!=null&&Math.abs(a.shl)>=2) txt+=' '+(a.shl>0?'Some luck in there: opponents are hitting only ':'Some bad luck in there: opponents are hitting ')+fpct(a.otpp)+'% of their threes ('+(a.shl>0?ordinal(advRank(ab,'otpp'))+'-lowest':ordinal(31-advRank(ab,'otpp'))+'-highest')+' in the league), which a defense mostly can’t control. Without the shooting luck, the net rating would be about '+sgn(a.lnet)+'.';
  const list=TG_BY_TEAM[ab]||[]; if(list.length>=12){ const l10=tgSum(list.slice(-10),ab), all=tgSum(list,ab); if(l10&&all){ const d=l10.net-all.net; if(d>=4) txt+=' Playing better lately: '+sgn(l10.net)+' net rating over the last 10 games, '+sgn(all.net)+' on the season.'; else if(d<=-4) txt+=' Slipping lately: '+sgn(l10.net)+' net rating over the last 10 games, '+sgn(all.net)+' on the season.'; } }
  { const ij=[]; const tl=injToll(ab); if(tl&&tl.gp>=8&&tl.avg>=0.8) ij.push('missing regulars have cost it about '+num1(tl.avg)+' points a game ('+ordinal(tl.rank)+'-most in the league); its power rating is the team with them back.');
    const ng=(teamGames[ab]||[]).find(g=>!g.played&&!g.live&&g.date>=todayStr); if(ng){ const o=outFor(ab,ng).filter(x=>x.v>=0.3); if(o.length){ const s=o.reduce((q,x)=>q+x.v,0); ij.push('<b>Out next game:</b> '+o.slice(0,3).map(x=>esc(x.n)+(x.w<1?' (day-to-day)':'')).join(', ')+(o.length>3?' and '+(o.length-3)+' more':'')+' ('+esc(fmtDate(ng.date,false))+'), about '+num1(s)+(s>=0.95&&s<1.05?' point':' points')+' off its rating.'); } }
    ij.forEach(x=>{ txt+=' '+(/^<b>/.test(x)?x:'<b>Injuries:</b> '+x); }); }
  return txt?'<div class="sec" id="s-read"><h2>The short version</h2><span class="muted">from this season’s numbers · ranks are out of 30</span></div><div class="note tread">'+txt+'</div>':''; }
const NBA_EDGE=[['ortg','drtg','offense','defense'],['efg','oefg','shooting','shot defense'],['tpp','otpp','three-point shooting','three-point defense'],['tov','otov','ball security','knack for forcing turnovers'],['orb','drb','offensive rebounding','defensive rebounding'],['ftr','oftr','trips to the line','habit of keeping teams off the line']];
function nbaEdgesHTML(A, H){ const rows=[]; [[A,H],[H,A]].forEach(([o,d])=>NBA_EDGE.forEach(p=>{ const ro=advRank(o,p[0]), rd=advRank(d,p[1]); if(ro&&rd) rows.push({o,d,p,ro,rd,gap:rd-ro}); }));
  const top=rows.filter(x=>Math.abs(x.gap)>=10).sort((x,y)=>Math.abs(y.gap)-Math.abs(x.gap)).slice(0,3); if(!top.length) return '';
  const say=x=>x.gap>0?'The <b>'+esc(nbaPoss(tshort(x.o)))+'</b> '+x.p[2]+' ('+ordinal(x.ro)+') against the '+esc(nbaPoss(tshort(x.d)))+' '+x.p[3]+' ('+ordinal(x.rd)+')':'The <b>'+esc(nbaPoss(tshort(x.d)))+'</b> '+x.p[3]+' ('+ordinal(x.rd)+') against the '+esc(nbaPoss(tshort(x.o)))+' '+x.p[2]+' ('+ordinal(x.ro)+')';
  return '<div class="edg-top"><div class="edg-h">Biggest edges</div>'+top.map(x=>'<div class="edg-b" style="--ec:'+uiColor(team(x.gap>0?x.o:x.d))+'">'+say(x)+'</div>').join('')+'</div>'; }
/* ---------- game page: how the two match up ---------- */
function matchupHTML(g){ const A=team(g.away), H=team(g.home); const a=teamAdv(A.ab), h=teamAdv(H.ab); if(!a||!h||g.pre||g.other) return ''; const lgO=advLeague('ortg');
  const pace=(a.pace+h.pace)/2; const exA=(a.ortg+h.drtg-lgO), exH=(h.ortg+a.drtg-lgO); const ptsA=pace*exA/100, ptsH=pace*exH/100+HCA/2, adjA=ptsA-HCA/2;
  const side=(off,def,offAb,defAb)=>'<div class="bxwrap"><table class="tbl fx"><thead><tr><th></th><th class="r">'+esc(tshort(offAb))+' offense</th><th class="r">'+esc(tshort(defAb))+' defense</th><th class="r">Edge</th></tr></thead><tbody>'+[['efg','oefg','Effective FG%',false],['tov','otov','Turnover %',true],['orb','drb','Rebounding',null],['ftr','oftr','Free throw rate',false]].map(([ko,kd,l,inv])=>{ const vo=off[ko], vd=def[kd]; const ro=advRank(offAb,ko), rd=advRank(defAb,kd); let edge; if(ko==='orb'){ edge = (vo+(1-vd))/2 - (advLeague('orb')+(1-advLeague('drb')))/2; } else { const lg=advLeague(ko); edge = inv ? -((vo+vd)/2-lg) : ((vo+vd)/2-lg); } const who=edge>0.004?tshort(offAb):edge<-0.004?tshort(defAb):'even'; const f=ko==='ftr'?fratio:fpct; return '<tr><td>'+esc(l)+'</td><td class="r">'+f(vo)+' '+rankPill(ro)+'</td><td class="r">'+f(vd)+' '+rankPill(rd)+'</td><td class="r small">'+esc(who)+'</td></tr>'; }).join('')+'</tbody></table></div>';
  return '<div class="card" style="margin-top:14px"><div class="hd"><h3>How they match up</h3><span class="mini">'+esc(TSTAT_LABEL)+' team stats · ranks of 30</span></div><div class="bd"><div class="grid g3" style="margin-bottom:10px">'+tile('Projected pace', num1(pace), 'possessions (avg of the two)')+tile('Efficiency says', tshort(A.ab)+' '+Math.round(adjA)+', '+tshort(H.ab)+' '+Math.round(ptsH), 'ratings × pace, home court split')+tile('Net ratings', sgn(a.net)+' / '+sgn(h.net), tshort(A.ab)+' / '+tshort(H.ab))+'</div>'+nbaEdgesHTML(A.ab,H.ab)+'<div class="eyebrow">When the '+esc(A.disp)+' have the ball</div>'+side(a,h,A.ab,H.ab)+'<div class="eyebrow" style="margin-top:10px">When the '+esc(H.disp)+' have the ball</div>'+side(h,a,H.ab,A.ab)+(TS_CUR?'':'<div class="mini" style="margin-top:6px">Last season\'s numbers until this season has a few weeks of games; rosters have changed since.</div>')+'</div></div>'; }

/* ---------- leaders: the advanced tables and the league usage map ---------- */
const ADV_LEADERS=[['ts','True shooting %',v=>fpct(v)+'%',false,o=>o.fga>=8],['usg','Usage %',v=>fpct(v)+'%',false,null],['gmsc','Game Score',v=>num1(v),false,null],['astp','Assist %',v=>fpct(v)+'%',false,null],['rebp','Rebound %',v=>fpct(v)+'%',false,null],['stlp','Steal %',v=>fpct(v,1)+'%',false,null],['blkp','Block %',v=>fpct(v,1)+'%',false,null],['p36','Points per 36',v=>num1(v),false,o=>o.min>=20],['astto','Assists per turnover',v=>num1(v),false,o=>o.ast>=3]];
function advancedLeadersHTML(){ const season=HAS_CUR_PS?SEASON:SEASON-1; const {pool}=playerPool(season); if(!pool.length) return ''; const fav=favAb();
  let html='<div class="sec"><h2>Advanced</h2><span class="muted">rate stats for rotation players (15+ minutes, 40% of games)</span></div><div class="ldrgrid">'+ADV_LEADERS.map(([k,name,fmt,low,f])=>{ const list=pool.filter(o=>!f||f(o)).map(o=>({o,v:pAdv(o)[k]})).filter(x=>x.v!=null&&!isNaN(x.v)).sort((a,b)=>low?a.v-b.v:b.v-a.v).slice(0,10); return '<div class="card ldrcard"><div class="hd"><h3>'+esc(name)+'</h3></div><div class="bd">'+list.map((x,i)=>'<div class="row'+(x.o.team===fav?' me':'')+'"><span class="rk">'+(i+1)+'</span><span class="who">'+(T[x.o.team]?chipLogo(x.o.team):'')+playerLink(x.o.team,x.o.n)+'<span class="mini">'+esc(x.o.team)+'</span></span><span class="v">'+esc(fmt(x.v))+'</span></div>').join('')+'</div></div>'; }).join('')+'</div>';
  const pts=pool.filter(o=>o.min>=20).map(o=>{ const a=pAdv(o); return {x:100*(a.usg||0), y:100*(a.ts||0), hl:o.team===fav, label:lastName(o.n), tip:'<b>'+esc(o.n)+'</b> ('+esc(o.team)+')<br>usage '+fpct(a.usg)+'% · TS '+fpct(a.ts)+'% · '+num1(o.pts)+' ppg', href:T[o.team]?'#/player/'+enc(o.team)+'/'+enc(o.n):null}; }).filter(p=>p.x>0&&p.y>0);
  const lgTS=pool.reduce((s,o)=>s+(pAdv(o).ts||0),0)/pool.length;
  html+='<div class="card" style="margin-top:14px"><div class="hd"><h3>Usage vs. efficiency</h3><span class="mini">every player with 20+ minutes a game · '+esc(team(fav).disp)+' highlighted</span></div><div class="bd">'+scatterSVG(pts,{W:760,H:430,xl:'Usage % (share of team possessions used while on the floor)',yl:'True shooting %',xfmt:v=>Math.round(v)+'%',yfmt:v=>Math.round(v)+'%',refY:100*lgTS,aria:'League usage against true shooting'})+'<div class="mini">The dashed line is the league-average true shooting for rotation players. High usage at high efficiency is the rarest thing in the sport.</div></div></div>';
  return html; }
/* =========================================================
   Salary cap: payrolls against the cap, tax line and aprons; contracts and values; the rules, with a tax calculator
   ========================================================= */
const TIER_ORDER = ['ap2','ap1','tax','over','room','floor','tbd'];
function tierPill(k){ return k&&TIERS[k] ? '<span class="pill tier t-'+k+'">'+esc(TIERS[k].short)+'</span>' : ''; }
const seasonLbl = y => (y-1)+'-'+String(y).slice(2);
function andList(a){ return a.length<2 ? a.join('') : a.slice(0,-1).join(', ')+' and '+a[a.length-1]; }
/* payroll minus a line: + is over it, − is room under it */
function vsLine(pay, line){ const d=pay-line; return '<span class="'+(d>0?'neg':'pos')+'">'+(d>0?'+':'−')+moneyM(Math.abs(d))+'</span>'; }
const SAL_NOTE = 'Salaries come from Basketball-Reference’s contract list, which has this summer’s new deals, and ESPN fills in the rest. First-round picks ESPN hasn\'t posted yet are shown at 120% of their rookie-scale salary, which is what nearly all of them sign for. Dead money for waived players, cap holds and exceptions aren\'t in ESPN\'s feed, so a payroll here can differ from official team salary by a few million. The cap, tax and apron figures are the league\'s official '+SEASON_LABEL+' numbers.';

/* ---------- contract value: what a player's production goes for on the open market ---------- */
/* A straight-line fit of salary on Game Score per game across veterans past their rookie deals (it explains about 60% of
   what they're paid). Worth = the fitted salary for a player's Game Score; value = worth minus actual pay. */
const gmscOf = o => o.pts + 0.4*(o.fgm||0) - 0.7*(o.fga||0) - 0.4*((o.fta||0)-(o.ftm||0)) + 0.4*(o.reb||0) + (o.stl||0) + 0.7*(o.ast||0) + 0.7*(o.blk||0) - 0.4*(o.pf||0) - (o.to||0);
let VALUE_CACHE = null;
function valueModel(){ if(VALUE_CACHE) return VALUE_CACHE; const cur=HAS_CUR_PS; const src=cur?PS_CUR:PS_PREV; const maxGp=Math.max(1,...Object.values(src).map(o=>o.gp||0)); const minGp=cur?Math.max(5,Math.round(maxGp*0.4)):25;
  const pool=[]; Object.keys(ROST).forEach(ab=>ROST[ab].forEach(p=>{ const c=salOf(p.id), o=src[p.id]; if(!c||!(c.s>0)||c.f==='tw'||!o||(o.gp||0)<minGp) return; pool.push({p, ab, c, o, g:gmscOf(o)}); }));
  const fit=pool.filter(x=>x.p.exp>=4&&x.c.f!=='rk'); let a=0, b=0;
  if(fit.length>=40){ const mx=fit.reduce((s,x)=>s+x.g,0)/fit.length, my=fit.reduce((s,x)=>s+x.c.s,0)/fit.length; const sxx=fit.reduce((s,x)=>s+(x.g-mx)*(x.g-mx),0); b=sxx?fit.reduce((s,x)=>s+(x.g-mx)*(x.c.s-my),0)/sxx:0; a=my-b*mx; }
  const lo=CAPL?CAPL.cap*0.008:1.3e6, hi=CAPL?CAPL.cap*0.35:57e6;
  pool.forEach(x=>{ x.worth=b>0?Math.min(hi,Math.max(lo,a+b*x.g)):null; x.surplus=x.worth==null?null:x.worth-x.c.s; });
  const ok=pool.filter(x=>x.surplus!=null);
  return VALUE_CACHE={label:cur?SEASON_LABEL:PREV_LABEL, pool:ok, byId:Object.fromEntries(ok.map(x=>[x.p.id,x])), n:fit.length}; }

/* ---------- the league page ---------- */
const CAP_MODES = [['payrolls','Payrolls','Team payrolls'],['contracts','Contracts','Contracts'],['rules','How it works','How the cap works']];
function renderCap(mode, arg){ setNav('cap'); mode=CAP_MODES.some(m=>m[0]===mode)?mode:'payrolls'; const m=CAP_MODES.find(x=>x[0]===mode);
  const sub={payrolls:'Every team\'s '+SEASON_LABEL+' payroll against the salary cap, the luxury-tax line and the two aprons. Totals add up the salaries ESPN has posted, with this summer\'s first-round picks at their rookie-scale pay. New deals ESPN hasn\'t posted yet are counted as pending, so some totals will still go up.',
    contracts:'The biggest deals in the league, the best and worst values for the production, the biggest raises, expiring contracts and career earnings.',
    rules:'The numbers the league set for '+SEASON_LABEL+', what each line means for a team, and a luxury-tax calculator.'}[mode];
  let html='<div class="page-head"><div><div class="eyebrow">Salary cap · '+esc(SEASON_LABEL)+'</div><h1>'+esc(m[2])+'</h1><div class="sub">'+esc(sub)+'</div></div><div class="seg">'+CAP_MODES.map(x=>'<a href="#/cap/'+x[0]+'" class="'+(mode===x[0]?'on':'')+'">'+x[1]+'</a>').join('')+'</div></div>';
  if(!CAPL){ view.innerHTML=html+'<div class="note">The '+esc(SEASON_LABEL)+' cap figures are not on this page yet.</div>'; return; }
  if(mode!=='contracts') html+=capLinesHTML();
  if(!HAS_SAL&&mode!=='rules'){ view.innerHTML=html+'<div class="note" style="margin-top:12px">Player salaries have not loaded yet.</div>'; return; }
  html+= mode==='payrolls' ? payrollsHTML(arg) : mode==='contracts' ? contractsHTML() : rulesHTML();
  html+='<div class="mini" style="margin-top:14px">'+esc(SAL_NOTE)+'</div>';
  view.innerHTML=html; if(mode==='rules') initTaxCalc(); }
function capLinesHTML(){ const c=CAPL; return '<div class="grid g6">'+tile('Salary cap',moneyM(c.cap,2),'cap room is measured from here')+tile('Luxury tax',moneyM(c.tax,2),'payroll above it is taxed','gold')+tile('First apron',moneyM(c.ap1,2),'tighter trade and signing rules')+tile('Second apron',moneyM(c.ap2,2),'the strictest limits')+tile('Salary floor',moneyM(c.floor,2),'the least a team can spend')+tile('Mid-level',moneyM(c.mle,2),'taxpayer '+moneyM(c.tmle,2)+' · room '+moneyM(c.rmle,2))+'</div>'; }

const PAY_SORTS = {pay:1, pend:1, wins:1, cpw:1};
function payrollsHTML(sortK){ const c=CAPL; const fav=favAb(); sortK=PAY_SORTS[sortK]?sortK:'pay';
  const L=TEAMS.map(t=>{ const x=payroll(t.ab); const w=stats(t.ab).projW; return Object.assign({}, x, {k:teamTier(x), wins:w, bill:taxBill(x.pay,false), cpw:w>0?x.pay/w:null}); });
  const counts={}; L.forEach(x=>{ counts[x.k]=(counts[x.k]||0)+1; }); const pend=L.reduce((s,x)=>s+x.vets.length,0);
  let html='<div class="tierchips">'+TIER_ORDER.filter(k=>counts[k]).map(k=>'<span class="t-'+k+'"><i></i><b>'+counts[k]+'</b> '+esc(TIERS[k].lbl.charAt(0).toLowerCase()+TIERS[k].lbl.slice(1))+'</span>').join('')+(pend?'<span class="pendnote">'+pend+' veteran deal'+(pend>1?'s':'')+' across the league still to be posted</span>':'')+'</div>';
  html+='<div class="card" style="margin-top:12px"><div class="hd"><h3>The cap ladder</h3><span class="mini">'+esc(SEASON_LABEL)+' payroll so far · click a team for its cap sheet</span></div><div class="bd">'+capLadderHTML(L)+'</div></div>';
  const list=L.slice().sort((a,b)=> sortK==='wins' ? b.wins-a.wins : sortK==='cpw' ? (a.cpw??1e15)-(b.cpw??1e15) : sortK==='pend' ? (b.vets.length-a.vets.length)||(b.pay-a.pay) : b.pay-a.pay);
  const th=(k,l)=>'<th class="r sort'+(k===sortK?' sorted':'')+'" data-csort="'+k+'">'+l+'</th>';
  html+='<div class="sec"><h2>Every payroll</h2><span class="muted">click Payroll, Pending, Proj. wins or $ per win to sort · + is over a line, − is room under it</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th>'+th('pay','Payroll')+'<th>Status</th><th class="r">vs cap</th><th class="r">vs tax</th><th class="r">vs 1st apron</th><th class="r">vs 2nd apron</th><th class="r">Tax bill</th><th class="r">Contracts</th>'+th('pend','Pending')+th('wins','Proj. wins')+th('cpw','$ per win')+'</tr></thead><tbody>'+list.map((x,i)=>'<tr class="click'+(x.ab===fav?' hl':'')+'" data-href="#/team/'+enc(x.ab)+'#s-money"><td class="rk">'+(i+1)+'</td><td>'+chip(x.ab)+'</td><td class="r"><b>'+moneyM(x.pay)+'</b></td><td>'+tierPill(x.k)+'</td><td class="r">'+vsLine(x.pay,c.cap)+'</td><td class="r">'+vsLine(x.pay,c.tax)+'</td><td class="r">'+vsLine(x.pay,c.ap1)+'</td><td class="r">'+vsLine(x.pay,c.ap2)+'</td><td class="r">'+(x.bill?moneyM(x.bill):'<span class="dim">—</span>')+'</td><td class="r">'+x.on.length+(x.est.length?' <span class="dim">('+x.est.length+' est.)</span>':'')+'</td><td class="r">'+(x.vets.length?'<span data-tip="'+esc(esc(andList(x.vets.map(v=>v.p.n))))+'">'+x.vets.length+'</span>':'<span class="dim">0</span>')+'</td><td class="r">'+Math.round(x.wins)+'</td><td class="r">'+(x.cpw?moneyM(x.cpw,2):'—')+'</td></tr>').join('')+'</tbody></table></div>';
  html+='<div class="mini" style="margin-top:8px">Tax bill is estimated at first-time rates; teams that paid tax in three of the previous four seasons pay more (see How it works). Contracts counts posted salaries, with rookie-scale estimates in brackets. Pending counts veterans on the roster whose new deal ESPN hasn\'t posted. Projected wins and cost per win use this page\'s model.</div>';
  const pts=L.map(x=>{ const t=team(x.ab); return {x:x.pay/1e6, y:x.wins, img:(logoOf(t)||{}).icon, tip:'<b>'+esc(t.full)+'</b><br>'+moneyM(x.pay)+' payroll · '+Math.round(x.wins)+' projected wins', href:'#/team/'+enc(x.ab)+'#s-money', hl:x.ab===fav}; });
  html+='<div class="card" style="margin-top:16px"><div class="hd"><h3>Spending vs. winning</h3><span class="mini">payroll so far against this page\'s projected wins</span></div><div class="bd">'+scatterSVG(pts,{W:820,H:460,xl:'Payroll ($ millions)',yl:'Projected wins',xfmt:v=>'$'+Math.round(v)+'M',yfmt:v=>String(Math.round(v)),refX:c.tax/1e6,refY:GAMES/2,quad:[{t:'Winning on a budget'},{t:'Paying for wins',r:true},{t:'Cheap and rebuilding',b:true},{t:'Paying, not winning',r:true,b:true}],aria:'Payroll against projected wins for every team'})+'<div class="mini" style="margin-top:6px">Dashed lines: the luxury-tax line and a .500 record.</div></div></div>';
  return html; }

/* every payroll on one axis, with the floor, cap, tax line and aprons drawn through it */
function capLadderHTML(L){ const c=CAPL; const fav=favAb(); const list=L.slice().sort((a,b)=>b.pay-a.pay); const pays=list.map(x=>x.pay);
  const lo=Math.max(0,Math.floor(Math.min(...pays,c.floor)/1e7)*1e7-1e7), hi=Math.ceil(Math.max(...pays,c.ap2)/1e7)*1e7+1e7;
  const X=v=>(100*(v-lo)/(hi-lo)).toFixed(2)+'%';
  const LINES=[['floor','Floor','Floor',c.floor,1],['cap','Cap','Cap',c.cap,0],['tax','Tax','Tax',c.tax,1],['ap1','1st apron','A1',c.ap1,0],['ap2','2nd apron','A2',c.ap2,1]];
  const marks=LINES.map(l=>'<i class="cl-line l-'+l[0]+'" style="left:'+X(l[3])+'"></i>').join('');
  let h='<div class="capladder"><div class="cl-row cl-head" aria-hidden="true"><span></span><span></span><span class="cl-trk">'+LINES.map(l=>'<span class="cl-lbl r'+l[4]+' l-'+l[0]+'" style="left:'+X(l[3])+'"><span class="lg">'+esc(l[1])+'</span><span class="sm">'+esc(l[2])+'</span></span>').join('')+'</span><span></span></div>';
  list.forEach((x,i)=>{ const t=team(x.ab); const k=x.k||teamTier(x); const others=x.miss.length-x.vets.length;
    const tip='<b>'+esc(t.full)+'</b><br>'+esc(moneyFull(x.pay))+' · '+esc(TIERS[k].lbl)+'<br>'+x.on.length+' contracts posted'+(x.est.length?' ('+x.est.length+' rookie-scale estimate'+(x.est.length>1?'s':'')+')':'')+(x.vets.length?'<br>'+x.vets.length+' veteran deal'+(x.vets.length>1?'s':'')+' not posted yet':'')+(others?'<br>'+others+' more on the roster without a posted deal (camp, two-way or unsigned)':'');
    h+='<a class="cl-row'+(x.ab===fav?' me':'')+'" href="#/team/'+enc(x.ab)+'#s-money" data-tip="'+esc(tip)+'"><span class="cl-rk">'+(i+1)+'</span><span class="cl-tm">'+chip(x.ab,{short:true,nolink:true})+'</span><span class="cl-trk">'+marks+'<i class="cl-stem" style="width:'+X(x.pay)+'"></i><i class="cl-dot t-'+k+'" style="left:'+X(x.pay)+'"></i></span><span class="cl-v">'+moneyM(x.pay)+(x.vets.length?'<small>+'+x.vets.length+' pending</small>':'')+'</span></a>'; });
  const ticks=[]; for(let v=Math.ceil(lo/25e6)*25e6; v<=hi; v+=25e6) ticks.push(v);
  h+='<div class="cl-row cl-axis" aria-hidden="true"><span></span><span></span><span class="cl-trk">'+ticks.map((v,i)=>'<span class="cl-tick'+(i%2?' minor':'')+'" style="left:'+X(v)+'">$'+Math.round(v/1e6)+'M</span>').join('')+'</span><span></span></div></div>';
  h+='<div class="legend" style="margin-top:12px">'+TIER_ORDER.map(k=>'<span class="t-'+k+'"><i></i>'+esc(TIERS[k].lbl)+'</span>').join('')+'</div>';
  return h; }

/* ---------- league contract lists ---------- */
function contractsHTML(){ const fav=favAb(); const all=[]; Object.keys(ROST).forEach(ab=>ROST[ab].forEach(p=>{ const c=salOf(p.id); if(c) all.push({p, ab, c}); }));
  const paid=all.filter(x=>x.c.s>0&&x.c.f!=='tw'), real=paid.filter(x=>x.c.f!=='rk');
  const row=(x,i,v,sub)=>'<div class="row'+(x.ab===fav?' me':'')+'"><span class="rk">'+(i+1)+'</span><span class="who">'+chipLogo(x.ab)+playerLink(x.ab,x.p.n)+'<span class="mini">'+esc(sub)+'</span></span><span class="v">'+v+'</span></div>';
  const card=(title,sub,list,fn)=>'<div class="card ldrcard"><div class="hd"><h3>'+esc(title)+'</h3><span class="mini">'+esc(sub)+'</span></div><div class="bd">'+(list.length?list.map(fn).join(''):'<div class="mini">Nothing to show yet.</div>')+'</div></div>';
  const vm=valueModel();
  const top=real.slice().sort((a,b)=>b.c.s-a.c.s).slice(0,12);
  const best=vm.pool.slice().sort((a,b)=>b.surplus-a.surplus).slice(0,12), worst=vm.pool.slice().sort((a,b)=>a.surplus-b.surplus).slice(0,12);
  const raise=real.map(x=>Object.assign({d:x.c.s-paidIn(x.c,SEASON-1)},x)).filter(x=>paidIn(x.c,SEASON-1)>0&&x.d>0).sort((a,b)=>b.d-a.d).slice(0,12);
  const expiring=real.filter(x=>x.c.left===1).sort((a,b)=>b.c.s-a.c.s).slice(0,12);
  const owed=real.filter(x=>x.c.left>=2).map(x=>Object.assign({owed:x.c.s*x.c.left},x)).sort((a,b)=>b.owed-a.owed).slice(0,12);
  const career=all.map(x=>Object.assign({cp:careerPay(x.c)},x)).filter(x=>x.cp>0).sort((a,b)=>b.cp-a.cp).slice(0,12);
  const DY=DRAFT.year||SEASON-1; const firsts=(DRAFT.picks||[]).filter(p=>p.r===1).sort((a,b)=>a.pick-b.pick).map(pk=>{ const p=findRostered(pk.n); return {pk, p, c:p?salOf(p.id):null}; });
  let html='<div class="ldrgrid">';
  html+=card('Biggest salaries', SEASON_LABEL+' · share of the cap', top, (x,i)=>row(x,i,moneyM(x.c.s),x.ab+' · '+capPct(x.c.s)+' of the cap'));
  html+=card('Best-value deals', 'production worth vs. pay · '+vm.label+' Game Score', best, (x,i)=>row(x,i,'<span class="pos">+'+moneyM(x.surplus)+'</span>',x.ab+' · paid '+moneyM(x.c.s)+', worth ≈'+moneyM(x.worth)));
  html+=card('Paid above production', 'pay vs. production worth · '+vm.label+' Game Score', worst, (x,i)=>row(x,i,'<span class="neg">−'+moneyM(-x.surplus)+'</span>',x.ab+' · paid '+moneyM(x.c.s)+', worth ≈'+moneyM(x.worth)));
  html+=card('Biggest raises', SEASON_LABEL+' pay vs. '+PREV_LABEL, raise, (x,i)=>row(x,i,'+'+moneyM(x.d),x.ab+' · '+moneyM(paidIn(x.c,SEASON-1))+' → '+moneyM(x.c.s)));
  html+=card('Expiring after this season', 'the biggest deals in their last year', expiring, (x,i)=>row(x,i,moneyM(x.c.s),x.ab+' · '+esc(x.p.pos||'')));
  html+=card('Most money still owed', 'this season\'s pay × years left, roughly', owed, (x,i)=>row(x,i,moneyM(x.owed,0),x.ab+' · '+x.c.left+' years at '+moneyM(x.c.s)));
  html+=card('Career pay on record', 'every season in ESPN\'s contract history', career, (x,i)=>row(x,i,moneyM(x.cp,0),x.ab+' · '+x.c.h.filter(y=>y[1]>0).length+' seasons'));
  html+='<div class="card ldrcard"><div class="hd"><h3>'+DY+' first round</h3><span class="mini">year-one pay · * rookie-scale estimate</span></div><div class="bd">'+(firsts.length?firsts.map(o=>{ const ab=o.p?o.p.team:o.pk.ab; const s=o.c&&o.c.s>0?o.c.s:null; return '<div class="row'+(ab===fav?' me':'')+'"><span class="rk">'+o.pk.pick+'</span><span class="who">'+chipLogo(ab)+(o.p?playerLink(ab,o.p.n):esc(o.pk.n))+'<span class="mini">'+esc(ab)+'</span></span><span class="v">'+(s?moneyM(s,2)+(o.c.f==='rk'?'<span class="dim">*</span>':''):'<span class="dim" style="font-size:13px">unsigned</span>')+'</span></div>'; }).join(''):'<div class="mini">No draft data.</div>')+'</div></div>';
  html+='</div>';
  html+='<div class="mini" style="margin-top:10px">Value compares each player\'s pay with what veterans past their rookie deals earn for the same production: a straight-line fit of salary on Game Score per game across '+vm.n+' veterans ('+esc(vm.label)+', '+(vm.label===SEASON_LABEL?'':'25+ games; ')+'this season\'s pay). Rookie-scale deals top the value list because the scale caps what young players can earn. "Money still owed" multiplies this season\'s pay by the years left, so it misses raises built into the deal.</div>';
  return html; }

/* ---------- how it works, with a tax calculator ---------- */
let TXS = null;
function rulesHTML(){ const c=CAPL; const inc=c.tmle; const f3=v=>v?moneyM(v,3):'$0'; const RATES=[[1.5,2.5],[1.75,2.75],[2.5,3.5],[3.25,4.25]]; const ex=taxBill(c.tax+10e6,false), exR=taxBill(c.tax+10e6,true);
  const minPay=HAS_SAL?Math.min(...TEAMS.map(t=>payroll(t.ab).pay)):c.floor, maxPay=HAS_SAL?Math.max(...TEAMS.map(t=>payroll(t.ab).pay)):c.ap2;
  const rmin=Math.floor(Math.min(minPay,c.floor)/5e6)*5e6, rmax=Math.ceil(Math.max(maxPay+10e6,c.ap2+45e6)/5e6)*5e6;
  let html='<div class="grid g2" style="margin-top:14px">';
  html+='<div class="card"><div class="hd"><h3>Luxury-tax calculator</h3><span class="mini">drag the payroll or start from a team</span></div><div class="bd"><div class="txcalc"><select id="tx-team" aria-label="Start from a team"><option value="">Custom payroll</option>'+TEAMS.map(t=>'<option value="'+esc(t.ab)+'">'+esc(t.full)+(HAS_SAL?' ('+moneyM(payroll(t.ab).pay)+')':'')+'</option>').join('')+'</select><input type="range" id="tx-pay" min="'+rmin+'" max="'+rmax+'" step="100000" value="'+(c.tax+12e6)+'" aria-label="Payroll"><label class="txrep"><input type="checkbox" id="tx-rep"> Repeat taxpayer <span class="dim">(paid tax in three of the previous four seasons)</span></label><div id="tx-out"></div></div></div></div>';
  html+='<div class="card"><div class="hd"><h3>Tax rates</h3><span class="mini">per dollar over the '+moneyM(c.tax,2)+' line</span></div><div class="bd"><div class="tblwrap"><table class="tbl"><thead><tr><th>Amount over the line</th><th class="r">Rate</th><th class="r">Repeater</th></tr></thead><tbody>'+RATES.map((r,i)=>'<tr><td>'+f3(i*inc)+' to '+f3((i+1)*inc)+'</td><td class="r">$'+r[0].toFixed(2)+'</td><td class="r">$'+r[1].toFixed(2)+'</td></tr>').join('')+'<tr><td>Each further '+moneyM(inc,3)+'</td><td class="r">+$0.50</td><td class="r">+$0.50</td></tr></tbody></table></div><div class="mini" style="margin-top:8px">Each bracket is as wide as the taxpayer mid-level exception ('+moneyM(inc,3)+' this season). A team '+moneyM(10e6,0)+' over the line owes about <b>'+moneyM(ex)+'</b>, or <b>'+moneyM(exR)+'</b> as a repeater.</div></div></div>';
  html+='</div>';
  const LINE_ROWS=[['Salary floor',c.floor,'The least a team can spend. A team still below it when the season ends pays the difference to its players.'],
    ['Salary cap',c.cap,'A soft cap. Teams can go over it to re-sign their own players (Bird rights), through exceptions and with minimum contracts. A team under it can sign free agents up to its room.'],
    ['Luxury tax',c.tax,'Every dollar of payroll above this line is taxed at the rates in the table, and the rates climb the further over a team goes.'],
    ['First apron',c.ap1,'Teams above it lose the full mid-level and the bi-annual exceptions, are limited in how much salary they can take back in a trade, can\'t acquire players in sign-and-trades and can\'t sign most bought-out players.'],
    ['Second apron',c.ap2,'On top of that: no combining salaries in trades, no cash in trades, no taxpayer mid-level, and the first-round pick seven years out is frozen. Three seasons above it in five and that pick drops to No. 30.']];
  html+='<div class="card" style="margin-top:14px"><div class="hd"><h3>The lines</h3><span class="mini">'+esc(SEASON_LABEL)+' league figures</span></div><div class="bd"><div class="tblwrap"><table class="tbl lines"><tbody>'+LINE_ROWS.map(r=>'<tr><td class="nw"><b>'+esc(r[0])+'</b></td><td class="r nw">'+moneyM(r[1],3)+'</td><td class="small">'+esc(r[2])+'</td></tr>').join('')+'</tbody></table></div><div class="mini" style="margin-top:8px">Using some tools, such as the full mid-level, a sign-and-trade or combining salaries in a trade, hard-caps a team at that apron for the rest of the season.</div></div></div>';
  html+='<div class="grid g2" style="margin-top:14px"><div class="card"><div class="hd"><h3>Exceptions</h3><span class="mini">ways to add players once over the cap</span></div><div class="bd"><div class="mvlist"><div><span class="k">Mid-level</span><b>'+moneyM(c.mle,3)+'</b> for teams under the first apron</div><div><span class="k">Taxpayer</span><b>'+moneyM(c.tmle,3)+'</b> for teams above it (not over the second apron)</div><div><span class="k">Room</span><b>'+moneyM(c.rmle,3)+'</b> for teams that used their cap room</div></div></div></div>';
  html+='<div class="card"><div class="hd"><h3>Max contracts</h3><span class="mini">first-year pay, by years in the league</span></div><div class="bd"><div class="mvlist"><div><span class="k">0-6 years</span><b>'+moneyM(c.cap*0.25)+'</b> · 25% of the cap</div><div><span class="k">7-9 years</span><b>'+moneyM(c.cap*0.30)+'</b> · 30%</div><div><span class="k">10+ years</span><b>'+moneyM(c.cap*0.35)+'</b> · 35%</div></div><div class="mini" style="margin-top:8px">A player can also start at 105% of his previous salary if that is higher.</div></div></div></div>';
  return html; }
function initTaxCalc(){ const r=document.getElementById('tx-pay'), rep=document.getElementById('tx-rep'), sel=document.getElementById('tx-team'), out=document.getElementById('tx-out'); if(!r||!out) return; const c=CAPL;
  if(!TXS){ const f=favAb(); TXS={team:HAS_SAL?f:'', pay:HAS_SAL?payroll(f).pay:c.tax+12e6, rep:false}; }
  sel.value=TXS.team; r.value=String(Math.round(TXS.pay)); rep.checked=TXS.rep;
  const draw=()=>{ const pay=+r.value; TXS.pay=pay; TXS.rep=rep.checked; const bill=taxBill(pay,rep.checked); const over=pay-c.tax; const next=taxBill(pay+1e6,rep.checked)-bill+1e6;
    out.innerHTML='<div class="txrow"><div><div class="txk">Payroll</div><div class="txv">'+moneyM(pay)+'</div></div><div><div class="txk">'+(over>0?'Over the tax by':'Under the tax by')+'</div><div class="txv">'+moneyM(Math.abs(over))+'</div></div><div><div class="txk">Tax bill</div><div class="txv'+(bill?' neg':'')+'">'+(bill?moneyM(bill):'$0')+'</div></div><div><div class="txk">Total cost</div><div class="txv">'+moneyM(pay+bill)+'</div></div></div><div class="mini" style="margin-top:8px">'+tierPill(tierKey(pay))+' '+(bill?'The next $1M of salary would cost <b>'+moneyM(next,2)+'</b> with the tax.':'No tax at this payroll.')+'</div>'; };
  r.oninput=()=>{ sel.value=''; TXS.team=''; draw(); }; rep.onchange=draw; sel.onchange=()=>{ TXS.team=sel.value; if(sel.value&&HAS_SAL) r.value=String(Math.round(payroll(sel.value).pay)); draw(); }; draw(); }
document.addEventListener('click', e=>{ const th=e.target.closest('th[data-csort]'); if(!th) return; location.hash='#/cap/payrolls/'+th.dataset.csort; });

/* ---------- a team's cap sheet (team page) ---------- */
function teamMoneyHTML(ab){ const t=team(ab); let h='<div id="s-money" class="sec"><h2>Salary cap</h2><span class="muted">'+esc(SEASON_LABEL)+' payroll from ESPN\'s posted contracts · <a href="#/cap">all 30 teams &rsaquo;</a></span></div>';
  if(!HAS_SAL) return h+'<div class="note">Salary figures are not available yet.</div>';
  const c=CAPL; const x=payroll(ab); const k=teamTier(x); const rank=1+TEAMS.filter(o=>payroll(o.ab).pay>x.pay).length; const bill=taxBill(x.pay,false); const others=x.miss.length-x.vets.length;
  const pend=x.vets.length>0; const vs=(lbl,line,overWhat,underSub)=>{ const d=x.pay-line; return d>0?tile(lbl,'+'+moneyM(d),'over '+overWhat+(pend?', at least':'')):tile(lbl,moneyM(-d),underSub+(pend?', at most':'')); };
  h+='<div class="grid g6">'+tile('Payroll',moneyM(x.pay),ordinal(rank)+' of 30 · '+TIERS[k].short,'gold')+vs('vs. the cap',c.cap,'the cap','of cap room')+vs('vs. the tax',c.tax,'the tax line','under the tax line')+vs('vs. 1st apron',c.ap1,'the first apron','under the first apron')+vs('vs. 2nd apron',c.ap2,'the second apron','under the second apron')+tile('Tax bill',bill?moneyM(bill):'$0',bill?'estimate at first-time rates':pend?'none so far':'no tax owed')+'</div>';
  if(x.vets.length||others) h+='<div class="note" style="margin-top:10px">'+(x.vets.length?esc(andList(x.vets.map(v=>v.p.n)))+(x.vets.length>1?' have new contracts':' has a new contract')+' ESPN hasn\'t posted yet, so the real payroll is higher than shown. ':'')+(others?others+(x.vets.length?' more':'')+' roster spot'+(others>1?'s are':' is')+' camp, two-way or unsigned deals that may not count.':'')+'</div>';
  h+='<div class="card" style="margin-top:12px"><div class="hd"><h3>Cap sheet</h3><span class="mini">one block per contract, biggest first · hover for the player</span></div><div class="bd">'+capSheetBar(x,t)+'</div></div>';
  const vm=valueModel(); const rows=x.on.concat(x.tw, x.miss);
  h+='<div class="tblwrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>Player</th><th>Pos</th><th class="r">Age</th><th class="r">'+esc(SEASON_LABEL)+'</th><th class="r">Cap %</th><th>Contract</th><th class="r">'+esc(PREV_LABEL)+'</th><th class="r">Change</th><th class="r" data-tip="'+esc('Pay compared with what veterans earn for the same production ('+vm.label+' Game Score)')+'">Value</th><th class="r">Career pay</th></tr></thead><tbody>'+rows.map(({p,c:k2})=>{ const s=k2?k2.s:null; const last=paidIn(k2,SEASON-1); const cp=careerPay(k2); const v=vm.byId[p.id];
      let sal, con;
      if(k2&&k2.f==='tw'){ sal='<span class="pill line">two-way</span>'; con='<span class="dim">doesn\'t count on the cap</span>'; }
      else if(s>0){ sal='<b>'+moneyM(s,s<1e7?2:1)+'</b>'+(k2.f==='rk'?'<span class="dim">*</span>':''); con=k2.left===1?'<span class="pill gold">expiring</span>':k2.left>1?k2.left+' yrs · through '+seasonLbl(SEASON+k2.left-1):'<span class="dim">—</span>'; }
      else { sal='<span class="dim">not posted</span>'; con='<span class="dim">'+(last>0||paidIn(k2,SEASON-2)>0?'new deal pending':'camp, two-way or unsigned')+'</span>'; }
      const chg=s>0&&last>0&&k2.f===''?s-last:null;
      return '<tr><td><b>'+playerLink(ab,p.n)+'</b>'+(p.exp===0?'<span class="rookie">Rookie</span>':'')+'</td><td>'+esc(p.pos)+'</td><td class="r">'+(p.age||'')+'</td><td class="r nw">'+sal+'</td><td class="r">'+(s>0?capPct(s):'')+'</td><td class="small nw">'+con+'</td><td class="r">'+(last>0?moneyM(last):'<span class="dim">—</span>')+'</td><td class="r">'+(chg==null?'':chg===0?'<span class="dim">same</span>':(chg>0?'+':'−')+moneyM(Math.abs(chg)))+'</td><td class="r">'+(v?'<span class="'+(v.surplus>=0?'pos':'neg')+'" data-tip="'+esc('Worth about '+moneyM(v.worth)+' for '+num1(v.g)+' Game Score a game')+'">'+(v.surplus>=0?'+':'−')+moneyM(Math.abs(v.surplus))+'</span>':'')+'</td><td class="r">'+(cp>0?moneyM(cp):'<span class="dim">—</span>')+'</td></tr>'; }).join('')+'<tr class="tot"><td colspan="3">Payroll so far</td><td class="r">'+moneyM(x.pay)+'</td><td class="r">'+capPct(x.pay)+'</td><td colspan="5"></td></tr></tbody></table></div>';
  h+='<div class="mini" style="margin-top:8px">* Rookie-scale estimate until ESPN posts the signed deal. Contract years count this season. Value compares pay with what veterans earn for the same '+esc(vm.label)+' Game Score (see <a href="#/cap/contracts">Contracts</a>). Career pay adds every season in ESPN\'s contract history.</div>';
  return h; }
/* one bar split into a block per contract, with the cap, tax line and aprons drawn across it */
function capSheetBar(x, t){ const c=CAPL; const hi=Math.max(x.pay,c.ap2)*1.06; const P=v=>(100*v/hi).toFixed(3)+'%'; const n=x.on.length; const col=uiColor(t);
  const segs=x.on.map((y,i)=>'<i class="cs-seg'+(y.c.f==='rk'?' est':'')+'" style="width:'+P(y.c.s)+';background:'+col+';opacity:'+(1-0.55*i/Math.max(1,n-1)).toFixed(2)+'" data-tip="'+esc('<b>'+esc(y.p.n)+'</b><br>'+moneyM(y.c.s,2)+(y.c.f==='rk'?' (rookie scale, estimate)':'')+' · '+capPct(y.c.s)+' of the cap')+'"></i>').join('');
  const LINES=[['cap','Cap','Cap',c.cap,0],['tax','Tax','Tax',c.tax,1],['ap1','1st apron','A1',c.ap1,0],['ap2','2nd apron','A2',c.ap2,1]];
  return '<div class="capsheet"><div class="cs-lbls" aria-hidden="true">'+LINES.map(l=>'<span class="cl-lbl r'+l[4]+'" style="left:'+P(l[3])+'"><span class="lg">'+esc(l[1])+'</span><span class="sm">'+esc(l[2])+'</span></span>').join('')+'</div><div class="cs-bar">'+segs+'</div>'+LINES.map(l=>'<i class="cs-line" style="left:'+P(l[3])+'"></i>').join('')+'</div><div class="cs-foot"><span>'+moneyM(x.pay)+' across '+n+' contract'+(n===1?'':'s')+'</span><span class="dim">'+(x.pay>c.cap?moneyM(x.pay-c.cap)+' over the cap':moneyM(c.cap-x.pay)+' under the cap')+(x.vets.length?' so far':'')+'</span></div>'; }

/* ---------- a player's contract (player page) ---------- */
function playerContractHTML(info, ab){ if(!HAS_SAL||!info) return ''; const c=salOf(info.id); if(!c) return ''; const t=team(ab); const last=paidIn(c,SEASON-1); const cp=careerPay(c); const seasons=c.h.filter(x=>x[1]>0).length+(c.f==='rk'?1:0);
  const careerTile=tile('Career pay',cp?moneyM(cp):'—',c.f==='rk'&&seasons===1?'this season, at the rookie scale':seasons?seasons+' paid season'+(seasons>1?'s':'')+' on record':'nothing on record yet');
  let tiles;
  if(c.s>0&&c.f!=='tw'){ let lr=1; Object.keys(ROST).forEach(a=>ROST[a].forEach(p=>{ const o=salOf(p.id); if(o&&o.s>c.s&&o.f!=='tw') lr++; })); const tr=1+payroll(ab).on.filter(y=>y.c.s>c.s).length;
    tiles=tile(SEASON_LABEL+' salary',moneyM(c.s,c.s<1e7?2:1),(c.f==='rk'?'rookie scale (estimate) · ':'')+capPct(c.s)+' of the cap','gold')+tile('Pay rank',ordinal(lr),'in the NBA · '+ordinal(tr)+' on the '+t.disp)+tile('Contract',c.left?c.left+' season'+(c.left>1?'s':''):'—',c.left===1?'expires after this season':c.left>1?'counting this one, through '+seasonLbl(SEASON+c.left-1):'')+careerTile; }
  else if(c.f==='tw') tiles=tile(SEASON_LABEL+' deal','Two-way','doesn\'t count against the cap')+careerTile;
  else tiles=tile(SEASON_LABEL+' salary','Not posted',last>0?'was '+moneyM(last)+' in '+PREV_LABEL:'ESPN hasn\'t posted this deal yet')+careerTile;
  const vm=valueModel(); const v=vm.byId[info.id];
  const vn=v?'<div class="note" style="margin-top:10px">Veterans with his '+esc(vm.label)+' production ('+num1(v.g)+' Game Score a game) earn about <b>'+moneyM(v.worth)+'</b>. '+(v.surplus>=0?'That makes this deal worth <b class="pos">'+moneyM(v.surplus)+'</b> more than it costs.':'He\'s paid <b class="neg">'+moneyM(-v.surplus)+'</b> more than that.')+' <a href="#/cap/contracts">Best and worst values &rsaquo;</a></div>':'';
  const chart=salaryHistorySVG(c);
  return '<div class="sec"><h2>Contract</h2><span class="muted">from ESPN\'s contract history · <a href="#/team/'+enc(ab)+'#s-money">team cap sheet &rsaquo;</a></span></div><div class="grid g4">'+tiles+'</div>'+vn+(chart?'<div class="card" style="margin-top:12px"><div class="hd"><h3>Pay by season</h3><span class="mini">'+esc(SEASON_LABEL)+' highlighted</span></div><div class="bd">'+chart+'</div></div>':''); }
function niceStep(x){ const p=Math.pow(10,Math.floor(Math.log10(x))); const f=x/p; return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p; }
function salaryHistorySVG(c){ const pts=c.h.filter(x=>x[1]>0).map(x=>({y:x[0], v:x[1], est:false})); if(c.f==='rk'&&c.s>0&&!pts.some(p=>p.y===SEASON)) pts.push({y:SEASON, v:c.s, est:true}); pts.sort((a,b)=>a.y-b.y); if(pts.length<2) return '';
  const W=520,H=160,pl=46,pr=6,pt=10,pb=22; const max=Math.max(...pts.map(p=>p.v)); const step=niceStep(max/4); const top=Math.ceil(max/step)*step; const bw=(W-pl-pr)/pts.length; const Y=v=>pt+(H-pt-pb)*(1-v/top); const d=step>=1e6&&step%1e6===0?0:1;
  let s='<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Salary by season">';
  for(let v=0; v<=top+1; v+=step) s+='<line class="grid" x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y(v)+'" y2="'+Y(v)+'"/><text x="'+(pl-5)+'" y="'+(Y(v)+4)+'" text-anchor="end">'+(v?moneyM(v,d):'$0')+'</text>';
  const every=pts.length>14?3:pts.length>8?2:1;
  pts.forEach((p,i)=>{ const x=pl+i*bw; const h=(H-pt-pb)*p.v/top; s+='<rect class="'+(p.y===SEASON?'gold':'s1')+'" x="'+(x+bw*0.14)+'" y="'+(Y(0)-h)+'" width="'+(bw*0.72)+'" height="'+Math.max(1,h)+'" rx="2"'+(p.est?' opacity=".55"':'')+' data-tip="'+esc('<b>'+seasonLbl(p.y)+'</b>: '+moneyFull(p.v)+(p.est?' (rookie scale, estimate)':''))+'"/>'; if((pts.length-1-i)%every===0) s+='<text x="'+(x+bw/2)+'" y="'+(H-6)+'" text-anchor="middle">\''+String(p.y-1).slice(2)+'-'+String(p.y).slice(2)+'</text>'; });
  return s+'</svg>'; }
/* =========================================================
   Playoff predictor: the model's projected seeds and bracket, then your own picks from the play-in to the Finals
   ========================================================= */
const PRED_KEY = 'nba-bracket';
let PRED = null;
/* projected seeds: each conference ordered by average finish across the simulated seasons (final seeds once the
   regular season is over) */
function projSeeds(){ const sm=sim(); const out={}; CONFS.forEach(c=>{ if(REG_DONE){ out[c]=standingsNow().conf[c].order.slice(); return; } out[c]=confTeams(c).map(t=>{ const s=sm.t[t.ab].seeds; let e=0, tot=0; s.forEach((p,i)=>{ if(i>0&&p){ e+=i*p; tot+=p; } }); return {ab:t.ab, e:tot?e/tot:15, w:stats(t.ab).projW}; }).sort((a,b)=>a.e-b.e||b.w-a.w).map(x=>x.ab); }); return out; }
function predLoad(){ if(PRED) return PRED; let o=null; try{ o=JSON.parse(localStorage.getItem(PRED_KEY)||'null'); }catch(e){ o=null; }
  if(!o||o.season!==SEASON||!o.seeds||typeof o.picks!=='object'||!o.picks) o={season:SEASON, seeds:projSeeds(), picks:{}};
  CONFS.forEach(c=>{ const want=confTeams(c).map(t=>t.ab); const have=(o.seeds[c]||[]).filter((ab,i,a)=>want.includes(ab)&&a.indexOf(ab)===i); want.forEach(ab=>{ if(!have.includes(ab)) have.push(ab); }); o.seeds[c]=have; });
  return PRED=o; }
function predSave(){ try{ localStorage.setItem(PRED_KEY, JSON.stringify(PRED)); }catch(e){} }

/* The bracket from a set of seeds and picks. auto: null (only your picks), 'model' (the favorite wherever there is no
   pick) or 'random' (a draw from the model's odds). Each matchup: {key, a, b (a has home court), p (chance a wins), w, sa, sb}. */
function predBracket(seeds, picks, auto){ const res={conf:{}, list:[], finals:null, champ:null};
  const choose=(key,a,b,p)=>{ if(!a||!b) return null; const v=picks[key]; if(v===a||v===b) return v; if(auto==='model') return p>=0.5?a:b; if(auto==='random') return Math.random()<p?a:b; return null; };
  CONFS.forEach(c=>{ const s=seeds[c]; const K=x=>c+'.'+x; const M={}; const orig={}; s.forEach((ab,i)=>{ orig[ab]=i+1; });
    const game=(key,a,b,pha,phb)=>{ const p=a&&b?gameProb(a,b,a):null; const w=choose(K(key),a,b,p); const m=M[key]={key:K(key),a,b,p,w,sa:a?orig[a]:'',sb:b?orig[b]:'',pha,phb,kind:'game'}; res.list.push(m); return w; };
    const w78=game('pi1',s[6],s[7]), w910=game('pi2',s[8],s[9]);
    const l78=w78?(w78===s[6]?s[7]:s[6]):null;
    const w8=game('pi3',l78,w910,'Loser of 7-8','Winner of 9-10');
    const eff={}; s.slice(0,6).forEach((ab,i)=>{ eff[ab]=i+1; }); if(w78) eff[w78]=7; if(w8) eff[w8]=8;
    const series=(key,x,y,phx,phy)=>{ let a=x, b=y, pha=phx, phb=phy; if(x&&y&&eff[y]<eff[x]){ a=y; b=x; pha=phy; phb=phx; } const p=a&&b?seriesProb(a,b):null; const w=choose(K(key),a,b,p); const m=M[key]={key:K(key),a,b,p,w,sa:a?eff[a]:'',sb:b?eff[b]:'',pha,phb,kind:'series'}; res.list.push(m); return w; };
    const r1a=series('r1a',s[0],w8,'','8 seed (play-in)'), r1b=series('r1b',s[3],s[4]), r1c=series('r1c',s[2],s[5]), r1d=series('r1d',s[1],w78,'','7 seed (play-in)');
    const r2a=series('r2a',r1a,r1b,'Winner 1-8','Winner 4-5'), r2b=series('r2b',r1c,r1d,'Winner 3-6','Winner 2-7');
    const champ=series('cf',r2a,r2b,'Semis winner','Semis winner');
    res.conf[c]={M, champ, eff}; });
  const E=res.conf.East.champ, W=res.conf.West.champ; let a=E, b=W, pha='East champion', phb='West champion';
  if(E&&W&&stats(W).projW>stats(E).projW){ a=W; b=E; pha='West champion'; phb='East champion'; }
  const p=a&&b?seriesProb(a,b):null; const w=choose('finals',a,b,p); const lab=ab=>ab?(team(ab).conf==='East'?'E':'W')+(res.conf[team(ab).conf].eff[ab]||''):'';
  res.finals={key:'finals',a,b,p,w,sa:lab(a),sb:lab(b),pha,phb,kind:'series'}; res.list.push(res.finals); res.champ=w;
  return res; }
const picksOf = res => Object.fromEntries(res.list.filter(m=>m.w).map(m=>[m.key,m.w]));

/* one game or series; in your bracket each team is a button that advances it */
function predMatch(m, inter, note){ const pa=m.p, pb=m.p==null?null:1-m.p;
  const one=(ab,seed,pw,ph)=>{ if(!ab) return '<div class="tm tbd"><span class="sd">'+esc(seed||'')+'</span><span class="nm">'+esc(ph||'TBD')+'</span></div>'; const t=team(ab); const lg=logoOf(t); const won=m.w===ab, lost=!!m.w&&m.w!==ab;
    const inner='<span class="sd">'+esc(seed||'')+'</span>'+(lg?'<img class="sw sw-logo" src="'+lg.icon+'" alt="">':'')+'<span class="nm">'+esc(tshort(ab))+'</span><span class="pw">'+(pw!=null?pct(pw):'')+'</span>';
    return inter ? '<button type="button" class="tm pk'+(won?' w':'')+(lost?' l':'')+'" data-pk="'+esc(m.key+'|'+ab)+'" aria-pressed="'+(won?'true':'false')+'" title="'+esc((won?'Undo: ':'Advance ')+t.disp)+'">'+inner+'</button>' : '<a class="tm'+(won?' w':'')+(lost?' l':'')+'" href="#/team/'+enc(ab)+'">'+inner+'</a>'; };
  return '<div class="mt'+(m.w?' done':'')+'">'+one(m.a,m.sa,pa,m.pha)+one(m.b,m.sb,pb,m.phb)+(note?'<div class="mini">'+esc(note)+'</div>':'')+'</div>'; }
function predConfHTML(res, c, inter){ const R=res.conf[c], M=R.M;
  return '<div class="pred-conf"><h3 class="ch">'+esc(CONF_LONG[c])+(R.champ?' <span class="pill acc">'+esc(team(R.champ).disp)+'</span>':'')+'</h3><div class="bracket">'
    +'<div class="rnd"><h4>Play-in</h4>'+predMatch(M.pi1,inter,'winner is the 7 seed')+predMatch(M.pi2,inter,'loser is out')+predMatch(M.pi3,inter,'winner is the 8 seed')+'</div>'
    +'<div class="rnd"><h4>First round</h4>'+predMatch(M.r1a,inter)+predMatch(M.r1b,inter)+predMatch(M.r1c,inter)+predMatch(M.r1d,inter)+'</div>'
    +'<div class="rnd"><h4>Conference semis</h4>'+predMatch(M.r2a,inter)+predMatch(M.r2b,inter)+'</div>'
    +'<div class="rnd"><h4>Conference finals</h4>'+predMatch(M.cf,inter)+'</div></div></div>'; }
function predFinalsHTML(res, inter){ const ch=res.champ; const sm=sim(); const lg=ch?logoOf(team(ch)):null;
  return '<div class="card" style="margin-top:18px"><div class="hd"><h3>NBA Finals</h3><span class="mini">home court to the better projected record</span></div><div class="bd"><div class="finalsbox"><div class="bracket one"><div class="rnd">'+predMatch(res.finals,inter)+'</div></div>'
    +(ch?'<div class="champ">'+(lg?'<img src="'+lg.wm+'" alt="">':'')+'<div><div class="mini">'+(inter?'Your champion':'The model\'s champion')+'</div><div class="big">'+esc(team(ch).full)+'</div><div class="mini">'+pct1(sm.t[ch].title)+' to win it all in the simulations</div></div></div>':'<div class="champ empty"><div class="mini">'+(inter?(res.finals.a&&res.finals.b?'Now pick the Finals winner.':'Pick both conference champions, then the Finals.'):'')+'</div></div>')+'</div></div></div>'; }

/* ---------- the page ---------- */
function renderPredict(mode, focusSel){ setNav('predict'); mode=mode==='mine'?'mine':'projection'; const fav=favAb(); const fc=(T[fav]&&T[fav].conf)||'West'; const order=[fc, fc==='East'?'West':'East'];
  let html='<div class="page-head"><div><div class="eyebrow">Playoff predictor · '+esc(SEASON_LABEL)+'</div><h1>'+(mode==='mine'?'Your bracket':'The projection')+'</h1><div class="sub">'+esc(mode==='mine'?'Set the seeds the way you see the season ending, then pick every play-in game and series through the Finals. Each pick shows the model\'s chance, and your bracket is saved in this browser.':'Where the model has every team finishing and how it sees the bracket playing out, from '+SIMS.toLocaleString()+' simulated seasons. Then make your own picks.')+'</div></div><div class="seg"><a href="#/predict" class="'+(mode==='projection'?'on':'')+'">Projection</a><a href="#/root">Rooting guide</a><a href="#/predict/mine" class="'+(mode==='mine'?'on':'')+'">My bracket</a></div></div>';
  html+= mode==='mine' ? predMineHTML(order) : predProjectionHTML(order);
  view.innerHTML=html;
  if(focusSel){ const el=document.querySelector(focusSel); if(el&&!el.disabled) el.focus({preventScroll:true}); } }
function predProjectionHTML(order){ const sm=sim(); const seeds=projSeeds(); const res=predBracket(seeds,{},'model'); const fav=favAb(); const f=T[fav];
  const byTitle=TEAMS.slice().sort((a,b)=>sm.t[b.ab].title-sm.t[a.ab].title); const confFav=c=>confTeams(c).sort((a,b)=>sm.t[b.ab].cf-sm.t[a.ab].cf)[0];
  const fs=f?seeds[f.conf].indexOf(fav)+1:0;
  let html='<div class="grid g4">'+tile('Title favorite',byTitle[0].disp,pct1(sm.t[byTitle[0].ab].title)+' to win it all')+tile('East favorite',confFav('East').disp,pct1(sm.t[confFav('East').ab].cf)+' to reach the Finals')+tile('West favorite',confFav('West').disp,pct1(sm.t[confFav('West').ab].cf)+' to reach the Finals')+(f?tile(f.disp,'No. '+fs+' seed',pct1(sm.t[fav].po)+' playoffs · '+pct1(sm.t[fav].title)+' title','gold'):'')+'</div>';
  html+='<div class="grid g2" style="margin-top:14px">'+order.map(c=>'<div class="card"><div class="hd"><h3>'+esc(CONF_LONG[c])+'</h3><span class="mini">projected seeds</span></div><div class="bd"><div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">Seed</th><th>Team</th><th class="r">Proj.</th><th class="r pct">Playoffs</th><th class="r pct">Finals</th><th class="r pct">Title</th></tr></thead><tbody>'+seeds[c].map((ab,i)=>{ const o=sm.t[ab], s=stats(ab), n=i+1; return '<tr class="click'+(n<=6?' inpo':n<=10?' inpi':'')+(n===6?' cut6':n===10?' cut10':'')+(ab===fav?' hl':'')+'" data-href="#/team/'+enc(ab)+'"><td class="rk">'+seedPill(n)+'</td><td>'+chip(ab)+'</td><td class="r">'+Math.round(s.projW)+'-'+Math.round(s.projL)+'</td><td class="r pct">'+heat(o.po)+'</td><td class="r pct">'+heat(o.cf)+'</td><td class="r pct">'+heat(o.title)+'</td></tr>'; }).join('')+'</tbody></table></div></div></div>').join('')+'</div>';
  html+='<div class="sec"><h2>The model\'s bracket</h2><span class="muted">projected seeds with the favorite advancing every time · percentages are each game or series</span></div>'+order.map(c=>predConfHTML(res,c,false)).join('')+predFinalsHTML(res,false);
  html+='<div class="predbar" style="margin-top:16px"><a class="btn primary" href="#/predict/mine">Make your picks &rsaquo;</a><button type="button" class="btn" data-pred="from-model">Start my bracket from this one</button></div>';
  html+='<div class="mini">'+(REG_DONE?'Seeds are final. ':'Seeds are ordered by average finish across '+SIMS.toLocaleString()+' simulated seasons. ')+'The bracket advances whichever side the model favors in each game or series, so its champion can differ from the title favorite: the simulations also count every path where an upset happens.</div>';
  return html; }
function predMineHTML(order){ const P=predLoad(); const res=predBracket(P.seeds,P.picks,null);
  let html='<div class="predbar"><button type="button" class="btn" data-pred="model">Fill in the model\'s picks</button><button type="button" class="btn" data-pred="sim">Simulate a bracket</button><button type="button" class="btn" data-pred="copy">Copy as text</button><button type="button" class="btn danger" data-pred="clear">Clear picks</button></div>';
  html+=predSummaryHTML(res);
  html+='<div class="sec"><h2>1. Seeds</h2><span class="muted">▲▼ moves a team · <button type="button" class="linkbtn" data-pred="seeds">reset to the projection</button></span></div><div class="grid g2">'+order.map(c=>seedEditorHTML(P,c)).join('')+'</div>';
  html+='<div class="sec"><h2>2. Picks</h2><span class="muted">click a team to advance it, click it again to undo</span></div>'+order.map(c=>predConfHTML(res,c,true)).join('')+predFinalsHTML(res,true);
  return html; }
function seedEditorHTML(P, c){ const s=P.seeds[c];
  return '<div class="card"><div class="hd"><h3>'+esc(CONF_LONG[c])+'</h3><span class="mini">projected record</span></div><div class="bd"><ol class="seedlist">'+s.map((ab,i)=>{ const n=i+1; const zone=n<=6?'po':n<=10?'pi':'out'; const t=team(ab); const st=stats(ab);
    return (n===1?'<li class="zone">Playoffs</li>':n===7?'<li class="zone">Play-in</li>':n===11?'<li class="zone">Lottery</li>':'')+'<li class="z-'+zone+'"><span class="sn">'+n+'</span>'+chip(ab,{nolink:true})+'<span class="proj">'+Math.round(st.projW)+'-'+Math.round(st.projL)+'</span><span class="ops"><button type="button" data-seed="'+c+'|'+i+'|-1" aria-label="Move '+esc(t.disp)+' up"'+(i===0?' disabled':'')+'>▲</button><button type="button" data-seed="'+c+'|'+i+'|1" aria-label="Move '+esc(t.disp)+' down"'+(i===s.length-1?' disabled':'')+'>▼</button></span></li>'; }).join('')+'</ol></div></div>'; }
function oneIn(p){ const n=1/p; return n<1e3?'1 in '+Math.max(1,Math.round(n)):n<1e6?'1 in '+Math.round(n).toLocaleString('en-US'):n<1e9?'1 in '+(n/1e6).toFixed(1)+' million':n<1e12?'1 in '+(n/1e9).toFixed(1)+' billion':'1 in '+(n/1e12).toFixed(1)+' trillion'; }
function predSummaryHTML(res){ const sm=sim(); const made=res.list.filter(m=>m.w&&m.a&&m.b&&m.p!=null); const total=res.list.length; let prob=1; made.forEach(m=>{ prob*=(m.w===m.a?m.p:1-m.p); });
  const chalk=made.filter(m=>(m.w===m.a)===(m.p>=0.5)).length; const bold=made.map(m=>({m, pw:m.w===m.a?m.p:1-m.p})).sort((x,y)=>x.pw-y.pw)[0]; const ch=res.champ;
  return '<div class="grid g4">'+tile('Your champion',ch?team(ch).disp:'—',ch?pct1(sm.t[ch].title)+' in the simulations':'pick the Finals to crown one','gold')+tile('Picks made',made.length+' of '+total,made.length===total?'bracket complete':(total-made.length)+' to go')+tile('With the model',made.length?chalk+' of '+made.length:'—',made.length?(made.length-chalk)+' upset pick'+(made.length-chalk===1?'':'s'):'no picks yet')+tile('All of it hitting',made.length?oneIn(prob):'—',made.length===total?'if every pick comes true':'for the picks so far')+'</div>'
    +(bold&&bold.pw<0.5?'<div class="note" style="margin-top:10px">Boldest call: <b>'+esc(team(bold.m.w).disp)+'</b> over the '+esc(team(bold.m.w===bold.m.a?bold.m.b:bold.m.a).disp)+', a '+pct(bold.pw)+' shot in the model.</div>':''); }
function predText(res){ const P=predLoad(); const w=m=>m.w?tshort(m.w)+' over '+tshort(m.w===m.a?m.b:m.a):'no pick'; const L=['My '+SEASON_LABEL+' NBA playoff picks'];
  CONFS.forEach(c=>{ const M=res.conf[c].M; L.push('', CONF_LONG[c]+' seeds: '+P.seeds[c].slice(0,10).map((ab,i)=>(i+1)+'. '+tshort(ab)).join(', '), 'Play-in: '+[M.pi1,M.pi2,M.pi3].map(w).join('; '), 'First round: '+[M.r1a,M.r1b,M.r1c,M.r1d].map(w).join('; '), 'Semis: '+[M.r2a,M.r2b].map(w).join('; '), 'Conference finals: '+w(M.cf)); });
  L.push('', 'Finals: '+w(res.finals), 'Champion: '+(res.champ?team(res.champ).full:'not picked yet'), '', 'djgolding.com/nba'); return L.join('\n'); }
function predCopy(){ const text=predText(predBracket(predLoad().seeds,predLoad().picks,null)); const show=()=>{ const d=$('#dlg'); d.innerHTML='<h2>Your bracket</h2><textarea readonly style="width:100%;height:280px;font:inherit;font-size:13px">'+esc(text)+'</textarea><p style="text-align:right"><button class="btn" id="dlg-close">Close</button></p>'; d.showModal(); $('#dlg-close').onclick=()=>d.close(); const ta=d.querySelector('textarea'); ta.focus(); ta.select(); };
  try{ if(navigator.clipboard&&window.isSecureContext) navigator.clipboard.writeText(text).then(()=>toast('Copied your bracket'), show); else show(); }catch(e){ show(); } }
document.addEventListener('click', e=>{
  const pk=e.target.closest('[data-pk]'); if(pk){ e.preventDefault(); const sel=pk.dataset.pk; const i=sel.lastIndexOf('|'); const key=sel.slice(0,i), ab=sel.slice(i+1); const P=predLoad(); if(P.picks[key]===ab) delete P.picks[key]; else P.picks[key]=ab; predSave(); renderPredict('mine','[data-pk="'+sel+'"]'); return; }
  const sd=e.target.closest('[data-seed]'); if(sd){ e.preventDefault(); const [c,is,ds]=sd.dataset.seed.split('|'); const P=predLoad(); const s=P.seeds[c]; const a=+is, b=a+(+ds); if(!s||b<0||b>=s.length) return; [s[a],s[b]]=[s[b],s[a]]; predSave(); renderPredict('mine','[data-seed="'+c+'|'+b+'|'+ds+'"]'); return; }
  const act=e.target.closest('[data-pred]'); if(!act) return; e.preventDefault(); const P=predLoad(); const k=act.dataset.pred;
  if(k==='model'){ P.picks=picksOf(predBracket(P.seeds,{},'model')); predSave(); renderPredict('mine'); toast('Filled in the model\'s favorites'); }
  else if(k==='sim'){ P.picks=picksOf(predBracket(P.seeds,{},'random')); predSave(); renderPredict('mine'); const ch=P.picks.finals; toast(ch?'This time: '+team(ch).disp+' win it all':'Simulated'); }
  else if(k==='clear'){ if(Object.keys(P.picks).length&&!confirm('Clear all your picks? Your seeds stay as they are.')) return; P.picks={}; predSave(); renderPredict('mine'); }
  else if(k==='seeds'){ P.seeds=projSeeds(); predSave(); renderPredict('mine'); toast('Seeds reset to the projection'); }
  else if(k==='copy'){ predCopy(); }
  else if(k==='from-model'){ P.seeds=projSeeds(); P.picks=picksOf(predBracket(P.seeds,{},'model')); predSave(); location.hash='#/predict/mine'; } });
/* =========================================================
   Game detail: the game-flow chart and shot charts, from the play-by-play the worker serves (/api/nba/game).
   Finished games load it once when the page opens; live games get it with every live box-score refresh.
   ========================================================= */
const GDETAIL = {};                          // event id -> the summary (with shots and flow), 'loading' or 'none'
const SHOTF = {g:'', per:'all', a:'', h:''}; // shot-chart filters: period, and one player per team
function gameDetailOf(g){ const j=LIVE.sum[g.id]; if(j&&Array.isArray(j.shots)) return j; const d=GDETAIL[g.id]; return d&&typeof d==='object'?d:null; }
async function loadGameDetail(g){ if(!LIVE.on||!g||g.other||!(g.played||g.live)) return; if(gameDetailOf(g)||GDETAIL[g.id]) return; GDETAIL[g.id]='loading'; let d='none';
  try{ const r=await (window.jshGet||fetch)(LIVE_API+'/game?event='+enc(g.id)); if(r.ok){ const j=await r.json(); if(j&&Array.isArray(j.shots)&&Array.isArray(j.flow)) d=j; } }catch(e){}
  GDETAIL[g.id]=d; drawGameDetail(g); }
function drawGameDetail(g){ const el=document.getElementById('gd'); if(el&&el.dataset.g===String(g.id)) el.innerHTML=gameDetailHTML(g); }
function gameDetailSlot(g){ if(g.other||!(g.played||g.live)||!LIVE.on) return ''; return '<div id="gd" data-g="'+esc(g.id)+'">'+gameDetailHTML(g)+'</div>'; }
function gameDetailHTML(g){ if(SHOTF.g!==g.id){ SHOTF.g=g.id; SHOTF.per='all'; SHOTF.a=''; SHOTF.h=''; } const d=gameDetailOf(g);
  if(!d) return GDETAIL[g.id]==='none' ? '' : '<div class="card" style="margin-top:14px"><div class="hd"><h3>Game flow and shot charts</h3></div><div class="bd"><div class="mini">Loading the play-by-play…</div></div></div>';
  return flowCardHTML(g,d)+shotCardHTML(g,d); }

/* ---------- game time ---------- */
const GAME_SECS = per => per<=4 ? 2880 : 2880+(per-4)*300;
function perLabel(per){ return per<=4 ? 'Q'+per : per===5 ? 'OT' : (per-4)+'OT'; }
/* a moment in game time as "Q3 4:12" (the clock counts down within each period) */
function clockAt(t){ let per, left; if(t<=2880){ per=Math.max(1,Math.min(4,Math.ceil(t/720))); left=per*720-t; } else { per=4+Math.ceil((t-2880)/300); left=2880+(per-4)*300-t; } return perLabel(per)+' '+Math.floor(left/60)+':'+String(Math.round(left%60)).padStart(2,'0'); }
/* two team colors that can be told apart: each team's own, unless they are too close, then the site's two series colors */
function pairColors(a, h){ const ca=uiColor(a), ch=uiColor(h); const x=hexRgb(ca), y=hexRgb(ch); if(x&&y&&Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])>110) return {a:ca, h:ch}; return {a:'var(--s2)', h:'var(--s1)'}; }

/* ---------- game flow ---------- */
function flowStats(flow){ let leadA=0, leadH=0, atA=null, atH=null, changes=0, ties=0, sign=0, tA=0, tH=0; const run={side:null,pts:0,from:0,to:0,opp:0}; let cur={side:null,pts:0,from:0};
  for(let i=1;i<flow.length;i++){ const [t,a,h]=flow[i]; const p=flow[i-1]; const pm=p[2]-p[1], m=h-a; if(pm>0) tH+=t-p[0]; else if(pm<0) tA+=t-p[0];
    if(m>leadH){ leadH=m; atH=t; } if(-m>leadA){ leadA=-m; atA=t; }
    const s=Math.sign(m); if(s===0&&(a||h)&&pm!==0) ties++; if(s!==0){ if(sign!==0&&s!==sign) changes++; sign=s; }
    const da=a-p[1], dh=h-p[2]; const side=da>0&&dh===0?'a':dh>0&&da===0?'h':null;
    if(!side){ cur={side:null,pts:0,from:t}; continue; } if(cur.side===side) cur.pts+=da+dh; else cur={side, pts:da+dh, from:p[0]};
    if(cur.pts>run.pts){ run.side=side; run.pts=cur.pts; run.from=cur.from; run.to=t; } }
  return {leadA, leadH, atA, atH, changes, ties, tA, tH, run}; }
function flowSVG(g, d, col){ const flow=d.flow; const a=team(g.away), h=team(g.home); const per=Math.max(4,d.per||4); const T=GAME_SECS(per); const end=g.played?T:Math.min(T,flow[flow.length-1][0]);
  const W=720, H=230, pl=34, pr=10, pt=14, pb=24; const ms=flow.map(f=>f[2]-f[1]); const top=Math.max(10,Math.ceil(Math.max(...ms.map(Math.abs))/5)*5);
  const X=t=>pl+(W-pl-pr)*t/T, Y=m=>pt+(H-pt-pb)*(1-(m+top)/(2*top)); const y0=Y(0);
  let line='M'+X(0).toFixed(1)+' '+y0.toFixed(1); for(let i=1;i<flow.length;i++) line+=' H'+X(flow[i][0]).toFixed(1)+' V'+Y(flow[i][2]-flow[i][1]).toFixed(1); line+=' H'+X(end).toFixed(1);
  const area=line+' V'+y0.toFixed(1)+' Z'; const id='fl'+String(g.id).replace(/\W/g,'');
  let s='<svg class="chart flow" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Score margin through the game"><defs><clipPath id="'+id+'u"><rect x="0" y="0" width="'+W+'" height="'+y0.toFixed(1)+'"/></clipPath><clipPath id="'+id+'d"><rect x="0" y="'+y0.toFixed(1)+'" width="'+W+'" height="'+(H-y0).toFixed(1)+'"/></clipPath></defs>';
  [top,top/2,-top/2,-top].forEach(m=>{ s+='<line class="grid" x1="'+pl+'" x2="'+(W-pr)+'" y1="'+Y(m).toFixed(1)+'" y2="'+Y(m).toFixed(1)+'"/><text x="'+(pl-5)+'" y="'+(Y(m)+4).toFixed(1)+'" text-anchor="end">'+Math.abs(m)+'</text>'; });
  for(let p=1;p<=per;p++){ const t0=p<=4?(p-1)*720:2880+(p-5)*300, t1=p<=4?p*720:2880+(p-4)*300; if(p>1) s+='<line class="qline" x1="'+X(t0).toFixed(1)+'" x2="'+X(t0).toFixed(1)+'" y1="'+pt+'" y2="'+(H-pb)+'"/>'; s+='<text x="'+X((t0+t1)/2).toFixed(1)+'" y="'+(H-6)+'" text-anchor="middle">'+perLabel(p)+'</text>'; }
  s+='<path d="'+area+'" fill="'+col.h+'" opacity=".38" clip-path="url(#'+id+'u)"/><path d="'+area+'" fill="'+col.a+'" opacity=".38" clip-path="url(#'+id+'d)"/>';
  s+='<line class="axis" x1="'+pl+'" x2="'+(W-pr)+'" y1="'+y0.toFixed(1)+'" y2="'+y0.toFixed(1)+'"/><path d="'+line+'" fill="none" stroke="var(--ink-2)" stroke-width="1.6" stroke-linejoin="round"/>';
  s+='<text class="lbl" x="'+(pl+6)+'" y="'+(pt+11)+'">'+esc(h.disp)+' ahead</text><text class="lbl" x="'+(pl+6)+'" y="'+(H-pb-6)+'">'+esc(a.disp)+' ahead</text>';
  for(let i=0;i<flow.length;i++){ const t0=flow[i][0], t1=i+1<flow.length?flow[i+1][0]:end; if(t1<=t0) continue; const sa=flow[i][1], sh=flow[i][2]; s+='<rect x="'+X(t0).toFixed(1)+'" y="'+pt+'" width="'+Math.max(0.5,X(t1)-X(t0)).toFixed(1)+'" height="'+(H-pt-pb)+'" fill="transparent" data-tip="'+esc('<b>'+clockAt(t0)+'</b> · '+esc(tshort(a.ab))+' '+sa+', '+esc(tshort(h.ab))+' '+sh)+'"/>'; }
  return s+'</svg>'; }
function flowCardHTML(g, d){ if(!d.flow||d.flow.length<3) return ''; const a=team(g.away), h=team(g.home); const col=pairColors(a,h); const f=flowStats(d.flow); const mmss=t=>Math.floor(t/60)+':'+String(Math.round(t%60)).padStart(2,'0');
  const lead=(t,n,at)=>n>0?esc(tshort(t.ab))+' by '+n+' <span class="dim">('+clockAt(at)+')</span>':esc(tshort(t.ab))+' never led';
  const rt=f.run.side?team(f.run.side==='a'?g.away:g.home):null;
  return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Game flow</h3><div class="legend"><span><i style="background:'+col.h+'"></i>'+esc(h.disp)+' ahead</span><span><i style="background:'+col.a+'"></i>'+esc(a.disp)+' ahead</span></div></div><div class="bd">'+flowSVG(g,d,col)
    +'<div class="flowstats"><div><span>Lead changes</span><b>'+f.changes+'</b>'+(f.ties?'<small class="dim">'+f.ties+' tie'+(f.ties>1?'s':'')+'</small>':'')+'</div><div><span>Largest lead</span><div class="small">'+lead(h,f.leadH,f.atH)+'<br>'+lead(a,f.leadA,f.atA)+'</div></div><div><span>Time in front</span><div class="small">'+esc(tshort(h.ab))+' '+mmss(f.tH)+'<br>'+esc(tshort(a.ab))+' '+mmss(f.tA)+'</div></div><div><span>Biggest run</span>'+(rt&&f.run.pts>=6?'<b>'+esc(tshort(rt.ab))+' '+f.run.pts+'-0</b><small class="dim">'+clockAt(f.run.from)+' to '+clockAt(f.run.to).replace(/^\S+ /,'')+'</small>':'<b>—</b>')+'</div></div>'
    +'<div class="mini" style="margin-top:8px">The line is the '+esc(h.disp)+'\' lead (up) or deficit (down) after every basket'+(g.live?', through the latest play':'')+'. Hover for the score at any point.</div></div></div>'; }

/* ---------- shot charts ---------- */
/* zones by where the shot came from (feet from the rim at (25, 0)) and whether it was a three */
function zoneOf(s){ const x=s[2], y=s[3]; if(x==null) return null; if(s[5]===3) return (y<=9&&Math.abs(x-25)>=21)?'c3':'ab3'; if(Math.hypot(x-25,y)<=4) return 'ra'; if(Math.abs(x-25)<=8&&y<=14) return 'paint'; return 'mid'; }
const ZONES = [['ra','At the rim','within 4 feet'],['paint','Paint','the rest of the lane'],['mid','Mid-range','other twos'],['c3','Corner 3','below the arc break'],['ab3','Above the break 3','every other three']];
/* the half court, in feet: rim at (25, 0), baseline 5.25 feet behind it, half court 41.75 out; drawn with the rim at the bottom */
const CS = 10, CX = x => (x*CS).toFixed(1), CY = y => ((41.75-y)*CS).toFixed(1);
function courtLines(){ return '<g class="cl"><rect x="1" y="1" width="498" height="468"/><rect x="'+CX(17)+'" y="'+CY(13.75)+'" width="160" height="190"/><circle cx="'+CX(25)+'" cy="'+CY(13.75)+'" r="60"/><path d="M'+CX(21)+' '+CY(0)+' A40 40 0 0 1 '+CX(29)+' '+CY(0)+'"/><line x1="'+CX(22)+'" y1="'+CY(-1.25)+'" x2="'+CX(28)+'" y2="'+CY(-1.25)+'"/><circle cx="'+CX(25)+'" cy="'+CY(0)+'" r="7.5"/><path d="M'+CX(3)+' '+CY(-5.25)+' V'+CY(8.95)+' A237.5 237.5 0 0 1 '+CX(47)+' '+CY(8.95)+' V'+CY(-5.25)+'"/><path d="M'+CX(19)+' '+CY(41.75)+' A60 60 0 0 0 '+CX(31)+' '+CY(41.75)+'"/></g>'; }
function shotSVG(list, color, names, side){ let s='<svg class="courtsvg" viewBox="0 0 500 470" role="img" aria-label="Shot chart">'+courtLines();
  const miss=list.filter(x=>!x[4]&&x[2]!=null), made=list.filter(x=>x[4]&&x[2]!=null);
  const tip=x=>esc('<b>'+esc(names[x[1]]||'')+'</b><br>'+Math.round(Math.hypot(x[2]-25,x[3]))+' ft '+(x[5]===3?'three':'two')+' · '+(x[4]?'made':'missed')+'<br>'+clockAt(x[7]));
  miss.forEach(x=>{ const cx=+CX(x[2]), cy=+CY(Math.min(41,x[3])); s+='<g class="ms" data-tip="'+tip(x)+'"><circle cx="'+cx+'" cy="'+cy+'" r="8" fill="transparent" stroke="none"/><path d="M'+(cx-4.5)+' '+(cy-4.5)+' L'+(cx+4.5)+' '+(cy+4.5)+' M'+(cx+4.5)+' '+(cy-4.5)+' L'+(cx-4.5)+' '+(cy+4.5)+'"/></g>'; });
  made.forEach(x=>{ s+='<circle class="mk" cx="'+CX(x[2])+'" cy="'+CY(Math.min(41,x[3]))+'" r="6.5" fill="'+color+'" data-tip="'+tip(x)+'"/>'; });
  return s+'</svg>'; }
function zoneTableHTML(list){ const z={}; ZONES.forEach(r=>{ z[r[0]]={m:0,a:0}; }); list.forEach(x=>{ const k=zoneOf(x); if(k){ z[k].a++; if(x[4]) z[k].m++; } }); const tot=ZONES.reduce((n,r)=>n+z[r[0]].a,0)||1;
  return '<table class="tbl zones"><thead><tr><th>Zone</th><th class="r">FG</th><th class="r">Pct</th><th class="r">Share</th></tr></thead><tbody>'+ZONES.map(r=>{ const o=z[r[0]]; return '<tr><td title="'+esc(r[2])+'">'+esc(r[1])+'</td><td class="r">'+o.m+'-'+o.a+'</td><td class="r">'+(o.a?Math.round(100*o.m/o.a)+'%':'<span class="dim">—</span>')+'</td><td class="r"><span class="dim">'+Math.round(100*o.a/tot)+'%</span></td></tr>'; }).join('')+'</tbody></table>'; }
function shotCardHTML(g, d){ const shots=d.shots||[]; if(shots.length<10) return ''; const a=team(g.away), h=team(g.home); const col=pairColors(a,h); const per=Math.max(4,d.per||4);
  const names={}; (d.players||[]).forEach(pt=>(pt.rows||[]).forEach(r=>{ if(r.id) names[r.id]=r.n; })); shots.forEach(x=>{ if(x[1]&&!names[x[1]]&&PLAYER[x[1]]) names[x[1]]=PLAYER[x[1]].n; });
  const inPer=x=>SHOTF.per==='all'||(SHOTF.per==='ot'?x[6]>4:x[6]===+SHOTF.per);
  const court=(sd,t)=>{ const all=shots.filter(x=>x[0]===sd); const who={}; all.forEach(x=>{ if(!x[1]) return; const o=who[x[1]]=who[x[1]]||{m:0,a:0}; o.a++; if(x[4]) o.m++; }); const pick=who[SHOTF[sd]]?SHOTF[sd]:'';
    const list=all.filter(x=>inPer(x)&&(!pick||x[1]===pick)); const m=list.filter(x=>x[4]).length, a3=list.filter(x=>x[5]===3), m3=a3.filter(x=>x[4]).length;
    return '<div class="court"><h4><span>'+chipLogo(t.ab)+esc(t.disp)+' <span class="dim small">'+m+'-'+list.length+(list.length?' · '+Math.round(100*m/list.length)+'%':'')+' · 3PT '+m3+'-'+a3.length+'</span></span><select data-shotwho="'+sd+'" aria-label="'+esc(t.disp)+' shooter"><option value="">Everyone</option>'+Object.keys(who).sort((x,y)=>who[y].a-who[x].a).map(id=>'<option value="'+esc(id)+'"'+(id===pick?' selected':'')+'>'+esc(names[id]||'Player '+id)+' ('+who[id].m+'-'+who[id].a+')</option>').join('')+'</select></h4>'+shotSVG(list, sd==='a'?col.a:col.h, names, sd)+zoneTableHTML(list)+'</div>'; };
  const pers=[['all','All']].concat([1,2,3,4].map(p=>[String(p),'Q'+p])).concat(per>4?[['ot','OT']]:[]);
  return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Shot charts</h3><span class="mini">every field-goal try · filled = made, × = missed · hover a shot</span></div><div class="bd"><div class="shotbar"><div class="seg">'+pers.map(p=>'<button type="button" data-shotper="'+p[0]+'" class="'+(SHOTF.per===p[0]?'on':'')+'">'+p[1]+'</button>').join('')+'</div>'+(g.live?'<span class="mini">through the latest play</span>':'')+'</div><div class="courts">'+court('a',a)+court('h',h)+'</div><div class="mini" style="margin-top:8px">Locations come from the league\'s play-by-play feed via ESPN. At the rim is within 4 feet; corner threes are the ones taken below where the arc meets the sideline lines.</div></div></div>'; }
document.addEventListener('click', e=>{ const b=e.target.closest('[data-shotper]'); if(!b) return; SHOTF.per=b.dataset.shotper; const el=document.getElementById('gd'); const g=el&&GI[el.dataset.g]; if(g) drawGameDetail(g); });
document.addEventListener('change', e=>{ const s=e.target.closest('select[data-shotwho]'); if(!s) return; SHOTF[s.dataset.shotwho]=s.value; const el=document.getElementById('gd'); const g=el&&GI[el.dataset.g]; if(g) drawGameDetail(g); });
/* =========================================================
   Rooting guide: which results on a night of games help a team's playoff chase, and by how much.
   Every simulated rest-of-season is played once; then each of the night's games is flipped and the standings are
   re-sorted inside that same season. Comparing the two versions of every season (common random numbers) isolates the
   seasons where that one game changes the outcome, so the swing is far steadier than two separate runs would give
   (swings under about half a point are still within the noise, which is why the list leads with the biggest). The
   play-in tournament is worked out exactly from each season's ratings rather than drawn. Every random draw is keyed to its season and its game (or team), and the seed is fixed per team and data
   snapshot, so the numbers hold still between visits, and a game going final only changes the seasons where the real
   result differs from the simulated one. Games in progress are handled without re-running: their live win chance shifts
   the odds by exactly each game's own swing.
   ========================================================= */
const ROOT_SIMS = 3000;
/* what "helps" means: [key, label, what it measures, noun]; bit order matches the mask evalFav() returns */
const ROOT_METRICS = [['po','Playoffs','reach the playoffs (top six, or through the play-in)','playoff odds'],['top6','Top six','finish top six and skip the play-in','top-six odds'],['top4','Home court','finish top four for home court in the first round','home-court odds'],['top10','Play-in','finish top ten, at least the play-in','play-in odds']];
const ROOT = {};                 // run key -> {done, progress, res}
const ROOT_LAST = {};            // team|night -> the last finished result, shown (marked "updating") while a new run works
const ROOT_PREF = {};            // team|night -> {game id: {rootFor, swing}}, to grade the night's finals
let ROOT_METRIC = '';            // the measure the reader picked on the full page ('' = the one still in play)
/* "the Jazz's", "the Trail Blazers'" */
const poss = name => name + (/s$/i.test(name) ? "'" : "'s");
const aOrAn = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
function mulberry32(a){ return function(){ a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function hashStr(s){ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
/* a strong 32-bit integer mix (lowbias32): turns (season, game) into an independent-looking draw */
function mix32(h){ h|=0; h^=h>>>16; h=Math.imul(h,0x7feb352d); h^=h>>>15; h=Math.imul(h,0x846ca68b); h^=h>>>16; return h>>>0; }
/* 65,536 standard normal draws, built once */
let ROOT_NT = null;
function rootNormals(){ if(ROOT_NT) return ROOT_NT; const r=mulberry32(0x9E3779B9), t=new Float64Array(65536); for(let i=0;i<t.length;i+=2){ let u=0; while(u===0) u=r(); const v=r(), m=Math.sqrt(-2*Math.log(u)); t[i]=m*Math.cos(2*Math.PI*v); t[i+1]=m*Math.sin(2*Math.PI*v); } return ROOT_NT=t; }
const rootPlayable = g => g.counts && !g.played && onSchedule(g);
/* nights with regular-season games still to play, from d on */
function rootSlates(d, n){ return [...new Set(G.filter(rootPlayable).map(g=>g.date))].sort().filter(x=>x>=d).slice(0, n||1); }
const rootSlate = d => rootSlates(d,1)[0] || null;
/* the first night this team plays, for the preseason preview */
const rootFirstOwn = ab => { const g=G.filter(x=>rootPlayable(x)&&(x.home===ab||x.away===ab)).sort(byTip)[0]; return g?g.date:null; };
const rootKey = (ab, date) => ab+'|'+date+'|'+G.filter(g=>g.played&&g.counts).length+'|'+G.filter(g=>g.counts&&!onSchedule(g)).length+'|'+AS_OF_DATE;

/* ---------- a game in progress: how much of it is left, and the home team's chance from here ---------- */
function rootLive(g){ if(!g.live) return null; const det=String(g.clk||''); const per=+g.per||0; if(!per) return null;
  const m=det.match(/(\d+):(\d+)/), s=!m&&det.match(/^(\d+(?:\.\d+)?)\s*-/); let left=m?(+m[1])*60+(+m[2]):s?+s[1]:null;
  if(/half|^end/i.test(det)) left=0; const plen=per<=4?720:300; if(left==null) left=plen;
  const secs=per<=4?(4-per)*720+left:left; const f=Math.max(0.002, secs/2880); const margin=(+g.hs||0)-(+g.as||0);
  const p=cdf((margin+proj(g).mu*f)/(SD*Math.sqrt(f))); return {f, margin, pHome:p, det}; }

/* finished runs are kept in this browser per data snapshot, so a guide is worked out once per refresh */
const ROOT_LS = 'nba-root-v2';
function rootCacheGet(key){ try{ const all=JSON.parse(localStorage.getItem(ROOT_LS)||'{}'); const r=all[key]; if(!r) return null; const games=r.games.map(x=>GI[x.id]?{g:GI[x.id], home:x.home, away:x.away, pHome:x.pHome, pSim:x.pSim}:null); if(games.some(x=>!x)) return null; return Object.assign({}, r, {games}); }catch(e){ return null; } }
function rootCachePut(key, res){ try{ const r5=a=>a.map(v=>Math.round(v*1e5)/1e5), r4=v=>Math.round(v*1e4)/1e4; const all=JSON.parse(localStorage.getItem(ROOT_LS)||'{}');
  all[key]={ab:res.ab, date:res.date, n:res.n, ms:res.ms, t:Date.now(), base:r5(res.base), best:r5(res.best), worst:r5(res.worst), games:res.games.map(x=>({id:x.g.id, home:r5(x.home), away:r5(x.away), pHome:r4(x.pHome), pSim:r4(x.pSim)})), byWins:res.byWins.map(x=>({w:x.w, n:x.n, po:r4(x.po)}))};
  Object.keys(all).sort((a,b)=>all[b].t-all[a].t).slice(16).forEach(k=>{ delete all[k]; }); localStorage.setItem(ROOT_LS, JSON.stringify(all)); }catch(e){} }
function rootFinish(st){ const k=st.ab+'|'+st.date; ROOT_LAST[k]=st.res; const pref=ROOT_PREF[k]=ROOT_PREF[k]||{}; const mi=rootMi(rootMetricFor(st.res,'compact')||'po'); st.res.games.forEach(x=>{ const r=rootRow(st.res,x,mi); pref[x.g.id]={rootFor:r.rootFor, swing:r.swing}; }); }

/* Run (or return the run in progress for) one team and night. The work is split into slices so the page stays responsive. */
function rootRun(ab, date){ const key=rootKey(ab,date); if(ROOT[key]) return ROOT[key]; const hit=rootCacheGet(key); if(hit){ const st=ROOT[key]={key, ab, date, done:true, progress:1, res:hit}; rootFinish(st); return st; }
  const st=ROOT[key]={key, ab, date, done:false, progress:0, res:null};
  const N=TEAMS.length, I={}; TEAMS.forEach((t,i)=>{ I[t.ab]=i; }); const fi=I[ab]; if(fi==null){ st.done=true; return st; }
  const conf=TEAMS.map(t=>t.conf==='East'?0:1), div=TEAMS.map(t=>DIV_KEYS.indexOf(t.div)), rating=TEAMS.map(t=>t.rating), fc=conf[fi];
  const bW=new Int16Array(N), bL=new Int16Array(N), bCW=new Int16Array(N), bCL=new Int16Array(N), bDW=new Int16Array(N), bDL=new Int16Array(N), bPD=new Int32Array(N), bH=new Int16Array(N*N);
  const todo=[], tid=[], tgt=[];
  G.forEach(g=>{ if(!g.counts) return; const a=I[g.away], h=I[g.home]; if(a==null||h==null) return; const sameC=conf[a]===conf[h], sameD=div[a]===div[h];
    if(g.played){ const hw=g.hs>g.as; const w=hw?h:a, l=hw?a:h; bW[w]++; bL[l]++; if(sameC){ bCW[w]++; bCL[l]++; } if(sameD){ bDW[w]++; bDL[l]++; } bPD[h]+=g.hs-g.as; bPD[a]+=g.as-g.hs; bH[w*N+l]++; }
    else if(onSchedule(g)){ if(g.date===date&&rootPlayable(g)) tgt.push({g, k:todo.length}); todo.push([a,h,(g.neutral?0:HCA)-(g.b2bH?B2B:0)+(g.b2bA?B2B:0),sameC?1:0,sameD?1:0]); tid.push((parseInt(g.id,10)|0)||hashStr(String(g.id))); } });
  const miss=TEAMS.map(t=>stats(t.ab).phantom); const sig=TEAMS.map(t=>3*Math.sqrt(PRIOR_W/(PRIOR_W+ratedGames(t.ab).length)));
  const W=new Int16Array(N), L=new Int16Array(N), CW=new Int16Array(N), CLo=new Int16Array(N), DW=new Int16Array(N), DLo=new Int16Array(N), PD=new Int32Array(N), H=new Int16Array(N*N), rr=new Float64Array(N);
  const CONF=TEAMS.map((t,i)=>i).filter(i=>conf[i]===fc); const DIVS=[...new Set(CONF.map(i=>div[i]))].map(d=>CONF.filter(i=>div[i]===d));
  /* the same tie order as the main simulation (the league's rules); the drawn rating settles anything left, so no coin flips */
  const TA={N,H,div,DW,DL:DLo,CW,CL:CLo,PD,rr};
  const CN=CONF.length, ord=new Int32Array(CN), pc=new Float64Array(N), leaders=new Set();
  /* the chance the home side (the higher seed) wins a play-in game, from this season's drawn ratings */
  const hostWin=(x,y)=>cdf((rr[x]-rr[y]+HCA)/SD);
  /* the team's fate in the current version of the season: bits 1 top six, 2 top four, 3 top ten, plus the chance of
     making the playoffs (0 to 1) added on top, so an odd number still means "in". A team seeded 7th to 10th gets its
     exact play-in chance rather than a coin draw, which keeps the flipped and unflipped versions from disagreeing by luck.
     This runs tens of thousands of times a run, so it avoids sorting when it can: if the team's record alone puts it
     clearly in the top four, the top six or out of the top ten, the tiebreakers can't change the answer. */
  const evalFav=()=>{ for(let k=0;k<CN;k++){ const i=CONF[k], g=W[i]+L[i]; pc[i]=g?W[i]/g:0; }
    const p=pc[fi]; let above=0, tied=0; for(let k=0;k<CN;k++){ const i=CONF[k]; if(i===fi) continue; if(pc[i]>p) above++; else if(pc[i]===p) tied++; }
    const lo=above, hi=above+tied;
    if(hi<4) return 15; if(lo>=4&&hi<6) return 11; if(lo>=10) return 0;
    /* (15 = in, top six, top four, top ten; 11 = in, top six, top ten) */
    /* otherwise the full order: division leaders first (they matter in ties), then the conference */
    leaders.clear(); for(const list of DIVS){ let best=-1, bi=-1, n2=0; for(const i of list){ if(pc[i]>best){ best=pc[i]; bi=i; n2=1; } else if(pc[i]===best) n2++; } leaders.add(n2>1?simTieOrder(list.filter(i=>pc[i]===best),null,TA)[0]:bi); }
    for(let k=0;k<CN;k++) ord[k]=CONF[k];
    for(let a=1;a<CN;a++){ const v=ord[a], pv=pc[v]; let b=a-1; while(b>=0&&pc[ord[b]]<pv){ ord[b+1]=ord[b]; b--; } ord[b+1]=v; }
    for(let a=0;a<CN;){ let b=a+1; while(b<CN&&pc[ord[b]]===pc[ord[a]]) b++; if(b-a>1){ const o=simTieOrder(Array.from(ord.subarray(a,b)),leaders,TA); for(let k=0;k<o.length;k++) ord[a+k]=o[k]; } a=b; }
    const k=ord.indexOf(fi); if(k<6) return k<4?15:11; if(k>=10) return 0;
    /* 7 hosts 8 (winner is in); 9 hosts 10; the loser of 7-8 hosts the winner of 9-10 for the last spot */
    const s7=ord[6], s8=ord[7], s9=ord[8], s10=ord[9], p78=hostWin(s7,s8), p910=hostWin(s9,s10); let po;
    if(k===6) po=p78+(1-p78)*(p910*hostWin(s7,s9)+(1-p910)*hostWin(s7,s10));
    else if(k===7) po=(1-p78)+p78*(p910*hostWin(s8,s9)+(1-p910)*hostWin(s8,s10));
    else if(k===8) po=p910*(p78*(1-hostWin(s8,s9))+(1-p78)*(1-hostWin(s7,s9)));
    else po=(1-p910)*(p78*(1-hostWin(s8,s10))+(1-p78)*(1-hostWin(s7,s10)));
    return 8+po; };
  const T2=tgt.length, hw=new Uint8Array(T2), mmT=new Int16Array(T2), tIdx=new Int32Array(todo.length).fill(-1); tgt.forEach((t,j)=>{ tIdx[t.k]=j; });
  /* swap one game's result inside the current season (calling it twice restores it) */
  const flip=j=>{ const g=todo[tgt[j].k]; const w=hw[j]?g[1]:g[0], l=hw[j]?g[0]:g[1], mm=mmT[j]; W[w]--; L[l]--; W[l]++; L[w]++; if(g[3]){ CW[w]--; CLo[l]--; CW[l]++; CLo[w]++; } if(g[4]){ DW[w]--; DLo[l]--; DW[l]++; DLo[w]++; } PD[w]-=2*mm; PD[l]+=2*mm; H[w*N+l]--; H[l*N+w]++; hw[j]^=1; };
  /* every draw is keyed to (season, game) or (season, team), from a seed fixed per team and data snapshot */
  const seed=hashStr(ab+'|'+AS_OF_DATE), NT=rootNormals();
  const season=s=>{ const sk=mix32(seed^Math.imul(s+1,0x9E3779B1)); W.set(bW); L.set(bL); CW.set(bCW); CLo.set(bCL); DW.set(bDW); DLo.set(bDL); PD.set(bPD); H.set(bH);
    for(let i=0;i<N;i++) rr[i]=rating[i]+sig[i]*NT[mix32(sk^0x68E31DA4^Math.imul(i+1,0x1B873593))>>>16];
    for(let k=0;k<todo.length;k++){ const g=todo[k]; const m=rr[g[1]]-rr[g[0]]+g[2]+SD*NT[mix32(sk^tid[k])>>>16]; const hwin=m>0; const w=hwin?g[1]:g[0], l=hwin?g[0]:g[1]; W[w]++; L[l]++; if(g[3]){ CW[w]++; CLo[l]++; } if(g[4]){ DW[w]++; DLo[l]++; } const mm=Math.round(Math.abs(m))||1; PD[w]+=mm; PD[l]-=mm; H[w*N+l]++; const j=tIdx[k]; if(j>=0){ hw[j]=hwin?1:0; mmT[j]=mm; } }
    for(let i=0;i<N;i++){ if(!miss[i]) continue; const pm=cdf(rr[i]/SD); for(let k=0;k<miss[i];k++){ if(mix32(sk^0x3C6EF372^Math.imul(i+1,0x2545F491)^Math.imul(k+1,0x9E37))/4294967296<pm) W[i]++; else L[i]++; } }
  };
  const n=ROOT_SIMS, pilot=Math.min(400, Math.floor(n/5)); const base=new Float64Array(4), home=tgt.map(()=>new Float64Array(4)), away=tgt.map(()=>new Float64Array(4)), best=new Float64Array(4), worst=new Float64Array(4), hwN=new Float64Array(T2);
  const byW=new Float64Array(GAMES+1), byWpo=new Float64Array(GAMES+1);
  /* bit b of a fate, with bit 0 read as the playoff chance */
  const bit=(m,b)=>{ const hi=m&14; return b?((hi>>b)&1):m-hi; };
  const add=(acc,m)=>{ const hi=m&14; acc[0]+=m-hi; if(hi&2) acc[1]++; if(hi&4) acc[2]++; if(hi&8) acc[3]++; };
  let it=0, nb=0, prefHome=null; const t0=Date.now();
  /* nobody looking any more (the page moved on): stop, and let a later visit start over */
  const watched=()=>[...document.querySelectorAll('[data-root]')].some(el=>el.dataset.root===key) || ((document.getElementById('root-takes')||{dataset:{}}).dataset.key===key);
  const step=()=>{ if(!watched()){ delete ROOT[key]; return; } const stop=Date.now()+40;
    while(it<n&&Date.now()<stop){ season(it); const m0=evalFav(); add(base,m0); const fw=Math.min(GAMES,W[fi]); byW[fw]++; byWpo[fw]+=bit(m0,0);
      for(let j=0;j<T2;j++){ hwN[j]+=hw[j]; add(hw[j]?home[j]:away[j], m0); flip(j); add(hw[j]?home[j]:away[j], evalFav()); flip(j); }
      /* the best and worst nights flip every game the right (or wrong) way at once; which way is "right" is learned from
         the first seasons, then measured on all the rest, so there's no second pass */
      if(T2&&it===pilot-1) prefHome=[0,1,2,3].map(b=>tgt.map((t,j)=>home[j][b]>=away[j][b]));
      else if(prefHome){ nb++; for(let b=0;b<4;b++){ for(const want of [1,0]){ const flipped=[]; for(let j=0;j<T2;j++){ const good=prefHome[b][j]?1:0; if(hw[j]!==(want?good:1-good)){ flip(j); flipped.push(j); } } const x=bit(evalFav(),b); if(want) best[b]+=x; else worst[b]+=x; flipped.forEach(flip); } } }
      it++; }
    st.progress=it/n;
    if(it<n){ setTimeout(step,0); rootNotify(key,false); return; }
    const P=a=>Array.from(a,x=>x/n), Q=a=>Array.from(a,x=>nb?x/nb:0);
    st.res={ab, date, n, ms:Date.now()-t0, base:P(base), best:T2?Q(best):P(base), worst:T2?Q(worst):P(base),
      games:tgt.map((t,j)=>({g:t.g, home:P(home[j]), away:P(away[j]), pHome:proj(t.g).pHome, pSim:hwN[j]/n})),
      byWins:Array.from(byW,(c,w)=>({w, n:c, po:c?byWpo[w]/c:0})).filter(x=>x.n>0)};
    rootCachePut(key, st.res); st.done=true; st.progress=1; rootFinish(st); rootNotify(key,true); };
  setTimeout(step,0);
  return st; }
/* redraw every guide on screen that is waiting on this run; a card that grows above the reader keeps their place */
function rootNotify(key, done){ const st=ROOT[key];
  if(done){ const tk=document.getElementById('root-takes'); if(tk&&st&&tk.dataset.key===key){ tk.innerHTML=rootTakesHTML(st.ab, st.date); drawIn(tk); } }
  document.querySelectorAll('[data-root]').forEach(el=>{ if(el.dataset.root!==key) return;
    if(!done){ const bar=el.querySelector('.rootprog i'); if(bar&&st) bar.style.width=Math.round(100*st.progress)+'%'; return; }
    const first=el.classList.contains('loading');
    const r0=el.getBoundingClientRect(); const html=rootBlockHTML(el.dataset.ab, el.dataset.date, el.dataset.mode); const tmp=document.createElement('div'); tmp.innerHTML=html; const nu=tmp.firstElementChild;
    if(nu) el.replaceWith(nu); else el.remove();
    /* the first result to land rolls in once; live ticks and later re-runs don't replay it */
    if(nu&&first){ nu.classList.add('arrive'); countUp(nu); drawIn(nu); }
    const h1=nu?nu.getBoundingClientRect().height:0;
    if(r0.top<0) window.scrollBy(0, h1-r0.height); }); }

/* ---------- reading the results ---------- */
/* the measure that is still in play: playoffs, else top six or home court for a team that is in, play-in for one that
   is nearly out; null when nothing is left to decide. The full page honors the reader's pick. */
function rootMetricFor(res, mode){ if(mode!=='compact'&&ROOT_METRIC) return ROOT_METRIC; const b=res.base, open=v=>v>0.03&&v<0.97;
  if(open(b[0])) return 'po'; if(b[0]>=0.97) return open(b[1])?'top6':open(b[2])?'top4':null; return open(b[3])?'top10':null; }
const rootMi = key => Math.max(0, ROOT_METRICS.findIndex(m=>m[0]===key));
/* one game from the team's side: who to root for, the swing, the odds either way, and how it stands if it's on now */
function rootRow(res, x, mi){ const g=x.g, ab=res.ab; const pH=x.home[mi], pA=x.away[mi]; const own=g.home===ab||g.away===ab; let rootFor=pH>=pA?g.home:g.away; if(own) rootFor=ab; const other=rootFor===g.home?g.away:g.home; const good=rootFor===g.home?pH:pA, bad=rootFor===g.home?pA:pH;
  const lv=rootLive(g); const pHome=lv?lv.pHome:x.pHome; const pWin=rootFor===g.home?pHome:1-pHome; const lead=lv?(rootFor===g.home?lv.margin:-lv.margin):null;
  return {g, own, rootFor, other, good, bad, swing:good-bad, pWin, live:lv, lead}; }
function rootRows(res, mi){ return res.games.map(x=>rootRow(res,x,mi)).sort((a,b)=>(b.own-a.own)||(b.swing-a.swing)); }
/* the odds as they stand: each game in progress moves them by its live win chance times its own swing (exact for one
   game; with several at once the small cross effects are left out) */
function rootNow(res, mi){ let v=res.base[mi], live=0; res.games.forEach(x=>{ const lv=rootLive(x.g); if(!lv) return; live++; v+=(lv.pHome-(x.pSim!=null?x.pSim:x.pHome))*(x.home[mi]-x.away[mi]); }); return {v:Math.min(1,Math.max(0,v)), live}; }
const ptsFmt = v => { const p=100*v; return (p>=0?'+':'−')+Math.abs(p).toFixed(Math.abs(p)<10?1:0); };
const oddsFmt = v => { const p=100*v; return p<0.1&&p>0?'<0.1%':p>99.9&&p<100?'>99.9%':p.toFixed(1)+'%'; };
/* how the rival being rooted against sits in the race: in the same conference it is a direct competitor */
function rootTag(res, r){ const me=team(res.ab), o=team(r.other), f=team(r.rootFor); if(r.own) return 'your game'; if(o.conf===me.conf&&o.div===me.div) return 'slows a division rival'; if(o.conf===me.conf) return 'slows '+aOrAn(me.conf)+' rival'; if(f.conf===me.conf) return 'tiebreaker ripple'; return 'other conference'; }
function rootLiveLine(r){ const lv=r.live; if(!lv) return ''; const g=r.g; const sc=esc(tshort(g.away))+' '+(+g.as||0)+', '+esc(tshort(g.home))+' '+(+g.hs||0); const cls=r.lead>0?'up':r.lead<0?'down':'even';
  return '<span class="rr-live '+cls+'"><i class="livedot"></i>'+(r.lead>0?'Going your way':r.lead<0?'Not going your way':'All square')+' · '+sc+' · '+esc(lv.det)+'</span>'; }
/* the night's games that are already final, graded against what the guide said to root for */
function rootDecided(ab, date){ const pref=ROOT_PREF[ab+'|'+date]; if(!pref) return []; return G.filter(g=>g.date===date&&g.played&&g.counts&&pref[g.id]).map(g=>{ const w=winner(g); const p=pref[g.id]; return {g, won:w===p.rootFor, p}; }); }

/* ---------- the guide, full or compact ---------- */
function rootBlockHTML(ab, date, mode){ ab=norm(ab); const t=T[ab]; if(!t||t.other) return ''; const compact=mode==='compact';
  if(!date) return compact?'':'<div class="card root-card"><div class="bd"><div class="mini">No regular-season games left to root for.</div></div></div>';
  const key=rootKey(ab,date); const st=rootRun(ab,date);
  const attrs=' data-root="'+esc(key)+'" data-ab="'+esc(ab)+'" data-date="'+esc(date)+'" data-mode="'+esc(mode||'full')+'"';
  const prev=ROOT_LAST[ab+'|'+date];
  if(!st.done&&!prev) return '<div class="card root-card loading'+(compact?' compact':'')+'"'+attrs+'><div class="root-hero" style="'+rootHeroStyle(t)+'"><div class="root-id">'+rootLogo(t)+'<div><div class="eyebrow">'+rootEyebrow(date)+'</div><div class="root-big">Playing out '+ROOT_SIMS.toLocaleString()+' seasons…</div></div></div><div class="rootprog" role="progressbar" aria-label="Simulating"><i style="width:'+Math.round(100*st.progress)+'%"></i></div></div><div class="root-list" aria-hidden="true">'+'<div class="root-skel"></div>'.repeat(compact?3:5)+'</div></div>';
  const res=st.done?st.res:prev; if(!res) return ''; const updating=!st.done;
  const auto=rootMetricFor(res, 'compact'); const mk=rootMetricFor(res, mode)||'po', mi=rootMi(mk), M=ROOT_METRICS[mi];
  if(compact&&!auto) return '';
  const rows=rootRows(res, mi); const live=rows.filter(r=>r.own||r.swing>=0.001), quiet=rows.filter(r=>!r.own&&r.swing<0.001);
  const now=rootNow(res, mi), b=now.v, hi=Math.max(res.best[mi],b), lo=Math.min(res.worst[mi],b);
  const decided=rootDecided(ab, date);
  let h='<div class="card root-card'+(compact?' compact':'')+(updating?' updating':'')+'"'+attrs+'>';
  h+='<div class="root-hero" style="'+rootHeroStyle(t)+'"><div class="root-id">'+rootLogo(t)+'<div><div class="eyebrow">'+rootEyebrow(date)+(updating?' <span class="root-upd">updating</span>':'')+'</div><div class="root-title">'+esc(t.disp)+' '+esc(M[3])+'</div></div></div>'
    +'<div class="root-nums"><div class="root-now"><span class="root-big">'+oddsFmt(b)+'</span><span class="root-cap">'+(now.live?'live now · '+now.live+' game'+(now.live>1?'s':'')+' on':'now')+'</span></div>'
    +(res.games.length?'<div class="root-range"><div class="rr-bar" aria-hidden="true"><i class="rr-half"></i><i class="rr-fill" style="left:'+(100*lo).toFixed(1)+'%;width:'+Math.max(0.6,100*(hi-lo)).toFixed(1)+'%"></i><i class="rr-now" style="left:'+(100*b).toFixed(1)+'%"></i></div><div class="rr-lbl"><span>worst night <b>'+oddsFmt(lo)+'</b></span><span>best night <b>'+oddsFmt(hi)+'</b></span></div></div>':'')+'</div></div>';
  if(!auto&&!compact) h+='<div class="note root-sealed">'+esc(rootSealed(t,res))+' The measures below show what is left to play for.</div>';
  if(!compact) h+='<div class="root-metrics seg" role="group" aria-label="What counts as helping">'+ROOT_METRICS.map(m=>'<button type="button" data-rootm="'+m[0]+'" class="'+(m[0]===mk?'on':'')+'" aria-pressed="'+(m[0]===mk?'true':'false')+'" title="'+esc('Chance to '+m[2])+'">'+m[1]+'</button>').join('')+'</div>';
  const list=compact?live.slice(0,4):live;
  h+='<div class="root-list">'+(list.length?list.map(r=>rootRowHTML(res,r,compact)).join(''):'<div class="mini" style="padding:12px 16px">'+(res.games.length?'None of these games moves the '+esc(poss(t.disp))+' '+esc(M[3])+' by even a tenth of a point.':'Every game on this night is already final.')+'</div>')+'</div>';
  if(decided.length) h+='<div class="root-decided mini">'+(compact?decided.filter(d=>d.won).length+' of '+decided.length+' finished game'+(decided.length>1?'s':'')+' went your way':'Final tonight: '+decided.map(d=>'<span class="'+(d.won?'pos':'neg')+'">'+(d.won?'✓':'✗')+' '+esc(tshort(winner(d.g)))+' beat the '+esc(team(winner(d.g)===d.g.home?d.g.away:d.g.home).disp)+'</span>').join(' · '))+'</div>';
  if(!compact&&quiet.length) h+='<div class="root-quiet mini">Doesn\'t matter to the '+esc(t.disp)+': '+quiet.map(r=>esc(tshort(r.g.away))+' at '+esc(tshort(r.g.home))).join(', ')+'.</div>';
  if(compact) h+='<div class="root-foot"><span class="mini">'+(live.length>4?(live.length-4)+' more game'+(live.length-4>1?'s':'')+' in the full guide · ':'')+'from '+res.n.toLocaleString()+' simulated seasons</span><a href="#/root/'+enc(ab)+'/'+enc(date)+'">Full rooting guide &rsaquo;</a></div>';
  return h+'</div>'; }
function rootEyebrow(date){ return date===todayStr?'Tonight\'s rooting guide':'Rooting guide · '+esc(fmtDate(date,true)); }
function rootSealed(t, res){ const b=res.base; if(b[0]>=0.97) return b[2]>=0.97?'The '+t.disp+' have all but locked up home court.':'The '+t.disp+' are all but in.'; return 'The '+t.disp+' are all but out of the race.'; }
function rootRowHTML(res, r, compact){ const f=team(r.rootFor), o=team(r.other); const lg=logoOf(f); const w=Math.min(100, Math.max(4, Math.abs(r.swing)*100/rootScale(res)*100));
  return '<a class="root-row'+(r.own?' own':'')+(r.live?' live':'')+(!r.own&&r.swing<0.003?' faint':'')+'" href="#/game/'+esc(r.g.id)+'" style="--tc:'+uiColor(f)+'"><span class="rr-logo">'+(lg?'<img src="'+lg.icon+'" alt="">':'')+'</span><span class="rr-who"><span class="rr-k">'+(r.own?'Your game':'Root for')+'</span><b>'+esc(f.disp)+'</b> <span class="dim">'+(r.own?(r.g.home===res.ab?'vs ':'at ')+esc(o.disp):'over the '+esc(o.disp))+'</span>'
    +(r.live?rootLiveLine(r):(compact?'':'<span class="rr-tag">'+esc(rootTag(res,r))+' · '+esc(tshort(r.rootFor))+' '+Math.round(100*r.pWin)+'% to win</span>'))+'</span>'
    +'<span class="rr-swing"><b>'+ptsFmt(r.swing)+'</b><span>pts</span></span>'+(compact?'':'<span class="rr-either"><span>'+esc(tshort(r.rootFor))+' win <b>'+oddsFmt(r.good)+'</b></span><span>'+esc(tshort(r.other))+' win <b>'+oddsFmt(r.bad)+'</b></span></span>')+'<span class="rr-meter" aria-hidden="true"><i style="width:'+w.toFixed(0)+'%"></i></span></a>'; }
/* the largest swing among the other games sets the meter scale, so the team's own game doesn't flatten the rest */
function rootScale(res){ const mi=rootMi(rootMetricFor(res,'full')||'po'); const other=res.games.filter(x=>x.g.home!==res.ab&&x.g.away!==res.ab); return Math.max(0.001, ...(other.length?other:res.games).map(x=>Math.abs(x.home[mi]-x.away[mi])))*100; }
/* the hero is white text on the team color, so bright colors are darkened step by step until white clears 5.5:1 */
function rootHeroStyle(t){ let c=hexRgb(uiColor(t))||[78,0,142]; for(let n=0;n<14&&contrast(c,[255,255,255])<5.5;n++) c=mix(c,[5,5,10],0.12); const c2=(t.alt&&('#'+String(t.alt).replace('#','')))||'var(--gold)'; return '--tc:'+rgbHex(c)+';--tc2:'+esc(c2); }
/* the hero is always dark, so it always gets the logo art made for dark backgrounds */
function rootLogo(t){ return logoOf(t)?'<img class="root-logo" src="'+LOGO_BASE+'/'+t.ab+'-dark-lg.png" alt="">':mono(t); }

/* ---------- the page ---------- */
function renderRoot(ab, date){ setNav('root'); ab=norm(ab||'')||favAb(); if(!T[ab]||T[ab].other) ab=favAb(); const t=T[ab]; const slates=rootSlates(todayStr, 8); if(!date&&!SEASON_ON) date=rootFirstOwn(ab); if(!date||!slates.includes(date)) date=rootSlate(date&&/^\d{4}-\d\d-\d\d$/.test(date)?date:todayStr);
  let html='<div class="page-head"><div><div class="eyebrow">Playoff predictor · '+esc(SEASON_LABEL)+'</div><h1>Who to root for</h1><div class="sub">Every result nudges the playoff race. This plays out the rest of the season '+ROOT_SIMS.toLocaleString()+' times, then replays each season with every game flipped, to find which results help the '+esc(t.disp)+' most.</div></div><div class="seg"><a href="#/predict">Projection</a><a href="#/root" class="on">Rooting guide</a><a href="#/predict/mine">My bracket</a></div></div>';
  html+='<div class="toolbar root-tools"><select data-rootteam aria-label="Team">'+TEAMS.filter(x=>!x.other).slice().sort((a,b)=>a.full.localeCompare(b.full)).map(x=>'<option value="'+esc(x.ab)+'"'+(x.ab===ab?' selected':'')+'>'+esc(x.full)+'</option>').join('')+'</select>'+(slates.length?'<div class="days">'+slates.map(d=>'<a href="#/root/'+enc(ab)+'/'+d+'" class="'+(d===date?'on':'')+'"><span class="d1">'+DOW[dowOf(d)]+'</span><span class="d2">'+(+d.slice(8))+'</span><span class="d3">'+MON[+d.slice(5,7)-1]+'</span></a>').join('')+'</div>':'')+'</div>';
  if(!date){ view.innerHTML=html+'<div class="note">The regular season is over; there is nothing left to root for in the standings.</div>'; return; }
  html+=rootBlockHTML(ab, date, 'full');
  html+='<div class="grid g2" style="margin-top:14px"><div class="card"><div class="hd"><h3>What it takes</h3><span class="mini">'+esc(t.disp)+' playoff odds by final win total</span></div><div class="bd" id="root-takes" data-key="'+esc(rootKey(ab,date))+'">'+rootTakesHTML(ab,date)+'</div></div><div class="card"><div class="hd"><h3>The race</h3><span class="mini">'+esc(CONF_LONG[t.conf])+', around the cut line</span></div><div class="bd" id="root-race">'+rootRaceHTML(ab)+'</div></div></div>';
  html+='<div class="mini" style="margin-top:12px">How it works: the model plays out every remaining game '+ROOT_SIMS.toLocaleString()+' times with this page\'s ratings (and their uncertainty), sorts the standings with the league\'s tiebreakers and plays the play-in. Then, inside each of those same seasons, it flips each of the night\'s games and re-sorts, so the swing for a game comes only from the seasons it actually changes. "Best night" and "worst night" flip every game the right or wrong way at once. Games in progress count at their live win chance. The numbers stay fixed for the day, and a result only moves them in the seasons it actually decides; they can differ slightly from the 1,000-season odds elsewhere on the site.</div>';
  view.innerHTML=html; }
/* live ticks refresh only the guide itself (keeping the team picker, focus and scroll) and rebuild the page when the
   night's set of games changes */
function rootQuietRefresh(){ document.querySelectorAll('[data-root]').forEach(el=>{ const mode=el.dataset.mode, ab=el.dataset.ab, date=el.dataset.date; const html=rootBlockHTML(ab, date, mode); const tmp=document.createElement('div'); tmp.innerHTML=html; const nu=tmp.firstElementChild; const act=document.activeElement&&el.contains(document.activeElement)?document.activeElement.getAttribute('data-rootm'):null; if(nu) el.replaceWith(nu); else el.remove(); if(act&&nu){ const b=nu.querySelector('[data-rootm="'+act+'"]'); if(b) b.focus({preventScroll:true}); } });
  const tk=document.getElementById('root-takes'); if(tk){ const m=(location.hash||'').match(/^#\/root\/([^/]+)\/(\d{4}-\d\d-\d\d)/); if(m){ const k=rootKey(norm(dec(m[1])),m[2]); if(tk.dataset.key!==k){ tk.dataset.key=k; tk.innerHTML=rootTakesHTML(norm(dec(m[1])),m[2]); } } } }
function rootTakesHTML(ab, date){ const st=ROOT[rootKey(ab,date)]; const res=(st&&st.done&&st.res)||ROOT_LAST[ab+'|'+date]; if(!res) return '<div class="mini">Waiting on the simulation…</div>'; const rows=res.byWins.filter(x=>x.n>=Math.max(8,res.n*0.004));
  const left=stats(ab).upcoming.length+stats(ab).phantom;
  if(rows.length<3) return '<div class="mini">'+(left<=3?'Only '+(left+1)+' possible win totals are left.':'Not enough spread in the simulated win totals to chart.')+'</div>';
  const proj=Math.round(stats(ab).projW); const k50=rows.find(x=>x.po>=0.5), k90=rows.find(x=>x.po>=0.9); const W=520, H=150, pl=30, pb=24, pt=10; const bw=(W-pl-6)/rows.length;
  let s='<svg class="chart takes" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Playoff odds by final win total">'; [0,0.5,1].forEach(v=>{ const y=pt+(H-pt-pb)*(1-v); s+='<line class="grid" x1="'+pl+'" x2="'+(W-6)+'" y1="'+y+'" y2="'+y+'"/><text x="'+(pl-4)+'" y="'+(y+4)+'" text-anchor="end">'+Math.round(v*100)+'%</text>'; });
  const every=rows.length>30?5:rows.length>16?2:1;
  rows.forEach((x,i)=>{ const h=(H-pt-pb)*x.po, y=pt+(H-pt-pb)-h, cx=pl+i*bw; s+='<rect class="'+(x.w===proj?'gold':x.po>=0.5?'s1':'dim-bar')+'" x="'+(cx+1).toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+Math.max(1,bw-2).toFixed(1)+'" height="'+Math.max(1,h).toFixed(1)+'" rx="2" data-tip="'+esc('<b>'+x.w+' wins</b>: playoffs '+Math.round(100*x.po)+'% of the time')+'"/>'; if(x.w%every===0||x.w===proj) s+='<text x="'+(cx+bw/2).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle">'+x.w+'</text>'; });
  s+='</svg>';
  const said=[]; if(k50) said.push('<b>'+k50.w+' wins</b> gets them in about half the time'); if(k90) said.push('<b>'+k90.w+'</b> makes it about 9 times in 10');
  return s+'<div class="mini" style="margin-top:6px">'+(said.length?said.join(', ')+'. ':'')+'Projected: <b>'+proj+'-'+(GAMES-proj)+'</b> (highlighted).</div>'; }
function rootRaceHTML(ab){ const t=T[ab]; const sm=sim(); const order=projSeeds()[t.conf]; const i=order.indexOf(ab); const lo=Math.max(0,Math.min(i-3,order.length-8)), list=order.slice(lo,lo+8);
  return '<div class="race">'+list.map(x=>{ const o=sm.t[x], s=stats(x); const vs=G.filter(g=>g.counts&&!g.played&&onSchedule(g)&&((g.home===x&&g.away===ab)||(g.away===x&&g.home===ab))).length; return '<a class="race-row'+(x===ab?' me':'')+'" href="#/team/'+enc(x)+'"><span class="race-n">'+(order.indexOf(x)+1)+'</span>'+chip(x,{nolink:true})+'<span class="race-rec">'+Math.round(s.projW)+'-'+Math.round(s.projL)+'</span><span class="race-bar" data-tip="'+esc('Playoffs '+pct1(o.po)+' · top six '+pct1(o.top6))+'"><i style="width:'+(100*o.po).toFixed(1)+'%"></i></span><span class="race-p">'+pct1(o.po)+'</span>'+(x!==ab&&vs?'<span class="race-vs">'+vs+' vs '+esc(t.ab)+'</span>':'<span class="race-vs"></span>')+'</a>'; }).join('')+'</div><div class="mini" style="margin-top:6px">Projected seeds (average finish), projected record, playoff odds, and games left against the '+esc(t.disp)+'.</div>'; }
document.addEventListener('click', e=>{ const b=e.target.closest('[data-rootm]'); if(!b) return; ROOT_METRIC=b.dataset.rootm; const box=b.closest('[data-root]'); if(!box) return; const key=box.dataset.root; const tmp=document.createElement('div'); tmp.innerHTML=rootBlockHTML(box.dataset.ab, box.dataset.date, box.dataset.mode); const nu=tmp.firstElementChild; if(!nu) return; box.replaceWith(nu); const btn=nu.querySelector('[data-rootm="'+ROOT_METRIC+'"]'); if(btn) btn.focus({preventScroll:true}); });
document.addEventListener('change', e=>{ const s=e.target.closest('select[data-rootteam]'); if(!s) return; ROOT_METRIC=''; const m=(location.hash||'').match(/^#\/root\/[^/]*\/(\d{4}-\d\d-\d\d)/); location.hash='#/root/'+enc(s.value)+(m?'/'+m[1]:''); });
/* ---------- TV guide (2026-10-04): each night's national games laid out by network and tip-off, in the college hub's neon
   control-room look. Ported from ../cfb-hub (renderTV + tvx_block.js); the styles are the college hub's TV rules + tvx.css,
   scoped to body.tvmode (see ../sports-hub/tv). Games without a national network are listed under the grid with their local
   channel when ESPN names one (otherwise NBA League Pass). ---------- */
const TV_SLOT = 150;   // minutes an NBA game holds its network on the grid (the usual 2.5-hour broadcast window)
const TV_TRIM = 25;    // a network's next game may tip this much before that window closes; the earlier block is cut short instead of opening a lane
/* national networks drawn on the grid, top to bottom: key, full name, wordmark */
const TV_NETS = [
  ['ABC', 'ABC', '<span class="nw-abc">abc</span>'],
  ['ESPN', 'ESPN', '<span class="nw-espn">ESPN</span>'],
  ['ESPN2', 'ESPN2', '<span class="nw-espn">ESPN2</span>'],
  ['NBC', 'NBC', '<span class="nw-nbc">NBC</span>'],
  ['NBCSN', 'NBC Sports Network', '<span class="nw-nbcsn">NBCSN</span>'],
  ['Peacock', 'Peacock', '<span class="nw-peacock">peacock<i></i></span>'],
  ['Prime', 'Prime Video', '<span class="nw-prime">prime video</span>'],
  ['NBATV', 'NBA TV', '<span class="nw-nbatv">NBA<b>TV</b></span>'],
  ['TNT', 'TNT', '<span class="nw-tnt">TNT</span>'],
];
/* first network in the feed's simulcast list ("ABC/ESPN"), lower-cased -> grid row */
const TV_ALIAS = {'abc':'ABC','espn':'ESPN','espn2':'ESPN2','nbc':'NBC','nbcsn':'NBCSN','nbc sports network':'NBCSN','peacock':'Peacock','prime video':'Prime','amazon prime video':'Prime','prime':'Prime','nba tv':'NBATV','nbatv':'NBATV','tnt':'TNT'};
const TV_STREAM = {'espn+':'ESPN+','nba league pass':'League Pass'};
const TV_PILL = {'ESPN+':'espn'};
const FRANK = (s => /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(s) ? s : '')(loadText('d-frank').trim());
let TV_VIEW = {key:null, left:0};   // sideways scroll of the grid, kept across live refreshes of the same night
let TV_LAST = {hash:null, day:null}; // the night on screen, so a live refresh never swaps it out from under the viewer
let TVX_TIMER = null;

function tvNet(tv){ const raw=String(tv||'').split(/\s*[&\/]\s*/)[0].trim(); if(!raw) return null; const k=raw.toLowerCase(); if(TV_ALIAS[k]) return {key:TV_ALIAS[k], grid:true}; return {key:TV_STREAM[k]||raw, grid:false}; }
function tvMins(t){ const m=String(t||'').match(/^(\d{1,2}):(\d{2}) (AM|PM)$/); return m ? ((+m[1])%12+(m[3]==='PM'?12:0))*60+(+m[2]) : null; }
function tvAddDay(d, n){ const p=d.split('-').map(Number); return new Date(Date.UTC(p[0], p[1]-1, p[2]+n)).toISOString().slice(0,10); }
/* the TV night a game belongs to: anything tipping before 6 AM Eastern is the tail of the previous night */
function tvSlot(date, time){ const m=tvMins(time); if(m==null) return {day:date, m:null}; return m<360 ? {day:tvAddDay(date,-1), m:m+1440} : {day:date, m}; }
function tvClock(m){ const h=Math.floor(m/60)%24; return tzTime(((h%12)||12)+':'+String(m%60).padStart(2,'0')+' '+(h>=12?'PM':'AM')); }
/* Eastern offset for a date, the same switch kickMs uses (the season runs from October to April) */
const tvOffset = d => (d>='2026-11-01'&&d<'2027-03-14') ? '-05:00' : '-04:00';
function tvNowMins(day){ const base=Date.parse(day+'T00:00:00'+tvOffset(day)); return isNaN(base) ? null : (Date.now()-base)/60000; }
function tvTonight(){ const d0=new Date(Date.now()-4*3600e3).toISOString().slice(0,10); for(const d of [tvAddDay(d0,-1), d0, tvAddDay(d0,1)]){ const m=tvNowMins(d); if(m!=null&&m>=360&&m<1800) return d; } return todayStr; }
/* local channels from the feed's away;home list ("MNMT;"), when it names any */
function tvLocal(g){ return [...new Set(String(g.tvl||'').split(';').map(s=>s.trim()).filter(Boolean))]; }
function tvGames(){ const out=[];
  G.forEach(g=>{ const s=tvSlot(g.date, g.time); out.push({g, day:s.day, m:s.m, net:tvNet(g.tv)}); });
  /* NBA Cup knockout, play-in and playoff windows before the matchups are set */
  (typeof PLACEHOLDERS!=='undefined'?PLACEHOLDERS:[]).forEach(p=>{ if(!p.date) return; const s=tvSlot(p.date, p.time); out.push({champ:{label:p.note||'Game to be decided', sub:'Matchup to be decided', tv:p.tv||'', venue:[p.venue,p.city].filter(Boolean).join(', '), href:'#/scores/'+p.date}, day:s.day, m:s.m, net:tvNet(p.tv)}); });
  return out; }
function tvOff(x){ return !!x.g && (x.g.status==='POSTPONED'||x.g.status==='CANCELED'); }
function tvOnGrid(x){ return !!(x.net&&x.net.grid&&x.m!=null&&!tvOff(x)); }
/* a game on right now wins; then tonight if anything is on; then the next night with a national game */
function tvDefaultDay(items){
  const live=items.find(x=>x.g&&x.g.live); if(live) return live.day;
  const night=tvTonight(); if(items.some(x=>x.day===night)) return night;
  const nat=[...new Set(items.filter(x=>x.day>night&&tvOnGrid(x)).map(x=>x.day))].sort()[0]; if(nat) return nat;
  const any=[...new Set(items.filter(x=>x.day>night).map(x=>x.day))].sort()[0]; return any || nearestDate(todayStr); }
/* same-slot tiebreak: the favorite team first, then the better game */
function tvPri(x){ if(!x.g) return 50; return (isFav(x.g)?100:0)+interest(x.g); }
function tvBarColor(t){ const rgb=hexRgb(t&&t.color); if(!rgb) return uiColor(t); if(lum(rgb)>0.5){ const alt=hexRgb(t.alt); if(alt&&lum(alt)<0.3) return rgbHex(alt); } return rgbHex(rgb); }
function tvInk(bg){ const c=hexRgb(bg); if(!c) return '#FFFFFF'; return contrast(c,[255,255,255])>=contrast(c,[18,26,36]) ? '#FFFFFF' : '#121A24'; }
function tvName(t){ return esc(t.disp); }
/* logos sit on white circles in the control room, so always the regular art (the dark-mode art is white) */
function tvLogoSrc(t){ return (t&&T[t.ab]) ? LOGO_BASE+'/'+t.ab+'.png' : ''; }
function tvSeason(day){ const gs=G.filter(g=>g.date===day); if(gs.some(g=>g.po)) return 'Playoffs'; if(gs.some(g=>g.pin)) return 'Play-in'; if(gs.length&&gs.every(g=>g.pre)) return 'Preseason'; return gs.length?'Regular season':''; }

function tvBlock(x, start, span){
  const pos='left:'+((x.m-start)/span*100).toFixed(3)+'%;width:calc('+((x.end-x.m)/span*100).toFixed(3)+'% - 5px)';
  if(x.champ){ const c=x.champ; const kl=tvClock(x.m)+' '+tzInfo().lbl; const tip='<b>'+esc(c.label)+'</b><br>'+esc(kl)+' · '+esc(c.tv)+(c.venue?'<br>'+esc(c.venue):'');
    return '<a class="tvg champ" href="'+c.href+'" style="'+pos+'" data-tip="'+esc(tip)+'" aria-label="'+esc(c.label+', '+kl+', '+(c.tv||'TV to be announced'))+'"><span class="tvg-bars"><span class="tvg-bar"><span class="tvg-nm">'+esc(c.label)+'</span></span><span class="tvg-bar sub"><span class="tvg-nm">'+esc(c.venue?c.venue.split(',')[0]:c.sub)+'</span></span></span></a>'; }
  const g=x.g, a=team(g.away), h=team(g.home); const done=(g.played||g.live)&&g.as!=null&&g.hs!=null; const lead=(done&&g.as!==g.hs)?(g.as>g.hs?'a':'h'):null;
  const kickLbl=tvClock(x.m)+' '+tzInfo().lbl; const delayed=g.time==='Delayed'||g.status==='DELAYED';
  const logo=t=>{ const src=tvLogoSrc(t); if(src) return '<span class="tvg-lg"><img src="'+src+'" alt="" loading="lazy"></span>'; const bg=uiColor(t); return '<span class="tvg-lg"><span class="tvg-mono" style="background:'+bg+';color:'+tvInk(bg)+'">'+esc(t.ab)+'</span></span>'; };
  const bar=(t, s)=>{ const lose=g.played&&lead&&lead!==s; let bg=tvBarColor(t); const rgb=lose&&hexRgb(bg); if(rgb) bg=rgbHex(mix(rgb,[0,0,0],0.35)); return '<span class="tvg-bar'+(lose?' lose':'')+'" style="background:'+bg+';color:'+tvInk(bg)+'">'+(s==='h'?'<span class="tvg-at">'+(g.neutral?'vs':'@')+'</span>':'')+'<span class="tvg-nm">'+tvName(t)+'</span>'+(done?'<b class="tvg-sc">'+scoreSpan(g, s, s==='a'?g.as:g.hs)+'</b>':'')+'</span>'; };
  const strip = (g.live&&done) ? '<span class="tvg-strip live"><span class="livedot"></span>'+esc(g.clk||'In progress')+'</span>' : g.played ? '<span class="tvg-strip">Final</span>' : delayed ? '<span class="tvg-strip warn">Delayed</span>' : '';
  const line = g.spread!=null ? spreadStr(g,{short:true})+(g.total!=null?' · O/U '+g.total:'') : '';
  const tag = g.pre ? 'Preseason · ' : (g.note ? g.note+' · ' : '');
  const tip='<b>'+esc(a.full||a.disp)+(g.neutral?' vs ':' at ')+esc(h.full||h.disp)+'</b><br>'+esc(tag)+esc(kickLbl)+' · '+esc(g.tv)+(done?'<br>'+(g.played?'Final ':esc(g.clk||'In progress')+' · ')+g.as+'-'+g.hs:(delayed?'<br>Delayed':'')+(line?'<br>'+esc(line):''))+(g.neutral?'<br>'+esc(g.neutral):'');
  const state=(g.live&&done)?', live, '+(g.clk||'in progress')+', '+g.as+' to '+g.hs : g.played?', final, '+g.as+' to '+g.hs : delayed?', delayed':'';
  const aria=(a.full||a.disp)+(g.neutral?' vs ':' at ')+(h.full||h.disp)+', '+kickLbl+', '+g.tv+state;
  return '<a class="tvg'+((g.live&&done)?' live':'')+(g.played?' done':'')+(isFav(g)?' fav':'')+'" href="#/game/'+g.id+'" style="'+pos+'" data-tip="'+esc(tip)+'" aria-label="'+esc(aria)+'">'+logo(a)+'<span class="tvg-bars">'+bar(a,'a')+bar(h,'h')+strip+'</span>'+logo(h)+'</a>'; }

function tvRow(x){
  const st = tvOff(x) ? (x.g.status==='POSTPONED'?'Postponed':'Canceled') : (x.m==null ? 'TBA' : tvClock(x.m));
  const tv = x.g ? x.g.tv : x.champ.tv;
  let pill;
  if(x.net) pill='<span class="tvp '+(x.net.grid?'onair':(TV_PILL[x.net.key]||''))+'" title="'+esc(tv)+'">'+esc(x.net.key)+'</span>';
  else if(x.g){ const loc=tvLocal(x.g); pill = loc.length ? '<span class="tvp local" title="Local TV">'+esc(loc.join(' · '))+'</span>' : '<span class="tvp none" title="Local broadcast and NBA League Pass">League Pass</span>'; }
  else pill='<span class="tvp none">TV TBA</span>';
  if(x.champ) return '<a class="tvs" href="'+x.champ.href+'"><span class="tvs-t">'+esc(st)+'</span>'+pill+'<span class="tvs-m"><b>'+esc(x.champ.label)+'</b></span></a>';
  const g=x.g, a=team(g.away), h=team(g.home); const done=(g.played||g.live)&&g.as!=null&&g.hs!=null;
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

/* control-room deck under the hero: a countdown to the next nationally televised tip-off (or the live count) and the night's counters */
function tvxNext(){ const now=Date.now(); let best=null; G.forEach(g=>{ if(g.played||g.live||!g.tv) return; if(g.status==='CANCELED'||g.status==='POSTPONED') return; const k=kickMs(g); if(k==null||k<now) return; if(!best||k<best.k||(k===best.k&&interest(g)>interest(best.g))) best={g,k}; }); return best; }
function tvxFmt(ms){ if(!(ms>0)) ms=0; const s=Math.floor(ms/1000); const d=Math.floor(s/86400), h=Math.floor(s%86400/3600), m=Math.floor(s%3600/60), x=s%60; const p=n=>String(n).padStart(2,'0'); return (d?'<span class="d">'+d+'<i>d</i></span>':'')+'<span>'+p(h)+'</span><i>:</i><span>'+p(m)+'</span><i>:</i><span>'+p(x)+'</span>'; }
function tvxTick(){ const el=document.getElementById('tvx-count'); if(!el){ if(!(location.hash||'').startsWith('#/tv')){ clearInterval(TVX_TIMER); TVX_TIMER=null; } return; } const left=+el.dataset.t-Date.now(); el.innerHTML=tvxFmt(left); if(left<=0) el.closest('.tvx-next')?.classList.add('kicked'); }
function tvxLogo(t){ const src=tvLogoSrc(t); return src ? '<img class="tvx-lg" src="'+src+'" alt="" loading="lazy">' : '<span class="tvx-lg wsw" style="background:'+uiColor(t)+'"></span>'; }
function tvDeckHTML(grid, local, rows, onDay){ const liveN=G.filter(g=>g.live).length; const nx=tvxNext();
  const stat=(n,l)=>'<div class="tvx-stat"><b>'+n+'</b><span>'+l+'</span></div>';
  let next='';
  if(liveN){ next='<div class="tvx-next live"><div class="tvx-lbl"><span class="livedot"></span>Live now</div><div class="tvx-count">'+liveN+'<small> game'+(liveN===1?'':'s')+'</small></div><div class="tvx-game">scores move on their own &middot; tap a game on the grid</div></div>'; }
  else if(nx){ const g=nx.g, a=team(g.away), h=team(g.home);
    next='<a class="tvx-next" href="#/game/'+g.id+'"><div class="tvx-lbl">Next national tip-off</div><div class="tvx-count" id="tvx-count" data-t="'+nx.k+'">'+tvxFmt(nx.k-Date.now())+'</div><div class="tvx-game">'+tvxLogo(a)+'<b>'+esc(a.disp)+'</b><span class="tvx-at">'+(g.neutral?'vs':'at')+'</span>'+tvxLogo(h)+'<b>'+esc(h.disp)+'</b><span class="tvx-meta">'+esc(fmtDate(g.date,true).slice(0,3))+' '+esc(kick(g))+' &middot; '+esc(tvShort(g.tv))+'</span></div></a>'; }
  return '<div class="tvx-deck'+(next?'':' solo')+'">'+next+'<div class="tvx-stats">'+stat(grid.length,'national TV')+stat(local.length,'local / League Pass')+stat(onDay.filter(x=>x.g).length,'games')+stat(rows.length,'networks')+'</div></div>'; }

function renderTV(key){ setNav('tv'); document.body.classList.add('tvmode');
  const items=tvGames(); let day=null;
  if(/^\d{4}-\d{2}-\d{2}$/.test(key||'')) day=key;
  if(!day && QUIET && TV_LAST.hash===location.hash && TV_LAST.day) day=TV_LAST.day;
  if(!day) day=tvDefaultDay(items);
  const onDay=items.filter(x=>x.day===day);
  const grid=onDay.filter(tvOnGrid);
  const stream=onDay.filter(x=>x.net&&!x.net.grid&&!tvOff(x));
  const local=onDay.filter(x=>x.g&&!x.net&&x.m!=null&&!tvOff(x));
  const rest=onDay.filter(x=>!grid.includes(x)&&!stream.includes(x)&&!local.includes(x));
  const byTime=(p,q)=>(p.m==null?1e9:p.m)-(q.m==null?1e9:q.m) || tvPri(q)-tvPri(p);
  const byNet={}; grid.slice().sort(byTime).forEach(x=>(byNet[x.net.key]=byNet[x.net.key]||[]).push(x));
  const rows=TV_NETS.filter(n=>byNet[n[0]]).map(n=>{ const lanes=[]; byNet[n[0]].forEach(x=>{ x.end=x.m+TV_SLOT; const lane=lanes.find(L=>L[L.length-1].end-TV_TRIM<=x.m); if(lane){ const prev=lane[lane.length-1]; if(prev.end>x.m) prev.end=x.m; lane.push(x); } else lanes.push([x]); }); return {n, lanes}; });
  let start=0, span=0;
  if(grid.length){ let lo=Math.floor(Math.min(...grid.map(x=>x.m))/60)*60, hi=Math.ceil(Math.max(...grid.map(x=>x.end))/60)*60; if(hi-lo<360){ lo=Math.max(0, lo-Math.floor((360-(hi-lo))/120)*60); hi=lo+360; } start=lo; span=hi-lo; }
  const hours=span/60, tz=tzInfo();
  const nowM=tvNowMins(day); const nowIn=!!span && nowM!=null && nowM>=start && nowM<=start+span; const nowPc=nowIn ? ((nowM-start)/span*100).toFixed(3) : '0';
  const season=tvSeason(day);
  const tally=[grid.length?grid.length+' on national TV':'', local.length?local.length+' local / League Pass':'', rest.length?rest.length+' not set yet':''].filter(Boolean);

  let html='<div class="tvhero">'+(FRANK?'<div class="tvset"><img src="'+FRANK+'" alt="Frank Costanza pointing at the camera" width="360" height="271"></div>':'')
    +'<div class="tvhero-txt"><div class="eyebrow">The NBA on TV</div><h1 class="tvlogo"><span>TV</span><span>Guide</span></h1>'
    +'<div class="sub"><b>'+esc(fmtDateLong(day))+'</b>'+(season?' · '+esc(season):'')+'<br>'+(tally.length?tally.join(' · ')+' · ':'')+'times in '+esc(tz.name)+' <a href="#/settings">change</a></div></div></div>';
  html+=tvDeckHTML(grid, local, rows, onDay);
  html+='<div class="tvbar">'+dateStrip(day,'#/tv/')+(nowIn?'<button class="btn sm" id="tv-now" type="button"><span class="livedot"></span>Jump to now</button>':'')+'</div>';

  if(grid.length){
    let axis='', lines='';
    for(let i=0;i<hours;i++){ const pc=(i/hours*100).toFixed(3); axis+='<span class="tvax" style="left:'+pc+'%">'+esc(tvClock(start+i*60).replace(':00 ',' '))+'</span>'; lines+=(i?'<i class="tvl" style="left:'+pc+'%"></i>':'')+'<i class="tvl half" style="left:'+((i+0.5)/hours*100).toFixed(3)+'%"></i>'; }
    html+='<div class="tvframe" id="tvframe" style="--hours:'+hours+'" data-day="'+day+'" data-start="'+start+'" data-span="'+span+'">';
    html+='<div class="tvhead" id="tvhead" aria-hidden="true"><div class="tvhead-in"><div class="tvcorner"><span>'+esc(DOW[dowOf(day)])+'</span><span class="dim">'+esc(tz.lbl)+'</span></div><div class="tvaxis">'+axis+'<span class="tvnowlab" id="tvnowlab" style="left:'+nowPc+'%"'+(nowIn?'':' hidden')+'>Now</span></div></div></div>';
    html+='<div class="tvwrap" id="tvwrap" tabindex="0" role="region" aria-label="TV grid for '+esc(fmtDateLong(day))+', networks down the side and tip-off times across"><div class="tvgrid">';
    html+='<div class="tvlines" aria-hidden="true">'+lines+'</div><div class="tvnowl" aria-hidden="true"><i id="tvnow" style="left:'+nowPc+'%"'+(nowIn?'':' hidden')+'></i></div>';
    rows.forEach((r,i)=>{ html+='<div class="tvrow'+(i%2?' alt':'')+'"><div class="tvnet" title="'+esc(r.n[1])+'"><span class="nwt">'+r.n[2]+'</span></div><div class="tvlanes">'+r.lanes.map(L=>'<div class="tvlane">'+L.map(x=>tvBlock(x, start, span)).join('')+'</div>').join('')+'</div></div>'; });
    html+='</div></div></div>';
    html+='<div class="mini tvfoot">Each block covers the usual 2&frac12;-hour broadcast window and is cut short when that network\'s next game tips off. Tap a game for the preview, the line and live scores.</div>';
  } else html+='<div class="note">'+(onDay.length?'No game tonight is on national TV. '+(local.length?'Every game is listed below with its local channel or League Pass.':'What is known is listed below.'):'No games on this date. Pick another day above.')+'</div>';

  const list=(title, sub, arr)=>'<div class="card tvcard"><div class="hd"><h3>'+title+'</h3><span class="mini">'+sub+'</span></div><div class="bd"><div class="tvsl">'+arr.slice().sort(byTime).map(tvRow).join('')+'</div></div></div>';
  if(local.length) html+=list('Local TV &amp; League Pass', 'each team\'s regional channel; out of market, NBA League Pass', local);
  if(stream.length){ const nets=[...new Set(stream.map(x=>x.net.key))].sort(); html+=list('Streaming', nets.map(esc).join(' · '), stream); }
  if(rest.length){ const offN=rest.filter(tvOff).length; html+=list('Not on the grid yet', 'network or tip-off time still to be announced'+(offN?' · '+offN+' postponed or canceled':''), rest); }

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
    else { TV_VIEW={key:vkey, left:0}; tvScrollTo(nowIn ? nowM-40 : null); }
    head.scrollLeft=wrap.scrollLeft;
    tvAxisClear();
  }
  const jb=document.getElementById('tv-now'); if(jb) jb.onclick=()=>{ const m=tvNowMins(day); if(m!=null) tvScrollTo(m-40, true); }; }
window.addEventListener('hashchange', ()=>{ if(!(location.hash||'').startsWith('#/tv')) document.body.classList.remove('tvmode'); });
/* ---------- scoreboard top, Jamo Sports Hub look (2026-10-04): the night in a dark hero (counts, the next tip-off counting
   down, your team's game first) and your team as a card in its colors, as on the hub's home page (sports-hub/front.html).
   Styles: sports-hub/sb/sb.css, copied into p1.html between the sb:start and sb:end markers. ---------- */
let SB_TIMER = null;
const SB_GO = 'Tip-off';
function sbCd(ms){ let s=Math.max(0,Math.floor((ms-Date.now())/1000)); const d=Math.floor(s/86400); s%=86400; const h=Math.floor(s/3600), m=Math.floor(s%3600/60), x=s%60; const p=n=>String(n).padStart(2,'0'); return (d?d+'<span class="u">d</span>':'')+p(h)+'<i>:</i>'+p(m)+'<i>:</i>'+p(x); }
function sbTick(){ const els=document.querySelectorAll('[data-sbcd]'); if(!els.length){ clearInterval(SB_TIMER); SB_TIMER=null; return; } els.forEach(el=>{ const k=+el.dataset.sbcd; el.innerHTML = k-Date.now()<=0 ? SB_GO : sbCd(k); }); }
function sbStart(){ if(!SB_TIMER&&document.querySelector('[data-sbcd]')) SB_TIMER=setInterval(sbTick,1000); tvCenter('.sbh .days a.on'); }
/* a countdown that ticks, or plain words when the start time is not set yet or has passed */
function sbClock(k, cls){ if(k==null) return '<div class="'+cls+' tba">Time TBA</div>'; if(k<=Date.now()) return '<div class="'+cls+' tba">'+SB_GO+'</div>'; return '<div class="'+cls+'" data-sbcd="'+k+'">'+sbCd(k)+'</div>'; }
/* a team color that carries white type: a pale primary gives way to the alternate, anything still light is deepened */
function sbCardColor(t){ let rgb=hexRgb(t&&t.color)||[51,65,85]; if(lum(rgb)>0.5){ const alt=hexRgb(t.alt); if(alt&&lum(alt)<0.3) rgb=alt; } let n=0; while(lum(rgb)>0.2&&n<8){ rgb=mix(rgb,[0,0,0],0.16); n++; } return rgbHex(rgb); }
function sbPlate(t, cls){ const ok=t&&T[t.ab]; return '<span class="'+(cls||'sb-plate')+'">'+(ok?'<img src="'+LOGO_BASE+'/'+t.ab+'.png" alt="">':'<span class="sw" style="background:'+uiColor(t)+'"></span>')+'</span>'; }
const sbOff = g => g.status==='CANCELED'||g.status==='POSTPONED';
function sbDay(d){ return d===todayStr?'Today, '+fmtDate(d,false):d===addDays(todayStr,1)?'Tomorrow, '+fmtDate(d,false):d===addDays(todayStr,-1)?'Yesterday, '+fmtDate(d,false):DOWL[dowOf(d)]+', '+fmtDate(d,false); }
/* start order, with games whose time is not set yet last on their day; and the most watchable final: interesting and close */
const sbKey = g => kickMs(g) ?? Date.parse(g.date+'T23:59:00Z');
const sbBest = g => interest(g) - Math.abs(g.as-g.hs)/4 + (g.ot?2:0);
/* next up: your team's game that night, else a game in progress, else the next tip-off, else your team's final or the
   night's best one; on a night without games, your team's next one */
function sbNextHTML(d, gs){ const fav=team(favAb()); const now=Date.now(); let fg=gs.find(g=>g.home===fav.ab||g.away===fav.ab)||null;
  let g=null, kind='';
  if(fg&&fg.live){ g=fg; kind='live'; } else if(fg&&!fg.played&&!sbOff(fg)){ g=fg; kind='fav'; }
  if(!g){ const lv=gs.filter(x=>x.live).sort((a,b)=>interest(b)-interest(a)); if(lv.length){ g=lv[0]; kind='live'; } }
  if(!g){ const up=gs.filter(x=>!x.played&&!x.live&&!sbOff(x)&&(kickMs(x)==null||kickMs(x)>now-3*3600e3)).sort((a,b)=>sbKey(a)-sbKey(b)||interest(b)-interest(a)); if(up.length){ g=up[0]; kind='next'; } }
  if(!g){ const done=gs.filter(x=>x.played); if(done.length){ g=(fg&&fg.played)?fg:done.sort((a,b)=>sbBest(b)-sbBest(a))[0]; kind='done'; } }
  if(!g){ const nx=favGame(d); if(nx&&!nx.played&&!sbOff(nx)){ g=fg=nx; kind=nx.live?'live':'fav'; } }
  if(!g) return '';
  const a=team(g.away), h=team(g.home); const p=proj(g); const fv=p.pHome>=0.5?g.home:g.away; const k=kickMs(g);
  const net=tvFor(g, g===fg?fav.ab:null);
  const lbl = kind==='live' ? '<span><span class="sb-live">LIVE</span>'+(g===fg?' your team':'')+'</span><span>'+esc(g.clk||'In progress')+'</span>'
    : kind==='fav' ? '<span>Next up for the '+esc(fav.disp)+'</span><span>'+esc(net)+'</span>'
    : kind==='next' ? '<span>Next tip-off</span><span>'+esc(net)+'</span>'
    : '<span>Night complete</span><span>'+(g===fg?'your team':'game of the night')+'</span>';
  const teams='<div class="sb-m">'+sbPlate(a)+'<span class="nm">'+esc(a.disp)+'</span><span class="at">'+(g.neutral?'vs':'at')+'</span>'+sbPlate(h)+'<span class="nm">'+esc(h.disp)+'</span></div>';
  const big = (kind==='live'||kind==='done') ? '<div class="sb-cd">'+g.as+'<i>&ndash;</i>'+g.hs+'</div>' : sbClock(k,'sb-cd');
  const sub = kind==='live' ? (g.last?esc(g.last):'tap for the live game page')
    : kind==='done' ? 'Final'+(g.ot?' &middot; '+(g.ot>1?g.ot+'OT':'OT'):'')+' &middot; '+esc(tshort(g.as>g.hs?g.away:g.home))+' by '+Math.abs(g.as-g.hs)
    : esc(g.date===todayStr?'Tonight':fmtDate(g.date,true))+(k!=null?' &middot; '+esc(kick(g)):'')+(g.pre?' &middot; preseason':(g.spread!=null?' &middot; '+esc(spreadStr(g,{short:true})):'')+' &middot; hub '+pct(Math.max(p.pHome,p.pAway))+' '+esc(tshort(fv)));
  return '<a class="sb-nu'+(kind==='live'?' live':'')+(g===fg?' mine':'')+'" href="#/game/'+g.id+'"><div class="sb-l">'+lbl+'</div>'+teams+big+'<div class="sb-s">'+sub+'</div></a>'; }
function sbHeroHTML(d, gs){ const played=gs.filter(g=>g.played).length, liveN=gs.filter(g=>g.live).length, left=gs.filter(g=>!g.played&&!g.live&&!sbOff(g)).length; const natN=gs.filter(isNational).length; const pre=gs.length&&gs.every(g=>g.pre); const ph=PLACEHOLDERS.filter(p=>p.date===d).length;
  const chips=[]; if(liveN) chips.push('<span class="sb-chip live"><i></i>'+liveN+' live</span>'); if(played) chips.push('<span class="sb-chip" style="--c:#3ddc84"><i></i>'+played+' final</span>'); if(left) chips.push('<span class="sb-chip" style="--c:#7fb2ff"><i></i>'+left+' to tip</span>'); if(natN) chips.push('<a class="sb-chip" style="--c:#fbbf24" href="#/tv/'+d+'"><i></i>'+natN+' on national TV</a>');
  if(!SEASON_ON&&todayStr<OPENER&&d<=OPENER){ const n=daysBetween(todayStr,OPENER); chips.push('<a class="sb-chip" style="--c:#c084fc" href="#/scores/'+OPENER+'"><i></i>Opening night '+(n===1?'tomorrow':'in '+n+' days')+'</a>'); }
  const nu=sbNextHTML(d, gs); setTimeout(sbStart,0);
  return '<section class="sbh nba'+(nu?'':' solo')+'"><div class="sbh-l"><div class="sbh-eb">NBA &middot; Scoreboard'+(pre?' &middot; Preseason':'')+'</div><h1>'+esc(sbDay(d))+'</h1><div class="sbh-sub">'+(gs.length?gs.length+' game'+(gs.length===1?'':'s'):'No games')+(ph?' &middot; plus '+ph+' still to be set':'')+(d===OPENER?' &middot; opening night':'')+'</div>'+(chips.length?'<div class="sbh-chips">'+chips.join('')+'</div>':'')+'</div>'+(nu?'<div class="sbh-r">'+nu+'</div>':'')+'<div class="sbh-nav">'+dateStrip(d,'#/scores/')+'</div></section>'; }
/* your team, in its colors: record and playoff odds, then its game that night or next (countdown, live score or final) and the last result */
function sbTeamCardHTML(d){ const t=team(favAb()); if(!t||t.other) return ''; const g=favGame(d); const o=simOf(t.ab)||{}; const c1=sbCardColor(t); const c2=rgbHex(mix(hexRgb(c1),[0,0,0],0.55));
  const all=(teamGames[t.ab]||[]).concat(G.filter(x=>x.pre&&(x.home===t.ab||x.away===t.ab)));
  const last=all.filter(x=>x.played&&x!==g&&(!g||byTip(x,g)<0)).sort(byTip).pop();
  let blk;
  if(!g) blk='<div class="sbt-k"><span>Season</span></div><div class="sbt-g">No games left &middot; finished '+recStr(t.ab)+'</div>';
  else { const home=g.home===t.ab; const oo=team(home?g.away:g.home); const vs=(g.neutral||home)?'vs ':'at '; const tv=tvFor(g,t.ab); const when=g.date===todayStr?'Tonight':g.date===addDays(todayStr,1)?'Tomorrow':'Next';
    if(g.live){ blk='<div class="sbt-k"><span class="sb-live">LIVE</span><span>'+esc(g.clk||'')+'</span></div><a class="sbt-sc" href="#/game/'+g.id+'">'+(home?g.hs:g.as)+'<i>&ndash;</i>'+(home?g.as:g.hs)+'<span class="dim">'+vs+esc(oo.disp)+'</span></a>'; }
    else if(g.played){ const mine=home?g.hs:g.as, th=home?g.as:g.hs; blk='<div class="sbt-k"><span>Final'+(g.ot?' &middot; OT':'')+'</span><span>'+esc(fmtDate(g.date,true))+(g.pre?' &middot; preseason':'')+'</span></div><a class="sbt-g" href="#/game/'+g.id+'"><b class="'+(mine>th?'w':mine<th?'l':'')+'">'+(mine>th?'W':'L')+' '+mine+'-'+th+'</b> '+vs+esc(oo.disp)+'</a>'; }
    else if(sbOff(g)){ blk='<div class="sbt-k"><span>'+esc(fmtDate(g.date,true))+'</span></div><div class="sbt-g">'+vs+esc(oo.disp)+' <span class="dim">&middot; '+esc(g.status.toLowerCase())+'</span></div>'; }
    else { const p=proj(g); const pw=home?p.pHome:p.pAway;
      blk='<div class="sbt-k"><span>'+esc(when)+(g.pre?' &middot; preseason':'')+'</span><span>'+(g.date===todayStr?'':esc(fmtDate(g.date,true).slice(0,3))+' &middot; ')+esc(kick(g))+(tv?' &middot; '+esc(tv):'')+'</span></div><a class="sbt-g" href="#/game/'+g.id+'">'+vs+esc(oo.full||oo.disp)+(g.spread!=null?' <span class="dim">&middot; '+esc(spreadStr(g,{short:true}))+'</span>':'')+'</a>'+sbClock(kickMs(g),'sbt-cd')
        +(g.pre?'<div class="sbt-wpl"><span>preseason &middot; no model pick</span><a href="#/game/'+g.id+'">game &rsaquo;</a></div>':'<div class="sbt-wp"><i style="width:'+Math.round(pw*100)+'%"></i></div><div class="sbt-wpl"><span>'+pct(pw)+' to win (hub)</span><a href="#/game/'+g.id+'">preview &rsaquo;</a></div>'); } }
  let lastLine=''; if(last&&!(g&&g.played)){ const home=last.home===t.ab; const mine=home?last.hs:last.as, th=home?last.as:last.hs; lastLine='<a class="sbt-last" href="#/game/'+last.id+'">Last: <b class="'+(mine>th?'w':mine<th?'l':'')+'">'+(mine>th?'W':'L')+' '+mine+'-'+th+'</b> '+((last.neutral||home)?'vs ':'at ')+esc(team(home?last.away:last.home).disp)+(last.pre?' <span class="dim">(preseason)</span>':'')+'</a>'; }
  const rec=SEASON_ON?'<b>'+recStr(t.ab)+'</b>':(t.rec26?'last season <b>'+esc(t.rec26)+'</b>':'');
  setTimeout(sbStart,0);
  return '<div class="sbt" style="--tc:'+c1+';--tc2:'+c2+'"><img class="sbt-wm" src="'+LOGO_BASE+'/'+t.ab+'.png" alt=""><div class="sbt-top"><span class="sbt-tag">'+esc(t.conf)+' &middot; '+esc(t.div)+'</span><a class="sbt-ch" href="#/settings">change</a></div><a class="sbt-id" href="#/team/'+enc(t.ab)+'">'+sbPlate(t,'sbt-plate')+'<div style="min-width:0"><div class="sbt-name">'+esc(t.full||t.disp)+'</div><div class="sbt-meta">'+rec+(o.po!=null?(rec?' &middot; ':'')+'playoffs '+(SEASON_ON&&o.po<0.01?'under 1%':pct1(o.po)):'')+'</div></div></a><div class="sbt-next">'+blk+'</div>'+sbDraft(t,o)+lastLine+'</div>'; }
/* 12-29: a team headed for the lottery (playoff odds under 5%): the first-round pick it is likely to hold, after swaps and protections, from the
   season simulation. The Jazz own the second-best of their own, Cleveland's and Minnesota's, so "their" lottery slot is mostly Memphis's. */
function sbDraft(t,o){ try{ if(!SEASON_ON||!o||!(o.po<0.05)) return ''; const own=o.own||{}, mine=own[t.ab]==null&&!Object.keys(own).length?1:(own[t.ab]||0), H=[{from:t.ab,q:mine}].concat(picksHeld(t.ab)).filter(x=>x.q>=0.02).sort((a,b)=>b.q-a.q), k=lotteryOrderNow().indexOf(t.ab)+1; if(!H.length) return '';
  const poss=ab=>'the '+esc(team(ab).disp)+'’', to=Object.entries(own).filter(x=>x[0]!==t.ab).sort((a,b)=>b[1]-a[1])[0], slot=k?'No. '+k+' in the lottery order today':'';
  const l1=H[0].from===t.ab?(H[0].q>0.98?'<b>Their own</b>':'Most likely <b>their own</b> ('+pct(H[0].q)+')')+(slot?', '+slot:''):'Most likely <b>'+poss(H[0].from)+'</b> ('+pct(H[0].q)+')';
  const l2=H[0].from!==t.ab?'Their own'+(slot?' is '+slot+(to&&to[1]>0.3?' and':''):'')+(to&&to[1]>0.3?' goes to the '+esc(team(to[0]).disp)+' '+pct(to[1])+' of the time':''):'';
  return '<a class="sbt-last sbt-dr" href="#/draft/order"><span class="sbt-dk">'+SEASON+' first-round pick</span><span class="sbt-dp">'+l1+'</span>'+(l2?'<span class="sbt-dp"><i>'+l2+'</i></span>':'')+'</a>'; }catch(e){ return ''; } }
/* ---------- player analytics (2026-10-07, after the NFL hub's): leaderboards (#/players/<all|g|f|c>), a compare tool for up
   to four players (#/players/compare/<id>,<id>,...) and the Analytics section on player pages. Per-game numbers are ESPN's
   (d-pstats), the rate stats come from pAdv (p2b6.js) and PER, box plus-minus, win shares and VORP from Basketball-Reference
   (d-padv, fetch_players.mjs). Percentiles are league-wide, against the rotation pool of playerPool(). Game-by-game charts
   read each player's ESPN game log through /api/nba/player. Styles: ../sports-hub/pl/pl.css ---------- */
const PL_GROUPS=[['ALL','All','All players','players','player'],['G','Guards','Guards','guards','guard'],['F','Forwards','Forwards','forwards','forward'],['C','Centers','Centers','centers','center']];
const PL_COLORS=['#2f7cf6','#f2711c','#16a571','#d6336c'];
const PLX=(()=>{ const d=loadJSON('d-padv')||{}; const f=d.f||[]; const out={}; ['cur','prev'].forEach(k=>{ out[k]={}; Object.entries((d[k]||{}).x||{}).forEach(([id,a])=>{ const o={}; f.forEach((n,i)=>{ o[n]=a[i]; }); out[k][id]=o; }); }); return out; })();
const PLS={g:'ALL', season:HAS_CUR_PS?'cur':'prev', per:false, all:false, adv:false, team:'', q:'', sort:{}, dir:{}, sel:[], tr:'pts'};
try{ const o=JSON.parse(localStorage.getItem('nba-players')||'{}'); if(PL_GROUPS.some(x=>x[0]===o.g)) PLS.g=o.g; PLS.per=!!o.per; PLS.all=!!o.all; PLS.adv=!!o.adv; if(o.season==='prev'||(o.season==='cur'&&HAS_CUR_PS)) PLS.season=o.season; }catch(e){}
function plSave(){ try{ localStorage.setItem('nba-players', JSON.stringify({g:PLS.g, per:PLS.per, all:PLS.all, adv:PLS.adv, season:PLS.season})); }catch(e){} }
const plGrp=g=>PL_GROUPS.find(x=>x[0]===g)||PL_GROUPS[0];
const plDv=(a,b)=>b?(a||0)/b:null;
const plPos=pos=>/C/.test(pos||'')?'C':/G/.test(pos||'')?'G':'F';
/* every stat: l = name, s = column header, f = value, fmt = how it prints, per = a per-game count that can switch to per 36
   minutes, lo = lower is better (percentiles flip), neu = no better or worse (gray) */
const PL_M={
  gp:{l:'Games played',s:'G',f:p=>p.o.gp,fmt:'i',neu:1},
  gs:{l:'Games started',s:'GS',f:p=>p.x.gs,fmt:'i',neu:1},
  min:{l:'Minutes per game',s:'MIN',f:p=>p.o.min,fmt:'1',neu:1},
  pts:{l:'Points',s:'PTS',f:p=>p.o.pts,fmt:'1',per:1},
  reb:{l:'Rebounds',s:'REB',f:p=>p.o.reb,fmt:'1',per:1},
  ast:{l:'Assists',s:'AST',f:p=>p.o.ast,fmt:'1',per:1},
  stl:{l:'Steals',s:'STL',f:p=>p.o.stl,fmt:'1',per:1},
  blk:{l:'Blocks',s:'BLK',f:p=>p.o.blk,fmt:'1',per:1},
  stk:{l:'Steals plus blocks',s:'STK',f:p=>(p.o.stl||0)+(p.o.blk||0),fmt:'1',per:1,tip:'Steals and blocks together ("stocks"): one number for defensive plays made'},
  to:{l:'Turnovers',s:'TO',f:p=>p.o.to,fmt:'1',per:1,lo:1},
  fgp:{l:'Field goal %',s:'FG%',f:p=>p.o.fga?p.o.fgp/100:null,fmt:'p1'},
  tpm:{l:'Threes made',s:'3PM',f:p=>p.o.tpm,fmt:'1',per:1},
  tpp:{l:'Three-point %',s:'3P%',f:p=>p.o.tpa>=1?p.o.tpp/100:null,fmt:'p1',tip:'Shown for players who take at least one three a game'},
  ftp:{l:'Free throw %',s:'FT%',f:p=>p.o.fta>=1?p.o.ftp/100:null,fmt:'p1',tip:'Shown for players who take at least one free throw a game'},
  ts:{l:'True shooting %',s:'TS%',f:p=>p.a.ts,fmt:'p1',tip:'Scoring efficiency counting twos, threes and free throws: points per shooting chance. League average is about 58%'},
  efg:{l:'Effective FG %',s:'eFG%',f:p=>p.a.efg,fmt:'p1',tip:'Field goal % with a made three worth one and a half makes'},
  usg:{l:'Usage rate',s:'USG%',f:p=>p.a.usg,fmt:'p1',tip:'Share of his team\'s possessions he finishes with a shot, free throws or a turnover while he is on the floor'},
  astp:{l:'Assist rate',s:'AST%',f:p=>p.a.astp,fmt:'p1',tip:'Share of teammates\' baskets he assisted while on the floor'},
  rebp:{l:'Rebound rate',s:'REB%',f:p=>p.a.rebp,fmt:'p1',tip:'Share of available rebounds he grabbed while on the floor'},
  orb:{l:'Offensive rebound rate',s:'ORB%',f:p=>p.x.orb!=null?p.x.orb/100:null,fmt:'p1',tip:'Basketball-Reference'},
  drb:{l:'Defensive rebound rate',s:'DRB%',f:p=>p.x.drb!=null?p.x.drb/100:null,fmt:'p1',tip:'Basketball-Reference'},
  stlp:{l:'Steal rate',s:'STL%',f:p=>p.a.stlp,fmt:'p1',tip:'Share of opponent possessions that end in his steal'},
  blkp:{l:'Block rate',s:'BLK%',f:p=>p.a.blkp,fmt:'p1',tip:'Share of opponent two-point shots he blocks'},
  tovp:{l:'Turnover rate',s:'TOV%',f:p=>p.a.tovp,fmt:'p1',lo:1,tip:'Turnovers per possession he uses'},
  tpar:{l:'Three-point attempt rate',s:'3PAr',f:p=>p.a.tpar,fmt:'p',neu:1,tip:'Share of his shots that are threes'},
  ftr:{l:'Free throw rate',s:'FTr',f:p=>p.a.ftr,fmt:'2',tip:'Free throw attempts per shot: how often he gets to the line'},
  astto:{l:'Assists per turnover',s:'A/TO',f:p=>p.a.astto,fmt:'1'},
  gmsc:{l:'Game Score',s:'GmSc',f:p=>p.a.gmsc,fmt:'1',tip:'John Hollinger\'s one-number box score: about 10 is an average game, 40 a great one'},
  per:{l:'Player efficiency rating',s:'PER',f:p=>p.x.per,fmt:'1',tip:'Per-minute production adjusted for pace; the league average is 15 (Basketball-Reference)'},
  bpm:{l:'Box plus-minus',s:'BPM',f:p=>p.x.bpm,fmt:'s1',tip:'Points per 100 possessions he adds over an average player, from the box score; +5 is All-Star level (Basketball-Reference)'},
  obpm:{l:'Offensive box plus-minus',s:'OBPM',f:p=>p.x.obpm,fmt:'s1'},
  dbpm:{l:'Defensive box plus-minus',s:'DBPM',f:p=>p.x.dbpm,fmt:'s1'},
  ws:{l:'Win shares',s:'WS',f:p=>p.x.ws,fmt:'1',tip:'Wins contributed (Basketball-Reference)'},
  ws48:{l:'Win shares per 48 minutes',s:'WS/48',f:p=>p.x.ws48,fmt:'3',tip:'Wins contributed per 48 minutes; the league average is about .100 (Basketball-Reference)'},
  vorp:{l:'Value over replacement',s:'VORP',f:p=>p.x.vorp,fmt:'1',tip:'Points per 100 team possessions above a replacement-level player, over a full season (Basketball-Reference)'},
};
const PL_CFG={ std:['gp','min','pts','reb','ast','stl','blk','to','fgp','tpm','tpp','ftp'], adv:['gp','per','ts','efg','usg','astp','rebp','stlp','blkp','tovp','bpm','ws48','vorp','tpar'],
  key:['pts','reb','ast','stk','ts','usg','astp','rebp','tovp','per','bpm','ws48'], pkey:['pts','ts','usg','astp','rebp','tovp','stlp','blkp','tpar','ftr','gmsc','per','bpm','ws48'],
  radar:['pts','reb','ast','stk','ts','usg','bpm','ws48'], head:['pts','reb','ast','ts'], sort:'pts', asort:'bpm' };
/* game log columns for the trend chart (ESPN labels) */
const PL_TR={pts:{l:'Points',c:'PTS'}, reb:{l:'Rebounds',c:'REB'}, ast:{l:'Assists',c:'AST'}, min:{l:'Minutes',c:'MIN'}, tpm:{l:'Threes made',c:'3PT',made:1}, stk:{l:'Steals + blocks',c:['STL','BLK']}};
function plFmt(v, f){ if(v==null||!isFinite(v)) return '—'; const sg=x=>(x>0?'+':x<0?'−':'');
  switch(f){ case 'i': return Math.round(v).toLocaleString('en-US'); case '1': return v.toFixed(1); case '2': return v.toFixed(2); case '3': return (v<0?'−':'')+Math.abs(v).toFixed(3).replace(/^0\./,'.');
    case 's1': return sg(v)+Math.abs(v).toFixed(1); case 'p': return Math.round(v*100)+'%'; case 'p1': return (v*100).toFixed(1)+'%'; default: return String(v); } }
function plHeat(pc){ if(pc==null) return 'var(--line)'; const t=Math.max(0,Math.min(100,pc))/100; const A=[47,111,214], M=[150,156,166], B=[232,89,12]; const mx=(x,y,k)=>x.map((v,i)=>Math.round(v+(y[i]-v)*k)); return 'rgb('+(t<.5?mx(A,M,t*2):mx(M,B,(t-.5)*2)).join(',')+')'; }

/* ---------- data: one list per season, built on first use ---------- */
const PLD={};
const PL_RN=(()=>{ const m={}; Object.keys(ROST).forEach(ab=>(ROST[ab]||[]).forEach(r=>{ m[String(r.id)]={ab, n:r.n, hs:r.hs, no:r.no, age:r.age}; })); return m; })();
function plData(key){ if(PLD[key]) return PLD[key]; const season=key==='cur'?SEASON:SEASON-1, src=key==='cur'?PS_CUR:PS_PREV; const pool=new Set(playerPool(season).pool.map(o=>String(o.id)));
  const list=Object.entries(src).map(([id,o])=>{ const r=PL_RN[id]||{}; return {id:String(id), n:o.n, t:o.team, ab:r.ab||o.team, pos:o.pos, g:plPos(o.pos), o, a:pAdv(o)||{}, x:PLX[key][id]||{}, q:pool.has(String(id)), no:r.no, age:r.age, hs:r.hs, m:{}, pc:{}, rk:{}}; });
  const keys=Object.keys(PL_M);
  list.forEach(p=>keys.forEach(k=>{ const v=PL_M[k].f(p); p.m[k]=(v==null||!isFinite(v))?null:v; }));
  const qs=list.filter(p=>p.q);
  keys.forEach(k=>{ const m=PL_M[k], arr=qs.map(p=>p.m[k]).filter(v=>v!=null).sort((a,b)=>a-b);
    list.forEach(p=>{ const v=p.m[k]; if(v==null||!arr.length){ p.pc[k]=null; return; } let lo=0, hi=arr.length; while(lo<hi){ const md=(lo+hi)>>1; if(arr[md]<v) lo=md+1; else hi=md; } let eq=0; while(lo+eq<arr.length&&arr[lo+eq]===v) eq++; const pr=(lo+eq/2)/arr.length*100; p.pc[k]=Math.round(m.lo?100-pr:pr); if(p.q) p.rk[k]=[(m.lo?lo:arr.length-lo-eq)+1, arr.length]; /* exact place among rotation players, 1 = best (2026-11-12) */ }); });
  const byId={}; list.forEach(p=>{ byId[p.id]=p; });
  return PLD[key]={key, season, label:key==='cur'?SEASON_LABEL:PREV_LABEL, list, byId, n:qs.length, hasX:list.some(p=>p.x.per!=null)}; }
const plCur=()=>plData(PLS.season);
function plVal(p,k,per){ const v=p.m[k]; return (per&&PL_M[k].per&&v!=null&&p.o.min)?v*36/p.o.min:v; }
const plHref=p=>'#/player/'+enc(p.ab)+'/'+enc((PL_RN[p.id]||{}).n||p.n);
function plFace(p, cls){ const t=team(p.ab), lg=logoOf(t); const src=p.hs?'https://a.espncdn.com/i/headshots/nba/players/full/'+p.id+'.png':''; const fb=lg?lg.icon:''; return '<span class="'+(cls||'pl-face')+'" style="--tc:'+uiColor(t)+'">'+(src?'<img src="'+esc(src)+'" alt="" loading="lazy"'+(fb?' onerror="this.onerror=null;this.className=\'lg\';this.src=\''+esc(fb)+'\'"':' onerror="this.remove()"')+'>':fb?'<img class="lg" src="'+esc(fb)+'" alt="">':'')+'</span>'; }
function plTeamTag(p){ const t=team(p.t), lg=logoOf(t); return (lg?'<img class="pl-tl" src="'+lg.icon+'" alt="">':'')+esc(t.ab)+(p.ab!==p.t?' <span class="dim">(now '+esc(team(p.ab).ab)+')</span>':''); }
const plShort=n=>{ const a=String(n).split(' '); return a.length>1?a[0][0]+'. '+a.slice(1).join(' '):n; };
function plBest(sel,k){ const m=PL_M[k]; if(m.neu||sel.length<2) return null; let b=null, bv=null; sel.forEach(p=>{ const v=p.m[k]; if(v==null) return; if(bv==null||(m.lo?v<bv:v>bv)){ b=p; bv=v; } }); return sel.filter(p=>p.m[k]===bv).length>1?null:b; }
const plCols=()=>{ const D=plCur(); return (PLS.adv?PL_CFG.adv:PL_CFG.std).filter(k=>D.hasX||!['per','bpm','ws48','vorp','obpm','dbpm','ws','orb','drb','gs'].includes(k)); };
const plRadarKeys=D=>D.hasX?PL_CFG.radar:PL_CFG.radar.map(k=>k==='bpm'?'gmsc':k==='ws48'?'astp':k);
function plSeasonSeg(){ return '<div class="seg"><button type="button" data-plsea="cur" class="'+(PLS.season==='cur'?'on':'')+'"'+(HAS_CUR_PS?'':' disabled title="The '+esc(SEASON_LABEL)+' season has not started"')+'>'+esc(SEASON_LABEL)+'</button><button type="button" data-plsea="prev" class="'+(PLS.season==='prev'?'on':'')+'">'+esc(PREV_LABEL)+'</button></div>'; }
const plSrc='Per-game numbers from ESPN; PER, box plus-minus, win shares and VORP from Basketball-Reference; rate stats worked out on this page. Updated with every refresh.';

/* ---------- leaderboards ---------- */
function renderPlayers(a, b){ setNav('players'); if(String(a||'').toLowerCase()==='compare') return renderPlayerCompare(b);
  const gr=PL_GROUPS.find(x=>x[0]===String(a||'').toUpperCase()); if(gr&&gr[0]!==PLS.g){ PLS.g=gr[0]; plSave(); }
  const D=plCur(), gi=plGrp(PLS.g);
  let html='<div class="page-head"><div><div class="eyebrow">Player stats &middot; '+esc(D.label)+(PLS.season==='prev'&&!HAS_CUR_PS?' (the new season starts '+esc(fmtDate(OPENER,false))+')':'')+'</div><h1>'+esc(gi[0]==='ALL'?'Player stats':gi[2])+'</h1><div class="sub">Every player\'s season, the box-score kind and the advanced kind. Tap a column to sort it; tick up to four players to compare them side by side.</div></div></div>';
  html+='<div class="seg pl-seg">'+PL_GROUPS.map(x=>'<a href="#/players/'+x[0].toLowerCase()+'" class="'+(x[0]===PLS.g?'on':'')+'">'+esc(x[1])+'</a>').join('')+'</div>';
  const teams=TEAMS.slice().sort((x,y)=>x.full.localeCompare(y.full));
  html+='<div class="pl-tools"><input type="search" id="pl-q" placeholder="Find a player" value="'+esc(PLS.q)+'" autocomplete="off"><div class="pl-row"><select id="pl-team" aria-label="Team"><option value="">All teams</option>'+teams.map(t=>'<option value="'+t.ab+'"'+(PLS.team===t.ab?' selected':'')+'>'+esc(t.full)+'</option>').join('')+'</select>'+plSeasonSeg()
    +'<div class="seg"><button type="button" data-plv="adv:0" class="'+(PLS.adv?'':'on')+'">Standard</button><button type="button" data-plv="adv:1" class="'+(PLS.adv?'on':'')+'">Advanced</button></div>'
    +'<div class="seg"><button type="button" data-plv="per:0" class="'+(PLS.per?'':'on')+'">Per game</button><button type="button" data-plv="per:1" class="'+(PLS.per?'on':'')+'">Per 36 min</button></div>'
    +'<label class="pl-chk"><input type="checkbox" id="pl-all"'+(PLS.all?' checked':'')+'> Include bench players</label><a class="btn sm" href="#/players/compare">Compare players</a></div></div>';
  html+='<div id="pl-tbl">'+plTableHTML()+'</div>';
  html+='<div class="pl-note">Rotation players: at least 15 minutes a game and 40% of the games (60% early in the season, never more than 5 games) ('+D.n+' players in '+esc(D.label)+'). Percentiles are league-wide. <span class="pl-legend">Percentile shading: low <i></i> high</span> &middot; flipped where lower is better, so orange always means good. '+plSrc+'</div>';
  html+='<div id="pl-cbar">'+plBarHTML()+'</div><div class="pl-pad"></div>';
  view.innerHTML=html; }
function plTableHTML(){ const D=plCur(), g=PLS.g, cols=plCols(); const def0=PLS.adv&&D.hasX?PL_CFG.asort:PL_CFG.sort; const sk=(PLS.sort[PLS.adv]&&cols.includes(PLS.sort[PLS.adv]))?PLS.sort[PLS.adv]:(cols.includes(def0)?def0:'pts'); const dir=PLS.dir[PLS.adv]&&PLS.sort[PLS.adv]===sk?PLS.dir[PLS.adv]:(PL_M[sk].lo?1:-1);
  let list=D.list; if(g!=='ALL') list=list.filter(p=>p.g===g); if(!PLS.all) list=list.filter(p=>p.q); if(PLS.team) list=list.filter(p=>p.t===PLS.team||p.ab===PLS.team); if(PLS.q){ const q=dkey(PLS.q); if(q) list=list.filter(p=>dkey(p.n).includes(q)); }
  list=list.slice().sort((x,y)=>{ const a=plVal(x,sk,PLS.per), b=plVal(y,sk,PLS.per); if(a==null&&b==null) return x.n.localeCompare(y.n); if(a==null) return 1; if(b==null) return -1; return (a-b)*dir||x.n.localeCompare(y.n); });
  if(!list.length) return '<div class="note">Nobody matches'+(PLS.all?'':'. Bench players are hidden; tick "Include bench players" to see everyone')+'.</div>';
  const head='<tr><th class="pl-nm">Player</th>'+cols.map(k=>{ const m=PL_M[k]; return '<th class="r sort'+(k===sk?' sorted'+(dir>0?' asc':''):'')+'" data-plk="'+k+'" title="'+esc(m.l+(m.tip?': '+m.tip:''))+'">'+esc(m.s)+'</th>'; }).join('')+'</tr>';
  const rows=list.slice(0,250).map((p,i)=>{ const on=PLS.sel.includes(p.id);
    return '<tr class="click'+(on?' pl-on':'')+'" data-href="'+plHref(p)+'"><td class="pl-nm"><div class="pl-nmw"><button type="button" class="pl-ck'+(on?' on':'')+'" data-pl="'+p.id+'" aria-pressed="'+on+'" title="'+(on?'Remove from':'Add to')+' compare"></button><span class="pl-rk">'+(i+1)+'</span>'+plFace(p)+'<span class="pl-who"><b class="pl-nf">'+esc(p.n)+'</b><b class="pl-ns">'+esc(plShort(p.n))+'</b><span class="pl-sub">'+plTeamTag(p)+' &middot; '+esc(p.pos)+(p.q?'':' &middot; <i>bench</i>')+'</span></span></div></td>'
      +cols.map(k=>{ const m=PL_M[k], v=plVal(p,k,PLS.per), per=PLS.per&&m.per; const pc=p.pc[k]; const shade=!m.per&&!m.neu&&pc!=null; return '<td class="r'+(k===sk?' srt':'')+'"'+(shade?' style="background:color-mix(in srgb,'+plHeat(pc)+' 22%,transparent)" title="'+pc+'th percentile"':'')+'>'+plFmt(v, per?'1':m.fmt)+'</td>'; }).join('')+'</tr>'; }).join('');
  return '<div class="tblwrap pl-wrap"><table class="tbl pl-tbl"><thead>'+head+'</thead><tbody>'+rows+'</tbody></table></div>'+(list.length>250?'<div class="pl-note">Showing the top 250 of '+list.length+'; search or pick a team to narrow it.</div>':''); }
function plBarHTML(){ const D=plCur(); const sel=PLS.sel.map(id=>D.byId[id]).filter(Boolean); if(!sel.length) return '';
  return '<div class="pl-cbar"><span class="pl-cbar-l">Compare</span>'+sel.map((p,i)=>'<span class="pl-cchip" style="--pc:'+PL_COLORS[i]+'">'+esc(plShort(p.n))+'<button type="button" data-plx="'+p.id+'" aria-label="Remove '+esc(p.n)+'">&times;</button></span>').join('')
    +(sel.length>=2?'<a class="btn primary sm" href="#/players/compare/'+sel.map(p=>p.id).join(',')+'">Compare '+sel.length+'</a>':'<span class="pl-cbar-h">tick one more</span>')+'<button type="button" class="btn sm" data-plclear="1">Clear</button></div>'; }
function plRefreshBoard(full){ if(full||!document.getElementById('pl-tbl')){ if(/^#\/players/.test(location.hash||'')&&!/compare/.test(location.hash)) renderPlayers(); else if(/compare/.test(location.hash||'')) renderPlayerCompare(PLS.sel.join(',')); return; } document.getElementById('pl-tbl').innerHTML=plTableHTML(); const b=document.getElementById('pl-cbar'); if(b) b.innerHTML=plBarHTML(); }
function plToggle(id){ if(PLS.sel.includes(id)) PLS.sel=PLS.sel.filter(x=>x!==id); else { if(PLS.sel.length>=4) PLS.sel.shift(); PLS.sel.push(id); } plRefreshBoard(); }

/* ---------- compare ---------- */
function renderPlayerCompare(ids){ setNav('players'); const D=plCur();
  const sel=(ids?String(ids).split(','):PLS.sel.slice()).map(x=>D.byId[String(x).trim()]).filter(Boolean).slice(0,4); const missing=ids?String(ids).split(',').filter(x=>x&&!D.byId[x.trim()]).length:0; PLS.sel=sel.map(p=>p.id);
  let html='<div class="page-head"><div><div class="eyebrow">Compare players &middot; '+esc(D.label)+'</div><h1>'+(sel.length>=2?sel.map(p=>esc(p.n)).join(' <span class="dim">vs</span> '):'Compare players')+'</h1><div class="sub">'+esc(D.label)+' season. Percentiles rank each player against the '+D.n+' rotation players in the league (15+ minutes a game); 50 is average, and higher is always better.</div></div></div>';
  html+='<div class="pl-pick">'+plSeasonSeg()+sel.map((p,i)=>'<span class="pl-cchip" style="--pc:'+PL_COLORS[i]+'">'+esc(p.n)+'<button type="button" data-rm="'+p.id+'" aria-label="Remove '+esc(p.n)+'">&times;</button></span>').join('')
    +(sel.length<4?'<div class="pl-add"><input type="search" id="pl-add" placeholder="'+(sel.length?'Add another player':'Find a player')+'" autocomplete="off"><div class="pl-addres" id="pl-addres" hidden></div></div>':'<span class="dim" style="font-size:13px">four is the limit</span>')
    +'<a class="btn sm" href="#/players">All players</a></div>';
  if(missing) html+='<div class="note" style="margin-bottom:12px">'+missing+' of the players picked did not play in '+esc(D.label)+'.</div>';
  if(sel.length<2){ const sug=D.list.filter(p=>p.q&&!PLS.sel.includes(p.id)).sort((a,b)=>(b.m.pts||0)-(a.m.pts||0)).slice(0,12);
    if(sel.length===1) html+='<div class="pl-cards">'+plCardHTML(sel[0],0)+'</div><div class="sec"><h2>How he ranks</h2><span class="muted">percentile among rotation players</span></div><div class="card pl-acard">'+plPctRows(sel, PL_CFG.key)+'</div>';
    html+='<div class="sec"><h2>'+(sel.length?'Pick someone to compare with':'Pick two to four players')+'</h2><span class="muted">the top scorers, or search above</span></div><div class="pl-sugg">'+sug.map(p=>'<button type="button" class="pl-opt" data-add="'+p.id+'">'+plFace(p,'pl-face sm')+'<span><b>'+esc(p.n)+'</b> <span class="dim">'+esc(team(p.t).ab)+'</span></span></button>').join('')+'</div><div class="pl-pad"></div>';
    view.innerHTML=html; return; }
  const keys=PL_CFG.key.filter(k=>D.hasX||!['per','bpm','ws48'].includes(k)); const lead=sel.map(p=>keys.filter(k=>plBest(sel,k)===p).length); const counted=keys.filter(k=>plBest(sel,k)).length;
  html+='<div class="pl-cards">'+sel.map((p,i)=>plCardHTML(p,i,lead[i],counted)).join('')+'</div>';
  html+='<div class="sec"><h2>Percentile rankings</h2><span class="muted">'+esc(D.label)+', against the league\'s rotation players</span></div><div class="card pl-acard">'+plPctRows(sel, keys)+'</div>';
  html+='<div class="pl-viz"><div class="card pl-acard"><div class="pl-h3">Profile</div>'+plRadar(sel, plRadarKeys(D))+'<div class="pl-legend2">'+sel.map((p,i)=>'<span style="--pc:'+PL_COLORS[i]+'"><span class="pl-dot"></span>'+esc(plShort(p.n))+'</span>').join('')+'</div></div>'+plTrendBlock()+'</div>';
  html+='<div class="sec"><h2>Every number</h2><span class="muted">best in each row highlighted &middot; small figure is the percentile</span></div>'+plCmpTable(sel)+'<div class="pl-note">'+plSrc+'</div>';
  view.innerHTML=html; plTrendLoad(sel); }
function plCardHTML(p,i,lead,of){ const t=team(p.t);
  return '<div class="pl-card" style="--pc:'+PL_COLORS[i]+'"><button type="button" class="pl-x" data-rm="'+p.id+'" aria-label="Remove '+esc(p.n)+'">&times;</button><div class="pl-card-top">'+plFace(p,'pl-face lg')+'<div class="pl-card-id"><a class="pl-card-n" href="'+plHref(p)+'">'+esc(p.n)+'</a><div class="pl-card-m">'+plTeamTag(p)+' &middot; '+esc(POS_LONG[p.pos]||p.pos)+(p.no?' #'+esc(p.no):'')+(p.age?' &middot; age '+p.age:'')+'</div></div></div>'
    +'<div class="pl-card-st">'+PL_CFG.head.map(k=>'<div><b>'+plFmt(p.m[k],PL_M[k].fmt)+'</b><span>'+esc(PL_M[k].s)+'</span></div>').join('')+'</div>'
    +'<div class="pl-card-f">'+p.o.gp+' game'+(p.o.gp===1?'':'s')+', '+num1(p.o.min)+' min'+(p.q?'':' &middot; <span class="pl-warn">bench sample</span>')+(lead!=null&&of?' &middot; <b>leads '+lead+' of '+of+'</b> key numbers':'')+'</div></div>'; }
function plPctRows(sel, keys){ const solo=sel.length===1;
  return '<div class="pl-pr'+(solo?' pl-solo':'')+'">'+keys.filter(k=>sel.some(p=>p.m[k]!=null)).map(k=>{ const m=PL_M[k]; const best=plBest(sel,k);
    return '<div class="pl-pr-row"><div class="pl-pr-k"'+(m.tip?' title="'+esc(m.tip)+'"':'')+'>'+esc(m.l)+(m.tip?' <span class="pl-i">i</span>':'')+'</div><div class="pl-pr-bars">'+sel.map((p,i)=>{ const pc=p.pc[k]; const col=m.neu?'var(--ink-3)':plHeat(pc); const w=pc==null?0:pc;
      return '<div class="pl-pr-b'+(best===p?' best':'')+'" style="--pc:'+PL_COLORS[i]+'"><span class="pl-dot"></span><div class="pl-track">'+(pc==null?'':'<i style="width:'+w+'%;background:'+col+'"></i><b style="left:'+w+'%;background:'+col+'">'+pc+'</b>')+'</div><span class="pl-pr-v">'+plFmt(p.m[k],m.fmt)+(solo&&!m.neu&&p.rk&&p.rk[k]?'<small class="pl-pr-rk">'+ordinal(p.rk[k][0])+' of '+p.rk[k][1]+'</small>':'')+'</span></div>'; }).join('')+'</div></div>'; }).join('')+'</div>'; }
function plRadar(sel, keys){ const N=keys.length, R=104, cx=180, cy=150; const pt=(i,r)=>{ const a=-Math.PI/2+i*2*Math.PI/N; return [cx+r*Math.cos(a), cy+r*Math.sin(a)]; }; const P2=a=>a.map(x=>x.toFixed(1)).join(',');
  let s='<svg class="pl-radar" viewBox="0 0 360 300" role="img" aria-label="Percentile profile">';
  [25,50,75,100].forEach(v=>{ s+='<polygon class="ring'+(v===50?' mid':'')+'" points="'+keys.map((k,i)=>P2(pt(i,R*v/100))).join(' ')+'"/>'; });
  keys.forEach((k,i)=>{ const e=pt(i,R), l=pt(i,R+14); const an=Math.abs(l[0]-cx)<10?'middle':l[0]>cx?'start':'end'; s+='<line class="ax" x1="'+cx+'" y1="'+cy+'" x2="'+e[0].toFixed(1)+'" y2="'+e[1].toFixed(1)+'"/><text x="'+l[0].toFixed(1)+'" y="'+(l[1]+(l[1]>cy+4?9:l[1]<cy-4?-1:4)).toFixed(1)+'" text-anchor="'+an+'"><title>'+esc(PL_M[k].l)+'</title>'+esc(PL_M[k].s)+'</text>'; });
  sel.forEach((p,j)=>{ s+='<polygon class="pl-poly" style="--pc:'+PL_COLORS[j]+'" points="'+keys.map((k,i)=>P2(pt(i,R*Math.max(3,p.pc[k]||0)/100))).join(' ')+'"><title>'+esc(p.n)+'</title></polygon>'; });
  return s+'</svg>'; }
function plCmpTable(sel){ const keys=[...new Set(PL_CFG.std.concat(PL_CFG.adv,['stk','astto','gmsc','orb','drb','obpm','dbpm','ws','gs']))].filter(k=>sel.some(p=>p.m[k]!=null));
  return '<div class="tblwrap"><table class="tbl pl-ctbl"><thead><tr><th>Stat</th>'+sel.map((p,i)=>'<th class="r" style="--pc:'+PL_COLORS[i]+'"><span class="pl-dot"></span>'+esc(plShort(p.n))+'</th>').join('')+'</tr></thead><tbody>'
    +keys.map(k=>{ const m=PL_M[k], best=plBest(sel,k); return '<tr><td'+(m.tip?' title="'+esc(m.tip)+'"':'')+'>'+esc(m.l)+'</td>'+sel.map(p=>{ const pc=p.pc[k]; return '<td class="r'+(best===p?' pl-best':'')+'">'+plFmt(p.m[k],m.fmt)+(pc!=null&&!m.neu?'<span class="pl-pcs" style="color:'+plHeat(pc)+'">'+pc+'</span>':'')+'</td>'; }).join('')+'</tr>'; }).join('')+'</tbody></table></div>'; }

/* ---------- game by game: each player's ESPN game log, a five-game rolling average ---------- */
const PL_LOG={};
function plTrendBlock(){ return '<div class="card pl-acard pl-trend" id="pl-trend"><div class="pl-h3">Game by game</div><div class="seg pl-trseg">'+Object.keys(PL_TR).map(k=>'<button type="button" data-pltr="'+k+'" class="'+(k===PLS.tr?'on':'')+'">'+esc(PL_TR[k].l)+'</button>').join('')+'</div><div id="pl-trbody"><div class="skel" style="height:220px"></div></div></div>'; }
function plTrendLoad(sel){ Promise.all(sel.map(p=>PL_LOG[p.id]?Promise.resolve(PL_LOG[p.id]):fetch(LIVE_API+'/player?id='+enc(p.id)).then(r=>r.ok?r.json():null).catch(()=>null).then(j=>(PL_LOG[p.id]=j||{events:[]}))))
  .then(()=>{ const b=document.getElementById('pl-trbody'); if(b) b.innerHTML=plTrendSVG(sel); }); }
function plLogVals(j, tk){ const L=j.labels||[], tr=PL_TR[tk]; const cols=[].concat(tr.c).map(c=>L.indexOf(c)); if(cols.some(i=>i<0)) return [];
  return (j.events||[]).filter(e=>!e.post).slice().reverse().map(e=>cols.reduce((s,i)=>{ const raw=String((e.s||[])[i]??''); const v=tr.made?parseFloat(raw.split('-')[0]):parseFloat(raw); return s+(isNaN(v)?0:v); },0)); }
function plTrendSVG(sel){ const tk=PLS.tr, tr=PL_TR[tk]; const raw=sel.map(p=>plLogVals(PL_LOG[p.id]||{}, tk));
  const ser=raw.map(vs=>vs.map((v,i)=>{ const w=vs.slice(Math.max(0,i-4),i+1); return w.reduce((a,b)=>a+b,0)/w.length; }));
  const n=Math.max(0,...ser.map(s=>s.length)); if(!n) return '<div class="note">No game logs yet for '+(sel.length>1?'these players':'this player')+'.</div>';
  const seasons=[...new Set(sel.map(p=>(PL_LOG[p.id]||{}).season).filter(Boolean))].map(s=>(s-1)+'-'+String(s).slice(2));
  const vals=ser.flat(); const W=640, H=250, L=40, Rr=14, T=12, B=28; let lo=0, hi=Math.max(...vals,1); hi*=1.08; const ticks=plTicks(lo,hi,4); hi=Math.max(hi,ticks[ticks.length-1]);
  const x=i=>n===1?(L+W-Rr)/2:L+i*(W-L-Rr)/(n-1), y=v=>T+(hi-v)*(H-T-B)/(hi-lo);
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(tr.l)+', five-game average"><g class="grid">'+ticks.map(v=>'<line x1="'+L+'" x2="'+(W-Rr)+'" y1="'+y(v).toFixed(1)+'" y2="'+y(v).toFixed(1)+'"/><text x="'+(L-8)+'" y="'+(y(v)+4).toFixed(1)+'" text-anchor="end">'+(+v.toFixed(1))+'</text>').join('')+'</g>';
  const step=Math.max(1,Math.ceil(n/10)); for(let i=0;i<n;i+=step) s+='<text x="'+x(i).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle">G'+(i+1)+'</text>';
  ser.forEach((vs,j)=>{ const d=vs.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)).join(' ');
    s+='<g style="--pc:'+PL_COLORS[j]+'"><path class="ln" d="'+d+'"/>'+vs.map((v,i)=>'<circle class="pt" cx="'+x(i).toFixed(1)+'" cy="'+y(v).toFixed(1)+'" r="'+(n>30?2:3.5)+'"><title>'+esc(sel[j].n+' · game '+(i+1)+': '+raw[j][i]+' ('+v.toFixed(1)+' over the last five)')+'</title></circle>').join('')+'</g>'; });
  return s+'</svg><div class="pl-legend2">'+sel.map((p,i)=>'<span style="--pc:'+PL_COLORS[i]+'"><span class="pl-dot"></span>'+esc(plShort(p.n))+'</span>').join('')+'<span class="dim">five-game rolling average'+(seasons.length?', '+esc(seasons.join(' / '))+' regular season':'')+'</span></div>'; }
function plTicks(lo,hi,n){ const st0=(hi-lo)/n||1; const mag=Math.pow(10,Math.floor(Math.log10(st0))); const st=[1,2,2.5,5,10].map(m=>m*mag).find(x=>x>=st0-1e-12)||10*mag; const out=[]; for(let v=Math.ceil(lo/st-1e-9)*st; v<=hi+1e-9; v+=st) out.push(+v.toFixed(6)); return out; }
function plAddSearch(q){ const r=document.getElementById('pl-addres'); if(!r) return; const k=dkey(q); if(!k){ r.hidden=true; return; } const D=plCur();
  const list=D.list.filter(p=>!PLS.sel.includes(p.id)&&dkey(p.n).includes(k)).sort((a,b)=>(b.q-a.q)||((b.m.pts||0)-(a.m.pts||0))).slice(0,8);
  r.innerHTML=list.length?list.map(p=>'<button type="button" class="pl-opt" data-add="'+p.id+'">'+plFace(p,'pl-face sm')+'<span><b>'+esc(p.n)+'</b> <span class="dim">'+esc(team(p.t).ab)+' &middot; '+esc(p.pos)+'</span></span></button>').join(''):'<div class="pl-none">Nobody by that name in '+esc(D.label)+'</div>';
  r.hidden=false; }

/* ---------- the Analytics section on a player page (replaces the older percentile card; same numbers and more) ---------- */
function plAnalyticsHTML(id, cur){ const D=plData(cur?'cur':'prev'); const p=D.byId[String(id)]; if(!p) return '';
  const a=p.a; const tiles=[['Per 36: PTS',a.p36],['REB',a.r36],['AST',a.a36],['eFG%',a.efg!=null?100*a.efg:null],['AST/TO',a.astto],['Game Score',a.gmsc]];
  return '<div class="sec" id="s-analytics"><h2>Analytics</h2><span class="muted">'+esc(D.label)+(p.t!==p.ab?' with the '+esc(team(p.t).disp):'')+' &middot; percentile among '+D.n+' rotation players</span></div><div class="card pl-acard">'
    +(p.q?'':'<div class="pl-warnbox">Not enough minutes to be in the rotation pool (15 a game), so read these as rough.</div>')
    +plPctRows([p], PL_CFG.pkey.filter(k=>D.hasX||!['per','bpm','ws48'].includes(k)))
    +'<div class="stat3" style="margin-top:14px">'+tiles.map(x=>'<div><b>'+(x[1]==null?'—':num1(x[1]))+'</b><span>'+esc(x[0])+'</span></div>').join('')+'</div>'
    +'<div class="pl-acts"><a class="btn sm primary" href="#/players/compare/'+p.id+'" data-plsea-go="'+D.key+'">Compare with another player</a><a class="btn sm" href="#/players">All player stats</a></div></div>'; }

/* ---------- controls ---------- */
addEventListener('click', e=>{ const t=e.target;
  const sea=t.closest('[data-plsea]'); if(sea&&!sea.disabled){ PLS.season=sea.dataset.plsea; plSave(); plRefreshBoard(true); return; }
  const go=t.closest('[data-plsea-go]'); if(go){ PLS.season=go.dataset.plseaGo; plSave(); }
  const ck=t.closest('[data-pl]'); if(ck){ e.preventDefault(); plToggle(ck.dataset.pl); return; }
  const x=t.closest('[data-plx]'); if(x){ e.preventDefault(); PLS.sel=PLS.sel.filter(i=>i!==x.dataset.plx); plRefreshBoard(); return; }
  if(t.closest('[data-plclear]')){ PLS.sel=[]; plRefreshBoard(); return; }
  const th=t.closest('th[data-plk]'); if(th){ const s=PLS.adv, k=th.dataset.plk; if(PLS.sort[s]===k) PLS.dir[s]=-(PLS.dir[s]||(PL_M[k].lo?1:-1)); else { PLS.sort[s]=k; PLS.dir[s]=PL_M[k].lo?1:-1; } plRefreshBoard(); return; }
  const v=t.closest('[data-plv]'); if(v){ const [k,val]=v.dataset.plv.split(':'); PLS[k]=val==='1'; plSave(); plRefreshBoard(true); return; }
  const ad=t.closest('[data-add]'); if(ad){ e.preventDefault(); const ids=PLS.sel.filter(i=>i!==ad.dataset.add).concat(ad.dataset.add).slice(-4); location.hash='#/players/compare/'+ids.join(','); return; }
  const rm=t.closest('[data-rm]'); if(rm){ e.preventDefault(); const ids=PLS.sel.filter(i=>i!==rm.dataset.rm); PLS.sel=ids; location.hash='#/players/compare'+(ids.length?'/'+ids.join(','):''); return; }
  const trb=t.closest('[data-pltr]'); if(trb){ PLS.tr=trb.dataset.pltr; document.querySelectorAll('[data-pltr]').forEach(b=>b.classList.toggle('on', b===trb)); const D=plCur(); const sel=PLS.sel.map(i=>D.byId[i]).filter(Boolean); const b=document.getElementById('pl-trbody'); if(b) b.innerHTML=plTrendSVG(sel); return; }
  if(!t.closest('.pl-add')){ const r=document.getElementById('pl-addres'); if(r) r.hidden=true; } });
addEventListener('input', e=>{ if(e.target.id==='pl-q'){ PLS.q=e.target.value; const b=document.getElementById('pl-tbl'); if(b) b.innerHTML=plTableHTML(); } else if(e.target.id==='pl-add') plAddSearch(e.target.value); });
addEventListener('change', e=>{ if(e.target.id==='pl-team'){ PLS.team=e.target.value; plRefreshBoard(); } else if(e.target.id==='pl-all'){ PLS.all=e.target.checked; plSave(); plRefreshBoard(); } });
addEventListener('keydown', e=>{ if(e.target.id==='pl-add'&&e.key==='Enter'){ const b=document.querySelector('#pl-addres [data-add]'); if(b){ e.preventDefault(); b.click(); } } else if(e.target.id==='pl-add'&&e.key==='Escape'){ const r=document.getElementById('pl-addres'); if(r) r.hidden=true; } });
/* ---------- 2026-10-18 pre-season refresh (Jamo: "freshen up the NBA hub before the season"):
   1. an opening-week band at the top of the scoreboard: your team's opener (or next game) with a countdown, and the
      week's national TV games. It shows from now through six days after opening night.
   2. a game-night screen (#/gamenight or #/gamenight/<id>) for a TV or second screen, like the college game-day screen:
      big score or countdown, a live win chance (this page's own estimate from the score, the clock and the pregame
      model line), the line score, each team's leaders, projected starters and the injury report. Keeps the screen awake.
   3. a "Young core" panel on every team page: players 23 and under, this season next to last season, recent games.
   Styles are in p1.html after the gn:start marker. ---------- */
const OW_END = addDays(OPENER, 6);
/* national network for a listing; skips ESPN Radio (ERADIO / ERADM) when TV is listed too */
const owNet = tv => { const parts=String(tv||'').split('/').map(s=>s.trim()).filter(Boolean); const vid=parts.filter(s=>!/^ERAD/i.test(s)); return tvShort((vid[0]||parts[0]||'')).replace(/^NBA League Pass$/,'League Pass'); };
const gnOpp = (g, ab) => team(g.home===ab ? g.away : g.home);
function owFavGame(ab){ const gs=REG.filter(g=>g.home===ab||g.away===ab).sort(byTip); return gs.find(g=>g.live) || gs.find(g=>!g.played&&onSchedule(g)) || null; }
function owBandHTML(){ if(todayStr>OW_END) return ''; const ab=favAb(), t=team(ab); const g=owFavGame(ab); const first=REG.filter(x=>x.home===ab||x.away===ab).sort(byTip)[0];
  const start=todayStr>OPENER?todayStr:OPENER; const nat=REG.filter(x=>x.date>=start&&x.date<=OW_END&&isNational(x)&&!x.played).sort(byTip).slice(0,8);
  let fav='';
  if(g){ const o=gnOpp(g,ab), home=g.home===ab, p=proj(g), mine=home?p.pHome:p.pAway; const A=typeof ARTICLES!=='undefined'&&ARTICLES[g.id];
    fav='<div class="ow-fav" style="--c1:'+sbCardColor(t)+'"><div class="ow-eb">'+(g===first?'Season opener':g.live?'Live now':'Next up')+' &middot; '+esc(fmtDate(g.date))+'</div>'
      +'<div class="ow-mu">'+sbPlate(t)+'<b>'+esc(t.disp)+'</b><span class="dim">'+(home?'vs':'at')+'</span>'+sbPlate(o)+'<b>'+esc(o.disp)+'</b></div>'
      +(g.live?'<div class="ow-cd">'+g.as+' – '+g.hs+' <small>'+esc(g.clk||'live')+'</small></div>':sbClock(kickMs(g),'ow-cd'))
      +'<div class="ow-sub">'+esc(kick(g))+' '+esc(tzInfo().lbl)+(g.tv?' &middot; '+esc(tvShort(g.tv)):'')+(g.spread!=null?' &middot; '+esc(spreadStr(g,{short:true})):'')+' &middot; model gives the '+esc(t.disp)+' '+pct(mine)+'</div>'
      +(typeof uniLine==='function'?uniLine(g):'')+'<div class="ow-links"><a class="btn sm primary" href="#/gamenight/'+enc(g.id)+'">Game-night screen</a><a class="btn sm" href="#/game/'+enc(g.id)+'">'+(A?'Jamo’s preview':'Game page')+'</a></div></div>'; }
  const tv=nat.length?'<div class="ow-tv"><div class="ow-eb">On national TV this week</div>'+nat.map(x=>'<a class="ow-g" href="#/game/'+enc(x.id)+'"><span class="d">'+esc(fmtDate(x.date).split(',')[0])+'</span><span class="m">'+sbPlate(team(x.away),'ow-pl')+esc(team(x.away).disp)+' <span class="dim">at</span> '+sbPlate(team(x.home),'ow-pl')+esc(team(x.home).disp)+'</span><span class="k">'+esc(kick(x))+'</span><span class="n">'+esc(owNet(x.tv))+'</span></a>').join('')+'</div>':'';
  if(!fav&&!tv) return '';
  return '<section class="ow"><div class="ow-head"><span class="ow-tag">Opening week</span><span class="mini">'+(todayStr<OPENER?'The '+esc(SEASON_LABEL)+' season tips off '+esc(fmtDate(OPENER))+'.':'The '+esc(SEASON_LABEL)+' season is under way.')+'</span></div><div class="ow-grid'+(fav&&tv?'':' one')+'">'+fav+tv+'</div></section>'; }

/* live win chance: the pregame model margin fades as the clock runs, the actual margin takes over */
function gnClock(g){ const c=String(g.clk||''); if(/half/i.test(c)) return 24; let m=c.match(/(\d+):(\d+(?:\.\d+)?)\s*-\s*(\d)(?:st|nd|rd|th)/i); if(m) return (4-+m[3])*12 + +m[1] + +m[2]/60; m=c.match(/(\d+):(\d+(?:\.\d+)?)\s*-\s*\d*\s*OT/i); if(m) return +m[1] + +m[2]/60;
  m=c.match(/end of (?:the )?(\d)(?:st|nd|rd|th)/i); if(m) return (4-+m[1])*12; m=c.match(/^(\d+(?:\.\d+)?)\s*-\s*(\d)(?:st|nd|rd|th)/); if(m) return (4-+m[2])*12 + +m[1]/60; return null; }
function gnWin(g){ const p=proj(g); if(g.played) return {pHome:g.hs>g.as?1:0, live:false, done:true}; if(!g.live) return {pHome:p.pHome, live:false}; if(window.JSHOdds) return {pHome:JSHOdds.now({lg:'nba',mu:p.mu,sd:SD,as:g.as,hs:g.hs,per:g.per,det:g.clk}), live:true};   /* 12-23: the hub's one live model (see woNow in p2c.js); the lines below are the old fallback */
  const rem=gnClock(g); if(rem==null) return {pHome:p.pHome, live:false};
  const f=Math.min(1,Math.max(0,rem/48)); const mu=(g.hs-g.as)+p.mu*f; const sd=Math.max(2.5, SD*Math.sqrt(f)); /* the floor keeps the last minute from looking like a lock: fouls, threes, free throws */ return {pHome:cdf(mu/sd), live:true}; }
function gnWinHTML(g, us){ const w=gnWin(g); const a=team(g.away), h=team(g.home); const ph=Math.round(w.pHome*1000)/10; const usHome=us===g.home; const pUs=usHome?w.pHome:1-w.pHome;
  return '<div class="gn-wp"><div class="gn-wp-l"><b>'+esc(team(us).disp)+' '+(w.done?(pUs>0.5?'won':'lost'):pct(pUs)+' to win')+'</b><span class="mini">'+(w.done?'final':w.live?'live estimate from the score, the clock and the pregame line':(p0=>p0.blended?'before tip-off, this page’s power ratings blended with the betting line':'before tip-off, from this page’s power ratings')(proj(g)))+'</span></div>'
    +'<div class="gn-bar"><span style="width:'+(100-ph)+'%;background:'+sbCardColor(a)+'">'+esc(100-ph<24?'':a.disp)+'</span><span style="width:'+ph+'%;background:'+sbCardColor(h)+'">'+esc(ph<24?'':h.disp)+'</span></div></div>'; }
let GN_WAKE=null;
function gnWake(on){ try{ if(on&&!GN_WAKE&&navigator.wakeLock&&!document.hidden){ navigator.wakeLock.request('screen').then(l=>{ GN_WAKE=l; l.addEventListener('release',()=>{ GN_WAKE=null; }); }).catch(()=>{}); } else if(!on&&GN_WAKE){ GN_WAKE.release(); GN_WAKE=null; } }catch(e){} }
window.addEventListener('hashchange', ()=>{ if(!/^#\/gamenight/.test(location.hash)) gnWake(false); });
function gnPick(ab){ const gs=G.filter(g=>(g.home===ab||g.away===ab)&&!g.other).sort(byTip); return gs.find(g=>g.live) || gs.find(g=>!g.played&&onSchedule(g)&&g.date>=todayStr) || gs.filter(g=>g.played).pop() || null; }
function renderGameNight(id){ setNav('gamenight'); let g=id&&GI[id];
  if(!g){ g=gnPick(favAb()); if(!g){ view.innerHTML='<div class="note">No '+esc(team(favAb()).disp)+' game on the schedule.</div>'; return; } try{ history.replaceState(history.state,'','#/gamenight/'+enc(g.id)); }catch(e){} }
  const a=team(g.away), h=team(g.home); const us=[g.home,g.away].indexOf(favAb())>=0?favAb():g.home; const on=g.live||g.played;
  const side=(t,sc,win)=>'<div class="gn-side">'+sbPlate(t,'gn-pl')+'<div class="gn-nm">'+esc(t.disp)+'</div><div class="gn-rec">'+(t.other?'':esc(g.pre?'preseason':recStr(t.ab)))+'</div>'+(on?'<div class="gn-sc'+(g.played&&!win?' lose':'')+'">'+sc+'</div>':'')+'</div>';
  let mid; if(g.played) mid='<div class="gn-st">Final'+(g.ot?' / '+(g.ot>1?g.ot:'')+'OT':'')+'</div>'; else if(g.live) mid='<div class="gn-st live"><span class="livedot"></span>'+esc(g.clk||'In progress')+'</div>'; else mid=sbClock(kickMs(g),'gn-cd')+'<div class="gn-st">'+esc(fmtDate(g.date))+' &middot; '+esc(kick(g))+' '+esc(tzInfo().lbl)+'</div>';
  let html=backBar('#/game/'+enc(g.id), '<a href="#/game/'+enc(g.id)+'">Game page</a> &middot; '+esc(fmtDateLong(g.date)))+'<div class="eyebrow" hidden>Game night'+(g.live?' &middot; updates live':'')+'</div>';
  html+='<section class="gn-hero" style="--c1:'+sbCardColor(a)+';--c2:'+sbCardColor(h)+'">'+side(a,g.as,g.as>g.hs)+'<div class="gn-mid">'+mid+'<div class="gn-tv">'+esc(g.tv?tvShort(g.tv):(localTv(g,us)||'local TV not listed yet'))+(g.spread!=null?' &middot; '+esc(spreadStr(g,{short:true})):'')+(g.total!=null?' &middot; O/U '+g.total:'')+'</div></div>'+side(h,g.hs,g.hs>g.as)+'</section>';
  html+=gnWinHTML(g, us);
  const A=typeof ARTICLES!=='undefined'&&ARTICLES[g.id];
  html+='<div class="gn-links"><a class="btn" href="#/game/'+enc(g.id)+'">'+(A?(g.played&&A.recap?'Read the recap':'Read Jamo’s preview'):'Full game page')+'</a><a class="btn" href="#/board">Big board</a><a class="btn" href="#/team/'+enc(us)+'">'+esc(team(us).disp)+' team page</a></div>';
  if(on){ const lead=[a,h].map(t=>t.other?'':'<div><div class="mini" style="font-weight:700;margin-bottom:4px">'+esc(t.disp)+'</div>'+(leadersHTML(g,t.ab)||'<div class="mini dim">Leaders show once the box score is in.</div>')+'</div>').join('');
    html+='<div class="grid g2" style="margin-top:14px"><div class="card"><div class="hd"><h3>Score by quarter</h3></div><div class="bd">'+(linescoreHTML(g, g.live)||'<div class="mini dim">Quarter scores show once the game is under way.</div>')+'</div></div><div class="card"><div class="hd"><h3>Leaders</h3></div><div class="bd grid g2" style="gap:12px">'+lead+'</div></div></div>'; }
  else if(depthOf(a.ab)||depthOf(h.ab)) html+='<div class="sec"><h2>Projected starters</h2><span class="muted">from each depth chart, injuries flagged</span></div><div class="grid g2">'+lineupCard(a)+lineupCard(h)+'</div>';
  if(!g.played) html+='<div style="margin-top:14px">'+gameInjuryHTML(g)+'</div>';
  view.innerHTML='<h1 class="jsh-vh">'+esc(team(us).disp)+' game night: '+esc(a.disp)+' at '+esc(h.disp)+'</h1>'+html; gnWake(!g.played); setTimeout(sbStart,0); }

/* Young core: every team page, players 23 and under */
function ycArrow(cur, prev){ if(cur==null||prev==null) return ''; const d=cur-prev; if(Math.abs(d)<0.3) return ''; return ' <span class="'+(d>0?'pos':'neg')+'">'+(d>0?'▲':'▼')+num1(Math.abs(d))+'</span>'; }
function youngCoreHTML(ab){ const R=(ROST[ab]||[]).filter(p=>p.age!=null&&p.age<=23); if(!R.length) return '';
  const rows=R.map(p=>({p, cur:psById(p.id), prev:psPrevById(p.id)})).sort((x,y)=>((y.cur&&y.cur.min)||(y.prev&&y.prev.min)||0)-((x.cur&&x.cur.min)||(x.prev&&x.prev.min)||0)).slice(0,8);
  const cell=(o,k)=>o?num1(o[k]):'<span class="dim">—</span>';
  const body=rows.map(({p,cur,prev})=>{ const log=playerLog(ab,p.n).slice(0,3).map(x=>'<span class="yc-g">'+esc(fmtDate(x.b.date).split(', ')[1]||x.b.date)+': '+esc(statLineOf(x.p).replace(/, \d+-\d+ FG$/,''))+'</span>').join('');
    return '<tr><td><b>'+playerLink(ab,p.n)+'</b> <span class="dim">'+esc(p.pos||'')+' &middot; '+p.age+(p.exp===0?' &middot; rookie':'')+'</span>'+(log?'<div class="yc-log">'+log+'</div>':'')+'</td>'
      +['min','pts','reb','ast'].map(k=>'<td class="num">'+(cur?cell(cur,k)+ycArrow(cur[k],prev&&prev[k]):'<span class="dim">'+cell(prev,k)+'</span>')+'</td>').join('')
      +'<td class="num">'+(cur&&cur.tpp!=null?num1(cur.tpp)+'%':prev&&prev.tpp!=null?'<span class="dim">'+num1(prev.tpp)+'%</span>':'—')+'</td></tr>'; }).join('');
  return '<div class="sec" id="s-young"><h2>Young core</h2><span class="muted">23 and under · '+(HAS_CUR_PS?esc(SEASON_LABEL)+' per game, arrows vs '+esc(PREV_LABEL):'last season’s per-game numbers in gray until '+esc(SEASON_LABEL)+' games are played')+'</span></div>'
    +'<div class="card"><div class="bd" style="overflow-x:auto"><table class="tbl yc"><thead><tr><th>Player</th><th class="num">Min</th><th class="num">Pts</th><th class="num">Reb</th><th class="num">Ast</th><th class="num">3P%</th></tr></thead><tbody>'+body+'</tbody></table></div></div>'; }
{ const _renderTeam = renderTeam; renderTeam = function(ab){ _renderTeam(ab); const t=T[norm(ab||'')]; if(!t) return; const yc=youngCoreHTML(t.ab); if(!yc) return; const at=document.getElementById('s-stats'); if(at) at.insertAdjacentHTML('beforebegin', yc); }; }
/* ---------- 2027 draft: the "3-2-1 Lottery" (2026-10-18). Replaces the 14-team, four-picks-drawn lottery.
   Rules (NBA Board of Governors, May 28, 2026; in effect for the 2027-2029 drafts; pr.nba.com):
   - 16 teams. The 10 that miss the playoffs and the play-in get 3 balls each, except the three worst records
     ("draft relegated"), which get 2 and can fall no lower than No. 12. The No. 9 and 10 play-in seeds in each
     conference get 2 balls. The losers of the 7-vs-8 play-in games get 1. All 16 lottery picks are drawn.
   - No team's pick can be No. 1 in two straight drafts or top-five in three straight. For 2027: Washington's pick
     cannot be No. 1 (No. 1 in 2026) and Utah's cannot be top five (No. 5 in 2025, No. 2 in 2026); per Hoops Rumors
     and ESPN a blocked pick moves to the next allowed spot.
   - The release does not say what happens when a 9/10 seed or a 7-vs-8 loser goes on to win a playoff spot; this page
     keeps them in the lottery, as the ball counts are tied to play-in seeds.
   Pick ownership and protections for 2027 firsts: RealGM future picks (trades through Sep 14, 2026) and the Hoops
   Rumors 2027 tracker (Sep 18, 2026). Prospects: prospects2027.json (consensus of four boards, Oct 18, 2026). ---------- */
const NO1_BAN = ['WSH'], TOP5_BAN = ['UTAH'];
const PROSPECTS = loadJSON('d-prospects') || {list:[]};
/* who holds each 2027 first, given where every pick lands (ab -> overall pick 1-30) */
function pick27Owners(P){ const o={}; Object.keys(P).forEach(ab=>o[ab]=ab); const by=(...a)=>a.sort((x,y)=>P[x]-P[y]);
  o.ATL='SA'; o.NY='BKN'; o.PHX='HOU';
  o.DAL=P.DAL<=2?'DAL':'CHA'; o.LAL=P.LAL<=4?'LAL':'MEM'; o.MIA=P.MIA<=14?'MIA':'CHA'; o.SA=P.SA<=16?'SAC':'OKC';
  const pool=by('UTAH','CLE','MIN'); o[pool[0]]='MEM'; o[pool[1]]='UTAH'; o[pool[2]]='PHX';
  const [nb,nw]=by('NO','MIL'); o[nb]='NO'; o[nw]=P[nw]<=4?'NO':'ATL';
  const [hb,hw]=by('HOU','BKN'); o[hb]='HOU'; o[hw]='BKN';
  let left; if(P.DEN<=5){ o.DEN='DEN'; const [b,w]=by('OKC','LAC'); o[b]='OKC'; left=w; } else { const s=by('OKC','LAC','DEN'); o[s[0]]='OKC'; o[s[1]]='OKC'; left=s[2]; }
  const [cb,cw]=by(left,'TOR'); o[cb]='LAC'; o[cw]='TOR'; return o; }
const PICK27_NOTES = {
  ATL:'to San Antonio, unprotected', NY:'to Brooklyn, unprotected', PHX:'to Houston, unprotected',
  DAL:'to Charlotte, top-2 protected', LAL:'to Memphis, top-4 protected', MIA:'to Charlotte, top-14 protected', SA:'to Sacramento if 1-16, Oklahoma City if 17-30',
  UTAH:'pooled with Cleveland and Minnesota: Memphis gets the best of the three, Utah the second, Phoenix the worst', CLE:'in the Utah/Minnesota pool (best to Memphis, second to Utah, worst to Phoenix)', MIN:'in the Utah/Cleveland pool (best to Memphis, second to Utah, worst to Phoenix)',
  MIL:'New Orleans takes the better of its own and Milwaukee’s; Atlanta gets the other (top-4 protected)', NO:'swaps with Milwaukee’s: New Orleans keeps the better one',
  HOU:'Houston can swap for Brooklyn’s if it is better', BKN:'Houston can swap its pick for this one',
  OKC:'Oklahoma City keeps the two best of its own, the Clippers’ and Denver’s', DEN:'to Oklahoma City (top-5 protected), in the OKC/LAC/Toronto chain', LAC:'in the OKC chain; the leftover is swapped with Toronto’s (Clippers get the better)', TOR:'the Clippers can swap with this pick' };
/* one drawing: lottery = team indexes, tier: index -> 3 (missed playoffs and play-in), 2 (9/10 seed), 1 (7-8 loser) */
function lot321(lottery, tier, W){ const non=lottery.filter(i=>tier.get(i)===3).sort((x,y)=>W[x]-W[y]||Math.random()-0.5); const balls=new Map(); const rel=new Set(non.slice(0,3));
  non.forEach((i,k)=>balls.set(i,k<3?2:3)); lottery.forEach(i=>{ const t=tier.get(i); if(t!==3) balls.set(i,t); });
  let pool=[...balls.keys()], order=[]; while(pool.length){ let tot=0; pool.forEach(i=>tot+=balls.get(i)); let x=Math.random()*tot, pick=pool[pool.length-1]; for(const i of pool){ x-=balls.get(i); if(x<=0){ pick=i; break; } } order.push(pick); pool=pool.filter(i=>i!==pick); }
  const late=order.filter((i,k)=>rel.has(i)&&k>11); if(late.length){ order=order.filter(i=>!late.includes(i)); order.splice(12-late.length,0,...late); }
  return lotBans(order); }
function lotBans(order){ const idx=ab=>order.findIndex(i=>TEAMS[i]&&TEAMS[i].ab===ab);
  /* top-five limit first, then the No. 1 limit, repeated so one move cannot undo the other */
  for(let pass=0;pass<3;pass++){ TOP5_BAN.forEach(ab=>{ const k=idx(ab); if(k>=0&&k<5){ const [x]=order.splice(k,1); order.splice(5,0,x); } }); NO1_BAN.forEach(ab=>{ const k=idx(ab); if(k===0){ const [x]=order.splice(0,1); order.splice(1,0,x); } }); } return order; }
/* generic odds by lottery slot (no team-specific bans): 16 slots, 2,2,2 / 3 x7 / 2 x4 / 1 x2 balls. The practice drawings use
   fixed dice (mulberry32, p2b10.js) so the odds, and the mock draft built on them, read the same on every visit. */
let LOT_ODDS=null;
/* 11-27 audit: 60,000 seeded lottery draws, no live data - the same table every time, and ~0.5 s on a mid phone every
   team-page load. It is worked out once and kept on the phone (bump the key if the lottery rules change). */
function lotteryOdds(){ if(LOT_ODDS) return LOT_ODDS; const KEY=simKeyOf([String(lotteryOdds0),String(lot321)]); /* 11-27: keyed on its own code (no bump to forget), shipped in the page too */
  const c=simSaved('lot',KEY); if(Array.isArray(c)&&c.length===16&&c.every(r=>Array.isArray(r)&&r.length===16)) return LOT_ODDS=c;
  try{ localStorage.removeItem('nba-lot-odds-v1'); }catch(e){} const res=lotteryOdds0(); simKeep('lot', KEY, res.map(r=>r.map(x=>Math.round(x*1e5)/1e5))); return res; }
function lotteryOdds0(){ const n=16, R=60000, rnd=mulberry32(2027); const m=Array.from({length:n},()=>new Float64Array(n)); const fakeW=Array.from({length:n},(_, i)=>i); const tier=new Map(); for(let i=0;i<n;i++) tier.set(i, i<10?3:i<14?2:1);
  const ids=[...Array(n).keys()]; for(let r=0;r<R;r++){ const non=ids.filter(i=>i<10); const balls=new Map(); non.forEach(i=>balls.set(i,i<3?2:3)); ids.forEach(i=>{ if(i>=10) balls.set(i,tier.get(i)); });
    let pool=ids.slice(), order=[]; while(pool.length){ let tot=0; pool.forEach(i=>tot+=balls.get(i)); let x=rnd()*tot, pk=pool[pool.length-1]; for(const i of pool){ x-=balls.get(i); if(x<=0){ pk=i; break; } } order.push(pk); pool=pool.filter(i=>i!==pk); }
    const late=order.filter((i,k)=>i<3&&k>11); if(late.length){ order=order.filter(i=>!late.includes(i)); order.splice(12-late.length,0,...late); }
    order.forEach((i,k)=>m[i][k]++); }
  return LOT_ODDS=m.map(row=>Array.from(row,x=>x/R)); }
const LOT_BALLS = k => k<3?2:k<10?3:k<14?2:1;
/* "if it ended today": the 10 teams below the play-in (worst first), the 9 and 10 seeds, and the 8 seeds standing in for the 7-vs-8 losers */
function lotteryOrderNow(){ const st=standingsNow(); const R=st.R; const key=ab=>{ const s=stats(ab); return SEASON_ON?R[ab].pct:s.projW; }; const sortW=list=>list.sort((a,b)=>(key(a)-key(b))||(team(a).rating-team(b).rating));
  const non=[], pi=[], l78=[]; CONFS.forEach(c=>{ const o=st.conf[c].order; o.slice(10).forEach(ab=>non.push(ab)); pi.push(o[8],o[9]); l78.push(o[7]); });
  return sortW(non).concat(sortW(pi.filter(Boolean)), sortW(l78.filter(Boolean))); }
function ownerOdds(ab){ const o=simOf(ab); const own=o.own||{}; return Object.entries(own).sort((a,b)=>b[1]-a[1]); }
function ownerCell(ab){ const list=ownerOdds(ab); if(!list.length) return '<span class="dim">own</span>'; const [top,p]=list[0]; if(top===ab&&p>0.995) return '<span class="dim">own</span>'; return list.filter(x=>x[1]>=0.05).map(([who,q])=>(who===ab?'keeps':team(who).disp)+(q<0.995?' <span class="dim">'+pct(q)+'</span>':'')).join(' · '); }
function picksHeld(ab){ const out=[]; TEAMS.forEach(t=>{ if(t.ab===ab) return; const q=(simOf(t.ab).own||{})[ab]; if(q>=0.02) out.push({from:t.ab, q, pick:simOf(t.ab).pick}); }); return out.sort((x,y)=>y.q-x.q); }
function prospectRows(){ return (PROSPECTS.list||[]).map(p=>'<tr'+(/\bBYU\b/.test(p.team)?' class="hl"':'')+'><td class="rk num">'+p.rk+'</td><td><b>'+esc(p.name)+'</b>'+(/\bBYU\b/.test(p.team)?' <span class="pill gold">BYU</span>':'')+'<div class="mini dim">'+esc(p.note||'')+'</div></td><td>'+esc(p.pos||'')+'</td><td>'+esc(p.ht||'')+'</td><td>'+esc(String(p.team||'').replace(/ \(USA\)$/,''))+'</td><td>'+esc(p.yr||'')+'</td></tr>').join(''); }
function renderDraft(mode, sub2){ setNav('draft'); mode=['lottery','order','mock','prospects','rookies'].includes(mode)?mode:'lottery'; const sm=sim(); const fav=favAb(); const DY=DRAFT.year||SEASON-1;
  const title={lottery:SEASON+' draft lottery', order:SEASON+' draft order', mock:SEASON+' mock draft', prospects:SEASON+' big board', rookies:DY+' rookie class'}[mode];
  const sub={lottery:'The new “3-2-1” lottery: 16 teams, all 16 picks drawn, flatter odds. '+(SEASON_ON?'':'Before tip-off the order is the projected one. '),
    order:'Average draft slot across '+SIMS.toLocaleString()+' simulated seasons, lottery included, and who ends up holding each pick after trades, protections and swaps.',
    mock:'The first round three ways: this page’s own (projected order, best player left), Tankathon’s, and one you make yourself.',
    prospects:(typeof BOARD27!=='undefined'&&BOARD27.length?'The top '+BOARD27.length+' for the '+SEASON+' draft: Tankathon’s board averaged with a four-board consensus. Tap a school for its college team.':'The top 30 for the '+SEASON+' draft by consensus of four big boards.')+' The college season just started, so expect big moves.',
    rookies:'Every '+DY+' pick, by team, with how each one is doing.'}[mode];
  let html='<div class="page-head"><div><div class="eyebrow">Draft</div><h1>'+title+'</h1><div class="sub">'+sub+'</div></div><div class="seg"><a href="#/draft/lottery" class="'+(mode==='lottery'?'on':'')+'">Lottery</a><a href="#/draft/order" class="'+(mode==='order'?'on':'')+'">Full order</a><a href="#/draft/mock" class="'+(mode==='mock'?'on':'')+'">Mock draft</a><a href="#/draft/prospects" class="'+(mode==='prospects'?'on':'')+'">Prospects</a><a href="#/draft/rookies" class="'+(mode==='rookies'?'on':'')+'">Rookies</a></div></div>';
  if(mode==='lottery'){ const order=lotteryOrderNow(); const odds=lotteryOdds();
    html+='<div class="card" style="margin-bottom:14px"><div class="hd"><h3>How the new lottery works</h3><span class="mini">approved May 28, 2026 · 2027 to 2029 drafts</span></div><div class="bd"><ul class="lot-rules">'
      +'<li><b>16 teams, not 14.</b> The 10 teams that miss the playoffs and the play-in, the No. 9 and 10 play-in seeds in each conference, and the two teams that lose the 7-vs-8 play-in game.</li>'
      +'<li><b>3-2-1 balls.</b> The 10 non-play-in teams get 3 each, the 9 and 10 seeds 2, the 7-vs-8 losers 1. The three worst records are “draft relegated” to 2 balls, so the worst teams no longer have the best odds. They can fall no lower than No. 12.</li>'
      +'<li><b>All 16 picks are drawn.</b> Before, only the top four were drawn and the rest went in record order.</li>'
      +'<li><b>No repeats.</b> No team’s pick can be No. 1 two years running or top five three years running. For 2027 that means Washington’s pick can’t be No. 1 and Utah’s can’t land in the top five.</li>'
      +'<li class="dim">The league hasn’t said what happens if a 9 or 10 seed, or a 7-vs-8 loser, wins its way into the playoffs. This page keeps those teams in the lottery.</li></ul></div></div>';
    html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">Slot</th><th>Team</th><th>Record</th><th class="r">Balls</th><th class="r">#1 pick</th><th class="r">Top 5</th><th class="r">Worst</th><th class="r pct">Sim: #1</th><th class="r pct">Sim: top 5</th><th class="r">Sim: avg pick</th><th class="r pct">In lottery</th><th>Pick goes to</th></tr></thead><tbody>'
      +order.map((ab,i)=>{ const o=sm.t[ab]; const p=odds[i]||[]; const t5=p.slice(0,5).reduce((a,b)=>a+b,0); const worst=i<3?12:16; const grp=i===0?'Missed the play-in':i===10?'9 and 10 seeds':i===14?'7-vs-8 losers (8 seeds if it ended today)':'';
        return (grp?'<tr class="grp"><td colspan="12">'+grp+'</td></tr>':'')+'<tr class="click'+(ab===fav?' hl':'')+'" data-href="#/team/'+enc(ab)+'"><td class="rk num">'+(i+1)+'</td><td>'+chip(ab)+(i<3?' <span class="pill">relegated</span>':'')+'</td><td>'+recStr(ab)+(SEASON_ON?'':' <span class="dim">proj. '+Math.round(stats(ab).projW)+'-'+Math.round(stats(ab).projL)+'</span>')+'</td><td class="r">'+LOT_BALLS(i)+'</td><td class="r"><span class="lotbar" style="width:'+Math.round((p[0]||0)*600)+'px"></span>'+((p[0]||0)*100).toFixed(1)+'%</td><td class="r">'+(t5*100).toFixed(1)+'%</td><td class="r muted">'+worst+'</td><td class="r pct">'+heat(o.no1)+'</td><td class="r pct">'+heat(o.top5)+'</td><td class="r">'+num1(o.pick)+'</td><td class="r pct">'+heat(o.lot)+'</td><td class="mini">'+ownerCell(ab)+'</td></tr>'; }).join('')+'</tbody></table></div>'
      +'<div class="mini" style="margin-top:8px">“#1 pick”, “Top 5” and “Worst” are the odds for that slot under the new rules (60,000 practice drawings, before the Washington and Utah limits). The “Sim” columns play out the rest of the season first, then the drawing, so they include the chance a team ends up somewhere else. “Pick goes to” follows the trades and protections on each 2027 first (RealGM, Hoops Rumors).</div>'; }
  else if(mode==='order'){ const list=TEAMS.slice().sort((a,b)=>sm.t[a.ab].pick-sm.t[b.ab].pick);
    html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Pick of</th><th>Record</th><th class="r">Avg pick</th><th class="r pct">Lottery</th><th class="r pct">#1</th><th class="r pct">Top 5</th><th>Held by</th><th>Terms</th></tr></thead><tbody>'
      +list.map((t,i)=>{ const o=sm.t[t.ab]; return '<tr class="click'+(t.ab===fav?' hl':'')+'" data-href="#/team/'+enc(t.ab)+'"><td class="rk num">'+(i+1)+'</td><td>'+chip(t.ab)+'</td><td>'+recStr(t.ab)+'</td><td class="r"><b>'+num1(o.pick)+'</b></td><td class="r pct">'+heat(o.lot)+'</td><td class="r pct">'+heat(o.no1)+'</td><td class="r pct">'+heat(o.top5)+'</td><td class="mini">'+ownerCell(t.ab)+'</td><td class="mini dim">'+esc(PICK27_NOTES[t.ab]||'')+'</td></tr>'; }).join('')+'</tbody></table></div>'
      +'<div class="mini" style="margin-top:8px">“Held by” is how often each team ends up owning the pick across the simulations. Second-round picks and future years are not shown.</div>'; }
  else if(mode==='mock') html+=mockHTML(sub2);
  else if(mode==='prospects'&&BOARD27.length){ html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Prospect</th><th>Pos</th><th>Ht / Wt</th><th>School</th><th>Class / age</th><th class="r" title="Average rank on four big boards (Oct 18)">Consensus</th><th class="r">Tankathon</th><th>Tankathon mock</th></tr></thead><tbody>'+board27Rows()+'</tbody></table></div><div class="mini" style="margin-top:8px">Order: the average of Tankathon’s big board (updated '+esc(BOARD27_ASOF)+') and the four-board consensus top 30 (as of '+esc(PROSPECTS.asof||'')+'), where a player has both. Notes are this page’s own. <a href="#/draft/mock">See the mock draft ›</a></div>'; }
  else if(mode==='prospects'){ html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Prospect</th><th>Pos</th><th>Ht</th><th>Team</th><th>Class / age at draft</th></tr></thead><tbody>'+prospectRows()+'</tbody></table></div><div class="mini" style="margin-top:8px">Order: average rank on '+esc(PROSPECTS.source||'four big boards')+' Notes are this page’s own. As of '+esc(PROSPECTS.asof||'')+'.</div>'; }
  else { const byTeam=Object.keys(DRAFT_BY_TEAM).sort((a,b)=>(a===fav?-1:0)-(b===fav?-1:0)||Math.min(...DRAFT_BY_TEAM[a].map(p=>p.ov))-Math.min(...DRAFT_BY_TEAM[b].map(p=>p.ov))); if(!byTeam.length) html+='<div class="note">No draft picks loaded.</div>'; html+='<div class="grid g2">'+byTeam.map(ab=>{ const picks=DRAFT_BY_TEAM[ab].slice().sort((x,y)=>x.ov-y.ov); return '<div class="card"><div class="hd"><h3>'+chip(ab)+'</h3><span class="mini">'+picks.length+' pick'+(picks.length>1?'s':'')+'</span></div><div class="bd">'+picks.map(p=>rookieLine(ab,p)).join('')+'</div></div>'; }).join('')+'</div>'; }
  view.innerHTML=html; }
function teamDraftHTML(ab){ const picks=(DRAFT_BY_TEAM[ab]||[]).slice().sort((x,y)=>x.ov-y.ov); const o=simOf(ab); const order=lotteryOrderNow(); const slot=order.indexOf(ab); const held=picksHeld(ab);
  const own=ownerOdds(ab); const keeps=(o.own||{})[ab]||0;
  return '<div id="s-draft" class="sec"><h2>Draft</h2><span class="muted">the '+(DRAFT.year||SEASON-1)+' class and the '+SEASON+' outlook</span></div><div class="grid g2"><div class="card"><div class="hd"><h3>'+SEASON+' outlook</h3><span class="mini">new 3-2-1 lottery</span></div><div class="bd"><div class="lo-r">'
    +(slot>=0?'Lottery slot <b>'+(slot+1)+'</b> of 16 if the season ended today ('+LOT_BALLS(slot)+' ball'+(LOT_BALLS(slot)>1?'s':'')+', '+(lotteryOdds()[slot][0]*100).toFixed(1)+'% at the top pick). ':'Outside the lottery if the season ended today. ')
    +'In the simulations: '+pct1(o.lot)+' to be in the lottery, '+pct1(o.no1)+' for No. 1, '+pct1(o.top5)+' top five, average slot <b>'+num1(o.pick)+'</b>.'+(TOP5_BAN.includes(ab)?' Under the new repeat rule this pick can’t land in the top five in '+SEASON+' (top-five picks in each of the last two drafts).':NO1_BAN.includes(ab)?' Under the new repeat rule this pick can’t be No. 1 in '+SEASON+' (it was No. 1 last year).':'')+'</div>'
    +'<div class="lo-r" style="margin-top:8px">'+(keeps>0.995?'The team keeps its own pick.':'Its own pick: '+(PICK27_NOTES[ab]?esc(PICK27_NOTES[ab])+'. ':'')+'It ends up with '+own.filter(x=>x[1]>=0.05).map(([w,q])=>'<b>'+esc(w===ab?team(ab).disp:team(w).disp)+'</b> '+pct(q)).join(', ')+'.')+'</div>'
    +(held.length?'<div class="lo-r" style="margin-top:8px">Also holds: '+held.map(h=>'<b>'+esc(team(h.from).disp)+'</b>'+(/s$/.test(team(h.from).disp)?'’':'’s')+' pick '+(h.q<0.995?pct(h.q)+' of the time':'')+' (avg slot '+num1(h.pick)+')').join('; ')+'.</div>':'')
    +'<div class="mini" style="margin-top:8px"><a href="#/draft/lottery">See the lottery &rsaquo;</a> · <a href="#/draft/prospects">Prospects &rsaquo;</a></div></div></div><div class="card"><div class="hd"><h3>'+(DRAFT.year||SEASON-1)+' draft class</h3><span class="mini">'+picks.length+' pick'+(picks.length===1?'':'s')+'</span></div><div class="bd">'+(picks.length?picks.map(p=>rookieLine(ab,p)).join(''):'<div class="mini">No picks in that draft.</div>')+'</div></div></div>'; }
/* ---------- 2027 mock draft and big board (2026-11-01, Jamo: "also have nba mock draft"). Data from fetch_draft27.pl:
   board27.txt (Tankathon's big board averaged with the four-board consensus top 30 in prospects2027.json) and mock27.txt
   (Tankathon's own 60-pick mock in today's standings order, with team needs). Three mocks on #/draft/mock:
   - Jamo's (default): the first round in a fixed projected order (see mockOrder: projected records, then each lottery
     team's expected slot under the 3-2-1 odds), each pick going to whoever holds it after trades and protections, taking
     the best player left on the board. No dice: the same data always gives the same mock (Jamo, 2026-11-01: "make the
     mock draft order stay the same between visits"), so it only moves when the nightly refresh brings new results
   - Tankathon's: theirs as published, both rounds
   - Yours: the same order; change any pick and the rest of the board re-flows (saved on this device, key nba-mock27)
   The college players link to their teams on the CBB hub (/cbb). ---------- */
const BOARD27 = [], MOCK27 = []; let BOARD27_ASOF = '';
loadText('d-board27').split('\n').forEach(l=>{ l=l.trim(); if(!l) return; if(l[0]==='#'){ BOARD27_ASOF=l.split('|')[1]||''; return; } const p=l.split('|'); if(p.length<9||!+p[0]) return;
  BOARD27.push({rk:+p[0], n:p[1], pos:p[2], school:p[3], tid:p[4], ht:p[5], wt:p[6], cls:p[7], age:p[8], cons:+p[9]||0, tank:+p[10]||0, mock:+p[11]||0, mockT:p[12]||'', key:p[1].toLowerCase().replace(/[^a-z]/g,'')}); });
loadText('d-mock27').split('\n').forEach(l=>{ l=l.trim(); if(!l||l[0]==='#') return; const p=l.split('|'); if(p.length<4||!+p[0]) return; MOCK27.push({pk:+p[0], ab:p[1], from:p[2]||'', n:p[3], pos:p[4]||'', school:p[5]||''}); });
const B27 = {}; BOARD27.forEach(b=>{ B27[b.key]=b; });
const b27Of = n => B27[String(n||'').toLowerCase().replace(/[^a-z]/g,'')] || null;
const CLS27 = {Freshman:'Fr', Sophomore:'So', Junior:'Jr', Senior:'Sr', International:'Intl'};
const MOCK_LS = 'nba-mock27';
function mockMine(){ try{ const o=JSON.parse(localStorage.getItem(MOCK_LS)||'{}'); return o&&typeof o==='object'?o:{}; }catch(e){ return {}; } }
function mockSave(o){ try{ localStorage.setItem(MOCK_LS, JSON.stringify(o)); }catch(e){} }
/* school with a link to the college hub when the player is at a Division I school */
function b27School(b){ if(!b) return ''; return b.tid ? '<a href="/cbb/#/team/'+enc(b.tid)+'" title="'+esc(b.school)+' on CBB Hardwood">'+esc(b.school)+'</a>' : esc(b.school)+' <span class="dim">pro</span>'; }
const b27Meta = b => [b.pos, b.ht, CLS27[b.cls]||b.cls, b.age?b.age+' at draft':''].filter(Boolean).join(' · ');
const isBYU27 = b => b && b.tid==='252';
/* the projected first-round order, with no simulation in it: [{slot, orig, owner}]
   1. projected final records (stats().projW) seed each conference; ties go to the lower power rating
   2. the 16 lottery teams line up as lotteryOrderNow() does (seeds 11-15 worst first, then the 9-10 seeds, then the 8 seeds
      standing in for the 7-vs-8 losers), and each lottery position's expected pick comes from lotteryOdds() (seeded);
      the lottery is ordered by that expected pick (ties keep the worse record first), then the repeat limits apply
   3. the 14 playoff teams follow, worst projected record first; pick27Owners() sends each pick to its holder */
const projWins = ab => stats(ab).projW;
function mockOrder(){ const byRec=(a,b)=>(projWins(a)-projWins(b))||(team(a).rating-team(b).rating);
  const seeds={}; CONFS.forEach(c=>{ seeds[c]=confTeams(c).map(t=>t.ab).sort((a,b)=>byRec(b,a)); });
  const non=[], pi=[], l78=[]; CONFS.forEach(c=>{ const o=seeds[c]; non.push(...o.slice(10)); pi.push(o[8],o[9]); l78.push(o[7]); });
  const lot=non.sort(byRec).concat(pi.filter(Boolean).sort(byRec), l78.filter(Boolean).sort(byRec)); const odds=lotteryOdds();
  const exp=lot.map((ab,i)=>({ab, i, e:(odds[i]||[]).reduce((s,p,k)=>s+p*(k+1),0)})).sort((x,y)=>x.e-y.e||x.i-y.i).map(x=>x.ab);
  const idx=new Map(TEAMS.map((t,i)=>[t.ab,i])); const lotOrder=lotBans(exp.map(ab=>idx.get(ab))).map(i=>TEAMS[i].ab);
  const rest=TEAMS.map(t=>t.ab).filter(ab=>!lot.includes(ab)).sort(byRec); const order=lotOrder.concat(rest);
  const P={}; order.forEach((ab,i)=>{ P[ab]=i+1; }); const own=pick27Owners(P);
  return order.map((ab,i)=>({slot:i+1, orig:ab, owner:own[ab]||ab, sure:1})); }
/* fill the order: Jamo's takes the best player left; yours keeps your choices where that player is still there */
function mockFill(order, mine){ const taken=new Set(); return order.map(o=>{ let b=null; const want=mine&&mine[o.slot]; if(want&&B27[want]&&!taken.has(want)) b=B27[want]; if(!b) b=BOARD27.find(x=>!taken.has(x.key))||null; if(b) taken.add(b.key); return Object.assign({}, o, {b, mine:!!(want&&b&&b.key===want)}); }); }
function mockRowHTML(r, mode, taken){ const b=r.b; const via=r.owner!==r.orig?'<div class="mini dim">via '+esc(team(r.orig).disp)+(r.sure<0.995?' · '+pct(r.sure)+' of sims':'')+'</div>':'';
  const reach=b&&b.rk-r.slot; const tag=!b?'':reach>=6?'<span class="pill">reach +'+reach+'</span>':reach<=-6?'<span class="pill good">value '+reach+'</span>':'';
  const pickCell = mode==='mine' ? '<select class="mk-sel" data-slot="'+r.slot+'" aria-label="Pick '+r.slot+' player">'+BOARD27.filter(x=>x===b||!taken.has(x.key)).map(x=>'<option value="'+esc(x.key)+'"'+(x===b?' selected':'')+'>'+x.rk+'. '+esc(x.n)+' ('+esc(x.pos)+')</option>').join('')+'</select>' : '';
  return '<div class="mk-row'+(r.owner===favAb()?' hl':'')+(isBYU27(b)?' byu':'')+'"><div class="mk-pk">'+r.slot+'</div><div class="mk-tm">'+chip(r.owner)+via+'</div><div class="mk-pl">'+(b?'<b>'+esc(b.n)+'</b>'+(isBYU27(b)?' <span class="pill gold">BYU</span>':'')+' '+tag+'<div class="mini dim">'+esc(b27Meta(b))+' · '+b27School(b)+'</div>':'<span class="dim">—</span>')+pickCell+'</div>'
    +'<div class="mk-src mini">'+(b?'<span title="Big board rank">Board <b>'+b.rk+'</b></span>'+(b.mock?'<span title="Tankathon mock">Tankathon <b>'+b.mock+'</b></span>':''):'')+'</div></div>'; }
function mockHTML(sub){ sub=['tankathon','mine'].includes(sub)?sub:'jamo';
  const seg='<div class="seg mk-seg"><a href="#/draft/mock" class="'+(sub==='jamo'?'on':'')+'">Jamo’s mock</a><a href="#/draft/mock/tankathon" class="'+(sub==='tankathon'?'on':'')+'">Tankathon’s</a><a href="#/draft/mock/mine" class="'+(sub==='mine'?'on':'')+'">Make your own</a></div>';
  if(!BOARD27.length) return seg+'<div class="note">The big board has not loaded.</div>';
  if(sub==='tankathon'){ const rows=MOCK27.map(m=>{ const b=b27Of(m.n)||{n:m.n, pos:m.pos, school:m.school, rk:0}; return '<div class="mk-row'+(m.ab===favAb()?' hl':'')+(isBYU27(b)?' byu':'')+'"><div class="mk-pk">'+m.pk+'</div><div class="mk-tm">'+chip(m.ab)+(m.from?'<div class="mini dim">via '+esc(team(m.from).disp)+'</div>':'')+'</div><div class="mk-pl"><b>'+esc(m.n)+'</b>'+(isBYU27(b)?' <span class="pill gold">BYU</span>':'')+'<div class="mini dim">'+esc(b27Meta(b)||m.pos)+(b.school?' · '+b27School(b):'')+'</div></div><div class="mk-src mini">'+(b.rk?'<span>Board <b>'+b.rk+'</b></span>':'')+'</div></div>'; });
    return seg+'<div class="mk-list">'+rows.slice(0,30).join('')+'<div class="mk-round">Round 2</div>'+rows.slice(30).join('')+'</div><p class="mini">Tankathon’s mock (www.tankathon.com/mock_draft) as of '+esc(BOARD27_ASOF)+': today’s standings order with a lottery result of theirs and team needs, before the new 3-2-1 lottery is drawn. Second-round picks go in record order.</p>'; }
  const order=mockOrder(); const mine=sub==='mine'?mockMine():null; const filled=mockFill(order, mine); const taken=new Set(); const rows=filled.map(r=>{ const h=mockRowHTML(r, sub, taken); if(r.b) taken.add(r.b.key); return h; });
  const byu=filled.find(r=>isBYU27(r.b)); const fav=filled.filter(r=>r.owner===favAb());
  const top='<div class="grid g3 mk-tiles">'+tile('Your team', fav.length?fav.map(r=>'No. '+r.slot).join(', '):'no first', fav.length?fav.map(r=>r.b?esc(r.b.n):'').join(', '):'its pick is owed elsewhere in most sims')+tile('BYU’s best', byu?'No. '+byu.slot:'—', byu&&byu.b?esc(byu.b.n)+' to '+esc(team(byu.owner).disp):'')+tile('Board', BOARD27.length+' players', 'updated '+esc(BOARD27_ASOF))+'</div>';
  return seg+top+(sub==='mine'?'<div class="mk-tools"><span class="mini">Change any pick: the players below it slide to the best one left. Saved on this device.</span><button class="btn sm" id="mk-reset" type="button">Start over</button></div>':'')+'<div class="mk-list">'+rows.join('')+'</div>'
    +'<p class="mini">'+(sub==='jamo'?'Jamo’s mock: teams are slotted by projected final record, and the 16 lottery teams by where the new 3-2-1 odds expect each one to pick. Each pick goes to the team that holds it after trades and protections and takes the best player left on the board. No guessing at team needs, and no dice, so it stays put between visits and moves only when new results come in. ':'')+'“Reach” and “value” mark a player taken six or more spots from his board rank. Board: Tankathon’s big board averaged with a four-board consensus top 30 (Oct 18).</p>'; }
document.addEventListener('change', e=>{ const s=e.target.closest&&e.target.closest('.mk-sel'); if(!s) return; const o=mockMine(); o[s.dataset.slot]=s.value; mockSave(o); const y=window.scrollY; renderDraft('mock', 'mine'); window.scrollTo(0, y); });
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('#mk-reset'); if(!b) return; mockSave({}); renderDraft('mock', 'mine'); });
/* the full big board for the Prospects tab */
function board27Rows(){ const notes={}; (PROSPECTS.list||[]).forEach(p=>{ notes[String(p.name).toLowerCase().replace(/[^a-z]/g,'')]=p.note; });
  return BOARD27.map(b=>{ const note=notes[b.key]||notes[b.key.replace(/(jr|iii|ii)$/,'')]; return '<tr'+(isBYU27(b)?' class="hl"':'')+'><td class="rk num">'+b.rk+'</td><td><b>'+esc(b.n)+'</b>'+(isBYU27(b)?' <span class="pill gold">BYU</span>':'')+(note?'<div class="mini dim">'+esc(note)+'</div>':'')+'</td><td>'+esc(b.pos)+'</td><td class="nw">'+esc(b.ht)+(b.wt?' <span class="dim">'+esc(b.wt)+'</span>':'')+'</td><td class="nw">'+b27School(b)+'</td><td class="nw">'+esc(CLS27[b.cls]||b.cls)+(b.age?' <span class="dim">'+esc(b.age)+'</span>':'')+'</td><td class="r">'+(b.cons||'<span class="dim">—</span>')+'</td><td class="r">'+(b.tank||'<span class="dim">—</span>')+'</td><td class="nw">'+(b.mock?b.mock+' '+chip(b.mockT,{short:true}):'<span class="dim">—</span>')+'</td></tr>'; }).join(''); }
{ const st=document.createElement('style'); st.id='mk-css'; st.textContent=
  '.mk-seg{margin:0 0 14px}.mk-tiles{margin-bottom:14px}'
  +'.mk-list{display:flex;flex-direction:column;gap:6px}'
  +'.mk-row{display:grid;grid-template-columns:44px minmax(150px,.9fr) minmax(0,1.6fr) auto;align-items:center;gap:12px;padding:10px 14px;border-radius:14px;background:var(--surface);border:1px solid var(--line);transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease}'
  +'.mk-row:hover{transform:translateY(-1px);box-shadow:0 10px 22px -16px rgba(0,0,0,.5);border-color:color-mix(in srgb,var(--accent) 35%,var(--line))}'
  +'.mk-row.hl{border-color:color-mix(in srgb,var(--accent) 55%,var(--line));box-shadow:inset 3px 0 0 var(--accent)}'
  +'.mk-row.byu{background:linear-gradient(90deg,color-mix(in srgb,#0047BA 12%,var(--surface)),var(--surface) 60%)}'
  +'.mk-pk{display:grid;place-items:center;width:38px;height:38px;border-radius:11px;font-family:var(--disp);font-size:18px;font-weight:700;background:var(--surface-3);font-variant-numeric:tabular-nums}'
  +'.mk-row:nth-child(-n+4) .mk-pk{background:linear-gradient(135deg,var(--gold,#E8A317),color-mix(in srgb,var(--gold,#E8A317) 55%,#fff));color:#1b1405;box-shadow:0 0 14px -3px color-mix(in srgb,var(--gold,#E8A317) 70%,transparent)}'
  +'.mk-tm{min-width:0}.mk-pl{min-width:0}.mk-pl b{font-size:15px}'
  +'.mk-src{display:flex;gap:10px;white-space:nowrap;color:var(--ink-3)}.mk-src b{color:var(--ink)}'
  +'.mk-sel{display:block;margin-top:6px;max-width:100%;padding:6px 8px;border-radius:9px;border:1px solid var(--line);background:var(--surface-2);color:var(--ink);font:inherit;font-size:13px}'
  +'.mk-tools{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:0 0 10px}'
  +'.mk-round{margin:14px 0 4px;font-family:var(--disp);font-size:13px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-3)}'
  +'@media (max-width:640px){.mk-row{grid-template-columns:38px minmax(0,1fr);gap:8px 10px;padding:10px}.mk-pk{width:34px;height:34px;font-size:16px}.mk-pl,.mk-src{grid-column:2}}';
  document.head.appendChild(st); }
/* ---------- Trade Machine (2026-11-03, Jamo: "Build a player trade engine inside of the nba hub. Trades have to meet nba
   requirements and what not"). #/trade: two or three teams swap players and the page checks the deal against the 2026-27
   rules as it is built (2023 CBA figures for 2026-27; sources: CBA Guide, Over the Apron, Fanspo's rulebook, NBA key dates):
   - salary matching, judged for each team on its payroll after the trade:
       takes back no more than it sends ......................... always fine
       ends no more than $100K over the cap ...................... fine (cap room)
       ends over the first apron ................................. may take back only 100% of what it sends
       otherwise ................................................. 200% + $250K of outgoing up to $8.846M, outgoing + $9.096M
                                                                    up to $35.384M, 125% + $250K above that; taking back more
                                                                    than it sends hard-caps the team at the first apron
     incoming players on minimum deals (two years or less) come in on the minimum exception and do not need matching
   - combining two or more salaries: never above the second apron after the trade (and it hard-caps a team there), and not
     with a player acquired by trade in the last two months
   - who can be traded yet (contracts.json transactions since July 1): free agents signed this summer after Dec 15 or three
     months after signing, whichever is later; two-way signings and waiver claims after 30 days; six months after a veteran
     extension; no team reacquires a player it traded away this season; no trades after the Feb 11, 2027 deadline
   - rosters: 15 standard contracts and 3 two-way at most (over that, the team must waive someone; under 14 it has two weeks)
   - draft picks (added 2026-11-04, see the picks block below): through the 2033 draft, the Stepien rule, frozen picks, and
     no trading a team's own first seven drafts out while over the second apron
   Payrolls are every listed salary
   (Basketball-Reference, then ESPN, then the minimum for a player with none listed); dead money and cap holds are not in
   them. "Trade value" is this page's own read: what a player's production is worth on the open market against what he is
   paid, year by year over his contract with an age curve, plus a premium for stars. The state lives in the address
   (#/trade/UTAH-BKN/<athlete id>.<to team>,...) so a trade can be shared, and the last one is kept on this device. ---------- */
const TR = {room:100000, band:9096000, buf:250000, deadline:'2027-02-11', dec15:'2026-12-15', maxStd:15, minStd:14, maxTwo:3};
/* 2026-27 minimum salaries by years of service (0 to 10+): the 2025-26 scale grown with the cap */
const MIN27 = [1357763, 2185116, 2449421, 2537530, 2625633, 2845887, 3066147, 3286399, 3506656, 3524111, 3876529];
const minFor = exp => MIN27[Math.max(0, Math.min(10, exp||0))];
const trAllow = out => out<=TR.band-TR.buf ? 2*out+TR.buf : out<=4*(TR.band-TR.buf) ? out+TR.band : 1.25*out+TR.buf;
const trNeedOut = x => x<=2*(TR.band-TR.buf)+TR.buf ? Math.max(0,(x-TR.buf)/2) : x<=4*(TR.band-TR.buf)+TR.band ? x-TR.band : (x-TR.buf)/1.25;
const trDay = (d, n) => { const t=new Date(d+'T12:00:00Z'); t.setUTCDate(t.getUTCDate()+n); return t.toISOString().slice(0,10); };
const trMonth = (d, n) => { const t=new Date(d+'T12:00:00Z'); t.setUTCMonth(t.getUTCMonth()+n); return t.toISOString().slice(0,10); };
const trD = d => fmtDate(d, false);

/* ---------- one player, as the trade sees him ---------- */
const TRP = {};
function trP(id){ if(TRP[id]) return TRP[id]; const p=PLAYER[id]; if(!p) return null; const c=salOf(id), tx=CT_TX[id]||{};
  /* two-way: ESPN says so, or he signed one this summer, or he has no standard contract anywhere and no standard signing
     this season (a two-way deal carried over from last season; Basketball-Reference lists every standard contract) */
  const std = !!(CT[id]&&CT[id][0][0]>0), espnPay = !!(SAL[id]&&SAL[id][0]>0&&SAL[id][1]!=='tw');
  const two = (c&&c.f==='tw') || (!std && (tx.k==='two' || (!espnPay &&!['fa','e10','claim','conv','ext'].includes(tx.k))));
  const est = !two && !(c&&c.s>0); const s = two ? 0 : est ? minFor(p.exp) : c.s;
  const yrs = c&&c.yrs ? c.yrs.slice() : c&&c.s>0 ? Array.from({length:Math.max(1,c.left||1)},()=>c.s) : [s];
  const left = Math.max(1, yrs.filter(v=>v>0).length);
  /* waiting periods after a signing, unless he has been traded since */
  let lock=null; const tradedSince = (tx.x||[]).some(t=>tx.s&&t[0]>tx.s);
  if(tx.s && !tradedSince && (!tx.t||tx.t===p.team)){ let until=null, why='';
    if((tx.k==='fa'||tx.k==='e10') && (p.exp||0)===0 && draftPick(p.n)){ until=trDay(tx.s,30); why='signed his first contract as a '+(DRAFT.year||SEASON-1)+' draft pick on '+trD(tx.s); }   /* draft picks wait 30 days, not until Dec 15 */
    else if(tx.k==='fa'||tx.k==='e10'){ until=[TR.dec15, trMonth(tx.s,3)].sort()[1]; why='signed as a free agent on '+trD(tx.s); }
    else if(tx.k==='two'){ until=trDay(tx.s,30); why='signed a two-way deal on '+trD(tx.s); }
    else if(tx.k==='claim'){ until=trDay(tx.s,30); why='claimed off waivers on '+trD(tx.s); }
    else if(tx.k==='ext' && (p.exp||0)>=5){ until=trMonth(tx.s,6); why='signed an extension on '+trD(tx.s); }
    if(until && todayStr<until) lock={until, why}; }
  const arr=(tx.x||[]).filter(t=>t[2]===p.team).map(t=>t[0]).sort().pop();
  const noAgg = arr && todayStr<trMonth(arr,2) ? {until:trMonth(arr,2), since:arr} : null;
  const gone=(tx.x||[]).map(t=>t[1]);   /* teams that traded him away this season */
  const minDeal = !two && s<=minFor(p.exp)*1.02 && left<=2;
  return TRP[id]={id, p, ab:p.team, s, est, two, yrs, opt:(c&&c.opt)||'', left, lock, noAgg, gone, minDeal}; }
/* contract in a few words: "thru 2028-29", with any option year */
function trTerm(x){ if(x.two) return 'two-way'; const last=SEASON+x.left-1; const o=x.opt.slice(0,x.left); const k=o.lastIndexOf('p')>=0?o.lastIndexOf('p'):o.lastIndexOf('t'); const lbl=y=>(y-1)+'-'+String(y).slice(2);
  return 'thru '+lbl(last)+(k>=0?' · '+(o[k]==='p'?'player':'team')+' option '+lbl(SEASON+k):''); }

/* ---------- trade value: what a player's production goes for on the open market, against what he is paid ----------
   Market worth by rank: the league's Nth-best producer (Game Score per game, this season blended with last and pulled toward
   a bench player's when the sample is small) is worth the Nth-highest salary in the league. That keeps stars worth star
   money, where a straight-line fit of pay on production says every max player is overpaid. */
let TR_MKT=null;
function trG(id){ const c=PS_CUR[id], pv=PS_PREV[id]; const g=o=>o&&o.gp?gmscOf(o):null; const gc=g(c), gp=g(pv);
  if(gc==null&&gp==null) return null; if(gp==null) return {g:gc, n:c.gp}; if(gc==null) return {g:gp*0.95, n:pv.gp}; const w=c.gp/(c.gp+15); return {g:w*gc+(1-w)*gp, n:c.gp+pv.gp}; }
function trMarket(){ if(TR_MKT) return TR_MKT; const prod=[], pay=[];
  Object.keys(PLAYER).forEach(id=>{ const x=trP(id); if(!x||x.two) return; if(!x.est) pay.push(x.s); const g=trG(id); if(g&&g.n>=5) prod.push([id,(g.n*g.g+15*4)/(g.n+15)]); });
  prod.sort((p,q)=>q[1]-p[1]); pay.sort((p,q)=>q-p); const worth={}; prod.forEach(([id],r)=>{ worth[id]=pay[Math.min(pay.length-1, Math.round(r*pay.length/prod.length))]||0; });
  return TR_MKT={worth, n:prod.length}; }
/* production by age against a player's peak (27-28): young players grow into their deals, veterans fade */
const TR_AGE = {19:.55, 20:.62, 21:.70, 22:.78, 23:.85, 24:.91, 25:.95, 26:.98, 27:1, 28:1, 29:.98, 30:.95, 31:.91, 32:.86, 33:.80, 34:.73};
const trAge = age => age<19 ? .5 : age>34 ? .65 : TR_AGE[age];
const TRV={};
function trValue(id){ if(TRV[id]!=null) return TRV[id]; const x=trP(id); if(!x) return 0; const p=x.p; const lo=minFor(p.exp);
  let worth=trMarket().worth[id]; const g=trG(id), n=g?g.n:0;
  /* a rookie is mostly his draft slot until he has played: a No. 1 pick starts near $30M a year of value, a No. 30 near $4M */
  const d=(p.exp||0)===0 && draftPick(p.n); const prior = d && (d.r||1)===1 ? Math.max(lo, 30e6-0.9e6*((d.ov||d.pick||30)-1)) : null;
  if(worth==null) worth = prior!=null ? prior : x.s*0.9;
  else if(prior!=null){ const k=n/(n+40); worth = k*worth+(1-k)*prior; }
  worth=Math.max(lo, worth); if(x.two) worth=Math.min(worth, 3e6);
  let v=0, age=p.age||27;
  for(let y=0;y<x.left;y++){ const w=worth*trAge(age+y)/trAge(age); const sal=x.two?0:(x.yrs[y]||x.s); let sur=w-sal; const o=x.opt[y]; if(o==='t') sur=Math.max(0,sur); else if(o==='p'||o==='e') sur=Math.min(0,sur); v+=Math.pow(0.9,y)*sur; }
  v += 0.4*Math.max(0, worth-12e6);   /* stars are scarce: teams pay above the contract math for one */
  return TRV[id]=v; }
function trGrade(net){ const m=net/1e6; return m>=20?['A','gr-a']:m>=10?['B+','gr-b']:m>=3?['B','gr-b']:m>-3?['C','gr-c']:m>-10?['D','gr-d']:['F','gr-f']; }
const trSays = net => net>=-2e6 ? 'Likely says yes' : net>=-8e6 ? 'Would have to think about it' : 'Likely says no';

/* ---------- draft picks (2026-11-04, Jamo: "Add draft picks to the trade machine") ----------
   picks.json is RealGM's future-picks-by-team page saved by hand (the site blocks scripts; build.sh embeds it as d-picks):
   per team and draft, the pick count ("sure + conditional") and one line per pick the team holds, in RealGM's words.
   Each line becomes one tradable pick. A line describing where a team's own pick goes ("... to OKC") is not a pick it holds.
   Value: the pick's likely slot (this season's projected order, pulled toward the middle for later drafts) priced like a
   rookie at that slot on his rookie-scale deal, less a quarter for the guesswork and 10% a year until he arrives;
   protections only count the slots where the pick conveys. */
const PICKS = loadJSON('d-picks') || {};
const RG = {SAN:'SA', UTH:'UTAH', GOS:'GS', PHL:'PHI', BRK:'BKN', NOP:'NO', NYK:'NY', WAS:'WSH'};
const rgAb = c => RG[c] || (T[c] ? c : null);
const trRd = rd => rd===1 ? '1st' : '2nd';
let TR_SLOT=null;
function trSlotMean(ab, y){ if(!TR_SLOT){ TR_SLOT={}; TEAMS.map(t=>t.ab).sort((a,b)=>stats(a).projW-stats(b).projW||T[a].rating-T[b].rating).forEach((a,i)=>TR_SLOT[a]=i+1); }
  const w=[1,.55,.35,.25,.18,.12,.08][Math.max(0,Math.min(6,y-2027))]; return 15.5+((TR_SLOT[ab]||15.5)-15.5)*w; }
const TR_SV=[];
function trSlotV(s){ if(TR_SV[s]!=null) return TR_SV[s]; const w0=Math.max(minFor(0), 30e6-0.9e6*(s-1)), sal=13.5e6*Math.pow(0.948,s-1); let v=0;
  for(let y=0;y<4;y++){ let sur=w0*trAge(20+y)/trAge(20)-sal*(1+0.05*y); if(y>=2) sur=Math.max(0,sur); v+=Math.pow(0.9,y)*sur; }   /* years 3-4 are team options */
  return TR_SV[s]=0.75*(v+0.4*Math.max(0,w0-12e6)); }
const trSlot2 = s => Math.max(0.4e6, 2.4e6-0.07e6*(s-1));
function trKV(ab, y, rd, lo, hi){ const k=Math.max(0,Math.min(6,y-2027)), sd=[3.5,6,7.5,8.5,8.5,8.5,8.5][k], m=trSlotMean(ab,y); let s=0, z=0;
  for(let i=1;i<=30;i++){ const p=Math.exp(-((i-m)**2)/(2*sd*sd)); z+=p; if(i>=lo&&i<=hi) s+=p*(rd===1?trSlotV(i):trSlot2(i)); } return s/z*Math.pow(0.9,y-2026); }
/* team codes in a RealGM line -> "the Knicks'"-style names for the page */
const trKTxt = s => s.replace(/\b([A-Z]{3})\b/g, (m,c)=>{ const a=rgAb(c); return a ? team(a).disp : m; }).replace(/\*/g,'');
function trProt(lo, hi, rd){ const o=rd===2?30:0; if(lo<=1&&hi>=30) return ''; if(hi>=30) return rd===2?'protected '+(o+1)+'–'+(o+lo-1):'top-'+(lo-1)+' protected'; return 'only if it lands '+(lo===hi?'No. '+(o+lo):(o+lo)+'–'+(o+hi)); }
function trKParse(ab, y, rd, txt){
  if(/^(\*|---|To |Forfeited)/.test(txt)) return null;
  const frozen=/^Frozen/.test(txt);
  const held=txt.split(';')[0].split(' then ')[0].split(' if ')[0];
  if([...held.matchAll(/ to ([A-Z]{3})\b/g)].some(m=>rgAb(m[1])!==ab)) return null;   /* describes where someone else's pick goes */
  const toks=[], seen={}; const add=(a,lo,hi)=>{ if(!a||seen[a]) return; seen[a]=1; if(rd===2){ if(lo>30) lo-=30; if(hi>30) hi-=30; } toks.push({ab:a, lo:lo||1, hi:hi||30}); };
  const om=held.match(/^(\d+)(?:-(\d+))? Own/); if(om) add(ab, +om[1], +(om[2]||om[1])); else if(/\bOwn\b/.test(held)||frozen) add(ab,1,30);
  for(const m of held.matchAll(/\b([A-Z]{3})\b(?: (\d+)-(\d+))?/g)){ const a=rgAb(m[1]); if(a) add(a, m[2]?+m[2]:1, m[3]?+m[3]:30); }
  if(!toks.length) return null;
  toks.forEach(t=>{ t.m=trSlotMean(t.ab,y); }); const by=toks.slice().sort((p,q)=>p.m-q.m);
  let pick=[by[0]], n=1;
  if(/^(Two most|Most and least|Most \/ two most|Two most \/ more)/i.test(held)){ n=2; pick=/^Most and least/i.test(held)?[by[0],by[by.length-1]]:by.slice(0,2); }
  else if(/^Two least/i.test(held)){ n=2; pick=by.slice(-2); }
  else if(/^(Least|Less)\b/.test(held)) pick=[by[by.length-1]];
  else if(/^Second most/.test(held)) pick=[by[Math.min(1,by.length-1)]];
  else if(/^Third most/.test(held)) pick=[by[Math.min(2,by.length-1)]];
  else if(/^(Most|More)\b|^If \(i\)|\bor\b/.test(held)) pick=[by[0]];
  else pick=[toks[0]];
  const val=pick.reduce((s,t)=>s+trKV(t.ab,y,rd,t.lo,t.hi),0);
  const t0=toks[0], simple=toks.length===1 && /^(\d+(-\d+)? )?(Own|[A-Z]{3})( \d+-\d+)?\*?$/.test(held.trim());
  const ifTxt=(txt.split(' if ')[1]||'').split(';')[0];
  let lbl, cond=false;
  if(frozen) lbl='Own pick, frozen '+(txt.match(/\(([^)]*)\)/)||['',''])[1]+' as a second-apron penalty';
  else if(simple){ lbl=(t0.ab===ab?'Own pick':team(t0.ab).disp+' pick'); const pr=trProt(t0.lo,t0.hi,rd); if(pr){ lbl+=', '+pr; cond=true; } if(ifTxt){ lbl+=', if '+trKTxt(ifTxt); cond=true; } }
  else if(/^Own or (swap for )?[A-Z]{3}( \d+-\d+)?( \[.*\])?$/.test(held.trim())){ const o=toks[1]; const nm=o?team(o.ab).disp:''; lbl='Own pick, with a swap right'+(o?' for the '+nm+(/s$/.test(nm)?'’':'’s'):''); }
  else { lbl=trKTxt(txt); cond=true; }
  const sure = !/\bif\b/i.test(txt) && !(simple&&trProt(t0.lo,t0.hi,rd));
  return {pick:true, ab, yr:y, rd, txt, lbl, cond, frozen, n:rd===1?n:0, sure, val, orig:toks.map(t=>t.ab)}; }
let TRK=null, TRK_BY={};
function trKAll(){ if(TRK) return TRK; TRK={}; TRK_BY={}; const D=PICKS.t||{};
  Object.keys(D).forEach(a=>{ const ab=norm(a); if(!T[ab]) return; TRK_BY[ab]=[];
    Object.keys(D[a]).sort().forEach(y=>{ const c=D[a][y]; [[1,c[1]],[2,c[3]]].forEach(([rd,list])=>(list||[]).forEach((txt,i)=>{ const k=trKParse(ab,+y,rd,txt); if(!k) return; k.id='k'+ab+'-'+y+'-'+rd+'-'+i; TRK[k.id]=k; TRK_BY[ab].push(k); })); }); });
  return TRK; }
const trK = id => trKAll()[id] || null;
/* sure first-round picks a team holds in a draft, per RealGM's count ("1 + 2" = one sure, two conditional) */
const trFirsts = (ab, y) => { const c=((PICKS.t||{})[ab]||{})[y]; return c ? parseInt(c[0],10)||0 : 1; };
const trOwner = id => PLAYER[id] ? PLAYER[id].team : (trK(id)||{}).ab;
const TR_YEARS = [2027,2028,2029,2030,2031,2032,2033];

/* ---------- state ---------- */
let TRS = {teams:[], moves:{}};
function trSave(){ const ok=TRS.teams.filter(Boolean); const mv=Object.entries(TRS.moves).map(([id,to])=>id+'.'+to).join(','); const h='#/trade/'+ok.join('-')+(mv?'/'+mv:'');
  try{ history.replaceState(null,'',h); }catch(e){} try{ localStorage.setItem('nba-trade', JSON.stringify(TRS)); }catch(e){} }
function trLoad(a, b){ let s=null;
  if(a){ s={teams:String(a).split('-').map(norm).filter(ab=>T[ab]).slice(0,3), moves:{}}; String(b||'').split(',').forEach(m=>{ const [id,to]=m.split('.'); if((PLAYER[id]||trK(id))&&T[norm(to)]) s.moves[id]=norm(to); }); }
  if(!s){ try{ const o=JSON.parse(localStorage.getItem('nba-trade')||'null'); if(o&&Array.isArray(o.teams)) s={teams:o.teams.filter(ab=>T[ab]).slice(0,3), moves:o.moves||{}}; }catch(e){} }
  if(!s||!s.teams.length) s={teams:[favAb()], moves:{}};
  /* drop moves that no longer fit (a player changed teams, a team was removed) */
  Object.keys(s.moves).forEach(id=>{ const own=trOwner(id); if(!own||!s.teams.includes(own)||!s.teams.includes(s.moves[id])||s.moves[id]===own) delete s.moves[id]; });
  TRS=s; }

/* ---------- the rules ---------- */
function trTeamPay(ab){ let pay=0, std=0, two=0; (ROST[ab]||[]).forEach(p=>{ const x=trP(p.id); if(!x) return; if(x.two){ two++; return; } std++; pay+=x.s; }); return {pay, std, two}; }
function trCheck(){ const teams=TRS.teams.filter(Boolean); const out={teams:{}, issues:[], warns:[], moving:0};
  teams.forEach(ab=>{ const b=trTeamPay(ab); out.teams[ab]={ab, before:b, out:[], in:[], kOut:[], kIn:[], issues:[], warns:[], notes:[]}; });
  Object.entries(TRS.moves).forEach(([id,to])=>{ const k=trK(id); if(k){ if(out.teams[k.ab]&&out.teams[to]){ out.teams[k.ab].kOut.push(k); out.teams[to].kIn.push(k); out.moving++; } return; } const x=trP(id); if(!x||!out.teams[x.ab]||!out.teams[to]) return; out.teams[x.ab].out.push(x); out.teams[to].in.push(x); out.moving++; });
  if(teams.length<2||!out.moving) return out;
  if(todayStr>TR.deadline) out.issues.push('The trade deadline passed on '+trD(TR.deadline)+'. Trades open again after the Finals.');
  teams.forEach(ab=>{ const t=out.teams[ab]; const c=CAPL; const nm=team(ab).disp;
    if(!t.out.length&&!t.in.length&&!t.kOut.length&&!t.kIn.length){ t.issues.push(nm+' are not part of the deal yet: send them a player or a pick, or take one of theirs.'); out.issues.push(...t.issues); return; }
    const outStd=t.out.filter(x=>!x.two), inStd=t.in.filter(x=>!x.two);
    t.outSal=outStd.reduce((s,x)=>s+x.s,0); t.inSal=inStd.reduce((s,x)=>s+x.s,0);
    t.minIn=inStd.filter(x=>x.minDeal); t.inMatch=t.inSal-t.minIn.reduce((s,x)=>s+x.s,0);
    t.after=t.before.pay-t.outSal+t.inSal; t.std=t.before.std-outStd.length+inStd.length; t.two=t.before.two-(t.out.length-outStd.length)+(t.in.length-inStd.length);
    const agg=outStd.filter(x=>x.s>0).length>=2 && t.inMatch>Math.max(0,...outStd.map(x=>x.s));
    t.agg=agg;
    /* salary */
    if(t.inMatch<=t.outSal){ t.rule='Takes back no more salary than it sends out'; t.allow=null; t.ok=true; }
    else if(c&&t.after<=c.cap+TR.room){ t.rule='Has the cap room to absorb it'; t.allow=c.cap+TR.room-(t.before.pay-t.outSal)+t.minIn.reduce((s,x)=>s+x.s,0); t.ok=true; }
    else if(c&&t.after>c.ap1){ t.rule='Over the first apron after the trade: dollar for dollar'; t.allow=t.outSal; t.ok=false; t.need=t.inMatch-t.outSal; }
    else { t.allow=trAllow(t.outSal); t.rule=t.outSal<=TR.band-TR.buf?'Can take back 200% of outgoing salary + $250K':t.outSal<=4*(TR.band-TR.buf)?'Can take back outgoing salary + $9.1M':'Can take back 125% of outgoing salary + $250K'; t.ok=t.inMatch<=t.allow; if(!t.ok) t.need=trNeedOut(t.inMatch)-t.outSal; else t.notes.push('Taking back more salary than it sends hard-caps '+nm+' at the first apron ('+moneyM(c.ap1)+') for the rest of the season.'); }
    if(!t.ok) t.issues.push(nm+' take in '+moneyM(t.inMatch,2)+' but can take back only '+moneyM(t.allow,2)+'. '+(t.after>c.ap1?'They would be over the first apron, where incoming salary can’t exceed outgoing.':'They need to send out about '+moneyM(t.need,1)+' more.'));
    if(t.minIn.length && t.inSal>t.outSal) t.notes.push(andList(t.minIn.map(x=>x.p.n))+' come'+(t.minIn.length===1?'s':'')+' in on the minimum exception, outside the matching math.');
    if(agg){ if(c&&t.after>c.ap2){ t.ok=false; t.issues.push(nm+' would be over the second apron, so they can’t combine salaries to take back a bigger contract.'); } else t.notes.push('Combining salaries hard-caps '+nm+' at the second apron ('+moneyM(c.ap2)+') for the rest of the season.');
      outStd.filter(x=>x.noAgg).forEach(x=>{ t.ok=false; t.issues.push(x.p.n+' was traded to '+nm+' on '+trD(x.noAgg.since)+' and can’t be combined with other salaries until '+trD(x.noAgg.until)+'.'); }); }
    /* who can move */
    t.out.forEach(x=>{ if(x.lock){ t.issues.push(x.p.n+' '+x.lock.why+' and can’t be traded until '+trD(x.lock.until)+'.'); } });
    t.in.forEach(x=>{ if(x.gone.includes(ab)) t.issues.push(nm+' traded '+x.p.n+' away this season and can’t reacquire him until next season.'); });
    /* picks: frozen picks stay put; over the second apron a team's own first seven drafts out can't move; the Stepien rule */
    t.kOut.forEach(k=>{ if(k.frozen) t.issues.push(nm+'’ '+k.yr+' first-round pick is frozen as a second-apron penalty and can’t be traded.');
      else if(k.rd===1&&k.yr===TR_YEARS[TR_YEARS.length-1]&&k.orig[0]===ab&&c&&Math.max(t.before.pay,t.after)>c.ap2) t.issues.push('Over the second apron, '+nm+' can’t trade their own first-round pick seven drafts out ('+k.yr+').'); });
    const k1=[...t.kOut,...t.kIn].filter(k=>k.rd===1);
    if(k1.length){ const fa={}; TR_YEARS.forEach(y=>{ fa[y]=trFirsts(ab,y)-t.kOut.filter(k=>k.rd===1&&k.yr===y&&k.sure).reduce((s,k)=>s+k.n,0)+t.kIn.filter(k=>k.rd===1&&k.yr===y&&k.sure).reduce((s,k)=>s+k.n,0); });
      const hit=TR_YEARS.slice(0,-1).find(y=>fa[y]<1&&fa[y+1]<1&&k1.some(k=>k.yr===y||k.yr===y+1));
      if(hit) t.issues.push(nm+' would have no sure first-round pick in '+hit+' or '+(hit+1)+'. The Stepien rule bars a team from going without a first in back-to-back future drafts.'); }
    /* rosters */
    if(t.std>TR.maxStd) t.warns.push(nm+' would have '+t.std+' players on standard deals: they must waive '+(t.std-TR.maxStd)+' to finish the trade.');
    else if(t.std<TR.minStd) t.warns.push(nm+' would have '+t.std+' players on standard deals and two weeks to get back to 14.');
    if(t.two>TR.maxTwo) t.warns.push(nm+' would have '+t.two+' two-way players, one more than the limit of 3.');
    t.tierB=tierKey(t.before.pay); t.tierA=tierKey(t.after); t.taxB=taxBill(t.before.pay,false); t.taxA=taxBill(t.after,false);
    t.vIn=t.in.reduce((s,x)=>s+trValue(x.id),0)+t.kIn.reduce((s,k)=>s+k.val,0); t.vOut=t.out.reduce((s,x)=>s+trValue(x.id),0)+t.kOut.reduce((s,k)=>s+k.val,0); t.net=t.vIn-t.vOut;
    out.issues.push(...t.issues); out.warns.push(...t.warns); });
  return out; }

/* ---------- the page ---------- */
const trMoney = v => !v ? '$0' : moneyM(v, Math.abs(v)<10e6?2:1);
const trSigned = v => (v<0?'−':'')+moneyM(Math.abs(v));
function trRow(x, sel, teams){ const p=x.p; const tags=[]; if(x.two) tags.push('<span class="pill">two-way</span>'); if(x.est) tags.push('<span class="pill" title="No salary listed yet; shown at the minimum for his experience">est.</span>'); if(x.lock) tags.push('<span class="pill loss" title="'+esc(x.lock.why)+'">until '+esc(trD(x.lock.until))+'</span>'); if(x.noAgg) tags.push('<span class="pill" title="Acquired by trade '+esc(trD(x.noAgg.since))+'; can’t be combined with other salaries until '+esc(trD(x.noAgg.until))+'">new</span>');
  const dest = sel && teams.length>2 ? '<select class="trd-dest" data-id="'+x.id+'" aria-label="Where '+esc(p.n)+' goes">'+teams.filter(ab=>ab!==x.ab).map(ab=>'<option value="'+ab+'"'+(TRS.moves[x.id]===ab?' selected':'')+'>to '+esc(team(ab).disp)+'</option>').join('')+'</select>' : '';
  const btn = sel ? '<button class="trd-btn rm" type="button" data-trm="'+x.id+'" aria-label="Take '+esc(p.n)+' out of the trade">&times;</button>' : '<button class="trd-btn add" type="button" data-tadd="'+x.id+'"'+(x.lock?' title="'+esc(p.n+' '+x.lock.why+'; he can be traded from '+trD(x.lock.until))+'"':'')+' aria-label="Add '+esc(p.n)+' to the trade">+</button>';
  return '<div class="trd-p'+(sel?' sel':'')+(x.lock?' locked':'')+'"><div class="trd-who"><b>'+playerLink(x.ab,p.n)+'</b> '+tags.join(' ')+'<div class="mini dim">'+esc([p.pos, p.age?p.age+' yrs':'', trTerm(x)].filter(Boolean).join(' · '))+'</div>'+dest+'</div><div class="trd-sal">'+(x.two?'<span class="dim">$0</span>':trMoney(x.s))+'</div>'+btn+'</div>'; }
/* a pick row: in a team's list (sel=false), in its Sends (sel=true), or coming back (in=true) */
function trKRow(k, sel, teams, inc){ const lbl=inc ? k.lbl.replace(/^Own pick/, team(k.ab).disp+' pick') : k.lbl;
  const tags=k.frozen?'<span class="pill loss">frozen</span>':k.cond?'<span class="pill">conditional</span>':'';
  const dest = sel && teams.length>2 ? '<select class="trd-dest" data-id="'+k.id+'" aria-label="Where the pick goes">'+teams.filter(ab=>ab!==k.ab).map(ab=>'<option value="'+ab+'"'+(TRS.moves[k.id]===ab?' selected':'')+'>to '+esc(team(ab).disp)+'</option>').join('')+'</select>' : '';
  const btn = inc ? '<span></span>' : sel ? '<button class="trd-btn rm" type="button" data-trm="'+k.id+'" aria-label="Take the pick out of the trade">&times;</button>' : k.frozen ? '<button class="trd-btn add" type="button" disabled aria-label="Frozen pick, can’t be traded">+</button>' : '<button class="trd-btn add" type="button" data-tadd="'+k.id+'" aria-label="Add the '+k.yr+' '+trRd(k.rd)+' pick to the trade">+</button>';
  return '<div class="trd-p trd-k'+(sel?' sel':'')+(inc?' in':'')+(k.frozen?' locked':'')+'"><div class="trd-who"><b>'+k.yr+' '+trRd(k.rd)+(inc?' · from '+esc(team(k.ab).disp):'')+'</b> '+tags+'<div class="mini dim trd-kl" title="'+esc(trKTxt(k.txt))+'" data-lbl="'+esc(lbl)+'">'+esc(lbl)+'</div>'+dest+'</div><div class="trd-sal dim">pick</div>'+btn+'</div>'; }
function trCard(ab, R, teams){ const t=R.teams[ab]; const tm=team(ab); const b=t.before; const c=CAPL;
  const roster=(ROST[ab]||[]).map(p=>trP(p.id)).filter(Boolean).filter(x=>!TRS.moves[x.id]).sort((p,q)=>q.s-p.s||p.p.n.localeCompare(q.p.n));
  trKAll(); const kl=(TRK_BY[ab]||[]).filter(k=>!TRS.moves[k.id]);
  const sends=t.out, gets=t.in; const live=sends.length||gets.length||t.kOut.length||t.kIn.length;
  let h='<div class="card trd-card" style="--tc:'+uiColor(tm)+'"><div class="hd"><h3>'+chip(ab)+'</h3>'+tierPill(t.tierA||tierKey(b.pay))+'</div><div class="bd">';
  h+='<div class="trd-sum"><div><span class="lbl">Payroll</span><b>'+trMoney(b.pay)+(live&&t.after!=null?' <span class="dim">→</span> '+trMoney(t.after):'')+'</b></div><div><span class="lbl">Roster</span><b>'+b.std+(live&&t.std!=null&&t.std!==b.std?' → '+t.std:'')+'</b><span class="dim"> + '+(live&&t.two!=null?t.two:b.two)+' two-way</span></div></div>';
  h+='<div class="trd-sec">Sends</div>'+(sends.length||t.kOut.length?sends.map(x=>trRow(x,true,teams)).join('')+t.kOut.map(k=>trKRow(k,true,teams)).join(''):'<div class="mini dim trd-empty">Nothing yet. Tap + on a player or a pick below.</div>');
  h+='<div class="trd-sec">Gets</div>'+(gets.length?gets.map(x=>'<div class="trd-p in"><div class="trd-who"><b>'+esc(x.p.n)+'</b><div class="mini dim">'+esc([x.p.pos, x.p.age?x.p.age+' yrs':'', 'from '+team(x.ab).disp, trTerm(x)].filter(Boolean).join(' · '))+'</div></div><div class="trd-sal">'+(x.two?'<span class="dim">$0</span>':trMoney(x.s))+'</div><span></span></div>').join('')+t.kIn.map(k=>trKRow(k,false,teams,true)).join(''):t.kIn.length?t.kIn.map(k=>trKRow(k,false,teams,true)).join(''):'<div class="mini dim trd-empty">Nothing coming back yet.</div>');
  if(live&&R.moving){ const ok=t.ok!==false&&!t.issues.length;
    h+='<div class="trd-checks">';
    h+='<div class="trd-ck '+(t.ok===false?'bad':'ok')+'"><i></i><div><b>Salary</b> out '+trMoney(t.outSal||0)+' · in '+trMoney(t.inSal||0)+(t.allow!=null&&t.inMatch>t.outSal?' · can take in '+trMoney(t.allow):'')+'<div class="mini dim">'+esc(t.rule||'')+'</div></div></div>';
    if(t.after!=null&&c){ const tb=t.taxA-t.taxB; h+='<div class="trd-ck '+(t.tierA==='ap2'?'warn':'ok')+'"><i></i><div><b>Cap</b> '+esc(TIERS[t.tierB].short)+(t.tierA!==t.tierB?' → '+esc(TIERS[t.tierA].short):'')+(tb?' · tax bill '+(tb>0?'+':'−')+moneyM(Math.abs(tb))+'':'')+'<div class="mini dim">'+vsLine(t.after,c.tax)+' vs. the tax line · '+vsLine(t.after,c.ap1)+' vs. the first apron</div></div></div>'; }
    t.issues.filter(s=>!/^.* take in /.test(s)).forEach(s=>{ h+='<div class="trd-ck bad"><i></i><div>'+esc(s)+'</div></div>'; });
    t.warns.forEach(s=>{ h+='<div class="trd-ck warn"><i></i><div>'+esc(s)+'</div></div>'; });
    t.notes.forEach(s=>{ h+='<div class="trd-ck nt"><i></i><div>'+esc(s)+'</div></div>'; });
    if(t.need>0){ const pool=roster.filter(x=>!x.two&&!x.lock&&x.s>=t.need).sort((p,q)=>p.s-q.s).slice(0,3); if(pool.length) h+='<div class="trd-fix"><span class="mini">To make it work, add:</span> '+pool.map(x=>'<button class="trd-chip" type="button" data-tadd="'+x.id+'">'+esc(x.p.n)+' · '+trMoney(x.s)+'</button>').join(' ')+'</div>'; }
    if(t.vIn!=null){ const [g,cls]=trGrade(t.net); h+='<div class="trd-val"><span class="trd-grade '+cls+'">'+g+'</span><div><b>'+(t.net>=0?'+':'−')+moneyM(Math.abs(t.net))+' in trade value</b><div class="mini dim">'+esc(trSays(t.net))+' · gets '+trSigned(t.vIn)+', gives '+trSigned(t.vOut)+'</div></div></div>'; }
    h+='</div>'; }
  h+='<details class="trd-roster"'+(sends.length?'':' open')+'><summary>'+esc(tm.disp)+' roster <span class="dim">'+roster.length+' left to add</span></summary>'+roster.map(x=>trRow(x,false,teams)).join('')+'</details>';
  h+='<details class="trd-roster trd-kd"><summary>'+esc(tm.disp)+' draft picks <span class="dim">'+kl.length+' through '+TR_YEARS[TR_YEARS.length-1]+'</span></summary>'+(kl.length?kl.map(k=>trKRow(k,false,teams)).join(''):'<div class="mini dim trd-empty">No picks left to trade.</div>')+'<div class="mini dim trd-kn">Pick ownership as of '+esc(trD(PICKS.asof||todayStr))+' (RealGM). Swaps and conditions are summarized; tap a line for RealGM’s full terms.</div></details>';
  return h+'</div></div>'; }
function renderTrade(a, b){ setNav('trade'); trLoad(a, b); trDraw(); trSave(); }
function trDraw(){ const teams=TRS.teams.filter(Boolean); const R=trCheck(); const c=CAPL;
  const opts=sel=>'<option value="">Pick a team</option>'+TEAMS.slice().sort((p,q)=>p.disp.localeCompare(q.disp)).map(t=>'<option value="'+t.ab+'"'+(t.ab===sel?' selected':'')+'>'+esc(t.disp)+'</option>').join('');
  let html='<div class="page-head"><div><div class="eyebrow">Trade Machine</div><h1>Build a trade</h1><div class="sub">Two or three teams, players and draft picks. Every move is checked against the '+SEASON_LABEL+' rules as you go: salary matching, the cap and the aprons, roster limits, who can’t be traded yet and which picks can move.</div></div></div>';
  html+='<div class="trd-bar">'+[0,1,2].filter(i=>i<2||TRS.teams.length>2).map(i=>'<label class="trd-pick"><span class="lbl">Team '+(i+1)+'</span><select data-slot="'+i+'" aria-label="Team '+(i+1)+'">'+opts(TRS.teams[i])+'</select></label>').join('')
    +(TRS.teams.length>2?'<button class="btn sm" type="button" data-tact="drop3">Remove team 3</button>':'<button class="btn sm" type="button" data-tact="add3">+ Third team</button>')+'<button class="btn sm ghost" type="button" data-tact="reset">Start over</button></div>';
  /* verdict */
  let v;
  if(teams.length<2) v=['idle','Pick a trade partner','Choose a second team above, then tap + on players to move them.'];
  else if(!R.moving) v=['idle','Add players or picks','Tap + on a player or a draft pick to send it to the other team'+(teams.length>2?' (you pick where in a three-team deal)':'')+'. The rules check runs as you build.'];
  else if(R.issues.length) v=['bad','Doesn’t work yet', R.issues.length+' problem'+(R.issues.length>1?'s':'')+' below'];
  else v=['ok','This trade works', 'Legal under the '+SEASON_LABEL+' rules'+(R.warns.length?', with '+R.warns.length+' roster move'+(R.warns.length>1?'s':'')+' to make':'')+'.'];
  html+='<div class="trd-verdict v-'+v[0]+'"><span class="trd-vi"></span><div><b>'+esc(v[1])+'</b><div>'+esc(v[2])+'</div>'+(R.issues.length?'<ul>'+R.issues.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>':'')+'</div></div>';
  html+='<div class="trd-grid g'+Math.max(2,teams.length)+'">'+TRS.teams.map(ab=>ab?trCard(ab,R,teams):'').join('')+(teams.length<2?'<div class="card trd-card trd-ghost"><div class="bd"><div class="note">Pick a second team above.</div></div></div>':'')+'</div>';
  html+='<div class="card trd-rules"><div class="hd"><h3>The rules it checks</h3><span class="mini">'+SEASON_LABEL+' figures</span></div><div class="bd"><ul class="lot-rules">'
    +'<li><b>Salary matching.</b> A team that ends over the cap can take back 200% of what it sends + $250K (up to '+moneyM(TR.band-TR.buf,2)+' going out), what it sends + $9.1M (up to '+moneyM(4*(TR.band-TR.buf),1)+'), or 125% + $250K above that. Under the cap after the deal, it can absorb salary up to its room + $100K.</li>'
    +'<li><b>The aprons.</b> Over the first apron ('+moneyM(c.ap1)+') after a trade, a team can’t take back more salary than it sends. Over the second ('+moneyM(c.ap2)+'), it also can’t combine two or more salaries. Taking back more than you send hard-caps you at the first apron; combining salaries hard-caps you at the second.</li>'
    +'<li><b>Minimum deals.</b> Players on minimum contracts of two years or less can come in on the minimum exception without matching.</li>'
    +'<li><b>Waiting periods.</b> Free agents signed this summer: Dec 15 or three months after signing, whichever is later. Two-way signings and waiver claims: 30 days. Veteran extensions: six months. A player acquired by trade can’t be combined with other salaries for two months, and a team can’t reacquire a player it traded away this season. Deadline: '+trD(TR.deadline)+'.</li>'
    +'<li><b>Rosters.</b> 15 standard contracts and 3 two-way at most. Over that, the team waives someone; under 14 it has two weeks to fill the spot.</li>'
    +'<li><b>Draft picks.</b> Picks carry no salary. Teams can trade picks up to seven drafts out (through '+TR_YEARS[TR_YEARS.length-1]+'). The Stepien rule bars a team from being left without a first-round pick in back-to-back future drafts (protected and conditional picks don’t count as sure). Picks frozen as a second-apron penalty can’t move, and a team over the second apron can’t trade its own first seven drafts out. A pick’s value is its likely slot priced like a rookie on his rookie-scale deal; for later drafts the slot is pulled toward the middle. Pick ownership is RealGM’s list as of '+esc(trD(PICKS.asof||todayStr))+'.</li>'
    +'<li class="dim">Not checked: cash, dead money and cap holds (payrolls here are every listed salary, so they can run a little under the official number), traded player exceptions, no-trade clauses, and re-signed players with a big raise (they wait until Jan 15). Trade value is this page’s own read of production against pay over each contract, not any team’s.</li></ul></div></div>';
  view.innerHTML=html; }
/* clicks and picks (delegated; the page redraws in place and keeps the scroll) */
function trRedraw(){ const y=window.scrollY; const open=[...document.querySelectorAll('.trd-roster')].map(d=>d.open); trDraw(); trSave(); document.querySelectorAll('.trd-roster').forEach((d,i)=>{ if(open[i]!=null) d.open=open[i]; }); window.scrollTo(0,y); }
document.addEventListener('click', e=>{ if(!(location.hash||'').startsWith('#/trade')) return;
  const kl=e.target.closest&&e.target.closest('.trd-kl'); if(kl){ const o=kl.classList.toggle('open'); kl.textContent=o?kl.title:kl.dataset.lbl; return; }
  const t=e.target.closest&&e.target.closest('[data-tadd],[data-trm],[data-tact]'); if(!t) return;
  if(t.dataset.tadd){ const id=t.dataset.tadd, own=trOwner(id); if(!own) return; const others=TRS.teams.filter(ab=>ab&&ab!==own); if(!others.length) return; TRS.moves[id]=others[0]; trRedraw(); return; }
  if(t.dataset.trm){ delete TRS.moves[t.dataset.trm]; trRedraw(); return; }
  const a=t.dataset.tact; if(a==='add3'){ TRS.teams=TRS.teams.slice(0,2); while(TRS.teams.length<2) TRS.teams.push(''); TRS.teams.push(''); }
  else if(a==='drop3'){ const gone=TRS.teams[2]; TRS.teams=TRS.teams.slice(0,2); Object.keys(TRS.moves).forEach(id=>{ if(TRS.moves[id]===gone||trOwner(id)===gone) delete TRS.moves[id]; }); Object.keys(TRS.moves).forEach(id=>{ const o=TRS.teams.find(ab=>ab&&ab!==trOwner(id)); if(o) TRS.moves[id]=o; }); }
  else if(a==='reset'){ TRS={teams:[TRS.teams[0]||favAb()], moves:{}}; }
  else return; trRedraw(); });
document.addEventListener('change', e=>{ if(!(location.hash||'').startsWith('#/trade')) return; const s=e.target;
  if(s.matches&&s.matches('.trd-pick select')){ const i=+s.dataset.slot, ab=s.value, old=TRS.teams[i]; if(ab&&TRS.teams.includes(ab)&&old!==ab){ s.value=old||''; toast(team(ab).disp+' are already in the trade'); return; }
    TRS.teams[i]=ab; Object.keys(TRS.moves).forEach(id=>{ const own=trOwner(id); if(!own||own===old||TRS.moves[id]===old) delete TRS.moves[id]; }); trRedraw(); return; }
  if(s.matches&&s.matches('.trd-dest')){ TRS.moves[s.dataset.id]=s.value; trRedraw(); } });
{ const st=document.createElement('style'); st.id='trd-css'; st.textContent=
  '.trd-bar{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px;margin:0 0 14px}'
  +'.trd-pick{display:flex;flex-direction:column;gap:4px;min-width:190px;flex:1 1 190px;max-width:280px}.trd-pick .lbl{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3)}'
  +'.trd-pick select{padding:9px 10px;border-radius:11px;border:1px solid var(--line);background:var(--surface-2);color:var(--ink);font:inherit;font-size:14px}'
  +'.trd-verdict{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;margin:0 0 14px;border-radius:16px;border:1px solid var(--line);background:var(--surface)}'
  +'.trd-verdict b{font-size:17px}.trd-verdict ul{margin:8px 0 0;padding-left:18px;display:grid;gap:4px;font-size:13.5px}'
  +'.trd-vi{flex:none;width:28px;height:28px;border-radius:50%;margin-top:1px;background:var(--surface-3)}'
  +'.trd-verdict.v-ok{border-color:color-mix(in srgb,var(--good) 55%,var(--line));background:color-mix(in srgb,var(--good) 9%,var(--surface))}.v-ok .trd-vi{background:var(--good);box-shadow:0 0 18px -4px var(--good)}'
  +'.trd-verdict.v-bad{border-color:color-mix(in srgb,var(--bad) 55%,var(--line));background:color-mix(in srgb,var(--bad) 8%,var(--surface))}.v-bad .trd-vi{background:var(--bad);box-shadow:0 0 18px -4px var(--bad)}'
  +'.trd-grid{display:grid;gap:14px;align-items:start}.trd-grid.g2{grid-template-columns:repeat(2,minmax(0,1fr))}.trd-grid.g3{grid-template-columns:repeat(3,minmax(0,1fr))}'
  +'.trd-card{border-top:3px solid var(--tc,var(--accent))}.trd-card .hd{display:flex;align-items:center;justify-content:space-between;gap:8px}'
  +'.trd-sum{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:6px}.trd-sum .lbl{display:block;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3)}.trd-sum b{font-size:15px}'
  +'.trd-sec{margin:12px 0 4px;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-3)}'
  +'.trd-empty{padding:6px 0}'
  +'.trd-p{display:grid;grid-template-columns:minmax(0,1fr) auto 30px;align-items:center;gap:10px;padding:7px 6px;border-radius:10px}.trd-p+.trd-p{border-top:1px solid var(--line-2,var(--line))}'
  +'.trd-p.sel{background:color-mix(in srgb,var(--tc,var(--accent)) 12%,transparent)}.trd-p.in{background:color-mix(in srgb,var(--good) 8%,transparent)}'
  +'.trd-p.locked .trd-who b{opacity:.7}.trd-who{min-width:0}.trd-who .pill{font-size:10.5px;padding:1px 6px;margin-left:2px}'
  +'.trd-sal{font-family:var(--num,inherit);font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}'
  +'.trd-btn{width:28px;height:28px;border-radius:9px;border:1px solid var(--line);background:var(--surface-2);color:var(--ink);font:700 17px/1 inherit;cursor:pointer;transition:background .15s ease,transform .15s ease}'
  +'.trd-btn.add:hover{background:color-mix(in srgb,var(--accent) 22%,var(--surface-2));transform:scale(1.06)}.trd-btn.rm:hover{background:color-mix(in srgb,var(--bad) 22%,var(--surface-2))}'
  +'.trd-p.locked .trd-btn.add{opacity:.55}'
  +'.trd-dest{margin-top:5px;padding:4px 6px;border-radius:8px;border:1px solid var(--line);background:var(--surface-2);color:var(--ink);font:inherit;font-size:12.5px}'
  +'.trd-checks{display:grid;gap:7px;margin:14px 0 4px;padding-top:12px;border-top:1px solid var(--line)}'
  +'.trd-ck{display:grid;grid-template-columns:14px minmax(0,1fr);gap:9px;font-size:13.5px;line-height:1.35}.trd-ck i{width:10px;height:10px;border-radius:50%;margin-top:4px;background:var(--ink-3)}'
  +'.trd-ck.ok i{background:var(--good)}.trd-ck.bad i{background:var(--bad)}.trd-ck.warn i{background:#F59E0B}.trd-ck.nt i{background:var(--accent);opacity:.6}'
  +'.trd-fix{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.trd-chip{padding:5px 10px;border-radius:999px;border:1px solid color-mix(in srgb,var(--accent) 45%,var(--line));background:color-mix(in srgb,var(--accent) 10%,var(--surface-2));color:var(--ink);font:600 12.5px/1.2 inherit;cursor:pointer}'
  +'.trd-val{display:flex;align-items:center;gap:12px;margin-top:6px;padding:10px 12px;border-radius:12px;background:var(--surface-2)}'
  +'.trd-grade{display:grid;place-items:center;flex:none;width:40px;height:40px;border-radius:12px;font-family:var(--disp);font-size:19px;font-weight:800;color:#fff;background:var(--ink-3)}'
  +'.trd-grade.gr-a{background:var(--good)}.trd-grade.gr-b{background:color-mix(in srgb,var(--good) 70%,var(--accent))}.trd-grade.gr-c{background:#8A94A0}.trd-grade.gr-d{background:#D97706}.trd-grade.gr-f{background:var(--bad)}'
  +'.trd-roster{margin-top:12px}.trd-roster>summary{cursor:pointer;padding:8px 0;font-weight:700;list-style:none}.trd-roster>summary::-webkit-details-marker{display:none}.trd-roster>summary::before{content:"\\25B8  ";color:var(--ink-3)}.trd-roster[open]>summary::before{content:"\\25BE  "}'
  +'.trd-rules{margin-top:16px}'
  +'.trd-k .trd-who b{font-family:var(--num,inherit)}.trd-kl{cursor:pointer;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.trd-kl.open{display:block;-webkit-line-clamp:unset}'
  +'.trd-k .trd-btn[disabled]{opacity:.3;cursor:not-allowed}.trd-kn{margin-top:8px;line-height:1.35}'
  +'@media (max-width:980px){.trd-grid.g3{grid-template-columns:1fr}}@media (max-width:720px){.trd-grid.g2{grid-template-columns:1fr}.trd-pick{max-width:none}}';
  document.head.appendChild(st); }
/* ---------- NBA Cup page (#/cup, 2026-10-18). The 2026 Cup: six groups of five (cup_groups.json), group nights
   Oct. 30 to Nov. 27; the six group winners and one wild card per conference (best record among the rest) make an
   eight-team bracket. Quarterfinals Dec. 4-5 at the higher seed; semifinals Dec. 8-9 (reports differ on the site);
   championship Dec. 11 at Hinkle Fieldhouse, Indianapolis, the first final outside Las Vegas (ESPN, Fox Sports,
   NBA.com). Group tiebreakers (NBA Cup rules): head-to-head, point differential in group games, points scored in
   group games, last season's record, then a drawing. Odds: this page's power ratings, 4,000 runs of what is left. ---------- */
const CUP_SIMS = 4000;
const CUP_GROUPS = Object.keys(CUP.groups||{});
const cupConf = g => /^East/.test(g)?'East':'West';
function cupRecords(extra){ const rec={}; CUP_GROUPS.forEach(g=>CUP.groups[g].map(norm).forEach(ab=>rec[ab]={ab, g, w:0, l:0, pf:0, pa:0, h2h:{}, left:0}));
  const add=(x,as,hs)=>{ const a=rec[x.away], h=rec[x.home]; if(!a||!h) return; a.pf+=as; a.pa+=hs; h.pf+=hs; h.pa+=as; if(hs>as){ h.w++; a.l++; h.h2h[x.away]=(h.h2h[x.away]||0)+1; } else { a.w++; h.l++; a.h2h[x.home]=(a.h2h[x.home]||0)+1; } };
  G.forEach(x=>{ if(x.kind!=='cup') return; if(x.played) add(x,x.as,x.hs); else if(rec[x.away]&&rec[x.home]){ rec[x.away].left++; rec[x.home].left++; } });
  (extra||[]).forEach(e=>add(e.g,e.as,e.hs)); return rec; }
/* order a list by record, then the Cup tiebreakers; prev = last season's win pct */
function cupOrder(list, rec){ const pd=ab=>rec[ab].pf-rec[ab].pa; const prevPct=ab=>{ const t=team(ab); return t.prevW!=null?t.prevW/((t.prevW+t.prevL)||1):0; };
  const byW=list.slice().sort((a,b)=>rec[b].w-rec[a].w||rec[a].l-rec[b].l); const out=[]; let i=0;
  while(i<byW.length){ let j=i+1; while(j<byW.length&&rec[byW[j]].w===rec[byW[i]].w&&rec[byW[j]].l===rec[byW[i]].l) j++; const tied=byW.slice(i,j);
    const h2h=ab=>tied.reduce((s,o)=>s+(o!==ab?(rec[ab].h2h[o]||0):0),0);
    tied.sort((a,b)=>h2h(b)-h2h(a)||pd(b)-pd(a)||rec[b].pf-rec[a].pf||prevPct(b)-prevPct(a)||(rec[a].tie??0)-(rec[b].tie??0)); out.push(...tied); i=j; }
  return out; }
function cupStand(rec){ const groups={}; CUP_GROUPS.forEach(g=>groups[g]=cupOrder(CUP.groups[g].map(norm).filter(ab=>rec[ab]), rec));
  const seeds={}; ['East','West'].forEach(c=>{ const gs=CUP_GROUPS.filter(g=>cupConf(g)===c); const winners=cupOrder(gs.map(g=>groups[g][0]).filter(Boolean), rec); const rest=cupOrder(gs.flatMap(g=>groups[g].slice(1)), rec); seeds[c]=winners.concat(rest.slice(0,1)); });
  return {groups, seeds}; }
let CUP_SIM=null;
function cupSim(){ if(CUP_SIM) return CUP_SIM; const left=G.filter(x=>x.kind==='cup'&&!x.played&&T[x.away]&&T[x.home]); const acc={}; Object.keys(cupRecords()).forEach(ab=>acc[ab]={grp:0, adv:0, wc:0, sf:0, fin:0, cup:0});
  const rr={}; const sig=ab=>3*Math.sqrt(PRIOR_W/(PRIOR_W+ratedGames(ab).length));
  const play=(hi,lo,home)=>{ const d=rr[hi]-rr[lo]+(home===hi?HCA:home===lo?-HCA:0); return Math.random()<cdf(d/SD)?hi:lo; };
  for(let it=0;it<CUP_SIMS;it++){ TEAMS.forEach(t=>rr[t.ab]=t.rating+sig(t.ab)*randn());
    const extra=left.map(x=>{ const m=rr[x.home]-rr[x.away]+(x.neutral?0:HCA)+SD*randn(); const r=Math.max(1,Math.round(Math.abs(m))); const base=110; return {g:x, hs:m>0?base+r:base, as:m>0?base:base+r}; });
    const rec=cupRecords(extra); Object.values(rec).forEach(r=>r.tie=Math.random()); const st=cupStand(rec);
    CUP_GROUPS.forEach(g=>{ const w=st.groups[g][0]; if(w) acc[w].grp++; });
    const fin=[]; ['East','West'].forEach(c=>{ const s=st.seeds[c]; if(s.length<4) return; s.forEach((ab,k)=>{ acc[ab].adv++; if(k===3) acc[ab].wc++; });
      const q1=play(s[0],s[3],s[0]), q2=play(s[1],s[2],s[1]); acc[q1].sf++; acc[q2].sf++; const sw=play(q1,q2,null); acc[sw].fin++; fin.push(sw); });
    if(fin.length===2) acc[play(fin[0],fin[1],null)].cup++; }
  Object.values(acc).forEach(a=>{ for(const k in a) a[k]/=CUP_SIMS; }); return CUP_SIM=acc; }
function cupGroupCard(g, rec, order, odds, fav){ return '<div class="card cupcard'+(order.includes(fav)?' mine':'')+'"><div class="hd"><h3>'+esc(g)+'</h3><span class="mini">'+(order.some(ab=>rec[ab].left)?order.reduce((s,ab)=>s+rec[ab].left,0)/2+' games left':'final')+'</span></div><div class="bd" style="padding:0"><table class="tbl cuptbl"><thead><tr><th>Team</th><th class="r">W-L</th><th class="r">+/-</th><th class="r pct">Win group</th><th class="r pct">Advance</th></tr></thead><tbody>'
  +order.map((ab,k)=>{ const r=rec[ab], o=odds[ab]||{}; return '<tr class="click'+(ab===fav?' hl':'')+'" data-href="#/team/'+enc(ab)+'"><td>'+chip(ab)+(k===0&&!order.some(x=>rec[x].left)?' <span class="pill gold">won</span>':'')+'</td><td class="r num">'+r.w+'-'+r.l+'</td><td class="r num">'+sgnInt(r.pf-r.pa)+'</td><td class="r pct">'+heat(o.grp||0)+'</td><td class="r pct">'+heat(o.adv||0)+'</td></tr>'; }).join('')+'</tbody></table></div></div>'; }
const sgnInt = n => n>0?'+'+n:String(n);
function renderCup(){ setNav('cup'); if(!CUP_GROUPS.length){ view.innerHTML='<div class="note">The NBA Cup groups have not been loaded.</div>'; return; }
  const rec=cupRecords(), st=cupStand(rec), odds=cupSim(), fav=favAb(); const favG=CUP_GROUPS.find(g=>CUP.groups[g].map(norm).includes(fav));
  const started=G.some(x=>x.kind==='cup'&&x.played); const ko=G.filter(x=>x.kind==='cupko'||x.kind==='cupf').sort(byTip); const first=G.filter(x=>x.kind==='cup').sort(byTip)[0];
  /* the Jazz's 2026 Cup court (Jamo's request), shown from the NBA's own image server, with a darkening layer for readability */
  let html='<div class="page-head"><div><div class="eyebrow">NBA Cup</div><h1>'+esc(CUP.name||(SEASON-1)+' NBA Cup')+'</h1><div class="sub">Six groups of five. Every group game also counts in the regular-season standings. The six group winners and one wild card from each conference make an eight-team bracket; the championship is Dec. 11 at Hinkle Fieldhouse in Indianapolis, the first Cup final outside Las Vegas. Odds are this page’s own, from '+CUP_SIMS.toLocaleString()+' runs of the games that are left.</div></div></div>';
  if(favG){ const o=odds[fav]||{}; const mine=G.filter(x=>x.kind==='cup'&&(x.home===fav||x.away===fav)).sort(byTip);
    html+='<div class="card cupfav" style="--c1:'+sbCardColor(team(fav))+'"><div class="bd"><div class="ow-eb">'+esc(team(fav).disp)+' · '+esc(favG)+'</div><div class="cupfav-row"><div class="cupfav-n"><b>'+pct(o.grp||0)+'</b><span>win the group</span></div><div class="cupfav-n"><b>'+pct(o.adv||0)+'</b><span>reach the quarterfinals</span></div><div class="cupfav-n"><b>'+pct1(o.cup||0)+'</b><span>win the Cup</span></div></div>'
      +'<div class="cupfav-g">'+mine.map(x=>{ const opp=x.home===fav?x.away:x.home; const res=x.played?(((x.home===fav?x.hs:x.as)>(x.home===fav?x.as:x.hs))?'<b class="pos">W</b> ':'<b class="neg">L</b> ')+(x.home===fav?x.hs+'-'+x.as:x.as+'-'+x.hs):esc(fmtDate(x.date).replace(/^\w+, /,''))+' · '+esc(kick(x)); return '<a href="#/game/'+enc(x.id)+'">'+(x.home===fav?'vs ':'at ')+esc(team(opp).disp)+' <span class="dim">'+res+'</span></a>'; }).join('')+'</div></div></div>'; }
  html+='<div class="sec"><h2>Groups</h2><span class="muted">'+(started?'current records':'group play starts '+esc(first?fmtDate(first.date):'Oct. 30'))+' · ties: head-to-head, then point differential, then points scored</span></div>';
  ['East','West'].forEach(c=>{ html+='<div class="cupgrid3">'+CUP_GROUPS.filter(g=>cupConf(g)===c).map(g=>cupGroupCard(g, rec, started?st.groups[g]:st.groups[g].slice().sort((a,b)=>(odds[b].grp||0)-(odds[a].grp||0)), odds, fav)).join('')+'</div>'; });
  html+='<div class="sec"><h2>Wild card</h2><span class="muted">the best record among the teams that don’t win their group, one per conference</span></div><div class="grid g2">'+['East','West'].map(c=>{ const gs=CUP_GROUPS.filter(g=>cupConf(g)===c); const rest=cupOrder(gs.flatMap(g=>st.groups[g].slice(1)), rec).slice(0,5);
    return '<div class="card"><div class="hd"><h3>'+c+'</h3><span class="mini">'+(started?'if it ended today':'favorites')+'</span></div><div class="bd" style="padding:0"><table class="tbl cuptbl"><tbody>'+(started?rest:rest.slice().sort((a,b)=>(odds[b].wc||0)-(odds[a].wc||0))).map((ab,k)=>'<tr class="click'+(ab===fav?' hl':'')+'" data-href="#/team/'+enc(ab)+'"><td>'+chip(ab)+(started&&k===0?' <span class="pill acc">in</span>':'')+'</td><td class="r num">'+rec[ab].w+'-'+rec[ab].l+'</td><td class="r num">'+sgnInt(rec[ab].pf-rec[ab].pa)+'</td><td class="r pct">'+heat(odds[ab].wc||0)+' <span class="dim">wild card</span></td></tr>').join('')+'</tbody></table></div></div>'; }).join('')+'</div>';
  const fav4=c=>{ if(started) return st.seeds[c]; return CUP_GROUPS.filter(g=>cupConf(g)===c).map(g=>CUP.groups[g].map(norm).sort((a,b)=>(odds[b].grp||0)-(odds[a].grp||0))[0]).sort((a,b)=>(odds[b].adv||0)-(odds[a].adv||0)).concat(TEAMS.filter(t=>t.conf===c).map(t=>t.ab).sort((a,b)=>(odds[b].wc||0)-(odds[a].wc||0)).slice(0,1)); };
  const qf=ko.filter(x=>/Quarter/i.test(x.note||'')), sf=ko.filter(x=>/Semi/i.test(x.note||'')), fn=ko.find(x=>x.kind==='cupf');
  const slot=(ab,s)=>'<div class="cupb-t'+(ab===fav?' mine':'')+'"><span class="sd">'+s+'</span>'+(ab?chip(ab)+'<span class="dim">'+pct1((odds[ab]||{}).cup||0)+'</span>':'<span class="dim">TBD</span>')+'</div>';
  html+='<div class="sec"><h2>Bracket</h2><span class="muted">'+(started?'if group play ended today':'most likely field before group play')+' · win-the-Cup odds next to each team</span></div><div class="cupb">'
    +['East','West'].map(c=>{ const s=fav4(c); return '<div class="cupb-c"><div class="cupb-h">'+c+'</div><div class="cupb-r"><div class="cupb-m"><div class="mini dim">Quarterfinal'+(qf[0]?' · '+esc(fmtDate(qf[0].date))+'+':'')+'</div>'+slot(s[0],1)+slot(s[3],4)+'</div><div class="cupb-m"><div class="mini dim">Quarterfinal</div>'+slot(s[1],2)+slot(s[2],3)+'</div></div><div class="mini dim" style="margin-top:6px">Semifinal'+(sf[0]?' · '+esc(fmtDate(sf[0].date)):' · Dec. 8-9')+'</div></div>'; }).join('')
    +'<div class="cupb-f"><div class="cupb-h">Championship</div><div class="cupb-fin">'+esc(fn?fmtDate(fn.date):'Dec. 11')+'<br><span class="dim">'+esc(fn&&fn.venue?fn.venue+(fn.city?', '+fn.city:''):'Hinkle Fieldhouse, Indianapolis')+(fn&&fn.tv?' · '+esc(tvShort(fn.tv)):'')+'</span></div><div class="mini dim" style="margin-top:6px">The final doesn’t count in the standings; the two finalists play 83 games.</div></div></div>';
  const nights={}; G.filter(x=>x.kind==='cup').forEach(x=>(nights[x.date]=nights[x.date]||[]).push(x)); const ds=Object.keys(nights).sort(); const nextD=ds.find(d=>d>=todayStr)||ds[ds.length-1];
  html+='<div class="sec"><h2>Cup nights</h2><span class="muted">'+ds.map(d=>'<a href="#/cup/'+d+'" class="'+(d===nextD?'on':'')+'">'+esc(fmtDate(d,false))+'</a>').join(' · ')+'</span></div>';
  const show=(location.hash.split('/')[2]||nextD); const list=(nights[show]||[]).sort(byTip);
  html+='<div class="daygrp"><h3>'+esc(fmtDateLong(show))+' <span class="cnt">'+list.length+' Cup game'+(list.length===1?'':'s')+'</span></h3><div class="gmlist">'+list.map(gameRowAny).join('')+'</div></div><div class="mini" style="margin-top:8px"><a href="#/schedule/cup">Every Cup game &rsaquo;</a> · <a href="#/standings/cup">Group tables in Standings &rsaquo;</a></div><div class="mini dim" style="margin-top:14px">Background: the Utah Jazz’s 2026 NBA Cup court (image: Utah Jazz / NBA).</div>';
  view.innerHTML=html; cupBg(false); /* the Cup court wallpaper was removed 2026-10-27 (clean team-color look) */ }
/* the court sits on the page itself: #view animates with a transform, which would trap a fixed layer inside it */
function cupBg(on){ let el=document.getElementById('cupbg'); if(on&&!el){ el=document.createElement('div'); el.id='cupbg'; el.className='cup-bg'; el.setAttribute('aria-hidden','true'); document.body.prepend(el); } else if(!on&&el) el.remove(); }
window.addEventListener('hashchange', ()=>{ if(!/^#\/cup/.test(location.hash)) cupBg(false); });
/* ---------- Week in review (#/review or #/review/<Monday>, 2026-10-18): an automatic Monday-to-Sunday recap for your
   team (the Jazz by default). Everything comes from the hub's own data: results, box scores (kept 7 days) or the
   per-game leaders, the power ratings re-fit through each Sunday, the season simulation and the 3-2-1 lottery. The
   front door shows the newest one in "Latest from Jamo". ---------- */
const monOf = d => { let x=d; while(dowOf(x)!==1) x=addDays(x,-1); return x; };
const revRange = m => esc(fmtDate(m,false))+' to '+esc(fmtDate(addDays(m,6),false));
function revGames(ab, mon){ const end=addDays(mon,6); return REG.filter(g=>(g.home===ab||g.away===ab)&&g.date>=mon&&g.date<=end).sort(byTip); }
function revWeeks(ab){ const set=new Set(REG.filter(g=>(g.home===ab||g.away===ab)&&g.played).map(g=>monOf(g.date))); return [...set].sort(); }
function revDefault(ab){ const ws=revWeeks(ab); const thisMon=monOf(todayStr); const done=ws.filter(m=>m<thisMon); return done.length?done[done.length-1]:(ws.length?ws[ws.length-1]:null); }
function revRanks(date){ const r=fitRatings(date); const arr=TEAMS.map(t=>({ab:t.ab, r:r[t.ab]!=null?r[t.ab]:t.prior})).sort((a,b)=>b.r-a.r); const out={}; arr.forEach((x,i)=>out[x.ab]={rank:i+1, r:x.r}); return out; }
function revBoxLines(g, ab){ const b=boxFor(g); if(!b) return null; const side=boxSide(b,ab); return side?(b.players[side]||[]):null; }
function revTop(g, ab){ const pl=revBoxLines(g,ab); if(pl&&pl.length){ const best=pl.slice().sort((x,y)=>bnum(bstat(y,'PTS'))-bnum(bstat(x,'PTS')))[0]; return playerLink(ab,best.n)+' <span class="dim">'+esc(statLineOf(best).replace(/, [\d-]+ FG$/,''))+'</span>'; }
  const L=leadersFor(g,ab); const p=L.find(x=>x.cat==='points'); return p?playerLink(ab,p.n)+' <span class="dim">'+esc(p.v)+' pts</span>':''; }
function revPlayers(gs, ab){ const tot={}; let boxN=0; gs.forEach(g=>{ const pl=revBoxLines(g,ab); if(pl){ boxN++; pl.forEach(p=>{ const o=tot[p.n]||(tot[p.n]={n:p.n, g:0, pts:0, reb:0, ast:0}); o.g++; o.pts+=bnum(bstat(p,'PTS')); o.reb+=bnum(bstat(p,'REB')); o.ast+=bnum(bstat(p,'AST')); }); } });
  return {boxN, list:Object.values(tot).filter(o=>o.g).sort((a,b)=>(b.pts+1.2*b.reb+1.5*b.ast)/b.g-(a.pts+1.2*a.reb+1.5*a.ast)/a.g)}; }
function renderReview(mon){ setNav('review'); const ab=favAb(), t=team(ab); const weeks=revWeeks(ab); if(mon) mon=monOf(mon); else mon=revDefault(ab);
  let html='<div class="page-head"><div><div class="eyebrow">Week in review</div><h1>'+esc(t.disp)+' week in review</h1><div class="sub">Monday to Sunday, written automatically from the box scores, the power ratings and the season simulation. Change the team in Settings.</div></div></div>';
  if(!mon){ const first=REG.filter(g=>g.home===ab||g.away===ab).sort(byTip)[0]; view.innerHTML=html+'<div class="note">No '+esc(t.disp)+' regular-season games yet.'+(first?' They open '+esc(fmtDate(first.date))+'; the first review covers the week of '+revRange(monOf(first.date))+'.':'')+'</div>'; return; }
  const gs=revGames(ab,mon), pl=gs.filter(g=>g.played); const w=pl.filter(g=>(g.home===ab?g.hs>g.as:g.as>g.hs)).length, l=pl.length-w; const end=addDays(mon,6); const inProgress=end>=todayStr;
  html+='<div class="seg rev-weeks">'+weeks.slice(-8).map(m=>'<a href="#/review/'+m+'" class="'+(m===mon?'on':'')+'">'+esc(fmtDate(m,false))+'</a>').join('')+'</div>';
  const st=standingsNow(); const seed=st.seedOf[ab]; const r0=revRanks(addDays(mon,-1)), r1=revRanks(inProgress?todayStr:end); const d=r1[ab].r-r0[ab].r; const mv=r0[ab].rank-r1[ab].rank;
  const o=simOf(ab); const own=(o.own||{}); const ownTop=Object.entries(own).sort((a,b)=>b[1]-a[1]).filter(x=>x[0]!==ab&&x[1]>=0.05);
  html+='<section class="rev-hero" style="--c1:'+sbCardColor(t)+'"><div class="ow-eb">'+revRange(mon)+(inProgress?' · so far':'')+'</div><div class="rev-big">'+w+'-'+l+'<small> this week</small></div><div class="rev-sub">'+esc(recStr(ab))+' on the season'+(seed?' · '+esc(ordinal(seed))+' in the '+esc(t.conf):'')+' · power rank <b>#'+r1[ab].rank+'</b>'+(mv?' <span class="'+(mv>0?'pos':'neg')+'">'+(mv>0?'▲':'▼')+Math.abs(mv)+'</span>':'')+' · rating '+sgn(r1[ab].r)+(Math.abs(d)>=0.05?' ('+(d>0?'+':'')+num1(d)+')':'')+'</div></section>';
  html+='<div class="grid g2" style="margin-top:14px"><div class="card"><div class="hd"><h3>The games</h3></div><div class="bd">'+(gs.length?gs.map(g=>{ const home=g.home===ab, opp=team(home?g.away:g.home); if(!g.played) return '<div class="rev-g"><span class="dim">'+esc(fmtDate(g.date))+'</span> '+(home?'vs ':'at ')+'<a href="#/game/'+enc(g.id)+'">'+esc(opp.disp)+'</a> <span class="dim">'+esc(kick(g))+'</span></div>';
      const us=home?g.hs:g.as, them=home?g.as:g.hs; return '<div class="rev-g"><b class="'+(us>them?'pos':'neg')+'">'+(us>them?'W':'L')+' '+us+'-'+them+'</b> '+(home?'vs ':'at ')+'<a href="#/game/'+enc(g.id)+'">'+esc(opp.disp)+'</a> <span class="dim">'+esc(fmtDate(g.date))+'</span><div class="mini">'+revTop(g,ab)+'</div></div>'; }).join(''):'<div class="mini">No games this week.</div>')+'</div></div>';
  const P=revPlayers(pl,ab); const pow=P.list[0]; let powHTML;
  if(pow) powHTML='<div class="rev-pow"><div class="ow-eb">Player of the week</div><div class="rev-pn">'+playerLink(ab,pow.n)+'</div><div class="rev-ps">'+num1(pow.pts/pow.g)+' pts · '+num1(pow.reb/pow.g)+' reb · '+num1(pow.ast/pow.g)+' ast <span class="dim">in '+pow.g+' game'+(pow.g===1?'':'s')+'</span></div></div>';
  else { const cnt={}; pl.forEach(g=>{ const p=leadersFor(g,ab).find(x=>x.cat==='points'); if(p){ const c=cnt[p.n]||(cnt[p.n]={n:p.n,k:0,pts:0}); c.k++; c.pts+=bnum(p.v); } }); const top=Object.values(cnt).sort((a,b)=>b.k-a.k||b.pts-a.pts)[0]; powHTML=top?'<div class="rev-pow"><div class="ow-eb">Leading scorer most often</div><div class="rev-pn">'+playerLink(ab,top.n)+'</div><div class="rev-ps">led the team in '+top.k+' of '+pl.length+' game'+(pl.length===1?'':'s')+'</div></div>':''; }
  const young=new Set((ROST[ab]||[]).filter(p=>p.age!=null&&p.age<=23).map(p=>dkey(p.n))); const yList=P.list.filter(p=>young.has(dkey(p.n))).slice(0,5);
  html+='<div class="card"><div class="hd"><h3>Standouts</h3>'+(P.boxN<pl.length&&pl.length?'<span class="mini">box scores for '+P.boxN+' of '+pl.length+' games</span>':'')+'</div><div class="bd">'+(powHTML||'<div class="mini">No box scores yet.</div>')
    +(yList.length?'<div class="ow-eb" style="margin-top:12px">Young core this week</div>'+yList.map(p=>'<div class="rev-y">'+playerLink(ab,p.n)+' <span class="dim">'+num1(p.pts/p.g)+' pts, '+num1(p.reb/p.g)+' reb, '+num1(p.ast/p.g)+' ast</span></div>').join(''):'')+'</div></div></div>';
  const nx=revGames(ab,addDays(mon,7)).filter(g=>!g.played);
  html+='<div class="grid g2" style="margin-top:14px"><div class="card"><div class="hd"><h3>Where it stands</h3><span class="mini">'+SIMS.toLocaleString()+' simulated seasons</span></div><div class="bd"><div class="grid g3">'+tile('Playoffs',pct1(o.po),pct1(o.top6)+' top six')+tile('Play-in',pct1(o.pin),'seeds 7 to 10')+tile('Lottery',pct1(o.lot),'avg pick '+num1(o.pick))+'</div>'
    +'<div class="mini" style="margin-top:8px">'+(ownTop.length?'The '+esc(t.disp)+' pick goes to '+ownTop.map(([w2,q])=>esc(team(w2).disp)+' '+pct(q)).join(', ')+' of the time under the 2027 pick trades. ':'')+'<a href="#/team/'+enc(ab)+'">Team page &rsaquo;</a> · <a href="#/draft/lottery">Lottery &rsaquo;</a></div></div></div>'
    +'<div class="card"><div class="hd"><h3>Next week</h3><span class="mini">'+revRange(addDays(mon,7))+'</span></div><div class="bd">'+(nx.length?nx.map(g=>{ const home=g.home===ab; const p=proj(g); const mine=home?p.pHome:p.pAway; return '<div class="rev-g">'+esc(fmtDate(g.date))+' '+(home?'vs ':'at ')+'<a href="#/game/'+enc(g.id)+'">'+esc(team(home?g.away:g.home).disp)+'</a> <span class="dim">'+esc(kick(g))+(tvFor(g,ab)?' · '+esc(tvFor(g,ab)):'')+' · model '+pct(mine)+'</span></div>'; }).join(''):'<div class="mini">No games scheduled.</div>')+'</div></div></div>';
  view.innerHTML=html; }
/* ---------- Court wallpapers removed (2026-10-27, Jamo: "Let's remove the court backgrounds so the information is more
   clear. Keep team colors but have clean electronic look that's smooth and gradient"). The Jazz home floor (2026-10-19)
   and the NBA Cup court on #/cup are gone; pages sit on the team-color gradient (applyPageTheme) and the shared stage
   layer (sports-hub/polish/stage.js). The old drawing is in git history. This stub only removes a floor that a page
   cached before the change may still draw. ---------- */
function floorBg(){ const el=document.getElementById('floorbg'); if(el) el.remove(); }
setTimeout(floorBg, 0);
/* ---------- Jazz uniform tracker (2026-10-19, Jamo). What the Jazz wear every night: a "Jazz uniforms" page (#/uniforms)
   with the four jerseys, how often each is worn, the next game in each and the whole season as colored tiles, plus a
   "Tonight's threads" strip on every Jazz game page and the game-night screen, and a line on the opener card.
   Schedule: uniforms_jazz.txt, read from Jazz Uni Tracker (jazzunitracker.com, fan-made, not affiliated with the NBA or
   the Jazz) on Oct. 19, 2026. Art: the Jazz's own uniform images (utahjazzweb on S3) for Association, Icon and
   Statement; the City Edition is the NBA's photo of the real jersey (nba.com's 2025-26 City Edition
   gallery, cropped to images/uni-city.jpg) because the Jazz page only shows a blank outline for it (Jamo, Oct. 21: real
   unis, not the drawing). ---------- */
const UNI_ART = 'https://utahjazzweb.s3-us-west-2.amazonaws.com/';
const UNI_INFO = {
  ASSOCIATION: {n:'Association', d:'white', img:UNI_ART+'MountainBasketball2526%20White.png', c:'#f2eefa', k:'#2c1660'},
  ICON:        {n:'Icon', d:'Mountain Purple', img:UNI_ART+'MountainBasketball2526%20Purple.png', c:'#4b2a8a', k:'#fff'},
  STATEMENT:   {n:'Statement', d:'Midnight Black', img:UNI_ART+'MountainBasketball242526%20Black.png', c:'#141218', k:'#fff'},
  CITY:        {n:'City Edition', d:'gray to black, sky-blue trim', img:((/(^|\.)djgolding\.com$/.test(location.hostname))?'/nba/img/':'https://djgolding.com/nba/img/')+'uni-city.jpg', c:'#5d636e', k:'#fff'},
};
const UNI_OPP = {ASSOCIATION:'Association (white)', ICON:'Icon', STATEMENT:'Statement', CITY:'City Edition', SPECTER:'Specter', CLASSIC:'Classic', '?':'TBD'};
const UNI = loadText('d-uni').split('\n').map(l=>l.trim()).filter(l=>l&&l[0]!=='#').map(l=>{ const p=l.split('|'); return {id:p[0], date:p[1], home:p[2]==='H', opp:p[3], uni:p[4], ouni:p[5]}; });
const UNI_BY_DATE = {}; UNI.forEach(u=>{ if(u.date) UNI_BY_DATE[u.date]=u; });
const UNI_TEAM = 'UTAH';
function uniFor(g){ if(!g||(g.home!==UNI_TEAM&&g.away!==UNI_TEAM)) return null; return UNI_BY_DATE[g.date]||null; }
function uniGame(u){ return u&&u.date ? G.find(g=>g.date===u.date&&(g.home===UNI_TEAM||g.away===UNI_TEAM)) : null; }
/* the City Edition, drawn: horizontal bands from gray to black, sky-blue trim, white UTAH */
function uniCitySVG(){ const bands=['#9aa0a8','#868c95','#727882','#5f646e','#4b4f58','#383b43','#26282e','#17181c']; let b=''; bands.forEach((c,i)=>{ b+='<rect x="0" y="'+(60+i*30)+'" width="200" height="30" fill="'+c+'"/>'; });
  return '<svg viewBox="0 0 200 300" class="uj-svg" aria-hidden="true"><defs><clipPath id="ujc"><path d="M52 8 Q100 58 148 8 L170 14 Q168 60 186 84 L186 292 L14 292 L14 84 Q32 60 30 14 Z"/></clipPath></defs><g clip-path="url(#ujc)"><rect width="200" height="300" fill="#a5abb3"/>'+b+'</g>'
    +'<path d="M52 8 Q100 58 148 8 L170 14 Q168 60 186 84 L186 292 L14 292 L14 84 Q32 60 30 14 Z" fill="none" stroke="#79A3DC" stroke-width="7"/>'
    +'<text x="100" y="138" text-anchor="middle" font-family="Inter Tight,Inter,system-ui,sans-serif" font-weight="900" font-size="38" fill="#fff" letter-spacing="1">UTAH</text><text x="100" y="186" text-anchor="middle" font-family="Inter Tight,Inter,system-ui,sans-serif" font-weight="800" font-size="40" fill="#fff">25</text></svg>'; }
function uniJersey(k, cls){ const i=UNI_INFO[k]; if(!i) return '<span class="uj uj-tbd '+(cls||'')+'"><span>?</span></span>'; return '<span class="uj '+(cls||'')+'" title="'+esc(i.n)+'">'+(i.img?'<img src="'+i.img+'" alt="'+esc(i.n)+' uniform" loading="lazy">':uniCitySVG())+'</span>'; }
function uniLine(g){ const u=uniFor(g); if(!u||!UNI_INFO[u.uni]) return ''; const i=UNI_INFO[u.uni]; return '<div class="uni-line">'+uniJersey(u.uni,'xs')+'<span>Wearing <b>'+esc(i.n)+'</b> <span class="dim">'+esc(i.d)+'</span></span></div>'; }
function uniStripHTML(g){ const u=uniFor(g); if(!u) return ''; const i=UNI_INFO[u.uni]; const opp=team(g.home===UNI_TEAM?g.away:g.home);
  return '<a class="uni-strip" href="#/uniforms" style="--uc:'+(i?i.c:'#444')+'">'+uniJersey(u.uni,'sm')+'<div class="uni-txt"><div class="ow-eb">'+(g.date&&g.date!==todayStr?(g.date===addDays(todayStr,1)?'Tomorrow’s threads':'Game-night threads'):'Tonight’s threads')+'</div><div class="uni-n">'+esc(team(UNI_TEAM).disp)+' in '+(i?'<b>'+esc(i.n)+'</b> <span class="dim">'+esc(i.d)+'</span>':'a uniform still to be announced')+'</div><div class="mini">'+esc(opp.disp)+': '+esc(UNI_OPP[u.ouni]||u.ouni)+' · every Jazz uniform this season ›</div></div></a>'; }
function renderUniforms(filter){ setNav('uniforms'); filter=UNI_INFO[filter]?filter:''; const reg=UNI.filter(u=>/^G/.test(u.id)); const counts={}; reg.forEach(u=>counts[u.uni]=(counts[u.uni]||0)+1);
  const next=k=>reg.find(u=>u.uni===k&&u.date&&u.date>=todayStr); const upcoming=reg.find(u=>u.date&&u.date>=todayStr);
  let html='<div class="page-head"><div><div class="eyebrow">Utah Jazz · '+esc(SEASON_LABEL)+'</div><h1>Jazz uniforms</h1><div class="sub">What the Jazz wear every night of the season, home and away. Tap a jersey to see just those games.</div></div></div>';
  if(upcoming&&UNI_INFO[upcoming.uni]){ const i=UNI_INFO[upcoming.uni]; const g=uniGame(upcoming);
    html+='<a class="uni-hero" href="'+(g?'#/game/'+enc(g.id):'#/uniforms')+'" style="--uc:'+i.c+'">'+uniJersey(upcoming.uni,'lg')+'<div><div class="ow-eb">Next game · '+esc(fmtDate(upcoming.date))+'</div><div class="uni-big">'+esc(i.n)+'</div><div class="uni-sub">'+(upcoming.home?'vs ':'at ')+esc(upcoming.opp)+(g?' · '+esc(kick(g))+' '+esc(tzInfo().lbl):'')+' · '+esc(upcoming.opp)+' in '+esc(UNI_OPP[upcoming.ouni]||upcoming.ouni)+'</div></div></a>'; }
  html+='<div class="uni-row">'+Object.keys(UNI_INFO).map(k=>{ const i=UNI_INFO[k], n=next(k); return '<a class="uni-card'+(filter===k?' on':'')+'" href="#/uniforms/'+(filter===k?'':k)+'" style="--uc:'+i.c+'">'+uniJersey(k,'md')+'<div class="uni-cn">'+esc(i.n)+'</div><div class="mini dim">'+esc(i.d)+'</div><div class="uni-ct"><b>'+(counts[k]||0)+'</b> games</div><div class="mini">'+(n?'next: '+esc(fmtDate(n.date,false))+' '+(n.home?'vs ':'at ')+esc(n.opp):'none left')+'</div></a>'; }).join('')+'</div>';
  const months={}; reg.forEach(u=>{ const m=u.date?u.date.slice(0,7):'cup'; (months[m]=months[m]||[]).push(u); });
  html+='<div class="sec"><h2>'+(filter?esc(UNI_INFO[filter].n)+' games':'The whole season')+'</h2><span class="muted">'+(filter?'<a href="#/uniforms">show every game</a>':'home games outlined')+'</span></div>';
  Object.keys(months).sort().forEach(m=>{ const list=months[m].filter(u=>!filter||u.uni===filter); if(!list.length) return; const lab=m==='cup'?'NBA Cup knockout rounds':['January','February','March','April','May','June','July','August','September','October','November','December'][+m.slice(5,7)-1]+' '+m.slice(0,4);
    html+='<div class="uni-mo"><div class="uni-mh">'+esc(lab)+'</div><div class="uni-grid">'+list.map(u=>{ const i=UNI_INFO[u.uni]; const g=uniGame(u); const res=g&&g.played?((g.home===UNI_TEAM?g.hs>g.as:g.as>g.hs)?'W':'L')+' '+(g.home===UNI_TEAM?g.hs+'-'+g.as:g.as+'-'+g.hs):'';
      return '<a class="uni-tile'+(u.home?' home':'')+(u.date&&u.date<todayStr?' past':'')+'" href="'+(g?'#/game/'+enc(g.id):'#/cup')+'" style="--uc:'+(i?i.c:'#3a3a44')+';--uk:'+(i?i.k:'#fff')+'" title="'+esc((i?i.n:'TBD')+' · '+(u.home?'vs ':'at ')+u.opp)+'"><span class="d">'+(u.date?esc(fmtDate(u.date,false)):'Dec')+'</span><span class="o">'+(u.home?'vs':'at')+' '+esc(u.opp)+'</span><span class="u">'+esc(i?i.n:'TBD')+'</span>'+(res?'<span class="r">'+res+'</span>':'')+'</a>'; }).join('')+'</div></div>'; });
  html+='<div class="mini dim" style="margin-top:14px">Schedule: <a href="https://jazzunitracker.com" target="_blank" rel="noopener">Jazz Uni Tracker</a> (fan-made, not affiliated with the NBA or the Jazz), read Oct. 19, 2026. Uniform art: Utah Jazz; the City Edition is drawn from the Jazz’s description.</div>';
  view.innerHTML=html; }
/* game page and game-night screen: the strip goes right under the scoreboard */
{ const _rg=renderGame; renderGame=function(id){ _rg(id); const g=GI[id]; const s=uniStripHTML(g); if(!s) return; const at=view.querySelector('.ghead'); if(at) at.insertAdjacentHTML('afterend', s); }; }
{ const _rn=renderGameNight; renderGameNight=function(id){ _rn(id); const m=(location.hash||'').match(/^#\/gamenight\/([^\/#?]+)/); const g=m&&GI[dec(m[1])]; const s=uniStripHTML(g); if(!s) return; const at=view.querySelector('.gn-hero'); if(at) at.insertAdjacentHTML('afterend', s); }; }
/* team page (2026-10-19): a small jersey in front of the date on every Jazz schedule row, named on hover */
{ const _rt=renderTeam; renderTeam=function(ab){ _rt(ab); if(norm(ab||'')!==UNI_TEAM) return; const sec=document.getElementById('s-sched'); if(!sec) return; let box=sec.nextElementSibling; while(box&&!box.querySelector('table')) box=box.nextElementSibling; if(!box) return;
  let n=0; box.querySelectorAll('tr[data-href^="#/game/"]').forEach(tr=>{ const g=GI[dec(tr.dataset.href.slice(7))]; const u=uniFor(g); const td=tr.cells[0]; if(!u||!td||td.querySelector('.uj')) return; const i=UNI_INFO[u.uni]; td.insertAdjacentHTML('afterbegin', '<span class="uni-sch" title="'+esc(i?i.n+' ('+i.d+')':'Uniform to be announced')+'">'+uniJersey(u.uni,'xs')+'</span>'); n++; });
  if(n&&!sec.querySelector('.uni-sch-note')) sec.insertAdjacentHTML('beforeend', '<a class="uni-sch-note" href="#/uniforms">'+uniJersey('ICON','xs')+' jersey icons show what the Jazz wear · Jazz uniforms ›</a>'); }; }
/* ---------- Jazz predictions (2026-10-21, Jamo: "add predictions to the Jazz as well"). The college hub's prediction card,
   for basketball: on every Jazz game page and the game-night screen, Jamo calls the final score and each team's FG%, threes,
   rebounds, assists and turnovers, plus the Jazz's top scorer, rebounder and assists leader, a game ball and a confidence
   level. Saved on djgolding.com (/api/picks, the same PIN as the college picks), locked at tip-off, graded after the final
   from the game summary (so the grade still works after the hub's own box scores roll off). The prediction card and the
   "Tonight's threads" uniform strip sit together at the bottom of the page. A season scorecard sits on the Jazz team page. ---------- */
const JP_API = (/(^|\.)djgolding\.com$/.test(location.hostname)) ? '/api/picks' : 'https://djgolding.com/api/picks';
const JP_CACHE = {}, JP_SUM = {};
function jpMine(g){ if(!g) return null; const m=[UNI_TEAM]; const f=favAb(); if(f&&m.indexOf(f)<0) m.push(f); return m.find(ab=>g.home===ab||g.away===ab)||null; }
const JP_TEAM = [['pts','Points',12,12],['fg','FG%',6,3],['tpm','3-pointers made',5,4],['reb','Rebounds',8,4],['ast','Assists',6,3],['to','Turnovers',5,3]];
const jpNick = ab => team(ab).nick || team(ab).disp || ab;
/* the final box from the game summary (fetched once per game) */
async function jpSummary(g){ if(JP_SUM[g.id]!==undefined) return JP_SUM[g.id]; try{ const r=await fetch(LIVE_API+'/game?event='+enc(g.id), {cache:'no-store'}); JP_SUM[g.id]=r.ok?await r.json():null; }catch(e){ JP_SUM[g.id]=null; } return JP_SUM[g.id]; }
function jpActual(g){ const A={a:{pts:g.as},h:{pts:g.hs}}; const s=JP_SUM[g.id]; if(!s||!s.teams||!s.teams.length) return {A, box:false};
  s.teams.forEach(t=>{ const o=A[t.ha==='home'?'h':'a']; const st=t.stats||{}; o.fg=st.fgp!=null?+st.fgp:null; o.tpm=st.tp?+String(st.tp).split('-')[0]:null; o.reb=st.reb!=null?+st.reb:null; o.ast=st.ast!=null?+st.ast:null; o.to=(st.tto||st.to)!=null?+(st.tto||st.to):null; });
  const me=jpMine(g); const side=(s.players||[]).find(p=>p.ha===(g.home===me?'home':'away')); const X={A, box:true};
  if(side){ const col=lab=>side.labels.indexOf(lab); const val=(r,lab)=>{ const i=col(lab); return i<0?0:(+r.s[i]||0); }; const rows=(side.rows||[]).filter(r=>r.s&&r.s.length>1);
    const top=lab=>{ const m=Math.max(0,...rows.map(r=>val(r,lab))); return {names:rows.filter(r=>val(r,lab)===m&&m>0).map(r=>r.n), n:m}; };
    X.sc=top('PTS'); X.rb=top('REB'); X.as=top('AST'); }
  return X; }
const jpClose = (p, a, tol, w) => (p==null||p===''||a==null) ? null : Math.max(0, 1-Math.abs(+p-a)/tol)*w;
const jpKey = s => dkey(s||'').replace(/[^a-z]/g,'');
const jpHit = (p, T) => !!p && !!T && T.names.some(n=>jpKey(n)===jpKey(p) || jpKey(n).endsWith(jpKey(p)));
function jpGrade(g, P){ const X=jpActual(g); const rows=[]; let got=0, max=0; const add=(label,mine,act,pts,w)=>{ if(pts==null) return; rows.push({label,mine,act,pts,w}); got+=pts; max+=w; };
  const pw=(+P.h.pts>+P.a.pts)?'h':'a', aw=g.hs>g.as?'h':'a'; add('Winner', esc(jpNick(pw==='h'?g.home:g.away)), esc(jpNick(aw==='h'?g.home:g.away)), pw===aw?15:0, 15);
  JP_TEAM.forEach(([k,lab,tol,w])=>{ ['a','h'].forEach(sd=>{ if(k!=='pts'&&!X.box) return; add(esc(jpNick(sd==='a'?g.away:g.home))+' '+(k==='fg'?'FG%':lab.toLowerCase()), P[sd][k], X.A[sd][k], jpClose(P[sd][k], X.A[sd][k], tol, w), w); }); });
  if(X.box&&X.sc){ const M=P.me||{}; const who=T=>esc(T.names.join(' / ')||'—')+' · '+T.n;
    if(M.scorer) add('Top scorer', esc(M.scorer)+(M.scPts!==''&&M.scPts!=null?' · '+M.scPts:''), who(X.sc), (jpHit(M.scorer,X.sc)?6:0)+(jpClose(M.scPts,X.sc.n,8,4)||0), 10);
    if(M.reb) add('Top rebounder', esc(M.reb)+(M.rebN!==''&&M.rebN!=null?' · '+M.rebN:''), who(X.rb), (jpHit(M.reb,X.rb)?4:0)+(jpClose(M.rebN,X.rb.n,4,2)||0), 6);
    if(M.ast) add('Assists leader', esc(M.ast)+(M.astN!==''&&M.astN!=null?' · '+M.astN:''), who(X.as), (jpHit(M.ast,X.as)?4:0)+(jpClose(M.astN,X.as.n,4,2)||0), 6); }
  const pct=max?got/max:0; const letter=pct>=.9?'A':pct>=.8?'B':pct>=.7?'C':pct>=.6?'D':'F'; return {rows, got, max, pct, letter, box:X.box}; }
const jpSpr = v => (v>0?'+':'')+v;
function jpLean(g, P){ const a=+P.a.pts, h=+P.h.pts; if(P.a.pts===''||P.h.pts===''||!(a>=0&&h>=0)) return ''; const bits=[h>a?esc(jpNick(g.home))+' by '+(h-a):a>h?esc(jpNick(g.away))+' by '+(a-h):'A tie (that means overtime)', 'total '+(a+h)];
  if(g.spread!=null){ const cover=(h-a)+g.spread; bits.push(cover>0?esc(jpNick(g.home))+' covers '+jpSpr(g.spread):cover<0?esc(jpNick(g.away))+' covers '+jpSpr(-g.spread):'a push on the spread'); }
  if(g.total!=null) bits.push((a+h)>g.total?'over '+g.total:(a+h)<g.total?'under '+g.total:'push on '+g.total); return bits.join(' · '); }
/* reference numbers under each box: per-game averages (this season once a team has played 3 games, last season before
   that) and what the other team allows per game, from teamstats.json; player averages from pstats.json */
function jpRef(ab){ const cur=TSD.cur&&TSD.cur.teams&&TSD.cur.teams[ab], prev=TSD.prev&&TSD.prev.teams&&TSD.prev.teams[ab]; const useCur=!!(cur&&cur.t&&cur.t.gp>=3); const r=useCur?cur:prev; if(!r||!r.t) return null;
  const f=x=>x?{pts:x.pts, fg:x.fga?x.fgm/x.fga*100:null, tpm:x.tpm, reb:x.reb, ast:x.ast, to:x.tov}:{}; return {lab:useCur?SEASON_LABEL:PREV_LABEL, gp:r.t.gp, t:f(r.t), o:f(r.o)}; }
const jpF = v => v==null||isNaN(v) ? '' : (Math.round(v*10)/10).toFixed(1);
function jpAvgHTML(R, Ro, k){ if(!R) return ''; const a=jpF(R.t[k]), o=Ro?jpF(Ro.o[k]):''; return (a||o)?'<span class="pk-avg">'+(a?'avg '+a:'')+(o?'<br>opp allows '+o:'')+'</span>':''; }
function jpPs(id){ const c=PS_CUR[id]; return (c&&c.gp>=3)?{r:c,lab:SEASON_LABEL}:(PS_PREV[id]?{r:PS_PREV[id],lab:PREV_LABEL}:(c?{r:c,lab:SEASON_LABEL}:null)); }
function jpHint(ab, k){ const L=(ROST[ab]||[]).map(p=>({p, x:jpPs(p.id)})).filter(e=>e.x&&e.x.r[k]!=null&&e.x.r.gp>0).sort((x,y)=>y.x.r[k]-x.x.r[k]).slice(0,4); if(!L.length) return '';
  const labs=[...new Set(L.map(e=>e.x.lab))]; return '<span class="pk-hint">'+esc(labs.join(' / '))+' per game: '+L.map(e=>'<button type="button" class="pk-fill" data-fill="'+esc(e.p.n)+'">'+esc(e.p.n.split(' ').slice(1).join(' ')||e.p.n)+' '+jpF(e.x.r[k])+'</button>').join(' ')+'</span>'; }
/* Jazz players for the name boxes, best scorers first */
function jpPlayers(ab){ const ps=id=>PS_CUR[id]||PS_PREV[id]||null; return (ROST[ab]||[]).slice().sort((x,y)=>((ps(y.id)||{}).pts||0)-((ps(x.id)||{}).pts||0)).map(p=>'<option value="'+esc(p.n)+'">').join(''); }
function jpNum(name, val, ph, lab){ return '<input class="pk-in" type="number" inputmode="numeric" min="0" max="999" name="'+name+'" value="'+(val==null?'':esc(String(val)))+'" placeholder="'+(ph||'')+'"'+(lab?' aria-label="'+esc(lab)+'"':'')+'>'; }   /* 12-05 accessibility: table boxes had no label */
function jpFormHTML(g, P, me){ P=P||{a:{},h:{},me:{}}; const M=P.me||{}; const RA=jpRef(g.away), RH=jpRef(g.home);
  const row=(k,lab)=>'<tr><td>'+lab+'</td><td>'+jpNum('a.'+k,P.a[k],'',jpNick(g.away)+' '+String(lab).replace(/<[^>]+>/g,''))+jpAvgHTML(RA,RH,k)+'</td><td>'+jpNum('h.'+k,P.h[k],'',jpNick(g.home)+' '+String(lab).replace(/<[^>]+>/g,''))+jpAvgHTML(RH,RA,k)+'</td></tr>';
  const R1=RA||RH; const refNote=R1?'<div class="pk-refnote">Under each box: that team’s average per game and what the other team allows per game ('+esc([...new Set([RA,RH].filter(Boolean).map(R=>R.lab))].join(' / '))+(R1.lab===PREV_LABEL?', last season’s numbers until the new season is a few games old':'')+'). Tap a player below to fill in his name.</div>':'';
  return '<form class="pk-form" data-game="'+esc(g.id)+'"><table class="pk-tbl"><thead><tr><th></th><th>'+esc(jpNick(g.away))+'</th><th>'+esc(jpNick(g.home))+'</th></tr></thead><tbody>'+JP_TEAM.map(([k,lab])=>row(k,lab)).join('')+'</tbody></table>'+refNote
    +'<div class="pk-lean" aria-live="polite">'+jpLean(g,P)+'</div>'
    +'<div class="pk-grid"><label>'+esc(jpNick(me))+' top scorer<input class="pk-txt" name="me.scorer" list="jp-pl" value="'+esc(M.scorer||'')+'">'+jpHint(me,'pts')+'</label><label>his points'+jpNum('me.scPts',M.scPts)+'</label>'
    +'<label>Top rebounder<input class="pk-txt" name="me.reb" list="jp-pl" value="'+esc(M.reb||'')+'">'+jpHint(me,'reb')+'</label><label>rebounds'+jpNum('me.rebN',M.rebN)+'</label>'
    +'<label>Assists leader<input class="pk-txt" name="me.ast" list="jp-pl" value="'+esc(M.ast||'')+'">'+jpHint(me,'ast')+'</label><label>assists'+jpNum('me.astN',M.astN)+'</label>'
    +'<label>Game ball<input class="pk-txt" name="me.ball" value="'+esc(M.ball||'')+'" placeholder="who wins it for us?"></label>'
    +'<label>Confidence<select name="me.conf">'+['','Coin flip','Feeling good','Lock it in','Bet the house'].map(o=>'<option'+(M.conf===o?' selected':'')+'>'+o+'</option>').join('')+'</select></label></div>'
    +'<datalist id="jp-pl">'+jpPlayers(me)+'</datalist>'
    +'<div class="pk-actions"><button class="btn primary" type="submit">Save my prediction</button><span class="pk-msg mini"></span></div></form>'; }
function jpReadForm(f){ const P={a:{},h:{},me:{}}; f.querySelectorAll('[name]').forEach(el=>{ const [sd,k]=el.name.split('.'); const v=el.value.trim(); P[sd][k]=el.type==='number'?(v===''?'':+v):v; }); return P; }
function jpGradeHTML(g, rec){ const G2=jpGrade(g, rec.pick); const P=rec.pick;
  return '<div class="pk-score"><div class="pk-big">'+G2.letter+'</div><div><div class="pk-t">'+Math.round(G2.got)+' of '+G2.max+' points ('+Math.round(G2.pct*100)+'%)</div><div class="mini">You had '+esc(jpNick(g.away))+' '+P.a.pts+', '+esc(jpNick(g.home))+' '+P.h.pts+'. Final: '+g.as+'-'+g.hs+'.'+(G2.box?'':' The stat grades load with the box score.')+(P.me&&P.me.ball?' Game ball: '+esc(P.me.ball)+'.':'')+'</div></div></div>'
    +'<table class="tbl pk-res"><thead><tr><th>Pick</th><th class="r">You</th><th class="r">Actual</th><th class="r">Points</th></tr></thead><tbody>'+G2.rows.map(r=>'<tr><td>'+r.label+'</td><td class="r">'+(r.mine===''||r.mine==null?'—':r.mine)+'</td><td class="r">'+(r.act==null?'—':r.act)+'</td><td class="r '+(r.pts>=r.w*.8?'pos':r.pts<=r.w*.2?'neg':'')+'">'+num1(r.pts)+' / '+r.w+'</td></tr>').join('')+'</tbody></table>'; }
function jpCardHTML(g, rec){ const me=jpMine(g); if(!me) return ''; const k=kickMs(g); const locked=g.played||g.live||(k!=null&&Date.now()>k);
  let body; if(g.played&&rec) body=jpGradeHTML(g, rec); else if(locked) body=rec?'<div class="mini">Locked at tip-off. You had '+esc(jpNick(g.away))+' '+rec.pick.a.pts+', '+esc(jpNick(g.home))+' '+rec.pick.h.pts+'. The grade shows up after the final.</div>':'<div class="mini">No prediction was saved before tip-off.</div>'; else body=jpFormHTML(g, rec&&rec.pick, me);
  return '<div class="card pk-card" id="pk"><div class="hd"><h3>Your prediction</h3><span class="mini">'+(rec?'saved '+new Date(rec.savedAt).toLocaleString([], {weekday:'short', hour:'numeric', minute:'2-digit'}):locked?'':'locks at tip-off')+'</span></div><div class="bd">'+body+'</div></div>'; }
async function jpLoad(id){ if(JP_CACHE[id]!==undefined) return JP_CACHE[id]; try{ const r=await fetch(JP_API+'?game='+encodeURIComponent(id)); const j=await r.json(); JP_CACHE[id]=j.pick||null; JP_CACHE._pinSet=j.pinSet; }catch(e){ JP_CACHE[id]=null; } return JP_CACHE[id]; }
/* the bottom block: uniform strip, then the prediction card */
function jpBottom(){ let bot=view.querySelector('.gbot'); if(!bot){ bot=document.createElement('div'); bot.className='gbot'; view.append(bot); } const u=view.querySelector('.uni-strip'); if(u&&u.parentNode!==bot) bot.prepend(u); return bot; }
function jpMount(g, route){ if(!jpMine(g)) return; jpBottom(); const here=()=>{ const m=(location.hash||'').match(new RegExp('^#/'+route+'/([^/#?]+)')); return m&&dec(m[1])===g.id; };
  const place=()=>{ if(!here()) return; const old=document.getElementById('pk'); if(old) old.remove(); jpBottom().insertAdjacentHTML('beforeend', jpCardHTML(g, JP_CACHE[g.id])); };
  const need=[jpLoad(g.id)]; if(g.played) need.push(jpSummary(g)); if(JP_CACHE[g.id]!==undefined&&(!g.played||JP_SUM[g.id]!==undefined)) place(); else Promise.all(need).then(place); }
{ const _rg=renderGame; renderGame=function(id){ _rg(id); const g=GI[id]; if(g) jpMount(g, 'game'); }; }
{ const _rn=renderGameNight; renderGameNight=function(id){ _rn(id); const m=(location.hash||'').match(/^#\/gamenight\/([^\/#?]+)/); const g=m&&GI[dec(m[1])]; if(g) jpMount(g, 'gamenight'); }; }
document.addEventListener('input', e=>{ const f=e.target.closest&&e.target.closest('.pk-form'); if(!f) return; const g=GI[f.dataset.game]; const el=f.querySelector('.pk-lean'); if(g&&el) el.innerHTML=jpLean(g, jpReadForm(f)); });
document.addEventListener('submit', async e=>{ const f=e.target.closest&&e.target.closest('.pk-form'); if(!f) return; e.preventDefault(); const g=GI[f.dataset.game]; if(!g) return; const msg=f.querySelector('.pk-msg'); const P=jpReadForm(f);
  if(P.a.pts===''||P.h.pts===''){ msg.textContent='Put in a score for both teams first.'; return; }
  let pin=''; try{ pin=localStorage.getItem('jsh-pin')||''; }catch(err){}
  if(!pin){ pin=(prompt(JP_CACHE._pinSet?'Enter your prediction PIN (4 to 8 digits, the same one as your college picks):':'Pick a PIN for your predictions (4 to 8 digits). You’ll use it the first time on each device.')||'').trim(); if(!/^\d{4,8}$/.test(pin)){ msg.textContent='A PIN is 4 to 8 digits.'; return; } }
  msg.textContent='Saving…'; try{ const r=await fetch(JP_API, {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({game:String(g.id), pin, kick:kickMs(g), pick:P})}); const j=await r.json();
    if(!r.ok){ if(j.error==='pin'){ try{ localStorage.removeItem('jsh-pin'); }catch(err){} } msg.textContent=j.message||'Couldn’t save ('+(j.error||r.status)+').'; return; }
    try{ localStorage.setItem('jsh-pin', pin); }catch(err){} JP_CACHE[g.id]={pick:P, savedAt:j.savedAt, kick:kickMs(g)}; JP_CACHE._pinSet=true; msg.textContent='Saved. You can change it until tip-off.'; const hd=document.querySelector('#pk .hd .mini'); if(hd) hd.textContent='saved just now'; }
  catch(err){ msg.textContent='Couldn’t reach the server. Try again in a minute.'; } });
/* season scorecard on the Jazz team page */
function jpSeasonMount(ab){ if(ab!==UNI_TEAM) return; fetch(JP_API+'?list=1').then(r=>r.ok?r.json():null).then(async j=>{ if(!j||!j.picks) return; const mine=j.picks.filter(p=>GI[p.game]&&jpMine(GI[p.game])).sort((x,y)=>GI[x.game].date<GI[y.game].date?-1:1); if(!mine.length) return;
    await Promise.all(mine.filter(p=>GI[p.game].played).map(p=>jpSummary(GI[p.game]))); const m=(location.hash||'').match(/^#\/team\/([^\/#?]+)/); if(!m||norm(dec(m[1]))!==ab||document.getElementById('pk-season')) return;
    let n=0, tot=0, right=0; const rows=mine.map(p=>{ const g=GI[p.game]; JP_CACHE[g.id]=JP_CACHE[g.id]||p; const P=p.pick; let grade='<span class="dim">'+(g.played?'—':'upcoming')+'</span>';
      if(g.played){ const G2=jpGrade(g,P); n++; tot+=G2.pct; if(G2.rows[0]&&G2.rows[0].pts>0) right++; grade='<b>'+G2.letter+'</b> <span class="dim">'+Math.round(G2.pct*100)+'%</span>'; }
      return '<tr class="click" data-href="#/game/'+enc(g.id)+'"><td>'+esc(fmtDate(g.date))+'</td><td>'+(g.home===ab?'vs ':'at ')+esc(jpNick(g.home===ab?g.away:g.home))+'</td><td class="r">'+P.a.pts+'-'+P.h.pts+'</td><td class="r">'+(g.played?g.as+'-'+g.hs:'')+'</td><td class="r">'+grade+'</td></tr>'; }).join('');
    const html='<div class="sec" id="pk-season"><h2>Your predictions</h2><span class="muted">'+(n?'picked the winner '+right+' of '+n+' · average grade '+Math.round(tot/n*100)+'%':'graded after each final')+'</span></div><div class="card"><div class="bd" style="padding:0"><div class="tblwrap"><table class="tbl"><thead><tr><th>Date</th><th>Game</th><th class="r">Your score</th><th class="r">Final</th><th class="r">Grade</th></tr></thead><tbody>'+rows+'</tbody></table></div></div></div>';
    const sec=document.getElementById('s-sched'); if(sec) sec.insertAdjacentHTML('beforebegin', html); else view.insertAdjacentHTML('beforeend', html); }).catch(()=>{}); }
{ const _rt=renderTeam; renderTeam=function(ab){ _rt(ab); jpSeasonMount(norm(ab||'')); }; }
/* tapping a name in a hint fills the box above it */
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('.pk-fill'); if(!b) return; const lb=b.closest('label'); const inp=lb&&lb.querySelector('input'); if(inp){ inp.value=b.dataset.fill; inp.dispatchEvent(new Event('input',{bubbles:true})); } });
/* ---------- Tonight's leaders (2026-10-21, Jamo: "a stats leader for each category for the night of games going on", on
   the NBA home page). For the day on the scoreboard: the top player in points, rebounds, assists, threes, steals and
   blocks across every game that has tipped (live or final), with the next two behind him. Built from each game's summary
   (/api/nba/game), fetched once a game is final and every minute while it's live. ---------- */
const NL_CATS = [['PTS','Points'],['REB','Rebounds'],['AST','Assists'],['3PT','Threes'],['STL','Steals'],['BLK','Blocks']];
const NL_SUM = {}; let NL_TIMER = 0;
async function nlFetch(g){ const c=NL_SUM[g.id]; if(c&&(c.final||Date.now()-c.t<50e3)) return c.j;
  try{ const r=await (window.jshGet||fetch)(LIVE_API+'/game?event='+enc(g.id), {cache:'no-store'}); const j=r.ok?await r.json():null; if(j) NL_SUM[g.id]={j, t:Date.now(), final:j.st==='FINAL'}; return j||(c&&c.j)||null; }catch(e){ return c?c.j:null; } }
/* every player line from the started games, with the stats we rank on */
function nlLines(gs){ const out=[]; gs.forEach(g=>{ const c=NL_SUM[g.id]; const j=c&&c.j; if(!j||!j.players) return; const abOf={}; (j.teams||[]).forEach(t=>{ abOf[t.id]=norm(t.ab); });
    j.players.forEach(side=>{ const ab=abOf[side.id]||(side.ha==='home'?g.home:g.away); const opp=ab===g.home?g.away:g.home; const L=side.labels||[];
      (side.rows||[]).forEach(r=>{ if(!r.s||r.s.length<2) return; const v=lab=>{ const i=L.indexOf(lab); if(i<0) return 0; return lab==='3PT'?(+String(r.s[i]).split('-')[0]||0):(+r.s[i]||0); };
        out.push({n:r.n, id:r.id, ab, opp, home:ab===g.home, g, PTS:v('PTS'), REB:v('REB'), AST:v('AST'), '3PT':v('3PT'), STL:v('STL'), BLK:v('BLK')}); }); }); });
  return out; }
function nlShort(n){ const p=String(n||'').split(' '); return p.length>1?p[0][0]+'. '+p.slice(1).join(' '):n; }
function nlStatus(g){ const c=NL_SUM[g.id]; const j=c&&c.j; if(g.played||(j&&j.st==='FINAL')) return 'Final'; return (j&&j.det)||'Live'; }
function nlCardHTML(day, gs){ const started=gs.filter(g=>g.live||g.played); const isToday=day===todayStr;
  const head='<div class="hd"><h3>'+(isToday?'Tonight’s leaders':'Leaders · '+esc(fmtDate(day)))+'</h3><span class="mini">'+(started.length?started.length+' of '+gs.length+' games'+(started.some(g=>g.live)?' · updates live':''):'')+'</span></div>';
  if(!started.length){ const first=gs.slice().sort((a,b)=>(kickMs(a)||0)-(kickMs(b)||0))[0]; /* 12-29: nothing to say before the first tip, so it stays out of the way; nlFill puts the real card here */ return '<div class="card nl-card" id="nl" hidden>'+head+'<div class="bd"><div class="mini">The leaders in points, rebounds, assists, threes, steals and blocks show up here once the first game tips'+(first&&first.time&&first.time!=='TBD'?' at '+esc(kick(first)):'')+'.</div></div></div>'; }
  const lines=nlLines(started); if(!lines.length) return '<div class="card nl-card" id="nl">'+head+'<div class="bd"><div class="mini">Loading the box scores…</div></div></div>';
  const tiles=NL_CATS.map(([k,lab])=>{ const top=lines.filter(x=>x[k]>0).sort((a,b)=>b[k]-a[k]||b.PTS-a.PTS).slice(0,3); if(!top.length) return '<div class="nl-t"><div class="nl-lab">'+lab+'</div><div class="mini">—</div></div>';
    const p=top[0]; const mine=p.ab===favAb(); const shot=p.id?'<img class="nl-hs" src="https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/'+esc(p.id)+'.png&w=96&h=70" alt="" onerror="this.style.visibility=\'hidden\'">':'';
    return '<a class="nl-t'+(mine?' mine':'')+'" href="#/game/'+enc(p.g.id)+'"><div class="nl-lab">'+lab+'</div><div class="nl-top">'+shot+'<div class="nl-v">'+p[k]+'</div></div>'
      +'<div class="nl-n">'+esc(nlShort(p.n))+'</div><div class="nl-m">'+sbPlate(team(p.ab),'ow-pl')+esc(team(p.ab).disp)+' '+(p.home?'vs':'at')+' '+esc(team(p.opp).disp)+' · '+esc(nlStatus(p.g))+'</div>'
      +(top.length>1?'<div class="nl-next">'+top.slice(1).map(x=>esc(nlShort(x.n))+' '+x[k]).join(' · ')+'</div>':'')+'</a>'; }).join('');
  return '<div class="card nl-card" id="nl">'+head+'<div class="bd"><div class="nl-grid">'+tiles+'</div></div></div>'; }
async function nlFill(day, gs){ await Promise.all(gs.filter(g=>g.live||g.played).map(nlFetch)); const el=document.getElementById('nl'); if(el&&el.dataset.day===day) { el.outerHTML=nlCardHTML(day, gs); const n=document.getElementById('nl'); if(n) n.dataset.day=day; } }
{ const _rs=renderScores; renderScores=function(d, filter){ _rs(d, filter); const day=nearestDate(d); const gs=G.filter(g=>g.date===day); clearInterval(NL_TIMER); if(!gs.length) return;
    const at=view.querySelector('.homeband')||view.querySelector('.toolbar'); if(!at) return; at.insertAdjacentHTML('afterend', nlCardHTML(day, gs)); const el=document.getElementById('nl'); if(el) el.dataset.day=day;
    nlFill(day, gs); if(gs.some(g=>!g.played)) NL_TIMER=setInterval(()=>{ if(!document.getElementById('nl')){ clearInterval(NL_TIMER); return; } nlFill(day, G.filter(g=>g.date===day)); }, 60e3); }; }
/* game-day word for the jumbotron: TONIGHT only on the day itself (2026-11-16) */
function jtDay(g){ if(!g||!g.date||g.date===todayStr) return 'TONIGHT'; if(g.date===addDays(todayStr,1)) return 'TOMORROW'; const d=new Date(g.date+'T12:00:00'); return isNaN(d)?'UP NEXT':d.toLocaleDateString('en-US',{weekday:'long'}).toUpperCase(); }
/* ---------- Jumbotron (2026-10-21, Jamo: "on the game-night scoreboard for the Jazz, make the score look like a jumbotron
   in an NBA arena"). The game-night screen's score block becomes a center-hung arena scoreboard: a dark metal housing on
   cables, an LED ribbon across the top, amber LED score digits (with the unlit segments ghosted behind them), the period
   and a red game clock in the middle, an LED line score and a team-stats ribbon at the bottom. Before tip-off it counts
   down; after the final it says FINAL. Stats and the line score come from the game summary (nlFetch in p2lead.js). ---------- */
function jtClock(g){ if(g.played) return {per:'FINAL', clk:''}; const c=String(g.clk||'');
  let m=c.match(/^([\d:.]+)\s*-\s*(.+)$/); if(m) return {per:m[2].replace(/^(\d)(st|nd|rd|th)$/i,'Q$1').replace(/^OT$/i,'OT').toUpperCase(), clk:m[1]};
  if(/half/i.test(c)) return {per:'HALF', clk:'0:00'}; m=c.match(/end of (\w+)/i); if(m) return {per:'END '+m[1].replace(/^(\d)(st|nd|rd|th)$/i,'Q$1').toUpperCase(), clk:'0:00'};
  return {per:(c||'LIVE').toUpperCase().slice(0,10), clk:''}; }
function jtDig(v, cls){ v=String(v==null?'':v); return '<span class="jt-dig '+(cls||'')+'" data-ghost="'+'8'.repeat(Math.max(v.replace(/[^0-9]/g,'').length,1))+'">'+esc(v)+'</span>'; }
/* 2026-11-05 (Jamo: "Do the same thing with the Jazz and use their Jumbotron they have in their arena"): the board is redone
   after the Delta Center's center-hung scoreboard - a black four-sided box under curved speaker arrays, angled end screens in
   the team color, the main screen with the matchup "video", the broadcast score bar along its bottom (logo, score, black
   clock box) and a stats table split by team-color header bars, a black fascia under it carrying the arena name, a small
   underside screen for the last play, and the bowl's blue-purple LED ring as the ribbon. No sponsor logos. The end screens
   and glow use the Jazz (or the favorite team) when they play, else the home team. */
function jtBrand(a, h){ const fav=(typeof SETTINGS!=='undefined'&&SETTINGS.fav&&T[SETTINGS.fav])?SETTINGS.fav:'UTAH'; return (a.ab===fav||h.ab===fav)?team(fav):h; }
const JT_PREV={};
function jtHTML(g){ const a=team(g.away), h=team(g.home); const on=g.live||g.played; const S=(typeof NL_SUM!=='undefined'&&NL_SUM[g.id]&&NL_SUM[g.id].j)||null;
  const lead=g.played?(g.as>g.hs?'a':g.hs>g.as?'h':''):''; const dim=k=>lead&&lead!==k?' dim':''; const ca=sbCardColor(a), ch=sbCardColor(h); const br=jtBrand(a,h); const C=on?jtClock(g):null;
  const rec=t=>t.other?'':(g.pre?'PRESEASON':recStr(t.ab));
  /* the "video": both teams' logos on a split in their colors */
  const vid='<div class="dc-vid"><div class="dc-glow" aria-hidden="true"></div>'+[[a,'a'],[h,'h']].map(([t,k],i)=>(i?'<div class="dc-vs">'+(g.neutral?'VS':'AT')+'</div>':'')
    +'<div class="dc-big '+k+dim(k)+'">'+sbPlate(t,'dc-lg')+'<div class="dc-nm">'+esc(t.disp.toUpperCase())+'</div></div>').join('')+'</div>';
  /* the score bar along the bottom of the video */
  const SP=JT_PREV[g.id]||{}, hit=k=>on&&SP[k]!=null&&SP[k]!==(k==='a'?g.as:g.hs); if(on) JT_PREV[g.id]={a:g.as,h:g.hs};   /* 11-30: a score that just changed lights up */
  const bt=(t,sc,k)=>'<div class="dc-bt '+k+dim(k)+(hit(k)?' dc-hit':'')+'" style="--tc:'+(k==='a'?ca:ch)+'">'+sbPlate(t,'dc-bl')+'<span class="dc-ab">'+esc(t.ab)+'</span><span class="dc-sc'+(on&&String(sc==null?'':sc).length>=3?' w3':'')+'">'+(on?esc(String(sc==null?'':sc)):'<small>'+esc(rec(t))+'</small>')+'</span></div>';
  const bm=on?'<div class="dc-bm'+(g.live?' live':'')+'"><i>'+(g.live?'<s class="dc-pip" aria-hidden="true"></s>':'')+esc(g.played?'FINAL':C.per)+'</i>'+(C.clk?'<b>'+jtDig(C.clk)+'</b>':'')+'</div>':'<div class="dc-bm"><i>TIP-OFF</i>'+sbClock(kickMs(g),'jt-cd dc-cd')+'</div>';
  const bug='<div class="dc-bug">'+bt(a,g.as,'a')+bm+bt(h,g.hs,'h')+'</div>';
  /* the stats table: team-color header bars, the label in the middle */
  const head=lab=>'<div class="dc-th"><span style="background:'+ca+'">'+esc(a.ab)+'</span><em>'+esc(lab)+'</em><span style="background:'+ch+'">'+esc(h.ab)+'</span></div>';
  const v=x=>x==null||x===''?'-':String(x); const row=(va,lab,vh)=>'<div class="dc-tr"><b>'+esc(v(va))+'</b><em>'+esc(lab)+'</em><b>'+esc(v(vh))+'</b></div>';
  let tabs='';
  if(on){ const qrow=(ha,fallback)=>{ const r=S&&S.ls?S.ls.find(x=>x.ha===ha):null; return r?r.ls:(fallback||[]); }; const qa=qrow('away',g.als)||[], qh=qrow('home',g.hls)||[]; const nq=Math.max(qa.length,qh.length);
    const t1=nq?'<div class="dc-tb">'+head('SCORING')+Array.from({length:nq},(_,i)=>row(qa[i],i<4?['1ST QTR','2ND QTR','3RD QTR','4TH QTR'][i]:'OT'+(i>4?i-3:''),qh[i])).join('')+'</div>':'';
    let t2=''; if(S&&S.teams&&S.teams.length===2){ const st=ha=>{ const t=S.teams.find(x=>x.ha===ha); return t&&t.stats||{}; }; const A=st('away'), H=st('home'); const pc=x=>x==null||x===''?'':x+'%';
      t2='<div class="dc-tb">'+head('TEAM STATS')+row(pc(A.fgp),'FG%',pc(H.fgp))+row(A.tp,'3PT',H.tp)+row(A.reb,'REB',H.reb)+row(A.ast,'AST',H.ast)+row(A.tto||A.to,'TO',H.tto||H.to)+'</div>'; }
    if(t1||t2) tabs='<div class="dc-tbs'+(t1&&t2?'':' one')+'">'+t1+t2+'</div>'; }
  else { const one=(lab,val)=>'<div class="dc-tr one"><em>'+esc(lab)+'</em><b>'+esc(val)+'</b></div>';
    const rows=[one('TIP-OFF',kick(g)+' '+tzInfo().lbl)]; if(g.tv) rows.push(one('TV',tvShort(g.tv).toUpperCase())); if(g.spread!=null) rows.push(one('LINE',spreadStr(g,{short:true}).toUpperCase())); if(g.total!=null) rows.push(one('O/U',String(g.total)));
    tabs='<div class="dc-tbs one"><div class="dc-tb">'+head(jtDay(g))+rows.join('')+'</div></div>'; }
  /* live: the ribbon runs the latest plays, newest first (2026-10-21, Jamo); otherwise the matchup */
  const P=(g.live&&S&&S.plays||[]).slice().reverse(); const qn=n=>n>4?'OT'+(n>5?n-4:''):'Q'+n;
  const playTxt=p=>qn(p.per)+' '+(p.clk||'')+' · '+String(p.text||'').replace(/\s+/g,' ').trim().toUpperCase()+(p.as!=null&&p.hs!=null?' · '+a.ab+' '+p.as+' '+h.ab+' '+p.hs:'');
  const last=g.live?gpHTML(g, S):'';
  /* the ribbon opens on where the game stands now (the same clock and score as the board), then the plays, newest first */
  const ribbon=P.length?['● LIVE · '+a.ab+' '+g.as+' '+h.ab+' '+g.hs+(C?' · '+C.per+(C.clk?' '+C.clk:''):'')].concat(P.slice(0,12).map(playTxt)).join('   ★   '):[g.live?'● LIVE':g.played?'FINAL':jtDay(g), a.disp.toUpperCase()+' AT '+h.disp.toUpperCase(), (g.venue||'').toUpperCase(), g.tv?tvShort(g.tv).toUpperCase():'', g.spread!=null?spreadStr(g,{short:true}).toUpperCase():'', g.total!=null?'O/U '+g.total:''].filter(Boolean).join('   ★   ');
  /* the fascia names the arena; the schedule often leaves it blank, so the Jazz's home falls back to the Delta Center and others to the home team */
  const venue=(g.venue||(h.ab==='UTAH'?'Delta Center':'')||(h.other?'':h.full)||h.disp||'').toUpperCase();
  return '<section class="jt dcj'+(g.live?' is-live':'')+'" style="--br:'+uiColor(br)+';--ca:'+ca+';--ch:'+ch+'" aria-label="Scoreboard: '+esc(a.disp)+' '+(on?g.as:'')+', '+esc(h.disp)+' '+(on?g.hs:'')+(g.live&&C?', '+esc(C.per)+(C.clk?' '+esc(C.clk):''):g.played?', final':'')+'">'
    +'<div class="dc-rig" aria-hidden="true"><i></i><i></i></div>'
    +'<div class="dc-box"><div class="dc-wing l" aria-hidden="true">'+sbPlate(br,'dc-wl')+'</div><div class="dc-scr">'+vid+bug+tabs+'</div><div class="dc-wing r" aria-hidden="true">'+sbPlate(br,'dc-wl')+'</div></div>'
    +(venue?'<div class="dc-fas">'+esc(venue)+'</div>':'')
    +(last?'<div class="dc-under">'+last+'</div>':'')
    +'<div class="jt-ribbon dc-rib" aria-hidden="true"><div class="jt-marq"><span>'+esc(ribbon)+'</span><span>'+esc(ribbon)+'</span></div></div></section>'; }
/* while the game is live, check the summary every 20 seconds and redraw the board when a new play comes in */
/* 11-29 (Jamo: "Fix this here. Add box score to game night for the Jazz and a good live graphic of last play"):
   - the scoreboard feed (every 30 s, g.clk) and the game summary (every 20 s, plays + box score) run on their own clocks, so one
     is often a few plays behind the other. The board now only takes the summary's score and clock when the summary is further
     into the game (gnProg compares them); the last-play graphic carries the play's own time, and says how far behind it is.
   - the status strip no longer pairs the clock with an older play ("Q3 16.8 · <a play from 0:34>").
   - every 20 s the board (on a new play), the status strip and the box score are refreshed together. */
function gnProg(per, clk){ per=+per||0; if(!per) return -1; const s=String(clk||''); const m=/(\d+):(\d+(?:\.\d+)?)/.exec(s)||/(?:^|\s)(\d+(?:\.\d+)?)(?:\s|$)/.exec(s);
  const len=per>4?300:720, left=m?(m[2]!=null&&/:/.test(m[0])?(+m[1])*60+(+m[2]):+m[1]):(/end|half/i.test(s)?0:len);
  return (per>4?2880+(per-5)*300:(per-1)*720)+(len-Math.min(len,left)); }
function gnProgOf(g){ const c=String(g.clk||''); const q=/(\d)(?:st|nd|rd|th)\b/i.exec(c)||/\bQ(\d)\b/i.exec(c); const ot=/(\d)?\s*OT\b/i.exec(c); const per=ot?4+(+ot[1]||1):q?+q[1]:(/half/i.test(c)?2:(+g.per||0)); return gnProg(per, c); }
function gnRefresh(g){ const S=NL_SUM[g.id]&&NL_SUM[g.id].j; if(!S) return;
  const pb=(S.pbp&&S.pbp.length?S.pbp:S.plays||[]), p=pb[pb.length-1];
  if(p&&gnProg(p.per,p.clk)>gnProgOf(g)){ const la=S.ls&&S.ls.find(x=>x.ha==='away'), lh=S.ls&&S.ls.find(x=>x.ha==='home'); if(la&&lh&&la.s!==''&&lh.s!==''){ g.as=+la.s; g.hs=+lh.s; } if(S.det) g.clk=S.det; }
  const KEEP=uiSnap(), y0=window.scrollY; const el=document.querySelector('.jt'); const k=p?p.per+'|'+p.clk+'|'+(p.tx||p.text):''; const cur=el&&el.querySelector('.gp');
  if(el&&el.isConnected&&(!cur||cur.dataset.k!==k)) el.outerHTML=jtHTML(g);
  const nw=document.querySelector('.gn-now'); if(nw&&nw.isConnected) nw.outerHTML=gnNowHTML(g);
  gnBoxPut(g); uiRestore(KEEP,y0); }
setInterval(()=>{ const m=(location.hash||'').match(/^#\/gamenight\/([^\/#?]+)/); const g=m&&GI[dec(m[1])]; if(!g||!g.live||document.hidden||!document.querySelector('.jt')) return; nlFetch(g).then(()=>gnRefresh(g)); }, 20e3);
/* ---------- the last play, as a graphic ----------
   Which team, what kind of play (a three, a dunk, a miss, a foul, a sub...), the play's own time, the points and the score after it.
   A new play sweeps in in the team's color; a scoring play gets a burst. The last four plays sit under it, newest first. */
const GP_KIND=[[/makes .*(three point|3-pt|3pt)|three point .*makes/i,'3-POINTER','sc3'],[/dunk/i,'DUNK','sc'],[/makes .*free throw|free throw .*makes/i,'FREE THROW','sc1'],[/makes/i,'BUCKET','sc'],[/block/i,'BLOCK','d'],[/steal/i,'STEAL','d'],[/misses/i,'MISS','mi'],[/rebound/i,'REBOUND','d'],[/turnover|bad pass|lost ball|travel|offensive foul|out of bounds/i,'TURNOVER','to'],[/foul/i,'FOUL','f'],[/enters the game|subbing/i,'SUB','q'],[/timeout/i,'TIMEOUT','q'],[/^end of|end of (the )?(1st|2nd|3rd|4th|quarter|half|game)/i,'END OF PERIOD','q'],[/jump ball/i,'JUMP BALL','q']];
function gpKind(p){ const tx=String(p.tx||p.text||''); for(const [re,lab,cls] of GP_KIND) if(re.test(tx)) return {lab, cls:(p.mi&&cls!=='mi')?'mi':cls}; return p.pt?{lab:'BUCKET',cls:'sc'}:{lab:'PLAY',cls:'q'}; }
let GP_LAST='';
function gpHTML(g, S){ const pb=S&&(S.pbp&&S.pbp.length?S.pbp:S.plays)||[]; const p=pb[pb.length-1]; if(!p) return '';
  const a=team(g.away), h=team(g.home), qn=n=>n>4?'OT'+(n>5?n-4:''):'Q'+n; const side=p.ha==='a'||p.ha==='h'?p.ha:''; const t=side?(side==='a'?a:h):null;
  const col=t?(side==='a'?sbCardColor(a):sbCardColor(h)):'#8a93a6'; const K=gpKind(p); const tx=String(p.tx||p.text||'').replace(/^\s*\(\d{1,2}:\d{2}\)\s*/,'').replace(/\s+/g,' ').trim();
  const k=p.per+'|'+p.clk+'|'+(p.tx||p.text), fresh=GP_LAST&&GP_LAST!==k; GP_LAST=k;
  const behind=gnProgOf(g)-gnProg(p.per,p.clk); const C=jtClock(g); const lag=behind>=6?'<span class="gp-lag">clock now '+esc(C.per+(C.clk?' '+C.clk:''))+'</span>':'';
  const sc=(p.as!=null&&p.hs!=null)?'<div class="gp-score"><span class="'+(side==='a'?'on':'')+'">'+esc(a.ab)+' <b>'+esc(String(p.as))+'</b></span><span class="'+(side==='h'?'on':'')+'">'+esc(h.ab)+' <b>'+esc(String(p.hs))+'</b></span></div>':'';
  const recent=pb.slice(-5,-1).reverse().map(q=>{ const qs=q.ha==='a'?a:q.ha==='h'?h:null, qk=gpKind(q); return '<li class="'+qk.cls+'">'+(qs?sbPlate(qs,'gp-ml'):'<i class="gp-ml none"></i>')+'<span class="gp-mt">'+esc(qn(q.per)+' '+(q.clk||''))+'</span><span class="gp-mx">'+esc(String(q.tx||q.text||'').replace(/^\s*\(\d{1,2}:\d{2}\)\s*/,'').replace(/\s+/g,' ').trim())+'</span>'+(q.pt?'<b>+'+q.pt+'</b>':'')+'</li>'; }).join('');
  /* 11-30 (Jamo: "Enhance the feel and graphics"): momentum - each scoring play in the window as a bar in its team's color
     (height = points; Jazz-side above the line, the other team below), and the run going on now */
  const ev=[]; let pv=null; pb.forEach(q=>{ if(q.as==null||q.hs==null) return; const x=+q.as, y=+q.hs; if(pv){ if(x>pv.a) ev.push(['a',x-pv.a]); if(y>pv.h) ev.push(['h',y-pv.h]); } pv={a:x,h:y}; });
  let run=null; if(ev.length){ const sd=ev[ev.length-1][0]; let pts=0; for(let i=ev.length-1;i>=0&&ev[i][0]===sd;i--) pts+=ev[i][1]; if(pts>=6) run={sd,pts}; }
  const us=favAb(), up=(h.ab===us)?'h':(a.ab===us)?'a':'h'; let cA=sbCardColor(a), cH=sbCardColor(h);
  { const x=hexRgb(cA), y=hexRgb(cH); if(!x||!y||Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])<110){ const o=up==='a'?h:a, alt=o.alt&&hexRgb(o.alt)?o.alt:'#9aa4b5'; if(up==='a') cH=alt; else cA=alt; } }   /* two purple teams (Suns, Jazz): the other team takes its second color */
  const bars=ev.slice(-24).map(([sd,n])=>'<i class="'+(sd===up?'u':'d')+'" style="--b:'+(sd==='a'?cA:cH)+';--n:'+Math.min(3,n)+'"></i>').join('');
  const mom=ev.length>=3?'<div class="gp-mo"><div class="gp-mo-h"><span>Momentum</span>'+(run?'<b style="--rc:'+(run.sd==='a'?cA:cH)+'">'+esc((run.sd==='a'?a:h).disp)+' on a '+run.pts+'-0 run</b>':'<em>last '+Math.min(24,ev.length)+' scores</em>')+'</div><div class="gp-mo-bars" aria-hidden="true">'+bars+'</div><div class="gp-mo-k"><span>'+esc((up==='a'?a:h).ab)+' ▲</span><span>▼ '+esc((up==='a'?h:a).ab)+'</span></div></div>':'';
  return '<div class="gp '+K.cls+(fresh?' gp-new':'')+'" data-k="'+esc(k)+'" style="--tc:'+col+'"><div class="gp-card">'
    +'<div class="gp-l">'+(t?sbPlate(t,'gp-lg'):'<i class="gp-lg none"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg></i>')   /* 12-23: a play that belongs to no team (end of a quarter, a timeout) shows a clock, not an empty circle */+(p.pt?'<span class="gp-pts">+'+p.pt+'</span>':'')+'</div>'
    +'<div class="gp-m"><div class="gp-k"><span class="gp-tag">'+esc(K.lab)+'</span><span class="gp-t">'+esc(qn(p.per)+' '+(p.clk||''))+'</span>'+lag+'</div><div class="gp-tx">'+(t?'<b>'+esc(t.disp)+'</b> · ':'')+esc(tx)+'</div>'+sc+'</div>'
    +'</div>'+mom+(recent?'<ol class="gp-rec" aria-label="The plays before it">'+recent+'</ol>':'')+'</div>'; }
/* ---------- the box score on game night: the game page's live box score, built from the same summary ---------- */
function gnBoxPut(g){ if(!(g.live||g.played)) return; const S=NL_SUM[g.id]&&NL_SUM[g.id].j; if(S&&typeof liveBoxFromSummary==='function') liveBoxFromSummary(g, S);
  if(typeof boxScoreHTML!=='function') return; let html=''; try{ html=boxScoreHTML(g); }catch(e){ return; } if(!html) return;
  /* 11-30: your team's table first */
  { const us=favAb(); if(us===g.home){ const i=html.indexOf('<div class="grid bxgrid">'); if(i>=0){ const parts=html.slice(i+25).split('<div class="card bxteam">'); if(parts.length===3){ const tail=parts[2], j=tail.lastIndexOf('</div></div></div>'); if(j>=0){ const homeCard=tail.slice(0,j+12), rest=tail.slice(j+12); html=html.slice(0,i+25)+parts[0]+'<div class="card bxteam">'+homeCard+'<div class="card bxteam">'+parts[1]+rest; } } } } }
  html=html.replace(/<div class="card" style="margin-bottom:12px"><div class="hd"><h3>Scoring<\/h3><\/div><div class="bd">[\s\S]*?<\/div><\/div>/,'');   /* the jumbotron already has the quarter scores */
  const old=view.querySelector('.gn-box'); const box='<div class="gn-box">'+html+'</div>';
  if(old){ if(old.dataset.h!==String(html.length)+'|'+g.as+'|'+g.hs){ const op=[...old.querySelectorAll('details')].map(d=>d.open); old.outerHTML=box; const nb=view.querySelector('.gn-box'); nb.dataset.h=String(html.length)+'|'+g.as+'|'+g.hs; [...nb.querySelectorAll('details')].forEach((d,i)=>{ if(op[i]) d.open=true; }); } return; }
  const at=view.querySelector('.gn-links')||view.querySelector('.gn-now'); if(!at) return; at.insertAdjacentHTML('afterend', box); const nb=view.querySelector('.gn-box'); if(nb) nb.dataset.h=String(html.length)+'|'+g.as+'|'+g.hs; }
{ const _gn=renderGameNight; renderGameNight=function(id){ _gn(id); const m=(location.hash||'').match(/^#\/gamenight\/([^\/#?]+)/); const g=m&&GI[dec(m[1])]; if(!g) return; const hero=view.querySelector('.gn-hero'); if(!hero) return;
    /* the jumbotron carries the line score, so the separate "Score by quarter" card goes */
    { const sq=[...view.querySelectorAll('.card')].find(c=>{ const t=c.querySelector('.hd h3'); return t&&/^Score by quarter/.test(t.textContent); }); if(sq){ const gp=sq.parentElement; sq.remove(); if(gp&&gp.classList.contains('g2')) gp.classList.remove('g2'); } }
    hero.outerHTML=jtHTML(g); if((g.live||g.played)&&typeof nlFetch==='function'){ const had=!!(NL_SUM[g.id]&&NL_SUM[g.id].j); if(g.live&&!had){ const w=view.querySelector('.jt'); if(w) w.classList.add('jt-wait'); }   /* 12-30: room for the line score and last play until they arrive (hubbar.html) */ nlFetch(g).then(()=>{ if(had&&!g.live) return; const el=view.querySelector('.jt'); const m2=(location.hash||'').match(/^#\/gamenight\/([^\/#?]+)/); if(el&&m2&&dec(m2[1])===g.id) el.outerHTML=jtHTML(g); setTimeout(sbStart,0); }); } setTimeout(sbStart,0); }; }
/* the Leaders card under the jumbotron fills from the live box score instead of waiting for the nightly data */
function jtLeaders(g){ const S=NL_SUM[g.id]&&NL_SUM[g.id].j; const card=[...view.querySelectorAll('.card')].find(c=>{ const t=c.querySelector('.hd h3'); return t&&t.textContent.trim()==='Leaders'; }); if(!S||!S.players||!card) return;
  const bd=card.querySelector('.bd'); if(!bd||!/once the box score/.test(bd.textContent)) return; const lines=nlLines([g]); if(!lines.length) return;
  const side=ab=>{ const L=lines.filter(x=>x.ab===ab); const top=k=>L.slice().sort((a,b)=>b[k]-a[k])[0]; const row=(k,lab)=>{ const p=top(k); return p&&p[k]>0?'<div class="jt-ld"><span class="dim">'+lab+'</span> <b>'+esc(p.n)+'</b> '+p[k]+'</div>':''; };
    return '<div><div class="mini" style="font-weight:700;margin-bottom:4px">'+esc(team(ab).disp)+'</div>'+row('PTS','PTS')+row('REB','REB')+row('AST','AST')+'</div>'; };
  bd.innerHTML=side(g.away)+side(g.home); }
{ const _gn2=renderGameNight; renderGameNight=function(id){ _gn2(id); const m=(location.hash||'').match(/^#\/gamenight\/([^\/#?]+)/); const g=m&&GI[dec(m[1])]; if(!g||!(g.live||g.played)) return; jtLeaders(g); nlFetch(g).then(()=>jtLeaders(g)); }; }
/* Game night “now” strip (2026-11-24): clock · last play · hub win % · top scorer; TV mode cycles focus panels */
function gnNowHTML(g){ if(!g) return ''; const a=team(g.away), h=team(g.home);
  const us=[g.home,g.away].indexOf(favAb())>=0?favAb():g.home; const w=typeof gnWin==='function'?gnWin(g):{pHome:proj(g).pHome}; const pUs=us===g.home?w.pHome:1-w.pHome; const winPct=Math.round(pUs*1000)/10;
  const C=g.live||g.played?jtClock(g):null; const S=NL_SUM[g.id]&&NL_SUM[g.id].j; const P=(g.live&&S&&S.plays||[]).slice().reverse(); const last=P[0]?String(P[0].text||'').replace(/\s+/g,' ').trim():'';
  let top=''; if(S&&S.players&&typeof nlLines==='function'){ const lines=nlLines([g]); const mine=lines.filter(x=>x.ab===us).sort((x,y)=>y.PTS-x.PTS)[0]; if(mine&&mine.PTS>0) top=mine.n+' '+mine.PTS+' PTS'; }
  const lp=P[0], lpAt=lp?(lp.per>4?'OT'+(lp.per>5?lp.per-4:''):'Q'+lp.per)+' '+(lp.clk||''):'';
  const sit=g.played?'Final'+(g.ot?' / OT':'') : g.live?(esc(C.per)+(C.clk?' '+esc(C.clk):'')+' · '+(g.as===g.hs?'tied '+g.as+'-'+g.hs:esc(team(g.as>g.hs?g.away:g.home).disp)+' by '+Math.abs(g.as-g.hs))) : esc(fmtDate(g.date))+' · '+esc(kick(g));
  const chips=[];
  if(g.live) chips.push('<span class="chip live"><span class="pill-live">LIVE</span> '+esc(C.per)+(C.clk?' '+esc(C.clk):'')+'</span>');
  else if(g.played) chips.push('<span class="chip">Final</span>');
  else chips.push('<span class="chip">'+esc(fmtDate(g.date))+' · '+esc(kick(g))+'</span>');
  if(g.played){ const won=(us===g.home?g.hs:g.as)>(us===g.home?g.as:g.hs); chips.push('<span class="chip win">'+esc(team(us).disp)+' '+(won?'won':'lost')+'</span>'); }
  else chips.push('<span class="chip win">Hub: '+esc(team(us).disp)+' '+pct(pUs)+'</span>');
  if(last) chips.push('<span class="chip">'+esc(lpAt)+' · '+esc(last.slice(0,56))+'</span>');
  if(top) chips.push('<span class="chip hot">'+esc(top)+'</span>');
  const playTxt=last?lpAt+' · '+last:(g.live?'Waiting on the next play…':g.played?'Final':'Tip-off still ahead');
  const winTxt=g.played?((us===g.home?g.hs:g.as)>(us===g.home?g.as:g.hs)?esc(team(us).disp)+' won':esc(team(us).disp)+' lost'):(esc(team(us).disp)+' '+winPct+'% to win');
  const panels=[
    '<div class="gn-now-panel on" data-k="sit"><span>'+sit+'</span><small>Situation</small></div>',
    '<div class="gn-now-panel" data-k="play"><span>'+esc(playTxt)+'</span><small>Last play</small></div>',
    '<div class="gn-now-panel" data-k="win"><span>'+winTxt+'</span><small>'+(g.played?'Final':(w.live?'Live estimate':'Hub win chance'))+'</small></div>'
  ];
  if(top) panels.push('<div class="gn-now-panel" data-k="lead"><span>'+esc(top)+'</span><small>Top scorer · '+esc(team(us).disp)+'</small></div>');
  return '<div class="gn-now" role="status"><div class="gn-now-focus">'+panels.join('')+'</div><div class="gn-now-chips">'+chips.join('')+'</div></div>'; }
{ const _gnNow=renderGameNight; renderGameNight=function(id){ _gnNow(id); const m=(location.hash||'').match(/^#\/gamenight\/([^\/#?]+)/); const g=(id&&GI[id])||(m&&GI[dec(m[1])]); if(!g) return; if(view.querySelector('.gn-now')) return;
    const jt=view.querySelector('.jt'); const wp=view.querySelector('.gn-wp');
    if(jt) jt.insertAdjacentHTML('afterend', gnNowHTML(g));
    else if(wp) wp.insertAdjacentHTML('beforebegin', gnNowHTML(g));
    gnBoxPut(g);
    if((g.live||g.played)&&typeof nlFetch==='function') nlFetch(g).then(()=>{ const el=view.querySelector('.gn-now'); if(el&&el.isConnected) el.outerHTML=gnNowHTML(g); gnBoxPut(g); }); }; }

/* ---------- Game night, livelier (2026-12-04, Jamo: "Improve and lighten up Utah Jazz Gamenight page" then "liven up") ----------
   - Fewer repeats: the "now" chip strip and the scrolling ribbon said the same score, clock, last play and win chance as the
     scoreboard and the win card; they stay for TV mode only (gameday.js cycles the strip's panels there).
   - Two colors that can be told apart: same-colored teams (Suns and Jazz, both purple) give the other team its second color
     in the win bar, the tale of the tape and the starting fives, as the momentum strip already did.
   - Before tip-off: a tale of the tape in team colors, players to watch with headshots, both starting fives as a graphic
     (a player listed Out is skipped for the next healthy one at his spot), and this season's meetings.
   - After the final: a banner in the winner's colors.
   No endless animations: bars fill once as the page draws, then everything sits still. */
function gnPair(a, h, us){ let ca=sbCardColor(a), ch=sbCardColor(h); const x=hexRgb(ca), y=hexRgb(ch);
  if(!x||!y||Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])<110){ const o=us===h.ab?a:h; const alt=o.alt&&hexRgb(o.alt)?o.alt:'#8a94a6'; if(o===a) ca=alt; else ch=alt; }
  return [ca, ch]; }
function gnInk(c){ const r=hexRgb(c); return r&&lum(r)>0.45?'#111':'#fff'; }
function gnHurt(ab, p){ const i=injOf(ab, p.n); return i&&/^(Out|Out For Season|Doubtful|Suspension)$/i.test(i.status)?i:null; }
function gnFive(ab){ const d=depthOf(ab); if(!d) return []; const used=new Set(), out=[];
  d.forEach(x=>{ let pick=null, skipped=null; for(const p of x.players){ if(used.has(p.id)) continue; if(gnHurt(ab,p)){ if(!skipped) skipped=p; continue; } pick=p; break; }
    if(pick){ used.add(pick.id); out.push(Object.assign({slot:x.pos, for:skipped}, pick)); } });
  return out; }
function gnTapeHTML(g, us){ const a=team(g.away), h=team(g.home); if(a.other||h.other) return ''; const sa=stats(a.ab), sh=stats(h.ab); if(!sa.gp&&!sh.gp) return ''; const [ca,ch]=gnPair(a,h,us);
  const n1=v=>v==null?'—':(Math.round(v*10)/10).toFixed(1), sg=v=>v==null?'—':(v>0?'+':'')+(Math.round(v*10)/10).toFixed(1);
  const lw=s=>{ const m=/^(\d+)-(\d+)$/.exec(s.l10||''); return m?+m[1]/((+m[1]+ +m[2])||1):null; };
  const rows=[
    ['Record', recStr(a.ab), recStr(h.ab), sa.pct, sh.pct, 1],
    ['Last 10', sa.l10, sh.l10, lw(sa), lw(sh), 1],
    ['Streak', sa.streak, sh.streak, null, null, 0],
    ['Points per game', n1(sa.ppg), n1(sh.ppg), sa.ppg, sh.ppg, 1],
    ['Allowed per game', n1(sa.oppg), n1(sh.oppg), sa.oppg, sh.oppg, -1],
    ['Point margin', sg(sa.margin), sg(sh.margin), sa.margin, sh.margin, 1],
    ['On the road / at home', sa.aw+'-'+sa.al, sh.hw+'-'+sh.hl, (sa.aw+sa.al)?sa.aw/(sa.aw+sa.al):null, (sh.hw+sh.hl)?sh.hw/(sh.hw+sh.hl):null, 1],
    ['Power rating', 'No. '+a.prank, 'No. '+h.prank, -a.prank, -h.prank, 1]];
  const bar=(va,vh,dir)=>{ if(va==null||vh==null||!dir) return '<div class="gt-bar none"></div>'; let A=va, H=vh; if(dir<0){ A=-va; H=-vh; } const lo=Math.min(A,H), off=lo<0?-lo+1e-9:0; A+=off; H+=off; const tot=(A+H)||1; const fa=Math.max(8,Math.min(92,A/tot*100));
    return '<div class="gt-bar"><i style="width:'+fa.toFixed(1)+'%;background:'+ca+'"></i><i style="width:'+(100-fa).toFixed(1)+'%;background:'+ch+'"></i></div>'; };
  const better=(va,vh,dir)=>va==null||vh==null||!dir||va===vh?'':((dir>0?va>vh:va<vh)?'a':'h');
  return '<section class="gt card" style="--ca:'+ca+';--ch:'+ch+'"><div class="gt-hd"><span>'+sbPlate(a,'gt-lg')+esc(a.disp)+'</span><em>Tale of the tape</em><span>'+esc(h.disp)+sbPlate(h,'gt-lg')+'</span></div>'
    +rows.map(r=>{ const b=better(r[3],r[4],r[5]); const sk=v=>r[0]==='Streak'?(/^W/.test(v)?' sw':/^L/.test(v)?' sl':''):''; return '<div class="gt-r"><b class="'+(b==='a'?'up':'')+sk(r[1])+'">'+esc(String(r[1]))+'</b><div class="gt-m"><em>'+esc(r[0])+'</em>'+bar(r[3],r[4],r[5])+'</div><b class="'+(b==='h'?'up':'')+sk(r[2])+'">'+esc(String(r[2]))+'</b></div>'; }).join('')+'</section>'; }
function gnWatchHTML(g, us){ const a=team(g.away), h=team(g.home); if(!HAS_CUR_PS) return ''; const [ca,ch]=gnPair(a,h,us);
  const pick=t=>(ROST[t.ab]||[]).map(p=>({p, s:psById(p.id)})).filter(x=>x.s&&x.s.gp>=3&&!gnHurt(t.ab,x.p)).sort((x,y)=>y.s.pts-x.s.pts).slice(0,2);
  const card=(t,x,c)=>{ const i=injOf(t.ab,x.p.n); const face='<span class="gw-no">'+esc(x.p.no||'')+'</span>'+(x.p.hs?'<img src="https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/'+esc(x.p.id)+'.png&w=160&h=116" alt="" loading="lazy">':'');   /* the jersey number sits under the photo, so a missing photo still shows something */
    return '<a class="gw" href="#/player/'+enc(t.ab)+'/'+enc(x.p.n)+'" style="--tc:'+c+'"><span class="gw-face">'+face+'</span><span class="gw-t"><span class="gw-n">'+esc(x.p.n)+'</span><span class="gw-sub">'+esc(t.disp)+' · '+esc(x.p.pos||'')+(x.p.no?' · #'+esc(x.p.no):'')+(i?' · <i class="gw-q">'+esc(i.status)+'</i>':'')+'</span></span><span class="gw-big"><b>'+num1(x.s.pts)+'</b><small>PPG</small></span><span class="gw-mini">'+num1(x.s.reb)+' reb · '+num1(x.s.ast)+' ast'+(x.s.tpm?' · '+num1(x.s.tpm)+' 3PM':'')+'</span></a>'; };
  const L=[[a,ca],[h,ch]].flatMap(([t,c])=>t.other?[]:pick(t).map(x=>card(t,x,c))); if(!L.length) return '';
  return '<div class="sec"><h2>Players to watch</h2><span class="muted">each team’s top scorers who are expected to play</span></div><div class="gw-grid">'+L.join('')+'</div>'; }
function gnFivesHTML(g, us){ const a=team(g.away), h=team(g.home); const [ca,ch]=gnPair(a,h,us);
  const side=(t,c)=>{ const F=gnFive(t.ab); if(!F.length) return ''; return '<div class="g5" style="--tc:'+c+';--ti:'+gnInk(c)+'"><div class="g5-hd">'+sbPlate(t,'gt-lg')+'<b>'+esc(t.disp)+'</b><a class="mini" href="#/team/'+enc(t.ab)+'#s-depth">depth chart</a></div><div class="g5-row">'
    +F.map(p=>{ const s=psById(p.id); const q=injOf(t.ab,p.n); return '<a class="g5-p" href="#/player/'+enc(t.ab)+'/'+enc(p.n)+'"><span class="g5-no">'+esc(p.no||'?')+'</span><span class="g5-n">'+esc(String(p.n).split(' ').slice(-1)[0])+'</span><span class="g5-s">'+esc(p.slot)+(s?' · '+num1(s.pts):'')+'</span>'+(q?'<span class="g5-q">'+esc(q.status)+'</span>':'')+'</a>'; }).join('')+'</div>'
    +(F.some(p=>p.for)?'<div class="g5-note">'+F.filter(p=>p.for).map(p=>esc(p.n)+' in for '+esc(p.for.n)+' (out)').join(' · ')+'</div>':'')+'</div>'; };
  const A=side(a,ca), H=side(h,ch); if(!A&&!H) return '';
  return '<div class="sec"><h2>Starting fives</h2><span class="muted">projected from each depth chart; anyone listed out is skipped</span></div><div class="g5-wrap">'+A+H+'</div>'; }
function gnSeriesHTML(g){ const a=team(g.away), h=team(g.home); const M=G.filter(x=>x.id!==g.id&&!x.pre&&((x.home===a.ab&&x.away===h.ab)||(x.home===h.ab&&x.away===a.ab))).sort(byTip); if(!M.length) return '';
  return '<div class="gs"><span class="gs-k">This season</span>'+M.map(x=>{ if(!x.played) return '<a class="gs-g" href="#/game/'+enc(x.id)+'">'+esc(fmtDate(x.date))+' · '+(x.home===h.ab?'at '+esc(h.disp):'at '+esc(a.disp))+'</a>'; const w=x.hs>x.as?x.home:x.away;
    return '<a class="gs-g" href="#/game/'+enc(x.id)+'"><b>'+esc(team(w).disp)+'</b> '+Math.max(x.hs,x.as)+'-'+Math.min(x.hs,x.as)+' <span class="dim">'+esc(fmtDate(x.date))+'</span></a>'; }).join('')+'</div>'; }
function gnFinalHTML(g, us){ if(!g.played) return ''; const a=team(g.away), h=team(g.home); const W=g.hs>g.as?h:a, L=W===h?a:h; const won=W.ab===us; const c=sbCardColor(W);
  return '<div class="gf'+(won?' won':'')+'" style="--tc:'+c+'"><span class="gf-k">Final'+(g.ot?' / '+(g.ot>1?g.ot:'')+'OT':'')+'</span><b>'+(won?esc(W.disp)+' win!':esc(W.disp)+' win')+'</b><span class="gf-s">'+Math.max(g.hs,g.as)+'-'+Math.min(g.hs,g.as)+' over '+esc(L.disp)+'</span></div>'; }
{ const _gnFun=renderGameNight; renderGameNight=function(id){ _gnFun(id); const m=(location.hash||'').match(/^#\/gamenight\/([^\/#?]+)/); const g=(id&&GI[id])||(m&&GI[dec(m[1])]); if(!g||view.querySelector('.gt, .gf, .gw-grid, .g5-wrap')) return;
  const a=team(g.away), h=team(g.home); const us=[g.home,g.away].indexOf(favAb())>=0?favAb():g.home; const [ca,ch]=gnPair(a,h,us);
  try{ /* the win bar in two colors that can be told apart */
    const spans=view.querySelectorAll('.gn-wp .gn-bar span'); if(spans.length===2){ spans[0].style.background=ca; spans[0].style.color=gnInk(ca); spans[1].style.background=ch; spans[1].style.color=gnInk(ch); }
    const wp=view.querySelector('.gn-wp'); const links=view.querySelector('.gn-links');
    if(g.played){ const top=view.querySelector('.jt, .gn-hero'); if(top) top.insertAdjacentHTML('afterend', gnFinalHTML(g, us)); if(wp) wp.hidden=true; }   /* the banner says who won; the win card would say it again */
    const ser=gnSeriesHTML(g); if(ser&&wp) wp.insertAdjacentHTML('afterend', ser);
    if(!g.live&&!g.played){ const at=links||wp; const extra=gnTapeHTML(g,us)+gnWatchHTML(g,us); if(at&&extra) at.insertAdjacentHTML('afterend', extra);
      /* the starting fives graphic replaces the two text cards */
      const sec=[...view.querySelectorAll('.sec')].find(s=>/Projected starters/.test(s.textContent)); const five=gnFivesHTML(g,us);
      if(sec&&five){ const grid=sec.nextElementSibling; if(grid&&grid.classList.contains('grid')) grid.remove(); sec.outerHTML=five; } }
  }catch(e){ console.warn('game night extras', e); } }; }
/* ---------- NBA layout pass (2026-10-21, Jamo picked 2, 3, 4, 5 and 6 from the list of NBA ideas). This part holds:
   2. a calmer home page: "Games to watch" shows its best three and the rooting guide its top three rows, the rest one tap away
   4. a bottom tab bar on phones (Scores, Jazz, Standings, Players, More) - the top row of section tabs steps aside for it
   5. the West race on the Standings page: the Jazz's conference as a ladder with the top-six, play-in and lottery lines
      drawn in, and how far the Jazz are from each line
   6. young-core trend lines on the Jazz page: each young player's points and minutes week by week (last season by month
      until this season is three weeks old), from youngcore.json (fetch_youngcore.mjs)
   (3, live plays on the jumbotron ribbon, is in p2jumbo.js) ---------- */

/* 2. home page trims */
function hmTrim(){
  const w=view.querySelector('.watchgrid'); if(w&&!w.dataset.trim){ w.dataset.trim='1'; const cards=[...w.children]; if(cards.length>3){ cards.slice(3).forEach(c=>c.classList.add('fold-hide','hm-x')); w.insertAdjacentHTML('afterend','<div class="fold-more hm-box" data-for="watch"><button type="button" class="fold-btn hm-more" aria-expanded="false" data-n="'+cards.length+'">All '+cards.length+' games to watch</button></div>'); } }
  const rl=view.querySelector('.root-card .root-list'); if(rl&&!rl.dataset.trim){ rl.dataset.trim='1'; const rows=[...rl.children]; if(rows.length>3){ rows.slice(3).forEach(c=>c.classList.add('fold-hide','hm-x')); rl.insertAdjacentHTML('beforeend','<div class="fold-more hm-box" data-for="root"><button type="button" class="fold-btn hm-more" aria-expanded="false" data-n="'+(rows.length-3)+'">'+(rows.length-3)+' more games to root for</button></div>'); } } }
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('.hm-more'); if(!b) return; const box=b.closest('.hm-box'); const list=box.dataset.for==='watch'?box.previousElementSibling:box.parentElement; if(!list) return;
  const on=b.getAttribute('aria-expanded')!=='true'; list.querySelectorAll(':scope > .hm-x').forEach(x=>x.classList.toggle('fold-hide',!on)); b.setAttribute('aria-expanded',on?'true':'false');
  b.textContent=on?'Show fewer':(box.dataset.for==='watch'?'All '+b.dataset.n+' games to watch':b.dataset.n+' more games to root for'); });
{ const _rs=renderScores; renderScores=function(d, f){ _rs(d, f); hmTrim(); setTimeout(hmTrim, 600); }; }

/* 4. bottom tab bar (phones) */
const BT_GROUP = r => (['','scores','week','gamenight','schedule','tv','lines','previews','board','game'].indexOf(r)>=0?'scores':['standings','rankings','playoffs','predict','root','cup'].indexOf(r)>=0?'standings':['players','leaders','plusminus','rookies','injuries','draft','player'].indexOf(r)>=0?'players':r==='team'?'team':'more');
const BT_ICON = {
  scores:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
  standings:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  players:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  more:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>' };
function btBuild(){ if(document.getElementById('btab')) return; const fav=favAb(); const t=team(fav);
  const item=(k,lab,href,ic)=>'<a class="bt-i" data-k="'+k+'" href="'+href+'">'+ic+'<span>'+esc(lab)+'</span></a>';
  const nav=document.createElement('nav'); nav.id='btab'; nav.className='btab'; nav.setAttribute('aria-label','NBA sections');
  nav.innerHTML=item('scores','Scores','#/scores',BT_ICON.scores)+item('team',t.nick||t.disp||fav,'#/team/'+enc(fav),'<img src="'+((logoOf(fav)||{}).icon||LOGO_BASE+'/'+fav+'.png')+'" alt="">')+item('standings','Standings','#/standings',BT_ICON.standings)+item('players','Players','#/players',BT_ICON.players)
    +'<button type="button" class="bt-i" data-k="more" aria-haspopup="dialog" aria-expanded="false">'+BT_ICON.more+'<span>More</span></button>';
  document.body.appendChild(nav); document.body.classList.add('has-btab'); btMark(); }
function btMark(){ const nav=document.getElementById('btab'); if(!nav) return; const parts=(location.hash||'#/').replace(/^#\/?/,'').split('/').map(dec); let k=BT_GROUP(parts[0]||'');
  if(k==='team') k=norm(parts[1]||'')===favAb()?'team':'more'; nav.querySelectorAll('.bt-i').forEach(a=>a.classList.toggle('on', a.dataset.k===k)); }
function btSheet(open){ let s=document.getElementById('bsheet'); const b=document.querySelector('#btab [data-k="more"]');
  if(!open){ if(s) s.hidden=true; if(b) b.setAttribute('aria-expanded','false'); return; }
  if(!s){ s=document.createElement('div'); s.id='bsheet'; s.className='bsheet'; s.setAttribute('role','dialog'); s.setAttribute('aria-label','All NBA pages'); document.body.appendChild(s); }
  const links=[...document.querySelectorAll('#nav a[data-r]')]; const seen=new Set(); const groups={scores:[],standings:[],players:[],team:[],more:[]}; const GN={scores:'Scores',standings:'Standings',players:'Players',team:'Teams',more:'More'};
  links.forEach(a=>{ const h=a.getAttribute('href'); if(seen.has(h)) return; seen.add(h); const r=a.dataset.r; const g=['teams','compare','cap','trade','uniforms','articles'].indexOf(r)>=0?'team':BT_GROUP(r); groups[g].push('<a href="'+esc(h)+'">'+esc(a.textContent.replace(/^\W+/,'').trim())+'</a>'); });
  s.innerHTML='<div class="bs-back" data-close="1"></div><div class="bs-panel"><div class="bs-grab"></div><div class="bs-h"><b>All NBA pages</b><button type="button" class="bs-x" data-close="1" aria-label="Close">&times;</button></div>'
    +Object.keys(groups).filter(k=>groups[k].length).map(k=>'<div class="bs-g"><div class="bs-gl">'+GN[k]+'</div><div class="bs-ls">'+groups[k].join('')+'</div></div>').join('')+'</div>';
  s.hidden=false; if(b) b.setAttribute('aria-expanded','true'); }
document.addEventListener('click', e=>{ const m=e.target.closest&&e.target.closest('#btab [data-k="more"]'); if(m){ const s=document.getElementById('bsheet'); btSheet(!s||s.hidden); return; }
  const s=document.getElementById('bsheet'); if(s&&!s.hidden&&(e.target.closest('[data-close]')||e.target.closest('.bs-ls a'))) btSheet(false); });
addEventListener('hashchange', ()=>{ btMark(); btSheet(false); });
/* 11-28 (smoothness): the mark goes on before the first paint - it used to arrive with the bar a moment later, so a phone drew the top tab row, then dropped it, and the whole page hopped up */
document.body.classList.add('has-btab'); setTimeout(btBuild, 0);

/* 5. the West race (Standings page) */
function wrHTML(){ const fav=favAb(); const heads=[...view.querySelectorAll('.confhead')]; let rows=null, conf='';
  heads.forEach(hd=>{ let n=hd.nextElementSibling; while(n&&!n.classList.contains('tblwrap')) n=n.nextElementSibling; if(!n) return; const tr=[...n.querySelectorAll('tbody tr[data-href^="#/team/"]')]; if(tr.some(r=>norm(dec(r.dataset.href.split('/')[2]))===fav)){ rows=tr; conf=((hd.textContent.match(/\b(Eastern|Western)\b/)||[])[1]||'Conference'); } });
  if(!rows||rows.length<10) return ''; const L=rows.map((r,i)=>{ const ab=norm(dec(r.dataset.href.split('/')[2])); const wl=(r.cells[2]&&r.cells[2].textContent.trim()||'0-0').split('-').map(Number); return {ab, seed:i+1, w:wl[0]||0, l:wl[1]||0}; });
  const me=L.find(x=>x.ab===fav); const gb=(x,y)=>((x.w-y.w)+(y.l-x.l))/2; const fmt=v=>v===0?'tied with':(Math.abs(v)%1?Math.abs(v).toFixed(1):Math.abs(v))+(v>0?' ahead of':' back of');
  const s6=L[5], s7=L[6], s10=L[9], s11=L[10]; let sum;
  if(me.seed<=6) sum='<b>'+esc(team(fav).disp)+' '+me.seed+getOrd(me.seed)+'</b> · in the top six, '+fmt(gb(me,s7))+' 7th';
  else if(me.seed<=10) sum='<b>'+esc(team(fav).disp)+' '+me.seed+getOrd(me.seed)+'</b> · in the play-in, '+fmt(gb(me,s6))+' 6th and '+fmt(gb(me,s11))+' 11th';
  else sum='<b>'+esc(team(fav).disp)+' '+me.seed+getOrd(me.seed)+'</b> · '+fmt(gb(me,s10))+' the play-in line (10th) and '+fmt(gb(me,s6))+' the top six';
  const line=(cls,txt)=>'<div class="wr-line '+cls+'"><span>'+txt+'</span></div>';
  const row=x=>'<a class="wr-row'+(x.ab===fav?' me':'')+'" href="#/team/'+enc(x.ab)+'"><span class="wr-s">'+x.seed+'</span>'+sbPlate(team(x.ab),'ow-pl')+'<span class="wr-n">'+esc(team(x.ab).disp)+'</span><span class="wr-wl">'+x.w+'-'+x.l+'</span><span class="wr-gb">'+(x.ab===fav?'—':(gb(x,me)>0?'+':gb(x,me)<0?'−':'')+(gb(x,me)===0?'even':Math.abs(gb(x,me))))+'</span></a>';
  let ladder=''; L.forEach((x,i)=>{ if(i===6) ladder+=line('po','Top six above · play-in below'); if(i===10) ladder+=line('pi','Play-in above · lottery below'); ladder+=row(x); });
  return '<div class="card wr-card" id="wr"><div class="hd"><h3>'+esc(conf)+' race</h3><span class="mini">right column: games ahead (+) or behind (−) the '+esc(team(fav).disp)+'</span></div><div class="bd"><div class="wr-sum">'+sum+'</div><div class="wr-lad">'+ladder+'</div></div></div>'; }
function getOrd(n){ const s=['th','st','nd','rd'], v=n%100; return s[(v-20)%10]||s[v]||s[0]; }
{ const _rst=renderStandings; renderStandings=function(x){ _rst(x); const html=wrHTML(); if(!html) return; const at=view.querySelector('.toolbar')||view.querySelector('.page-head'); if(at) at.insertAdjacentHTML('afterend', html); }; }

/* 6. young-core trend lines (Jazz page) */
const YCL = loadJSON('d-ycl') || {};
function ycBuckets(rows, mode){ const out=[]; const key=d=>{ if(mode==='month') return d.slice(0,7); const t=new Date(d+'T12:00:00Z'); const wd=(t.getUTCDay()+6)%7; t.setUTCDate(t.getUTCDate()-wd); return t.toISOString().slice(0,10); };
  rows.forEach(r=>{ const k=key(r[0]); let b=out[out.length-1]; if(!b||b.k!==k){ b={k, n:0, min:0, pts:0}; out.push(b); } b.n++; b.min+=r[1]; b.pts+=r[2]; }); return out.map(b=>({k:b.k, n:b.n, min:b.min/b.n, pts:b.pts/b.n})); }
function ycSpark(B){ const W=240, H=56, P=4; if(B.length<2) return ''; const mx=Math.max(10, ...B.map(b=>Math.max(b.min,b.pts))); const x=i=>P+i*(W-2*P)/(B.length-1), y=v=>H-P-(v/mx)*(H-2*P);
  const path=k=>B.map((b,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(b[k]).toFixed(1)).join(' ');
  return '<svg class="yct-sv" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true"><path d="'+path('min')+'" class="yct-min"/><path d="'+path('pts')+'" class="yct-pts"/><circle cx="'+x(B.length-1)+'" cy="'+y(B[B.length-1].pts)+'" r="3" class="yct-dot"/></svg>'; }
function ycTrendsHTML(ab){ if(!YCL.cur||ab!==YCL.team) return ''; const young=(ROST[ab]||[]).filter(p=>p.age!=null&&p.age<=23);
  const curWeeks=Math.max(0,...young.map(p=>ycBuckets(YCL.cur.p[p.id]||[],'week').length)); const mode=curWeeks>=3?'week':'month'; const src=mode==='week'?YCL.cur:YCL.prev; const SL=mode==='week'?SEASON_LABEL:PREV_LABEL;
  const mon=k=>['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+k.slice(5,7)-1];
  const cards=young.map(p=>{ const B=ycBuckets(src.p[p.id]||[], mode); if(B.length<2) return null; const lastB=B[B.length-1], prevB=B[B.length-2]; const d=lastB.pts-prevB.pts;
    const ar=Math.abs(d)<0.5?'':' <span class="'+(d>0?'pos':'neg')+'">'+(d>0?'▲':'▼')+num1(Math.abs(d))+'</span>';
    return {p, html:'<div class="yct"><div class="yct-h"><b>'+esc(p.n)+'</b><span class="mini">'+num1(lastB.pts)+' pts'+ar+' · '+Math.round(lastB.min)+' min</span></div>'+ycSpark(B)+'<div class="yct-x"><span>'+(mode==='week'?'wk of '+esc(fmtDate(B[0].k).split(', ')[1]||B[0].k):mon(B[0].k))+'</span><span>'+(mode==='week'?'wk of '+esc(fmtDate(lastB.k).split(', ')[1]||lastB.k):mon(lastB.k))+'</span></div></div>', tot:B.reduce((s,b)=>s+b.min*b.n,0)}; }).filter(Boolean).sort((a,b)=>b.tot-a.tot);
  if(!cards.length) return '';
  return '<div class="card yct-card"><div class="hd"><h3>Young core trends</h3><span class="mini">'+(mode==='week'?esc(SL)+', week by week':esc(SL)+' by month · weekly lines take over once '+esc(SEASON_LABEL)+' is three weeks old')+'</span></div><div class="bd"><div class="yct-key"><span><i class="k-pts"></i>points per game</span><span><i class="k-min"></i>minutes per game</span></div><div class="yct-grid">'+cards.map(c=>c.html).join('')+'</div></div></div>'; }
{ const _yc=youngCoreHTML; youngCoreHTML=function(ab){ const h=_yc(ab); return h?h+ycTrendsHTML(ab):h; }; }
/* ---------- Voice search source (2026-10-21, Jamo: "have a voice search option to pull up teams and players"): hands
   sports-hub/polish/voice.js this hub's teams and every rostered player (the shared file adds the mic and the matching).
   The same file serves the NBA and NFL hubs. ---------- */
window.JSH_VOICE = {
  teams: () => TEAMS.map(t => ({ n: t.full || t.disp, alt: [t.nick, t.loc, t.ab, t.loc && t.nick ? t.loc + ' ' + t.nick : ''].filter(Boolean), sub: [t.conf, t.div].filter(Boolean).join(' · '), href: '#/team/' + enc(t.ab), logo: LOGO_BASE + '/' + t.ab + '.png' })),
  players: () => Object.keys(ROST).flatMap(ab => (ROST[ab] || []).map(p => ({ n: p.n, sub: (T[ab] ? T[ab].nick || T[ab].disp : ab) + (p.pos ? ' · ' + p.pos : '') + (p.no ? ' #' + p.no : ''), href: '#/player/' + enc(ab) + '/' + enc(p.n), logo: LOGO_BASE + '/' + ab + '.png' })))
};
/* ar:start - hand-written game articles ("Jamo's preview" / "Jamo's recap"), shared by the NFL and NBA hubs
   (the college hub has the same code inline). Data: d-articles, built by sports-hub/articles/articles.pl from
   <hub>/articles/<game id>.json + .md (preview) and <game id>.recap.json + .md (recap). A json "label" renames the
   card ("week ahead"). A played game shows the recap first and the preview folded up underneath. */
const ARTICLES = loadJSON('d-articles') || {};
Object.keys(ARTICLES).forEach(k=>{ const a=ARTICLES[k].preview||{}; if(a.angle||a.pick) PREVIEWS[k]=Object.assign({}, PREVIEWS[k]||{}, a.angle?{angle:a.angle}:{}, a.pick?{pick:a.pick}:{}); });
function articleCardHTML(ar,kind,folded){ if(!ar||!ar.body) return '';
  const inl=s=>esc(s).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g,'$1<i>$2</i>');
  const blk=b=>{ b=b.trim(); if(!b) return ''; if(b.startsWith('## ')) return '<h4>'+inl(b.slice(3))+'</h4>'; if(/^- /.test(b)) return '<ul>'+b.split('\n').filter(l=>l.trim()).map(l=>'<li>'+inl(l.replace(/^- /,''))+'</li>').join('')+'</ul>'; return '<p>'+inl(b).replace(/\n/g,'<br>')+'</p>'; };
  const bl=ar.body.split(/\n{2,}/).filter(b=>b.trim()); const n=0; /* teasers (Jamo, 2026-10-21: less on the page): headline and dek, the whole piece one tap away */
  const head=bl.slice(0,n).map(blk).join(''), rest=bl.slice(n).map(blk).join(''); const word=ar.label||(kind==='recap'?'recap':'preview');
  return '<div class="card ar'+(kind==='recap'?' ar-recap':'')+(folded?' ar-folded':'')+'"><div class="hd"><h3>Jamo\'s '+esc(word)+'</h3>'+(folded?'<span class="mini">written before the game</span>':ar.updated?'<span class="mini">updated '+esc(ar.updated)+'</span>':'')+'</div><div class="bd">'
    +'<h2 class="ar-t">'+esc(ar.title||'')+'</h2>'+(ar.dek?'<p class="ar-dek">'+esc(ar.dek)+'</p>':'')
    +(head?'<div class="ar-body">'+head+'</div>':'')
    +(rest?'<details class="ar-more"><summary><span class="ar-open">Read the full '+esc(word)+'</span><span class="ar-close">Show less</span></summary><div class="ar-body">'+rest+(ar.sources?'<p class="ar-src"><b>Sources:</b> '+esc(ar.sources)+'</p>':'')+'</div></details>':'')
    +'</div></div>'; }
/* official highlight videos (sports-hub/highlights/fetch_highlights.pl -> d-hl): a final's card, best video first */
const HL = loadJSON('d-hl') || {};
function hlLink(g){ const L=HL[g.id]; return L&&L[0]?L[0].u:''; }
function hlName(v){ return /extended/i.test(v.t)?'Extended highlights':/full game/i.test(v.t)?'Full game highlights':'Game highlights'; }
function hlCardHTML(g){ const L=HL[g.id]; if(!g.played||!L||!L.length) return ''; return '<div class="card hl-card"><div class="hd"><h3>Highlights</h3><span class="mini">official video · opens YouTube</span></div><div class="bd hl-list">'+L.map(v=>'<a class="hl-v" href="'+esc(v.u)+'" target="_blank" rel="noopener"><span class="hl-play">&#9654;</span><span class="hl-tx"><b>'+esc(hlName(v))+'</b><span class="mini dim">'+esc(v.ch)+(v.len?' · '+esc(v.len):'')+'</span></span></a>').join('')+'</div></div>'; }
function articleHTML(g){ const A=ARTICLES[g.id], hl=hlCardHTML(g); if(!A) return hl; const done=g.played||g.live; return hl+articleHTML0(A,done); }
function articleHTML0(A,done){
  return (done?articleCardHTML(A.recap,'recap'):'')+articleCardHTML(A.preview,'preview',done&&!!A.recap); }
/* ar:end */
/* ---------- Plus-minus, game by game (2026-10-27, Jamo: "For the NBA add an analytic that tracks average Plus or Minus every
   game for every player (Royal for positive, red for negative) incorporate your own calculation if that stat isn't out there").
   - #/plusminus[/<team>] (Players menu): leaders (best and worst average +/- and Adjusted +/-, qualified players only), then
     every player's season averages (+/- a game, Adjusted +/- a game, +/- per 36 minutes, games, minutes a game) with a strip
     of his games in date order: royal blue when his team outscored the other team while he played, red when it was
     outscored, grey for even, darker = a bigger margin. A mouse hover or a tap on a game reads it out:
     "Oct 24 vs DEN (W 141-135 OT): +9 in 31 min (adjusted +4.2)".
   - team pages: a "Plus-minus" section (after Player stats) with that team's players and their strips.
   - Adjusted +/- is the hub's own number: his +/- minus the share of his team's final margin his minutes alone would give
     him (margin x minutes / game minutes; 48, plus 5 for each overtime). Above zero = the team did better with him on the
     floor than its overall result. A team's adjusted numbers in one game add up to about zero (box minutes are rounded).
   - small samples (fewer than 5 games - fewer this early in the season, see pmPrep - or under 10 minutes a game) are
     marked and kept out of the leaders and the default league list.
   Data: pm.json from make_pm.mjs (run by build.sh from playergames.txt + sched.txt), published as /nba/data/pm.json by
   deploy_public.sh and fetched the first time a plus-minus view opens, so the page itself stays light. Every number is
   from the ESPN box scores; regular season only. Styles are injected below (pm-css). ---------- */
const PM = { data:null, busy:null, err:'', sort:'pm', dir:-1, team:'', q:'', small:null, shown:40 };
const PMT = { sort:'pm', dir:-1 };
const PM_STEP = 40;
const pmF = (x, d) => { if(x==null||!isFinite(x)) return '—'; const k=d==null?1:d; const r=+(+x).toFixed(k); return (r>0?'+':r<0?'−':'')+Math.abs(r).toFixed(k); };
const pmC = (x, d) => { const r=+(+x).toFixed(d==null?1:d); return r>0?'up':r<0?'dn':'ev'; };
const pmV = (x, d) => '<b class="pmv '+pmC(x,d)+'">'+pmF(x,d)+'</b>';
const pmStep = v => { const a=Math.abs(v); return a<=3?1:a<=7?2:a<=12?3:a<=19?4:5; };
const pmShort = n => { const p=String(n||'').split(' '); return p.length<2?String(n||''):p[0].charAt(0)+'. '+p.slice(1).join(' '); };
const pmOT = n => n>1?' '+n+'OT':n===1?' OT':'';

/* ---------- data ---------- */
function pmURLs(){ const v='?v='+encodeURIComponent(AS_OF); const site=/(^|\.)djgolding\.com$/.test(location.hostname), local=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  return site ? ['/nba/data/pm.json'+v] : local ? ['pm.json'+v, 'data/pm.json'+v, '/nba/data/pm.json'+v] : ['https://djgolding.com/nba/data/pm.json'+v]; }
function pmLoad(){ if(PM.data) return Promise.resolve(PM.data); if(PM.busy) return PM.busy;
  PM.err=''; PM.busy=(async()=>{ for(const u of pmURLs()){ try{ const r=await fetch(u); if(!r.ok) continue; const j=await r.json(); if(j&&Array.isArray(j.g)&&Array.isArray(j.p)){ PM.data=pmPrep(j); return PM.data; } }catch(e){} }
    PM.err='The plus-minus numbers did not load. Check the connection and try again.'; PM.busy=null; return null; })();
  return PM.busy; }
function pmPrep(j){
  const games=j.g.map((r,i)=>{ const ot=+r[6]||0; return {i, id:String(r[0]), date:r[1], away:norm(r[2]), home:norm(r[3]), as:+r[4], hs:+r[5], ot, len:48+5*ot}; });
  const teamGP={}; games.forEach(g=>{ teamGP[g.away]=(teamGP[g.away]||0)+1; teamGP[g.home]=(teamGP[g.home]||0)+1; });
  const players=j.p.map(r=>{ const ab=norm(r[2]), a=r[3]||[], gl=[]; let min=0, pm=0, adj=0;
    for(let k=0;k+2<a.length;k+=3){ const g=games[a[k]]; if(!g) continue; const home=g.home===ab; const margin=home?g.hs-g.as:g.as-g.hs; const m=+a[k+1]||0, v=+a[k+2]||0;
      const ad=v-margin*m/g.len; gl.push({g, home, opp:home?g.away:g.home, margin, min:m, pm:v, adj:ad}); min+=m; pm+=v; adj+=ad; }
    const n=gl.length; return {id:String(r[0]), n:String(r[1]||''), key:dkey(r[1]), ab, gl, gp:n, min, pmT:pm, adjT:adj, mpg:n?min/n:0, pmg:n?pm/n:0, adjg:n?adj/n:0, p36:min?pm/min*36:null}; }).filter(p=>p.gp);
  /* small sample: under 10 minutes a game, or fewer than 5 games - until teams have played 7, fewer than 70% of a typical
     team's games (3 when most teams have played 3 or 4), so the leaders aren't empty in the first week */
  const gps=Object.values(teamGP).sort((a,b)=>a-b); const med=gps.length?gps[Math.floor(gps.length/2)]:0;
  const gMin=Math.max(1, Math.min(5, Math.ceil(0.7*med)));
  players.forEach((p,i)=>{ p.pk=i; p.small = p.gp<gMin || p.mpg<10; });
  return {season:j.season, through:j.through||'', games, players, gMin}; }

/* ---------- pieces ---------- */
function pmTip(p, k){ const x=p.gl[k]; if(!x) return ''; const g=x.g; const pf=x.home?g.hs:g.as, pa=x.home?g.as:g.hs;
  return '<b>'+esc(fmtDate(g.date,false))+' '+(x.home?'vs ':'at ')+esc(team(x.opp).ab)+'</b> ('+(pf>pa?'W':'L')+' '+pf+'-'+pa+pmOT(g.ot)+'): '+pmV(x.pm,0)+' in '+x.min+' min (adjusted '+pmV(x.adj,1)+')'; }
function pmStrip(p){ const cells=p.gl.map((x,k)=>'<i class="pmc '+(x.pm>0?'u'+pmStep(x.pm):x.pm<0?'d'+pmStep(x.pm):'z')+'" data-pmk="'+k+'"></i>').join('');
  const lab='Game by game, oldest first: '+p.gl.map(x=>pmF(x.pm,0)).join(', ');
  return '<div class="pm-strip" data-pmp="'+p.pk+'" role="img" aria-label="'+esc(lab)+'">'+cells+'</div><div class="pm-read" aria-live="polite"></div>'; }
function pmLegend(){ return '<span class="pm-lg"><span><i class="pmc u3"></i>team ahead with him on</span><span><i class="pmc d3"></i>behind</span><span><i class="pmc z"></i>even</span><span class="dim">stronger color = bigger · oldest game first</span></span>'; }
function pmHow(){ return '<div class="pm-how"><b>Adjusted +/- is the hub’s own number:</b> his +/- minus the share of his team’s final margin his minutes alone would earn (final margin × his minutes ÷ game length: 48 minutes, 53 with one overtime), so above zero means the team did better with him on the floor than it did overall.</div>'; }
/* the full name on wide screens, "J. McDaniels" on phones (the short one is a second link, hidden from screen readers) */
const pmName = (p, o) => '<span class="pm-fn">'+playerLink(p.ab, p.n)+'</span><span class="pm-sn" aria-hidden="true">'+playerLink(p.ab, p.n, pmShort(p.n)).replace('<a ','<a tabindex="-1" ')+'</span>';
const PM_COLS = [['n','Player','',''], ['gp','GP','r','Games played'], ['mpg','MIN','r','Minutes a game'], ['pm','+/-','r','Plus-minus a game: the score change while he was on the floor'], ['adj','ADJ','r','Adjusted +/- a game (the hub’s own): +/- minus his minutes’ share of the final margin'], ['p36','/36','r','Plus-minus per 36 minutes']];
const PM_KEY = {n:p=>p.n, gp:p=>p.gp, mpg:p=>p.mpg, pm:p=>p.pmg, adj:p=>p.adjg, p36:p=>p.p36};
function pmSort(list, st){ const f=PM_KEY[st.sort]||PM_KEY.pm, rate=/^(pm|adj|p36)$/.test(st.sort);
  return list.slice().sort((a,b)=>{ if(rate&&a.small!==b.small) return a.small?1:-1; if(st.sort==='n') return st.dir*String(a.n).localeCompare(String(b.n)); const va=f(a), vb=f(b); return (st.dir*((va??-1e9)-(vb??-1e9)))||(b.gp-a.gp)||(b.min-a.min); }); }
function pmTable(rows, st, opts){ const o=opts||{}; const n=PM_COLS.length+1;
  const th=c=>'<th class="sort'+(c[2]?' '+c[2]:'')+(st.sort===c[0]?' sorted'+(st.dir>0?' asc':''):'')+'" data-pms="'+c[0]+'"'+(c[3]?' title="'+esc(c[3])+'"':'')+'>'+esc(c[1])+'</th>';
  const body=rows.map((p,i)=>{ const ss=p.small?' ss':'';
    return '<tr class="pm-r'+ss+'"><td class="pm-rk dim">'+(i+1)+'</td><td class="pm-nm">'+(o.team?chipLogo(p.ab):'')+pmName(p)+(o.team||p.small?'<span class="pm-sub">'+(o.team?esc(team(p.ab).ab):'')+(p.small?'<span class="pm-ss">small sample</span>':'')+'</span>':'')+'</td>'
      +'<td class="r">'+p.gp+'</td><td class="r">'+num1(p.mpg)+'</td><td class="r">'+pmV(p.pmg)+'</td><td class="r">'+pmV(p.adjg)+'</td><td class="r">'+(p.p36==null?'—':pmV(p.p36))+'</td></tr>'
      +'<tr class="pm-sr'+ss+'"><td colspan="'+n+'">'+pmStrip(p)+'</td></tr>'; }).join('');
  return '<div class="tblwrap pm-wrap"><table class="tbl pm-tbl"><thead><tr><th class="pm-rk">#</th>'+PM_COLS.map(th).join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>'; }
function pmLeaders(list, scopeLabel){ const q=list.filter(p=>!p.small); const n=Math.min(3, Math.floor(q.length/2));
  if(n<1) return '<div class="note" style="margin-bottom:12px">Not enough qualified players'+(scopeLabel?' for the '+esc(scopeLabel):'')+' yet for leaders: they need '+PM.data.gMin+'+ games and 10+ minutes a game.</div>';
  /* phones: the number moves under the name (two leader columns side by side leave no room for it on the right) */
  const li=(p,k)=>'<li>'+chipLogo(p.ab)+'<span class="nm">'+playerLink(p.ab, p.n, pmShort(p.n))+'<span class="pm-sub"><span class="pm-vm">'+pmV(p[k])+' </span>'+esc(team(p.ab).ab)+' · '+p.gp+' g<span class="pm-mn"> · '+num1(p.mpg)+' min</span></span></span><span class="pm-vd">'+pmV(p[k])+'</span></li>';
  const card=(title, sub, k)=>{ const s=q.slice().sort((a,b)=>b[k]-a[k]||b.gp-a.gp); return '<div class="card pm-ld"><div class="hd"><h3>'+title+'</h3><span class="mini">'+sub+'</span></div><div class="bd"><div class="pm-ldg"><div><div class="pm-ldh">Best</div><ol>'+s.slice(0,n).map(p=>li(p,k)).join('')+'</ol></div><div><div class="pm-ldh">Worst</div><ol>'+s.slice(-n).reverse().map(p=>li(p,k)).join('')+'</ol></div></div></div></div>'; };
  return '<div class="grid g2 pm-lds">'+card('Average +/-','a game'+(scopeLabel?' · '+esc(scopeLabel):''),'pmg')+card('Adjusted +/-','the hub’s own · a game'+(scopeLabel?' · '+esc(scopeLabel):''),'adjg')+'</div>'; }

/* ---------- #/plusminus ---------- */
function pmSmallOn(){ return PM.small==null ? !!PM.team : PM.small; }
function pmList(){ const D=PM.data; if(!D) return []; const q=dkey(PM.q); let L=D.players;
  if(PM.team) L=L.filter(p=>p.ab===PM.team);
  if(q) L=L.filter(p=>p.key.indexOf(q)>=0); else if(!pmSmallOn()) L=L.filter(p=>!p.small);
  return pmSort(L, PM); }
function pmTblHTML(){ const D=PM.data; const L=pmList(); const all=PM.team?D.players.filter(p=>p.ab===PM.team):D.players; const hid=PM.q?0:all.filter(p=>p.small).length;
  if(!L.length){ if(!PM.q) return '<div class="note">'+(all.length?'No qualified players'+(PM.team?' for the '+esc(team(PM.team).disp):'')+' yet. Tick “Include small samples” to see all '+all.length+'.':'No games yet.')+'</div>';
    const q=dkey(PM.q); const els=q&&PM.team?D.players.filter(p=>p.key.indexOf(q)>=0).length:0;
    return '<div class="note">No player'+(PM.team?' on the '+esc(team(PM.team).disp):'')+' matches “'+esc(PM.q)+'”.'+(els?' <button type="button" class="btn sm" data-pmt="">Search every team ('+els+')</button>':'')+'</div>'; }
  const show=PM.team||PM.q?L.length:Math.min(L.length, PM.shown); const left=L.length-show;
  return '<div class="mini pm-count">'+(show<L.length?'Showing '+show+' of '+L.length:L.length+(L.length===1?' player':' players'))+(PM.q?' matching “'+esc(PM.q)+'”':'')+(!PM.q&&!pmSmallOn()&&hid?' · '+hid+' small samples hidden':'')+' · tap a column to sort, tap a game for the details</div>'
    + pmTable(L.slice(0,show), PM, {team:!PM.team})
    + (left>0?'<div class="pm-more"><button type="button" class="btn sm" data-pmm="'+PM_STEP+'">Show '+Math.min(PM_STEP,left)+' more</button>'+(left>PM_STEP?'<button type="button" class="btn sm" data-pmm="all">Show all '+L.length+'</button>':'')+'</div>':''); }
function pmLeadHTML(){ const D=PM.data; const L=PM.team?D.players.filter(p=>p.ab===PM.team):D.players; return pmLeaders(L, PM.team?team(PM.team).disp:''); }
function pmBodyHTML(){ const D=PM.data; const fav=favAb(), ft=team(fav);
  const teams=TEAMS.slice().sort((x,y)=>x.full.localeCompare(y.full));
  return pmHow()+'<div id="pm-lead">'+pmLeadHTML()+'</div>'
    + '<div class="pm-tools"><div class="seg pm-seg"><button type="button" data-pmt=""'+(PM.team?'':' class="on"')+'>All teams</button><button type="button" data-pmt="'+esc(fav)+'"'+(PM.team===fav?' class="on"':'')+'>'+chipLogo(fav)+esc(ft.disp)+'</button></div>'
    + '<select id="pm-team" aria-label="Team"><option value="">Pick a team</option>'+teams.map(t=>'<option value="'+t.ab+'"'+(PM.team===t.ab?' selected':'')+'>'+esc(t.full)+'</option>').join('')+'</select>'
    + '<input type="search" id="pm-q" placeholder="Find a player" value="'+esc(PM.q)+'" autocomplete="off" aria-label="Find a player">'
    + '<label class="pl-chk"><input type="checkbox" id="pm-small"'+(pmSmallOn()?' checked':'')+'> Include small samples</label></div>'
    + '<div class="pm-legrow">'+pmLegend()+'</div>'
    + '<div id="pm-tbl">'+pmTblHTML()+'</div>'
    + '<div class="pl-note">+/- is how the score changed while he was on the floor (ESPN box scores, '+esc(SEASON_LABEL)+' regular season, '+D.games.length+(D.games.length===1?' game':' games')+(D.through?' through '+esc(fmtDate(D.through,false)):'')+'). Per 36 = his +/- for every 36 minutes he played. Small sample = fewer than '+D.gMin+' games or under 10 minutes a game: kept out of the leaders, and out of the list unless the box is ticked.</div>'; }
function renderPlusMinus(arg){ setNav('plusminus'); pmNavFix();
  const a=norm(String(arg||'').toUpperCase()); PM.team=T[a]?a:''; PM.shown=PM_STEP;
  view.innerHTML='<div class="page-head"><div><div class="eyebrow">Players · '+esc(SEASON_LABEL)+'</div><h1>Plus-minus</h1><div class="sub">Every player’s +/- game by game: royal blue when his team won his minutes, red when it lost them.</div></div></div><div id="pm-body">'+(PM.data?pmBodyHTML():'<div class="note">Loading every player’s game-by-game plus-minus…</div>')+'</div>';
  if(!PM.data) pmLoad().then(d=>{ const b=document.getElementById('pm-body'); if(!b||!/^#\/plusminus/.test(location.hash||'')) return; b.innerHTML=d?pmBodyHTML():'<div class="note">'+esc(PM.err)+' <button type="button" class="btn sm" id="pm-retry">Try again</button></div>'; }); }
function pmRedraw(lead){ if(!PM.data) return; const t=document.getElementById('pm-tbl'); if(t) t.innerHTML=pmTblHTML(); if(lead){ const l=document.getElementById('pm-lead'); if(l) l.innerHTML=pmLeadHTML(); } }
function pmSetTeam(ab){ PM.team=T[ab]?ab:''; PM.shown=PM_STEP; try{ history.replaceState(history.state,'','#/plusminus'+(PM.team?'/'+enc(PM.team):'')); }catch(e){}
  view.querySelectorAll('.pm-seg [data-pmt]').forEach(b=>b.classList.toggle('on', b.dataset.pmt===PM.team));
  const s=document.getElementById('pm-team'); if(s) s.value=PM.team; const c=document.getElementById('pm-small'); if(c) c.checked=pmSmallOn(); pmRedraw(true); }

/* ---------- team pages ---------- */
function pmTeamInner(ab){ const D=PM.data; const L=D.players.filter(p=>p.ab===ab); if(!L.length) return '<div class="mini">No games for the '+esc(team(ab).disp)+' yet.</div>';
  return '<div class="pm-scope" data-scope="tm" data-ab="'+esc(ab)+'"><div class="pm-legrow">'+pmLegend()+'</div>'+pmTable(pmSort(L, PMT), PMT, {})
    + '<div class="mini pm-tfoot">Adjusted +/- is the hub’s own: his +/- minus his minutes’ share of the team’s final margin, so above zero means the '+esc(team(ab).disp)+' did better with him on the floor than they did overall. Small sample = fewer than '+D.gMin+' games or under 10 minutes a game. <a href="#/plusminus/'+enc(ab)+'">Leaders and every player in the league &rsaquo;</a></div></div>'; }
function pmTeamFill(ab){ const box=document.getElementById('pm-tbox'); if(!box||box.dataset.ab!==ab) return; box.innerHTML=PM.data?pmTeamInner(ab):'<div class="mini">'+esc(PM.err||'Loading…')+'</div>'; }
function pmTeamMount(ab){ if(!T[ab]||document.getElementById('s-pm')) return; if(typeof pstRows==='function'&&!pstRows(ab).length) return;
  const at=document.getElementById('s-players'); if(!at) return; const t=team(ab);
  at.insertAdjacentHTML('beforebegin','<div id="s-pm" class="sec"><h2>Plus-minus</h2><span class="muted">the score with each '+esc(t.disp)+' player on the floor, game by game</span></div><div class="card pm-tcard" style="margin-top:12px"><div class="bd" id="pm-tbox" data-ab="'+esc(ab)+'">'+(PM.data?pmTeamInner(ab):'<div class="mini">Loading the game-by-game plus-minus…</div>')+'</div></div>');
  const sn=view.querySelector('.subnav a[data-sec="s-players"]'); if(sn&&!view.querySelector('.subnav a[data-sec="s-pm"]')) sn.insertAdjacentHTML('beforebegin','<a href="#/team/'+enc(ab)+'#s-pm" data-sec="s-pm">Plus-minus</a>');
  if(!PM.data) pmLoad().then(()=>pmTeamFill(ab)); }
{ const _rt=renderTeam; renderTeam=function(ab){ _rt(ab); pmTeamMount(norm(ab||'')); }; }

/* ---------- player pages (2026-10-28, Jamo: "Add the average plus minus stat for each player to their main player
   profile"): a "+/- a game" box in the header next to PPG, and a Plus-minus card after Averages with his average +/-,
   Adjusted +/-, per 36, his rank among qualified players, and his game-by-game strip. A player traded mid-season gets one
   row per team (pm.json keys players by team). ---------- */
function pmFind(ab, name){ const D=PM.data; if(!D) return []; const k=dkey(name); const L=D.players.filter(p=>p.key===k); return L.sort((a,b)=>(b.ab===ab)-(a.ab===ab)||b.gp-a.gp); }
function pmRankOf(p, k){ const q=PM.data.players.filter(x=>!x.small); if(p.small) return null; const r=q.filter(x=>x[k]>p[k]).length+1; return {r, n:q.length}; }
function pmPlayerInner(ab, name){ const L=pmFind(ab, name); const D=PM.data;
  if(!L.length) return '<div class="mini">No regular-season minutes yet'+(D.through?' through '+esc(fmtDate(D.through,false)):'')+'.</div>';
  const ord=n=>{ const s=['th','st','nd','rd'], v=n%100; return n+(s[(v-20)%10]||s[v]||s[0]); };
  return L.map(p=>{ const r1=pmRankOf(p,'pmg'), r2=pmRankOf(p,'adjg'); const t=team(p.ab);
    const box=(v,k,sub)=>'<div><b>'+v+'</b><span>'+k+'</span>'+(sub?'<em>'+sub+'</em>':'')+'</div>';
    return (L.length>1?'<div class="pm-ph">'+chipLogo(p.ab)+'with the '+esc(t.disp)+'</div>':'')
      + '<div class="stat3 pm-p3">'+box(pmV(p.pmg),'+/- a game', r1?ord(r1.r)+' of '+r1.n:'')+box(pmV(p.adjg),'Adjusted +/-', r2?ord(r2.r)+' of '+r2.n:'')+box(p.p36==null?'—':pmV(p.p36),'per 36 min','')
      + box(pmV(p.pmT,0),'season total','')+box(String(p.gp),'games','')+box(num1(p.mpg),'min a game','')+'</div>'
      + '<div class="pm-legrow" style="margin-top:10px">'+pmLegend()+'</div><div class="pm-scope pm-pstrip">'+pmStrip(p)+'</div>'
      + (p.small?'<div class="mini" style="margin-top:6px"><span class="pm-ss" style="margin-left:0">small sample</span> fewer than '+D.gMin+' games or under 10 minutes a game, so no league rank yet.</div>':''); }).join('<hr class="pm-hr">')
    + '<div class="mini pm-tfoot">Adjusted +/- is the hub’s own: his +/- minus his minutes’ share of the team’s final margin, so above zero means his team did better with him on the floor than it did overall. Ranks are among the '+(PM.data.players.filter(x=>!x.small).length)+' qualified players. <a href="#/plusminus/'+enc(L[0].ab)+'">Team and league plus-minus &rsaquo;</a></div>'; }
function pmPlayerFill(ab, name){ const box=document.getElementById('pm-pbox'); if(!box||box.dataset.k!==dkey(name)) return;
  box.innerHTML=PM.data?pmPlayerInner(ab, name):'<div class="mini">'+esc(PM.err||'Loading…')+'</div>';
  const rb=document.getElementById('pm-prb'); const p=PM.data&&pmFind(ab, name)[0];
  if(rb){ if(p){ rb.innerHTML='<div class="v">'+pmV(p.pmg)+'</div><div class="k">+/- a game</div>'; rb.hidden=false; } else rb.hidden=true; } }
function pmPlayerMount(ab, name){ if(!T[ab]||!name||document.getElementById('s-ppm')) return; const head=view.querySelector('.thead.phero'); if(!head) return;
  const ranks=head.querySelector('.ranks'); if(ranks) { /* 12-29: a player with games this season has his box from the start (a dash until pm.json lands), so the header does not change as it loads */ const i=(ROST[ab]||[]).find(p=>dkey(p.n)===dkey(name)), c=i&&psById(i.id); ranks.insertAdjacentHTML('beforeend','<a class="rb pm-rb" id="pm-prb" href="#s-ppm"'+(c&&c.gp?'':' hidden')+'><div class="v dim">–</div><div class="k">+/- a game</div></a>'); }
  const html='<div id="s-ppm" class="sec"><h2>Plus-minus</h2><span class="muted">the score with him on the floor, game by game</span></div><div class="card"><div class="bd" id="pm-pbox" data-k="'+esc(dkey(name))+'">'+(PM.data?'':'<div class="mini">Loading his game-by-game plus-minus…</div>')+'</div></div>';
  /* after Averages + analytics when he has them, else right after the header (and its injury note) */
  const anchor=[...view.querySelectorAll('.sec')].find(s=>/^(Contract|Recent games|Game log|Roster entry)/.test((s.querySelector('h2')||{}).textContent||''));
  if(anchor) anchor.insertAdjacentHTML('beforebegin', html); else head.insertAdjacentHTML('afterend', html);
  if(PM.data) pmPlayerFill(ab, name); else pmLoad().then(()=>pmPlayerFill(ab, name)); }
{ const _rp=renderPlayer; renderPlayer=function(ab, name){ _rp(ab, name); try{ pmPlayerMount(norm(ab||''), name); }catch(e){ console.error(e); } }; }
/* ---------- compare players (2026-10-28, Jamo: "Add the plus-minus box to the NBA compare players tool too"): a Plus-minus
   section before "Every number" with one card per picked player, in his compare color: +/- a game and Adjusted +/- with
   league ranks (the better of the picked players marked "best"), per 36, totals and his game strip. This season only
   (pm.json has no earlier seasons), so it stays off when the tool is set to last season. ---------- */
function pmCmpInner(sel){ const D=PM.data; const ord=n=>{ const s=['th','st','nd','rd'], v=n%100; return n+(s[(v-20)%10]||s[v]||s[0]); };
  const rows=sel.map(p=>({p, m:pmFind(p.t, p.n)[0]||null}));
  const best=k=>{ const q=rows.filter(r=>r.m&&!r.m.small); if(q.length<2) return null; const top=Math.max(...q.map(r=>r.m[k])); const hit=q.filter(r=>r.m[k]===top); return hit.length===1?hit[0]:null; };
  const bP=best('pmg'), bA=best('adjg');
  return '<div class="pm-cmp">'+rows.map((r,i)=>{ const m=r.m; const head='<div class="pm-cmph"><span class="pl-dot"></span><a href="'+plHref(r.p)+'">'+esc(r.p.n)+'</a><span class="dim">'+esc(team(r.p.t).ab)+'</span></div>';
    if(!m) return '<div class="card pm-cmpc" style="--pc:'+PL_COLORS[i]+'"><div class="bd">'+head+'<div class="mini">No regular-season minutes yet.</div></div></div>';
    const r1=pmRankOf(m,'pmg'), r2=pmRankOf(m,'adjg');
    const box=(v,k,sub,b)=>'<div'+(b?' class="pm-best"':'')+'><b>'+v+'</b><span>'+k+(b?' <i>best</i>':'')+'</span>'+(sub?'<em>'+sub+'</em>':'')+'</div>';
    return '<div class="card pm-cmpc" style="--pc:'+PL_COLORS[i]+'"><div class="bd">'+head
      + '<div class="stat3 pm-p3">'+box(pmV(m.pmg),'+/- a game', r1?ord(r1.r)+' of '+r1.n:'', bP===r)+box(pmV(m.adjg),'Adjusted', r2?ord(r2.r)+' of '+r2.n:'', bA===r)+box(m.p36==null?'—':pmV(m.p36),'per 36','')+'</div>'
      + '<div class="mini pm-cmpf">'+m.gp+' game'+(m.gp===1?'':'s')+' · '+num1(m.mpg)+' min · season '+pmV(m.pmT,0)+(m.small?' · <span class="pm-ss" style="margin-left:0">small sample</span>':'')+'</div>'
      + '<div class="pm-scope">'+pmStrip(m)+'</div></div></div>'; }).join('')+'</div>'
    + '<div class="mini pm-tfoot">'+pmLegend()+'<br>Adjusted +/- is the hub’s own: +/- minus his minutes’ share of the team’s final margin. Ranks are among the '+D.players.filter(x=>!x.small).length+' qualified players. <a href="#/plusminus">Every player’s plus-minus &rsaquo;</a></div>'; }
function pmCmpFill(key){ const box=document.getElementById('pm-cbox'); if(!box||box.dataset.k!==key) return; const D=plCur(); const sel=PLS.sel.map(id=>D.byId[id]).filter(Boolean);
  box.innerHTML=PM.data?pmCmpInner(sel):'<div class="mini">'+esc(PM.err||'Loading…')+'</div>'; }
function pmCmpMount(){ if(PLS.season!=='cur'||document.getElementById('s-cpm')) return; const D=plCur(); const sel=PLS.sel.map(id=>D.byId[id]).filter(Boolean); if(!sel.length) return;
  const anchor=[...view.querySelectorAll('.sec')].find(s=>/^(Every number|Pick someone)/.test((s.querySelector('h2')||{}).textContent||'')); if(!anchor) return;
  const key=PLS.sel.join(',');
  anchor.insertAdjacentHTML('beforebegin','<div id="s-cpm" class="sec"><h2>Plus-minus</h2><span class="muted">the score with each of them on the floor, game by game</span></div><div id="pm-cbox" data-k="'+esc(key)+'">'+(PM.data?'':'<div class="mini">Loading the game-by-game plus-minus…</div>')+'</div>');
  if(PM.data) pmCmpFill(key); else pmLoad().then(()=>pmCmpFill(key)); }
{ const _rc=renderPlayerCompare; renderPlayerCompare=function(ids){ _rc(ids); try{ pmCmpMount(); }catch(e){ console.error(e); } }; }
document.addEventListener('click', e=>{ const a=e.target.closest&&e.target.closest('#pm-prb'); if(!a) return; e.preventDefault(); const s=document.getElementById('s-ppm'); if(s) s.scrollIntoView({behavior:'smooth', block:'start'}); });

/* ---------- events ---------- */
document.addEventListener('click', e=>{ const el=e.target; if(!el.closest||!view.contains(el)) return;
  const c=el.closest('.pmc'); if(c&&c.dataset.pmk!=null){ const s=c.closest('.pm-strip'); const p=PM.data&&PM.data.players[+s.dataset.pmp]; const rd=s.nextElementSibling; if(!p||!rd) return;
    const was=c.classList.contains('sel'); s.querySelectorAll('.pmc.sel').forEach(x=>x.classList.remove('sel')); if(was){ rd.innerHTML=''; return; } c.classList.add('sel'); const x=p.gl[+c.dataset.pmk]; rd.innerHTML=pmTip(p, +c.dataset.pmk)+(x&&GI[x.g.id]?' · <a href="#/game/'+enc(x.g.id)+'">Game page &rsaquo;</a>':''); return; }
  const th=el.closest('[data-pms]'); if(th&&PM.data){ const scope=th.closest('.pm-scope'); const st=scope?PMT:PM; const k=th.dataset.pms; if(st.sort===k) st.dir=-st.dir; else { st.sort=k; st.dir=k==='n'?1:-1; }
    if(scope) pmTeamFill(scope.dataset.ab); else pmRedraw(false); return; }
  const t=el.closest('[data-pmt]'); if(t){ e.preventDefault(); pmSetTeam(t.dataset.pmt||''); return; }
  const m=el.closest('[data-pmm]'); if(m){ PM.shown=m.dataset.pmm==='all'?1e6:PM.shown+PM_STEP; pmRedraw(false); return; }
  if(el.closest('#pm-retry')){ const b=document.getElementById('pm-body'); if(b) b.innerHTML='<div class="note">Loading…</div>'; pmLoad().then(d=>{ const bb=document.getElementById('pm-body'); if(bb) bb.innerHTML=d?pmBodyHTML():'<div class="note">'+esc(PM.err)+' <button type="button" class="btn sm" id="pm-retry">Try again</button></div>'; }); } });
document.addEventListener('change', e=>{ const el=e.target; if(el.id==='pm-team') pmSetTeam(el.value); else if(el.id==='pm-small'){ PM.small=el.checked; PM.shown=PM_STEP; pmRedraw(false); } });
{ let qt=0; document.addEventListener('input', e=>{ if(e.target.id!=='pm-q') return; clearTimeout(qt); qt=setTimeout(()=>{ PM.q=e.target.value.trim(); PM.shown=PM_STEP; pmRedraw(false); }, 140); }); }
/* a real mouse gets the same readout as a floating tip (the hub's own tooltip; a tap uses the line under the strip) */
document.addEventListener('pointermove', e=>{ if(e.pointerType!=='mouse'||!TIP_HOVER) return; const c=e.target.closest&&e.target.closest('.pmc[data-pmk]'); if(!c) return; const s=c.closest('.pm-strip'); const p=PM.data&&s&&PM.data.players[+s.dataset.pmp]; if(p) showTip(pmTip(p, +c.dataset.pmk), e.clientX, e.clientY); });

/* ---------- menu: "Plus-minus" sits with the Players pages (after Leaders) ----------
   The link joins #nav before the grouped navigation (sports-hub/nav/navgroups.js) runs; that file files any route it doesn't
   know under More, so once it has run the link is moved back next to Leaders and given the Players section. */
function pmNavFix(){ const nav=document.getElementById('nav'); if(!nav) return; let a=nav.querySelector('a[data-r="plusminus"]');
  if(!a){ const after=nav.querySelector('a[data-r="leaders"]')||nav.querySelector('a[data-r="players"]'); a=document.createElement('a'); a.href='#/plusminus'; a.dataset.r='plusminus'; a.textContent='Plus-minus'; a.title='Every player’s +/- game by game, and the hub’s own Adjusted +/-'; if(after) after.after(a); else nav.appendChild(a); }
  if(nav.classList.contains('navg')&&a.dataset.g!=='players'){ const lead=nav.querySelector('.ng-sub a[data-r="leaders"]'); a.dataset.g='players'; if(lead) lead.after(a);
    a.classList.add('pm-moved'); a.classList.remove('pm-moved'); /* a class change wakes navgroups' observer, which re-marks the section tabs */ } }
pmNavFix();
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', pmNavFix); else setTimeout(pmNavFix, 0);

/* ---------- styles ---------- */
{ const st=document.createElement('style'); st.id='pm-css'; st.textContent=
  ':root{--pm-pos:37,99,235;--pm-neg:229,72,77;--pm-pos-ink:#1D4ED8;--pm-neg-ink:#C81E24;--pm-zero:rgba(107,116,128,.3);--pm-a1:.4;--pm-a2:.56;--pm-a3:.72;--pm-a4:.86}'
  +'@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--pm-pos:77,141,255;--pm-neg:240,84,90;--pm-pos-ink:#7DB0FF;--pm-neg-ink:#FF7D82;--pm-zero:rgba(160,168,176,.3);--pm-a1:.52;--pm-a2:.66;--pm-a3:.8;--pm-a4:.9}}'
  +':root[data-theme="dark"]{--pm-pos:77,141,255;--pm-neg:240,84,90;--pm-pos-ink:#7DB0FF;--pm-neg-ink:#FF7D82;--pm-zero:rgba(160,168,176,.3);--pm-a1:.52;--pm-a2:.66;--pm-a3:.8;--pm-a4:.9}'
  +'.pmv{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}.pmv.up{color:var(--pm-pos-ink)}.pmv.dn{color:var(--pm-neg-ink)}.pmv.ev{color:var(--ink-3)}'
  +'.tip .pmv.up{color:var(--pm-pos-ink)}.tip .pmv.dn{color:var(--pm-neg-ink)}'
  +'.pm-strip{display:flex;flex-wrap:wrap;gap:2px;padding:1px 0}'
  +'.pmc{display:block;flex:none;width:12px;height:18px;border-radius:3px;background:var(--pm-zero);cursor:pointer;-webkit-tap-highlight-color:transparent;position:relative}.pmc::after{content:"";position:absolute;inset:-1px}'
  /* ::after closes the 2px gaps, so a slightly-off tap on a phone still lands on a game */
  +'.pmc.u1{background:rgba(var(--pm-pos),var(--pm-a1))}.pmc.u2{background:rgba(var(--pm-pos),var(--pm-a2))}.pmc.u3{background:rgba(var(--pm-pos),var(--pm-a3))}.pmc.u4{background:rgba(var(--pm-pos),var(--pm-a4))}.pmc.u5{background:rgb(var(--pm-pos))}'
  +'.pmc.d1{background:rgba(var(--pm-neg),var(--pm-a1))}.pmc.d2{background:rgba(var(--pm-neg),var(--pm-a2))}.pmc.d3{background:rgba(var(--pm-neg),var(--pm-a3))}.pmc.d4{background:rgba(var(--pm-neg),var(--pm-a4))}.pmc.d5{background:rgb(var(--pm-neg))}'
  +'.pmc.sel{box-shadow:0 0 0 2px var(--surface),0 0 0 4px var(--ink)}'
  +'.pm-read{font-size:12.5px;line-height:1.45;color:var(--ink-2);margin-top:6px;white-space:normal}.pm-read:empty{display:none}'
  +'.pm-tbl .pm-r td{border-bottom:0;padding-bottom:2px}.pm-tbl .pm-sr td{padding-top:3px;padding-bottom:10px;white-space:normal}'
  +'.pm-tbl tr.ss td{opacity:.72}.pm-tbl th.sorted.asc::after{content:" ▴"}'
  +'.pm-nm .plink{font-weight:600}.pm-nm .sw-logo{margin-right:6px}.pm-sub{display:block;font-size:11.5px;font-weight:500;color:var(--ink-3);line-height:1.25}'
  +'.pm-ss{display:inline-block;font-size:10px;font-weight:700;letter-spacing:.03em;text-transform:uppercase;color:var(--ink-3);border:1px solid var(--line);border-radius:999px;padding:0 6px;margin-left:5px;vertical-align:1px}.pm-sub .pm-ss:first-child{margin-left:0}'
  +'.pm-how{margin:0 0 12px;padding:10px 12px;border:1px solid var(--line);border-left:3px solid rgb(var(--pm-pos));border-radius:var(--radius);background:var(--surface);font-size:13.5px;line-height:1.5;color:var(--ink-2)}.pm-how b{color:var(--ink)}'
  +'.pm-lds{margin-bottom:14px}.pm-ldg{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px 18px}'
  +'.pm-ldh{font-size:11px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--ink-3);margin:2px 0 2px}'
  +'.pm-ld ol{list-style:none;margin:0;padding:0}.pm-ld li{display:flex;align-items:center;gap:7px;padding:6px 0;border-bottom:1px solid var(--line-2);min-width:0}.pm-ld li:last-child{border-bottom:0}'
  +'.pm-ld li .sw-logo{margin:0!important}.pm-ld .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:14px}.pm-ld .nm .pm-sub{overflow:hidden;text-overflow:ellipsis}'
  +'.pm-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}.pm-tools input[type=search]{width:200px}'
  +'.pm-seg button{display:inline-flex;align-items:center;gap:6px}.pm-seg .sw-logo{margin:0!important;width:16px!important;height:16px!important}.pm-seg .on .sw-logo{background:#fff!important;border-radius:50%!important;padding:1px;width:18px!important;height:18px!important}'
  +'.pm-tbl .pm-rk{width:1%}.pm-tbl th.pm-nm,.pm-tbl td.pm-nm{width:38%}'
  +'.pm-legrow{margin:0 0 8px}.pm-lg{display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px 12px;font-size:12.5px;color:var(--ink-2)}.pm-lg>span{display:inline-flex;align-items:center;gap:5px}.pm-lg .pmc{cursor:default;width:11px;height:14px}'
  +'.pm-p3 em{display:block;font-style:normal;font-size:11px;color:var(--ink-3);margin-top:1px}.pm-p3 b .pmv{font:inherit}.pm-rb{text-decoration:none;color:inherit;cursor:pointer}.pm-rb .v .pmv{font:inherit}.pm-ph{display:flex;align-items:center;gap:6px;font-weight:600;font-size:13px;margin:0 0 8px}.pm-ph .sw-logo{margin:0!important}.pm-hr{border:0;border-top:1px solid var(--line-2);margin:14px 0}'
  +'.pm-cmp{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}.pm-cmpc{border-top:3px solid var(--pc)}.pm-cmph{display:flex;align-items:center;gap:7px;font-weight:700;font-size:14.5px;margin:0 0 10px;min-width:0}.pm-cmph a{color:inherit;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pm-cmph .pl-dot{flex:none;width:9px;height:9px;border-radius:50%;background:var(--pc)}.pm-cmph .dim{font-size:12px;font-weight:600}.pm-best i{font-style:normal;font-size:9.5px;font-weight:800;letter-spacing:.06em;color:#fff;background:var(--pc,rgb(var(--pm-pos)));border-radius:4px;padding:1px 5px;margin-left:3px;vertical-align:1px}.pm-cmpc .pm-best i{background:var(--pc)}.pm-cmpf{margin:8px 0}#pm-cbox .pm-tfoot .pm-lg{margin-bottom:4px}'
  +'.pm-sn,.pm-vm{display:none}'
  +'.pm-count{margin:0 0 8px}.pm-more{display:flex;justify-content:center;gap:8px;margin:12px 0 4px}.pm-tfoot{margin-top:10px;line-height:1.5}'
  +'@media (max-width:600px){.pm-tbl .pm-rk{display:none}.pm-tbl th.pm-nm,.pm-tbl td.pm-nm{width:auto}'
  /* the team card's table runs edge to edge on phones so all six columns fit without sideways scrolling */
  +'.pm-tcard>.bd{padding:12px 0 12px}.pm-tcard .pm-legrow,.pm-tcard .pm-tfoot{padding:0 12px}.pm-tcard .pm-wrap{border-left:0;border-right:0;border-radius:0}'
  +'.pm-tools input[type=search]{flex:1 1 100%;width:auto;font-size:16px}.pm-tools select{flex:1 1 0;min-width:0}'
  +'.pm-tbl th,.pm-tbl td{padding-left:5px;padding-right:5px}.pm-tbl th{letter-spacing:.02em}.pm-tbl td{font-size:13px}.pm-tbl .pm-nm{font-size:13.5px}'
  +'.pm-fn,.pm-nm .sw-logo{display:none!important}.pm-sn{display:inline}.pm-sn .plink{max-width:7.6em;display:inline-block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom}'
  +'.pm-ldg{gap:2px 12px}.pm-ld .nm{font-size:13.5px}.pm-ld.card .hd,.pm-ld.card .bd{padding-left:12px;padding-right:12px}.pm-vd,.pm-mn{display:none}.pm-vm{display:inline}.pm-vm .pmv{font-size:14px}.pm-ld li{align-items:flex-start}.pm-ld li .sw-logo{margin-top:2px!important}}';
  /* into <body>, after the hub stylesheet: on the live page p1.html sits inside <body> (after the top bar), so a <head>
     copy would lose every tie to it */
  (document.body||document.head).appendChild(st); }
/* ---------- Rookie of the Year race (2026-11-08, Jamo: "Add Rookie of the year watch list and stats to the NBA Hub").
   #/rookies: the leader, the top ten (places moved since a week ago, last five games, tap a row for his game log), your
   team's rookies, rookie leaders, the best rookie games so far, and every rookie's stats in one sortable table (per game
   or totals). Data: rookies.json from make_rookies.mjs (build.sh makes it from the box scores already on disk; published
   as /nba/data/rookies.json and fetched when the page opens). The Rookie score is the hub's own, never betting odds:
   half points per game, half Game Score per game, trimmed for missed games (make_rookies.mjs has the details).
   Player pages: a rookie gets a "Rookie of the Year race" strip under the header, from d-roy (roy.json, embedded).
   Also: the menu link (Players section), a link from Draft > Rookie class, and the page in the quick finder. ---------- */
const ROY = {data:null, busy:null, err:'', sort:'rank', dir:1, tot:false, more:false};
try{ const o=JSON.parse(localStorage.getItem('nba-roy')||'{}'); ROY.tot=!!o.tot; }catch(e){}
const ROYS = loadJSON('d-roy') || {r:{}};
const royPct = v => v==null?'—':(v*100).toFixed(1);
const roySave = () => { try{ localStorage.setItem('nba-roy', JSON.stringify({tot:ROY.tot})); }catch(e){} };

function royURLs(){ const v='?v='+encodeURIComponent(AS_OF); const site=/(^|\.)djgolding\.com$/.test(location.hostname), local=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  return site ? ['/nba/data/rookies.json'+v] : local ? ['rookies.json'+v, 'data/rookies.json'+v, '/nba/data/rookies.json'+v] : ['https://djgolding.com/nba/data/rookies.json'+v]; }
function royLoad(){ if(ROY.data) return Promise.resolve(ROY.data); if(ROY.busy) return ROY.busy;
  ROY.err=''; ROY.busy=(async()=>{ for(const u of royURLs()){ try{ const r=await fetch(u); if(!r.ok) continue; const j=await r.json(); if(j&&Array.isArray(j.p)&&Array.isArray(j.k)){ ROY.data=royPrep(j); return ROY.data; } }catch(e){} }
    ROY.err='The rookie numbers did not load. Check the connection and try again.'; ROY.busy=null; return null; })();
  return ROY.busy; }
function royPrep(j){ const K=j.k; const y0=(+j.season||SEASON)-1;
  const players=j.p.map(p=>{ const t={}, l5={}; K.forEach((k,i)=>{ t[k]=+p.t[i]||0; l5[k]=+p.l5[i]||0; }); const gp=t.gp||0; const pg=k=>gp?t[k]/gp:null; const tsa=t.fga+0.44*t.fta, l5a=l5.fga+0.44*l5.fta;
    const ab=norm(p.ab); const games=(p.g||[]).map(r=>{ const mm=+String(r[1]).slice(0,2); const y=mm>=8?y0:y0+1; return {eid:String(r[0]), date:y+'-'+r[1], opp:norm(r[2]), home:!!r[3], won:!!r[4], min:r[5], pts:r[6], reb:r[7], ast:r[8], gs:r[9]}; });
    return {id:String(p.id), n:p.n, ab, pos:p.pos||'', age:p.age, col:p.col||'', hs:p.hs, pk:p.pk, rank:p.rank||null, wk:p.wk||null, score:p.score, share:p.share, tgp:p.tgp, t, l5, gp, games, best:p.best,
      min:pg('min'), pts:pg('pts'), reb:pg('reb'), ast:pg('ast'), stl:pg('stl'), blk:pg('blk'), to:pg('to'), tpm:pg('tpm'), pm:pg('pm'), gs:pg('gs'), stk:gp?(t.stl+t.blk)/gp:null, fga:pg('fga'),
      fgp:t.fga?t.fgm/t.fga:null, tpp:t.tpa?t.tpm/t.tpa:null, ftp:t.fta?t.ftm/t.fta:null, ts:tsa?t.pts/(2*tsa):null,
      l5pts:l5.gp?l5.pts/l5.gp:null, l5ts:l5a?l5.pts/(2*l5a):null, l5gp:l5.gp}; });
  return {through:j.through, weekAgo:j.weekAgo, gMin:j.gMin, ranked:j.ranked, draftYear:j.draftYear, players,
    idle:(j.idle||[]).map(p=>({id:String(p.id), n:p.n, ab:norm(p.ab), pos:p.pos||'', hs:p.hs, pk:p.pk})), lead:players.filter(p=>p.rank).sort((a,b)=>a.rank-b.rank)}; }

/* ---------- small pieces ---------- */
const royPick = pk => !pk?'Undrafted':pk[1]===1?'No. '+pk[0]+' pick':'Pick '+pk[0]+' · 2nd round';
const royPickShort = pk => !pk?'UDFA':(pk[1]===1?'#':'R2 #')+pk[0];
function royMove(p){ if(!p.rank) return ''; if(p.wk==null) return '<span class="roy-mv new" title="Not ranked a week ago">NEW</span>'; const d=p.wk-p.rank;
  return d>0?'<span class="roy-mv up" title="Up '+d+' since a week ago">▲'+d+'</span>':d<0?'<span class="roy-mv dn" title="Down '+(-d)+' since a week ago">▼'+(-d)+'</span>':'<span class="roy-mv eq" title="Same place as a week ago">–</span>'; }
function royLine(p){ return num1(p.pts)+' pts · '+num1(p.reb)+' reb · '+num1(p.ast)+' ast'+(p.ts!=null?' · '+royPct(p.ts)+'% TS':''); }
function royTrend(p){ if(!p.l5gp||p.l5gp<3||p.l5gp>=p.gp||p.l5pts==null) return ''; const d=p.l5pts-p.pts; const cls=d>=1.5?'up':d<=-1.5?'dn':'eq';
  return '<span class="roy-l5 '+cls+'">Last '+p.l5gp+': '+num1(p.l5pts)+' pts'+(cls==='up'?' ▲':cls==='dn'?' ▼':'')+'</span>'; }
function royWhy(p, D){ if(p.rank) return ''; const need=[]; if(p.gp<D.gMin) need.push(D.gMin+' games ('+p.gp+' so far)'); if(p.min!=null&&p.min<10) need.push('10 minutes a game ('+num1(p.min)+' so far)'); return need.length?'Needs '+need.join(' and '):''; }
const royFace = (p, cls) => plFace({id:p.id, ab:p.ab, hs:p.hs}, cls||'pl-face');

/* ---------- the page ---------- */
function renderRookies(){ setNav('rookies'); royNavFix();
  view.innerHTML='<div class="page-head"><div><div class="eyebrow">Players · '+esc(SEASON_LABEL)+'</div><h1>Rookie of the Year race</h1><div class="sub">Every rookie, ranked by the hub’s own Rookie score: scoring first, then the rest of the box score, with a trim for missed games. It’s a watch list, not betting odds.</div></div></div><div id="roy-body">'+(ROY.data?royBodyHTML():'<div class="note">Loading the rookie race…</div>')+'</div>';
  if(!ROY.data) royLoad().then(d=>{ const b=document.getElementById('roy-body'); if(!b||!/^#\/rookies/.test(location.hash||'')) return; b.innerHTML=d?royBodyHTML():'<div class="note">'+esc(ROY.err)+' <button type="button" class="btn sm" data-roy-retry>Try again</button></div>'; }); }
function royBodyHTML(){ const D=ROY.data; const L=D.lead;
  if(!L.length) return '<div class="note">No rookie has enough games to rank yet. The race starts once rookies have played '+D.gMin+' game'+(D.gMin>1?'s':'')+' at 10 minutes or more a night.</div>'+royTableBlock();
  const asof='<div class="mini roy-asof">Through '+esc(fmtDate(D.through))+' · '+D.ranked+' rookie'+(D.ranked===1?'':'s')+' ranked of '+(D.players.length+D.idle.length)+' on NBA rosters · ▲▼ = places moved since '+esc(fmtDate(D.weekAgo,false))+'</div>';
  return asof+royHeroHTML(L)+royLadderHTML(L)+royFavHTML()+royLeadersHTML()+royBestHTML()+royTableBlock()+royHowHTML(); }

/* the leader */
function royHeroHTML(L){ const p=L[0], nx=L[1]; const t=team(p.ab), lg=logoOf(t); const gap=nx?p.score-nx.score:null;
  return '<a class="roy-hero" href="#/player/'+enc(p.ab)+'/'+enc(p.n)+'" style="--tc:'+uiColor(t)+'">'+(lg?'<img class="roy-wm" src="'+lg.icon+'" alt="">':'')
    +'<div class="roy-big" aria-label="First">1</div>'+royFace(p,'pl-face roy-xl')
    +'<div class="roy-id"><div class="roy-kick">Rookie of the Year leader '+(p.wk===1?'':royMove(p))+'</div><h2>'+esc(p.n)+'</h2><div class="roy-meta">'+esc(t.full)+' · '+esc(p.pos)+' · '+esc(royPick(p.pk))+(p.col?' · '+esc(p.col):'')+'</div></div>'
    +'<div class="roy-tiles">'+tile('Points', num1(p.pts), 'a game')+tile('Rebounds', num1(p.reb), 'a game')+tile('Assists', num1(p.ast), 'a game')+tile('Shooting', p.ts!=null?royPct(p.ts)+'%':'—', 'true shooting %')+tile('Rookie score', num1(p.score), gap!=null?'up '+num1(gap)+' on '+nx.n.split(' ').slice(-1)[0]:'', 'gold')+'</div></a>'; }

/* the ladder: 2-10 open, the rest one tap away; each row opens to his game log */
function royRowHTML(p, top, fav){ const t=team(p.ab); const w=top?Math.max(4, Math.min(100, 100*p.score/top)):0;
  return '<details class="roy-row'+(p.ab===fav?' me':'')+(p.rank>10?' roy-x':'')+'"'+(p.rank>10&&!ROY.more?' hidden':'')+' style="--tc:'+uiColor(t)+'"><summary>'
    +'<span class="roy-rkc"><b class="roy-rk">'+p.rank+'</b>'+royMove(p)+'</span>'+royFace(p)
    +'<span class="roy-who"><b>'+esc(p.n)+'</b><span class="roy-sub">'+chipLogo(p.ab)+esc(t.ab)+' · '+esc(p.pos)+' · '+esc(royPick(p.pk))+'</span><span class="roy-line">'+royLine(p)+'</span>'+royTrend(p)+'</span>'
    +'<span class="roy-sc"><b class="roy-num">'+num1(p.score)+'</b><span class="roy-bar"><i style="width:'+w.toFixed(1)+'%"></i></span></span></summary>'
    +'<div class="roy-open">'+royLogHTML(p)+'</div></details>'; }
function royLogHTML(p){ const G=p.games.slice().reverse().slice(0,8); const b=p.best;
  const rows=G.map(g=>'<tr class="click" data-href="#/game/'+enc(g.eid)+'"><td class="nw">'+esc(fmtDate(g.date,false))+'</td><td class="nw">'+(g.home?'vs ':'at ')+chipLogo(g.opp)+esc(team(g.opp).ab)+' <span class="'+(g.won?'pos':'neg')+'">'+(g.won?'W':'L')+'</span></td><td class="r">'+g.min+'</td><td class="r"><b>'+g.pts+'</b></td><td class="r">'+g.reb+'</td><td class="r">'+g.ast+'</td><td class="r">'+num1(g.gs)+'</td></tr>').join('');
  return '<div class="roy-facts">'+[p.gp+' of '+p.tgp+' team games', num1(p.min)+' min a game', 'FG '+royPct(p.fgp)+'%', '3P '+royPct(p.tpp)+'% ('+num1(p.tpm)+' a game)', 'FT '+royPct(p.ftp)+'%', num1(p.stl)+' stl · '+num1(p.blk)+' blk · '+num1(p.to)+' TO', '+/- '+sgn(p.pm)+' a game'].map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>'
    +(b?'<div class="mini roy-bestline">Best game: <a href="#/game/'+enc(b[0])+'">'+b[4]+' pts, '+b[5]+' reb, '+b[6]+' ast '+(b[3]?'vs ':'at ')+esc(team(b[2]).ab)+'</a> on '+esc(fmtDate(b[1],false))+' (Game Score '+num1(b[10])+')</div>':'')
    +'<div class="tblwrap"><table class="tbl roy-log"><thead><tr><th>Date</th><th>Game</th><th class="r">MIN</th><th class="r">PTS</th><th class="r">REB</th><th class="r">AST</th><th class="r" title="Game Score: a one-number box score">GmSc</th></tr></thead><tbody>'+rows+'</tbody></table></div>'
    +'<div class="mini">'+(p.games.length>8?'Newest 8 of '+p.games.length+' games. ':'')+'<a href="#/player/'+enc(p.ab)+'/'+enc(p.n)+'">'+esc(p.n)+'’s player page &rsaquo;</a></div>'; }
function royLadderHTML(L){ const fav=favAb(); const top=L[0].score; const rest=L.slice(1); if(!rest.length) return '';
  const extra=rest.filter(p=>p.rank>10).length;
  return '<div class="sec"><h2>The watch list</h2><span class="muted">tap a rookie for his game log</span></div><div class="card roy-lad"><div class="bd">'+rest.map(p=>royRowHTML(p, top, fav)).join('')
    +(extra?'<div class="roy-morebox"><button type="button" class="fold-btn roy-more" aria-expanded="'+(ROY.more?'true':'false')+'" data-n="'+extra+'">'+(ROY.more?'Show the top 10':'All '+L.length+' ranked rookies')+'</button></div>':'')+'</div></div>'; }

/* your team's rookies */
function royFavHTML(){ const D=ROY.data; const fav=favAb(); const t=team(fav); const mine=D.players.filter(p=>p.ab===fav), idle=D.idle.filter(p=>p.ab===fav); if(!mine.length&&!idle.length) return '';
  const L=D.lead;
  const row=p=>{ let place; if(p.rank){ const up=L[p.rank-2], first=L[0]; place='<b>'+ordinal(p.rank)+'</b> in the race'+(p.rank>1?' · '+num1(first.score-p.score)+' behind '+esc(first.n)+(up&&up!==first?', '+num1(up.score-p.score)+' behind '+esc(up.n)+' for '+ordinal(p.rank-1):''):' · leading the race'); }
      else place='Not ranked yet · '+esc(royWhy(p, D));
    return '<div class="roy-fav-row">'+royFace(p)+'<div><b>'+playerLink(p.ab,p.n)+'</b> <span class="dim">'+esc(p.pos)+' · '+esc(royPick(p.pk))+'</span><div class="roy-line">'+royLine(p)+' in '+num1(p.min)+' min · '+p.gp+' game'+(p.gp===1?'':'s')+'</div><div class="mini">'+place+'</div>'+royTrend(p)+'</div></div>'; };
  const idleRow=p=>'<div class="roy-fav-row">'+royFace(p)+'<div><b>'+playerLink(p.ab,p.n)+'</b> <span class="dim">'+esc(p.pos)+' · '+esc(royPick(p.pk))+'</span><div class="mini">Hasn’t played a regular-season game yet</div></div></div>';
  return '<div class="sec"><h2>'+esc(t.disp)+' rookies</h2><span class="muted">your team · change it in Settings</span></div><div class="card roy-fav" style="--tc:'+uiColor(t)+'"><div class="bd">'+mine.sort((a,b)=>(a.rank||999)-(b.rank||999)).map(row).join('')+idle.map(idleRow).join('')+'</div></div>'; }

/* rookie leaders */
const ROY_CATS=[['pts','Points','PTS',v=>num1(v)],['reb','Rebounds','REB',v=>num1(v)],['ast','Assists','AST',v=>num1(v)],['tpm','Threes made','3PM',v=>num1(v)],['stk','Steals + blocks','STK',v=>num1(v)],['ts','True shooting','TS%',v=>royPct(v)+'%']];
function royLeadersHTML(){ const D=ROY.data; const fav=favAb(); const pool=D.lead;
  return '<div class="sec"><h2>Rookie leaders</h2><span class="muted">per game · ranked rookies'+'</span></div><div class="ldrgrid roy-ldr">'+ROY_CATS.map(([k,name,abbr,f])=>{ const list=pool.filter(p=>p[k]!=null&&(k!=='ts'||(p.fga||0)>=5)).sort((a,b)=>b[k]-a[k]).slice(0,5);
    return '<div class="card ldrcard"><div class="hd"><h3>'+esc(name)+'</h3><span class="mini">'+esc(abbr)+(k==='ts'?' · 5+ shots a game':'')+'</span></div><div class="bd">'+(list.length?list.map((p,i)=>'<div class="row'+(p.ab===fav?' me':'')+'"><span class="rk">'+(i+1)+'</span><span class="who">'+chipLogo(p.ab)+playerLink(p.ab,p.n)+'<span class="mini">'+esc(team(p.ab).ab)+'</span></span><span class="v">'+f(p[k])+'</span></div>').join(''):'<div class="mini">No one yet.</div>')+'</div></div>'; }).join('')+'</div>'; }

/* best rookie games */
function royBestHTML(){ const D=ROY.data; const fav=favAb(); const all=[]; D.players.forEach(p=>p.games.forEach(g=>all.push({p,g}))); if(!all.length) return '';
  const top=all.sort((a,b)=>b.g.gs-a.g.gs||b.g.pts-a.g.pts).slice(0,8);
  return '<div class="sec"><h2>Best rookie games</h2><span class="muted">by Game Score · tap for the box score</span></div><div class="tblwrap"><table class="tbl roy-best"><thead><tr><th class="rk">#</th><th>Rookie</th><th>Game</th><th class="r">PTS</th><th class="r">REB</th><th class="r">AST</th><th class="r" title="Game Score: a one-number box score">GmSc</th></tr></thead><tbody>'
    +top.map((x,i)=>'<tr class="click'+(x.p.ab===fav?' hl':'')+'" data-href="#/game/'+enc(x.g.eid)+'"><td class="rk">'+(i+1)+'</td><td class="nw">'+chipLogo(x.p.ab)+'<b>'+esc(x.p.n)+'</b></td><td class="nw">'+esc(fmtDate(x.g.date,false))+' '+(x.g.home?'vs ':'at ')+esc(team(x.g.opp).ab)+' <span class="'+(x.g.won?'pos':'neg')+'">'+(x.g.won?'W':'L')+'</span></td><td class="r"><b>'+x.g.pts+'</b></td><td class="r">'+x.g.reb+'</td><td class="r">'+x.g.ast+'</td><td class="r">'+num1(x.g.gs)+'</td></tr>').join('')+'</tbody></table></div>'; }

/* every rookie, sortable, per game or totals */
const ROY_COLS=[['gp','GP',0],['min','MIN',1],['pts','PTS',1],['reb','REB',1],['ast','AST',1],['stl','STL',1],['blk','BLK',1],['to','TO',1],['fgp','FG%',2],['tpm','3PM',1],['tpp','3P%',2],['ftp','FT%',2],['ts','TS%',2],['pm','+/-',3],['score','Score',4]];
function royVal(p, k){ if(k==='rank') return p.rank||999; if(k==='gp') return p.gp; if(k==='score') return p.rank?p.score:-1; if(k==='pick') return p.pk?p.pk[0]:99; if(k==='name') return p.n;
  const c=ROY_COLS.find(x=>x[0]===k); if(ROY.tot&&c&&c[2]===1) return p.t[k]; if(ROY.tot&&k==='pm') return p.t.pm; return p[k]; }
function royCell(p, c){ const k=c[0], v=royVal(p,k); if(v==null) return '<span class="dim">—</span>';
  if(c[2]===2) return royPct(v); if(c[2]===3) return ROY.tot?sgnInt(Math.round(v)):sgn(v); if(c[2]===4) return p.rank?num1(v):'<span class="dim">—</span>'; if(k==='gp') return String(v); return ROY.tot?String(Math.round(v)):num1(v); }
function royTableHTML(){ const D=ROY.data; const fav=favAb(); const k=ROY.sort, dir=ROY.dir;
  const list=D.players.slice().sort((a,b)=>{ const x=royVal(a,k), y=royVal(b,k); if(k==='name') return dir*String(x).localeCompare(String(y)); const xa=x==null?-1e9:x, ya=y==null?-1e9:y; return dir*(xa-ya)||(a.rank||999)-(b.rank||999); });
  const th=(key,lbl,cls,tip)=>'<th class="'+(cls||'')+' sort'+(k===key?' sorted':'')+'" data-roy-sort="'+key+'"'+(tip?' title="'+esc(tip)+'"':'')+'>'+lbl+(k===key?(dir>0?' ▲':' ▼'):'')+'</th>';
  return '<table class="tbl roy-tbl"><thead><tr>'+th('rank','#','rk','Place in the race')+th('name','Rookie')+'<th>Team</th>'+th('pick','Pick')+ROY_COLS.map(c=>th(c[0],c[1],'r',c[0]==='ts'?'True shooting %: points per shooting chance':c[0]==='score'?'The hub’s Rookie score':c[0]==='pm'?'Plus-minus':'')).join('')+'</tr></thead><tbody>'
    +list.map(p=>'<tr class="click'+(p.ab===fav?' hl':'')+(p.rank?'':' roy-un')+'" data-href="#/player/'+enc(p.ab)+'/'+enc(p.n)+'"><td class="rk">'+(p.rank||'<span class="dim" title="'+esc(royWhy(p,D))+'">—</span>')+'</td><td class="nw"><b>'+esc(p.n)+'</b> <span class="dim">'+esc(p.pos)+'</span></td><td class="nw">'+chipLogo(p.ab)+esc(team(p.ab).ab)+'</td><td class="nw muted">'+esc(royPickShort(p.pk))+'</td>'
      +ROY_COLS.map(c=>'<td class="r'+(c[0]==='score'?' roy-scc':'')+'">'+(k===c[0]?'<b>':'')+royCell(p,c)+(k===c[0]?'</b>':'')+'</td>').join('')+'</tr>').join('')+'</tbody></table>'; }
function royTableBlock(){ const D=ROY.data; const idle=D.idle;
  return '<div class="sec" id="roy-all"><h2>Every rookie</h2><span class="muted">'+D.players.length+' have played · tap a column to sort</span></div>'
    +'<div class="toolbar"><div class="seg roy-seg"><a role="button" tabindex="0" data-roy-tot="0" class="'+(ROY.tot?'':'on')+'">Per game</a><a role="button" tabindex="0" data-roy-tot="1" class="'+(ROY.tot?'on':'')+'">Totals</a></div><span class="mini">A dash in the # column = not enough games or minutes to rank yet</span></div>'
    +'<div class="tblwrap" id="roy-tbl">'+royTableHTML()+'</div>'
    +(idle.length?'<details class="roy-idle"><summary>'+idle.length+' rookie'+(idle.length===1?'':'s')+' on a roster who haven’t played yet</summary><div class="roy-idle-list">'+idle.map(p=>'<span>'+chipLogo(p.ab)+playerLink(p.ab,p.n)+' <span class="dim">'+esc(royPickShort(p.pk))+'</span></span>').join('')+'</div></details>':''); }
function royHowHTML(){ const D=ROY.data;
  return '<div class="card roy-how"><div class="hd"><h3>How the race works</h3></div><div class="bd mini">'
    +'<p><b>Rookie score</b> = half his points per game plus half his Game Score per game (one number for the whole box score: points, shooting, rebounds, assists, steals, blocks, turnovers and fouls). Voters have always leaned on scoring, so points count twice.</p>'
    +'<p><b>Missed games</b> trim the score: it is multiplied by the share of his team’s games he has played, to the 0.35 power (playing 80% of them keeps about 92% of the score).</p>'
    +'<p><b>Who is ranked:</b> rookies who have played '+D.gMin+' or more games at 10 or more minutes a night; the bar rises with the season. A rookie is anyone in his first NBA season (ESPN lists 0 years of experience), so a draft pick who missed all of last season still counts.</p>'
    +'<p>From the box scores of every regular-season game through '+esc(fmtDate(D.through))+'. ▲▼ compare with the ranking from games through '+esc(fmtDate(D.weekAgo,false))+'. This is the hub’s own watch list; the real award is voted on by media after the season.</p></div></div>'; }

/* clicks: sort, per game / totals, show all, retry */
document.addEventListener('click', e=>{ const t=e.target; if(!t.closest) return;
  const s=t.closest('[data-roy-sort]'); if(s&&ROY.data){ const k=s.dataset.roySort; if(ROY.sort===k) ROY.dir=-ROY.dir; else { ROY.sort=k; ROY.dir=(k==='rank'||k==='pick'||k==='name'||k==='to')?1:-1; } const w=document.getElementById('roy-tbl'); if(w) w.innerHTML=royTableHTML(); return; }
  const g=t.closest('[data-roy-tot]'); if(g&&ROY.data){ ROY.tot=g.dataset.royTot==='1'; roySave(); document.querySelectorAll('[data-roy-tot]').forEach(a=>a.classList.toggle('on', (a.dataset.royTot==='1')===ROY.tot)); const w=document.getElementById('roy-tbl'); if(w) w.innerHTML=royTableHTML(); return; }
  const m=t.closest('.roy-more'); if(m){ ROY.more=!ROY.more; document.querySelectorAll('.roy-row.roy-x').forEach(r=>{ r.hidden=!ROY.more; }); m.setAttribute('aria-expanded', ROY.more?'true':'false'); m.textContent=ROY.more?'Show the top 10':'All '+(ROY.data?ROY.data.lead.length:'')+' ranked rookies'; return; }
  if(t.closest('[data-roy-retry]')){ renderRookies(); } });
document.addEventListener('keydown', e=>{ if(e.key!=='Enter'&&e.key!==' ') return; const g=e.target.closest&&e.target.closest('[data-roy-tot]'); if(g){ e.preventDefault(); g.click(); } });

/* ---------- menu link (Players section, after Leaders) ---------- */
function royNavFix(){ const nav=document.getElementById('nav'); if(!nav) return; let a=nav.querySelector('a[data-r="rookies"]');
  if(!a){ const after=nav.querySelector('a[data-r="leaders"]')||nav.querySelector('a[data-r="players"]'); a=document.createElement('a'); a.href='#/rookies'; a.dataset.r='rookies'; a.textContent='Rookie of the Year'; a.title='The Rookie of the Year race and every rookie’s stats'; if(after) after.after(a); else nav.appendChild(a); }
  if(nav.classList.contains('navg')&&a.dataset.g!=='players'){ const lead=nav.querySelector('.ng-sub a[data-r="leaders"]'); a.dataset.g='players'; if(lead) lead.after(a); a.classList.add('roy-moved'); a.classList.remove('roy-moved'); } }
royNavFix();

/* ---------- player pages: the race strip for rookies ---------- */
function royStripHTML(p){ const r=(ROYS.r||{})[p.id]; const n=ROYS.n||0;
  const txt=r?'<b>'+ordinal(r[0])+'</b> of '+n+' ranked rookies · Rookie score '+num1(r[1]):'Not ranked yet: rookies need a few games at 10+ minutes a night';
  return '<a class="roy-strip" href="#/rookies"><span class="roy-strip-k">Rookie of the Year race</span><span class="roy-strip-v">'+txt+'</span><span class="roy-strip-go">See the race &rsaquo;</span></a>'; }
{ const _rp=renderPlayer; renderPlayer=function(ab, name){ _rp(ab, name); try{ const A=norm(ab||''); const k=dkey(name); const p=(ROST[A]||[]).find(x=>x.n===name)||(ROST[A]||[]).find(x=>dkey(x.n)===k);
    if(!p||p.exp!==0||view.querySelector('.roy-strip')) return; const hero=view.querySelector('.phero'); if(hero) hero.insertAdjacentHTML('afterend', royStripHTML(p)); }catch(e){} }; }
/* Draft > Rookie class links to the race */
{ const _rd=renderDraft; renderDraft=function(mode, sub2){ _rd(mode, sub2); if(mode!=='rookies') return; const h=view.querySelector('.page-head'); if(h&&!view.querySelector('.roy-xlink')) h.insertAdjacentHTML('afterend','<a class="roy-strip roy-xlink" href="#/rookies"><span class="roy-strip-k">Rookie of the Year race</span><span class="roy-strip-v">How this class stacks up, ranked, with every rookie’s stats</span><span class="roy-strip-go">See the race &rsaquo;</span></a>'); }; }

{ const st=document.createElement('style'); st.id='roy-css'; st.textContent=
  '.roy-asof{margin:-4px 0 12px}'
  +'.roy-hero{position:relative;overflow:hidden;display:grid;grid-template-columns:auto auto minmax(0,1fr);gap:8px 16px;align-items:center;padding:18px;margin-bottom:6px;border-radius:var(--radius);border:1px solid color-mix(in srgb,var(--tc) 45%,var(--line));background:linear-gradient(115deg,color-mix(in srgb,var(--tc) 30%,var(--surface)) 0%,var(--surface) 72%);color:inherit;text-decoration:none}'
  +'.roy-hero:hover{border-color:var(--tc)}'
  +'.roy-wm{position:absolute;right:-30px;top:-34px;width:210px;height:210px;object-fit:contain;opacity:.09;pointer-events:none}'
  +'.roy-big{font-family:Orbitron,var(--disp);font-size:56px;font-weight:600;line-height:1;color:var(--gold-text,var(--gold));padding:0 4px}'
  +'.pl-face.roy-xl{width:84px;height:84px}'
  +'.roy-kick{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--ink-2);display:flex;gap:8px;align-items:center}'
  +'.roy-id h2{margin:2px 0 2px;font-size:28px;line-height:1.1}'
  +'.roy-meta{font-size:13px;color:var(--ink-2)}'
  +'.roy-tiles{grid-column:1/-1;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin-top:8px;position:relative}'
  +'.roy-mv{display:inline-block;min-width:30px;font-size:11px;font-weight:700;line-height:1.5;text-align:center;border-radius:999px;padding:0 5px;letter-spacing:0;text-transform:none}'
  +'.roy-mv.up{color:var(--good);background:var(--good-soft)}.roy-mv.dn{color:var(--bad);background:var(--bad-soft)}.roy-mv.new{color:var(--accent-text,var(--accent));background:var(--accent-soft)}.roy-mv.eq{color:var(--ink-3)}'
  +'.roy-lad .bd{padding-top:4px;padding-bottom:4px}'
  +'.roy-row{border-top:1px solid var(--line-2)}.roy-row:first-child{border-top:0}'
  +'.roy-row>summary{list-style:none;cursor:pointer;display:grid;grid-template-columns:40px 36px minmax(0,1fr) minmax(84px,150px);gap:10px;align-items:center;padding:10px 4px;border-radius:8px}'
  +'.roy-row>summary::-webkit-details-marker{display:none}'
  +'.roy-row>summary:hover{background:var(--surface-2)}'
  +'.roy-row.me>summary{background:color-mix(in srgb,var(--accent) 9%,transparent)}'
  +'.roy-rkc{display:flex;flex-direction:column;align-items:center;gap:3px}'
  +'.roy-rk{font-family:Orbitron,var(--disp);font-size:19px;font-weight:600;line-height:1}'
  +'.roy-who{min-width:0;display:flex;flex-direction:column;gap:1px}.roy-who>b{font-size:15px}'
  +'.roy-sub{font-size:12px;color:var(--ink-3);display:flex;align-items:center;flex-wrap:wrap}.roy-sub .sw-logo{width:14px;height:14px;margin-right:4px!important}'
  +'.roy-line{font-size:13px;color:var(--ink-2)}'
  +'.roy-l5{font-size:12px;font-weight:600;color:var(--ink-3)}.roy-l5.up{color:var(--good)}.roy-l5.dn{color:var(--bad)}'
  +'.roy-sc{display:flex;flex-direction:column;gap:5px}'
  +'.roy-num{font-family:Orbitron,var(--disp);font-size:16px;font-weight:600;text-align:right}'
  +'.roy-bar{height:6px;border-radius:3px;background:var(--surface-3,var(--line));overflow:hidden}.roy-bar i{display:block;height:100%;border-radius:3px;background:var(--tc)}'
  +'.roy-open{padding:0 4px 12px 86px}'
  +'.roy-facts{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 8px}.roy-facts span{font-size:12px;padding:2px 8px;border-radius:999px;background:var(--surface-2);color:var(--ink-2)}'
  +'.roy-bestline{margin-bottom:6px}'
  +'.roy-log td,.roy-log th{padding-top:5px;padding-bottom:5px}'
  +'.roy-morebox{display:flex;justify-content:center;padding:10px 0 6px}.roy-morebox .fold-btn{margin:0}'
  +'.roy-fav .bd{display:grid;gap:12px}'
  +'.roy-fav-row{display:grid;grid-template-columns:36px minmax(0,1fr);gap:10px;align-items:start}'
  +'.roy-ldr{margin-bottom:6px}'
  +'.roy-tbl .roy-un td{color:var(--ink-3)}.roy-tbl .roy-un td b{color:var(--ink-2)}'
  +'.roy-tbl th.sort{cursor:pointer;user-select:none;white-space:nowrap}'
  +'.roy-tbl .roy-scc{font-family:Orbitron,var(--disp);font-size:13px}'
  +'.roy-idle{margin:10px 0 4px}.roy-idle summary{cursor:pointer;font-size:13px;color:var(--ink-2)}'
  +'.roy-idle-list{display:flex;flex-wrap:wrap;gap:6px 14px;padding:8px 0;font-size:13px}.roy-idle-list span{display:inline-flex;align-items:center;gap:4px}'
  +'.roy-how{margin-top:18px}.roy-how p{margin:0 0 8px}.roy-how p:last-child{margin:0}'
  +'.roy-strip{display:flex;align-items:center;flex-wrap:wrap;gap:4px 12px;margin:10px 0 14px;padding:10px 14px;border-radius:var(--radius);border:1px solid color-mix(in srgb,var(--gold) 45%,var(--line));background:linear-gradient(90deg,color-mix(in srgb,var(--gold) 16%,var(--surface)),var(--surface));color:inherit;text-decoration:none}'
  +'.roy-strip:hover{border-color:var(--gold)}'
  +'.roy-strip-k{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--gold-text,var(--gold))}'
  +'.roy-strip-v{font-size:14px}.roy-strip-go{margin-left:auto;font-size:13px;font-weight:600;color:var(--accent-text,var(--accent))}'
  +'@media (max-width:760px){.roy-tiles{grid-template-columns:repeat(3,minmax(0,1fr))}.roy-tiles .tile:last-child{grid-column:span 2}.roy-open{padding-left:4px}}'
  +'@media (max-width:560px){.roy-hero{grid-template-columns:auto minmax(0,1fr);padding:14px}.roy-big{font-size:40px;grid-row:span 1}.pl-face.roy-xl{width:64px;height:64px}.roy-id{grid-column:1/-1}.roy-id h2{font-size:23px}.roy-wm{width:150px;height:150px}'
  +'.roy-row>summary{grid-template-columns:32px 32px minmax(0,1fr) 54px;gap:8px}.roy-row .pl-face{width:32px;height:32px}.roy-num{font-size:14px}'
  +'.roy-strip-go{margin-left:0}}';
  document.head.appendChild(st); }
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
/* NBA hooks for the shared basketball play-by-play (sports-hub/polish/bbpbp.js, 2026-11-23) */
const BBA = { name: (g, s) => tshort(s === 'a' ? g.away : g.home),
  logo: (g, s) => { const t = team(s === 'a' ? g.away : g.home); const lg = logoOf(t); return lg ? '<img class="pbp-lg" src="' + lg.icon + '" alt="" loading="lazy">' : '<span class="pbp-lg wsw" style="background:' + uiColor(t) + '"></span>'; },
  per: p => p.per <= 4 ? 'Q' + p.per : 'OT' + (p.per > 5 ? p.per - 4 : '') };
function bbRedraw(){ rerenderQuiet(); }
/* 12-08 Jazz articles (Jamo: "Write articles for the Jazz again like we are for BYU football"). A port of the college
   hub's BYU articles (cfb-hub/p2.html, "12-05 BYU articles"). Two kinds of article land here:
   - game articles: nba-hub/articles/<ESPN game id>.json + .md (preview) and <id>.recap.json + .md (recap) for any
     Jazz game; they also show on that game's page, as before.
   - everything else: nba-hub/articles/jazz-YYYY-MM-DD-<slug>.json + .md, with "cat" one of the JA_LBL keys below.
   Pages: #/articles/jazz[/<cat>] (the list) and #/article/<id> (one story); the Jazz team page gets an Articles
   section (#s-news, which the shared tabs.js turns into the Articles tab). */
const JA_TEAM='UTAH';
const JA_CATS=[['all','All'],['game','Games'],['season','Season'],['development','Player development'],['draft','Draft & lottery'],['trade','Trades & moves']];
const JA_LBL={game:'Game',season:'Season',development:'Development',draft:'Draft',trade:'Trades'};
function jaList(){ const out=[]; Object.keys(ARTICLES).forEach(k=>{ const A=ARTICLES[k]||{};
    if(/^jazz-\d{4}-\d\d-\d\d-/.test(k)){ const a=A.preview; if(a&&a.body) out.push({id:k,a:a,date:k.slice(5,15),cat:JA_LBL[a.cat]?a.cat:'season',href:'#/article/'+enc(k)}); return; }
    const g=GI[k]; if(!g||[g.home,g.away].indexOf(JA_TEAM)<0) return;
    ['recap','preview'].forEach(kind=>{ const a=A[kind]; if(a&&a.body) out.push({id:k,kind:kind,a:a,date:g.date,cat:'game',href:'#/game/'+enc(k)}); }); });
  const pt=x=>{ const t=Date.parse(x.a&&x.a.posted||''); return isNaN(t)?-Infinity:t; };
  return out.sort((x,y)=>x.date<y.date?1:x.date>y.date?-1:(pt(y)-pt(x))||(x.kind==='recap'?-1:y.kind==='recap'?1:0)); }
function jaItemHTML(x){ const tag=x.cat==='game'?(x.kind==='recap'?'Recap':'Preview'):JA_LBL[x.cat];
  return '<a class="ja-it" href="'+x.href+'"><span class="ja-cat ja-'+esc(x.cat)+'">'+esc(tag)+'</span><span class="ja-tx"><b>'+esc(x.a.title||'')+'</b>'+(x.a.dek?'<span class="ja-dek">'+esc(x.a.dek)+'</span>':'')+'<span class="mini dim">'+esc(fmtDate(x.date))+'</span></span><span class="ja-go" aria-hidden="true">&rsaquo;</span></a>'; }
function jaListHTML(L,n){ if(!L.length) return '<div class="note">No Jazz articles here yet. New ones are added as games and news happen.</div>'; return '<div class="card ja-list"><div class="bd">'+L.slice(0,n||L.length).map(jaItemHTML).join('')+'</div></div>'; }
function renderJazzArticles(cat){ setNav('articles'); cat=JA_LBL[cat]?cat:'all'; const L=jaList(), F=cat==='all'?L:L.filter(x=>x.cat===cat);
  view.innerHTML=backBar('#/team/'+JA_TEAM,'<a href="#/team/'+JA_TEAM+'">Jazz</a> &middot; Articles')+'<div class="sec"><h2>Jazz articles</h2><span class="muted">games, the season, player development, the draft and trades &middot; newest first</span></div>'
    +'<div class="toolbar"><div class="seg ja-seg">'+JA_CATS.filter(([k])=>k==='all'||L.some(x=>x.cat===k)).map(([k,l])=>'<a href="#/articles/jazz'+(k==='all'?'':'/'+k)+'" class="'+(k===cat?'on':'')+'">'+l+'</a>').join('')+'</div></div>'+jaListHTML(F); }
function renderJazzArticle(id){ setNav('articles'); const A=ARTICLES[id]; const back=backBar('#/articles/jazz','<a href="#/articles/jazz">Jazz articles</a>');
  if(!A||!A.preview||!/^jazz-/.test(id)){ view.innerHTML=back+'<div class="note">That article was not found. <a href="#/articles/jazz">All Jazz articles</a></div>'; return; }
  view.innerHTML=back+articleCardHTML(A.preview,'preview').replace('<details class="ar-more">','<details class="ar-more" open>')+'<div class="mini ja-more"><a href="#/articles/jazz">More Jazz articles &rsaquo;</a></div>'; }
{ const _rja=routeInner; routeInner=function(){ const h=location.hash||'#/'; const p=h.replace(/^#\/?/,'').split('#')[0].split('/').map(dec);
    if(p[0]==='articles'){ if(!QUIET) window.scrollTo(0,0); renderJazzArticles(p[2]); return; }
    if(p[0]==='article'){ if(!QUIET) window.scrollTo(0,0); renderJazzArticle(p[1]); return; }
    _rja(); }; }
{ const _rtj=renderTeam; renderTeam=function(ab){ _rtj(ab); if(norm(ab||'')!==JA_TEAM) return; const v=document.getElementById('view'); if(!v||v.querySelector('#s-news')) return; const L=jaList(); if(!L.length) return;
    v.insertAdjacentHTML('beforeend','<div class="sec" id="s-news"><h2>Jazz articles</h2><span class="muted"><a href="#/articles/jazz">All '+L.length+' &rsaquo;</a></span></div>'+jaListHTML(L,8)); }; }

/* ---------- logos & team themes ---------- */
const LOGO_BASE = (/(^|\.)djgolding\.com$/.test(location.hostname) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) ? '/nba/img/logos' : 'https://djgolding.com/nba/img/logos';
const logoCache = {};
function logoOf(t){ const ab = typeof t==='string' ? norm(t) : (t&&t.ab); if(!ab||!T[ab]) return null; const dark=isDarkMode(); const k=ab+(dark?'|d':'|l'); return logoCache[k] || (logoCache[k]={icon:LOGO_BASE+'/'+ab+(dark?'-dark':'')+'.png', wm:LOGO_BASE+'/'+ab+(dark?'-dark':'')+'-lg.png'}); }
document.addEventListener('error', e=>{ const img=e.target; if(!(img instanceof HTMLImageElement)) return; const src=img.getAttribute('src')||''; if(src.includes('-dark')) img.src=src.replace('-dark',''); else if(src.includes('/nba/img/logos/')||src.includes('/headshots/')) img.style.visibility='hidden'; }, true);
/* Which team colors the page: the team whose page this is, the favorite when it is playing, else the home team of the game being viewed, else the favorite (the Jazz by default). */
function pageTeam(){ const parts=(location.hash||'').replace(/^#\/?/,'').split('/').map(dec); const fav=(SETTINGS.tint&&SETTINGS.fav&&T[SETTINGS.fav])||null; if(parts[0]==='team'&&parts[1]){ const t=T[norm(parts[1].split('#')[0])]; if(t) return t; } if(parts[0]==='player'&&parts[1]){ const t=T[norm(parts[1])]; if(t) return t; } if(parts[0]==='game'&&parts[1]){ const g=GI[parts[1]]; if(g){ const a=team(g.away), h=team(g.home); if(fav&&(a===fav||h===fav)) return fav; return h.other?(a.other?fav:a):h; } } return fav; }
function applyPageTheme(){ const t=pageTeam(); const b=document.body; if(!b) return; if(!t){ b.classList.remove('themed','wm'); b.style.removeProperty('--pbg'); b.style.removeProperty('--wm'); b.style.removeProperty('--pc'); return; } const dark=isDarkMode(); const c=hexRgb(t.color)||[78,0,142]; let e=dark ? (lum(c)<0.03?mix(c,[255,255,255],0.25):c) : mix(c,[255,255,255],0.5);
  /* the floor: section heads, notes and the footer sit right on this color, so dark deepens bright colors to luminance 0.05 or less
     and light lifts every end color to 0.58 or more (grey page text then clears 4.5:1 for all 30 teams) */
  for(let n=0;n<24&&(dark?lum(e)>0.05:lum(e)<0.58);n++) e=mix(e,dark?[0,0,0]:[255,255,255],0.08);
  const end=rgbHex(e); const start=dark?'#000000':'#EEF1F5'; b.style.setProperty('--pbg','linear-gradient(165deg,'+start+' 0%,'+start+' 26%,'+end+' 100%)'); b.style.setProperty('--pc',uiColor(t)); const l=logoOf(t); if(l) b.style.setProperty('--wm','url("'+l.wm+'")'); else b.style.removeProperty('--wm'); b.classList.add('themed'); b.classList.toggle('wm',!!l); }
function gheadStyle(a,h){ const vars='--ta:'+uiColor(a)+';--th:'+uiColor(h); if(window.CSS&&CSS.supports&&CSS.supports('color','color-mix(in srgb,red 50%,blue)')) return vars; const dark=isDarkMode(); const surf=hexRgb(dark?'#111214':'#FFFFFF'); const ca=hexRgb(uiColor(a).replace(/^#?/,'#'))||surf, ch=hexRgb(uiColor(h).replace(/^#?/,'#'))||surf; const mixed=(c,amt)=>rgbHex(mix(c,surf,amt)); const amt=dark?0.72:0.84; return 'background:linear-gradient(100deg,'+mixed(ca,amt)+' 0%,'+rgbHex(surf)+' 38%,'+rgbHex(surf)+' 62%,'+mixed(ch,amt)+' 100%);'+vars; }

/* ---------- compact scoreboard rows ---------- */
function isDense(){ const d=(SETTINGS.dense||'auto'); if(d==='on') return true; if(d==='off') return false; return window.innerWidth<=720; }
function gameRowDense(g){ const a=team(g.away), h=team(g.home); const win=x=>g.played&&((x==='a'&&g.as>g.hs)||(x==='h'&&g.hs>g.as)); const tm=x=>{ const t=x==='a'?a:h; const lg=logoOf(t); return '<span class="dt'+(win(x)?' w':'')+'">'+(lg?'<img class="sw sw-logo" src="'+lg.icon+'" alt="" loading="lazy">':'<span class="sw" style="background:'+uiColor(t)+'"></span>')+(t.other?'<span class="nm">'+esc(t.disp)+'</span>':'<a class="tl nm" href="#/team/'+enc(t.ab)+'">'+esc(t.disp)+'</a>')+'</span>'; }; const dl = (g.played||g.live)&&g.as!==g.hs ? (g.as>g.hs?'a':'h') : null; const dcl = x => dl?(dl===x?'w':'l'):''; const mid = (g.played||g.live) ? '<span class="dsc">'+scoreSpan(g,'a',g.as,dcl('a'))+'-'+scoreSpan(g,'h',g.hs,dcl('h'))+'</span>' : '<span class="dsc t">'+esc(kick(g))+'</span>'; const st = g.played ? ((dl?tshort(dl==='a'?g.away:g.home)+' won':'Final')+(g.ot?' in OT':'')+(g.spread!=null?(covered(g,'home')==='W'?' · '+tshort(g.home)+' covered':covered(g,'home')==='L'?' · '+tshort(g.away)+' covered':' · push'):'')) : g.live ? (g.clk||'Live') : (g.time==='Delayed'||g.time==='Postponed'||g.time==='Canceled'?g.time:(g.pre?'Preseason':(tvShort(g.tv)||DOW[dowOf(g.date)]))); const ln = g.spread!=null ? spreadStr(g,{short:true})+(g.total!=null?' · o/u '+g.total:'') : (g.played||g.pre?'':'no line'); return '<div class="gm dense click'+(g.live?' islive':'')+(g.played?' final':'')+(isFav(g)?' fav':'')+'" style="--ca:'+uiColor(a)+';--ch:'+uiColor(h)+'" data-href="#/game/'+g.id+'" role="link" tabindex="0"><div class="dteams">'+tm('a')+'<span class="dim at">'+(g.neutral?'vs':'@')+'</span>'+tm('h')+'</div>'+mid+'<span class="dln">'+esc(ln)+'</span><span class="dst">'+esc(st)+'</span>'+bbRowLiveHTML(g)+'</div>'; }
function gameRowAny(g){ return isDense()?gameRowDense(g):gameRow(g); }
document.addEventListener('click', e=>{ const b=e.target.closest('#dense-btn'); if(!b) return; SETTINGS.dense = isDense()?'off':'on'; saveSettings(); route(); });
{ let lastDense=null; window.addEventListener('resize', ()=>{ const d=isDense(); if(lastDense!==null&&d!==lastDense&&/^#\/?(scores|$)/.test(location.hash||'#/')) rerenderQuiet(); lastDense=d; }); }

/* ---------- live scores (djgolding.com proxy of ESPN) ---------- */
const LIVE_API = (/(^|\.)djgolding\.com$/.test(location.hostname)) ? '/api/nba' : 'https://djgolding.com/api/nba';
const LIVE = { on: typeof fetch === 'function' && location.protocol !== 'file:', last: 0, timer: null, err: 0, busy: false, sum: {} };
const LIVE_ST = { IN_PROGRESS: 1, HALFTIME: 1, END_PERIOD: 1 };
function kickMs(g){ const m=String(g.time||'').match(/^(\d{1,2}):(\d{2}) (AM|PM)$/); if(!m) return null; const h=(+m[1])%12+(m[3]==='PM'?12:0); const off=(g.date>='2026-11-01'&&g.date<'2027-03-14')?'-05:00':'-04:00'; const t=Date.parse(g.date+'T'+String(h).padStart(2,'0')+':'+m[2]+':00'+off); return isNaN(t)?null:t; }
function liveDates(){ const ds=[]; const y=addDays(todayStr,-1); if(G.some(g=>g.date===y&&!g.played&&g.time!=='Canceled'&&g.time!=='Postponed')) ds.push(y); if(DATES.includes(todayStr)) ds.push(todayStr); return ds; }
function applyLiveEvent(e){ const g=GI[e.id]; if(!g) return null; const as=+e.away.s, hs=+e.home.s; let changed=false; if(e.st==='FINAL'){ if(!g.played||g.as!==as||g.hs!==hs||g.live){ g.as=as; g.hs=hs; g.played=true; g.live=false; g.status='FINAL'; g.als=(e.away.ls||[]).map(Number); g.hls=(e.home.ls||[]).map(Number); g.ot=Math.max(0,g.als.length-4); changed=true; } g.clk=''; } else if(LIVE_ST[e.st]||(e.st==='DELAYED'&&e.per>0)){ if(!g.live||g.as!==as||g.hs!==hs||g.clk!==e.det||g.last!==e.last){ changed=true; } g.as=as; g.hs=hs; g.live=true; g.played=false; g.status=e.st; g.clk=e.det||''; g.per=e.per; g.last=e.last||''; g.als=(e.away.ls||[]).map(Number); g.hls=(e.home.ls||[]).map(Number); } else if(e.st==='SCHEDULED'||e.st==='DELAYED'||e.st==='POSTPONED'){ if(g.live){ g.live=false; changed=true; } if(e.st==='POSTPONED'&&g.time!=='Postponed'){ g.time='Postponed'; changed=true; } if(e.odds&&e.odds.det&&g.spread==null){ const m=String(e.odds.det).match(/^(\S+)\s+(-?[\d.]+)/); if(m){ g.spread = norm(m[1])===g.home ? +m[2] : (norm(m[1])===g.away ? -m[2] : null); g.src='DraftKings'; } if(e.odds.ou!=null) g.total=+e.odds.ou; changed=true; } } return changed?g:null; }
let HOLD=0;   /* 12-30: 1 while a page opened on a live game waits for its first answers (holdOpen, at the end) */
async function livePoll(force){ if(!LIVE.on||LIVE.busy) return; if(document.hidden&&!force) return; const ds=liveDates(); if(!ds.length){ LIVE.last=LIVE.last||0; liveStamp(); return; } LIVE.busy=true; let changed=false, ok=false; const changedIds=[]; const snap=[]; for(const d of ds){ try{ const r=await (window.jshGet||fetch)(LIVE_API+'/scoreboard?date='+d.replace(/-/g,''), {cache:'no-store',max:HOLD?8000:0}); if(!r.ok) throw new Error('HTTP '+r.status); const j=await r.json(); (j.games||[]).forEach(e=>{ snap.push(e); const cg=applyLiveEvent(e); if(cg){ changed=true; changedIds.push(cg.id); } }); ok=true; }catch(err){ LIVE.err++; } } if(ok){ LIVE.last=Date.now(); LIVE.err=0; try{ sessionStorage.setItem('nba-live', JSON.stringify({t:LIVE.last, snap})); }catch(e){} } LIVE.busy=false; let due=false; if(changed){ clearStats(); if(quietSkip(changedIds)) renderTicker(); else if(liveGameId()) due=true; else rerenderQuiet(); if(!due) liveFlash(changedIds); } else if(document.querySelector('.livewait')) rerenderQuiet(); await liveGameRefresh(due); if(due) liveFlash(changedIds); liveStamp(); }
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
function rerenderQuiet(){ if(HOLD) return; view.classList.remove('enter'); const h=location.hash||'#/'; if(/^#\/(my|settings|predict|players|plusminus|rookies|cap\/rules)/.test(h)){ renderTicker(); return; } if(/^#\/root/.test(h)){ rootQuietRefresh(); renderTicker(); return; } const y=window.scrollY; const KEEP=uiSnap(); const lock=view.offsetHeight; view.style.minHeight=lock+'px'; QUIET=true; routeInner(); QUIET=false; applyPageTheme(); if(window.jshDrawn) jshDrawn(); uiRestore(KEEP,y); view.style.minHeight=''; renderTicker(); animateScores(view); initSubnav(); }
function liveNext(){ const now=Date.now(); const ds=liveDates(); const gs=G.filter(g=>ds.includes(g.date)); const anyLive=gs.some(g=>g.live); const soon=gs.some(g=>{ if(g.played||g.live) return false; const k=kickMs(g); return k!=null && k-now<45*60e3 && now-k<4*3600e3; }); return anyLive?30e3 : soon?90e3 : gs.length?5*60e3 : 20*60e3; }
function liveSchedule(){ clearTimeout(LIVE.timer); if(!LIVE.on) return; LIVE.timer=setTimeout(async()=>{ await livePoll(); liveSchedule(); }, liveNext()); }
function liveStamp(){ const el=document.getElementById('livestamp'); if(!el) return; if(!LIVE.on){ el.innerHTML=''; return; } const ds=liveDates(); const anyLive=G.some(g=>ds.includes(g.date)&&g.live); if(!LIVE.last){ el.innerHTML=LIVE.err?'<span class="dim">live scores unavailable</span>':''; return; } const d=new Date(LIVE.last); el.innerHTML=(anyLive?'<i class="dot ok livedot"></i>':'')+'<span class="dim">live scores '+(anyLive?'on · ':'checked ')+d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})+'</span>'; }
function liveGameId(){ const m=(location.hash||'').match(/^#\/game\/([^#]+)/); if(!m) return null; const g=GI[dec(m[1])]; if(!g||!(g.live||(g.played&&!boxFor(g)))) return null; return g; }
/* 12-30: due = the score changed and the page still has to be redrawn: it is redrawn once, with the new play-by-play (it was twice in a row), or after 2.5 s without it */
async function liveGameRefresh(due){ const g=liveGameId(); let t=0; const redraw=()=>{ clearTimeout(t); due=false; rerenderQuiet(); }; if(due) t=setTimeout(redraw,2500);
  if(g&&!(g.played&&LIVE.sum[g.id]&&!g.live)){ try{ const r=await (window.jshGet||fetch)(LIVE_API+'/game?event='+g.id, {cache:'no-store',max:HOLD?8000:0}); if(r.ok){ const j=await r.json(), o=LIVE.sum[g.id]; LIVE.sum[g.id]=j; if(!(window.jshSame&&jshSame(o,j))){ liveBoxFromSummary(g, j); redraw(); } } }catch(e){} } if(due) redraw(); }
function liveBoxFromSummary(g, j){ const b={eid:g.id, date:g.date, away:g.away, home:g.home, team:{A:{},H:{}}, players:{A:[],H:[]}, dnp:{A:[],H:[]}, wp:null, live:true}; (j.teams||[]).forEach(t=>{ b.team[t.ha==='home'?'H':'A']=Object.assign({}, t.stats||{}); }); (j.players||[]).forEach(pt=>{ const sd=pt.ha==='home'?'H':'A'; if(pt.labels&&pt.labels.length) BOXL=pt.labels.slice(); b.players[sd]=(pt.rows||[]).map(r=>({n:r.n,pos:r.pos||'',id:r.id||'',st:!!r.st,s:r.s||[]})); b.dnp[sd]=(pt.dnp||[]).map(x=>({n:x.n,why:x.why||''})); }); if(j.wpSeries&&j.wpSeries.length>2) b.wp=j.wpSeries; if(Object.keys(b.team.A).length||b.players.A.length){ const old=BOX[g.id]; if(!old){ (BOX_BY_TEAM[g.away]=BOX_BY_TEAM[g.away]||[]).push(b); (BOX_BY_TEAM[g.home]=BOX_BY_TEAM[g.home]||[]).push(b); } else { [g.away,g.home].forEach(ab=>{ const arr=BOX_BY_TEAM[ab]||[]; const i=arr.indexOf(old); if(i>=0) arr[i]=b; }); } BOX[g.id]=b; } }
/* the hub's own live win chance (sports-hub/polish/winodds.js, 2026-11-10, Jamo picked "Our own live win odds"; it
   replaces ESPN's numbers and chart): woNow for a live game, woTag for score rows, woHTML for the game page line */
/* 12-23: one live win chance for the whole hub. The score cards used proj(g).mu (the line-blended pick), the Win chance chart and the
   Follow bar the ratings-only margin, and game night its own older formula, so one screen could read 58% and 57%. All of them now
   start from proj(g).mu and use JSHOdds.now (woHTML and JSH_GAME below, gnWin in p2gn.js). */
function woNow(g){ if(!g.live||!window.JSHOdds) return null; const ph=JSHOdds.now({lg:'nba',mu:proj(g).mu,sd:SD,as:g.as,hs:g.hs,per:g.per,det:g.clk}); return {ab:ph>=0.5?g.home:g.away, p:Math.max(ph,1-ph)}; }
function woTag(g){ const w=woNow(g); return w?'<span class="wo-tag" title="Hub win chance">'+esc(tshort(w.ab))+' '+JSHOdds.pc(w.p)+'</span>':''; }
function woHTML(g){ if(!(g.played||g.live)||!window.JSHOdds) return ''; const a=team(g.away), h=team(g.home); return '<div class="wo" data-lg="nba" data-id="'+esc(g.id)+'" data-mu="'+proj(g).mu.toFixed(2)+'" data-sd="'+SD+'"'+(g.live?' data-live="1"':'')+' data-a="'+esc(a.ab)+'" data-h="'+esc(h.ab)+'" data-an="'+esc(a.disp)+'" data-hn="'+esc(h.disp)+'" data-ac="'+esc(a.color)+'" data-hc="'+esc(h.color)+'"></div>'; }
/* Follow a game (sports-hub/polish/follow.js, 2026-11-10): what the Follow button needs to know about a game */
/* 12-29: the hub's own pregame start (margin, spread of results, the line it was built on) for every game in the next two weeks, for the home page.
   scripts/precalc.cjs saves it as /sports/hubmu-<hub>.json at publish and sports-hub/build.sh puts it in the home page, so a home card and the
   hub show the same win chance (BYU-Georgia read 12% at home and 13% here). */
window.__jshMu=function(){ const o={}, now=Date.now(); G.forEach(g=>{ if(g.played||g.live||g.spread==null||!isFinite(g.spread)) return; const d=Date.parse(g.date+'T12:00:00Z'); if(!(d>now-2*864e5&&d<now+14*864e5)) return; const p=proj(g), s={mu:p.mu!=null?p.mu:p.diff, sd:SD}; if(isFinite(s.mu)) o[g.id]=[+s.mu.toFixed(2),s.sd,+g.spread]; }); return o; };
window.JSH_GAME=function(id){ const g=GI[id]; if(!g) return null; const a=team(g.away), h=team(g.home); return {lg:'nba', eid:String(g.id), gid:String(g.id), live:!!(g.live&&LIVE.last&&Date.now()-LIVE.last<90000), as:g.as, hs:g.hs, det:g.clk, per:g.per, a:a.ab, h:h.ab, an:a.disp, hn:h.disp, ac:a.color, hc:h.color, al:'/nba/img/logos/'+a.ab+'.png', hl:'/nba/img/logos/'+h.ab+'.png', mu:+proj(g).mu.toFixed(2), sd:SD, href:'/nba/#/game/'+g.id, ln:(g.spread==null||isNaN(g.spread))?null:-g.spread, done:!!g.played, d:String(g.date||'')}; }; /* 2026-12-10 season badges (Jamo: "Update the hub some more"): this team's played games for /sports/badges.js, which turns them into earned badges on the team page. Every badge comes from these scores; nothing else is read. */ window.JSH_SEASON=function(id){ const ab=norm(id||''); if(!T[ab]) return null; const s=stats(ab); return {lg:'nba', games:s.played.map(g=>{ const home=g.home===ab; const o=team(home?g.away:g.home); const os=T[o.ab]?stats(o.ab):null; return {d:g.date, home, neutral:!!g.neutral, opp:o.disp, rk:0, ow:os?os.w:0, ol:os?os.l:0, pf:home?g.hs:g.as, pa:home?g.as:g.hs, ats:covered(g,home?'home':'away')}; })}; };
function liveCardHTML(g){ if(!g.live&&!(LIVE.sum[g.id])) return ''; const a=team(g.away), h=team(g.home); const j=LIVE.sum[g.id]; let html='<div class="card pv live"><div class="hd"><h3><span class="livedot"></span>'+(g.live?'Live':'Final')+'</h3><span class="mini">'+esc(g.clk||(j&&j.det)||'')+(LIVE.last?' · updated '+new Date(LIVE.last).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}):'')+'</span></div><div class="bd">';  html+=linescoreHTML(g, j); if(g.live){ const w=woNow(g); if(w) html+='<div class="mini" style="margin:6px 0">Hub win chance: <b>'+esc(tshort(w.ab))+' '+JSHOdds.pc(w.p)+'</b></div>'; }; if(j&&!g.live) html+=bbListHTML(g, j, BBA); if(!j) html+='<div class="mini">Loading the live box score…</div>'; return html+'</div></div>'; }
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden&&LIVE.on){ livePoll(true); liveSchedule(); } });
function liveTeamRow(g, side){ const t=team(side==='home'?g.home:g.away); const pts=side==='home'?g.hs:g.as, opp=side==='home'?g.as:g.hs; return '<div class="lrow'+(pts>opp?' w':'')+'">'+(logoOf(t)?'<img class="sw sw-logo" src="'+logoOf(t).icon+'" alt="">':'<span class="sw" style="background:'+uiColor(t)+'"></span>')+'<span class="nm">'+esc(t.disp)+'</span><span class="sc">'+scoreSpan(g,side==='home'?'h':'a',pts)+'</span></div>'; }
function liveStripHTML(d){ if(!LIVE.on||d!==todayStr&&d!==addDays(todayStr,-1)) return ''; if(!LIVE.last&&!LIVE.err&&liveDates().length) return '<div class="sec" style="margin-top:4px"><h2><span class="livedot"></span> Live scores</h2><span class="muted">checking for games in progress…</span></div><div class="livewait"></div>'; const live=G.filter(g=>g.live).sort((a,b)=>interest(b)-interest(a)); let html=''; if(live.length){ html+='<div class="sec" style="margin-top:4px"><h2><span class="livedot"></span> Live now</h2><span class="muted">'+live.length+' game'+(live.length>1?'s':'')+' in progress · updates every 30 seconds</span></div><div class="grid g4 livegrid">'+live.map(g=>'<a class="card wcard livecard" href="#/game/'+g.id+'">'+liveTeamRow(g,'away')+liveTeamRow(g,'home')+'<div class="lst"><b>'+esc(g.clk||'In progress')+'</b>'+woTag(g)+(g.spread!=null?' · <span class="dim">'+esc(spreadStr(g,{short:true}))+'</span>':'')+'</div>'+(g.last?'<div class="wh">'+esc(g.last)+'</div>':'')+'</a>').join('')+'</div>'; return html; } const now=Date.now(); const up=G.filter(g=>!g.played&&!g.live&&g.date===d).map(g=>({g,k:kickMs(g)})).filter(x=>x.k!=null&&x.k>now-20*60e3).sort((a,b)=>a.k-b.k).slice(0,4); if(!up.length) return ''; html+='<div class="sec" style="margin-top:4px"><h2>Next tip-offs</h2><span class="muted">nothing in progress right now · scores appear here live once games start</span></div><div class="grid g4 livegrid">'+up.map(({g,k})=>{ const mins=Math.round((k-now)/60e3); const when = mins<=0?'tipping off now':mins<60?'in '+mins+' min':'in '+Math.round(mins/60)+' hours'; return '<a class="card wcard" href="#/game/'+g.id+'"><div class="wm">'+esc(tshort(g.away))+' <span class="dim">'+(g.neutral?'vs':'at')+'</span> '+esc(tshort(g.home))+'</div><div class="wt">'+esc(kick(g))+(g.tv?' · '+esc(tvShort(g.tv)):'')+'</div><div class="wh">'+esc(when)+(g.spread!=null?' · '+esc(spreadStr(g,{short:true})):'')+'</div></a>'; }).join('')+'</div>'; return html; }
function liveFlash(ids){ if(!ids||!ids.length) return; ids.forEach(id=>{ document.querySelectorAll('[data-href="#/game/'+id+'"], a[href="#/game/'+id+'"]').forEach(el=>{ el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); setTimeout(()=>el.classList.remove('flash'), 2000); }); }); }
/* 12-29: extra = Games to watch, under Next tip-offs and beside Your team on a computer (the left column used to end 600 px early); the rookie race is a strip across the page there */
function homeBandHTML(d, extra){ extra=extra||''; const live=liveStripHTML(d); const fav=sbTeamCardHTML(d); const favSec='<div class="sec"><h2>Your team</h2><span class="muted">'+esc(SEASON_LABEL+(G.some(g=>g.date===d&&g.pre)?' preseason':' season'))+'</span></div>'; const roy=royHomeHTML(), R=roy?'<div class="hb-roy">'+roy+'</div>':'', S=fav?'<div class="hb-side">'+favSec+fav+'</div>':''; /* the race card is its own block: under Your team on a computer, after Live now on a phone */ if(live&&(S||R)) return '<div class="homeband'+(R?' has-roy':'')+'"><div class="hb-main">'+live+extra+'</div>'+S+R+'</div>'; if(live) return '<div class="homeband one">'+live+'</div>'+extra; if(S||R) return extra?'<div class="homeband'+(R?' has-roy':'')+'"><div class="hb-main">'+extra+'</div>'+S+R+'</div>':'<div class="homeband one">'+S+R+'</div>'; return extra; }
/* Rookie of the Year race on the home page (2026-11-10, Jamo: "Add the Rookie of the Year race to the NBA home page"):
   the top 3 by the hub's own Rookie score (d-roy, the same numbers as #/rookies), plus your team's best rookie when he is
   further down, each linking to his player page, and a button to the full race. Hidden until rookies are ranked. */
function royHomeHTML(){ const D=royHomeHTML.d||(royHomeHTML.d=loadJSON('d-roy')||{r:{}}); const R=D.r||{}; if(!Object.keys(R).length) return ''; const who={};
  Object.keys(ROST||{}).forEach(ab=>(ROST[ab]||[]).forEach(p=>{ if(p&&p.id&&R[p.id]&&!who[p.id]) who[p.id]={ab,p}; }));
  const list=Object.keys(R).filter(id=>who[id]).map(id=>({rank:R[id][0], score:R[id][1], ppg:R[id][2], ab:who[id].ab, p:who[id].p})).sort((a,b)=>a.rank-b.rank); if(!list.length) return '';
  const fav=favAb(), mine=list.find(x=>x.ab===fav), extra=mine&&mine.rank>3?mine:null;
  const row=x=>{ const cur=psById(x.p.id), lg=logoOf(x.ab); const pic=x.p.hs?'<img src="https://a.espncdn.com/i/headshots/nba/players/full/'+esc(x.p.id)+'.png" alt="" loading="lazy">':(lg?'<img class="lg" src="'+lg.icon+'" alt="" loading="lazy">':'<span></span>');
    return '<a class="royh-r'+(x.ab===fav?' mine':'')+'" href="#/player/'+enc(x.ab)+'/'+enc(x.p.n)+'"><span class="rk">'+x.rank+'</span>'+pic+'<span class="nm">'+esc(x.p.n)+'<small>'+esc(team(x.ab).disp)+(x.ppg!=null?' · '+num1(x.ppg)+' ppg':cur&&cur.pts!=null?' · '+num1(cur.pts)+' ppg':'')+'</small></span><span class="sc">'+num1(x.score)+'<small>score</small></span></a>'; };
  return '<div class="sec"><h2>Rookie of the Year race</h2><span class="muted">the hub’s Rookie score'+(D.through?' · through '+esc(fmtDate(D.through,false)):'')+'</span></div><div class="card royh"><div class="bd">'+list.slice(0,3).map(row).join('')+(extra?'<div class="royh-gap" aria-hidden="true">···</div>'+row(extra):'')+'<div class="royh-go"><a class="btn sm" href="#/rookies">The full race ›</a></div></div></div>'; }
function liveWarm(){ if(!LIVE.on) return; try{ const raw=sessionStorage.getItem('nba-live'); if(!raw) return; const c=JSON.parse(raw); if(!c||!c.snap||Date.now()-c.t>3*60e3) return; c.snap.forEach(e=>applyLiveEvent(e)); LIVE.last=c.t; clearStats(); }catch(e){} }
liveWarm();

/* ---------- score ticker, big board, animated scores ---------- */
const SCORE_PREV={};
function scoreSpan(g, side, val, cls){ const k=g.id+'|'+side; const prev=SCORE_PREV[k]; const changed = prev!=null && prev!==val && (g.live||g.played); SCORE_PREV[k]=val; return '<span class="sc-num'+(cls?' '+cls:'')+(changed?' tick':'')+'"'+(changed?' data-from="'+prev+'" data-to="'+val+'"':'')+'>'+val+'</span>'; }
function animateScores(root){ (root||document).querySelectorAll('.sc-num.tick[data-from]').forEach(el=>{ const from=+el.dataset.from, to=+el.dataset.to; if(isNaN(from)||isNaN(to)||from===to) return; el.removeAttribute('data-from'); const t0=performance.now(), dur=650; const step=now=>{ const p=Math.min(1,(now-t0)/dur); el.textContent=Math.round(from+(to-from)*(1-Math.pow(1-p,3))); if(p<1) requestAnimationFrame(step); else el.textContent=to; }; requestAnimationFrame(step); }); }
function isFav(g){ const f=favAb(); return !!f&&(g.away===f||g.home===f); }
function tickerGames(){ const now=Date.now(); const lo=addDays(todayStr,-1), hi=addDays(todayStr,1); let gs=G.filter(g=>g.date>=lo&&g.date<=hi&&!g.other); if(gs.length<6){ const next=DATES.filter(d=>d>=todayStr).slice(0,2); gs=gs.concat(G.filter(g=>next.includes(g.date)&&!gs.includes(g)&&!g.other)); } const rank=g=>{ if(g.live) return 0; if(isFav(g)) return 1; if(!g.played){ const k=kickMs(g); return (k!=null&&k-now<36*3600e3)?2:3; } return g.date===todayStr?4:5; }; return gs.map(g=>({g,r:rank(g)})).sort((a,b)=>a.r-b.r||(a.r>=3&&a.r<=4?interest(b.g)-interest(a.g):0)||byTip(a.g,b.g)).slice(0,24).map(x=>x.g); }
function tickerHTML(){ if(SETTINGS.ticker==='off') return ''; const gs=tickerGames(); if(!gs.length) return ''; return '<div class="tick-in">'+gs.map(g=>{ const a=team(g.away), h=team(g.home); const tl = (g.played||g.live)&&g.as!==g.hs ? (g.as>g.hs?'a':'h') : null; const sc = (g.played||g.live) ? scoreSpan(g,'a',g.as,tl?(tl==='a'?'w':'l'):'')+'<span class="dash">-</span>'+scoreSpan(g,'h',g.hs,tl?(tl==='h'?'w':'l'):'') : '<span class="tk-time">'+esc(kick(g))+'</span>'; const st = g.live ? '<span class="tk-live">'+esc((g.clk||'live').replace(/^(\d+:\d+) - /,'$1 ')) +'</span>' : (g.played?'<span class="tk-fin">F'+(g.ot?'/OT':'')+'</span>':'<span class="tk-day">'+esc(g.date===todayStr?'':DOW[dowOf(g.date)])+(g.pre?' pre':'')+'</span>'); const lg=t=>logoOf(t)?'<img class="tk-logo" src="'+logoOf(t).icon+'" alt="" loading="lazy">':'<span class="tk-sw" style="background:'+uiColor(t)+'"></span>'; return '<a class="tk'+(g.live?' islive':'')+(isFav(g)?' fav':'')+'" href="#/game/'+g.id+'" title="'+esc(a.full+' at '+h.full)+'">'+lg(a)+'<span class="tk-ab">'+esc(a.ab)+'</span>'+sc+lg(h)+'<span class="tk-ab">'+esc(h.ab)+'</span>'+st+'</a>'; }).join('')+'</div>'; }
function renderTicker(){ const el=document.getElementById('ticker'); if(!el) return; const html=tickerHTML(); el.innerHTML=html; el.hidden=!html; animateScores(el); syncTopH(); }
let BOARD_PAGE=0, BOARD_TIMER=null, BOARD_DUE=0, BOARD_CLOCK=null; const BOARD_MS=14000;
const BOARD_NAV='board', BOARD_EXIT='#/scores';
function boardGames(){ const ds=liveDates(); const d=ds.length?ds:[CUR_DATE]; const gs=G.filter(g=>d.includes(g.date)&&!g.other); const rank=g=>g.live?0:(isFav(g)?1:(!g.played?2:3)); return gs.map(g=>({g,r:rank(g)})).sort((a,b)=>a.r-b.r||interest(b.g)-interest(a.g)).map(x=>x.g); }
const boardLabel = gs => esc(fmtDate((gs[0]||{}).date||CUR_DATE));
/* big board, neon control room (2026-10-04, ported from the college hub): live games first, the favourite pinned, then the most
   interesting. A sign, live/final/to-play counters, a ticking clock in the Settings time zone, a flip progress bar, arrow keys flip
   pages, team logos on white plates, the leader's score glowing, live cards pulsing. One flip timer survives the 30-second quiet
   re-renders, and the entrance animation only runs on a real visit (not on live refreshes). */
const boardZone=()=>({ET:'America/New_York',CT:'America/Chicago',MT:'America/Denver',PT:'America/Los_Angeles'})[Object.keys(TZS).find(k=>TZS[k]===tzInfo())||'MT'];
function boardClockHTML(){ let s; try{ s=new Date().toLocaleTimeString('en-US',{timeZone:boardZone(),hour:'numeric',minute:'2-digit',second:'2-digit'}); }catch(e){ s=new Date().toLocaleTimeString(); } const m=s.match(/^(\d+):(\d+):(\d+)\s*(AM|PM)?/); if(!m) return esc(s); return '<span>'+m[1]+'</span><i>:</i><span>'+m[2]+'</span><i>:</i><span class="bx-sc">'+m[3]+'</span>'+(m[4]?'<small>'+m[4]+'</small>':''); }
function boardTick(){ const el=document.getElementById('bx-clock'); if(!el){ if(!(location.hash||'').startsWith('#/board')){ clearInterval(BOARD_CLOCK); BOARD_CLOCK=null; } return; } el.innerHTML=boardClockHTML(); }
function boardCard(g, i){ const a=team(g.away), h=team(g.home); const on=g.played||g.live; const pc=(typeof pairColors==='function')?pairColors(a,h):null; const ca=pc?(Array.isArray(pc)?pc[0]:pc.a):uiColor(a), ch=pc?(Array.isArray(pc)?pc[1]:pc.h):uiColor(h);
  const lead=x=>on&&((x==='a'&&g.as>g.hs)||(x==='h'&&g.hs>g.as)); const trail=x=>on&&((x==='a'&&g.as<g.hs)||(x==='h'&&g.hs<g.as));
  const plate=t=>{ const src=tvLogoSrc(t); return '<span class="bx-plate">'+(src?'<img class="bx-lg" src="'+src+'" alt="">':'<span class="bx-lg wsw" style="background:'+uiColor(t)+'"></span>')+'</span>'; };
  const row=(t,x,val)=>'<div class="bl'+(lead(x)?' w':'')+(g.played&&trail(x)?' l':'')+'">'+plate(t)+'<span class="bn">'+esc(t.disp)+(g.live&&g.pos===(x==='a'?'away':'home')?'<span class="bx-ball" title="Has the ball"></span>':'')+'</span>'+(on?'<span class="bs">'+scoreSpan(g,x,val)+'</span>':'')+'</div>';
  let status, foot='';
  if(g.live){ status='<span class="bx-tag live">Live</span><span class="bx-clk">'+esc(g.clk||'In progress')+'</span>'+(g.rz?'<span class="bx-tag rz">Red zone</span>':''); if(g.dd) foot='<div class="bx-foot">'+esc(g.dd)+(g.last?' <span class="dim">&middot; '+esc(String(g.last).slice(0,70))+'</span>':'')+'</div>'; }
  else if(g.played){ const w=g.as>g.hs?g.away:g.home; const c=g.spread!=null?covered(g,'home'):null; status='<span class="bx-tag fin">Final</span><span class="bx-clk">'+(g.as!==g.hs?esc(tshort(w))+' by '+Math.abs(g.as-g.hs):'Tie')+(g.ot?' (OT)':'')+'</span>'+(c?'<span class="bx-cov">'+(c==='P'?'push':esc(tshort(c==='W'?g.home:g.away))+' covered')+'</span>':''); }
  else { const p=proj(g); const pa=Math.round(p.pAway*100); status='<span class="bx-kick">'+esc(fmtDate(g.date,true).slice(0,3))+' '+esc(kick(g))+'</span>'+(g.tv?'<span class="bx-tv">'+esc(tvShort(g.tv))+'</span>':'')+(g.spread!=null?'<span class="bx-cov">'+esc(spreadStr(g,{short:true}))+'</span>':'');
    foot='<div class="bx-wp" title="Model win chance"><i style="width:'+pa+'%;background:'+ca+'"></i><i style="width:'+(100-pa)+'%;background:'+ch+'"></i></div><div class="bx-wpl"><span>'+pa+'%</span><span>model</span><span>'+(100-pa)+'%</span></div>'; }
  return '<a class="bcard'+(g.live?' islive':'')+(g.played?' isfinal':'')+(isFav(g)?' fav':'')+'" style="--i:'+i+';--ca:'+ca+';--ch:'+ch+'" href="#/game/'+g.id+'">'+row(a,'a',g.as)+row(h,'h',g.hs)+'<div class="bst">'+status+'</div>'+foot+'</a>'; }
function renderBoard(){ setNav(BOARD_NAV); document.body.classList.add('boardmode'); const gs=boardGames(); const per=window.innerWidth>=1680?16:12; const pages=Math.max(1,Math.ceil(gs.length/per)); if(BOARD_PAGE>=pages) BOARD_PAGE=0; const slice=gs.slice(BOARD_PAGE*per,(BOARD_PAGE+1)*per);
  const liveN=gs.filter(g=>g.live).length, finN=gs.filter(g=>g.played).length, upN=gs.length-liveN-finN;
  const stat=(n,l,c)=>'<div class="bx-stat '+c+'"><b>'+n+'</b><span>'+l+'</span></div>';
  if(pages>1&&!BOARD_TIMER){ BOARD_DUE=Date.now()+BOARD_MS; BOARD_TIMER=setTimeout(()=>{ BOARD_TIMER=null; BOARD_PAGE=(BOARD_PAGE+1)%pages; if((location.hash||'').startsWith('#/board')) renderBoard(); }, BOARD_MS); }
  const left=pages>1?Math.max(0,BOARD_DUE-Date.now()):0;
  const dots=pages>1?'<div class="bx-dots">'+Array.from({length:pages},(_,k)=>'<i class="'+(k===BOARD_PAGE?'on':'')+'"></i>').join('')+'</div>':'';
  view.innerHTML='<div class="board bx'+(QUIET?'':' anim')+'"><div class="bhead"><div class="bx-sign"><span>Big</span><span>Board</span></div><div class="bx-id"><span class="wordmark">Jamo <b>Sports Hub</b></span><span class="bx-wk">'+boardLabel(gs)+(LIVE.last?' &middot; scores '+new Date(LIVE.last).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}):'')+'</span></div>'
    +'<div class="bx-stats">'+stat(liveN,'live','lv')+stat(finN,'final','fn')+stat(upN,'to play','up')+'</div><div class="bx-clock" id="bx-clock">'+boardClockHTML()+'</div><a class="btn sm" href="'+BOARD_EXIT+'" id="board-exit" title="Esc">Exit</a>'
    +(pages>1?'<div class="bx-prog"><i style="animation-duration:'+BOARD_MS+'ms;animation-delay:-'+(BOARD_MS-left)+'ms"></i></div>':'')+'</div>'
    +'<div class="bgrid">'+(slice.length?slice.map(boardCard).join(''):'<div class="note">No games on the board right now.</div>')+'</div>'+(pages>1?'<div class="bx-foot2">'+dots+'<span>page '+(BOARD_PAGE+1)+' of '+pages+' &middot; turns every '+(BOARD_MS/1000)+' s &middot; arrow keys flip</span></div>':'')+'</div>';
  animateScores(view); if(!BOARD_CLOCK) BOARD_CLOCK=setInterval(boardTick,1000); }
function boardFlip(step){ const gs=boardGames(); const per=window.innerWidth>=1680?16:12; const pages=Math.max(1,Math.ceil(gs.length/per)); if(pages<2) return; clearTimeout(BOARD_TIMER); BOARD_TIMER=null; BOARD_PAGE=(BOARD_PAGE+step+pages)%pages; renderBoard(); }
window.addEventListener('hashchange', ()=>{ if(!(location.hash||'').startsWith('#/board')){ document.body.classList.remove('boardmode'); clearTimeout(BOARD_TIMER); BOARD_TIMER=null; } });
document.addEventListener('keydown', e=>{ if(!(location.hash||'').startsWith('#/board')) return; if(e.key==='Escape') location.hash=BOARD_EXIT; else if(e.key==='ArrowRight') boardFlip(1); else if(e.key==='ArrowLeft') boardFlip(-1); });

/* ---------- command palette ---------- */
let PAL_IDX=null, PAL_SEL=0;
function palIndex(){ if(PAL_IDX) return PAL_IDX; const out=[]; [['Scoreboard','#/scores'],['Schedule','#/schedule'],['Previews','#/previews'],['Night in review','#/digest'],['Standings','#/standings'],['NBA Cup groups','#/standings/cup'],['Power rankings','#/rankings'],['Title odds','#/rankings/odds'],['Playoff picture','#/playoffs'],['Playoff predictor','#/predict'],['Rooting guide','#/root'],['My bracket','#/predict/mine'],['League leaders','#/leaders'],['Rookie of the Year race','#/rookies'],['Player stats','#/players'],['Plus-minus','#/plusminus'],['Compare players','#/players/compare'],['Draft lottery','#/draft'],['Draft order','#/draft/order'],['Rookie class','#/draft/rookies'],['Salary cap','#/cap'],['Team payrolls','#/cap/payrolls'],['Contracts','#/cap/contracts'],['Luxury-tax calculator','#/cap/rules'],['Teams','#/teams'],['Bet tracker','#/my/bets'],['Compare teams','#/compare'],['TV guide','#/tv'],['Big board','#/board'],['Settings','#/settings']].forEach(p=>out.push({kind:'Page',label:p[0],href:p[1]})); TEAMS.forEach(t=>out.push({kind:'Team',label:t.full,sub:t.conf+' · '+t.div,href:'#/team/'+enc(t.ab)})); G.forEach(g=>{ const a=team(g.away), h=team(g.home); out.push({kind:'Game',label:a.disp+' at '+h.disp,sub:fmtDate(g.date,false)+(g.pre?' · preseason':'')+(g.played?' · final '+g.as+'-'+g.hs:''),href:'#/game/'+g.id}); }); Object.keys(ROST).forEach(ab=>ROST[ab].forEach(p=>{ out.push({kind:'Player',label:p.n,sub:tshort(ab)+' · '+p.pos,href:'#/player/'+enc(ab)+'/'+enc(p.n)}); })); return PAL_IDX=out; }
function palSearch(q){ q=q.trim().toLowerCase(); if(!q) return palIndex().filter(x=>x.kind==='Page').slice(0,12); const rank=x=>{ const l=x.label.toLowerCase(); if(l===q) return 0; if(l.startsWith(q)) return 1; if(l.includes(q)) return 2; const s=(x.sub||'').toLowerCase(); if(s.includes(q)) return 4; return 9; }; const kindBias={Page:0,Team:0.2,Player:0.4,Game:0.6}; return palIndex().map(x=>({x,r:rank(x)+ (kindBias[x.kind]||0)})).filter(o=>o.r<5).sort((a,b)=>a.r-b.r||a.x.label.length-b.x.label.length).slice(0,20).map(o=>o.x); }
function palOpen(){ let el=document.getElementById('palette'); if(!el){ el=document.createElement('div'); el.id='palette'; el.innerHTML='<div class="pal-box"><input id="pal-q" type="search" placeholder="Jump to a team, game, player or page…" autocomplete="off"><div id="pal-res" class="pal-res"></div><div class="pal-foot"><span class="dim">↑↓ to move · Enter to open · Esc to close</span></div></div>'; document.body.appendChild(el); el.addEventListener('click', e=>{ if(e.target===el) palClose(); }); } el.classList.add('on'); PAL_SEL=0; const q=document.getElementById('pal-q'); q.value=''; palDraw(); setTimeout(()=>q.focus(),10); q.oninput=()=>{ PAL_SEL=0; palDraw(); }; q.onkeydown=e=>{ const rows=[...document.querySelectorAll('#pal-res .pal-row')]; if(e.key==='ArrowDown'){ e.preventDefault(); PAL_SEL=Math.min(rows.length-1,PAL_SEL+1); palMark(); } else if(e.key==='ArrowUp'){ e.preventDefault(); PAL_SEL=Math.max(0,PAL_SEL-1); palMark(); } else if(e.key==='Enter'){ const r=rows[PAL_SEL]; if(r){ location.hash=r.dataset.href; palClose(); } } else if(e.key==='Escape'){ palClose(); } }; }
function palDraw(){ const q=(document.getElementById('pal-q')||{}).value||''; const res=palSearch(q); const box=document.getElementById('pal-res'); box.innerHTML=res.length?res.map((x,i)=>'<button class="pal-row'+(i===PAL_SEL?' on':'')+'" data-href="'+esc(x.href)+'"><span class="pal-kind">'+esc(x.kind)+'</span><span class="pal-label">'+esc(x.label)+'</span>'+(x.sub?'<span class="pal-sub">'+esc(x.sub)+'</span>':'')+'</button>').join(''):'<div class="mini" style="padding:12px">Nothing matches.</div>'; box.querySelectorAll('.pal-row').forEach(b=>b.onclick=()=>{ location.hash=b.dataset.href; palClose(); }); }
function palMark(){ const rows=[...document.querySelectorAll('#pal-res .pal-row')]; rows.forEach((r,i)=>r.classList.toggle('on', i===PAL_SEL)); if(rows[PAL_SEL]) rows[PAL_SEL].scrollIntoView({block:'nearest'}); }
function palClose(){ const el=document.getElementById('palette'); if(el) el.classList.remove('on'); }
document.addEventListener('keydown', e=>{ const tag=(e.target.tagName||'').toLowerCase(); const typing = tag==='input'||tag==='textarea'||tag==='select'||e.target.isContentEditable; if(((e.key==='/'&&!typing)||((e.key==='k'||e.key==='K')&&(e.metaKey||e.ctrlKey)))){ e.preventDefault(); palOpen(); } else if(e.key==='Escape') palClose(); });

/* ---------- in-page section links ---------- */
/* The team-page subnav points at sections inside the page. A bare "#s-sched" href reads as a route to the hash
   router and lands on the scoreboard, so the links carry the full team hash and are handled here: scroll to the
   section, clear of the sticky header, and light up the chip you are reading. */
let SUBNAV=null, SUBRAF=0, QUIET=false;
function stickyOffset(){ let o=10; document.querySelectorAll('.top, .subnav').forEach(el=>{ const cs=getComputedStyle(el); if(cs.position==='sticky'||cs.position==='fixed') o+=el.getBoundingClientRect().height+(el.classList.contains('top')?Math.max(0,parseFloat(cs.top)||0):0); }); return o; }
/* jump, never animate: a smooth scroll is silently ignored by some browsers when the tab is not painting */
function gotoSection(el){ if(!el) return; const top=Math.max(0, el.getBoundingClientRect().top+window.scrollY-stickyOffset()); window.scrollTo(0, top); }
function initSubnav(){ SUBNAV=null; const nav=document.querySelector('.subnav'); if(!nav) return; const links=[].slice.call(nav.querySelectorAll('a[data-sec]')); const secs=links.map(a=>document.getElementById(a.dataset.sec)).filter(Boolean); if(!secs.length) return; SUBNAV={links,secs}; markSubnav(); }
function markSubnav(){ if(!SUBNAV) return; if(!document.body.contains(SUBNAV.links[0])){ SUBNAV=null; return; } const off=stickyOffset()+18; let cur=SUBNAV.secs[0]; SUBNAV.secs.forEach(x=>{ if(x.getBoundingClientRect().top-off<=0) cur=x; }); SUBNAV.links.forEach(a=>a.classList.toggle('on', a.dataset.sec===cur.id)); }
window.addEventListener('scroll', ()=>{ if(!SUBNAV) return; const n=Date.now(); if(n-SUBRAF<80) return; SUBRAF=n; markSubnav(); }, {passive:true});
document.addEventListener('click', e=>{ const a=e.target.closest('a[data-sec]'); if(!a) return; const el=document.getElementById(a.dataset.sec); if(!el) return; e.preventDefault(); gotoSection(el); markSubnav(); const href=a.getAttribute('href'); if(href&&history.replaceState) history.replaceState(null,'',href); });

/* ---------- about, routing, boot ---------- */
function aboutHTML(){ return '<h2>How the numbers work</h2><p><b>Power rating</b> is points better than an average team on a neutral floor. The starting point is last season (this page\'s own fit) pulled '+Math.round((1-0.62)*100)+'% of the way back to average, then nudged toward what the betting lines for the first three weeks imply. Each game this season then counts as one "vote": the scoring margin (capped near '+CAP+', home court of '+HCA+' removed) plus the opponent\'s rating. Each margin is first cleared of shooting luck: the opponent\'s three-point percentage is set to the league rate (a defense controls how many threes it gives up, much less how many fall) and so is half of the team\'s own free-throw percentage; on this season\'s games that made the ratings predict better. The starting point counts as '+PRIOR_W+' games, so early results move things without swinging them wildly.</p><p><b>Who\'s missing.</b> Every regular gets a value from his box scores this season: how much more he produces per minute than a fill-in would, times his minutes (a star is worth 3 to 5 points, a solid starter about 1). When regulars sat out a game, that night\'s margin is credited back to the team before it counts, and so is a back-to-back, so the rating is the team <i>with its regulars, rested</i>. Each upcoming game then takes out the players on the injury report: fully for <i>out</i> until his expected return, partly for <i>day-to-day</i>. Tested on this season\'s games, this predicted results better than leaving injuries out.</p><p><b>Model line</b> is the rating gap plus '+HCA+' for the home team, less '+B2B+' for a team on the second night of a back-to-back, less the value of the regulars each team is missing. <b>Win probability</b> assumes results scatter around that line with a '+SD+'-point standard deviation, about what the NBA produces.</p><p><b>Edge</b> is the model line minus the market line. It is a lean, not a pick: 3+ points is worth a look, under 1.5 is noise.</p><p><b>Playoff odds</b> come from playing out every remaining game '+SIMS.toLocaleString()+' times, sorting the standings with the league\'s tiebreakers, playing the play-in, then best-of-seven series with home court in games 1, 2, 5 and 7. Because nobody knows exactly how good a team is, each simulated season also draws its own version of every rating: a spread of about 3 points before the season, narrowing as games are played. The same runs give seed odds, round-by-round odds, and a draft lottery drawn with the league\'s real odds (14% for each of the three worst records). The last two games of each team\'s 82, set after NBA Cup group play, are played against an average opponent.</p><p><b>Schedule strength</b> is the average power rating of every opponent on the schedule.</p><p>Scores, schedule and lines are a snapshot from '+asOfDisp()+'; live scores update on top of it while games are on.</p><p style="text-align:right"><button class="btn" id="dlg-close">Close</button></p>'; }
/* the header's height (the ticker changes it), so the sticky team subnav sits right under it; written only when it changes */
function syncTopH(){ const top=document.querySelector('.top'); if(!top) return; const h=Math.round(top.getBoundingClientRect().height); if(h&&h!==syncTopH.h){ syncTopH.h=h; document.documentElement.style.setProperty('--top-h',h+'px'); } }
window.addEventListener('resize',()=>{ cancelAnimationFrame(syncTopH.raf); syncTopH.raf=requestAnimationFrame(syncTopH); });
if(document.fonts&&document.fonts.ready) document.fonts.ready.then(syncTopH);
function RM(){ return !!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches); }
/* big numbers roll up once when a page opens, like a scoreboard. Plain integers (ranks, seeds) and live scores are left alone; the exact text always comes back. */
function countUp(root){ if(QUIET||!root||RM()||!window.requestAnimationFrame) return; const vh=window.innerHeight;
  const els=[...root.querySelectorAll('.tile .val, .thead.hero .rb .v, .root-big, .ghead.hero.final .sc-num')]; const rects=els.map(el=>el.getBoundingClientRect());
  els.forEach((el,i)=>{ if(el.children.length||el.classList.contains('tick')) return; const txt=el.textContent.trim(); const m=txt.match(/^([+−-]?)(\d{1,3}(?:\.\d+)?)(%?)$/); if(!m) return;
    const sc=el.classList.contains('sc-num'); if(!sc&&!m[1]&&!m[3]&&m[2].indexOf('.')<0) return;
    const r=rects[i], to=+m[2]; if(!to||r.bottom<0||r.top>vh) return;
    const dec=(m[2].split('.')[1]||'').length, dur=sc?900:700, t0=performance.now(); if(sc) el.style.minWidth=Math.ceil(r.width)+'px';
    const step=now=>{ if(!el.isConnected) return; const p=Math.min(1,(now-t0)/dur); if(p<1){ el.textContent=m[1]+(to*(1-Math.pow(1-p,3))).toFixed(dec)+m[3]; requestAnimationFrame(step); } else { el.textContent=txt; el.style.minWidth=''; } };
    requestAnimationFrame(step); }); }
let DRAW_IO=null, ENTER_T=0;
/* charts, meters and range bars draw in as each one scrolls into view. Nothing is hidden at rest: the class only starts a one-shot animation. */
function drawIn(root, fresh){ if(!root||QUIET||RM()||!('IntersectionObserver' in window)) return;
  if(!DRAW_IO) DRAW_IO=new IntersectionObserver(es=>es.forEach(e=>{ if(!e.isIntersecting) return; e.target.classList.add('draw'); DRAW_IO.unobserve(e.target); }),{rootMargin:'0px 0px 40px 0px'});
  else if(fresh) DRAW_IO.disconnect();
  const els=[...root.querySelectorAll('svg.chart:not(.scatter):not(.flow), svg.spark, svg.wp, .strip, .bar-h .trk, .pbar .pt, .race-bar, .rr-meter, .rr-bar')], vh=window.innerHeight;
  const seen=els.map(el=>{ const r=el.getBoundingClientRect(); return r.width>0&&r.bottom>0&&r.top<vh; });
  els.forEach((el,i)=>{ if(seen[i]) el.classList.add('draw'); else DRAW_IO.observe(el); }); }
/* entrances play once per navigation (#view.enter for 1.6s); rerenderQuiet() drops the class so live redraws never replay them */
function route(){ HOLD=0; view.classList.remove('in','enter'); void view.offsetWidth; routeInner(); applyPageTheme(); renderTicker(); animateScores(view); initSubnav(); if(window.jshDrawn) jshDrawn(); view.classList.add('enter'); clearTimeout(ENTER_T); ENTER_T=setTimeout(()=>view.classList.remove('enter'),1600); countUp(view); drawIn(view,true); if(LIVE.on&&!LIVE.busy&&liveGameId()) liveGameRefresh(); setTimeout(()=>view.classList.add('in'),0); }
function routeInner(){ const h=location.hash||'#/'; const parts=h.replace(/^#\/?/,'').split('/').map(dec); const r=parts[0]||''; if(!QUIET) window.scrollTo(0,0); try{ if(r===''||r==='scores'||r==='week'){ renderScores(parts[1], parts[2]); } else if(r==='schedule'){ renderSchedule(parts[1], parts[2]); } else if(r==='standings'){ renderStandings(parts[1]); } else if(r==='rankings'){ renderRankings(parts[1], parts[2]); } else if(r==='playoffs'){ renderPlayoffs(parts[1]); } else if(r==='leaders'){ renderLeaders(parts[1], parts[2]); } else if(r==='draft'){ renderDraft(parts[1], parts[2]); } else if(r==='cap'){ renderCap(parts[1], parts[2]); } else if(r==='trade'){ renderTrade(parts[1], parts[2]); } else if(r==='teams'){ renderTeams(); } else if(r==='team'){ renderTeam((parts[1]||'').split('#')[0]); const anchor=h.split('#').slice(2)[0]; if(anchor&&!QUIET){ const el=document.getElementById(anchor); if(el) setTimeout(()=>{ gotoSection(el); initSubnav(); },0); } } else if(r==='game'){ renderGame(parts[1]); } else if(r==='previews'){ renderPreviews(parts[1]); } else if(r==='digest'){ renderDigest(parts[1]); } else if(r==='player'){ renderPlayer(parts[1], parts[2]); } else if(r==='players'){ renderPlayers(parts[1], parts[2]); } else if(r==='plusminus'){ renderPlusMinus(parts[1]); } else if(r==='rookies'){ renderRookies(); } else if(r==='compare'){ renderCompare(parts[1], parts[2]); } else if(r==='tv'){ renderTV(parts[1]); } else if(r==='board'){ renderBoard(); } else if(r==='gamenight'){ renderGameNight(parts[1]); } else if(r==='cup'){ renderCup(); } else if(r==='review'){ renderReview(parts[1]); } else if(r==='uniforms'){ renderUniforms(parts[1]); } else if(r==='settings'){ renderSettings(); } else if(r==='predict'){ renderPredict(parts[1]); } else if(r==='root'){ renderRoot(parts[1], parts[2]); } else if(r==='my'){ if(parts[1]==='bets') renderBets(); else renderPredict(); } else renderScores(); }catch(e){ console.error(e); view.innerHTML='<div class="note">Something went wrong drawing this page ('+esc(e.message||e)+'). <a href="#/scores">Back to the scoreboard.</a></div>'; } }
window.addEventListener('hashchange', route);
document.addEventListener('click', e=>{ const tr=e.target.closest('tr.click, .gm.click, .dgr.click'); if(tr && !e.target.closest('a') && !e.target.closest('button')){ location.hash=tr.dataset.href; } });
document.addEventListener('keydown', e=>{ if(e.key!=='Enter') return; const el=e.target.closest && e.target.closest('.gm.click'); if(el){ location.hash=el.dataset.href; } });
let NAV_DEPTH=0; window.addEventListener('hashchange', ()=>{ NAV_DEPTH++; });
function backBar(fallback, crumbs){ return '<div class="crumb bb"><a href="#/" class="backbtn" data-fallback="'+esc(fallback)+'">&lsaquo; Back</a>'+(crumbs?'<span class="bb-t">'+crumbs+'</span>':'')+'</div>'; }
document.addEventListener('click', e=>{ const b=e.target.closest('a.backbtn'); if(!b) return; e.preventDefault(); if(NAV_DEPTH>0){ NAV_DEPTH-=2; history.back(); } else { location.hash=b.dataset.fallback; } });
document.addEventListener('click', e=>{ const j=e.target.closest('button.jump'); if(!j) return; const el=document.getElementById(j.dataset.target); if(el) el.scrollIntoView({block:'start'}); });
{ const q=$('#q'), res=$('#qres'); let sel=0; const run=()=>{ const v=q.value.trim().toLowerCase(); if(!v){ res.hidden=true; return; } const hits=TEAMS.filter(t=>t.full.toLowerCase().includes(v)||t.ab.toLowerCase().includes(v)||t.div.toLowerCase()===v).sort((a,b)=>(a.full.toLowerCase().startsWith(v)||a.nick.toLowerCase().startsWith(v)?0:1)-(b.full.toLowerCase().startsWith(v)||b.nick.toLowerCase().startsWith(v)?0:1)).slice(0,8); sel=0; res.innerHTML=hits.map((t,i)=>'<button data-n="'+t.ab+'" class="'+(i===sel?'on':'')+'">'+chip(t.ab,{nolink:true})+'<span class="mini">'+esc(t.div)+' · '+(SEASON_ON?recStr(t.ab):esc(t.rec26||''))+'</span></button>').join('')||'<div class="mini" style="padding:8px">No team matches.</div>'; res.hidden=false; res.querySelectorAll('button').forEach(b=>b.onclick=()=>{ location.hash='#/team/'+enc(b.dataset.n); res.hidden=true; q.value=''; }); }; q.addEventListener('input',run); q.addEventListener('focus',run); q.addEventListener('keydown',e=>{ const bs=res.querySelectorAll('button'); if(e.key==='ArrowDown'){ sel=Math.min(bs.length-1,sel+1); e.preventDefault(); } else if(e.key==='ArrowUp'){ sel=Math.max(0,sel-1); e.preventDefault(); } else if(e.key==='Enter'){ if(bs[sel]) bs[sel].click(); return; } else if(e.key==='Escape'){ res.hidden=true; return; } else return; bs.forEach((b,i)=>b.classList.toggle('on',i===sel)); }); document.addEventListener('click',e=>{ if(!e.target.closest('.search')) res.hidden=true; }); }
function asofBar(){ const el=$('#asof'); const played=G.filter(g=>g.played&&!g.pre).length; const ageDays=Math.max(0,Math.round((new Date(todayStr)-new Date(AS_OF_DATE))/86400000)); const counts=(SEASON_ON?played+' finals · ':'opening night '+fmtDate(OPENER,false)+' · ')+G.filter(g=>g.spread!=null).length+' games with lines · '+Object.keys(DEPTH_RAW).length+' depth charts'; el.innerHTML='<span><i class="dot '+(ageDays<=1?'ok':'warn')+'" title="'+(ageDays===0?'built today':ageDays===1?'built yesterday':'built '+ageDays+' days ago')+' · '+esc(counts)+'"></i>Updated <b>'+esc(asOfDisp())+'</b> · times in '+tzInfo().name+' <a href="#/settings">change</a><span class="asof-x"> · '+esc(counts)+'</span></span><button id="about">How the numbers work</button> <span id="livestamp"></span>'; $('#about').onclick=()=>{ const d=$('#dlg'); d.innerHTML=aboutHTML(); d.showModal(); $('#dlg-close').onclick=()=>d.close(); }; }
/* 12-30 (Jamo: "Fix the live game page shift too"): a page opened straight on a game in progress used to be drawn three times in a
   second - as a game still to come, again when the scoreboard answered, again when the play-by-play did. It now waits for both
   (they are asked for before this code even loads, see hubbar.html) and is drawn once; after HOLD_MS it is drawn with what is here. */
const HOLD_MS=1600;
function holdGame(){ if(!LIVE.on||document.hidden) return null; const m=(location.hash||'').match(/^#\/(game|gamenight)(?:\/([^\/#?]+))?(?=$|[#?])/); if(!m) return null; const g=m[2]?GI[dec(m[2])]:(m[1]==='gamenight'?gnPick(favAb()):null); if(!g||g.played||g.other) return null; const k=kickMs(g), n=Date.now(); return g.live||(k!=null&&n>k&&n-k<5*3600e3)?{g, night:m[1]==='gamenight'}:null; }
async function holdOpen(x){ HOLD=1; if(window.jshBoard) jshBoard(); const go=()=>{ if(HOLD) route(); }; const t=setTimeout(go,HOLD_MS); try{ await livePoll(true); if(x.night&&HOLD) await nlFetch(x.g); }catch(e){} clearTimeout(t); go(); liveSchedule(); }
applyTheme(); asofBar();
{ const x=holdGame(); if(x){ renderTicker(); holdOpen(x); } else { route(); if(LIVE.on) setTimeout(()=>{ livePoll(true).then(liveSchedule); }, 30); } }
})();
