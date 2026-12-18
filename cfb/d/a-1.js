
(function(){
'use strict';
/* =========================================================
   Jamo Sports Hub · College Football — 2026 college football hub (formerly Kramerica Industries)
   ========================================================= */
const AS_OF = 'Thu Dec 17, 2026 · 8:32 PM ET';
const AS_OF_DATE = '2026-12-17';
const HFA = 2.5;          // home-field points
const SD = 16;            // std dev of margin vs projection
const PRIOR_W = 4;        // preseason rating counts as this many games
const CAP = 28;           // margin cap

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const enc = s => encodeURIComponent(s);
const dec = s => { try { return decodeURIComponent(s); } catch(e){ return s; } };
const num1 = x => (x==null||isNaN(x)) ? '—' : (Math.round(x*10)/10).toFixed(1);
const ordinal = n => { const s=['th','st','nd','rd'], v=n%100; return n+(s[(v-20)%10]||s[v]||s[0]); };
const sgn = x => x > 0 ? '+' + num1(x) : num1(x);
const pct = p => Math.round(p*100) + '%';
const plur = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
function erf(x){ const t=1/(1+0.3275911*Math.abs(x)); const y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x); return x>=0?y:-y; }
const cdf = z => 0.5*(1+erf(z/Math.SQRT2));
const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function fmtDate(d, dow=true){ const [y,m,dd]=d.split('-').map(Number); const dt=new Date(y,m-1,dd); return (dow?DOW[dt.getDay()]+', ':'')+MON[m-1]+' '+dd; }
const DOWL = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
function fmtDateLong(d){ const [y,m,dd]=d.split('-').map(Number); const dt=new Date(y,m-1,dd); return DOWL[dt.getDay()]+', '+MON[m-1]+' '+dd+', '+y; }
const todayStr = (()=>{ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); })();

/* ---------- data: teams ---------- */
const ALIAS = {'St. Thomas-Minnesota':'St. Thomas','St. Thomas - Minnesota':'St. Thomas','Albany':'UAlbany','Tarleton':'Tarleton State','Texas A&M-Commerce':'East Texas A&M','UMass':'Massachusetts','FIU':'Florida International','Florida Intl':'Florida International','Miami (FL)':'Miami','Miami (Ohio)':'Miami (OH)','Hawaii':"Hawai'i",'San Jose State':'San José State','Louisiana-Monroe':'UL Monroe','Louisiana Monroe':'UL Monroe','Louisiana-Lafayette':'Louisiana','Appalachian State':'App State','Southern Mississippi':'Southern Miss','Connecticut':'UConn','Texas Christian':'TCU','Southern Methodist':'SMU','Brigham Young':'BYU','Central Florida':'UCF','Pitt':'Pittsburgh','Sam Houston State':'Sam Houston','North Carolina State':'NC State','Southern California':'USC','Alabama-Birmingham':'UAB','Texas-El Paso':'UTEP','Texas-San Antonio':'UTSA','Nevada-Las Vegas':'UNLV','Middle Tennessee State':'Middle Tennessee','Mississippi':'Ole Miss','Texas A&amp;M':'Texas A&M'};
const DISP = {'Massachusetts':'UMass','Florida International':'FIU'};
const SHORT = {'Southeast Missouri State':'SEMO','UT Rio Grande Valley':'UTRGV','Long Island University':'LIU','North Carolina A&T':'NC A&T','Arkansas-Pine Bluff':'Ark-Pine Bluff','Middle Tennessee':'MTSU','Massachusetts':'UMass','Florida International':'FIU','North Carolina Central':'NC Central','Mississippi State':'Miss State','Washington State':'Wash State','Western Kentucky':'W Kentucky','Eastern Michigan':'E Michigan','Western Michigan':'W Michigan','Central Michigan':'C Michigan','Northern Illinois':'N Illinois','North Dakota State':'NDSU','Sacramento State':'Sac State','Jacksonville State':'Jax State','New Mexico State':'NM State','Georgia Southern':'Ga Southern','Coastal Carolina':'Coastal','Colorado State':'Colo State','Oklahoma State':'Okla State','Kansas State':'K-State','Michigan State':'Mich State','Florida State':'Florida St','Boston College':'Boston Col','Arizona State':'Arizona St','Oregon State':'Oregon St','Iowa State':'Iowa State','San Diego State':'SDSU','San José State':'San José St','Louisiana Tech':'La Tech','Old Dominion':'ODU','James Madison':'JMU','Florida Atlantic':'FAU','East Carolina':'ECU','South Florida':'USF','Kennesaw State':'Kennesaw','Missouri State':'Missouri St','Bowling Green':'Bowling Grn','Georgia Tech':'Ga Tech','Virginia Tech':'Va Tech','Texas Tech':'Texas Tech','West Virginia':'W Virginia','South Carolina':'S Carolina','North Carolina':'N Carolina','Penn State':'Penn State','Ohio State':'Ohio State','Notre Dame':'Notre Dame','Texas A&M':'Texas A&M','Ole Miss':'Ole Miss','South Alabama':'S Alabama','Southern Miss':'So Miss','Arkansas State':'Ark State','Texas State':'Texas St','Utah State':'Utah State','Fresno State':'Fresno St','Boise State':'Boise St','Ball State':'Ball State','Kent State':'Kent State','Georgia State':'Ga State','App State':'App State','Wake Forest':'Wake','Northwestern':'N\'western'};
const norm = n => ALIAS[n] || n;
const T = {};       // every Division I team (FBS + FCS), by canonical name
const OTHER = {};   // D2/NAIA opponents that appear only as someone's schedule filler
const G = [];       // games
const POLLS = {CFP:{week:'',ranks:{},pts:{},fpv:{},prev:{},orv:''},AP:{week:'',ranks:{},pts:{},fpv:{},prev:{},orv:''},COACHES:{week:'',ranks:{},pts:{},fpv:{},prev:{},orv:''},FCSC:{week:'',ranks:{},pts:{},fpv:{},prev:{},orv:''},FCSM:{week:'',ranks:{},pts:{},fpv:{},prev:{},orv:''}};
let DEPTH = {};

function loadJSON(id){ const el=document.getElementById(id); if(!el) return null; try { return JSON.parse(el.textContent); } catch(e){ console.warn('bad json',id,e); return null; } }
function loadText(id){ const el=document.getElementById(id); return el ? el.textContent : ''; }

(loadJSON('d-teams')||[]).forEach(t => {
  const name = norm(t.name);
  T[name] = Object.assign({}, t, {name, disp: DISP[name]||name, level:'FBS', fcs:false, fpi:null, rating:0, prior:0});
});
/* FCS teams: id|school|mascot|conference|color|alt|stadium|city */
loadText('d-fcsteams').split('\n').forEach(l => { const p = l.trim().split('|'); if(p.length<8) return; const name = norm(p[1]); if(T[name]) return; T[name] = {name, disp: DISP[name]||name, level:'FCS', fcs:true, conf:p[3], fconf:p[3], div:null, coach:'', mascot:p[2], color:'#'+p[4], alt:'#'+(p[5]||'8A94A0'), stadium:p[6], city:p[7], rec2025:'', fpi:null, rating:0, prior:0}; });
const FEATURED = loadJSON('d-featured') || {};
Object.values(FEATURED).forEach(f => { const name = norm(f.name); T[name] = Object.assign({}, T[name]||{}, f, {name, disp: DISP[name]||name, level:'FCS', fcs:true, featured:false, conf:f.conf, fconf:f.conf, fpi:null, rating:0, prior:0}); });
/* ESPN FPI is loaded further down (const FPI, 2026-12-15) for display only; it never feeds t.rating or the model. */
{ const HEAD={'CFP|':'CFP','AP|':'AP','COACHES|':'COACHES','FCSCOACHES|':'FCSC','FCSMEDIA|':'FCSM'}; ['d-polls','d-pollsfcs'].forEach(blk=>{ let cur=null; loadText(blk).split('\n').forEach(l=>{ l=l.trim(); if(!l) return; const key=Object.keys(HEAD).find(k=>l.startsWith(k)); if(key){ cur=POLLS[HEAD[key]]; cur.week=l.slice(key.length); return; } if(!cur) return; if(l.startsWith('ORV|')){cur.orv=l.slice(4);return;} const p=l.split('|'); const n=norm(p[1]); cur.ranks[n]=+p[0]; cur.pts[n]=+p[2]; if(p[3]&&+p[3]>0) cur.fpv[n]=+p[3]; if(p[4]) cur.prev[n]=p[4]; }); }); }
/* the small rank next to a team name: the CFP committee's rank once it has ranked teams, the AP poll before that (Jamo, 2026-11-10); t.apPoll is always the AP poll */ var CFP_ON=Object.keys(POLLS.CFP.ranks).length>=10; Object.values(T).forEach(t=>{ t.fcsC=POLLS.FCSC.ranks[t.name]||null; t.fcsM=POLLS.FCSM.ranks[t.name]||null; t.ap=POLLS.AP.ranks[t.name]||null; t.apPts=POLLS.AP.pts[t.name]||0; t.coaches=POLLS.COACHES.ranks[t.name]||null; t.coachesPts=POLLS.COACHES.pts[t.name]||0; t.cfp=POLLS.CFP.ranks[t.name]||null; t.apPoll=t.ap; if(CFP_ON) t.ap=t.cfp; });
{ const parseORV = s => { const m={}; s.split(',').forEach(x=>{ const mm=x.trim().match(/^(.+?)\s+(\d+)$/); if(mm) m[norm(mm[1])]=+mm[2]; }); return m; }; const a=parseORV(POLLS.AP.orv), c=parseORV(POLLS.COACHES.orv); Object.values(T).forEach(t=>{ t.apORV=a[t.name]||0; t.coachesORV=c[t.name]||0; }); }
['SEC','Big Ten','ACC','Big 12','Ind','AAC','MW','Pac-12','Sun Belt','MAC','CUSA'].forEach(()=>{});
const CONF_ORDER = ['SEC','Big Ten','Big 12','ACC','Ind','AAC','Sun Belt','MW','Pac-12','MAC','CUSA'];
const FCS_ORDER = ['MVFC','Big Sky','CAA','Southern','UAC','Southland','Patriot','OVC','Ivy','Pioneer','SWAC','MEAC','NEC','FCS Indep.'];
const CONF_LONG = {SEC:'Southeastern Conference','Big Ten':'Big Ten Conference','Big 12':'Big 12 Conference',ACC:'Atlantic Coast Conference',Ind:'Independents',AAC:'American Conference','Sun Belt':'Sun Belt Conference',MW:'Mountain West','Pac-12':'Pac-12 Conference',MAC:'Mid-American Conference',CUSA:'Conference USA',
  MVFC:'Missouri Valley Football Conference','Big Sky':'Big Sky Conference',CAA:'Coastal Athletic Association',Southern:'Southern Conference',UAC:'United Athletic Conference',Southland:'Southland Conference',Patriot:'Patriot League',OVC:'Ohio Valley Conference',Ivy:'Ivy League',Pioneer:'Pioneer Football League',SWAC:'Southwestern Athletic Conference',MEAC:'Mid-Eastern Athletic Conference',NEC:'Northeast Conference','FCS Indep.':'FCS Independents'};
const P4 = new Set(['SEC','Big Ten','Big 12','ACC']);
const TIER = {'MVFC':-14,'Big Sky':-18,'CAA':-23,'Southern':-25,'UAC':-24,'Southland':-28,'Patriot':-30,'OVC':-29,'Ivy':-28,'Pioneer':-38,'SWAC':-34,'MEAC':-34,'NEC':-36,'FCS Indep.':-36};
const OTHER_R = -48;   // D2 / NAIA opponents
const isTBD = n => /^TB[AD]$/i.test(String(n||'').trim());
/* an opponent not named yet: never a page, never a record; other:true reuses every "no link" guard, and it stays out of OTHER */
const TBD_T = {name:'TBD',disp:'TBD',tbd:true,other:true,fcs:true,level:'TBD',conf:'',fconf:'',color:'#8A94A0',alt:'#CCD3DA',fpi:null,rating:null,prior:null,basis:'tbd',mascot:'',coach:'',stadium:'',city:'',rec2025:'',ap:null};
function team(n){ n=norm(n); if(T[n]) return T[n]; if(isTBD(n)) return TBD_T; if(!OTHER[n]) OTHER[n]={name:n,disp:n,conf:'Non-D1',fconf:'',level:'OTHER',other:true,fcs:true,color:'#8A94A0',alt:'#CCD3DA',fpi:null,rating:OTHER_R,prior:OTHER_R,basis:'other',mascot:'',coach:'',stadium:'',city:'',rec2025:''}; return OTHER[n]; }
function divTag(t){ if(t.tbd||t.level==='FBS') return ''; if(t.level==='OTHER') return '<span class="tag">Non-D1</span>'; return '<span class="tag">FCS'+(t.fconf?' · '+esc(t.fconf):'')+'</span>'; }
function tshort(n){ return SHORT[n] || (T[n]?T[n].disp:n); }

/* ---------- data: schedule + lines ---------- */
const NEUTRAL = {'2026-10-10|Texas|Oklahoma':'Cotton Bowl · Dallas','2026-10-31|Florida|Georgia':'Mercedes-Benz Stadium · Atlanta','2026-12-12|Navy|Army':'M&T Bank Stadium · Baltimore'};
const CHAMP = []; // championship-weekend placeholders
const CHAMP_VENUE = {'AT&T Stadium':'Big 12 Championship','Bank of America Stadium':'ACC Championship','Ford Field':'MAC Championship','Mercedes-Benz Stadium':'SEC Championship','Lucas Oil Stadium':'Big Ten Championship'};
{ const seenG=new Set(), G_BYID={}; ['d-sched','d-fcssched'].forEach(blk=>loadText(blk).split('\n').forEach(l=>{ l=l.trim(); if(!l) return; const p=l.split('|'); if(p.length<14) return; const wk=+p[0], date=p[1]; let away=norm(p[2]), home=norm(p[3]); const fcsBlk=blk==='d-fcssched'; if(isTBD(away)&&isTBD(home)){ const ven=p[14]||''; const lbl=Object.keys(CHAMP_VENUE).find(k=>ven.startsWith(k)); CHAMP.push({week:wk,date,time:p[7],tv:p[13],venue:ven,fcs:fcsBlk,href:'#/week/'+wk+(fcsBlk?'/fcs':''),label:lbl?CHAMP_VENUE[lbl]:(fcsBlk?'FCS game, teams TBA':'Conference championship')}); return; } if(isTBD(away)) away='TBD'; if(isTBD(home)) home='TBD'; const st=p[6]; const g={id:(date+'-'+away+'-'+home).toLowerCase().replace(/[^a-z0-9]+/g,'-'), week:wk, date, away, home, as:null, hs:null, played:false, time:p[7]||'TBD', kt:p[7]||'TBD', tv:p[13]||'', neutral: p[8]==='N' ? (p[14]||'Neutral site') : null, spread:null, total:null, mlA:null, mlH:null, src:'', status:st, tbd:(away==='TBD'?'away':home==='TBD'?'home':null)}; if(st==='FINAL'){ g.as=+p[4]; g.hs=+p[5]; g.played=true; } else if(st==='POSTPONED') g.time='Postponed'; else if(st==='DELAYED') g.time='Delayed'; else if(st==='CANCELED') g.time='Canceled'; else if(st==='IN_PROGRESS'||st==='HALFTIME'||st==='END_PERIOD'){ g.kt=p[7]; /* 11-28: the kickoff time is kept, for liveStale() */ g.time='In progress'; if(p[4]!==''){ g.as=+p[4]; g.hs=+p[5]; g.live=true; } } if(p[9]!==''){ g.spread=+p[9]; g.src='DraftKings'; } if(p[10]!=='') g.total=+p[10]; if(p[11]) g.mlA=+p[11]; if(p[12]) g.mlH=+p[12]; const ta=team(away), th=team(home); g.level = (ta.level==='FBS'||th.level==='FBS') ? 'FBS' : ((ta.level==='FCS'||th.level==='FCS') ? 'FCS' : 'OTHER'); g.conf = (p.length>15) ? (p[15]==='C' && !ta.other && !th.other) : (!ta.other && !th.other && ta.conf===th.conf && ta.conf!=='Ind' && ta.conf!=='FCS Indep.');
/* each side's rank at kickoff (0 = unranked); null on rows from before the feed carried it */
g.rkA = p.length>17 ? (+p[16]||0) : null; g.rkH = p.length>17 ? (+p[17]||0) : null; g.fbs = ta.level==='FBS' && th.level==='FBS'; g.fcsOnly = g.level!=='FBS'; if(seenG.has(g.id)){ const o=G_BYID[g.id]; if(o){ if(!o.played&&g.played){ o.as=g.as; o.hs=g.hs; o.played=true; o.live=false; o.status=g.status; } if(o.spread==null&&g.spread!=null){ o.spread=g.spread; o.src=g.src; } if(o.total==null&&g.total!=null) o.total=g.total; if(o.mlA==null&&g.mlA!=null){ o.mlA=g.mlA; o.mlH=g.mlH; } if(o.rkA==null&&g.rkA!=null){ o.rkA=g.rkA; o.rkH=g.rkH; } } return; } seenG.add(g.id); G_BYID[g.id]=g; G.push(g); })); }
const GI = {}; G.forEach(g=>GI[g.id]=g);
{ const byKey={}; G.forEach(g=>byKey[g.date+'|'+g.away+'|'+g.home]=g); loadText('d-lines').split('\n').forEach(l=>{ l=l.trim(); if(!l||l.startsWith('#')) return; const p=l.split('|'); const g=byKey[p[0]+'|'+norm(p[1])+'|'+norm(p[2])]; if(!g) return; if(g.played && /look-?ahead|opener/i.test(p[7]||'')) return; if(g.spread==null && p[3]!==''){ g.spread=+p[3]; g.src=p[7]||''; } if(g.total==null && p[4]!=='') g.total=+p[4]; if(g.mlA==null && p[5]) g.mlA=+p[5]; if(g.mlH==null && p[6]) g.mlH=+p[6]; }); }
const PREV = []; { const seenP=new Set(); ['d-prev','d-prevfcs'].forEach(id=>loadText(id).split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length<5||!p[0]||p[0]==='ERR') return; const k=p[0]+'|'+norm(p[1])+'|'+norm(p[2]); if(seenP.has(k)) return; seenP.add(k); PREV.push({date:p[0], away:norm(p[1]), home:norm(p[2]), as:+p[3], hs:+p[4], neutral:p[5]==='N', note:p[6]||''}); })); }
const WEEKS = [...new Set(G.map(g=>g.week).concat(CHAMP.map(c=>c.week)))].sort((a,b)=>a-b);
const WEEKRANGE = {}; G.filter(g=>!g.fcsOnly).concat(CHAMP.filter(c=>!c.fcs)).forEach(g=>{ const w=WEEKRANGE[g.week]||(WEEKRANGE[g.week]={min:g.date,max:g.date}); if(g.date<w.min) w.min=g.date; if(g.date>w.max) w.max=g.date; });
function currentWeek(){ for(const w of WEEKS){ if(!WEEKRANGE[w]) continue; if(WEEKRANGE[w].max<todayStr) continue; const gs=G.filter(g=>g.week===w&&!g.fcsOnly); const left=gs.filter(g=>!g.played).length; if(gs.length&&left/gs.length<=0.1&&WEEKS.includes(w+1)) continue; return w; } return WEEKS[WEEKS.length-1]; }
const CUR_WEEK = currentWeek();
DEPTH = loadJSON('d-depth') || {};
/* patch95: the 247 roster feed sometimes sends the literal text "System.String" for an empty field */
Object.values(DEPTH).forEach(d=>(d&&d.depth||[]).forEach(p=>(p.players||[]).forEach(pl=>Object.keys(pl).forEach(k=>{ if(pl[k]==='System.String') pl[k]=''; }))));
{ const d={}; Object.keys(DEPTH).forEach(k=>{ d[norm(k)]=DEPTH[k]; }); DEPTH=d; }

/* ---------- model: power ratings ---------- */
const ALL = () => Object.values(T).concat(Object.values(OTHER));
const teamGames = {}; G.forEach(g=>{ [g.away,g.home].forEach(n=>{ if(isTBD(n)) return; (teamGames[n]=teamGames[n]||[]).push(g); }); });
/* Preseason rating for every Division I team, fit from the complete 2025 season (FBS, FCS and both playoffs)
   with the same margin-plus-opponent method used in season. Every team then starts 2026 from its 2025 number, pulled a
   quarter of the way back toward its league's typical level to allow for roster turnover (FBS: the conference's 2025
   average; FCS: the league tier). ESPN FPI is not used in the ratings (patch93, Jamo's call; it is shown separately as ESPN's since 2026-12-15). Division II and NAIA opponents carry a fixed placeholder. */
/* where a 2025 fit starts for an FBS team (patch93): roughly the Power 4 / independent / Group of 6 split */
const FBS_BASE = {'SEC':7,'Big Ten':7,'Big 12':4,'ACC':3,'Ind':3,'Pac-12':-4,'AAC':-5,'MW':-7,'Sun Belt':-7,'MAC':-10,'CUSA':-11};
(function preseason(){
  const gm = {}; PREV.forEach(p => { (gm[p.away] = gm[p.away] || []).push(p); (gm[p.home] = gm[p.home] || []).push(p); });
  const names = Object.keys(gm); const r = {};
  names.forEach(n => { const t = T[n]; r[n] = t ? (t.level === 'FBS' ? (FBS_BASE[t.conf] ?? -6) : (TIER[t.conf] ?? -30)) : OTHER_R; });
  const pr = Object.assign({}, r);
  for (let it = 0; it < 25; it++) { const next = {}; names.forEach(n => { let sum = 0, cnt = 0; gm[n].forEach(p => { const home = p.home === n; const opp = home ? p.away : p.home; let m = capMargin(home ? p.hs - p.as : p.as - p.hs); if (!p.neutral) m += home ? -HFA : HFA; sum += m + (r[opp] ?? OTHER_R); cnt++; }); next[n] = (3 * pr[n] + sum) / (3 + cnt); }); names.forEach(n => r[n] = next[n]); }
  Object.values(T).forEach(t => { t.r2025 = r[t.name] ?? null; if (t.level === 'FCS') { let w = 0, l = 0; (gm[t.name] || []).forEach(p => { const home = p.home === t.name; if (home ? p.hs > p.as : p.as > p.hs) w++; else l++; }); if (w + l) t.rec2025 = w + '-' + l; } });
})();
const CONF25 = {}; Object.values(T).forEach(t => { if (t.level === 'FBS' && t.r2025 != null) (CONF25[t.conf] = CONF25[t.conf] || []).push(t.r2025); });
Object.keys(CONF25).forEach(c => { const a = CONF25[c]; CONF25[c] = a.reduce((x, y) => x + y, 0) / a.length; });
Object.values(T).forEach(t => { if (t.level === 'FBS') { const cm = CONF25[t.conf] ?? (FBS_BASE[t.conf] ?? -6); t.prior = t.r2025 != null ? 0.75 * t.r2025 + 0.25 * cm : cm; t.basis = t.r2025 != null ? '2025' : 'tier'; } else { const tier = TIER[t.conf] ?? -30; t.prior = t.r2025 != null ? 0.75 * t.r2025 + 0.25 * tier : tier; t.basis = t.r2025 != null ? '2025' : 'tier'; } t.rating = t.prior; });
Object.values(OTHER).forEach(t => { t.prior = OTHER_R; t.rating = OTHER_R; });
function capMargin(m){ const s=Math.sign(m), a=Math.abs(m); return s*(a<=CAP ? a : CAP + (a-CAP)*0.25); }
(function fit(){ const teams=ALL(); for(let it=0;it<20;it++){ const next={}; teams.forEach(t=>{ let sum=0,n=0; (teamGames[t.name]||[]).forEach(g=>{ if(!g.played) return; const home=g.home===t.name; const opp=team(home?g.away:g.home); let m=home?(g.hs-g.as):(g.as-g.hs); m=capMargin(m); if(!g.neutral) m += home?-HFA:HFA; sum += m + opp.rating; n++; }); next[t.name]=(PRIOR_W*t.prior+sum)/(PRIOR_W+n); }); teams.forEach(t=>t.rating=next[t.name]); } })();
/* An opponent still to be named is rated as the average of the teams it can be: same-conference teams with no other
   game that week (and not hosting a TBD game themselves), else the rest of the conference, else the level average. */
{ const busy={}, hostsTBD={}; G.forEach(g=>{ const m=g.tbd?hostsTBD:busy; const s=(m[g.week]=m[g.week]||new Set()); if(g.tbd) s.add(g.tbd==='away'?g.home:g.away); else { s.add(g.away); s.add(g.home); } });
  const avg=a=>a.length?a.reduce((x,t)=>x+t.rating,0)/a.length:null;
  G.forEach(g=>{ if(!g.tbd) return; const n=team(g.tbd==='away'?g.home:g.away); const b=busy[g.week]||new Set(), ht=hostsTBD[g.week]||new Set();
    const mates=(!n.other&&n.conf!=='Ind'&&n.conf!=='FCS Indep.') ? Object.values(T).filter(t=>t.conf===n.conf&&t.name!==n.name) : [];
    const pool=mates.filter(t=>!b.has(t.name)&&!ht.has(t.name)); g.tbdPool=pool.map(t=>t.name);
    g.tbdR = avg(pool) ?? avg(mates) ?? (n.level==='FBS' ? avg(Object.values(T).filter(t=>t.level==='FBS')) : n.level==='FCS' ? (TIER[n.conf] ?? -30) : OTHER_R); }); }
const FBS = Object.values(T).filter(t=>t.level==='FBS').sort((a,b)=>b.rating-a.rating); FBS.forEach((t,i)=>t.prank=i+1);
const FCSD1 = Object.values(T).filter(t=>t.level==='FCS').sort((a,b)=>b.rating-a.rating); FCSD1.forEach((t,i)=>t.frank=i+1);


function sideRating(g, side){ return g.tbd===side ? g.tbdR : team(side==='home'?g.home:g.away).rating; }
/* 2026-11-30 (Jamo: "Make all the stats, analytics, and app smarter"): a walk-forward test of this season (every game scored with
   ratings fit only on the games before it, 706 FBS games, tuned on alternate weeks and checked on the others) showed the betting line
   carries a lot the ratings cannot see (injuries, depth, motivation): log loss 0.539 for the ratings alone, 0.510 for the line,
   0.516 for 30% ratings + 70% line, better on both halves of the season. So the hub's WIN CHANCE (pHome, the live win odds' starting
   point mu, projected records) leans on the line when there is one: W_RATING of the rating, the rest the line. The hub's own numbers
   are untouched everywhere they are the point: the power rating, the model spread, the model-vs-market edge and the model's record.
   Changing the knobs (home field, shrinkage, margin cap, recency) did not hold up out of sample, so they stay.
   Re-tested 2026-12-05 on the full season (898 FBS games with a closing line), each half graded separately: less rating weight
   won on both halves (log loss weeks 1-7: 0.395 at 30%/SD 16, 0.386 at 10%/SD 15, 0.384 line only; weeks 8-14: 0.561, 0.558,
   0.558), and line-led chances want a slightly tighter spread (SD_MKT 15; the line misses by 15.0 points on average). Jamo approved
   10% so the hub's ratings still count. Ratings-only numbers (simulations, pModel) keep SD 16, which still tests best for them. */
const W_RATING = 0.1, SD_MKT = 15;
function proj(g){ const diff = sideRating(g,'home') - sideRating(g,'away') + (g.neutral?0:HFA); const mu = (g.spread!=null&&!g.played) ? W_RATING*diff + (1-W_RATING)*(-g.spread) : diff; const ph = cdf(mu/(mu!==diff?SD_MKT:SD)); const out={diff, mu, modelSpread:-diff, pHome:ph, pAway:1-ph, pModel:cdf(diff/SD), blended:mu!==diff}; if(g.spread!=null){ out.edge = diff + g.spread; /* + => model likes home more than market */ out.mktPHome = cdf(-g.spread/SD_MKT); } return out; }
/* The model as it stood before a game. For a finished game the ratings are fit only through the week before, so
   "Model had", the pregame win chance and the edge are what the model said beforehand, not with the result baked in. */
function projAt(g){ if(!g.played||g.post) return proj(g); let r; try{ r=fitRatings(g.week-1); }catch(e){ return proj(g); } const h=team(g.home), a=team(g.away); const rh=r[h.name]!=null?r[h.name]:h.prior, ra=r[a.name]!=null?r[a.name]:a.prior; const diff=rh-ra+(g.neutral?0:HFA); const ph=cdf(diff/SD); const out={diff, modelSpread:-diff, pHome:ph, pAway:1-ph, pre:true}; if(g.spread!=null){ out.edge=diff+g.spread; out.mktPHome=cdf(-g.spread/SD_MKT); } return out; }
function covered(g, side){ /* side: 'home'|'away' ; returns 'W','L','P' or null */ if(!g.played||g.spread==null) return null; const m=(g.hs-g.as)+g.spread; if(m===0) return 'P'; const homeCov=m>0; return (side==='home')===homeCov?'W':'L'; }
function ouResult(g){ if(!g.played||g.total==null) return null; const t=g.hs+g.as; return t===g.total?'P':(t>g.total?'O':'U'); }

const statCache = {};
function stats(name){ if(statCache[name]) return statCache[name]; const t=team(name); const gs=(teamGames[name]||[]).slice().sort((a,b)=>a.date<b.date?-1:1); const s={w:0,l:0,cw:0,cl:0,pf:0,pa:0,ats:{w:0,l:0,p:0},ou:{o:0,u:0,p:0},hw:0,hl:0,aw:0,al:0,rw:0,rl:0,fbsw:0,fbsl:0,played:[],upcoming:[],streak:'',last:null,sosPlayed:null,sosAll:null,sosRemain:null,expWins:0,expConfWins:0,dist:null,bowl:null,maxMargin:null,minMargin:null,confRemain:0}; let sPl=[],sAll=[],sRem=[]; let streakType=null,streakN=0; gs.forEach(g=>{ const home=g.home===name; const opp=team(home?g.away:g.home); const oppR=sideRating(g, home?'away':'home'); sAll.push(oppR); if(g.played){ const pf=home?g.hs:g.as, pa=home?g.as:g.hs; const win=pf>pa; s.pf+=pf; s.pa+=pa; if(win) s.w++; else s.l++; if(g.conf){ if(win) s.cw++; else s.cl++; } if(!g.neutral){ if(home){ win?s.hw++:s.hl++; } else { win?s.aw++:s.al++; } } if(!opp.fcs){ win?s.fbsw++:s.fbsl++; } { const oRk=home?g.rkA:g.rkH; if(oRk!=null ? oRk>0 : !!opp.ap){ win?s.rw++:s.rl++; } } const c=covered(g, home?'home':'away'); if(c==='W') s.ats.w++; else if(c==='L') s.ats.l++; else if(c==='P') s.ats.p++; const ou=ouResult(g); if(ou==='O') s.ou.o++; else if(ou==='U') s.ou.u++; else if(ou==='P') s.ou.p++; const mg=pf-pa; if(s.maxMargin==null||mg>s.maxMargin) s.maxMargin=mg; if(s.minMargin==null||mg<s.minMargin) s.minMargin=mg; sPl.push(oppR); const st=win?'W':'L'; if(streakType===st) streakN++; else { streakType=st; streakN=1; } s.played.push(g); s.last=g; } else if(g.status==='CANCELED'||g.status==='POSTPONED'){ /* off the schedule for now: not played, not to come */ } else { const p=proj(g); const pw=home?p.pHome:p.pAway; s.expWins+=pw; if(g.conf){ s.expConfWins+=pw; s.confRemain++; } sRem.push(oppR); s.upcoming.push(Object.assign({pw},{g})); } }); s.streak = streakType? streakType+streakN : '—'; const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null; s.sosPlayed=avg(sPl); s.sosAll=avg(sAll); s.sosRemain=avg(sRem); s.gp=s.w+s.l; s.margin = s.gp? (s.pf-s.pa)/s.gp : null; /* win distribution */ let dist=[1]; s.upcoming.forEach(u=>{ const nd=new Array(dist.length+1).fill(0); dist.forEach((v,k)=>{ nd[k]+=v*(1-u.pw); nd[k+1]+=v*u.pw; }); dist=nd; }); s.dist=dist.map((p,k)=>({wins:s.w+k,p})); s.bowl = s.dist.filter(d=>d.wins>=6).reduce((x,d)=>x+d.p,0); s.projW = s.w+s.expWins; s.projL = s.l + (s.upcoming.length - s.expWins); s.projCW = s.cw + s.expConfWins; s.projCL = s.cl + (s.confRemain - s.expConfWins); statCache[name]=s; return s; }
const SOS_RANK = {}; { const arr=FBS.map(t=>({n:t.name,v:stats(t.name).sosAll??-99})).sort((a,b)=>b.v-a.v); arr.forEach((x,i)=>SOS_RANK[x.n]=i+1); }

/* ---------- formatting helpers ---------- */
function spreadStr(g, opts={}){ if(g.spread==null) return '—'; const s=g.spread; if(s===0) return 'PK'; const fav = s<0? g.home : g.away; const n = Math.abs(s); return (opts.short?tshort(fav):team(fav).disp)+' -'+(Number.isInteger(n)?n:n.toFixed(1)); }
function modelStr(g, opts={}){ if(g.tbd) return '—'; const p=projAt(g); const d=p.diff; if(Math.abs(d)<0.05) return 'PK'; const fav=d>0?g.home:g.away; return (opts.short?tshort(fav):team(fav).disp)+' -'+num1(Math.abs(d)); }
function mlStr(v){ if(v==null) return '—'; return (v>0?'+':'')+v; }
/* Networks arrive as simulcast lists ("ACC Network & ACCNX"); show the lead channel. */
const TVMAP={'ACC Network':'ACCN','ACC Network Extra':'ACCNX','SEC Network':'SECN','SEC Network+':'SECN+','Big Ten Network':'BTN','CBS Sports Network':'CBSSN','Mountain West+':'MW+','USA Net':'USA','USA Network':'USA','ESPN Deportes':'ESPN'};
function tvShort(tv){ if(!tv) return ''; let first=String(tv).split(/\s*[&/]\s*/)[0].trim(); return TVMAP[first]||first; }
function recStr(name){ const s=stats(name); return s.w+'-'+s.l; }
function confRecStr(name){ const s=stats(name); return s.cw+'-'+s.cl; }
function rankBadge(t){ if(t.fcs) return '<span class="tag">FCS</span>'; return t.ap? '<span class="apr">#'+t.ap+'</span>' : ''; }
function chip(name, opts={}){ const t=team(name); const nm = opts.short? tshort(name) : t.disp; const lg=logoOf(t); const inner=(lg?'<img class="sw sw-logo" src="'+lg.icon+'" alt="">':'<span class="sw" style="background:'+uiColor(t)+'"></span>')+ (t.ap && !opts.norank ? '<span class="apr">'+t.ap+'</span>':'') + '<span class="nm">'+esc(nm)+'</span>'; if(t.other||opts.nolink) return '<span class="chip">'+inner+'</span>'; return '<span class="chip"><a href="#/team/'+enc(name)+'">'+inner+'</a></span>'; }
function mono(t, size){ if(t.tbd) return '<div class="mono" style="background:var(--line);color:var(--ink-3);text-shadow:none">?</div>'; const initials = t.disp.split(/\s+/).filter(x=>/[A-Za-z]/.test(x)).map(x=>x[0].toUpperCase()).slice(0,3).join(''); const lg=logoOf(t); if(lg) return '<div class="mono logo"><img src="'+(lg.espn?lg.wm:lg.icon)+'" alt="'+esc(t.disp)+'" loading="lazy"></div>'; const bg=uiColor(t); return '<div class="mono" style="background:'+bg+';color:'+monoInk(bg)+'">'+esc(initials)+'</div>'; }
/* Team colors as drawn: very dark primaries get lifted on the black theme, very light ones get deepened on the light theme, so swatches, monograms and accent bars stay visible. */
function uiColor(t){ const raw=(t&&t.color)||'#8A94A0'; const c=hexRgb(raw); if(!c) return esc(raw); const dark=isDarkMode(); const L=lum(c); if(dark&&L<0.045) return rgbHex(mix(c,[255,255,255],0.34)); if(!dark&&L>0.8) return rgbHex(mix(c,[18,26,36],0.3)); return esc(raw); }
function monoInk(hex){ const c=hexRgb(hex); if(!c) return '#FFFFFF'; return contrast(c,[255,255,255])>=2.4?'#FFFFFF':'#121A24'; }
function pillATS(c){ if(c==='W') return '<span class="pill win">Cover</span>'; if(c==='L') return '<span class="pill loss">No cover</span>'; if(c==='P') return '<span class="pill push">Push</span>'; return ''; }
function edgeCell(g){ const p=projAt(g); if(p.edge==null) return '<span class="dim">—</span>'; const e=p.edge; const who = e>0? g.home : g.away; const cls = Math.abs(e)>=3?'pos':(Math.abs(e)>=1.5?'':'zero'); return '<span class="'+cls+'">'+esc(tshort(who))+' '+sgn(Math.abs(e))+'</span>'; }
/* patch102: the field's name since Oct. 9, 2026 (BYU Athletics) */
if(T['BYU']&&/LaVell Edwards/i.test(T['BYU'].stadium||'')) T['BYU'].stadium='PV3 Field at LaVell Edwards Stadium';
function venue(g){ if(g.neutral) return g.neutral+' (neutral)'; const h=team(g.home); return h.stadium? h.stadium+' · '+h.city : (h.city||''); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(toast._t); toast._t=setTimeout(()=>t.classList.remove('show'),2200); }

/* ---------- tooltip ---------- */
let tipEl=null; function showTip(html,x,y){ if(!tipEl){ tipEl=document.createElement('div'); tipEl.className='tip'; document.body.appendChild(tipEl);} tipEl.innerHTML=html; tipEl.style.left=(x+12)+'px'; tipEl.style.top=(y+12)+'px'; tipEl.hidden=false; } function hideTip(){ if(tipEl) tipEl.hidden=true; }
/* tooltips follow a real mouse only; a phone tap used to leave one stuck on screen (tip_fix, 2026-10-18) */
const TIP_HOVER = !window.matchMedia || window.matchMedia('(hover: hover) and (pointer: fine)').matches;
document.addEventListener('pointermove', e=>{ if(e.pointerType!=='mouse'||!TIP_HOVER){ hideTip(); return; } const el=e.target.closest&&e.target.closest('[data-tip]'); if(el){ showTip(el.getAttribute('data-tip'), e.clientX, e.clientY); } else hideTip(); });
['touchstart','scroll','wheel'].forEach(ev=>document.addEventListener(ev, hideTip, {passive:true, capture:true}));
document.addEventListener('pointerdown', e=>{ if(e.pointerType!=='mouse') hideTip(); }, true);
window.addEventListener('hashchange', hideTip); window.addEventListener('blur', hideTip);

/* ---------- charts ---------- */
function winDistChart(s){ const d=s.dist; if(!d||d.length<2) return '<div class="mini">No remaining games to project.</div>'; const W=520,H=150,pl=28,pb=26,pt=8; const max=Math.max(...d.map(x=>x.p)); const bw=(W-pl-8)/d.length; let out='<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Chance of each final win total">'; const ticks=[0,0.5,1].map(f=>f*max); ticks.forEach(v=>{ const y=pt+(H-pt-pb)*(1-v/max); out+='<line class="grid" x1="'+pl+'" x2="'+(W-8)+'" y1="'+y+'" y2="'+y+'"/><text x="'+(pl-4)+'" y="'+(y+4)+'" text-anchor="end">'+Math.round(v*100)+'%</text>'; }); d.forEach((x,i)=>{ const h=(H-pt-pb)*(x.p/max); const y=pt+(H-pt-pb)-h; const cx=pl+i*bw; const most = x.p===max; out+='<rect class="'+(most?'gold':'s1')+'" x="'+(cx+2)+'" y="'+y+'" width="'+(bw-4)+'" height="'+h+'" rx="3" data-tip="<b>'+x.wins+' wins</b>: '+pct(x.p)+'"/>'; if(x.p>=0.06) out+='<text x="'+(cx+bw/2)+'" y="'+(y-3)+'" text-anchor="middle" class="'+(most?'lbl':'')+'">'+Math.round(x.p*100)+'%</text>'; out+='<text x="'+(cx+bw/2)+'" y="'+(H-8)+'" text-anchor="middle">'+x.wins+'</text>'; }); out+='<line class="axis" x1="'+pl+'" x2="'+(W-8)+'" y1="'+(H-pb)+'" y2="'+(H-pb)+'"/></svg>'; return out; }
function marginChart(name){ const s=stats(name); const gs=s.played; if(!gs.length) return '<div class="mini">No games played yet.</div>'; const W=520,H=150,pl=30,pb=28,pt=10; const vals=gs.map(g=>{ const home=g.home===name; return {m:(home?g.hs-g.as:g.as-g.hs), g, opp: home?g.away:g.home}; }); const mx=Math.max(14,...vals.map(v=>Math.abs(v.m))); const bw=Math.min(60,(W-pl-8)/vals.length); const y0=pt+(H-pt-pb)/2; let out='<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Scoring margin by game">'; [-mx,0,mx].forEach(v=>{ const y=y0-(H-pt-pb)/2*(v/mx); out+='<line class="'+(v===0?'axis':'grid')+'" x1="'+pl+'" x2="'+(W-8)+'" y1="'+y+'" y2="'+y+'"/><text x="'+(pl-4)+'" y="'+(y+4)+'" text-anchor="end">'+(v>0?'+':'')+v+'</text>'; }); vals.forEach((v,i)=>{ const h=Math.abs(v.m)/mx*(H-pt-pb)/2; const x=pl+i*bw+4; const y=v.m>=0? y0-h : y0; out+='<rect class="'+(v.m>=0?'win':'loss')+'" x="'+x+'" y="'+y+'" width="'+(bw-8)+'" height="'+Math.max(h,1)+'" rx="3" data-tip="<b>'+esc(v.g.home===name?'vs ':'at ')+esc(tshort(v.opp))+'</b><br>'+(v.m>0?'W':'L')+' '+(v.g.home===name?v.g.hs+'-'+v.g.as:v.g.as+'-'+v.g.hs)+' ('+(v.m>0?'+':'')+v.m+')"/>'; out+='<text x="'+(x+(bw-8)/2)+'" y="'+(H-10)+'" text-anchor="middle">'+esc(tshort(v.opp).slice(0,10))+'</text>'; }); out+='</svg>'; return out; }
function confStrip(t){ const peers=Object.values(T).filter(x=>x.conf===t.conf).sort((a,b)=>b.rating-a.rating); if(peers.length<2) return '<div class="mini">No conference peers on the schedule yet.</div>'; const W=520,H=64; const lo=Math.min(...peers.map(x=>x.rating))-2, hi=Math.max(...peers.map(x=>x.rating))+2; const X=v=>16+(W-32)*(v-lo)/(hi-lo); let out='<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Power rating compared with conference"><line class="axis" x1="16" x2="'+(W-16)+'" y1="34" y2="34"/>'; [lo+2,hi-2].forEach(v=>{ out+='<text x="'+X(v)+'" y="56" text-anchor="middle">'+num1(v)+'</text>'; }); peers.forEach(p=>{ if(p.name===t.name) return; out+='<circle class="dot" cx="'+X(p.rating)+'" cy="34" r="5" data-tip="<b>'+esc(p.disp)+'</b> '+num1(p.rating)+'"/>'; }); out+='<circle class="dotme" cx="'+X(t.rating)+'" cy="34" r="7" data-tip="<b>'+esc(t.disp)+'</b> '+num1(t.rating)+'"/><text class="lbl" x="'+X(t.rating)+'" y="18" text-anchor="middle">'+esc(t.disp)+' '+num1(t.rating)+'</text></svg>'; return out; }
function remainStrip(name){ const s=stats(name); const gs=(teamGames[name]||[]).slice().sort((a,b)=>a.date<b.date?-1:1); if(!gs.length) return ''; const lo=-26, hi=30; let out='<div class="strip">'; gs.forEach(g=>{ const home=g.home===name; const opp=team(home?g.away:g.home); const oR=sideRating(g, home?'away':'home'); const h=Math.max(6, (oR-lo)/(hi-lo)*54); let cls='u'; if(g.played){ const w = home? g.hs>g.as : g.as>g.hs; cls = w?'w':'l'; } else if(opp.other&&!opp.tbd) cls='ufcs'; const p=proj(g); const pw=home?p.pHome:p.pAway; out+='<div class="bar '+cls+'" style="height:'+h+'px" data-tip="<b>'+(home?'vs ':'at ')+(opp.tbd?'opponent TBD':esc(opp.disp))+'</b> · Wk '+g.week+'<br>'+(opp.tbd?'Placeholder rating '+num1(oR)+' (average of the possible opponents)':'Opp rating '+num1(oR)+(g.played?'':'<br>Win chance '+pct(pw)))+'"></div>'; }); out+='</div>'; return out; }

/* ---------- views ---------- */
const view = $('#view');
function setNav(r){ /* patch96: every page has its own tab now */ document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on', a.dataset.r===r)); }
/* patch97: open every week picker scrolled to the week on screen, whatever drew the page */
function centerWk(){ view.querySelectorAll('.wk').forEach(wk=>{ const on=wk.querySelector('a.on'); if(on&&wk.scrollWidth>wk.clientWidth) wk.scrollLeft=Math.max(0,on.offsetLeft-wk.offsetLeft-(wk.clientWidth-on.offsetWidth)/2); }); }
if(window.MutationObserver) new MutationObserver(()=>setTimeout(centerWk,0)).observe(view,{childList:true});
function weekPills(active, base){ const WS=(base==='#/week/'&&BOWLS.length)?WEEKS.concat([99]):WEEKS; const hf=w=>base+(w===99?'bowls':w); const i=WS.indexOf(active); const prev=i>0?WS[i-1]:null, next=i>=0?WS[i+1]:null; return '<div class="wk">'+(prev!=null?'<a href="'+hf(prev)+'" class="arrow" title="Previous week">&lsaquo;</a>':'')+WS.map(w=>'<a href="'+hf(w)+'" class="'+(w===active?'on':'')+'">'+(w===99?'Bowls':w===15?'Army-Navy':w===14?'Champ.':'Wk '+w)+'</a>').join('')+(next!=null?'<a href="'+hf(next)+'" class="arrow" title="Next week">&rsaquo;</a>':'')+'</div>'; }
/* the rank in scoreboard rows (2026-11-10, Jamo: "Add the playoff ranking to the CFB scoreboard rows"): a gold badge when it is
   the College Football Playoff committee's rank (CFP_ON), the plain gray AP number before the committee starts; cfpRankKeyHTML() is
   the one-line key under the scoreboard's filter row */
function rkTag(t, inl){ if(!t||!t.ap) return ''; return CFP_ON ? '<span class="apr cfpr" title="College Football Playoff ranking">'+t.ap+'</span>' : '<span class="apr"'+(inl?' style="font-size:11.5px;color:var(--ink-3);font-weight:600"':'')+'>'+t.ap+'</span>'; }
function cfpRankKeyHTML(){ return CFP_ON ? '<div class="cfp-key"><span class="apr cfpr">10</span> Gold numbers are the College Football Playoff ranking'+(POLLS.CFP.week?' ('+esc(POLLS.CFP.week)+')':'')+'. <a href="#/rankings/cfp">All 25 &rsaquo;</a></div>' : ''; }
function gameRow(g){ const a=team(g.away), h=team(g.home); const p=proj(g); const done=g.played||g.live; const lead = (done&&g.as!=null&&g.hs!=null&&g.as!==g.hs) ? (g.as>g.hs?'a':'h') : null; const wside = g.played?lead:null;
  /* Each team carries its own score on its own line: the winner in full ink behind a caret, the loser dimmed.
     Games that have not kicked show that team's side of the spread there instead. */
  const side = (t, x) => { const sc = done ? '<span class="rsc '+(lead?(lead===x?'w':'l'):'')+'">'+(wside===x?'<span class="wcar">&#9656;</span>':'')+scoreSpan(g,x,x==='a'?g.as:g.hs)+'</span>'
      : (g.spread!=null ? (n=>'<span class="rsc odds'+(n<0?' fav':'')+'">'+(n===0?'PK':(n>0?'+':'')+(Number.isInteger(n)?n:n.toFixed(1)))+'</span>')(x==='h'?g.spread:-g.spread) : '');
    return '<div class="row '+(wside===x?'w':'')+'">'+(logoOf(t)?'<img class="sw sw-logo" src="'+logoOf(t).icon+'" alt="">':'<span class="sw" style="width:8px;height:14px;border-radius:2px;background:'+uiColor(t)+';flex:none"></span>')+rkTag(t,1)+'<span class="nm">'+(x==='h'&&!g.neutral?'@ ':'')+(t.other?esc(t.disp):'<a class="tl" href="#/team/'+enc(t.name)+'">'+esc(t.disp)+'</a>')+'</span><span class="rec">'+recOrFcs(t)+'</span>'+sc+'</div>'; };
  let status='';
  if(g.played){ const w=team(wside==='a'?g.away:g.home); status='<div class="st"><b>Final</b>'+(wside?'<br><span class="wn">'+esc(tshort(w.name))+' by '+Math.abs(g.as-g.hs)+'</span>':'<br><span class="wn">tie</span>')+'</div>'; }
  else if(g.live){ status='<div class="st"><b>'+(g.stale?'':'<span class="livedot"></span>')+esc(g.clk||'In progress')+'</b>'+(g.stale?'':woTag(g))+((g.pos||g.dd)?'':'<br><span class="dim">'+(g.stale?'last score the page has':(LIVE.last&&g.liveSeen)?'live':'score when this page was built')+'</span>')+'</div>'; }
  else { status='<div class="st"><b class="kick">'+esc(kick(g))+'</b>'+(g.tv?'<br><span class="dim net" title="'+esc(g.tv)+'">'+esc(tvShort(g.tv))+'</span>':'')+'</div>'; }
  let lineCol;
  if(g.played){ const c=covered(g,'home'), ou=ouResult(g);
    lineCol='<div class="ln">'+(g.spread!=null?'<span class="dim">Closed</span> <span class="mk">'+esc(spreadStr(g,{short:true}))+'</span> · <b>'+(c==='P'?'push':esc(tshort(c==='W'?g.home:g.away))+' covered')+'</b>':'<span class="dim">No closing line</span>')+(g.total!=null?'<br><span class="dim">O/U</span> '+g.total+' · '+(ou==='O'?'Over':ou==='U'?'Under':'push'):'')+'<br><span class="dim">Model had</span> '+esc(modelStr(g,{short:true}))+'</div>'; }
  else if(g.live){ lineCol='<div class="ln">'+(g.spread!=null?'<span class="dim">Line</span> <span class="mk">'+esc(spreadStr(g,{short:true}))+'</span>'+(g.total!=null?' · '+g.total:''):'<span class="dim">No line</span>')+'<br><span class="dim">Model had</span> '+esc(modelStr(g,{short:true}))+'</div>'; }
  else { lineCol='<div class="ln">'+(p.edge!=null?'<span class="dim">Edge</span> '+edgeCell(g):'<span class="dim">'+(g.neutral?'Neutral site':'No line yet')+'</span>')+(g.total!=null?'<br><span class="dim">O/U</span> '+g.total:'')+(g.neutral?'<br><span class="dim">'+esc(g.neutral)+'</span>':'')+'</div>'; }
  return '<div class="gm click" data-href="#/game/'+g.id+'" role="link" tabindex="0"><div class="tm">'+side(a,'a')+side(h,'h')+'</div>'+status+lineCol+'<div class="arrow">›</div>'+gmLiveHTML(g)+gameNoteHTML(g)+'</div>'; }

function recOrFcs(t){ return t.tbd ? '' : t.other ? 'Non-D1' : recStr(t.name); }
function gmState(g){ return g.live?0:(g.played?2:1); }
function renderWeek(w, filter){ setNav('week'); w = WEEKS.includes(w)? w : CUR_WEEK; filter = filter||'all'; const gs = filter==='fcs' ? G.filter(g=>g.week===w && g.level==='FCS') : G.filter(g=>g.week===w && !g.fcsOnly); const played=gs.filter(g=>g.played).length; liveStale(); const liveN=filter==='fcs'?gs.filter(g=>g.live&&!g.stale).length:G.filter(g=>g.week===w&&g.live&&!g.stale&&(!g.fcsOnly||tvMine(g))).length;   /* 11-28: the same games Live now counts (it said 8 here and 9 there) */ const f = g => { const a=team(g.away), h=team(g.home); if(filter==='fcs') return true; if(filter==='ranked') return a.ap||h.ap; if(filter==='p4') return P4.has(a.conf)||P4.has(h.conf)||a.conf==='Ind'||h.conf==='Ind'; if(filter==='lines') return g.spread!=null; if(filter==='fbs') return g.fbs; return true; }; const shown=gs.filter(f); const days=[...new Set(shown.map(g=>g.date))].sort(); let html='<div class="page-head"><div><div class="eyebrow">Gameday</div><h1>Week '+w+(w===15?' · Army-Navy':'')+'</h1><div class="sub">'+esc(fmtDate(WEEKRANGE[w].min))+(WEEKRANGE[w].max!==WEEKRANGE[w].min?' to '+esc(fmtDate(WEEKRANGE[w].max)):'')+' · '+gs.length+(gs.length===1?' game':' games')+(played?' · '+played+' final':'')+(liveN?' · '+liveN+' in progress':'')+'</div></div>'+weekPills(w,'#/week/')+'</div>'; html+='<div class="toolbar"><div class="seg">'+[['all','All games'],['fbs','FBS vs FBS'],['p4','Power 4 & ND'],['ranked','Ranked teams'],['lines','Has a line'],['fcs','FCS']].map(x=>'<a href="#/week/'+w+'/'+x[0]+'" class="'+(filter===x[0]?'on':'')+'">'+x[1]+'</a>').join('')+'</div><button class="btn sm" id="dense-btn" type="button" title="Switch between compact one-line rows and full rows">'+(isDense()?'Full rows':'Compact')+'</button>'+(played>2?'<a class="btn sm" href="#/digest/'+w+'">Week '+w+' in review</a>':(WEEKS.includes(w-1)?'<a class="btn sm" href="#/digest/'+(w-1)+'">Week '+(w-1)+' in review</a>':''))+'<span class="mini">Lines are home-team spreads from the sportsbook; "Model" is this page\'s projection with home field counted. "Edge" is where the model disagrees with the market by the most.</span></div>'; if(filter==='all') html+=homeBandHTML(w)+(filter==='fcs'?'':pwBandHTML(w))+(w===CUR_WEEK&&filter==='all'?columnHTML():'')+gotwHTML(w); if(filter==='all'&&w!==14) html+=watchStrip(gs); html+=cfpRankKeyHTML(); if(w===14){ html+='<div class="note">Conference championship pairings are set once the regular season ends. Check the Standings tab for each race.</div><div class="tblwrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>Date</th><th>Game</th><th>Kick</th><th>TV</th><th>Venue</th></tr></thead><tbody>'+CHAMP.filter(c=>c.week===w&&(filter==='fcs'?c.fcs:!c.fcs)).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.time>b.time?1:-1)).map(c=>'<tr><td>'+esc(fmtDate(c.date))+'</td><td><b>'+esc(c.label)+'</b></td><td>'+esc(tzTime(c.time))+'</td><td class="muted">'+esc(c.tv)+'</td><td class="muted">'+esc(c.venue)+'</td></tr>').join('')+'</tbody></table></div>'; } days.forEach(d=>{ const dg=shown.filter(g=>g.date===d).sort((a,b)=>{ const ra=team(a.home).ap||99, rb=team(b.home).ap||99; const aa=team(a.away).ap||99, ab=team(b.away).ap||99; return gmState(a)-gmState(b) || Math.min(ra,aa)-Math.min(rb,ab) || (a.time>b.time?1:-1); }); const mixed=new Set(dg.map(gmState)).size>1; html+='<div class="daygrp'+(d===todayStr?' today':'')+'" id="'+(d===todayStr?'today':'')+'"><h3>'+esc(fmtDateLong(d))+(d===todayStr?' <span class="pill gold" style="margin-left:4px">Today</span>':'')+' <span class="cnt">'+dg.length+' game'+(dg.length===1?'':'s')+'</span></h3><div class="gmlist">'+dg.map((g,i)=>{ const st=gmState(g); return ((mixed&&(i===0||gmState(dg[i-1])!==st))?'<div class="gmsub'+(st===0?' live':'')+'">'+(st===0?'<span class="livedot"></span>':'')+['Live now','Still to come','Final'][st]+' <span>'+dg.filter(x=>gmState(x)===st).length+'</span></div>':'')+gameRowAny(g); }).join('')+'</div></div>'; }); if(!shown.length && w!==14) html+='<div class="note">No games match that filter.</div>'; view.innerHTML=html; }

/* bowls and the Playoff on the Schedule tab (2026-12-16, Jamo: "add schedule for bowls and playoffs to schedule tab in the hub"):
   a third view, Bowls & Playoff (the default while bowl season is on), every team's bowl or Playoff game under its
   regular season, and each conference's bowl games under its weeks. All of it from bowls.txt (BOWLS). */
const schedPostOn = () => BOWLS.length>0 && gd2PostWindow();
function schedBowlDays(arr){ let day=''; return '<div class="bw-list">'+arr.map(b=>{ const w=bowlWhen(b.iso); const head=w.key!==day?(day=w.key,'<div class="bw-day">'+esc(w.d)+'</div>'):''; return head+bowlRowHTML(b); }).join('')+'</div>'; }
function schedBowlsHTML(f){ const all=BOWLS.slice().sort((a,b)=>a.iso<b.iso?-1:1); const isCfp=b=>/Playoff/.test(b.name);
  const pick=f==='cfp'?all.filter(isCfp):f==='bowls'?all.filter(b=>!isCfp(b)):all;
  const done=pick.filter(b=>b.st==='FINAL'), left=pick.filter(b=>b.st!=='FINAL');
  if(!pick.length) return '<div class="note">The bowl schedule has not loaded yet.</div>';
  let html='';
  if(done.length) html+='<details class="card sch-done"'+(left.length?'':' open')+'><summary><b>Already played</b> <span class="muted">'+plur(done.length,'game')+' · tap for the scores</span></summary><div class="bd">'+schedBowlDays(done)+'</div></details>';
  if(left.length) html+='<div class="sec"><h2>'+(done.length?'Still to play':'Schedule')+'</h2><span class="muted">'+plur(left.length,'game')+' · times '+esc(tzInfo().name)+' · from ESPN</span></div>'+schedBowlDays(left);
  return html; }
function schedPostTeam(name){ const t=T[name]; if(!t||!BOWLS.length) return ''; const mine=BOWLS.filter(b=>norm(b.away)===name||norm(b.home)===name).sort((a,b)=>a.iso<b.iso?-1:1);
  let O=null, S=null; try{ O=cfpOfficial(); S=O&&cfpoTeamState(O, name); }catch(e){}
  if(!mine.length&&!S){ const set=BOWLS.filter(b=>!/Playoff|Celebration/.test(b.name)); const allSet=set.length&&set.every(b=>b.away&&b.home); let up=1; try{ up=stats(name).upcoming.length; }catch(e){}
    return (allSet&&t.level!=='FCS'&&!up) ? '<div class="sec"><h2>Postseason</h2></div><div class="note">'+esc(t.disp)+' is not in a bowl or the Playoff this season. <a href="#/schedule/bowls">Every bowl and Playoff game ›</a></div>' : ''; }
  let html='<div class="sec"><h2>Postseason</h2><span class="muted">'+(S?'College Football Playoff · No. '+S.me.seed+' seed':'bowl season')+' · times '+esc(tzInfo().name)+'</span></div>';
  if(mine.length) html+='<div class="bw-list">'+mine.map(bowlRowHTML).join('')+'</div>';
  if(S&&!S.out&&!S.champ){ try{ html+='<div style="margin-top:12px">'+cfpoPathHTML(O, name)+'</div>'; }catch(e){} }
  return html; }
function renderSchedule(mode, key){ setNav('schedule'); if(mode==='bowls'&&!BOWLS.length) mode='team'; mode=mode||(schedPostOn()?'bowls':'team'); const lastB=BOWLS.length?bowlWhen(BOWLS.map(b=>b.iso).sort().pop()).d.replace(/^\w+, /,''):''; let html='<div class="page-head"><div><div class="eyebrow">Schedule</div><h1>Full 2026 schedule</h1><div class="sub">Every FBS game, Week 1 (Aug 29) through Army-Navy (Dec 12)'+(BOWLS.length?', then the bowls and the Playoff through the national championship ('+esc(lastB)+')':'')+'. Pick a team, a conference'+(BOWLS.length?' or the bowl schedule':'')+'.</div></div></div>'; const teamsSorted=Object.values(T).sort((a,b)=>a.disp.localeCompare(b.disp)); html+='<div class="toolbar"><div class="seg">'+(BOWLS.length?'<a href="#/schedule/bowls" class="'+(mode==='bowls'?'on':'')+'">Bowls &amp; Playoff</a>':'')+'<a href="#/schedule/team" class="'+(mode==='team'?'on':'')+'">By team</a><a href="#/schedule/conf" class="'+(mode==='conf'?'on':'')+'">By conference</a></div>';
  if(mode==='bowls'){ const f=key==='cfp'||key==='bowls'?key:'all'; const nC=BOWLS.filter(b=>/Playoff/.test(b.name)).length;
    html+='<div class="seg">'+[['all','All',BOWLS.length],['cfp','Playoff',nC],['bowls','Bowls',BOWLS.length-nC]].map(x=>'<a href="#/schedule/bowls'+(x[0]==='all'?'':'/'+x[0])+'" class="'+(f===x[0]?'on':'')+'">'+x[1]+'<span class="dim" style="margin-left:6px">'+x[2]+'</span></a>').join('')+'</div><a class="btn sm" href="#/tv/bowls">TV guide ›</a></div>'+schedBowlsHTML(f); view.innerHTML=html; return; }
   const favT=SETTINGS.fav&&T[SETTINGS.fav]?T[SETTINGS.fav]:null; if(mode==='team'){ key = key && T[key] ? key : ((key&&!isTBD(key)&&key)||(favT?favT.name:'Ohio State')); html+='<select id="sel-team">'+teamsSorted.map(t=>'<option value="'+esc(t.name)+'" '+(t.name===key?'selected':'')+'>'+esc(t.disp)+'</option>').join('')+'</select></div>'; html+=teamSchedule(key, true)+schedPostTeam(key); } else { key = key && CONF_LONG[key] ? key : (favT&&CONF_LONG[favT.conf]?favT.conf:'SEC'); html+='<select id="sel-conf"><optgroup label="FBS">'+CONF_ORDER.map(c=>'<option value="'+c+'" '+(c===key?'selected':'')+'>'+esc(CONF_LONG[c])+'</option>').join('')+'</optgroup><optgroup label="FCS">'+FCS_ORDER.map(c=>'<option value="'+c+'" '+(c===key?'selected':'')+'>'+esc(CONF_LONG[c]||c)+'</option>').join('')+'</optgroup></select></div>'; const gs=G.filter(g=>team(g.away).conf===key||team(g.home).conf===key); const byW={}; gs.forEach(g=>(byW[g.week]=byW[g.week]||[]).push(g)); Object.keys(byW).map(Number).sort((a,b)=>a-b).forEach(w=>{ html+='<div class="daygrp"><h3>Week '+w+' <span class="cnt">'+esc(fmtDate(WEEKRANGE[w].min,false))+' – '+esc(fmtDate(WEEKRANGE[w].max,false))+'</span></h3><div class="gmlist">'+byW[w].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.conf?-1:1)).map(gameRowAny).join('')+'</div></div>'; }); const cb=BOWLS.filter(b=>team(b.away).conf===key||team(b.home).conf===key).sort((a,b)=>a.iso<b.iso?-1:1); if(cb.length) html+='<div class="daygrp"><h3>Bowls and Playoff <span class="cnt">'+plur(cb.length,'game')+' · times '+esc(tzInfo().name)+'</span></h3>'+schedBowlDays(cb)+'</div>'; } view.innerHTML=html; const st=$('#sel-team'); if(st) st.onchange=e=>location.hash='#/schedule/team/'+enc(e.target.value); const sc=$('#sel-conf'); if(sc) sc.onchange=e=>location.hash='#/schedule/conf/'+enc(e.target.value); }

function teamSchedule(name, withHead){ const s=stats(name); const tt=team(name); let nextDone=false; const gs=(teamGames[name]||[]).slice().sort((a,b)=>a.date<b.date?-1:1); let html=''; if(withHead) html+='<div class="sec"><h2>'+chip(name)+'</h2><span class="muted">'+s.w+'-'+s.l+' · '+s.cw+'-'+s.cl+' '+esc(team(name).conf)+' · projected '+num1(s.projW)+'-'+num1(s.projL)+'</span></div>'; html+='<div class="tblwrap"><table class="tbl"><thead><tr><th>Wk</th><th>Date</th><th>Opponent</th><th>Result / Time</th><th>Line</th><th>ATS</th><th class="r">O/U</th><th class="r">Model</th><th class="r">Win %</th><th class="r">Opp rating</th></tr></thead><tbody>'; gs.forEach(g=>{ const home=g.home===name; const opp=team(home?g.away:g.home); const p=proj(g); const pw=home?p.pHome:p.pAway; let res=''; if(g.played){ const pf=home?g.hs:g.as, pa=home?g.as:g.hs; res='<span class="pill '+(pf>pa?'win':'loss')+'">'+(pf>pa?'W':'L')+'</span> <b>'+pf+'-'+pa+'</b>'; } else res='<span class="muted">'+esc(kick(g))+(g.tv?' · '+esc(g.tv):'')+'</span>'; const c=covered(g, home?'home':'away'); const ou=ouResult(g); const isNext=!g.played&&!g.live&&!nextDone; if(isNext) nextDone=true; html+='<tr class="click'+(isNext?' nx':'')+'" data-href="#/game/'+g.id+'"><td class="rk">'+g.week+'</td><td>'+esc(fmtDate(g.date))+'</td><td>'+(g.neutral?'<span class="dim">vs</span> ':home?'<span class="dim">vs</span> ':'<span class="dim">at</span> ')+chip(opp.name,{short:false})+(g.conf?' <span class="tag">conf</span>':'')+'</td><td>'+res+'</td><td>'+esc(spreadStr(g,{short:true}))+(g.total!=null?' <span class="dim">· '+g.total+'</span>':'')+'</td><td>'+(c?pillATS(c):'')+'</td><td class="r">'+(ou?(ou==='O'?'<span class="pos">Over</span>':ou==='U'?'<span class="neg">Under</span>':'Push'):'')+'</td><td class="r">'+esc(modelStr(g,{short:true}))+'</td><td class="r">'+(g.played?'':g.tbd?'<span class="dim">—</span>':pct(pw))+'</td><td class="r">'+(g.tbd?'<span class="dim">TBD</span>':num1(opp.rating)+(opp.level!==tt.level?' '+divTag(opp):''))+'</td></tr>'; }); html+='</tbody></table></div>'; return html; }

/* The model's honest record this season: every finished FBS game with a closing line, graded on the ratings as they
   stood the week before (projAt), split by how strong the lean was. 52.4% is the break-even at standard -110 prices. */
function modelRecordHTML(){ const rec=[{w:0,l:0,p:0},{w:0,l:0,p:0},{w:0,l:0,p:0}]; G.filter(g=>g.played&&g.spread!=null&&!g.fcsOnly).forEach(g=>{ const e=projAt(g).edge; if(e==null||e===0) return; const m=(g.hs-g.as)+g.spread; const res=m===0?'p':(((m>0)===(e>0))?'w':'l'); const a=Math.abs(e); if(a>=3) rec[0][res]++; else if(a>=1.5) rec[1][res]++; rec[2][res]++; }); const all=rec[2], allN=all.w+all.l, behind=allN>=50&&all.w/allN<0.524; const cell=(r,lbl)=>{ const n=r.w+r.l; return tile(lbl, r.w+'-'+r.l+(r.p?'-'+r.p:''), n?Math.round(100*r.w/n)+'% · 52.4% breaks even':'no games yet'); }; return '<div class="grid g3" style="margin:4px 0 8px">'+cell(rec[0],'Model, edge 3+')+cell(rec[1],'Model, edge 1.5 to 3')+cell(rec[2],'Model, every game')+'</div><div class="mini" style="margin:0 0 14px">This season against closing lines, graded on the ratings as they stood before each game: the pick is whichever side the model liked against the number.'+(behind?' <b>So far the betting line has been right more often than the model, so treat the edges as a second opinion for fun, not as bets.</b>':'')+'</div>'; }
function renderLines(w, sort){ setNav('lines'); w = WEEKS.includes(w)? w : CUR_WEEK; sort=sort||'time'; const gs=G.filter(g=>g.week===w && g.spread!=null && !g.fcsOnly); let html='<div class="page-head"><div><div class="eyebrow">Vegas lines</div><h1>Odds board · Week '+w+'</h1><div class="sub">Every game with a posted number. Sort by edge to see where this page\'s model disagrees most with the market. Edges of 3+ points are highlighted. The model\'s record against closing lines is right below: check it before leaning on an edge.</div></div>'+weekPills(w,'#/lines/')+'</div>'; html+='<div class="toolbar"><div class="seg">'+[['time','By kickoff'],['edge','Biggest edge'],['spread','Biggest spread'],['total','Highest total']].map(x=>'<a href="#/lines/'+w+'/'+x[0]+'" class="'+(sort===x[0]?'on':'')+'">'+x[1]+'</a>').join('')+'</div></div>'+modelRecordHTML(); const sorted=gs.slice().sort((a,b)=>{ if(sort==='edge'){ return Math.abs(projAt(b).edge||0)-Math.abs(projAt(a).edge||0); } if(sort==='spread') return Math.abs(b.spread)-Math.abs(a.spread); if(sort==='total') return (b.total||0)-(a.total||0); return ((kickMs(a)||0)-(kickMs(b)||0)) || (a.date<b.date?-1:a.date>b.date?1:0); }); html+='<div class="tblwrap"><table class="tbl"><thead><tr><th>Kick</th><th>Matchup</th><th>Spread</th><th class="r">Total</th><th class="r">ML</th><th class="r">Model line</th><th class="r">Home win %</th><th>Edge</th><th>Result</th></tr></thead><tbody>'; sorted.forEach(g=>{ const p=projAt(g); let res=''; if(g.played){ res='<b>'+g.as+'-'+g.hs+'</b> '+pillATS(covered(g,'home')==='W'?'W':covered(g,'home')==='L'?'L':'P').replace('Cover',tshort(g.home)+' covered').replace('No cover',tshort(g.away)+' covered'); } else if(g.live){ res='<b>'+g.as+'-'+g.hs+'</b> <span class="pill line">Live</span>'; } html+='<tr class="click '+(!g.played&&!g.live&&p.edge!=null&&Math.abs(p.edge)>=3?'hl':'')+'" data-href="#/game/'+g.id+'"><td class="muted">'+esc(fmtDate(g.date,true).slice(0,3))+' '+esc(kick(g))+'</td><td>'+chip(g.away,{short:true})+' <span class="dim">'+(g.neutral?'vs':'at')+'</span> '+chip(g.home,{short:true})+'</td><td><b>'+esc(spreadStr(g,{short:true}))+'</b> <span class="dim small">'+esc(g.src)+'</span></td><td class="r">'+(g.total??'—')+'</td><td class="r muted">'+mlStr(g.mlA)+' / '+mlStr(g.mlH)+'</td><td class="r">'+esc(modelStr(g,{short:true}))+'</td><td class="r">'+pct(p.pHome)+' <span class="dim">(mkt '+pct(p.mktPHome)+')</span></td><td>'+edgeCell(g)+'</td><td>'+res+'</td></tr>'; }); html+='</tbody></table></div>'; const fut=G.filter(g=>g.week>w && g.spread!=null).sort((a,b)=>a.date<b.date?-1:1); if(fut.length){ html+='<div class="sec"><h2>Look-ahead lines</h2><span class="muted">Opening numbers already posted for later weeks. These move a lot before kickoff.</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th>Date</th><th>Matchup</th><th>Spread</th><th class="r">Total</th><th class="r">Model line</th><th>Edge</th><th>Source</th></tr></thead><tbody>'; fut.forEach(g=>{ html+='<tr class="click" data-href="#/game/'+g.id+'"><td class="muted">'+esc(fmtDate(g.date))+'</td><td>'+chip(g.away,{short:true})+' <span class="dim">'+(g.neutral?'vs':'at')+'</span> '+chip(g.home,{short:true})+'</td><td><b>'+esc(spreadStr(g,{short:true}))+'</b></td><td class="r">'+(g.total??'—')+'</td><td class="r">'+esc(modelStr(g,{short:true}))+'</td><td>'+edgeCell(g)+'</td><td class="muted">'+esc(g.src)+'</td></tr>'; }); html+='</tbody></table></div>'; } view.innerHTML=html; }

/* strength of record (patch94): chance a top-25-caliber team goes this well against the same played schedule */
let SOR_CACHE=null;
function sorAll(){ const key=cfpKey(); if(SOR_CACHE&&SOR_CACHE.key===key) return SOR_CACHE; const B=FBS[Math.min(24,FBS.length-1)].rating; const by={};
  FBS.forEach(t=>{ let dist=[1], w=0, n=0, ew=0; (teamGames[t.name]||[]).forEach(g=>{ if(!g.played) return; const home=g.home===t.name, opp=team(home?g.away:g.home); const ro=opp&&opp.rating!=null?opp.rating:OTHER_R;
      const p=cdf((B-ro+(g.neutral?0:(home?HFA:-HFA)))/SD); const nd=new Array(dist.length+1).fill(0); dist.forEach((v,k)=>{ nd[k]+=v*(1-p); nd[k+1]+=v*p; }); dist=nd; ew+=p; n++; if(home?g.hs>g.as:g.as>g.hs) w++; });
    let pr=0; for(let k=w;k<dist.length;k++) pr+=dist[k]; by[t.name]={p:n?pr:1, w, l:n-w, ew, wa:w-ew, n}; });
  const order=FBS.map(t=>t.name).filter(n=>by[n].n).sort((a,b)=>(by[a].p-by[b].p)||(by[b].wa-by[a].wa)); order.forEach((n,i)=>by[n].rank=i+1);
  return SOR_CACHE={key, by, order, bench:B}; }
function sorRank(name){ const x=sorAll().by[name]; return x&&x.rank?x.rank:null; }
function sorPct(p){ return p<0.001?'&lt;0.1%':p<0.1?(p*100).toFixed(1)+'%':Math.round(p*100)+'%'; }
/* patch105: Power 4 teams on Power 4 games only */
function p4RankHTML(sortBy){ sortBy=['margin','off','def','yds','ypp'].indexOf(sortBy)>=0?sortBy:'margin';
  const rows=Object.values(T).filter(t=>t.level==='FBS'&&isP4T(t.name)).map(t=>{ const sb=seasonBox(t.name,true); let w=0,l=0,pf=0,pa=0,g=0; G.forEach(x=>{ if(!x.played||(x.home!==t.name&&x.away!==t.name)) return; const o=x.home===t.name?x.away:x.home; if(!isP4T(o)) return; const us=x.home===t.name?x.hs:x.as, th=x.home===t.name?x.as:x.hs; g++; pf+=us; pa+=th; us>th?w++:l++; });
    return {t, w, l, g, ppg:g?pf/g:null, papg:g?pa/g:null, mar:g?(pf-pa)/g:null, ypp:sb.plays?sb.yds/sb.plays:null, ypg:sb.g?sb.yds/sb.g:null, aypg:sb.g?sb.aYds/sb.g:null, aypp:sb.aPlays?sb.aYds/sb.aPlays:null, to:sb.g?(sb.take-sb.to):null, td3:sb.td3a?sb.td3/sb.td3a:null}; }).filter(r=>r.g>0);
  rows.forEach(r=>{ r.net=(r.ypp!=null&&r.aypp!=null)?r.ypp-r.aypp:null; });
  const rk=(k,low)=>{ const v=rows.filter(r=>r[k]!=null).map(r=>r[k]).sort((a,b)=>low?a-b:b-a); rows.forEach(r=>{ r['r_'+k]=r[k]==null?null:1+v.indexOf(r[k]); }); }; rk('ppg'); rk('papg',1); rk('mar'); rk('ypp'); rk('aypp',1); rk('net'); rk('to'); rk('ypg'); rk('aypg',1);
  const key={margin:['mar',0],off:['ppg',0],def:['papg',1],yds:['ypg',0],ypp:['net',0]}[sortBy]; rows.sort((a,b)=>{ const x=a[key[0]], y=b[key[0]]; if(x==null) return 1; if(y==null) return -1; return key[1]?x-y:y-x; });
  const cell=(v,r,fmt)=>'<td class="r">'+(v==null?'<span class="dim">—</span>':fmt(v)+' <span class="dim p4rk">'+r+'</span>')+'</td>';
  let h='<div class="toolbar"><div class="seg">'+[['margin','Point margin'],['off','Offense'],['def','Defense'],['yds','Yards'],['ypp','Yards per play']].map(k=>'<a href="#/rankings/p4/'+k[0]+'" class="'+(sortBy===k[0]?'on':'')+'">'+k[1]+'</a>').join('')+'</div></div>';
  h+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th>Conf</th><th>vs P4</th><th class="r">Pts / g</th><th class="r">Allowed / g</th><th class="r">Margin / g</th><th class="r">Yds / g</th><th class="r">Yds allowed / g</th><th class="r">Yds / play</th><th class="r">Allowed / play</th><th class="r">Net / play</th><th class="r">TO margin</th></tr></thead><tbody>'
    +rows.map((r,i)=>'<tr class="click'+(SETTINGS.fav===r.t.name||(!SETTINGS.fav&&r.t.name==='BYU')?' hl':'')+'" data-href="#/team/'+enc(r.t.name)+'"><td class="rk num">'+(i+1)+'</td><td>'+chip(r.t.name,{norank:true})+'</td><td class="muted">'+esc(r.t.conf)+'</td><td>'+r.w+'-'+r.l+'</td>'
      +cell(r.ppg,r.r_ppg,v=>num1(v))+cell(r.papg,r.r_papg,v=>num1(v))+cell(r.mar,r.r_mar,v=>'<b>'+(v>0?'+':'')+num1(v)+'</b>')+cell(r.ypg,r.r_ypg,v=>Math.round(v))+cell(r.aypg,r.r_aypg,v=>Math.round(v))+cell(r.ypp,r.r_ypp,v=>num1(v))+cell(r.aypp,r.r_aypp,v=>num1(v))+cell(r.net,r.r_net,v=>(v>0?'+':'')+num1(v))+cell(r.to,r.r_to,v=>(v>0?'+':'')+v)+'</tr>').join('')+'</tbody></table></div>'
    +'<div class="mini" style="margin-top:8px">'+rows.length+' Power 4 teams with at least one game against another Power 4 team. Small gray numbers are each team’s rank in that column among Power 4 teams. Yards per play and turnovers come from the box scores; games without a box score count toward the record and points only.</div>';
  return h; }
function renderRankings(kind, conf){ setNav('rankings'); const hasCFP=Object.keys(POLLS.CFP.ranks).length>=10; kind=kind||(hasCFP?'cfp':'ap'); if(!conf){ const favT=SETTINGS.fav&&T[SETTINGS.fav]; conf = favT&&CONF_LONG[favT.conf] ? favT.conf : 'all'; } const kinds=(hasCFP?[['cfp','CFP rankings']]:[]).concat([['ap','AP Top 25'],['coaches','Coaches Poll'],['sor','Strength of record'],['fcscoaches','FCS Coaches'],['fcsmedia','FCS Media'],['p4','P4 games only'],['ypp','Yards per play'],['stats','Team stats'],['units','Unit rankings'],['fpi','ESPN FPI'],['fcs','FCS power'],['mine','My rankings']]); if(!kinds.some(k=>k[0]===kind)) kind=kinds[0][0]; let html='<div class="page-head"><div><div class="eyebrow">Rankings</div><h1>'+esc(kinds.find(k=>k[0]===kind)[1])+'</h1><div class="sub">'+(kind==='cfp'?'The College Football Playoff selection committee’s own top 25, '+esc(POLLS.CFP.week.toLowerCase())+' edition. The committee picks and seeds the Playoff field from this list; it comes out on Tuesdays late in the season. Movement is against the committee’s previous ranking.':kind==='ap'?'Associated Press poll, '+esc(POLLS.AP.week.toLowerCase())+' edition.'+(pollVoters(POLLS.AP)?' A panel of '+pollVoters(POLLS.AP)+' voters; first-place votes in parentheses, movement is against last week.':''):kind==='coaches'?'AFCA Coaches poll, '+esc(POLLS.COACHES.week.toLowerCase())+' edition.'+(pollVoters(POLLS.COACHES)?' A panel of '+pollVoters(POLLS.COACHES)+' head coaches; first-place votes in parentheses.':''):kind==='power'?'This page\'s ratings: each team\'s 2025 results as the preseason starting point, then every 2026 result blended in with opponent strength and home field accounted for. A rating is points better than an average FBS team on a neutral field.':kind==='sor'?'How hard a team\'s record has been to earn: the chance a typical top-25 team (this page\'s 25th-best rating) would have the same record or better against the same opponents, with the same home and road games. The lower the number, the more impressive the record. It rewards who you beat, not by how much, which is closer to how the playoff committee talks.':kind==='fcscoaches'?'The FCS coaches poll, '+esc((POLLS.FCSC.week||'').toLowerCase())+' edition.':kind==='fcsmedia'?'The Stats Perform FCS media poll, '+esc((POLLS.FCSM.week||'').toLowerCase())+' edition, voted by writers and broadcasters who cover the level.':kind==='fcs'?'The same power rating for the FCS. Each team starts from its full 2025 season (playoffs included) and moves with this year\'s games.':'Your saved lists and formula rankings. Build them on the My Rankings tab.')+'</div></div></div>'; html+='<div class="toolbar"><div class="seg">'+kinds.map(k=>'<a href="#/rankings/'+k[0]+'" class="'+(kind===k[0]?'on':'')+'">'+k[1]+'</a>').join('')+'</div></div>'; if(kind==='mine'){ html+=renderMineRead(); view.innerHTML=html; return; } if(kind==='fpi'){ html+=fpiPageHTML(); view.innerHTML=html; const sub=view.querySelector('.page-head .sub'); if(sub) sub.textContent='ESPN’s Football Power Index for every FBS team, as ESPN publishes it. The hub’s own power ratings and picks do not use it.'; return; } if(kind==='units'){ html+=unitPageHTML(conf); view.innerHTML=html; const sub=view.querySelector('.page-head .sub'); if(sub) sub.textContent='Every FBS team’s offensive line, passing game, defensive front and pass coverage, ranked by the hub from the box scores of every game played, adjusted for the opponents faced. Tap a team for its page.'; return; } if(kind==='stats'){ html+=statRankPageHTML(conf); view.innerHTML=html; const sub=view.querySelector('.page-head .sub'); if(sub) sub.textContent='Where every FBS team ranks in each stat, from the box scores of every game played. Pick a stat, then tap a team for its page.'; return; } if(kind==='ypp'){ html+=yp128PageHTML(conf); view.innerHTML=html; const sub=view.querySelector('.page-head .sub'); if(sub) sub.textContent='Yards gained per play on offense, yards allowed per play on defense, and the difference (net). It strips out pace: a team that runs a lot of plays can pile up yards without being efficient.'; return; } if(kind==='p4'){ html+=p4RankHTML(conf); view.innerHTML=html; const sub=view.querySelector('.page-head .sub'); if(sub) sub.textContent='Power 4 teams ranked on their games against Power 4 opponents only (SEC, Big Ten, Big 12, ACC and Notre Dame), so cupcakes and Group of 6 games don’t pad anyone’s numbers. Pick what to rank by; every column shows the team’s rank among Power 4 teams.'; return; } let rows=[]; if(kind==='cfp'){ const P=POLLS.CFP; const hasMv=Object.keys(P.prev||{}).length>0; rows=Object.values(T).filter(t=>P.ranks[t.name]).sort((a,b)=>P.ranks[a.name]-P.ranks[b.name]); html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th>Conf</th><th>Record</th>'+(hasMv?'<th class="r">Move</th>':'')+'<th class="r">AP</th><th class="r">SOR</th><th>Next</th></tr></thead><tbody>'; rows.forEach(t=>{ const s=stats(t.name); const nxt=s.upcoming[0]; html+='<tr class="click" data-href="#/team/'+enc(t.name)+'"><td class="rk num">'+P.ranks[t.name]+'</td><td>'+chip(t.name,{norank:true})+'</td><td class="muted">'+esc(t.conf)+'</td><td>'+s.w+'-'+s.l+'</td>'+(hasMv?'<td class="r">'+pollMove(P,t.name)+'</td>':'')+'<td class="r muted">'+(t.apPoll||'—')+'</td><td class="r muted">'+(sorRank(t.name)||'—')+'</td><td class="muted small">'+(nxt?(nxt.g.home===t.name?'vs ':'at ')+esc(tshort(nxt.g.home===t.name?nxt.g.away:nxt.g.home))+' · Wk '+nxt.g.week:'—')+'</td></tr>'; }); html+='</tbody></table></div><div class="note" style="margin-top:12px">The committee’s list is what picks and seeds the Playoff field. <a href="#/playoff/fbs">See the field if the season ended today &rsaquo;</a></div>'; } else 
if(kind==='ap'||kind==='coaches'){ const P=kind==='ap'?POLLS.AP:POLLS.COACHES; const hasMv=Object.keys(P.prev||{}).length>0; rows=Object.values(T).filter(t=>P.ranks[t.name]).sort((a,b)=>P.ranks[a.name]-P.ranks[b.name]); html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th>Conf</th><th>Record</th>'+(hasMv?'<th class="r">Move</th>':'')+'<th class="r">Points</th><th class="r">'+(kind==='ap'?'Coaches':'AP')+'</th><th class="r">SOR</th><th>Next</th></tr></thead><tbody>'; rows.forEach(t=>{ const s=stats(t.name); const nxt=s.upcoming[0]; html+='<tr class="click" data-href="#/team/'+enc(t.name)+'"><td class="rk num">'+P.ranks[t.name]+'</td><td>'+chip(t.name,{norank:true})+'</td><td class="muted">'+esc(t.conf)+'</td><td>'+s.w+'-'+s.l+'</td>'+(hasMv?'<td class="r">'+pollMove(P,t.name)+'</td>':'')+'<td class="r">'+pollPts(P,t.name)+'</td><td class="r muted">'+((kind==='ap'?t.coaches:t.apPoll)||'—')+'</td><td class="r muted">'+(sorRank(t.name)||'—')+'</td><td class="muted small">'+(nxt?(nxt.g.home===t.name?'vs ':'at ')+esc(tshort(nxt.g.home===t.name?nxt.g.away:nxt.g.home))+' · Wk '+nxt.g.week:'—')+'</td></tr>'; }); html+='</tbody></table></div><div class="note" style="margin-top:12px"><b>Others receiving votes:</b> '+esc(P.orv)+'</div>'; } else if(kind==='fcscoaches'||kind==='fcsmedia'){ const P=kind==='fcscoaches'?POLLS.FCSC:POLLS.FCSM; const hasMv=Object.keys(P.prev||{}).length>0; const O=kind==='fcscoaches'?POLLS.FCSM:POLLS.FCSC; const oname=kind==='fcscoaches'?'Media':'Coaches'; rows=Object.values(T).filter(t=>P.ranks[t.name]).sort((a,b)=>P.ranks[a.name]-P.ranks[b.name]); if(!rows.length){ html+='<div class="note">This poll has not been posted yet. It appears here as soon as it is released.</div>'; view.innerHTML=html; return; } html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th>Conf</th><th>Record</th>'+(hasMv?'<th class="r">Move</th>':'')+'<th class="r">Points</th><th class="r">'+oname+'</th><th class="r">Power</th><th>Next</th></tr></thead><tbody>'; rows.forEach(t=>{ const st=stats(t.name); const nxt=st.upcoming[0]; html+='<tr class="click'+(t.featured?' hl':'')+'" data-href="#/team/'+enc(t.name)+'"><td class="rk num">'+P.ranks[t.name]+'</td><td>'+chip(t.name,{norank:true})+'</td><td class="muted">'+esc(t.conf)+'</td><td>'+st.w+'-'+st.l+'</td>'+(hasMv?'<td class="r">'+pollMove(P,t.name)+'</td>':'')+'<td class="r">'+pollPts(P,t.name)+'</td><td class="r muted">'+(O.ranks[t.name]||'—')+'</td><td class="r">'+t.frank+' <span class="dim">('+num1(t.rating)+')</span></td><td class="muted small">'+(nxt?(nxt.g.home===t.name?'vs ':'at ')+esc(tshort(nxt.g.home===t.name?nxt.g.away:nxt.g.home))+' · Wk '+nxt.g.week:'—')+'</td></tr>'; }); html+='</tbody></table></div>'+(P.orv?'<div class="note" style="margin-top:12px"><b>Others receiving votes:</b> '+esc(P.orv)+'</div>':''); } else if(kind==='power'){ rows=FBS.slice(0,50); html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th>Conf</th><th>Record</th><th class="r">Rating</th><th class="r">SOR</th><th class="r">AP</th><th class="r">SOS rank</th><th class="r">Proj. record</th><th class="r">Bowl %</th></tr></thead><tbody>'; const rTop=rows.length?rows[0].rating:0, rBot=rows.length?rows[rows.length-1].rating:0; rows.forEach(t=>{ const s=stats(t.name); const rw=Math.max(4,Math.round(100*(t.rating-rBot)/((rTop-rBot)||1))); html+='<tr class="click" data-href="#/team/'+enc(t.name)+'"><td class="rk num">'+t.prank+'</td><td>'+chip(t.name,{norank:true})+'</td><td class="muted">'+esc(t.conf)+'</td><td>'+s.w+'-'+s.l+'</td><td class="r"><span class="rbar"><i style="width:'+rw+'%;background:'+uiColor(t)+'"></i></span><b>'+num1(t.rating)+'</b></td><td class="r">'+(sorRank(t.name)||'—')+'</td><td class="r muted">'+(t.ap||'—')+'</td><td class="r muted">'+SOS_RANK[t.name]+'</td><td class="r">'+num1(s.projW)+'-'+num1(s.projL)+'</td><td class="r">'+pct(s.bowl)+'</td></tr>'; }); html+='</tbody></table></div><div class="mini" style="margin-top:8px">Showing the top 50 of '+FBS.length+'. Every team\'s full profile is on its team page.</div>'; } else if(kind==='sor'){ const S=sorAll(); html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th>Conf</th><th>Record</th><th class="r" title="chance a top-25 team does this well or better against the same schedule">Top-25 team does this</th><th class="r" title="wins minus what a top-25 team would expect">Wins above top 25</th><th class="r">AP</th></tr></thead><tbody>';
    S.order.slice(0,50).forEach(n=>{ const t=T[n], x=S.by[n]; html+='<tr class="click'+(SETTINGS.fav===n?' hl':'')+'" data-href="#/team/'+enc(n)+'"><td class="rk num">'+x.rank+'</td><td>'+chip(n,{norank:true})+'</td><td class="muted">'+esc(t.conf)+'</td><td>'+x.w+'-'+x.l+'</td><td class="r"><b>'+sorPct(x.p)+'</b></td><td class="r '+(x.wa>0.05?'pos':x.wa<-0.05?'neg':'')+'">'+(x.wa>0?'+':'')+num1(x.wa)+'</td><td class="r muted">'+(t.apPoll||'—')+'</td></tr>'; });
    html+='</tbody></table></div><div class="mini" style="margin-top:8px">Games played so far, FCS opponents included. The top-25 benchmark is a team rated '+num1(S.bench)+'; ratings update after every game, so earlier wins can gain or lose value as those opponents play on.</div>'; } else if(kind==='fcs'){ rows=FCSD1.slice(0,40); html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th>Conf</th><th>Record</th><th class="r">Rating</th><th class="r">2025</th><th class="r">2025 rating</th><th class="r">Proj. record</th></tr></thead><tbody>'; rows.forEach(t=>{ const s=stats(t.name); html+='<tr class="click '+(t.featured?'hl':'')+'" data-href="#/team/'+enc(t.name)+'"><td class="rk num">'+t.frank+'</td><td>'+chip(t.name,{norank:true})+'</td><td class="muted">'+esc(t.conf)+'</td><td>'+s.w+'-'+s.l+'</td><td class="r"><b>'+num1(t.rating)+'</b></td><td class="r muted">'+esc(t.rec2025||'—')+'</td><td class="r muted">'+num1(t.r2025)+'</td><td class="r">'+num1(s.projW)+'-'+num1(s.projL)+'</td></tr>'; }); html+='</tbody></table></div><div class="mini" style="margin-top:8px">Top 40 of '+FCSD1.length+'. Every FCS team has a page with its schedule, standings and projections.</div>'; }  view.innerHTML=html; }

/* 11-29 (college hub improvements): (1) on the Standings page itself the section heading is dropped - it repeated the page title -
   and the how-it-is-sorted note moves under the tables (bare); (2) "All FBS" / "All FCS" open with the favorite team's conference
   instead of always the SEC; (3) each conference shows its title game - who is in it, when and where to watch, or how it ended -
   and the two teams (then the champion) are tagged in the table. The title game is the week-14 row for that league (ccgOf). */
function ccgOf(c){ return G.find(g=>g.week===14&&g.status!=='CANCELED'&&(()=>{ const a=isTBD(g.away)?null:team(g.away), h=isTBD(g.home)?null:team(g.home); if(!a&&!h) return false; if(a&&h) return a.conf===c&&h.conf===c; return (a||h).level==='FBS'&&(a||h).conf===c; })())||null; }   /* the rule the playoff simulation uses for a league's title game. FCS: only with both teams named and in the same league (its week-14 rows with a team still to be decided are playoff games, not title games) */
function ccgLineHTML(c){ const g=ccgOf(c); if(!g) return ''; const nm=x=>isTBD(x)?'<span class="dim">to be decided</span>':'<b>'+esc(tshort(x))+'</b>';
  if(g.played){ const hw=g.hs>g.as, w=hw?g.home:g.away, l=hw?g.away:g.home; return '<a class="ccg-line done" href="#/game/'+g.id+'"><span class="ccg-k">Champion</span><b>'+esc(tshort(w))+'</b> beat '+esc(tshort(l))+' '+Math.max(g.hs,g.as)+'-'+Math.min(g.hs,g.as)+' in the title game ›</a>'; }
  return '<a class="ccg-line" href="#/game/'+g.id+'"><span class="ccg-k">Title game</span>'+nm(g.away)+' <span class="dim">'+(g.neutral?'vs':'at')+'</span> '+nm(g.home)+'<span class="dim ccg-w">'+(g.live?'on now':esc(fmtDate(g.date,true))+(g.time&&g.time!=='TBD'?' · '+esc(kick(g)):''))+(g.tv?' · '+esc(tvShort(g.tv)):'')+' ›</span></a>'; }
function standingsHTML(conf, base, bare){ base=base||'#/standings/'; conf = (conf && (CONF_LONG[conf] || conf==='fcs')) ? conf : 'all'; const sortNote='Sorted by conference record (a team yet to play a league game sits at .500), then league wins, then head-to-head, then overall record, then power rating. "Proj. conf" adds this page\'s win chances for the remaining league games. Title games are Dec 4-5.'; let html=bare?'':'<div class="sec" id="s-standings" style="margin-top:30px"><h2>Conference standings</h2><span class="muted">Sorted by conference record (a team yet to play a league game sits at .500), then league wins, then head-to-head, then overall record, then power rating. "Proj. conf" adds this page\'s win chances for the remaining league games. Title games are Dec 4-5.</span></div>'; html+='<div class="toolbar"><div class="seg"><a href="'+base+'all" class="'+(conf==='all'?'on':'')+'">All FBS</a>'+CONF_ORDER.filter(c=>c!=='Ind').map(c=>'<a href="'+base+enc(c)+'" class="'+(conf===c?'on':'')+'">'+esc(c)+'</a>').join('')+'</div></div><div class="toolbar"><span class="eyebrow" style="margin-right:2px">FCS</span><div class="seg"><a href="'+base+'fcs" class="'+(conf==='fcs'?'on':'')+'">All FCS</a>'+FCS_ORDER.filter(c=>c!=='FCS Indep.').map(c=>'<a href="'+base+enc(c)+'" class="'+(conf===c?'on':'')+'">'+esc(c)+'</a>').join('')+'</div></div>'; const favC=(SETTINGS.fav&&T[SETTINGS.fav]?T[SETTINGS.fav]:T['BYU']||{}).conf, mine1st=L=>L.indexOf(favC)>0?[favC].concat(L.filter(c=>c!==favC)):L; const confs = conf==='all'? mine1st(CONF_ORDER) : conf==='fcs' ? mine1st(FCS_ORDER) : [conf]; confs.forEach(c=>{ const cg=ccgOf(c), inCg=cg&&!cg.played?[cg.away,cg.home].filter(x=>!isTBD(x)).map(x=>team(x).name):[], champ=cg&&cg.played?team(cg.hs>cg.as?cg.home:cg.away).name:''; const ts=Object.values(T).filter(t=>t.conf===c); const groups = c==='Sun Belt' ? [['East',ts.filter(t=>t.div==='East')],['West',ts.filter(t=>t.div==='West')]] : [[null,ts]]; html+='<div class="confhead"><h3>'+esc(CONF_LONG[c])+'</h3><span class="muted">'+ts.length+' teams'+(c===favC&&confs.length>1?' · your conference':'')+'</span></div>'+ccgLineHTML(c); groups.forEach(([div,list])=>{ list.sort((a,b)=>{ const sa=stats(a.name), sb=stats(b.name); const pa=sa.cw+sa.cl?sa.cw/(sa.cw+sa.cl):0.5, pb=sb.cw+sb.cl?sb.cw/(sb.cw+sb.cl):0.5; if(pb!==pa) return pb-pa; if(sb.cw!==sa.cw) return sb.cw-sa.cw; { const hh=(teamGames[a.name]||[]).find(g=>g.played&&g.conf&&(g.home===b.name||g.away===b.name)); if(hh) return (hh.home===a.name?hh.hs>hh.as:hh.as>hh.hs)?-1:1; } const oa=sa.gp?sa.w/sa.gp:0, ob=sb.gp?sb.w/sb.gp:0; if(ob!==oa) return ob-oa; return b.rating-a.rating; }); if(div) html+='<div class="eyebrow" style="margin:6px 0">'+div+' division</div>'; html+='<div class="tblwrap" style="margin-bottom:10px"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th class="c">Conf</th><th class="c">Overall</th><th class="r">PF</th><th class="r">PA</th><th class="c">Home</th><th class="c">Away</th><th class="c">Streak</th><th class="c">ATS</th><th class="r">Rating</th><th class="r">Proj. conf</th><th class="r">Proj. overall</th><th class="r">AP</th></tr></thead><tbody>'; list.forEach((t,i)=>{ const s=stats(t.name); html+='<tr class="click'+(t.featured?' hl':'')+'" data-href="#/team/'+enc(t.name)+'"><td class="rk">'+(i+1)+'</td><td>'+chip(t.name,{norank:true})+(t.name===champ?' <span class="ccg-tag won">Champion</span>':inCg.indexOf(t.name)>=0?' <span class="ccg-tag">Title game</span>':'')+'</td><td class="c"><b>'+s.cw+'-'+s.cl+'</b></td><td class="c">'+s.w+'-'+s.l+'</td><td class="r">'+s.pf+'</td><td class="r">'+s.pa+'</td><td class="c muted">'+s.hw+'-'+s.hl+'</td><td class="c muted">'+s.aw+'-'+s.al+'</td><td class="c muted">'+esc(s.streak)+'</td><td class="c muted">'+s.ats.w+'-'+s.ats.l+(s.ats.p?'-'+s.ats.p:'')+'</td><td class="r">'+num1(t.rating)+'</td><td class="r">'+num1(s.projCW)+'-'+num1(s.projCL)+'</td><td class="r">'+num1(s.projW)+'-'+num1(s.projL)+'</td><td class="r muted">'+(t.apPoll||'')+'</td></tr>'; }); html+='</tbody></table></div>'; }); }); if(bare) html+='<div class="mini dim" style="margin:4px 0 14px">'+sortNote+'</div>'; return html; }
function renderStandings(conf){ setNav('standings'); view.innerHTML='<div class="page-head"><div><div class="eyebrow">Standings</div><h1>Conference standings</h1><div class="sub">Every FBS and FCS conference, with each team\'s league and overall record and where this page projects it to finish. Pick a conference to see just that one.</div></div></div>'+standingsHTML(conf, '#/standings/', true); }

function renderTeams(level){ setNav('teams'); level = level==='fcs'?'fcs':'fbs'; const confs = level==='fbs'?CONF_ORDER:FCS_ORDER; const cid = c => 'c-'+c.replace(/[^A-Za-z0-9]+/g,'-'); let html='<div class="page-head"><div><div class="eyebrow">Teams</div><h1>'+(level==='fbs'?FBS.length+' FBS programs':FCSD1.length+' FCS programs')+'</h1><div class="sub">Grouped by 2026 conference and listed in power-rating order within each league; the chips jump straight to a league. Every team page has the schedule, results against the line, projections, the two-deep depth chart, and recruiting and portal class ranks.</div></div></div>'; html+='<div class="toolbar" style="position:sticky;top:96px;z-index:5;background:var(--bg);padding:6px 0"><div class="seg"><a href="#/teams" class="'+(level==='fbs'?'on':'')+'">FBS ('+FBS.length+')</a><a href="#/teams/fcs" class="'+(level==='fcs'?'on':'')+'">FCS ('+FCSD1.length+')</a></div><div class="wk">'+confs.map(c=>'<button class="jump" data-target="'+cid(c)+'">'+esc(c)+'</button>').join('')+'</div></div>'; if(level==='fbs') CONF_ORDER.forEach(c=>{ const ts=Object.values(T).filter(t=>t.conf===c).sort((a,b)=>b.rating-a.rating); html+='<div class="confhead" id="'+cid(c)+'"><h3>'+esc(CONF_LONG[c])+'</h3><span class="muted">'+ts.length+'</span></div><div class="teamgrid">'+ts.map((t,i)=>'<a href="#/team/'+enc(t.name)+'"><span class="trk">'+(i+1)+'</span>'+(logoOf(t)?'<img class="sw sw-logo" src="'+logoOf(t).icon+'" alt="">':'<span class="sw" style="background:'+uiColor(t)+'"></span>')+'<span><div class="n">'+(t.ap?'<span class="apr" style="color:var(--ink-3);font-size:12px">#'+t.ap+' </span>':'')+esc(t.disp)+'</div><div class="m">'+esc(t.mascot)+' · '+recStr(t.name)+' · rating '+num1(t.rating)+(DEPTH[t.name]&&DEPTH[t.name].depth&&DEPTH[t.name].depth.length?' · depth chart':'')+'</div></span></a>').join('')+'</div>'; }); const feat=Object.values(T).filter(t=>t.featured); if(level==='fcs'&&feat.length){ html+='<div class="confhead"><h3>Featured FCS program</h3><span class="muted">full team page, schedule, roster and projected two-deep</span></div><div class="teamgrid">'+feat.map(t=>'<a href="#/team/'+enc(t.name)+'"><span class="sw" style="background:'+uiColor(t)+'"></span><span><div class="n">'+esc(t.disp)+'</div><div class="m">'+esc(t.mascot)+' · '+esc(t.conf)+' · '+recStr(t.name)+' · rating '+num1(t.rating)+'</div></span></a>').join('')+'</div>'; } if(level==='fcs') FCS_ORDER.forEach(c=>{ const ts=Object.values(T).filter(t=>t.conf===c&&t.level==='FCS').sort((a,b)=>b.rating-a.rating); if(!ts.length) return; html+='<div class="confhead" id="'+cid(c)+'"><h3>'+esc(CONF_LONG[c]||c)+' <span class="tag">FCS</span></h3><span class="muted">'+ts.length+'</span></div><div class="teamgrid">'+ts.map((t,i)=>'<a href="#/team/'+enc(t.name)+'"><span class="trk">'+(i+1)+'</span>'+(logoOf(t)?'<img class="sw sw-logo" src="'+logoOf(t).icon+'" alt="">':'<span class="sw" style="background:'+uiColor(t)+'"></span>')+'<span><div class="n">'+esc(t.disp)+'</div><div class="m">'+esc(t.mascot)+' · '+recStr(t.name)+' · rating '+num1(t.rating)+'</div></span></a>').join('')+'</div>'; }); const oth=Object.keys(OTHER).length; if(level==='fcs'&&oth) html+='<div class="note" style="margin-top:14px">'+oth+' Division II and NAIA opponents also appear on schedules. They carry a placeholder rating of '+num1(OTHER_R)+' and have no team page.</div>'; view.innerHTML=html; }

/* team header (2026-12-10, Jamo: "Clean this up and fix and upgrade where you can"): this season's record first, and the
   team's next game (a bowl or Playoff game from bowls.txt, else its next scheduled game) */
function thRec(t){ try{ const s=stats(t.name); if(!s||s.w+s.l===0) return ''; return '<span class="th-rec"><b>'+s.w+'-'+s.l+'</b>'+(s.cw+s.cl&&t.conf&&!/^ind/i.test(t.conf)?' · '+s.cw+'-'+s.cl+' '+esc(t.conf):'')+'</span>'; }catch(e){ return ''; } }
function thNext(t){ try{
  const b=BOWLS.filter(x=>(x.away===t.name||x.home===t.name)&&x.st!=='FINAL'&&!/CANCEL|POSTPONE/.test(x.st||'')).sort((x,y)=>x.iso<y.iso?-1:1)[0];
  if(b){ const opp=b.away===t.name?b.home:b.away, w=bowlWhen(b.iso);
    const what=/National Championship/i.test(b.name)?'National championship':/Playoff Semifinal/i.test(b.name)?'CFP semifinal':/Playoff Quarterfinal/i.test(b.name)?'CFP quarterfinal':/Playoff First Round/i.test(b.name)?'CFP first round':b.name.replace(/\s+Presented by .*$/i,'');
    const live=/IN_PROGRESS|HALFTIME|END_PERIOD/.test(b.st||'');
    return '<a class="th-next" href="'+(t.name==='BYU'?'#/gameday':'#/bowls')+'"><span class="k">'+(live?'Live now':'Next up')+'</span><span>'+esc(what)+' '+(opp?'vs '+esc(tshort(opp)):'· opponent to be set')+'</span><span class="th-w">'+esc(w.d)+(w.tm?' · '+esc(w.tm):'')+(b.tv?' · '+esc(b.tv):'')+'</span></a>'; }
  return ''; }catch(e){ return ''; } }
function renderTeam(name){ setNav('teams'); name=norm(name); const t=T[name]; if(!t){ view.innerHTML='<div class="note">No FBS team called "'+esc(name)+'". <a href="#/teams">See all teams.</a></div>'; return; } const s=stats(name); const d=DEPTH[name]; const mine=myRankOf(name); let html=backBar('#/teams'+(t.level==='FCS'?'/fcs':''), '<a href="#/teams'+(t.level==='FCS'?'/fcs':'')+'">'+(t.level==='FCS'?'FCS teams':'FBS teams')+'</a><span class="dim"> &rsaquo; </span><a href="#/standings/'+enc(t.conf)+'">'+esc(CONF_LONG[t.conf]||t.conf)+'</a>')+'<div class="thead th-team"><div class="bar" style="background:'+uiColor(t)+'"></div>'+(customLogo(t)?'<img class="thead-wm" src="'+customLogo(t).wm+'" alt="">':'')+mono(t)+'<div class="ttl"><div class="eyebrow">'+esc(CONF_LONG[t.conf]||t.conf)+(t.fcs?' (FCS)':'')+(t.div?' · '+esc(t.div):'')+'</div><h1>'+esc(t.disp)+' '+esc(t.mascot)+'</h1><div class="meta">'+thRec(t)+'<span>'+esc(t.coach)+', head coach'+(t.coachNote?' ('+esc(t.coachNote)+')':'')+'</span><span>'+esc(t.stadium)+' · <span class="nw">'+esc(t.city)+'</span></span><span class="th-prev">2025: '+esc(t.rec2025)+(t.confRec2025?' ('+esc(t.confRec2025)+')':'')+'</span></div>'+thNext(t)+'</div><div class="ranks">'+(t.featured ? fcsPollBoxes(t)+'<div class="rb"><div class="v">'+t.frank+'</div><div class="k">FCS rank</div></div><div class="rb"><div class="v">'+num1(t.rating)+'</div><div class="k">Rating</div></div>' : t.fcs ? fcsPollBoxes(t)+'<div class="rb"><div class="v">'+t.frank+'</div><div class="k">FCS rank</div></div><div class="rb"><div class="v">'+num1(t.rating)+'</div><div class="k">Rating</div></div>' : ''+(CFP_ON?'<div class="rb"><div class="v">'+(t.cfp||'NR')+'</div><div class="k">CFP</div></div>':'')+'<div class="rb"><div class="v">'+(t.apPoll||'NR')+'</div><div class="k">AP</div></div><div class="rb"><div class="v">'+(t.coaches||'NR')+'</div><div class="k">Coaches</div></div><div class="rb" title="strength of record"><div class="v">'+(sorRank(t.name)||'—')+'</div><div class="k">SOR</div></div>'+(FPI[t.name]?'<div class="rb" title="ESPN Football Power Index rank"><div class="v">'+FPI[t.name].rk+'</div><div class="k">FPI</div></div>':''))+(mine?'<div class="rb" style="border-color:var(--gold);background:var(--gold-soft)"><div class="v">'+mine.rank+'</div><div class="k">'+esc(mine.name.slice(0,12))+'</div></div>':'')+'</div></div>'; html+=seasonStripHTML(name); html+='<div class="subnav">'+[['s-over','Overview']].concat((t.conf&&t.conf!=='Ind'&&t.conf!=='FCS Indep.'&&!t.other)?[['s-conf',t.conf+' race']]:[],[['s-sched','Schedule'],['s-analytics','Analytics'],['s-stats','Stats'],['s-draft','Draft']]).map(x=>'<a href="#/team/'+enc(name)+'#'+x[0]+'" data-sec="'+x[0]+'">'+x[1]+'</a>').join('')+'<a href="#/compare/'+enc(name)+'">Compare</a><a href="#/team/'+enc(name)+'#s-depth" data-sec="s-depth">Depth chart</a></div>'; /* tiles */ html+='<div id="s-over" class="grid g6" style="margin-top:8px">'+tile('Record',s.w+'-'+s.l, s.cw+'-'+s.cl+' in conference')+cfpRankTile(t)+tile('Against the spread',(s.ats.w+s.ats.l+s.ats.p)?s.ats.w+'-'+s.ats.l+(s.ats.p?'-'+s.ats.p:''):'—', (s.ats.w+s.ats.l)?'covering '+pct(s.ats.w/(s.ats.w+s.ats.l)):'no closing lines yet')+tile('Over / under',(s.ou.o+s.ou.u+s.ou.p)?s.ou.o+'-'+s.ou.u+(s.ou.p?'-'+s.ou.p:''):'—', (s.ou.o+s.ou.u)?'overs to unders':'no totals posted yet')+tile('Points',s.gp?num1(s.pf/s.gp)+' / '+num1(s.pa/s.gp):'—','scored / allowed per game')+tile('Power rating',num1(t.rating), t.fcs ? ('FCS #'+t.frank+' of '+FCSD1.length+' · '+(t.basis==='2025'?'from 2025 results':'league estimate')) : 'points vs. an average FBS team')+tile('Projected finish',num1(s.projW)+'-'+num1(s.projL),(t.fcs?'6+ wins ':'bowl eligible ')+pct(s.bowl))+'</div>'; html+='<div class="grid g6" style="margin-top:10px">'+tile('Schedule strength',s.sosAll!=null?num1(s.sosAll):'—',(SOS_RANK[name]?'#'+SOS_RANK[name]+' hardest · ':'')+'avg opp rating')+tile('Remaining',s.upcoming.length+' games',s.sosRemain!=null?'avg opp '+num1(s.sosRemain):'')+tile('Home / away',s.hw+'-'+s.hl+' / '+s.aw+'-'+s.al,'home record / road record')+(()=>{ const rn=rankedNowRec(name); return tile('vs ranked',rn.w+'-'+rn.l,'teams ranked now · '+s.rw+'-'+s.rl+' vs teams ranked at kickoff'); })()+tile('Streak',s.streak,s.last?('last: '+(s.last.home===name?'vs ':'at ')+tshort(s.last.home===name?s.last.away:s.last.home)):'')+(t.fcs ? ((t.fcsM||t.fcsC) ? tile('FCS polls', t.fcsM?'#'+t.fcsM:'NR', 'media · coaches '+(t.fcsC?'#'+t.fcsC:'NR')) : tile('2025 rating', num1(t.r2025), 'end of last season'+(t.rec2025?' · went '+esc(t.rec2025):''))) : cfpTile(t))+'</div>'; html+=confRaceHTML(name); if(t.featured&&t.s2025){ html+='<div class="sec"><h2>2025 season</h2><span class="muted">'+esc(t.rec2025)+(t.confRec2025?' · '+esc(t.confRec2025):'')+'</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th>Date</th><th>Opponent</th><th>Result</th></tr></thead><tbody>'+t.s2025.map(r=>'<tr><td>'+esc(fmtDate(r[0]))+'</td><td>'+(r[2]?'vs ':'at ')+esc(r[1])+'</td><td>'+(r[3]>r[4]?'<span class="pos">W</span>':'<span class="neg">L</span>')+' '+r[3]+'-'+r[4]+'</td></tr>').join('')+'</tbody></table></div>'+(t.pollNote?'<div class="note" style="margin-top:10px">'+esc(t.pollNote)+'</div>':''); } /* next game */ const nxt=s.upcoming[0]; if(nxt){ const g=nxt.g; const p=proj(g); html+='<div class="sec"><h2>Next up</h2></div><div class="gmlist">'+gameRow(g)+'</div>'; } html+=recruitTeaserHTML(name); html+=injTeaserHTML(name); html+=flTeaserHTML(name); html+=fpTeaserHTML(name); html+='<div id="s-sched" class="sec"><h2>2026 schedule</h2><span class="muted">Click a game for the full breakdown.</span></div>'+teamSchedule(name,false); html+='<div id="s-analytics" class="sec"><h2>Analytics</h2><span class="muted">Projections use this page\'s power ratings, not the sportsbook.</span></div>'; html+='<div class="grid g2"><div class="card"><div class="hd"><h3>Where the season lands</h3><span class="mini">chance of each final win total</span></div><div class="bd">'+winDistChart(s)+'<div class="mini" style="margin-top:6px">Expected wins: <b>'+num1(s.projW)+'</b>. Most likely finish is highlighted in gold.</div></div></div><div class="card"><div class="hd"><h3>Scoring margin by game</h3><span class="mini">green = win, red = loss</span></div><div class="bd">'+marginChart(name)+'</div></div></div>'; html+='<div class="grid g2" style="margin-top:14px"><div class="card"><div class="hd"><h3>Rating vs. the '+esc(t.conf)+'</h3><span class="mini">each dot is a conference team</span></div><div class="bd">'+confStrip(t)+'</div></div><div class="card"><div class="hd"><h3>Schedule difficulty</h3><span class="mini">bar height = opponent rating · hover for detail</span></div><div class="bd">'+remainStrip(name)+'<div class="legend" style="margin-top:8px"><span><i style="background:var(--good)"></i>Win</span><span><i style="background:var(--bad)"></i>Loss</span><span><i style="background:var(--s1);opacity:.55"></i>Upcoming D1</span><span><i style="background:var(--ink-3);opacity:.4"></i>Upcoming non-D1</span></div></div></div></div>'; html+=advFpiHTML(name); /* game log with model */ if(s.played.length){ html+='<div class="card" style="margin-top:14px"><div class="hd"><h3>Results vs. expectations</h3><span class="mini">what the market and the model expected before kickoff</span></div><div class="bd"><div class="tblwrap"><table class="tbl"><thead><tr><th>Game</th><th>Score</th><th class="r">Margin</th><th class="r">Closing line</th><th class="r">vs line</th><th class="r">Total</th><th class="r">Opp rating</th></tr></thead><tbody>'; s.played.forEach(g=>{ const home=g.home===name; const opp=team(home?g.away:g.home); const pf=home?g.hs:g.as, pa=home?g.as:g.hs; const m=pf-pa; const lineTeam = g.spread==null?null:(home?g.spread:-g.spread); const vsLine = lineTeam==null?null: m+lineTeam; html+='<tr class="click" data-href="#/game/'+g.id+'"><td>'+(home?'vs ':'at ')+chip(opp.name,{short:true})+'</td><td>'+(m>0?'<span class="pos">W</span>':'<span class="neg">L</span>')+' '+pf+'-'+pa+'</td><td class="r '+(m>0?'pos':'neg')+'">'+(m>0?'+':'')+m+'</td><td class="r">'+(lineTeam==null?'—':(lineTeam>0?'+':'')+lineTeam)+'</td><td class="r">'+(vsLine==null?'—':'<span class="'+(vsLine>0?'pos':vsLine<0?'neg':'zero')+'">'+(vsLine>0?'+':'')+num1(vsLine)+'</span>')+'</td><td class="r">'+(g.total!=null?(pf+pa)+' <span class="dim">/ '+g.total+'</span>':'—')+'</td><td class="r">'+num1(opp.rating)+'</td></tr>'; }); html+='</tbody></table></div></div></div>'; } html+=ratingChartHTML(name); html+=teamStatsHTML(name); html+=cfbPlayerStatsHTML(name); html+=teamDraftHTML(name); /* depth */ html+='<div id="s-depth" class="sec"><h2>Depth chart</h2><span class="muted">2-deep from ESPN, with class, size, hometown, prior school, recruiting stars and 2025 stats where available.</span></div>'; html+=depthChartHTML(name); view.innerHTML=html; }
/* FCS teams show their coaches and media poll spots when either poll ranks them */
function fcsPollBoxes(t){ let h=''; if(t.fcsC) h+='<div class="rb"><div class="v">'+t.fcsC+'</div><div class="k">Coaches</div></div>'; if(t.fcsM) h+='<div class="rb"><div class="v">'+t.fcsM+'</div><div class="k">Media</div></div>'; return h; }
function tile(l,v,sub){ return '<div class="tile"><div class="lbl">'+esc(l)+'</div><div class="val'+(String(v).length>9?' sm':'')+'">'+esc(v)+'</div><div class="sub">'+esc(sub||'')+'</div></div>'; }

const RECRUIT = {}; // team -> {cls:{rank,commits,avg,s5,s4,s3}, portal:{...}}
loadText('d-ranks').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length<8) return; const t=norm(p[2].replace(/&amp;/g,'&').trim()); if(!T[t]) return; const o={rank:+p[1],commits:parseInt(p[3])||0,avg:p[4],s5:+p[5]||0,s4:+p[6]||0,s3:+p[7]||0}; (RECRUIT[t]=RECRUIT[t]||{})[p[0]==='CLASS'?'cls':'portal']=o; });
function playerLine(pl, opts={}){ const stars = pl.stars? '★'.repeat(Math.max(0,Math.min(5,+pl.stars))) : ''; const meta=[pl.cls,pl.ht,pl.wt?pl.wt+' lb':null].filter(Boolean).map(esc).join(' · '); return '<div class="pl '+(opts.bk?'bk':'')+'"><div class="n">'+(opts.label?'<span class="no">'+esc(opts.label)+'</span>':'')+(pl.no!==''&&pl.no!=null?'<span class="no">#'+esc(pl.no)+'</span>':'')+'<span class="nm">'+(opts.team?playerLink(opts.team,pl.n):esc(pl.n))+'</span>'+(pl.tr?'<span class="pill acc" style="margin-left:6px">Transfer</span>':'')+(stars?'<span class="st" title="'+pl.stars+'-star per 247Sports">'+stars+(pl.rt?' <span style="color:var(--ink-3);letter-spacing:0">'+esc(pl.rt)+'</span>':'')+'</span>':'')+'</div><div class="m">'+meta+(pl.home?(meta?' · ':'')+esc(pl.home):'')+'</div>'+(pl.prev?'<div class="s"><span class="k">From</span>'+esc(pl.prev)+prevTag(pl.prev, opts.team)+'</div>':'')+(pl.hs&&!opts.compact?'<div class="s"><span class="k">HS</span>'+esc(pl.hs)+'</div>':'')+(pl.s25?'<div class="s"><span class="k">2025</span>'+esc(pl.s25)+'</div>':'')+'</div>'; }
function depthChartHTML(name){ const d=DEPTH[name]; const rc=RECRUIT[name]||{}; let html='<div class="dcsum">'+(rc.cls?'<span class="pill gold" data-tip="247Sports composite: '+rc.cls.commits+' commits, '+rc.cls.s5+' five-stars, '+rc.cls.s4+' four-stars, avg rating '+rc.cls.avg+'">2026 recruiting class #'+rc.cls.rank+'</span>':'<span class="pill line">2026 class outside the 247 top 50</span>')+(rc.portal?'<span class="pill acc" data-tip="247Sports portal class: '+rc.portal.commits+' transfers, '+rc.portal.s5+' five-stars, '+rc.portal.s4+' four-stars, avg rating '+rc.portal.avg+'">Portal class #'+rc.portal.rank+'</span>':'<span class="pill line">Portal class outside the 247 top 50</span>')+(d&&d.depth?'<span class="pill line">'+d.depth.reduce((n,p)=>n+(p.players||[]).length,0)+' players · '+d.depth.reduce((n,p)=>n+(p.players||[]).filter(x=>x.tr).length,0)+' transfers in the 2-deep</span>'+fbsPill(name,d):'')+'</div>'; if(!d||!d.depth||!d.depth.length) return html+'<div class="note">Depth chart not available for '+esc(team(name).disp)+'.</div>'; if(d.projected) html+='<div class="note" style="margin-bottom:10px">Projected two-deep. No published depth chart exists for '+esc(team(name).disp)+', so this is the roster ordered by 2025 production, class, and 247Sports rating.</div>'; const groups=[['O','Offense',d.scheme&&d.scheme.o],['D','Defense',d.scheme&&d.scheme.d],['S','Special teams','']]; groups.forEach(([sec,gname,scheme])=>{ const list=d.depth.filter(p=>p.sec===sec); if(!list.length) return; html+='<div class="dc-grp"><h4>'+gname+(scheme?' <span class="muted">'+esc(scheme.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()))+'</span>':'')+' <span class="muted">· '+list.length+' spots</span></h4><div class="dc">'; list.forEach(p=>{ html+='<div class="dcp"><div class="p"><span class="pos">'+esc(p.pos)+'</span><span class="lvl">'+(p.players.length>2?'starter · 2nd · 3rd':'starter · backup')+'</span></div>'; (p.players||[]).forEach((pl,i)=>{ if(!pl||!pl.n) return; html+=playerLine(pl,{bk:i>0,team:name}); }); html+='</div>'; }); html+='</div></div>'; }); html+='<div class="mini" style="margin-top:8px">Depth order from Ourlads. Size, class and hometown from ESPN rosters. Stars, 247 composite rating, high school and prior school from 247Sports. 2025 stat lines from ESPN season leaders (players who were not among their team\'s leaders show none).</div>'; return html; }
/* Depth charts are a Sep 7 snapshot; injuries and benchings since then leave the listed QB1 wrong for a lot of teams.
   The QB who threw the most passes in the team's latest game with a box score wins, matched back to his depth-chart
   entry (class, size, stars) when he has one. */
function boxQB(name){ const gs=(teamGames[name]||[]).filter(g=>g.played).sort((a,b)=>a.date<b.date?1:-1); for(const g of gs){ const b=boxFor(g); if(!b) continue; const side=boxSide(b,name); if(!side) continue; const rows=((b.players||{})[side]||{}).passing||[]; const ci=(BOXL.passing||[]).indexOf('C/ATT'); if(!rows.length||ci<0) continue; const best=rows.slice().sort((x,y)=>bfrac(y.s[ci])[1]-bfrac(x.s[ci])[1])[0]; if(best&&bfrac(best.s[ci])[1]>=8) return {n:best.n, g}; } return null; }
function starterAt(name,posList){ if(posList[0]==='QB'){ let q=null; try{ q=boxQB(name); }catch(e){} if(q){ const dd=DEPTH[name]; let hit=null; if(dd&&dd.depth) dd.depth.forEach(p=>{ if(/^QB/i.test(String(p.pos))) (p.players||[]).forEach(pl=>{ if(!hit&&pl&&pl.n&&dkey(pl.n)===dkey(q.n)) hit=pl; }); }); return hit||{n:q.n}; } } const d=DEPTH[name]; if(!d||!d.depth) return null; for(const pos of posList){ const p=d.depth.find(x=>String(x.pos).toUpperCase()===pos || (pos==='WR' && /^WR/i.test(String(x.pos)))); if(p&&p.players&&p.players[0]&&p.players[0].n) return p.players[0]; } return null; }

/* ---------- what to watch ---------- */
const WATCH = loadJSON('d-watch') || {stories:{}, rivalries:{}, coaches:{}};
/* PREV (last season's results) is loaded before the model, just after the lines merge */
const pairKey=(a,b)=>[a,b].sort().join('|');
function ydsOf(s25){ if(!s25) return 0; let best=0; s25.split('·').forEach(part=>{ const m=part.match(/([\d,]+)\s*YDS/); if(m) best=Math.max(best, parseInt(m[1].replace(/,/g,''))); const t=part.match(/Tackles\s+(\d+)/); if(t) best=Math.max(best, +t[1]*12); const sk=part.match(/Sacks\s+([\d.]+)/); if(sk) best=Math.max(best, +sk[1]*120); const it=part.match(/INT\s+(\d+)/); if(it) best=Math.max(best, +it[1]*200); }); return best; }
function fmtStat(s25){ return s25.replace(/ YDS/g,' yds').replace(/ CAR/g,' car').replace(/ REC/g,' rec').replace(/(\d)(\d{3}) yds/g,'$1,$2 yds').replace(/ · /g,'; '); }
function playersToWatch(teamName){ const d=DEPTH[teamName]; if(!d||!d.depth) return []; const list=[]; d.depth.forEach(p=>(p.players||[]).forEach((pl,i)=>{ if(!pl.n||i>1) return; let sc=0; const why=[]; const pos=String(p.pos).replace(/\d+$/,''); if(/^QB$/i.test(pos)&&i===0) sc+=30; const y=ydsOf(pl.s25); sc+=Math.min(45, y/35); if(pl.rt) sc+=Math.max(0,(+pl.rt-84))*3; if(pl.stars>=5) sc+=12; if(pl.tr&&pl.prev) sc+=6; if(i===1) sc-=18; if(pl.stars>=4) why.push(pl.stars+'-star'+(pl.rt?', 247 rating '+pl.rt:'')); if(pl.tr&&pl.prev) why.push('transfer from '+pl.prev); if(pl.s25) why.push('2025: '+fmtStat(pl.s25)); list.push({n:pl.n,pos,sc,why:why.join(' · '),cls:pl.cls||''}); })); list.sort((a,b)=>b.sc-a.sc); const out=[]; const seen=new Set(); for(const x of list){ if(out.length>=2) break; if(seen.has(x.n)||x.sc<12) continue; seen.add(x.n); out.push(x); } return out; }
function daysBetween(a,b){ return Math.round((new Date(b)-new Date(a))/86400000); }
function lastGameBefore(name,date){ return (teamGames[name]||[]).filter(g=>g.date<date).sort((a,b)=>a.date<b.date?1:-1)[0]||null; }
function streakBefore(name,date){ const gs=(teamGames[name]||[]).filter(g=>g.played&&g.date<date).sort((a,b)=>a.date<b.date?1:-1); let t=null,n=0; for(const g of gs){ const home=g.home===name; const w=home?g.hs>g.as:g.as>g.hs; const s=w?'W':'L'; if(t===null) t=s; if(s!==t) break; n++; } return {type:t,n}; }
const WEEKNOTES={}; WEEKS.forEach(w=>{ const gs=G.filter(g=>g.week===w&&g.fbs&&g.spread!=null&&!g.played&&!g.live); if(!gs.length) return; const closest=gs.slice().sort((a,b)=>Math.abs(a.spread)-Math.abs(b.spread))[0]; const tot=gs.filter(g=>g.total!=null); const hi=tot.slice().sort((a,b)=>b.total-a.total)[0]; const lo=tot.slice().sort((a,b)=>a.total-b.total)[0]; const big=gs.slice().sort((a,b)=>Math.abs(b.spread)-Math.abs(a.spread))[0]; WEEKNOTES[w]={closest:closest&&closest.id, hi:hi&&hi.id, lo:lo&&lo.id, big:big&&big.id}; });
function watchItems(g){ const a=team(g.away), h=team(g.home); const items=[]; const add=(tag,text,w)=>items.push({tag,text,w:w||0}); const story=WATCH.stories[g.id]; if(story) add('Story',esc(story),100); const rv=WATCH.rivalries[pairKey(a.name,h.name)]; if(rv) add('Rivalry',esc(rv),90); [[a,h],[h,a]].forEach(([t,o])=>{ const c=WATCH.coaches[t.name]; if(!c) return; const first=(teamGames[t.name]||[]).slice().sort((x,y)=>x.date<y.date?-1:1)[0]; if(c.from && norm(c.from)===o.name) add('Coach',esc(c.name)+' coaches '+esc(t.disp)+' against '+esc(o.disp)+', the program he left.',85); else if(first&&first.id===g.id) add('Coach','First game in charge for '+esc(c.name)+' at '+esc(t.disp)+(c.from?' (from '+esc(c.from)+')':'')+'.',60); }); const prev=PREV.filter(p=>(p.away===a.name&&p.home===h.name)||(p.away===h.name&&p.home===a.name)).sort((x,y)=>x.date<y.date?1:-1); if(prev.length){ const p=prev[0]; const win=p.hs>p.as?team(p.home):team(p.away); const ws=Math.max(p.hs,p.as), ls=Math.min(p.hs,p.as); add('Rematch',esc(win.disp)+' won last year\'s meeting '+ws+'-'+ls+(p.neutral?' on a neutral field':(p.home===win.name?' at home':' on the road'))+(p.note?' in the '+esc(p.note):'')+' ('+esc(fmtDate(p.date,false))+', 2025).',70); if(prev.length>1){ const p2=prev[1]; const w2=p2.hs>p2.as?team(p2.home):team(p2.away); add('Rematch','They also met on '+esc(fmtDate(p2.date,false))+', 2025: '+esc(w2.disp)+' '+Math.max(p2.hs,p2.as)+'-'+Math.min(p2.hs,p2.as)+(p2.note?' ('+esc(p2.note)+')':'')+'.',65); } } [[a,h],[h,a]].forEach(([t,o])=>{ const d=DEPTH[t.name]; if(!d||!d.depth) return; const names=[]; d.depth.forEach(p=>(p.players||[]).forEach((pl,i)=>{ if(i<=1&&pl.prev&&norm(pl.prev)===o.name&&!names.some(x=>x.n===pl.n)) names.push({n:pl.n,pos:String(p.pos).replace(/\d+$/,'')}); })); if(names.length) add('Revenge',names.slice(0,3).map(x=>esc(x.pos+' '+x.n)).join(', ')+' '+(names.length>1?'face':'faces')+' '+esc(o.disp)+', where '+(names.length>1?'they':'he')+' played last season'+(names.length>3?' ('+names.length+' former '+esc(o.disp)+' players are on the '+esc(t.disp)+' two-deep)':'')+'.',75); }); [a,h].forEach(t=>{ playersToWatch(t.name).forEach(x=>add('Player',esc(x.pos+' '+x.n)+' <span class="dim">('+esc(t.disp)+(x.cls?', '+esc(x.cls):'')+')</span>'+(x.why?': '+esc(x.why):''),50)); }); if(a.ap&&h.ap) add('Stakes','Top-25 matchup: No. '+Math.min(a.ap,h.ap)+' '+esc(a.ap<h.ap?a.disp:h.disp)+' vs No. '+Math.max(a.ap,h.ap)+' '+esc(a.ap<h.ap?h.disp:a.disp)+'.',80); else if((a.ap||h.ap)&&g.spread!=null&&Math.abs(g.spread)<=7&&!g.played){ const r=a.ap?a:h; add('Stakes','Upset watch: No. '+r.ap+' '+esc(r.disp)+' is favored by only '+Math.abs(g.spread)+'.',72); } if(g.conf&&!g.played) add('Stakes',esc(h.fcs?(h.fconf||''):h.conf)+' game'+(P4.has(h.conf)?' with conference-title implications':'')+'.',20); if(!g.played){ [[a,h],[h,a]].forEach(([t,o])=>{ const lg=lastGameBefore(t.name,g.date); const lo=lastGameBefore(o.name,g.date); if(!lg||!lo) return; const dt=daysBetween(lg.date,g.date), doo=daysBetween(lo.date,g.date); if(dt>=12&&doo<=8) add('Rest',esc(t.disp)+' is off a bye; '+esc(o.disp)+' played '+doo+' days ago.',40); if(dt<=5&&doo>=7) add('Rest',esc(t.disp)+' is on a short week ('+dt+' days since its last game).',40); }); const wr=WEEKRANGE[Math.max(1,g.week-2)]; if(wr&&!g.neutral){ const roadA=(teamGames[a.name]||[]).filter(x=>x.date<g.date&&x.date>=wr.min&&x.away===a.name&&!x.neutral).length; if(roadA>=2) add('Rest',esc(a.disp)+' is on its third straight road game.',35); } } [a,h].forEach(t=>{ const s=streakBefore(t.name,g.date); if(s.n>=3) add('Streak',esc(t.disp)+' has '+(s.type==='W'?'won':'lost')+' '+s.n+' straight.',45); }); const wn=WEEKNOTES[g.week]; if(wn&&!g.played&&!g.live){ if(wn.closest===g.id) add('Line','Closest line on the board this week ('+esc(spreadStr(g,{short:true}))+').',55); if(wn.hi===g.id) add('Line','Highest total on the board this week ('+g.total+'): the market expects a shootout.',55); if(wn.lo===g.id) add('Line','Lowest total on the board this week ('+g.total+'): expect a slog.',55); if(wn.big===g.id) add('Line','Biggest spread of the week ('+esc(spreadStr(g,{short:true}))+').',30); } const pj=proj(g); if(pj.edge!=null&&Math.abs(pj.edge)>=4&&!g.played&&!g.live) add('Line','This page\'s model disagrees with the market by '+num1(Math.abs(pj.edge))+' points, leaning '+esc(tshort(pj.edge>0?g.home:g.away))+'.',58); items.sort((x,y)=>y.w-x.w); return items; }
const TAGCLS={'Line move':'acc',Weather:'line',Injuries:'loss',Story:'gold',Rivalry:'gold',Coach:'acc',Rematch:'acc',Revenge:'acc',Stakes:'acc',Player:'line',Rest:'line',Streak:'line',Line:'line'};
function interest(g){ const a=team(g.away), h=team(g.home); let s=0; if(WATCH.stories[g.id]) s+=4; if(WATCH.rivalries[pairKey(a.name,h.name)]) s+=2; if(a.ap&&h.ap) s+=5; else if(a.ap||h.ap) s+=1.5; if(g.spread!=null&&Math.abs(g.spread)<=7) s+=2; if(g.spread!=null&&Math.abs(g.spread)<=3) s+=1; if(P4.has(a.conf)&&P4.has(h.conf)) s+=1; s+=Math.max(0,(sideRating(g,'away')+sideRating(g,'home'))/20); if(!g.fbs) s-=3; if(a.featured||h.featured) s+=2; if(g.live) s+=6; else if(g.played) s-=6; /* still to come beats already decided */ return s; }
function hook(g){ if(g.played){ const a=team(g.away), h=team(g.home); const w=g.hs>g.as?h:a; const c=covered(g,'home'); return esc(w.disp)+' won by '+Math.abs(g.hs-g.as)+(c?', and '+(c==='P'?'the line pushed':(c==='W'?tshort(g.home):tshort(g.away))+' covered'):'')+'.'; } const st=WATCH.stories[g.id]; if(st) return st.split(/(?<=\.)\s/)[0]; const it=watchItems(g).filter(x=>x.tag!=='Player'&&x.tag!=='Stakes')[0]; if(it) return it.text.replace(/<[^>]+>/g,'').replace(/&#39;/g,"'").replace(/&amp;/g,'&'); const pj=proj(g); return pj.edge!=null ? 'Model: '+modelStr(g,{short:true})+' vs market '+spreadStr(g,{short:true}) : ''; }
function watchStrip(gs){ const top=gs.filter(g=>g.fbs||team(g.away).featured||team(g.home).featured).map(g=>({g,s:interest(g)})).sort((x,y)=>y.s-x.s).slice(0,5); if(!top.length) return ''; return '<div class="sec" style="margin-top:4px"><h2>Games to watch</h2><span class="muted">the week\'s best angles'+(gs[0]&&gs.some(g=>!g.played)?' &middot; <a href="#/previews/'+gs[0].week+'">all Week '+gs[0].week+' previews &rsaquo;</a>':'')+'</span></div><div class="grid g5 watchgrid">'+top.map(({g})=>{ const a=team(g.away),h=team(g.home); return '<a class="card wcard" href="#/game/'+g.id+'" style="border-top:3px solid '+uiColor(h)+'"><div class="wm wm2"><span class="wtm">'+tlogo(a)+(a.ap?'<span class="dim">#'+a.ap+' </span>':'')+esc(tshort(a.name))+'</span><span class="wtm"><span class="wat">'+(g.neutral?'vs':'at')+'</span>'+tlogo(h)+(h.ap?'<span class="dim">#'+h.ap+' </span>':'')+esc(tshort(h.name))+'</span></div><div class="wt">'+(g.played?'Final '+g.as+'-'+g.hs:g.live?'Live '+g.as+'-'+g.hs:esc(fmtDate(g.date,true).slice(0,3))+' '+esc(kick(g))+(g.tv?' · '+esc(g.tv):''))+(g.spread!=null&&!g.played?' · '+esc(spreadStr(g,{short:true})):'')+'</div><div class="wh">'+esc(hook(g))+'</div></a>'; }).join('')+'</div>'; }

/* ---------- NFL draft stock (2027 class) ---------- */
const DRAFT=[]; const DMAP={}; const DRAFT_BY_TEAM={};
const dkey = n => String(n||'').toLowerCase().replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g,'').replace(/[^a-z]/g,'');
const DPOS = {DL3T:'DT',DL5T:'DE',DL1T:'NT',OC:'C',OG:'G',CBN:'CB',WRS:'WR',ILB:'LB',OLB:'LB','OT/IOL':'OL',IOL:'G',PK:'K'};
const dpos = p => DPOS[p] || p;
function draftTeam(school){ if(!school||/transfer/i.test(school)) return null; const n=norm(school); if(T[n]) return n; const n2=norm(school.replace(/\s+St\.?$/,' State').replace(/^Miami$/,'Miami')); return T[n2]?n2:null; }
function dadd(src, n, pos, school, val, extra){ if(!n) return; const k=dkey(n); let d=DMAP[k]; if(!d){ d={n, key:k, pos:dpos(pos), rawpos:pos, school, team:draftTeam(school), bb:null, pick:null, dt:null, cls:'', ht:'', wt:''}; DMAP[k]=d; DRAFT.push(d); } if(!d.team) d.team=draftTeam(school); if(src==='bb') d.bb=val; if(src==='tank') d.pick=val; if(src==='dt') d.dt=val; if(extra) Object.keys(extra).forEach(x=>{ if(extra[x]&&!d[x]) d[x]=extra[x]; }); }
loadText('d-draftbb').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length<4||!+p[0]) return; dadd('bb',p[1],p[2],p[3],+p[0]); });
loadText('d-drafttank').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length<4||!+p[0]) return; const m=(p[4]||'').match(/^(\S+")\s*(\d+)/); dadd('tank',p[1],p[2],p[3],+p[0],{ht:m?m[1]:'',wt:m?m[2]:''}); });
loadText('d-draftdt').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length<7||!+p[0]) return; dadd('dt',p[1],p[2],p[3],+p[0],{cls:p[4],ht:p[5],wt:p[6]}); });
DRAFT.forEach(d=>{ d.rank = d.bb!=null ? d.bb : (d.dt!=null ? Math.max(d.dt, 101) : (d.pick!=null ? d.pick : 999)); const r = d.pick!=null ? (d.pick<=32?1:d.pick<=64?2:3) : (d.rank<=32?1:d.rank<=64?2:d.rank<=100?3:d.rank<=140?4:d.rank<=180?5:d.rank<=220?6:d.rank<=260?7:8); d.round=r; if(d.team){ (DRAFT_BY_TEAM[d.team]=DRAFT_BY_TEAM[d.team]||[]).push(d); const dd=DEPTH[d.team]; if(dd&&dd.depth){ dd.depth.forEach(p=>(p.players||[]).forEach((pl,i)=>{ if(!d.dp && dkey(pl.n)===d.key){ d.dp=pl; d.dpos=String(p.pos).replace(/\d+$/,''); d.string=i; } })); } if(!d.cls&&d.dp&&d.dp.cls) d.cls=d.dp.cls; } });
DRAFT.sort((a,b)=>a.rank-b.rank||(a.dt||999)-(b.dt||999)); DRAFT.forEach((d,i)=>d.ov=i+1);
Object.values(DRAFT_BY_TEAM).forEach(a=>a.sort((x,y)=>x.rank-y.rank));
const RLBL = {1:'Round 1',2:'Round 2',3:'Round 3',4:'Round 4',5:'Round 5',6:'Round 6',7:'Round 7',8:'Late / UDFA'};
function roundPill(d, opts={}){ const cls = d.round===1?'gold':d.round<=3?'acc':'line'; const t = d.pick!=null ? 'Pick '+d.pick : (d.round<=7?'Rd '+d.round:'Late'); return '<span class="pill '+cls+'"'+(opts.title!==false?' title="'+esc(draftWhy(d))+'"':'')+'>'+esc(t)+'</span>'; }
function draftWhy(d){ const bits=[]; if(d.bb!=null) bits.push('#'+d.bb+' on the consensus big board'); if(d.pick!=null) bits.push('pick '+d.pick+' in the Tankathon mock'); if(d.dt!=null) bits.push('#'+d.dt+' at Drafttek'); return bits.join(' · '); }
function draftRankStr(d){ return d.bb!=null ? '#'+d.bb : (d.dt!=null ? '#'+d.dt+' (Drafttek)' : (d.pick!=null?'pick '+d.pick:'—')); }
function teamProspects(name){ return DRAFT_BY_TEAM[norm(name)] || []; }
function draftScore(list){ return list.reduce((s,d)=>s+Math.max(0, 300-d.rank), 0); }
function gameProspects(g){ return teamProspects(g.away).concat(teamProspects(g.home)).sort((a,b)=>a.rank-b.rank); }
function prospectLine(d, opts={}){ const t=d.team?T[d.team]:null; return '<div class="dpl"><span class="rk">'+(d.round<=3?'<b>'+esc(draftRankStr(d))+'</b>':esc(draftRankStr(d)))+'</span><span class="who"><b>'+(d.team?playerLink(d.team,d.n):esc(d.n))+'</b> <span class="dim">'+esc(d.pos)+(d.cls?' · '+esc(d.cls):'')+'</span>'+(opts.team&&t?' <span class="dim">'+esc(tshort(t.name))+'</span>':'')+(d.dp&&d.dp.s25?'<div class="mini">2025: '+esc(fmtStat(d.dp.s25))+'</div>':'')+'</span>'+roundPill(d)+'</div>'; }
function draftCardHTML(g){ const a=team(g.away), h=team(g.home); const pa=teamProspects(a.name), ph=teamProspects(h.name); if(!pa.length&&!ph.length) return ''; const all=pa.concat(ph); const r1=all.filter(d=>d.round===1).length; let html='<div class="card"><div class="hd"><h3>Draft stock</h3><span class="mini">'+all.length+' prospect'+(all.length>1?'s':'')+(r1?' · '+r1+' first-round':'')+'</span></div><div class="bd">'; [[a,pa],[h,ph]].filter(([t])=>!t.tbd).forEach(([t,list])=>{ html+='<div class="dteam">'+chip(t.name,{norank:true})+(list.length?'':' <span class="mini">no one on the 2027 boards yet</span>')+'</div>'; list.slice(0,6).forEach(d=>{ html+=prospectLine(d); }); if(list.length>6) html+='<div class="mini" style="margin:2px 0 6px"><a href="#/team/'+enc(t.name)+'#s-draft">'+(list.length-6)+' more on the team page &rsaquo;</a></div>'; }); html+='<div class="mini" style="margin-top:8px">Consensus big board (100 deep), the Tankathon 2027 mock and Drafttek\'s 450-man board. <a href="#/draft">Full big board &rsaquo;</a></div></div></div>'; return html; }
function teamDraftHTML(name){ const list=teamProspects(name); let html='<div id="s-draft" class="sec"><h2>NFL draft stock</h2><span class="muted">2027 class, from the consensus big board, the Tankathon mock and Drafttek</span></div>'; if(!list.length) return html+'<div class="note">No '+esc(tshort(name))+' players on the 2027 boards yet.</div>'; html+='<div class="card"><div class="bd" style="padding-top:8px">'+list.map(d=>prospectLine(d)).join('')+'</div></div>'; return html; }
function renderDraft(view_, arg){ setNav('draft'); const mode = view_==='board' ? 'board' : 'week'; let html='<div class="page-head"><div><div class="eyebrow">NFL Draft</div><h1>'+(mode==='week'?'Draft stock, Week '+CUR_WEEK:'2027 big board')+'</h1><div class="sub">'+(mode==='week'?'Every Week '+CUR_WEEK+' game with a projected 2027 draft pick on the field, ranked by how much draft talent is playing. The rank is the consensus big board (#1 to #100) or Drafttek beyond that; the pill is the projected pick from the Tankathon mock, or the projected round.':DRAFT.length+' prospects for the 2027 NFL Draft. Consensus big board top 100 first, then Drafttek\'s board, with the Tankathon mock pick where one exists. Click a school for its team page.')+'</div></div><div class="seg"><a href="#/draft" class="'+(mode==='week'?'on':'')+'">This week\'s games</a><a href="#/draft/board" class="'+(mode==='board'?'on':'')+'">Big board</a></div></div>';
  const r1=DRAFT.filter(d=>d.round===1).length; const schools=Object.keys(DRAFT_BY_TEAM).length; const top=Object.entries(DRAFT_BY_TEAM).map(([t,l])=>({t,n:l.length,r1:l.filter(d=>d.round===1).length,sc:draftScore(l)})).sort((a,b)=>b.sc-a.sc);
  html+='<div class="grid g4" style="margin-bottom:14px">'+tile('Prospects tracked',String(DRAFT.length),'2027 class')+tile('Projected first-rounders',String(r1),'consensus board / mock')+tile('Schools represented',String(schools),'of '+FBS.length+' FBS')+tile('Deepest roster',top[0]?T[top[0].t].disp:'—',top[0]?top[0].n+' prospects, '+top[0].r1+' in Round 1':'')+'</div>';
  if(mode==='week'){ const gs=G.filter(g=>g.week===CUR_WEEK&&!g.fcsOnly).map(g=>({g,list:gameProspects(g)})).filter(x=>x.list.length).map(x=>Object.assign(x,{sc:draftScore(x.list)})).sort((a,b)=>b.sc-a.sc); if(!gs.length) html+='<div class="note">No games this week.</div>'; html+='<div class="grid g2">'+gs.map(({g,list})=>{ const a=team(g.away),h=team(g.home); const r1=list.filter(d=>d.round===1).length; return '<div class="card dgame" style="border-top:3px solid '+uiColor(h)+'"><div class="hd"><h3><a href="#/game/'+g.id+'">'+(a.ap?'#'+a.ap+' ':'')+esc(tshort(a.name))+' '+(g.neutral?'vs':'at')+' '+(h.ap?'#'+h.ap+' ':'')+esc(tshort(h.name))+'</a></h3><span class="mini">'+(g.played?'Final '+g.as+'-'+g.hs:esc(fmtDate(g.date,true).slice(0,3))+' '+esc(kick(g))+(g.tv?' · '+esc(tvShort(g.tv)):''))+' · '+list.length+' prospect'+(list.length>1?'s':'')+(r1?' · '+r1+' Rd 1':'')+'</span></div><div class="bd">'+list.slice(0,6).map(d=>prospectLine(d,{team:true})).join('')+(list.length>6?'<div class="mini" style="margin-top:4px"><a href="#/game/'+g.id+'">'+(list.length-6)+' more on the game page &rsaquo;</a></div>':'')+'</div></div>'; }).join('')+'</div>'; view.innerHTML=html; return; }
  const posList=[...new Set(DRAFT.map(d=>d.pos))].sort(); const f=arg||'all'; let list=DRAFT.slice(); if(/^r\d$/.test(f)) list=list.filter(d=>d.round===+f.slice(1)); else if(f==='day2') list=list.filter(d=>d.round===2||d.round===3); else if(f==='day3') list=list.filter(d=>d.round>=4); else if(f.startsWith('pos-')) list=list.filter(d=>d.pos===f.slice(4)); else if(f.startsWith('conf-')) list=list.filter(d=>d.team&&T[d.team].conf===f.slice(5));
  html+='<div class="toolbar"><div class="seg">'+[['all','All'],['r1','Round 1'],['day2','Day 2'],['day3','Day 3']].map(x=>'<a href="#/draft/board/'+x[0]+'" class="'+(f===x[0]?'on':'')+'">'+x[1]+'</a>').join('')+'</div><select id="dpos" style="padding:6px 8px;border:1px solid var(--line);border-radius:var(--radius);background:var(--surface);color:var(--ink)"><option value="">All positions</option>'+posList.map(p=>'<option value="pos-'+p+'"'+(f==='pos-'+p?' selected':'')+'>'+p+'</option>').join('')+'</select><select id="dconf" style="padding:6px 8px;border:1px solid var(--line);border-radius:var(--radius);background:var(--surface);color:var(--ink)"><option value="">All conferences</option>'+CONF_ORDER.map(c=>'<option value="conf-'+c+'"'+(f==='conf-'+c?' selected':'')+'>'+esc(CONF_LONG[c]||c)+'</option>').join('')+'</select><span class="mini">'+list.length+' players</span></div>';
  html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Player</th><th>Pos</th><th>School</th><th>Class</th><th>Projection</th><th>Size</th><th>2025</th><th>This week</th></tr></thead><tbody>'+list.map(d=>{ const t=d.team?T[d.team]:null; let wk='<span class="dim">—</span>'; if(t){ const g=(teamGames[t.name]||[]).find(x=>x.week===CUR_WEEK); if(g){ const home=g.home===t.name; const o=team(home?g.away:g.home); wk='<a href="#/game/'+g.id+'">'+(home?'vs ':'at ')+esc(tshort(o.name))+'</a>'+(g.played?' <span class="dim">'+(home?g.hs:g.as)+'-'+(home?g.as:g.hs)+'</span>':''); } else wk='<span class="dim">bye</span>'; } return '<tr'+(t?' class="click" data-href="#/team/'+enc(t.name)+'#s-draft"':'')+'><td class="rk num">'+d.ov+'</td><td><b>'+(d.team?playerLink(d.team,d.n):esc(d.n))+'</b>'+(d.dp&&d.dp.tr?' <span class="pill acc">Transfer</span>':'')+'</td><td>'+esc(d.pos)+'</td><td>'+(t?chip(t.name,{short:true,norank:true}):'<span class="dim">'+esc(d.school)+'</span>')+'</td><td>'+esc(d.cls||'—')+'</td><td>'+roundPill(d)+' <span class="mini">'+esc(draftWhy(d))+'</span></td><td class="small nw">'+esc([d.ht,d.wt?d.wt+' lb':''].filter(Boolean).join(' · ')||'—')+'</td><td class="small">'+(d.dp&&d.dp.s25?esc(fmtStat(d.dp.s25)):'<span class="dim">—</span>')+'</td><td class="small nw">'+wk+'</td></tr>'; }).join('')+'</tbody></table></div><div class="mini" style="margin-top:10px">Sources: NFL Mock Draft Database consensus big board (top 100), Tankathon 2027 mock draft (101 picks) and Drafttek big board (450), pulled '+AS_OF.split(' ·')[0]+'. Round projections beyond the mock are a rough conversion from board rank.</div>';
  view.innerHTML=html; const sel=id=>{ const el=document.getElementById(id); if(el) el.onchange=()=>{ location.hash='#/draft/board/'+(el.value||'all'); }; }; sel('dpos'); sel('dconf'); }
/* ---------- box scores (ESPN game summaries) ---------- */
const BOX={}; const BOXL={};
const bkey = g => g.date+'|'+g.away+'|'+g.home;
const GAME_BY_KEY={}; G.forEach(g=>{ GAME_BY_KEY[bkey(g)]=g; });
/* 2026-11-27 (Jamo: "faster first load"): the box scores are about 130,000 lines; 98% are player lines, which a page only
   needs for the games it shows. Those lines are kept as text and each game's players are read the first time something asks
   for them (the players property below), instead of all of them on every page load. Same data, same objects. */
{ const byIdx={}, rawP={}; const readP=(pl,l)=>{ l=l.replace(/\r$/,''); const p=l.split('|'); if(!p[4]||/^\s*team\s*$/i.test(p[4])) return; const side=pl[p[2]]||(pl[p[2]]={}); (side[p[3]]=side[p[3]]||[]).push({n:p[4],pos:p[5],s:(p[6]||'').split(';')}); };
  const lazyPlayers=(b,id)=>{ let pl=null; Object.defineProperty(b,'players',{enumerable:true,configurable:true,get(){ if(!pl){ pl={A:{},H:{}}; const r=rawP[id]; if(r){ delete rawP[id]; for(const l of r) readP(pl,l); } } return pl; },set(v){ pl=v; }}); };
  loadText('d-box').split('\n').forEach(l=>{ if(!l) return; if(l.charCodeAt(0)===80&&l.charCodeAt(1)===124){ const j=l.indexOf('|',2); if(j<0) return; const id=l.slice(2,j); if(byIdx[id]) (rawP[id]||(rawP[id]=[])).push(l); return; }
  l=l.replace(/\r$/,''); if(!l) return; const p=l.split('|'); if(p[0]==='L'){ BOXL[p[1]]=(p[2]||'').split(';'); return; } if(p[0]==='G'){ const k=p[2]+'|'+norm(p[3])+'|'+norm(p[4]); const b=byIdx[p[1]]=BOX[k]={key:k, date:p[2], away:norm(p[3]), home:norm(p[4]), team:{A:{},H:{}}}; lazyPlayers(b,p[1]); return; } const b=byIdx[p[1]]; if(!b) return; if(p[0]==='T'){ const o=b.team[p[2]]||(b.team[p[2]]={}); (p[3]||'').split(';').forEach(kv=>{ const i=kv.indexOf('='); if(i>0) o[kv.slice(0,i)]=kv.slice(i+1); }); } }); }
/* red zone (2026-12-14, Jamo asked for red zone offense/defense): rz.txt from fetch_espn.pl, one line per final -
   date|away|home|trips;TDs;FGs (away)|same (home), counted from ESPN's drive chart (a drive with a snap at the 20 or
   closer). Stored on the box as team.A/H rzT, rzTD, rzFG; "-" means that game has no drive chart. */
loadText('d-rz').split('\n').forEach(l=>{ const p=l.replace(/\r$/,'').split('|'); if(p.length<5||p[3]==='-') return; const b=BOX[p[0]+'|'+norm(p[1])+'|'+norm(p[2])]; if(!b) return; [['A',p[3]],['H',p[4]]].forEach(([sd,v])=>{ const x=v.split(';').map(Number); if(x.length===3&&x.every(n=>isFinite(n))){ const o=b.team[sd]||(b.team[sd]={}); o.rzT=x[0]; o.rzTD=x[1]; o.rzFG=x[2]; } }); });
/* advanced stats (2026-12-15, Jamo: "add ... any other major ranking or statistical metrics used for college football"):
   team.A/H.adv from adv.txt (cfb-hub/adv_lib.pl, ESPN play-by-play): n plays, sc successes, en/ep plays scored and EPA sum,
   bg 20+ yard plays, hv havoc plays against, rn runs, st stuffed runs, pn dropbacks, dr drives, fp start-spot sum,
   t4 trips inside the 40, p4 points on them. Garbage time is already left out of the rate counts. */
const ADV_K=['n','sc','en','ep','bg','hv','rn','st','pn','dr','fp','t4','p4'];
function advZ(){ const o={}; ADV_K.forEach(k=>{ o[k]=0; }); return o; }
loadText('d-adv').split('\n').forEach(l=>{ const p=l.replace(/\r$/,'').split('|'); if(p.length<5||p[3]==='-') return; const b=BOX[p[0]+'|'+norm(p[1])+'|'+norm(p[2])]; if(!b) return; [['A',p[3]],['H',p[4]]].forEach(([sd,v])=>{ const x=v.split(';').map(Number); if(x.length===ADV_K.length&&x.every(n=>isFinite(n))){ const o=b.team[sd]||(b.team[sd]={}); const a={}; ADV_K.forEach((k,i)=>{ a[k]=x[i]; }); o.adv=a; } }); });
/* ESPN FPI (removed 2026-10-18, back 2026-12-15 at Jamo's request: "add FPI back in"). Shown as ESPN's numbers only; the
   hub's power ratings, picks and projections do not use it. fpi.txt from fetch_espn.pl section 4. */
const FPI={}; let FPI_N=0;
loadText('d-fpi').split('\n').forEach(l=>{ const p=l.replace(/\r$/,'').split('|'); if(p.length<18) return; const n=norm(p[0]); if(!T[n]) return; const v=i=>p[i]===''||p[i]==null?null:+p[i];
  FPI[n]={fpi:v(1),rk:v(2),chg:v(3),pw:v(4),pl:v(5),po:v(6),tg:v(7),ti:v(8),wc:v(9),eT:v(10),eO:v(11),eD:v(12),eS:v(13),rT:v(14),rO:v(15),rD:v(16),rS:v(17)}; FPI_N++; });
const bnum = v => { const n=parseFloat(String(v==null?'':v).replace(/,/g,'')); return isNaN(n)?0:n; };
const bfrac = v => { const m=String(v||'').match(/(-?[\d.]+)\s*[-\/]\s*(-?[\d.]+)/); return m?[+m[1],+m[2]]:[0,0]; };
const bsecs = v => { const m=String(v||'').match(/(\d+):(\d+)/); return m?(+m[1])*60+(+m[2]):0; };
const bmmss = s => { const t=Math.round(s); return Math.floor(t/60)+':'+String(t%60).padStart(2,'0'); };
const BOX_BY_TEAM={}; Object.values(BOX).forEach(b=>{ (BOX_BY_TEAM[b.away]=BOX_BY_TEAM[b.away]||[]).push(b); (BOX_BY_TEAM[b.home]=BOX_BY_TEAM[b.home]||[]).push(b); });
function boxFor(g){ return BOX[bkey(g)]||null; }
function boxSide(b,name){ return b.home===name?'H':(b.away===name?'A':null); }
const posCache={};
function posOf(team,name){ let m=posCache[team]; if(!m){ m=posCache[team]={}; const d=DEPTH[team]; if(d&&d.depth) d.depth.forEach(p=>(p.players||[]).forEach(pl=>{ if(pl.n) m[dkey(pl.n)]=String(p.pos).replace(/\d+$/,'').replace(/-.*$/,''); })); } return m[dkey(name)]||''; }
function sideDef(b,side){ let sk=0,tfl=0,ints=0; const my=b.players[side]||{}; const ts=b.team[side]||{}; const L=BOXL.defensive||[]; const iS=L.indexOf('SACKS'), iF=L.indexOf('TFL'); (my.defensive||[]).forEach(p=>{ if(iS>=0) sk+=bnum(p.s[iS]); if(iF>=0) tfl+=bnum(p.s[iF]); }); if(ts.defSacks!=null) sk=bnum(ts.defSacks); if(ts.defTfl!=null) tfl=bnum(ts.defTfl); const Li=BOXL.interceptions||[]; const iI=Math.max(0,Li.indexOf('INT')); (my.interceptions||[]).forEach(p=>{ ints+=bnum(p.s[iI]); }); return {sacks:sk,tfl,ints}; }
function boxLineHTML(g,name){ const b=boxFor(g); if(!b) return ''; const side=boxSide(b,name); if(!side) return ''; const ts=b.team[side]||{}; if(!ts.totalYards) return ''; const d=sideDef(b,side); const plays=bfrac(ts.completionAttempts)[1]+bnum(ts.rushingAttempts); return '<div class="lo-b"><span class="k">Team</span>'+esc(ts.totalYards)+' total yds ('+esc(ts.netPassingYards||0)+' pass, '+esc(ts.rushingYards||0)+' rush'+(plays?', '+num1(bnum(ts.totalYards)/plays)+' per play':'')+') · '+esc(ts.turnovers||0)+' turnover'+(bnum(ts.turnovers)===1?'':'s')+(d.sacks?' · '+d.sacks+' sack'+(d.sacks===1?'':'s')+' by the defense':'')+(ts.thirdDownEff?' · 3rd down '+esc(ts.thirdDownEff):'')+'</div>'; }
const TSROWS=[['firstDowns','First downs','hi'],['totalYards','Total yards','hi'],['netPassingYards','Passing yards','hi'],['completionAttempts','Comp / att',''],['yardsPerPass','Yards per pass','hi'],['rushingYards','Rushing yards','hi'],['rushingAttempts','Rush attempts',''],['yardsPerRushAttempt','Yards per rush','hi'],['thirdDownEff','3rd down',''],['fourthDownEff','4th down',''],['turnovers','Turnovers','lo'],['fumblesLost','Fumbles lost','lo'],['interceptions','Interceptions thrown','lo'],['totalPenaltiesYards','Penalties (no-yds)',''],['possessionTime','Possession','']];
const CATV={passing:{t:'Passing',c:['C/ATT','YDS','TD','INT','QBR']},rushing:{t:'Rushing',c:['CAR','YDS','AVG','TD','LONG']},receiving:{t:'Receiving',c:['REC','YDS','AVG','TD','LONG']},defensive:{t:'Defense',c:['TOT','SOLO','SACKS','TFL','PD','QB HUR']},interceptions:{t:'Interceptions',c:['INT','YDS','TD']},fumbles:{t:'Fumbles',c:['FUM','LOST','REC']},kicking:{t:'Kicking',c:['FG','LONG','XP','PTS']},punting:{t:'Punting',c:['NO','AVG','In 20','LONG']},kickReturns:{t:'Kick returns',c:['NO','YDS','LONG','TD']},puntReturns:{t:'Punt returns',c:['NO','YDS','LONG','TD']}};
const CATORDER=['passing','rushing','receiving','defensive','interceptions','fumbles','kicking','punting','kickReturns','puntReturns'];
const CATCAP={passing:4,rushing:7,receiving:9,defensive:14,interceptions:6,fumbles:6,kicking:4,punting:4,kickReturns:4,puntReturns:4};
function catTable(team, cat, rows){ const L=BOXL[cat]||[]; const v=CATV[cat]; if(!v||!rows||!rows.length) return ''; const idx=v.c.map(c=>L.indexOf(c)).filter(i=>i>=0); if(!idx.length) return ''; const cap=CATCAP[cat]||10; const all=rows.length; if(all>cap){ const si=cat==='defensive'?['SACKS','TFL','PD','QB HUR'].map(c=>L.indexOf(c)).filter(i=>i>=0):[]; rows=rows.slice(0,cap).concat(si.length?rows.slice(cap).filter(p=>si.some(i=>bnum(p.s[i])>0)):[]); } const extra=all-rows.length; return '<table class="tbl bx"><thead><tr><th>'+esc(v.t)+'</th>'+idx.map(i=>'<th class="r">'+esc(L[i])+'</th>').join('')+'</tr></thead><tbody>'+rows.map(p=>{ const pos=posOf(team,p.n); return '<tr><td><b>'+playerLink(team,p.n)+'</b>'+(pos?' <span class="dim">'+esc(pos)+'</span>':'')+'</td>'+idx.map(i=>'<td class="r">'+esc(p.s[i]??'')+'</td>').join('')+'</tr>'; }).join('')+(extra>0?'<tr><td colspan="'+(idx.length+1)+'" class="mini dim">'+extra+' more with a '+esc(v.t.toLowerCase())+' line</td></tr>':'')+'</tbody></table>'; }
function boxScoreHTML(g){ const b=boxFor(g); if(!b) return ''; const a=team(g.away), h=team(g.home); const ta=b.team.A||{}, th=b.team.H||{}; if(!Object.keys(ta).length&&!Object.keys(th).length) return ''; const da=sideDef(b,'A'), dh=sideDef(b,'H'); const playsA=bfrac(ta.completionAttempts)[1]+bnum(ta.rushingAttempts), playsH=bfrac(th.completionAttempts)[1]+bnum(th.rushingAttempts); const rows=[]; TSROWS.forEach(([k,l,dir])=>{ const va=ta[k], vh=th[k]; if(va==null&&vh==null) return; let ba=false,bh=false; if(dir){ const na=bnum(va), nh=bnum(vh); if(na!==nh){ const aw = dir==='hi'? na>nh : na<nh; ba=aw; bh=!aw; } } rows.push([l,va??'—',vh??'—',ba,bh]); if(k==='totalYards'&&playsA&&playsH){ const ya=bnum(ta.totalYards)/playsA, yh=bnum(th.totalYards)/playsH; rows.push(['Yards per play',num1(ya),num1(yh),ya>yh,yh>ya]); } }); if(ta.rzT!=null||th.rzT!=null){ const rzs=o=>o.rzT==null?'—':o.rzTD+' TD, '+o.rzFG+' FG in '+o.rzT+' trip'+(o.rzT===1?'':'s'); const sc=o=>o.rzT?(o.rzTD*7+o.rzFG*3)/o.rzT:-1; rows.push(['Red zone',rzs(ta),rzs(th),sc(ta)>sc(th),sc(th)>sc(ta)]); } rows.push(['Sacks (by defense)',da.sacks,dh.sacks,da.sacks>dh.sacks,dh.sacks>da.sacks]); rows.push(['Tackles for loss',da.tfl,dh.tfl,da.tfl>dh.tfl,dh.tfl>da.tfl]);
  let html='<div class="sec" id="s-box"><h2>'+(g.played?'Box score':'Live box score')+'</h2><span class="muted">how the game was won, from ESPN</span></div>'+bxKeysHTML(g,a,h,ta,th,playsA,playsH)+'<div class="grid bxgrid">';
  [[a,'A'],[h,'H']].forEach(([t,side])=>{ const pl=b.players[side]||{}; const cats=CATORDER.filter(c=>pl[c]&&pl[c].length); html+='<div class="card bxteam"><div class="hd">'+(logoOf(t)?'<img class="bxlogo" src="'+logoOf(t).icon+'" alt="">':'')+'<h3>'+esc(t.disp)+'</h3><span class="mini">'+(side==='A'?g.as:g.hs)+' points</span></div><div class="bd bxp">'+bxTopHTML(t,pl)+(cats.length?cats.map(c=>catTable(t.name,c,pl[c])).join(''):'<div class="mini">No player stats posted for this game.</div>')+'</div></div>'; });
  return html+'</div><details class="bxmore"><summary>Every team stat</summary><div class="tblwrap"><table class="tbl bx ts"><thead><tr><th class="r">'+esc(tshort(a.name))+'</th><th class="c"></th><th>'+esc(tshort(h.name))+'</th></tr></thead><tbody>'+rows.map(r=>'<tr><td class="r'+(r[3]?' win':'')+'">'+esc(String(r[1]))+'</td><td class="c k">'+esc(r[0])+'</td><td class="'+(r[4]?'win':'')+'">'+esc(String(r[2]))+'</td></tr>').join('')+'</tbody></table></div></details><div class="mini" style="margin-top:8px">Defense lists the top tacklers plus anyone with a sack, tackle for loss, pass breakup or hurry; every other category is complete.</div>'; }
/* season aggregates from box scores */
const seasonCache={};
/* patch105: Power 4 opponents (Notre Dame counts) */
const isP4T = n => { const t=T[n]; return !!t && (CFP_P4.indexOf(t.conf)>=0 || n==='Notre Dame'); };
let STATS_P4 = false;
/* lite (2026-11-27, faster first load): team totals only, no per-player lines - statRanks needs only the totals for all 136
   teams, and skipping the player tallies cuts the BYU page's start-up by about a third */
function seasonBox(name, p4, lite){ const ck=p4?name+'|p4':name; if(seasonCache[ck]) return seasonCache[ck]; if(lite&&seasonCache[ck+'|lite']) return seasonCache[ck+'|lite']; const o={g:0,yds:0,pass:0,rush:0,plays:0,fd:0,to:0,td3:0,td3a:0,pen:0,penY:0,poss:0,sacksFor:0,tflFor:0,ints:0,aYds:0,aPass:0,aRush:0,aPlays:0,take:0,sacksAg:0,pf:0,pa:0,rzG:0,rzT:0,rzTD:0,rzFG:0,aRzT:0,aRzTD:0,aRzFG:0,advG:0,adv:advZ(),aAdv:advZ(),players:{},apps:{}}; (BOX_BY_TEAM[name]||[]).forEach(b=>{ const side=boxSide(b,name); if(!side) return; if(p4&&!isP4T(side==='H'?b.away:b.home)) return; const opp=side==='H'?'A':'H'; const ts=b.team[side]||{}, os=b.team[opp]||{}; if(!ts.totalYards&&!os.totalYards) return; o.g++; o.yds+=bnum(ts.totalYards); o.pass+=bnum(ts.netPassingYards); o.rush+=bnum(ts.rushingYards); o.plays+=bfrac(ts.completionAttempts)[1]+bnum(ts.rushingAttempts); o.fd+=bnum(ts.firstDowns); o.to+=bnum(ts.turnovers); const t3=bfrac(ts.thirdDownEff); o.td3+=t3[0]; o.td3a+=t3[1]; const pn=bfrac(ts.totalPenaltiesYards); o.pen+=pn[0]; o.penY+=pn[1]; o.poss+=bsecs(ts.possessionTime); o.aYds+=bnum(os.totalYards); o.aPass+=bnum(os.netPassingYards); o.aRush+=bnum(os.rushingYards); o.aPlays+=bfrac(os.completionAttempts)[1]+bnum(os.rushingAttempts); o.take+=bnum(os.turnovers); if(ts.rzT!=null&&os.rzT!=null){ o.rzG++; o.rzT+=ts.rzT; o.rzTD+=ts.rzTD; o.rzFG+=ts.rzFG; o.aRzT+=os.rzT; o.aRzTD+=os.rzTD; o.aRzFG+=os.rzFG; } if(ts.adv&&os.adv){ o.advG++; ADV_K.forEach(k=>{ o.adv[k]+=ts.adv[k]; o.aAdv[k]+=os.adv[k]; }); } const gm=GAME_BY_KEY[b.key]; if(gm&&gm.played){ o.pf+=side==='H'?gm.hs:gm.as; o.pa+=side==='H'?gm.as:gm.hs; } const d=sideDef(b,side); o.sacksFor+=d.sacks; o.tflFor+=d.tfl; o.ints+=d.ints; o.sacksAg+=sideDef(b,opp).sacks; if(lite) return; const my=b.players[side]||{}; const seen={}; Object.keys(my).forEach(cat=>(my[cat]||[]).forEach(p=>{ const dk=dkey(p.n); if(!seen[dk]){ seen[dk]=1; o.apps[dk]=(o.apps[dk]||0)+1; } })); Object.keys(my).forEach(cat=>{ const L=BOXL[cat]||[]; my[cat].forEach(p=>{ const k=cat+'|'+dkey(p.n); const e=o.players[k]||(o.players[k]={n:p.n,cat,g:0,s:L.map(()=>0),den:L.map(()=>0),long:0}); e.g++; L.forEach((lab,i)=>{ const v=p.s[i]; if(v==null) return; if(lab==='LONG'){ e.long=Math.max(e.long,bnum(v)); return; } if(lab==='AVG'||lab==='PCT'||lab==='QBR') return; if(/\//.test(String(v))){ const f=bfrac(v); e.s[i]+=f[0]; e.den[i]+=f[1]; } else e.s[i]+=bnum(v); }); }); }); }); Object.values(o.players).forEach(e=>{ const ap=o.apps[dkey(e.n)]||0; if(ap>e.g) e.g=ap; const op=plPart()[name+'|'+dkey(e.n)]; if(op&&op.gp>e.g&&!p4) e.g=op.gp; }); seasonCache[lite?ck+'|lite':ck]=o; return o; }
/* "· 285.0 yds a game" once a team has played more than once */
function per(e, total, unit){ return (e.g>1&&total>0) ? ' · '+num1(total/e.g)+' '+unit+' a game' : ''; }
function seasonStatLine(e){ const L=BOXL[e.cat]||[]; const at=lab=>{ const i=L.indexOf(lab); return i<0?0:e.s[i]; }; const den=lab=>{ const i=L.indexOf(lab); return i<0?0:e.den[i]; }; switch(e.cat){ case 'passing': return at('C/ATT')+'/'+den('C/ATT')+', '+at('YDS').toLocaleString()+' yds, '+at('TD')+' TD, '+at('INT')+' INT'+per(e, at('YDS'), 'yds'); case 'rushing': return at('CAR')+' car, '+at('YDS').toLocaleString()+' yds'+(at('CAR')?' ('+num1(at('YDS')/at('CAR'))+' a carry)':'')+', '+at('TD')+' TD'+per(e, at('YDS'), 'yds'); case 'receiving': return at('REC')+' rec, '+at('YDS').toLocaleString()+' yds, '+at('TD')+' TD'+per(e, at('YDS'), 'yds'); case 'defensive': return at('TOT')+' tackle'+(at('TOT')===1?'':'s')+(at('SACKS')?', '+at('SACKS')+' sack'+(at('SACKS')===1?'':'s'):'')+(at('TFL')?', '+at('TFL')+' TFL':'')+(at('PD')?', '+at('PD')+' PD':'')+per(e, at('TOT'), 'tackles'); case 'interceptions': return at('INT')+' INT'+(at('YDS')?', '+at('YDS')+' yds':'')+(at('TD')?', '+at('TD')+' TD':''); case 'kicking': return at('FG')+'/'+den('FG')+' FG, '+at('XP')+'/'+den('XP')+' XP, '+at('PTS')+' pts'; case 'punting': return at('NO')+' punts'+(at('NO')?', '+num1(at('YDS')/at('NO'))+' avg':'')+(at('In 20')?', '+at('In 20')+' inside the 20':''); default: return ''; } }
function seasonLeaders(name, p4){ const sb=seasonBox(name, p4); const all=Object.values(sb.players); const L=cat=>BOXL[cat]||[]; const val=(e,lab)=>{ const i=L(e.cat).indexOf(lab); return i<0?0:e.s[i]; }; const pick=(cat,lab,n,min)=>all.filter(e=>e.cat===cat&&val(e,lab)>=(min||1)).sort((x,y)=>val(y,lab)-val(x,lab)).slice(0,n); const out=[]; const push=(label,list)=>list.forEach(e=>out.push({label,e})); push('Passing',pick('passing','YDS',1)); push('Rushing',pick('rushing','YDS',2)); push('Receiving',pick('receiving','YDS',3)); push('Tackles',pick('defensive','TOT',3)); push('Sacks',pick('defensive','SACKS',2,0.5)); push('Interceptions',pick('interceptions','INT',2)); push('Kicking',pick('kicking','PTS',1)); return out; }
/* red zone tile: TD rate is the headline (a FG there is a small win for the defense), scoring rate below */
function rzTile(lab, T, TD, FG, rkTxt, verb){ return T?tile(lab, Math.round(100*TD/T)+'% TDs', rkTxt+TD+' TD, '+FG+' FG '+verb+' '+T+' trip'+(T===1?'':'s')+' · '+Math.round(100*(TD+FG)/T)+'% scored'):tile(lab, '—', 'no trips inside the 20 on file yet'); }
function teamStatsHTML(name){ const fbs=T[name]&&T[name].level==='FBS'; const p4=STATS_P4&&fbs; const sb=seasonBox(name, p4); const seg=fbs?'<div class="seg p4seg" style="margin-left:auto"><button type="button" data-p4="0" class="'+(p4?'':'on')+'">All games</button><button type="button" data-p4="1" class="'+(p4?'on':'')+'">vs P4 only</button></div>':''; let html=teamReadHTML(name)+yp128TeamHTML(name, p4)+'<div id="s-stats" class="sec"><h2>Season stats</h2><span class="muted">'+(p4?'games against Power 4 opponents only':'from the box scores of every game played')+(sb.g?' ('+sb.g+' game'+(sb.g>1?'s':'')+')':'')+'</span>'+seg+'</div>'; if(!sb.g) return html+'<div class="note">'+(p4?esc(tshort(name))+' hasn’t played a Power 4 opponent yet.':'No box score yet. Stats appear once '+esc(tshort(name))+' has played.')+'</div>'; const pg=v=>Math.round(v/sb.g); const rk=k=>{ const x=fbs?statRkTxt(name,k,p4):''; return x?x+' · ':''; }; const ypp=sb.plays?num1(sb.yds/sb.plays):'—', aypp=sb.aPlays?num1(sb.aYds/sb.aPlays):'—'; html+='<div class="grid g4">'+tile('Total offense', pg(sb.yds)+' /g', rk('yds')+pg(sb.pass)+' pass · '+pg(sb.rush)+' rush · '+ypp+' per play')+tile('Total defense', pg(sb.aYds)+' /g', rk('aYds')+pg(sb.aPass)+' pass · '+pg(sb.aRush)+' rush · '+aypp+' per play')+tile('Turnover margin', sgn(sb.take-sb.to).replace(/\.0$/,''), rk('tom')+sb.take+' taken · '+sb.to+' given away')+tile('3rd down', sb.td3a?Math.round(100*sb.td3/sb.td3a)+'%':'—', rk('td3')+sb.td3+' of '+sb.td3a)+rzTile('Red zone offense', sb.rzT, sb.rzTD, sb.rzFG, rk('rzTd'), 'in')+rzTile('Red zone defense', sb.aRzT, sb.aRzTD, sb.aRzFG, rk('aRzTd'), 'allowed in')+tile('Sacks', sb.sacksFor+' / '+sb.sacksAg, rk('sacks')+'made / allowed')+tile('First downs', pg(sb.fd)+' /g', rk('fd')+sb.fd+' total')+tile('Penalties', pg(sb.penY)+' yds /g', rk('penY')+pg(sb.pen)+' flags per game')+tile('Possession', bmmss(sb.poss/sb.g), rk('poss')+'average time per game')+'</div>'; html+=teamRanksHTML(name,p4)+unitTeamHTML(name)+pcardRowHTML(name); const lead=seasonLeaders(name, p4); if(lead.length){ html+='<div class="card" style="margin-top:12px"><div class="hd"><h3>Season leaders'+(p4?' vs P4':'')+'</h3><span class="mini">totals across '+sb.g+' game'+(sb.g>1?'s':'')+'</span></div><div class="bd"><div class="ldgrid">'+lead.map(({label,e})=>{ const pos=posOf(name,e.n); return '<div class="ldr-row"><span class="k">'+esc(label)+'</span><b>'+playerLink(name,e.n)+'</b>'+(pos?' <span class="dim">'+esc(pos)+'</span>':'')+(e.g?' <span class="dim">'+e.g+' g</span>':'')+'<div class="mini">'+esc(seasonStatLine(e))+'</div></div>'; }).join('')+'</div></div></div>'; } return html; }
/* ---------- line movement, weather, injuries, series history ---------- */
const GINFO={}, INJ={}, HIST=[];
{ const n=v=>v===''||v==null?null:+v;
  loadText('d-gameinfo').split('\n').forEach(l=>{ l=l.replace(/\r$/,''); if(!l) return; const p=l.split('|'); const k=p[1]+'|'+norm(p[2])+'|'+norm(p[3]);
    if(p[0]==='M'){ GINFO[k]={oS:n(p[4]),cS:n(p[5]),oT:n(p[6]),cT:n(p[7]),oA:n(p[8]),cA:n(p[9]),oH:n(p[10]),cH:n(p[11]),prob:n(p[12]),temp:n(p[13]),precip:n(p[14]),book:p[15]||''}; }
    else if(p[0]==='I'){ (INJ[k]=INJ[k]||[]).push({team:norm(p[4]),n:p[5],pos:p[6],status:p[7],detail:p[8]||''}); } }); }
loadText('d-history').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length<6||!+p[0]) return; HIST.push({season:+p[0],date:p[1],away:norm(p[2]),home:norm(p[3]),as:+p[4],hs:+p[5],neutral:p[6]==='N',note:p[7]||''}); });
const ginfo = g => GINFO[bkey(g)] || null;
const injuriesFor = g => INJ[bkey(g)] || [];
/* series history, most recent first */
const seriesCache={};
function series(a,b){ const k=[a,b].sort().join('|'); if(seriesCache[k]) return seriesCache[k]; const gs=HIST.filter(x=>(x.away===a&&x.home===b)||(x.away===b&&x.home===a)).sort((x,y)=>x.date<y.date?1:-1); return seriesCache[k]=gs; }
function seriesRecord(list, name){ let w=0,l=0,t=0; list.forEach(g=>{ const mine=g.home===name?g.hs:g.as, theirs=g.home===name?g.as:g.hs; if(mine>theirs) w++; else if(mine<theirs) l++; else t++; }); return {w,l,t}; }
function moveArrow(open, cur, favLabel){ if(open==null||cur==null||open===cur) return ''; const d=Math.abs(cur-open); const dir = cur<open ? 'toward '+favLabel[0] : 'toward '+favLabel[1]; return '<span class="mv '+(cur<open?'dn':'up')+'">'+(cur<open?'▼':'▲')+' '+num1(d)+'</span> <span class="dim">'+esc(dir)+'</span>'; }
function lineMoveHTML(g){ const gi=ginfo(g); if(!gi) return ''; const a=team(g.away), h=team(g.home); const bits=[];
  if(gi.oS!=null&&gi.cS!=null){ const fmt=v=>v===0?'PK':(v<0?tshort(h.name)+' -'+num1(-v):tshort(a.name)+' -'+num1(v)); bits.push('<div><span class="k">Spread</span>opened <b>'+esc(fmt(gi.oS))+'</b> · now <b>'+esc(fmt(gi.cS))+'</b>'+(gi.oS!==gi.cS?' '+moveArrow(gi.oS,gi.cS,[tshort(h.name),tshort(a.name)]):' <span class="dim">no move</span>')+'</div>'); }
  if(gi.oT!=null&&gi.cT!=null){ bits.push('<div><span class="k">Total</span>opened <b>'+num1(gi.oT)+'</b> · now <b>'+num1(gi.cT)+'</b>'+(gi.oT!==gi.cT?' '+moveArrow(gi.oT,gi.cT,['the under','the over']):' <span class="dim">no move</span>')+'</div>'); }
  if(gi.oH!=null&&gi.cH!=null&&gi.oH!==gi.cH) bits.push('<div><span class="k">Money</span>'+esc(tshort(h.name))+' '+mlStr(gi.oH)+' → '+mlStr(gi.cH)+'</div>');
  if(!bits.length) return '';
  return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Line movement</h3><span class="mini">'+esc(gi.book||'sportsbook')+' · open to now</span></div><div class="bd"><div class="mvlist">'+bits.join('')+'</div>'+''+'</div></div>'; }
function moveNote(g){ const gi=ginfo(g); if(!gi||gi.oS==null||gi.cS==null||gi.oS===gi.cS) return ''; const a=team(g.away), h=team(g.home); const d=Math.abs(gi.cS-gi.oS); const toward = gi.cS<gi.oS ? h : a; return 'The line has moved '+halfStr(d)+' point'+(d===1?'':'s')+' toward '+tshort(toward.name)+' since it opened.'; }
function weatherNote(g){ const gi=ginfo(g); if(!gi||gi.temp==null) return ''; return Math.round(gi.temp)+'°F at kickoff'+(gi.precip!=null&&gi.precip>=30?', '+Math.round(gi.precip)+'% chance of rain':'')+'.'; }
function injuryHTML(g){ const list=injuriesFor(g); if(!list.length) return ''; const a=team(g.away), h=team(g.home); const bad=s=>/out|doubtful|suspend/i.test(s||''); return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Injury report</h3><span class="mini">'+list.length+' listed · from ESPN</span></div><div class="bd">'+[a,h].map(t=>{ const mine=list.filter(x=>x.team===t.name); if(!mine.length) return ''; return '<div class="dteam">'+chip(t.name,{norank:true})+'</div>'+mine.map(x=>'<div class="dpl"><span class="rk"><span class="pill '+(bad(x.status)?'loss':'line')+'">'+esc(x.status||'—')+'</span></span><span class="who"><b>'+esc(x.n)+'</b> <span class="dim">'+esc(x.pos)+'</span>'+(x.detail?'<div class="mini">'+esc(x.detail)+'</div>':'')+'</span></div>').join(''); }).join('')+'</div></div>'; }
function h2hHistoryHTML(g){ const a=team(g.away), h=team(g.home); if(a.other||h.other) return ''; const gs=series(a.name,h.name); const co=WATCH.coaches||{}; const ca=co[a.name], ch=co[h.name];
  const coachLine = (ca||ch) ? '<div class="mini" style="margin-top:8px">'+[ca?'<b>'+esc(ca.name)+'</b> ('+esc(a.disp)+(ca.note?', '+esc(ca.note):'')+')':'', ch?'<b>'+esc(ch.name)+'</b> ('+esc(h.disp)+(ch.note?', '+esc(ch.note):'')+')':''].filter(Boolean).join(' &middot; ')+'</div>' : '';
  if(!gs.length) return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Series history</h3></div><div class="bd"><div class="mini">These two have not met since 2021.</div>'+coachLine+'</div></div>';
  const rec=seriesRecord(gs, h.name); const span=gs[gs.length-1].season+(gs[0].season!==gs[gs.length-1].season?'-'+gs[0].season:'');
  const lead = rec.w===rec.l ? 'Even at '+rec.w+'-'+rec.l : (rec.w>rec.l?esc(h.disp)+' leads '+rec.w+'-'+rec.l:esc(a.disp)+' leads '+rec.l+'-'+rec.w);
  return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Series history</h3><span class="mini">'+gs.length+' meeting'+(gs.length>1?'s':'')+' since '+span+'</span></div><div class="bd"><div class="lo-r" style="margin-bottom:6px">'+lead+' over that stretch.</div>'+gs.slice(0,5).map(x=>{ const w=x.hs>x.as?team(x.home):team(x.away); const ws=Math.max(x.hs,x.as), ls=Math.min(x.hs,x.as); return '<div class="mini"><span class="k" style="display:inline-block;width:38px">'+x.season+'</span><b>'+esc(tshort(w.name))+'</b> '+ws+'-'+ls+' <span class="dim">'+(x.neutral?'neutral site':(x.home===w.name?'at home':'on the road'))+(x.note?' · '+esc(x.note):'')+'</span></div>'; }).join('')+coachLine+'</div></div>'; }
/* ---------- FCS playoff projection ---------- */
const FCS_AUTO=['Big Sky','CAA','MVFC','OVC','Patriot','Pioneer','Southern','Southland','UAC','NEC'];   // leagues with an automatic bid
const FCS_OUT=['Ivy','SWAC','MEAC'];                                                                     // leagues that do not take part
function playoffField(){ const elig=FCSD1.filter(t=>FCS_OUT.indexOf(t.conf)<0); const autos=[]; FCS_AUTO.forEach(c=>{ const best=elig.filter(t=>t.conf===c).sort((x,y)=>y.rating-x.rating)[0]; if(best) autos.push({t:best,how:'auto',conf:c}); }); const taken=new Set(autos.map(x=>x.t.name)); const at=elig.filter(t=>!taken.has(t.name)).sort((a,b)=>b.rating-a.rating).slice(0,24-autos.length).map(t=>({t,how:'at-large',conf:t.conf})); const field=autos.concat(at).sort((a,b)=>b.t.rating-a.t.rating); field.forEach((x,i)=>x.seed=i+1); const next=elig.filter(t=>!field.some(x=>x.t.name===t.name)).sort((a,b)=>b.rating-a.rating).slice(0,6); return {field, next, elig}; }
/* ---------- bowl season (2026-11-19, Jamo picked "Bowl season") ----------
   #/bowls: the bowl-eligibility race and every bowl and Playoff game.
   - The bowl list is ESPN's postseason schedule (bowls.txt from fetch_espn.pl, refreshed with the rest of the data):
     date, site, TV, and the two teams once they are announced (the weekend after the conference title games), then the
     line and the hub's pick. Until then each bowl shows "teams announced Dec 6".
   - Conference tie-ins for 2026 are not settled in public sources, so this page does not guess which bowl a team gets.
   - The race uses the hub's own model: 6 wins makes a team bowl eligible; "chance" is the hub's chance of reaching 6
     (stats().bowl, from every remaining game's win chance). 36 bowls = 72 places, plus the 12 Playoff teams.
   - Your team first: an FBS favorite gets its bowl status and Playoff odds; an FCS favorite (Weber State) gets its FCS
     playoff status, since FCS teams do not play in bowls. */
const BOWLS = loadText('d-bowls').split('\n').map(l=>l.split('|')).filter(p=>p.length>=11&&p[0]).map(p=>({id:p[0], iso:p[1], name:p[2], venue:p[3], city:p[4], tv:p[5], away:p[6], home:p[7], as:p[8]===''?null:+p[8], hs:p[9]===''?null:+p[9], st:p[10], spread:p[11]===''||p[11]==null?null:+p[11], total:p[12]===''||p[12]==null?null:+p[12], ar:+p[13]||null, hr:+p[14]||null}));
const BOWL_SLOTS = BOWLS.filter(b=>!/Playoff|Celebration/i.test(b.name)).length*2;
/* the time in the zone picked in Settings: bowls are all in December and January, so Eastern is UTC-5 */
function bowlWhen(iso){ const t=Date.parse(iso); if(isNaN(t)) return {d:'', tm:''}; const z=tzInfo(), d=new Date(t+(-5+z.off)*3600e3); const DW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  let h=d.getUTCHours(), m=d.getUTCMinutes(); const ap=h>=12?'PM':'AM'; h=h%12||12; return {d:DW[d.getUTCDay()]+', '+MN[d.getUTCMonth()]+' '+d.getUTCDate(), tm:h+':'+String(m).padStart(2,'0')+' '+ap+' '+z.lbl, key:d.toISOString().slice(0,10)}; }
const bowlShort = n => String(n).replace(/^College Football Playoff /,'CFP ').replace(/ Presented by .*$/,'').replace(/^(Cricket|IS4S|TransPerfect|Union Home Mortgage|StaffDNA|Radiance Technologies|Lockheed Martin|San Diego County Credit Union|Isleta|Sheraton|Bad Boy Mowers|Wasabi|Freedom Mortgage|JLab|Valero|TaxSlayer|Liberty Mutual|Tony the Tiger|Kinder's|SERVPRO|Snoop Dogg|AutoZone) /,'');
function bowlHubPick(b){ const A=b.away&&T[b.away], H=b.home&&T[b.home]; if(!A||!H) return null; const p=cdf((H.rating-A.rating+(/Playoff/.test(b.name)&&/First Round/i.test(b.name)?HFA:0))/SD); return {fav:p>=0.5?H:A, p:Math.max(p,1-p)}; }
function bowlPickHTML(b){ const k=bowlHubPick(b); if(!k) return ''; const fav=k.fav, pp=k.p;
  return '<span class="bw-pick">Hub pick: <b>'+esc(tshort(fav.name))+'</b> '+Math.round(pp*100)+'%</span>'; }
function bowlRowHTML(b){ const w=bowlWhen(b.iso), cfp=/Playoff/.test(b.name), set=b.away&&b.home, done=b.st==='FINAL';
  const side=(n,r,s,won)=>'<span class="bw-t'+(won?' w':'')+'">'+(n?(r?'<i>'+r+'</i> ':'')+(T[n]?chip(n,{norank:true}):esc(n)):'<span class="dim">TBD</span>')+(s!=null?'<b>'+s+'</b>':'')+'</span>';
  const fav=SETTINGS.fav||'BYU', mine=b.away===fav||b.home===fav;
  return '<div class="bw'+(cfp?' cfp':'')+(mine?' mine':'')+'"><div class="bw-when"><b>'+esc(w.d)+'</b><span>'+esc(w.tm)+'</span>'+(b.tv?'<span class="bw-tv">'+esc(b.tv.split('/')[0])+'</span>':'')+'</div>'
    +'<div class="bw-mid"><div class="bw-name">'+(set?'<a href="#/gameday/post-'+enc(b.id)+'">'+esc(bowlShort(b.name))+'</a>':esc(bowlShort(b.name)))+'</div><div class="bw-site">'+esc([b.venue,b.city].filter(Boolean).join(' · '))+'</div>'
    +(set?'<div class="bw-teams">'+side(b.away,b.ar,done?b.as:null,done&&b.as>b.hs)+'<span class="dim">vs</span>'+side(b.home,b.hr,done?b.hs:null,done&&b.hs>b.as)+'</div>'
      +'<div class="bw-line">'+(b.spread!=null?'<span>Line: '+esc(b.spread===0?'even':(b.spread<0?tshort(b.home)+' '+b.spread:tshort(b.away)+' -'+b.spread))+'</span>':'')+(b.total!=null?'<span>Total '+b.total+'</span>':'')+bowlPickHTML(b)+'</div>'
      :'<div class="bw-tbd">'+(/Celebration/.test(b.name)?'FCS: the MEAC champion vs. the SWAC champion':(Date.now()>Date.parse('2026-12-07T07:00:00Z')?(cfp?'Waits on an earlier Playoff game · <a href="#/playoff">see the bracket</a>':'Teams to be announced'):cfp?'Playoff field set on selection day (expected Sunday, Dec 6) · <a href="#/playoff">see the projected bracket</a>':'Teams set on selection day (expected Sunday, Dec 6)'))+'</div>')+'</div></div>'; }
function renderBowls(){ setNav('bowls'); const fav=SETTINGS.fav&&T[SETTINGS.fav]||T['BYU'];
  const rows=FBS.map(t=>{ const s=stats(t.name); return {t, s, need:Math.max(0,6-s.w), left:s.upcoming.length, p:s.w>=6?1:s.bowl}; });
  const elig=rows.filter(x=>x.s.w>=6), bubble=rows.filter(x=>x.s.w<6&&x.need<=x.left).sort((a,b)=>b.p-a.p), out=rows.filter(x=>x.s.w<6&&x.need>x.left), proj=elig.length+bubble.reduce((a,x)=>a+x.p,0);
  const post=!bubble.length&&BOWLS.some(b=>b.away&&b.home);
  let html='<div class="page-head"><div><div class="eyebrow">College football postseason</div><h1>Bowl season</h1><div class="sub">'+(post?'Every bowl and Playoff game: scores, what is still to play, how each conference is doing and how the hub’s picks are holding up. Tap a bowl’s name for its game-day screen.':'Every bowl and Playoff game, and the race to six wins. Six wins makes a team bowl eligible; the chances are the hub’s own, from every game left on each schedule. The matchups fill in here the weekend the bowls announce them.')+'</div></div></div>';
  /* Bowl Pick’em (2026-12-10): djgolding.com/pickem, a pool to share with friends */
  html+='<a class="card bw-pk" href="/pickem/"><span class="bw-pk-i" aria-hidden="true">🏈</span><span><b>Bowl Pick’em</b><span class="muted"> · pick every bowl and Playoff game with friends. Picks lock at kickoff; Playoff games count more.</span></span><span class="bw-pk-go">Play ›</span></a>';
  /* your team */
  if(fav){ const s=stats(fav.name); let card='';
    if(fav.level==='FCS'){ let line='FCS teams do not play in bowls: their postseason is the 24-team FCS playoff.'; try{ const D=fcsTodayField(); const x=D.F.find(y=>y.t.name===fav.name); line+=x?' If it started today, '+esc(tshort(fav.name))+' would be '+(x.seed?'the No. '+x.seed+' seed':'in the field, unseeded')+'.':' If it started today, '+esc(tshort(fav.name))+' would be out.'; }catch(e){}
      card='<div class="card bw-me"><div class="bd"><b>'+esc(fav.disp)+' · '+recStr(fav.name)+'</b><div>'+line+' <a href="#/playoff/fcs">FCS bracket ›</a></div></div></div>'; }
    else if(post){ const mine=BOWLS.filter(b=>norm(b.away)===fav.name||norm(b.home)===fav.name).sort((a,b)=>a.iso<b.iso?-1:1); const nx=mine.find(b=>b.st!=='FINAL'), last=mine.filter(b=>b.st==='FINAL').pop(); const cfp=mine.some(b=>/Playoff/.test(b.name));
      const vs=b=>{ const o=norm(b.away)===fav.name?b.home:b.away; return o?'vs '+esc(tshort(norm(o))):'opponent to be set'; }; const res=b=>{ const me=norm(b.home)===fav.name, a=me?b.hs:b.as, z=me?b.as:b.hs; return (a>z?'won ':'lost ')+a+'-'+z+' '+vs(b); };
      let st; if(nx){ const w=bowlWhen(nx.iso); st=(cfp?'<b class="pos">In the College Football Playoff</b>':'<b class="pos">Bowl bound</b>')+' at '+recStr(fav.name)+'. '+(last?'Last time out: '+res(last)+'. ':'')+'Next: <b>'+esc(bowlShort(nx.name))+'</b> '+vs(nx)+', '+esc(w.d)+(w.tm?' · '+esc(w.tm):'')+(nx.tv?' · '+esc(tvShort(nx.tv)):'')+'.'+((nx.away&&nx.home)?' <a href="#/gameday/post-'+enc(nx.id)+'">Game day ›</a>':''); }
      else if(last) st='Season over: '+esc(tshort(fav.name))+' '+res(last)+' in the '+esc(bowlShort(last.name))+'.'; else st='Not in a bowl or the Playoff this season ('+recStr(fav.name)+').';
      card='<div class="card bw-me" style="--tc:'+uiColor(fav)+'"><div class="bd">'+chip(fav.name)+' <span>'+st+'</span>'+(cfp?' <a href="#/playoff">Bracket ›</a>':'')+'</div></div>'; }
    else { let po=''; try{ if(cfpReady()){ const x=cfpSim().by[fav.name]; if(x) po=' The hub gives '+esc(tshort(fav.name))+' a '+pct(x.make)+' chance to make the Playoff.'; } }catch(e){}
      const st=s.w>=6?'<b class="pos">Bowl eligible</b> at '+recStr(fav.name)+'.':(6-s.w>s.upcoming.length?'<b class="neg">Out of the bowl race</b> at '+recStr(fav.name)+'.':'Needs <b>'+(6-s.w)+'</b> more win'+(6-s.w===1?'':'s')+' with '+s.upcoming.length+' to play: '+pct(s.bowl)+' to get there.');
      card='<div class="card bw-me" style="--tc:'+uiColor(fav)+'"><div class="bd">'+chip(fav.name)+' <span>'+st+po+'</span> <a href="#/playoff">Playoff picture ›</a></div></div>'; }
    html+=card; }
  const h0=html; html='';
  html+='<div class="grid g4" style="margin:14px 0">'+tile('Bowl eligible', String(elig.length), 'FBS teams with 6+ wins')+tile('Still alive', String(bubble.length), 'can still reach 6 wins')+tile('Projected eligible', String(Math.round(proj)), 'the hub’s count at season’s end')+tile('Places', String(BOWL_SLOTS+12), BOWL_SLOTS+' in '+(BOWL_SLOTS/2)+' bowls + 12 in the Playoff')+'</div>';
  if(proj<BOWL_SLOTS+12) html+='<div class="note" style="margin-bottom:12px">On the hub’s count there are not quite enough six-win teams for every place, so a few 5-7 teams would fill the last spots (picked by their academic progress scores).</div>';
  /* the race */
  html+='<div class="sec"><h2>The race to six wins</h2><span class="muted">teams that can still get there, most likely first</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th>Team</th><th class="num">Record</th><th class="num">Wins needed</th><th class="num">Games left</th><th class="num">Chance</th><th>Next</th></tr></thead><tbody>'
    +bubble.map(x=>{ const nx=x.s.upcoming[0]; return '<tr class="click'+(x.t.name===(SETTINGS.fav||'BYU')?' hl':'')+'" data-href="#/team/'+enc(x.t.name)+'"><td>'+chip(x.t.name,{norank:true})+'</td><td class="num">'+recStr(x.t.name)+'</td><td class="num"><b>'+x.need+'</b></td><td class="num">'+x.left+'</td><td class="num"><b>'+pct(x.p)+'</b></td><td class="muted small">'+(nx?(nx.g.home===x.t.name?'vs ':'at ')+esc(tshort(nx.g.home===x.t.name?nx.g.away:nx.g.home))+' · '+pct(nx.pw)+' to win':'—')+'</td></tr>'; }).join('')+'</tbody></table></div>';
  html+='<div class="sec"><h2>Bowl eligible</h2><span class="muted">'+elig.length+' teams with 6 or more wins</span></div><div class="bw-chips">'+elig.sort((a,b)=>b.s.w-a.s.w||b.t.rating-a.t.rating).map(x=>'<a href="#/team/'+enc(x.t.name)+'">'+chip(x.t.name,{nolink:true,norank:true})+'<span class="dim">'+recStr(x.t.name)+'</span></a>').join('')+'</div>';
  if(out.length) html+='<div class="mini" style="margin-top:8px">Out of the race: '+out.length+' teams can no longer reach six wins.</div>';
  const race=html; html=h0;
  if(post){ html+=bowlScoreHTML()+'<div class="sec"><h2>Bowl and Playoff schedule</h2><span class="muted">'+BOWLS.length+' games · <a href="#/tv/bowls">TV guide ›</a></span></div>'+schedBowlsHTML('all')
      +'<details class="card sch-done bw-race"><summary><b>How the field filled</b> <span class="muted">'+elig.length+' teams reached six wins · tap for the race</span></summary><div class="bd">'+race+'</div></details>'; view.innerHTML=html; return; }
  html+=race;
  /* the schedule */
  html+='<div class="sec"><h2>Bowl and Playoff schedule</h2><span class="muted">'+BOWLS.length+' games · times '+esc(tzInfo().name)+' · from ESPN</span></div>';
  if(!BOWLS.length) html+='<div class="note">The bowl schedule has not loaded yet.</div>';
  else { let day=''; html+='<div class="bw-list">'+BOWLS.slice().sort((a,b)=>a.iso<b.iso?-1:1).map(b=>{ const w=bowlWhen(b.iso); const head=w.key!==day?(day=w.key,'<div class="bw-day">'+esc(w.d)+'</div>'):''; return head+bowlRowHTML(b); }).join('')+'</div>'; }
  view.innerHTML=html; }
/* ---------- bowl scorecard (2026-12-17, Jamo: "Improve and enhance the hub"): how the hub's picks and the betting line's
   favorites are doing straight up, the biggest upset by the line, and each FBS conference's bowl record. Finished games
   between two FBS teams only (the FCS Celebration Bowl is left out). The hub's pick is bowlHubPick, the same one each
   bowl row shows; ratings come from the regular season only, so a bowl result never moves the pick after the fact. */
function bowlScore(){ const fin=BOWLS.filter(b=>b.st==='FINAL'&&b.as!=null&&b.hs!=null&&b.as!==b.hs&&T[b.away]&&T[b.home]&&T[b.away].level!=='FCS'&&T[b.home].level!=='FCS');
  const R={hub:[0,0], line:[0,0], conf:{}, up:null, n:fin.length};
  fin.forEach(b=>{ const win=b.as>b.hs?b.away:b.home, lose=win===b.away?b.home:b.away; const k=bowlHubPick(b); if(k) R.hub[k.fav.name===win?0:1]++;
    if(b.spread!=null&&b.spread!==0){ const lf=b.spread<0?b.home:b.away; R.line[lf===win?0:1]++; if(lf!==win){ const by=Math.abs(b.spread); if(!R.up||by>R.up.by) R.up={b, win, lose, by}; } }
    const cw=T[win].conf, cl=T[lose].conf; (R.conf[cw]=R.conf[cw]||{w:0,l:0,left:0}).w++; (R.conf[cl]=R.conf[cl]||{w:0,l:0,left:0}).l++; });
  BOWLS.filter(b=>b.st!=='FINAL').forEach(b=>[b.away,b.home].forEach(n=>{ const t=n&&T[n]; if(!t||t.level==='FCS') return; (R.conf[t.conf]=R.conf[t.conf]||{w:0,l:0,left:0}).left++; }));
  return R; }
function bowlScoreHTML(){ const R=bowlScore(); const rec=a=>a[0]+'-'+a[1];
  if(!R.n) return '<div class="note" style="margin:12px 0">The bowl scorecard (the hub’s picks, upsets and each conference’s bowl record) starts with the first finished FBS bowl.</div>';
  const pc=a=>a[0]+a[1]?Math.round(a[0]/(a[0]+a[1])*100)+'%':'—';
  let html='<div class="sec"><h2>Bowl scorecard</h2><span class="muted">'+plur(R.n,'FBS bowl')+' finished</span></div><div class="grid g3" style="margin:0 0 14px">'
    +tile('Hub picks', rec(R.hub), pc(R.hub)+' straight up')
    +tile('Line favorites', rec(R.line), pc(R.line)+' straight up')
    +(R.up?tile('Biggest upset', tshort(R.up.win)+' +'+(Number.isInteger(R.up.by)?R.up.by:R.up.by.toFixed(1)), 'beat '+tshort(R.up.lose)+' in the '+bowlShort(R.up.b.name)):tile('Biggest upset','None yet','no underdog by the line has won'))+'</div>';
  const cs=Object.entries(R.conf).filter(x=>x[1].w+x[1].l).sort((a,b)=>(b[1].w/(b[1].w+b[1].l))-(a[1].w/(a[1].w+a[1].l))||b[1].w-a[1].w||a[0].localeCompare(b[0]));
  html+='<div class="tblwrap"><table class="tbl bw-conf"><thead><tr><th>Conference</th><th class="num">Bowl record</th><th class="num">Win %</th><th class="num">Games left</th></tr></thead><tbody>'
    +cs.map(x=>'<tr><td>'+esc(CONF_LONG[x[0]]||x[0])+'</td><td class="num"><b>'+x[1].w+'-'+x[1].l+'</b></td><td class="num">'+Math.round(x[1].w/(x[1].w+x[1].l)*100)+'%</td><td class="num">'+(x[1].left||'—')+'</td></tr>').join('')+'</tbody></table></div>';
  return html; }
/* ---------- bowl season on the scoreboard (2026-12-17): the CFB front page sat on Army-Navy (Week 15) all bowl season.
   While the bowl window is open (schedPostOn) the front page and #/week show the bowls and the Playoff like any other
   week; #/week/bowls[/filter] always does; #/week/<n> still opens that week. Games are Game Day's live copies (POSTG,
   updated by the postseason scoreboard poll), shown with the regular game rows; a row's link goes to the game-day screen. */
function bowlRowG(g){ return Object.assign({}, g, {neutral: g.neutral ? 'Neutral site' : ''}); }   /* the venue is in the label above the row */
function bowlFavCardHTML(){ const t=(SETTINGS.fav&&T[SETTINGS.fav])||T['BYU']; if(!t) return ''; const g=gd2PostFor(t.name); if(!g) return '';
  const home=g.home===t.name, o=team(home?g.away:g.home), s=stats(t.name); const p=g.tbd?null:proj(g), pw=p?(home?p.pHome:p.pAway):null;
  const when=g.played?'Final '+(home?g.hs:g.as)+'-'+(home?g.as:g.hs):g.live?(g.clk||'In progress')+' · '+(home?g.hs:g.as)+'-'+(home?g.as:g.hs):esc(fmtDate(g.date,true))+' · '+esc(kick(g))+' '+tzInfo().lbl+(g.tv?' · '+esc(tvShort(g.tv)):'');
  return '<div class="favcard" style="border-left:6px solid '+uiColor(t)+'"><div class="favhd">'+(logoOf(t)?'<img class="sw sw-logo fav-logo" src="'+logoOf(t).icon+'" alt="">':'')+'<a href="#/team/'+enc(t.name)+'"><b>'+esc(t.disp)+'</b></a> <span class="dim">'+s.w+'-'+s.l+' · '+esc(bowlShort(g.postName))+'</span><a class="mini" href="#/settings" style="margin-left:auto">change</a></div>'
    +'<div class="favline"><a href="#/gameday/'+enc(g.id)+'"><b>'+(g.tbd?'Opponent to be set':(home&&!g.neutral?'vs ':g.neutral?'vs ':'at ')+(o.ap?'#'+o.ap+' ':'')+esc(o.disp))+'</b></a> <span class="dim">'+(g.live?'<span class="livedot"></span>':'')+when+'</span></div>'
    +'<div class="mini">'+(g.spread!=null&&!g.played?esc(spreadStr(g,{short:true}))+(g.total!=null?' · o/u '+g.total:'')+' · ':'')+(pw!=null&&!g.played?pct(pw)+' to win (hub) · ':'')+esc(g.postSite||'')+' · <a href="#/gameday/'+enc(g.id)+'">Game day ›</a></div></div>'; }
function renderBowlBoard(filter){ setNav('week'); filter=['cfp','bowls','ranked','mine'].indexOf(filter)>=0?filter:'all';
  const all=tvPostGames().slice().sort((a,b)=>(kickMs(a)||0)-(kickMs(b)||0)); if(!all.length){ renderWeek(CUR_WEEK); return; }
  const isC=g=>/Playoff/.test(g.postName||''); const fl={all:()=>true, cfp:isC, bowls:g=>!isC(g), ranked:g=>!!(team(g.away).ap||team(g.home).ap), mine:g=>tvMine(g)};
  const shown=all.filter(fl[filter]); const played=all.filter(g=>g.played).length, liveN=all.filter(g=>g.live).length;
  let html='<div class="page-head"><div><div class="eyebrow">Gameday</div><h1>Bowls &amp; Playoff</h1><div class="sub">'+esc(fmtDate(all[0].date,false))+' to '+esc(fmtDate(all[all.length-1].date,false))+' · '+all.length+' games'+(played?' · '+played+' final':'')+(liveN?' · <b>'+liveN+' in progress</b>':'')+'</div></div>'+weekPills(TV_POST_W,'#/week/')+'</div>';
  html+='<div class="toolbar"><div class="seg">'+[['all','All games'],['cfp','Playoff'],['bowls','Bowls'],['ranked','Ranked teams'],['mine','My teams']].filter(x=>x[0]==='all'||all.some(fl[x[0]])).map(x=>'<a href="#/week/bowls/'+x[0]+'" class="'+(filter===x[0]?'on':'')+'">'+x[1]+'</a>').join('')+'</div><button class="btn sm" id="dense-btn" type="button" title="Switch between compact one-line rows and full rows">'+(isDense()?'Full rows':'Compact')+'</button></div><div class="bb-links"><a href="#/playoff">Playoff bracket ›</a><a href="#/tv/bowls">TV guide ›</a><a href="#/bowls">Bowl scorecard ›</a><a href="/pickem/">Pick’em ›</a></div>';
  if(filter==='all') html+=bowlFavCardHTML();
  const days=[...new Set(shown.map(g=>g.date))].sort(); const past=days.filter(d=>d<todayStr&&shown.every(g=>g.date!==d||g.played)), cur=days.filter(d=>past.indexOf(d)<0);
  const dayHTML=d=>{ const dg=shown.filter(g=>g.date===d).sort((a,b)=>gmState(a)-gmState(b)||(kickMs(a)||0)-(kickMs(b)||0)); const mixed=new Set(dg.map(gmState)).size>1;
    return '<div class="daygrp'+(d===todayStr?' today':'')+'"'+(d===todayStr?' id="today"':'')+'><h3>'+esc(fmtDateLong(d))+(d===todayStr?' <span class="pill gold" style="margin-left:4px">Today</span>':'')+' <span class="cnt">'+plur(dg.length,'game')+'</span></h3><div class="gmlist">'
      +dg.map((g,i)=>{ const st=gmState(g); return ((mixed&&(i===0||gmState(dg[i-1])!==st))?'<div class="gmsub'+(st===0?' live':'')+'">'+(st===0?'<span class="livedot"></span>':'')+['Live now','Still to come','Final'][st]+' <span>'+dg.filter(x=>gmState(x)===st).length+'</span></div>':'')
        +'<div class="bb-nm'+(isC(g)?' cfp':'')+'">'+esc(bowlShort(g.postName))+(g.postSite?'<span> · '+esc(g.postSite)+'</span>':'')+'</div>'+gameRowAny(bowlRowG(g)); }).join('')+'</div></div>'; };
  if(past.length){ const n=shown.filter(g=>past.indexOf(g.date)>=0).length; html+='<details class="card sch-done"'+(cur.length?'':' open')+'><summary><b>Earlier results</b> <span class="muted">'+plur(n,'game')+' · tap for the scores</span></summary><div class="bd">'+past.map(dayHTML).join('')+'</div></details>'; }
  html+=cur.map(dayHTML).join('');
  if(!shown.length) html+='<div class="note">No games match that filter.</div>';
  view.innerHTML=html; }
/* ---------- FCS bracket if the playoff started today (2026-11-17, Jamo: "Include a playoff bracket for FCS again of what
   it would look like right now if it started today") ----------
   The field from where things stand now, not a season-end projection:
   - an automatic bid for each of the ten leagues' current leader (best conference winning percentage, then the FCS
     Coaches poll, then the power rating);
   - the other fourteen spots go down the FCS Coaches poll (then the power rating for teams it doesn't rank), winning
     records only; the Ivy, SWAC and MEAC sit out;
   - the top eight in that order are seeded and get a first-round bye. The sixteen others are paired best against
     worst (the real committee pairs them by geography, which this page can't know), and the closest pairing feeds the
     No. 1 seed. The better-ranked team hosts every game before the title game.
   Drawn with the same bracket parts as the College Football Playoff page (cfpxGame, the cfpx grid, cfpLines). */
function fcsTodayField(){ const P=Object.keys(POLLS.FCSC.ranks).length>=10?POLLS.FCSC:POLLS.FCSM; const pr=t=>+P.ranks[t.name]||99;
  const ord=(a,b)=>pr(a)-pr(b)||b.rating-a.rating; const elig=FCSD1.filter(t=>FCS_OUT.indexOf(t.conf)<0);
  const cpct=t=>{ const s=stats(t.name); const n=s.cw+s.cl; return n?s.cw/n:-1; }; const pick=new Map(), why={};
  FCS_AUTO.forEach(c=>{ const L=elig.filter(t=>t.conf===c).sort((a,b)=>cpct(b)-cpct(a)||ord(a,b)); if(L[0]){ const s=stats(L[0].name); pick.set(L[0].name,L[0]); why[L[0].name]=(s.cw+s.cl?'leads the '+c+' at '+s.cw+'-'+s.cl:'top '+c+' team')+' (automatic bid)'; } });
  elig.filter(t=>!pick.has(t.name)&&stats(t.name).w>stats(t.name).l).sort(ord).forEach(t=>{ if(pick.size<24){ pick.set(t.name,t); why[t.name]='at-large'; } });
  const F=[...pick.values()].sort(ord).map((t,i)=>({t, seed:i<8?i+1:'', rk:P.ranks[t.name]||null, why:why[t.name]}));
  const out=elig.filter(t=>!pick.has(t.name)&&stats(t.name).w>stats(t.name).l).sort(ord).slice(0,4);
  return {F, out, week:P.week, poll:P===POLLS.FCSC?'FCS Coaches poll':'FCS media poll'}; }
function fcsBracketHTML(F){ const u='cfpx'+(++CFPX_N)+'-', S=F.slice(0,8), U=F.slice(8); if(S.length<8||U.length<16) return '';
  const order=[1,8,4,5,2,7,3,6], at=(x,y)=>'at '+esc(tshort(x.t.name));   /* bracket order top to bottom: 1/8 meet, 4/5 meet... */
  const r1=[], r2=[]; order.forEach((s,i)=>{ const k=8-s, a=U[k], b=U[15-k]; r1.push(cfpxGame(a,b,1,at(a,b),u+'r'+i,u+'b'+i+':b',1,2+i,1)); });
  order.forEach((s,i)=>{ r2.push(cfpxGame(S[s-1],r1[i].w,1,at(S[s-1]),u+'b'+i,u+'q'+(i>>1)+':'+(i%2?'b':'a'),2,2+i,1)); });
  const hi=(x,y)=>(x.seed||99)<=(y.seed||99)?[x,y]:[y,x];
  const qf=[0,1,2,3].map(i=>{ const [x,y]=hi(r2[2*i].w,r2[2*i+1].w); return cfpxGame(x,y,1,at(x),u+'q'+i,u+'s'+(i>>1)+':'+(i%2?'b':'a'),3,2+2*i,2); });
  const sf=[0,1].map(i=>{ const [x,y]=hi(qf[2*i].w,qf[2*i+1].w); return cfpxGame(x,y,1,at(x),u+'s'+i,u+'f:'+(i?'b':'a'),4,2+4*i,4); });
  const fin=cfpxGame(sf[0].w,sf[1].w,0,'Neutral site',u+'f',u+'c:c',5,2,8,'fin');
  const all=[...r1,...r2,...qf,...sf,fin], ch=fin.w, lg=logoOf(ch.t), path=all.filter(g=>g.w===ch), p=path.reduce((a,g)=>a*g.p,1);
  const champ='<div class="cfpx-champ" id="'+u+'c" style="grid-column:6;grid-row:2 / span 8;--tc:'+uiColor(ch.t)+'"><div class="tr" aria-hidden="true">\u{1F3C6}</div>'+(lg?'<img src="'+lg.icon+'" alt="">':'')+'<b>'+esc(tshort(ch.t.name))+'</b><span class="k">Projected champion</span><small>'+(ch.seed?'No. '+ch.seed+' seed':'unseeded')+' · favored in all '+path.length+' games · '+Math.round(p*100)+'% to win them all</small></div>';
  const hd=(c,h,sub)=>'<div class="cfpx-h" style="grid-column:'+c+'">'+h+'<span>'+sub+'</span></div>';
  return '<div class="cfpx-hint">Swipe sideways to see the whole bracket ›</div><div class="cfpx-wrap"><div class="cfpx" style="grid-template-columns:repeat(5,minmax(200px,1fr)) minmax(178px,.95fr);grid-template-rows:auto repeat(8,auto);min-width:1360px"><svg class="cfpx-lines" aria-hidden="true"></svg>'
    +hd(1,'First round','unseeded teams · better rank hosts')+hd(2,'Second round','seeds 1-8 host')+hd(3,'Quarterfinals','higher seed hosts')+hd(4,'Semifinals','higher seed hosts')+hd(5,'Championship','neutral site')+hd(6,'Champion','if the favorites keep winning')
    +all.map(g=>g.html).join('')+champ+'</div></div>'; }
function fcsTodayHTML(){ const D=fcsTodayField(); if(D.F.length<24) return '';
  const rows=D.F.map(x=>'<tr class="click'+(x.t.featured?' hl':'')+'" data-href="#/team/'+enc(x.t.name)+'"><td class="rk num">'+(x.seed||'')+'</td><td>'+chip(x.t.name,{norank:true})+'</td><td class="num">'+recStr(x.t.name)+'</td><td class="num">'+(x.rk?'No. '+x.rk:'NR')+'</td><td class="muted">'+esc(x.why)+(x.seed?' · first-round bye':'')+'</td></tr>').join('');
  return '<div class="sec"><h2>If the playoff started today</h2><span class="muted">from the '+esc(D.poll)+(D.week?' ('+esc(D.week)+')':'')+' and the current conference standings</span></div>'
    +fcsBracketHTML(D.F)
    +'<div class="mini" style="margin-top:8px">Each game shows the hub’s chance for each team; the favorite moves on, and the better-ranked team hosts until the title game. The real committee pairs the unseeded teams by geography, so the first-round matchups here (best against worst) are a stand-in.</div>'
    +'<div class="grid g2" style="margin-top:14px"><div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">Seed</th><th>Team</th><th class="num">Record</th><th class="num">Poll</th><th>How it gets in</th></tr></thead><tbody>'+rows+'</tbody></table></div>'
    +'<div class="card"><div class="hd"><h3>First four out</h3><span class="mini">next in line</span></div><div class="bd">'+(D.out.length?D.out.map(t=>'<div class="cfp-out">'+chip(t.name,{norank:true})+' <span class="dim">'+(POLLS.FCSC.ranks[t.name]?'No. '+POLLS.FCSC.ranks[t.name]+' · ':'')+recStr(t.name)+'</span></div>').join(''):'<div class="mini">Nobody else with a winning record.</div>')
    +'<div class="mini" style="margin-top:10px">Ten leagues send their champion; until the conference races finish, the current leader stands in. The Ivy League, SWAC and MEAC sit out.</div></div></div></div>'
    +'<div class="sec" style="margin-top:34px"><h2>Projected at season’s end</h2><span class="muted">from the power ratings</span></div>'; }
function renderPlayoffFCS(){ setNav('playoff'); const {field,next}=playoffField(); const fav=SETTINGS.fav&&T[SETTINGS.fav]; const me=field.find(x=>x.t.featured)||field.find(x=>fav&&x.t.name===fav.name);
  let html='<div class="page-head"><div><div class="eyebrow">FCS playoff</div><h1>24-team bracket</h1><div class="sub">Ten conference champions take an automatic bid, the other fourteen spots go to the best teams left, and the top eight seeds sit out the first round. Champions and at-large picks are projected from this page\'s power ratings, not from any committee.</div></div></div>'; html+=playoffSeg('fcs')+fcsTodayHTML();
  const seeds=field.slice(0,8), rest=field.slice(8);
  html+='<div class="grid g4" style="margin-bottom:14px">'+tile('Field', '24', '10 automatic, 14 at-large')+tile('Top seed', seeds[0]?seeds[0].t.disp:'—', seeds[0]?'rating '+num1(seeds[0].t.rating):'')+tile('Leagues represented', String(new Set(field.map(x=>x.t.conf)).size), 'of '+new Set(FCSD1.map(t=>t.conf)).size)+tile(me?'Weber State':'First team out', me?'Seed '+me.seed:(next[0]?next[0].disp:'—'), me?(me.how==='auto'?'projected Big Sky champion':'at-large'):'next in line')+'</div>';
  html+='<div class="sec"><h2>Seeds 1-8</h2><span class="muted">first-round bye, then host the winners</span></div><div class="grid g4">'+seeds.map(x=>'<a class="card wcard'+(x.t.featured?' hl':'')+'" href="#/team/'+enc(x.t.name)+'"><div class="wm">'+x.seed+'. '+(logoOf(x.t)?'<img class="sw sw-logo" src="'+logoOf(x.t).icon+'" alt="">':'')+' '+esc(tshort(x.t.name))+'</div><div class="wt">'+esc(x.t.conf)+' · '+recStr(x.t.name)+' · rating '+num1(x.t.rating)+'</div><div class="wh">'+(x.how==='auto'?'projected '+esc(x.conf)+' champion':'at-large')+'</div></a>').join('')+'</div>';
  html+='<div class="sec"><h2>First round</h2><span class="muted">seeds 9 to 24, winners advance to a seed</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th>Conf</th><th>Record</th><th class="r">Rating</th><th>Bid</th><th>Plays</th><th>Then meets</th></tr></thead><tbody>'+rest.map((x,i)=>{ const opp=rest[rest.length-1-i]; const meets=seeds[Math.floor(i/2)]; if(i>=rest.length/2) return ''; return '<tr class="click'+(x.t.featured||opp.t.featured?' hl':'')+'" data-href="#/team/'+enc(x.t.name)+'"><td class="rk num">'+x.seed+'</td><td>'+chip(x.t.name,{norank:true})+'</td><td class="muted">'+esc(x.t.conf)+'</td><td>'+recStr(x.t.name)+'</td><td class="r">'+num1(x.t.rating)+'</td><td class="small">'+(x.how==='auto'?'auto':'at-large')+'</td><td>'+chip(opp.t.name,{short:true,norank:true})+' <span class="dim">('+opp.seed+')</span></td><td class="muted small">'+(meets?esc(tshort(meets.t.name))+' ('+meets.seed+')':'—')+'</td></tr>'; }).join('')+'</tbody></table></div>';
  html+='<div class="sec"><h2>First teams out</h2><span class="muted">next by rating</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th>Team</th><th>Conf</th><th>Record</th><th class="r">Rating</th><th class="r">FCS rank</th><th>Next game</th></tr></thead><tbody>'+next.map(t=>{ const s=stats(t.name); const nx=s.upcoming[0]; return '<tr class="click'+(t.featured?' hl':'')+'" data-href="#/team/'+enc(t.name)+'"><td>'+chip(t.name,{norank:true})+'</td><td class="muted">'+esc(t.conf)+'</td><td>'+s.w+'-'+s.l+'</td><td class="r">'+num1(t.rating)+'</td><td class="r muted">'+t.frank+'</td><td class="muted small">'+(nx?(nx.g.home===t.name?'vs ':'at ')+esc(tshort(nx.g.home===t.name?nx.g.away:nx.g.home)):'—')+'</td></tr>'; }).join('')+'</tbody></table></div>';
  html+='<div class="mini" style="margin-top:10px">The Ivy League, SWAC and MEAC do not take part in the playoff, so their teams are left out here. Seeds come straight from the power ratings, which is a projection of strength rather than a guess at what a selection committee would do.</div>';
  view.innerHTML=html; cfpLines(); }
/* ---------- recaps & previews ---------- */
const HEADLINES={}, LEADERS={};
loadText('d-headlines').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length<6||p[3]!=='HEADLINE') return; HEADLINES[p[0]+'|'+norm(p[1])+'|'+norm(p[2])]=p[5]; });
loadText('d-wk1lead').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length<8) return; const k=p[0]+'|'+norm(p[1])+'|'+norm(p[2]); const arr=(LEADERS[k]=LEADERS[k]||[]); const tm=norm(p[3]); if(arr.some(x=>x.team===tm&&x.cat===p[4]&&x.n===p[5])) return; arr.push({team:tm,cat:p[4],n:p[5],pos:p[6],v:p[7]}); });
const PREVIEWS = loadJSON('d-previews') || {};
/* the BYU recruiting class (fetch_recruiting.pl, On3 industry comparison) for #/recruiting and the team page */
const RCLASS = loadJSON('d-recruiting');
/* injuries (patch89): hand-checked BYU + opponent (d-injfeat) and every team's unofficial list from Covers (d-injcfb) */
const INJF = loadJSON('d-injfeat') || {teams:{}};
const INJC = {}; (loadText('d-injcfb')||'').split('\n').forEach(l=>{ const p=l.split('|'); if(p.length<4||!p[0]) return; (INJC[p[0]]=INJC[p[0]]||[]).push({n:p[1],pos:p[2],st:p[3],det:p[4]||'',d:p[5]||''}); });
/* the newest "listed" date in Covers' feed; 10+ days before the page's data date = the feed has gone stale (2026-11-23) */
const INJC_LAST = (()=>{ const M={Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11}; let best=0; Object.values(INJC).forEach(L=>L.forEach(x=>{ const m=/^([A-Z][a-z]{2})\s+(\d{1,2})$/.exec(x.d||''); if(!m||M[m[1]]==null) return; const t=Date.UTC(+AS_OF_DATE.slice(0,4)-(M[m[1]]>+AS_OF_DATE.slice(5,7)-1?1:0), M[m[1]], +m[2]); if(t>best) best=t; })); return best; })();
const INJC_STALE = !!INJC_LAST && (Date.parse(AS_OF_DATE+'T12:00:00Z')-INJC_LAST)/864e5 > 10;
const INJC_LASTS = INJC_LAST ? new Date(INJC_LAST).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'}) : '';
/* hand-written articles: their angle and pick also feed the preview card and the scoreboard card */
const ARTICLES = loadJSON('d-articles') || {};
Object.keys(ARTICLES).forEach(k=>{ const a=ARTICLES[k].preview||{}; if(a.angle||a.pick) PREVIEWS[k]=Object.assign({}, PREVIEWS[k]||{}, a.angle?{angle:a.angle}:{}, a.pick?{pick:a.pick}:{}); });
const gkey = g => g.date+'|'+g.away+'|'+g.home;
const headlineFor = g => HEADLINES[gkey(g)] || '';
const CATL = {passingYards:'Pass',rushingYards:'Rush',receivingYards:'Rec'};
function leadersFor(g, name){ return (LEADERS[gkey(g)]||[]).filter(x=>x.team===name); }
function statLine(v){ return String(v).replace(/ YDS/g,' yds').replace(/ CAR/g,' car').replace(/ REC/g,' rec'); }
function ydsIn(v){ const m=String(v).match(/([\d,]+) YDS/); return m? parseInt(m[1].replace(/,/g,'')) : 0; }
function unesc(s){ return String(s).replace(/<[^>]+>/g,'').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/&quot;/g,'"'); }
function leadersHTML(g, name){ const L=leadersFor(g,name); if(!L.length) return ''; return '<div class="ldr">'+L.map(x=>'<div><span class="k">'+esc(CATL[x.cat]||x.cat)+'</span><b>'+esc(x.n)+'</b> <span class="dim">'+esc(x.pos)+'</span> '+esc(statLine(x.v))+'</div>').join('')+'</div>'; }
function resultStr(g, name){ const home=g.home===name; const pf=home?g.hs:g.as, pa=home?g.as:g.hs; const opp=team(home?g.away:g.home); return (pf>pa?'<span class="pos">W</span>':'<span class="neg">L</span>')+' '+pf+'-'+pa+' '+(g.neutral||home?'vs':'at')+' '+(opp.ap?'#'+opp.ap+' ':'')+esc(tshort(opp.name)); }
function implied(g){ if(g.total==null||g.spread==null) return null; return {home:Math.max(0,(g.total-g.spread)/2), away:Math.max(0,(g.total+g.spread)/2)}; }
function paceTotal(g){ const vals=[]; [g.away,g.home].forEach(n=>{ const t=team(n); if(t.other) return; const gs=(teamGames[n]||[]).filter(x=>x.played&&x.fbs); if(!gs.length) return; vals.push(gs.reduce((sum,x)=>sum+x.as+x.hs,0)/gs.length); }); return vals.length===2? (vals[0]+vals[1])/2 : null; }
function projScore(g){ const p=proj(g); const pace=paceTotal(g); const tot = g.total!=null? g.total : (pace!=null? Math.min(75,Math.max(35,pace)) : 52); let h=Math.round((tot+p.diff)/2), a=Math.round((tot-p.diff)/2); if(h===a){ if(p.diff>0) h++; else a++; } if(a<0) a=0; if(h<0) h=0; return {h,a,tot,pace}; }
const FCS_WINS = G.filter(g=>g.played&&g.level==='FBS'&&!g.fbs&&((team(g.home).level==='FCS'&&g.hs>g.as)||(team(g.away).level==='FCS'&&g.as>g.hs)));
function qbLine(t, g){ const qb=starterAt(t.name,['QB']); const lg=lastGameBefore(t.name,g.date); const pl = lg&&lg.played ? leadersFor(lg,t.name).find(x=>x.cat==='passingYards') : null; if(pl) return {n:pl.n, line:statLine(pl.v)+' last week'}; if(qb) return {n:qb.n, line:qb.s25?'2025: '+fmtStat(qb.s25):(qb.tr&&qb.prev?'transfer from '+qb.prev:'')}; return null; }
/* One plain sentence about why a game is worth watching: the best real angle if there is one, otherwise the shape of the matchup. */
function storyline(g){ const a=team(g.away), h=team(g.home); const hand=PREVIEWS[g.id]&&PREVIEWS[g.id].angle; if(hand) return hand.split(/(?<=\.)\s/)[0];
  if(g.tbd){ const n=g.tbd==='away'?h:a; const pl=(g.tbdPool||[]).map(x=>tshort(x)); return n.disp+(g.tbd==='away'?' hosts':' visits')+' an opponent still to be named'+(pl.length&&pl.length<=4?' (one of '+(pl.length>1?pl.slice(0,-1).join(', ')+' or ':'')+pl[pl.length-1]+')':'')+'.'; }
  const items=watchItems(g); const txt=x=>unesc(x.text).replace(/\s+/g,' ').trim(); const pick=t=>items.find(x=>x.tag===t);
  const sto=pick('Story'); if(sto) return txt(sto).split(/(?<=\.)\s/)[0];
  const rv=pick('Rivalry'); if(rv) return txt(rv);
  if(a.ap&&h.ap){ const lo=Math.min(a.ap,h.ap), hi=Math.max(a.ap,h.ap); return 'Top-25 matchup: No. '+lo+' '+(a.ap<h.ap?a.disp:h.disp)+' against No. '+hi+' '+(a.ap<h.ap?h.disp:a.disp)+'.'; }
  const rev=pick('Revenge'); if(rev) return txt(rev);
  const co=pick('Coach'); if(co) return txt(co);
  const rem=pick('Rematch'); if(rem) return txt(rem);
  const rk=a.ap||h.ap; if(rk&&!(a.ap&&h.ap)&&g.spread!=null&&Math.abs(g.spread)<=7){ const r=a.ap?a:h, o=a.ap?h:a; const fav=g.spread<0?h:(g.spread>0?a:null); const at=g.neutral?' against ':(r===h?' at home against ':' at '); if(!fav) return 'Upset watch: No. '+rk+' '+r.disp+at+o.disp+' is a pick\'em.'; if(fav===r) return 'Upset watch: No. '+rk+' '+r.disp+' is favored by only '+Math.abs(g.spread)+at+o.disp+'.'; return 'Upset alert: unranked '+o.disp+' is favored by '+Math.abs(g.spread)+' over No. '+rk+' '+r.disp+'.'; }
  const stk=pick('Streak'); if(stk) return txt(stk);
  const rest=pick('Rest'); if(rest) return txt(rest);
  const wn=WEEKNOTES[g.week]; if(wn&&!g.played&&!g.live){ if(wn.closest===g.id) return 'The closest line on the board this week ('+spreadStr(g,{short:true})+').'; if(wn.hi===g.id) return 'The highest total on the board this week ('+g.total+'): the market expects points.'; if(wn.lo===g.id) return 'The lowest total on the board this week ('+g.total+'): expect a slog.'; }
  const p=proj(g); const fav=p.diff>0?h:a; const mar=Math.abs(p.diff); const pw=playersToWatch(fav.name)[0];
  if(p.edge!=null&&Math.abs(p.edge)>=4) return 'The model and the market disagree by '+num1(Math.abs(p.edge))+' points here, leaning '+tshort(p.edge>0?g.home:g.away)+'.';
  if(a.level!==h.level){ const fbsT=a.level==='FBS'?a:h, other=a.level==='FBS'?h:a; const gap=Math.abs(a.rating-h.rating); return 'FCS '+other.disp+' visits '+fbsT.disp+', which the ratings make '+num1(gap)+' points better'+(gap<14?' — close enough to be worth a look':'')+(pw?'; '+pw.pos+' '+pw.n+' is the name to watch':'')+'.'; }
  if(g.spread!=null&&Math.abs(g.spread)<=3.5) return 'Close to a coin flip: '+spreadStr(g,{short:true})+', and the model has '+modelStr(g,{short:true})+'.';
  if(mar>=24) return fav.disp+' is a heavy favorite ('+modelStr(g,{short:true})+')'+(pw?'; '+pw.pos+' '+pw.n+' is the one to watch':'')+'.';
  return fav.disp+' by '+num1(mar)+' on the model'+(pw?', with '+pw.pos+' '+pw.n+' the name to watch':'')+'.'; }
function pcard(g){ const a=team(g.away), h=team(g.home); const p=proj(g); const ps=projScore(g); const hand=PREVIEWS[g.id]; const k=previewKeys(g); const blurb = hand&&hand.angle ? hand.angle : storyline(g); const e=p.edge; return '<a class="card pcard" href="#/game/'+g.id+'" style="border-top-color:'+uiColor(h)+'"><div class="bd"><div class="wm wm2"><span class="wtm">'+tlogo(a)+(a.ap?'<span class="dim">#'+a.ap+' </span>':'')+esc(tshort(a.name))+'</span><span class="wtm"><span class="wat">'+(g.neutral?'vs':'at')+'</span>'+tlogo(h)+(h.ap?'<span class="dim">#'+h.ap+' </span>':'')+esc(tshort(h.name))+'</span></div><div class="wt">'+esc(fmtDate(g.date,true).slice(0,3))+' '+esc(kick(g))+(g.tv?' &middot; '+esc(tvShort(g.tv)):'')+(g.spread!=null?' &middot; '+esc(spreadStr(g,{short:true}))+(g.total!=null?' &middot; o/u '+g.total:''):' &middot; no line')+'</div><div class="pc-row"><span><span class="eyebrow">Model</span> '+(g.tbd?'waits for the matchup':esc(tshort(a.name))+' '+ps.a+', '+esc(tshort(h.name))+' '+ps.h)+'</span>'+(e!=null?(Math.abs(e)>=3?'<span class="pill gold">':Math.abs(e)>=1.5?'<span class="pill acc">':'<span class="pill line">')+(Math.abs(e)<1.5?'Priced right':'Lean '+esc(tshort(e>0?g.home:g.away))+' '+sgn(Math.abs(e)))+'</span>':'')+'</div><div class="wh">'+esc(blurb)+'</div>'+(function(){ const l=gameProspects(g).slice(0,3); return l.length?'<div class="wd">'+l.map(d=>roundPill(d,{title:false})+' '+esc(d.n)+' <span class="dim">'+esc(d.pos+' · '+tshort(d.team))+'</span>').join('<span class="dim"> · </span>')+'</div>':''; })()+'</div></a>'; }
function renderPreviews(w){ setNav('previews'); w = WEEKS.includes(w)? w : CUR_WEEK; const gs=G.filter(g=>g.week===w&&(!g.fcsOnly||tvMine(g))).map(g=>({g,s:interest(g)+(g.spread!=null?0.5:0)})).sort((x,y)=>y.s-x.s).map(x=>x.g); const upcoming=gs.filter(g=>!g.played); const done=gs.filter(g=>g.played); const lines=upcoming.filter(g=>g.spread!=null).length; let html='<div class="page-head"><div><div class="eyebrow">Previews</div><h1>Week '+w+' '+(upcoming.length?'previews':'recaps')+'</h1><div class="mini" style="margin-top:4px"><a href="#/digest">Read the Week '+digestWeek()+' digest &rsaquo;</a></div><div class="sub">'+(upcoming.length? upcoming.length+' games still to play, '+lines+' with a posted line. Ranked by how interesting they look: stakes, closeness, storylines and ratings. Each card opens the full preview with last week\'s film, keys to the game and the model\'s call.' : 'Every game is final. Headlines and stat leaders from each one.')+'</div></div>'+weekPills(w,'#/previews/')+'</div>';
  if(upcoming.length){ const top=upcoming.slice(0,8); html+='<div class="sec"><h2>Marquee</h2><span class="muted">the eight to plan the weekend around</span></div><div class="grid g2">'+top.map(g=>pcard(g)).join('')+'</div>'; const rest=upcoming.slice(8); if(rest.length){ html+='<div class="sec"><h2>The rest of the board</h2><span class="muted">'+rest.length+' more, most interesting first</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th>Matchup</th><th>Kick</th><th>Line</th><th class="r">Model</th><th class="r">Edge</th><th>Projected</th><th>One thing</th></tr></thead><tbody>'+rest.map(g=>{ const ps=projScore(g); const k=previewKeys(g); const one=storyline(g); return '<tr class="click" data-href="#/game/'+g.id+'"><td>'+chip(g.away,{short:true})+' <span class="dim">'+(g.neutral?'vs':'at')+'</span> '+chip(g.home,{short:true})+'</td><td class="small nw">'+esc(fmtDate(g.date,true).slice(0,3))+' '+esc(kick(g))+(g.tv?' <span class="dim">'+esc(tvShort(g.tv))+'</span>':'')+'</td><td class="nw">'+esc(spreadStr(g,{short:true}))+(g.total!=null?' <span class="dim">o/u '+g.total+'</span>':'')+'</td><td class="r nw">'+esc(modelStr(g,{short:true}))+'</td><td class="r">'+edgeCell(g)+'</td><td class="small nw">'+(g.tbd?'—':esc(tshort(g.away))+' '+ps.a+', '+esc(tshort(g.home))+' '+ps.h)+'</td><td class="small one">'+esc(one)+'</td></tr>'; }).join('')+'</tbody></table></div>'; } }
  if(done.length){ html+='<div class="sec"><h2>'+(upcoming.length?'Already played this week':'Results')+'</h2><span class="muted">'+done.length+' final'+(done.length>1?'s':'')+'</span></div><div class="grid g2">'+done.map(g=>{ const hl=headlineFor(g); const c=covered(g,'home'); return '<a class="card pcard" href="#/game/'+g.id+'" style="border-top-color:'+esc(team(g.home).color)+'"><div class="bd"><div class="wm"><span class="'+(g.as>g.hs?'rw':'rl')+'">'+esc(tshort(g.away))+' '+g.as+'</span> <span class="dim">'+(g.neutral?'vs':'at')+'</span> <span class="'+(g.hs>g.as?'rw':'rl')+'">'+esc(tshort(g.home))+' '+g.hs+'</span></div><div class="wt">'+(g.as!==g.hs?'<b>'+esc(tshort(g.as>g.hs?g.away:g.home))+' wins by '+Math.abs(g.as-g.hs)+'</b> &middot; ':'')+(g.spread!=null?esc(spreadStr(g,{short:true}))+' &middot; '+(c==='P'?'push':(c==='W'?esc(tshort(g.home)):esc(tshort(g.away)))+' covered'):'no line')+'</div><div class="wh">'+esc(hl||unesc(hook(g)))+'</div></div></a>'; }).join('')+'</div>'; }
  view.innerHTML=html; }
function renderGame(id){ const g=GI[id]; if(!g&&/^post-/.test(id||'')&&gd2Game(id)){ location.replace('#/gameday/'+enc(id)); return; } if(!g){ view.innerHTML='<div class="note">Game not found. <a href="#/week">Back to the scoreboard.</a></div>'; return; } setNav('week'); const a=team(g.away), h=team(g.home); const p=projAt(g); const sa=a.other?null:stats(a.name), sh=h.other?null:stats(h.name); let html=backBar('#/week/'+g.week, '<a href="#/week/'+g.week+'">Week '+g.week+'</a> · '+esc(fmtDateLong(g.date))+(g.conf?' · '+esc(h.conf)+' game':'')); html+='<div class="ghead" style="'+gheadStyle(a,h)+'">'+(customLogo(a)?'<img class="ghead-wm l" src="'+customLogo(a).wm+'" alt="">':'')+(customLogo(h)?'<img class="ghead-wm r" src="'+customLogo(h).wm+'" alt="">':'')+'<div class="side">'+(a.other?mono(a):'<a class="monolink" href="#/team/'+enc(a.name)+'" title="'+esc(a.disp)+' team page">'+mono(a)+'</a>')+'<div><div class="nm">'+(a.ap?'<span class="dim" style="font-size:20px">#'+a.ap+' </span>':'')+(a.fcs?esc(a.disp):'<a href="#/team/'+enc(a.name)+'">'+esc(a.disp)+'</a>')+'</div><div class="rec">'+(a.tbd?'Opponent to be determined':a.other?'Non-D1 opponent · rating '+num1(a.rating):recStr(a.name)+' · '+esc(a.conf)+(a.fcs?' (FCS)':'')+' · rating '+num1(a.rating))+'</div>'+(a.other?'':'<div class="mini"><a href="#/team/'+enc(a.name)+'">Team page &rsaquo;</a></div>')+'</div></div><div class="mid">'+(g.played?'<div class="sc">'+scoreSpan(g,'a',g.as,g.as>g.hs?'w':'l')+' – '+scoreSpan(g,'h',g.hs,g.hs>g.as?'w':'l')+'</div><div class="when">Final'+(g.as!==g.hs?' · <b>'+esc(tshort(g.as>g.hs?g.away:g.home))+'</b> wins by '+Math.abs(g.as-g.hs):'')+'</div>':g.live?'<div class="sc">'+scoreSpan(g,'a',g.as)+' - '+scoreSpan(g,'h',g.hs)+'</div><div class="when"><span class="livedot"></span>'+esc(g.clk||'In progress')+'</div>':'<div class="sc" style="font-size:30px">'+esc(kick(g))+' <span class="tzl">'+tzInfo().lbl+'</span></div><div class="when">'+esc(g.tv||'TV TBD')+'</div>')+'<div class="when">'+esc(venue(g))+'</div></div><div class="side home">'+(h.other?mono(h):'<a class="monolink" href="#/team/'+enc(h.name)+'" title="'+esc(h.disp)+' team page">'+mono(h)+'</a>')+'<div><div class="nm">'+(h.ap?'<span class="dim" style="font-size:20px">#'+h.ap+' </span>':'')+(h.fcs?esc(h.disp):'<a href="#/team/'+enc(h.name)+'">'+esc(h.disp)+'</a>')+'</div><div class="rec">'+(h.tbd?'Opponent to be determined':h.other?'Non-D1 opponent · rating '+num1(h.rating):recStr(h.name)+' · '+esc(h.conf)+(h.fcs?' (FCS)':'')+' · rating '+num1(h.rating))+'</div>'+(h.other?'':'<div class="mini"><a href="#/team/'+enc(h.name)+'">Team page &rsaquo;</a></div>')+'</div></div></div>'; html+=pbpCardHTML(g); /* line tiles */ const fav = p.diff>0?h:a; html+='<div class="grid g6" style="margin-top:14px">'+tile(g.played?'Closing spread':'Spread', spreadStr(g,{short:true}), g.src?('source: '+g.src):'no line posted')+tile('Total', g.total??'—', g.played?((g.as+g.hs)+' scored → '+(ouResult(g)==='O'?'over':ouResult(g)==='U'?'under':'push')):'over / under')+tile('Moneyline', g.mlA!=null?mlStr(g.mlA)+' / '+mlStr(g.mlH):'—', tshort(g.away)+' / '+tshort(g.home))+(g.tbd ? tile('Model line','—','waits for the matchup')+tile('Win probability','—','opponent not named yet') : tile('Model line', modelStr(g,{short:true}), 'ratings + '+(g.neutral?'no home field':HFA+' pts home field'))+tile(g.played?'Pregame win prob.':'Win probability', pct(Math.max(p.pHome,p.pAway))+' '+tshort(fav.name), g.spread!=null?'market implied '+pct(Math.max(p.mktPHome,1-p.mktPHome)):''))+(g.live? tile('Live score', g.as+'-'+g.hs, LIVE.last?'updating live':'when this page was built') : tile('Edge', p.edge!=null? (Math.abs(p.edge)<0.05?'None':tshort(p.edge>0?g.home:g.away)+' '+sgn(Math.abs(p.edge))) : '—', p.edge!=null?(g.played?'model vs closing line':Math.abs(p.edge)>=3?'strong lean':Math.abs(p.edge)>=1.5?'slight lean':'model agrees with market'):'needs a posted line'))+'</div>'; if(!g.tbd&&([g.home,g.away].indexOf('BYU')>=0||(SETTINGS.fav&&[g.home,g.away].indexOf(SETTINGS.fav)>=0))) html+='<div class="gd-links"><a class="btn primary" href="#/gameday/'+enc(g.id)+'">'+(g.live?'<span class="livedot"></span> ':'')+'Open the game-day screen ›</a></div>'; html+=wpBarHTML(g)+woHTML(g); html+=((g.played||g.live)?liveCardHTML(g)+boxScoreHTML(g):''); html+='<div class="grid gside" style="margin-top:14px"><div class="gmain">'+articleHTML(g)+(g.played?recapHTML(g):(g.live?'':previewHTML(g)))+watchHTML(g)+'<div class="card" style="margin-top:14px"><div class="hd"><h3>The read</h3></div><div class="bd">'+narrative(g)+'</div></div></div><div class="gaside">'+(g.played?'':lineMoveHTML(g))+injuryCardHTML(g)+h2hHistoryHTML(g)+draftCardHTML(g)+betButtonsHTML(g)+((a.tbd||h.tbd)?'':'<div class="card"><div class="hd"><h3>Head to head</h3><div class="legend"><span><i style="background:var(--s2)"></i>'+esc(a.disp)+'</span><span><i style="background:var(--s1)"></i>'+esc(h.disp)+'</span></div></div><div class="bd">'+compareHTML(a,h,sa,sh)+((a.other||h.other)?'':'<a class="cmp-more" href="#/compare/'+enc(a.name)+'/'+enc(h.name)+'">Every number, side by side ›</a>')+'</div></div>'+sosCmpHTML(a,h)+missedCmpHTML(a,h,3))+matchupEdgesHTML(g)+'<div class="card"><div class="hd"><h3>Form</h3><span class="mini">each team\'s season so far</span></div><div class="bd">'+formHTML(a)+formHTML(h)+'</div></div></div></div>'; /* lineups */ const qa=starterAt(a.name,['QB']), qh=starterAt(h.name,['QB']); if(qa||qh){ html+='<div class="sec"><h2>Projected starters</h2><span class="muted">from each depth chart</span></div><div class="grid g2">'+(a.tbd?'':lineupCard(a))+(h.tbd?'':lineupCard(h))+'</div>'; } view.innerHTML=html; }
function narrative(g){ const a=team(g.away), h=team(g.home); if(g.tbd){ const n=g.tbd==='away'?h:a; const pl=(g.tbdPool||[]).map(x=>team(x).disp); return '<p>'+esc(n.disp)+'’s opponent has not been named yet'+(pl.length?' (one of '+esc(pl.join(', '))+')':'')+'. The model line and win probability wait for the matchup; season projections count this as a game against the average of '+(pl.length?'those teams':'the '+esc(n.conf||'level'))+' (rating '+num1(g.tbdR)+').</p>'; } const p=projAt(g); const parts=[]; const fav=p.diff>0?h:a, dog=p.diff>0?a:h; parts.push('<p>On ratings alone, <b>'+esc(fav.disp)+'</b> is '+num1(Math.abs(p.diff))+' points better here'+(g.neutral?' on a neutral field':(fav===h?' with home field counted':' even after giving '+esc(h.disp)+' '+HFA+' points for home field'))+', which works out to a '+pct(Math.max(p.pHome,p.pAway))+' chance to win.</p>'); if(g.live) parts.unshift('<p><b>This game is underway.</b> It stood '+g.as+'-'+g.hs+' when the page was last built, so the numbers below are the pregame picture.</p>'); if(g.spread!=null && !g.played && !g.live){ const e=p.edge; const who=e>0?h:a; if(Math.abs(e)<1.5) parts.push('<p>The market has it about the same ('+esc(spreadStr(g))+'). No real disagreement.</p>'); else parts.push('<p>The market says '+esc(spreadStr(g))+'. This page\'s model leans <b>'+esc(who.disp)+'</b> by '+num1(Math.abs(e))+' points relative to that number'+(Math.abs(e)>=3?', which is a meaningful gap':', a modest gap')+'. '+(g.src==='opener'||g.src==='look-ahead'?'That is an early number and will move.':'')+'</p>'); } if(g.played){ const m=g.hs-g.as; const w=m>0?h:a; const l=m>0?a:h; parts.push('<p><b>'+esc(w.disp)+'</b> won by '+Math.abs(m)+'. '+(g.spread!=null?('Against the closing line ('+esc(spreadStr(g))+'), '+(covered(g,'home')==='P'?'it was a push':(covered(g,'home')==='W'?esc(h.disp):esc(a.disp))+' covered')+'. '):'')+(p.diff!==0?'The model had '+esc(modelStr(g))+', so it '+((p.diff>0)===(m>0)?'picked the winner':'was on the wrong side')+'.':'')+'</p>'); } const sa=a.other?null:stats(a.name), sh=h.other?null:stats(h.name); if(sa&&sh){ const bits=[]; if(sa.gp&&sh.gp){ bits.push(esc(a.disp)+' is scoring '+num1(sa.pf/sa.gp)+' and allowing '+num1(sa.pa/sa.gp)+'; '+esc(h.disp)+' is scoring '+num1(sh.pf/sh.gp)+' and allowing '+num1(sh.pa/sh.gp)+'.'); } const sosA=SOS_RANK[a.name], sosH=SOS_RANK[h.name]; if(sosA&&sosH) bits.push('Schedule strength: '+esc(a.disp)+' #'+sosA+', '+esc(h.disp)+' #'+sosH+' (of '+FBS.length+').'); parts.push('<p>'+bits.join(' ')+'</p>'); } [a,h].filter(x=>x.level!=='FBS').forEach(x=>{ parts.push('<p class="muted">'+esc(x.disp)+(x.other ? ' is a non-Division I opponent, carried at a placeholder rating of '+num1(x.rating)+'.' : ' is an FCS program from the '+esc(CONF_LONG[x.conf]||x.conf)+'. Its rating of '+num1(x.rating)+(x.basis==='2025' ? ' starts from last season\'s results'+(x.rec2025?' ('+esc(x.rec2025)+')':'')+' and moves with this year\'s games.' : ' is a league-level estimate until it plays.'))+'</p>'); }); return parts.join(''); }
/* ---------- head to head, deeper (2026-12-08, Jamo: "Enhance the head to head comparison for college football. Add more
   data and analytics. Include major injury history for context and where each team ranks in schedule strength.")
   - compareHTML: the numbers in groups (Overall, Offense, Defense, Discipline and clock), each with its FBS rank; the bars
     are drawn from the rank so every row reads the same way, and a strip on top counts who leads how many. The game page
     shows the short list and links to the Compare page, which shows all of them (full=true).
   - sosCmpHTML: where each schedule ranks (whole season, played so far, still to come), the opponents' combined record
     in their other games, the record against winning and ranked teams, and the toughest opponent.
   - missedCmpHTML: which leading players missed games. It is counted from the box scores (BYU: the school's official
     participation list), so the card says "missed", not "injured"; a reason is printed only where a report gave one
     (BYU's verified list, or the dated unofficial list). Nothing in it is a current injury status. ---------- */
/* 2026-12-08 (Jamo: "Byu beat Arizona who is ranked. Make sure the stats are right"): the record against ranked teams counted only teams ranked on the day of the game, so BYU's September win over Arizona (unranked then, No. 16 now) was left out. rankedNowRec counts every opponent that is ranked today (the committee's top 25 once it is out, the AP poll before that); stats().rw/rl stays the at-kickoff record and is shown beside it. The rankings builder's "Wins over ranked teams" item uses the ranked-now count too. */
function rankedNowRec(name){ const s=stats(name); let w=0,l=0; s.played.forEach(g=>{ const home=g.home===name; const o=team(home?g.away:g.home); if(o&&o.ap){ ((home?g.hs:g.as)>(home?g.as:g.hs))?w++:l++; } }); return {w,l}; }
function h2hRows(a,h,sa,sh,full){ const rows=[]; const R=statRanks(false); const box=t=>(!t||t.other||t.tbd)?null:seasonBox(t.name,false,true); const ba=box(a), bh=box(h);
  const stat=(key,short,label)=>{ if(!full&&!short) return; const d=STAT_BY[key]; const val=b=>{ if(!b||!b.g) return null; const v=d[3](b); return v==null||!isFinite(v)?null:v; }; const va=val(ba), vh=val(bh); if(va==null&&vh==null) return; const ea=R[key].m[a.name], eh=R[key].m[h.name];
    rows.push({k:label||d[6], va, vh, fa:statFmt(d,va), fh:statFmt(d,vh), ra:ea?ea.r:null, rh:eh?eh.r:null, n:R[key].n, low:!!d[4]}); };
  const raw=(k,va,vh,fa,fh,o)=>{ o=o||{}; if(!full&&!o.short) return; if(va==null&&vh==null&&!o.keep) return; rows.push(Object.assign({k,va,vh,fa:fa==null?'—':fa,fh:fh==null?'—':fh},o)); };
  const wl=(w,l)=>w+l?w/(w+l):null;
  rows.push({g:'Overall'});
  raw('Power rating',a.rating,h.rating,num1(a.rating),num1(h.rating),{short:1,signed:1,ra:a.level==='FBS'?a.prank:null,rh:h.level==='FBS'?h.prank:null,n:FBS.length});
  { const fa=FPI[a.name], fh=FPI[h.name]; if(fa||fh) raw('ESPN FPI',fa?fa.fpi:null,fh?fh.fpi:null,fa?(fa.fpi>0?'+':'')+num1(fa.fpi):null,fh?(fh.fpi>0?'+':'')+num1(fh.fpi):null,{short:1,signed:1,ra:fa?fa.rk:null,rh:fh?fh.rk:null,n:FPI_N}); }
  raw('Record',sa?wl(sa.w,sa.l):null,sh?wl(sh.w,sh.l):null,sa?sa.w+'-'+sa.l:null,sh?sh.w+'-'+sh.l:null,{short:1,abs:1});
  stat('mov',1);
  { const py=s=>{ if(!s||!s.gp||!(s.pf+s.pa)) return null; const e=Math.pow(s.pf,2.37)/(Math.pow(s.pf,2.37)+Math.pow(s.pa,2.37)); return {p:e,t:num1(e*s.gp)+'-'+num1(s.gp-e*s.gp)}; }; const pa=py(sa), ph=py(sh);
    raw('Expected record',pa?pa.p:null,ph?ph.p:null,pa?pa.t:null,ph?ph.t:null,{abs:1}); }
  { const one=s=>{ if(!s) return null; let w=0,l=0; s.played.forEach(g=>{ const d=Math.abs(g.hs-g.as); if(d&&d<=8){ const home=g.home===s._n; ((home?g.hs:g.as)>(home?g.as:g.hs))?w++:l++; } }); return {w,l}; }; if(sa) sa._n=a.name; if(sh) sh._n=h.name; const oa=one(sa), oh=one(sh);
    raw('One-score games',oa?wl(oa.w,oa.l):null,oh?wl(oh.w,oh.l):null,oa?oa.w+'-'+oa.l:null,oh?oh.w+'-'+oh.l:null,{abs:1,keep:!!(oa&&oh)}); }
  { const na=sa?rankedNowRec(a.name):null, nh=sh?rankedNowRec(h.name):null; raw('vs ranked teams',na?wl(na.w,na.l):null,nh?wl(nh.w,nh.l):null,na?na.w+'-'+na.l:null,nh?nh.w+'-'+nh.l:null,{abs:1,keep:!!(na&&nh)}); }
  raw('Against the spread',sa?wl(sa.ats.w,sa.ats.l):null,sh?wl(sh.ats.w,sh.ats.l):null,sa?sa.ats.w+'-'+sa.ats.l:null,sh?sh.ats.w+'-'+sh.ats.l:null,{short:1,abs:1});
  { const tm=b=>b&&b.g?b.take-b.to:null; const va=tm(ba), vh=tm(bh), ea=R.tom.m[a.name], eh=R.tom.m[h.name]; const f=x=>x==null?null:(x>0?'+':'')+x;
    raw('Turnover margin',va,vh,f(va),f(vh),{short:1,signed:1,span:16,ra:ea?ea.r:null,rh:eh?eh.r:null,n:R.tom.n}); }
  if((sa&&sa.upcoming.length)||(sh&&sh.upcoming.length)) raw('Projected record',sa?wl(sa.projW,sa.projL):null,sh?wl(sh.projW,sh.projL):null,sa?num1(sa.projW)+'-'+num1(sa.projL):null,sh?num1(sh.projW)+'-'+num1(sh.projL):null,{abs:1});
  rows.push({g:'Offense'}); stat('ppg',1,'Points a game'); stat('yds',1,'Yards a game'); stat('ypp',1); stat('pass',0,'Passing yards'); stat('rush',0,'Rushing yards'); stat('td3',1,'Third downs'); stat('rzTd',1,'Red zone TDs'); stat('rzSc',0,'Red zone scoring'); stat('fd'); stat('sacksAg'); stat('to');
  rows.push({g:'Defense'}); stat('papg',1,'Points allowed'); stat('aYds',1); stat('aYpp',1,'Yards per play allowed'); stat('aPass',0,'Passing yards allowed'); stat('aRush',0,'Rushing yards allowed'); stat('aRzTd',1,'Red zone TDs allowed'); stat('aRzSc',0,'Red zone scoring allowed'); stat('sacks'); stat('tfl'); stat('take');
  rows.push({g:'Advanced (play-by-play)'}); stat('epa',1,'EPA per play'); stat('aEpa',1,'EPA per play allowed'); stat('sr',1,'Success rate'); stat('aSr',0,'Success rate allowed'); stat('big',0,'Big plays (20+ yards)'); stat('aBig',0,'Big plays allowed'); stat('hav',1,'Havoc rate'); stat('stuff',0,'Run stuff rate'); stat('fp',0,'Average start'); stat('p40',1,'Points per trip inside the 40'); stat('aP40',0,'Points allowed per trip inside the 40');
  { const U=unitRanks().by; const one=(k,lab)=>{ const ea=U[k].m[a.name], eh=U[k].m[h.name]; if(!ea&&!eh) return; raw(lab, ea?ea.gr:null, eh?eh.gr:null, ea?num1(ea.gr):null, eh?num1(eh.gr):null, {short:1, ra:ea?ea.r:null, rh:eh?eh.r:null, n:U[k].n}); };
    rows.push({g:'Unit rankings (FBS)'}); one('ol','Offensive line'); one('df','Defensive front'); one('pg','Passing game'); one('pc','Pass coverage'); }
  if(full){ rows.push({g:'Discipline and clock'}); stat('penY'); stat('poss'); }
  return rows.filter((r,i)=>!r.g||(rows[i+1]&&!rows[i+1].g)); }
/* one comparison grid: value + small tag (an FBS rank unless the row brings its own text) + a bar, label in the middle */
function cmpGridHTML(rows, a, h, count){ const lead={a:0,h:0,e:0}; let body='';
  rows.forEach(r=>{ if(r.g){ body+='<div class="cmp-g">'+esc(r.g)+'</div>'; return; } const va=r.va, vh=r.vh, both=va!=null&&vh!=null; let wa=0, wh=0, better=null;
    if(r.ra&&r.rh&&r.n>1){ const w=x=>Math.max(0.06,1-(x-1)/(r.n-1)); wa=w(r.ra); wh=w(r.rh); better=r.ra<r.rh?'a':r.rh<r.ra?'h':null; }
    else if(both){ const hiV=Math.max(va,vh), loV=Math.min(va,vh); const nm=v=>Math.max(0.06,Math.min(1, r.signed?(v+(r.span||60)/2)/(r.span||60) : r.abs?v : r.low?(v>0?loV/v:1) : v/(hiV||1))); wa=nm(va); wh=nm(vh); if(Math.abs(va-vh)>1e-9) better=((va>vh)!==!!r.low)?'a':'h'; }
    if(both&&!r.nolead){ better?lead[better]++:lead.e++; }
    const tag=(t,rk)=>t?'<small>'+esc(t)+'</small>':rk?'<small class="'+(rk<=25?'c2t':rk>r.n-25?'c2l':'')+'">'+myOrd(rk)+'</small>':'';
    const bar=(c,w)=>r.nobar?'':'<div class="b '+c+'" style="flex:1"><span style="width:'+Math.round(w*100)+'%"></span></div>';
    body+='<div class="rowv a'+(better==='a'?' w':'')+(r.nobar?' t':'')+'"><span class="v">'+esc(r.fa)+tag(r.ta,r.ra)+'</span>'+bar('a',wa)+'</div><div class="k">'+esc(r.k)+'</div><div class="rowv h'+(better==='h'?' w':'')+(r.nobar?' t':'')+'">'+bar('h',wh)+'<span class="v">'+esc(r.fh)+tag(r.th,r.rh)+'</span></div>'; });
  const n=lead.a+lead.h+lead.e; const sum=count&&n>=4?'<div class="cmp-sum"><div class="cmp-split"><span style="flex:'+lead.a+';background:var(--s2)"></span>'+(lead.e?'<span class="ev" style="flex:'+lead.e+'"></span>':'')+'<span style="flex:'+lead.h+';background:var(--s1)"></span></div><div class="cmp-cnt"><span><b>'+esc(tshort(a.name))+'</b> leads '+lead.a+'</span><span class="dim">'+(lead.e?lead.e+' even · ':'')+'of '+n+' numbers</span><span><b>'+esc(tshort(h.name))+'</b> leads '+lead.h+'</span></div></div>':'';
  return sum+'<div class="cmp cmp2">'+body+'</div>'; }
function compareHTML(a,h,sa,sh,full){ const rows=h2hRows(a,h,sa,sh,full); const ranked=rows.some(r=>r.ra||r.rh);
  return cmpGridHTML(rows,a,h,true)+(ranked?'<div class="mini dim cmp-n">The small number under a stat is its rank in FBS: green is top 25, red is bottom 25.'+(full?' Expected record is what a team’s points scored and allowed usually earn. Ranked teams are the ones ranked today.':'')+'</div>':''); }
/* ---------- schedule strength, side by side ---------- */
function sosInfo(t){ if(!t||t.other||t.tbd) return null; const s=stats(t.name); let ow=0,ol=0,ww=0,wl=0,p4=0,top=null;
  s.played.forEach(g=>{ const home=g.home===t.name; const o=team(home?g.away:g.home); if(o.other||o.tbd) return; const win=(home?g.hs:g.as)>(home?g.as:g.hs); const os=stats(o.name);
    /* the opponent's record in its other games, so beating a team does not make the schedule look easier */ ow+=Math.max(0,os.w-(win?0:1)); ol+=Math.max(0,os.l-(win?1:0)); if(os.w>os.l){ win?ww++:wl++; } if(isP4T(o.name)) p4++; if(!top||o.rating>top.rating) top=o; });
  return {s,ow,ol,ww,wl,p4,top}; }
function sosRankSet(){ const mk=f=>{ const arr=FBS.map(t=>({n:t.name,v:f(stats(t.name))})).filter(x=>x.v!=null).sort((x,y)=>y.v-x.v); const m={}; arr.forEach((x,i)=>{ m[x.n]=i+1; }); return {m,n:arr.length}; };
  return {all:mk(s=>s.sosAll), played:mk(s=>s.sosPlayed), remain:mk(s=>s.upcoming.length?s.sosRemain:null)}; }
function sosCmpHTML(a,h){ const ia=sosInfo(a), ih=sosInfo(h); if(!ia||!ih||(!ia.s.gp&&!ih.s.gp)) return ''; const K=sosRankSet(); const rows=[]; const wl=(w,l)=>w+l?w/(w+l):null;
  const rk=(k,label,set)=>{ const ra=set.m[a.name]||null, rh=set.m[h.name]||null; if(!ra&&!rh) return; rows.push({k:label,va:ra,vh:rh,fa:ra?myOrd(ra):'—',fh:rh?myOrd(rh):'—',ra,rh,n:set.n,ta:ra?'toughest of '+set.n:(a.level==='FCS'?'FCS team':''),th:rh?'toughest of '+set.n:(h.level==='FCS'?'FCS team':''),nolead:1}); };
  rk('all','Whole season',K.all); if(ia.s.upcoming.length||ih.s.upcoming.length){ rk('played','Played so far',K.played); rk('remain','Still to come',K.remain); }
  const pc=x=>x==null?'':(x>=1?'1.000':x.toFixed(3).replace(/^0/,''));
  rows.push({k:'Opponents’ record',va:wl(ia.ow,ia.ol),vh:wl(ih.ow,ih.ol),fa:ia.ow+'-'+ia.ol,fh:ih.ow+'-'+ih.ol,ta:pc(wl(ia.ow,ia.ol)),th:pc(wl(ih.ow,ih.ol)),abs:1,nolead:1});
  rows.push({k:'vs winning teams',va:wl(ia.ww,ia.wl),vh:wl(ih.ww,ih.wl),fa:ia.ww+'-'+ia.wl,fh:ih.ww+'-'+ih.wl,abs:1,nolead:1});
  { const na=rankedNowRec(a.name), nh=rankedNowRec(h.name); rows.push({k:'vs teams ranked now',va:wl(na.w,na.l),vh:wl(nh.w,nh.l),fa:na.w+'-'+na.l,fh:nh.w+'-'+nh.l,abs:1,nolead:1}); }
  rows.push({k:'vs teams ranked at kickoff',va:wl(ia.s.rw,ia.s.rl),vh:wl(ih.s.rw,ih.s.rl),fa:ia.s.rw+'-'+ia.s.rl,fh:ih.s.rw+'-'+ih.s.rl,abs:1,nolead:1});
  rows.push({k:'Power 4 opponents',va:ia.p4,vh:ih.p4,fa:String(ia.p4),fh:String(ih.p4),nolead:1});
  if(ia.top||ih.top) rows.push({k:'Toughest opponent',va:null,vh:null,fa:ia.top?tshort(ia.top.name):'—',fh:ih.top?tshort(ih.top.name):'—',ta:ia.top?'rating '+num1(ia.top.rating):'',th:ih.top?'rating '+num1(ih.top.rating):'',nobar:1,nolead:1});
  const ra=K.all.m[a.name], rh=K.all.m[h.name]; let say='';
  if(ra&&rh){ const gap=Math.abs(ra-rh); const tough=ra<rh?a:h, soft=ra<rh?h:a; say=gap<8?'These two have played about the same level of schedule: '+myOrd(ra)+' and '+myOrd(rh)+' toughest of '+K.all.n+'.':'<b>'+esc(tshort(tough.name))+'</b> has faced the tougher schedule, the '+myOrd(Math.min(ra,rh))+' toughest of '+K.all.n+' against '+esc(tshort(soft.name))+'’s '+myOrd(Math.max(ra,rh))+(gap>=40?'. Read '+esc(tshort(soft.name))+'’s numbers above with that in mind.':'.'); }
  return '<div class="card h2x"><div class="hd"><h3>Schedule strength</h3><span class="mini">1st is the toughest · by the opponents’ power ratings</span></div><div class="bd">'+(say?'<p class="h2x-say">'+say+'</p>':'')+cmpGridHTML(rows,a,h,false)+'<div class="mini dim cmp-n">Opponents’ record leaves out each opponent’s game against this team. Ranked now means in today’s top 25; ranked at kickoff means ranked on the day they played.</div></div></div>'; }
/* ---------- who missed time ---------- */
let PART_DATES=null; function partDates(){ if(PART_DATES) return PART_DATES; PART_DATES={}; (loadText('d-part')||'').split('\n').forEach(l=>{ const p=l.replace(/\r$/,'').split('|'); if(p.length>=5&&p[0]) PART_DATES[p[0]+'|'+dkey(p[1])]=new Set(p[4].split(',').filter(Boolean)); }); return PART_DATES; }
function keyAbsences(name){ const games=(BOX_BY_TEAM[name]||[]).map(b=>({b,side:boxSide(b,name),g:GAME_BY_KEY[b.key]})).filter(x=>x.side&&x.g&&x.g.played).sort((x,y)=>x.g.date<y.g.date?-1:1).filter(x=>{ const my=x.b.players[x.side]; return my&&Object.keys(my).length; });
  if(games.length<4) return null; const PD=partDates(), covered=new Set(); Object.keys(PD).forEach(k=>{ if(k.indexOf(name+'|')===0) PD[k].forEach(d=>covered.add(d)); });
  const P={}, tot={passing:0,rushing:0,receiving:0};
  games.forEach((x,i)=>{ const my=x.b.players[x.side]; Object.keys(my).forEach(cat=>{ const L=BOXL[cat]||[], yi=L.indexOf('YDS'), ti=L.indexOf('TOT'); (my[cat]||[]).forEach(p=>{ if(!p.n) return; const dk=dkey(p.n); const e=P[dk]||(P[dk]={dk,n:p.n,pos:'',in:new Set(),v:{},c:{}}); e.in.add(i); if(p.pos&&!e.pos) e.pos=p.pos; { const ci=cat==='passing'?L.indexOf('C/ATT'):cat==='rushing'?L.indexOf('CAR'):cat==='receiving'?L.indexOf('REC'):-1; if(ci>=0) e.c[cat]=(e.c[cat]||0)+(cat==='passing'?bfrac(p.s[ci])[1]:bnum(p.s[ci])); }
    const val=cat==='defensive'?(ti>=0?bnum(p.s[ti]):null):(tot[cat]!=null&&yi>=0?bnum(p.s[yi]):null); if(val!=null){ e.v[cat]=(e.v[cat]||0)+val; if(tot[cat]!=null) tot[cat]+=val; } }); }); });
  /* BYU: the school's own list of who played is better than "had a stat line" (a corner nobody throws at has none) */
  if(covered.size) Object.values(P).forEach(e=>{ const pd=PD[name+'|'+e.dk]; if(pd) games.forEach((x,i)=>{ if(covered.has(x.g.date)&&pd.has(x.g.date)) e.in.add(i); }); });
  const key=[]; const add=(e,cat)=>{ if(!key.some(k=>k.e===e)) key.push({e,cat}); }; const by=cat=>Object.values(P).filter(e=>e.v[cat]>0).sort((x,y)=>y.v[cat]-x.v[cat]); const per=(e,cat)=>e.v[cat]/e.in.size;
  /* only everyday players count: someone who throws 10 times, carries 7, catches 3.5 or makes 4 tackles a game does not go a healthy game without a stat line, so a blank game means he was not out there. A receiver with a catch or two a game (every receiver on an option team) would show up as "missing" half the season. */ const vol=(e,cat)=>(e.c[cat]||0)/e.in.size;
  by('passing').forEach(e=>{ if(vol(e,'passing')>=10&&(e.v.passing>=0.15*tot.passing||(e.in.size>=2&&per(e,'passing')>=100))) add(e,'passing'); });
  by('rushing').forEach(e=>{ if(vol(e,'rushing')>=7&&(e.v.rushing>=0.15*tot.rushing||(e.in.size>=2&&per(e,'rushing')>=50))) add(e,'rushing'); });
  by('receiving').forEach(e=>{ if(vol(e,'receiving')>=3.5&&(e.v.receiving>=0.10*tot.receiving||(e.in.size>=2&&per(e,'receiving')>=45))) add(e,'receiving'); });
  { const dl=by('defensive'); dl.slice(0,4).forEach(e=>{ if(per(e,'defensive')>=4) add(e,'defensive'); }); dl.forEach(e=>{ if(e.in.size>=2&&per(e,'defensive')>=6) add(e,'defensive'); }); }
  const N=games.length; const out=key.map(k=>{ const e=k.e; const idx=[...e.in].sort((x,y)=>x-y); const first=idx[0], last=idx[idx.length-1]; const miss=[]; for(let i=0;i<N;i++) if(!e.in.has(i)) miss.push(i); if(!miss.length) return null;
    const after=miss.filter(i=>i>last), before=miss.filter(i=>i<first), mid=miss.filter(i=>i>first&&i<last);
    /* a fill-in who played a stretch in the middle, or twice months apart, is the other side of someone else's absence, not his own */ if(idx.length<N/2&&(mid.length||(before.length&&after.length))) return null;
    /* one catchless game is not an absence */ if(k.cat==='receiving'&&miss.length===1&&!after.length&&!(covered.size&&PD[name+'|'+e.dk])) return null;
    return {e,cat:k.cat,miss,after,before,mid,first,last,gp:idx.length}; }).filter(Boolean);
  const ord={passing:0,rushing:1,receiving:2,defensive:3}; out.sort((x,y)=>(ord[x.cat]-ord[y.cat])||(y.after.length-x.after.length)||(y.miss.length-x.miss.length));
  return {games,out,key:key.length,official:covered.size>0}; }
function missedTeamHTML(t, max){ const K=keyAbsences(t.name); const F=INJF.teams&&INJF.teams[t.name]; if(!K&&!(F&&F.players&&F.players.length)) return '';
  const cov=(INJC[t.name]||[]); const ck=s=>{ const w=String(s||'').replace(/\./g,'').replace(/\b(jr|sr|ii|iii|iv)\b/ig,'').trim().split(/\s+/); return w[0]?(w[0][0]+' '+w[w.length-1]).toLowerCase():''; };
  /* first sentence of a note; "Nov." and "Oct." inside it are not the end */ const sent=s=>{ s=String(s||''); const re=/[.!?](?=\s+[A-Z"“]|$)/g; let m; while((m=re.exec(s))){ const w=(/([A-Za-z]+)$/.exec(s.slice(0,m.index))||[])[1]||''; if(/^(jan|feb|mar|apr|aug|sep|sept|oct|nov|dec|vs|no|st|jr|sr|dr|mr)$/i.test(w)) continue; if(m.index>=25) return s.slice(0,m.index+1); } return s.length>240?s.slice(0,237).replace(/\s+\S*$/,'')+'…':s; };
  const ROLE={passing:'QB',rushing:'RB',receiving:'Receiver',defensive:'Defense'}; const used={}; let rowsH='', n=0, more=0;
  const og=(K2,i)=>{ const g=K2.games[i].g; const home=g.home===t.name; return (g.neutral?'vs ':home?'vs ':'at ')+tshort(home?g.away:g.home); };
  if(K) K.out.forEach(o=>{ if(n>=max){ more++; return; } n++; const e=o.e; used[e.dk]=1; const N=K.games.length; const k=o.miss.length; const gs=k===1?'game':'games';
    let d; if(o.after.length&&!o.mid.length&&!o.before.length) d='Last played '+fmtDate(K.games[o.last].g.date,false)+' '+og(K,o.last)+' · missed the last '+(k===1?'game':k);
    else if(o.before.length&&!o.mid.length&&!o.after.length) d='Missed the first '+(k===1?'game':k)+' · first played '+fmtDate(K.games[o.first].g.date,false)+' '+og(K,o.first);
    else d='Missed '+k+' '+gs+': '+o.miss.slice(0,4).map(i=>og(K,i)).join(', ')+(k>4?' and '+(k-4)+' more':'');
    const sb=seasonBox(t.name); const se=sb.players[o.cat+'|'+e.dk]; const line=se?seasonStatLine(se).replace(/ · .*$/,''):'';
    const fp=F&&(F.players||[]).find(p=>dkey(p.name)===e.dk); /* a team with a verified list (BYU) never borrows a reason from the unofficial one */ const cp=!F&&cov.find(c=>ck(c.n)===ck(e.n));
    const why=fp?'<div class="msd-r">'+injPill(String(fp.status||'').split(/\s+[-–]\s+/)[0],fp.cls||injCls(fp.status))+'<span>'+esc(sent(fp.note||fp.history))+'</span></div>'
      :cp?'<div class="msd-r"><span>Listed '+esc(String(cp.st||'').toLowerCase())+(cp.det&&!/^undisclosed$/i.test(cp.det)?' ('+esc(cp.det.toLowerCase())+')':'')+(cp.d?' on '+esc(cp.d):'')+' <span class="ij-tag">unofficial list</span></span></div>':'';
    rowsH+='<div class="msd-p"><div class="msd-h"><b>'+esc(e.n)+'</b><span class="dim">'+esc(e.pos||(fp&&fp.pos)||ROLE[o.cat])+' · played '+o.gp+' of '+N+'</span></div><div class="msd-d">'+esc(d)+'</div>'+(line?'<div class="msd-s">'+esc(line)+'</div>':'')+why+'</div>'; });
  /* a verified list (BYU) also names players a box score cannot show, such as linemen */
  if(F) (F.players||[]).forEach(p=>{ if(used[dkey(p.name)]) return; if(n>=max+2){ more++; return; } n++; rowsH+='<div class="msd-p"><div class="msd-h"><b>'+esc(p.name)+'</b><span class="dim">'+esc(p.pos||'')+'</span></div><div class="msd-r">'+injPill(String(p.status||'').split(/\s+[-–]\s+/)[0],p.cls||injCls(p.status))+'<span>'+esc(sent(p.note||p.history))+'</span></div></div>'; });
  const head='<div class="dteam">'+chip(t.name,{norank:true})+(F?' <span class="ij-tag ok">verified</span>':'')+'</div>';
  if(!rowsH) return head+'<div class="mini msd-none">Every everyday player has a stat line in all '+K.games.length+' games.</div>';
  return head+rowsH+(more?'<div class="mini dim">+'+more+' more</div>':''); }
function missedCmpHTML(a,h,max){ const sides=[a,h].filter(t=>t&&!t.other&&!t.tbd); const parts=sides.map(t=>missedTeamHTML(t,max||4)).filter(Boolean); if(!parts.length) return '';
  const byu=sides.some(t=>t.name==='BYU'&&keyAbsences('BYU')&&keyAbsences('BYU').official);
  return '<div class="card msd"><div class="hd"><h3>Injury history: who missed time</h3><span class="mini">everyday passers, runners, receivers and tacklers · this season</span></div><div class="bd">'+parts.join('')
    +'<div class="mini dim cmp-n">Counted from the box scores'+(byu?' (BYU: the school’s official list of who played)':'')+': a missed game is one where the player has no stat line. A reason is shown only where a report gave one. For where players stand today, see the <a href="#/injuries">injury report ›</a></div></div></div>'; }
function formHTML(t){ if(t.tbd) return '<div class="mini" style="margin:6px 0"><b>TBD</b>: opponent not named yet.</div>'; if(t.other) return '<div class="mini" style="margin:6px 0"><b>'+esc(t.disp)+'</b>: non-Division I opponent, results not tracked here.</div>'; const s=stats(t.name); let html='<div style="margin:6px 0 12px"><div><b>'+esc(t.disp)+'</b> <span class="muted">'+s.w+'-'+s.l+' · '+s.ats.w+'-'+s.ats.l+' ATS</span></div>'; if(!s.played.length) html+='<div class="mini">No games played yet. Opens '+(s.upcoming[0]?(s.upcoming[0].g.home===t.name?'vs ':'at ')+esc(tshort(s.upcoming[0].g.home===t.name?s.upcoming[0].g.away:s.upcoming[0].g.home)):'')+'.</div>'; s.played.slice(-5).forEach(g=>{ const home=g.home===t.name; const opp=team(home?g.away:g.home); const pf=home?g.hs:g.as, pa=home?g.as:g.hs; html+='<div class="mini"><a href="#/game/'+g.id+'">'+(pf>pa?'<span class="pos">W</span>':'<span class="neg">L</span>')+' '+pf+'-'+pa+' '+(home?'vs':'at')+' '+esc(tshort(opp.name))+'</a> '+(g.spread!=null?'<span class="dim">('+esc(spreadStr(g,{short:true}))+')</span> ':'')+pillATS(covered(g,home?'home':'away'))+'</div>'; }); return html+'</div>'; }
function lineupCard(t){ const d=DEPTH[t.name]; if(!d||!d.depth||!d.depth.length) return '<div class="card"><div class="hd"><h3>'+esc(t.disp)+'</h3></div><div class="bd mini">Depth chart not available.</div></div>'; let html='<div class="card"><div class="hd"><h3>'+esc(t.disp)+'</h3><a class="mini" href="#/team/'+enc(t.name)+'#s-depth">full depth chart</a></div><div class="bd">'; const wrs=d.depth.filter(x=>/^WR/i.test(String(x.pos))).map(x=>x.players&&x.players[0]).filter(Boolean); const qb=starterAt(t.name,['QB']); const rb=starterAt(t.name,['RB','HB','TB']); const te=starterAt(t.name,['TE','Y']); if(qb) html+=playerLine(qb,{label:'QB',compact:true,team:t.name}); if(rb) html+=playerLine(rb,{label:'RB',compact:true,team:t.name}); wrs.slice(0,2).forEach(w=>{ html+=playerLine(w,{label:'WR',compact:true,team:t.name}); }); if(te) html+=playerLine(te,{label:'TE',compact:true,team:t.name}); return html+'</div></div>'; }

function prevTag(prev, teamName){ const pt=T[norm(prev)]; if(!pt||!teamName) return ''; const cur=team(teamName); if(cur.level==='FCS'&&pt.level==='FBS') return ' <span class="pill '+((P4.has(pt.conf)||pt.conf==='Ind')?'gold':'acc')+'">'+((P4.has(pt.conf)||pt.conf==='Ind')?'Power 4':'FBS')+'</span>'; if(cur.level==='FBS'&&pt.level==='FCS') return ' <span class="pill line">FCS</span>'; return ''; }
function fbsPill(name,d){ const cur=team(name); if(cur.level!=='FCS'||!d||!d.depth) return ''; let f=0,p4=0; d.depth.forEach(p=>(p.players||[]).forEach(x=>{ const pt=x.prev&&T[norm(x.prev)]; if(pt&&pt.level==='FBS'){ f++; if(P4.has(pt.conf)||pt.conf==='Ind') p4++; } })); return f?'<span class="pill gold">'+f+' came down from FBS'+(p4?' ('+p4+' from the Power 4)':'')+'</span>':''; }
/* Season production for one player on one roster, picked by the category that matches his position. */
const PRODCAT={QB:'passing',RB:'rushing',HB:'rushing',TB:'rushing',FB:'rushing',WR:'receiving',TE:'receiving',PK:'kicking',K:'kicking',P:'punting'};
function seasonProd(teamName, playerName, pos){ const sb=seasonBox(teamName); if(!sb.g) return ''; const key=dkey(playerName); const mine=Object.keys(sb.players).filter(k=>k.slice(k.indexOf('|')+1)===key).map(k=>sb.players[k]); if(!mine.length) return ''; const want=PRODCAT[String(pos||'').replace(/\d+$/,'').toUpperCase()]; const vol=e=>{ const L=BOXL[e.cat]||[]; const i=L.indexOf('YDS'); const t=L.indexOf('TOT'); return i>=0?e.s[i]:(t>=0?e.s[t]*10:0); }; let e=want&&mine.find(x=>x.cat===want); if(!e) e=mine.slice().sort((x,y)=>vol(y)-vol(x))[0]; if(!e||!vol(e)) e=mine.find(x=>x.cat==='defensive')||e; return e?seasonStatLine(e).replace(/ · .*$/,''):''; }
function transferRows(){ const rows=[]; Object.keys(DEPTH).forEach(tn=>{ const t=T[tn]; if(!t) return; const d=DEPTH[tn]; (d.depth||[]).forEach(p=>(p.players||[]).forEach((pl,i)=>{ if(!pl.prev) return; const pt=T[norm(pl.prev)]; if(!pt) return; const dir=(t.level==='FCS'&&pt.level==='FBS')?'down':(t.level==='FBS'&&pt.level==='FCS')?'up':null; if(!dir) return; rows.push({dir, pl, pos:String(p.pos).replace(/\d+$/,''), string:i, team:t, from:pt, p4:P4.has(pt.conf)||pt.conf==='Ind', rt:+pl.rt||0}); })); }); return rows; }
/* ---------- recruiting tracker (patch87) ---------- */
function recruitYears(){ return RCLASS&&RCLASS.years?Object.keys(RCLASS.years).sort():[]; }
function rcStars(n){ n=+n||0; return n?'<span class="rc-stars" title="'+n+'-star">'+'★'.repeat(n)+'<i>'+'★'.repeat(Math.max(0,5-n))+'</i></span>':'<span class="dim">NR</span>'; }
function rcDate(d){ const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(d||''); if(!m) return ''; return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+m[2]-1]+' '+(+m[3])+(+m[1]!==new Date().getFullYear()?', '+m[1]:''); }
function recruitTeaserHTML(name){ const ys=recruitYears(); if(!ys.length||RCLASS.team!==name) return ''; const y=ys[0], c=RCLASS.years[y]; const top=c.players.filter(p=>!p.decommitted).slice(0,3);
  return '<div class="sec"><h2>Recruiting</h2><span class="muted">class of '+y+'</span></div><a class="card rc-teaser" href="#/recruiting/'+y+'"><div class="bd"><div class="rc-stats"><div><b>'+c.commits+'</b><span>commits</span></div>'+(c.natRank?'<div><b>No. '+c.natRank+'</b><span>nationally</span></div>':'')+(c.confRank?'<div><b>No. '+c.confRank+'</b><span>in the '+esc(c.conf||'conference')+'</span></div>':'')+'</div>'
    +(top.length?'<div class="rc-top"><div class="rc-k">Top commits</div><div class="rc-list">'+top.map(p=>'<span class="rc-c"><b>'+esc(p.name)+'</b><span class="rc-m">'+(p.stars?rcStars(p.stars):'')+'<span class="dim">'+esc(p.pos||'')+'</span></span></span>').join('')+'</div></div>':'')+'<div class="rc-go">Open the recruiting tracker ›</div></div></a>'; } /* patch98 */
/* ---------- recruiting + portal depth (patch121, 2026-10-28, Jamo: "enhance the college football recruiting and portal tracker pages. Get more depth, analytics") ---------- */
const RC_MAP={QB:'QB',RB:'RB',HB:'RB',FB:'RB',APB:'RB',WR:'WR',SLOT:'WR',TE:'TE',OL:'OL',OT:'OL',IOL:'OL',OG:'OL',G:'OL',C:'OL',LT:'OL',LG:'OL',RT:'OL',RG:'OL',T:'OL',DL:'DL',DT:'DL',DE:'DL',EDGE:'DL',NT:'DL',DI:'DL',LB:'LB',ILB:'LB',OLB:'LB',MLB:'LB',WLB:'LB',SLB:'LB',MIKE:'LB',WILL:'LB',SAM:'LB',ROVER:'LB',DB:'DB',CB:'DB',S:'DB',FS:'DB',SS:'DB',SAF:'DB',NB:'DB',NICKEL:'DB',STAR:'DB',K:'K/P',P:'K/P',PK:'K/P',LS:'K/P',ATH:'ATH',
  /* patch122: depth-chart scheme names and sides */ PT:'K/P',KO:'K/P',KR:'skip',PR:'skip',H:'skip',SB:'WR',QG:'OL',QT:'OL',SG:'OL',LDE:'DL',RDE:'DL',LDT:'DL',RDT:'DL',LEO:'DL',RUSH:'DL',STUD:'DL',
  MACK:'LB',MAC:'LB',JACK:'LB',BUCK:'LB',WOLF:'LB',DOG:'LB',VIPER:'LB',VYPER:'LB',JOKER:'LB',MAXX:'LB',CAT:'LB',CHEET:'LB',HUSKY:'LB',LILB:'LB',RILB:'LB',LOLB:'LB',ROLB:'LB',
  LCB:'DB',RCB:'DB',BCB:'DB',FCB:'DB',BS:'DB',BAN:'DB',SPUR:'DB',SPEAR:'DB',MONEY:'DB',CASH:'DB',STING:'DB'};
const RC_ORDER=['QB','RB','WR','TE','OL','DL','LB','DB','K/P','ATH','Other'];
const RC_MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function rcGrp(pos){ const k=String(pos||'').toUpperCase().split(/[^A-Z]/)[0]; return RC_MAP[k]||'Other'; }
function rcTeam(n){ if(!n) return ''; const t=T[norm(n)]; return t?chip(t.name,{norank:true,short:true}):esc(n); }
function rcAvg(list,k){ const v=list.map(p=>+p[k]).filter(x=>x>0); return v.length?v.reduce((a,b)=>a+b,0)/v.length:null; }
function rcExtrasHTML(y,c,live,team){ let html='';
  /* 1. the class against the Big 12 */
  const CR=RCLASS.classRank;
  if(CR&&String(CR.year)===String(y)&&(CR.big12||[]).length){
    html+='<div class="sec"><h2>How the class stacks up</h2><span class="muted">Big 12 · industry ranking</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th class="c">Big 12</th><th>Team</th><th class="r">National</th><th class="r">Commits</th><th class="r">Avg rating</th><th class="r">4★+</th><th class="r">3★</th></tr></thead><tbody>'
      +CR.big12.map(r=>'<tr class="'+(r.team===team?'hl':'')+'"><td class="c"><b>'+(r.conf||'—')+'</b></td><td>'+rcTeam(r.team)+'</td><td class="r">'+(r.nat?'No. '+r.nat:'—')+'</td><td class="r">'+(r.commits!=null?r.commits:'—')+'</td><td class="r">'+(r.avg!=null?num1(r.avg):'—')+'</td><td class="r">'+((r.s4||0)+(r.s5||0))+'</td><td class="r">'+(r.s3!=null?r.s3:'—')+'</td></tr>').join('')+'</tbody></table></div>';
    if((CR.top||[]).length) html+='<div class="mini dim" style="margin-top:8px">Top of the country: '+CR.top.slice(0,6).map(r=>'No. '+r.nat+' '+esc(r.team)).join(' · ')+'. '+CR.teams+' classes are ranked. The ranking weighs average rating and class size, so a small, highly rated class can trail a bigger one.</div>';
  }
  /* 2. class by class */
  const H=RCLASS.history&&RCLASS.history.years;
  if(H&&Object.keys(H).length){
    const rows=Object.keys(H).map(k=>Object.assign({y:k},H[k])); if(!H[y]) rows.push({y:String(y), natRank:c.natRank, commits:c.commits||live.length, score:c.score, blueChips:c.blueChips}); rows.sort((a,b)=>String(a.y).localeCompare(String(b.y)));
    const ranked=rows.filter(r=>r.natRank); const best=ranked.slice().sort((a,b)=>a.natRank-b.natRank)[0]; const worst=Math.max(100,...ranked.map(r=>r.natRank));
    html+='<div class="sec"><h2>Class by class</h2><span class="muted">national rank · a longer bar is a better class</span></div><div class="card"><div class="bd">'
      +rows.map(r=>'<div class="rh-row'+(String(r.y)===String(y)?' cur':'')+'"><span class="rh-y">'+esc(String(r.y))+'</span><span class="rh-bar"><i style="width:'+(r.natRank?Math.max(6,Math.round((1-(r.natRank-1)/(worst+10))*100)):0)+'%"></i></span><span class="rh-v">'+(r.natRank?'No. '+r.natRank:'—')+' · '+(r.commits||0)+' commits'+(r.score!=null?' · '+num1(r.score)+' avg':'')+(r.blueChips!=null?' · '+Math.round(r.blueChips)+'% blue chip':'')+'</span></div>').join('')
      +(best?'<div class="mini dim" style="margin-top:8px">Best class in this stretch: '+esc(String(best.y))+' (No. '+best.natRank+').'+(String(y)!==String(best.y)&&c.natRank?' The class of '+esc(String(y))+' is '+(c.natRank-best.natRank)+' spots behind it right now.':'')+' Earlier classes show where they finished.</div>':'')+'</div></div>';
  }
  /* 3. how the class came together */
  const dated=live.filter(p=>/^\d{4}-\d\d/.test(p.date||'')).map(p=>p.date.slice(0,7)).sort();
  if(dated.length>=3){ const months=[]; let yy=+dated[0].slice(0,4), mm=+dated[0].slice(5,7); const now=new Date(); const endKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0'); let guard=0;
    while(guard++<36){ const k=yy+'-'+String(mm).padStart(2,'0'); months.push(k); if(k>=endKey) break; mm++; if(mm>12){ mm=1; yy++; } }
    const per=months.map(k=>dated.filter(d=>d===k).length); let run=0; const cum=per.map(v=>run+=v); const tot=cum[cum.length-1]||1; const top=Math.max(...per); const busiest=months[per.indexOf(top)];
    html+='<div class="sec"><h2>How the class came together</h2><span class="muted">commits month by month</span></div><div class="card"><div class="bd"><div class="rt-wrap">'
      +months.map((k,i)=>'<div class="rt-col" title="'+esc(RC_MON[+k.slice(5)-1]+' '+k.slice(0,4))+': '+per[i]+' new, '+cum[i]+' in all"><b>'+(per[i]?'+'+per[i]:'')+'</b><i style="height:'+Math.max(4,Math.round(cum[i]/tot*86))+'%"></i><span>'+RC_MON[+k.slice(5)-1]+'</span></div>').join('')
      +'</div><div class="mini dim" style="margin-top:8px">Busiest month: '+esc(RC_MON[+busiest.slice(5)-1]+' '+busiest.slice(0,4))+' ('+top+' commit'+(top===1?'':'s')+'). The bars are the running total; the number on top is that month’s new commits.</div></div></div>';
  }
  /* 4. where the services disagree */
  const SV=[['247','247'],['espn','ESPN'],['on3','On3'],['rivals','Rivals']];
  const dis=live.map(p=>{ const st=SV.map(([k])=>p.svc&&p.svc[k]&&p.svc[k].stars).filter(v=>v); if(st.length<2) return null; const lo=Math.min(...st), hi=Math.max(...st); return hi>lo?{p,lo,hi}:null; }).filter(Boolean).sort((a,b)=>(b.hi-b.lo)-(a.hi-a.lo)||(+b.p.rating||0)-(+a.p.rating||0));
  html+='<div class="sec"><h2>Where the services disagree</h2><span class="muted">star ratings from each service</span></div>'+(dis.length?'<div class="tblwrap"><table class="tbl"><thead><tr><th>Player</th>'+SV.map(([,l])=>'<th class="c">'+l+'</th>').join('')+'<th class="c">Gap</th></tr></thead><tbody>'
    +dis.map(x=>'<tr><td><b>'+esc(x.p.name)+'</b> <span class="dim">'+esc(x.p.pos||'')+'</span></td>'+SV.map(([k])=>{ const s=x.p.svc&&x.p.svc[k]; return '<td class="c">'+(s&&s.stars?s.stars+'★':'<span class="dim">—</span>')+'</td>'; }).join('')+'<td class="c"><b>'+(x.hi-x.lo)+'★</b></td></tr>').join('')+'</tbody></table></div><div class="mini dim" style="margin-top:8px">A gap means one service sees a player a full star higher than another, which is often where a recruit outplays (or underplays) his ranking.</div>'
    :'<div class="note">All the services give every commit the same star rating.</div>');
  /* 5. filling the roster */
  const DP=DEPTH[team];
  if(DP&&(DP.depth||[]).length){ const sr={}, seen=new Set();
    DP.depth.forEach(q=>(q.players||[]).forEach(pl=>{ const key=dkey(pl.n||''); if(!key||seen.has(key)||rcGrp(q.pos)==='skip') return; seen.add(key); if(/\bSR\b|\bGR\b/.test(String(pl.cls||'').toUpperCase())){ const g=rcGrp(q.pos); sr[g]=(sr[g]||0)+1; } }));
    const cm={}; live.forEach(p=>{ const g=rcGrp(p.pos); cm[g]=(cm[g]||0)+1; });
    const groups=RC_ORDER.filter(g=>(sr[g]||0)+(cm[g]||0)>0);
    html+='<div class="sec"><h2>Filling the roster</h2><span class="muted">seniors on this year’s two-deep vs. '+esc(String(y))+' commits</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th>Group</th><th class="r">Seniors on the two-deep</th><th class="r">Commits</th><th>Read</th></tr></thead><tbody>'
      +groups.map(g=>{ const s=sr[g]||0, k=cm[g]||0; const read=g==='ATH'?'<span class="rx-pill even">position to be set</span>':k>=s?'<span class="rx-pill ok">covered</span>':k===s-1?'<span class="rx-pill even">one short</span>':'<span class="rx-pill thin">'+(s-k)+' short</span>'; return '<tr><td><b>'+esc(g)+'</b></td><td class="r">'+s+'</td><td class="r">'+k+'</td><td>'+read+'</td></tr>'; }).join('')
      +'</tbody></table></div><div class="mini dim" style="margin-top:8px">Seniors are players listed as seniors or graduate students on the current two-deep; some may still have a year left. Transfers and walk-ons fill spots too, so “short” means recruiting has more to do there, not that the position will be empty.</div>';
  }
  return html; }
function portalYears(){ const P=RCLASS&&RCLASS.portal; return P&&P.years?Object.keys(P.years).sort().reverse():[]; }
function renderPortal(yr){ setNav('transfers'); const P=RCLASS.portal, team=RCLASS.team||'BYU'; const ys=portalYears(); const y=ys.includes(yr)?yr:ys[0];
  const D=P.years[y]||{in:[],out:[]}, R=(P.ranks||{})[y]; const back=backBar('#/team/'+enc(team));
  const ins=D.in||[], outs=D.out||[]; const b12=R?(R.big12||[]).slice().sort((a,b)=>(a.rank||999)-(b.rank||999)):[]; const me=b12.find(r=>r.team===team); const b12i=me?b12.indexOf(me)+1:0;
  const curY=String(new Date().getFullYear()), thisSeason=String(y)===curY;
  const avgIn=rcAvg(ins,'rating'), avgOut=rcAvg(outs,'rating'); const hi=l=>l.filter(p=>(p.stars||0)>=4).length; const landed=outs.filter(p=>p.to).length, stayed=outs.filter(p=>p.withdrawn).length;
  const levels=transferRows(); const dn=levels.filter(r=>r.dir==='down').length, upn=levels.filter(r=>r.dir==='up').length; const net=ins.length-outs.length;
  let html=back+'<div class="page-head"><div><div class="eyebrow">Transfer portal</div><h1>'+esc(team)+' in the portal · '+esc(String(y))+'</h1><div class="sub">Who came to '+esc(team)+' through the portal and who left: On3’s industry transfer ratings, where each player came from or went, how he is playing this season, and how the haul compares with the rest of the Big 12.</div></div></div>';
  html+='<div class="toolbar"><div class="seg"><a href="#/portal">The wire</a><a href="#/transfers/byu" class="on">'+esc(team)+' portal history</a><a href="#/transfers/down">Down from FBS ('+dn+')</a><a href="#/transfers/up">Up from FCS ('+upn+')</a></div>'+(ys.length>1?'<div class="seg">'+ys.map(v=>'<a href="#/transfers/byu/'+v+'" class="'+(v===y?'on':'')+'">'+v+' cycle</a>').join('')+'</div>':'')+'</div>';
  html+='<div class="grid g6">'+tile('National rank', me&&me.rank?'No. '+me.rank:'—', R?'of '+R.teams+' ranked portal classes':'On3 portal ranking')+tile('Big 12 rank', b12i?'No. '+b12i:'—', b12.length?'of '+b12.length+' Big 12 teams':'')
    +tile('Players in', String(ins.length), avgIn?'average rating '+num1(avgIn):'committed to '+esc(team))+tile('Players out', String(outs.length), landed+' found new schools'+(stayed?', '+stayed+' withdrew':''))
    +tile('Net', (net>0?'+':'')+net, net>0?'more in than out':net<0?'more out than in':'even')+tile('4-star and up', hi(ins)+' in · '+hi(outs)+' out', avgIn&&avgOut?'arrivals rate '+num1(Math.abs(avgIn-avgOut))+(avgIn>=avgOut?' higher':' lower')+' than departures':'')+'</div>';
  const prod=(tn,p)=>{ if(!tn||!T[tn]||rcGrp(p.pos)==='OL') return '<span class="dim">—</span>'; /* linemen have no box-score line */ const s=seasonProd(tn,p.name,p.pos); return s?'<b>'+esc(s)+'</b>':'<span class="dim">no stats yet</span>'; };
  const row=(p,dir)=>{ const ot=dir==='out'&&p.to?T[norm(p.to)]:null; const where=dir==='in'?rcTeam(p.from):(p.to?rcTeam(p.to):(p.withdrawn?'<span class="pill line">withdrew</span>':'<span class="dim">no school yet</span>'));
    return '<tr><td><b>'+esc(p.name||'')+'</b><div class="mini dim">'+[p.ht,p.wt?p.wt+' lb':''].filter(Boolean).map(esc).join(' · ')+'</div></td><td>'+esc(p.pos||'—')+'</td><td>'+rcStars(p.stars)+'</td><td class="r">'+(p.rating!=null?num1(p.rating):'—')+(p.nat?'<div class="mini dim">#'+p.nat+'</div>':'')+'</td><td>'+where+'</td><td class="dim">'+esc(rcDate(dir==='in'?p.committed:p.entered))+'</td>'+(thisSeason?'<td class="small">'+prod(dir==='in'?team:(ot?ot.name:''),p)+'</td>':'')+'</tr>'; };
  const head=dir=>'<thead><tr><th>Player</th><th>Pos</th><th>Stars</th><th class="r">Rating</th><th>'+(dir==='in'?'From':'Now at')+'</th><th>'+(dir==='in'?'Committed':'Entered')+'</th>'+(thisSeason?'<th>'+esc(curY)+' so far</th>':'')+'</tr></thead>';
  html+='<div class="sec"><h2>Coming in</h2><span class="muted">'+ins.length+' player'+(ins.length===1?'':'s')+', best-rated first</span></div>'+(ins.length?'<div class="tblwrap"><table class="tbl">'+head('in')+'<tbody>'+ins.map(p=>row(p,'in')).join('')+'</tbody></table></div>':'<div class="note">No incoming transfers in this cycle.</div>');
  html+='<div class="sec"><h2>Going out</h2><span class="muted">'+outs.length+' player'+(outs.length===1?'':'s')+'</span></div>'+(outs.length?'<div class="tblwrap"><table class="tbl">'+head('out')+'<tbody>'+outs.map(p=>row(p,'out')).join('')+'</tbody></table></div>':'<div class="note">Nobody left through the portal in this cycle.</div>');
  const gIn={}, gOut={}; ins.forEach(p=>{ const g=rcGrp(p.pos); gIn[g]=(gIn[g]||0)+1; }); outs.forEach(p=>{ const g=rcGrp(p.pos); gOut[g]=(gOut[g]||0)+1; });
  const groups=RC_ORDER.filter(g=>gIn[g]||gOut[g]);
  const lvl=nm=>{ const t=T[norm(nm||'')]; if(!t) return 'Other'; if(t.level==='FCS') return 'FCS'; return (P4.has(t.conf)||t.conf==='Ind')?'Power 4':'Group of 5'; };
  const src={}; ins.forEach(p=>{ const k=lvl(p.from); src[k]=(src[k]||0)+1; });
  const dest={}; outs.forEach(p=>{ const k=!p.to?(p.withdrawn?'Withdrew':'No school yet'):lvl(p.to); dest[k]=(dest[k]||0)+1; });
  const chips=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([k,v])=>'<span class="rc-chip"><b>'+v+'</b> '+esc(k)+'</span>').join('');
  html+='<div class="grid g3" style="margin-top:14px"><div class="card"><div class="hd"><h3>Position by position</h3></div><div class="bd">'+(groups.map(g=>{ const a=gIn[g]||0, b=gOut[g]||0, d=a-b; return '<div class="rc-late"><span><b>'+esc(g)+'</b> <span class="dim">'+a+' in · '+b+' out</span></span><span class="rx-pill '+(d>0?'ok':d<0?'thin':'even')+'">'+(d>0?'+':'')+d+'</span></div>'; }).join('')||'<span class="dim">—</span>')+'</div></div>'
    +'<div class="card"><div class="hd"><h3>Where arrivals came from</h3></div><div class="bd rc-chips">'+(chips(src)||'<span class="dim">—</span>')+'</div></div>'
    +'<div class="card"><div class="hd"><h3>Where departures went</h3></div><div class="bd rc-chips">'+(chips(dest)||'<span class="dim">—</span>')+'</div></div></div>';
  if(b12.length){ html+='<div class="sec"><h2>The Big 12 portal race</h2><span class="muted">'+esc(String(y))+' cycle · On3 industry portal ranking</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th class="c">Big 12</th><th>Team</th><th class="r">National</th><th class="r">In</th><th class="r">Out</th><th class="r">Net</th><th class="r">Avg in</th><th class="r">4★+ in</th></tr></thead><tbody>'
    +b12.map((r,i)=>'<tr class="'+(r.team===team?'hl':'')+'"><td class="c"><b>'+(i+1)+'</b></td><td>'+rcTeam(r.team)+'</td><td class="r">'+(r.rank?'No. '+r.rank:'—')+'</td><td class="r">'+(r.in!=null?r.in:'—')+'</td><td class="r">'+(r.out!=null?r.out:'—')+'</td><td class="r">'+(r.in!=null&&r.out!=null?((r.in-r.out>0?'+':'')+(r.in-r.out)):'—')+'</td><td class="r">'+(r.avgIn!=null?num1(r.avgIn):'—')+'</td><td class="r">'+((r.s4in||0)+(r.s5in||0))+'</td></tr>').join('')+'</tbody></table></div>';
    if((R.top||[]).length) html+='<div class="mini dim" style="margin-top:8px">Top of the country: '+R.top.slice(0,5).map(r=>'No. '+r.rank+' '+esc(r.team)).join(' · ')+'.'+(R.entered?' Nationally, '+R.entered.toLocaleString()+' players entered the portal in this cycle'+(R.committedPct!=null?' and '+Math.round(R.committedPct)+'% of them have found a new school':'')+'.':'')+'</div>'; }
  html+='<div class="mini dim" style="margin-top:12px">Source: On3’s industry portal data (On3, 247Sports, ESPN and Rivals); ratings are transfer ratings. '+(thisSeason?'The “so far” column is production this season from the box scores on this site, at '+esc(team)+' for arrivals and at the new school for departures. ':'')+'Updated '+esc(RCLASS.updated||'')+' MT.</div>';
  view.innerHTML=html; }
function renderRecruiting(yr){ setNav('recruiting'); const ys=recruitYears(); const team=(RCLASS&&RCLASS.team)||'BYU'; const back=backBar('#/team/'+enc(team));
  if(!ys.length){ view.innerHTML=back+'<div class="note">Recruiting data is not loaded yet. It refreshes a couple of times a day.</div>'; return; }
  const y=ys.includes(yr)?yr:ys[0], c=RCLASS.years[y]; const live=c.players.filter(p=>!p.decommitted), gone=c.players.filter(p=>p.decommitted);
  const was=(cur,prev)=>cur&&prev&&cur!==prev?(cur<prev?'up from No. '+prev:'was No. '+prev):'';
  let html=back+'<div class="page-head"><div><div class="eyebrow">Recruiting tracker</div><h1>'+esc(team)+' · class of '+y+'</h1><div class="sub">Every commitment with its star rating and the On3, 247Sports and ESPN rankings side by side. The class rank is On3’s industry ranking, which blends all of the services.</div></div></div>';
  if(ys.length>1) html+='<div class="seg" style="margin:0 0 14px">'+ys.map(v=>'<a class="'+(v===y?'on':'')+'" href="#/recruiting/'+v+'">Class of '+v+'</a>').join(' ')+'</div>';
  html+='<div class="grid g6">'+tile('Commits', String(c.commits||live.length), gone.length?gone.length+' decommitted':'committed to '+esc(team))+tile('National rank', c.natRank?'No. '+c.natRank:'—', was(c.natRank,c.natPrev)||'industry ranking')+tile(esc(c.conf||'Conference')+' rank', c.confRank?'No. '+c.confRank:'—', was(c.confRank,c.confPrev)||'in the conference')
    +tile('Class score', c.score!=null?num1(c.score):'—', 'average industry rating')+tile('Blue chips', c.blueChips!=null?Math.round(c.blueChips)+'%':'—', '4- and 5-star commits')+tile('In-state', c.inState!=null?Math.round(c.inState)+'%':'—', c.miles?'commits average '+c.miles.toLocaleString()+' miles from campus':'from '+esc(team==='BYU'?'Utah':'home'))+'</div>';
  const cnt=k=>{ const o={}; live.forEach(p=>{ const v=p[k]||'?'; o[v]=(o[v]||0)+1; }); return Object.entries(o).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])); };
  const latest=live.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,4);
  html+='<div class="grid g3" style="margin-top:14px"><div class="card"><div class="hd"><h3>By position</h3></div><div class="bd rc-chips">'+cnt('pos').map(([k,n])=>'<span class="rc-chip"><b>'+n+'</b> '+esc(k)+'</span>').join('')+'</div></div>'
    +'<div class="card"><div class="hd"><h3>Home states</h3></div><div class="bd rc-chips">'+cnt('state').map(([k,n])=>'<span class="rc-chip"><b>'+n+'</b> '+esc(k)+'</span>').join('')+'</div></div>'
    +'<div class="card"><div class="hd"><h3>Latest commits</h3></div><div class="bd">'+latest.map(p=>'<div class="rc-late"><span>'+esc(p.name)+' <span class="dim">'+esc(p.pos||'')+'</span></span><span class="dim">'+esc(rcDate(p.date))+'</span></div>').join('')+'</div></div></div>';
  const svc=(p,k)=>{ const s=p.svc&&p.svc[k]; if(!s||(s.rating==null&&s.stars==null)) return '<td class="num dim">—</td>'; return '<td class="num">'+(s.stars?s.stars+'★':'')+(s.rank?' <span class="dim">#'+s.rank+'</span>':'')+(s.rating!=null?'<div class="mini dim">'+num1(s.rating)+'</div>':'')+'</td>'; };
  html+='<div class="sec"><h2>The commits</h2><span class="muted">best-rated first</span></div><div class="tblwrap"><table class="tbl rc-tbl"><thead><tr><th>Player</th><th>Stars</th><th class="num">Rating</th><th class="num">National</th><th class="num">Position</th><th class="num">247</th><th class="num">ESPN</th><th class="num">On3</th><th>Committed</th></tr></thead><tbody>'
    +live.map(p=>'<tr><td><div class="rc-n"><b>'+esc(p.name)+'</b> <span class="rc-pos">'+esc(p.pos||'')+'</span></div><div class="mini dim">'+[p.ht, p.wt?p.wt+' lb':'', p.hs?esc(p.hs)+(p.city?' ('+esc(p.city)+(p.state?', '+esc(p.state):'')+')':''):''].filter(Boolean).join(' · ')+'</div></td>'
      +'<td>'+rcStars(p.stars)+'</td><td class="num">'+(p.rating!=null?num1(p.rating):'—')+'</td><td class="num">'+(p.nat?'#'+p.nat:'—')+'</td><td class="num">'+(p.posRank?'#'+p.posRank+' <span class="dim">'+esc(p.pos||'')+'</span>':'—')+'</td>'+svc(p,'247')+svc(p,'espn')+svc(p,'on3')+'<td class="dim">'+esc(rcDate(p.date))+'</td></tr>').join('')
    +'</tbody></table></div>';
  html+=rcExtrasHTML(y,c,live,team); /* patch121 */
  if(gone.length) html+='<div class="sec"><h2>Decommitted</h2></div><div class="card"><div class="bd">'+gone.map(p=>'<div class="rc-late"><span>'+esc(p.name)+' <span class="dim">'+esc(p.pos||'')+(p.stars?' · '+p.stars+'★':'')+'</span></span><span class="dim">'+esc(rcDate(p.decommitted))+'</span></div>').join('')+'</div></div>';
  html+='<div class="mini dim" style="margin-top:12px">Source: '+esc(RCLASS.source||'On3')+'. Updated '+esc(RCLASS.updated||'')+' MT; refreshed about twice a day. National and position ranks are the industry consensus.</div>';
  view.innerHTML=html; }
/* ---------- injury reports (patch89) ---------- */
function injCls(s){ s=s||''; return /out|suspend|season/i.test(s)?'out':/doubt/i.test(s)?'doubt':/quest|uncertain|day.to.day|game.time|unclear/i.test(s)?'quest':/probable|likely|back|return|practic|available/i.test(s)?'likely':'info'; }
function injRank(s,c){ return ({out:0,doubt:1,quest:2,info:3,likely:4})[c||injCls(s)]; }
function injPill(st,cls){ return '<span class="ij-st ij-'+(cls||injCls(st))+'">'+esc(st||'—')+'</span>'; }
function injSrc(list){ return (list||[]).map(s=>(s.u?'<a href="'+esc(s.u)+'" target="_blank" rel="noopener">'+esc(s.t)+'</a>':esc(s.t))+(s.d?' <span class="dim">'+esc(s.d)+'</span>':'')).join(' · '); }
function injFeatRows(F,full){ return (F.players||[]).slice().sort((a,b)=>injRank(a.status,a.cls)-injRank(b.status,b.cls)).map(p=>{ const sp=String(p.status||'').split(/\s+[-\u2013]\s+/); const head=sp[0], more=sp.slice(1).join(' - '); /* 12-05: "Unclear - out on the last report" made a tall, cramped pill: the pill keeps the first word, the rest goes under the name */ return '<div class="ij-p"><div class="ij-h">'+injPill(head,p.cls||injCls(p.status))+'<span class="ij-who"><b>'+esc(p.name)+'</b><span class="dim">'+(p.num?'#'+esc(p.num)+' ':'')+esc(p.pos||'')+'</span>'+(more?'<span class="ij-more">'+esc(more.charAt(0).toUpperCase()+more.slice(1))+'</span>':'')+'</span></div>'
  +(full?(p.note?'<div class="ij-n">'+esc(p.note)+'</div>':'')+(p.history?'<div class="ij-hist">Official report: '+esc(p.history)+'</div>':'')+(p.src&&p.src.length?'<div class="ij-src">Source: '+injSrc(p.src)+'</div>':''):'')+'</div>'; }).join(''); }
function injCoversRows(name,max){ const L=(INJC[name]||[]).slice().sort((a,b)=>injRank(a.st)-injRank(b.st)); return L.slice(0,max||999).map(x=>'<div class="ij-p ij-c"><div class="ij-h">'+injPill(x.st+(x.det&&!/^undisclosed$/i.test(x.det)?' · '+x.det:''),injCls(x.st))+'<span class="ij-who"><b>'+esc(x.n)+'</b><span class="dim">'+esc(x.pos)+(x.d?' · listed '+esc(x.d):'')+'</span></span></div></div>').join(''); }
function injuryCardHTML(g){ const sides=[team(g.away),team(g.home)].filter(t=>t&&!t.other&&!t.tbd).sort((x,y)=>(y.name==='BYU')-(x.name==='BYU')); const feat=t=>INJF.teams&&INJF.teams[t.name];
  const parts=sides.map(t=>{ const F=feat(t); if(F) return '<div class="dteam">'+chip(t.name,{norank:true})+' <span class="ij-tag ok">verified</span></div>'+(F.summary?'<p class="ij-sum">'+esc(F.summary)+'</p>':'')+injFeatRows(F,false);
    const L=INJC_STALE?null:INJC[t.name]; if(L&&L.length) return '<div class="dteam">'+chip(t.name,{norank:true})+' <span class="ij-tag">unofficial</span></div>'+injCoversRows(t.name,8)+(L.length>8?'<div class="mini dim">+'+(L.length-8)+' more on the injuries page</div>':''); return ''; }).filter(Boolean);
  if(!parts.length) return '';
  return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Injury report</h3><a class="mini" href="#/injuries'+(sides.some(feat)?'':'/'+enc(sides[0].name))+'">Full report ›</a></div><div class="bd">'+parts.join('')+'<div class="mini dim" style="margin-top:10px">Verified: official availability reports and what the coach said, with sources. Unofficial: Covers’ injury feed.</div></div></div>'; }
function injTeaserHTML(name){ const F=INJF.teams&&INJF.teams[name];
  if(F) { const out=(F.players||[]).filter(p=>(p.cls||injCls(p.status))==='out').length; return '<div class="sec"><h2>Injury report</h2><span class="muted">verified · updated '+esc(INJF.updated||'')+'</span></div><a class="card ij-teaser" href="#/injuries"><div class="bd">'+(F.summary?'<p class="ij-sum" style="margin-top:0">'+esc(F.summary)+'</p>':'')+injFeatRows(F,false)+'<div class="rc-go">'+(out?out+' ruled out · ':'')+'Open the full injury report ›</div></div></a>'; }
  const L=INJC_STALE?null:INJC[name]; if(!L||!L.length) return '';
  return '<div class="sec"><h2>Injury report</h2><span class="muted">unofficial · Covers</span></div><a class="card ij-teaser" href="#/injuries/'+enc(name)+'"><div class="bd">'+injCoversRows(name,6)+'<div class="rc-go">'+(L.length>6?'See all '+L.length+' ›':'Open the injury page ›')+'</div></div></a>'; }
/* ---------- BYU penalty tracker #/flags (2026-12-03, Jamo: build the penalty analysis into the BYU hub) ----------
   All numbers are the hub's own, from ESPN box scores (every FBS team, this season) and ESPN play-by-play for BYU
   (byu_flags.json this season, byu_flags_hist.json for 2016-2025; cfb-hub/fetch_byu_flags.pl). A game where the feed
   lists no penalties for either team (BYU at Kansas, Nov 21) is left out of every per-game number, for both teams.
   Kinds and situations come from the play-by-play, which catches 85-100% of the box-score flags in older seasons, so
   those are shown as shares of the box-score total. */
const BYUF = loadJSON('d-byuflags') || {games: [], rows: []};
const BYUFH = loadJSON('d-byuflagsh') || {seasons: {}};
const FL_KIND = [['pre', 'Before the snap', 'false start, offside, delay, illegal formation or shift'], ['hold', 'Holding', ''], ['pi', 'Pass interference', ''], ['pf', 'Personal fouls', 'roughness, roughing, targeting, face mask, unsportsmanlike'], ['oth', 'Everything else', '']];
const flPg = (n, g) => g ? n / g : 0;
const flN2 = x => (Math.round((+x || 0) * 100) / 100).toFixed(2);
/* every FBS team's accepted penalties and yards per game this season, from the box scores */
function flLeague(){ if (flLeague.c) return flLeague.c; const out = {};
  FBS.forEach(t => { let g = 0, p = 0, y = 0, op = 0; (BOX_BY_TEAM[t.name] || []).forEach(b => { const s = boxSide(b, t.name); if (!s) return; const ts = b.team[s] || {}, os = b.team[s === 'H' ? 'A' : 'H'] || {};
      if (!ts.totalYards && !os.totalYards) return; const a = bfrac(ts.totalPenaltiesYards), o = bfrac(os.totalPenaltiesYards); if (!(a[0] || o[0])) return; g++; p += a[0]; y += a[1]; op += o[0]; });
    if (g) out[t.name] = {t, g, p, y, op, pg: p / g, yg: y / g, opg: op / g}; });
  const L = Object.values(out); const rk = (k) => { L.slice().sort((a, b) => a[k] - b[k]).forEach((x, i) => { x[k + 'R'] = i + 1; }); }; rk('pg'); rk('yg');
  return flLeague.c = {by: out, list: L, n: L.length}; }
const flOrd = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({1: 'st', 2: 'nd', 3: 'rd'}[n % 10] || 'th'));
/* a season's numbers for BYU from one of the flag files */
function flSeason(S){ const games = (S.games || []).filter(g => g.bp != null && (g.bp || g.op)); const ids = new Set(games.map(g => g.id));
  const rows = (S.rows || []).filter(r => ids.has(r.g)); const mine = rows.filter(r => r.w === 'BYU');
  const bp = games.reduce((s, g) => s + g.bp, 0), by = games.reduce((s, g) => s + (g.by || 0), 0), op = games.reduce((s, g) => s + (g.op || 0), 0);
  const kinds = {}; mine.forEach(r => { kinds[r.k] = (kinds[r.k] || 0) + 1; }); const sides = {}; mine.forEach(r => { sides[r.s] = (sides[r.s] || 0) + 1; });
  const close = mine.filter(r => r.q >= 4 && Math.abs(r.m) <= 8).length, fs = mine.filter(r => /false start/i.test(r.n)).length;
  return {g: games.length, bp, by, op, pg: flPg(bp, games.length), yg: flPg(by, games.length), opg: flPg(op, games.length), seen: mine.length, kinds, sides, close, fs, games, mine}; }
/* per game for a slice of the play-by-play, scaled to the box-score total (older seasons miss a few flags in the feed) */
const flScaled = (S, n) => S.seen ? n / S.seen * S.pg : 0;
function flBar(v, max, cls){ return '<span class="fl-bar' + (cls ? ' ' + cls : '') + '"><i style="width:' + Math.max(2, Math.round(v / max * 100)) + '%"></i></span>'; }
function renderFlags(){ setNav('flags'); const L = flLeague(); const me = L.by['BYU']; const cur = flSeason(BYUF);
  const H = Object.keys(BYUFH.seasons || {}).sort().map(y => Object.assign({y: +y}, flSeason(BYUFH.seasons[y]))).filter(s => s.g);
  const era = H.reduce((a, s) => ({g: a.g + s.g, bp: a.bp + s.bp, seen: a.seen + s.seen, kinds: Object.keys(s.kinds).reduce((k, x) => (k[x] = (k[x] || 0) + s.kinds[x] * s.bp / s.seen, k), a.kinds), sides: Object.keys(s.sides).reduce((k, x) => (k[x] = (k[x] || 0) + s.sides[x] * s.bp / s.seen, k), a.sides), close: a.close + s.close * s.bp / s.seen, fs: a.fs + s.fs * s.bp / s.seen}), {g: 0, bp: 0, seen: 0, kinds: {}, sides: {}, close: 0, fs: 0});
  const eraPg = flPg(era.bp, era.g);
  let html = '<div class="page-head"><div><div class="eyebrow">' + chip('BYU', {norank: true}) + ' · penalties</div><h1>BYU penalty tracker</h1><div class="sub">Every accepted flag on BYU this season, against the rest of FBS, the Playoff field and every season since 2016, from ESPN box scores and play-by-play. ' + (BYUF.none && BYUF.none.length ? 'The feed lists no penalties for either team on ' + BYUF.none.map(d => esc(fmtDate(d))).join(', ') + ', so that game is left out of the per-game numbers.' : '') + '</div></div></div>';
  if (!me || !cur.g) { view.innerHTML = html + '<div class="note">No penalty data yet.</div>'; return; }
  const b12 = L.list.filter(x => x.t.conf === 'Big 12').sort((a, b) => a.pg - b.pg); const b12r = b12.findIndex(x => x.t.name === 'BYU') + 1;
  const best = H.concat([{y: 2026, pg: cur.pg}]).sort((a, b) => a.pg - b.pg);
  html += '<div class="grid g4">' + tile('Flags per game', flN2(cur.pg), flOrd(me.pgR) + ' fewest of ' + L.n + ' FBS teams') + tile('Penalty yards per game', num1(cur.yg), flOrd(me.ygR) + ' fewest in FBS')
    + tile('Opponents per game', flN2(cur.opg), (cur.pg - cur.opg >= 0 ? '+' : '') + flN2(cur.pg - cur.opg) + ' a game for BYU') + tile('In the Big 12', flOrd(b12r) + ' of ' + b12.length, 'fewest flags per game') + '</div>';
  /* the Sitake era */
  if (H.length) { const all = H.concat([Object.assign({y: 2026}, cur)]); const mx = Math.max(...all.map(s => s.pg));
    html += '<div class="sec"><h2>Every season since 2016</h2><span class="muted">accepted penalties per game, box scores · Kalani Sitake’s tenure</span></div><div class="card"><div class="bd"><div class="fl-years">'
      + all.map(s => '<div class="fl-yr' + (s.y === 2026 ? ' now' : '') + '"><span class="fl-y">' + s.y + '</span>' + flBar(s.pg, mx, s.y === 2026 ? 'gold' : '') + '<b>' + flN2(s.pg) + '</b><span class="dim">' + s.g + ' g</span></div>').join('') + '</div>'
      + '<p class="mini" style="margin-top:8px">2016-2025 average: <b>' + flN2(eraPg) + '</b> a game. Cleanest: <b>' + best[0].y + '</b> (' + flN2(best[0].pg) + '). Most: <b>' + best[best.length - 1].y + '</b> (' + flN2(best[best.length - 1].pg) + ')' + (best[best.length - 1].y === 2026 ? '' : '; 2026 is ' + flOrd(best.findIndex(s => s.y === 2026) + 1) + ' cleanest of ' + best.length) + '.</p></div></div>'; }
  /* where 2026 lands nationally */
  const pgs = L.list.map(x => x.pg).sort((a, b) => a - b); const q = f => pgs[Math.min(pgs.length - 1, Math.floor(f * (pgs.length - 1)))]; const avg = pgs.reduce((s, v) => s + v, 0) / pgs.length;
  const least = L.list.slice().sort((a, b) => a.pg - b.pg).slice(0, 3), most = L.list.slice().sort((a, b) => b.pg - a.pg).slice(0, 3);
  html += '<div class="sec"><h2>Where 2026 lands</h2><span class="muted">all ' + L.n + ' FBS teams, accepted penalties per game</span></div><div class="grid g2"><div class="card"><div class="bd">'
    + '<p class="fl-p">FBS average <b>' + flN2(avg) + '</b>; the middle half of FBS sits between <b>' + flN2(q(.25)) + '</b> and <b>' + flN2(q(.75)) + '</b>. BYU’s ' + flN2(me.pg) + ' is ' + (me.pg < q(.25) ? 'among the cleanest in the country' : me.pg > q(.75) ? 'among the most penalized in the country' : 'inside that middle band') + '.</p>'
    + '<div class="fl-ext"><div><div class="eyebrow">Fewest</div>' + least.map(x => '<div>' + chip(x.t.name, {short: true, norank: true}) + ' <b>' + flN2(x.pg) + '</b></div>').join('') + '</div><div><div class="eyebrow">Most</div>' + most.map(x => '<div>' + chip(x.t.name, {short: true, norank: true}) + ' <b>' + flN2(x.pg) + '</b></div>').join('') + '</div></div></div></div>'
    + '<div class="card"><div class="hd"><h3>Big 12</h3><span class="mini">fewest flags first</span></div><div class="bd"><table class="tbl"><tbody>' + b12.map((x, i) => '<tr' + (x.t.name === 'BYU' ? ' class="hl"' : '') + '><td class="r">' + (i + 1) + '</td><td>' + chip(x.t.name, {short: true, norank: true}) + '</td><td class="r"><b>' + flN2(x.pg) + '</b></td><td class="r dim">' + num1(x.yg) + ' yds</td></tr>').join('') + '</tbody></table></div></div></div>';
  /* the Playoff field */
  const cfp = Object.keys(POLLS.CFP.ranks || {}).map(n => ({n, r: POLLS.CFP.ranks[n], x: L.by[n]})).filter(o => o.x && o.r <= 12).sort((a, b) => a.r - b.r);
  if (cfp.length >= 8) { const fa = cfp.reduce((s, o) => s + o.x.pg, 0) / cfp.length; const inField = cfp.slice().sort((a, b) => a.x.pg - b.x.pg); const mine = inField.findIndex(o => o.n === 'BYU');
    html += '<div class="sec"><h2>Against the Playoff field</h2><span class="muted">the committee’s top 12' + (POLLS.CFP.week ? ' (' + esc(POLLS.CFP.week) + ')' : '') + ' · average ' + flN2(fa) + ' a game' + (mine >= 0 ? ' · BYU ' + flOrd(mine + 1) + ' fewest of ' + cfp.length : '') + '</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th class="r">CFP</th><th>Team</th><th class="r">Flags / game</th><th class="r">FBS rank</th><th class="r">Yards / game</th></tr></thead><tbody>'
      + cfp.map(o => '<tr' + (o.n === 'BYU' ? ' class="hl"' : '') + '><td class="r">' + o.r + '</td><td>' + chip(o.n, {short: true, norank: true}) + ' <span class="dim">' + recStr(o.n) + '</span></td><td class="r"><b>' + flN2(o.x.pg) + '</b></td><td class="r">' + flOrd(o.x.pgR) + '</td><td class="r dim">' + num1(o.x.yg) + '</td></tr>').join('') + '</tbody></table></div>'; }
  /* what kind of flags */
  if (cur.seen && era.seen) { const k2026 = k => flScaled(cur, cur.kinds[k] || 0), kEra = k => flPg(era.kinds[k] || 0, era.g);
    const rows = FL_KIND.map(([k, l, d]) => ({k, l, d, a: k2026(k), b: kEra(k)})); const mx = Math.max(...rows.map(r => Math.max(r.a, r.b)), 0.1);
    const st = flScaled(cur, cur.sides.S || 0), stE = flPg(era.sides.S || 0, era.g), fsN = flScaled(cur, cur.fs), fsE = flPg(era.fs, era.g);
    html += '<div class="sec"><h2>What kind of flags</h2><span class="muted">per game, 2026 against BYU’s 2016-2025 average · from the play-by-play</span></div><div class="card"><div class="bd">'
      + rows.map(r => '<div class="fl-k"><div class="fl-kl"><b>' + r.l + '</b>' + (r.d ? '<span class="dim">' + r.d + '</span>' : '') + '</div><div class="fl-kb"><div>' + flBar(r.a, mx, 'gold') + '<b>' + flN2(r.a) + '</b> <span class="dim">2026</span></div><div>' + flBar(r.b, mx) + '<b>' + flN2(r.b) + '</b> <span class="dim">2016-25</span></div></div><div class="fl-kd ' + (r.a - r.b > 0.25 ? 'up' : r.a - r.b < -0.25 ? 'dn' : '') + '">' + (r.a - r.b >= 0 ? '+' : '') + flN2(r.a - r.b) + '</div></div>').join('')
      + '<p class="mini" style="margin-top:10px">False starts: <b>' + flN2(fsN) + '</b> a game (2016-25: ' + flN2(fsE) + '). On kicks and punts: <b>' + Math.round(cur.sides.S || 0) + '</b> flags in ' + cur.g + ' games (' + flN2(st) + ' a game; 2016-25: ' + flN2(stE) + '). Offense ' + (cur.sides.O || 0) + ', defense ' + (cur.sides.D || 0) + ', special teams ' + (cur.sides.S || 0) + '.</p></div></div>';
    /* when */
    const closeShare = cur.seen ? cur.close / cur.seen : 0, closeShareE = era.bp ? era.close / era.bp : 0;
    html += '<div class="sec"><h2>When they happen</h2><span class="muted">“close and late” = 4th quarter or overtime, within 8 points</span></div><div class="grid g3">'
      + tile('Close and late', String(cur.close), Math.round(closeShare * 100) + '% of BYU’s flags (2016-25: ' + Math.round(closeShareE * 100) + '%)') + tile('Everything else', String(cur.seen - cur.close), flN2(flScaled(cur, cur.seen - cur.close)) + ' a game')
      + tile('On first down', String(cur.mine.filter(r => r.dn === 1).length), 'first-and-10 turned into first-and-15 or worse') + '</div>'; }
  /* game by game */
  const gm = (BYUF.games || []).slice().sort((a, b) => a.d < b.d ? -1 : 1); const gmx = Math.max(...gm.map(g => Math.max(g.bp || 0, g.op || 0)), 1);
  html += '<div class="sec"><h2>Game by game</h2><span class="muted">accepted flags and yards · BYU in gold</span></div><div class="tblwrap"><table class="tbl fl-gm"><thead><tr><th>Date</th><th>Opponent</th><th>Result</th><th>BYU</th><th>Opponent</th></tr></thead><tbody>'
    + gm.map(g => { const gap = !(g.bp || g.op); const w = g.bs > g.os; return '<tr><td class="nw dim">' + esc(fmtDate(g.d)) + '</td><td class="nw">' + (g.h ? 'vs ' : 'at ') + esc(g.o) + '</td><td class="nw"><b style="color:var(--' + (w ? 'good' : 'bad') + ')">' + (w ? 'W' : 'L') + '</b> ' + g.bs + '-' + g.os + '</td>'
      + (gap ? '<td colspan="2" class="dim">no penalties in the feed</td>' : '<td class="nw">' + flBar(g.bp, gmx, 'gold') + ' <b>' + g.bp + '</b><span class="dim">-' + g.by + '</span></td><td class="nw">' + flBar(g.op, gmx) + ' <b>' + g.op + '</b><span class="dim">-' + g.oy + '</span></td>') + '</tr>'; }).join('') + '</tbody></table></div>';
  html += '<div class="card fl-read"><div class="bd"><div class="eyebrow">Further reading</div><a href="https://cougconnect.com/premium-content/articles/byus-penalty-problem-isnt-a-crunch-time-problem/" target="_blank" rel="noopener">“BYU’s Penalty Problem Isn’t a Crunch-Time Problem” · CougConnect (subscribers) ›</a><div class="mini">A game-by-game review of BYU’s flags under Sitake, including what each kind of penalty has cost in win probability. The numbers on this page are the hub’s own, from ESPN.</div></div></div>';
  view.innerHTML = html; }
/* the BYU team page links here */
function flTeaserHTML(name){ if (name !== 'BYU') return ''; const L = flLeague(); const me = L.by.BYU; const cur = flSeason(BYUF); if (!me || !cur.g) return '';
  return '<a class="card fl-teaser" href="#/flags"><div class="bd"><div class="eyebrow">Penalty tracker</div><div><b>' + flN2(cur.pg) + '</b> flags a game · ' + flOrd(me.pgR) + ' fewest in FBS · opponents ' + flN2(cur.opg) + '</div><div class="rc-go">Every flag, by kind and situation, since 2016 ›</div></div></a>'; }
/* ---------- BYU portal tracker (2026-12-03, Jamo picked "Transfer portal tracker for BYU": who's in, who's out and where
   they went, with last season's stats). Adds to the team portal page (#/portal/team/BYU) for the hub's recruiting team:
   - On3's list for the current cycle (RCLASS.portal.years[cycle], fetch_recruiting.pl) is merged with the wire, so a move
     On3 has that the reporters' posts missed still shows (and the other way round);
   - Production on the move: last season's yards, touchdowns, tackles, sacks and interceptions leaving against arriving;
   - Where they went: every departure that has picked a school, grouped Power 4 / Group of 5 / FCS / below D-I;
   - Last year's class, one season later: the previous cycle's arrivals with their season at BYU, and its departures with
     where they ended up and how they played there.
   Stats are the hub's own box-score totals (plData), never estimates. */
function pbKey(team, name){ return (team || '') + '|' + dkey(name || ''); }
function pbStats(team, name){ let D; try{ D=plData(); }catch(x){ return null; } const p=D&&D.byId&&D.byId[pbKey(team, name)]; return p ? p.s || null : null; }
function pbLevel(t){ if(!t) return 'Below Division I'; if(t.level==='FCS') return 'FCS'; return (P4.has(t.conf)||t.conf==='Ind') ? 'Power 4' : 'Group of 5'; }
/* the current cycle for one team: the wire plus On3's list, one row per player */
function pbCycle(n){ const P=pwTeam(n); const out=P.out.map(e=>({name:e.name, pos:e.pos, status:e.status, to:e.tt?e.tt.name:null, from:n, date:e.status==='in'?e.date:(e.moved||e.date), src:e, oteam:n}));
  const inn=P.inn.map(e=>({name:e.name, pos:e.pos, status:'committed', to:n, from:e.t?e.t.name:(e.fromRaw||''), date:e.moved||e.date, src:e, oteam:e.t?e.t.name:null}));
  const cyc=String(PWIRE.cycle||''); const O=RCLASS&&RCLASS.team===n&&RCLASS.portal&&RCLASS.portal.years&&RCLASS.portal.years[cyc];
  if(O){ const has=(L,nm)=>L.some(x=>dkey(x.name)===dkey(nm));
    (O.out||[]).forEach(p=>{ if(has(out,p.name)) return; const tt=p.to?(ccHub(p.to)||T[norm(p.to)]||null):null; out.push({name:p.name, pos:p.pos, status:p.withdrawn?'back':(p.to?'committed':'in'), to:tt?tt.name:(p.to||null), from:n, date:p.withdrawn||p.committed||p.entered, on3:p, oteam:n}); });
    (O.in||[]).forEach(p=>{ if(has(inn,p.name)) return; const ft=p.from?(ccHub(p.from)||T[norm(p.from)]||null):null; inn.push({name:p.name, pos:p.pos, status:'committed', to:n, from:ft?ft.name:(p.from||''), date:p.committed, on3:p, oteam:ft?ft.name:null}); }); }
  return {out, inn, cyc}; }
const PB_CATS=[['Pass yards','py'],['Rush yards','ry'],['Receiving yards','xy'],['Touchdowns',s=>(s.ptd||0)+(s.rtd||0)+(s.xtd||0)],['Tackles','tkl'],['Sacks','dsk'],['Interceptions','dint']];
function pbSum(L, cat){ return L.reduce((a,r)=>{ const s=pbStats(r.oteam, r.name); if(!s) return a; const v=typeof cat==='function'?cat(s):(s[cat]||0); return a+(+v||0); }, 0); }
function pbProdHTML(C){ const out=C.out.filter(r=>r.status!=='back'), inn=C.inn; if(!out.length&&!inn.length) return '';
  const rows=PB_CATS.map(([l,k])=>({l, o:pbSum(out,k), i:pbSum(inn,k)})).filter(r=>r.o||r.i); if(!rows.length) return '';
  const f=v=>Math.round(v*10)%10?(Math.round(v*10)/10).toFixed(1):String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g,',');
  return '<div class="sec"><h2>Production on the move</h2><span class="muted">last season, from the box scores · leaving against arriving</span></div><div class="tblwrap"><table class="tbl pb-prod"><thead><tr><th>Stat</th><th class="r">Leaving</th><th class="r">Arriving</th><th class="r">Net</th></tr></thead><tbody>'
    +rows.map(r=>{ const d=r.i-r.o; return '<tr><td>'+esc(r.l)+'</td><td class="r">'+f(r.o)+'</td><td class="r">'+f(r.i)+'</td><td class="r"><b class="'+(d>0?'pos':d<0?'neg':'')+'">'+(d>0?'+':'')+f(d)+'</b></td></tr>'; }).join('')+'</tbody></table></div><div class="mini" style="margin-top:6px">Arrivals count what they did at their old school. Players who are staying put after entering are left out.</div>'; }
function pbWhereHTML(C){ const went=C.out.filter(r=>r.status==='committed'&&r.to); const back=C.out.filter(r=>r.status==='back'); const open=C.out.filter(r=>r.status==='in');
  if(!C.out.length) return ''; const by={}; went.forEach(r=>{ const lv=pbLevel(T[r.to]); (by[lv]=by[lv]||[]).push(r); });
  const ORD=['Power 4','Group of 5','FCS','Below Division I'];
  return '<div class="sec"><h2>Where they went</h2><span class="muted">'+went.length+' picked a new school · '+open.length+' still looking'+(back.length?' · '+back.length+' staying':'')+'</span></div><div class="grid g4 pb-where">'
    +ORD.filter(k=>by[k]).map(k=>'<div class="card"><div class="hd"><h3>'+k+'</h3><span class="mini">'+by[k].length+'</span></div><div class="bd">'+by[k].map(r=>'<div class="pb-w">'+(T[r.to]?chip(r.to,{norank:true,short:true}):esc(r.to))+' <span class="dim">'+esc(r.name)+(r.pos?' · '+esc(r.pos):'')+'</span></div>').join('')+'</div></div>').join('')
    +(open.length?'<div class="card"><div class="hd"><h3>Still looking</h3><span class="mini">'+open.length+'</span></div><div class="bd">'+open.map(r=>'<div class="pb-w"><b>'+esc(r.name)+'</b> <span class="dim">'+esc(r.pos||'')+'</span></div>').join('')+'</div></div>':'')+'</div>'; }
/* last cycle, one season later */
function pbLastHTML(n){ if(!(RCLASS&&RCLASS.team===n&&RCLASS.portal&&RCLASS.portal.years)) return ''; const cyc=+(PWIRE.cycle||0)-1; const D=RCLASS.portal.years[String(cyc)]; if(!D) return '';
  const line=(team,name)=>{ const s=pbStats(team,name); if(!s) return ''; const b=[]; if((s.pa||0)>=20) b.push(ccN(s.py)+' pass yds, '+(s.ptd||0)+' TD'); if((s.rc||0)>=15) b.push(ccN(s.ry)+' rush yds'+(s.rtd?', '+s.rtd+' TD':'')); if((s.xr||0)>=5) b.push(s.xr+' catches, '+ccN(s.xy)+' yds'+(s.xtd?', '+s.xtd+' TD':''));
    if((s.tkl||0)>=5) b.push(Math.round(s.tkl)+' tackles'+(s.dsk?', '+(Math.round(s.dsk*10)/10)+' sacks':'')+(s.dint?', '+s.dint+' INT':'')); return b.slice(0,2).join(' · '); };
  const role=(name)=>{ const d=DEPTH[n]; if(!d) return ''; for(const p of (d.depth||[])) { const i=(p.players||[]).findIndex(pl=>dkey(pl.n)===dkey(name)); if(i>=0) return (i===0?'starter':'backup')+' at '+String(p.pos).replace(/\d+$/,''); } return ''; };
  const ins=(D.in||[]), outs=(D.out||[]);
  const rowIn=p=>{ const l=line(n,p.name), r=role(p.name); return '<tr><td>'+playerLink(n,p.name)+'<div class="cm-sub">'+esc(p.pos||'')+(p.from?' · from '+esc(p.from):'')+'</div></td><td class="pw-prod">'+(l?esc(l):'<span class="dim">'+(rcGrp(p.pos)==='OL'?'linemen have no box-score line':'no box-score line')+'</span>')+'</td><td class="pw-prod">'+(r?esc(r):'<span class="dim">not on the two-deep</span>')+'</td></tr>'; };
  const rowOut=p=>{ const tt=p.to?(ccHub(p.to)||T[norm(p.to)]||null):null; const l=tt?line(tt.name,p.name):''; return '<tr><td><b>'+esc(p.name)+'</b><div class="cm-sub">'+esc(p.pos||'')+'</div></td><td>'+(p.withdrawn?'<span class="pill line">stayed</span>':tt?chip(tt.name,{norank:true,short:true}):p.to?esc(p.to):'<span class="dim">no school</span>')+'</td><td class="pw-prod">'+(l?esc(l):'<span class="dim">'+(tt?'no box-score line':'—')+'</span>')+'</td></tr>'; };
  return '<div class="sec"><h2>Last year’s class, one season later</h2><span class="muted">the '+cyc+' portal cycle · '+(+cyc)+' season stats from the box scores</span></div><div class="grid g2">'
    +'<div class="card"><div class="hd"><h3>Came to '+esc(n)+'</h3><span class="mini">'+ins.length+'</span></div><div class="tblwrap" style="border:0"><table class="tbl pw-tbl"><thead><tr><th>Player</th><th>'+cyc+' at '+esc(n)+'</th><th>Depth chart now</th></tr></thead><tbody>'+ins.map(rowIn).join('')+'</tbody></table></div></div>'
    +'<div class="card"><div class="hd"><h3>Left '+esc(n)+'</h3><span class="mini">'+outs.length+'</span></div><div class="tblwrap" style="border:0"><table class="tbl pw-tbl"><thead><tr><th>Player</th><th>Went to</th><th>'+cyc+' there</th></tr></thead><tbody>'+outs.map(rowOut).join('')+'</tbody></table></div></div></div>'
    +'<div class="mini" style="margin-top:6px">From On3’s portal list for '+cyc+'; the full ratings are on <a href="#/transfers/byu/'+cyc+'">'+esc(n)+'’s portal history</a>.</div>'; }
/* the team portal page: add the tracker sections for the hub's recruiting team */
{ const _rpt=renderPortalTeam; renderPortalTeam=function(name){ _rpt(name); const t=ccHub(name)||T[(SETTINGS.fav&&T[SETTINGS.fav])?SETTINGS.fav:'BYU']; if(!t||!(RCLASS&&RCLASS.team===t.name)) return;
  const C=pbCycle(t.name); const extra=pbProdHTML(C)+pbWhereHTML(C); const tiles=view.querySelector('.tl-row');
  /* On3's names this cycle that the wire did not have: listed under the wire's own Leaving table */
  const on3Out=C.out.filter(r=>r.on3), on3In=C.inn.filter(r=>r.on3);
  const on3=(on3Out.length||on3In.length)?'<div class="sec"><h2>Also on On3’s '+esc(C.cyc)+' list</h2><span class="muted">moves the reporters’ posts did not cover</span></div><div class="tblwrap"><table class="tbl pw-tbl"><tbody>'
    +on3Out.concat(on3In).map(r=>'<tr><td><b>'+esc(r.name)+'</b><div class="cm-sub">'+esc(r.pos||'')+'</div></td><td>'+(r.to===t.name?'Coming from '+rcTeam(r.from):r.to?'Committed to '+rcTeam(r.to):r.status==='back'?'Staying':'Entered the portal')+'</td><td class="pw-prod">'+esc(((s=>s?[s.py>=100?ccN(s.py)+' pass yds':'',s.ry>=100?ccN(s.ry)+' rush yds':'',s.xy>=100?ccN(s.xy)+' rec yds':'',s.tkl>=5?Math.round(s.tkl)+' tackles':''].filter(Boolean).slice(0,2).join(' · '):'')(pbStats(r.oteam,r.name)))||'—')+'</td><td class="dim">'+esc(rcDate(r.date))+'</td></tr>').join('')+'</tbody></table></div>':'';
  if(tiles&&extra) tiles.insertAdjacentHTML('afterend', extra);
  const lv=[...view.querySelectorAll('.sec h2')].find(h=>/^Leaving/.test(h.textContent)); const lvBlock=lv&&lv.closest('.sec'); const after=lvBlock&&lvBlock.nextElementSibling;
  if(on3&&after) after.insertAdjacentHTML('afterend', on3);
  const last=pbLastHTML(t.name); const foot=view.querySelector('.pw-foot')||view.lastElementChild; if(last&&foot) foot.insertAdjacentHTML('beforebegin', last); }; }
/* ---------- Pick your own Playoff bracket (2026-12-03, Jamo picked "Playoff bracket you can click") ----------
   On #/playoff/fbs, right under "If the season ended today": the same 12-team field (cfpTodayField - the committee's
   rankings, and once a power league's title game is played, its champion), drawn as the same bracket, but every game
   is a choice. Tap a team to send it on; the teams the hub favors fill any game you haven't picked (shown fainter).
   Games already played are locked to the real result. Picks are kept per phone (localStorage cfb-cfp-picks) and reset
   when the field changes. Below it, each team's chances round by round, worked out exactly from the hub's power ratings
   (higher seed hosts the first round, the rest neutral) - not from your picks. */
const CFPK_KEY='cfb-cfp-picks';
function cfpkP(x, y, adv){ return cdf((x.t.rating-y.t.rating+(adv?HFA:0))/SD); }
function cfpkLoad(sig){ try{ const o=JSON.parse(localStorage.getItem(CFPK_KEY)||'null'); return o&&o.sig===sig&&o.p?o.p:{}; }catch(e){ return {}; } }
function cfpkSave(sig, p){ try{ localStorage.setItem(CFPK_KEY, JSON.stringify({sig, p})); }catch(e){} }
/* the eleven games: id, the two slots (a seed number or the winner of another game), whether the first-named team hosts */
const CFPK_GAMES=[['r0',8,9,1],['r1',5,12,1],['r2',7,10,1],['r3',6,11,1],['q0',1,'r0',0],['q1',4,'r1',0],['q2',2,'r2',0],['q3',3,'r3',0],['s0','q0','q1',0],['s1','q2','q3',0],['f','s0','s1',0]];
/* walk the bracket with your picks: each game's two teams, the team that moves on, and whether that was your pick, the real result or the favorite */
function cfpkWalk(F, picks){ const by={}, out={};
  CFPK_GAMES.forEach(([id,a,b,adv])=>{ const x=typeof a==='number'?F[a-1]:out[a].w, y=typeof b==='number'?F[b-1]:out[b].w; const p=cfpkP(x,y,adv), real=cfpxReal(x,y);
    let w, how; if(real){ w=real.xs>real.ys?x:y; how='real'; } else if(picks[id]===x.t.name||picks[id]===y.t.name){ w=picks[id]===x.t.name?x:y; how='pick'; } else { w=p>=0.5?x:y; how='fav'; }
    out[id]={id, x, y, p, adv, real, w, how}; });
  return out; }
/* exact round-by-round chances: for every game, each team's chance to win it (sum over who it would face) */
function cfpkOdds(F){ const d={};
  const dist=k=>typeof k==='number'?new Map([[F[k-1],1]]):d[k];
  CFPK_GAMES.forEach(([id,a,b,adv])=>{ const A=dist(a), B=dist(b), m=new Map();
    const real=(A.size===1&&B.size===1)?cfpxReal([...A.keys()][0],[...B.keys()][0]):null;
    A.forEach((pa,x)=>{ let s=0; B.forEach((pb,y)=>{ s+=pb*(real?(real.xs>real.ys?1:0):cfpkP(x,y,adv)); }); m.set(x,(m.get(x)||0)+pa*s); });
    B.forEach((pb,y)=>{ let s=0; A.forEach((pa,x)=>{ s+=pa*(real?(real.xs>real.ys?0:1):1-cfpkP(x,y,adv)); }); m.set(y,(m.get(y)||0)+pb*s); });
    d[id]=m; });
  const g=(id,x)=>(d[id].get(x)||0);
  return F.map(x=>{ const r1=x.seed<=4?null:g(['r0','r1','r2','r3'][[8,5,7,6,9,12,10,11].indexOf(x.seed)%4],x);
    const qi=x.seed<=4?[1,4,2,3].indexOf(x.seed):[8,5,7,6,9,12,10,11].indexOf(x.seed)%4; const q='q'+qi, s=qi<2?'s0':'s1';
    return {x, r1, semi:g(q,x), fin:g(s,x), champ:g('f',x)}; }); }
function cfpkTeam(z, gid, p, won, how, sc){ const t=z.t, lg=logoOf(t), fav=SETTINGS.fav||'BYU';
  return '<button type="button" class="cfpx-t '+(won?'w':'l')+(won&&how==='fav'?' auto':'')+(t.name===fav?' fav':'')+'" style="--tc:'+uiColor(t)+'" data-cfpk="'+gid+'" data-tm="'+esc(t.name)+'"'+(how==='real'?' disabled':'')+' aria-pressed="'+(won&&how==='pick')+'" aria-label="'+esc((won?'':'Pick ')+tshort(t.name)+' ('+Math.round(p*100)+'% to win this game)')+'">'
    +'<span class="sd">'+z.seed+'</span>'+(lg?'<img src="'+lg.icon+'" alt="" loading="lazy">':'<span class="sw" style="background:'+uiColor(t)+'"></span>')+'<span class="nm">'+esc(tshort(t.name))+'<small>'+recStr(t.name)+'</small></span><span class="pw">'+(sc!=null?sc:Math.round(p*100)+'%')+'</span></button>'; }
function cfpkBracketHTML(F, picks){ const u='cfpx'+(++CFPX_N)+'-', W=cfpkWalk(F, picks);
  const POS={r0:[1,2,1,'q0:b'],r1:[1,3,1,'q1:b'],r2:[1,4,1,'q2:b'],r3:[1,5,1,'q3:b'],q0:[2,2,1,'s0:a'],q1:[2,3,1,'s0:b'],q2:[2,4,1,'s1:a'],q3:[2,5,1,'s1:b'],s0:[3,2,2,'f:a'],s1:[3,4,2,'f:b'],f:[4,2,4,'c:c']};
  const host=x=>'at '+esc(x.t.stadium||(tshort(x.t.name)+' home'));
  const games=CFPK_GAMES.map(([id])=>{ const g=W[id], [col,row,span,to]=POS[id]; const xw=g.w===g.x; const foot=[g.adv?host(g.x):'', id==='f'?'Allegiant Stadium · Las Vegas':'', g.how==='real'?'Final':''].filter(Boolean).join(' · ');
    return '<div class="cfpx-g'+(id==='f'?' fin':'')+'" id="'+u+id+'" data-to="'+u+to+'" data-c="'+uiColor(g.w.t)+'"'+(g.w.t.name===(SETTINGS.fav||'BYU')?' data-fav="1"':'')+' style="grid-column:'+col+';grid-row:'+row+' / span '+span+'">'
      +cfpkTeam(g.x,id,g.p,xw,g.how,g.real?g.real.xs:null)+cfpkTeam(g.y,id,1-g.p,!xw,g.how,g.real?g.real.ys:null)+(foot?'<div class="cfpx-f">'+foot+'</div>':'')+'</div>'; }).join('');
  const ch=W.f.w, lg=logoOf(ch.t), all=CFPK_GAMES.reduce((a,[id])=>{ const g=W[id]; return g.how==='real'?a:a*(g.w===g.x?g.p:1-g.p); },1), n=Object.keys(picks).filter(k=>W[k]&&W[k].how==='pick').length;
  const oneIn=all>0?Math.round(1/all):0;
  const champ='<div class="cfpx-champ" id="'+u+'c" style="grid-column:5;grid-row:2 / span 4;--tc:'+uiColor(ch.t)+'"><div class="tr" aria-hidden="true">\u{1F3C6}</div>'+(lg?'<img src="'+lg.icon+'" alt="">':'')+'<b>'+esc(tshort(ch.t.name))+'</b><span class="k">'+(n?'Your champion':'Projected champion')+'</span><small>No. '+ch.seed+' seed · this whole bracket: '+(all>=0.995?'already decided':all>=0.01?Math.round(all*100)+'%':oneIn?'1 in '+oneIn.toLocaleString():'under 1%')+'</small></div>';
  const hd=(c,h,sub)=>'<div class="cfpx-h" style="grid-column:'+c+'">'+h+'<span>'+sub+'</span></div>';
  return '<div class="cfpx-hint">Swipe sideways to see the whole bracket ›</div><div class="cfpx-wrap"><div class="cfpx cfpk"><svg class="cfpx-lines" aria-hidden="true"></svg>'
    +hd(1,'First round','higher seed hosts')+hd(2,'Quarterfinals','seeds 1-4 wait here')+hd(3,'Semifinals','')+hd(4,'Championship','Las Vegas')+hd(5,'Champion',n?n+' pick'+(n>1?'s':'')+' made':'tap teams to pick')
    +games+champ+'</div></div>'; }
function cfpkOddsHTML(F){ const R=cfpkOdds(F).sort((a,b)=>b.champ-a.champ||a.x.seed-b.x.seed), fav=SETTINGS.fav||'BYU';
  const c=v=>v==null?'<span class="dim">bye</span>':cfpPct(v);
  return '<div class="tblwrap" style="margin-top:12px"><table class="tbl cfpk-odds"><thead><tr><th class="rk">Seed</th><th>Team</th><th class="r">Win 1st round</th><th class="r">Reach semis</th><th class="r">Reach title game</th><th class="r">Champion</th></tr></thead><tbody>'
    +R.map(r=>'<tr class="click'+(r.x.t.name===fav?' hl':'')+'" data-href="#/team/'+enc(r.x.t.name)+'"><td class="rk num">'+r.x.seed+'</td><td>'+chip(r.x.t.name,{norank:true})+'</td><td class="r">'+c(r.r1)+'</td><td class="r">'+cfpPct(r.semi)+'</td><td class="r">'+cfpPct(r.fin)+'</td><td class="r"><b>'+cfpPct(r.champ)+'</b></td></tr>').join('')
    +'</tbody></table></div><div class="mini" style="margin-top:6px">Worked out from the hub’s power ratings for every possible path through the bracket: the higher seed gets '+HFA+' points at home in the first round, every later game is neutral. Games already played count as played. These do not change with your picks.</div>'; }
function cfpkHTML(){ const D=cfpTodayField(); if(D.F.length<12) return ''; const sig=D.F.map(x=>x.t.name).join('|'); const picks=cfpkLoad(sig);
  return '<section id="cfpk" data-sig="'+esc(sig)+'"><div class="sec"><h2>Pick your bracket</h2><span class="muted">tap a team to send it on · faint = the hub’s pick until you choose</span>'+(Object.keys(picks).length?'<button type="button" class="cfpk-reset">Reset to the favorites</button>':'')+'</div>'
    +cfpkBracketHTML(D.F, picks)
    +'<div class="sec" style="margin-top:18px"><h2>Round by round</h2><span class="muted">each team’s chances, from the hub’s ratings</span></div>'+cfpkOddsHTML(D.F)+'</section>'; }
function cfpkDraw(){ const s=document.getElementById('cfpk'); if(!s) return; const x=window.scrollX, y=window.scrollY; const wrap=s.querySelector('.cfpx-wrap'), sl=wrap?wrap.scrollLeft:0;
  const tmp=document.createElement('div'); tmp.innerHTML=cfpkHTML(); const n=tmp.firstElementChild; if(!n) return; s.replaceWith(n); const w2=n.querySelector('.cfpx-wrap'); if(w2) w2.scrollLeft=sl; window.scrollTo(x,y); try{ cfpLines(); }catch(e){} }
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('#cfpk [data-cfpk]'); const r=e.target.closest&&e.target.closest('#cfpk .cfpk-reset');
  if(r){ const s=document.getElementById('cfpk'); cfpkSave(s.dataset.sig, {}); cfpkDraw(); return; }
  if(!b||b.disabled) return; e.preventDefault(); const s=document.getElementById('cfpk'), sig=s.dataset.sig, p=cfpkLoad(sig); p[b.dataset.cfpk]=b.dataset.tm;
  /* a later pick only stays if that team still reaches that game */
  const F=cfpTodayField().F, W=cfpkWalk(F, p); Object.keys(p).forEach(k=>{ const g=W[k]; if(!g||(g.x.t.name!==p[k]&&g.y.t.name!==p[k])) delete p[k]; });
  cfpkSave(sig, p); cfpkDraw(); });
/* on the Playoff page, right after "If the season ended today" */
{ const _r=renderCFP; renderCFP=function(){ _r.apply(this, arguments); if(!/^#\/playoff(\/fbs)?\/?$/.test(location.hash||'#/playoff')) return; const v=document.getElementById('view'); if(!v||document.getElementById('cfpk')) return;
    const at=[...v.querySelectorAll(':scope > .sec')].find(s=>/^Projected at season/.test((s.querySelector('h2')||{}).textContent||'')); const html=cfpkHTML(); if(!html) return;
    if(!at) return; at.insertAdjacentHTML('beforebegin', html);
    /* the plain "if the season ended today" bracket would repeat this one with no picks: keep its field table, drop its drawing */
    const td=[...v.querySelectorAll(':scope > .sec')].find(s=>/^If the season ended today/.test((s.querySelector('h2')||{}).textContent||'')); let n=td&&td.nextElementSibling; while(n&&(n.classList.contains('cfpx-hint')||n.classList.contains('cfpx-wrap')||(n.classList.contains('mini')&&/^Each game shows/.test(n.textContent)))){ const k=n.nextElementSibling; n.remove(); n=k; } try{ cfpLines(); }catch(e){} }; }

/* ---------- The real Playoff bracket (2026-12-06, Selection Sunday; Jamo picked "Real bracket", "Hub odds every round",
   "Your team's path" and "Bracket challenge + calendar") ----------
   Until the field is announced the Playoff page stays the projection. Once ESPN's postseason schedule (bowls.txt, refreshed
   with every data run) has teams in all four first-round games, the page becomes the official bracket:
   - seeds come from ESPN's playoff listing (its rank on a Playoff game is the seed); they are checked (first round 5-12
     paired 5v12, 6v11, 7v10, 8v9, higher seed at home; 1-4 waiting in the quarterfinals) and, if that check fails, taken
     from the committee's final ranking instead. If neither works the page keeps the projection.
   - every game carries its real date, time (in the time zone picked in Settings), TV and site; finals and live scores move
     teams on. While a Playoff game is on, the page asks /api/cfb/scoreboard?post=1 for scores every 30 seconds.
   - the hub's chance for every team in every round (cfpkOdds, exact over every path), a hub line on every matchup next to
     the posted line, and a path card for your team (BYU unless Settings names another).
   - "Your bracket" (the picker from 12-03) locks when the first game kicks off and is scored as games finish:
     1 point a first-round game, 2 a quarterfinal, 4 a semifinal, 8 the title game, against the hub's own picks.
   - every Playoff game on your calendar: /sports/cal/cfp-playoff.ics (sports-hub/cal/make_cal.pl).
   cfpTodayField() returns the official field once it is set, so team pages and the picker follow it. */
const CFPO_ROUND={r:'First round', q:'Quarterfinal', s:'Semifinal', f:'National championship'};
const CFPO_PTS={r:1, q:2, s:4, f:8};
const cfpoLive=st=>/IN_PROGRESS|HALFTIME|END_PERIOD/.test(st||'');
function cfpoGames(){ return BOWLS.filter(b=>/College Football Playoff/i.test(b.name)); }
function cfpoKind(b){ const n=b.name; return /First Round/i.test(n)?'r':/Quarterfinal/i.test(n)?'q':/Semifinal/i.test(n)?'s':/Championship/i.test(n)?'f':''; }
let CFPO_C=null, CFPO_K='';
function cfpOfficial(){ const G=cfpoGames(); const key=G.map(b=>[b.id,b.away,b.home,b.ar,b.hr,b.st,b.as,b.hs].join(',')).join(';')+'|'+Object.keys(POLLS.CFP.ranks).length;
  if(key===CFPO_K) return CFPO_C; CFPO_K=key; CFPO_C=null;
  const r1=G.filter(b=>cfpoKind(b)==='r'); if(r1.length!==4||r1.some(b=>!b.away||!b.home)) return null;
  const tm=n=>{ const k=norm(n); return T[k]&&T[k].level==='FBS'?T[k]:null; };
  const seeds={}; let ok=true;
  r1.forEach(b=>{ const a=tm(b.away), h=tm(b.home); if(!a||!h){ ok=false; return; } if(b.hr>=5&&b.hr<=8&&b.ar===17-b.hr){ seeds[h.name]=b.hr; seeds[a.name]=b.ar; } else ok=false; });
  const qs=G.filter(b=>cfpoKind(b)==='q');
  qs.forEach(b=>{ [[b.home,b.hr],[b.away,b.ar]].forEach(([n,r])=>{ const t=n&&tm(n); if(t&&r>=1&&r<=4&&!(t.name in seeds)) seeds[t.name]=r; }); });
  let F=null;
  const vals=Object.values(seeds).sort((a,b)=>a-b);
  if(ok&&vals.length===12&&vals.every((v,i)=>v===i+1)) F=Object.keys(seeds).map(n=>({t:T[n], seed:seeds[n]})).sort((a,b)=>a.seed-b.seed);
  if(!F){ /* the check failed: the eight first-round teams are certain, so seed the field by the committee's ranking */
    const eight=new Set(); r1.forEach(b=>{ const a=tm(b.away), h=tm(b.home); if(a) eight.add(a.name); if(h) eight.add(h.name); }); if(eight.size!==8) return null;
    const four=new Set(); qs.forEach(b=>[b.home,b.away].forEach(n=>{ const t=n&&tm(n); if(t&&!eight.has(t.name)) four.add(t.name); }));
    const P=POLLS.CFP.ranks, rk=n=>+P[n]||99;
    if(four.size<4){ /* the quarterfinal hosts are not listed yet: take them from the projection of the same field if it agrees */
      const D=cfpTodayFieldBase(); D.F.filter(x=>x.seed<=4&&!eight.has(x.t.name)).forEach(x=>four.add(x.t.name)); }
    if(four.size!==4) return null;
    const top=[...four].sort((a,b)=>rk(a)-rk(b)), low=[...eight].sort((a,b)=>rk(a)-rk(b));
    F=top.concat(low).map((n,i)=>({t:T[n], seed:i+1}));
    /* the seeds must reproduce ESPN's first-round pairs, or the ranking does not explain the bracket */
    const pairOk=r1.every(b=>{ const a=tm(b.away), h=tm(b.home); const sa=F.find(x=>x.t===a).seed, sh=F.find(x=>x.t===h).seed; return sa+sh===17; });
    if(!pairOk) return null; }
  F.forEach(x=>{ x.rk=+POLLS.CFP.ranks[x.t.name]||null; x.why='in the field'; });
  /* which ESPN game is which slot */
  const has=(b,n)=>b&&(norm(b.away)===n||norm(b.home)===n); const S=k=>F[k-1].t.name; const slot={};
  [['r0',8],['r1',5],['r2',7],['r3',6]].forEach(([id,k])=>{ slot[id]=r1.find(b=>has(b,S(k)))||null; });
  [['q0',1],['q1',4],['q2',2],['q3',3]].forEach(([id,k])=>{ slot[id]=qs.find(b=>has(b,S(k)))||null; });
  const half={s0:[1,8,9,4,5,12], s1:[2,7,10,3,6,11]}; const ss=G.filter(b=>cfpoKind(b)==='s');
  ['s0','s1'].forEach(id=>{ slot[id]=ss.find(b=>half[id].some(k=>has(b,S(k))))||null; });
  if(!slot.s0&&slot.s1&&ss.length===2) slot.s0=ss.find(b=>b!==slot.s1); if(!slot.s1&&slot.s0&&ss.length===2) slot.s1=ss.find(b=>b!==slot.s0);
  slot.f=G.find(b=>cfpoKind(b)==='f')||null;
  const firstKick=Math.min(...r1.map(b=>Date.parse(b.iso)).filter(x=>!isNaN(x)));
  return CFPO_C={F, slot, semis:ss, quarters:qs, firstKick, sig:F.map(x=>x.t.name).join('|')}; }
/* the field: official once set, the projection until then */
const cfpTodayFieldBase=cfpTodayField;
cfpTodayField=function(){ const O=cfpOfficial(); if(!O) return cfpTodayFieldBase(); const D=cfpTodayFieldBase(); const inF=new Set(O.F.map(x=>x.t.name));
  return {F:O.F, cfp:true, official:true, week:POLLS.CFP.week, out:D.out.concat(D.F.filter(x=>!inF.has(x.t.name)).map(x=>({t:x.t, r:x.rk||99}))).filter(y=>!inF.has(y.t.name)).sort((a,b)=>a.r-b.r).slice(0,4)}; };
/* the slot a bracket game id is in, its time and place */
function cfpoWhen(b){ if(!b) return ''; const w=bowlWhen(b.iso); return w.d?w.d+' · '+w.tm:''; }
function cfpoSite(b, id){ if(!b) return id[0]==='s'?'Orange or Sugar Bowl':''; const bowl=(b.name.match(/at the (.+?)(?: Presented by .*)?$/)||[])[1];
  return (bowl?bowl.replace(/^(Goodyear|Vrbo|Capital One|Allstate|Chick-fil-A) /,'')+' · ':'')+[b.venue,b.city].filter(Boolean).join(', '); }
function cfpoDists(F){ const d={}; const dist=k=>typeof k==='number'?new Map([[F[k-1],1]]):d[k].W;
  CFPK_GAMES.forEach(([id,a,b,adv])=>{ const A=dist(a), B=dist(b), m=new Map(); const real=(A.size===1&&B.size===1)?cfpxReal([...A.keys()][0],[...B.keys()][0]):null;
    A.forEach((pa,x)=>{ let s=0; B.forEach((pb,y)=>{ s+=pb*(real?(real.xs>real.ys?1:0):cfpkP(x,y,adv)); }); m.set(x,(m.get(x)||0)+pa*s); });
    B.forEach((pb,y)=>{ let s=0; A.forEach((pa,x)=>{ s+=pa*(real?(real.xs>real.ys?0:1):1-cfpkP(x,y,adv)); }); m.set(y,(m.get(y)||0)+pb*s); });
    d[id]={A, B, W:m}; });
  return d; }
/* hub line for a matchup: points, home edge in the first round only */
function cfpoLine(x, y, adv){ const m=x.t.rating-y.t.rating+(adv?HFA:0); const r=Math.round(Math.abs(m)*2)/2; return r<0.5?'even':esc(tshort((m>=0?x:y).t.name))+' by '+num1(r); }
function cfpoPosted(b){ if(!b||b.spread==null) return ''; return b.spread===0?'even':esc(b.spread<0?tshort(norm(b.home))+' '+b.spread:tshort(norm(b.away))+' -'+b.spread); }

/* ---------- the official bracket ---------- */
function cfpoTeam(z, p, won, sc, decided, live){ const t=z.t, lg=logoOf(t), fav=SETTINGS.fav||'BYU';
  return '<a class="cfpx-t '+(sc==null&&decided?'u'+(won?' up':''):won?'w':'l')+(decided?'':' auto')+(t.name===fav?' fav':'')+'" style="--tc:'+uiColor(t)+'" href="#/team/'+enc(t.name)+'"><span class="sd">'+z.seed+'</span>'+(lg?'<img src="'+lg.icon+'" alt="" loading="lazy">':'<span class="sw" style="background:'+uiColor(t)+'"></span>')+'<span class="nm">'+esc(tshort(t.name))+'<small>'+recStr(t.name)+'</small></span><span class="pw"'+(sc!=null?' style="color:var(--ink);font-weight:800"':'')+'>'+(sc!=null?sc:Math.round(p*100)+'%')+'</span></a>'; }
function cfpoBracketHTML(O){ const F=O.F, u='cfpx'+(++CFPX_N)+'-', W=cfpkWalk(F, {}), fav=SETTINGS.fav||'BYU';
  const POS={r0:[1,2,1,'q0:b'],r1:[1,3,1,'q1:b'],r2:[1,4,1,'q2:b'],r3:[1,5,1,'q3:b'],q0:[2,2,1,'s0:a'],q1:[2,3,1,'s0:b'],q2:[2,4,1,'s1:a'],q3:[2,5,1,'s1:b'],s0:[3,2,2,'f:a'],s1:[3,4,2,'f:b'],f:[4,2,4,'c:c']};
  /* a game's two teams are real once both games that feed it are final */
  const fed={q0:['r0'],q1:['r1'],q2:['r2'],q3:['r3'],s0:['q0','q1','r0','r1'],s1:['q2','q3','r2','r3'],f:['s0','s1','q0','q1','q2','q3','r0','r1','r2','r3']};
  const set=id=>(fed[id]||[]).every(k=>W[k].how==='real');
  const games=CFPK_GAMES.map(([id])=>{ const g=W[id], [col,row,span,to]=POS[id], b=O.slot[id]; const xw=g.w===g.x; const real=g.how==='real', on=b&&cfpoLive(b.st)&&set(id);
    const sx=real?g.real.xs:on&&b.as!=null?(norm(b.away)===g.x.t.name?b.as:b.hs):null, sy=real?g.real.ys:on&&b.as!=null?(norm(b.away)===g.x.t.name?b.hs:b.as):null;
    const foot=real?'Final'+(b?' · '+esc(cfpoSite(b,id).split(' · ')[0]):''):on?'<b class="cfpo-live">Live</b>':[esc(cfpoWhen(b)), b&&b.tv?esc(b.tv.split('/')[0]):'', g.adv?'at '+esc(g.x.t.stadium||(tshort(g.x.t.name)+' home')):esc(cfpoSite(b,id))].filter(Boolean).join(' · ');
    return '<div class="cfpx-g'+(id==='f'?' fin':'')+(on?' cfpo-on':'')+'" id="'+u+id+'" data-to="'+u+to+'" data-c="'+uiColor(g.w.t)+'"'+(g.w.t.name===fav?' data-fav="1"':'')+' style="grid-column:'+col+';grid-row:'+row+' / span '+span+'">'
      +cfpoTeam(g.x,g.p,real?xw:on?sx>sy:xw,sx,set(id)||id[0]==='q'&&g.x.seed<=4)+cfpoTeam(g.y,1-g.p,real?!xw:on?sy>sx:!xw,sy,set(id)||id[0]==='q'&&g.y.seed<=4)+(foot?'<div class="cfpx-f">'+foot+'</div>':'')+'</div>'; }).join('');
  const done=W.f.how==='real', ch=W.f.w, lg=logoOf(ch.t), D=cfpoDists(F), cp=D.f.W.get(ch)||0;
  const champ='<div class="cfpx-champ" id="'+u+'c" style="grid-column:5;grid-row:2 / span 4;--tc:'+uiColor(ch.t)+'"><div class="tr" aria-hidden="true">\u{1F3C6}</div>'+(lg?'<img src="'+lg.icon+'" alt="">':'')+'<b>'+esc(tshort(ch.t.name))+'</b><span class="k">'+(done?'National champion':'Hub favorite')+'</span><small>'+(done?'No. '+ch.seed+' seed':'No. '+ch.seed+' seed · '+cfpPct(cp)+' to win it all')+'</small></div>';
  const rd=k=>{ const ids=CFPK_GAMES.map(g=>g[0]).filter(i=>i[0]===k); const ts=ids.map(i=>O.slot[i]&&Date.parse(O.slot[i].iso)).filter(x=>x>0).sort(); if(!ts.length) return ''; const f=x=>bowlWhen(new Date(x).toISOString()).d.replace(/^\w+, /,''); const a=f(ts[0]), z=f(ts[ts.length-1]); return a===z?a:a+' – '+z.replace(a.split(' ')[0]+' ',''); };
  const hd=(c,h,sub)=>'<div class="cfpx-h" style="grid-column:'+c+'">'+h+'<span>'+sub+'</span></div>';
  return '<div class="cfpx-hint">Swipe sideways to see the whole bracket ›</div><div class="cfpx-wrap"><div class="cfpx cfpo"><svg class="cfpx-lines" aria-hidden="true"></svg>'
    +hd(1,'First round',rd('r')+' · higher seed hosts')+hd(2,'Quarterfinals',rd('q'))+hd(3,'Semifinals',rd('s'))+hd(4,'Championship',rd('f')+' · Las Vegas')+hd(5,done?'Champion':'Favorite','')
    +games+champ+'</div></div><div class="mini" style="margin-top:8px">Solid teams are in that game for sure; faint ones are the hub’s favorite to get there. Percentages are the hub’s chance to win that game; once a game is played, its score shows and the winner moves on.</div>'; }

/* ---------- every Playoff game, in order ---------- */
function cfpoGamesHTML(O){ const W=cfpkWalk(O.F, {}); const ids=CFPK_GAMES.map(g=>g[0]).filter(id=>O.slot[id]); const fed={q0:['r0'],q1:['r1'],q2:['r2'],q3:['r3'],s0:['q0','q1','r0','r1'],s1:['q2','q3','r2','r3'],f:['s0','s1','q0','q1','q2','q3','r0','r1','r2','r3']};
  const later=O.semis.filter(b=>!ids.some(id=>O.slot[id]===b)).map(b=>({b, id:'s?'}));
  const rows=ids.map(id=>({b:O.slot[id], id})).concat(later).sort((a,b)=>a.b.iso<b.b.iso?-1:1);
  const fav=SETTINGS.fav||'BYU';
  return '<div class="cfpo-games">'+rows.map(({b,id})=>{ const g=W[id], real=g&&g.how==='real', set=g&&(fed[id]||[]).every(k=>W[k].how==='real'), on=cfpoLive(b.st);
    const side=(z, sc, won)=>z?'<span class="cfpo-tm'+(won?' w':'')+(z.t.name===fav?' fav':'')+'"><i>'+z.seed+'</i> '+chip(z.t.name,{norank:true})+(sc!=null?'<b>'+sc+'</b>':'')+'</span>':'<span class="cfpo-tm dim">TBD</span>';
    let teams, lines='';
    if(g&&set){ const xs=real?g.real.xs:on&&b.as!=null?(norm(b.away)===g.x.t.name?b.as:b.hs):null, ys=real?g.real.ys:on&&b.as!=null?(norm(b.away)===g.x.t.name?b.hs:b.as):null;
      teams=side(g.x, xs, real&&xs>ys)+'<span class="dim">vs</span>'+side(g.y, ys, real&&ys>xs);
      if(!real){ const p=g.p, f=p>=0.5?g.x:g.y; lines='<span>Hub: <b>'+esc(tshort(f.t.name))+'</b> '+Math.round(Math.max(p,1-p)*100)+'% · '+cfpoLine(g.x,g.y,g.adv)+'</span>'+(cfpoPosted(b)?'<span>Line: '+cfpoPosted(b)+'</span>':'')+(b.total!=null?'<span>Total '+b.total+'</span>':''); } }
    else if(g){ const who=(k)=>{ const s=CFPK_GAMES.find(x=>x[0]===id); const src=s[k]; if(typeof src==='number') return side(O.F[src-1]); const w=W[src]; return w.how==='real'?side(w.w):'<span class="cfpo-tm dim">'+(src[0]==='r'?'Winner '+w.x.seed+'/'+w.y.seed:'Winner of the '+(src[0]==='q'?'quarterfinal':'semifinal'))+'</span>'; };
      teams=who(1)+'<span class="dim">vs</span>'+who(2); }
    else teams='<span class="cfpo-tm dim">Two quarterfinal winners</span>';
    const k=id[0]==='s'&&id.length>2?'s':id[0];
    return '<div class="cfpo-row'+(on?' on':'')+'"><div class="cfpo-when"><b>'+esc(CFPO_ROUND[k]||'Playoff')+'</b><span>'+esc(cfpoWhen(b))+'</span>'+(b.tv?'<span class="bw-tv">'+esc(b.tv.split('/')[0])+'</span>':'')+'</div>'
      +'<div class="cfpo-mid"><div class="cfpo-site">'+esc(id==='s?'?cfpoSite(b,'x'):cfpoSite(b,id)||(g&&g.adv?'at '+(g.x.t.stadium||tshort(g.x.t.name)+' home'):''))+(on?' · <b class="cfpo-live">Live</b>':real?' · Final':'')+'</div><div class="cfpo-teams">'+teams+'</div>'+(lines?'<div class="bw-line">'+lines+'</div>':'')+'</div></div>'; }).join('')+'</div>'; }

/* ---------- your team's path ---------- */
function cfpoPathHTML(O, name){ const t=T[name]; if(!t) return ''; const me=O.F.find(x=>x.t.name===name); const nm=esc(t.disp||tshort(name));
  if(!me){ const r=+POLLS.CFP.ranks[name]||null, lastIn=O.F.filter(x=>x.rk).map(x=>x.rk).sort((a,b)=>b-a); const atl=O.F.filter(x=>x.rk&&x.seed>4).map(x=>x.rk); const cut=atl.length?Math.max(...atl):null;
    const bowl=BOWLS.find(b=>!/Playoff/i.test(b.name)&&(norm(b.away)===name||norm(b.home)===name));
    const opp=bowl&&(norm(bowl.away)===name?bowl.home:bowl.away);
    return '<div class="card cfpo-path"><div class="hd"><h3>'+nm+' and the Playoff</h3><span class="mini">not in the field</span></div><div class="bd"><div class="cfpo-out">'
      +'<b>'+nm+' is not in the 12-team field.</b> '+(r?'The committee’s final ranking has it No. '+r+(cut&&r>cut?', and the lowest-ranked team in the field is No. '+cut+'.':'.'):'It finished outside the committee’s top 25.')
      +'</div>'+(bowl?'<div class="cfpo-bowl">Bowl: <b>'+esc(bowlShort(bowl.name))+'</b>'+(opp?' vs '+chip(norm(opp),{norank:true}):'')+' · '+esc(cfpoWhen(bowl))+(bowl.tv?' · '+esc(bowl.tv.split('/')[0]):'')+'</div>':'')+'</div></div>'; }
  const D=cfpoDists(O.F), W=cfpkWalk(O.F, {});
  const chain=CFPK_GAMES.filter(([id])=>{ const d=D[id]; return d.A.has(me)||d.B.has(me); });
  let alive=true; const rows=chain.map(([id])=>{ const d=D[id], mine=d.A.has(me)?d.A:d.B, opp=d.A.has(me)?d.B:d.A, reach=mine.get(me)||0, win=d.W.get(me)||0, b=O.slot[id], g=W[id], real=g.how==='real'&&(g.x===me||g.y===me);
    const k=id[0]; const head='<div class="cfpo-st"><b>'+esc(CFPO_ROUND[k])+'</b><span>'+esc([cfpoWhen(b), k==='r'&&g.adv?(g.x===me?'at home':'at '+esc(tshort(g.x.t.name))):cfpoSite(b,id).split(' · ')[0]].filter(Boolean).join(' · '))+'</span></div>';
    if(!alive) return '';
    if(real){ const ms=g.x===me?g.real.xs:g.real.ys, os=g.x===me?g.real.ys:g.real.xs, o=g.x===me?g.y:g.x, won=ms>os; if(!won) alive=false;
      return '<div class="cfpo-step '+(won?'won':'lost')+'">'+head+'<div class="cfpo-res">'+(won?'Won':'Lost')+' '+ms+'-'+os+' vs '+chip(o.t.name,{norank:true})+'</div></div>'; }
    const os=[...opp.entries()].filter(e=>e[1]>=0.005).sort((a,b)=>b[1]-a[1]).slice(0,3);
    const vs=os.map(([o,p])=>'<span class="cfpo-opp">'+chip(o.t.name,{norank:true})+' <i>'+o.seed+' seed</i> '+(os.length>1||p<0.995?'<em>'+cfpPct(p)+'</em>':'')+'</span>').join('');
    return '<div class="cfpo-step">'+head+'<div class="cfpo-vs">'+(os.length===1&&os[0][1]>=0.995?'vs ':'likely ')+vs+'</div><div class="cfpo-odds">'+(reach<0.995?'Gets here '+cfpPct(reach)+' · ':'')+'wins this game '+cfpPct(reach?win/reach:0)+'</div></div>'; }).join('');
  const champ=D.f.W.get(me)||0;
  return '<div class="card cfpo-path"><div class="hd"><h3>'+nm+'’s path</h3><span class="mini">No. '+me.seed+' seed'+(me.rk?' · No. '+me.rk+' with the committee':'')+(alive?' · '+cfpPct(champ)+' to win it all':'')+'</span></div><div class="bd">'+rows+'</div></div>'; }

/* ---------- your bracket: locked at the first kickoff, then scored ---------- */
function cfpoLocked(){ const O=cfpOfficial(); return !!(O&&isFinite(O.firstKick)&&Date.now()>=O.firstKick); }
function cfpoScoreHTML(F, picks){ const W=cfpkWalk(F, {}); let me=0, hub=0, mx=0, right=0, played=0;
  const hubW={}; CFPK_GAMES.forEach(([id,a,b,adv])=>{ const x=typeof a==='number'?F[a-1]:hubW[a], y=typeof b==='number'?F[b-1]:hubW[b]; hubW[id]=cfpkP(x,y,adv)>=0.5?x:y; });
  CFPK_GAMES.forEach(([id])=>{ const g=W[id]; if(g.how!=='real') return; const pts=CFPO_PTS[id[0]]; played++; mx+=pts; if(picks[id]===g.w.t.name){ me+=pts; right++; } if(hubW[id]===g.w) hub+=pts; });
  const n=Object.keys(picks).length;
  if(!n) return '<div class="note cfpo-score">You did not pick any games before the first kickoff. The bracket below shows the real results.</div>';
  if(!played) return '<div class="note cfpo-score">Your '+n+' pick'+(n>1?'s are':' is')+' locked in. Scoring: 1 point a first-round game, 2 a quarterfinal, 4 a semifinal, 8 the title game (28 in all).</div>';
  return '<div class="grid g3 cfpo-score">'+tile('Your points', me+' of '+mx, right+' of '+played+' played game'+(played>1?'s':'')+' right')+tile('The hub’s picks', hub+' of '+mx, 'always taking the hub’s favorite')+tile('Still possible', String(me+CFPK_GAMES.filter(([id])=>W[id].how!=='real'&&picks[id]&&cfpoAlive(F,W,picks[id])).reduce((a,[id])=>a+CFPO_PTS[id[0]],0)), 'if every pick you have left wins')+'</div>'; }
function cfpoAlive(F, W, name){ return !CFPK_GAMES.some(([id])=>{ const g=W[id]; return g.how==='real'&&(g.x.t.name===name||g.y.t.name===name)&&g.w.t.name!==name; }); }
{ const _h=cfpkHTML; cfpkHTML=function(){ const O=cfpOfficial(); let html=_h.apply(this, arguments); if(!O||!html) return html;
    const picks=cfpkLoad(O.sig), lock=cfpoLocked();
    html=html.replace('<h2>Pick your bracket</h2>', '<h2>Your bracket</h2>');
    if(lock){ html=html.replace(/<button type="button" class="cfpk-reset">[^<]*<\/button>/,'').replace(/data-cfpk="/g,'disabled data-cfpk="').replace(/<span class="muted">tap a team[^<]*<\/span>/,'<span class="muted">locked at the first kickoff · scored as games finish</span>');
      html=html.replace('<div class="cfpx-hint">', cfpoScoreHTML(O.F, picks)+'<div class="cfpx-hint">'); }
    else html=html.replace(/<span class="muted">tap a team[^<]*<\/span>/,'<span class="muted">tap a team to send it on · locks at the first kickoff'+(isFinite(O.firstKick)?', '+esc(cfpoWhen({iso:new Date(O.firstKick).toISOString()})):'')+' · then it is scored against the hub</span>');
    return html; }; }
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('#cfpk [data-cfpk], #cfpk .cfpk-reset'); if(b&&cfpoLocked()){ e.preventDefault(); e.stopImmediatePropagation(); } }, true);

/* team pages: the Playoff tile says the real seed once the field is set */
{ const _t=cfpRankTile; cfpRankTile=function(t){ const h=_t.apply(this, arguments); return cfpOfficial()?h.replace(/(\d+) seed if the season ended today/,'No. $1 seed in the Playoff').replace('first four out if the season ended today','not in the Playoff field'):h; }; }

/* ---------- the page once the field is set ---------- */
function cfpoCalHTML(){ const base='djgolding.com/sports/cal/cfp-playoff.ics', web='webcal://'+base;
  return '<div class="cfpo-cal"><span>Every Playoff game on your calendar, with teams, times and TV filling in as they are set:</span><a href="'+web+'">iPhone / Outlook</a><a href="https://calendar.google.com/calendar/render?cid='+encodeURIComponent(web)+'" target="_blank" rel="noopener">Google</a></div>'; }
function cfpoRender(O){ setNav('playoff'); const fav=SETTINGS.fav&&T[SETTINGS.fav]&&T[SETTINGS.fav].level==='FBS'?SETTINGS.fav:'BYU';
  const D=cfpoDists(O.F), W=cfpkWalk(O.F, {}); const odds=O.F.map(x=>({x, c:D.f.W.get(x)||0})).sort((a,b)=>b.c-a.c);
  const next=CFPK_GAMES.map(([id])=>({id, b:O.slot[id]})).filter(o=>o.b&&o.b.st!=='FINAL').sort((a,b)=>a.b.iso<b.b.iso?-1:1)[0];
  const live=CFPK_GAMES.filter(([id])=>O.slot[id]&&cfpoLive(O.slot[id].st)).length;
  const champ=W.f.how==='real'?W.f.w:null;
  let html='<div class="page-head"><div><div class="eyebrow">College Football Playoff</div><h1>Playoff bracket</h1><div class="sub">The 12-team field is set. First-round games are on the higher seed’s campus; seeds 1-4 wait in the quarterfinals, which are bowl games like the semifinals; the title game is in Las Vegas. Times are '+esc(tzInfo().name)+'.</div></div></div>';
  html+='<div class="grid g3">'+(champ?tile('National champion', esc(tshort(champ.t.name)), 'No. '+champ.seed+' seed'):tile('Hub favorite', esc(tshort(odds[0].x.t.name)), cfpPct(odds[0].c)+' to win it all · No. '+odds[0].x.seed+' seed'))
    +(live?tile('On now', live+' Playoff game'+(live>1?'s':''), 'scores update every 30 seconds'):next?tile('Next game', esc(CFPO_ROUND[next.id[0]]), esc(cfpoWhen(next.b))+(next.b.tv?' · '+esc(next.b.tv.split('/')[0]):'')):tile('Next game','—',''))
    +tile('Longest shot in it', esc(tshort(odds[odds.length-1].x.t.name)), cfpPct(odds[odds.length-1].c)+' to win it all')+'</div>';
  html+='<div class="sec"><h2>The bracket</h2><span class="muted">'+(live?'live':'official field')+' · tap a team for its page</span></div><section id="cfpo-b">'+cfpoBracketHTML(O)+'</section>';
  html+='<div class="grid g2" style="margin-top:14px">'+cfpoPathHTML(O, fav)+'<div class="card"><div class="hd"><h3>First four out</h3><span class="mini">next in the committee’s final ranking</span></div><div class="bd">'+(cfpTodayField().out.map(y=>'<div class="cfp-out">'+chip(y.t.name,{norank:true})+' <span class="dim">'+(y.r<99?'No. '+y.r+' · ':'')+recStr(y.t.name)+'</span></div>').join('')||'<div class="mini">—</div>')+'</div></div></div>';
  html+='<div class="sec"><h2>Every Playoff game</h2><span class="muted">dates, TV and sites from ESPN · hub chance and hub line on each matchup</span></div><section id="cfpo-g">'+cfpoGamesHTML(O)+'</section>'+cfpoCalHTML();
  html+=cfpkHTML();
  html+='<div class="note" style="margin-top:14px"><b>How the odds work.</b> Every game uses the hub’s power ratings: the higher seed gets '+HFA+' points at home in the first round, every later game is neutral. The chances add up every possible path through the bracket, and games already played count as played. The hub line is the same rating gap in points; the posted line is the betting line from ESPN when there is one.</div>';
  view.innerHTML=html; cfpLines(); cfpoPoll(); }
{ const _r=renderCFP; renderCFP=function(){ const O=cfpOfficial(); if(O&&/^#\/playoff(\/fbs)?\/?$/.test(location.hash||'#/playoff')) return cfpoRender(O); _r.apply(this, arguments);
    /* before the field is set: the calendar links and your team's path in the "season ended today" field */
    const v=document.getElementById('view'); if(!v||!/^#\/playoff(\/fbs)?\/?$/.test(location.hash||'#/playoff')) return; const k=document.getElementById('cfpk'); if(k&&!v.querySelector('.cfpo-cal')) k.insertAdjacentHTML('beforebegin', cfpoCalHTML()); }; }

/* ---------- live scores while a Playoff game is on ---------- */
let CFPO_T=0;
function cfpoPoll(){ clearTimeout(CFPO_T); const O=cfpOfficial(); if(!O) return; const now=Date.now();
  const soon=CFPK_GAMES.some(([id])=>{ const b=O.slot[id]; if(!b||b.st==='FINAL') return false; const k=Date.parse(b.iso); return cfpoLive(b.st)||(k&&now>=k-10*60e3&&now<k+6*3600e3); });
  if(!soon) return;
  CFPO_T=setTimeout(()=>{ if(!document.getElementById('cfpo-b')||document.hidden){ if(document.getElementById('cfpo-b')) cfpoPoll(); return; }
    fetch(LIVE_API+'/scoreboard?post=1', {cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{ if(!j||!j.games) return; let ch=false;
      j.games.forEach(g=>{ const b=BOWLS.find(x=>x.id===String(g.id)); if(!b||!/Playoff/i.test(b.name)) return; const st=String(g.st||'').replace(/^STATUS_/,''); const as=g.away&&g.away.s!==''?+g.away.s:null, hs=g.home&&g.home.s!==''?+g.home.s:null;
        if(b.st!==st||b.as!==as||b.hs!==hs){ b.st=st; b.as=as; b.hs=hs; ch=true; } });
      if(ch){ const O2=cfpOfficial(); const sx=window.scrollX, sy=window.scrollY; const bw=document.querySelector('#cfpo-b .cfpx-wrap'), sl=bw?bw.scrollLeft:0;
        const B=document.getElementById('cfpo-b'), Gs=document.getElementById('cfpo-g'); if(B&&O2) B.innerHTML=cfpoBracketHTML(O2); if(Gs&&O2) Gs.innerHTML=cfpoGamesHTML(O2);
        const bw2=document.querySelector('#cfpo-b .cfpx-wrap'); if(bw2) bw2.scrollLeft=sl; try{ cfpkDraw(); }catch(e){} window.scrollTo(sx,sy); try{ cfpLines(); }catch(e){} } })
      .catch(()=>{}).then(()=>cfpoPoll()); }, 30000); }

/* ---------- team pages (2026-12-06, Jamo: "Update the BYU team card and schedule with new playoff information") ----------
   A team in the field gets a Playoff card at the top of its page (seed, its next Playoff game with time, TV and site, the
   hub's chance and line, its chance to win it all) and a Postseason part at the end of its schedule: the Playoff games it
   has, then the rest of its possible path. A team in a bowl instead gets its bowl game there. */
function cfpoTeamState(O, name){ const me=O.F.find(x=>x.t.name===name); if(!me) return null; const W=cfpkWalk(O.F, {});
  const fed={r0:[],r1:[],r2:[],r3:[],q0:['r0'],q1:['r1'],q2:['r2'],q3:['r3'],s0:['q0','q1','r0','r1'],s1:['q2','q3','r2','r3'],f:['s0','s1','q0','q1','q2','q3','r0','r1','r2','r3']};
  let last=null, next=null; for(const [id] of CFPK_GAMES){ const g=W[id]; if(g.x!==me&&g.y!==me) continue; const set=fed[id].every(k=>W[k].how==='real'); if(!set) continue;
    if(g.how==='real'){ last={id,g}; if(g.w!==me) return {me, W, out:last}; } else if(!next) next={id,g}; }
  return {me, W, last, next, champ:W.f.how==='real'&&W.f.w===me}; }
function cfpoTeamCardHTML(name){ const O=cfpOfficial(); if(!O) return ''; const S=cfpoTeamState(O, name); if(!S) return ''; const t=T[name], nm=esc(tshort(name));
  const D=cfpoDists(O.F), champ=D.f.W.get(S.me)||0; let body='';
  if(S.champ) body='<div class="cfpo-big">National champion</div><div class="mini">Won the title game '+(S.last?S.last.g.real.xs+'-'+S.last.g.real.ys:'')+'.</div>';
  else if(S.out){ const g=S.out.g, o=g.x===S.me?g.y:g.x, ms=g.x===S.me?g.real.xs:g.real.ys, os=g.x===S.me?g.real.ys:g.real.xs;
    body='<div class="cfpo-big">Season over</div><div>Lost '+ms+'-'+os+' to <i class="cfpo-sd">'+o.seed+'</i> '+chip(o.t.name,{norank:true})+' in the '+esc(CFPO_ROUND[S.out.id[0]].toLowerCase())+'.</div>'; }
  else if(S.next){ const g=S.next.g, o=g.x===S.me?g.y:g.x, b=O.slot[S.next.id], p=g.x===S.me?g.p:1-g.p, on=b&&cfpoLive(b.st);
    const home=S.next.id[0]==='r'?(g.x===S.me?'at home, '+esc(S.me.t.stadium||nm+' home'):'at '+esc(o.t.stadium||tshort(o.t.name)+' home')):esc(cfpoSite(b,S.next.id));
    body='<div class="cfpo-next"><span class="cfpo-rd">'+esc(CFPO_ROUND[S.next.id[0]])+(on?' · <b class="cfpo-live">Live</b>':'')+'</span><span class="cfpo-vsl">vs <i class="cfpo-sd">'+o.seed+'</i> '+chip(o.t.name,{norank:true})+'</span>'
      +'<span class="cfpo-meta">'+[esc(cfpoWhen(b)), b&&b.tv?esc(b.tv.split('/')[0]):'', home].filter(Boolean).join(' · ')+'</span></div>'
      +'<div class="bw-line"><span>Hub: '+nm+' <b>'+Math.round(p*100)+'%</b> · '+cfpoLine(g.x,g.y,g.adv)+'</span>'+(cfpoPosted(b)?'<span>Line: '+cfpoPosted(b)+'</span>':'')+(b&&b.total!=null?'<span>Total '+b.total+'</span>':'')+'</div>'; }
  return '<div class="card cfpo-card" style="--tc:'+uiColor(t)+'"><div class="bd"><div class="eyebrow">College Football Playoff · No. '+S.me.seed+' seed'+(S.me.rk?' · No. '+S.me.rk+' in the final ranking':'')+'</div>'+body
    +(!S.out&&!S.champ?'<div class="cfpo-win">'+cfpPct(champ)+' to win it all, by the hub’s ratings</div>':'')+'<a class="rc-go" href="#/playoff/fbs">The bracket and '+nm+'’s whole path ›</a></div></div>'; }
function cfpoTeamPostHTML(name){ const O=cfpOfficial(); const mine=BOWLS.filter(b=>norm(b.away)===name||norm(b.home)===name).sort((a,b)=>a.iso<b.iso?-1:1);
  const S=O&&cfpoTeamState(O, name); if(!mine.length&&!S) return '';
  let html='<div class="sec" id="s-post"><h2>Postseason</h2><span class="muted">'+(S?'College Football Playoff · No. '+S.me.seed+' seed':'bowl season')+'</span></div>';
  /* 12-08 tighten: while the team is alive in the Playoff, the card up top and the path below already show its next game, so the row would be a third copy */
  const rows=S&&!S.out&&!S.champ?mine.filter(b=>!/Playoff/.test(b.name)):mine;
  if(rows.length) html+='<div class="bw-list">'+rows.map(bowlRowHTML).join('')+'</div>';
  if(S&&!S.out&&!S.champ) html+='<div style="margin-top:12px">'+cfpoPathHTML(O, name)+'</div>';
  return html; }
{ const _rt=renderTeam; renderTeam=function(name){ _rt.apply(this, arguments); const tn=norm((name||'').split('#')[0]); if(!T[tn]||!view) return;
    const card=cfpoTeamCardHTML(tn); if(card){ const ov=document.getElementById('s-over'); const g2=ov&&ov.nextElementSibling&&ov.nextElementSibling.classList.contains('grid')?ov.nextElementSibling:ov; if(g2) g2.insertAdjacentHTML('afterend', card); }
    const post=cfpoTeamPostHTML(tn); if(post&&!document.getElementById('s-post')){ const an=document.getElementById('s-analytics'); if(an) an.insertAdjacentHTML('beforebegin', post); } }; }

/* ---------- BYU field position #/field (2026-12-03, Jamo picked "Field-position map for BYU's season") ----------
   Every BYU drive and every opponent drive this season from ESPN's drive logs (byu_drives.json, written by
   fetch_byu_flags.pl from the same requests as the penalty tracker). A drive is [side B|O, start, end, result, plays,
   yards, quarter]; spots are yards from the offense's own goal line (25 = its own 25, 75 = the other team's 25).
   Overtime possessions start at the 25 by rule, so they are left out of every number here. */
const BYUD = loadJSON('d-byudrives') || {games: []};
const FP_OUT = [['td', 'Touchdown', 'var(--good)'], ['fg', 'Field goal', 'var(--gold,#e0a100)'], ['to', 'Turnover', 'var(--bad)'], ['no', 'No points', 'var(--ink-3)']];
const fpCat = r => r === 'td' || r === 'fg' || r === 'to' ? r : 'no';
const fpSpot = s => s == null ? '—' : s < 49.95 ? 'own ' + num1(s) : s > 50.05 ? 'opp ' + num1(100 - s) : 'midfield';
const fpAvg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
function fpPct(a, p){ if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); const i = (s.length - 1) * p, lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); }
/* one side's numbers from a list of drives */
function fpSide(dr){ const reg = dr.filter(d => d[6] < 5); const sp = reg.map(d => d[1]).filter(s => s != null);
  const rz = reg.filter(d => d[3] === 'td' || (d[2] != null && d[2] >= 80)); const out = {}; reg.forEach(d => { const c = fpCat(d[3]); out[c] = (out[c] || 0) + 1; });
  return {n: reg.length, sp, avg: fpAvg(sp), p25: fpPct(sp, .25), p75: fpPct(sp, .75), short: sp.filter(s => s >= 50).length, deep: sp.filter(s => s < 15).length,
    rz: rz.length, rzTd: rz.filter(d => d[3] === 'td').length, tno: reg.filter(d => d[3] === 'punt' && d[4] <= 3).length,
    sc: reg.filter(d => d[3] === 'td' || d[3] === 'fg').length, out, reg}; }
function fpAll(){ if (fpAll.c) return fpAll.c; const games = (BYUD.games || []).filter(g => g.dr && g.dr.length);
  const all = games.flatMap(g => g.dr); return fpAll.c = {games, B: fpSide(all.filter(d => d[0] === 'B')), O: fpSide(all.filter(d => d[0] === 'O'))}; }
const fpSigned = (x, d) => (x > 0 ? '+' : x < 0 ? '−' : '') + (d ? num1(Math.abs(x)) : Math.abs(x));
/* the field strip: each lane shows where the middle half of the drives started (band) and the average (dot) */
function fpStripHTML(B, O){ const col = uiColor(team('BYU'));
  const lane = (lbl, S, c) => '<div class="fp-lane"><div class="fp-lh"><b>' + lbl + '</b><span>' + fpSpot(S.avg) + '</span></div><div class="fp-track">'
    + (S.p25 != null ? '<span class="fp-band" style="left:' + S.p25 + '%;width:' + Math.max(1, S.p75 - S.p25) + '%;background:' + c + '"></span>' : '')
    + (S.avg != null ? '<span class="fp-dot" style="left:' + S.avg + '%;background:' + c + '" title="Average start: ' + fpSpot(S.avg) + '"></span>' : '') + '</div></div>';
  const ticks = [10, 20, 30, 40, 50, 60, 70, 80, 90].map(y => '<span style="left:' + y + '%">' + (y <= 50 ? y : 100 - y) + '</span>').join('');
  return '<div class="fp-strip"><div class="fp-ends"><span>Own goal line</span><span>Opponent’s goal line</span></div>' + lane('BYU', B, col) + lane('Opponents', O, 'var(--ink-3)')
    + '<div class="fp-ticks">' + ticks + '</div>'
    + '<div class="mini" style="margin-top:6px">Dot = average start · bar = where the middle half of the drives started · the shaded end is the red zone.</div></div>'; }
/* where drives start, in 10-yard slices, and what came of them */
const FP_BINS = [[1, 9, 'Own 1–9'], [10, 19, 'Own 10–19'], [20, 29, 'Own 20–29'], [30, 39, 'Own 30–39'], [40, 49, 'Own 40–49'], [50, 59, 'Midfield to opp 41'], [60, 69, 'Opp 40–31'], [70, 79, 'Opp 30–21'], [80, 89, 'Opp 20–11'], [90, 99, 'Opp 10–1']];
function fpBinsHTML(S, max){ return '<div class="fp-bins">' + FP_BINS.map(b => { const ds = S.reg.filter(d => d[1] != null && d[1] >= b[0] && d[1] <= b[1]); const n = ds.length;
    const sc = ds.filter(d => d[3] === 'td' || d[3] === 'fg').length; const seg = FP_OUT.map(o => { const k = ds.filter(d => fpCat(d[3]) === o[0]).length; return k ? '<i style="width:' + (k / n * 100) + '%;background:' + o[2] + '" title="' + o[1] + ': ' + k + '"></i>' : ''; }).join('');
    return '<div class="fp-bin' + (n ? '' : ' none') + '"><span class="fp-bl">' + b[2] + '</span><span class="fp-bt"><span class="fp-bb" style="width:' + (n ? Math.max(3, n / max * 100) : 0) + '%">' + seg + '</span></span><b>' + n + '</b><span class="fp-bs">' + (n ? Math.round(sc / n * 100) + '% scored' : '') + '</span></div>'; }).join('') + '</div>'; }
function renderField(){ setNav('teams'); const A = fpAll(); const B = A.B, O = A.O;
  let html = backBar('#/team/BYU', '<a href="#/team/BYU">BYU</a>') + '<div class="page-head"><div><div class="eyebrow">' + chip('BYU', {norank: true}) + ' · field position</div><h1>BYU field position</h1><div class="sub">Where every BYU drive and every opponent drive started this season, and what came of it, from ESPN’s drive logs. Overtime possessions start at the 25 by rule, so they are left out.</div></div></div>';
  if (!B.n || B.avg == null) { view.innerHTML = html + '<div class="note">No drive data yet.</div>'; return; }
  const edge = B.avg - O.avg; const pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  html += '<div class="grid g3">' + tile('BYU’s average start', fpSpot(B.avg), 'over ' + B.sp.length + ' drives in ' + A.games.length + ' games')
    + tile('Opponents’ average start', fpSpot(O.avg), 'over ' + O.sp.length + ' drives')
    + tile('Field-position edge', fpSigned(edge, 1) + ' yds', edge >= 0 ? 'BYU starts that much farther up the field each drive' : 'opponents start that much farther up the field each drive') + '</div>'
    + '<div class="grid g3" style="margin-top:10px">' + tile('Short fields', B.short + ' to ' + O.short, 'drives starting at midfield or closer, BYU to opponents')
    + tile('Red-zone touchdowns', pc(B.rzTd, B.rz), B.rzTd + ' of ' + B.rz + ' trips inside the 20 · opponents ' + pc(O.rzTd, O.rz))
    + tile('Three-and-outs', B.tno + ' to ' + O.tno, 'BYU’s, then the ones BYU’s defense forced') + '</div>';
  html += '<div class="card" style="margin-top:14px"><div class="hd"><h3>The season on one field</h3><span class="mini">BYU’s offense and its opponents’ offenses, both going left to right</span></div><div class="bd">' + fpStripHTML(B, O) + '</div></div>';
  const max = Math.max(1, ...[B, O].flatMap(S => FP_BINS.map(b => S.reg.filter(d => d[1] != null && d[1] >= b[0] && d[1] <= b[1]).length)));
  const legend = '<div class="legend" style="margin-top:8px">' + FP_OUT.map(o => '<span><i style="background:' + o[2] + '"></i>' + o[1] + '</span>').join('') + '</div>';
  html += '<div class="sec"><h2>Where drives start</h2><span class="muted">Drives by starting spot, with how each one ended. Bar length = number of drives.</span></div>'
    + '<div class="grid g2"><div class="card"><div class="hd"><h3>BYU’s offense</h3><span class="mini">' + B.n + ' drives · ' + pc(B.sc, B.n) + ' scored</span></div><div class="bd">' + fpBinsHTML(B, max) + legend + '</div></div>'
    + '<div class="card"><div class="hd"><h3>Opponents’ offenses</h3><span class="mini">' + O.n + ' drives · ' + pc(O.sc, O.n) + ' scored</span></div><div class="bd">' + fpBinsHTML(O, max) + legend + '</div></div></div>';
  /* game by game */
  html += '<div class="sec"><h2>Game by game</h2><span class="muted">Tap a game for its page. Edge = BYU’s average start minus the opponent’s.</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th>Game</th><th>Result</th><th class="r">BYU start</th><th class="r">Opp start</th><th class="r">Edge</th><th class="r" title="drives starting at midfield or closer">Short fields</th><th class="r" title="BYU drives ending in a turnover, then opponent drives">Turnovers</th></tr></thead><tbody>'
    + A.games.map(g => { const b = fpSide(g.dr.filter(d => d[0] === 'B')), o = fpSide(g.dr.filter(d => d[0] === 'O')); const e = b.avg != null && o.avg != null ? b.avg - o.avg : null; const w = g.bs > g.os;
      return '<tr class="click" data-href="#/game/' + esc(g.id) + '"><td><span class="dim">' + esc(String(g.d).slice(5).split('-').map(Number).join('/')) + '</span> ' + (g.h ? 'vs ' : 'at ') + esc(g.o) + '</td><td>' + (w ? '<span class="pos">W</span>' : '<span class="neg">L</span>') + ' ' + g.bs + '-' + g.os + '</td>'
        + '<td class="r">' + fpSpot(b.avg) + '</td><td class="r">' + fpSpot(o.avg) + '</td><td class="r">' + (e == null ? '—' : '<span class="' + (e > 0.05 ? 'pos' : e < -0.05 ? 'neg' : 'zero') + '">' + fpSigned(e, 1) + '</span>') + '</td>'
        + '<td class="r">' + b.short + '-' + o.short + '</td><td class="r">' + (b.out.to || 0) + '-' + (o.out.to || 0) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  html += '<div class="note" style="margin-top:12px">Starts are where ESPN’s drive log puts each drive’s first snap; after a touchback that is the 25. When the log puts a return drive at a goal line, the start is rebuilt from the yards the drive gained' + (BYUD.asof ? '. Updated ' + esc(String(BYUD.asof).replace(/^\w+ /, '')) + ' UTC.' : '.') + '</div>';
  view.innerHTML = html; }
function fpTeaserHTML(name){ if (name !== 'BYU') return ''; const A = fpAll(); if (!A.B.n || A.B.avg == null || A.O.avg == null) return ''; const e = A.B.avg - A.O.avg;
  return '<a class="card fl-teaser" href="#/field"><div class="bd"><div class="eyebrow">Field position</div><div>BYU starts at its <b>' + fpSpot(A.B.avg) + '</b>, opponents at their ' + fpSpot(A.O.avg).replace(/^own /, '') + ' · <b>' + fpSigned(e, 1) + '</b> yards a drive</div><div class="rc-go">Where every drive started and what came of it ›</div></div></a>'; }
function renderInjuries(sel){ setNav('injuries'); const by=INJF.teams&&INJF.teams.BYU;
  let html='<div class="page-head"><div><div class="eyebrow">Injury reports</div><h1>Who’s in, who’s out</h1><div class="sub">BYU first, built from the official Big 12 availability reports and what Kalani Sitake has said, with a source on every line. Every other team comes from Covers’ injury feed, which is unofficial.'+(INJC_STALE?' <b>Covers has not updated its college list since '+esc(INJC_LASTS)+', so treat those lines as out of date.</b>':'')+'</div></div></div>';
  if(by){
    html+='<div class="card ij-feat"><div class="hd"><h3>BYU injury report</h3><span class="mini">updated '+esc(INJF.updated||'')+'</span></div><div class="bd">'+(by.game?'<div class="ij-game">Next game: <b>'+esc(by.game.label)+'</b></div>':'')+(by.summary?'<p class="ij-sum">'+esc(by.summary)+'</p>':'')+injFeatRows(by,true)+'</div></div>';
    if(by.official) html+='<div class="card ij-off"><div class="bd"><b>The official report.</b> '+esc(by.official.next||'')+' '+esc(by.official.how||'')+(by.official.url?' <a href="'+esc(by.official.url)+'" target="_blank" rel="noopener">Big 12 availability reports ›</a>':'')+'</div></div>';
    if(by.watch&&by.watch.players&&by.watch.players.length) html+='<div class="card"><div class="hd"><h3>'+esc(by.watch.title||'Watch list')+'</h3></div><div class="bd"><p class="ij-sum" style="margin-top:0">'+esc(by.watch.note||'')+'</p>'+by.watch.players.map(p=>'<div class="ij-p"><div class="ij-h">'+injPill('Unconfirmed','info')+'<span class="ij-who"><b>'+esc(p.name)+'</b><span class="dim">'+(p.num?'#'+esc(p.num)+' ':'')+esc(p.pos||'')+'</span></span></div>'+(p.note?'<div class="ij-n">'+esc(p.note)+'</div>':'')+'</div>').join('')+(by.watch.src?'<div class="ij-src">Source: '+injSrc(by.watch.src)+'</div>':'')+'</div></div>';
    if(by.reports&&by.reports.length) html+='<div class="sec"><h2>BYU’s recent official reports</h2><span class="muted">as published</span></div><div class="grid g2">'+by.reports.map(r=>'<div class="card"><div class="hd"><h3>'+esc(r.game)+'</h3><span class="mini">'+esc(r.kind||'')+'</span></div><div class="bd">'+[['OUT','out',r.out],['DOUBTFUL','doubt',r.doubtful],['QUESTIONABLE','quest',r.questionable],['PROBABLE','likely',r.probable]].filter(x=>x[2]&&x[2].length).map(x=>'<div class="ij-grp">'+injPill(x[0],x[1])+'<span>'+x[2].map(esc).join(', ')+'</span></div>').join('')+(r.src?'<div class="ij-src">Source: '+injSrc([r.src])+'</div>':'')+'</div></div>').join('')+'</div>';
    const oppN=by.game&&by.game.opp, opp=oppN&&INJF.teams[oppN];
    if(opp) html+='<div class="sec"><h2>This week’s opponent: '+esc(oppN)+'</h2><span class="muted">verified</span></div><div class="card"><div class="bd">'+(opp.summary?'<p class="ij-sum" style="margin-top:0">'+esc(opp.summary)+'</p>':'')+injFeatRows(opp,true)+(opp.more?'<p class="mini dim">'+esc(opp.more)+(opp.official&&opp.official.url?' <a href="'+esc(opp.official.url)+'" target="_blank" rel="noopener">Full report ›</a>':'')+'</p>':'')+'</div></div>';
  }
  const names=Object.keys(INJC).filter(n=>!(INJF.teams&&INJF.teams[n])).sort((a,b)=>a.localeCompare(b)); const pick=sel&&INJC[sel]?sel:'';
  html+='<div class="sec" id="ij-all"><h2>Around college football</h2><span class="muted">unofficial · Covers injury feed</span></div><div class="ij-pick"><select id="ij-sel" aria-label="Pick a team"><option value="">Top 25 teams</option>'+names.map(n=>'<option value="'+esc(n)+'"'+(n===pick?' selected':'')+'>'+esc(n)+' ('+INJC[n].length+')</option>').join('')+'</select></div>';
  const list=pick?[pick]:names.filter(n=>team(n)&&team(n).ap).sort((a,b)=>team(a).ap-team(b).ap);
  html+=list.length?'<div class="grid g2 ij-grid">'+list.map(n=>'<div class="card"><div class="hd"><h3>'+chip(n)+'</h3><span class="mini">'+INJC[n].length+' listed</span></div><div class="bd">'+injCoversRows(n)+'</div></div>').join('')+'</div>':'<div class="note">No injuries listed for that team right now.</div>';
  html+='<div class="mini dim" style="margin-top:12px">Unofficial lists are compiled by Covers and can lag or be wrong; this page shows only the name, position, status and the date Covers listed it. For official status, each conference publishes availability reports before every game.</div>';
  view.innerHTML=html; const s=$('#ij-sel'); if(s) s.onchange=()=>{ location.hash='#/injuries'+(s.value?'/'+enc(s.value):''); }; if(pick){ const el=$('#ij-all'); if(el&&!QUIET) setTimeout(()=>gotoSection(el),0); } }
function renderTransfers(mode){ if(mode==='down'||mode==='up'||!portalYears().length) return renderTransfersLevels(mode==='up'?'up':'down'); const ps=(location.hash||'').replace(/^#\/?/,'').split('/'); renderPortal(ps[1]==='byu'?ps[2]:''); } /* patch121: #/transfers = the BYU portal */
function renderTransfersLevels(mode){ setNav('transfers'); mode=mode==='up'?'up':'down'; const back=backBar('#/teams'); const all=transferRows(); const down=all.filter(r=>r.dir==='down'), up=all.filter(r=>r.dir==='up'); const rows=(mode==='down'?down:up).slice().sort((a,b)=>(b.rt-a.rt)||(a.string-b.string)||a.team.disp.localeCompare(b.team.disp)); const p4n=down.filter(r=>r.p4).length; const byTeam={}; down.forEach(r=>{ byTeam[r.team.name]=(byTeam[r.team.name]||0)+1; }); const top=Object.entries(byTeam).sort((a,b)=>b[1]-a[1]); let html=back+'<div class="page-head"><div><div class="eyebrow">Transfers between levels</div><h1>'+(mode==='down'?'Down from FBS':'Up from FCS')+'</h1><div class="sub">'+(mode==='down'?'Players on FCS two-deeps who were at an FBS program last season, from 247Sports portal records and ESPN 2025 stat leaders. Power 4 (and Notre Dame) arrivals are highlighted.':'Players on FBS two-deeps who came up from the FCS: the names FBS staffs took from the level below.')+'</div></div></div>'; html+='<div class="toolbar"><div class="seg">'+(portalYears().length?'<a href="#/transfers">'+esc((RCLASS&&RCLASS.team)||'BYU')+' portal</a>':'')+'<a href="#/transfers/down" class="'+(mode==='down'?'on':'')+'">Down from FBS ('+down.length+')</a><a href="#/transfers/up" class="'+(mode==='up'?'on':'')+'">Up from FCS ('+up.length+')</a></div></div>'; if(mode==='down'){ html+='<div class="grid g4" style="margin-bottom:14px">'+tile('Former FBS players', String(down.length), 'on FCS two-deeps')+tile('From the Power 4', String(p4n), 'including Notre Dame')+tile('FCS teams with at least one', String(Object.keys(byTeam).length), 'of '+FCSD1.length)+tile('Most on one roster', top[0]?String(top[0][1]):'0', top[0]?T[top[0][0]].disp:'')+'</div>'; if(top.length) html+='<div class="mini" style="margin-bottom:12px">Deepest FBS pipelines: '+top.slice(0,8).map(x=>'<a href="#/team/'+enc(x[0])+'">'+esc(T[x[0]].disp)+'</a> ('+x[1]+')').join(' · ')+'</div>'; } html+='<div class="tblwrap"><table class="tbl"><thead><tr><th>Player</th><th>Pos</th><th>Now</th><th>From</th><th class="r">247</th><th>2026</th><th>2025</th><th class="c">String</th></tr></thead><tbody>'+rows.map(r=>'<tr class="click'+(mode==='down'&&r.p4?' hl':'')+'" data-href="#/team/'+enc(r.team.name)+'"><td><b>'+playerLink(r.team.name,r.pl.n)+'</b>'+(r.pl.cls?' <span class="dim">'+esc(r.pl.cls)+'</span>':'')+'</td><td>'+esc(r.pos)+'</td><td>'+chip(r.team.name,{norank:true})+'</td><td>'+chip(r.from.name,{short:true,norank:true})+' '+(mode==='down'?(r.p4?'<span class="pill gold">Power 4</span>':'<span class="pill acc">Group of 5</span>'):'<span class="pill line">'+esc(r.from.conf)+'</span>')+'</td><td class="r">'+(r.pl.rt?esc(String(r.pl.rt))+(r.pl.stars?' <span class="dim">'+'★'.repeat(Math.min(5,+r.pl.stars))+'</span>':''):'<span class="dim">—</span>')+'</td><td class="small">'+(function(){ const p=seasonProd(r.team.name, r.pl.n, r.pos); return p?'<b>'+esc(p)+'</b>':'<span class="dim">—</span>'; })()+'</td><td class="small">'+(r.pl.s25?esc(fmtStat(r.pl.s25)):'<span class="dim">—</span>')+'</td><td class="c">'+(r.string===0?'starter':'backup')+'</td></tr>').join('')+'</tbody></table></div>'; if(!rows.length) html+='<div class="note">Nothing found yet.</div>'; html+='<div class="mini" style="margin-top:10px">The 2026 column shows production so far this season, taken from the box scores, so an empty cell means he has not recorded a stat yet. FCS two-deeps are projected from rosters, 2025 production and 247 ratings; FBS two-deeps come from Ourlads. A player only appears here when his prior school is known.</div>'; view.innerHTML=html; }

/* ---------- matchup edges + the short version (2026-11-12, analytics upgrade: Jamo picked stat ranks everywhere,
   matchup edges on game pages, deeper player analytics and a plain-English read, one hub at a time; CFB first) ----------
   Both are built from the FBS stat ranks (statRanks), nothing is written by AI.
   - Matchup edges (game pages, FBS vs FBS): each offense unit's rank next to the rank of the defense unit it faces, who
     has the edge (20+ spots apart = edge, 50+ = big edge), and the up-to-three widest gaps spelled out.
   - The short version (team pages): where the offense and defense stand, what the team is best and worst at, how it
     moves the ball, and its record in one-score games. */
const EDGE_PAIRS=[['Scoring','ppg','papg','scoring offense','scoring defense'],['Running the ball','rush','aRush','run game','run defense'],['Throwing it','pass','aPass','passing game','pass defense'],
  ['Yards per play','ypp','aYpp','offense per play','defense per play'],['Protecting the passer','sacksAg','sacks','pass protection','pass rush'],['Taking care of the ball','to','take','ball security','knack for takeaways']];
function edgeRows(off, def){ const R=statRanks(false); return EDGE_PAIRS.map(p=>{ const o=R[p[1]].m[off], d=R[p[2]].m[def]; return o&&d?{p, o, d, gap:d.r-o.r}:null; }).filter(Boolean); }
function matchupEdgesHTML(g){ const a=team(g.away), h=team(g.home); if(a.tbd||h.tbd||a.level!=='FBS'||h.level!=='FBS') return ''; const R=statRanks(false); if(!R.yds.m[a.name]||!R.yds.m[h.name]) return '';
  const side=(off,def)=>'<div class="edg-side"><div class="edg-h">When '+esc(tshort(off.name))+' has the ball</div>'+edgeRows(off.name,def.name).map(x=>{ const who=Math.abs(x.gap)<20?null:(x.gap>0?off:def), big=Math.abs(x.gap)>=50;
    return '<div class="edg-r"><span class="k">'+esc(x.p[0])+'</span><span class="o">'+myOrd(x.o.r)+'<small> '+esc(tshort(off.name))+'</small></span><span class="d">'+myOrd(x.d.r)+'<small> '+esc(tshort(def.name))+' D</small></span><span class="e'+(who?(big?' big':' on'):'')+'"'+(who?' style="--ec:'+uiColor(who)+'"':'')+'>'+(who?esc(tshort(who.name)):'even')+'</span></div>'; }).join('')+'</div>';
  const top=edgeRows(a.name,h.name).map(x=>Object.assign({off:a,def:h},x)).concat(edgeRows(h.name,a.name).map(x=>Object.assign({off:h,def:a},x))).filter(x=>Math.abs(x.gap)>=35).sort((x,y)=>Math.abs(y.gap)-Math.abs(x.gap)).slice(0,3);
  const say=x=>x.gap>0?'<b>'+esc(tshort(x.off.name))+'</b>’s '+x.p[3]+' ('+myOrd(x.o.r)+') against '+esc(tshort(x.def.name))+'’s '+x.p[4]+' ('+myOrd(x.d.r)+')':'<b>'+esc(tshort(x.def.name))+'</b>’s '+x.p[4]+' ('+myOrd(x.d.r)+') against '+esc(tshort(x.off.name))+'’s '+x.p[3]+' ('+myOrd(x.o.r)+')';
  return '<div class="card edg"><div class="hd"><h3>Matchup edges</h3><span class="mini">each unit’s FBS rank, out of '+R.yds.n+' · season to date</span></div><div class="bd">'
    +(top.length?'<div class="edg-top"><div class="edg-h">Biggest edges</div>'+top.map(x=>'<div class="edg-b" style="--ec:'+uiColor(x.gap>0?x.off:x.def)+'">'+say(x)+'</div>').join('')+'</div>':'<div class="mini" style="margin-bottom:8px">No unit has a clear edge on paper: every matchup is within 35 spots.</div>')
    +'<div class="edg-grid">'+side(a,h)+side(h,a)+'</div></div></div>'; }
function teamReadHTML(name){ const t=T[name]; if(!t||t.level!=='FBS') return ''; const R=statRanks(false); if(!R.yds.m[name]) return ''; const n=R.yds.n; const r=k=>R[k].m[name]?R[k].m[name].r:null;
  const tier=x=>x<=15?'one of the best in the country':x<=35?'strong':x<=n*0.55?'about average':x<=n*0.8?'below average':'near the bottom';
  const L=[['ppg','scoring'],['rush','running the ball'],['pass','throwing it'],['ypp','yards per play'],['td3','third downs'],['to','protecting the ball'],['sacksAg','pass protection'],['papg','keeping points off the board'],['aRush','stopping the run'],['aPass','defending the pass'],['aYpp','yards allowed per play'],['take','forcing turnovers'],['sacks','rushing the passer'],['penY','avoiding penalties']];
  const ranked=L.map(x=>({w:x[1], r:r(x[0])})).filter(x=>x.r); const best=ranked.slice().sort((x,y)=>x.r-y.r).filter(x=>x.r<=30).slice(0,3), worst=ranked.slice().sort((x,y)=>y.r-x.r).filter(x=>x.r>n-40).slice(0,2);
  let txt=''; if(r('ppg')) txt+='<b>Offense:</b> '+tier(r('ppg'))+' ('+myOrd(r('ppg'))+' in points).'; if(r('papg')) txt+=' <b>Defense:</b> '+tier(r('papg'))+' ('+myOrd(r('papg'))+' in points allowed).';
  if(best.length) txt+=' <b>Best at:</b> '+best.map(x=>x.w+' ('+myOrd(x.r)+')').join(', ')+'.'; if(worst.length) txt+=' <b>Soft spots:</b> '+worst.map(x=>x.w+' ('+myOrd(x.r)+')').join(', ')+'.';
  const sb=seasonBox(name); if(sb.g&&sb.rush+sb.pass>0){ const sh=sb.rush/(sb.rush+sb.pass); if(sh>=0.52) txt+=' Leans on the run ('+Math.round(sh*100)+'% of its yards).'; else if(sh<=0.36) txt+=' Lives through the air ('+Math.round((1-sh)*100)+'% of its yards).'; }
  /* 12-08 smarter read: one-score = 8 or fewer (the same cut as the BYU deck and the NFL hub; it said 7 here and 4-0 next to the deck's 4-2), plus two lines that only show when they say something:
     form (the last four games against the season, when the gap is a touchdown or more) and record against points (Pythagorean, exponent 2.37; shown at 1.5 wins or more off). */
  const S=stats(name), P=S.played, mg=g=>g.home===name?g.hs-g.as:g.as-g.hs;
  const close=P.filter(g=>Math.abs(g.hs-g.as)<=8), cw=close.filter(g=>mg(g)>0).length; if(close.length>=2) txt+=' '+cw+'-'+(close.length-cw)+' in one-score games (8 points or fewer).';
  if(P.length>=8){ const l4=P.slice(-4), a=P.reduce((x,g)=>x+mg(g),0)/P.length, b=l4.reduce((x,g)=>x+mg(g),0)/4, lw=l4.filter(g=>mg(g)>0).length;
    if(b-a>=7) txt+=' Playing better lately: '+lw+'-'+(4-lw)+' in the last four at '+sgn(b)+' points a game ('+sgn(a)+' on the season).'; else if(b-a<=-7) txt+=' Slipping lately: '+lw+'-'+(4-lw)+' in the last four at '+sgn(b)+' points a game ('+sgn(a)+' on the season).'; }
  if(P.length>=6&&S.pf>0&&S.pa>0){ const e=Math.pow(S.pf,2.37)/(Math.pow(S.pf,2.37)+Math.pow(S.pa,2.37))*P.length, d=S.w-e;
    if(Math.abs(d)>=1.5) txt+=' Its points scored and allowed are those of '+(/^(8|11|18)/.test(String(Math.round(e)))?'an ':'a ')+Math.round(e)+'-'+(P.length-Math.round(e))+' team, so it has won about '+num1(Math.abs(d))+' '+(d>0?'more':'fewer')+' than the scoring says.'; }
  return txt?'<div class="sec" id="s-read"><h2>The short version</h2><span class="muted">from this season’s numbers · ranks are out of '+n+' FBS teams</span></div><div class="note tread">'+txt+'</div>':''; }

/* ---------- team stat rankings (2026-11-12, Jamo: "add stat rankings in fbs. show where each team in every stat
   ranks"; "I went into baylor stats and it doesnt say where their offense and defense ranks") ----------
   Every FBS team's season numbers from the box scores (seasonBox), ranked 1..N for each stat; ties share a rank. On a
   team page each Season stats tile says where the team ranks and a "Where they rank" card lists every stat; Rankings >
   Team stats lists all teams for one stat at a time. With "vs P4 only" on, a team page ranks the P4-only numbers.
   A row is [key, name, group, value from a season box, lower is better, how to print it, short name]. */
const STAT_DEFS=[
  ['ppg','Points per game','Offense',b=>b.pf/b.g,0,1,'Points'],
  ['yds','Total yards per game','Offense',b=>b.yds/b.g,0,1,'Total yards'],
  ['pass','Passing yards per game','Offense',b=>b.pass/b.g,0,1,'Passing'],
  ['rush','Rushing yards per game','Offense',b=>b.rush/b.g,0,1,'Rushing'],
  ['ypp','Yards per play','Offense',b=>b.plays?b.yds/b.plays:null,0,2,'Yards per play'],
  ['td3','Third downs converted','Offense',b=>b.td3a?100*b.td3/b.td3a:null,0,'%','3rd down'],
  ['rzTd','Red zone touchdown rate','Offense',b=>b.rzT?100*b.rzTD/b.rzT:null,0,'%','Red zone TDs'],
  ['rzSc','Red zone scoring rate (TD or FG)','Offense',b=>b.rzT?100*(b.rzTD+b.rzFG)/b.rzT:null,0,'%','Red zone scoring'],
  ['fd','First downs per game','Offense',b=>b.fd/b.g,0,1,'First downs'],
  ['to','Giveaways per game','Offense',b=>b.to/b.g,1,1,'Giveaways'],
  ['sacksAg','Sacks allowed per game','Offense',b=>b.sacksAg/b.g,1,1,'Sacks allowed'],
  ['papg','Points allowed per game','Defense',b=>b.pa/b.g,1,1,'Points allowed'],
  ['aYds','Yards allowed per game','Defense',b=>b.aYds/b.g,1,1,'Yards allowed'],
  ['aPass','Passing yards allowed per game','Defense',b=>b.aPass/b.g,1,1,'Pass defense'],
  ['aRush','Rushing yards allowed per game','Defense',b=>b.aRush/b.g,1,1,'Run defense'],
  ['aYpp','Yards allowed per play','Defense',b=>b.aPlays?b.aYds/b.aPlays:null,1,2,'Yards per play'],
  ['aRzTd','Red zone touchdown rate allowed','Defense',b=>b.aRzT?100*b.aRzTD/b.aRzT:null,1,'%','Red zone TDs allowed'],
  ['aRzSc','Red zone scoring rate allowed (TD or FG)','Defense',b=>b.aRzT?100*(b.aRzTD+b.aRzFG)/b.aRzT:null,1,'%','Red zone D'],
  ['take','Takeaways per game','Defense',b=>b.take/b.g,0,1,'Takeaways'],
  ['sacks','Sacks per game','Defense',b=>b.sacksFor/b.g,0,1,'Sacks'],
  ['tfl','Tackles for loss per game','Defense',b=>b.tflFor/b.g,0,1,'Tackles for loss'],
  ['mov','Scoring margin per game','Overall',b=>(b.pf-b.pa)/b.g,0,'s1','Scoring margin'],
  ['tom','Turnover margin per game','Overall',b=>(b.take-b.to)/b.g,0,'s2','Turnover margin'],
  ['penY','Penalty yards per game','Overall',b=>b.penY/b.g,1,1,'Penalty yards'],
  ['poss','Time of possession','Overall',b=>b.poss/b.g,0,'t','Possession'],
  ['nEpa','Net EPA per play (offense minus defense)','Overall',b=>b.adv.en&&b.aAdv.en?b.adv.ep/b.adv.en-b.aAdv.ep/b.aAdv.en:null,0,'s2','Net EPA/play'],
  /* advanced, from the play-by-play (2026-12-15) */
  ['epa','EPA per play','Advanced offense',b=>b.adv.en?b.adv.ep/b.adv.en:null,0,'s2','EPA/play'],
  ['sr','Success rate','Advanced offense',b=>b.adv.n?100*b.adv.sc/b.adv.n:null,0,'%','Success rate'],
  ['big','Big-play rate (gains of 20+ yards)','Advanced offense',b=>b.adv.n?100*b.adv.bg/b.adv.n:null,0,'%','Big plays'],
  ['havA','Havoc allowed','Advanced offense',b=>b.adv.n?100*b.adv.hv/b.adv.n:null,1,'%','Havoc allowed'],
  ['stA','Runs stuffed at or behind the line','Advanced offense',b=>b.adv.rn?100*b.adv.st/b.adv.rn:null,1,'%','Runs stuffed'],
  ['fp','Average starting field position','Advanced offense',b=>b.adv.dr?b.adv.fp/b.adv.dr:null,0,'yl','Start spot'],
  ['p40','Points per trip inside the 40','Advanced offense',b=>b.adv.t4?b.adv.p4/b.adv.t4:null,0,2,'Pts per trip'],
  ['aEpa','EPA per play allowed','Advanced defense',b=>b.aAdv.en?b.aAdv.ep/b.aAdv.en:null,1,'s2','EPA/play allowed'],
  ['aSr','Success rate allowed','Advanced defense',b=>b.aAdv.n?100*b.aAdv.sc/b.aAdv.n:null,1,'%','Success allowed'],
  ['aBig','Big-play rate allowed (20+ yards)','Advanced defense',b=>b.aAdv.n?100*b.aAdv.bg/b.aAdv.n:null,1,'%','Big plays allowed'],
  ['hav','Havoc rate','Advanced defense',b=>b.aAdv.n?100*b.aAdv.hv/b.aAdv.n:null,0,'%','Havoc'],
  ['stuff','Run stuff rate','Advanced defense',b=>b.aAdv.rn?100*b.aAdv.st/b.aAdv.rn:null,0,'%','Stuff rate'],
  ['aFp','Opponents’ average starting field position','Advanced defense',b=>b.aAdv.dr?b.aAdv.fp/b.aAdv.dr:null,1,'yl','Opp. start spot'],
  ['aP40','Points allowed per trip inside the 40','Advanced defense',b=>b.aAdv.t4?b.aAdv.p4/b.aAdv.t4:null,1,2,'Pts per trip allowed']];
const ADV_HELP={epa:'Expected points added per play: how much each snap changed the points the offense could expect to score on the drive, from the hub’s own expected-points table built from every 2026 drive. Above 0 means plays added points on average.',
  sr:'A play is a success when it gains half the yards needed on 1st down, 70% on 2nd, or all of them on 3rd or 4th down.',
  big:'Share of plays that gained 20 yards or more.', hav:'Share of plays where the defense made a tackle for loss (sacks included), forced a fumble, intercepted a pass or broke one up.',
  stuff:'Share of runs (not sacks) stopped at or behind the line of scrimmage.', fp:'Where drives started on average: own 30 means 70 yards to go.',
  p40:'Points per drive that reached the opponent’s 40, a touchdown counting 7 and a field goal 3: how well a team finishes drives.', nEpa:'Offense EPA per play minus the EPA per play its defense allowed.'};
ADV_HELP.aEpa=ADV_HELP.epa; ADV_HELP.aSr=ADV_HELP.sr; ADV_HELP.aBig=ADV_HELP.big; ADV_HELP.havA=ADV_HELP.hav; ADV_HELP.stA=ADV_HELP.stuff; ADV_HELP.aFp=ADV_HELP.fp; ADV_HELP.aP40=ADV_HELP.p40;
const STAT_BY={}; STAT_DEFS.forEach(d=>{ STAT_BY[d[0]]=d; });
const STAT_RK={};
function statRanks(p4){ const ck=p4?'p4':'all', key=cfpKey(); if(STAT_RK[ck]&&STAT_RK[ck].key===key) return STAT_RK[ck].by;
  const rows=FBS.map(t=>({n:t.name, b:seasonBox(t.name, !!p4, true)})).filter(x=>x.b.g); const by={};
  STAT_DEFS.forEach(d=>{ const list=rows.map(x=>({n:x.n, v:d[3](x.b)})).filter(x=>x.v!=null&&isFinite(x.v)).sort((a,b)=>d[4]?a.v-b.v:b.v-a.v); const m={};
    list.forEach((x,i)=>{ m[x.n]={v:x.v, r:i&&Math.abs(list[i-1].v-x.v)<1e-9?m[list[i-1].n].r:i+1}; }); by[d[0]]={m, n:list.length, list}; });
  STAT_RK[ck]={key, by}; return by; }
function statFmt(d, v){ if(v==null||!isFinite(v)) return '—'; const f=d[5]; return f==='%'?num1(v)+'%':f==='t'?bmmss(v):f==='yl'?(v>50?'opp '+num1(100-v):'own '+num1(v)):f==='s1'?(v>0?'+':'')+num1(v):f==='s2'?(v>0?'+':'')+v.toFixed(2):f===2?v.toFixed(2):num1(v); }
function statRkOf(name, key, p4){ const R=statRanks(p4)[key]; return (R&&R.m[name])||null; }
/* "12th in FBS"; for the three where low is good and it isn't obvious, "12th fewest in FBS" */
function statRkTxt(name, key, p4){ const e=statRkOf(name,key,p4); return e?myOrd(e.r)+(key==='penY'||key==='to'||key==='sacksAg'?' fewest':'')+' in FBS':''; }
function teamRanksHTML(name, p4){ const t=T[name]; if(!t||t.level!=='FBS') return ''; const R=statRanks(p4); if(!R.yds.m[name]) return '';
  const grp=g=>'<div class="srk-g"><div class="srk-h">'+g+'</div>'+STAT_DEFS.filter(d=>d[2]===g).map(d=>{ const e=R[d[0]].m[name]; if(!e) return ''; const n=R[d[0]].n;
    return '<a class="srk-r" href="#/rankings/stats/'+d[0]+'"><span class="k">'+esc(d[1])+'</span><span class="v">'+esc(statFmt(d,e.v))+'</span><span class="r'+(e.r<=25?' top':e.r>n-25?' low':'')+'">'+myOrd(e.r)+'</span></a>'; }).join('')+'</div>';
  return '<div class="card srk" id="s-ranks" style="margin-top:12px"><div class="hd"><h3>Where '+esc(tshort(name))+' ranks in FBS</h3><span class="mini">out of '+R.yds.n+' teams'+(p4?' · games against Power 4 teams only':'')+' · green is top 25, red is bottom 25 · tap a stat for the full list</span></div><div class="bd"><div class="srk-grid">'+grp('Offense')+grp('Defense')+grp('Overall')+'</div></div></div>'; }
function statRankPageHTML(key){ const d=STAT_BY[key]||STAT_DEFS[0]; const R=statRanks(false)[d[0]]; const fav=SETTINGS.fav||'BYU';
  let html='<div class="srk-picks">'; ['Offense','Defense','Overall','Advanced offense','Advanced defense'].forEach(g=>{ html+='<div class="srk-pick"><span class="srk-h">'+g+'</span><div class="my-chips">'+STAT_DEFS.filter(x=>x[2]===g).map(x=>'<a class="my-chip'+(x[0]===d[0]?' on':'')+'" href="#/rankings/stats/'+x[0]+'">'+esc(x[6])+'</a>').join('')+'</div></div>'; });
  html+='</div><div class="sec"><h2>'+esc(d[1])+'</h2><span class="muted">'+(d[4]?'lowest first':'highest first')+' · '+R.n+' FBS teams · '+(/^Advanced/.test(d[2])||d[0]==='nEpa'?'from the play-by-play of every game, garbage time left out':'from the box scores of every game played')+'</span></div>'+(ADV_HELP[d[0]]?'<div class="mini" style="margin:-4px 0 10px">'+esc(ADV_HELP[d[0]])+'</div>':'');
  if(!R.n) return html+'<div class="note">No box scores yet. This fills in once games are played.</div>';
  return html+'<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th class="num">'+esc(d[6])+'</th><th class="num">Games</th><th class="num">Record</th></tr></thead><tbody>'
    +R.list.map(x=>'<tr class="click'+(x.n===fav?' hl':'')+'" data-href="#/team/'+enc(x.n)+'"><td class="rk num">'+R.m[x.n].r+'</td><td>'+chip(x.n,{norank:true})+'</td><td class="num"><b>'+esc(statFmt(d,x.v))+'</b></td><td class="num muted">'+seasonBox(x.n).g+'</td><td class="num muted">'+recStr(x.n)+'</td></tr>').join('')+'</tbody></table></div>'; }
/* ---------- unit rankings (2026-12-14, Jamo: "Add PFF analysis and rankings ... like top offensive lines"; PFF's grades are a
   paid product we may not copy, so Jamo picked the hub's own) ----------
   Four units for every FBS team, from the box scores only: offensive line (sacks allowed per dropback, tackles for loss
   allowed per play, yards per carry), passing game (adjusted yards per dropback = (pass yds - 45 x INT) / (attempts +
   sacks), completion rate, INT rate), and the same two from the defense's side (defensive front, pass coverage). Each rate
   is adjusted for the other side it faced: team rate - (its opponents' average on that rate - the FBS average), FCS
   opponents included. A unit's score is the weighted blend of the rates' z-scores among FBS teams; teams are ranked on
   it. College sacks count as runs, so yards per carry includes them. Not PFF: no film grading. */
const UNIT_DEFS=[
  ['ol','Offensive line','O-line','o',[['sackR','sacks allowed',1,.35,'%'],['tflR','TFL allowed per play',1,.30,'%'],['ypc','yds a carry',0,.35,1]]],
  ['pg','Passing game','Passing','o',[['aypd','adj. yds a dropback',0,.60,1],['cmp','completions',0,.25,'%'],['intR','INT rate',1,.15,'%']]],
  ['df','Defensive front','D-front','d',[['sackR','sack rate',0,.35,'%'],['tflR','TFL per play',0,.30,'%'],['ypc','yds a carry allowed',1,.35,1]]],
  ['pc','Pass coverage','Coverage','d',[['aypd','adj. yds a dropback allowed',1,.60,1],['cmp','completions allowed',1,.25,'%'],['intR','INT rate',0,.15,'%']]]];
const UNIT_BY={}; UNIT_DEFS.forEach(u=>{ UNIT_BY[u[0]]=u; });
let UNIT_RK=null;
function unitRates(x){ const db=x.att+x.sk, pl=x.att+x.ra; return { sackR:db?100*x.sk/db:null, tflR:pl?100*x.tfl/pl:null, ypc:x.ra?x.ry/x.ra:null, aypd:db?(x.py-45*x.int)/db:null, cmp:x.att?100*x.cmp/x.att:null, intR:x.att?100*x.int/x.att:null }; }
function unitRanks(){ const key=cfpKey(); if(UNIT_RK&&UNIT_RK.key===key) return UNIT_RK;
  const z=()=>({g:0,att:0,cmp:0,py:0,int:0,sk:0,ra:0,ry:0,tfl:0}); const acc={}, opps={};
  Object.values(BOX).forEach(b=>{ const ta=b.team.A||{}, th=b.team.H||{}; if(!ta.totalYards||!th.totalYards) return;
    [['A',b.away,b.home],['H',b.home,b.away]].forEach(([sd,me,op])=>{ const ts=b.team[sd], os=b.team[sd==='A'?'H':'A'];
      const a=acc[me]||(acc[me]={o:z(),d:z()}); const ca=bfrac(ts.completionAttempts), oa=bfrac(os.completionAttempts);
      const add=(o,s,ca2,sk,tfl)=>{ o.g++; o.att+=ca2[1]; o.cmp+=ca2[0]; o.py+=bnum(s.netPassingYards); o.int+=bnum(s.interceptions); o.ra+=bnum(s.rushingAttempts); o.ry+=bnum(s.rushingYards); o.sk+=sk; o.tfl+=tfl; };
      add(a.o, ts, ca, bnum(os.defSacks), bnum(os.defTfl)); add(a.d, os, oa, bnum(ts.defSacks), bnum(ts.defTfl)); (opps[me]||(opps[me]=[])).push(op); }); });
  const raw={}; Object.keys(acc).forEach(n=>{ raw[n]={o:unitRates(acc[n].o), d:unitRates(acc[n].d)}; });
  const fbs=FBS.map(t=>t.name).filter(n=>raw[n]&&acc[n].o.g); const by={};
  UNIT_DEFS.forEach(([k,,,side,mets])=>{ const other=side==='o'?'d':'o'; const adj={};
    mets.forEach(([m])=>{ const lg=fbs.map(n=>raw[n][other][m]).filter(v=>v!=null); const avg=lg.reduce((s,v)=>s+v,0)/(lg.length||1);
      fbs.forEach(n=>{ const v=raw[n][side][m]; if(v==null) return; const ov=opps[n].map(o=>raw[o]?raw[o][other][m]:null).filter(v=>v!=null); const oa=ov.length?ov.reduce((s,v)=>s+v,0)/ov.length:avg; (adj[n]||(adj[n]={}))[m]=v-(oa-avg); }); });
    const zs={}; mets.forEach(([m,,low])=>{ const vs=fbs.map(n=>adj[n]&&adj[n][m]).filter(v=>v!=null); const mu=vs.reduce((s,v)=>s+v,0)/(vs.length||1); const sd=Math.sqrt(vs.reduce((s,v)=>s+(v-mu)*(v-mu),0)/(vs.length||1))||1; zs[m]=n=>(adj[n][m]-mu)/sd*(low?-1:1); });
    const list=fbs.filter(n=>adj[n]&&mets.every(([m])=>adj[n][m]!=null)).map(n=>({n, v:mets.reduce((s,[m,,,w])=>s+w*zs[m](n),0), raw:raw[n][side]})).sort((a,b)=>b.v-a.v); const m={};
    const sdv=Math.sqrt(list.reduce((s,x)=>s+x.v*x.v,0)/(list.length||1))||1;
    list.forEach((x,i)=>{ m[x.n]={r:i+1, v:x.v, gr:Math.max(30,Math.min(99,60+12*x.v/sdv)), raw:x.raw, pct:list.length>1?1-i/(list.length-1):1}; }); by[k]={m, n:list.length, list}; });
  UNIT_RK={key, by}; return UNIT_RK; }
/* the grade: 60 + 12 x the blend in standard deviations, kept to 30-99, so an average unit is 60, about the top sixth
   is 70+, the top 5% 80+ and only a rare season 90+ - the bands PFF readers know (Jamo, 12-14) */
function unitTier(g){ return g>=90?'Elite':g>=80?'Very good':g>=70?'Above average':g>=60?'Average':g>=50?'Below average':'Poor'; }
function unitTierCls(g){ return g>=80?'top':g<50?'low':''; }
function unitFmt(f, v){ return v==null?'—':f==='%'?num1(v)+'%':num1(v); }
function unitLine(u, raw){ return u[4].map(([m,lab,,,f])=>unitFmt(f, raw[m])+' '+lab).join(' · '); }
function unitTeamHTML(name){ const t=T[name]; if(!t||t.level!=='FBS') return ''; const R=unitRanks().by; if(!R.ol.m[name]) return '';
  return '<div class="card srk" id="s-units" style="margin-top:12px"><div class="hd"><h3>Unit rankings</h3><span class="mini">grade 0-100 (60 average, 70+ above average, 80+ very good, 90+ elite) and rank among '+R.ol.n+' FBS teams · the hub’s own, from the box scores, adjusted for the opponents faced · tap a unit for the full list</span></div><div class="bd">'
    +UNIT_DEFS.map(u=>{ const e=R[u[0]].m[name]; if(!e) return ''; const n=R[u[0]].n; return '<a class="srk-r" href="#/rankings/units/'+u[0]+'"><span class="k"><b style="color:var(--ink)">'+esc(u[1])+'</b><span class="mini" style="display:block">'+esc(unitTier(e.gr))+' · '+esc(unitLine(u,e.raw))+'</span></span><span class="v">'+num1(e.gr)+'</span><span class="r'+(e.r<=25?' top':e.r>n-25?' low':'')+'">'+myOrd(e.r)+'</span></a>'; }).join('')+'</div></div>'; }
function unitPageHTML(key){ const u=UNIT_BY[key]||UNIT_DEFS[0]; const R=unitRanks().by[u[0]]; const fav=SETTINGS.fav||'BYU';
  let html='<div class="srk-picks"><div class="srk-pick"><div class="my-chips">'+UNIT_DEFS.map(x=>'<a class="my-chip'+(x[0]===u[0]?' on':'')+'" href="#/rankings/units/'+x[0]+'">'+esc(x[1])+'</a>').join('')+'</div></div></div>';
  html+='<div class="sec"><h2>Best '+esc(u[1].toLowerCase()+(u[0]==='pc'?'':'s'))+'</h2><span class="muted">'+R.n+' FBS teams · '+esc(u[4].map(x=>x[1]).join(', '))+', adjusted for opponents</span></div>';
  if(!R.n) return html+'<div class="note">No box scores yet. This fills in once games are played.</div>';
  return html+'<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th class="num">Grade</th><th class="num">Record</th></tr></thead><tbody>'
    +R.list.map(x=>{ const e=R.m[x.n]; return '<tr class="click'+(x.n===fav?' hl':'')+'" data-href="#/team/'+enc(x.n)+'"><td class="rk num">'+e.r+'</td><td style="white-space:normal">'+chip(x.n,{norank:true})+'<div class="mini" style="white-space:normal">'+esc(unitLine(u,x.raw))+'</div></td><td class="num"><b>'+num1(e.gr)+'</b><div class="mini">'+esc(unitTier(e.gr))+'</div></td><td class="num muted">'+recStr(x.n)+'</td></tr>'; }).join('')+'</tbody></table></div>'
    +'<div class="mini" style="margin-top:8px">Graded on the 0-100 scale PFF readers know: about 60 is average, 70+ above average, 80+ very good, 90+ elite. It is the hub’s own grade, not PFF’s: PFF grades every player on every snap from film; this is built from the stats that matter most for the unit. Each rate is adjusted for the '+(u[3]==='o'?'defenses':'offenses')+' the team faced (FCS opponents included), then blended: '+esc(u[4].map(x=>x[1]+' '+Math.round(x[3]*100)+'%').join(', '))+'. College sacks count as runs, so yards per carry includes them.</div>'; }

/* ---------- advanced stats card + ESPN FPI card for the team page's Analytics section (2026-12-15) ---------- */
const ADV_ROWS=[['EPA per play','epa','aEpa'],['Success rate','sr','aSr'],['Big plays (20+ yards)','big','aBig'],['Havoc plays','havA','hav'],['Runs stuffed','stA','stuff'],['Average start','fp','aFp'],['Points per trip inside the 40','p40','aP40']];
function advTeamHTML(name){ const t=T[name]; if(!t||t.other||t.tbd) return ''; const sb=seasonBox(name,false); if(!sb.advG) return ''; const fbs=t.level==='FBS';
  const cell=k=>{ const d=STAT_BY[k]; const v=d[3](sb); if(v==null||!isFinite(v)) return '<td class="num">—</td>'; const e=fbs?statRkOf(name,k,false):null; const n=e?statRanks(false)[k].n:0;
    return '<td class="num"><a href="#/rankings/stats/'+k+'" style="color:inherit;text-decoration:none"><b>'+esc(statFmt(d,v))+'</b>'+(e?'<div class="mini '+(e.r<=25?'pos':e.r>n-25?'neg':'')+'">'+myOrd(e.r)+'</div>':'')+'</a></td>'; };
  return '<div class="card" id="s-adv"><div class="hd"><h3>Advanced stats</h3><span class="mini">'+(fbs?'rank among FBS teams · ':'')+'from the play-by-play of '+sb.advG+' game'+(sb.advG>1?'s':'')+', garbage time left out · tap a number for the full list</span></div><div class="bd"><div class="tblwrap"><table class="tbl"><thead><tr><th></th><th class="num">Offense</th><th class="num">Defense</th></tr></thead><tbody>'
    +ADV_ROWS.map(r=>'<tr><td style="white-space:normal">'+esc(r[0])+'</td>'+cell(r[1])+cell(r[2])+'</tr>').join('')+'</tbody></table></div>'
    +'<div class="mini" style="margin-top:8px">EPA is expected points added per play, from the hub’s own expected-points table built from every 2026 drive; above 0 adds points. A success gains half the yards needed on 1st down, 70% on 2nd, all of them on 3rd or 4th. Havoc is tackles for loss (sacks included), fumbles, interceptions and pass breakups per play; on offense, lower is better. Garbage time: 2nd quarter up 39+, 3rd up 29+, 4th up 23+.</div></div></div>'; }
function fpiPct(v){ return v==null?'—':(v>=99.95?'100':v>0&&v<0.1?'<0.1':v===0?'0':num1(v))+'%'; }
function fpiTeamHTML(name){ const f=FPI[name]; if(!f) return ''; const n=FPI_N;
  const row=(k,v,r,sub)=>'<div class="srk-r"><span class="k"><b style="color:var(--ink)">'+esc(k)+'</b>'+(sub?'<span class="mini" style="display:block">'+esc(sub)+'</span>':'')+'</span><span class="v">'+esc(v)+'</span>'+(r?'<span class="r'+(r<=25?' top':r>n-25?' low':'')+'">'+myOrd(r)+'</span>':'')+'</div>';
  return '<div class="card srk" id="s-fpi"><div class="hd"><h3>ESPN FPI</h3><span class="mini">ESPN’s Football Power Index, as ESPN publishes it · rank among '+n+' FBS teams · <a href="#/rankings/fpi">full list</a></span></div><div class="bd">'
    +row('FPI rating', (f.fpi>0?'+':'')+num1(f.fpi), f.rk, 'points better than an average FBS team on a neutral field')
    +(f.eO!=null?row('Offense efficiency', num1(f.eO), f.rO, 'ESPN’s 0-100 per-play efficiency, adjusted for opponents'):'')
    +(f.eD!=null?row('Defense efficiency', num1(f.eD), f.rD):'')
    +(f.eS!=null?row('Special teams efficiency', num1(f.eS), f.rS):'')
    +(f.pw!=null&&f.pl!=null?row('Projected record', f.pw+'-'+f.pl, null, 'ESPN’s projection, bowl or Playoff included'):'')
    +(f.ti||f.tg||f.po?row('National title', fpiPct(f.ti), null, fpiPct(f.po)+' to make the Playoff · '+fpiPct(f.tg)+' to reach the title game'):'')
    +'<div class="mini" style="margin-top:8px">ESPN’s numbers, not the hub’s: the power ratings, picks and projections on this site come from the hub’s own model.</div></div></div>'; }
function advFpiHTML(name){ const a=advTeamHTML(name), f=fpiTeamHTML(name); if(!a&&!f) return ''; return '<div class="grid g2" style="margin-top:14px">'+a+f+'</div>'; }
function fpiPageHTML(){ const fav=SETTINGS.fav||'BYU'; const L=Object.keys(FPI).sort((a,b)=>FPI[a].rk-FPI[b].rk); if(!L.length) return '<div class="note">ESPN’s FPI has not loaded yet. It fills in with the next data refresh.</div>';
  return '<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th class="num">FPI</th><th class="num">Title</th><th class="num">Record</th></tr></thead><tbody>'
    +L.map(n=>{ const f=FPI[n]; return '<tr class="click'+(n===fav?' hl':'')+'" data-href="#/team/'+enc(n)+'"><td class="rk num">'+f.rk+'</td><td style="white-space:normal">'+chip(n,{norank:true})+'<div class="mini" style="white-space:normal">Off '+num1(f.eO)+' · Def '+num1(f.eD)+' · ST '+num1(f.eS)+'</div></td><td class="num"><b>'+(f.fpi>0?'+':'')+num1(f.fpi)+'</b></td><td class="num muted">'+(f.ti?fpiPct(f.ti):'—')+'</td><td class="num muted">'+recStr(n)+'</td></tr>'; }).join('')+'</tbody></table></div>'
    +'<div class="mini" style="margin-top:8px">FPI is how many points better than an average FBS team a team is on a neutral field, per ESPN’s model. Off, Def and ST are ESPN’s 0-100 efficiency ratings. Title is ESPN’s chance to win the national title. The hub’s own power ratings and picks do not use FPI.</div>'; }

/* ---------- player cards (2026-11-12, Jamo: "add player cards to college football hub. Have player picture and number
   and stats") ----------
   A card = photo, jersey number, position and class, name, and the three season numbers that fit the player's role.
   Photos and numbers come from one small roster file per team (/cfb/data/pl/<ESPN team id>.json, made by
   make_player_ids.mjs from the ESPN roster pull; the photo is ESPN's headshot for that athlete id). The file is fetched
   the first time a team's cards or a player page are shown; until it lands, a card shows the depth chart's number and
   the player's initials, then redraws. Stats are season totals from the box scores (playerSeason).
   Team pages get a row of cards for the season's leaders; a player page gets the photo and number in its header. */
const PL_BASE=(/(^|\.)djgolding\.com$/.test(location.hostname)||/^(localhost|127\.0\.0\.1)$/.test(location.hostname))?'/cfb/data/pl/':'https://djgolding.com/cfb/data/pl/';
const PLR={};
function plrLoad(teamName){ const id=LOGO_IDS[teamName]; if(!id) return Promise.resolve(null); const c=PLR[teamName]||(PLR[teamName]={}); if(c.p) return c.p;
  return c.p=fetch(PL_BASE+id+'.json').then(r=>r.ok?r.json():null).then(j=>{ const m={}; ((j&&j.p)||[]).forEach(p=>{ const k=dkey(p[0]); if(k&&!m[k]) m[k]={n:p[0], no:p[1], pos:p[2], cls:p[3], id:p[4]}; }); c.m=m; return m; }).catch(()=>{ c.m={}; return c.m; }); }
function plrInfo(teamName, name){ const c=PLR[teamName]; return (c&&c.m&&c.m[dkey(name)])||null; }
const plrPhoto=id=>'https://a.espncdn.com/combiner/i?img=/i/headshots/college-football/players/full/'+id+'.png&w=220&h=160';
function plNoOf(teamName, name, info){ const ri=plrInfo(teamName,name); const no=(ri&&ri.no)||(info&&info.no)||''; return no?'#'+esc(no)+' ':''; }
/* the three numbers for a card, by what the player mostly does */
function pcardStats(season){ const by={}; season.forEach(e=>{ by[e.cat]=e; }); const ix=(e,lab)=>(BOXL[e.cat]||[]).indexOf(lab); const at=(e,lab)=>{ if(!e) return 0; const i=ix(e,lab); return i<0?0:(e.s[i]||0); }; const den=(e,lab)=>{ if(!e) return 0; const i=ix(e,lab); return i<0?0:(e.den[i]||0); };
  const P=by.passing, R=by.rushing, C=by.receiving, D=by.defensive, I=by.interceptions, K=by.kicking, U=by.punting; const n=v=>Math.round(v).toLocaleString(), d1=v=>String(+(+v).toFixed(1));
  if(P&&den(P,'C/ATT')>=15) return {role:'Passing', s:[[n(at(P,'YDS')),'pass yds'],[n(at(P,'TD')),'TD'],[n(at(P,'INT')),'INT']]};
  if(R&&at(R,'CAR')>=5&&at(R,'YDS')>=at(C,'YDS')) return {role:'Rushing', s:[[n(at(R,'YDS')),'rush yds'],[n(at(R,'TD')),'TD'],[num1(at(R,'YDS')/at(R,'CAR')),'a carry']]};
  if(C&&at(C,'REC')>=1) return {role:'Receiving', s:[[n(at(C,'REC')),'catches'],[n(at(C,'YDS')),'yards'],[n(at(C,'TD')),'TD']]};
  if(D&&at(D,'TOT')>=1){ const ints=at(I,'INT'); return {role:'Defense', s:[[n(at(D,'TOT')),'tackles'],[d1(at(D,'SACKS')),'sacks'],ints?[n(ints),'INT']:[d1(at(D,'TFL')),'for loss']]}; }
  if(K&&(den(K,'FG')||at(K,'PTS'))) return {role:'Kicking', s:[[at(K,'FG')+'/'+den(K,'FG'),'field goals'],[n(at(K,'PTS')),'points']]};
  if(U&&at(U,'NO')) return {role:'Punting', s:[[n(at(U,'NO')),'punts'],[num1(at(U,'YDS')/at(U,'NO')),'average']]};
  if(R&&at(R,'CAR')) return {role:'Rushing', s:[[n(at(R,'YDS')),'rush yds'],[n(at(R,'TD')),'TD']]};
  if(I&&at(I,'INT')) return {role:'Defense', s:[[n(at(I,'INT')),'INT']]};
  return {role:'', s:[]}; }
function pcardHTML(teamName, name){ const t=T[teamName]||team(teamName); const st=pcardStats(playerSeason(teamName,name)); const ent=playerEntry(teamName,name), ri=plrInfo(teamName,name);
  const no=(ri&&ri.no)||(ent.info&&ent.info.no)||'', pos=(ri&&ri.pos)||posOf(teamName,name)||'', cls=(ent.info&&ent.info.cls)||(ri&&ri.cls)||''; const lg=logoOf(t);
  const ini=String(name).split(/\s+/).map(x=>x.replace(/[^A-Za-z]/g,'')[0]||'').join('').slice(0,2).toUpperCase();
  return '<a class="pcd" href="#/player/'+enc(teamName)+'/'+enc(name)+'" data-n="'+esc(name)+'" style="--tc:'+uiColor(t)+'">'
    +'<span class="pcd-ph">'+(no?'<b class="pcd-no">'+esc(no)+'</b>':'')+(lg?'<img class="pcd-lg" src="'+lg.icon+'" alt="" loading="lazy">':'')+'<i class="pcd-ini" aria-hidden="true">'+esc(ini)+'</i>'+(ri&&ri.id?'<img class="pcd-img" src="'+plrPhoto(ri.id)+'" alt="" loading="lazy" onerror="this.remove()">':'')+'</span>'
    +'<span class="pcd-nm"><b>'+esc(name)+'</b><small>'+esc([pos,cls,st.role].filter(Boolean).join(' · '))+'</small></span>'
    +'<span class="pcd-st">'+st.s.map(x=>'<span><b>'+esc(x[0])+'</b><i>'+esc(x[1])+'</i></span>').join('')+'</span></a>'; }
function pcardRowHTML(name){ const seen={}, L=[]; seasonLeaders(name,false).forEach(x=>{ const k=dkey(x.e.n); if(!seen[k]){ seen[k]=1; L.push(x.e.n); } }); if(!L.length) return '';
  setTimeout(()=>plrFill(name),0);
  return '<div class="sec" id="s-cards"><h2>Player cards</h2><span class="muted">this season’s leaders · season totals · tap a card for the player’s page</span></div><div class="pcd-row" data-team="'+esc(name)+'">'+L.slice(0,12).map(n=>pcardHTML(name,n)).join('')+'</div>'; }
/* once a team's roster file is in: redraw its card rows with photos and numbers, and fill a player page's header */
function plrFill(teamName){ plrLoad(teamName).then(m=>{ if(!m) return;
  document.querySelectorAll('.pcd-row').forEach(row=>{ if(row.dataset.team!==teamName||row.dataset.done) return; row.dataset.done='1'; const names=[...row.querySelectorAll('.pcd')].map(c=>c.dataset.n); row.innerHTML=names.map(n=>pcardHTML(teamName,n)).join(''); });
  const ph=document.querySelector('.pl-ph'); if(!ph||ph.dataset.t!==teamName||ph.dataset.done) return; ph.dataset.done='1'; const ri=m[dkey(ph.dataset.n)]; if(!ri) return;
  const no=document.querySelector('.pl-no'); if(no&&ri.no) no.textContent='#'+ri.no+' ';
  if(ri.id){ const im=new Image(); im.alt=ph.dataset.n; im.onload=()=>{ if(!ph.isConnected) return; ph.textContent=''; ph.appendChild(im); ph.classList.add('has'); }; im.src=plrPhoto(ri.id); } }); }

/* ---------- my rankings ---------- */
/* Build your own top 25, rebuilt 2026-11-10 (Jamo: "Enhance build your own top 25 in the cfb hub"; he picked: easier
   on the phone, start from the committee, ballot check, smarter formula, your playoff bracket, you vs. the committee,
   week-by-week history; not sharing).
   - a list is {id,name,type:'manual'|'formula',teams:[],weights:{},updated,hist:{w<week>:{teams:[],at}}}. The open
     list (MY.active) is the one team pages and the Rankings tab show. Every change saves by itself.
   - hist keeps one ballot per hub week (CUR_WEEK), refreshed whenever the list is opened or changed that week; the
     arrows and the History tab compare with the latest earlier week.
   - formula items are scored by where a team stands among all FBS teams (ties share the middle), then weighted.
   - the bracket uses the same 2026 rules as cfpTodayField, fed with your order. */
const FACTORS=[['record','Win-loss record',6,'Results'],['sor','Strength of record',0,'Results'],['rw','Wins over ranked teams',0,'Results'],['margin','Scoring margin',4,'Results'],['form','Last four games',0,'Results'],
  ['rating','Power rating',10,'Team strength'],['ypp','Yards per play (net)',0,'Team strength'],['sos','Schedule strength',4,'Team strength'],
  ['cfp','Playoff committee',0,'Voters'],['polls','AP and Coaches polls',5,'Voters'],['ats','Against the spread',0,'Betting']];
const MY_PRESETS=[
  ['Balanced',{rating:10,record:6,sos:4,margin:4,polls:5},'A bit of everything: how good the team is, its record, its schedule and what the voters think.'],
  ['Most deserving',{record:9,sor:10,rw:6,sos:3,margin:1,form:1},'Résumé first: what the record is worth and who it came against.'],
  ['Best team',{rating:10,ypp:6,margin:5,sos:3,form:2},'Who would win on a neutral field, whatever the record says.'],
  ['Committee style',{record:7,sor:8,rw:6,sos:5,rating:5,margin:2,form:2},'Record and résumé, with an eye on how good the team looks.'],
  ['Hot right now',{form:10,margin:4,record:4,rating:4,ypp:2},'Who is playing the best football lately.']];
let MY = {lists:{}, active:null}; // lists: id -> {id,name,type:'manual'|'formula',teams:[],weights:{},updated,hist:{}}
let dbNS=null, dbUnsub=null;
let MYTAB='build', MYCMP='', MYHW=0, MYF=null, MYWHY='';
function loadLocal(){ try{ const raw=localStorage.getItem('sl-rankings'); if(raw){ const o=JSON.parse(raw); if(o&&o.lists) MY=o; } }catch(e){} }
function saveLocal(){ try{ localStorage.setItem('sl-rankings', JSON.stringify(MY)); }catch(e){} }
loadLocal();
function uid(){ return 'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
const myOrd=n=>n+(n%100>=11&&n%100<=13?'th':({1:'st',2:'nd',3:'rd'})[n%10]||'th');
function myIds(){ return Object.keys(MY.lists).sort((a,b)=>String(MY.lists[a].name).localeCompare(String(MY.lists[b].name))||(a<b?-1:1)); }
function myName(base){ const names=Object.values(MY.lists).map(x=>x.name); if(names.indexOf(base)<0) return base; let k=2; while(names.indexOf(base+' '+k)>=0) k++; return base+' '+k; }

/* what each formula item is worth for every FBS team: the raw number, where it stands (0 to 1) and its rank */
function formulaData(){ const key=cfpKey()+'|'+FBS.length+'|'+Object.keys(POLLS.CFP.ranks).length+'|'+Object.keys(POLLS.AP.ranks).length; if(MYF&&MYF.key===key) return MYF;
  let sor={}, ypp={}; try{ sor=sorAll().by; }catch(e){} try{ ypp=yp128All(false).m; }catch(e){}
  const rows=FBS.map(t=>{ const s=stats(t.name), gp=s.gp, so=sor[t.name], yp=ypp[t.name]; const last=s.played.slice(-4); let fm=0.5;
    if(last.length) fm=last.reduce((a,g)=>{ const mg=g.home===t.name?g.hs-g.as:g.as-g.hs; return a+(mg>0?1:0)+Math.max(-28,Math.min(28,mg))/56; },0)/last.length;
    return {t, v:{record:gp?(s.w+0.5)/(gp+1):0.5, sor:so&&so.n?-so.p+so.wa*1e-6:-2, /* 2026-12-08 (Jamo: "I want the ranked now as well"): wins over teams ranked today, not on the day of the game */ rw:rankedNowRec(t.name).w, margin:s.margin??0, form:fm, rating:t.rating, ypp:(yp&&yp.net!=null)?yp.net:-9, sos:s.sosAll??-30,
      cfp:t.cfp?26-t.cfp:0, polls:(t.apPts||0)+(t.coachesPts||0)+(t.apORV||0)+(t.coachesORV||0), ats:(s.ats.w+s.ats.l)?s.ats.w/(s.ats.w+s.ats.l):0.5}}; });
  const pc={}, rk={}, n=rows.length; FACTORS.forEach(f=>{ const k=f[0]; const vals=rows.map(r=>r.v[k]).sort((a,b)=>a-b); pc[k]={}; rk[k]={};
    rows.forEach(r=>{ const v=r.v[k]; let lo=0, eq=0; for(const x of vals){ if(x<v) lo++; else if(x===v) eq++; else break; } pc[k][r.t.name]=(lo+eq/2)/n; rk[k][r.t.name]=n-lo-eq+1; }); });
  return MYF={key, rows, pc, rk}; }
function formulaRank(weights){ weights=weights||{}; const D=formulaData(); const tot=FACTORS.reduce((n,f)=>n+(+weights[f[0]]||0),0)||1;
  return D.rows.map(r=>{ let sc=0; FACTORS.forEach(f=>{ sc+=(+weights[f[0]]||0)*D.pc[f[0]][r.t.name]; }); return {name:r.t.name, score:sc/tot*100}; }).sort((a,b)=>b.score-a.score||T[b.name].rating-T[a.name].rating); }
function listTeams(l){ if(!l) return []; if(l.type==='formula') return formulaRank(l.weights||{}).slice(0,25).map(x=>x.name); return (l.teams||[]).filter(n=>T[n]).slice(0,25); }
function myRankOf(name){ const l=MY.active&&MY.lists[MY.active]; if(!l) return null; const arr=listTeams(l); const i=arr.indexOf(name); return i<0?null:{rank:i+1,name:l.name}; }
/* a formula item in plain words for one team (the "Why" rows) */
function myFText(k, n){ const t=T[n], s=stats(n);
  if(k==='record') return recStr(n);
  if(k==='sor'){ let r=null; try{ r=sorRank(n); }catch(e){} return r?myOrd(r)+' best résumé':'no games yet'; }
  if(k==='rw'){ const rn=rankedNowRec(n); return rn.w+'-'+rn.l+' against teams ranked now'; }
  if(k==='margin') return s.margin==null?'no games yet':(s.margin>=0?'+':'')+num1(s.margin)+' points a game';
  if(k==='form'){ const L=s.played.slice(-4); const w=L.filter(g=>(g.home===n?g.hs-g.as:g.as-g.hs)>0).length; return L.length?w+'-'+(L.length-w)+' in the last '+(L.length===4?'four':L.length):'no games yet'; }
  if(k==='rating') return num1(t.rating);
  if(k==='ypp'){ let y=null; try{ y=yp128All(false).m[n]; }catch(e){} return y&&y.net!=null?(y.net>=0?'+':'')+y.net.toFixed(2)+' yards a play':'no box scores yet'; }
  if(k==='sos') return SOS_RANK[n]?myOrd(SOS_RANK[n])+' toughest schedule':'';
  if(k==='cfp') return t.cfp?'No. '+t.cfp+' with the committee':'not ranked by the committee';
  if(k==='polls') return 'AP '+(t.apPoll||'NR')+', Coaches '+(t.coaches||'NR');
  if(k==='ats') return s.ats.w+'-'+s.ats.l+' against the spread';
  return ''; }
function myPresetOf(w){ w=w||{}; return MY_PRESETS.findIndex(p=>FACTORS.every(f=>(+w[f[0]]||0)===(p[1][f[0]]||0))); }

/* the published rankings, and every FBS team in "best first" order for suggestions and for filling out a bracket */
function pollOrder(k){ const f=k==='cfp'?'cfp':k==='ap'?'apPoll':'coaches'; return Object.values(T).filter(t=>t[f]).sort((a,b)=>a[f]-b[f]||b.rating-a.rating).map(t=>t.name).slice(0,25); }
function myOrderAll(){ let so={}; try{ so=sorAll().by; }catch(e){} const r=n=>(so[n]&&so[n].rank)||999; return FBS.slice().sort((a,b)=>((a.cfp||99)-(b.cfp||99))||((a.apPoll||99)-(b.apPoll||99))||(r(a.name)-r(b.name))).map(t=>t.name); }

/* one ballot per week */
function myPrev(l){ const H=(l&&l.hist)||{}; const ws=Object.keys(H).map(k=>+k.slice(1)).filter(w=>w<CUR_WEEK&&H['w'+w]&&(H['w'+w].teams||[]).length).sort((a,b)=>b-a); return ws.length?{week:ws[0], teams:H['w'+ws[0]].teams}:null; }
function mySnap(l){ if(!l) return; const arr=listTeams(l); if(!arr.length) return; l.hist=l.hist||{}; const k='w'+CUR_WEEK, c=l.hist[k]; if(c&&(c.teams||[]).join('|')===arr.join('|')) return; l.hist[k]={teams:arr, at:Date.now()}; saveLocal(); }
function myMove(pv, n, i){ if(!pv||i>=25) return ''; const j=pv.teams.indexOf(n); if(j<0) return '<span class="my-mv new">NEW</span>'; const d=j-i; return d>0?'<span class="my-mv up">▲'+d+'</span>':d<0?'<span class="my-mv dn">▼'+(-d)+'</span>':''; }

/* where to start a hand-picked list from */
function mySeeds(l){ const S=[]; if(CFP_ON) S.push(['cfp','Playoff committee rankings','Polls']); S.push(['ap','AP Top 25','Polls'],['coaches','Coaches Poll','Polls']);
  const pv=myPrev(l); if(pv) S.push(['last','My Week '+pv.week+' ballot','My lists']);
  myIds().forEach(x=>{ const o=MY.lists[x]; if(o.id!==l.id&&listTeams(o).length) S.push(['l:'+o.id, o.name+(o.type==='formula'?' (formula)':''),'My lists']); });
  MY_PRESETS.forEach((p,i)=>S.push(['p:'+i,p[0]+' formula','Formula styles'])); S.push(['sor','Strength of record','Formula styles']); return S; }
function mySeedTeams(l, v){ if(v==='cfp'||v==='ap'||v==='coaches') return pollOrder(v); if(v==='last'){ const pv=myPrev(l); return pv?pv.teams.slice():[]; }
  if(v.slice(0,2)==='l:') return listTeams(MY.lists[v.slice(2)]); if(v.slice(0,2)==='p:'){ const p=MY_PRESETS[+v.slice(2)]; return p?formulaRank(p[1]).slice(0,25).map(x=>x.name):[]; }
  if(v==='sor'){ try{ return sorAll().order.slice(0,25); }catch(e){ return []; } } return []; }

/* ballot check: spots where the list goes against the results */
function myH2H(a,b){ let aw=0,bw=0,lb=null; (teamGames[a]||[]).forEach(g=>{ if(!g.played) return; if((g.home===a?g.away:g.home)!==b) return; const am=g.home===a?g.hs-g.as:g.as-g.hs; if(am>0) aw++; else { bw++; lb=g; } }); return {aw,bw,lb}; }
function myFlags(l){ const arr=listTeams(l), F=[], man=l.type!=='formula'; if(!arr.length) return F; const nm=n=>'<b>'+esc(tshort(n))+'</b>';
  if(man&&arr.length<25) F.push({k:'short', html:'Your list has '+arr.length+' team'+(arr.length===1?'':'s')+'. Add '+(25-arr.length)+' more to fill out the Top 25.'});
  for(let i=0;i<arr.length;i++) for(let j=i+1;j<arr.length;j++){ const a=arr[i], b=arr[j], h=myH2H(a,b); if(h.bw>h.aw&&h.lb){ const g=h.lb;
    F.push({k:'h2h', html:nm(b)+' beat '+nm(a)+' '+Math.max(g.hs,g.as)+'-'+Math.min(g.hs,g.as)+' on '+fmtDate(g.date,false)+', but you have '+esc(tshort(a))+' at No. '+(i+1)+' and '+esc(tshort(b))+' at No. '+(j+1)+'.', act:man?{op:'above', a:b, b:a, label:'Move '+tshort(b)+' above '+tshort(a)}:null}); } }
  const L=[]; for(let i=0;i<arr.length;i++){ const a=arr[i], sa=stats(a); let best=null; if(!SOS_RANK[a]) continue;
    for(let j=i+1;j<arr.length;j++){ const b=arr[j], sb=stats(b), d=sa.l-sb.l; if(d>=2&&SOS_RANK[b]&&sb.gp>=sa.gp-1&&SOS_RANK[b]<=SOS_RANK[a]+15&&!myH2H(a,b).aw&&(!best||d>best.d)) best={a,b,i,j,d}; }
    if(best) L.push(best); }
  const used={}; L.sort((x,y)=>y.d-x.d||x.i-y.i).filter(x=>{ if(used[x.b]) return false; used[x.b]=1; return true; }).slice(0,4).forEach(x=>{
    F.push({k:'loss', html:nm(x.a)+' (No. '+(x.i+1)+', '+recStr(x.a)+') is ahead of '+nm(x.b)+' (No. '+(x.j+1)+', '+recStr(x.b)+'). '+esc(tshort(x.b))+' has '+x.d+' fewer losses, and its schedule ranks '+myOrd(SOS_RANK[x.b])+' toughest to '+esc(tshort(x.a))+'’s '+myOrd(SOS_RANK[x.a])+'.'}); });
  if(arr.length>=25){ const f=CFP_ON?'cfp':'apPoll', who=CFP_ON?'The committee has ':'The AP poll has '; const offL=pollOrder(CFP_ON?'cfp':'ap').filter(n=>arr.indexOf(n)<0);
    offL.forEach(n=>{ F.push({k:'off', html:who+nm(n)+' at No. '+T[n][f]+' ('+recStr(n)+'). It is not in your Top 25.', act:man?{op:'add', a:n, label:'Add '+tshort(n)}:null}); });
    FBS.forEach(t=>{ const s=stats(t.name); if(s.gp>=7&&s.l<=1&&arr.indexOf(t.name)<0&&offL.indexOf(t.name)<0) F.push({k:'off', html:nm(t.name)+' is '+recStr(t.name)+' and not in your Top 25.', act:man?{op:'add', a:t.name, label:'Add '+tshort(t.name)}:null}); }); }
  arr.forEach((n,i)=>{ const s=stats(n); if(s.gp>=4&&s.w<=s.l) F.push({k:'bad', html:nm(n)+' is No. '+(i+1)+' on your list with a '+recStr(n)+' record.'}); });
  return F; }

/* your order run through the 2026 playoff rules (see cfpTodayField). A league with nobody on the list still sends its
   champion, so its best team in the polls stands in at the back of the line. */
function myField(arr){ const top=arr.slice(0,25), on={}; top.forEach(n=>on[n]=1); const ranked=top.map((n,i)=>({t:T[n], r:i+1}));
  myOrderAll().forEach((n,k)=>{ if(!on[n]) ranked.push({t:T[n], r:26+k, off:true}); }); const pick=new Map(), why={};
  CFP_P4.forEach(c=>{ const x=ranked.find(y=>y.t.conf===c); if(x){ pick.set(x.t.name,x); why[x.t.name]=x.off?'top '+c+' team in the polls (none on your list)':'your highest-ranked '+c+' team'; } });
  const g=ranked.find(y=>CFP_G6.indexOf(y.t.conf)>=0&&!pick.has(y.t.name)); if(g){ pick.set(g.t.name,g); why[g.t.name]=g.off?'top Group of 6 team in the polls (none on your list)':'your highest-ranked Group of 6 team'; }
  const nd=ranked.find(y=>y.t.name==='Notre Dame'); if(nd&&nd.r<=12&&!pick.has(nd.t.name)){ pick.set(nd.t.name,nd); why[nd.t.name]='Notre Dame, in your top 12'; }
  for(const y of ranked){ if(pick.size>=12) break; if(!pick.has(y.t.name)){ pick.set(y.t.name,y); why[y.t.name]='at-large'; } }
  const F=[...pick.values()].sort((a,b)=>a.r-b.r).map((x,i)=>({t:x.t, seed:i+1, rk:x.off?null:x.r, why:why[x.t.name]}));
  return {F, out:ranked.filter(y=>!y.off&&!pick.has(y.t.name)).slice(0,4)}; }

/* ---- the page ---- */
function myCell(n){ const t=T[n]; if(!t) return esc(n); const lg=logoOf(t);
  return (lg?'<img class="my-lg" src="'+lg.icon+'" alt="" loading="lazy">':'<span class="my-lg my-sw" style="background:'+uiColor(t)+'"></span>')+'<span class="my-nm"><b>'+esc(t.disp)+'</b><small>'+recStr(n)+(t.cfp?' · CFP '+t.cfp:'')+(t.apPoll?' · AP '+t.apPoll:'')+'</small></span>'; }
function renderMineRead(){ const ids=myIds(); if(!ids.length) return '<div class="note">You have no saved rankings yet. <a href="#/my">Build one</a>: hand-pick a top 25, or set a formula and let the page rank all '+FBS.length+' teams.</div>';
  const f=CFP_ON?'cfp':'apPoll', nm=CFP_ON?'CFP':'AP'; let html='<div class="grid g2">';
  ids.forEach(id=>{ const l=MY.lists[id]; const arr=listTeams(l); html+='<div class="card"><div class="hd"><h3>'+esc(l.name)+'</h3><span class="mini">'+(l.type==='formula'?'formula':'hand-picked')+(MY.active===id?' · <span class="pill gold">on team pages</span>':'')+' · <a href="#/my/'+id+'">edit</a></span></div><div class="bd"><div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th>Record</th><th class="r">'+nm+'</th><th class="r">Gap</th></tr></thead><tbody>'
    +arr.map((n,i)=>{ const t=T[n]; if(!t) return ''; const d=t[f]?t[f]-(i+1):null; return '<tr class="click" data-href="#/team/'+enc(n)+'"><td class="rk num">'+(i+1)+'</td><td>'+chip(n,{norank:true})+'</td><td>'+recStr(n)+'</td><td class="r muted">'+(t[f]||'NR')+'</td><td class="r '+(d==null?'dim':d>0?'pos':d<0?'neg':'zero')+'">'+(d==null?'—':d>0?'+'+d:d)+'</td></tr>'; }).join('')+'</tbody></table></div></div></div>'; });
  return html+'</div>'; }
function renderMy(id){ setNav('my'); if(id&&MY.lists[id]) MY.active=id; if(MY.active&&!MY.lists[MY.active]) MY.active=null;
  if(!MY.active){ const r=Object.keys(MY.lists).sort((a,b)=>(MY.lists[b].updated||0)-(MY.lists[a].updated||0)); if(r.length) MY.active=r[0]; }
  const l=MY.active&&MY.lists[MY.active]; if(l){ if(l.type!=='formula') l.teams=(l.teams||[]).filter((n,i,a)=>T[n]&&a.indexOf(n)===i); else l.weights=l.weights||{}; mySnap(l); }
  const ids=myIds();
  let html='<div class="toolbar"><div class="seg"><a href="#/my" class="on">Rankings</a><a href="#/my/bets">Bets</a></div></div>'
    +'<div class="page-head"><div><div class="eyebrow">My rankings</div><h1>Build your own top 25</h1><div class="sub">Rank the teams by hand, or set a formula and let the hub rank all '+FBS.length+'. Then check your ballot, see the playoff bracket it makes, and stack it up against the committee.</div></div><div class="my-new"><button class="btn primary" id="new-manual">+ Hand-picked list</button> <button class="btn" id="new-formula">+ Formula ranking</button></div></div>';
  if(ids.length>1) html+='<div class="my-lists" aria-label="Your saved rankings">'+ids.map(x=>{ const s=MY.lists[x]; return '<button class="my-li'+(MY.active===x?' on':'')+'" data-id="'+x+'"'+(MY.active===x?' aria-current="true"':'')+'><b>'+esc(s.name)+'</b><small>'+(s.type==='formula'?'formula':'hand-picked')+'</small></button>'; }).join('')+'</div>';
  if(!l){ html+='<div class="note">Start with a hand-picked list (you place every team) or a formula ranking (you set what matters and the hub does the ranking). Keep as many as you like.</div>'; view.innerHTML=html; myWireTop(); return; }
  const flags=myFlags(l); const tabs=[['build',l.type==='formula'?'Formula':'Build'],['check','Check'],['bracket','Bracket'],['compare','Compare'],['history','History']]; if(!tabs.some(t=>t[0]===MYTAB)) MYTAB='build';
  html+='<div class="card my-ed jsh-noswipe"><div class="hd my-hd"><input type="text" id="lname" value="'+esc(l.name)+'" aria-label="Name of this ranking" maxlength="40"><span class="my-hd-r"><span class="mini" id="sync-state">'+(dbNS?'synced to your account':'saves by itself · shows on team pages')+'</span><button class="btn sm danger" id="del">Delete</button></span></div>'
    +'<div class="seg my-tabs" role="tablist">'+tabs.map(t=>'<button role="tab" data-tab="'+t[0]+'" aria-selected="'+(MYTAB===t[0]?'true':'false')+'" class="'+(MYTAB===t[0]?'on':'')+'">'+t[1]+(t[0]==='check'?(flags.length?' <i class="my-n">'+flags.length+'</i>':' <i class="my-n ok">✓</i>'):'')+'</button>').join('')+'</div><div class="bd my-bd" id="my-bd">'
    +(MYTAB==='check'?myCheckHTML(l,flags):MYTAB==='bracket'?myBracketHTML(l):MYTAB==='compare'?myCompareHTML(l):MYTAB==='history'?myHistoryHTML(l):(l.type==='formula'?myFormulaHTML(l):myBuildHTML(l,flags)))+'</div></div>';
  view.innerHTML=html; myWireTop(); myWire(l); if(MYTAB==='bracket'){ try{ cfpLines(); }catch(e){} } }

function myBuildHTML(l, flags){ const arr=l.teams||[]; const seeds=mySeeds(l); let grp='', opt='<option value="">Start from…</option>';
  seeds.forEach(s=>{ if(s[2]!==grp){ if(grp) opt+='</optgroup>'; grp=s[2]; opt+='<optgroup label="'+esc(grp)+'">'; } opt+='<option value="'+esc(s[0])+'">'+esc(s[1])+'</option>'; }); if(grp) opt+='</optgroup>';
  let html='<div class="toolbar my-tools"><select id="seed" aria-label="Start from a ranking">'+opt+'</select><div class="search my-add"><input id="addq" type="search" placeholder="Add a team…" autocomplete="off" aria-label="Add a team"><div id="addres" class="search-res" hidden></div></div>'+(arr.length?'<button class="btn" id="clear">Clear</button>':'')+'</div>';
  if(!arr.length){ const st=seeds.filter(s=>s[2]==='Polls'||s[0]==='last'||s[0]==='p:1'||s[0]==='p:2'); html+='<div class="my-start"><b>Where do you want to start?</b><div class="mini">Pick a ranking to start from, then move teams where you think they belong. Or search for teams above and build it one at a time.</div><div class="my-chips">'+st.map(s=>'<button class="my-chip big" data-seed="'+esc(s[0])+'">'+esc(s[1])+'</button>').join('')+'</div></div>'; }
  const pv=myPrev(l);
  html+='<ol class="rlist my-rl jsh-nopull" id="rlist">'+arr.map((n,i)=>'<li data-i="'+i+'" class="'+(i===24&&arr.length>25?'cut':'')+(i>=25?' bench':'')+'"><button class="rk" data-op="num" title="Tap to move this team to another spot" aria-label="No. '+(i+1)+'. Tap to move to another spot">'+(i+1)+'</button><span class="my-team">'+myCell(n)+'</span><span class="my-mvc">'+myMove(pv,n,i)+'</span><span class="ops"><button data-op="up" title="Move up" aria-label="Move up">↑</button><button data-op="down" title="Move down" aria-label="Move down">↓</button><button data-op="x" title="Remove" aria-label="Remove '+esc(tshort(n))+'">✕</button><span class="grip" title="Drag to reorder" aria-hidden="true">⋮⋮</span></span></li>').join('')+'</ol>';
  if(arr.length) html+='<div class="mini my-tip">Drag the dots to move a team, or tap its number and type the spot you want.'+(pv?' Arrows show the move from your Week '+pv.week+' ballot.':'')+(arr.length>25?' Teams below the gold line are your bench.':'')+'</div>';
  const sug=myOrderAll().filter(n=>arr.indexOf(n)<0).slice(0,8);
  if(sug.length) html+='<div class="my-sug"><div class="my-k">Best teams not on your list</div><div class="my-chips">'+sug.map(n=>{ const t=T[n], lg=logoOf(t); return '<button class="my-chip" data-add="'+esc(n)+'" aria-label="Add '+esc(t.disp)+'">'+(lg?'<img src="'+lg.icon+'" alt="" loading="lazy">':'')+'<span>'+esc(tshort(n))+' <small>'+recStr(n)+(t.cfp?' · CFP '+t.cfp:t.apPoll?' · AP '+t.apPoll:'')+'</small></span><b>+</b></button>'; }).join('')+'</div></div>';
  if(arr.length) html+='<button class="my-sum'+(flags.length?'':' ok')+'" data-goto="check">'+(flags.length?'<b>Ballot check:</b> '+flags.length+' thing'+(flags.length===1?'':'s')+' worth a second look ›':'<b>Ballot check:</b> nothing to flag ✓')+'</button>';
  return html; }

function myCheckHTML(l, flags){ const man=l.type!=='formula'; if(!listTeams(l).length) return '<div class="note">Add some teams first, then come back for the check.</div>';
  if(!flags.length) return '<div class="my-clean"><b>✓ Nothing to flag</b><div class="mini">No team sits above one that beat it, the records line up, and nobody the '+(CFP_ON?'committee':'AP poll')+' ranks is missing.</div></div>';
  const G=[['short','Fill it out'],['h2h','Head to head'],['loss','Records'],['off','Left off your list'],['bad','Worth a look']];
  let html='<div class="mini my-lead">These are not mistakes, just spots where your ballot goes against the results. '+(man?'Fix one with a tap, or leave it if you meant it.':'A formula list can’t be moved by hand: change the sliders, or start a hand-picked list from this one.')+'</div>';
  G.forEach(g=>{ const L=flags.filter(f=>f.k===g[0]); if(!L.length) return; html+='<div class="my-k">'+g[1]+'</div><div class="my-flags">'+L.map(f=>'<div class="my-flag '+f.k+'"><span>'+f.html+'</span>'+(f.act?'<button class="btn sm" data-act="'+f.act.op+'" data-a="'+esc(f.act.a)+'"'+(f.act.b?' data-b="'+esc(f.act.b)+'"':'')+'>'+esc(f.act.label)+'</button>':'')+'</div>').join('')+'</div>'; });
  return html; }

function myBracketHTML(l){ const arr=listTeams(l); if(arr.length<12) return '<div class="note">Rank at least 12 teams to see your bracket. You have '+arr.length+' so far.</div>';
  const D=myField(arr); let cmp='';
  try{ const C=cfpTodayField(); if(C.F.length>=12){ const who=C.cfp?'the committee':'the AP poll'; const mine=D.F.map(x=>x.t.name), theirs=C.F.map(x=>x.t.name); const a=mine.filter(n=>theirs.indexOf(n)<0), b=theirs.filter(n=>mine.indexOf(n)<0);
    cmp='<div class="note my-cmpn">'+(a.length?'<b>In your field, not '+who+'’s:</b> '+a.map(n=>esc(tshort(n))).join(', ')+'. <b>In theirs, not yours:</b> '+b.map(n=>esc(tshort(n))).join(', ')+'.':'<b>Your 12 teams are the same 12 '+who+' has in today.</b>')+' Your No. 1 seed is '+esc(tshort(mine[0]))+(mine[0]===theirs[0]?', same as theirs.':'; theirs is '+esc(tshort(theirs[0]))+'.')+'</div>'; } }catch(e){}
  const rows=D.F.map(x=>'<tr><td class="rk num">'+x.seed+'</td><td>'+chip(x.t.name,{norank:true})+'</td><td class="num">'+recStr(x.t.name)+'</td><td class="num">'+(x.rk?'No. '+x.rk:'—')+'</td><td class="muted">'+esc(x.why)+(x.seed<=4?' · first-round bye':'')+'</td></tr>').join('');
  return '<div class="mini my-lead">Your Top 25 run through the real 2026 rules: your top team from the SEC, Big Ten, Big 12 and ACC is in, so is your top Group of 6 team, Notre Dame is in if you have it in your top 12, and your next-highest teams fill out the 12. Seeds follow your order.</div>'
    +cfpBracketHTML(D.F)+cmp
    +'<div class="tblwrap" style="margin-top:14px"><table class="tbl"><thead><tr><th class="rk">Seed</th><th>Team</th><th class="num">Record</th><th class="num">Yours</th><th>How it gets in</th></tr></thead><tbody>'+rows+'</tbody></table></div>'
    +'<div class="my-k">Your first four out</div>'+(D.out.length?'<div class="my-out">'+D.out.map(y=>'<div class="my-dl">'+chip(y.t.name,{norank:true})+'<span class="dim">No. '+y.r+' on your list · '+recStr(y.t.name)+'</span></div>').join('')+'</div>':'<div class="mini">Nobody else is on your list.</div>'); }

function myCompareHTML(l){ const opts=[]; if(CFP_ON) opts.push(['cfp','Committee','the committee']); opts.push(['ap','AP poll','the AP poll'],['coaches','Coaches','the coaches']); if(!opts.some(o=>o[0]===MYCMP)) MYCMP=opts[0][0];
  const O=opts.find(o=>o[0]===MYCMP), who=O[2], f=MYCMP==='cfp'?'cfp':MYCMP==='ap'?'apPoll':'coaches';
  const seg='<div class="toolbar"><div class="seg">'+opts.map(o=>'<button data-cmp="'+o[0]+'" class="'+(o[0]===MYCMP?'on':'')+'">'+o[1]+'</button>').join('')+'</div></div>';
  const mine=listTeams(l), theirs=pollOrder(MYCMP); if(!mine.length) return seg+'<div class="note">Add some teams first.</div>'; if(!theirs.length) return seg+'<div class="note">That ranking is not out yet.</div>';
  const mp={}, tp={}; mine.forEach((n,i)=>mp[n]=i+1); theirs.forEach(n=>tp[n]=T[n][f]);
  let tot=0, common=0, same=0, gap=0; const D=mine.concat(theirs.filter(n=>!mp[n])).map(n=>{ const a=mp[n]||26, b=tp[n]||26; tot+=Math.abs(a-b); if(mp[n]&&tp[n]){ common++; gap+=Math.abs(a-b); if(a===b) same++; } return {n, a:mp[n]||0, b:tp[n]||0, d:b-a}; });
  const score=Math.max(0,Math.round(100*(1-tot/650)));
  const hi=D.filter(x=>x.a&&x.d>0).sort((x,y)=>y.d-x.d).slice(0,5), lo=D.filter(x=>x.d<0).sort((x,y)=>x.d-y.d).slice(0,5);
  const line=x=>'<div class="my-dl">'+chip(x.n,{norank:true})+'<span class="dim">'+(x.a?'you No. '+x.a:'not on yours')+' · '+(x.b?who+' No. '+x.b:'not ranked by '+who)+'</span></div>';
  const at={}; theirs.forEach(n=>{ if(!at[tp[n]]) at[tp[n]]=n; });
  const rows=mine.map((n,i)=>{ const b=tp[n], d=b?b-(i+1):null, o=at[i+1]; return '<tr><td class="rk num">'+(i+1)+'</td><td>'+chip(n,{norank:true})+'</td><td class="num">'+(b?'No. '+b+' <span class="my-gap '+(d>0?'pos':d<0?'neg':'dim')+'">'+(d>0?'+'+d:d<0?d:'=')+'</span>':'<span class="dim">NR</span>')+'</td><td class="muted">'+(o?(o===n?'<span class="dim">same team</span>':chip(o,{norank:true,short:true})):'—')+'</td></tr>'; }).join('');
  const only=theirs.filter(n=>!mp[n]);
  return seg+'<div class="grid g4 my-tiles">'+tile('Agreement',score+' / 100','with '+who+(mine.length<25?' · fill out all 25 for a fair score':''))+tile('Teams in common',common+' of '+Math.min(25,theirs.length),'on both lists')+tile('Same exact spot',String(same),same===1?'team':'teams')+tile('Average gap',common?num1(gap/common)+' spots':'—','for teams you both ranked')+'</div>'
    +'<div class="grid g2 my-two"><div><div class="my-k">You are higher on</div>'+(hi.length?hi.map(line).join(''):'<div class="mini">Nobody.</div>')+'</div><div><div class="my-k">You are lower on</div>'+(lo.length?lo.map(line).join(''):'<div class="mini">Nobody.</div>')+'</div></div>'
    +'<div class="tblwrap" style="margin-top:14px"><table class="tbl"><thead><tr><th class="rk">#</th><th>Your pick</th><th class="num">'+esc(O[1])+'</th><th>Their pick here</th></tr></thead><tbody>'+rows+'</tbody></table></div>'
    +'<div class="mini" style="margin-top:8px">The small number is the gap: a plus means you have the team higher than '+who+' does.'+(only.length?' <b>Ranked by '+who+', not by you:</b> '+only.map(n=>esc(tshort(n))+' (No. '+tp[n]+')').join(', ')+'.':'')+'</div>'; }

function myHistoryHTML(l){ const H=l.hist||{}; const ws=Object.keys(H).map(k=>+k.slice(1)).filter(w=>H['w'+w]&&(H['w'+w].teams||[]).length).sort((a,b)=>a-b);
  if(!ws.length) return '<div class="note">No ballot saved yet. Add some teams and the hub keeps this week’s ballot by itself.</div>';
  if(ws.indexOf(MYHW)<0) MYHW=ws[ws.length-1]; const wi=ws.indexOf(MYHW), cur=H['w'+MYHW].teams, pw=wi>0?ws[wi-1]:null, prev=pw!=null?H['w'+pw].teams:null, cols=ws.slice(Math.max(0,wi-4),wi).reverse();
  let html='<div class="toolbar"><div class="seg my-wk">'+ws.map(w=>'<button data-hw="'+w+'" class="'+(w===MYHW?'on':'')+'">Week '+w+'</button>').join('')+'</div></div>';
  if(!prev) html+='<div class="note" style="margin-bottom:12px">'+(ws.length===1?'This is your first saved ballot. The hub keeps one for every week you open or change this list, and from next week on it shows who you moved up and down.':'This is the earliest ballot saved for this list.')+'</div>';
  else { const mv=cur.map((n,i)=>({n, d:prev.indexOf(n)<0?0:prev.indexOf(n)-i})).filter(x=>x.d); const up=mv.filter(x=>x.d>0).sort((a,b)=>b.d-a.d), dn=mv.filter(x=>x.d<0).sort((a,b)=>a.d-b.d); const nw=cur.filter(n=>prev.indexOf(n)<0), out=prev.filter(n=>cur.indexOf(n)<0);
    html+='<div class="grid g4 my-tiles">'+tile('Biggest climb',up.length?tshort(up[0].n):'—',up.length?'up '+up[0].d+' from Week '+pw:'nobody moved up')+tile('Biggest drop',dn.length?tshort(dn[0].n):'—',dn.length?'down '+(-dn[0].d)+' from Week '+pw:'nobody moved down')+tile('New this week',String(nw.length),nw.length?nw.map(n=>tshort(n)).join(', '):'same teams as Week '+pw)+tile('Dropped out',String(out.length),out.length?out.map(n=>tshort(n)).join(', '):'nobody')+'</div>'; }
  html+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th>'+(prev?'<th class="num">Move</th>':'')+cols.map(w=>'<th class="num">Wk '+w+'</th>').join('')+'</tr></thead><tbody>'
    +cur.map((n,i)=>{ if(!T[n]) return ''; const j=prev?prev.indexOf(n):-1, d=j<0?null:j-i; return '<tr><td class="rk num">'+(i+1)+'</td><td>'+chip(n,{norank:true})+'</td>'+(prev?'<td class="num">'+(d==null?'<span class="my-mv new">NEW</span>':d>0?'<span class="my-mv up">▲'+d+'</span>':d<0?'<span class="my-mv dn">▼'+(-d)+'</span>':'<span class="dim">–</span>')+'</td>':'')+cols.map(w=>{ const k=H['w'+w].teams.indexOf(n); return '<td class="num'+(k<0?' dim':'')+'">'+(k<0?'–':k+1)+'</td>'; }).join('')+'</tr>'; }).join('')+'</tbody></table></div>';
  return html+'<div class="mini" style="margin-top:8px">Week '+MYHW+' ballot'+(H['w'+MYHW].at?', last changed '+new Date(H['w'+MYHW].at).toLocaleDateString(undefined,{month:'short',day:'numeric'}):'')+'. One ballot is kept per week; this week’s changes along with your list until the week turns over.</div>'; }

function myFormulaHTML(l){ const w=l.weights||(l.weights={}); const pi=myPresetOf(w);
  let html='<div class="my-k">Pick a style, or mix your own</div><div class="my-chips">'+MY_PRESETS.map((p,i)=>'<button class="my-chip big'+(i===pi?' on':'')+'" data-preset="'+i+'">'+esc(p[0])+'</button>').join('')+'</div><div class="mini my-pd" id="my-pd">'+esc(pi>=0?MY_PRESETS[pi][2]:'Your own mix.')+'</div><div class="my-sl">';
  let grp=''; FACTORS.forEach(f=>{ if(f[3]!==grp){ grp=f[3]; html+='<div class="my-k">'+esc(grp)+'</div>'; } const v=+w[f[0]]||0; html+='<div class="slider"><label for="w-'+f[0]+'">'+esc(f[1])+'</label><input type="range" id="w-'+f[0]+'" min="0" max="10" step="1" value="'+v+'"><span class="w" id="wv-'+f[0]+'">'+v+'</span></div>'; });
  html+='</div><div class="mini" style="margin:12px 0 10px;max-width:80ch">Every team gets a 0 to 100 mark on each item (where it stands among all '+FBS.length+' FBS teams), and the sliders set how much each one counts. Slide one to 0 to leave it out. Tap a team’s row to see what put it where it is.</div>';
  return html+'<div class="tblwrap"><table class="tbl my-ft" id="ftbl"><thead><tr><th class="rk">#</th><th>Team</th><th class="num">Record</th><th class="num">Score</th><th class="num">'+(CFP_ON?'CFP':'AP')+'</th></tr></thead><tbody>'+myFormulaRows(l)+'</tbody></table></div>'; }
function myFormulaRows(l){ const w=l.weights||{}; const ranked=formulaRank(w), D=formulaData(), pv=myPrev(l); const tot=FACTORS.reduce((n,f)=>n+(+w[f[0]]||0),0)||1;
  return ranked.slice(0,25).map((x,i)=>{ const t=T[x.name], open=MYWHY===x.name;
    let row='<tr class="'+(open?'my-open':'')+'"><td class="rk num">'+(i+1)+'</td><td>'+chip(x.name,{norank:true})+myMove(pv,x.name,i)+'</td><td class="num">'+recStr(x.name)+'</td><td class="num"><button class="my-whyb" data-why="'+esc(x.name)+'" aria-expanded="'+(open?'true':'false')+'" aria-label="Score '+num1(x.score)+'. Why is '+esc(tshort(x.name))+' here?"><b>'+num1(x.score)+'</b><i aria-hidden="true">'+(open?'▴':'▾')+'</i></button></td><td class="num muted">'+((CFP_ON?t.cfp:t.apPoll)||'—')+'</td></tr>';
    if(open){ const parts=FACTORS.filter(f=>(+w[f[0]]||0)>0).map(f=>{ const p=D.pc[f[0]][x.name]; return {f, p, pts:(+w[f[0]])*p/tot*100, max:(+w[f[0]])/tot*100}; }).sort((a,b)=>b.max-a.max);
      row+='<tr class="my-why"><td colspan="5"><div class="my-whyx">'+parts.map(q=>'<div class="my-bar"><div class="t"><b>'+esc(q.f[1])+'</b><span>'+esc(myFText(q.f[0],x.name))+' · '+myOrd(D.rk[q.f[0]][x.name])+' of '+D.rows.length+'</span></div><div class="b"><i style="width:'+Math.round(q.p*100)+'%"></i></div><div class="p">'+num1(q.pts)+' <small>of '+num1(q.max)+'</small></div></div>').join('')+'<div class="mini">The points add up to the score of '+num1(x.score)+'. A full bar means best in the country on that item.</div></div></td></tr>'; }
    return row; }).join(''); }

/* ---- wiring ---- */
function myWireTop(){ const nm=$('#new-manual'), nf=$('#new-formula');
  if(nm) nm.onclick=()=>{ const id=uid(); MY.lists[id]={id,name:myName('My Top 25'),type:'manual',teams:[],updated:Date.now()}; MY.active=id; MYTAB='build'; MYWHY=''; persist(); renderMy(id); };
  if(nf) nf.onclick=()=>{ const id=uid(); const w={}; FACTORS.forEach(f=>w[f[0]]=f[2]); MY.lists[id]={id,name:myName('My formula'),type:'formula',weights:w,updated:Date.now()}; MY.active=id; MYTAB='build'; MYWHY=''; persist(); renderMy(id); };
  view.querySelectorAll('.my-li').forEach(b=>b.onclick=()=>{ MY.active=b.dataset.id; MYTAB='build'; MYWHY=''; saveLocal(); try{ if(location.hash!=='#/my') history.replaceState(history.state,'','#/my'); }catch(e){} renderMy(); }); }
/* tap a rank number: it turns into a box, type the new spot */
function myNumEdit(li, i, n, done){ const b=li.querySelector('.rk'); if(!b) return; const inp=document.createElement('input'); inp.type='number'; inp.className='my-num'; inp.min=1; inp.max=n; inp.value=i+1; inp.inputMode='numeric'; inp.setAttribute('aria-label','Move to spot (1 to '+n+')'); b.replaceWith(inp); inp.focus(); inp.select();
  let fin=false; const go=ok=>{ if(fin) return; fin=true; const v=Math.round(+inp.value); if(ok&&v>=1&&v!==i+1) done(Math.min(v,n)-1); else renderMy(); };
  inp.onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); go(true); } else if(e.key==='Escape'){ go(false); } }; inp.onblur=()=>go(true); }
/* drag a row by its dots, with a finger or a mouse: the row follows the pointer, the others slide out of the way,
   and the page scrolls when the pointer nears the top or bottom */
function myDrag(list, onMove){ let d=null, raf=0;
  const place=()=>{ if(!d) return; const dy=(d.cy-d.y0)+(window.scrollY-d.sy0); d.li.style.transform='translateY('+dy+'px)'; const c=d.mid[d.from]+dy; let to=d.from;
    for(let k=0;k<d.items.length;k++){ if(k<d.from&&c<d.mid[k]) to=Math.min(to,k); if(k>d.from&&c>d.mid[k]) to=Math.max(to,k); }
    if(to!==d.to){ d.to=to; d.items.forEach((x,k)=>{ if(k===d.from) return; let sh=0; if(to<d.from&&k>=to&&k<d.from) sh=d.h; if(to>d.from&&k<=to&&k>d.from) sh=-d.h; x.style.transform=sh?'translateY('+sh+'px)':''; }); } };
  const tick=()=>{ if(!d) return; const y=d.cy, H=window.innerHeight; let v=0; if(y<120) v=-Math.min(18,(120-y)/5); else if(y>H-170) v=Math.min(18,(y-(H-170))/5); if(v){ window.scrollBy(0,v); place(); } raf=requestAnimationFrame(tick); };
  const end=commit=>{ if(!d) return; cancelAnimationFrame(raf); const x=d; d=null; x.items.forEach(el=>{ el.style.transform=''; }); x.li.classList.remove('drag'); list.classList.remove('dragging'); document.documentElement.classList.remove('my-dragging'); if(commit&&x.to!==x.from) onMove(x.from,x.to); };
  list.addEventListener('pointerdown', e=>{ const grip=e.target.closest&&e.target.closest('.grip'); if(!grip||d||e.button>0) return; const li=grip.closest('li[data-i]'); if(!li) return; e.preventDefault();
    const items=[...list.querySelectorAll('li[data-i]')], from=items.indexOf(li), rs=items.map(x=>x.getBoundingClientRect());
    d={li, items, from, to:from, y0:e.clientY, cy:e.clientY, sy0:window.scrollY, mid:rs.map(r=>r.top+r.height/2), h:rs[from].height};
    li.classList.add('drag'); list.classList.add('dragging'); document.documentElement.classList.add('my-dragging'); try{ grip.setPointerCapture(e.pointerId); }catch(x){} raf=requestAnimationFrame(tick); });
  list.addEventListener('pointermove', e=>{ if(!d) return; d.cy=e.clientY; place(); });
  list.addEventListener('pointerup', ()=>end(true)); list.addEventListener('pointercancel', ()=>end(false)); list.addEventListener('lostpointercapture', ()=>end(true)); }
function myWire(l){ const man=l.type!=='formula';
  const changed=focusAdd=>{ l.updated=Date.now(); mySnap(l); persist(); renderMy(); if(focusAdd){ const q=$('#addq'); if(q) q.focus(); } };
  const addTeam=(n, at)=>{ if(!T[n]) return; l.teams=l.teams||[]; const i=l.teams.indexOf(n); if(i>=0) l.teams.splice(i,1); l.teams.splice(at==null?l.teams.length:Math.min(at,l.teams.length),0,n); };
  const moveTo=(from,to)=>{ if(from===to||from<0||to<0||from>=l.teams.length) return; const m=l.teams.splice(from,1)[0]; l.teams.splice(Math.min(to,l.teams.length),0,m); };
  const nameEl=$('#lname'); if(nameEl) nameEl.onchange=()=>{ l.name=nameEl.value.trim()||(man?'My Top 25':'My formula'); l.updated=Date.now(); persist(); renderMy(); };
  const del=$('#del'); if(del) del.onclick=()=>{ if(!confirm('Delete "'+l.name+'"? Its saved weekly ballots go with it.')) return; delete MY.lists[l.id]; MY.active=null; MYTAB='build'; MYWHY=''; persist({deleted:l.id}); renderMy(); };
  view.querySelectorAll('.my-tabs button').forEach(b=>b.onclick=()=>{ MYTAB=b.dataset.tab; renderMy(); });
  view.querySelectorAll('[data-goto]').forEach(b=>b.onclick=()=>{ MYTAB=b.dataset.goto; renderMy(); const ed=view.querySelector('.my-ed'); if(ed) gotoSection(ed); });
  view.querySelectorAll('[data-cmp]').forEach(b=>b.onclick=()=>{ MYCMP=b.dataset.cmp; renderMy(); });
  view.querySelectorAll('[data-hw]').forEach(b=>b.onclick=()=>{ MYHW=+b.dataset.hw; renderMy(); });
  view.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{ if(!man) return; const op=b.dataset.act, a=b.dataset.a, x=b.dataset.b; l.teams=l.teams||[];
    if(op==='add') addTeam(a, 24); else if(op==='above'){ const i=l.teams.indexOf(a), j=l.teams.indexOf(x); if(i>=0&&j>=0&&i>j) moveTo(i,j); }
    toast(tshort(a)+(op==='add'?' added at No. ':' moved to No. ')+(l.teams.indexOf(a)+1)); changed(); });
  if(MYTAB!=='build') return;
  if(!man){ const redraw=()=>{ const tb=view.querySelector('#ftbl tbody'); if(tb) tb.innerHTML=myFormulaRows(l); wireWhy(); const pi=myPresetOf(l.weights); view.querySelectorAll('[data-preset]').forEach(b=>b.classList.toggle('on', +b.dataset.preset===pi)); const pd=$('#my-pd'); if(pd) pd.textContent=pi>=0?MY_PRESETS[pi][2]:'Your own mix.'; };
    const wireWhy=()=>{ view.querySelectorAll('#ftbl [data-why]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); MYWHY=MYWHY===b.dataset.why?'':b.dataset.why; redraw(); }); view.querySelectorAll('#ftbl tbody tr:not(.my-why)').forEach(tr=>tr.onclick=e=>{ if(e.target.closest('a,button')) return; const b=tr.querySelector('[data-why]'); if(b) b.click(); }); };
    FACTORS.forEach(f=>{ const inp=$('#w-'+f[0]); if(!inp) return; inp.oninput=()=>{ l.weights[f[0]]=+inp.value; const o=$('#wv-'+f[0]); if(o) o.textContent=inp.value; redraw(); };
      inp.onchange=()=>{ l.updated=Date.now(); mySnap(l); persist(); const n=myFlags(l).length, bn=view.querySelector('.my-tabs [data-tab="check"] .my-n'); if(bn){ bn.textContent=n||'✓'; bn.classList.toggle('ok', !n); } }; });
    view.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{ const p=MY_PRESETS[+b.dataset.preset][1]; l.weights={}; FACTORS.forEach(f=>l.weights[f[0]]=p[f[0]]||0); changed(); });
    wireWhy(); return; }
  const seedIt=v=>{ if(!v) return; const arr=mySeedTeams(l,v); const s=$('#seed'); if(!arr.length){ toast('That ranking is not out yet'); if(s) s.value=''; return; } if((l.teams||[]).length&&!confirm('Replace the '+l.teams.length+' teams on this list?')){ if(s) s.value=''; return; } l.teams=arr.slice(0,25); changed(); };
  const seed=$('#seed'); if(seed) seed.onchange=e=>seedIt(e.target.value);
  view.querySelectorAll('[data-seed]').forEach(b=>b.onclick=()=>seedIt(b.dataset.seed));
  const clr=$('#clear'); if(clr) clr.onclick=()=>{ if(!confirm('Take all '+l.teams.length+' teams off this list?')) return; l.teams=[]; changed(); };
  view.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{ addTeam(b.dataset.add, null); toast(tshort(b.dataset.add)+' added at No. '+l.teams.length+(l.teams.length>25?', below the Top 25 line':'')); changed(); });
  const list=$('#rlist'); if(list){ list.querySelectorAll('button[data-op]').forEach(b=>b.onclick=()=>{ const li=b.closest('li'), i=+li.dataset.i, op=b.dataset.op;
      if(op==='num'){ myNumEdit(li, i, l.teams.length, to=>{ moveTo(i,to); changed(); }); return; }
      if(op==='x') l.teams.splice(i,1); else if(op==='up'&&i>0) moveTo(i,i-1); else if(op==='down'&&i<l.teams.length-1) moveTo(i,i+1); changed(); });
    myDrag(list, (from,to)=>{ moveTo(from,to); changed(); }); }
  const q=$('#addq'), res=$('#addres'); if(q&&res){ q.oninput=()=>{ const v=q.value.trim().toLowerCase(); if(!v){ res.hidden=true; return; }
      const hits=Object.values(T).filter(t=>(l.teams||[]).indexOf(t.name)<0&&(t.disp.toLowerCase().includes(v)||t.name.toLowerCase().includes(v)||(t.mascot||'').toLowerCase().includes(v))).sort((a,b)=>(a.level==='FBS'?0:1)-(b.level==='FBS'?0:1)).slice(0,8);
      res.innerHTML=hits.map(t=>'<button data-n="'+esc(t.name)+'">'+chip(t.name,{nolink:true})+' <span class="mini">'+esc(t.conf)+' · '+recStr(t.name)+'</span></button>').join('')||'<div class="mini" style="padding:8px">No match</div>'; res.hidden=false;
      res.querySelectorAll('button').forEach(b=>b.onclick=()=>{ addTeam(b.dataset.n, null); toast(tshort(b.dataset.n)+' added at No. '+l.teams.length); changed(true); }); };
    q.onkeydown=e=>{ if(e.key==='Enter'){ const b=res.querySelector('button'); if(b) b.click(); } }; } }
function persist(opts={}){ saveLocal(); if(!dbNS) return; try{ const col=dbNS.collection('rankings'); if(opts.deleted){ col.doc(opts.deleted).delete().catch(()=>{}); } Object.values(MY.lists).forEach(l=>{ col.doc(l.id).set(JSON.parse(JSON.stringify(l))).catch(e=>console.warn('db set',e)); }); dbNS.doc('settings/active').set({active:MY.active||''}).catch(()=>{}); }catch(e){ console.warn(e); } }
function connectDb(){ if(!window.claude||!window.claude.use) return; window.claude.use('db').then(ns=>{ if(!ns) return; dbNS=ns; const st=$('#sync-state'); if(st) st.textContent='synced to your account'; ns.collection('rankings').onSnapshot(snap=>{ let changed=false; snap.docs.forEach(d=>{ if(!d.exists) return; const l=d.data(); if(!l||!l.id) return; const cur=MY.lists[l.id]; if(!cur||(l.updated||0)>(cur.updated||0)){ MY.lists[l.id]=l; changed=true; } }); snap.docChanges().forEach(c=>{ if(c.type==='removed' && MY.lists[c.doc.id]){ delete MY.lists[c.doc.id]; changed=true; } }); if(changed){ saveLocal(); if(location.hash.startsWith('#/my')||location.hash.startsWith('#/rankings/mine')) route(); } }, e=>console.warn('db snapshot',e)); try{ ns.collection('bets').onSnapshot(snap=>{ let ch=false; snap.docs.forEach(d=>{ if(!d.exists) return; const b=d.data(); if(!b||!b.id) return; if(!BETS.some(x=>x.id===b.id)){ BETS.push(b); ch=true; } }); snap.docChanges().forEach(c=>{ if(c.type==='removed'){ const i=BETS.findIndex(x=>x.id===c.doc.id); if(i>=0){ BETS.splice(i,1); ch=true; } } }); if(ch){ try{ localStorage.setItem('cfb-bets', JSON.stringify(BETS)); }catch(e){} if(location.hash.startsWith('#/my/bets')) renderBets(); } }, ()=>{}); }catch(e){}
    ns.doc('settings/active').get().then(s=>{ if(s.exists&&s.data().active&&MY.lists[s.data().active]){ MY.active=s.data().active; saveLocal(); } }).catch(()=>{}); /* push local-only lists up once */ const local=Object.values(MY.lists); if(local.length) persist(); }).catch(e=>console.warn('db',e)); }

/* ---------- logos & team themes ---------- */
const LOGOS = loadJSON('d-logos') || {};
/* ESPN logo ids (from the scoreboard feed) -> files the public site serves; not reachable from inside the claude.ai artifact */
const LOGO_IDS = {}; loadText('d-logoids').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length>=2&&/^\d+$/.test(p[1])) LOGO_IDS[norm(p[0])]=p[1]; });
const LOGO_BASE = (/(^|\.)djgolding\.com$/.test(location.hostname)) ? '/cfb/img/logos' : 'https://djgolding.com/cfb/img/logos';
const LOGO_EXT = !(window.claude && window.claude.use);
const espnLogoCache = {};
function logoOf(t){ const n = typeof t==='string' ? norm(t) : (t&&t.name); if(!n||isTBD(n)) return null; if(LOGOS[n]) return LOGOS[n]; if(!LOGO_EXT) return null; const id=LOGO_IDS[n]; if(!id) return null; return espnLogoCache[n] || (espnLogoCache[n]={icon:LOGO_BASE+'/'+id+'.png', wm:LOGO_BASE+'/'+id+'-lg.png', espn:true}); }
function customLogo(t){ const n = typeof t==='string' ? norm(t) : (t&&t.name); return (n && LOGOS[n]) || null; }
function logoTag(t, cls){ const l=logoOf(t); if(!l) return ''; return '<img class="'+(cls||'tlogo')+'" src="'+l.icon+'" alt="">'; }
/* Which team, if any, colors the page: the team whose page or game this is (when it has a logo or is the favorite), else the favorite. */
function pageTeam(){ const parts=(location.hash||'').replace(/^#\/?/,'').split('/').map(dec); const fav=(SETTINGS.tint&&T[SETTINGS.fav||'BYU'])||null; /* patch118: no favorite = BYU, where the photo used to show */ if(parts[0]==='team'&&parts[1]){ const t=T[norm(parts[1].split('#')[0])]; if(t&&(customLogo(t)||t===fav)) return t; } if(parts[0]==='game'&&parts[1]){ const g=GI[parts[1]]; if(g){ const a=team(g.away), h=team(g.home); if(fav&&(a===fav||h===fav)) return fav; if(customLogo(h)) return h; if(customLogo(a)) return a; } } return fav; }
function applyPageTheme(){ const t=pageTeam(); const b=document.body; if(!b) return; if(!t){ b.classList.remove('themed','wm'); b.style.removeProperty('--pbg'); b.style.removeProperty('--wm'); return; } const dark=isDarkMode(); const c=hexRgb(t.color)||[27,58,92]; const end=rgbHex(dark ? (lum(c)<0.03?mix(c,[255,255,255],0.25):c) : mix(c,[255,255,255],0.5)); const start=dark?'#000000':'#EEF1F5'; b.style.setProperty('--pbg','linear-gradient(165deg,'+start+' 0%,'+start+' 26%,'+end+' 100%)'); const l=logoOf(t); if(l) b.style.setProperty('--wm','url("'+l.wm+'")'); else b.style.removeProperty('--wm'); b.classList.add('themed'); b.classList.toggle('wm',!!l); }
/* ---------- compact scoreboard rows ---------- */
function isDense(){ const d=(SETTINGS.dense||'auto'); if(d==='on') return true; if(d==='off') return false; return window.innerWidth<=720; }
function gameRowDense(g){ const a=team(g.away), h=team(g.home); const done=g.played||g.live; const lead=(done&&g.as!=null&&g.hs!=null&&g.as!==g.hs)?(g.as>g.hs?'a':'h'):null; const wside=g.played?lead:null;
  /* compact row: two stacked team lines, each score (or, before kickoff, that side of the spread) beside its team */
  const line=x=>{ const t=x==='a'?a:h; const lg=logoOf(t); const cls=lead?(lead===x?' w':' l'):'';
    const sc=done ? '<span class="dsc2">'+(wside===x?'<span class="wcar">&#9656;</span>':'')+scoreSpan(g,x,x==='a'?g.as:g.hs)+'</span>'
      : (g.spread!=null ? (n=>'<span class="dodds">'+(n===0?'PK':(n>0?'+':'')+(Number.isInteger(n)?n:n.toFixed(1)))+'</span>')(x==='h'?g.spread:-g.spread) : '');
    return '<div class="dr'+cls+'">'+(lg?'<img class="sw sw-logo" src="'+lg.icon+'" alt="" loading="lazy">':'<span class="sw" style="background:'+uiColor(t)+'"></span>')+rkTag(t)+(x==='h'&&!g.neutral?'<span class="dat">@</span>':'')+(t.other?'<span class="nm">'+esc(tshort(t.name))+'</span>':'<a class="tl nm" href="#/team/'+enc(t.name)+'">'+esc(tshort(t.name))+'</a>')+'<span class="drec">'+recOrFcs(t)+'</span>'+(g.live&&g.pos===(x==='a'?'away':'home')?'<span class="ball">&#9679;</span>':'')+sc+'</div>'; };
  let st, sub='';
  if(g.played){ st='Final'; sub=wside?esc(tshort(wside==='a'?g.away:g.home))+' by '+Math.abs(g.as-g.hs):''; }
  else if(g.live){ st='<span class="livedot"></span>'+esc(g.clk||'Live'); sub=''; }
  else { st=(g.time==='Delayed'||g.time==='Postponed'||g.time==='Canceled')?esc(g.time):esc(kick(g)); sub=esc(tvShort(g.tv)||''); }
  let ln='';
  if(g.played){ const c=covered(g,'home'), ou=ouResult(g); const parts=[]; if(g.spread!=null) parts.push(esc(spreadStr(g,{short:true}))+' · '+(c==='P'?'push':esc(tshort(c==='W'?g.home:g.away))+' covered')); if(g.total!=null) parts.push('o/u '+g.total+' '+(ou==='O'?'over':ou==='U'?'under':'push')); ln=parts.join(' · '); }
  else { const parts=[]; if(g.total!=null) parts.push('o/u '+g.total); if(!g.live&&!g.tbd) parts.push('model '+esc(modelStr(g,{short:true}))); ln=parts.join(' · '); }
  return '<div class="gm dense click'+(g.live?' islive':'')+'" data-href="#/game/'+g.id+'" role="link" tabindex="0"><div class="dtm">'+line('a')+line('h')+'</div><div class="dside"><div class="dst2">'+st+'</div>'+(sub?'<div class="dsub">'+sub+'</div>':'')+'</div>'+(ln?'<div class="dline">'+ln+'</div>':'')+gmLiveHTML(g)+'</div>'; }
function gameRowAny(g){ return isDense()?gameRowDense(g):gameRow(g); }
document.addEventListener('click', e=>{ const b=e.target.closest('#dense-btn'); if(!b) return; SETTINGS.dense = isDense()?'off':'on'; saveSettings(); route(); });
{ let lastDense=null; window.addEventListener('resize', ()=>{ const d=isDense(); if(lastDense!==null&&d!==lastDense&&/^#\/?(week|$)/.test(location.hash||'#/')) rerenderQuiet(); lastDense=d; }); }
/* ---------- settings: theme + favorite team ---------- */
const SETTINGS={theme:'auto', fav:null, tint:true, tz:'MT', ticker:'on'};
const TZS={ET:{off:0,lbl:'ET',name:'Eastern'},CT:{off:-1,lbl:'CT',name:'Central'},MT:{off:-2,lbl:'MT',name:'Mountain'},PT:{off:-3,lbl:'PT',name:'Pacific'}};
function tzInfo(){ return TZS[SETTINGS.tz]||TZS.MT; }
/* Kickoffs are stored in Eastern; shift on display. Non-clock strings (TBD, In progress, Delayed) pass through. */
function tzTime(t){ if(!t) return 'TBD'; const m=String(t).match(/^(\d{1,2}):(\d{2}) (AM|PM)$/); if(!m) return t; let mins=((+m[1])%12+(m[3]==='PM'?12:0))*60+(+m[2])+tzInfo().off*60; mins=((mins%1440)+1440)%1440; const hh=Math.floor(mins/60), mm=mins%60; return ((hh%12)||12)+':'+String(mm).padStart(2,'0')+' '+(hh>=12?'PM':'AM'); }
function kick(g){ return tzTime(g.time); }
function asOfDisp(){ const m=AS_OF.match(/^\w{3} (\w{3}) (\d{1,2}), (\d{4}) · (\d{1,2}):(\d{2}) ([AP]M) ET$/); if(!m) return AS_OF; let mins=((+m[4])%12+(m[6]==='PM'?12:0))*60+(+m[5])+tzInfo().off*60; const d=new Date(+m[3], MON.indexOf(m[1]), +m[2]); while(mins<0){ mins+=1440; d.setDate(d.getDate()-1); } while(mins>=1440){ mins-=1440; d.setDate(d.getDate()+1); } const hh=Math.floor(mins/60), mm=mins%60; return DOW[d.getDay()]+' '+MON[d.getMonth()]+' '+d.getDate()+', '+d.getFullYear()+' · '+((hh%12)||12)+':'+String(mm).padStart(2,'0')+' '+(hh>=12?'PM':'AM')+' '+tzInfo().lbl; }
function loadSettings(){ try{ const raw=localStorage.getItem('cfb-settings'); if(raw){ const o=JSON.parse(raw); if(o&&typeof o==='object') Object.assign(SETTINGS,o); } }catch(e){} if(SETTINGS.fav&&!T[SETTINGS.fav]) SETTINGS.fav=null; if(!['auto','light','dark'].includes(SETTINGS.theme)) SETTINGS.theme='auto'; if(!TZS[SETTINGS.tz]) SETTINGS.tz='MT'; }
function saveSettings(){ try{ localStorage.setItem('cfb-settings', JSON.stringify(SETTINGS)); }catch(e){} }
function hexRgb(h){ h=String(h||'').replace('#','').trim(); if(h.length===3) h=h.split('').map(c=>c+c).join(''); if(!/^[0-9a-fA-F]{6}$/.test(h)) return null; const n=parseInt(h,16); return [(n>>16)&255,(n>>8)&255,n&255]; }
const rgbHex=c=>'#'+c.map(x=>Math.max(0,Math.min(255,Math.round(x))).toString(16).padStart(2,'0')).join('');
function lum(c){ const f=v=>{ v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); }; return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2]); }
const mix=(a,b,t)=>[0,1,2].map(i=>a[i]+(b[i]-a[i])*t);
function contrast(a,b){ const l1=lum(a)+0.05, l2=lum(b)+0.05; return l1>l2?l1/l2:l2/l1; }
const sat=c=>Math.max(...c)-Math.min(...c);
function isDarkMode(){ if(SETTINGS.theme==='dark') return true; if(SETTINGS.theme==='light') return false; return !!(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches); }
function applyTheme(){ const root=document.documentElement; if(SETTINGS.theme==='auto') root.removeAttribute('data-theme'); else root.dataset.theme=SETTINGS.theme; try{ document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.remove()); const m=document.createElement('meta'); m.name='theme-color'; m.content=isDarkMode()?'#000000':'#EFF1F4'; document.head.appendChild(m); }catch(e){} applyTint(); applyPageTheme(); }
const TINT_KEYS=['--accent','--accent-ink','--accent-soft','--accent-text','--gold','--gold-text','--gold-soft'];
function applyTint(){ const root=document.documentElement; TINT_KEYS.forEach(k=>root.style.removeProperty(k)); const t=SETTINGS.fav&&T[SETTINGS.fav]; if(!t||!SETTINGS.tint) return; const dark=isDarkMode(); const surf=hexRgb(dark?'#111214':'#FFFFFF'); const white=[255,255,255], black=[18,26,36]; const toward=dark?white:black; let c1=hexRgb(t.color); if(!c1) return; let c2=hexRgb(t.alt); if(!c2||sat(c2)<28||contrast(c2,c1)<1.5) c2=mix(c1, dark?white:black, 0.45); const push=(c,min)=>{ let x=c, n=0; while(contrast(x,surf)<min&&n<14){ x=mix(x,toward,0.12); n++; } return x; }; const accent=push(c1,2.4); const accentInk=contrast(accent,white)>=3?white:black; const atext=push(c1,4.5); const gold=push(c2,2.6); const gtext=push(c2,4.5); const soft=c=>rgbHex(mix(c,surf,dark?0.78:0.86)); const set=(k,v)=>root.style.setProperty(k,v); set('--accent',rgbHex(accent)); set('--accent-ink',rgbHex(accentInk)); set('--accent-soft',soft(accent)); set('--accent-text',rgbHex(atext)); set('--gold',rgbHex(gold)); set('--gold-text',rgbHex(gtext)); set('--gold-soft',soft(gold)); }
if(window.matchMedia){ try{ window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', ()=>{ applyTheme(); route(); }); }catch(e){} }
function favGame(w){ const t=(SETTINGS.fav&&T[SETTINGS.fav])||T['BYU']; if(!t) return null; return (teamGames[t.name]||[]).find(g=>g.week===w)||null; }
function favCardHTML(w){ const t=(SETTINGS.fav&&T[SETTINGS.fav])||T['BYU']; /* patch97: BYU when no favorite is set */ if(!t) return ''; const g=favGame(w); const s=stats(t.name); let body; if(!g){ const left=(teamGames[t.name]||[]).some(x=>!x.played&&x.status!=='CANCELED'); /* 12-02: a finished regular season is not a bye week */ /* 12-06: once the postseason is set, the card shows the team's Playoff or bowl game instead of "the postseason is next" */
    const nb=left?null:BOWLS.filter(b=>(norm(b.away)===t.name||norm(b.home)===t.name)&&b.as==null&&b.hs==null).sort((a,b)=>a.iso<b.iso?-1:1)[0];
    if(nb){ const o=team(norm(norm(nb.home)===t.name?nb.away:nb.home)); const bw=bowlWhen(nb.iso); const cfp=/College Football Playoff/i.test(nb.name);
      body='<div class="favline"><a href="'+(cfp?'#/playoff':'#/bowls')+'"><b>vs '+(o&&o.ap?'#'+o.ap+' ':'')+esc(o?o.disp:nb.away)+'</b></a> <span class="dim">'+esc([bw.d,bw.tm].filter(Boolean).join(' · '))+(nb.tv?' · '+esc(tvShort(nb.tv)):'')+'</span></div><div class="mini">'+esc(nb.name.replace(/ Presented by .*$/,''))+' · '+esc(t.disp)+' is '+s.w+'-'+s.l+'. <a href="'+(cfp?'#/playoff':'#/bowls')+'">'+(cfp?'The bracket':'Bowls')+' &rsaquo;</a></div>'; }
    else body=left?'<div class="mini">Bye week. '+esc(t.disp)+' is '+s.w+'-'+s.l+'.</div>':'<div class="mini">Regular season complete: '+esc(t.disp)+' finished '+s.w+'-'+s.l+(t.cfp?', No. '+t.cfp+' in the Playoff rankings':'')+'. The postseason is next. <a href="#/playoff">Playoff picture &rsaquo;</a> · <a href="#/bowls">Bowls &rsaquo;</a></div>'; } else { const home=g.home===t.name; const o=team(home?g.away:g.home); const p=proj(g); const pw=home?p.pHome:p.pAway; body='<div class="favline"><a href="#/game/'+g.id+'"><b>'+(g.neutral?'vs ':home?'vs ':'at ')+(o.ap?'#'+o.ap+' ':'')+esc(o.disp)+'</b></a> <span class="dim">'+(g.played?'Final '+(home?g.hs:g.as)+'-'+(home?g.as:g.hs):esc(fmtDate(g.date,true))+' · '+esc(kick(g))+(g.tv?' · '+esc(tvShort(g.tv)):''))+'</span></div><div class="mini">'+(g.spread!=null?esc(spreadStr(g,{short:true}))+(g.total!=null?' · o/u '+g.total:'')+' · ':'')+(g.tbd?'opponent not named yet · ':'model '+esc(modelStr(g,{short:true}))+' · '+pct(pw)+' to win · ')+'<a href="#/game/'+g.id+'">preview &rsaquo;</a></div>'; } return '<div class="favcard" style="border-left:6px solid '+uiColor(t)+'"><div class="favhd">'+(logoOf(t)?'<img class="sw sw-logo fav-logo" src="'+logoOf(t).icon+'" alt="">':'<span class="fav-sw"><span style="background:'+uiColor(t)+'"></span><span style="background:'+esc(t.alt)+'"></span></span>')+'<a href="#/team/'+enc(t.name)+'"><b>'+esc(t.disp)+'</b></a> <span class="dim">'+s.w+'-'+s.l+' · Week '+w+'</span><a class="mini" href="#/settings" style="margin-left:auto">change</a></div>'+body+'</div>'; }
/* on a phone the keyboard covers the lower half of the screen: lift a search box to just under the pinned header so its
   suggestions have room to show (desktop untouched) */
function liftPicker(el){ if(window.innerWidth>720) return; setTimeout(()=>{ window.scrollTo(0, Math.max(0, window.scrollY+el.getBoundingClientRect().top-8)); const t=document.querySelector('.top'); const pin=t?Math.max(0, t.getBoundingClientRect().bottom):0; window.scrollTo(0, Math.max(0, window.scrollY-pin-12)); }, 300); }
function renderSettings(){ setNav('settings'); const t=SETTINGS.fav&&T[SETTINGS.fav]; let html='<div class="page-head"><div><div class="eyebrow">Settings</div><h1>Make it yours</h1><div class="sub">Pick a look and a favorite team. Choices are saved in this browser.</div></div></div>';
  html+='<div class="grid g2"><div class="card"><div class="hd"><h3>Appearance</h3><span class="mini">'+(isDarkMode()?'showing dark':'showing light')+'</span></div><div class="bd"><div class="seg" id="theme-seg">'+[['auto','Match device'],['light','Light'],['dark','Dark']].map(x=>'<button data-t="'+x[0]+'" class="'+(SETTINGS.theme===x[0]?'on':'')+'">'+x[1]+'</button>').join('')+'</div><div class="mini" style="margin-top:8px">Match device follows the light or dark setting on your phone or computer.</div><div class="eyebrow" style="margin-top:16px">Time zone</div><div class="seg" id="tz-seg">'+Object.keys(TZS).map(k=>'<button data-tz="'+k+'" class="'+(SETTINGS.tz===k?'on':'')+'">'+TZS[k].name+'</button>').join('')+'</div><div class="mini" style="margin-top:8px">Every kickoff time on the site shows in this zone.</div><div class="eyebrow" style="margin-top:16px">Score ticker</div><div class="seg" id="tick-seg">'+[['on','On'],['off','Off']].map(x=>'<button data-k="'+x[0]+'" class="'+((SETTINGS.ticker||'on')===x[0]?'on':'')+'">'+x[1]+'</button>').join('')+'</div><div class="mini" style="margin-top:8px">A strip of live and upcoming scores under the menu on every page.</div><div class="eyebrow" style="margin-top:16px">Gameday rows</div><div class="seg" id="dense-seg">'+[['auto','Auto'],['on','Compact'],['off','Full']].map(x=>'<button data-d="'+x[0]+'" class="'+((SETTINGS.dense||'auto')===x[0]?'on':'')+'">'+x[1]+'</button>').join('')+'</div><div class="mini" style="margin-top:8px">Auto uses compact one-line rows on phones and full rows on bigger screens.</div></div></div>';
  html+='<div class="card"><div class="hd"><h3>Favorite team</h3>'+(t?'<span class="mini">'+chip(t.name,{norank:true})+'</span>':'')+'</div><div class="bd"><div class="search" style="max-width:100%"><input id="favq" type="search" placeholder="Search FBS or FCS teams…" autocomplete="off" style="width:100%"><div id="favres" class="search-res" hidden style="left:0;right:auto;width:min(100%,380px)"></div></div>';
  if(t){ html+='<div class="favprev" style="border-left:6px solid '+uiColor(t)+'"><span class="fav-sw"><span style="background:'+uiColor(t)+'"></span><span style="background:'+esc(t.alt)+'"></span></span><div><b>'+esc(t.disp)+(t.mascot?' '+esc(t.mascot):'')+'</b><div class="mini">'+esc(t.conf)+(t.level==='FCS'?' (FCS)':'')+(t.coach?' · '+esc(t.coach):'')+'</div></div></div><div style="margin-top:10px;display:flex;gap:12px;flex-wrap:wrap;align-items:center"><label class="mini" style="display:flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" id="tint" '+(SETTINGS.tint?'checked':'')+'> Color the site in '+esc(tshort(t.name))+' colors</label><button class="btn sm" id="fav-clear">Clear favorite</button></div><div class="mini" style="margin-top:10px">The accent, nav highlight, pills and buttons take the team\'s colors (nudged where needed so text stays readable). The team\'s game pins to the top of the scoreboard each week.</div>'; }
  else html+='<div class="mini" style="margin-top:10px">No favorite yet. Pick one and the site\'s accent colors switch to that team, and its game pins to the top of the scoreboard every week.</div>';
  html+='</div></div></div>';
  html+='<div class="card" style="margin-top:14px"><div class="hd"><h3>Game Day</h3></div><div class="bd"><label class="mini" style="display:flex;gap:8px;align-items:center;cursor:pointer"><input type="checkbox" id="gdrz" '+(SETTINGS.gdRz!==false?'checked':'')+'> Red Zone Mode on Game Day: open the field automatically when your team is inside the 20</label></div></div>';
  html+='<div class="card" style="margin-top:14px"><div class="hd"><h3>Preview</h3><span class="mini">how the accents look right now</span></div><div class="bd"><div class="toolbar" style="margin:0"><div class="seg"><a class="on" href="#/settings">Selected</a><a href="#/settings">Option</a><a href="#/settings">Option</a></div><span class="pill gold">Round 1</span><span class="pill acc">Transfer</span><span class="pill line">Line</span><button class="btn primary" type="button">Primary button</button><a href="#/settings">A text link</a></div>'+(SETTINGS.fav?favCardHTML(CUR_WEEK):'')+'</div></div>';
  view.innerHTML=html;
  { const rz=$('#gdrz'); if(rz) rz.onchange=()=>{ SETTINGS.gdRz=rz.checked; saveSettings(); }; }
  document.querySelectorAll('#theme-seg button').forEach(b=>b.onclick=()=>{ SETTINGS.theme=b.dataset.t; saveSettings(); applyTheme(); renderSettings(); });
  document.querySelectorAll('#tick-seg button').forEach(b=>b.onclick=()=>{ SETTINGS.ticker=b.dataset.k; saveSettings(); renderTicker(); renderSettings(); });
  document.querySelectorAll('#dense-seg button').forEach(b=>b.onclick=()=>{ SETTINGS.dense=b.dataset.d; saveSettings(); renderSettings(); });
  document.querySelectorAll('#tz-seg button').forEach(b=>b.onclick=()=>{ SETTINGS.tz=b.dataset.tz; saveSettings(); asofBar(); renderSettings(); toast('Kickoffs now in '+TZS[SETTINGS.tz].name+' time'); });
  const q=$('#favq'), res=$('#favres'); if(q){ q.addEventListener('focus', ()=>liftPicker(q)); q.oninput=()=>{ const v=q.value.trim().toLowerCase(); if(!v){ res.hidden=true; return; } const hits=Object.values(T).filter(x=>x.disp.toLowerCase().includes(v)||x.name.toLowerCase().includes(v)||(x.mascot||'').toLowerCase().includes(v)).sort((a,b)=>(a.disp.toLowerCase().startsWith(v)?0:1)-(b.disp.toLowerCase().startsWith(v)?0:1)||(a.level==='FBS'?0:1)-(b.level==='FBS'?0:1)||a.disp.localeCompare(b.disp)).slice(0,10); res.innerHTML=hits.map(x=>'<button data-n="'+esc(x.name)+'">'+chip(x.name,{nolink:true,norank:true})+' <span class="mini">'+esc(x.conf)+(x.level==='FCS'?' · FCS':'')+'</span></button>').join('')||'<div class="mini" style="padding:8px">No match</div>'; res.hidden=false; res.querySelectorAll('button').forEach(b=>b.onclick=()=>{ SETTINGS.fav=b.dataset.n; SETTINGS.tint=true; saveSettings(); applyTint(); applyPageTheme(); toast('Favorite team: '+T[SETTINGS.fav].disp); renderSettings(); }); }; q.onkeydown=e=>{ if(e.key==='Enter'){ const b=res.querySelector('button'); if(b) b.click(); } }; }
  const tint=$('#tint'); if(tint) tint.onchange=()=>{ SETTINGS.tint=tint.checked; saveSettings(); applyTint(); applyPageTheme(); };
  const clr=$('#fav-clear'); if(clr) clr.onclick=()=>{ SETTINGS.fav=null; saveSettings(); applyTint(); applyPageTheme(); renderSettings(); }; }
loadSettings(); applyTheme();
/* the light/dark switch in the top bar (sports-hub/hubbar.html, 2026-11-12, Jamo: "Put light/dark theme switch toggle at
   top of screen"): takes the new theme, saves it, and redraws the page in place so logos pick the right art */
window.addEventListener('jsh-theme', e=>{ try{ SETTINGS.theme=e.detail==='light'?'light':'dark'; saveSettings(); applyTheme(); window.__jshThemeAck=SETTINGS.theme; const y=window.scrollY; route(); window.scrollTo(0,y); }catch(x){} });
/* ---------- live scores (djgolding.com proxy of ESPN) ---------- */
const LIVE_API = (/(^|\.)djgolding\.com$/.test(location.hostname)) ? '/api/cfb' : 'https://djgolding.com/api/cfb';
const LIVE = { on: !(window.claude && window.claude.use) && typeof fetch === 'function', last: 0, timer: null, ids: {}, err: 0, busy: false, sum: {} };
const LIVE_ST = { IN_PROGRESS: 1, HALFTIME: 1, END_PERIOD: 1 };
/* kickoff instant from the Eastern date/time the game was built with */
function kickMs(g){ const m=String(g.time||'').match(/^(\d{1,2}):(\d{2}) (AM|PM)$/); if(!m) return null; const h=(+m[1])%12+(m[3]==='PM'?12:0); const off=g.date>='2026-11-01'?'-05:00':'-04:00'; const t=Date.parse(g.date+'T'+String(h).padStart(2,'0')+':'+m[2]+':00'+off); return isNaN(t)?null:t; }
function liveGroups(){ const w=CUR_WEEK; const groups=[80]; const fav=SETTINGS.fav&&T[SETTINGS.fav]; if(G.some(g=>g.week===w&&g.fcsOnly&&(team(g.away).featured||team(g.home).featured||(fav&&(g.away===fav.name||g.home===fav.name))))) groups.push(81); return groups; }
function liveWeeks(){ const ws=[CUR_WEEK]; const prev=CUR_WEEK-1; if(WEEKS.includes(prev)&&G.some(g=>g.week===prev&&!g.fcsOnly&&!g.played&&g.time!=='Canceled'&&g.time!=='Postponed')) ws.push(prev); return ws; }
/* 2026-11-28 (Jamo: "Fix inconsistencies here. Like halftime in Kansas game when there are 2 mins left in first half"): the feed's
   clock and its last play come from two places and one can run behind the other - a card read "2:19 - 2nd" over "End of Half."
   One status is worked out here and every view uses it (g.clk), with g.brk saying what kind of break it is:
   - the feed says halftime, or the end of the 2nd -> "Halftime"; the end of the 1st / 3rd -> "End of 1st" / "End of 3rd"
   - the clock is still running in a quarter that the last play says has ended -> the last play is the newer of the two
   - at halftime and at the end of regulation nobody has the ball: possession, down and distance and the red-zone flag are dropped
     (between the 1st and 2nd, or the 3rd and 4th, the drive carries on, so they stay). */
function liveStatus(e){ const det=String(e.det||'').trim(), per=+e.per||0, ORD=['','1st','2nd','3rd','4th'];
  const num=s=>{ s=String(s||'').toLowerCase(); return /^(1st|first)/.test(s)?1:/^(2nd|second)/.test(s)?2:/^(3rd|third)/.test(s)?3:/^(4th|fourth)/.test(s)?4:0; };
  const at=p=>p===2?{clk:'Halftime',brk:'half'}:p===4?{clk:'End of 4th',brk:'end'}:(p===1||p===3)?{clk:'End of '+ORD[p],brk:'q'}:null;
  if(e.st==='HALFTIME'||/^half/i.test(det)) return at(2);
  const m=/^end of (?:the )?(1st|first|2nd|second|3rd|third|4th|fourth)\b/i.exec(det);
  if(m||e.st==='END_PERIOD'){ const r=at(m?num(m[1]):per); if(r) return r; return {clk:det, brk:'q'}; }   /* overtime periods keep the feed's own words */
  /* the last play, in the college feed's words ("End of 1st quarter.", "End of Half.") or the NFL's ("END QUARTER 2", "END GAME") */
  const lp=/^end (?:of )?(?:the )?(?:(1st|first|2nd|second|3rd|third|4th|fourth) quarter|quarter ([1-4])|((?:1st |first )?half)|(game|regulation))/i.exec(String(e.last||'').replace(/^\s*\(\d{1,2}:\d{2}\)\s*/,'').trim());
  if(lp&&per>=1&&per<=4){ const p=lp[2]?+lp[2]:lp[3]?2:lp[4]?4:num(lp[1]); if(p===per){ const r=at(p); if(r) return r; } }
  return {clk:det, brk:''}; }
/* 2026-11-28 (Jamo: "the Weber state game is long over" - it sat in Live now at 0-10 "In progress" three hours after it ended):
   a game the page was BUILT with as in progress stays that way until the live feed says otherwise, and the feed does not carry
   every game (that one was an FCS playoff game). So a game that the feed has never confirmed as live, and that kicked off more
   than four and a quarter hours ago, stops being treated as live: it leaves Live now and the in-progress count, and its row
   reads "Awaiting final" over the last score the page has, instead of a clock that is not running. The feed (a final, or a
   live update after a long delay) or the next data refresh puts it right. */
function liveStale(){ const now=Date.now(); let ch=false; G.forEach(g=>{ if(!g.live||g.liveSeen||g.stale) return; const k=kickMs(g.kt?{date:g.date,time:g.kt}:g); if(k!=null&&now-k>4.25*3600e3){ g.stale=true; g.clk='Awaiting final'; g.brk='end'; g.pos=''; g.dd=''; g.rz=false; g.last=''; ch=true; } }); return ch; }
function applyLiveEvent(e, w){ const a=norm(e.away.n), h=norm(e.home.n); const g=G.find(x=>x.date===e.date&&x.away===a&&x.home===h)||G.find(x=>x.week===w&&x.away===a&&x.home===h)||G.find(x=>x.tbd&&(x.date===e.date||x.week===w)&&(x.tbd==='away'?(x.home===h&&!isTBD(a)):(x.away===a&&!isTBD(h)))); if(!g) return false; LIVE.ids[g.id]=e.id; if(e.away.ab) g.abA=e.away.ab; if(e.home.ab) g.abH=e.home.ab; /* patch112 */ const as=+e.away.s, hs=+e.home.s; let changed=false; if(e.st==='FINAL'){ if(!g.played||g.as!==as||g.hs!==hs||g.live){ g.as=as; g.hs=hs; g.played=true; g.live=false; g.status='FINAL'; changed=true; } g.clk=''; g.stale=false; } else if(LIVE_ST[e.st]||(e.st==='DELAYED'&&e.per>0)){ const ls=liveStatus(e), off=ls.brk==='half'||ls.brk==='end'; if(!g.live||g.as!==as||g.hs!==hs||g.clk!==ls.clk||g.last!==(e.last||'')){ changed=true; } g.as=as; g.hs=hs; g.live=true; g.liveSeen=true; g.stale=false; g.played=false; g.status=e.st; g.clk=ls.clk; g.brk=ls.brk; g.per=e.per; g.pos=off?'':(e.pos&&e.pos===e.home.id?'home':(e.pos&&e.pos===e.away.id?'away':'')); g.dd=off?'':(e.dd||''); g.last=e.last||''; g.rz=!off&&!!e.rz; g.to=e.to||null; } else if(e.st==='SCHEDULED'||e.st==='DELAYED'||e.st==='POSTPONED'){ if(g.live){ g.live=false; changed=true; } if(e.st==='DELAYED'&&g.time!=='Delayed'){ g.time='Delayed'; changed=true; } } return changed?g:null; }
async function livePoll(force){ if(!LIVE.on||LIVE.busy) return; if(document.hidden&&!force) return; LIVE.busy=true; let changed=false, ok=false; const changedIds=[]; const snap=[]; for(const w of liveWeeks()){ for(const grp of liveGroups()){ try{ const r=await fetch(LIVE_API+'/scoreboard?week='+w+'&groups='+grp, {cache:'no-store'}); if(!r.ok) throw new Error('HTTP '+r.status); const j=await r.json(); (j.games||[]).forEach(e=>{ snap.push(Object.assign({w},e)); const cg=applyLiveEvent(e, w); if(cg){ changed=true; changedIds.push(cg.id); } }); ok=true; }catch(err){ LIVE.err++; } } } if(typeof gd2PostWindow==='function'&&gd2PostWindow()){ try{ const r=await fetch(LIVE_API+'/scoreboard?stype=3', {cache:'no-store'}); if(r.ok){ const j=await r.json(); (j.games||[]).forEach(e=>{ const cg=gd2PostApply(e); if(cg){ changed=true; changedIds.push(cg.id); } }); } }catch(err){} } if(liveStale()) changed=true; if(ok){ LIVE.last=Date.now(); LIVE.err=0; try{ sessionStorage.setItem('cfb-live', JSON.stringify({t:LIVE.last, snap})); }catch(e){} } LIVE.busy=false; if(changed){ Object.keys(statCache).forEach(k=>delete statCache[k]); if(quietSkip(changedIds)) renderTicker(); else rerenderQuiet(); liveFlash(changedIds); } else if(document.querySelector('.livewait')) rerenderQuiet(); await liveGameRefresh(); liveStamp(); }
/* keep:start - keep the reader's place through quiet live re-renders (2026-10-10): expanded <details> (a recap's
   "Read the full recap"), rows scrolled sideways, and the card being read stay where they were. Shared by the three
   hubs; sports-hub/keep/apply.pl puts this block in each one. */
function uiCardKey(c){ const h=c.querySelector('h3,h2'); return (c.getAttribute('href')||'')+'|'+(h?h.textContent.trim().slice(0,60):''); }
function uiSnap(){ const s={det:{},sx:[],anchor:null}; const seen={};
  view.querySelectorAll('details').forEach(d=>{ const c=d.closest('.card'); const k=(c?uiCardKey(c):'')+'|'+d.className; seen[k]=(seen[k]||0)+1; s.det[k+'#'+seen[k]]=d.open; });
  view.querySelectorAll('*').forEach(el=>{ if(el.scrollLeft>0&&typeof el.className==='string'&&el.className){ const c1=el.className.split(' ')[0]; const all=view.getElementsByClassName(c1); s.sx.push({c:c1,i:Array.prototype.indexOf.call(all,el),x:el.scrollLeft}); } });
  const pin=Math.min(140, window.innerHeight/4); const cs=view.querySelectorAll('.card'); const cnt={};
  /* at the top of the page a refresh keeps you at the top (anchoring there pushed phones ~260px down on the first live poll) */
  if(window.scrollY>8) for(const c of cs){ const k=uiCardKey(c); cnt[k]=(cnt[k]||0)+1; const r=c.getBoundingClientRect(); if(r.bottom>pin){ s.anchor={k:k+'#'+cnt[k], top:r.top}; break; } }
  return s; }
function uiRestore(s,y){ const seen={};
  view.querySelectorAll('details').forEach(d=>{ const c=d.closest('.card'); const k=(c?uiCardKey(c):'')+'|'+d.className; seen[k]=(seen[k]||0)+1; const v=s.det[k+'#'+seen[k]]; if(v!=null&&d.open!==v) d.open=v; });
  s.sx.forEach(o=>{ const el=view.getElementsByClassName(o.c)[o.i]; if(el) el.scrollLeft=o.x; });
  let done=false; if(s.anchor){ const cnt={}; for(const c of view.querySelectorAll('.card')){ const k=uiCardKey(c); cnt[k]=(cnt[k]||0)+1; if(k+'#'+cnt[k]===s.anchor.k){ const d=c.getBoundingClientRect().top-s.anchor.top; if(Math.abs(d)>1){ try{ window.scrollBy({top:d,behavior:'instant'}); }catch(e){ window.scrollBy(0,d); } } done=true; break; } } }
  if(!done&&Math.abs(window.scrollY-y)>1){ try{ window.scrollTo({top:y,behavior:'instant'}); }catch(e){ window.scrollTo(0,y); } } }
/* a game page only redraws when that game changed (other games' live scores just update the ticker) */
function quietSkip(ids){ const m=(location.hash||'').match(/^#\/(?:game|gameday)\/([^\/#?]+)/); if(!m) return false; let id=m[1]; try{ id=decodeURIComponent(id); }catch(e){} return !(ids||[]).some(x=>String(x)===id); }
/* keep:end */
function rerenderQuiet(){ const h=location.hash||'#/'; if(/^#\/(my|settings|players)/.test(h)){ renderTicker(); return; } const y=window.scrollY; const KEEP=uiSnap(); const lock=view.offsetHeight; view.style.minHeight=lock+'px'; QUIET=true; try{ routeInner(); }catch(err){ console.error(err); } finally{ QUIET=false; } applyPageTheme(); uiRestore(KEEP,y); view.style.minHeight=''; renderTicker(); animateScores(view); initSubnav(); }
function liveNext(){ const w=CUR_WEEK, now=Date.now(); const ws=liveWeeks(); const gs=G.filter(g=>ws.includes(g.week)&&!g.fcsOnly); const anyLive=gs.some(g=>g.live); const soon=gs.some(g=>{ if(g.played||g.live) return false; const k=kickMs(g); return k!=null && k-now<45*60e3 && now-k<4.5*3600e3; }); const wk=WEEKRANGE[w]; const inWindow = wk && todayStr>=wk.min && todayStr<=wk.max; return anyLive?30e3 : soon?90e3 : inWindow?5*60e3 : 20*60e3; }
function liveSchedule(){ clearTimeout(LIVE.timer); if(!LIVE.on) return; LIVE.timer=setTimeout(async()=>{ await livePoll(); liveSchedule(); }, liveNext()); }
function liveStamp(){ const el=document.getElementById('livestamp'); if(!el) return; if(!LIVE.on){ el.innerHTML=''; return; } const ws=liveWeeks(); const anyLive=G.some(g=>ws.includes(g.week)&&g.live); if(!LIVE.last){ el.innerHTML=LIVE.err?'<span class="dim">live scores unavailable</span>':''; return; } const d=new Date(LIVE.last); el.innerHTML=(anyLive?'<i class="dot ok livedot"></i>':'')+'<span class="dim">live scores '+(anyLive?'on · ':'checked ')+d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})+'</span>'; }
/* game page: pull the live summary (linescore, scoring, drive, box) for the game being viewed */
function liveGameId(){ const m=(location.hash||'').match(/^#\/(game|gameday)\/([^#]+)/); if(!m) return null; const g=gd2Game(dec(m[2])); if(!g||!(g.live||(g.played&&LIVE.ids[g.id]&&(!boxFor(g)||(m[1]==='gameday'&&!LIVE.sum[g.id]))))) return null; return g; }
async function liveGameRefresh(){ const g=liveGameId(); if(!g||!LIVE.ids[g.id]) return; try{ const r=await fetch(LIVE_API+'/game?event='+LIVE.ids[g.id], {cache:'no-store'}); if(!r.ok) return; const j=await r.json(); LIVE.sum[g.id]=j; if(!g.post) liveBoxFromSummary(g, j); rerenderQuiet(); }catch(e){} }
function liveBoxFromSummary(g, j){ const k=bkey(g); const b={key:k, date:g.date, away:g.away, home:g.home, team:{A:{},H:{}}, players:{A:{},H:{}}, live:true}; const side={}; (j.teams||[]).forEach(t=>{ const sd=t.ha==='home'?'H':'A'; side[t.id]=sd; b.team[sd]=Object.assign({}, t.stats||{}); }); (j.players||[]).forEach(pt=>{ const sd=side[pt.id]; if(!sd) return; (pt.cats||[]).forEach(c=>{ if(!BOXL[c.name]&&c.labels&&c.labels.length) BOXL[c.name]=c.labels.slice(); b.players[sd][c.name]=(c.rows||[]).map(r=>({n:r.n,pos:'',s:r.s})); }); }); ['A','H'].forEach(sd=>{ let sk=0,tfl=0; const L=BOXL.defensive||[]; const iS=L.indexOf('SACKS'), iF=L.indexOf('TFL'); (b.players[sd].defensive||[]).forEach(p=>{ if(iS>=0) sk+=bnum(p.s[iS]); if(iF>=0) tfl+=bnum(p.s[iF]); }); if(Object.keys(b.team[sd]).length){ b.team[sd].defSacks=sk; b.team[sd].defTfl=tfl; } }); if(Object.keys(b.team.A).length||Object.keys(b.team.H).length){ BOX[k]=b; [g.away,g.home].forEach(n=>['','|p4','|lite','|p4|lite'].forEach(s=>{ delete seasonCache[n+s]; })); } }
function liveCardHTML(g){ if(!g.live&&!(LIVE.sum[g.id])) return ''; const a=team(g.away), h=team(g.home); const j=LIVE.sum[g.id]; let html='<div class="card pv live"><div class="hd"><h3><span class="livedot"></span>'+(g.live?'Live':'Final')+'</h3><span class="mini">'+esc(g.clk||(j&&j.det)||'')+(LIVE.last?' · updated '+new Date(LIVE.last).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}):'')+'</span></div><div class="bd">'; if(j&&j.ls&&j.ls.length===2){ const per=Math.max(4, ...j.ls.map(x=>x.ls.length)); const heads=[]; for(let i=0;i<per;i++) heads.push(i<4?String(i+1):'OT'+(i>4?i-3:'')); html+='<table class="tbl bx" style="margin-top:0"><thead><tr><th></th>'+heads.map(x=>'<th class="r">'+x+'</th>').join('')+'<th class="r">T</th></tr></thead><tbody>'+[['away',a],['home',h]].map(([ha,t])=>{ const row=j.ls.find(x=>x.ha===ha)||{ls:[],s:''}; return '<tr><td><b>'+esc(tshort(t.name))+'</b></td>'+heads.map((x,i)=>'<td class="r">'+esc(row.ls[i]??'')+'</td>').join('')+'<td class="r"><b>'+esc(row.s)+'</b></td></tr>'; }).join('')+'</tbody></table>'; } html+=yp128LiveHTML(g); if(j&&!g.live) html+=pbpHTML(g, j); if(j&&j.scoring&&j.scoring.length){ html+='<div class="eyebrow" style="margin-top:10px">Scoring</div><div class="ldr" style="margin-top:4px">'+j.scoring.slice().reverse().map(s=>{ const tn = s.team===LIVE.sumTeam(g,'home')?tshort(h.name):(s.team===LIVE.sumTeam(g,'away')?tshort(a.name):''); return '<div><span class="k">'+(s.per?'Q'+s.per:'')+'</span>'+(s.clk?'<span class="dim">'+esc(s.clk)+'</span> ':'')+(tn?'<b>'+esc(tn)+'</b> ':'')+esc(s.text)+' <span class="dim">'+esc(String(s.as))+'-'+esc(String(s.hs))+'</span></div>'; }).join('')+'</div>'; } if(!j) html+='<div class="mini">Loading the live summary…</div>'; return html+'</div></div>'; }
LIVE.sumTeam=function(g, ha){ const j=LIVE.sum[g.id]; if(!j) return null; const t=(j.teams||[]).find(x=>x.ha===ha); return t?t.id:null; };
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden&&LIVE.on){ livePoll(true); liveSchedule(); } });
/* home page strip: every game in progress (any week), or the next kickoffs when nothing is on */
function liveTeamRow(g, side){ const t=team(side==='home'?g.home:g.away); const pts=side==='home'?g.hs:g.as, opp=side==='home'?g.as:g.hs; return '<div class="lrow'+(pts>opp?' w':'')+'">'+(logoOf(t)?'<img class="sw sw-logo" src="'+logoOf(t).icon+'" alt="">':'<span class="sw" style="background:'+uiColor(t)+'"></span>')+'<span class="nm">'+(CFP_ON?rkTag(t)+' ':(t.ap?'<span class="dim">#'+t.ap+' </span>':''))+esc(tshort(t.name))+(g.pos===side?' <span class="ball" title="has the ball">&#9679;</span>':'')+'</span><span class="sc">'+scoreSpan(g,side==='home'?'h':'a',pts)+'</span></div>'; }
/* one live game on the scoreboard (11-28 tidy-up): the two teams and scores; one status row - clock, the hub's win chance, the line -
   as separate pieces that wrap whole (it was one run of text with dots, which broke mid-name and left a dot on a line of its own);
   who has the ball and where; the last play, unless it only repeats the status ("End of Half." under "Halftime"). */
function liveTile(g, more){ const last=g.last?pbpClean(g.last):'', showLast=last&&!(g.brk&&/^end of/i.test(last));
  return '<a class="card wcard livecard'+(more?' more':'')+(g.brk?' brk':'')+'" href="#/game/'+g.id+'"><div class="lc-top"><div class="lc-teams">'+liveTeamRow(g,'away')+liveTeamRow(g,'home')+'</div>'
    +'<div class="lst"><b class="lst-c">'+esc(g.clk||'In progress')+'</b>'+woTag(g)+(g.spread!=null?'<span class="lst-ln">'+esc(spreadStr(g,{short:true}))+'</span>':'')+'</div></div>'
    +((g.pos||g.dd)?'<div class="lc-ball">'+ballLineHTML(g)+ballBarHTML(g)+'</div>':'')+(showLast?'<div class="wh">'+esc(last)+'</div>':'')+'</a>'; }
function liveStripHTML(){ if(!LIVE.on) return ''; if(!LIVE.last&&!LIVE.err) return '<div class="sec" style="margin-top:4px"><h2><span class="livedot"></span> Live scores</h2><span class="muted">checking for games in progress…</span></div><div class="livewait"></div>'; liveStale(); const live=G.filter(g=>g.live&&!g.stale&&(!g.fcsOnly||tvMine(g))).sort((a,b)=>(tvHeat(b)+4*interest(b))-(tvHeat(a)+4*interest(a))); let html=''; const cap=live.length>8&&!LIVE_ALL; if(live.length){ html+='<div class="sec" style="margin-top:4px"><h2><span class="livedot"></span> Live now</h2><span class="muted">'+live.length+' game'+(live.length>1?'s':'')+' in progress · updates every 30 seconds</span></div><div class="grid g4 livegrid lg-live">'+live.map((g,i)=>liveTile(g, cap&&i>=6)).join('')+'</div>'+(live.length>8?'<button class="btn livemore" type="button">'+(LIVE_ALL?'Show fewer live games':'Show all '+live.length+' live games')+'</button>':''); return html; } const now=Date.now(); const up=G.filter(g=>!g.played&&!g.live&&!g.fcsOnly).map(g=>({g,k:kickMs(g)})).filter(x=>x.k!=null&&x.k>now-20*60e3).sort((a,b)=>a.k-b.k).slice(0,4); if(!up.length) return ''; html+='<div class="sec" style="margin-top:4px"><h2>Next kickoffs</h2><span class="muted">nothing in progress right now · scores appear here live once games start</span></div><div class="grid g4 livegrid">'+up.map(({g,k})=>{ const mins=Math.round((k-now)/60e3); const when = mins<=0?'kicking off now':mins<60?'in '+mins+' min':(k-now<24*3600e3?'in '+plur(Math.round(mins/60),'hour'):'in '+plur(Math.round(mins/1440),'day')); return '<a class="card wcard" href="#/game/'+g.id+'"><div class="wm wm2"><span class="wtm">'+tlogo(team(g.away))+(team(g.away).ap?'<span class="dim">#'+team(g.away).ap+' </span>':'')+esc(tshort(g.away))+'</span><span class="wtm"><span class="wat">'+(g.neutral?'vs':'at')+'</span>'+tlogo(team(g.home))+(team(g.home).ap?'<span class="dim">#'+team(g.home).ap+' </span>':'')+esc(tshort(g.home))+'</span></div><div class="wt">'+esc(fmtDate(g.date,true).slice(0,3))+' '+esc(kick(g))+(g.tv?' · '+esc(tvShort(g.tv)):'')+'</div><div class="wh">'+esc(when)+(g.spread!=null?' · '+esc(spreadStr(g,{short:true})):'')+'</div></a>'; }).join('')+'</div>'; return html; }
/* flash the rows and cards of games whose score or clock just changed */
function liveFlash(ids){ if(!ids||!ids.length) return; ids.forEach(id=>{ document.querySelectorAll('[data-href="#/game/'+id+'"], a[href="#/game/'+id+'"]').forEach(el=>{ el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); setTimeout(()=>el.classList.remove('flash'), 2000); }); }); }
/* home page: live strip and the favorite team side by side */
function homeBandHTML(w){ const live=liveStripHTML(); const fav=favCardHTML(w); const favSec='<div class="sec"><h2>My team</h2><span class="muted">Week '+w+'</span></div>'; if(live&&fav) return '<div class="homeband"><div class="hb-main">'+live+'</div><div class="hb-side">'+favSec+fav+'</div></div>'; if(live) return '<div class="homeband one">'+live+'</div>'; if(fav) return '<div class="homeband one"><div class="hb-side">'+favSec+fav+'</div></div>'; return ''; }
/* on load: replay the last snapshot (if it is under 3 minutes old) so the first paint already shows live games */
function liveWarm(){ if(!LIVE.on) return; try{ const raw=sessionStorage.getItem('cfb-live'); if(!raw) return; const c=JSON.parse(raw); if(!c||!c.snap||Date.now()-c.t>3*60e3) return; c.snap.forEach(e=>applyLiveEvent(e, e.w)); LIVE.last=c.t; Object.keys(statCache).forEach(k=>delete statCache[k]); }catch(e){} }
liveWarm();
/* ---------- bet tracker: log picks, grade them from finals ---------- */
let BETS = [];
function loadBets(){ try{ const raw=localStorage.getItem('cfb-bets'); if(raw){ const o=JSON.parse(raw); if(Array.isArray(o)) BETS=o; } }catch(e){} }
function saveBets(){ try{ localStorage.setItem('cfb-bets', JSON.stringify(BETS)); }catch(e){} if(dbNS){ try{ const col=dbNS.collection('bets'); BETS.forEach(b=>col.doc(b.id).set(JSON.parse(JSON.stringify(b))).catch(()=>{})); }catch(e){} } }
loadBets();
const BET_TYPES={spread:'Spread',total:'Total',ml:'Moneyline'};
/* American odds -> profit on a 1-unit win */
function payout(odds){ const o=+odds||-110; return o>0 ? o/100 : 100/Math.abs(o); }
function betLabel(b){ const g=GI[b.game]; if(!g) return b.type; const a=team(g.away), h=team(g.home);
  if(b.type==='spread'){ const t=b.side==='home'?h:a; const n=+b.line; return tshort(t.name)+' '+(n>0?'+'+num1(n):num1(n)); }
  if(b.type==='total') return (b.side==='over'?'Over ':'Under ')+num1(b.line);
  return tshort((b.side==='home'?h:a).name)+' '+mlStr(b.odds); }
/* W, L, P, or null while the game is unplayed */
function gradeBet(b){ const g=GI[b.game]; if(!g||!g.played) return null; const margin = b.side==='home' ? g.hs-g.as : g.as-g.hs;
  if(b.type==='spread'){ const v=margin+(+b.line); return v>0?'W':(v===0?'P':'L'); }
  if(b.type==='total'){ const tot=g.as+g.hs; if(tot===+b.line) return 'P'; return (b.side==='over')===(tot>+b.line)?'W':'L'; }
  return margin>0?'W':(margin===0?'P':'L'); }
function betUnits(b){ const r=gradeBet(b); if(r===null||r==='P') return 0; const u=+b.units||1; return r==='W' ? u*payout(b.odds) : -u; }
function betTally(list){ const t={w:0,l:0,p:0,open:0,units:0,risk:0}; list.forEach(b=>{ const r=gradeBet(b); if(r===null){ t.open++; t.risk+=+b.units||1; return; } if(r==='W') t.w++; else if(r==='L') t.l++; else t.p++; t.units+=betUnits(b); }); return t; }
function addBet(gameId, type, side, opts){ const g=GI[gameId]; if(!g) return; opts=opts||{}; const gi=ginfo(g);
  let line=0, odds=-110;
  if(type==='spread'){ if(g.spread==null) { toast('No spread posted for that game yet'); return; } line = side==='home' ? g.spread : -g.spread; }
  else if(type==='total'){ if(g.total==null){ toast('No total posted for that game yet'); return; } line = g.total; }
  else { odds = side==='home' ? (g.mlH!=null?g.mlH:-110) : (g.mlA!=null?g.mlA:-110); }
  const b={id:'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,6), game:gameId, type, side, line, odds:+odds, units:+opts.units||1, at:Date.now()};
  BETS.push(b); saveBets(); toast('Logged: '+betLabel(b)); return b; }
function removeBet(id){ const i=BETS.findIndex(b=>b.id===id); if(i<0) return; const b=BETS[i]; BETS.splice(i,1); saveBets(); if(dbNS){ try{ dbNS.collection('bets').doc(b.id).delete().catch(()=>{}); }catch(e){} } }
/* buttons on a game page */
function betButtonsHTML(g){ if(g.played||g.live) return ''; const a=team(g.away), h=team(g.home); const bits=[];
  if(g.spread!=null){ bits.push('<button class="btn sm" data-bet="'+g.id+'|spread|away">'+esc(tshort(a.name))+' '+(g.spread>0?'-'+num1(g.spread):'+'+num1(-g.spread))+'</button>'); bits.push('<button class="btn sm" data-bet="'+g.id+'|spread|home">'+esc(tshort(h.name))+' '+(g.spread<0?'-'+num1(-g.spread):'+'+num1(g.spread))+'</button>'); }
  if(g.total!=null){ bits.push('<button class="btn sm" data-bet="'+g.id+'|total|over">Over '+num1(g.total)+'</button>'); bits.push('<button class="btn sm" data-bet="'+g.id+'|total|under">Under '+num1(g.total)+'</button>'); }
  if(g.mlA!=null&&g.mlH!=null){ bits.push('<button class="btn sm" data-bet="'+g.id+'|ml|away">'+esc(tshort(a.name))+' '+mlStr(g.mlA)+'</button>'); bits.push('<button class="btn sm" data-bet="'+g.id+'|ml|home">'+esc(tshort(h.name))+' '+mlStr(g.mlH)+'</button>'); }
  if(!bits.length) return '';
  const mine=BETS.filter(b=>b.game===g.id);
  return '<div class="card" style="margin-top:14px"><div class="hd"><h3>Track a bet</h3><span class="mini">one unit each · <a href="#/my/bets">your card</a></span></div><div class="bd"><div class="betbtns">'+bits.join('')+'</div>'+(mine.length?'<div class="mini" style="margin-top:8px">Already logged: '+mine.map(b=>esc(betLabel(b))).join(', ')+'</div>':'')+'</div></div>'; }
document.addEventListener('click', e=>{ const b=e.target.closest('[data-bet]'); if(!b) return; e.preventDefault(); const [gid,type,side]=b.dataset.bet.split('|'); addBet(gid,type,side); route(); });
function renderBets(){ setNav('my'); const graded=BETS.filter(b=>gradeBet(b)!==null).sort((a,b)=>b.at-a.at); const open=BETS.filter(b=>gradeBet(b)===null).sort((a,b)=>{ const ga=GI[a.game], gb=GI[b.game]; return (ga?ga.date:'')<(gb?gb.date:'')?-1:1; }); const t=betTally(BETS);
  const pct2=(t.w+t.l)?Math.round(100*t.w/(t.w+t.l)):0;
  let html='<div class="page-head"><div><div class="eyebrow">My card</div><h1>Bet tracker</h1><div class="sub">Log a pick from any game page or the form below and this grades it from the final score. One unit per bet unless you say otherwise; prices are the ones showing when you logged it. Everything stays in this browser'+(dbNS?' and syncs to your account':'')+'.</div></div></div>';
  html+='<div class="toolbar"><div class="seg"><a href="#/my">Rankings</a><a href="#/my/bets" class="on">Bets</a></div></div>';
  html+='<div class="grid g4" style="margin-bottom:14px">'+tile('Record', t.w+'-'+t.l+(t.p?'-'+t.p:''), (t.w+t.l)?pct2+'% of graded bets':'nothing graded yet')+tile('Units', (t.units>0?'+':'')+num1(t.units), t.units>0?'up on the season':(t.units<0?'down on the season':'even'))+tile('Open', String(t.open), t.risk?num1(t.risk)+' units at risk':'nothing pending')+tile('Bets logged', String(BETS.length), 'all time')+'</div>';
  const upcoming=G.filter(g=>!g.played&&!g.live&&(g.spread!=null||g.total!=null)&&(!g.fcsOnly||tvMine(g))).sort((a,b)=>a.date<b.date?-1:1).slice(0,120);
  html+='<div class="card"><div class="hd"><h3>Add a bet</h3><span class="mini">or use the buttons on any game page</span></div><div class="bd"><div class="toolbar" style="margin:0"><select id="bet-game" style="min-width:260px;padding:6px 8px;border:1px solid var(--line);border-radius:var(--radius);background:var(--surface);color:var(--ink)">'+upcoming.map(g=>'<option value="'+esc(g.id)+'">'+esc(tshort(g.away)+' at '+tshort(g.home))+' · '+esc(fmtDate(g.date,false))+'</option>').join('')+'</select><select id="bet-pick" style="min-width:200px;padding:6px 8px;border:1px solid var(--line);border-radius:var(--radius);background:var(--surface);color:var(--ink)"></select><input id="bet-units" type="number" min="0.5" step="0.5" value="1" style="width:80px;padding:6px 8px;border:1px solid var(--line);border-radius:var(--radius);background:var(--surface);color:var(--ink)"><button class="btn primary" id="bet-add">Log it</button></div></div></div>';
  const rowsFor=(list,graded)=>'<div class="tblwrap"><table class="tbl"><thead><tr><th>Pick</th><th>Game</th><th>Kick</th>'+(graded?'<th>Result</th><th class="r">Units</th>':'<th class="r">Units</th><th>Model</th>')+'<th></th></tr></thead><tbody>'+list.map(b=>{ const g=GI[b.game]; if(!g) return ''; const r=gradeBet(b); const p=proj(g); const res=r==='W'?'<span class="pill win">Win</span>':r==='L'?'<span class="pill loss">Loss</span>':r==='P'?'<span class="pill push">Push</span>':''; const u=betUnits(b);
    return '<tr><td><b>'+esc(betLabel(b))+'</b> <span class="dim">'+esc(BET_TYPES[b.type])+'</span></td><td>'+chip(g.away,{short:true,norank:true})+' <span class="dim">at</span> '+chip(g.home,{short:true,norank:true})+(g.played?' <span class="dim">'+g.as+'-'+g.hs+'</span>':'')+'</td><td class="small nw">'+esc(fmtDate(g.date,false))+(g.played?'':' · '+esc(kick(g)))+'</td>'+(graded?'<td>'+res+'</td><td class="r '+(u>0?'pos':u<0?'neg':'')+'">'+(u>0?'+':'')+num1(u)+'</td>':'<td class="r">'+num1(b.units)+'</td><td class="small">'+esc(modelStr(g,{short:true}))+(p.edge!=null?' <span class="dim">edge '+sgn(p.edge)+'</span>':'')+'</td>')+'<td><button class="btn sm danger" data-delbet="'+b.id+'">Remove</button></td></tr>'; }).join('')+'</tbody></table></div>';
  html+='<div class="sec"><h2>Open bets</h2><span class="muted">'+open.length+' waiting on a result</span></div>'+(open.length?rowsFor(open,false):'<div class="note">Nothing open. Log a pick above or from a game page.</div>');
  html+='<div class="sec"><h2>Graded</h2><span class="muted">'+graded.length+' settled</span></div>'+(graded.length?rowsFor(graded,true):'<div class="note">Nothing graded yet. Bets settle as soon as the final lands, which happens automatically while live scores are on.</div>');
  if(graded.length){ const byType={}; graded.forEach(b=>{ const k=BET_TYPES[b.type]; const o=byType[k]=byType[k]||{w:0,l:0,p:0,u:0}; const r=gradeBet(b); if(r==='W')o.w++; else if(r==='L')o.l++; else o.p++; o.u+=betUnits(b); });
    html+='<div class="card" style="margin-top:14px"><div class="hd"><h3>By bet type</h3></div><div class="bd"><div class="ldgrid">'+Object.keys(byType).map(k=>{ const o=byType[k]; return '<div class="ldr-row"><span class="k">'+esc(k)+'</span><b>'+o.w+'-'+o.l+(o.p?'-'+o.p:'')+'</b><div class="mini">'+(o.u>0?'+':'')+num1(o.u)+' units</div></div>'; }).join('')+'</div></div></div>'; }
  html+='<div class="mini" style="margin-top:10px">Units assume a win pays the price you logged and a loss costs one unit. Pushes count as neither.</div>';
  view.innerHTML=html;
  const sel=$('#bet-game'), pick=$('#bet-pick');
  const fill=()=>{ const g=GI[sel.value]; if(!g){ pick.innerHTML=''; return; } const a=team(g.away), h=team(g.home); const o=[];
    if(g.spread!=null){ o.push(['spread|away', tshort(a.name)+' '+(g.spread>0?'-'+num1(g.spread):'+'+num1(-g.spread))]); o.push(['spread|home', tshort(h.name)+' '+(g.spread<0?'-'+num1(-g.spread):'+'+num1(g.spread))]); }
    if(g.total!=null){ o.push(['total|over','Over '+num1(g.total)]); o.push(['total|under','Under '+num1(g.total)]); }
    if(g.mlA!=null&&g.mlH!=null){ o.push(['ml|away', tshort(a.name)+' '+mlStr(g.mlA)]); o.push(['ml|home', tshort(h.name)+' '+mlStr(g.mlH)]); }
    pick.innerHTML=o.map(x=>'<option value="'+x[0]+'">'+esc(x[1])+'</option>').join(''); };
  if(sel){ sel.onchange=fill; fill(); }
  const add=$('#bet-add'); if(add) add.onclick=()=>{ const [type,side]=(pick.value||'').split('|'); if(!type) return; addBet(sel.value, type, side, {units:$('#bet-units').value}); renderBets(); };
  document.querySelectorAll('[data-delbet]').forEach(b=>b.onclick=()=>{ removeBet(b.dataset.delbet); renderBets(); }); }
/* ---------- score ticker, big board, animated scores ---------- */
/* A score is drawn through this so a change can animate on the next poll. */
const SCORE_PREV={};
function scoreSpan(g, side, val, cls){ const k=g.id+'|'+side; const prev=SCORE_PREV[k]; const changed = prev!=null && prev!==val && (g.live||g.played); SCORE_PREV[k]=val; return '<span class="sc-num'+(cls?' '+cls:'')+(changed?' tick':'')+'"'+(changed?' data-from="'+prev+'" data-to="'+val+'"':'')+'>'+val+'</span>'; }
function animateScores(root){ (root||document).querySelectorAll('.sc-num.tick[data-from]').forEach(el=>{ const from=+el.dataset.from, to=+el.dataset.to; if(isNaN(from)||isNaN(to)||from===to) return; el.removeAttribute('data-from'); const t0=performance.now(), dur=650; const step=now=>{ const p=Math.min(1,(now-t0)/dur); el.textContent=Math.round(from+(to-from)*(1-Math.pow(1-p,3))); if(p<1) requestAnimationFrame(step); else el.textContent=to; }; requestAnimationFrame(step); }); }
/* ---- ticker ---- */
function tickerGames(){ const ws=liveWeeks().concat([CUR_WEEK-1]); const gs=G.filter(g=>ws.includes(g.week)&&(!g.fcsOnly||team(g.away).featured||team(g.home).featured||isFav(g))); const now=Date.now();
  const rank=g=>{ if(g.live) return 0; if(isFav(g)) return 1; if(!g.played){ const k=kickMs(g); return (k!=null&&k-now<36*3600e3)?2:3; } return g.week===CUR_WEEK?4:5; };
  return gs.map(g=>({g,r:rank(g)})).sort((a,b)=>a.r-b.r||(a.r>=3&&a.r<=4?interest(b.g)-interest(a.g):0)||(a.g.date<b.g.date?-1:1)).slice(0,30).map(x=>x.g); }
function isFav(g){ const f=SETTINGS.fav; return !!f&&(g.away===f||g.home===f); }
function tickerHTML(){ if(SETTINGS.ticker==='off') return ''; const gs=tickerGames(); if(!gs.length) return '';
  return '<div class="tick-in">'+gs.map(g=>{ const a=team(g.away), h=team(g.home); const tl = (g.played||g.live)&&g.as!==g.hs ? (g.as>g.hs?'a':'h') : null; const sc = (g.played||g.live) ? scoreSpan(g,'a',g.as,tl?(tl==='a'?'w':'l'):'')+'<span class="dash">-</span>'+scoreSpan(g,'h',g.hs,tl?(tl==='h'?'w':'l'):'') : '<span class="tk-time">'+esc(kick(g))+'</span>';
    const st = g.live ? '<span class="tk-live">'+esc((g.clk||'live').replace(/^(\d+:\d+) - /,'$1 ')) +'</span>' : (g.played?'<span class="tk-fin">F</span>':'<span class="tk-day">'+esc(fmtDate(g.date,true).slice(0,3))+'</span>');
    const lg=t=>logoOf(t)?'<img class="tk-logo" src="'+logoOf(t).icon+'" alt="" loading="lazy">':'<span class="tk-sw" style="background:'+uiColor(t)+'"></span>';
    return '<a class="tk'+(g.live?' islive':'')+(isFav(g)?' fav':'')+'" href="#/game/'+g.id+'" title="'+esc(a.disp+' at '+h.disp)+'">'+lg(a)+'<span class="tk-ab">'+esc(a.ab||tshort(a.name))+'</span>'+sc+lg(h)+'<span class="tk-ab">'+esc(h.ab||tshort(h.name))+'</span>'+st+'</a>'; }).join('')+'</div>'; }
function renderTicker(){ const el=document.getElementById('ticker'); if(!el) return; const html=tickerHTML(); el.innerHTML=html; el.hidden=!html; animateScores(el); }
/* ---- big board (Saturday mode) ---- */
let BOARD_PAGE=0, BOARD_TIMER=null, BOARD_DUE=0, BOARD_CLOCK=null; const BOARD_MS=14000;
/* big board, neon control room (2026-09-30): live games first, the favourite pinned, then the most interesting */
function boardGames(){ const ws=liveWeeks(); const gs=G.filter(g=>ws.includes(g.week)&&(!g.fcsOnly||team(g.away).featured||team(g.home).featured||isFav(g)));
  const rank=g=>g.live?0:(isFav(g)?1:(!g.played?2:3));
  return gs.map(g=>({g,r:rank(g)})).sort((a,b)=>a.r-b.r||interest(b.g)-interest(a.g)).map(x=>x.g); }
const boardZone=()=>({ET:'America/New_York',CT:'America/Chicago',MT:'America/Denver',PT:'America/Los_Angeles'})[Object.keys(TZS).find(k=>TZS[k]===tzInfo())||'MT'];
function boardClockHTML(){ let s; try{ s=new Date().toLocaleTimeString('en-US',{timeZone:boardZone(),hour:'numeric',minute:'2-digit',second:'2-digit'}); }catch(e){ s=new Date().toLocaleTimeString(); } const m=s.match(/^(\d+):(\d+):(\d+)\s*(AM|PM)?/); if(!m) return esc(s); return '<span>'+m[1]+'</span><i>:</i><span>'+m[2]+'</span><i>:</i><span class="bx-sc">'+m[3]+'</span>'+(m[4]?'<small>'+m[4]+'</small>':''); }
function boardTick(){ const el=document.getElementById('bx-clock'); if(!el){ if(!(location.hash||'').startsWith('#/board')){ clearInterval(BOARD_CLOCK); BOARD_CLOCK=null; } return; } el.innerHTML=boardClockHTML(); }
function boardCard(g, i){ const a=team(g.away), h=team(g.home); const on=g.played||g.live; const [ca,ch]=pairColors(a,h);
  const lead=x=>on&&((x==='a'&&g.as>g.hs)||(x==='h'&&g.hs>g.as)); const trail=x=>on&&((x==='a'&&g.as<g.hs)||(x==='h'&&g.hs<g.as));
  const row=(t,x,val)=>'<div class="bl'+(lead(x)?' w':'')+(g.played&&trail(x)?' l':'')+'">'+'<span class="bx-plate">'+tlogo(t,'bx-lg')+'</span><span class="bn">'+(t.ap?'<span class="bx-rk">'+t.ap+'</span>':'')+esc(tshort(t.name))+(g.live&&g.pos===(x==='a'?'away':'home')?'<span class="bx-ball" title="Has the ball"></span>':'')+'</span>'+(on?'<span class="bs">'+scoreSpan(g,x,val)+'</span>':'')+'</div>';
  let status, foot='';
  if(g.live){ status='<span class="bx-tag live">Live</span><span class="bx-clk">'+esc(g.clk||'In progress')+'</span>'+(g.rz?'<span class="bx-tag rz">Red zone</span>':''); if(g.dd) foot='<div class="bx-foot">'+esc(g.dd)+(g.last?' <span class="dim">&middot; '+esc(String(g.last).slice(0,70))+'</span>':'')+'</div>'; }
  else if(g.played){ const w=g.as>g.hs?g.away:g.home; const c=g.spread!=null?covered(g,'home'):null; status='<span class="bx-tag fin">Final</span><span class="bx-clk">'+(g.as!==g.hs?esc(tshort(w))+' by '+Math.abs(g.as-g.hs):'Tie')+'</span>'+(c?'<span class="bx-cov">'+(c==='P'?'push':esc(tshort(c==='W'?g.home:g.away))+' covered')+'</span>':''); }
  else { const p=proj(g); const pa=Math.round(p.pAway*100); status='<span class="bx-kick">'+esc(fmtDate(g.date,true).slice(0,3))+' '+esc(kick(g))+'</span>'+(g.tv?'<span class="bx-tv">'+esc(tvShort(g.tv))+'</span>':'')+(g.spread!=null?'<span class="bx-cov">'+esc(spreadStr(g,{short:true}))+'</span>':'');
    if(!g.tbd) foot='<div class="bx-wp" title="Model win chance"><i style="width:'+pa+'%;background:'+ca+'"></i><i style="width:'+(100-pa)+'%;background:'+ch+'"></i></div><div class="bx-wpl"><span>'+pa+'%</span><span>model</span><span>'+(100-pa)+'%</span></div>'; }
  return '<a class="bcard'+(g.live?' islive':'')+(g.played?' isfinal':'')+(isFav(g)?' fav':'')+'" style="--i:'+i+';--ca:'+ca+';--ch:'+ch+'" href="#/game/'+g.id+'">'+row(a,'a',g.as)+row(h,'h',g.hs)+'<div class="bst">'+status+'</div>'+foot+'</a>'; }
function renderBoard(){ setNav('board'); document.body.classList.add('boardmode'); const gs=boardGames(); const per=window.innerWidth>=1680?16:12; const pages=Math.max(1,Math.ceil(gs.length/per)); if(BOARD_PAGE>=pages) BOARD_PAGE=0; const slice=gs.slice(BOARD_PAGE*per,(BOARD_PAGE+1)*per);
  const liveN=gs.filter(g=>g.live).length, finN=gs.filter(g=>g.played).length, upN=gs.length-liveN-finN;
  const stat=(n,l,c)=>'<div class="bx-stat '+c+'"><b>'+n+'</b><span>'+l+'</span></div>';
  /* keep one flip timer through the 30-second live refreshes, so the page turns on schedule and the progress bar does not restart */
  if(pages>1&&!BOARD_TIMER){ BOARD_DUE=Date.now()+BOARD_MS; BOARD_TIMER=setTimeout(()=>{ BOARD_TIMER=null; BOARD_PAGE=(BOARD_PAGE+1)%pages; if((location.hash||'').startsWith('#/board')) renderBoard(); }, BOARD_MS); }
  const left=pages>1?Math.max(0,BOARD_DUE-Date.now()):0;
  const dots=pages>1?'<div class="bx-dots">'+Array.from({length:pages},(_,k)=>'<i class="'+(k===BOARD_PAGE?'on':'')+'"></i>').join('')+'</div>':'';
  view.innerHTML='<div class="board bx'+(QUIET?'':' anim')+'"><div class="bhead"><div class="bx-sign"><span>Big</span><span>Board</span></div><div class="bx-id"><span class="wordmark">Jamo <b>Sports Hub</b></span><span class="bx-wk">Week '+CUR_WEEK+(LIVE.last?' &middot; scores '+new Date(LIVE.last).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}):'')+'</span></div>'
    +'<div class="bx-stats">'+stat(liveN,'live','lv')+stat(finN,'final','fn')+stat(upN,'to play','up')+'</div><div class="bx-clock" id="bx-clock">'+boardClockHTML()+'</div><a class="btn sm" href="#/week" id="board-exit" title="Esc">Exit</a>'
    +(pages>1?'<div class="bx-prog"><i style="animation-duration:'+BOARD_MS+'ms;animation-delay:-'+(BOARD_MS-left)+'ms"></i></div>':'')+'</div>'
    +'<div class="bgrid">'+slice.map(boardCard).join('')+'</div>'+(pages>1?'<div class="bx-foot2">'+dots+'<span>page '+(BOARD_PAGE+1)+' of '+pages+' &middot; turns every '+(BOARD_MS/1000)+' s &middot; arrow keys flip</span></div>':'')+'</div>';
  animateScores(view); if(!BOARD_CLOCK) BOARD_CLOCK=setInterval(boardTick,1000); }
function boardFlip(step){ const gs=boardGames(); const per=window.innerWidth>=1680?16:12; const pages=Math.max(1,Math.ceil(gs.length/per)); if(pages<2) return; clearTimeout(BOARD_TIMER); BOARD_TIMER=null; BOARD_PAGE=(BOARD_PAGE+step+pages)%pages; renderBoard(); }
window.addEventListener('hashchange', ()=>{ if(!(location.hash||'').startsWith('#/board')){ document.body.classList.remove('boardmode'); clearTimeout(BOARD_TIMER); BOARD_TIMER=null; } });
document.addEventListener('keydown', e=>{ if(!(location.hash||'').startsWith('#/board')) return; if(e.key==='Escape') location.hash='#/week'; else if(e.key==='ArrowRight') boardFlip(1); else if(e.key==='ArrowLeft') boardFlip(-1); });
/* ---- two-colour game headers ---- */
function gheadStyle(a,h){ const dark=isDarkMode(); const surf=hexRgb(dark?'#111214':'#FFFFFF'); const ca=hexRgb(uiColor(a).replace(/^#?/,'#'))||surf, ch=hexRgb(uiColor(h).replace(/^#?/,'#'))||surf; const mixed=(c,amt)=>rgbHex(mix(c,surf,amt)); const amt=dark?0.72:0.84; return 'background:linear-gradient(100deg,'+mixed(ca,amt)+' 0%,'+rgbHex(surf)+' 38%,'+rgbHex(surf)+' 62%,'+mixed(ch,amt)+' 100%)'; }
/* ---------- player pages ---------- */
const PLAYER_CATS=['passing','rushing','receiving','defensive','interceptions','fumbles','kicking','punting','kickReturns','puntReturns'];
function playerLink(teamName, name, label){ if(!teamName||!name) return esc(label||name||''); return '<a class="plink" href="#/player/'+enc(teamName)+'/'+enc(name)+'">'+esc(label||name)+'</a>'; }
/* every box-score line this player has, newest first */
/* player trends (sports-hub/polish/trend.js, 2026-11-10, Jamo picked "Player trends"): the three numbers that fit the
   player's role (passer, runner, receiver or defender) over the last 10 games, hot or cold only when the last 5 really
   stand out, and home and away averages. Kickers and punters get none. Columns are read by label (statCell). */
function trendHTML(side, log){ if(!window.JSHTrend||!log.length) return ''; const n=c=>log.filter(x=>x.cats[c]).length, half=Math.max(2,log.length/2);
  const val=(x,c,lab)=>x.cats[c]?statCell(c,x.cats[c],lab):0, tot=(c,lab)=>log.reduce((s,x)=>s+(JSHTrend.num(val(x,c,lab))||0),0); let stats;
  if(n('kicking')>=half||n('punting')>=half) return '';
  if(n('passing')>=half) stats=[['passing','YDS','Pass yards',0,25],['passing','TD','Pass TDs',1,0.8],['rushing','YDS','Rush yards',0,10]];
  else if(n('rushing')>=half||n('receiving')>=half){ if(tot('rushing','CAR')>=tot('receiving','REC')) stats=[['rushing','YDS','Rush yards',0,15],['rushing','CAR','Carries',1,3],['receiving','YDS','Rec. yards',0,10]]; else stats=[['receiving','REC','Catches',1,1.5],['receiving','YDS','Rec. yards',0,15],(BOXL.receiving||[]).indexOf('TGTS')>=0?['receiving','TGTS','Targets',1,2]:['receiving','TD','Rec. TDs',1,0.5]]; }
  else if(n('defensive')>=half) stats=[['defensive','TOT','Tackles',1,2],['defensive','SACKS','Sacks',1,0.5],['defensive','TFL','Tackles for loss',1,0.5]];
  else return '';
  const rows=log.filter(x=>x.g).map(x=>{ const home=x.g.home===side; const v={}; stats.forEach((s,i)=>{ v['s'+i]=val(x,s[0],s[1]); }); return {date:fmtDate(x.b.date,false), home, neutral:!!x.g.neutral, opp:tshort(home?x.g.away:x.g.home), v}; });
  return JSHTrend.html(rows, stats.map((s,i)=>({k:'s'+i, l:s[2], d:s[3], min:s[4]}))); }
function playerLog(teamName, name){ const key=dkey(name); const out=[]; (BOX_BY_TEAM[teamName]||[]).forEach(b=>{ const side=boxSide(b,teamName); if(!side) return; const g=GAME_BY_KEY[b.key]; const cats={}; let any=false; PLAYER_CATS.forEach(c=>{ const row=(b.players[side]||{})[c]; if(!row) return; const hit=row.find(p=>dkey(p.n)===key); if(hit){ cats[c]=hit.s; any=true; } }); if(any) out.push({b,g,cats}); }); return out.sort((x,y)=>x.b.date<y.b.date?1:-1); }
function playerEntry(teamName, name){ const key=dkey(name); const d=DEPTH[teamName]; let info=null, pos='', string=null; if(d&&d.depth) d.depth.forEach(p=>(p.players||[]).forEach((pl,i)=>{ if(!info&&dkey(pl.n)===key){ info=pl; pos=String(p.pos).replace(/\d+$/,''); string=i; } })); return {info,pos,string}; }
function statCell(cat, stats, label){ const L=BOXL[cat]||[]; const i=L.indexOf(label); return i<0?'':(stats[i]??''); }
function playerSeason(teamName, name){ const sb=seasonBox(teamName); const key=dkey(name); const out=[]; Object.keys(sb.players).forEach(k=>{ if(k.slice(k.indexOf('|')+1)!==key) return; out.push(sb.players[k]); }); return out.sort((a,b)=>PLAYER_CATS.indexOf(a.cat)-PLAYER_CATS.indexOf(b.cat)); }
function renderPlayer(teamName, name){ setNav('teams'); teamName=norm(teamName||''); const t=T[teamName]; if(!t){ view.innerHTML='<div class="note">No team called "'+esc(teamName)+'". <a href="#/teams">See all teams.</a></div>'; return; }
  const log=playerLog(teamName,name); const {info,pos,string}=playerEntry(teamName,name); const season=playerSeason(teamName,name); const dr=DMAP[dkey(name)];
  if(!log.length&&!info&&!season.length){ view.innerHTML=backBar('#/team/'+enc(teamName), '<a href="#/team/'+enc(teamName)+'">'+esc(t.disp)+'</a>')+'<div class="note">No record of '+esc(name)+' on the '+esc(t.disp)+' roster or in any box score yet.</div>'; return; }
  const shown=(log[0]&&Object.keys(log[0].cats).length&&log[0].cats)||null;
  setTimeout(()=>plrFill(teamName),0);
  let html=backBar('#/team/'+enc(teamName), '<a href="#/team/'+enc(teamName)+'">'+esc(t.disp)+'</a><span class="dim"> &rsaquo; </span>roster');
  html+='<div class="thead"><div class="bar" style="background:'+uiColor(t)+'"></div><div class="pl-ph" data-t="'+esc(teamName)+'" data-n="'+esc(name)+'" style="--team:'+uiColor(t)+'">'+mono(t)+'</div><div class="ttl"><div class="eyebrow">'+esc(t.disp)+(pos?' · '+esc(pos):'')+(string!=null?' · '+(string===0?'starter':'backup'):'')+'</div><h1><span class="pl-no">'+plNoOf(teamName,name,info)+'</span>'+esc(name)+'</h1><div class="meta">'+[info&&info.cls?esc(info.cls):'', info&&info.ht?esc(info.ht):'', info&&info.wt?esc(info.wt)+' lb':'', info&&info.home?esc(info.home):'', info&&info.prev?'from '+esc(info.prev):''].filter(Boolean).map(x=>'<span>'+x+'</span>').join('')+'</div></div><div class="ranks">'+(dr?'<div class="rb"><div class="v">'+esc(draftRankStr(dr))+'</div><div class="k">2027 board</div></div>':'')+(info&&info.rt?'<div class="rb"><div class="v">'+esc(String(info.rt))+'</div><div class="k">247 rating</div></div>':'')+(log.length?(function(){ const og=plOffG(teamName,name); return '<div class="rb"><div class="v">'+Math.max(log.length,og?og.gp:0)+'</div><div class="k">Games'+(og?' · '+og.gs+' start'+(og.gs===1?'':'s'):'')+'</div></div>'; })():'')+'</div></div>';
  if(dr) html+='<div class="mini" style="margin:10px 0">'+roundPill(dr)+' <span class="dim">'+esc(draftWhy(dr))+'</span></div>';
  html+=plAnalyticsHTML(teamName,name); if(season.length){ html+='<div class="sec"><h2>Season</h2><span class="muted">totals from every box score</span></div><div class="ldgrid">'+season.map(e=>'<div class="ldr-row"><span class="k">'+esc((CATV[e.cat]||{t:e.cat}).t)+'</span><div class="mini">'+esc(seasonStatLine(e))+'</div></div>').join('')+'</div>'; }
  html+=trendHTML(teamName, log);
  if(log.length){ const cats=PLAYER_CATS.filter(c=>log.some(x=>x.cats[c]));
    html+='<div class="sec"><h2>Game log</h2><span class="muted">'+log.length+' game'+(log.length>1?'s':'')+'</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th>Date</th><th>Opponent</th><th>Result</th>'+cats.map(c=>{ const v=CATV[c]||{t:c,c:[]}; return v.c.map(x=>'<th class="r">'+esc(x)+'</th>').join(''); }).join('')+'</tr></thead><tbody>'+log.map(x=>{ const g=x.g; const home=g&&g.home===teamName; const opp=g?team(home?g.away:g.home):null; const pf=g?(home?g.hs:g.as):null, pa=g?(home?g.as:g.hs):null;
      return '<tr'+(g?' class="click" data-href="#/game/'+g.id+'"':'')+'><td class="small nw">'+esc(fmtDate(x.b.date,false))+'</td><td>'+(opp?(home?'vs ':'at ')+chip(opp.name,{short:true,norank:true}):'—')+'</td><td class="small nw">'+(pf!=null?(pf>pa?'<span class="pos">W</span>':'<span class="neg">L</span>')+' '+pf+'-'+pa:'—')+'</td>'+cats.map(c=>{ const v=CATV[c]||{c:[]}; const s=x.cats[c]; return v.c.map(lab=>'<td class="r">'+(s?esc(statCell(c,s,lab)):'')+'</td>').join(''); }).join('')+'</tr>'; }).join('')+'</tbody></table></div>'; }
  if(info) html+='<div class="sec"><h2>Depth chart</h2><span class="muted">'+esc(t.disp)+'</span></div><div class="card"><div class="bd" style="padding-top:8px">'+playerLine(info,{label:pos,team:teamName})+'</div></div>';
  view.innerHTML=html; }
/* ---------- rating history: re-run the model week by week ---------- */
const RATING_HIST={};
function fitRatings(maxWeek){ if(RATING_HIST[maxWeek]) return RATING_HIST[maxWeek]; const teams=ALL(); const r={}; teams.forEach(t=>{ r[t.name]=t.prior; });
  for(let it=0; it<20; it++){ const next={}; teams.forEach(t=>{ let sum=0,n=0; (teamGames[t.name]||[]).forEach(g=>{ if(!g.played||g.week>maxWeek) return; const home=g.home===t.name; const opp=home?g.away:g.home; let m=home?(g.hs-g.as):(g.as-g.hs); m=capMargin(m); if(!g.neutral) m += home?-HFA:HFA; sum += m + (r[opp]!=null?r[opp]:OTHER_R); n++; }); next[t.name]=(PRIOR_W*t.prior+sum)/(PRIOR_W+n); }); teams.forEach(t=>{ r[t.name]=next[t.name]; }); }
  return RATING_HIST[maxWeek]=r; }
function playedWeeks(){ const ws=[...new Set(G.filter(g=>g.played).map(g=>g.week))].sort((a,b)=>a-b); return ws; }
function ratingSeries(name){ const out=[{w:0, r:(T[name]||team(name)).prior}]; playedWeeks().forEach(w=>{ const r=fitRatings(w); if(r[name]!=null) out.push({w, r:r[name]}); }); return out; }
function sparkHTML(pts, color){ if(pts.length<2) return ''; const w=260, h=64, pad=6; const xs=pts.map(p=>p.w), ys=pts.map(p=>p.r); const x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys); const dx=(x1-x0)||1, dy=(y1-y0)||1;
  const px=p=>pad+(p.w-x0)/dx*(w-2*pad), py=p=>h-pad-(p.r-y0)/dy*(h-2*pad);
  const d=pts.map((p,i)=>(i?'L':'M')+num1(px(p))+' '+num1(py(p))).join(' ');
  const last=pts[pts.length-1];
  return '<svg class="spark" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="rating by week"><path d="'+d+'" fill="none" stroke="'+esc(color)+'" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>'+pts.map(p=>'<circle cx="'+num1(px(p))+'" cy="'+num1(py(p))+'" r="'+(p===last?3.4:2)+'" fill="'+esc(color)+'"/>').join('')+'</svg>'; }
function ratingChartHTML(name){ const pts=ratingSeries(name); if(pts.length<2) return ''; const t=team(name); const first=pts[0].r, last=pts[pts.length-1].r; const move=last-first;
  return '<div class="card" style="margin-top:12px"><div class="hd"><h3>Rating by week</h3><span class="mini">preseason '+num1(first)+' → now '+num1(last)+' <span class="'+(move>0?'pos':move<0?'neg':'dim')+'">'+(move>0?'+':'')+num1(move)+'</span></span></div><div class="bd">'+sparkHTML(pts, uiColor(t))+'<div class="mini">Each point re-runs the model using only the games played through that week, so it shows how the season has changed the number.</div></div></div>'; }
/* ---------- team compare ---------- */
function renderCompare(an, bn){ setNav('compare'); const list=Object.values(T).sort((x,y)=>x.disp.localeCompare(y.disp));
  const a=T[norm(an||'')]||T[norm(SETTINGS.fav||'')]||FBS[0], b=T[norm(bn||'')]||FBS[1];
  let html='<div class="page-head"><div><div class="eyebrow">Compare</div><h1>Head to head, any two teams</h1><div class="sub">A projected line for a game these two may never play, plus the numbers side by side. Home field counts for the team you put second; the neutral number ignores it.</div></div></div>';
  const sel=(id,cur)=>'<select id="'+id+'" style="min-width:220px;padding:6px 8px;border:1px solid var(--line);border-radius:var(--radius);background:var(--surface);color:var(--ink)">'+list.map(t=>'<option value="'+esc(t.name)+'"'+(t.name===cur.name?' selected':'')+'>'+esc(t.disp)+(t.level==='FCS'?' (FCS)':'')+'</option>').join('')+'</select>';
  html+='<div class="toolbar">'+sel('cmp-a',a)+'<span class="dim">at</span>'+sel('cmp-b',b)+'<button class="btn primary" id="cmp-go">Compare</button></div>';
  const diff=b.rating-a.rating+HFA, nd=b.rating-a.rating; const ph=cdf(diff/SD), pn=cdf(nd/SD);
  const fav=diff>0?b:a, favN=nd>0?b:a;
  const sa=stats(a.name), sb=stats(b.name);
  html+='<div class="grid g4" style="margin-bottom:14px">'+tile('At '+tshort(b.name), tshort(fav.name)+' -'+num1(Math.abs(diff)), pct(Math.max(ph,1-ph))+' to win')+tile('Neutral field', tshort(favN.name)+' -'+num1(Math.abs(nd)), pct(Math.max(pn,1-pn))+' to win')+tile('Power ratings', num1(a.rating)+' / '+num1(b.rating), tshort(a.name)+' / '+tshort(b.name))+tile('Records', sa.w+'-'+sa.l+' / '+sb.w+'-'+sb.l, 'this season')+'</div>';
  html+='<div class="grid gside"><div><div class="card"><div class="hd"><h3>Side by side</h3><div class="legend"><span><i style="background:var(--s2)"></i>'+esc(a.disp)+'</span><span><i style="background:var(--s1)"></i>'+esc(b.disp)+'</span></div></div><div class="bd">'+compareHTML(a,b,sa,sb,true)+'</div></div>'; { const ed=matchupEdgesHTML({away:a.name,home:b.name}); if(ed) html+='<div style="margin-top:14px">'+ed+'</div>'; }
  const gs=series(a.name,b.name);
  if(gs.length){ const rec=seriesRecord(gs,b.name); html+='<div class="card" style="margin-top:14px"><div class="hd"><h3>They have met</h3><span class="mini">'+gs.length+' time'+(gs.length>1?'s':'')+' since 2021</span></div><div class="bd"><div class="lo-r" style="margin-bottom:6px">'+(rec.w===rec.l?'Even at '+rec.w+'-'+rec.l:(rec.w>rec.l?esc(b.disp)+' leads '+rec.w+'-'+rec.l:esc(a.disp)+' leads '+rec.l+'-'+rec.w))+'</div>'+gs.slice(0,5).map(x=>{ const w=x.hs>x.as?team(x.home):team(x.away); return '<div class="mini"><span class="k" style="display:inline-block;width:38px">'+x.season+'</span><b>'+esc(tshort(w.name))+'</b> '+Math.max(x.hs,x.as)+'-'+Math.min(x.hs,x.as)+'</div>'; }).join('')+'</div></div>'; }
  const common=(()=>{ const oa={}, ob={}; (teamGames[a.name]||[]).forEach(g=>{ if(!g.played) return; const o=g.home===a.name?g.away:g.home; oa[o]=g; }); (teamGames[b.name]||[]).forEach(g=>{ if(!g.played) return; const o=g.home===b.name?g.away:g.home; ob[o]=g; }); return Object.keys(oa).filter(o=>ob[o]).map(o=>({o,ga:oa[o],gb:ob[o]})); })();
  if(common.length){ html+='<div class="card" style="margin-top:14px"><div class="hd"><h3>Common opponents</h3></div><div class="bd">'+(()=>{ const mg=(g,who)=>g.home===who?g.hs-g.as:g.as-g.hs; const ma=common.reduce((s,c)=>s+mg(c.ga,a.name),0)/common.length, mb=common.reduce((s,c)=>s+mg(c.gb,b.name),0)/common.length; return '<div class="lo-r" style="margin-bottom:6px">Against the '+(common.length>1?common.length+' teams both have played':'one team both have played')+': <b>'+esc(tshort(a.name))+'</b> '+sgn(ma)+' a game, <b>'+esc(tshort(b.name))+'</b> '+sgn(mb)+'.</div>'; })()+common.map(c=>{ const line=(g,who)=>{ const home=g.home===who; const pf=home?g.hs:g.as, pa=home?g.as:g.hs; return (pf>pa?'<span class="pos">W</span>':'<span class="neg">L</span>')+' '+pf+'-'+pa; }; return '<div class="mini">'+chip(c.o,{short:true,norank:true})+' <span class="dim">·</span> '+esc(tshort(a.name))+' '+line(c.ga,a.name)+' <span class="dim">·</span> '+esc(tshort(b.name))+' '+line(c.gb,b.name)+'</div>'; }).join('')+'</div></div>'; }
  html+='</div><div class="gaside">'+sosCmpHTML(a,b)+missedCmpHTML(a,b,6)+ratingChartHTML(a.name)+ratingChartHTML(b.name)+'</div></div>';
  view.innerHTML=html;
  const go=()=>{ location.hash='#/compare/'+enc($('#cmp-a').value)+'/'+enc($('#cmp-b').value); };
  $('#cmp-go').onclick=go; $('#cmp-a').onchange=go; $('#cmp-b').onchange=go; }
/* ---------- weekly digest ---------- */
function digestWeek(){ const done=[...new Set(G.filter(g=>g.played&&g.fbs).map(g=>g.week))].sort((a,b)=>b-a); return done[0]||1; }
function renderDigest(wk){ setNav('digest'); const weeks=[...new Set(G.filter(g=>g.played&&g.fbs).map(g=>g.week))].sort((a,b)=>a-b); const w=weeks.includes(+wk)?+wk:digestWeek();
  const gs=G.filter(g=>g.week===w&&g.played&&!g.fcsOnly); const withLine=gs.filter(g=>g.spread!=null);
  const dogWins=withLine.filter(g=>{ const homeFav=g.spread<0; const homeWon=g.hs>g.as; return Math.abs(g.spread)>=3 && homeFav!==homeWon; }).sort((a,b)=>Math.abs(b.spread)-Math.abs(a.spread));
  const cover=g=>{ const m=(g.hs-g.as)+g.spread; return {m, side:m>0?g.home:g.away}; };
  const blowouts=withLine.slice().sort((a,b)=>Math.abs(cover(b).m)-Math.abs(cover(a).m));
  const totals=gs.filter(g=>g.total!=null); const overs=totals.filter(g=>g.as+g.hs>g.total).length, unders=totals.filter(g=>g.as+g.hs<g.total).length;
  const favCover=withLine.filter(g=>{ const c=cover(g); return c.m!==0 && ((g.spread<0)===(c.side===g.home)); }).length;
  /* grade with the ratings as they stood BEFORE this week, so the result is not judged with the benefit of the games it is judging */
  const pre = w>1 ? fitRatings(w-1) : null;
  const preEdge = g => { const rh = pre ? pre[g.home] : team(g.home).prior, ra = pre ? pre[g.away] : team(g.away).prior; if(rh==null||ra==null) return null; const diff = rh - ra + (g.neutral?0:HFA); return diff + g.spread; };
  const model=withLine.map(g=>({g,e:preEdge(g)})).filter(x=>x.e!=null&&Math.abs(x.e)>=1.5).map(({g,e})=>{ const pick=e>0?g.home:g.away; const c=cover(g); return {g,pick,hit:c.m===0?null:c.side===pick,edge:Math.abs(e)}; });
  const mw=model.filter(x=>x.hit===true).length, ml=model.filter(x=>x.hit===false).length;
  const best=model.filter(x=>x.hit).sort((a,b)=>b.edge-a.edge)[0], worst=model.filter(x=>x.hit===false).sort((a,b)=>b.edge-a.edge)[0];
  const hi=gs.slice().sort((a,b)=>(b.as+b.hs)-(a.as+a.hs))[0]; const close=gs.filter(g=>Math.abs(g.hs-g.as)<=3).sort((a,b)=>Math.abs(a.hs-a.as)-Math.abs(b.hs-b.as))[0];
  const teamPara=(name)=>{ const t=T[norm(name)]; if(!t) return ''; const g=(teamGames[t.name]||[]).find(x=>x.week===w&&x.played); const s=stats(t.name); if(!g) return '<p><b>'+esc(t.disp)+'</b> did not play in Week '+w+'. It sits '+s.w+'-'+s.l+(t.fcs?' and '+ordinal(t.frank)+' in the FCS ratings':'')+'.</p>';
    const home=g.home===t.name; const pf=home?g.hs:g.as, pa=home?g.as:g.hs; const opp=team(home?g.away:g.home); const c=g.spread!=null?covered(g,home?'home':'away'):null;
    return '<p><b>'+esc(t.disp)+'</b> '+(pf>pa?'beat':'lost to')+' '+esc(opp.disp)+' '+pf+'-'+pa+(home?' at home':' on the road')+(g.spread!=null?' as a '+esc(spreadStr(g,{short:true}))+' line'+(c==='W'?', and covered':c==='L'?', and did not cover':', a push'):'')+'. That puts '+esc(tshort(t.name))+' at '+s.w+'-'+s.l+'. '+(s.upcoming[0]?'Next up: '+(s.upcoming[0].g.home===t.name?'vs ':'at ')+esc(tshort(s.upcoming[0].g.home===t.name?s.upcoming[0].g.away:s.upcoming[0].g.home))+'.':'')+'</p>'; };
  let html='<div class="page-head"><div><div class="eyebrow">Digest</div><h1>Week '+w+' in review</h1><div class="sub">Written from the final scores: what went sideways, what was worth watching, and — at the bottom — how the market and this page\'s model came out.</div></div>'+weekPills(w,'#/digest/')+'</div>';
  const card=(title,sub,body)=>'<div class="card"><div class="hd"><h3>'+title+'</h3>'+(sub?'<span class="mini">'+sub+'</span>':'')+'</div><div class="bd">'+body+'</div></div>';
  /* every list on this page uses the same row: tag, team, the number, then the detail underneath */
  const dgr=o=>'<div class="dgr'+(o.href?' click':'')+'"'+(o.href?' data-href="'+o.href+'"':'')+'><span class="who">'+(o.k?'<span class="k">'+esc(o.k)+'</span>':'')+o.who+'</span><span class="val">'+(o.val||'')+'</span><span class="meta">'+(o.meta||'')+'</span></div>';
  const wrap=rows=>rows.length?'<div class="dgl">'+rows.join('')+'</div>':'';
  const winOf=g=>team(g.hs>g.as?g.home:g.away), loseOf=g=>team(g.hs>g.as?g.away:g.home);
  const scoreOf=g=>Math.max(g.as,g.hs)+'-'+Math.min(g.as,g.hs);
  html+='<div class="grid g4" style="margin-bottom:14px">'+tile('Games played', String(gs.length), withLine.length+' had a posted line')+tile('Upsets', String(dogWins.length), 'underdogs of 3 or more that won')+(hi?tile('Highest scoring', (hi.as+hi.hs)+' pts', tshort(hi.away)+' at '+tshort(hi.home)):'')+(close?tile('Closest finish', Math.abs(close.hs-close.as)+' pt'+(Math.abs(close.hs-close.as)===1?'':'s'), tshort(close.away)+' at '+tshort(close.home)):'')+'</div>';
  html+='<div class="grid g2">';
  html+=card('Biggest upsets', dogWins.length+' underdogs of 3 or more won', dogWins.length?wrap(dogWins.slice(0,5).map(g=>dgr({href:'#/game/'+g.id, who:chip(winOf(g).name,{short:true,norank:true}), val:scoreOf(g), meta:'over '+esc(tshort(loseOf(g).name))+' · closing line '+esc(spreadStr(g,{short:true}))}))):'<div class="mini">Chalk held: no underdog of three or more won.</div>');
  { const rows=[]; if(hi) rows.push(dgr({href:'#/game/'+hi.id, k:'Highest scoring', who:chip(winOf(hi).name,{short:true,norank:true}), val:(hi.as+hi.hs)+' pts', meta:esc(tshort(winOf(hi).name))+' '+scoreOf(hi)+' over '+esc(tshort(loseOf(hi).name))}));
    if(close) rows.push(dgr({href:'#/game/'+close.id, k:'Closest finish', who:chip(winOf(close).name,{short:true,norank:true}), val:'by '+Math.abs(close.hs-close.as), meta:esc(tshort(winOf(close).name))+' '+scoreOf(close)+' over '+esc(tshort(loseOf(close).name))}));
    const fw=FCS_WINS.filter(g=>g.week===w); if(fw.length) rows.push(dgr({href:'#/game/'+fw[0].id, k:'FCS over FBS', who:chip(winOf(fw[0]).name,{short:true,norank:true}), val:scoreOf(fw[0]), meta:'over '+esc(tshort(loseOf(fw[0]).name))+(fw.length>1?' · plus '+(fw.length-1)+' more':'')}));
    html+=card('Odds and ends', 'the week in three lines', rows.length?wrap(rows):'<div class="mini">Nothing unusual to report.</div>'); }
  html+='</div>';
  const mine=[SETTINGS.fav, Object.values(T).find(t=>t.featured)&&Object.values(T).find(t=>t.featured).name, 'BYU'].filter((v,i,arr)=>v&&arr.indexOf(v)===i).slice(0,3);
  html+='<div class="sec"><h2>Your teams</h2><span class="muted">favorite, featured and BYU</span></div><div class="card"><div class="bd" style="padding-top:10px">'+mine.map(teamPara).join('')+'</div></div>';
  html+='<div class="sec"><h2>Betting recap</h2><span class="muted">closing lines, covers and how the model graded out</span></div>';
  html+='<div class="grid g3" style="margin-bottom:14px">'+tile('Favorites', favCover+'-'+withLine.filter(g=>{ const c=cover(g); return c.m!==0&&g.spread!==0&&((g.spread<0)!==(c.side===g.home)); }).length, 'against the spread'+(withLine.filter(g=>cover(g).m===0).length?' · '+plur(withLine.filter(g=>cover(g).m===0).length,'push').replace('pushs','pushes'):''))+tile('Over / under', overs+' / '+unders, totals.length+' games with a total')+tile('Model picks', mw+'-'+ml, (mw+ml)?Math.round(100*mw/(mw+ml))+'% on leans of 1.5 or more':'no qualifying leans')+'</div>';
  html+='<div class="grid g2">';
  html+=card('Best covers', 'margin against the number', wrap(blowouts.slice(0,5).map(g=>{ const c=cover(g); return dgr({href:'#/game/'+g.id, who:chip(c.side,{short:true,norank:true}), val:'by '+num1(Math.abs(c.m)), meta:esc(spreadStr(g,{short:true}))+' · final '+g.as+'-'+g.hs}); })));
  { const rows=[]; if(best) rows.push(dgr({href:'#/game/'+best.g.id, k:'Best call', who:chip(best.pick,{short:true,norank:true}), val:'edge '+num1(best.edge), meta:esc(spreadStr(best.g,{short:true}))+' · final '+best.g.as+'-'+best.g.hs}));
    if(worst) rows.push(dgr({href:'#/game/'+worst.g.id, k:'Worst call', who:chip(worst.pick,{short:true,norank:true}), val:'edge '+num1(worst.edge), meta:esc(spreadStr(worst.g,{short:true}))+' · final '+worst.g.as+'-'+worst.g.hs}));
    html+=card('Model report', (mw+ml)+' leans graded', rows.length?wrap(rows):'<div class="mini">No games had a lean of 1.5 points or more.</div>'); }
  html+='</div>';
  html+='<div class="mini" style="margin-top:10px">Covers use the closing line stored with each game. Model leans count games where this page differed from the market by at least 1.5 points, graded on the ratings as they stood before the week.</div>';
  view.innerHTML=html; }
/* ---------- command palette ---------- */
let PAL_IDX=null, PAL_SEL=0;
function palIndex(){ if(PAL_IDX) return PAL_IDX; const out=[];
  [['Gameday','#/week','Scoreboard, scores'],['Schedule','#/schedule'],['TV guide','#/tv'],['Previews','#/previews'],['Rankings','#/rankings'],['Conference standings','#/standings'],['Strength of record','#/rankings/sor','who has the toughest record'],['Transfers','#/transfers'],['College Football Playoff','#/playoff/fbs'],['BYU: what has to happen','#/scenarios/BYU','Big 12 and Playoff scenarios'],['BYU game day','#/gameday','live score, drives, matchups, injuries'],['FCS playoff','#/playoff/fcs'],['NFL draft board','#/draft/board'],['Draft by game','#/draft'],['Bowl season','#/bowls','bowl schedule, the race to six wins'],['My rankings','#/my'],['Bet tracker','#/my/bets'],['Odds board','#/lines'],['Weekly digest','#/digest'],['Compare teams','#/compare'],['Player stats','#/players'],['Compare players','#/players/compare'],['Big board','#/board'],['Settings','#/settings']].forEach(p=>out.push({kind:'Page',label:p[0],href:p[1],sub:p[2]||'',score:0}));
  Object.values(T).forEach(t=>out.push({kind:t.level==='FCS'?'FCS team':'Team',label:t.disp,sub:t.conf+(t.mascot?' · '+t.mascot:''),href:'#/team/'+enc(t.name),name:t.name}));
  G.filter(g=>!g.fcsOnly||team(g.away).featured||team(g.home).featured).forEach(g=>{ const a=team(g.away), h=team(g.home); out.push({kind:'Game',label:tshort(a.name)+' at '+tshort(h.name),sub:'Week '+g.week+' · '+fmtDate(g.date,false)+(g.played?' · final '+g.as+'-'+g.hs:''),href:'#/game/'+g.id}); });
  const seen=new Set(); Object.keys(BOX_BY_TEAM).forEach(tn=>{ (BOX_BY_TEAM[tn]||[]).forEach(b=>{ const side=boxSide(b,tn); if(!side) return; Object.keys(b.players[side]||{}).forEach(cat=>{ (b.players[side][cat]||[]).forEach(p=>{ const k=tn+'|'+dkey(p.n); if(seen.has(k)) return; seen.add(k); out.push({kind:'Player',label:p.n,sub:tshort(tn),href:'#/player/'+enc(tn)+'/'+enc(p.n)}); }); }); }); });
  Object.keys(DEPTH).forEach(tn=>{ const d=DEPTH[tn]; if(!d||!d.depth) return; d.depth.forEach(p=>(p.players||[]).forEach(pl=>{ if(!pl.n) return; const k=tn+'|'+dkey(pl.n); if(seen.has(k)) return; seen.add(k); out.push({kind:'Player',label:pl.n,sub:tshort(tn)+' · '+String(p.pos).replace(/\d+$/,''),href:'#/player/'+enc(tn)+'/'+enc(pl.n)}); })); });
  return PAL_IDX=out; }
function palSearch(q){ q=q.trim().toLowerCase(); if(!q) return palIndex().filter(x=>x.kind==='Page').slice(0,10); const rank=x=>{ const l=x.label.toLowerCase(); if(l===q) return 0; if(l.startsWith(q)) return 1; if(l.includes(q)) return 2; const s=(x.sub||'').toLowerCase(); if(s.includes(q)) return 4; return 9; };
  const kindBias={Page:0,Team:0.2,'FCS team':0.3,Game:0.5,Player:0.8};
  return palIndex().map(x=>({x,r:rank(x)+ (kindBias[x.kind]||0)})).filter(o=>o.r<5).sort((a,b)=>a.r-b.r||a.x.label.length-b.x.label.length).slice(0,20).map(o=>o.x); }
function palOpen(){ let el=document.getElementById('palette'); if(!el){ el=document.createElement('div'); el.id='palette'; el.innerHTML='<div class="pal-box"><input id="pal-q" type="search" placeholder="Jump to a team, game, player or page…" autocomplete="off"><div id="pal-res" class="pal-res"></div><div class="pal-foot"><span class="dim">↑↓ to move · Enter to open · Esc to close</span></div></div>'; document.body.appendChild(el); el.addEventListener('click', e=>{ if(e.target===el) palClose(); }); }
  el.classList.add('on'); PAL_SEL=0; const q=document.getElementById('pal-q'); q.value=''; palDraw(); setTimeout(()=>q.focus(),10);
  q.oninput=()=>{ PAL_SEL=0; palDraw(); };
  q.onkeydown=e=>{ const rows=[...document.querySelectorAll('#pal-res .pal-row')]; if(e.key==='ArrowDown'){ e.preventDefault(); PAL_SEL=Math.min(rows.length-1,PAL_SEL+1); palMark(); } else if(e.key==='ArrowUp'){ e.preventDefault(); PAL_SEL=Math.max(0,PAL_SEL-1); palMark(); } else if(e.key==='Enter'){ const r=rows[PAL_SEL]; if(r){ location.hash=r.dataset.href; palClose(); } } else if(e.key==='Escape'){ palClose(); } }; }
function palDraw(){ const q=(document.getElementById('pal-q')||{}).value||''; const res=palSearch(q); const box=document.getElementById('pal-res'); box.innerHTML=res.length?res.map((x,i)=>'<button class="pal-row'+(i===PAL_SEL?' on':'')+'" data-href="'+esc(x.href)+'"><span class="pal-kind">'+esc(x.kind)+'</span><span class="pal-label">'+esc(x.label)+'</span>'+(x.sub?'<span class="pal-sub">'+esc(x.sub)+'</span>':'')+'</button>').join(''):'<div class="mini" style="padding:12px">Nothing matches.</div>';
  box.querySelectorAll('.pal-row').forEach(b=>b.onclick=()=>{ location.hash=b.dataset.href; palClose(); }); }
function palMark(){ const rows=[...document.querySelectorAll('#pal-res .pal-row')]; rows.forEach((r,i)=>r.classList.toggle('on', i===PAL_SEL)); if(rows[PAL_SEL]) rows[PAL_SEL].scrollIntoView({block:'nearest'}); }
function palClose(){ const el=document.getElementById('palette'); if(el) el.classList.remove('on'); }
document.addEventListener('keydown', e=>{ const tag=(e.target.tagName||'').toLowerCase(); const typing = tag==='input'||tag==='textarea'||tag==='select'||e.target.isContentEditable;
  if(((e.key==='/'&&!typing)||((e.key==='k'||e.key==='K')&&(e.metaKey||e.ctrlKey)))){ e.preventDefault(); palOpen(); }
  else if(e.key==='Escape') palClose(); });
/* ---------- FBS playoff: College Football Playoff projection ---------- */
/* 2026-27 rules: the SEC, Big Ten, Big 12 and ACC champions get automatic bids, so does the highest-ranked team
   from the other six leagues (champion or not), and Notre Dame is in if it ranks in the top 12. The highest-ranked
   teams left fill the 12 spots. Seeds follow the ranking straight down: 1-4 get byes, 5-8 host 12-9 on campus,
   the quarterfinals and semifinals are bowls and the final is in Las Vegas on Jan 25. */
const CFP_P4=['SEC','Big Ten','Big 12','ACC'];
const CFP_G6=['AAC','CUSA','MAC','MW','Pac-12','Sun Belt'];
let CFP_SIMS=4000; /* patch127: a let, so the rooting guide can run a bigger batch (RG_SIMS127) */
const CFP_SEL='2026-12-06';   // Selection Day; later games (Army-Navy) do not count
let CFP_CACHE=null, CFP_FOCUS=null;
/* the team the simulation follows game by game for "What has to happen" (patch91): the page's team, else the favorite, else BYU */
function cfpFocus(){ if(CFP_FOCUS) return CFP_FOCUS; const f=SETTINGS.fav&&T[SETTINGS.fav]; return f&&f.level==='FBS'?f.name:'BYU'; }
function cfpKey(){ let k=0; G.forEach(g=>{ if(g.played) k+=1+((g.hs*31+g.as*7)%97); }); return k; }
function cfpReady(){ return !!CFP_CACHE && CFP_CACHE.key===cfpKey() && CFP_CACHE.foc===cfpFocus(); }
function cfpRng(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function cfpSim(){
  const key=cfpKey(); if(CFP_CACHE&&CFP_CACHE.key===key&&CFP_CACHE.foc===cfpFocus()) return CFP_CACHE;
  const t0=performance.now();
  const CT=new Float64Array(12001); for(let i=0;i<=12000;i++) CT[i]=cdf((i-6000)/1000);
  const pw=d=>{ let i=Math.round(d/SD*1000)+6000; return CT[i<0?0:i>12000?12000:i]; };
  const teams=FBS.slice(), n=teams.length, idx={}; teams.forEach((t,i)=>idx[t.name]=i);
  const ext=[]; const slot=nm=>{ if(idx[nm]==null){ idx[nm]=n+ext.length; ext.push(team(nm)); } return idx[nm]; };
  const list=G.filter(g=>g.level==='FBS'&&g.status!=='CANCELED'&&g.status!=='POSTPONED'&&g.date<=CFP_SEL);
  const NG=list.length, H=new Int32Array(NG), A=new Int32Array(NG), NEU=new Uint8Array(NG), CONF=new Uint8Array(NG), RES=new Int8Array(NG);
  const pair=new Map();
  /* patch131: each league's title game - a week-14 row whose named team(s) share an FBS league (one side may still be TBD) */
  const CCG={}, ISCCG=new Uint8Array(list.length);
  list.forEach((g,k)=>{ if(g.week!==14) return; const ta=g.tbd==='away'?null:team(g.away), th=g.tbd==='home'?null:team(g.home);
    if((ta&&ta.level!=='FBS')||(th&&th.level!=='FBS')) return; const c=(ta&&th)?(ta.conf===th.conf?ta.conf:''):((ta||th)?(ta||th).conf:'');
    if(!c||(CFP_P4.indexOf(c)<0&&CFP_G6.indexOf(c)<0)||CCG[c]!=null) return; CCG[c]=k; ISCCG[k]=1; });
  const slotG=(g,side)=>{ if(g.tbd!==side) return slot(side==='home'?g.home:g.away); const i=n+ext.length; ext.push({name:'TBD',rating:g.tbdR}); return i; };
  list.forEach((g,k)=>{ H[k]=slotG(g,'home'); A[k]=slotG(g,'away'); NEU[k]=g.neutral?1:0; CONF[k]=g.conf&&!ISCCG[k]?1:0; RES[k]=g.played?(g.hs>g.as?1:-1):0; if(g.conf&&!ISCCG[k]){ pair.set(H[k]*4096+A[k],k); pair.set(A[k]*4096+H[k],k); } });
  const m=n+ext.length, base=new Float64Array(m); teams.forEach((t,i)=>base[i]=t.rating); ext.forEach((t,j)=>base[n+j]=t.rating);
  /* how many games a playoff-level team (the 12th best rating) would expect to lose against each schedule */
  const B=teams[Math.min(11,n-1)].rating, EL=new Float64Array(n);
  for(let k=0;k<NG;k++){ if(ISCCG[k]) continue; const h=H[k], a=A[k], hfa=NEU[k]?0:HFA; if(h<n) EL[h]+=1-pw(B-base[a]+hfa); if(a<n) EL[a]+=1-pw(B-base[h]-hfa); }
  /* 2026-11-22 (Jamo: BYU at 50% looked far too low for the committee's No. 10): once the committee ranks teams, each team's
     resume score starts from its spot in the committee's latest rankings, and only the games played after that release
     (and the simulated ones) move it. The ranked teams keep the spread of their own resume scores, handed out in the
     committee's order; unranked teams sit below No. 25. Before the committee ranks anyone this is the old formula. */
  const ANC=new Float64Array(n), ELP=new Float64Array(n), LP=new Float64Array(n); const cfpW=/Week\s*(\d+)/i.exec(POLLS.CFP.week||''), cfpN=Object.keys(POLLS.CFP.ranks).length;
  const CUT=(cfpN>=12&&cfpW&&WEEKRANGE[+cfpW[1]])?WEEKRANGE[+cfpW[1]].min:null;
  if(CUT){ for(let k=0;k<NG;k++){ if(!RES[k]||!(list[k].date<CUT)) continue; const h=H[k], a=A[k], hfa=NEU[k]?0:HFA; if(h<n){ ELP[h]+=1-pw(B-base[a]+hfa); if(RES[k]<0) LP[h]++; } if(a<n){ ELP[a]+=1-pw(B-base[h]-hfa); if(RES[k]>0) LP[a]++; } }
    const cur=i=>ELP[i]-LP[i]+(base[i]-B)/9; const rk=[]; for(let i=0;i<n;i++){ ANC[i]=cur(i); if(POLLS.CFP.ranks[teams[i].name]) rk.push(i); }
    const vals=rk.map(cur).sort((p,q)=>q-p); rk.sort((p,q)=>POLLS.CFP.ranks[teams[p].name]-POLLS.CFP.ranks[teams[q].name]).forEach((i,j)=>{ ANC[i]=vals[j]; });
    const floor=vals.length?vals[vals.length-1]-0.15:0; for(let i=0;i<n;i++) if(!POLLS.CFP.ranks[teams[i].name]) ANC[i]=Math.min(ANC[i], floor); }
  else for(let i=0;i<n;i++) ANC[i]=(base[i]-B)/9;
  const CONFS=CFP_P4.concat(CFP_G6), mem={}; CONFS.forEach(c=>mem[c]=[]); teams.forEach((t,i)=>{ if(mem[t.conf]) mem[t.conf].push(i); });
  const sbE=mem['Sun Belt'].filter(i=>teams[i].div==='East'), sbW=mem['Sun Belt'].filter(i=>teams[i].div==='West');
  const isG6=new Uint8Array(n); teams.forEach((t,i)=>{ if(CFP_G6.indexOf(t.conf)>=0) isG6[i]=1; });
  const ND=idx['Notre Dame']!=null&&idx['Notre Dame']<n?idx['Notre Dame']:-1;
  /* the focus team: its odds split by the winner of every unplayed game, and by how many of its own games it loses */
  const FOCN=cfpFocus(), FO=idx[FOCN]!=null&&idx[FOCN]<n?idx[FOCN]:-1;
  const UK=[]; for(let k=0;k<NG;k++) if(!RES[k]) UK.push(k);
  const fW=new Float64Array(NG), fMk=new Float64Array(NG), fTg=new Float64Array(NG), fCh=new Float64Array(NG), fBy=new Float64Array(NG);
  const FK=UK.filter(k=>H[k]===FO||A[k]===FO), FB=5, fbC=new Float64Array(FB), fbMk=new Float64Array(FB), fbTg=new Float64Array(FB), fbCh=new Float64Array(FB), fbBy=new Float64Array(FB);
  const unplayed=list.filter(g=>!g.played).length, SIG=2+6*(NG?unplayed/NG:0);
  const W=new Int16Array(n), L=new Int16Array(n), CW=new Int16Array(n), CL=new Int16Array(n), win=new Int8Array(NG), r=new Float64Array(m), sc=new Float64Array(n), elx=new Float64Array(n), inF=new Uint8Array(n), isCh=new Uint8Array(n), K=18, top=new Int32Array(K), chIdx=new Int32Array(CFP_P4.length+CFP_G6.length);
  const Z=()=>new Float64Array(n);
  const make=Z(), bye=Z(), host=Z(), champ=Z(), tg=Z(), g6=Z(), qf=Z(), sf=Z(), fin=Z(), title=Z(), seedSum=Z(), scoreSum=Z(), wSum=Z(), lSum=Z(), makeCh=Z();
  const LB=6, byL=new Float64Array(n*LB), inL=new Float64Array(n*LB);
  const rnd=cfpRng(20260910^key);
  /* a fixed table of normal draws, indexed at random, is far cheaper than fresh Box-Muller draws */
  const NT=new Float64Array(8192); for(let i=0;i<8192;i+=2){ let u=0; while(u===0) u=rnd(); const v=rnd(), R=Math.sqrt(-2*Math.log(u)); NT[i]=R*Math.cos(2*Math.PI*v); NT[i+1]=R*Math.sin(2*Math.PI*v); }
  const g6idx=[]; for(let i=0;i<n;i++) if(isG6[i]) g6idx.push(i);
  const pctC=i=>{ const d=CW[i]+CL[i]; return d?CW[i]/d:0; };
  const better=(x,y)=>{ const d=pctC(y)-pctC(x); if(Math.abs(d)>1e-9) return d; const k=pair.get(x*4096+y); if(k!=null){ return (win[k]>0?H[k]:A[k])===x?-1:1; } const o=(W[y]-L[y])-(W[x]-L[x]); if(o) return o; return r[y]-r[x]; };
  const top2=ms=>{ let a=-1,b=-1; for(const i of ms){ if(a<0||better(i,a)<0){ b=a; a=i; } else if(b<0||better(i,b)<0) b=i; } return [a,b]; };
  const game=(x,y,adv)=>rnd()<pw(r[x]-r[y]+(adv?HFA:0))?x:y;
  const fld=[]; const add=i=>{ if(i>=0&&!inF[i]){ inF[i]=1; fld.push(i); } };
  for(let s=0;s<CFP_SIMS;s++){
    for(let i=0;i<m;i++) r[i]=base[i]+SIG*NT[(rnd()*8192)|0];
    W.fill(0); L.fill(0); CW.fill(0); CL.fill(0); elx.fill(0); isCh.fill(0); chIdx.fill(-1);
    for(let k=0;k<NG;k++){ if(ISCCG[k]){ win[k]=0; continue; } const h=H[k], a=A[k]; const hw = RES[k] ? RES[k]>0 : rnd()<pw(r[h]-r[a]+(NEU[k]?0:HFA)); win[k]=hw?1:-1; const wi=hw?h:a, lo=hw?a:h; if(wi<n){ W[wi]++; if(CONF[k]) CW[wi]++; } if(lo<n){ L[lo]++; if(CONF[k]) CL[lo]++; } }
    const tg0=FO>=0?tg[FO]:0;
    for(let ci=0;ci<CONFS.length;ci++){ const c=CONFS[ci]; let p1,p2; if(c==='Sun Belt'&&sbE.length&&sbW.length){ p1=top2(sbE)[0]; p2=top2(sbW)[0]; if(better(p2,p1)<0){ const t=p1; p1=p2; p2=t; } } else { [p1,p2]=top2(mem[c]); } const kc=CCG[c]; let real=0;
      if(kc!=null){ const g=list[kc], hk=H[kc], ak=A[kc];
        if(!g.tbd){ if(hk<n&&ak<n){ p1=hk; p2=ak; if(RES[kc]) real=RES[kc]; } }
        else { const kn=g.tbd==='away'?hk:ak; if(kn<n){ const o=top2(mem[c].filter(i=>i!==kn))[0]; if(o>=0){ if(g.tbd==='away'){ p1=kn; p2=o; } else { p1=o; p2=kn; } } } } }
      if(p1<0||p2<0) continue;
      const neu=kc!=null?!!NEU[kc]:CFP_P4.indexOf(c)>=0; const w1=real?real>0:rnd()<pw(r[p1]-r[p2]+(neu?0:HFA)); if(kc!=null) win[kc]=w1?1:-1; const wi=w1?p1:p2, lo=w1?p2:p1; W[wi]++; L[lo]++; tg[p1]++; tg[p2]++; champ[wi]++; chIdx[ci]=wi; isCh[wi]=1;
      elx[p1]+=1-pw(B-base[p2]+(neu?0:HFA)); elx[p2]+=1-pw(B-base[p1]-(neu?0:HFA)); }
    /* committee stand-in: record against the schedule, plus how good the team is */
    for(let i=0;i<n;i++) sc[i]=ANC[i]+(EL[i]-ELP[i])+elx[i]-(L[i]-LP[i])+(r[i]-base[i])/9;
    /* only the top 18 need an order: that always covers the 12 spots once the automatic bids are placed */
    let cnt=0; for(let i=0;i<n;i++){ const v=sc[i]; if(cnt<K||v>sc[top[K-1]]){ let j=cnt<K?cnt++:K-1; while(j>0&&sc[top[j-1]]<v){ top[j]=top[j-1]; j--; } top[j]=i; } }
    inF.fill(0); fld.length=0;
    for(let ci=0;ci<CFP_P4.length;ci++) add(chIdx[ci]);
    let gb=-1; for(const i of g6idx) if(gb<0||sc[i]>sc[gb]) gb=i; if(gb>=0){ g6[gb]++; add(gb); }
    if(ND>=0) for(let p=0;p<12;p++) if(top[p]===ND){ add(ND); break; }
    for(let p=0;p<K&&fld.length<12;p++) add(top[p]);
    fld.sort((x,y)=>sc[y]-sc[x]);
    fld.forEach((i,j)=>{ make[i]++; seedSum[i]+=j+1; if(j<4) bye[i]++; else if(j<8) host[i]++; if(isCh[i]) makeCh[i]++; });
    if(FO>=0){ const mk=inF[FO], tq=tg[FO]>tg0?1:0, ch=isCh[FO], by=mk&&fld.indexOf(FO)<4?1:0;
      for(const k of UK) if(win[k]>0){ fW[k]++; fMk[k]+=mk; fTg[k]+=tq; fCh[k]+=ch; fBy[k]+=by; }
      let lc=0; for(const k of FK) if((win[k]>0?H[k]:A[k])!==FO) lc++; if(lc>FB-1) lc=FB-1; fbC[lc]++; fbMk[lc]+=mk; fbTg[lc]+=tq; fbCh[lc]+=ch; fbBy[lc]+=by; }
    for(let i=0;i<n;i++){ scoreSum[i]+=sc[i]; wSum[i]+=W[i]; lSum[i]+=L[i]; const b=i*LB+Math.min(L[i],LB-1); byL[b]++; if(inF[i]) inL[b]++; }
    if(fld.length===12){ const f=fld;
      const r1=[game(f[7],f[8],1), game(f[4],f[11],1), game(f[6],f[9],1), game(f[5],f[10],1)];
      const q=[game(f[0],r1[0]), game(f[3],r1[1]), game(f[1],r1[2]), game(f[2],r1[3])];
      f.slice(0,4).forEach(i=>qf[i]++); r1.forEach(i=>qf[i]++); q.forEach(i=>sf[i]++);
      const s1=game(q[0],q[1]), s2=game(q[2],q[3]); fin[s1]++; fin[s2]++; title[game(s1,s2)]++; }
  }
  const S=CFP_SIMS, rows=teams.map((t,i)=>({t,i,make:make[i]/S,bye:bye[i]/S,host:host[i]/S,champ:champ[i]/S,tg:tg[i]/S,g6:g6[i]/S,qf:qf[i]/S,sf:sf[i]/S,fin:fin[i]/S,title:title[i]/S,seed:make[i]?seedSum[i]/make[i]:null,score:scoreSum[i]/S,w:wSum[i]/S,l:lSum[i]/S,via:make[i]?makeCh[i]/make[i]:0,byL:Array.from(byL.slice(i*LB,i*LB+LB)),inL:Array.from(inL.slice(i*LB,i*LB+LB))}));
  const by={}; rows.forEach(x=>by[x.t.name]=x);
  /* the single most likely field: projected champions, the likeliest Group of 6 team, then the best odds left */
  const field=[], used=new Set(); const put=(x,how,bid)=>{ if(!x||used.has(x.i)) return; used.add(x.i); field.push(Object.assign({},x,{how,bid})); };
  CFP_P4.forEach(c=>{ const b=rows.filter(x=>x.t.conf===c).sort((a,b)=>b.champ-a.champ)[0]; put(b,'auto',c+' champion'); });
  const gb=rows.slice().sort((a,b)=>b.g6-a.g6)[0]; if(gb) put(gb,'auto',gb.champ>=Math.max(0.2,gb.g6*0.5)?gb.t.conf+' champion':'top Group of 6');
  rows.slice().sort((a,b)=>b.make-a.make).forEach(x=>{ if(field.length<12) put(x,'at-large','at-large'); });
  field.sort((a,b)=>b.score-a.score); field.forEach((x,j)=>x.seed=j+1);
  const out=rows.filter(x=>!used.has(x.i)).sort((a,b)=>b.make-a.make);
  const cnd=(c,x)=>c?x/c:null;
  const focus=FO<0?null:{ name:FOCN, left:FK.length,
    games:UK.map(k=>{ const hw=fW[k], aw=S-hw; return {g:list[k], ph:hw/S, mine:H[k]===FO||A[k]===FO,
      h:{mk:cnd(hw,fMk[k]), tg:cnd(hw,fTg[k]), ch:cnd(hw,fCh[k]), by:cnd(hw,fBy[k])},
      a:{mk:cnd(aw,make[FO]-fMk[k]), tg:cnd(aw,tg[FO]-fTg[k]), ch:cnd(aw,champ[FO]-fCh[k]), by:cnd(aw,bye[FO]-fBy[k])}}; }),
    buckets:Array.from(fbC).map((c,l)=>({l, p:c/S, mk:cnd(c,fbMk[l]), tg:cnd(c,fbTg[l]), ch:cnd(c,fbCh[l]), by:cnd(c,fbBy[l])})) };
  CFP_CACHE={key,foc:FOCN,focus,rows,by,field,out,sims:S,sig:SIG,ms:Math.round(performance.now()-t0),unplayed};
  return CFP_CACHE; }
function cfpPct(x){ if(!x) return '<span class="dim">—</span>'; if(x<0.005) return '&lt;1%'; if(x>0.995&&x<1) return '&gt;99%'; return Math.round(x*100)+'%'; }
function playoffSeg(kind){ return '<div class="toolbar"><div class="seg"><a href="#/playoff/fbs" class="'+(kind==='fbs'?'on':'')+'">FBS · College Football Playoff</a><a href="#/playoff/fcs" class="'+(kind==='fcs'?'on':'')+'">FCS · 24-team bracket</a></div></div>'; }
function renderPlayoff(kind){ if(kind!=='fbs'&&kind!=='fcs'){ const f=SETTINGS.fav&&T[SETTINGS.fav]; kind=f&&f.level==='FCS'?'fcs':'fbs'; } if(kind==='fcs') renderPlayoffFCS(); else renderCFP(); }
function cfpTeamRow(x, p, won){ const t=x.t, lg=logoOf(t), fav=SETTINGS.fav===t.name; return '<a class="cfp-t'+(won?' w':'')+(fav?' fav':'')+'" href="#/team/'+enc(t.name)+'"><span class="sd">'+x.seed+'</span>'+(lg?'<img src="'+lg.icon+'" alt="" loading="lazy">':'<span class="sw" style="background:'+uiColor(t)+'"></span>')+'<span class="nm">'+esc(tshort(t.name))+' <span class="dim">'+recStr(t.name)+'</span></span><span class="pw">'+Math.round(p*100)+'%</span></a>'; }
function cfpMatch(x, y, adv, foot, cls){ const p=cdf((x.t.rating-y.t.rating+(adv?HFA:0))/SD); const xw=p>=0.5; return {html:'<div class="cfp-m'+(cls?' '+cls:'')+'">'+cfpTeamRow(x,p,xw)+cfpTeamRow(y,1-p,!xw)+(foot?'<div class="cfp-mf">'+foot+'</div>':'')+'</div>', w:xw?x:y}; }
/* the Playoff bracket as an actual bracket (2026-11-10, Jamo: "Make it look like an actual fun bracket"): one tree read
   left to right - first round, quarterfinals (seeds 1-4 wait there), semifinals, the title game and the champion - with
   lines joining each game to the next (drawn by cfpLines once the page is on screen), each line in the colors of the team
   it carries and your team's path in gold. In each game the team the hub favors moves on, with its chance to win that one
   game. On a phone the bracket scrolls sideways. */
let CFPX_N=0;
/* patch133: a final College Football Playoff game between these two teams, from the bowl feed - {xs, ys} or null */
function cfpxReal(x, y){ const a=x.t.name, b=y.t.name; for(const g of BOWLS){ if(g.st!=='FINAL'||g.as==null||g.hs==null||!/College Football Playoff/i.test(g.name)) continue;
    const ga=norm(g.away), gh=norm(g.home); if(ga===a&&gh===b) return {xs:g.as, ys:g.hs}; if(ga===b&&gh===a) return {xs:g.hs, ys:g.as}; } return null; }
function cfpxGame(x, y, adv, foot, id, to, col, row, span, cls){ const real=cfpxReal(x,y); let p=cdf((x.t.rating-y.t.rating+(adv?HFA:0))/SD); if(real) p=real.xs>real.ys?1:0; const xw=p>=0.5, w=xw?x:y; const fav=SETTINGS.fav||'BYU';
  const tr=(z,pz,won,sc)=>{ const t=z.t, lg=logoOf(t); return '<a class="cfpx-t '+(won?'w':'l')+(t.name===fav?' fav':'')+'" style="--tc:'+uiColor(t)+'" href="#/team/'+enc(t.name)+'"><span class="sd">'+z.seed+'</span>'+(lg?'<img src="'+lg.icon+'" alt="" loading="lazy">':'<span class="sw" style="background:'+uiColor(t)+'"></span>')+'<span class="nm">'+esc(tshort(t.name))+'<small>'+recStr(t.name)+'</small></span><span class="pw"'+(sc!=null?' style="color:var(--ink);font-weight:800"':'')+'>'+(sc!=null?sc:Math.round(pz*100)+'%')+'</span></a>'; };
  if(real){ foot=(foot?foot+' · ':'')+'Final'; }
  return {w, p:xw?p:1-p, html:'<div class="cfpx-g'+(cls?' '+cls:'')+'" id="'+id+'"'+(to?' data-to="'+to+'"':'')+' data-c="'+uiColor(w.t)+'"'+(w.t.name===fav?' data-fav="1"':'')+' style="grid-column:'+col+';grid-row:'+row+' / span '+span+'">'+tr(x,p,xw,real?real.xs:null)+tr(y,1-p,!xw,real?real.ys:null)+(foot?'<div class="cfpx-f">'+foot+'</div>':'')+'</div>'}; }
function cfpBracketHTML(F){ const s=k=>F[k-1]; const home=x=>'at '+esc(x.t.stadium||(tshort(x.t.name)+' home')); const u='cfpx'+(++CFPX_N)+'-';
  const r1=[cfpxGame(s(8),s(9),1,home(s(8)),u+'r0',u+'q0:b',1,2,1), cfpxGame(s(5),s(12),1,home(s(5)),u+'r1',u+'q1:b',1,3,1), cfpxGame(s(7),s(10),1,home(s(7)),u+'r2',u+'q2:b',1,4,1), cfpxGame(s(6),s(11),1,home(s(6)),u+'r3',u+'q3:b',1,5,1)];
  const q=[cfpxGame(s(1),r1[0].w,0,'',u+'q0',u+'s0:a',2,2,1), cfpxGame(s(4),r1[1].w,0,'',u+'q1',u+'s0:b',2,3,1), cfpxGame(s(2),r1[2].w,0,'',u+'q2',u+'s1:a',2,4,1), cfpxGame(s(3),r1[3].w,0,'',u+'q3',u+'s1:b',2,5,1)];
  const sf=[cfpxGame(q[0].w,q[1].w,0,'',u+'s0',u+'f:a',3,2,2), cfpxGame(q[2].w,q[3].w,0,'',u+'s1',u+'f:b',3,4,2)];
  const fin=cfpxGame(sf[0].w,sf[1].w,0,'Allegiant Stadium · Las Vegas',u+'f',u+'c:c',4,2,4,'fin');
  const ch=fin.w, lg=logoOf(ch.t); const path=[...r1,...q,...sf,fin].filter(g=>g.w===ch); const all=path.reduce((a,g)=>a*g.p,1);
  const champ='<div class="cfpx-champ" id="'+u+'c" style="grid-column:5;grid-row:2 / span 4;--tc:'+uiColor(ch.t)+'"><div class="tr" aria-hidden="true">\u{1F3C6}</div>'+(lg?'<img src="'+lg.icon+'" alt="">':'')+'<b>'+esc(tshort(ch.t.name))+'</b><span class="k">Projected champion</span><small>No. '+ch.seed+' seed · favored in all '+path.length+' games · '+Math.round(all*100)+'% to win them all</small></div>';
  const hd=(c,h,sub)=>'<div class="cfpx-h" style="grid-column:'+c+'">'+h+'<span>'+sub+'</span></div>';
  return '<div class="cfpx-hint">Swipe sideways to see the whole bracket ›</div><div class="cfpx-wrap"><div class="cfpx"><svg class="cfpx-lines" aria-hidden="true"></svg>'
    +hd(1,'First round','Dec 18-19 · higher seed hosts')+hd(2,'Quarterfinals','Dec 30 - Jan 1 · Fiesta, Cotton, Rose, Peach')+hd(3,'Semifinals','Jan 14-15 · Orange, Sugar')+hd(4,'Championship','Mon, Jan 25 · Las Vegas')+hd(5,'Champion','if the favorites keep winning')
    +[...r1,...q,...sf,fin].map(g=>g.html).join('')+champ+'</div></div><div class="mini" style="margin-top:8px">Each game shows the hub’s chance for each team. The favorite moves on, and the line it travels is in its colors (your team’s path in gold). Seeds 1-4 wait in the quarterfinals. The committee decides which bowl hosts which quarterfinal and semifinal, so those are left open.</div>'; }
function cfpLines(){ const RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('#view .cfpx').forEach(box=>{ const draw=()=>{ const svg=box.querySelector('.cfpx-lines'); if(!svg||!box.isConnected) return; const B=box.getBoundingClientRect(), W=box.scrollWidth, H=box.scrollHeight; svg.setAttribute('width',W); svg.setAttribute('height',H); svg.setAttribute('viewBox','0 0 '+W+' '+H); let out='';
      box.querySelectorAll('.cfpx-g[data-to]').forEach(g=>{ const [tid,slot]=g.dataset.to.split(':'); const t=document.getElementById(tid); if(!t) return; const a=g.getBoundingClientRect(), b=t.getBoundingClientRect(); const ar=(g.querySelector('.cfpx-t.w')||g).getBoundingClientRect(); const rows=t.querySelectorAll('.cfpx-t'); const tr=slot==='c'?b:(rows[slot==='a'?0:1]||t).getBoundingClientRect();
        const x1=Math.round(a.right-B.left), y1=Math.round(ar.top+ar.height/2-B.top), x2=Math.round(b.left-B.left), y2=Math.round(tr.top+tr.height/2-B.top), xm=Math.round((x1+x2)/2), len=Math.abs(x2-x1)+Math.abs(y2-y1)+4, d=/r\d$/.test(g.id)?0:/q\d$/.test(g.id)?0.2:/s\d$/.test(g.id)?0.4:0.6;
        out+='<path d="M'+x1+' '+y1+' H'+xm+' V'+y2+' H'+x2+'" stroke="'+(g.dataset.fav?'#E3B24A':g.dataset.c)+'"'+(g.dataset.fav?' class="fav"':'')+' style="--len:'+len+';--d:'+d+'s"/>'; });
      svg.innerHTML=out; };
    draw(); if(!box.dataset.drawn&&!RM){ box.dataset.drawn='1'; box.classList.add('draw'); setTimeout(()=>box.classList.remove('draw'),1600); }
    if(window.ResizeObserver&&!box._ro){ let q=0; box._ro=new ResizeObserver(()=>{ if(!q) q=requestAnimationFrame(()=>{ q=0; draw(); }); }); box._ro.observe(box); } }); }
function cfpMeCard(R, t){ if(!t) return ''; const x=R.by[t.name]; if(!x) return ''; const nm=esc(t.disp);
  const path = x.make<0.005 ? nm+' is a long shot in these simulations. It would take a run nobody is projecting yet.' : x.via>=0.6 ? 'Most of '+nm+'’s way in is winning the '+esc(t.conf)+': '+pct(x.via)+' of its playoff trips come as league champion.' : x.via<=0.25 ? nm+' mostly gets in as an at-large team, so the overall record matters more than the league title.' : 'It is a mix: '+pct(x.via)+' of '+nm+'’s playoff trips come as '+esc(t.conf)+' champion, the rest at-large.';
  const tot=x.byL.reduce((a,b)=>a+b,0)||1; const lrows=x.byL.map((c,k)=>({k,c,in:x.inL[k]})).filter(o=>o.c/tot>=0.01);
  const tbl='<div class="tblwrap" style="margin-top:8px"><table class="tbl"><thead><tr><th>Losses by Dec 6</th><th class="r">How often</th><th class="r">Gets in</th></tr></thead><tbody>'+lrows.map(o=>'<tr><td>'+(o.k===5?'5 or more':o.k)+'</td><td class="r">'+cfpPct(o.c/tot)+'</td><td class="r"><b>'+cfpPct(o.in/o.c)+'</b></td></tr>').join('')+'</tbody></table></div>';
  return '<div class="card" style="margin-top:14px"><div class="hd"><h3>'+chip(t.name,{norank:true})+' and the playoff</h3><span class="mini">'+(SETTINGS.fav===t.name?'your team':'pick your own team in Settings')+'</span></div><div class="bd"><div class="grid g4">'+tile('Makes the field',x.make<0.005&&x.make>0?'<1%':pct(x.make),x.seed?'average seed '+num1(x.seed):'')+tile(t.conf+' title',x.champ<0.005&&x.champ>0?'<1%':pct(x.champ),'in the title game '+pct(x.tg))+tile('First-round bye',x.bye<0.005&&x.bye>0?'<1%':pct(x.bye),'hosts a game '+pct(x.host))+tile('Wins it all',x.title<0.005&&x.title>0?'<1%':pct(x.title),'reaches the final '+pct(x.fin))+'</div><div class="lo-r" style="margin-top:10px">'+path+' Projected finish: '+num1(x.w)+'-'+num1(x.l)+(x.tg>=0.05?' counting a title game when it gets there':'')+'.</div>'+tbl+'<div style="margin-top:10px"><a class="btn" href="#/scenarios/'+enc(t.name)+'">What has to happen, week by week ›</a></div></div></div>'; }
function cfpRaceCard(title, sub, list, key){ return '<div class="card cfp-race"><div class="hd"><h3>'+title+'</h3><span class="mini">'+sub+'</span></div><div class="bd">'+list.map(x=>'<div class="row'+(SETTINGS.fav===x.t.name?' fav':'')+'"><div class="who">'+chip(x.t.name,{short:true,norank:true})+'<div class="cfp-bar"><i style="width:'+Math.max(1,Math.round(x[key]*100))+'%;background:'+uiColor(x.t)+'"></i></div></div><b>'+cfpPct(x[key])+'</b></div>').join('')+'</div></div>'; }
/* ---------- game-day screen (patch92) ---------- */
let GD_RANK=null, GD_SIMQ=false, GD_WAKE=null; const GD_IDQ={};
function gdEnsure(g){ if(!LIVE.on||LIVE.sum[g.id]||GD_IDQ[g.id]) return; GD_IDQ[g.id]=1; (async()=>{ try{ if(!LIVE.ids[g.id]){ for(const grp of liveGroups()){ const r=await fetch(LIVE_API+'/scoreboard?week='+g.week+'&groups='+grp, {cache:'no-store'}); if(!r.ok) continue; const j=await r.json(); (j.games||[]).forEach(e=>{ if(norm(e.away.n)===g.away&&norm(e.home.n)===g.home) LIVE.ids[g.id]=e.id; }); if(LIVE.ids[g.id]) break; } } if(LIVE.ids[g.id]) await liveGameRefresh(); }catch(e){} GD_IDQ[g.id]=2; if(!LIVE.sum[g.id]) rerenderQuiet(); })(); }
function gdPick(name){ const gs=teamGames[name]||[]; const live=gs.find(g=>g.live); if(live) return live; const now=Date.now(); const recent=gs.filter(g=>g.played).reverse().find(g=>{ const k=kickMs(g); return k!=null&&now-k<30*3600e3; }); if(recent) return recent; return gs.find(g=>!g.played)||gs[gs.length-1]||null; }
function gdOrd(n){ return n+(n%100>=11&&n%100<=13?'th':['th','st','nd','rd'][n%10]||'th'); }
function gdHero(g){ const a=team(g.away), h=team(g.home); const [ca,ch]=pairColors(a,h); const on=g.live||g.played;
  const side=(t,ha,c)=>{ const lg=logoOf(t), sc=ha==='home'?g.hs:g.as; const lose=g.played&&sc<(ha==='home'?g.as:g.hs); return '<a class="gd-side'+(lose?' lose':'')+'" href="#/team/'+enc(t.name)+'" style="--tc:'+c+'">'+(lg?'<img src="'+lg.icon+'" alt="">':'<span class="sw" style="background:'+c+'"></span>')+'<div class="gd-nm">'+(t.ap?'<span class="dim">#'+t.ap+'</span> ':'')+esc(tshort(t.name))+'</div><div class="mini dim">'+(t.other?'':recStr(t.name))+'</div>'+(on?'<div class="gd-sc">'+scoreSpan(g,ha==='home'?'h':'a',sc)+'</div>':'')+(g.live&&g.pos===ha?'<div class="gd-ball">&#9679; has the ball</div>':'')+'</a>'; };
  const k=kickMs(g), left=k?k-Date.now():null; const cd=left&&left>0?(left>36*3600e3?'':'Kickoff in '+(left>=3600e3?Math.floor(left/3600e3)+' hr '+Math.round(left%3600e3/60e3)+' min':Math.max(1,Math.round(left/60e3))+' min')):'';
  const mid='<div class="gd-mid">'+(g.live?'<div><span class="livedot"></span> <b>LIVE</b></div>':'')+'<div class="gd-st">'+(g.live?esc(g.clk||'In progress'):g.played?'Final':esc(fmtDate(g.date,true))+'<br>'+esc(kick(g)))+'</div>'+(g.live&&g.dd?'<div class="gd-dd">'+esc(g.dd)+(g.rz?' <span class="pill loss">red zone</span>':'')+'</div>':'')+(!on?'<div class="mini">'+[g.tv?esc(tvShort(g.tv)):'', g.spread!=null?esc(spreadStr(g,{short:true})):''].filter(Boolean).join(' · ')+'</div>'+(cd?'<div class="gd-cd">'+cd+'</div>':''):'')+'</div>';
  return '<div class="gd-hero">'+side(a,'away',ca)+mid+side(h,'home',ch)+'</div>'+(g.live&&g.last?'<div class="gd-last"><b>Last play:</b> '+esc(g.last)+'</div>':''); }
function gdStakes(g, us){ const t=T[us]; if(g.post||g.played||!t||t.level!=='FBS') return ''; const hd='<div class="card"><div class="hd"><h3>What’s at stake</h3><a class="mini" href="#/scenarios/'+enc(us)+'">every scenario ›</a></div><div class="bd">';
  if(!cfpReady()||CFP_CACHE.foc!==us){ CFP_FOCUS=us; if(!GD_SIMQ){ GD_SIMQ=true; setTimeout(()=>{ GD_SIMQ=false; if(!/^#\/gameday/.test(location.hash)) return; cfpSim(); rerenderQuiet(); }, 500); } return hd+'<div class="mini">Simulating the rest of the season…</div></div></div>'; }
  const o=CFP_CACHE.focus&&CFP_CACHE.focus.games.find(x=>x.g.id===g.id); if(!o) return ''; const home=g.home===us, W=home?o.h:o.a, L=home?o.a:o.h; const confd=CFP_P4.indexOf(t.conf)>=0||CFP_G6.indexOf(t.conf)>=0;
  const col=(lbl,x)=>'<div><div class="lbl">'+lbl+'</div>'+(confd?'<div>'+esc(t.conf)+' title game <b>'+scnPct(x.tg)+'</b></div><div>'+esc(t.conf)+' title <b>'+scnPct(x.ch)+'</b></div>':'')+'<div>Playoff <b>'+scnPct(x.mk)+'</b></div></div>';
  return hd+'<div class="gd-stake">'+col('With a win',W)+col('With a loss',L)+'</div></div></div>'; }
function gdDrives(g){ const j=LIVE.sum[g.id]; const a=team(g.away), h=team(g.home); const hd='<div class="card"><div class="hd"><h3>Drive by drive</h3>';
  if(!j||!j.drives||!j.drives.length) return hd+'</div><div class="bd mini">'+(g.live||g.played?(LIVE.ids[g.id]||GD_IDQ[g.id]===1?'Loading the drive chart…':'The drive chart is not available for this game.'):'Every possession shows up here once the game kicks off, newest on top.')+'</div></div>';
  const hid=LIVE.sumTeam(g,'home'); const [ca,ch]=pairColors(a,h);
  const rows=j.drives.slice().reverse().map(d=>{ const home=String(d.team)===String(hid), t=home?h:a, r=d.cur&&g.live?'In progress':(d.res||''); const cls=d.cur&&g.live?'cur':d.sc?'sc':/turnover|interception|fumble|downs|safety|blocked|missed/i.test(r)?'to':/punt/i.test(r)?'pt':''; const lg=logoOf(t);
    return '<div class="gd-dr '+cls+'" style="--tc:'+(home?ch:ca)+'"><div class="gd-dt">'+(lg?'<img src="'+lg.icon+'" alt="">':'')+'<b>'+esc(tshort(t.name))+'</b></div><div><div><span class="gd-res">'+esc(r)+'</span>'+(d.desc?' <span class="dim">· '+esc(d.desc)+'</span>':'')+'</div><div class="mini dim">'+(d.per?(d.per>4?'OT':'Q'+d.per)+' '+esc(d.clk||''):'')+(d.from?' · from the '+esc(d.from):'')+'</div>'+(d.cur&&g.live&&j.drive?(j.drive.plays||[]).slice().reverse().map(p=>'<div class="mini gd-play">'+esc(p)+'</div>').join(''):'')+'</div></div>'; });
  return hd+'<span class="mini">newest first · '+j.drives.length+' possessions</span></div><div class="bd gd-drs">'+rows.join('')+'</div></div>'; }
function gdTeamStats(g){ const j=LIVE.sum[g.id]; if(!j||!j.teams||j.teams.length<2) return ''; const A=j.teams.find(x=>x.ha==='away'), H=j.teams.find(x=>x.ha==='home'); if(!A||!H) return ''; const a=team(g.away), h=team(g.home);
  const sA=Object.assign({},A.stats), sH=Object.assign({},H.stats); [sA,sH].forEach(s=>{ const v=yp128Of(s); if(v!=null) s.yardsPerPlay=num1(v); }); const ypa=nm=>{ const S=yp128Season(nm); return S.off!=null?'<span class="gd-ypa">season '+num1(S.off)+'</span>':''; };
  const K=[['totalYards','Total yards'],['netPassingYards','Passing'],['rushingYards','Rushing'],['yardsPerPlay','Yards per play'],['firstDowns','First downs'],['thirdDownEff','3rd down'],['turnovers','Turnovers'],['totalPenaltiesYards','Penalties'],['possessionTime','Possession']];
  const rows=K.filter(k=>sA[k[0]]!=null||sH[k[0]]!=null).map(k=>'<tr><td class="r"><b>'+esc(sA[k[0]]??'—')+'</b>'+(k[0]==='yardsPerPlay'?ypa(g.away):'')+'</td><td class="c muted">'+k[1]+'</td><td><b>'+esc(sH[k[0]]??'—')+'</b>'+(k[0]==='yardsPerPlay'?ypa(g.home):'')+'</td></tr>');
  return '<div class="card"><div class="hd"><h3>Team stats</h3><span class="mini">this game</span></div><div class="bd"><table class="tbl gd-ts"><thead><tr><th class="r">'+esc(tshort(a.name))+'</th><th></th><th>'+esc(tshort(h.name))+'</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div></div>'; }
function gdLine(c,L,s){ const v=k=>{ const i=L.indexOf(k); return i<0?'':s[i]; }; if(c==='passing') return v('C/ATT')+', '+v('YDS')+' yds, '+v('TD')+' TD, '+v('INT')+' INT'; if(c==='rushing') return v('CAR')+' car, '+v('YDS')+' yds'+(+v('TD')?', '+v('TD')+' TD':''); if(c==='receiving') return v('REC')+' rec, '+v('YDS')+' yds'+(+v('TD')?', '+v('TD')+' TD':''); return v('TOT')+' tackles'+(+v('SACKS')?', '+v('SACKS')+' sack'+(+v('SACKS')===1?'':'s'):''); }
function gdLeaders(g){ const j=LIVE.sum[g.id]; if(!j||!j.players||!j.players.length) return ''; const LB={passing:'Pass',rushing:'Rush',receiving:'Catch',defensive:'Tackles'};
  const col=ha=>{ const id=LIVE.sumTeam(g,ha), P=j.players.find(x=>String(x.id)===String(id)); if(!P) return ''; const t=team(ha==='home'?g.home:g.away);
    return '<div><div class="mini" style="font-weight:700;margin-bottom:2px">'+esc(tshort(t.name))+'</div>'+Object.keys(LB).map(c=>{ const C=P.cats.find(x=>x.name===c); if(!C||!C.rows.length) return ''; const i=C.labels.indexOf(c==='defensive'?'TOT':'YDS'); const r=C.rows.slice().sort((x,y)=>(parseFloat(y.s[i])||0)-(parseFloat(x.s[i])||0))[0]; return '<div class="gd-ld"><span class="lbl">'+LB[c]+'</span> <b>'+esc(r.n)+'</b> <span class="dim">'+esc(gdLine(c,C.labels,r.s))+'</span></div>'; }).join('')+'</div>'; };
  return '<div class="card"><div class="hd"><h3>Game leaders</h3></div><div class="bd grid g2" style="gap:10px">'+col('away')+col('home')+'</div></div>'; }
function gdRanks(){ if(GD_RANK) return GD_RANK; const M={rush:b=>b.rush/b.g, pass:b=>b.pass/b.g, aRush:b=>b.aRush/b.g, aPass:b=>b.aPass/b.g, sacks:b=>b.sacksFor/b.g, sacksAg:b=>b.sacksAg/b.g, take:b=>b.take/b.g, to:b=>b.to/b.g}; const low={aRush:1,aPass:1,sacksAg:1,to:1}; const out={};
  Object.keys(M).forEach(k=>{ const vals=FBS.map(t=>{ const b=seasonBox(t.name); return b.g?{n:t.name,v:M[k](b)}:null; }).filter(Boolean).sort((x,y)=>low[k]?x.v-y.v:y.v-x.v); const m={}; vals.forEach((o,i)=>{ m[o.n]={v:o.v,r:i+1}; }); out[k]={m,M:M[k]}; }); return GD_RANK=out; }
function gdMatchups(g, us){ const a=team(g.away), h=team(g.home); if(a.other||h.other||g.tbd) return ''; const R=gdRanks(); const U=team(us), O=team(g.home===us?g.away:g.home);
  const val=(k,n)=>{ const e=R[k].m[n]; if(e) return e; const b=seasonBox(n); return b.g?{v:R[k].M(b),r:null}:null; };
  const one=(t,e,what)=>'<span>'+esc(tshort(t.name))+' '+what+' <b>'+(e?num1(e.v):'—')+'</b>'+(e&&e.r?' <span class="dim">('+gdOrd(e.r)+')</span>':'')+'</span>';
  const row=(title,off,ok,offWhat,def,dk,defWhat)=>{ const x=val(ok,off.name), y=val(dk,def.name); let pill=''; if(x&&y&&x.r&&y.r){ const d=y.r-x.r; pill=Math.abs(d)<20?'<span class="pill line">even</span>':'<span class="pill acc">edge: '+esc(tshort((d>0?off:def).name))+'</span>'; }
    return '<div class="gd-mu"><div class="gd-mu-h">'+title+' '+pill+'</div><div class="gd-mu-r">'+one(off,x,offWhat)+one(def,y,defWhat)+'</div></div>'; };
  const u=esc(tshort(U.name)), o=esc(tshort(O.name));
  return '<div class="card"><div class="hd"><h3>Key matchups</h3><span class="mini">a game, FBS rank in parentheses</span></div><div class="bd">'
    +row(u+' run game vs '+o+' run defense',U,'rush','runs for',O,'aRush','allows')+row(u+' passing vs '+o+' pass defense',U,'pass','throws for',O,'aPass','allows')
    +row(o+' run game vs '+u+' run defense',O,'rush','runs for',U,'aRush','allows')+row(o+' passing vs '+u+' pass defense',O,'pass','throws for',U,'aPass','allows')
    +row(u+' pass rush vs '+o+' protection',U,'sacks','sacks',O,'sacksAg','gives up')+row(o+' pass rush vs '+u+' protection',O,'sacks','sacks',U,'sacksAg','gives up')
    +row(u+' takeaways vs '+o+' ball security',U,'take','takes',O,'to','gives')+row(o+' takeaways vs '+u+' ball security',O,'take','takes',U,'to','gives')
    +'<div class="mini dim" style="margin-top:6px">Season averages from every box score. “Edge” means one side ranks at least 20 spots better nationally.</div></div></div>'; }
function gdStars(name){ const sb=seasonBox(name); if(!sb.g) return ''; const best=(cat,lab)=>{ const i=(BOXL[cat]||[]).indexOf(lab); if(i<0) return null; let b=null; Object.values(sb.players).forEach(e=>{ if(e.cat===cat&&(!b||e.s[i]>b.s[i])) b=e; }); return b; };
  const F=INJF.teams&&INJF.teams[name]; const hurt=n=>{ const p=F&&(F.players||[]).find(x=>dkey(x.name)===dkey(n)); if(!p) return ''; const c=p.cls||injCls(p.status); return c==='out'||c==='doubt'||c==='quest'?' '+injPill(p.status,c):''; };
  return [['Passer','passing','YDS'],['Runner','rushing','YDS'],['Receiver','receiving','YDS'],['Tackler','defensive','TOT']].map(([l,c,k])=>{ const e=best(c,k); return e?'<div class="gd-ld"><span class="lbl">'+l+'</span> <a href="#/player/'+enc(name)+'/'+enc(e.n)+'"><b>'+esc(e.n)+'</b></a>'+hurt(e.n)+' <span class="dim">'+esc(seasonStatLine(e).replace(/ · .*$/,''))+'</span></div>':''; }).join(''); }
function gdWake(on){ try{ if(on&&!GD_WAKE&&navigator.wakeLock&&!document.hidden){ navigator.wakeLock.request('screen').then(l=>{ GD_WAKE=l; l.addEventListener('release',()=>{ GD_WAKE=null; }); }).catch(()=>{}); } else if(!on&&GD_WAKE){ GD_WAKE.release(); GD_WAKE=null; } }catch(e){} }
window.addEventListener('hashchange', ()=>{ if(!/^#\/gameday/.test(location.hash)) gdWake(false); });
/* 12-05 game day upgrade (docs/superpowers/specs/2026-12-05-byu-gameday-upgrade-design.md) */
function gd2ParseDD(dd){ const m=/^(1st|2nd|3rd|4th) & (\d+|Goal) at (?:([A-Z&]+) )?(\d+)$/.exec(String(dd||'').trim()); if(!m) return null;
  const goal=m[2]==='Goal'; return {down:+m[1][0], togo:goal?null:+m[2], goal:goal, sideAb:m[3]||null, yard:+m[4]}; }
function gd2YtE(dd,posAb){ const p=typeof dd==='string'?gd2ParseDD(dd):dd; if(!p) return null; if(!p.sideAb||p.yard===50) return 50;
  return p.sideAb===posAb?100-p.yard:p.yard; }
function gd2LTG(ytE,togo,goal){ if(goal||ytE==null||togo==null) return null; return Math.max(0,ytE-togo); }
const GD2_WP={};
function gd2Us(g){ return [g.home,g.away].indexOf('BYU')>=0?'BYU':(SETTINGS.fav&&[g.home,g.away].indexOf(SETTINGS.fav)>=0?SETTINGS.fav:g.home); }
/* one win number for the page: the hub's live chance while live (woNow), its pregame chance (projAt) otherwise */
function gd2WinUs(g, us){ if(!g||g.tbd) return null; if(g.live){ const w=woNow(g); if(w) return w.t===us?w.p:1-w.p; } const p=projAt(g); if(!p) return null; return us===g.home?p.pHome:p.pAway; }
/* change in the win chance (points x100) since the previous play of this game; the same play keeps its swing through redraws */
function gd2Swing(gid, lastKey, p){ if(p==null) return null; const o=GD2_WP[gid]; if(!o){ GD2_WP[gid]={key:lastKey,p:p,sw:null}; return null; }
  if(o.key===lastKey) return o.sw; const sw=Math.round(p*100)-Math.round(o.p*100); GD2_WP[gid]={key:lastKey,p:p,sw:sw}; return sw; }
function gd2StakesLine(g, us){ if(g.rp) return ''; if(g.post) return esc([g.postName,g.postSite].filter(Boolean).join(' · ')); const t=T[us]; if(g.played||!t||t.level!=='FBS') return '';
  if(!cfpReady()||CFP_CACHE.foc!==us) return 'Simulating the rest of the season…';
  const o=CFP_CACHE.focus&&CFP_CACHE.focus.games.find(x=>x.g.id===g.id); if(!o) return ''; const home=g.home===us, W=home?o.h:o.a, L=home?o.a:o.h;
  return 'Win and '+esc(tshort(us))+'’s Playoff chance goes to <b>'+scnPct(W.mk)+'</b> · a loss drops it to <b>'+scnPct(L.mk)+'</b>'; }
/* the top section is always dark: BYU is royal, other teams' colors are lifted off the navy when they are too dark, and nudged away from BYU royal */
function gd2Col(t){ if(t&&t.name==='BYU') return '#0062B8'; const raw=(t&&t.color)||'#5B6573'; let c=hexRgb(raw); if(!c) return '#8A94A0'; if(lum(c)<0.045) c=mix(c,[255,255,255],0.34); const r=hexRgb('#0062B8'); if(contrast(c,r)<1.35) c=mix(c,[255,255,255],0.45); return rgbHex(c); }
/* games elsewhere that move BYU's Playoff chances: the playoff-watch answer for this week (pwGet), never computed here */
function gd2MatterHTML(g, us){ if(!g||g.post||g.rp) return ''; let s=null; try{ s=pwGet(g.week, us); }catch(e){} if(!s||s.none||!s.big) return '';
  const rows=s.big.filter(r=>r.id!==g.id&&GI[r.id]).slice(0,4).map(r=>{ const x=GI[r.id]; const want=r.home?x.home:x.away; let tag, good;
    if(x.played){ good=(r.home?x.hs>x.as:x.as>x.hs); tag=good?'HELPED':'HURT'; }
    else if(x.live){ const w=woNow(x); const p=w?(w.t===want?w.p:1-w.p):null; good=p==null?true:p>=0.5; tag=good?'HELPS':'HURTS'; }
    else { good=true; tag='ROOT FOR '+tshort(want).toUpperCase(); }
    const side=(t,sc)=>'<span class="gd2-mt">'+tlogo(team(t),'gd2-ml')+esc(tshort(t))+(sc==null?'':' <b>'+esc(String(sc))+'</b>')+'</span>';
    const on=x.played||x.live; const st=x.played?'Final':x.live?esc(gd2Clock(x).t||gd2Clock(x).q):esc(kick(x));
    return '<a class="gd2-mrow" href="#/game/'+enc(x.id)+'"><span class="gd2-mg">'+side(x.away,on?x.as:null)+side(x.home,on?x.hs:null)+'</span><span class="gd2-mr"><span class="gd2-ms">'+st+'</span><span class="gd2-tag '+(good?'good':'bad')+'">'+esc(tag)+'</span></span></a>'; });
  if(!rows.length) return '';
  return '<div class="gd2-matter"><h4>Games that matter to '+esc(team(us).disp||us)+'</h4>'+rows.join('')+'</div>'; }
function gd2Clock(g){ if(g.played) return {q:'Final',t:''}; const c=String(g.clk||''); const m=c.match(/^([\d:]+)\s*-\s*(.+)$/); return m?{q:m[2],t:m[1]}:{q:c||'In progress',t:''}; }
function gd2TopHTML(g, S, us){ const a=team(g.away), h=team(g.home); const ca=gd2Col(a), ch=gd2Col(h); const on=g.live||g.played; const usH=us===g.home;
  const meta=[g.tv?esc(tvShort(g.tv)):'', !on&&g.spread!=null?esc(spreadStr(g,{short:true})):''].filter(Boolean).join(' · ');
  const top='<div class="gd2-line">'+(g.rp?'<span class="gd2-on rp">&#9654; REPLAY</span>':g.live?'<span class="gd2-on"><span class="livedot"></span> LIVE</span>':'<span>'+esc(fmtDate(g.date,true))+'</span>')+(meta?'<span>'+meta+'</span>':'')+'</div>';
  const side=(t,ha,c)=>{ const lg=logoOf(t); return '<a class="gd2-team" href="#/team/'+enc(t.name)+'" style="--tc:'+c+'">'+(lg?'<img src="'+lg.icon+'" alt="">':'<span class="sw" style="background:'+c+'">'+esc(String((ha==='home'?g.abH:g.abA)||tshort(t.name)).slice(0,4).toUpperCase())+'</span>')+'<span class="gd2-nm">'+(t.ap?'<small>#'+t.ap+'</small> ':'')+esc(tshort(t.name))+(g.live&&g.pos===ha?' <i class="gd2-ball" title="has the ball">●</i>':'')+'</span><small>'+(t.other?'':recStr(t.name))+'</small></a>'; };
  const lead=on&&g.as!==g.hs?(g.as>g.hs?'a':'h'):''; const pts=(k,v)=>'<span class="gd2-pts'+(lead?(lead===k?' lead':' trail'):'')+'">'+(on?esc(String(v)):'')+'</span>';
  let mid; if(on){ const C=gd2Clock(g); mid='<div class="gd2-clock"><span class="q">'+esc(C.q)+'</span>'+(C.t?'<b class="t">'+esc(C.t)+'</b>':'')+'</div>'; }
  else { const k=kickMs(g), left=k?k-Date.now():null; const cd=left&&left>0&&left<=36*3600e3?'Kickoff in '+(left>=3600e3?Math.floor(left/3600e3)+' hr '+Math.round(left%3600e3/60e3)+' min':Math.max(1,Math.round(left/60e3))+' min'):''; mid='<div class="gd2-clock"><span class="q">Kickoff</span><b class="t">'+esc(kick(g))+'</b>'+(cd?'<span class="q">'+cd+'</span>':'')+'</div>'; }
  const to=(S&&S.to)||g.to; const pips=n=>{ n=Math.max(0,Math.min(3,+n||0)); let s=''; for(let i=0;i<3;i++) s+='<span'+(i<n?'':' class="used"')+'></span>'; return s; };
  const tos=g.live&&to&&to.home!=null&&to.away!=null?'<div class="gd2-tos" title="timeouts left"><span>'+pips(to.away)+'</span><span>'+pips(to.home)+'</span></div>':'';
  let html='<div class="gd2-hero">'+top+'<div class="gd2-score">'+side(a,'away',ca)+pts('a',g.as)+mid+pts('h',g.hs)+side(h,'home',ch)+'</div>'+tos+'</div>';
  const dd=g.live?gd2ParseDD(g.dd):null; const posT=g.pos==='home'?h:g.pos==='away'?a:null;
  if(dd&&posT){ const ab=g.pos==='home'?(g.abH||''):(g.abA||''); const y=gd2YtE(dd,ab), l=gd2LTG(y,dd.togo,dd.goal); const cOff=g.pos==='home'?ch:ca, cDef=g.pos==='home'?ca:ch;
    html+='<button type="button" class="gd2-sit" data-gd2="field"><span class="gd2-sit-top"><b>'+esc(g.dd)+'</b><span>'+esc(tshort(posT.name))+' ball'+(g.rz?' · <em>red zone</em>':'')+'</span></span><span class="gd2-mini"><i class="ez l" style="background:'+cOff+'"></i><i class="ez r" style="background:'+cDef+'"></i><span class="pf">'+(y!=null?'<i class="los" style="left:'+(100-y)+'%"></i>':'')+(l!=null?'<i class="ltg" style="left:'+(100-l)+'%"></i>':'')+'</span></span><span class="gd2-tap">Tap for field view ⤢</span></button>'; }
  const p=g.played?null:gd2WinUs(g,us);
  if(p!=null){ const pc=Math.round(p*100); const cUs=usH?ch:ca, cThem=usH?ca:ch; const sw=g.live?gd2Swing(g.id, (g.last||'')+'|'+g.as+'-'+g.hs, p):null;
    html+='<div class="gd2-wp"><div class="lbl"><span>'+esc(tshort(us))+' win chance</span><span>'+(g.rp?'replay':g.live?'live':'before kickoff')+'</span></div><div class="bar"><span class="b" style="width:'+Math.max(pc,12)+'%;--c:'+cUs+'">'+esc(tshort(us))+' '+pc+'%</span><span class="o" style="--c:'+cThem+'">'+(100-pc)+'%</span></div>'+(sw!=null&&Math.abs(sw)>=1?'<div class="gd2-swing '+(sw>0?'up':'dn')+'">'+(sw>0?'▲ +':'▼ −')+Math.abs(sw)+'% on the last play</div>':'')+'</div>'; }
  let last=''; if(g.live) last=g.last||''; else if(g.played&&S&&S.scoring&&S.scoring.length){ const s=S.scoring[S.scoring.length-1]; last=s.text||''; }
  if(last) html+='<div class="gd2-last"><small>'+(g.live?'Last play':'Last score')+'</small>'+esc(last)+'</div>';
  const st=gd2StakesLine(g,us); if(st) html+='<a class="gd2-stakes" href="#/scenarios/'+enc(us)+'">'+st+'</a>'; html+=gd2MatterHTML(g,us);
  return '<section class="gd2" data-gid="'+esc(g.id)+'">'+html+'</section>'; }
/* field view: the current drive drawn on a top-down field, the offense always moving up */
const GD2_SH={open:false, reason:'', gid:null};
const GD2_SKIP=/^(End of|Timeout|Kickoff|Official Timeout|End Period|Coin Toss)/i;
function gd2OffId(g, S){ if(!S||!S.teams) return null; const t=S.teams.find(x=>x.ha===g.pos); return t?String(t.id):null; }
function gd2DrivePath(S, off){ if(!S||!S.plays||!off) return null; const ps=[]; for(let i=S.plays.length-1;i>=0;i--){ const p=S.plays[i]; if(GD2_SKIP.test(p.ty||'')) continue; if(String(p.tm)!==String(off)) break; ps.unshift(p); }
  if(!ps.length) return null; const pts=[+ps[0].ys]; ps.forEach(p=>pts.push(+p.ye)); if(pts.some(v=>!isFinite(v))) return null;
  let t3=0, c3=0; ps.forEach((p,i)=>{ if(!/^3rd/.test(p.dd||'')) return; t3++; const n=ps[i+1]; if(p.sc||(n&&/^1st/.test(n.dd||''))) c3++; });
  const d=(S.drives||[]).find(x=>x.cur&&String(x.team)===String(off));
  return {pts, plays:ps.length, yards:pts[0]-pts[pts.length-1], top:d&&d.el?String(d.el):'', third:t3?c3+'/'+t3:'0/0', list:ps}; }
function gd2SheetG(){ const m=(location.hash||'').match(/^#\/gameday\/([^\/#?]+)/); return m?gd2Game(dec(m[1])):null; }
function gd2SheetHTML(g, S){ const a=team(g.away), h=team(g.home); const off=g.pos==='home'?h:g.pos==='away'?a:null; const def=off===h?a:h;
  const cOff=off?gd2Col(off):'#5aa9ff', cDef=gd2Col(def); const offId=off?gd2OffId(g,S):null; const D=gd2DrivePath(S,offId);
  const ab=g.pos==='home'?(g.abH||''):(g.abA||''); const dd=gd2ParseDD(g.dd); const los=dd?gd2YtE(dd,ab):(D?D.pts[D.pts.length-1]:null); const ltg=dd?gd2LTG(los,dd.togo,dd.goal):null;
  const Y=v=>(10+v*1.2).toFixed(1); let svg='<svg viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true"><rect x="0" y="0" width="100" height="10" fill="'+cDef+'"/><rect x="0" y="130" width="100" height="10" fill="'+cOff+'"/>';
  for(let y=10;y<100;y+=10) svg+='<line x1="0" x2="100" y1="'+Y(y)+'" y2="'+Y(y)+'" stroke="rgba(255,255,255,.3)" stroke-width=".4" vector-effect="non-scaling-stroke"/>';
  if(ltg!=null) svg+='<line class="ltg" x1="0" x2="100" y1="'+Y(ltg)+'" y2="'+Y(ltg)+'" stroke="#f5c542" stroke-width="2" vector-effect="non-scaling-stroke"/>';
  if(los!=null) svg+='<line class="los" x1="0" x2="100" y1="'+Y(los)+'" y2="'+Y(los)+'" stroke="#5aa9ff" stroke-width="2" vector-effect="non-scaling-stroke"/>';
  if(D){ const n=D.pts.length; const xy=D.pts.map((v,i)=>(28+44*(n>1?i/(n-1):0)).toFixed(1)+','+Y(v)); svg+='<polyline points="'+xy.join(' ')+'" fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'; const e=xy[n-1].split(','); svg+='</svg><i class="gd2-fb" style="left:'+e[0]+'%;top:'+(+e[1]/1.4).toFixed(2)+'%"></i>'; }
  else svg+='</svg>';
  const nums=[10,20,30,40,50,40,30,20,10].map((v,i)=>'<span style="top:'+((10+(i+1)*12)/1.4).toFixed(2)+'%">'+v+'</span>').join('');
  const ez=(t,cls)=>{ const c=hexRgb(t===off?cOff:cDef); return '<span class="gd2-ez '+cls+'"'+(c&&lum(c)>0.45?' style="color:#0b1626;text-shadow:none"':'')+'>'+esc((t===h?g.abH:g.abA)||tshort(t.name)).toUpperCase()+'</span>'; };
  const nD=off&&S&&S.drives?S.drives.filter(x=>String(x.team)===String(offId)&&!x.cur).length+1:null;
  const tag=p=>{ const t=[]; if(p.sc||Math.abs(+p.yd||0)>=15) t.push('<i class="t2 big">BIG</i>'); if(p.to) t.push('<i class="t2 bad">TO</i>'); if(p.pen) t.push('<i class="t2">FLAG</i>'); else if(/pass/i.test(p.ty||'')) t.push('<i class="t2">PASS</i>'); else if(/rush|run/i.test(p.ty||'')) t.push('<i class="t2">RUN</i>'); return t.join(''); };
  const feed=D?D.list.slice(-3).reverse().map(p=>'<div>'+tag(p)+'<span>'+esc(String(p.tx||'').replace(/^\(\d+:\d+\)\s*/,''))+'</span></div>').join(''):'';
  return '<div class="gd2-grab"></div><div class="gd2-shh"><div><b>'+esc(g.dd||(g.live?'Live':g.played?'Final':''))+'</b>'+(GD2_SH.reason==='rz'?'<span class="gd2-rzp">RED ZONE</span>':'')+'<small>'+(off?(nD?'Drive '+nD+' · ':'')+esc(tshort(off.name)):esc(gd2Clock(g).q))+'</small></div><button type="button" class="gd2-x" aria-label="Close field view">✕</button></div>'
    +'<div class="gd2-field">'+svg+ez(def,'top')+ez(off||h,'bot')+'<div class="gd2-nums">'+nums+'</div></div>'
    +(D?'<div class="gd2-dstats"><div><b>'+D.plays+'</b>plays</div><div><b>'+D.yards+'</b>yards</div><div><b>'+esc(D.top||'—')+'</b>time</div><div><b>'+D.third+'</b>3rd downs</div></div><div class="gd2-feed">'+feed+'</div>':'<div class="gd2-dstats mini">'+(S?'Waiting on the first play of this drive…':'Loading the drive…')+'</div>'); }
function gd2SheetEl(){ let el=document.getElementById('gd2-sheet'); if(el) return el; const bd=document.createElement('div'); bd.className='gd2-sh-bd'; bd.addEventListener('click',()=>gd2SheetClose(true)); document.body.appendChild(bd);
  el=document.createElement('div'); el.id='gd2-sheet'; el.setAttribute('role','dialog'); el.setAttribute('aria-label','Field view'); document.body.appendChild(el);
  el.addEventListener('click',e=>{ if(e.target.closest('.gd2-x')) gd2SheetClose(true); });
  let y0=null; el.addEventListener('touchstart',e=>{ y0=e.touches[0].clientY; },{passive:true}); el.addEventListener('touchmove',e=>{ if(y0==null) return; const d=e.touches[0].clientY-y0; el.style.transform=d>0?'translateY('+d+'px)':''; },{passive:true});
  el.addEventListener('touchend',e=>{ if(y0==null) return; const d=(e.changedTouches[0]||{}).clientY-y0; y0=null; el.style.transform=''; if(d>60) gd2SheetClose(true); });
  return el; }
function gd2SheetIsOpen(){ return GD2_SH.open; }
function gd2SheetRefresh(){ if(!GD2_SH.open) return; const c=gd2Cur(); if(!c){ gd2SheetClose(false); return; } gd2SheetEl().innerHTML=gd2SheetHTML(c.g, c.S); }
function gd2SheetOpen(reason){ const c=gd2Cur(); if(!c) return; GD2_SH.open=true; GD2_SH.reason=reason||'tap'; GD2_SH.gid=c.g.id; const el=gd2SheetEl(); el.innerHTML=gd2SheetHTML(c.g, c.S); document.body.classList.add('gd2-sh-on'); requestAnimationFrame(()=>{ el.classList.add('on'); el.previousSibling.classList.add('on'); }); }
function gd2SheetClose(byUser){ if(!GD2_SH.open) return; if(byUser&&GD2_RZ.should) GD2_RZ.closed={pc:GD2_RZ.pc, dk:GD2_RZ.dk}; GD2_SH.open=false; GD2_SH.byUser=!!byUser; const el=document.getElementById('gd2-sheet'); if(el){ el.classList.remove('on'); if(el.previousSibling) el.previousSibling.classList.remove('on'); } document.body.classList.remove('gd2-sh-on'); }
document.addEventListener('click',e=>{ const b=e.target.closest&&e.target.closest('[data-gd2="field"]'); if(b){ e.preventDefault(); gd2SheetOpen('tap'); } });
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&GD2_SH.open) gd2SheetClose(true); });
window.addEventListener('hashchange',()=>{ if(GD2_SH.open&&(!/^#\/gameday\//.test(location.hash||'')||(location.hash||'').indexOf(String(GD2_SH.gid).replace(/^rp:/,''))<0||/^rp:/.test(GD2_SH.gid)!==gd2RpRoute())) gd2SheetClose(false); });
{ const _r=renderGameday; renderGameday=function(id){ _r(id); const c=gd2Cur(); if(c) gd2RzTick(c.g, gd2Us(c.g), c.S); gd2SheetRefresh(); }; }
/* Red Zone Mode: the field view opens by itself when OUR offense is inside the 20, closes when that drive is over, and stays shut for a drive the reader closed */
const GD2_RZ={key:null, should:false, closed:null, pc:0, lastPos:'', gid:'', dk:''};   /* review fix 12-05: possession counter + BYU's own drive (a stale drive after a turnover no longer reopens it) */
function gd2RzShould(g, us, ytE){ return SETTINGS.gdRz!==false&&!!g.live&&!g.played&&!g.brk&&(us===g.home?'home':'away')===g.pos&&ytE!=null&&ytE<=20; }
function gd2RzTick(g, us, S, noOpen){ if(!g) return; if(GD2_RZ.gid!==g.id){ Object.assign(GD2_RZ,{gid:g.id, pc:0, lastPos:'', closed:null}); } if(g.pos&&g.pos!==GD2_RZ.lastPos){ GD2_RZ.lastPos=g.pos; GD2_RZ.pc++; }
  const d=S&&S.drives&&S.drives.find(x=>x.cur), off=gd2OffId(g,S); const dk=(d&&off&&String(d.team)===off)?d.sy+'|'+d.per+'|'+d.clk:''; GD2_RZ.dk=dk; const key=GD2_RZ.pc+'#'+dk;
  const c=GD2_RZ.closed; if(c&&c.pc===GD2_RZ.pc&&!c.dk&&dk) c.dk=dk; const shut=!!c&&((c.pc===GD2_RZ.pc&&(!c.dk||!dk||c.dk===dk))||(!!c.dk&&c.dk===dk));
  const ab=g.pos==='home'?(g.abH||''):(g.abA||''); const y=g.live?gd2YtE(g.dd,ab):null; const sh=gd2RzShould(g,us,y); GD2_RZ.key=key; GD2_RZ.should=sh;
  if(sh&&!shut&&!noOpen&&!GD2_SH.open) gd2SheetOpen('rz');
  else if(!sh&&GD2_SH.open&&GD2_SH.reason==='rz') gd2SheetClose(false); }
/* Replay Mode: a finished game played back play by play through the same top section, field view and Red Zone Mode.
   It works on copies (ids 'rp:<id>') and never writes to G, GI, teamGames or LIVE; live polling for real games carries on. */
const GD2_RP={id:null, full:null, i:0, speed:1, timer:0, paused:false, err:'', busy:false, memo:null};
const GD2_NOSNAP=/^(Timeout|Kickoff|End |End$|Coin Toss|Official Timeout|Penalty)/i;
function gd2Secs(c){ const m=/^(\d+):(\d+)/.exec(String(c||'')); return m?+m[1]*60+ +m[2]:0; }
function gd2T(per, secsLeft){ return (+per||0)*1000+(900-Math.min(900,secsLeft)); }
function gd2PlayT(p, start){ const m=start&&/^\((\d+:\d+)\)/.exec(String(p.tx||'')); return gd2T(p.per, gd2Secs(m?m[1]:p.clk)); }
function gd2Ord(per){ return per>4?'OT':['','1st','2nd','3rd','4th'][per]||''; }
/* each team's abbreviation as the feed writes it in "at XXX 34": the side whose number matches the offense's own half */
function gd2RpAbs(full){ const out={}; (full.plays||[]).forEach(p=>{ if(out[p.tm]) return; const d=gd2ParseDD(p.dd); if(d&&d.sideAb&&d.yard<50&&+p.ys===100-d.yard) out[p.tm]=d.sideAb; }); return out; }
function gd2ReplayState(full, g, i){ const P=full.plays||[]; i=Math.max(0,Math.min(P.length-1,i|0)); const p=P[i]||{};
  const homeId=String(((full.ls||full.teams||[]).find(x=>x.ha==='home')||{}).id||''); const abs=full.__abs||(full.__abs=gd2RpAbs(full));
  let nx=null; for(let k=i+1;k<P.length;k++){ const q=P[k]; if(GD2_NOSNAP.test(q.ty||'')||!gd2ParseDD(q.dd)) continue; nx=q; break; }
  const tP=gd2PlayT(p,false); let as=0, hs=0; (full.tl||[]).forEach(e=>{ if(gd2T(e[0],e[1])<=tP){ as=e[2]; hs=e[3]; } });
  const per=+p.per||1, half=/end of (the )?(1st )?half|end of (the )?2nd/i.test((p.ty||'')+' '+(p.tx||'')), end=i===P.length-1;
  const r=Object.assign({}, g, {id:'rp:'+g.id, rp:true, live:true, played:false, status:'IN_PROGRESS', as, hs, per, brk:'', stale:false});
  r.abH=abs[homeId]||g.abH||''; r.abA=abs[Object.keys(abs).find(k=>k!==homeId)]||g.abA||'';
  r.clk=half?'Halftime':end?'End of '+gd2Ord(per):(p.clk||'0:00')+' - '+gd2Ord(per); if(half) r.brk='half'; else if(end) r.brk='end';
  r.pos=!r.brk&&nx?(String(nx.tm)===homeId?'home':'away'):''; r.dd=r.pos?nx.dd:''; r.last=String(p.tx||'').replace(/^\(\d+:\d+\)\s*/,'');
  const y=r.pos?gd2YtE(r.dd, r.pos==='home'?r.abH:r.abA):null; r.rz=y!=null&&y<=20;
  const tN=nx?gd2PlayT(nx,true):tP; let cur=-1; const drives=(full.drives||[]).filter(d=>gd2T(d.per,gd2Secs(d.clk))<=tN).map((d,k)=>Object.assign({},d,{cur:false}));
  for(let k=drives.length-1;k>=0;k--){ if(nx&&String(drives[k].team)===String(nx.tm)){ cur=k; break; } } if(cur>=0) drives[cur].cur=true;
  const S={teams:full.teams, ls:full.ls, drives, plays:P.slice(0,i+1), drive:null, scoring:(full.scoring||[]).filter(s=>gd2T(s.per,gd2Secs(s.clk))<=tP), to:null};
  return {g:r, S}; }
function gd2RpActive(){ return !!GD2_RP.id&&(location.hash||'')==='#/gameday/'+enc(GD2_RP.id)+'/replay'; }
function gd2RpRoute(){ return /^#\/gameday\/[^\/#?]+\/replay$/.test(location.hash||''); }
function gd2RpCur(g){ if(!GD2_RP.full||GD2_RP.id!==g.id) return null; const m=GD2_RP.memo; if(m&&m.i===GD2_RP.i) return m.st; const st=gd2ReplayState(GD2_RP.full,g,GD2_RP.i); GD2_RP.memo={i:GD2_RP.i, st}; return st; }
function gd2Cur(){ const g=gd2SheetG(); if(!g) return null; if(gd2RpRoute()){ const st=gd2RpCur(g); return st||null; } return {g, S:LIVE.sum[g.id]}; }
function gd2RpBarHTML(){ const n=(GD2_RP.full.plays||[]).length; const sp=[1,4,16].map(v=>'<button type="button" data-rp="'+v+'" class="'+(GD2_RP.speed===v&&!GD2_RP.paused?'on':'')+'">'+v+'x</button>').join('');
  return '<div class="gd2-rp"><button type="button" data-rp="prev" aria-label="Back one play">⏮</button><button type="button" data-rp="play" aria-label="'+(GD2_RP.paused?'Play':'Pause')+'">'+(GD2_RP.paused?'▶':'⏸')+'</button><button type="button" data-rp="next" aria-label="Forward one play">⏭</button><span class="gd2-rps">'+sp+'</span><input type="range" min="0" max="'+(n-1)+'" value="'+GD2_RP.i+'" aria-label="Play '+(GD2_RP.i+1)+' of '+n+'"></div>'; }
function gd2RpRender(id){ if(!gd2RpRoute()) return false; const g=GI[id]; const back=backBar('#/gameday/'+enc(id),'<a href="#/gameday/'+enc(id)+'">Game Day</a> · Replay');
  if(!g){ view.innerHTML=back+'<div class="note">That game isn’t on the schedule.</div>'; return true; }
  if(!g.played){ view.innerHTML=back+'<div class="note">Replay works once a game is final.</div>'; return true; }
  if(GD2_RP.id!==id){ clearTimeout(GD2_RP.timer); Object.assign(GD2_RP,{id, full:null, i:0, speed:1, timer:0, paused:false, err:'', busy:false, memo:null}); }
  const us=gd2Us(g);
  if(!GD2_RP.full){ const eid=espnIdOf(g); if(!eid) GD2_RP.err='The play-by-play for this game isn’t available.';
    if(!GD2_RP.err&&!GD2_RP.busy){ GD2_RP.busy=true; fetch(LIVE_API+'/game?event='+eid+'&full=1',{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject(new Error('HTTP '+r.status))).then(j=>{ if(GD2_RP.id!==id) return; if(!j||!j.plays||!j.plays.length) throw new Error('no plays'); GD2_RP.full=j; GD2_RP.busy=false; if(gd2RpActive()){ renderGameday(id); gd2RpSched(); } }).catch(()=>{ if(GD2_RP.id!==id) return; GD2_RP.busy=false; GD2_RP.err='The play-by-play couldn’t be loaded. Try again in a minute.'; if(gd2RpActive()) renderGameday(id); }); }
    view.innerHTML=back+'<div class="eyebrow" style="margin:6px 0 0">Replay</div><div class="card"><div class="bd mini">'+esc(GD2_RP.err||'Loading every play…')+'</div></div>'; return true; }
  const st=gd2RpCur(g); view.innerHTML=back+'<div class="eyebrow" style="margin:6px 0 0">Replay · '+esc(fmtDate(g.date,true))+' · not live</div>'+gd2TopHTML(st.g, st.S, us)+gd2RpBarHTML();
  if(!GD2_RP.timer&&!GD2_RP.paused) gd2RpSched(); return true; }
function gd2RpDraw(bar){ if(!gd2RpActive()) return; const g=GI[GD2_RP.id]; const st=g&&gd2RpCur(g); if(!st) return; const el=view.querySelector('.gd2'); if(el) el.outerHTML=gd2TopHTML(st.g, st.S, gd2Us(g));
  if(bar==='tick'){ const r=view.querySelector('.gd2-rp input[type=range]'); if(r) r.value=GD2_RP.i; } else if(bar!==false){ const b=view.querySelector('.gd2-rp'); if(b) b.outerHTML=gd2RpBarHTML(); }
  gd2RzTick(st.g, gd2Us(g), st.S, GD2_RP.paused); gd2SheetRefresh(); }
function gd2RpSched(){ clearTimeout(GD2_RP.timer); GD2_RP.timer=0; if(GD2_RP.paused||!GD2_RP.full||!gd2RpActive()) return;
  GD2_RP.timer=setTimeout(()=>{ GD2_RP.timer=0; if(!gd2RpActive()) return; const n=GD2_RP.full.plays.length; if(GD2_RP.i>=n-1){ GD2_RP.paused=true; gd2RpDraw(); return; } GD2_RP.i++; gd2RpDraw('tick'); gd2RpSched(); }, Math.round(2500/GD2_RP.speed)); }
document.addEventListener('click',e=>{ const b=e.target.closest&&e.target.closest('.gd2-rp [data-rp]'); if(!b||!GD2_RP.full) return; const k=b.dataset.rp, n=GD2_RP.full.plays.length;
  if(k==='prev'||k==='next'){ GD2_RP.paused=true; GD2_RP.i=Math.max(0,Math.min(n-1,GD2_RP.i+(k==='next'?1:-1))); }
  else if(k==='play'){ GD2_RP.paused=!GD2_RP.paused; if(!GD2_RP.paused&&GD2_RP.i>=n-1) GD2_RP.i=0; }
  else { GD2_RP.speed=+k; GD2_RP.paused=false; }
  gd2RpDraw(); gd2RpSched(); });
document.addEventListener('input',e=>{ const r=e.target; if(!r.closest||!r.closest('.gd2-rp')||r.type!=='range'||!GD2_RP.full) return; GD2_RP.i=+r.value; gd2RpDraw(false); gd2RpSched(); });
window.addEventListener('hashchange',()=>{ if(!gd2RpActive()){ clearTimeout(GD2_RP.timer); GD2_RP.timer=0; } });
function gd2RpMenuHTML(us){ const gs=(teamGames[us]||[]).filter(x=>x.played&&espnIdOf(x)).slice().reverse(); if(!gs.length) return '';
  return '<details class="gd2-rpm"><summary class="btn">&#9198; Replay a game</summary><div class="gd2-rpl">'+gs.map(x=>{ const home=x.home===us, opp=home?x.away:x.home, mine=home?x.hs:x.as, theirs=home?x.as:x.hs; return '<a href="#/gameday/'+enc(x.id)+'/replay"><span>'+(home?'vs ':'at ')+esc(tshort(opp))+'</span><span class="mini">'+(mine>theirs?'W':'L')+' '+mine+'-'+theirs+' · '+esc(fmtDate(x.date,true))+'</span></a>'; }).join('')+'</div></details>'; }
/* bowl and Playoff games on Game Day: built from BOWLS into their own map (POSTG), never into G/GI/teamGames, so records,
   ratings and the season sims are untouched; dates and kickoffs are Eastern like every other game in the data */
const POSTG={}, POST_EID={}; let POSTG_N=-1;
const GD2_ET=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'numeric',minute:'2-digit',hour12:true});
function gd2PostGame(b){ const d=new Date(b.iso); if(!b.id||isNaN(d)) return null; const P={}; GD2_ET.formatToParts(d).forEach(x=>{ P[x.type]=x.value; });
  const away=b.away?norm(b.away):'TBD', home=b.home?norm(b.home):'TBD'; const st=team(home).stadium||'';
  const firstRound=/first round/i.test(b.name||'')&&!!b.venue&&!!st&&(st.toLowerCase().indexOf(b.venue.toLowerCase())>=0||b.venue.toLowerCase().indexOf(st.toLowerCase())>=0);
  return {id:'post-'+b.id, eid:b.id, post:true, postName:b.name||'Bowl game', postSite:[b.venue,b.city].filter(Boolean).join(', '), date:P.year+'-'+P.month+'-'+P.day, time:P.hour+':'+P.minute+' '+P.dayPeriod, kt:P.hour+':'+P.minute+' '+P.dayPeriod,
    away, home, tbd:away==='TBD'?'away':home==='TBD'?'home':undefined, neutral:!firstRound, spread:b.spread, total:b.total, tv:b.tv||'', week:99, level:'FBS', played:b.st==='FINAL'&&b.as!=null, live:false, as:b.as, hs:b.hs, status:b.st||''}; }
function gd2PostInit(){ if(POSTG_N===BOWLS.length) return; POSTG_N=BOWLS.length; BOWLS.forEach(b=>{ const g=gd2PostGame(b); if(!g) return; const old=POSTG[g.id]; if(old){ if(old.away==='TBD'&&g.away!=='TBD') old.away=g.away; if(old.home==='TBD'&&g.home!=='TBD') old.home=g.home; old.tbd=old.away==='TBD'?'away':old.home==='TBD'?'home':undefined; return; } POSTG[g.id]=g; POST_EID[g.eid]=g; LIVE.ids[g.id]=g.eid; }); }
function gd2Game(id){ if(!id) return null; if(GI[id]) return GI[id]; if(/^post-/.test(id)){ gd2PostInit(); return POSTG[id]||null; } return null; }
/* us in a bowl or Playoff game: live, else the next one, else the last one played (it stays on that final until the next appears) */
function gd2PostFor(name){ gd2PostInit(); const ps=Object.values(POSTG).filter(g=>g.home===name||g.away===name).sort((x,y)=>(kickMs(x)||0)-(kickMs(y)||0)); if(!ps.length) return null;
  return ps.find(g=>g.live)||ps.find(g=>!g.played)||ps.filter(g=>g.played).pop()||null; }
function gd2PostWindow(){ if(!BOWLS.length) return false; const ts=BOWLS.map(b=>Date.parse(b.iso)).filter(isFinite); if(!ts.length) return false; const now=Date.now(); return now>=Math.min(...ts)-36*3600e3&&now<=Math.max(...ts)+36*3600e3; }
function gd2PostApply(e){ gd2PostInit(); const g=POST_EID[e.id]; if(!g) return null; let changed=false; const nm=t=>t&&t.n&&!/^tbd$/i.test(t.n)?norm(t.n):'';
  if(g.away==='TBD'&&nm(e.away)){ g.away=nm(e.away); changed=true; } if(g.home==='TBD'&&nm(e.home)){ g.home=nm(e.home); changed=true; } if(changed) g.tbd=g.away==='TBD'?'away':g.home==='TBD'?'home':undefined;
  if(e.away.ab) g.abA=e.away.ab; if(e.home.ab) g.abH=e.home.ab; const as=+e.away.s, hs=+e.home.s;
  if(e.st==='FINAL'){ if(!g.played||g.as!==as||g.hs!==hs||g.live){ g.as=as; g.hs=hs; g.played=true; g.live=false; g.status='FINAL'; changed=true; } g.clk=''; }
  else if(LIVE_ST[e.st]||(e.st==='DELAYED'&&e.per>0)){ const ls=liveStatus(e), off=ls.brk==='half'||ls.brk==='end'; if(!g.live||g.as!==as||g.hs!==hs||g.clk!==ls.clk||g.last!==(e.last||'')) changed=true;
    g.as=as; g.hs=hs; g.live=true; g.played=false; g.status=e.st; g.clk=ls.clk; g.brk=ls.brk; g.per=e.per; g.pos=off?'':(e.pos&&e.pos===e.home.id?'home':(e.pos&&e.pos===e.away.id?'away':'')); g.dd=off?'':(e.dd||''); g.last=e.last||''; g.rz=!off&&!!e.rz; g.to=e.to||null; }
  return changed?g:null; }
{ const _p=gdPick; gdPick=function(name){ const gs=teamGames[name]||[]; const live=gs.find(g=>g.live); if(live) return live; const now=Date.now();
    const soon=gs.some(g=>{ if(g.played) return false; const k=kickMs(g); return k!=null&&k-now<36*3600e3&&now-k<6*3600e3; }); if(!soon){ const P=gd2PostFor(name); if(P) return P; } return _p(name); }; }
{ const _n=liveNext; liveNext=function(){ const v=_n(); if(!gd2PostWindow()) return v; gd2PostInit(); const now=Date.now(), ps=Object.values(POSTG); if(ps.some(g=>g.live)) return 30e3;
    if(ps.some(g=>{ if(g.played) return false; const k=kickMs(g); return k!=null&&k-now<45*60e3&&now-k<4.5*3600e3; })) return Math.min(v,90e3); return v; }; }
const GD2_TEST=/[?&]gdtest=1/.test(location.search);
if(GD2_TEST) window.__gd2={gd2ParseDD,gd2YtE,gd2LTG,gd2WinUs,gd2Swing,gd2StakesLine,poll:()=>livePoll(true),GI:GI,pwKey:pwKey,pwReset:()=>{ pwGet.mem={}; },rerender:()=>rerenderQuiet(),gd2ReplayState,rpState:()=>({i:GD2_RP.i,speed:GD2_RP.speed,timer:GD2_RP.timer,paused:GD2_RP.paused}),liveSum:id=>LIVE.sum[id]||null,BOWLS:BOWLS,hasSum:()=>{ const g=gd2SheetG(); return !!(g&&LIVE.sum[g.id]); },byu:()=>(teamGames.BYU||[]).map(g=>({id:g.id,week:g.week,played:!!g.played,live:!!g.live,time:kick(g)}))};
function renderGameday(id){ setNav('gameday'); if(gd2RpRender(id)) return; let g=id&&gd2Game(id);
  if(!g){ g=gdPick('BYU'); if(!g){ view.innerHTML='<div class="note">No BYU game on the schedule.</div>'; return; } try{ history.replaceState(history.state,'','#/gameday/'+enc(g.id)); }catch(e){} }
  const a=team(g.away), h=team(g.home); const us=[g.home,g.away].indexOf('BYU')>=0?'BYU':(SETTINGS.fav&&[g.home,g.away].indexOf(SETTINGS.fav)>=0?SETTINGS.fav:g.home); const them=us===g.home?a:h; const on=g.live||g.played; const A=ARTICLES[g.id];
  let html=(g.post?backBar('#/bowls','<a href="#/bowls">Bowls</a> · '+esc(g.postName)):backBar('#/game/'+enc(g.id),'<a href="#/game/'+enc(g.id)+'">Game page</a> · Week '+g.week))+'<div class="eyebrow" style="margin:6px 0 0">Game day'+(g.live?' · updates every 30 seconds':'')+'</div>'+gd2TopHTML(g,LIVE.sum[g.id],us);
  html+='<div class="gd-links"><a class="btn" href="'+(g.post?'#/bowls':'#/game/'+enc(g.id))+'">'+(g.post?'Bowl schedule':A?(g.played&&A.recap?'Read the recap':'Read the preview'):'Full game page')+'</a>'+(typeof hlLink==='function'&&hlLink(g)?'<a class="btn primary" href="'+esc(hlLink(g))+'" target="_blank" rel="noopener">&#9654; Highlights</a>':'')+(team(us).level==='FBS'?'<a class="btn" href="#/scenarios/'+enc(us)+'">What has to happen</a>':'')+gd2RpMenuHTML(us)+'</div>';
  html+=woHTML(g);
  if(on){ html+='<div class="grid gside" style="margin-top:14px"><div class="gmain">'+gdDrives(g)+'</div><div class="gd-col">'+gdTeamStats(g)+gdLeaders(g)+gdStakes(g,us)+'</div></div>'; }
  else html+='<div style="margin-top:14px">'+gdStakes(g,us)+'</div>';
  html+='<div class="grid g2" style="margin-top:14px">'+gdMatchups(g,us)+'<div class="card"><div class="hd"><h3>Players to watch</h3><span class="mini">season leaders</span></div><div class="bd grid g2" style="gap:10px">'+[a,h].map(t=>t.other||t.tbd?'':'<div><div class="mini" style="font-weight:700;margin-bottom:2px">'+esc(tshort(t.name))+'</div>'+gdStars(t.name)+'</div>').join('')+'</div></div></div>';
  if(!on) html+='<div style="margin-top:14px">'+gdDrives(g)+'</div>';
  html+='<div style="margin-top:14px">'+injuryCardHTML(g)+'</div>';
  view.innerHTML='<h1 class="jsh-vh">'+esc(team(us).disp)+' game day: '+esc(a.disp)+' at '+esc(h.disp)+'</h1>'+html; gdWake(!!g.live); if(on) gdEnsure(g); }
/* patch118: the BYU photo wallpaper (patch99/100) is gone - BYU and neutral pages are themed by applyPageTheme */
/* patch104: BYU Uni Watch - the uniform combo for each game, drawn, on game pages, the game-day screen and the team page */
const UW = loadJSON('d-uniwatch') || {games:[]};
const UW_C = {royal:'#0062B8', navy:'#002E5D', white:'#FFFFFF'};
const UW_N = {royal:'royal', navy:'navy', white:'white'};
function uwFor(g){ if(!g||(g.home!=='BYU'&&g.away!=='BYU')) return null; return (UW.games||[]).find(x=>x.date===g.date)||null; }
function uwGame(x){ return G.find(g=>g.date===x.date&&(g.home==='BYU'||g.away==='BYU'))||null; }
/* the combo, drawn: helmet (with facemask) over jersey over pants */
function uwSVG(x, cls){ const c=k=>UW_C[k]||'#8a94a0'; const H=c(x.h), F=x.fm?c(x.fm):(x.h==='white'?'#C9D3E0':H), J=c(x.j), P=c(x.p);
  const on=k=>k==='white'?(x.trim?c(x.trim):'#0062B8'):'#FFFFFF'; const edge='rgba(0,0,0,.28)';
  return '<svg class="uw-svg '+(cls||'')+'" viewBox="0 0 120 230" aria-hidden="true">'
    +'<g><path d="M26 44 C26 18 46 6 66 6 C88 6 102 20 102 42 L102 50 L80 54 L74 62 L40 62 C32 58 26 52 26 44 Z" fill="'+H+'" stroke="'+edge+'" stroke-width="1.5"/>'
    +'<path d="M60 8 C58 24 58 40 62 60" stroke="'+on(x.h)+'" stroke-width="5" fill="none" opacity=".9"/>'
    +'<ellipse cx="44" cy="38" rx="9" ry="7" fill="'+on(x.h)+'" opacity=".95"/><text x="44" y="42" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="10" fill="'+H+'">Y</text>'
    +'<path d="M100 40 L114 42 M100 50 L114 54 M104 40 L106 62 M112 42 L110 60 M88 56 L108 62" stroke="'+F+'" stroke-width="3.2" stroke-linecap="round" fill="none"/></g>'
    +'<g transform="translate(0 70)"><path d="M30 4 L46 0 C50 10 70 10 74 0 L90 4 L112 22 L100 40 L90 34 L90 86 L30 86 L30 34 L20 40 L8 22 Z" fill="'+J+'" stroke="'+edge+'" stroke-width="1.5"/>'
    +'<path d="M46 0 C50 10 70 10 74 0" stroke="'+on(x.j)+'" stroke-width="3" fill="none"/><path d="M8 22 L20 40 M112 22 L100 40" stroke="'+on(x.j)+'" stroke-width="4"/>'
    +'<text x="60" y="64" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="28" fill="'+on(x.j)+'">Y</text></g>'
    +'<g transform="translate(0 162)"><path d="M32 0 L88 0 L92 62 L66 62 L60 22 L54 62 L28 62 Z" fill="'+P+'" stroke="'+edge+'" stroke-width="1.5"/>'
    +'<path d="M34 4 L30 58 M86 4 L90 58" stroke="'+on(x.p)+'" stroke-width="3.5"/></g></svg>'; }
function uwText(x){ return x.desc||((UW_N[x.h]||x.h)+' helmet, '+(UW_N[x.j]||x.j)+' jersey, '+(UW_N[x.p]||x.p)+' pants'); }
function uwCardHTML(g){ const x=uwFor(g); const opp=g&&team(g.home==='BYU'?g.away:g.home);
  if(!x){ if(!g||g.played||!(g.home==='BYU'||g.away==='BYU')) return ''; return '<div class="uw-card uw-wait"><div class="uw-pic uw-q">?</div><div class="uw-body"><div class="uw-eb">Uni Watch</div><div class="uw-t">Combo not posted yet</div><div class="mini">BYU usually shows the uniform early in game week. It shows up here as soon as it’s out.</div></div></div>'; }
  return '<a class="uw-card" href="#/team/BYU">'+'<div class="uw-pic">'+uwSVG(x)+'</div><div class="uw-body"><div class="uw-eb">Uni Watch'+(x.first?' <span class="pill gold">First-time combo</span>':'')+'</div><div class="uw-t">'+(x.name?esc(x.name)+' · ':'')+esc(uwText(x))+'</div>'
    +(x.note?'<div class="mini">'+esc(x.note)+'</div>':'')+'<div class="uw-swatch">'+[['Helmet',x.h],['Facemask',x.fm],['Jersey',x.j],['Pants',x.p]].filter(k=>k[1]).map(k=>'<span><i style="background:'+UW_C[k[1]]+'"></i>'+k[0]+' <b>'+esc(UW_N[k[1]]||k[1])+'</b></span>').join('')+'</div>'
    +'<div class="mini dim">'+(opp?(g.home==='BYU'?'vs ':'at ')+esc(opp.disp)+' · ':'')+'source: '+esc(x.src||'BYU Football')+' · every BYU combo this season ›</div></div></a>'; }
function uwSeasonHTML(){ const L=(UW.games||[]); if(!L.length) return ''; const rec={}; let tiles='';
  L.forEach(x=>{ const g=uwGame(x); let res=''; if(g&&g.played){ const us=g.home==='BYU'?g.hs:g.as, th=g.home==='BYU'?g.as:g.hs; const w=us>th; res=(w?'W ':'L ')+us+'-'+th; const r=rec[x.j]||(rec[x.j]={w:0,l:0}); w?r.w++:r.l++; }
    tiles+='<a class="uw-tile" href="'+(g?'#/game/'+enc(g.id):'#/team/BYU')+'" title="'+esc(uwText(x))+'">'+uwSVG(x,'sm')+'<div class="uw-tl"><b>'+(g&&g.home==='BYU'?'vs ':'at ')+esc(x.opp)+'</b><span class="dim">'+esc(fmtDate(x.date,false))+'</span>'+(res?'<span class="'+(res[0]==='W'?'pos':'neg')+'">'+res+'</span>':'<span class="dim">upcoming</span>')+(x.first?'<span class="pill gold">new</span>':'')+'</div></a>'; });
  const recs=Object.keys(rec).map(k=>'<span><i style="background:'+UW_C[k]+'"></i>'+esc(UW_N[k]||k)+' jersey <b>'+rec[k].w+'-'+rec[k].l+'</b></span>').join('');
  return '<div class="sec" id="uw"><h2>Uni Watch</h2><span class="muted">every combo BYU has worn in '+(UW.season||'')+(recs?' · record by jersey':'')+'</span></div><div class="card"><div class="bd"><div class="uw-swatch" style="margin:0 0 10px">'+recs+'</div><div class="uw-strip">'+tiles+'</div><div class="mini dim" style="margin-top:8px">Combos from BYU Football’s game-week posts as reported by KSL Sports and the Deseret News. New ones are added when BYU posts them.</div></div></div>'; }
/* Uni Watch removed from the pages 2026-12-03 (Jamo: "Remove the Uniform watch option"); its scheduled tasks are paused. The uw* functions below are no longer called. */
/* patch105: the "All games / vs P4 only" switch on a team's Season stats */
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('.p4seg button[data-p4]'); if(!b) return; STATS_P4=b.dataset.p4==='1'; const m=(location.hash||'').match(/^#\/team\/([^\/#?]+)/); if(!m) return; renderTeam(dec(m[1])); const el=document.getElementById('s-stats'); if(el) el.scrollIntoView({block:'start'}); window.scrollBy(0,-120); });
/* patch106: Jamo's game predictions (see patch106.pl) */
const PK_API = (/(^|\.)djgolding\.com$/.test(location.hostname)) ? '/api/picks' : 'https://djgolding.com/api/picks';
const PK_MINE = ['BYU','Weber State'];
const PK_CACHE = {};
function pkMine(g){ if(!g) return null; const m=PK_MINE.concat(SETTINGS.fav?[SETTINGS.fav]:[]); return m.find(n=>g.home===n||g.away===n)||null; }
const PK_TEAM = [['pts','Points',14,12],['yds','Total yards',150,5],['pass','Passing yards',100,4],['rush','Rushing yards',100,4],['to','Turnovers',2,3],['sacks','Sacks',3,2],['fd','First downs',8,2]];
/* what actually happened, from the score and the box score */
function pkActual(g){ const b=boxFor(g); const A={a:{pts:g.as,yds:null},h:{pts:g.hs}}; if(!b) return {A, box:false};
  ['A','H'].forEach(sd=>{ const ts=b.team[sd]||{}; const o=A[sd==='A'?'a':'h']; o.yds=bnum(ts.totalYards); o.pass=bnum(ts.netPassingYards); o.rush=bnum(ts.rushingYards); o.to=bnum(ts.turnovers); o.fd=bnum(ts.firstDowns); o.sacks=sideDef(b,sd).sacks; });
  const me=pkMine(g); const sd=b.home===me?'H':'A'; const P=b.players[sd]||{}; const L=c=>BOXL[c]||[]; const val=(c,p,lab)=>{ const i=L(c).indexOf(lab); return i<0?0:bnum(p.s[i]); };
  const top=(c,lab)=>(P[c]||[]).slice().sort((x,y)=>val(c,y,lab)-val(c,x,lab))[0]||null;
  const qb=top('passing','YDS'), ru=top('rushing','YDS'), re=top('receiving','YDS'), tk=top('defensive','TOT');
  return {A, box:true, qbYds:qb?val('passing',qb,'YDS'):null, qbTd:qb?val('passing',qb,'TD'):null, rusher:ru&&ru.n, rushYds:ru?val('rushing',ru,'YDS'):null, receiver:re&&re.n, recYds:re?val('receiving',re,'YDS'):null, tackler:tk&&tk.n, tackles:tk?val('defensive',tk,'TOT'):null}; }
const pkClose = (p, a, tol, w) => (p==null||p===''||a==null) ? null : Math.max(0, 1-Math.abs(+p-a)/tol)*w;
const pkSame = (p, a) => !!p && !!a && dkey(p).replace(/[^a-z]/g,'')===dkey(a).replace(/[^a-z]/g,'');
function pkGrade(g, P){ const X=pkActual(g); const rows=[]; let got=0, max=0; const add=(label,mine,act,pts,w)=>{ if(pts==null) return; rows.push({label,mine,act,pts,w}); got+=pts; max+=w; };
  const a=team(g.away), h=team(g.home); const pw=(+P.h.pts>+P.a.pts)?'h':'a', aw=g.hs>g.as?'h':'a'; add('Winner', esc(tshort((pw==='h'?h:a).name)), esc(tshort((aw==='h'?h:a).name)), pw===aw?15:0, 15);
  PK_TEAM.forEach(([k,lab,tol,w])=>{ ['a','h'].forEach(sd=>{ if(k!=='pts'&&!X.box) return; add(esc(tshort((sd==='a'?a:h).name))+' '+lab.toLowerCase(), P[sd][k], X.A[sd][k], pkClose(P[sd][k], X.A[sd][k], tol, w), w); }); });
  if(X.box){ const M=P.me||{}; add('QB passing yards', M.qbYds, X.qbYds, pkClose(M.qbYds, X.qbYds, 100, 5), 5); add('QB passing TDs', M.qbTd, X.qbTd, M.qbTd===''||M.qbTd==null?null:(+M.qbTd===X.qbTd?3:Math.abs(+M.qbTd-X.qbTd)===1?1.5:0), 3);
    if(M.rusher) add('Leading rusher', esc(M.rusher)+(M.rushYds?' · '+M.rushYds:''), esc(X.rusher||'—')+' · '+X.rushYds, (pkSame(M.rusher,X.rusher)?4:0)+(pkClose(M.rushYds,X.rushYds,50,3)||0), 7);
    if(M.receiver) add('Leading receiver', esc(M.receiver)+(M.recYds?' · '+M.recYds:''), esc(X.receiver||'—')+' · '+X.recYds, (pkSame(M.receiver,X.receiver)?4:0)+(pkClose(M.recYds,X.recYds,50,3)||0), 7);
    if(M.tackler) add('Top tackler', esc(M.tackler)+(M.tackles?' · '+M.tackles:''), esc(X.tackler||'—')+' · '+X.tackles, (pkSame(M.tackler,X.tackler)?3:0)+(pkClose(M.tackles,X.tackles,4,2)||0), 5); }
  const pct=max?got/max:0; const letter=pct>=.9?'A':pct>=.8?'B':pct>=.7?'C':pct>=.6?'D':'F'; return {rows, got, max, pct, letter, box:X.box}; }
function pkLean(g, P){ const a=+P.a.pts, h=+P.h.pts; if(!(a>=0&&h>=0)||P.a.pts===''||P.h.pts==='') return ''; const A=team(g.away), H=team(g.home); const win=h>a?H:a>h?A:null; const bits=[win?esc(tshort(win.name))+' by '+Math.abs(h-a):'A tie (overtime!)', 'total '+(a+h)];
  if(g.spread!=null){ const cover=(h-a)+g.spread; bits.push(cover>0?esc(tshort(H.name))+' covers '+spreadOf(g.spread):cover<0?esc(tshort(A.name))+' covers '+spreadOf(-g.spread):'a push on the spread'); }
  if(g.total!=null) bits.push((a+h)>g.total?'over '+g.total:(a+h)<g.total?'under '+g.total:'push on '+g.total); return bits.join(' · '); }
const spreadOf = v => (v>0?'+':'')+v;
function pkOptions(team, cat, lab){ const sb=seasonBox(team); const L=BOXL[cat]||[]; const i=L.indexOf(lab); return Object.values(sb.players).filter(e=>e.cat===cat).sort((x,y)=>(y.s[i]||0)-(x.s[i]||0)).slice(0,10).map(e=>'<option value="'+esc(e.n)+'">').join(''); }
function pkNum(name, val, ph){ return '<input class="pk-in" type="number" inputmode="numeric" min="0" max="999" name="'+name+'" value="'+(val==null?'':esc(String(val)))+'" placeholder="'+(ph||'')+'">'; }
function pkFormHTML(g, P, me){ const a=team(g.away), h=team(g.home); P=P||{a:{},h:{},me:{}}; const M=P.me||{};
  const row=(k,lab)=>'<tr><td>'+lab+'</td><td>'+pkNum('a.'+k,P.a[k])+'</td><td>'+pkNum('h.'+k,P.h[k])+'</td></tr>';
  return '<form class="pk-form" data-game="'+esc(g.id)+'"><table class="pk-tbl"><thead><tr><th></th><th>'+esc(tshort(a.name))+'</th><th>'+esc(tshort(h.name))+'</th></tr></thead><tbody>'+PK_TEAM.map(([k,lab])=>row(k,lab)).join('')+'</tbody></table>'
    +'<div class="pk-lean" aria-live="polite">'+pkLean(g,P)+'</div>'
    +'<div class="pk-grid"><label>'+esc(tshort(me))+' QB passing yards'+pkNum('me.qbYds',M.qbYds)+'</label><label>QB passing TDs'+pkNum('me.qbTd',M.qbTd)+'</label>'
    +'<label>Leading rusher<input class="pk-txt" name="me.rusher" list="pk-ru" value="'+esc(M.rusher||'')+'"></label><label>his yards'+pkNum('me.rushYds',M.rushYds)+'</label>'
    +'<label>Leading receiver<input class="pk-txt" name="me.receiver" list="pk-re" value="'+esc(M.receiver||'')+'"></label><label>his yards'+pkNum('me.recYds',M.recYds)+'</label>'
    +'<label>Top tackler<input class="pk-txt" name="me.tackler" list="pk-tk" value="'+esc(M.tackler||'')+'"></label><label>tackles'+pkNum('me.tackles',M.tackles)+'</label>'
    +'<label>Game ball<input class="pk-txt" name="me.ball" value="'+esc(M.ball||'')+'" placeholder="who wins it for us?"></label>'
    +'<label>Confidence<select name="me.conf">'+['','Coin flip','Feeling good','Lock it in','Bet the house'].map(o=>'<option'+(M.conf===o?' selected':'')+'>'+o+'</option>').join('')+'</select></label></div>'
    +'<datalist id="pk-ru">'+pkOptions(me,'rushing','YDS')+'</datalist><datalist id="pk-re">'+pkOptions(me,'receiving','YDS')+'</datalist><datalist id="pk-tk">'+pkOptions(me,'defensive','TOT')+'</datalist>'
    +'<div class="pk-actions"><button class="btn primary" type="submit">Save my prediction</button><span class="pk-msg mini"></span></div></form>'; }
function pkReadForm(f){ const P={a:{},h:{},me:{}}; f.querySelectorAll('[name]').forEach(el=>{ const [sd,k]=el.name.split('.'); const v=el.value.trim(); P[sd][k]=el.type==='number'?(v===''?'':+v):v; }); return P; }
function pkGradeHTML(g, rec){ const G2=pkGrade(g, rec.pick); const P=rec.pick;
  return '<div class="pk-score"><div class="pk-big">'+G2.letter+'</div><div><div class="uw-t">'+Math.round(G2.got)+' of '+G2.max+' points ('+Math.round(G2.pct*100)+'%)</div><div class="mini">You had '+esc(tshort(team(g.away).name))+' '+P.a.pts+', '+esc(tshort(team(g.home).name))+' '+P.h.pts+'. Final: '+g.as+'-'+g.hs+'.'+(G2.box?'':' Yardage grades wait for the box score.')+(P.me&&P.me.ball?' Game ball: '+esc(P.me.ball)+'.':'')+'</div></div></div>'
    +'<table class="tbl pk-res"><thead><tr><th>Pick</th><th class="r">You</th><th class="r">Actual</th><th class="r">Points</th></tr></thead><tbody>'+G2.rows.map(r=>'<tr><td>'+r.label+'</td><td class="r">'+(r.mine===''||r.mine==null?'—':r.mine)+'</td><td class="r">'+(r.act==null?'—':r.act)+'</td><td class="r '+(r.pts>=r.w*.8?'pos':r.pts<=r.w*.2?'neg':'')+'">'+num1(r.pts)+' / '+r.w+'</td></tr>').join('')+'</tbody></table>'; }
function pkCardHTML(g, rec){ const me=pkMine(g); if(!me) return ''; const k=kickMs(g); const locked=g.played||g.live||(k!=null&&Date.now()>k);
  let body; if(g.played&&rec) body=pkGradeHTML(g, rec); else if(locked) body=rec?'<div class="mini">Locked at kickoff. You had '+esc(tshort(team(g.away).name))+' '+rec.pick.a.pts+', '+esc(tshort(team(g.home).name))+' '+rec.pick.h.pts+'. The grade shows up after the final.</div>':'<div class="mini">No prediction was saved before kickoff.</div>'; else body=pkFormHTML(g, rec&&rec.pick, me);
  return '<div class="card pk-card" id="pk"><div class="hd"><h3>Your prediction</h3><span class="mini">'+(rec?'saved '+new Date(rec.savedAt).toLocaleString([], {weekday:'short', hour:'numeric', minute:'2-digit'}):locked?'':'locks at kickoff')+'</span></div><div class="bd">'+body+'</div></div>'; }
async function pkLoad(id){ if(PK_CACHE[id]!==undefined) return PK_CACHE[id]; try{ const r=await fetch(PK_API+'?game='+encodeURIComponent(id)); const j=await r.json(); PK_CACHE[id]=j.pick||null; PK_CACHE._pinSet=j.pinSet; }catch(e){ PK_CACHE[id]=null; } return PK_CACHE[id]; }
function pkMount(g){ if(!pkMine(g)) return; const place=()=>{ const old=document.getElementById('pk'); if(old) old.remove(); const bot=view.querySelector('.gbot'); if(bot){ bot.insertAdjacentHTML('beforeend', pkCardHTML(g, PK_CACHE[g.id])); return; } const at=view.querySelector('.uw-card')||view.querySelector('.ghead'); if(at) at.insertAdjacentHTML('afterend', pkCardHTML(g, PK_CACHE[g.id])); };
  if(PK_CACHE[g.id]!==undefined) place(); else pkLoad(g.id).then(()=>{ const m=(location.hash||'').match(/^#\/game\/([^\/#?]+)/); if(m&&dec(m[1])===g.id) place(); }); }
document.addEventListener('input', e=>{ const f=e.target.closest&&e.target.closest('.pk-form'); if(!f) return; const g=GI[f.dataset.game]; const el=f.querySelector('.pk-lean'); if(g&&el) el.innerHTML=pkLean(g, pkReadForm(f)); });
document.addEventListener('submit', async e=>{ const f=e.target.closest&&e.target.closest('.pk-form'); if(!f) return; e.preventDefault(); const g=GI[f.dataset.game]; if(!g) return; const msg=f.querySelector('.pk-msg'); const P=pkReadForm(f);
  if(P.a.pts===''||P.h.pts===''){ msg.textContent='Put in a score for both teams first.'; return; }
  let pin=''; try{ pin=localStorage.getItem('jsh-pin')||''; }catch(err){}
  if(!pin){ pin=(prompt(PK_CACHE._pinSet?'Enter your prediction PIN (4 to 8 digits):':'Pick a PIN for your predictions (4 to 8 digits). You’ll use it the first time on each device.')||'').trim(); if(!/^\d{4,8}$/.test(pin)){ msg.textContent='A PIN is 4 to 8 digits.'; return; } }
  msg.textContent='Saving…'; try{ const r=await fetch(PK_API, {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({game:g.id, pin, kick:kickMs(g), pick:P})}); const j=await r.json();
    if(!r.ok){ if(j.error==='pin'){ try{ localStorage.removeItem('jsh-pin'); }catch(err){} } msg.textContent=j.message||'Couldn’t save ('+(j.error||r.status)+').'; return; }
    try{ localStorage.setItem('jsh-pin', pin); }catch(err){} PK_CACHE[g.id]={pick:P, savedAt:j.savedAt, kick:kickMs(g)}; PK_CACHE._pinSet=true; msg.textContent='Saved. You can change it until kickoff.'; const hd=document.querySelector('#pk .hd .mini'); if(hd) hd.textContent='saved just now'; }
  catch(err){ msg.textContent='Couldn’t reach the server. Try again in a minute.'; } });
/* BYU's team page: every graded prediction this season */
async function pkSeasonMount(name){ let list=[]; try{ const r=await fetch(PK_API+'?list=1'); list=(await r.json()).picks||[]; }catch(e){ return; }
  const rows=list.map(x=>({x, g:GI[x.game]})).filter(o=>o.g&&(o.g.home===name||o.g.away===name)).sort((p,q)=>p.g.date<q.g.date?-1:1); if(!rows.length) return; if(!/^#\/team\//.test(location.hash||'')) return;
  let sum=0, n=0; const tr=rows.map(({x,g})=>{ const opp=team(g.home===name?g.away:g.home); let grade='<span class="dim">'+(g.played?'—':'upcoming')+'</span>'; if(g.played){ const G2=pkGrade(g, x.pick); sum+=G2.pct; n++; grade='<b>'+G2.letter+'</b> '+Math.round(G2.pct*100)+'%'; }
    return '<tr class="click" data-href="#/game/'+enc(g.id)+'"><td>'+esc(fmtDate(g.date))+'</td><td>'+(g.home===name?'vs ':'at ')+esc(tshort(opp.name))+'</td><td class="r">'+x.pick.a.pts+'-'+x.pick.h.pts+'</td><td class="r">'+(g.played?g.as+'-'+g.hs:'')+'</td><td class="r">'+grade+'</td></tr>'; }).join('');
  const html='<div class="sec" id="pk-season"><h2>Your predictions</h2><span class="muted">'+(n?'average '+Math.round(sum/n*100)+'% over '+n+' graded game'+(n>1?'s':''):'graded after each final')+'</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th>Date</th><th>Game</th><th class="r">You had</th><th class="r">Final</th><th class="r">Grade</th></tr></thead><tbody>'+tr+'</tbody></table></div>';
  const old=document.getElementById('pk-season'); if(old){ old.nextElementSibling&&old.nextElementSibling.remove(); old.remove(); } const at=document.getElementById('uw')||[...view.querySelectorAll('.sec h2')].map(h=>h.closest('.sec')).find(s=>/schedule/i.test(s.textContent)); if(at) at.insertAdjacentHTML('beforebegin', html); }
{ const _rg=renderGame; renderGame=function(id){ _rg(id); const g=GI[id]; if(g) pkMount(g); }; }
{ const _rt=renderTeam; renderTeam=function(name){ _rt(name); const n=norm(name||''); if(PK_MINE.indexOf(n)>=0) pkSeasonMount(n); }; }
/* patch107: Uni Watch with BYU Photo's real game photos, and Uni Watch + Your prediction together at the bottom of the game page */
const UNI_IMG = (/(^|\.)djgolding\.com$/.test(location.hostname)) ? '/cfb/img/uni/' : 'https://djgolding.com/cfb/img/uni/';
function uwPhotoOf(x){ if(x.photo) return {src:x.photo, own:true}; if(x.art) return {src:x.art, own:false, art:true}; /* BYU's own announcement graphic until the game photo exists (2026-11-10) */ const L=(UW.games||[]).filter(y=>y.photo&&y!==x);
  const m=L.filter(y=>y.h===x.h&&y.j===x.j&&y.p===x.p).pop()||L.filter(y=>y.h===x.h&&y.j===x.j).pop()||L.filter(y=>y.j===x.j).pop(); return m?{src:m.photo, own:false, from:m}:null; }
uwSVG = function(x, cls){ const p=uwPhotoOf(x); if(!p) return '<span class="uw-ph uw-none '+(cls||'')+'">?</span>';
  return '<img class="uw-ph '+(cls||'')+(p.art?' uw-art':p.own?'':' uw-borrow')+'" src="'+UNI_IMG+p.src+'" alt="'+esc(p.art?'BYU’s uniform announcement graphic for the '+x.opp+' game':p.own?'BYU in this combo vs '+x.opp:'BYU’s closest earlier look, vs '+p.from.opp)+'">'; };
function uwDiff(x, y){ const N={h:'helmet',fm:'facemask',j:'jersey',p:'pants'}; return ['h','fm','j','p'].filter(k=>x[k]&&y[k]&&x[k]!==y[k]).map(k=>'the '+N[k]+' is '+(UW_N[x[k]]||x[k])+' this time'); }
{ const _uc=uwCardHTML; uwCardHTML=function(g){ const h=_uc(g); const x=uwFor(g); if(!h||!x) return h; const p=uwPhotoOf(x); if(!p) return h;
  const line=p.art?'BYU’s own Gameday Threads graphic: tap it to see it full size. BYU Photo’s shot from this game takes its place after the game.':p.own?'Photo: BYU Photo':'Photo: the closest look BYU has worn, vs '+esc(p.from.opp)+' ('+esc(fmtDate(p.from.date,false))+')'+(uwDiff(x,p.from).length?'; '+uwDiff(x,p.from).join(', '):'')+'. BYU Photo’s shot from this game takes its place after the game.';
  return h.replace('<div class="mini dim">', '<div class="mini dim uw-cred">'+line+'</div><div class="mini dim">'); }; }
/* the announcement graphic on the Uni Watch card (2026-11-10, Jamo: "Show the BYU graphic on the Uni Watch card"): a game entry
   in byu_uniforms.json can carry "art" (BYU's own uniform graphic, images/uni/<date>-threads.jpg). Until the game photo exists
   it fills BYU's picture slot on the card uncropped (a 3:4 portrait), and a tap opens it full size (tap again or Esc closes). */
{ const st=document.createElement('style'); st.textContent=':root .uw-card .uw-pic:has(.uw-art){height:auto;aspect-ratio:900/1208}.uw-ph.uw-art{object-position:top}.uw-card .uw-ph.uw-art{cursor:zoom-in}#uw-zoom{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:16px;background:rgba(3,6,12,.92);cursor:zoom-out}#uw-zoom img{max-width:100%;max-height:100%;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.6)}'; document.head.appendChild(st);
  document.addEventListener('click', e=>{ const z=document.getElementById('uw-zoom'); if(z){ z.remove(); e.preventDefault(); e.stopPropagation(); return; } const im=e.target.closest&&e.target.closest('.uw-card img.uw-art'); if(!im) return; e.preventDefault(); e.stopPropagation(); const d=document.createElement('div'); d.id='uw-zoom'; d.setAttribute('role','dialog'); d.setAttribute('aria-label','BYU uniform graphic, full size'); const big=document.createElement('img'); big.src=im.getAttribute('src'); big.alt=im.getAttribute('alt')||''; d.appendChild(big); document.body.appendChild(d); }, true);
  document.addEventListener('keydown', e=>{ if(e.key==='Escape'){ const z=document.getElementById('uw-zoom'); if(z) z.remove(); } });
  window.addEventListener('hashchange', ()=>{ const z=document.getElementById('uw-zoom'); if(z) z.remove(); }); }
{ const _us=uwSeasonHTML; uwSeasonHTML=function(){ return _us().replace('New ones are added when BYU posts them.', 'New ones are added when BYU posts them. Photos: BYU Photo (byucougars.com game recaps); a faded tile is the closest earlier look until the game is played.'); }; }
{ const _rg=renderGame; renderGame=function(id){ _rg(id); const u=view.querySelector('.uw-card'), p=document.getElementById('pk'); let bot=view.querySelector('.gbot'); if(!bot){ bot=document.createElement('div'); bot.className='gbot'; view.append(bot); } if(u) bot.append(u); if(p) bot.append(p); }; }
/* patch124 (2026-11-05, Jamo: "For the Uni Watch for BYU, add the opponents uni side by side"): a game's entry can carry "o",
   what the opponent wore: {h, fm, j, p in the team's own color words, c: {color word: hex}, desc, src, photo}. The game card
   and the season strip on BYU's team page show the two side by side: the opponent's own game photo (images/uni/<date>-opp.jpg)
   when there is one, otherwise their combo drawn in the reported colors, and a "?" until it is known. */
const UW_OC = {white:'#FFFFFF', black:'#111418', gray:'#8A8D8F', grey:'#8A8D8F', silver:'#A7A9AC'};
const uwOc = (o, k) => !o[k] ? '' : (o.c&&o.c[o[k]]) || UW_OC[o[k]] || '#8a94a0';
function uwOppDraw(o){ const H=uwOc(o,'h'), F=o.fm?uwOc(o,'fm'):H, J=uwOc(o,'j')||'#8a94a0', P=uwOc(o,'p')||'#8a94a0';
  const on=hex=>{ const n=parseInt(String(hex).slice(1),16)||0; return ((n>>16)&255)*.299+((n>>8)&255)*.587+(n&255)*.114>165?'#1b1f24':'#FFFFFF'; }; const edge='rgba(0,0,0,.28)';
  return '<svg class="uw-osvg" viewBox="0 0 120 230" aria-hidden="true">'
    +(H?'<g><path d="M26 44 C26 18 46 6 66 6 C88 6 102 20 102 42 L102 50 L80 54 L74 62 L40 62 C32 58 26 52 26 44 Z" fill="'+H+'" stroke="'+edge+'" stroke-width="1.5"/><path d="M60 8 C58 24 58 40 62 60" stroke="'+on(H)+'" stroke-width="5" fill="none" opacity=".75"/>'
      +'<path d="M100 40 L114 42 M100 50 L114 54 M104 40 L106 62 M112 42 L110 60 M88 56 L108 62" stroke="'+F+'" stroke-width="3.2" stroke-linecap="round" fill="none"/></g>':'')
    +'<g transform="translate(0 70)"><path d="M30 4 L46 0 C50 10 70 10 74 0 L90 4 L112 22 L100 40 L90 34 L90 86 L30 86 L30 34 L20 40 L8 22 Z" fill="'+J+'" stroke="'+edge+'" stroke-width="1.5"/>'
    +'<path d="M46 0 C50 10 70 10 74 0" stroke="'+on(J)+'" stroke-width="3" fill="none"/><path d="M8 22 L20 40 M112 22 L100 40" stroke="'+on(J)+'" stroke-width="4"/></g>'
    +'<g transform="translate(0 162)"><path d="M32 0 L88 0 L92 62 L66 62 L60 22 L54 62 L28 62 Z" fill="'+P+'" stroke="'+edge+'" stroke-width="1.5"/><path d="M34 4 L30 58 M86 4 L90 58" stroke="'+on(P)+'" stroke-width="3.5"/></g></svg>'; }
function uwOppPic(x, cls){ const o=x&&x.o; if(!o||!(o.photo||o.j)) return '<span class="uw-ph uw-none '+(cls||'')+'" title="Not known yet">?</span>';
  if(o.photo) return '<img class="uw-ph '+(cls||'')+'" src="'+UNI_IMG+o.photo+'" alt="'+esc(x.opp+' in this game')+'">';
  return '<span class="uw-ph uw-drawn '+(cls||'')+'" title="Drawn from the reported colors">'+uwOppDraw(o)+'</span>'; }
function uwOppSw(o){ return '<div class="uw-swatch">'+[['Helmet',o.h],['Facemask',o.fm],['Jersey',o.j],['Pants',o.p]].filter(k=>k[1]).map(k=>'<span><i style="background:'+((o.c&&o.c[k[1]])||UW_OC[k[1]]||'#8a94a0')+'"></i>'+k[0]+' <b>'+esc(k[1])+'</b></span>').join('')+'</div>'; }
{ const _uc=uwCardHTML; uwCardHTML=function(g){ const h=_uc(g); const x=uwFor(g); if(!h||!x) return h;
  const a=h.indexOf('<div class="uw-pic">'), b=h.indexOf('</div><div class="uw-body">', a); if(a<0||b<0) return h;
  const o=x.o, nm=x.opp||'Opponent', fig=(pic,lbl)=>'<figure class="uw-side"><div class="uw-pic">'+pic+'</div><figcaption>'+esc(lbl)+'</figcaption></figure>';
  const pair='<div class="uw-pair">'+fig(h.slice(a+20,b),'BYU')+'<span class="uw-vs-t">vs</span>'+fig(uwOppPic(x),nm)+'</div>';
  let out=h.slice(0,a)+pair+h.slice(b+6); out=out.replace('<a class="uw-card"','<a class="uw-card uw-vs"').replace('<div class="uw-t">','<div class="uw-t"><span class="uw-who">BYU</span> ');
  const ob='<div class="uw-ob"><div class="uw-t2"><span class="uw-who">'+esc(nm)+'</span> '+(o&&(o.desc||o.j)?esc(o.desc||((o.h?o.h+' helmet, ':'')+o.j+' jersey'+(o.p?', '+o.p+' pants':''))):'<span class="dim">Not known yet. It shows up here once '+esc(nm)+' posts it or the game is played.</span>')+'</div>'
    +(o&&o.j?uwOppSw(o):'')+(o&&o.src?'<div class="mini dim">'+(o.photo?'Photo: '+esc(nm)+' Athletics · ':o.j?'Drawn from the reported colors · ':'')+'source: '+esc(o.src)+'</div>':'')+'</div>';
  const k=out.lastIndexOf('<div class="mini dim">'); return k<0?out:out.slice(0,k)+ob+out.slice(k); }; }
{ const _us=uwSeasonHTML; uwSeasonHTML=function(){ const L=UW.games||[]; let i=0;
  return _us().replace(/(<a class="uw-tile"[^>]*>)([\s\S]*?)(<div class="uw-tl">)/g, (m,a,img,c)=>{ const x=L[i++]; return a+'<div class="uw-tp">'+img+uwOppPic(x,'sm')+'</div>'+c; })
    .replace('every combo BYU has worn in', 'every combo BYU has worn, next to the opponent’s, in')
    .replace('a faded tile is the closest earlier look until the game is played.', 'a faded tile is the closest earlier look until the game is played. Opponents: their own game photo, or their combo drawn in the reported colors.'); }; }
/* patch108: reference numbers on the prediction card */
function pkAvgs(name){ const gs=G.filter(x=>x.played&&(x.home===name||x.away===name)); const o={g:gs.length, t:{}, o:{}}; if(!gs.length) return o;
  o.t.pts=gs.reduce((s,x)=>s+(x.home===name?x.hs:x.as),0)/gs.length; o.o.pts=gs.reduce((s,x)=>s+(x.home===name?x.as:x.hs),0)/gs.length;
  const sb=seasonBox(name); if(sb.g){ const d=v=>v/sb.g; Object.assign(o.t,{yds:d(sb.yds), pass:d(sb.pass), rush:d(sb.rush), to:d(sb.to), sacks:d(sb.sacksFor), fd:d(sb.fd)}); Object.assign(o.o,{yds:d(sb.aYds), pass:d(sb.aPass), rush:d(sb.aRush), to:d(sb.take), sacks:d(sb.sacksAg)}); o.bg=sb.g; }
  return o; }
const pkF = v => v==null||isNaN(v) ? '' : (Math.round(v*10)/10).toFixed(1);
function pkAvgHTML(R, Ro, k){ const a=R?pkF(R.t[k]):'', o=Ro?pkF(Ro.o[k]):''; if(!a&&!o) return ''; return '<span class="pk-avg">'+(a?'avg '+a:'')+(o?'<br>opp '+(k==='to'?'forces ':'allows ')+o:'')+'</span>'; }
function pkHint(me, k){ const sb=seasonBox(me); const map={qb:['passing','YDS',1], rusher:['rushing','YDS',3], receiver:['receiving','YDS',3], tackler:['defensive','TOT',3]}[k]; if(!map||!sb.g) return '';
  const L=BOXL[map[0]]||[]; const i=L.indexOf(map[1]), td=L.indexOf('TD'); const top=Object.values(sb.players).filter(e=>e.cat===map[0]&&e.g>0&&i>=0).sort((x,y)=>y.s[i]/y.g-x.s[i]/x.g).slice(0,map[2]); if(!top.length) return '';
  const last=n=>n.split(' ').slice(1).join(' ')||n;
  if(k==='qb'){ const e=top[0]; return '<span class="pk-hint">This season per game: '+esc(last(e.n))+' '+pkF(e.s[i]/e.g)+' yds'+(td>=0?', '+pkF(e.s[td]/e.g)+' TD':'')+'</span>'; }
  return '<span class="pk-hint">This season per game: '+top.map(e=>'<button type="button" class="pk-fill" data-fill="'+esc(e.n)+'">'+esc(last(e.n))+' '+pkF(e.s[i]/e.g)+'</button>').join(' ')+'</span>'; }
{ const _pf=pkFormHTML; pkFormHTML=function(g, P, me){ let h=_pf(g, P, me); const RA=pkAvgs(g.away), RH=pkAvgs(g.home);
  h=h.replace(/(<input class="pk-in"[^>]*name="([ah])\.(\w+)"[^>]*>)/g, (m0, inp, sd, k)=>inp+pkAvgHTML(sd==='a'?RA:RH, sd==='a'?RH:RA, k));
  h=h.replace(/(<input class="pk-in"[^>]*name="me\.qbYds"[^>]*>)/, (m0, inp)=>inp+pkHint(me,'qb'));
  h=h.replace(/(<input class="pk-txt"[^>]*name="me\.(rusher|receiver|tackler)"[^>]*>)/g, (m0, inp, k)=>inp+pkHint(me,k));
  const note=(RA.g||RH.g)?'<div class="pk-refnote">Under each box: that team’s average per game this season and what the other team allows per game (forces, for turnovers). Yardage averages count the games with a box score. Tap a player below to fill in his name.</div>':'';
  return h.replace('</tbody></table>', '</tbody></table>'+note); }; }
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('.pk-fill'); if(!b) return; const lb=b.closest('label'); const inp=lb&&lb.querySelector('input'); if(inp){ inp.value=b.dataset.fill; inp.dispatchEvent(new Event('input',{bubbles:true})); } });
/* patch109: the game-day jumbotron (see patch109.pl) */
const jfDig = (v, cls) => { v=String(v==null?'':v); return '<span class="jt-dig '+(cls||'')+'" data-ghost="'+'8'.repeat(Math.max(v.replace(/[^0-9]/g,'').length,1))+'">'+esc(v)+'</span>'; };
function jfClock(g){ if(g.played) return {per:'FINAL', clk:''}; const c=String(g.clk||''); let m=c.match(/^([\d:]+)\s*-\s*(.+)$/);
  const q=s=>s.replace(/^(\d)(st|nd|rd|th)$/i,'Q$1').toUpperCase(); if(m) return {per:q(m[2]), clk:m[1]}; if(/half/i.test(c)) return {per:'HALF', clk:'0:00'}; m=c.match(/end of (\w+)/i); if(m) return {per:'END '+q(m[1]), clk:'0:00'}; return {per:(c||'LIVE').toUpperCase().slice(0,10), clk:''}; }
function jfDown(g){ const m=String(g.dd||'').match(/^(\d)(?:st|nd|rd|th)\s*&\s*(\w+)(?:\s+at\s+(.+))?$/i); if(!m) return g.dd?{txt:g.dd}:null; return {down:m[1], togo:m[2].toUpperCase()==='GOAL'?'GOAL':m[2], spot:(m[3]||'').toUpperCase()}; }
function jfHTML(g){ const a=team(g.away), h=team(g.home); const [ca,ch]=pairColors(a,h); const on=g.live||g.played; const S=LIVE.sum[g.id]||null;
  const lead=g.played?(g.as>g.hs?'a':g.hs>g.as?'h':''):'';
  const side=(t,sc,k,c,tag)=>{ const lg=logoOf(t); const ball=g.live&&g.pos===(k==='a'?'away':'home');
    return '<div class="jt-team '+k+(lead&&lead!==k?' dim':'')+'" style="--tc:'+c+'"><div class="jt-tag">'+tag+'</div><div class="jt-name">'+(lg?'<span class="jt-pl"><img src="'+lg.icon+'" alt=""></span>':'')+'<span>'+(t.ap?'#'+t.ap+' ':'')+esc(tshort(t.name).toUpperCase())+'</span></div>'
      +'<div class="jt-score">'+(k==='h'&&ball?'<i class="jf-ball l" title="has the ball">&#9664;</i>':'')+(on?jfDig(sc):jfDig('--','off'))+(k==='a'&&ball?'<i class="jf-ball r" title="has the ball">&#9654;</i>':'')+'</div><div class="jt-rec">'+esc(t.other?'':recStr(t.name))+'</div></div>'; };
  let mid; if(on){ const C=jfClock(g); mid='<div class="jt-mid"><div class="jt-lab">'+(g.played?'GAME':'QTR')+'</div><div class="jt-per">'+esc(C.per)+'</div>'+(C.clk?'<div class="jt-lab">CLOCK</div><div class="jt-clock">'+jfDig(C.clk)+'</div>':'')+'</div>'; }
  else { const k=kickMs(g); mid='<div class="jt-mid"><div class="jt-lab">KICKOFF</div>'+(k&&k>Date.now()?'<div class="jt-clock jf-cd" data-k="'+k+'">'+jfDig(jfCdText(k))+'</div>':'<div class="jt-per">SOON</div>')+'<div class="jt-lab" style="margin-top:6px">'+esc(fmtDate(g.date,false).toUpperCase())+' · '+esc(kick(g))+'</div></div>'; }
  let down=''; const D=g.live?jfDown(g):null; if(D) down='<div class="jf-down'+(g.rz?' rz':'')+'">'+(D.txt?'<span class="jf-dv">'+esc(D.txt.toUpperCase())+'</span>':'<span><i>DOWN</i><b>'+D.down+'</b></span><span><i>TO GO</i><b>'+esc(D.togo)+'</b></span>'+(D.spot?'<span><i>BALL ON</i><b>'+esc(D.spot)+'</b></span>':''))+(g.rz?'<span class="jf-rz">RED ZONE</span>':'')+'</div>';
  let lines=''; if(on&&S&&S.ls&&S.ls.length===2){ const L=[a,h].map((t,i)=>{ const r=S.ls.find(x=>x.ha===(i?'home':'away'))||{ls:[],s:''}; return {t, q:r.ls||[], tot:r.s}; }); const nq=Math.max(4,...L.map(x=>x.q.length));
    lines='<div class="jt-lines"><table><thead><tr><th></th>'+Array.from({length:nq},(_,i)=>'<th>'+(i<4?i+1:'OT')+'</th>').join('')+'<th>T</th></tr></thead><tbody>'+L.map(x=>'<tr><td class="jt-ab">'+esc(jfAb(x.t))+'</td>'+Array.from({length:nq},(_,i)=>'<td>'+(x.q[i]!=null?esc(String(x.q[i])):'')+'</td>').join('')+'<td class="jt-t">'+esc(String(x.tot==null?'':x.tot))+'</td></tr>').join('')+'</tbody></table></div>'; }
  let stats=''; if(on&&S&&S.teams&&S.teams.length===2){ const row=(t,ha)=>{ const x=(S.teams.find(y=>y.ha===ha)||{}).stats||{}; return '<div class="jt-st"><b>'+esc(jfAb(t))+'</b><span>YDS '+esc(x.totalYards||'-')+'</span><span>PASS '+esc(x.netPassingYards||'-')+'</span><span>RUSH '+esc(x.rushingYards||'-')+'</span><span>YPP '+(yp128Of(x)==null?'-':num1(yp128Of(x)))+'</span><span>TO '+esc(x.turnovers||'0')+'</span><span>3RD '+esc(x.thirdDownEff||'-')+'</span></div>'; };
    stats='<div class="jt-stats">'+row(a,'away')+row(h,'home')+'</div>'; }
  const ribbon=[g.live?'● LIVE':g.played?'FINAL':'GAME DAY', tshort(a.name).toUpperCase()+(g.neutral?' VS ':' AT ')+tshort(h.name).toUpperCase(), (g.venue||'').toUpperCase(), g.tv?tvShort(g.tv).toUpperCase():'', g.spread!=null?spreadStr(g,{short:true}).toUpperCase():'', g.total!=null?'O/U '+g.total:''].filter(Boolean).join('   ★   ');
  return '<section class="jt jf'+(g.live?' is-live':'')+'" aria-label="Scoreboard: '+esc(tshort(a.name))+' '+(on?g.as:'')+', '+esc(tshort(h.name))+' '+(on?g.hs:'')+'"><div class="jt-cables" aria-hidden="true"></div><div class="jt-box">'
    +'<div class="jt-ribbon" aria-hidden="true"><div class="jt-marq"><span>'+esc(ribbon)+'</span><span>'+esc(ribbon)+'</span></div></div>'
    +'<div class="jt-screen">'+side(a,g.as,'a',ca,'GUEST')+mid+side(h,g.hs,'h',ch,g.neutral?'':'HOME')+'</div>'+down+lines+stats+'</div></section>'; }
/* short labels use the official abbreviation (team_abbr.json: BAY, ARIZ, KU) when there is one; made-up ones ("BAYLO") were cut off under the team-page bars */
const JF_AB = loadJSON('d-abbr') || {};
const jfAb = t => { if(t && JF_AB[t.name]) return JF_AB[t.name]; const n=tshort(t.name); return (/\s/.test(n) ? n.split(/\s+/).map(w=>w[0]).join('') : n.slice(0,5)).toUpperCase(); };
function jfCdText(k){ const s=Math.max(0,Math.floor((k-Date.now())/1000)); const d=Math.floor(s/86400), hh=Math.floor(s%86400/3600), mm=Math.floor(s%3600/60), ss=s%60; const p=v=>String(v).padStart(2,'0'); return (d?d+'D ':'')+p(hh)+':'+p(mm)+':'+p(ss); }
setInterval(()=>{ document.querySelectorAll('.jf-cd[data-k]').forEach(el=>{ el.innerHTML=jfDig(jfCdText(+el.dataset.k)); }); }, 1000);
/* 2026-12-12 (Jamo: "How come BYU football Jumbotron isn't the gameday screen anymore"): the 12-05 top section is .gd2-hero, and bowl/CFP games live in gd2Game, not GI - both had switched the jumbotron off */
{ const _gd=renderGameday; renderGameday=function(id){ _gd(id); if(typeof gd2RpRoute==='function'&&gd2RpRoute()) return; const m=(location.hash||'').match(/^#\/gameday\/([^\/#?]+)/); const g=m&&((typeof gd2Game==='function'&&gd2Game(dec(m[1])))||GI[dec(m[1])]); if(!g) return; const hero=view.querySelector('.gd2-hero, .gd-hero'); if(hero) hero.outerHTML=jfHTML(g); }; }
/* patch126 (2026-11-05, Jamo: "Do the Holy War rivalry card next"): a rivalry card on BYU–Utah game pages and the game-day
   screen: the all-time series in both schools' counts, the current streak, the last 10 meetings and (before kickoff) what the
   game decides, from this page's own season simulation. SOURCES (read 2026-11-05): Wikipedia "Holy War (BYU–Utah)" for the
   series (Utah's count 62-37-4 since 1896, BYU's 59-34-4 since 1922, through 2025), the results 2005-2025 and the streaks;
   USA TODAY (Craig Meyer, Nov 9 2024) agrees (62-35-4 and 59-32-4 before BYU's 2024 and 2025 wins); the 2021-2025 scores
   match ESPN (history.txt). Games after 2025 are added from this page's own results, so the counts stay current.
   Never add a number here without a source. */
const RIV126 = {
  'BYU|Utah': { name: 'The Holy War', first: 'BYU', site: {BYU: 'Provo', Utah: 'Salt Lake City'},
    counts: [{w: {Utah: 62, BYU: 37}, t: 4, lab: 'Utah’s count, since 1896'}, {w: {Utah: 59, BYU: 34}, t: 4, lab: 'BYU’s count, since 1922'}],
    why: 'Why two counts: the schools split six games from 1896 to 1898 that BYU doesn’t recognize.',
    streaks: 'Longest streaks: Utah won 9 straight twice (1929–37 and 2010–19); BYU won 9 straight (1979–87).',
    /* [date, winner, winner's points, loser's points, site, note] */
    games: [['2005-11-19','Utah',41,34,'Provo','OT'],['2006-11-25','BYU',33,31,'Salt Lake City',''],['2007-11-24','BYU',17,10,'Provo',''],['2008-11-22','Utah',48,24,'Salt Lake City',''],
      ['2009-11-28','BYU',26,23,'Provo','OT'],['2010-11-27','Utah',17,16,'Salt Lake City',''],['2011-09-17','Utah',54,10,'Provo',''],['2012-09-15','Utah',24,21,'Salt Lake City',''],
      ['2013-09-21','Utah',20,13,'Provo',''],['2015-12-19','Utah',35,28,'Las Vegas','Las Vegas Bowl'],['2016-09-10','Utah',20,19,'Salt Lake City',''],['2017-09-09','Utah',19,13,'Provo',''],
      ['2018-11-24','Utah',35,27,'Salt Lake City',''],['2019-08-29','Utah',30,12,'Provo',''],['2021-09-11','BYU',26,17,'Provo',''],['2024-11-09','BYU',22,21,'Salt Lake City',''],['2025-10-18','BYU',24,21,'Provo','']],
    src: 'Series, results and streaks: Wikipedia, “Holy War (BYU–Utah)”; USA TODAY (Nov. 9, 2024). Scores since 2021 match ESPN.' }
};
function rv126Key(x, y){ const k = [x, y].sort().join('|'); return RIV126[k] ? k : null; }
/* the sourced list plus anything this page has seen played since */
function rv126Data(g){ const k = rv126Key(g.away, g.home); if (!k) return null; const R = RIV126[k]; const names = k.split('|'); const last = R.games[R.games.length - 1][0];
  const seen = new Set(R.games.map(x => x[0])); const more = [];
  HIST.concat(G.filter(x => x.played)).forEach(x => { if (!x.date || x.date <= last || seen.has(x.date) || x.hs == null || x.as == null || x.hs === x.as) return; if (!((x.home === names[0] && x.away === names[1]) || (x.home === names[1] && x.away === names[0]))) return;
    seen.add(x.date); const hw = x.hs > x.as; more.push([x.date, hw ? x.home : x.away, Math.max(x.hs, x.as), Math.min(x.hs, x.as), x.neutral ? 'neutral site' : (R.site[x.home] || x.home), x.note || '']); });
  more.sort((a, b) => a[0] < b[0] ? -1 : 1); const games = R.games.concat(more);
  const counts = R.counts.map(c => { const w = Object.assign({}, c.w); more.forEach(m => { w[m[1]] = (w[m[1]] || 0) + 1; }); return {w, t: c.t, lab: c.lab}; });
  const lw = games[games.length - 1][1]; let st = 0; for (let i = games.length - 1; i >= 0 && games[i][1] === lw; i--) st++;
  const first = names.indexOf(SETTINGS.fav) >= 0 ? SETTINGS.fav : R.first; const other = names[0] === first ? names[1] : names[0];
  return {R, games, counts, streak: {who: lw, n: st, years: games.slice(-st).map(x => x[0].slice(0, 4))}, first, other}; }
function rv126Lead(c, A, B){ const a = c.w[A] || 0, b = c.w[B] || 0; const rec = Math.max(a, b) + '–' + Math.min(a, b) + (c.t ? '–' + c.t : ''); return a === b ? 'Tied ' + rec : esc(tshort(a > b ? A : B)) + ' leads ' + rec; }
function rv126Card(g, opts){ const D = rv126Data(g); if (!D) return ''; opts = opts || {}; const A = D.first, B = D.other; const ta = T[A], tb = T[B]; const ca = uiColor(ta), cb = uiColor(tb); const la = logoOf(ta), lb = logoOf(tb);
  const upcoming = !g.played; const c0 = D.counts[0], c1 = D.counts[1];
  const nth = c => { const n = (c.w[A] || 0) + (c.w[B] || 0) + c.t + 1; return n + getOrdDt(n); };
  const meet = upcoming ? 'Meeting No. ' + nth(c0).replace(/\D+$/, '') + ' by Utah’s count, No. ' + nth(c1).replace(/\D+$/, '') + ' by BYU’s' : (D.games.length ? 'Meeting No. ' + ((c0.w[A] || 0) + (c0.w[B] || 0) + c0.t) + ' by Utah’s count' : '');
  const big = (b, s) => '<div class="rv-big"><b>' + b + '</b><span>' + s + '</span></div>';
  const sk = D.streak; const stTxt = sk.n >= 2 ? esc(tshort(sk.who)) + ' has won ' + sk.n + ' straight' : esc(tshort(sk.who)) + ' won the last one';
  let html = '<section class="rv-card" style="--ca:' + ca + ';--cb:' + cb + '" aria-label="' + esc(D.R.name) + ' rivalry"><div class="rv-band" aria-hidden="true"></div>'
    + '<div class="rv-hd"><span class="rv-eb">' + (la ? '<img src="' + la.icon + '" alt="">' : '') + esc(D.R.name.toUpperCase()) + (lb ? '<img src="' + lb.icon + '" alt="">' : '') + '</span><span class="rv-n">' + esc(meet) + '</span></div>'
    + '<div class="rv-tops">' + big(rv126Lead(c0, A, B), esc(c0.lab)) + big(rv126Lead(c1, A, B), esc(c1.lab)) + big(stTxt, sk.years.join(', ')) + '</div>';
  const wa = c0.w[A] || 0, wb = c0.w[B] || 0, tot = wa + wb + c0.t;
  html += '<div class="rv-bar" role="img" aria-label="' + esc(tshort(A)) + ' ' + wa + ' wins, ' + c0.t + ' ties, ' + esc(tshort(B)) + ' ' + wb + ' wins"><i style="width:' + (wa / tot * 100) + '%;background:' + ca + '"></i><i style="width:' + (c0.t / tot * 100) + '%;background:var(--ink-3)"></i><i style="width:' + (wb / tot * 100) + '%;background:' + cb + '"></i></div>'
    + '<div class="rv-barl"><span>' + esc(tshort(A)) + ' ' + wa + '</span><span>' + c0.t + ' ties</span><span>' + esc(tshort(B)) + ' ' + wb + '</span></div><div class="rv-why">' + esc(D.R.why) + '</div>';
  const last10 = D.games.slice(-10).reverse();
  html += '<div class="rv-h4">Last 10 meetings</div><div class="rv-list">' + last10.map(x => { const wt = T[x[1]]; const lg = logoOf(wt); const mine = x[1] === A; const m = x[2] - x[3];
    return '<div class="rv-g' + (mine ? ' us' : '') + '" style="--wc:' + uiColor(wt) + '"><span class="yr">' + x[0].slice(0, 4) + '</span>' + (lg ? '<img src="' + lg.icon + '" alt="">' : '<span></span>') + '<span class="who"><b>' + esc(tshort(x[1])) + ' ' + x[2] + '–' + x[3] + '</b>' + (x[5] ? ' <span class="site">' + esc(x[5]) + '</span>' : '') + '<span class="site">' + esc(x[4]) + '</span></span><span class="mg' + (m <= 3 ? ' cl' : '') + '">by ' + m + '</span></div>'; }).join('') + '</div>';
  const close = last10.filter(x => x[2] - x[3] <= 3).length;
  html += '<div class="rv-facts">' + (close ? close + ' of the last 10 were decided by 3 points or fewer. ' : '') + esc(D.R.streaks) + '</div>';
  if (upcoming && !opts.noStakes) html += '<div class="rv-h4">What this game decides</div><div id="rv-stakes" data-g="' + esc(g.id) + '">' + rv126Stakes(g, A, B) + '</div>';
  html += '<div class="rv-src">' + esc(D.R.src) + (upcoming && !opts.noStakes ? ' Odds: this site’s own simulation of the rest of the season.' : '') + '</div></section>';
  return html; }
/* conference standing and the season simulation's odds, split by Saturday's winner (the same numbers as the Scenarios page) */
let RV126_Q = false;
function rv126Stakes(g, A, B){ const ta = T[A], tb = T[B]; if (!ta || ta.level !== 'FBS') return '';
  let conf = ''; if (ta.conf && ta.conf === tb.conf) { const L = lad113(ta.conf); const place = n => { const i = L.findIndex(r => r.t.name === n); return i < 0 ? null : {r: L[i], at: i + 1}; }; const pa = place(A), pb = place(B);
    if (pa && pb) conf = '<div class="rv-conf"><span class="rv-cl">' + esc(ta.conf) + ' standings</span>' + [[A, pa], [B, pb]].map(([n, p]) => '<span><b>' + esc(tshort(n)) + '</b> ' + p.r.cw + '-' + p.r.cl + ' <span class="dim">(' + p.at + getOrdDt(p.at) + ')</span></span>').join('') + '<span class="dim">top two meet in the title game</span></div>'; }
  if (!cfpReady() || CFP_CACHE.foc !== A) { CFP_FOCUS = A; if (!RV126_Q) { RV126_Q = true; setTimeout(() => { RV126_Q = false; const el = document.getElementById('rv-stakes'); if (!el) return; cfpSim(); const gg = GI[el.dataset.g]; if (gg) el.innerHTML = rv126Stakes(gg, A, B); }, 350); }
    return conf + '<div class="mini">Running the season simulation…</div>'; }
  const o = CFP_CACHE.focus && CFP_CACHE.focus.games.find(x => x.g.id === g.id); const by = CFP_CACHE.by || {}; const na = by[A], nb = by[B];
  const home = g.home === A; const W = o && (home ? o.h : o.a), Lo = o && (home ? o.a : o.h); const confd = CFP_P4.indexOf(ta.conf) >= 0 || CFP_G6.indexOf(ta.conf) >= 0;
  const col = (lab, x, cls) => '<div class="rv-sc' + (cls ? ' ' + cls : '') + '"><div class="rv-sl">' + lab + '</div><div>Playoff <b>' + scnPct(x.mk != null ? x.mk : x.make) + '</b></div>' + (confd ? '<div>' + esc(ta.conf) + ' title game <b>' + scnPct(x.tg) + '</b></div><div>' + esc(ta.conf) + ' title <b>' + scnPct(x.ch != null ? x.ch : x.champ) + '</b></div>' : '') + '</div>';
  let html = conf + '<div class="rv-sgrid">' + (na ? col(esc(tshort(A)) + ' now', na) : '') + (W ? col('If ' + esc(tshort(A)) + ' wins', W, 'w') : '') + (Lo ? col('If ' + esc(tshort(A)) + ' loses', Lo, 'l') : '') + '</div>';
  if (nb) html += '<div class="mini rv-oth">' + esc(tshort(B)) + ' right now: playoff <b>' + scnPct(nb.make) + '</b>' + (confd ? ' · ' + esc(tb.conf) + ' title game <b>' + scnPct(nb.tg) + '</b>' : '') + '. <a href="#/scenarios/' + enc(A) + '">Every scenario ›</a></div>';
  return html; }
{ const _rg = renderGame; renderGame = function(id){ _rg(id); const g = GI[id]; if (!g || !rv126Key(g.away, g.home)) return; const c = rv126Card(g); if (!c) return;
    view.querySelectorAll('.card').forEach(el => { const h = el.querySelector(':scope > .hd h3'); if (h && h.textContent.trim() === 'Series history') el.remove(); });
    const at = view.querySelector('.ghead'); if (at) at.insertAdjacentHTML('afterend', c); }; }
{ const _gd = renderGameday; renderGameday = function(id){ _gd(id); const m = (location.hash || '').match(/^#\/gameday\/([^\/#?]+)/); const g = m && GI[dec(m[1])]; if (!g || !rv126Key(g.away, g.home)) return; const c = rv126Card(g, {noStakes: true}); if (!c) return;
    const at = view.querySelector('.gd-links'); if (at) at.insertAdjacentHTML('afterend', c); }; }
/* patch125: the jumbotron redone after LaVell Edwards Stadium's south end zone board (the 2021 Daktronics board): navy
   cabinet, the oval Y over a "BRIGHAM YOUNG UNIVERSITY" sign, a team-color matchup screen, black clock boxes on the band
   below and a royal-blue ribbon board. No sponsor logos. Same data and hooks as patch109 (.jt, .jt-marq, .jf-cd). */
function lesCrown(a, h){ const fav=(SETTINGS.fav&&T[SETTINGS.fav])?SETTINGS.fav:'BYU'; const t=(a.name===fav||h.name===fav)?team(fav):h;
  return {lg:logoOf(t), name:t.name==='BYU'?'BRIGHAM YOUNG UNIVERSITY':tshort(t.name).toUpperCase()}; }
/* each half of the screen in the team's own color (the white seam keeps two reds apart); light colors darkened so white type reads */
function lesColor(t){ const raw=(t&&t.color)||'#4a5563'; const c=hexRgb(raw); if(!c) return '#4a5563'; return lum(c)>0.42?rgbHex(mix(c,[18,26,36],0.4)):rgbHex(c); }
jfHTML = function(g){ const a=team(g.away), h=team(g.home); const ca=lesColor(a), ch=lesColor(h); const on=g.live||g.played; const S=LIVE.sum[g.id]||null;
  const lead=g.played?(g.as>g.hs?'a':g.hs>g.as?'h':''):''; const cr=lesCrown(a,h);
  const half=(t,sc,k)=>{ const lg=logoOf(t); const ball=g.live&&g.pos===(k==='a'?'away':'home');
    return '<div class="les-half '+k+(lead&&lead!==k?' dim':'')+'">'+(!on&&t.name==='BYU'?'<span class="les-go" aria-hidden="true">GO COUGS</span>':'')
      +'<div class="les-disc">'+(lg?'<img src="'+lg.icon+'" alt="">':'<b>'+esc(jfAb(t))+'</b>')+'</div>'
      +'<div class="les-tn">'+(t.ap?'<small>#'+t.ap+'</small>':'')+'<span>'+esc(tshort(t.name).toUpperCase())+'</span></div>'
      +(on?'<div class="les-sc">'+(k==='h'&&ball?'<i class="jf-ball l" title="has the ball">&#9664;</i>':'')+'<span>'+esc(String(sc==null?'':sc))+'</span>'+(k==='a'&&ball?'<i class="jf-ball r" title="has the ball">&#9654;</i>':'')+'</div>':'')
      +'<div class="les-rec">'+esc(t.other?'':recStr(t.name))+'</div></div>'; };
  const C=on?jfClock(g):null; const km=on?0:kickMs(g); const soon=km&&km>Date.now();
  const box=(lab,val)=>'<div class="les-led"><i>'+lab+'</i><b>'+val+'</b></div>';
  const venue=esc(((g.venue||'')||(g.tv?tvShort(g.tv):'')).toUpperCase());
  const band=g.played ? box('GAME','FINAL')+'<div class="les-mid">'+venue+'</div>'+box('DATE',esc(fmtDate(g.date,false).toUpperCase()))
    : g.live ? box('QTR',esc(C.per))+'<div class="les-mid">'+venue+'</div>'+box('CLOCK',C.clk?jfDig(C.clk):'--:--')
    : box('KICKOFF',esc(kick(g)))+'<div class="les-mid">'+venue+(venue?' · ':'')+esc(fmtDate(g.date,false).toUpperCase())+'</div>'+(soon?'<div class="les-led"><i>COUNTDOWN</i><b class="jf-cd" data-k="'+km+'">'+jfDig(jfCdText(km))+'</b></div>':box('KICKOFF','SOON'));
  let down=''; const D=g.live?jfDown(g):null; if(D) down='<div class="jf-down'+(g.rz?' rz':'')+'">'+(D.txt?'<span class="jf-dv">'+esc(D.txt.toUpperCase())+'</span>':'<span><i>DOWN</i><b>'+D.down+'</b></span><span><i>TO GO</i><b>'+esc(D.togo)+'</b></span>'+(D.spot?'<span><i>BALL ON</i><b>'+esc(D.spot)+'</b></span>':''))+(g.rz?'<span class="jf-rz">RED ZONE</span>':'')+'</div>';
  let lines=''; if(on&&S&&S.ls&&S.ls.length===2){ const L=[a,h].map((t,i)=>{ const r=S.ls.find(x=>x.ha===(i?'home':'away'))||{ls:[],s:''}; return {t, q:r.ls||[], tot:r.s}; }); const nq=Math.max(4,...L.map(x=>x.q.length));
    lines='<div class="jt-lines"><table><thead><tr><th></th>'+Array.from({length:nq},(_,i)=>'<th>'+(i<4?i+1:'OT')+'</th>').join('')+'<th>T</th></tr></thead><tbody>'+L.map(x=>'<tr><td class="jt-ab">'+esc(jfAb(x.t))+'</td>'+Array.from({length:nq},(_,i)=>'<td>'+(x.q[i]!=null?esc(String(x.q[i])):'')+'</td>').join('')+'<td class="jt-t">'+esc(String(x.tot==null?'':x.tot))+'</td></tr>').join('')+'</tbody></table></div>'; }
  let stats=''; if(on&&S&&S.teams&&S.teams.length===2){ const row=(t,ha)=>{ const x=(S.teams.find(y=>y.ha===ha)||{}).stats||{}; return '<div class="jt-st"><b>'+esc(jfAb(t))+'</b><span>YDS '+esc(x.totalYards||'-')+'</span><span>PASS '+esc(x.netPassingYards||'-')+'</span><span>RUSH '+esc(x.rushingYards||'-')+'</span><span>YPP '+(yp128Of(x)==null?'-':num1(yp128Of(x)))+'</span><span>TO '+esc(x.turnovers||'0')+'</span><span>3RD '+esc(x.thirdDownEff||'-')+'</span></div>'; };
    stats='<div class="jt-stats">'+row(a,'away')+row(h,'home')+'</div>'; }
  const ribbon=[g.live?'● LIVE':g.played?'FINAL':'GAME DAY', tshort(a.name).toUpperCase()+(g.neutral?' VS ':' AT ')+tshort(h.name).toUpperCase(), (g.venue||'').toUpperCase(), g.tv?tvShort(g.tv).toUpperCase():'', g.spread!=null?spreadStr(g,{short:true}).toUpperCase():'', g.total!=null?'O/U '+g.total:''].filter(Boolean).join('   ★   ');
  return '<section class="jt jf les'+(g.live?' is-live':'')+(g.played?' is-final':'')+'" style="--ca:'+ca+';--ch:'+ch+'" aria-label="Scoreboard: '+esc(tshort(a.name))+' '+(on?g.as:'')+', '+esc(tshort(h.name))+' '+(on?g.hs:'')+(g.live&&C?', '+esc(C.per)+(C.clk?' '+esc(C.clk):''):g.played?', final':'')+'">'
    +'<div class="les-crown" aria-hidden="true">'+(cr.lg?'<span class="les-medal"><img src="'+cr.lg.icon+'" alt=""></span>':'')+'<div class="les-sign">'+esc(cr.name)+'</div></div>'
    +'<div class="les-box"><div class="les-screen"><div class="les-split" aria-hidden="true"></div>'+half(a,g.as,'a')+'<div class="les-vs"><span>'+esc(g.played?'FINAL':g.live?C.per:(g.neutral?'VS':'AT'))+'</span></div>'+half(h,g.hs,'h')+'</div>'
    +'<div class="les-band">'+band+'</div>'+down+lines+stats+'</div>'
    +'<div class="les-legs" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'
    +'<div class="jt-ribbon les-rib" aria-hidden="true"><div class="jt-marq"><span>'+esc(ribbon)+'</span><span>'+esc(ribbon)+'</span></div></div>'
    +les2Rib(g,a,h,on)+'</section>'; };
/* 2026-12-12: the stadium's second ribbon board - team-color end caps (score once the game is on, record before), GO COUGS in the middle */
function les2Rib(g,a,h,on){ const cap=(t,k,sc)=>{ const lg=logoOf(t); return '<span class="cap '+k+'">'+(lg?'<img src="'+lg.icon+'" alt="">':'')+'<span>'+esc(jfAb(t))+'</span><b>'+esc(on?String(sc==null?'':sc):(t.other?'':recStr(t.name)))+'</b></span>'; };
  const byu=g.home==='BYU'||g.away==='BYU'; const lab=byu?'GO COUGS':(g.post&&g.postName?g.postName:'WEEK '+g.week).toUpperCase();
  return '<div class="les-rib2" aria-hidden="true">'+cap(a,'a',g.as)+'<span class="mid"><span>'+esc(lab)+'</span></span>'+cap(h,'h',g.hs)+'</div>'; }
/* patch110: bottom tab bar on phones (see patch110.pl) */
const BT_GROUP = r => (['','week','scores','gameday','schedule','tv','lines','previews','board','game'].indexOf(r)>=0?'scores':['rankings','standings','playoff','scenarios','committee'].indexOf(r)>=0?'standings':['players','leaders','injuries','transfers','portal','recruiting','draft','player'].indexOf(r)>=0?'players':['teams','compare','coaches','history'].indexOf(r)>=0?'teams':r==='team'?'team':'more');
const BT_ICON = {
  scores:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="12" rx="10" ry="6" transform="rotate(-35 12 12)"/><path d="M9 15l6-6M10.5 10.5l1.5 1.5M12 9l1.5 1.5M9 12l1.5 1.5"/></svg>',
  standings:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>',
  players:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  more:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>' };
const btFav = () => (SETTINGS.fav&&T[SETTINGS.fav]) ? SETTINGS.fav : 'BYU';
function btHref(g, dflt){ const a=document.querySelector('.ng-main a[data-g="'+g+'"]'); return a?a.getAttribute('href'):dflt; }
function btBuild(){ if(document.getElementById('btab')) return; const fav=btFav(); const lg=logoOf(T[fav]);
  const item=(k,lab,href,ic)=>'<a class="bt-i" data-k="'+k+'" href="'+href+'">'+ic+'<span>'+esc(lab)+'</span></a>';
  const nav=document.createElement('nav'); nav.id='btab'; nav.className='btab'; nav.setAttribute('aria-label','College football sections');
  nav.innerHTML=item('scores','Scores',btHref('scores','#/'),BT_ICON.scores)+item('team',tshort(fav),'#/team/'+enc(fav),lg?'<img src="'+lg.icon+'" alt="">':BT_ICON.players)
    +item('standings','Rankings',btHref('standings','#/rankings'),BT_ICON.standings)+item('players','Players',btHref('players','#/players'),BT_ICON.players)
    +'<button type="button" class="bt-i" data-k="more" aria-haspopup="dialog" aria-expanded="false">'+BT_ICON.more+'<span>More</span></button>';
  document.body.appendChild(nav); document.body.classList.add('has-btab'); btMark(); }
function btMark(){ const nav=document.getElementById('btab'); if(!nav) return; const parts=(location.hash||'#/').replace(/^#\/?/,'').split('/').map(dec); let k=BT_GROUP(parts[0]||'');
  if(k==='team') k=norm((parts[1]||'').split('#')[0])===btFav()?'team':'more'; if(k==='teams') k='more'; nav.querySelectorAll('.bt-i').forEach(a=>a.classList.toggle('on', a.dataset.k===k)); }
function btSheet(open){ let s=document.getElementById('bsheet'); const b=document.querySelector('#btab [data-k="more"]');
  if(!open){ if(s) s.hidden=true; if(b) b.setAttribute('aria-expanded','false'); return; }
  if(!s){ s=document.createElement('div'); s.id='bsheet'; s.className='bsheet'; s.setAttribute('role','dialog'); s.setAttribute('aria-label','All college football pages'); document.body.appendChild(s); }
  const seen=new Set(); const groups={scores:[],standings:[],players:[],teams:[],more:[]}; const GN={scores:'Scores',standings:'Rankings',players:'Players',teams:'Teams',more:'More'};
  [...document.querySelectorAll('#nav a[data-r]')].forEach(a=>{ const h=a.getAttribute('href'); if(seen.has(h)) return; seen.add(h); let g=BT_GROUP(a.dataset.r); if(g==='team') g='teams'; groups[g].push('<a href="'+esc(h)+'">'+esc(a.textContent.replace(/^\W+/,'').trim())+'</a>'); });
  s.innerHTML='<div class="bs-back" data-close="1"></div><div class="bs-panel"><div class="bs-grab"></div><div class="bs-h"><b>All CFB pages</b><button type="button" class="bs-x" data-close="1" aria-label="Close">&times;</button></div>'
    +Object.keys(groups).filter(k=>groups[k].length).map(k=>'<div class="bs-g"><div class="bs-gl">'+GN[k]+'</div><div class="bs-ls">'+groups[k].join('')+'</div></div>').join('')+'</div>';
  s.hidden=false; if(b) b.setAttribute('aria-expanded','true'); }
document.addEventListener('click', e=>{ const m=e.target.closest&&e.target.closest('#btab [data-k="more"]'); if(m){ const s=document.getElementById('bsheet'); btSheet(!s||s.hidden); return; }
  const s=document.getElementById('bsheet'); if(s&&!s.hidden&&(e.target.closest('[data-close]')||e.target.closest('.bs-ls a'))) btSheet(false); });
addEventListener('hashchange', ()=>{ btMark(); btSheet(false); });
/* after the grouped navigation (navgroups.js) has built its section tabs, whose links the bar reuses */
/* 11-28 (smoothness): the mark goes on before the first paint - it used to arrive with the bar a moment later, so a phone drew the top tab row, then dropped it, and the whole page hopped up */
document.body.classList.add('has-btab'); setTimeout(btBuild, 250);
/* patch111: voice search source (see patch111.pl) */
window.JSH_VOICE = {
  teams: () => Object.values(T).filter(t => t.level === 'FBS' || t.level === 'FCS').map(t => { const lg = logoOf(t); return { n: t.name, alt: [t.disp, t.mascot ? tshort(t.name) + ' ' + t.mascot : '', t.mascot].filter(Boolean), sub: [t.conf, t.level].filter(Boolean).join(' · '), href: '#/team/' + enc(t.name), logo: lg ? lg.icon : '' }; }),
  players: () => { const out = [], seen = new Set(); const CAT = {passing: 'passing', rushing: 'rushing', receiving: 'receiving', defensive: 'defense', interceptions: 'defense', kicking: 'kicker', punting: 'punter'};
    Object.keys(BOX_BY_TEAM).forEach(tn => { if (!T[tn]) return; const lg = logoOf(T[tn]); Object.values(seasonBox(tn).players).forEach(e => { const k = tn + '|' + dkey(e.n); if (seen.has(k)) return; seen.add(k); out.push({ n: e.n, sub: tshort(tn) + ' · ' + (CAT[e.cat] || e.cat), href: '#/player/' + enc(tn) + '/' + enc(e.n), logo: lg ? lg.icon : '' }); }); });
    return out; }
};
/* patch112: Saturday features and the BYU scrapbook (see patch112.pl) */
/* 1. the field: where the ball is. 0 = the away team's goal line, 100 = the home team's; the away team drives left to right */
function dtSpot(g, txt){ txt=String(txt||'').trim().toUpperCase(); if(!txt) return null; let m=txt.match(/^(\d{1,2})$/); if(m) return +m[1];
  m=txt.match(/^([A-Z&.' -]+?)\s+(\d{1,2})$/); if(!m) return null; const side=m[1].trim(), yd=+m[2]; const ab=x=>String(x||'').toUpperCase();
  if(side===ab(g.abA)||side===jfAb(team(g.away))) return yd; if(side===ab(g.abH)||side===jfAb(team(g.home))) return 100-yd; return null; }
function dtField(g){ const D=jfDown(g); const S=LIVE.sum[g.id]||{}; if(!g.live||!g.pos) return '';
  const spot=D&&D.spot?dtSpot(g,D.spot):null; const dir=g.pos==='away'?1:-1; const a=team(g.away), h=team(g.home); const [ca,ch]=pairColors(a,h); const mine=g.pos==='away'?ca:ch;
  const cur=(S.drives||[]).find(d=>d.cur); const start=cur?dtSpot(g, cur.from):null;
  const X=v=>80+v*8.4; let svg='<svg class="dt-svg" viewBox="0 0 1000 200" role="img" aria-label="Ball on '+esc(D&&D.spot?D.spot:'the field')+'">'
    +'<rect x="0" y="0" width="1000" height="200" rx="14" fill="#1e5a32"/>';
  for(let i=0;i<10;i++) svg+='<rect x="'+X(i*10)+'" y="0" width="84" height="200" fill="'+(i%2?'#1f6136':'#1b5530')+'"/>';
  svg+='<rect x="0" y="0" width="80" height="200" rx="14" fill="'+ca+'"/><rect x="40" y="0" width="40" height="200" fill="'+ca+'"/><rect x="920" y="0" width="80" height="200" rx="14" fill="'+ch+'"/><rect x="920" y="0" width="40" height="200" fill="'+ch+'"/>'
    +'<text x="40" y="100" transform="rotate(-90 40 100)" text-anchor="middle" dominant-baseline="middle" class="dt-ez">'+esc(jfAb(a))+'</text><text x="960" y="100" transform="rotate(90 960 100)" text-anchor="middle" dominant-baseline="middle" class="dt-ez">'+esc(jfAb(h))+'</text>';
  for(let y=10;y<100;y+=10){ svg+='<line x1="'+X(y)+'" y1="0" x2="'+X(y)+'" y2="200" class="dt-yl"/>'; svg+='<text x="'+X(y)+'" y="38" text-anchor="middle" class="dt-num">'+(y>50?100-y:y)+'</text><text x="'+X(y)+'" y="176" text-anchor="middle" class="dt-num">'+(y>50?100-y:y)+'</text>'; }
  if(spot!=null){ if(start!=null&&start!==spot){ const x1=X(Math.min(start,spot)), x2=X(Math.max(start,spot)); svg+='<rect x="'+x1+'" y="86" width="'+(x2-x1)+'" height="28" rx="6" fill="'+mine+'" opacity=".55"/>'; }
    if(D.togo&&D.togo!=='GOAL'){ const fd=Math.max(0,Math.min(100,spot+dir*(+D.togo||0))); svg+='<line x1="'+X(fd)+'" y1="0" x2="'+X(fd)+'" y2="200" class="dt-fd"/>'; }
    svg+='<line x1="'+X(spot)+'" y1="0" x2="'+X(spot)+'" y2="200" class="dt-los"/><ellipse cx="'+X(spot)+'" cy="100" rx="17" ry="11" class="dt-ball"/><line x1="'+(X(spot)-8)+'" y1="100" x2="'+(X(spot)+8)+'" y2="100" class="dt-lace"/>'
      +'<path d="'+(dir>0?'M'+(X(spot)+28)+' 92 l14 8 l-14 8z':'M'+(X(spot)-28)+' 92 l-14 8 l14 8z')+'" class="dt-dir"/>'; }
  svg+='</svg>';
  const D2=S.drive; const plays=(D2&&D2.plays||[]).slice().reverse();
  return '<div class="card dt-card" id="dt"><div class="hd"><h3>'+esc(tshort(g.pos==='away'?a.name:h.name))+' ball'+(D&&D.down?' · '+D.down+getOrdDt(D.down)+' & '+esc(D.togo):'')+(D&&D.spot?' at '+esc(D.spot):'')+'</h3>'+(g.rz?'<span class="pill loss">red zone</span>':'')+'</div><div class="bd">'+svg
    +'<div class="dt-key"><span><i class="k-los"></i>line of scrimmage</span><span><i class="k-fd"></i>line to gain</span><span><i class="k-dr" style="background:'+mine+'"></i>this drive</span></div>'
    +(D2&&D2.desc?'<div class="dt-drive"><b>This drive:</b> '+esc(D2.desc)+'</div>':'')
    +(plays.length?'<ol class="dt-plays">'+plays.map(p=>'<li>'+esc(p)+'</li>').join('')+'</ol>':'')+'</div></div>'; }
function getOrdDt(n){ return ({1:'st',2:'nd',3:'rd'})[n]||'th'; }
{ const _gd=renderGameday; renderGameday=function(id){ _gd(id); const m=(location.hash||'').match(/^#\/gameday\/([^\/#?]+)/); const g=m&&((typeof gd2Game==='function'&&gd2Game(dec(m[1])))||GI[dec(m[1])]); if(!g||!g.live) return; const jt=view.querySelector('.jt'); if(!jt) return;
    jt.insertAdjacentHTML('afterend', dtField(g));
    /* the ribbon runs the drive's plays, newest first */
    const S=LIVE.sum[g.id]; const P=S&&S.drive&&S.drive.plays||[]; if(P.length){ const txt=['● LIVE · '+(S.drive.desc||'CURRENT DRIVE').toUpperCase()].concat(P.slice().reverse().map(p=>String(p).toUpperCase())).join('   ★   '); jt.querySelectorAll('.jt-marq span').forEach(sp=>{ sp.textContent=txt; }); } }; }

/* 2. today's leaders on the home page */
const SL_T = {};
function slGames(){ const today=G.filter(g=>g.date===todayStr&&(g.live||g.played)); if(today.length) return {gs:today, today:true}; return {gs:G.filter(g=>g.week===CUR_WEEK&&(g.live||g.played)), today:false}; }
async function slLoad(gs){ await Promise.all(gs.filter(g=>g.live&&LIVE.ids[g.id]).map(async g=>{ if(SL_T[g.id]&&Date.now()-SL_T[g.id]<90e3) return; SL_T[g.id]=Date.now(); try{ const r=await fetch(LIVE_API+'/game?event='+LIVE.ids[g.id], {cache:'no-store'}); if(!r.ok) return; const j=await r.json(); LIVE.sum[g.id]=j; liveBoxFromSummary(g, j); }catch(e){} })); }
const SL_CATS = [['passing','YDS','Passing yards'],['rushing','YDS','Rushing yards'],['receiving','YDS','Receiving yards'],['defensive','TOT','Tackles'],['defensive','SACKS','Sacks']];
function slLines(gs){ const out=[]; gs.forEach(g=>{ const b=boxFor(g); if(!b) return; ['A','H'].forEach(sd=>{ const tn=sd==='A'?b.away:b.home, opp=sd==='A'?b.home:b.away; const P=b.players[sd]||{};
    SL_CATS.forEach(([cat,lab])=>{ const L=BOXL[cat]||[]; const i=L.indexOf(lab); if(i<0) return; (P[cat]||[]).forEach(p=>{ const v=bnum(p.s[i]); if(v>0) out.push({cat, lab, n:p.n, tn, opp, g, v, home:sd==='H', td:cat==='passing'?bnum(p.s[L.indexOf('TD')]):0}); }); }); }); });
  return out; }
function slCardHTML(){ const {gs, today}=slGames(); if(!gs.length) return ''; const L=slLines(gs); const fav=(SETTINGS.fav&&T[SETTINGS.fav])?SETTINGS.fav:'BYU'; const live=gs.some(g=>g.live);
  const head='<div class="hd"><h3>'+(today?'Today’s leaders':'Week '+CUR_WEEK+' leaders')+'</h3><span class="mini">'+gs.length+' game'+(gs.length===1?'':'s')+(live?' · updates live':'')+'</span></div>';
  if(!L.length) return '<div class="card sl-card" id="sl">'+head+'<div class="bd"><div class="mini">Box scores load as games go final.</div></div></div>';
  const tiles=SL_CATS.map(([cat,lab,name])=>{ const top=L.filter(x=>x.cat===cat&&x.lab===lab).sort((a,b)=>b.v-a.v); const p=top[0]; if(!p) return '';
    const fmt=x=>x.v+(cat==='passing'&&x.td?' · '+x.td+' TD':''); const lg=logoOf(T[p.tn]); const mine=top.find(x=>x.tn===fav);
    return '<a class="sl-t'+(p.tn===fav?' mine':'')+'" href="#/game/'+enc(p.g.id)+'"><div class="sl-lab">'+name+'</div><div class="sl-v">'+(cat==='defensive'&&lab==='SACKS'?num1(p.v):p.v)+'</div><div class="sl-n">'+esc(p.n)+'</div>'
      +'<div class="sl-m">'+(lg?'<img src="'+lg.icon+'" alt="">':'')+esc(tshort(p.tn))+' '+(p.home?'vs':'at')+' '+esc(tshort(p.opp))+(p.g.live?' · <span class="pos">live</span>':'')+(cat==='passing'&&p.td?' · '+p.td+' TD':'')+'</div>'
      +(top[1]?'<div class="sl-next">'+top.slice(1,3).map(x=>esc(x.n.split(' ').filter(w=>!/^(jr|sr|ii|iii|iv|v)\.?$/i.test(w)).slice(-1)[0]||x.n)+' '+(lab==='SACKS'?num1(x.v):fmt(x))).join(' · ')+'</div>':'')
      +(mine&&mine!==p?'<div class="sl-mine">'+esc(tshort(fav))+': '+esc(mine.n)+' '+(lab==='SACKS'?num1(mine.v):fmt(mine))+'</div>':'')+'</a>'; }).join('');
  return '<div class="card sl-card" id="sl">'+head+'<div class="bd"><div class="sl-grid">'+tiles+'</div></div></div>'; }
/* 3. BYU first on game day: the jumbotron opens the home page from the morning of the game until the next morning */
function byuToday(){ const fav=(SETTINGS.fav&&T[SETTINGS.fav])?SETTINGS.fav:'BYU'; return G.find(g=>(g.home===fav||g.away===fav)&&(g.live||g.date===todayStr||(g.played&&g.date===addDays(todayStr,-1)&&new Date().getHours()<6)))||null; }
function addDays(d, n){ const t=new Date(d+'T12:00:00Z'); t.setUTCDate(t.getUTCDate()+n); return t.toISOString().slice(0,10); }
{ const _rw=renderWeek; renderWeek=function(w, f){ _rw(w, f); const wk=+w||CUR_WEEK; if(wk!==CUR_WEEK) return;
    const g=byuToday(); if(g){ view.insertAdjacentHTML('afterbegin', '<div class="gdtop">'+jfHTML(g)+'<a class="gdtop-go" href="#/gameday/'+enc(g.id)+'">Open the game-day screen ›</a></div>'); }
    const sl=slCardHTML(); if(sl){ const at=view.querySelector('.homeband')||view.querySelector('.toolbar'); if(at) at.insertAdjacentHTML('afterend', sl); }
    const {gs}=slGames(); if(gs.some(x=>x.live)) slLoad(gs).then(()=>{ const el=document.getElementById('sl'); if(el&&el.isConnected) el.outerHTML=slCardHTML(); }); }; }

/* 4. the season scrapbook on BYU's team page */
function sbPog(g, tn){ const b=boxFor(g); if(!b) return ''; const sd=boxSide(b,tn); if(!sd) return ''; const P=b.players[sd]||{}; const val=(cat,lab,p)=>{ const i=(BOXL[cat]||[]).indexOf(lab); return i<0?0:bnum(p.s[i]); };
  const top=(cat,lab)=>(P[cat]||[]).slice().sort((x,y)=>val(cat,lab,y)-val(cat,lab,x))[0];
  const qb=top('passing','YDS'), ru=top('rushing','YDS'), re=top('receiving','YDS'), df=top('defensive','TOT');
  /* every kind of big day on one scale: 100 rushing or receiving yards ~ 100, a 260-yard passer ~ 100, 10 tackles ~ 60, a sack 20 */
  const c=[]; const td=(cat,p)=>val(cat,'TD',p);
  if(qb) c.push({s:val('passing','YDS',qb)/2.6+td('passing',qb)*12-val('passing','INT',qb)*10, t:esc(qb.n)+': '+String(qb.s[(BOXL.passing||[]).indexOf('C/ATT')]||'')+', '+val('passing','YDS',qb)+' yards'+(td('passing',qb)?', '+td('passing',qb)+' TD':'')});
  if(ru) c.push({s:val('rushing','YDS',ru)+td('rushing',ru)*15, t:esc(ru.n)+': '+val('rushing','CAR',ru)+' carries, '+val('rushing','YDS',ru)+' yards'+(td('rushing',ru)?', '+td('rushing',ru)+' TD':'')});
  if(re) c.push({s:val('receiving','YDS',re)+td('receiving',re)*15, t:esc(re.n)+': '+val('receiving','REC',re)+' catches, '+val('receiving','YDS',re)+' yards'+(td('receiving',re)?', '+td('receiving',re)+' TD':'')});
  const dl=(P.defensive||[]).map(p=>({p, s:val('defensive','TOT',p)*6+val('defensive','SACKS',p)*20+val('defensive','TFL',p)*5})).sort((x,y)=>y.s-x.s)[0];
  if(dl&&dl.s>0){ const p=dl.p, sk=val('defensive','SACKS',p), tf=val('defensive','TFL',p); c.push({s:dl.s, t:esc(p.n)+': '+val('defensive','TOT',p)+' tackles'+(sk?', '+sk+' sack'+(sk===1?'':'s'):'')+(tf&&!sk?', '+tf+' TFL':'')}); }
  c.sort((x,y)=>y.s-x.s); return c[0]?c[0].t:''; }
function scrapHTML(tn){ const gs=G.filter(g=>(g.home===tn||g.away===tn)&&g.played).sort((a,b)=>a.date<b.date?-1:1); if(!gs.length) return '';
  const cards=gs.map(g=>{ const home=g.home===tn, opp=team(home?g.away:g.home), us=home?g.hs:g.as, them=home?g.as:g.hs, win=us>them; const lg=logoOf(opp);
    const x=typeof UW!=='undefined'&&tn==='BYU'?(UW.games||[]).find(u=>u.date===g.date&&u.photo):null; const A=ARTICLES[g.id]; const rt=A&&A.recap&&A.recap.title; const hl=hlLink(g); const pog=sbPog(g,tn);
    return '<div class="scp"><a class="scp-pic" href="#/game/'+enc(g.id)+'"'+(x?' style="background-image:url(\''+UNI_IMG+x.photo+'\')"':'')+'>'+(x?'':'<span class="scp-nopic">'+(lg?'<img src="'+lg.icon+'" alt="">':'')+'</span>')+'<span class="scp-res '+(win?'w':'l')+'">'+(win?'W':'L')+' '+us+'-'+them+'</span></a>'
      +'<div class="scp-b"><div class="scp-h">'+(lg?'<img src="'+lg.icon+'" alt="">':'')+'<b>'+(home?'vs ':'at ')+(opp.ap?'#'+opp.ap+' ':'')+esc(tshort(opp.name))+'</b><span class="mini">'+esc(fmtDate(g.date,false))+'</span></div>'
      +(rt?'<a class="scp-rt" href="#/game/'+enc(g.id)+'">'+esc(rt)+'</a>':'')
      +(pog?'<div class="scp-pog"><span class="mini">Player of the game</span> '+pog+'</div>':'')
      +'<div class="scp-l">'+(hl?'<a href="'+esc(hl)+'" target="_blank" rel="noopener">&#9654; Highlights</a>':'')+'<a href="#/game/'+enc(g.id)+'">'+(rt?'Recap':'Game page')+' ›</a></div></div></div>'; }).reverse().join('');
  const w=gs.filter(g=>(g.home===tn?g.hs>g.as:g.as>g.hs)).length;
  return '<div class="sec" id="s-scrap"><h2>Season scrapbook</h2><span class="muted">'+w+'-'+(gs.length-w)+' so far · newest first · swipe for more</span></div><div class="scp-row">'+cards+'</div>'; }
{ const _rt=renderTeam; renderTeam=function(name){ _rt(name); const tn=norm((name||'').split('#')[0]); const fav=(SETTINGS.fav&&T[SETTINGS.fav])?SETTINGS.fav:'BYU'; if(tn!==fav&&tn!=='BYU') return; const html=scrapHTML(tn); if(!html) return;
    const h=[...view.querySelectorAll('.sec h2')].find(x=>/^Next up/.test(x.textContent)); const at=h&&h.closest('.sec'); if(at) at.insertAdjacentHTML('beforebegin', html); else { const sc=document.getElementById('s-sched'); if(sc) sc.insertAdjacentHTML('beforebegin', html); } }; }
/* patch112 demo: ?dtdemo=1 shows the favorite's next game as if live (BYU driving at the opponent's 35) - for checking the
   drive tracker and the game-day jumbotron before kickoff. Never on unless that is in the address. */
if(/[?&]dtdemo=1/.test(location.search)){ const fav=(SETTINGS.fav&&T[SETTINGS.fav])?SETTINGS.fav:'BYU'; const g=G.find(x=>(x.home===fav||x.away===fav)&&!x.played); if(g){ LIVE.on=false;
  const mine=g.away===fav?'away':'home', oppAb=jfAb(team(g.away===fav?g.home:g.away)), myAb=jfAb(team(fav)); g.live=true; g.as=g.away===fav?17:10; g.hs=g.home===fav?17:10; g.clk='8:23 - 3rd'; g.pos=mine; g.dd='3rd & 7 at '+oppAb+' 35'; g.abA=jfAb(team(g.away)); g.abH=jfAb(team(g.home)); g.rz=false;
  LIVE.sum[g.id]={ls:[{ha:'away',s:String(g.as),ls:['7','3','7','']},{ha:'home',s:String(g.hs),ls:['3','7','0','']}], teams:[], drive:{desc:'6 plays, 45 yards, 2:51', plays:['Bear Bachmeier pass complete to Parker Kingston for 12 yds to the '+oppAb+' 35','LJ Martin run for 4 yds','Bear Bachmeier pass incomplete','Bear Bachmeier run for 9 yds']}, drives:[{cur:true, from:myAb+' 20', team:''}]}; } }
/* patch113: Big 12 ladder and the Holy War countdown (see patch113.pl) */
function lad113(conf){ const R={}; const lv=(Object.values(T).find(t=>t.conf===conf)||{}).level||'FBS'; Object.values(T).filter(t=>t.conf===conf&&t.level===lv).forEach(t=>{ R[t.name]={t, cw:0, cl:0, ow:0, ol:0, left:0}; });
  G.forEach(g=>{ const a=R[g.away], h=R[g.home]; if(g.played){ [[a,g.as,g.hs],[h,g.hs,g.as]].forEach(([r,us,th])=>{ if(!r) return; if(us>th) r.ow++; else if(us<th) r.ol++; }); }
    if(!g.conf||!a||!h) return; if(g.played){ if(g.hs>g.as){ h.cw++; a.cl++; } else if(g.as>g.hs){ a.cw++; h.cl++; } } else { a.left++; h.left++; } });
  const pct=r=>r.cw+r.cl?r.cw/(r.cw+r.cl):0; const beat=(x,y)=>{ const g=G.find(g=>g.played&&g.conf&&((g.home===x.t.name&&g.away===y.t.name)||(g.home===y.t.name&&g.away===x.t.name))); return g?((g.home===x.t.name?g.hs>g.as:g.as>g.hs)?-1:1):0; };
  return Object.values(R).sort((x,y)=>(pct(y)-pct(x))||(x.cl-y.cl)||beat(x,y)||(y.cw-x.cw)||((y.ow-y.ol)-(x.ow-x.ol))||x.t.name.localeCompare(y.t.name)); }
function ladHTML(fav){ const t=T[fav]; if(!t||!t.conf||CFP_P4.concat(CFP_G6||[]).indexOf(t.conf)<0) return ''; const L=lad113(t.conf); const me=L.find(r=>r.t.name===fav); if(!me||L.length<4) return '';
  const gb=(x,y)=>((x.cw-y.cw)+(y.cl-x.cl))/2; const n=v=>Math.abs(v)%1?Math.abs(v).toFixed(1):String(Math.abs(v)); const at=L.indexOf(me)+1;
  const ph=v=>v===0?'tied with':n(v)+(v>0?' ahead of':' back of'); const third=L[2], second=L[1];
  const sum='<b>'+esc(tshort(fav))+' '+at+getOrdDt(at)+'</b> at '+me.cw+'-'+me.cl+' in the '+esc(t.conf)+' · '+(at<=2?ph(gb(me,third))+' 3rd place (the title-game line)':ph(gb(me,second))+' 2nd place (the title-game line)')+' · '+me.left+' conference game'+(me.left===1?'':'s')+' left';
  const row=(r,i)=>{ const lg=logoOf(r.t); const d=gb(r,me); return '<a class="wr-row'+(r===me?' me':'')+'" href="#/team/'+enc(r.t.name)+'"><span class="wr-s">'+(i+1)+'</span>'+(lg?'<img class="lad-lg" src="'+lg.icon+'" alt="">':'<span></span>')+'<span class="wr-n">'+(r.t.ap?'<span class="dim">'+r.t.ap+'</span> ':'')+esc(tshort(r.t.name))+'</span><span class="wr-wl">'+r.cw+'-'+r.cl+'</span><span class="lad-ov">'+r.ow+'-'+r.ol+'</span><span class="wr-gb">'+(r===me?'—':(d>0?'+':d<0?'−':'')+(d===0?'even':n(d)))+'</span></a>'; };
  let lad='<div class="lad-head"><span></span><span></span><span></span><span class="wr-wl">Conf</span><span class="lad-ov">All</span><span class="wr-gb">vs '+esc(tshort(fav))+'</span></div>';
  /* 12-08 tighten: once every conference game is played the table is final, so show the top four and the team's own row, with the full table one tap away */
  const done=L.every(r=>!r.left); const at0=L.indexOf(me);
  if(done&&L.length>6){ const shown=(r,i)=>i<4||Math.abs(i-at0)<=0; let gap=false; L.forEach((r,i)=>{ if(i===2) lad+='<div class="wr-line po"><span>Title game: top two above</span></div>'; if(shown(r,i)){ if(gap) lad+='<div class="wr-line"><span>…</span></div>'; gap=false; lad+=row(r,i); } else gap=true; });
    lad+='<details class="lad-all"><summary>Full '+esc(t.conf)+' table ('+L.length+' teams)</summary><div class="lad-head"><span></span><span></span><span></span><span class="wr-wl">Conf</span><span class="lad-ov">All</span><span class="wr-gb">vs '+esc(tshort(fav))+'</span></div>'+L.map((r,i)=>(i===2?'<div class="wr-line po"><span>Title game: top two above</span></div>':'')+row(r,i)).join('')+'</details>'; }
  else L.forEach((r,i)=>{ if(i===2) lad+='<div class="wr-line po"><span>Title game: top two above</span></div>'; lad+=row(r,i); });
  const rest=G.filter(g=>g.conf&&!g.played&&(g.home===fav||g.away===fav)).sort((a,b)=>a.date<b.date?-1:1);
  const left=rest.length?'<div class="lad-left"><div class="lad-lh">Still to play</div>'+rest.map(g=>{ const o=g.home===fav?g.away:g.home; const r=L.find(x=>x.t.name===o); const pl=r?L.indexOf(r)+1:null; const lg=logoOf(T[o]);
    return '<a class="lad-g" href="#/game/'+enc(g.id)+'"><span class="mini">'+esc(fmtDate(g.date,false))+'</span>'+(lg?'<img src="'+lg.icon+'" alt="">':'')+'<b>'+(g.home===fav?'vs ':'at ')+esc(tshort(o))+'</b><span class="mini">'+(r?r.cw+'-'+r.cl+' · '+pl+getOrdDt(pl):'')+'</span>'+(pl&&pl<=4?'<span class="pill gold">top 4</span>':'')+'</a>'; }).join('')+'</div>':'';
  return '<div class="sec" id="s-lad"><h2>'+esc(t.conf)+' ladder</h2><span class="muted">'+(done?'final conference standings':'conference records · ties: head-to-head, then fewer losses')+'</span></div><div class="card lad-card"><div class="bd"><div class="wr-sum">'+(done?'<b>'+esc(tshort(fav))+' finished '+at+getOrdDt(at)+'</b> in the '+esc(t.conf)+' at '+me.cw+'-'+me.cl:sum)+'</div><div class="wr-lad">'+lad+'</div>'+left+'</div></div>'; }
/* the Holy War */
const RIVAL113 = {BYU:'Utah'};
function hwGame(fav){ const r=RIVAL113[fav]; if(!r) return null; const g=G.find(g=>!g.played&&((g.home===fav&&g.away===r)||(g.away===fav&&g.home===r))); if(!g) return null;
  const days=(Date.parse(g.date+'T12:00:00Z')-Date.parse(todayStr+'T12:00:00Z'))/864e5; return days>=0&&days<=45?g:null; }
function hwKick(g){ const k=kickMs(g); return k||Date.parse(g.date+'T06:00:00Z'); }
function hwCd(g){ const k=hwKick(g); const timed=!!kickMs(g); const s=Math.max(0,Math.floor((k-Date.now())/1000)); const d=Math.floor(s/86400), h=Math.floor(s%86400/3600), m=Math.floor(s%3600/60), sec=s%60, p=v=>String(v).padStart(2,'0');
  return timed?(d?d+'D ':'')+p(h)+':'+p(m)+':'+p(sec):(d?d+' DAY'+(d===1?'':'S'):'GAME DAY'); }
function hwForm(name){ return G.filter(g=>g.played&&(g.home===name||g.away===name)).sort((a,b)=>a.date<b.date?1:-1).slice(0,3).map(g=>{ const us=g.home===name?g.hs:g.as, th=g.home===name?g.as:g.hs; return '<span class="hw-r '+(us>th?'w':'l')+'" title="'+esc((g.home===name?'vs ':'at ')+tshort(g.home===name?g.away:g.home))+' '+us+'-'+th+'">'+(us>th?'W':'L')+'</span>'; }).reverse().join(''); }
function hwHTML(fav, slim){ const g=hwGame(fav); if(!g) return ''; const rv=RIVAL113[fav]; const a=T[fav], b=T[rv]; const la=logoOf(a), lb=logoOf(b);
  const S=series(fav, rv); const rec=seriesRecord(S, fav); const last=S[0]; const timed=!!kickMs(g);
  const lastTxt=last?(last.date.slice(0,4)+': '+esc(tshort(last.hs>last.as?last.home:last.away))+' '+Math.max(last.hs,last.as)+', '+esc(tshort(last.hs>last.as?last.away:last.home))+' '+Math.min(last.hs,last.as)):'';
  const cd='<span class="hw-cd" data-hw="'+esc(g.id)+'">'+hwCd(g)+'</span>';
  if(slim) return '<a class="hw-strip" href="#/game/'+enc(g.id)+'">'+(la?'<img src="'+la.icon+'" alt="">':'')+'<b>HOLY WAR</b>'+(lb?'<img src="'+lb.icon+'" alt="">':'')+cd+'<span class="mini">'+(g.home===fav?'vs ':'at ')+esc(tshort(rv))+' · '+esc(fmtDate(g.date,false))+' ›</span></a>';
  const side=(t,lg)=>'<div class="hw-t">'+(lg?'<img src="'+lg.icon+'" alt="">':'')+'<b>'+(t.ap?'<span class="dim">#'+t.ap+'</span> ':'')+esc(tshort(t.name))+'</b><span class="mini">'+recStr(t.name)+'</span><span class="hw-form">'+hwForm(t.name)+'</span></div>';
  return '<a class="hw-card" href="#/game/'+enc(g.id)+'"><div class="hw-top"><span class="hw-eb">The Holy War · '+esc(fmtDate(g.date,false))+(timed?' · '+esc(kick(g)):' · kickoff time TBA')+(g.tv?' · '+esc(tvShort(g.tv)):'')+'</span></div>'
    +'<div class="hw-main">'+side(a,la)+'<div class="hw-mid"><div class="hw-lab">'+(timed?'KICKOFF IN':'GAME DAY IN')+'</div>'+cd+'<div class="hw-lab">'+(g.home===fav?'at '+esc(tshort(fav)):'at '+esc(tshort(rv)))+'</div></div>'+side(b,lb)+'</div>'
    +'<div class="hw-facts">'+(S.length?'<span><i>Series since '+S[S.length-1].date.slice(0,4)+'</i>'+esc(tshort(fav))+' '+rec.w+'-'+rec.l+(rec.t?'-'+rec.t:'')+'</span>':'')+(lastTxt?'<span><i>Last meeting</i>'+lastTxt+'</span>':'')+(g.spread!=null?'<span><i>Line</i>'+esc(spreadStr(g,{short:true}))+(g.total!=null?' · O/U '+g.total:'')+'</span>':'<span><i>Line</i>not posted yet</span>')+'</div></a>'; }
setInterval(()=>{ document.querySelectorAll('.hw-cd[data-hw]').forEach(el=>{ const g=GI[el.dataset.hw]; if(g) el.textContent=hwCd(g); }); }, 1000);
{ const _rt=renderTeam; renderTeam=function(name){ _rt(name); const tn=norm((name||'').split('#')[0]); const fav=(SETTINGS.fav&&T[SETTINGS.fav])?SETTINGS.fav:'BYU'; if(tn!==fav) return;
    const hw=hwHTML(fav); const lad=ladHTML(fav);
    if(hw){ const at=view.querySelector('.subnav'); if(at) at.insertAdjacentHTML('afterend', hw); }
    if(lad){ const cr=document.getElementById('conf-race'); const sc=document.getElementById('s-scrap'); const anchor=cr||sc; if(anchor) anchor.insertAdjacentHTML('beforebegin', lad); } }; }
{ const _rw=renderWeek; renderWeek=function(w, f){ _rw(w, f); if((+w||CUR_WEEK)!==CUR_WEEK) return; const fav=(SETTINGS.fav&&T[SETTINGS.fav])?SETTINGS.fav:'BYU'; const g=hwGame(fav); if(!g||g.date===todayStr) return; const strip=hwHTML(fav, true); if(!strip) return;
    const top=view.querySelector('.gdtop'); if(top) top.insertAdjacentHTML('afterend', strip); else view.insertAdjacentHTML('afterbegin', strip); }; }
/* patch114: player trends and the Weber State FCS playoff tracker (see patch114.pl) */
function ptVal(g, tn, cat, lab, name){ const b=boxFor(g); if(!b) return null; const sd=boxSide(b,tn); if(!sd) return null; const L=BOXL[cat]||[]; const i=L.indexOf(lab); if(i<0) return null;
  const p=(b.players[sd][cat]||[]).find(x=>dkey(x.n)===dkey(name)); return p?bnum(p.s[i]):0; }
function ptHTML(tn){ const gs=G.filter(g=>g.played&&(g.home===tn||g.away===tn)&&boxFor(g)).sort((a,b)=>a.date<b.date?-1:1); if(gs.length<3) return '';
  const sb=seasonBox(tn); const all=Object.values(sb.players); const v=(e,lab)=>{ const i=(BOXL[e.cat]||[]).indexOf(lab); return i<0?0:e.s[i]; };
  const pick=(cat,lab,k)=>all.filter(e=>e.cat===cat&&v(e,lab)>0).sort((x,y)=>v(y,lab)-v(x,lab)).slice(0,k).map(e=>({n:e.n, cat, lab}));
  const P=pick('passing','YDS',1).concat(pick('rushing','YDS',2), pick('receiving','YDS',3), pick('defensive','TOT',2));
  const ROLE={passing:'passing yards', rushing:'rushing yards', receiving:'receiving yards', defensive:'tackles'};
  const cards=P.map(p=>{ const pts=gs.map(g=>({g, v:ptVal(g,tn,p.cat,p.lab,p.n)})); const played=pts.filter(x=>x.v!=null&&x.v>0); if(played.length<2) return '';
    const avg=played.reduce((s,x)=>s+x.v,0)/played.length; /* the last two games he actually played in; a player who sat both is "out", not cooling off */
    const last2=pts.slice(-2).filter(x=>x.v); const l2=last2.length?last2.reduce((s,x)=>s+x.v,0)/last2.length:null; const r=avg&&l2!=null?l2/avg:1;
    const read=l2==null?'<span class="pt-st">missed the last two</span>':r>=1.15?'<span class="pt-up">▲ heating up</span>':r<=0.85?'<span class="pt-dn">▼ cooling off</span>':'<span class="pt-st">steady</span>';
    const mx=Math.max(...pts.map(x=>x.v||0), 1);
    const bars=pts.map((x,i)=>{ const o=x.g.home===tn?x.g.away:x.g.home; const h=x.v?Math.max(4,Math.round(x.v/mx*56)):2; return '<a class="pt-b'+(i>=pts.length-2?' rec':'')+'" href="#/game/'+enc(x.g.id)+'" title="'+esc((x.g.home===tn?'vs ':'at ')+tshort(o))+': '+(x.v||0)+'"><i style="height:'+h+'px"></i><span data-keep-size>'+esc(jfAb(T[o]||team(o)))+'</span></a>'; }).join('');
    return '<div class="pt"><div class="pt-h"><b>'+esc(p.n)+'</b>'+read+'</div><div class="mini">'+ROLE[p.cat]+' · '+num1(avg)+' a game · '+(l2==null?'did not play the last two games':'last two '+num1(l2))+'</div><div class="pt-bars">'+bars+'</div></div>'; }).filter(Boolean);
  if(!cards.length) return '';
  return '<div class="sec" id="s-trends"><h2>Player trends</h2><span class="muted">game by game · the last two games against the season average</span></div><div class="pt-grid">'+cards.join('')+'</div>'; }
{ const _rt=renderTeam; renderTeam=function(name){ _rt(name); const tn=norm((name||'').split('#')[0]); const fav=(SETTINGS.fav&&T[SETTINGS.fav])?SETTINGS.fav:'BYU'; if(tn!==fav) return; const html=ptHTML(tn); if(!html) return;
    const at=document.getElementById('s-analytics')||document.getElementById('s-stats'); if(at) at.insertAdjacentHTML('beforebegin', html); }; }

/* the Weber State FCS playoff tracker */
const FCS114 = { selection:'2026-11-22', autos:11, atLarge:13, field:24, byes:8,
  outside:{ date:'Oct. 20', src:'NCAA.com (Stan Becton)', txt:'projects Weber State into the field as an at-large team even with losses to Montana State and Northern Arizona, citing its head-to-head win over Idaho.' } };
function fcsRec(tn){ let w=0,l=0,fw=0,fl=0; G.forEach(g=>{ if(!g.played||(g.home!==tn&&g.away!==tn)) return; const us=g.home===tn?g.hs:g.as, th=g.home===tn?g.as:g.hs; const o=T[g.home===tn?g.away:g.home]; const win=us>th; win?w++:l++; if(o&&o.level==='FCS'){ win?fw++:fl++; } }); return {w,l,fw,fl}; }
function wsTrackerHTML(tn){ const t=T[tn]; if(!t||t.level!=='FCS') return ''; const L=lad113(t.conf); const me=L.find(r=>r.t.name===tn); if(!me) return '';
  const R=fcsRec(tn); const left=G.filter(g=>!g.played&&(g.home===tn||g.away===tn)).sort((a,b)=>a.date<b.date?-1:1);
  const days=Math.round((Date.parse(FCS114.selection+'T12:00:00Z')-Date.parse(todayStr+'T12:00:00Z'))/864e5);
  const minL=Math.min(...L.map(r=>r.cl)); const top=L.filter(r=>r.cl===minL); const names=top.map(r=>tshort(r.t.name));
  /* head-to-head results already played among the teams at the top */
  const h2h=[]; G.forEach(g=>{ if(!g.played||!g.conf) return; if(top.some(r=>r.t.name===g.home)&&top.some(r=>r.t.name===g.away)){ const wn=g.hs>g.as?g.home:g.away, ls=wn===g.home?g.away:g.home; h2h.push(esc(tshort(wn))+' beat '+esc(tshort(ls))+' '+Math.max(g.hs,g.as)+'-'+Math.min(g.hs,g.as)); } });
  const vsTop=left.filter(g=>{ const o=g.home===tn?g.away:g.home; return top.some(r=>r.t.name===o); }).map(g=>(g.home===tn?'hosts ':'visits ')+esc(tshort(g.home===tn?g.away:g.home))+' ('+esc(fmtDate(g.date,false))+')');
  const auto='<div class="ws-path"><div class="ws-pl">Path 1 · Automatic bid</div><div>Win the '+esc(t.conf)+'. '+(top.length>1?esc(names.join(', ').replace(/, ([^,]*)$/,' and $1'))+' each have '+(minL===1?'one':minL)+' '+esc(t.conf)+' loss'+(minL===1?'':'es')+'.':esc(names[0])+' leads with '+(minL)+' '+esc(t.conf)+' loss'+(minL===1?'':'es')+'.')
    +(h2h.length?' '+h2h.join('; ')+'.':'')+(vsTop.length&&top.some(r=>r.t.name===tn)?' '+esc(tshort(tn))+' still '+vsTop.join(' and ')+'.':'')+'</div></div>';
  const atl='<div class="ws-path"><div class="ws-pl">Path 2 · At-large</div><div>'+FCS114.atLarge+' spots picked by the committee. '+esc(tshort(tn))+' is '+R.fw+'-'+R.fl+' against FCS teams with '+left.length+' game'+(left.length===1?'':'s')+' left'+(left.every(g=>g.conf)?', all in the '+esc(t.conf):'')+'.</div>'
    +(tn==='Weber State'?'<div class="ws-out"><span class="mini">Outside view · '+esc(FCS114.outside.src)+', '+esc(FCS114.outside.date)+'</span>'+esc(FCS114.outside.txt)+'</div>':'')+'</div>';
  const games=left.map(g=>{ const o=g.home===tn?g.away:g.home; const r=L.find(x=>x.t.name===o); const lg=logoOf(T[o]); const ov=T[o]?fcsRec(o):null;
    return '<a class="lad-g" href="#/game/'+enc(g.id)+'"><span class="mini">'+esc(fmtDate(g.date,false))+'</span>'+(lg?'<img src="'+lg.icon+'" alt="">':'')+'<b>'+(g.home===tn?'vs ':'at ')+esc(tshort(o))+'</b><span class="mini">'+(ov?ov.w+'-'+ov.l:'')+(r?' · '+r.cw+'-'+r.cl+' '+esc(t.conf):'')+'</span>'+(r&&r.cl===minL?'<span class="pill gold">title race</span>':'')+'</a>'; }).join('');
  return '<div class="card ws-card"><div class="hd"><h3>FCS playoff tracker</h3><span class="mini">'+FCS114.field+' teams · selection Sunday, Nov. 22'+(days>0?' · '+days+' days':'')+'</span></div><div class="bd">'
    +'<div class="ws-recs"><span><i>Overall</i>'+R.w+'-'+R.l+'</span><span><i>vs FCS</i>'+R.fw+'-'+R.fl+'</span><span><i>'+esc(t.conf)+'</i>'+me.cw+'-'+me.cl+'</span><span><i>'+esc(t.conf)+' place</i>'+(L.indexOf(me)+1)+getOrdDt(L.indexOf(me)+1)+'</span></div>'
    +auto+atl+(games?'<div class="lad-left"><div class="lad-lh">Still to play</div>'+games+'</div>':'')
    +'<div class="mini" style="margin-top:10px">Format: '+FCS114.autos+' automatic bids (conference champions) and '+FCS114.atLarge+' at-large; the top '+FCS114.byes+' seeds get first-round byes. Records and the race come from this site’s results.</div></div></div>'; }
function bigSkyLadHTML(tn){ const t=T[tn]; const L=lad113(t.conf); const me=L.find(r=>r.t.name===tn); if(!me||L.length<4) return ''; const gb=(x,y)=>((x.cw-y.cw)+(y.cl-x.cl))/2; const n=v=>Math.abs(v)%1?Math.abs(v).toFixed(1):String(Math.abs(v));
  const row=(r,i)=>{ const lg=logoOf(r.t); const d=gb(r,me); return '<a class="wr-row'+(r===me?' me':'')+'" href="#/team/'+enc(r.t.name)+'"><span class="wr-s">'+(i+1)+'</span>'+(lg?'<img class="lad-lg" src="'+lg.icon+'" alt="">':'<span></span>')+'<span class="wr-n">'+esc(tshort(r.t.name))+'</span><span class="wr-wl">'+r.cw+'-'+r.cl+'</span><span class="lad-ov">'+r.ow+'-'+r.ol+'</span><span class="wr-gb">'+(r===me?'—':(d>0?'+':d<0?'−':'')+(d===0?'even':n(d)))+'</span></a>'; };
  let lad='<div class="lad-head"><span></span><span></span><span></span><span class="wr-wl">Conf</span><span class="lad-ov">All</span><span class="wr-gb">vs '+esc(tshort(tn))+'</span></div>'; L.forEach((r,i)=>{ if(i===1) lad+='<div class="wr-line po"><span>Champion gets the automatic bid</span></div>'; lad+=row(r,i); });
  return '<div class="sec" id="s-lad"><h2>'+esc(t.conf)+' ladder</h2><span class="muted">conference records · ties: head-to-head, then fewer losses</span></div><div class="card lad-card"><div class="bd"><div class="wr-lad">'+lad+'</div></div></div>'; }
{ const _rt=renderTeam; renderTeam=function(name){ _rt(name); const tn=norm((name||'').split('#')[0]); if(tn!=='Weber State') return; const tr=wsTrackerHTML(tn); if(!tr) return;
    const at=view.querySelector('.subnav')||view.querySelector('.thead'); if(at) at.insertAdjacentHTML('afterend', tr+bigSkyLadHTML(tn)); }; }
/* ---------- Player stats on team pages (patch116) ----------
   Every player in the team's box scores, by category, summed by seasonBox (follows the All games / vs P4 switch). */
let PST116 = 'passing', PST116_ALL = false;
const PST116_TABS = [['passing','Passing'],['rushing','Rushing'],['receiving','Receiving'],['defense','Defense'],['kicking','Kicking'],['punting','Punting'],['returns','Returns']];
function pst116Data(name){ const fbs=T[name]&&T[name].level==='FBS'; const p4=STATS_P4&&fbs; return {p4, sb:seasonBox(name,p4)}; }
function pst116Inner(name){ const {sb}=pst116Data(name); const all=Object.values(sb.players);
  const at=(e,lab)=>{ if(!e) return 0; const i=(BOXL[e.cat]||[]).indexOf(lab); return i<0?0:(e.s[i]||0); }, den=(e,lab)=>{ if(!e) return 0; const i=(BOXL[e.cat]||[]).indexOf(lab); return i<0?0:(e.den[i]||0); };
  const pg=(v,g)=>g?num1(v/g):'—', avg=(a,b)=>b?num1(a/b):'—', pct=(a,b)=>b?(100*a/b).toFixed(1):'—', big=v=>Number(v||0).toLocaleString();
  const byCat=c=>all.filter(e=>e.cat===c);
  const merge=(cats)=>{ const m={}; cats.forEach(c=>byCat(c).forEach(e=>{ const k=dkey(e.n); const r=m[k]||(m[k]={n:e.n,g:0}); r[c]=e; r.g=Math.max(r.g,e.g||0); })); return Object.values(m); };
  let cols=[], rows=[], sortv=()=>0;
  if (PST116==='passing') { rows=byCat('passing').filter(e=>den(e,'C/ATT')>0).map(e=>({n:e.n,g:e.g,e})); sortv=r=>at(r.e,'YDS');
    cols=[['CMP-ATT',r=>at(r.e,'C/ATT')+'-'+den(r.e,'C/ATT')],['PCT',r=>pct(at(r.e,'C/ATT'),den(r.e,'C/ATT'))],['YDS',r=>big(at(r.e,'YDS'))],['Y/A',r=>avg(at(r.e,'YDS'),den(r.e,'C/ATT'))],['TD',r=>at(r.e,'TD')],['INT',r=>at(r.e,'INT')],
      ['RTG',r=>{ const a=den(r.e,'C/ATT'); return a?num1((8.4*at(r.e,'YDS')+330*at(r.e,'TD')+100*at(r.e,'C/ATT')-200*at(r.e,'INT'))/a):'—'; }],['YDS/G',r=>pg(at(r.e,'YDS'),r.g)]]; }
  else if (PST116==='rushing') { rows=byCat('rushing').filter(e=>at(e,'CAR')>0).map(e=>({n:e.n,g:e.g,e})); sortv=r=>at(r.e,'YDS');
    cols=[['CAR',r=>at(r.e,'CAR')],['YDS',r=>big(at(r.e,'YDS'))],['AVG',r=>avg(at(r.e,'YDS'),at(r.e,'CAR'))],['TD',r=>at(r.e,'TD')],['LONG',r=>r.e.long||0],['YDS/G',r=>pg(at(r.e,'YDS'),r.g)]]; }
  else if (PST116==='receiving') { rows=byCat('receiving').filter(e=>at(e,'REC')>0).map(e=>({n:e.n,g:e.g,e})); sortv=r=>at(r.e,'YDS');
    cols=[['REC',r=>at(r.e,'REC')],['YDS',r=>big(at(r.e,'YDS'))],['AVG',r=>avg(at(r.e,'YDS'),at(r.e,'REC'))],['TD',r=>at(r.e,'TD')],['LONG',r=>r.e.long||0],['YDS/G',r=>pg(at(r.e,'YDS'),r.g)]]; }
  else if (PST116==='defense') { rows=merge(['defensive','interceptions']).filter(r=>at(r.defensive,'TOT')||at(r.interceptions,'INT')); sortv=r=>at(r.defensive,'TOT')+0.001*at(r.defensive,'SACKS');
    cols=[['TOT',r=>at(r.defensive,'TOT')],['SOLO',r=>at(r.defensive,'SOLO')],['TFL',r=>at(r.defensive,'TFL')],['SACKS',r=>at(r.defensive,'SACKS')],['PD',r=>at(r.defensive,'PD')],['QBH',r=>at(r.defensive,'QB HUR')],['INT',r=>at(r.interceptions,'INT')],['TD',r=>at(r.defensive,'TD')+at(r.interceptions,'TD')],['TKL/G',r=>pg(at(r.defensive,'TOT'),r.g)]]; }
  else if (PST116==='kicking') { rows=byCat('kicking').filter(e=>den(e,'FG')||den(e,'XP')).map(e=>({n:e.n,g:e.g,e})); sortv=r=>3*at(r.e,'FG')+at(r.e,'XP');
    cols=[['FG',r=>at(r.e,'FG')+'-'+den(r.e,'FG')],['FG%',r=>pct(at(r.e,'FG'),den(r.e,'FG'))],['LONG',r=>r.e.long||0],['XP',r=>at(r.e,'XP')+'-'+den(r.e,'XP')],['PTS',r=>3*at(r.e,'FG')+at(r.e,'XP')]]; }
  else if (PST116==='punting') { rows=byCat('punting').filter(e=>at(e,'NO')>0).map(e=>({n:e.n,g:e.g,e})); sortv=r=>at(r.e,'NO');
    cols=[['PUNTS',r=>at(r.e,'NO')],['YDS',r=>big(at(r.e,'YDS'))],['AVG',r=>avg(at(r.e,'YDS'),at(r.e,'NO'))],['IN 20',r=>at(r.e,'In 20')],['TB',r=>at(r.e,'TB')],['LONG',r=>r.e.long||0]]; }
  else { rows=merge(['kickReturns','puntReturns']).filter(r=>at(r.kickReturns,'NO')||at(r.puntReturns,'NO')); sortv=r=>at(r.kickReturns,'YDS')+at(r.puntReturns,'YDS');
    cols=[['KR',r=>at(r.kickReturns,'NO')],['KR YDS',r=>big(at(r.kickReturns,'YDS'))],['KR AVG',r=>avg(at(r.kickReturns,'YDS'),at(r.kickReturns,'NO'))],['PR',r=>at(r.puntReturns,'NO')],['PR YDS',r=>big(at(r.puntReturns,'YDS'))],['PR AVG',r=>avg(at(r.puntReturns,'YDS'),at(r.puntReturns,'NO'))],['TD',r=>at(r.kickReturns,'TD')+at(r.puntReturns,'TD')]]; }
  rows.sort((a,b)=>sortv(b)-sortv(a)); const shown=PST116_ALL?rows:rows.slice(0,25);
  let h='<div class="seg pst116-tabs" style="flex-wrap:wrap">'+PST116_TABS.map(x=>'<button type="button" data-pst116="'+x[0]+'" class="'+(PST116===x[0]?'on':'')+'">'+x[1]+'</button>').join('')+'</div>';
  if(!rows.length) return h+'<div class="note" style="margin-top:10px">No '+esc(PST116_TABS.find(x=>x[0]===PST116)[1].toLowerCase())+' numbers in the box scores yet.</div>';
  h+='<div class="tblwrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>Player</th><th class="r">G</th>'+cols.map(c=>'<th class="r">'+esc(c[0])+'</th>').join('')+'</tr></thead><tbody>'
    +shown.map(r=>{ const pos=posOf(name,r.n); return '<tr><td>'+playerLink(name,r.n)+(pos?' <span class="dim">'+esc(pos)+'</span>':'')+'</td><td class="r">'+(r.g||'—')+'</td>'+cols.map(c=>'<td class="r">'+c[1](r)+'</td>').join('')+'</tr>'; }).join('')+'</tbody></table></div>';
  if(rows.length>25) h+='<div style="margin-top:8px"><button type="button" class="btn-link" data-pst116all="1" style="background:none;border:0;color:var(--accent);font-weight:700;cursor:pointer;padding:0">'+(PST116_ALL?'Show the top 25':'Show all '+rows.length)+'</button></div>';
  return h; }
function cfbPlayerStatsHTML(name){ const {p4, sb}=pst116Data(name); if(!sb.g) return '';
  return '<div id="s-pstats" class="sec"><h2>Player stats</h2><span class="muted">every player in the box scores · '+(p4?'vs P4 only':'all games')+' · G = games in the box score</span></div><div class="card"><div class="bd" id="pst116" data-team="'+esc(name)+'">'+pst116Inner(name)+'</div></div>'; }
document.addEventListener('click', e=>{ const w=document.getElementById('pst116'); if(!w||!e.target.closest||!w.contains(e.target)) return; const b=e.target.closest('[data-pst116],[data-pst116all]'); if(!b) return; e.preventDefault();
  if(b.dataset.pst116){ PST116=b.dataset.pst116; PST116_ALL=false; } else PST116_ALL=!PST116_ALL; w.innerHTML=pst116Inner(w.dataset.team); });

/* ---------- What has to happen (patch91) ---------- */
function scnT(x){ if(x==null) return '—'; if(x>0&&x<0.005) return '<1%'; if(x<1&&x>0.995) return '>99%'; return Math.round(x*100)+'%'; }
function scnPct(x){ if(x==null) return '<span class="dim">—</span>'; if(x>0&&x<0.005) return '&lt;1%'; if(x<1&&x>0.995) return '&gt;99%'; return Math.round(x*100)+'%'; }
function scnLeft(name){ return G.filter(g=>!g.played&&!g.live&&(g.home===name||g.away===name)&&g.date<=CFP_SEL&&g.status!=='CANCELED'&&g.status!=='POSTPONED'&&!isTBD(g.home)&&!isTBD(g.away)).sort((a,b)=>a.date<b.date?-1:1); }
function scnStandHTML(t, R){ const rk=t.cfp, P=POLLS.CFP, n=Object.keys(P.ranks).length; if(n<12) return '';
  let today=null; try{ const D=cfpTodayField(); const i=((D&&D.F)||[]).findIndex(x=>(x.t||x).name===t.name); if(i>=0) today=i+1; }catch(e){}
  const ranked=Object.keys(P.ranks).map(k=>({name:k, r:P.ranks[k]})).sort((a,b)=>a.r-b.r);
  const lo=rk?Math.max(1,rk-3):Math.max(1,n-5), hi=rk?Math.min(n,rk+4):n; const show=ranked.filter(x=>x.r>=lo&&x.r<=hi); if(!rk) show.push({name:t.name, r:null});
  const rowH=x=>{ const y=R.by[x.name]; if(!y) return ''; const left=scnLeft(x.name).map(g=>(g.home===x.name?(g.neutral?'vs ':'vs '):'at ')+tshort(g.home===x.name?g.away:g.home)).join(', ');
    const me=x.name===t.name; return '<tr'+(me?' class="hl"':'')+'><td class="r">'+(x.r||'—')+'</td><td>'+chip(x.name,{short:true,norank:true})+' <span class="dim">'+recStr(x.name)+'</span><div class="scn-left">'+(left?'Left: '+esc(left):'Regular season done')+'</div></td><td class="r"><b>'+scnPct(y.make)+'</b></td></tr>'; };
  const lead=rk ? '<b>No. '+rk+'</b> in the committee’s '+esc(P.week||'latest')+' rankings'+(today?' · the <b>No. '+today+' seed</b> if the season ended today':' · <b>outside</b> the field if the season ended today') : 'Not in the committee’s top 25 yet';
  return '<div class="sec"><h2>Where '+esc(t.disp)+' stands</h2><span class="muted">the odds start from the committee’s own order</span></div><div class="card scn-stand"><div class="bd"><div class="scn-lead">'+lead+'</div>'
    +'<div class="tblwrap" style="margin-top:8px"><table class="tbl"><thead><tr><th class="r">CFP</th><th>The teams around '+esc(tshort(t.name))+'</th><th class="r">Playoff</th></tr></thead><tbody>'+show.map(rowH).join('')+'</tbody></table></div>'
    +'<div class="mini" style="margin-top:6px">The rankings came out before this weekend’s games, so the odds already count those results. Conference title games count in the odds even before the matchups are set.</div></div></div>'; }
function renderScenarios(name){ setNav('scenarios'); const t=T[name||cfpFocus()]||T['BYU'];
  if(!t||t.level!=='FBS'){ view.innerHTML=backBar('#/playoff/fbs')+'<div class="note">This page covers FBS teams in the College Football Playoff race.</div>'; return; }
  CFP_FOCUS=t.name; const nm=esc(t.disp), confd=t.conf!=='Ind'&&(CFP_P4.indexOf(t.conf)>=0||CFP_G6.indexOf(t.conf)>=0), cn=esc(t.conf);
  const head=backBar('#/playoff/fbs','<a href="#/playoff/fbs">College Football Playoff</a>')+'<div class="page-head"><div><div class="eyebrow">'+chip(t.name,{norank:true})+' · '+recStr(t.name)+'</div><h1>What has to happen</h1><div class="sub">'+nm+'’s road to '+(confd?'the '+cn+' title game, the '+cn+' title and ':'')+'the College Football Playoff, week by week: what each result does to the odds, and the other games worth rooting for. From '+CFP_SIMS.toLocaleString()+' simulations of the rest of the season.</div></div></div>';
  if(!cfpReady()){ view.innerHTML=head+'<div class="note">Playing out the rest of the season '+CFP_SIMS.toLocaleString()+' times…</div><div class="skel-grid" style="margin-top:12px"><div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div></div>'; const h=location.hash; setTimeout(()=>{ if(location.hash!==h) return; cfpSim(); renderScenarios(t.name); }, 30); return; }
  const R=cfpSim(), x=R.by[t.name], F=R.focus; if(!x||!F){ view.innerHTML=head+'<div class="note">No simulation for '+nm+' yet.</div>'; return; }
  let html=head+'<div class="grid g4" style="margin-bottom:14px">'+(confd?tile(t.conf+' title game',scnT(x.tg),'top two in the standings meet Dec 5')+tile(t.conf+' title',scnT(x.champ),CFP_P4.indexOf(t.conf)>=0?'the champion is in the Playoff':'the best Group of 6 champion is in'):'')+tile('Makes the Playoff',scnT(x.make),t.cfp?'No. '+t.cfp+' in the CFP rankings':(x.seed?'average seed '+num1(x.seed):''))+tile('First-round bye',scnT(x.bye),'a top-4 seed')+'</div>';
  html+=scnStandHTML(t, R);
  /* run the table */
  const bk=F.buckets.filter(b=>b.p>=0.005);
  if(F.left){ html+='<div class="sec"><h2>The simple version</h2><span class="muted">'+F.left+' regular-season game'+(F.left===1?'':'s')+' left</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th>Finish the regular season</th><th class="r">How often</th>'+(confd?'<th class="r">Title game</th><th class="r">'+cn+' title</th>':'')+'<th class="r">Playoff</th><th class="r">Bye</th></tr></thead><tbody>'+bk.map(b=>'<tr'+(b.l===0?' class="hl"':'')+'><td>'+(b.l===0?'<b>Win out</b>':(b.l===4?'4 or more losses':b.l+' more loss'+(b.l===1?'':'es')))+'</td><td class="r">'+scnPct(b.p)+'</td>'+(confd?'<td class="r">'+scnPct(b.tg)+'</td><td class="r">'+scnPct(b.ch)+'</td>':'')+'<td class="r"><b>'+scnPct(b.mk)+'</b></td><td class="r">'+scnPct(b.by)+'</td></tr>').join('')+'</tbody></table></div><div class="mini" style="margin-top:6px">The title game and Playoff columns are the chances <i>given</i> that finish. Losses here are regular-season games only.</div>'; }
  /* week by week */
  const weeks={}; F.games.forEach(o=>{ (weeks[o.g.week]=weeks[o.g.week]||[]).push(o); });
  const side=(o,home)=>home?o.h:o.a; const mt=confd&&x.make<0.03?'tg':'mk';
  const zsw=(o,k)=>{ const p=x[k==='mk'?'make':'tg'], nh=o.ph*R.sims, na=(1-o.ph)*R.sims, se=Math.sqrt(Math.max(p*(1-p),0.0025)*(1/nh+1/na)); return Math.abs(o.h[k]-o.a[k])/se; };
  const rootLine=o=>{ const hs=side(o,1), as=side(o,0); if(hs.mk==null||as.mk==null||o.ph<0.03||o.ph>0.97) return null; if(Math.max(zsw(o,'mk'),confd?zsw(o,'tg'):0)<3) return null; const d=(hs.mk-as.mk)+(confd?0.5*(hs.tg-as.tg):0), dk=Math.abs(hs.mk-as.mk)+(confd?0.5*Math.abs(hs.tg-as.tg):0); return {o, d, dk, home:d>=0}; };
  const lbl=mt==='tg'?'title game':'Playoff';
  const wks=Object.keys(weeks).map(Number).sort((a,b)=>a-b);
  html+='<div class="sec"><h2>Week by week</h2><span class="muted">'+nm+'’s game, then the other results that move its odds the most</span></div>';
  wks.forEach(w=>{ const list=weeks[w]; const me=list.find(o=>o.mine); const others=list.filter(o=>!o.mine).map(rootLine).filter(r=>r&&r.dk>=0.015).sort((a,b)=>b.dk-a.dk).slice(0,5);
    if(!me&&!others.length) return; const d0=(me||list[0]).g.date;
    let c='<div class="card" style="margin-bottom:12px"><div class="hd"><h3>Week '+w+'</h3><span class="mini">'+fmtDate(d0,false)+(me?'':' · '+nm+' is off')+'</span></div><div class="bd">';
    if(me){ const g=me.g, home=team(g.home).name===t.name, opp=home?g.away:g.home; const p=proj(g), pw=home?p.pHome:p.pAway; const W=side(me,home), L=side(me,!home);
      c+='<div class="row"><div class="who"><b>'+(home?'vs ':'at ')+'</b>'+chip(opp)+'<div class="mini">'+esc(fmtDate(g.date,false))+(g.tv?' · '+esc(g.tv):'')+' · '+nm+' wins '+Math.round(pw*100)+'% of the time</div></div><a class="mini" href="#/game/'+g.id+'">Game page ›</a></div>';
      c+='<div class="tblwrap" style="margin-top:6px"><table class="tbl"><thead><tr><th></th>'+(confd?'<th class="r">Title game</th><th class="r">'+cn+' title</th>':'')+'<th class="r">Playoff</th><th class="r">Bye</th></tr></thead><tbody><tr class="hl"><td><b>With a win</b></td>'+(confd?'<td class="r">'+scnPct(W.tg)+'</td><td class="r">'+scnPct(W.ch)+'</td>':'')+'<td class="r"><b>'+scnPct(W.mk)+'</b></td><td class="r">'+scnPct(W.by)+'</td></tr><tr><td>With a loss</td>'+(confd?'<td class="r">'+scnPct(L.tg)+'</td><td class="r">'+scnPct(L.ch)+'</td>':'')+'<td class="r"><b>'+scnPct(L.mk)+'</b></td><td class="r">'+scnPct(L.by)+'</td></tr></tbody></table></div>'; }
    if(others.length){ c+='<div class="mini" style="margin:10px 0 4px;font-weight:700;letter-spacing:.04em;text-transform:uppercase">Also root for</div>'+others.map(r=>{ const g=r.o.g, wn=r.home?g.home:g.away, ls=r.home?g.away:g.home; const good=side(r.o,r.home), bad=side(r.o,!r.home); const pr=r.home?r.o.ph:1-r.o.ph;
      return '<div class="row"><div class="who">'+chip(wn,{short:true})+' <span class="dim">over</span> '+chip(ls,{short:true})+'<div class="mini">'+nm+' '+lbl+' odds '+scnPct(good[mt])+' if it happens, '+scnPct(bad[mt])+' if not'+(mt==='mk'&&confd&&Math.abs(good.tg-bad.tg)>=0.015?' · title game '+scnPct(good.tg)+' vs '+scnPct(bad.tg):'')+' · '+Math.round(pr*100)+'% likely</div></div><a class="mini" href="#/game/'+g.id+'">›</a></div>'; }).join(''); }
    c+='</div></div>'; html+=c; });
  /* the league race */
  if(confd){ const l=R.rows.filter(r=>r.t.conf===t.conf).sort((a,b)=>b.tg-a.tg).slice(0,6);
    html+='<div class="sec"><h2>The '+cn+' race</h2><span class="muted">the other contenders</span></div><div class="grid g2">'+cfpRaceCard('Reaches the title game','top two in the standings',l,'tg')+cfpRaceCard('Wins the '+cn,'the title game included',l.slice().sort((a,b)=>b.champ-a.champ),'champ')+'</div>'; }
  html+='<div class="note" style="margin-top:14px"><b>How to read this.</b> Every simulation plays out the whole season, so each line is “of the seasons where that happened, how often '+nm+' got there.” The “also root for” games are picked by how much they move '+nm+'’s odds; a swing of a point or two can be simulation noise. The committee part starts from its latest rankings and moves each team by what happens after them: a loss costs about a spot or more depending on the opponent, a win over a good team helps a little, and a conference title helps. Conference tiebreakers are simplified (league record, head-to-head, overall record), so treat these as a guide, not a guarantee. <a href="#/playoff/fbs">See the full projected bracket ›</a></div>';
  view.innerHTML=html; }
/* patch103: the bracket if the season ended today, from the committee's rankings once they exist, the AP poll until then */
/* Playoff ranking tile on team pages (2026-11-10, Jamo: "Add playoff ranking to team pages in CFB"): the committee's
   rank, its move from the week before, and where the team stands if the season ended today (cfpTodayField). FBS only,
   once the committee has ranked teams (CFP_ON). */
function cfpRankTile(t){ if(!t||t.level!=='FBS'||!CFP_ON) return ''; const P=POLLS.CFP, r=P.ranks[t.name], pv=P.prev[t.name]; let mv='', seed='';
  if(r&&pv){ if(pv==='NR') mv='new this week'; else { const d=(+pv)-r; mv=d>0?'up '+d+' from No. '+pv:d<0?'down '+(-d)+' from No. '+pv:'same as last week'; } }
  try{ const D=cfpTodayField(); const x=D.F.find(y=>y.t.name===t.name); if(x) seed=x.seed+' seed if the season ended today'; else if(D.out.some(y=>y.t.name===t.name)) seed='first four out if the season ended today'; }catch(e){}
  return tile('Playoff ranking', r?'No. '+r:'Not ranked', [mv, seed].filter(Boolean).join(' · ')||'outside the committee’s top 25'); }
function cfpTodayField(){ const useCFP=Object.keys(POLLS.CFP.ranks).length>=12; const P=useCFP?POLLS.CFP:POLLS.AP;
  const ranked=Object.entries(P.ranks).map(([n,r])=>({t:T[n],r:+r})).filter(x=>x.t&&x.t.level==='FBS').sort((a,b)=>a.r-b.r); const pick=new Map(), why={};
  CFP_P4.forEach(c=>{ /* 12-03: once the league's title game is played, its champion holds the automatic bid (an unranked champion is seeded last) */ const cg=ccgOf(c), cw=cg&&cg.played&&cg.hs!=null&&cg.as!=null?norm(cg.hs>cg.as?cg.home:cg.away):null; const x=cw?(ranked.find(y=>y.t.name===cw)||(T[cw]?{t:T[cw],r:99}:null)):ranked.find(y=>y.t.conf===c); if(x){ pick.set(x.t.name,x); why[x.t.name]=cw?c+' champion':'highest-ranked '+c+' team'; } });
  const g=ranked.find(y=>CFP_G6.indexOf(y.t.conf)>=0&&!pick.has(y.t.name)); if(g){ pick.set(g.t.name,g); why[g.t.name]='highest-ranked Group of 6 team'; }
  else { /* patch132: nobody from the Group of 6 in this ranking - the bid still goes to one; it takes the 12 seed */
    const g6=Object.values(T).filter(t=>t.level==='FBS'&&CFP_G6.indexOf(t.conf)>=0);
    const ap=useCFP?Object.entries(POLLS.AP.ranks).map(([n,r])=>({t:T[n],r:+r})).filter(x=>x.t&&x.t.level==='FBS'&&CFP_G6.indexOf(x.t.conf)>=0).sort((a,b)=>a.r-b.r)[0]:null;
    const wl=t=>{ let w=0,l=0; G.forEach(x=>{ if(!x.played||x.level!=='FBS'&&!x.fbs) return; if(x.home!==t.name&&x.away!==t.name) return; const won=(x.home===t.name)===(x.hs>x.as); if(won) w++; else l++; }); return w-l; };
    const best=ap?ap.t:g6.slice().sort((a,b)=>(wl(b)-wl(a))||((b.rating||0)-(a.rating||0)))[0];
    if(best&&!pick.has(best.name)){ pick.set(best.name,{t:best,r:99}); why[best.name]='Group of 6 bid'+(ap?' (not in the CFP top 25; AP No. '+ap.r+')':' (unranked; best record)'); } }
  const nd=ranked.find(y=>y.t.name==='Notre Dame'); if(nd&&nd.r<=12&&!pick.has(nd.t.name)){ pick.set(nd.t.name,nd); why[nd.t.name]='Notre Dame, in the top 12'; }
  for(const y of ranked){ if(pick.size>=12) break; if(!pick.has(y.t.name)){ pick.set(y.t.name,y); why[y.t.name]='at-large'; } }
  const F=[...pick.values()].sort((a,b)=>a.r-b.r).map((x,i)=>({t:x.t, seed:i+1, rk:x.r>=99?null:x.r, why:why[x.t.name]}));
  return {F, cfp:useCFP, week:P.week, out:ranked.filter(y=>!pick.has(y.t.name)).slice(0,4)}; }
function cfpTodayHTML(){ const D=cfpTodayField(); if(D.F.length<12) return ''; const src=D.cfp?'the College Football Playoff rankings':'the AP poll';
  const rows=D.F.map(x=>'<tr class="click'+(SETTINGS.fav===x.t.name||(!SETTINGS.fav&&x.t.name==='BYU')?' hl':'')+'" data-href="#/team/'+enc(x.t.name)+'"><td class="rk num">'+x.seed+'</td><td>'+chip(x.t.name,{norank:true})+'</td><td class="num">'+recStr(x.t.name)+'</td><td class="num">'+(x.rk?'No. '+x.rk:'NR')+'</td><td class="muted">'+esc(x.why)+(x.seed<=4?' · first-round bye':'')+'</td></tr>').join('');
  return '<div class="sec"><h2>If the season ended today</h2><span class="muted">seeded by '+src+(D.week?' ('+esc(D.week)+')':'')+(D.cfp?'':' until the committee releases its first rankings')+'</span></div>'
    +cfpBracketHTML(D.F)
    +'<div class="grid g2" style="margin-top:14px"><div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">Seed</th><th>Team</th><th class="num">Record</th><th class="num">'+(D.cfp?'CFP':'AP')+'</th><th>How it gets in</th></tr></thead><tbody>'+rows+'</tbody></table></div>'
    +'<div class="card"><div class="hd"><h3>First four out</h3><span class="mini">next in '+src+'</span></div><div class="bd">'+(D.out.length?D.out.map(y=>'<div class="cfp-out">'+chip(y.t.name,{norank:true})+' <span class="dim">No. '+y.r+' · '+recStr(y.t.name)+'</span></div>').join(''):'<div class="mini">Nobody else is ranked.</div>')
    +'<div class="mini" style="margin-top:10px">'+(D.cfp?'':'The committee’s own rankings start in early November and replace the AP poll here automatically. ')+'Until conference title games are played, the highest-ranked team in each power conference stands in for its champion.</div></div></div></div>'; }
function renderCFP(){ setNav('playoff');
  const head='<div class="page-head"><div><div class="eyebrow">College Football Playoff</div><h1>Playoff bracket</h1><div class="sub">The 2026 rules: the SEC, Big Ten, Big 12 and ACC champions are in automatically, so is the highest-ranked team from the other six leagues, and Notre Dame is in if it finishes in the top 12. The highest-ranked teams left fill out the 12, and seeds follow the ranking straight down. The bracket up top is today’s field from the current rankings; the projection below plays out the rest of the season '+CFP_SIMS.toLocaleString()+' times using this page’s power ratings, starting from the committee’s latest rankings.</div></div></div>'+playoffSeg('fbs');
  if(!cfpReady()){ view.innerHTML=head+'<div class="note">Playing out the rest of the season '+CFP_SIMS.toLocaleString()+' times…</div><div class="skel-grid" style="margin-top:12px"><div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div></div><div class="skel skel-row"></div><div class="skel skel-row"></div>'; const h=location.hash; setTimeout(()=>{ if(location.hash!==h) return; cfpSim(); renderCFP(); }, 30); return; }
  const R=cfpSim(), F=R.field; const fav=SETTINGS.fav&&T[SETTINGS.fav]; const me=(fav&&fav.level==='FBS')?fav:T['BYU'];
  const fave=R.rows.slice().sort((a,b)=>b.title-a.title)[0]; const g6=R.rows.slice().sort((a,b)=>b.g6-a.g6)[0]; const mx=me&&R.by[me.name];
  let html=head+cfpTodayHTML()+'<div class="sec"><h2>Projected at season’s end</h2><span class="muted">from '+CFP_SIMS.toLocaleString()+' simulations</span></div><div class="grid g4" style="margin-bottom:14px">'+tile('Title favorite',fave.t.disp,pct(fave.title)+' to win it all')+tile('Projected No. 1 seed',F[0].t.disp,'first-round bye '+pct(F[0].bye))+(mx?tile(me.disp,mx.make<0.005&&mx.make>0?'<1%':pct(mx.make),'makes the field · '+pct(mx.champ)+' '+me.conf+' title'):'')+tile('Group of 6 bid',g6.t.disp,pct(g6.g6)+' to be the top-ranked team')+'</div>';
  html+='<div class="sec"><h2>Projected final bracket</h2><span class="muted">most likely field, seeded by where each team ranks on average</span></div>'+cfpBracketHTML(F);
  html+='<div class="sec"><h2>The field</h2><span class="muted">how each team gets in</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">Seed</th><th>Team</th><th>Conf</th><th>Record</th><th>Bid</th><th class="r">Playoff</th><th class="r">Title</th></tr></thead><tbody>'+F.map(x=>'<tr class="click'+(SETTINGS.fav===x.t.name?' hl':'')+'" data-href="#/team/'+enc(x.t.name)+'"><td class="rk num">'+x.seed+'</td><td>'+chip(x.t.name,{norank:true})+'</td><td class="muted">'+esc(x.t.conf)+'</td><td>'+recStr(x.t.name)+'</td><td class="small">'+(x.how==='auto'?'<span class="pill acc">Auto</span>':'')+esc(x.bid)+'</td><td class="r">'+cfpPct(x.make)+'</td><td class="r">'+cfpPct(x.title)+'</td></tr>').join('')+'</tbody></table></div>';
  const lastIn=F.filter(x=>x.how==='at-large').sort((a,b)=>a.make-b.make).slice(0,4), firstOut=R.out.slice(0,4);
  const bub=(x,lbl)=>'<div class="row'+(SETTINGS.fav===x.t.name?' fav':'')+'"><div class="who">'+chip(x.t.name,{norank:true})+'<div class="mini">'+recStr(x.t.name)+' · '+esc(x.t.conf)+' · '+lbl+'</div></div><b>'+cfpPct(x.make)+'</b></div>';
  html+='<div class="grid g2" style="margin-top:14px"><div class="card cfp-race"><div class="hd"><h3>Last four in</h3><span class="mini">lowest odds in the projected field</span></div><div class="bd">'+lastIn.map(x=>bub(x,'seed '+x.seed)).join('')+'</div></div><div class="card cfp-race"><div class="hd"><h3>First four out</h3><span class="mini">best odds outside it</span></div><div class="bd">'+firstOut.map(x=>bub(x,'projects '+num1(x.w)+'-'+num1(x.l))).join('')+'</div></div></div>';
  if(me) html+=cfpMeCard(R, me);
  const odds=R.rows.filter(x=>x.make>=0.005).sort((a,b)=>b.make-a.make||b.title-a.title).slice(0,40);
  html+='<div class="sec"><h2>Playoff odds</h2><span class="muted">every team with at least a 1-in-200 shot</span></div><div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th>Conf</th><th>Record</th><th class="r">Proj.</th><th class="r">Rating</th><th class="r">Conf title</th><th class="r">Playoff</th><th class="r">Bye</th><th class="r">Semis</th><th class="r">Final</th><th class="r">Title</th></tr></thead><tbody>'+odds.map((x,i)=>'<tr class="click'+(SETTINGS.fav===x.t.name?' hl':'')+'" data-href="#/team/'+enc(x.t.name)+'"><td class="rk num">'+(i+1)+'</td><td>'+chip(x.t.name,{norank:true})+'</td><td class="muted">'+esc(x.t.conf)+'</td><td>'+recStr(x.t.name)+'</td><td class="r muted">'+num1(x.w)+'-'+num1(x.l)+'</td><td class="r">'+num1(x.t.rating)+'</td><td class="r">'+(x.t.conf==='Ind'?'<span class="dim">n/a</span>':cfpPct(x.champ))+'</td><td class="r"><b>'+cfpPct(x.make)+'</b></td><td class="r">'+cfpPct(x.bye)+'</td><td class="r">'+cfpPct(x.sf)+'</td><td class="r">'+cfpPct(x.fin)+'</td><td class="r">'+cfpPct(x.title)+'</td></tr>').join('')+'</tbody></table></div><div class="mini" style="margin-top:8px">Proj. is the average final record at Selection Day, a conference title game included when a team plays in one.</div>';
  const races=CFP_P4.concat(CFP_G6).map(c=>{ const l=R.rows.filter(x=>x.t.conf===c).sort((a,b)=>b.champ-a.champ); return cfpRaceCard(esc(CONF_LONG[c]||c), 'chance to win the league', l.slice(0,5), 'champ'); });
  const g6l=R.rows.filter(x=>x.g6>0).sort((a,b)=>b.g6-a.g6).slice(0,6);
  html+='<div class="sec"><h2>Conference races</h2><span class="muted">each league crowns its champion in a title game on Dec 4-5</span></div><div class="grid g3 cfp-races">'+cfpRaceCard('Group of 6 bid','top-ranked team from the other six leagues',g6l,'g6')+races.join('')+'</div>';
  html+='<div class="note" data-sim-ms="'+R.ms+'" style="margin-top:14px"><b>How this works.</b> Each simulation plays every remaining game with this page’s win probabilities, and lets each team’s strength drift a little (about '+num1(R.sig)+' points), since early-season ratings can be off. The top two in each league standings meet for the title (division winners in the Sun Belt). Then every team is ranked the way a committee roughly does it: its record against what a playoff-level team would expect from the same schedule, plus how good the team is. The 12 are picked under the 2026 rules and the bracket is played out, the first round on the higher seed’s field. Army-Navy is Dec 12, after Selection Day on Dec 6, so it does not count. '+R.unplayed+' games are left to play before then.</div>';
  view.innerHTML=html; cfpLines(); }
function cfpTile(t){ if(!t||t.level!=='FBS') return ''; { const O=cfpOfficial(); if(O&&O.F&&O.F.length>=12) return ''; } /* 12-08 tighten: once the committee sets the field the odds are settled; the Playoff card on the page says in or out */ if(!cfpReady()){ setTimeout(()=>{ const el=document.getElementById('cfp-tile'); if(!el||el.dataset.team!==t.name) return; cfpSim(); const e2=document.getElementById('cfp-tile'); if(e2&&e2.dataset.team===t.name) e2.outerHTML=cfpTile(t); }, 60); return '<a class="tile tile-link" id="cfp-tile" data-team="'+esc(t.name)+'" href="#/scenarios/'+enc(t.name)+'"><div class="lbl">Playoff odds</div><div class="val">…</div><div class="sub">simulating the season…</div></a>'; } const x=cfpSim().by[t.name]; if(!x) return ''; return '<a class="tile tile-link" id="cfp-tile" data-team="'+esc(t.name)+'" href="#/scenarios/'+enc(t.name)+'"><div class="lbl">Playoff odds</div><div class="val">'+(x.make<0.005&&x.make>0?'&lt;1%':Math.round(x.make*100)+'%')+'</div><div class="sub">'+(t.conf==='Ind'?'what has to happen ›':pct(x.champ)+' league title · scenarios ›')+'</div></a>'; }
/* ---------- in-page section links ---------- */
/* The team-page subnav points at sections inside the page. A bare "#s-sched" href reads as a route to the hash
   router and lands on the home page, so the links carry the full team hash and are handled here: scroll to the
   section, clear of the sticky header, and light up the chip you are reading. */
let SUBNAV=null, SUBRAF=0, QUIET=false;
function stickyOffset(){ let o=10; document.querySelectorAll('.top, .subnav').forEach(el=>{ const cs=getComputedStyle(el); if(cs.position==='sticky'||cs.position==='fixed') o+=el.getBoundingClientRect().height; }); return o; }
/* jump, never animate: a smooth scroll is silently ignored by some browsers when the tab is not painting */
function gotoSection(el){ if(!el) return; const top=Math.max(0, el.getBoundingClientRect().top+window.scrollY-stickyOffset()); window.scrollTo(0, top); }
function initSubnav(){ SUBNAV=null; const nav=document.querySelector('.subnav'); if(!nav) return; const links=[].slice.call(nav.querySelectorAll('a[data-sec]')); const secs=links.map(a=>document.getElementById(a.dataset.sec)).filter(Boolean); if(!secs.length) return; SUBNAV={links,secs}; markSubnav(); }
function markSubnav(){ if(!SUBNAV) return; if(!document.body.contains(SUBNAV.links[0])){ SUBNAV=null; return; } const off=stickyOffset()+18; let cur=SUBNAV.secs[0]; SUBNAV.secs.forEach(x=>{ if(x.getBoundingClientRect().top-off<=0) cur=x; }); SUBNAV.links.forEach(a=>a.classList.toggle('on', a.dataset.sec===cur.id)); }
window.addEventListener('scroll', ()=>{ if(!SUBNAV) return; const n=Date.now(); if(n-SUBRAF<80) return; SUBRAF=n; markSubnav(); }, {passive:true});
document.addEventListener('click', e=>{ const a=e.target.closest('a[data-sec]'); if(!a) return; const el=document.getElementById(a.dataset.sec); if(!el) return; e.preventDefault(); gotoSection(el); markSubnav(); const href=a.getAttribute('href'); if(href&&history.replaceState) history.replaceState(history.state,'',href); });
/* ---------- box score: key numbers up top, then each team ---------- */
function bxPctStr(f){ const p=bfrac(f); return p[1] ? Math.round(100*p[0]/p[1])+'%' : ''; }
function bxKeysHTML(g, a, h, ta, th, playsA, playsH){ const ca=uiColor(a), ch=uiColor(h); const keys=[];
  const add=(lab, va, vh, na, nh)=>{ if((va==null||va==='')&&(vh==null||vh==='')) return; keys.push({lab, va:va==null?'—':String(va), vh:vh==null?'—':String(vh), na:na||0, nh:nh||0}); };
  add('Total yards', ta.totalYards, th.totalYards, bnum(ta.totalYards), bnum(th.totalYards));
  add('Passing', ta.netPassingYards, th.netPassingYards, bnum(ta.netPassingYards), bnum(th.netPassingYards));
  add('Rushing', ta.rushingYards, th.rushingYards, bnum(ta.rushingYards), bnum(th.rushingYards));
  if(playsA&&playsH) add('Yards per play', num1(bnum(ta.totalYards)/playsA), num1(bnum(th.totalYards)/playsH), bnum(ta.totalYards)/playsA, bnum(th.totalYards)/playsH);
  if(ta.adv&&th.adv){ const A=ta.adv, H=th.adv; const s2=v=>(v>0?'+':'')+v.toFixed(2), yl=v=>v>50?'opp '+Math.round(100-v):'own '+Math.round(v);
    if(A.en&&H.en) add('EPA per play', s2(A.ep/A.en), s2(H.ep/H.en), Math.max(0.05,A.ep/A.en+1), Math.max(0.05,H.ep/H.en+1));
    if(A.n&&H.n) add('Success rate', Math.round(100*A.sc/A.n)+'%', Math.round(100*H.sc/H.n)+'%', A.sc/A.n, H.sc/H.n);
    add('Big plays (20+ yds)', A.bg, H.bg, A.bg, H.bg);
    if(A.dr&&H.dr) add('Average start', yl(A.fp/A.dr), yl(H.fp/H.dr), A.fp/A.dr, H.fp/H.dr); }
  if(ta.thirdDownEff||th.thirdDownEff){ const fa=bfrac(ta.thirdDownEff), fh=bfrac(th.thirdDownEff); add('3rd down', (ta.thirdDownEff||'—')+(bxPctStr(ta.thirdDownEff)?' · '+bxPctStr(ta.thirdDownEff):''), (th.thirdDownEff||'—')+(bxPctStr(th.thirdDownEff)?' · '+bxPctStr(th.thirdDownEff):''), fa[1]?fa[0]/fa[1]:0, fh[1]?fh[0]/fh[1]:0); }
  if(ta.rzT!=null||th.rzT!=null){ const rzs=o=>o.rzT==null?'—':o.rzT?o.rzTD+' of '+o.rzT+' TDs':'no trips'; add('Red zone', rzs(ta), rzs(th), ta.rzT?ta.rzTD/ta.rzT:0, th.rzT?th.rzTD/th.rzT:0); }
  add('Turnovers', ta.turnovers, th.turnovers, bnum(ta.turnovers), bnum(th.turnovers));
  if(ta.possessionTime||th.possessionTime) add('Possession', ta.possessionTime, th.possessionTime, bsecs(ta.possessionTime), bsecs(th.possessionTime));
  if(!keys.length) return '';
  const lg=t=>logoOf(t)?'<img src="'+logoOf(t).icon+'" alt="">':'<i style="background:'+uiColor(t)+'"></i>';
  return '<div class="bxkeys"><div class="bxk-head"><span>'+lg(a)+esc(tshort(a.name))+'</span><em>'+(g.played?'final':'so far')+'</em><span>'+esc(tshort(h.name))+lg(h)+'</span></div><div class="bxk-grid">'+keys.map(k=>{ const tot=k.na+k.nh; const pa=tot?Math.min(95,Math.max(5,Math.round(100*k.na/tot))):50; return '<div class="bxk"><div class="bxk-t"><span>'+esc(k.va)+'</span><em>'+esc(k.lab)+'</em><span>'+esc(k.vh)+'</span></div><div class="bxk-b"><i style="width:'+pa+'%;background:'+ca+'"></i><i style="width:'+(100-pa)+'%;background:'+ch+'"></i></div></div>'; }).join('')+'</div></div>'; }
function bxTopHTML(t, pl){ const L=c=>BOXL[c]||[]; const val=(p,c,lab)=>{ const i=L(c).indexOf(lab); return i<0?'':String(p.s[i]==null?'':p.s[i]); };
  const best=(c,lab)=>{ const rows=pl[c]; if(!rows||!rows.length) return null; const i=L(c).indexOf(lab); if(i<0) return null; return rows.slice().sort((x,y)=>bnum(y.s[i])-bnum(x.s[i]))[0]; };
  const items=[]; const num=v=>bnum(v);
  const p=best('passing','YDS'); if(p) items.push(['Passing', p.n, val(p,'passing','C/ATT')+', '+val(p,'passing','YDS')+' yds'+(num(val(p,'passing','TD'))?', '+val(p,'passing','TD')+' TD':'')+(num(val(p,'passing','INT'))?', '+val(p,'passing','INT')+' INT':'')]);
  const r=best('rushing','YDS'); if(r) items.push(['Rushing', r.n, val(r,'rushing','CAR')+' car, '+val(r,'rushing','YDS')+' yds'+(num(val(r,'rushing','TD'))?', '+val(r,'rushing','TD')+' TD':'')]);
  const w=best('receiving','YDS'); if(w) items.push(['Receiving', w.n, val(w,'receiving','REC')+' rec, '+val(w,'receiving','YDS')+' yds'+(num(val(w,'receiving','TD'))?', '+val(w,'receiving','TD')+' TD':'')]);
  const d=best('defensive','TOT'); if(d) items.push(['Defense', d.n, val(d,'defensive','TOT')+' tackles'+(num(val(d,'defensive','SACKS'))?', '+val(d,'defensive','SACKS')+' sack'+(num(val(d,'defensive','SACKS'))===1?'':'s'):'')+(num(val(d,'defensive','TFL'))?', '+val(d,'defensive','TFL')+' TFL':'')]);
  if(!items.length) return '';
  return '<div class="bxtop">'+items.map(x=>'<div class="bxt"><span class="k">'+esc(x[0])+'</span><b>'+playerLink(t.name,x[1])+'</b><span class="v">'+esc(x[2])+'</span></div>').join('')+'</div>'; }
/* One line of why the game matters, folded into the scoreboard row: the hand-written angle or the
   generated storyline before kickoff, the ESPN headline afterwards. */
function gameNoteHTML(g){ let txt=''; if(g.played){ const hl=headlineFor(g); txt = esc(hl||unesc(hook(g))); } else { const hand=PREVIEWS[g.id]; txt = (hand&&hand.angle) ? hand.angle : storyline(g); } return txt ? '<div class="gmnote">'+txt+'</div>' : ''; }
/* ---------- polls: movement and panel size ---------- */
/* Every poll ships last week's rank and the first-place votes; these turn them into a column you can read. */
function pollMove(P, name){ const now=P.ranks[name]; const pv=P.prev?P.prev[name]:null; if(!now||pv==null||pv==='') return '<span class="dim">—</span>'; const n=parseInt(String(pv).replace(/[^0-9]/g,''),10); if(isNaN(n)) return '<span class="pos">new</span>'; const d=n-now; if(d>0) return '<span class="pos">&#9650;'+d+'</span>'; if(d<0) return '<span class="neg">&#9660;'+(-d)+'</span>'; return '<span class="dim">&ndash;</span>'; }
function pollVoters(P){ return Object.keys(P.fpv||{}).reduce((a,k)=>a+P.fpv[k],0); }
function pollPts(P, name){ const p=P.pts[name]; const f=P.fpv?P.fpv[name]:0; return (p==null?'—':p.toLocaleString())+(f?' <span class="dim">('+f+')</span>':''); }
/* ---------- visual helpers: small logos, win-probability bar, game of the week ---------- */
function tlogo(t, cls){ const lg=logoOf(t); const c=cls||'wlogo'; return lg ? '<img class="'+c+'" src="'+lg.icon+'" alt="" loading="lazy">' : '<span class="'+c+' wsw" style="background:'+uiColor(t)+'"></span>'; }
/* two team colors that would read as one bar get the home side swapped for a neutral */
function pairColors(a, h){ const ca=uiColor(a), ch=uiColor(h); const x=hexRgb(String(ca)), y=hexRgb(String(ch)); if(x&&y&&contrast(x,y)<1.35) return [ca, 'var(--ink-3)']; return [ca, ch]; }
/* the model's win chance as one split bar in team colors (pre-game numbers for a finished game) */
function wpBarHTML(g){ if(g.tbd) return ''; const a=team(g.away), h=team(g.home); const p=projAt(g); const pa=Math.round(p.pAway*100), ph=100-pa; const [ca,ch]=pairColors(a,h); const lbl=(g.played||g.live)?'pregame win chance':'model win chance';
  return '<div class="wpb"><div class="wpb-top"><span class="wpb-t">'+tlogo(a,'wpb-logo')+'<b>'+pa+'%</b><span class="wpb-n">'+esc(tshort(a.name))+'</span></span><span class="wpb-mid">'+lbl+'</span><span class="wpb-t r"><span class="wpb-n">'+esc(tshort(h.name))+'</span><b>'+ph+'%</b>'+tlogo(h,'wpb-logo')+'</span></div><div class="wpb-bar"><i style="width:'+pa+'%;background:'+ca+'"></i><i style="width:'+ph+'%;background:'+ch+'"></i></div></div>'; }
/* Game of the week: the most interesting game still to be played this week, as a big two-logo card */
function gotwPick(w){ const gs=G.filter(g=>g.week===w&&!g.played&&!g.live&&!g.tbd&&!g.fcsOnly&&g.status!=='CANCELED'&&g.status!=='POSTPONED'); if(!gs.length) return null; return gs.map(g=>({g,s:interest(g)})).sort((x,y)=>y.s-x.s)[0].g; }
function gotwHTML(w){ const g=gotwPick(w); if(!g) return ''; const a=team(g.away), h=team(g.home); const [ca,ch]=pairColors(a,h);
  const plate=t=>{ const lg=logoOf(t); return '<div class="plate">'+(lg?'<img src="'+(lg.espn?lg.wm:lg.icon)+'" alt="">':'<span class="plate-mono" style="background:'+uiColor(t)+';color:'+monoInk(uiColor(t))+'">'+esc(t.disp.split(/\s+/).filter(s=>/[A-Za-z]/.test(s)).map(s=>s[0].toUpperCase()).slice(0,3).join(''))+'</span>')+'</div>'; };
  const side=(t,x)=>'<div class="gotw-team '+x+'">'+plate(t)+'<div class="gotw-nm">'+(t.ap?'<span class="rk">#'+t.ap+'</span> ':'')+esc(t.disp)+'</div><div class="gotw-rec">'+recOrFcs(t)+(t.conf&&!t.other?' · '+esc(t.conf):'')+'</div></div>';
  const mid='<div class="gotw-mid"><div class="gotw-kick">'+esc(fmtDate(g.date,true).slice(0,3))+' '+esc(kick(g))+'</div><div class="gotw-tv">'+esc(tvShort(g.tv)||'TV TBD')+'</div>'+(g.spread!=null?'<div class="gotw-line">'+esc(spreadStr(g,{short:true}))+'</div>':'')+(g.total!=null?'<div class="gotw-ou">O/U '+g.total+'</div>':'')+'</div>';
  const story=(PREVIEWS[g.id]&&PREVIEWS[g.id].angle)||storyline(g);
  return '<a class="gotw" href="#/game/'+g.id+'" style="--ca:'+ca+';--ch:'+ch+'"><div class="gotw-tag"><span>Game of the week</span><span class="gotw-at">'+esc(g.neutral?g.neutral:(h.stadium||''))+'</span></div><div class="gotw-row">'+side(a,'a')+mid+side(h,'h')+'</div>'+wpBarHTML(g)+(story?'<div class="gotw-story">'+story+'</div>':'')+'</a>'; }
/* ---------- conference title odds (team pages) ---------- */
/* FBS leagues come straight from the playoff simulation, which already plays every remaining game and each league's
   title game. FCS leagues have no title game (the best conference record wins and ties are shared), so they get their
   own quick simulation of the remaining league games, with the same ratings, home field and rating drift. */
const CONF_CACHE={};
function fcsConfSim(conf){ const key=conf+'|'+cfpKey(); if(CONF_CACHE[key]) return CONF_CACHE[key];
  const mem=Object.values(T).filter(t=>t.level==='FCS'&&t.conf===conf); if(mem.length<2) return null;
  const idx={}; mem.forEach((t,i)=>idx[t.name]=i); const n=mem.length;
  const gs=G.filter(g=>g.conf&&idx[g.home]!=null&&idx[g.away]!=null&&g.status!=='CANCELED'&&g.status!=='POSTPONED');
  const left=gs.filter(g=>!g.played); const cw0=new Int16Array(n), cl0=new Int16Array(n), gp=new Int16Array(n);
  gs.forEach(g=>{ const h=idx[g.home], a=idx[g.away]; gp[h]++; gp[a]++; if(!g.played) return; if(g.hs>g.as){ cw0[h]++; cl0[a]++; } else { cw0[a]++; cl0[h]++; } });
  const S=4000, SIG=2+6*(gs.length?left.length/gs.length:0); const rnd=cfpRng(4242^cfpKey()^(conf.length*977));
  const gauss=()=>{ let u=0; while(u===0) u=rnd(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*rnd()); };
  const share=new Float64Array(n), outright=new Float64Array(n), wSum=new Float64Array(n), r=new Float64Array(n), cw=new Int16Array(n), cl=new Int16Array(n);
  const H=left.map(g=>idx[g.home]), A=left.map(g=>idx[g.away]), NEU=left.map(g=>g.neutral?0:HFA);
  for(let s=0;s<S;s++){ for(let i=0;i<n;i++){ r[i]=mem[i].rating+SIG*gauss(); cw[i]=cw0[i]; cl[i]=cl0[i]; }
    for(let k=0;k<H.length;k++){ const h=H[k], a=A[k]; if(rnd()<cdf((r[h]-r[a]+NEU[k])/SD)){ cw[h]++; cl[a]++; } else { cw[a]++; cl[h]++; } }
    let best=-1; const pc=i=>{ const d=cw[i]+cl[i]; return d?cw[i]/d:0; }; for(let i=0;i<n;i++){ const p=pc(i); if(p>best) best=p; }
    let top=0, only=-1; for(let i=0;i<n;i++){ wSum[i]+=cw[i]; if(Math.abs(pc(i)-best)<1e-9){ share[i]++; top++; only=i; } } if(top===1) outright[only]++; }
  const rows=mem.map((t,i)=>({t, share:share[i]/S, outright:outright[i]/S, cw:cw0[i], cl:cl0[i], projW:wSum[i]/S, projL:gp[i]-wSum[i]/S}));
  rows.sort((x,y)=>y.share-x.share||y.outright-x.outright||y.t.rating-x.t.rating);
  return CONF_CACHE[key]={conf, rows, left:left.length, kind:'fcs'}; }
function fbsConfRace(conf){ const R=cfpSim(); const rows=R.rows.filter(x=>x.t.conf===conf).map(x=>{ const s=stats(x.t.name); return {t:x.t, champ:x.champ, tg:x.tg, cw:s.cw, cl:s.cl, projW:s.cw+s.expConfWins, projL:s.cl+(s.confRemain-s.expConfWins)}; }).sort((a,b)=>b.champ-a.champ||b.tg-a.tg||b.t.rating-a.t.rating); return {conf, rows, kind:'fbs'}; }
function confRaceHTML(name){ const t=T[name]; if(!t||t.other||!t.conf) return ''; const fbs=t.level==='FBS';
  if(fbs&&CFP_P4.indexOf(t.conf)<0&&CFP_G6.indexOf(t.conf)<0) return '';
  if(!fbs&&(t.conf==='FCS Indep.'||Object.values(T).filter(x=>x.level==='FCS'&&x.conf===t.conf).length<3)) return '';
  const cname=CONF_LONG[t.conf]||t.conf;
  const head='<div id="s-conf" class="sec"><h2>'+esc(t.conf)+' race</h2><span class="muted">'+(fbs?'chance to win the '+esc(t.conf)+' title game, from the season simulation':'chance to finish with the best '+esc(t.conf)+' record; the league has no title game, so ties are shared')+'</span></div>';
  if(fbs&&!cfpReady()){ setTimeout(()=>{ const el=document.getElementById('conf-race'); if(!el||el.dataset.team!==name) return; cfpSim(); const e2=document.getElementById('conf-race'); if(e2&&e2.dataset.team===name) e2.outerHTML=confRaceHTML(name); }, 90);
    return '<div id="conf-race" data-team="'+esc(name)+'">'+head+'<div class="note">Playing out the rest of the season…</div></div>'; }
  const R=fbs?fbsConfRace(t.conf):fcsConfSim(t.conf); if(!R||!R.rows.length) return '';
  const k=R.rows.findIndex(x=>x.t.name===name); const me=R.rows[k]; if(!me) return '';
  const odds=x=>fbs?x.champ:x.share; const rec=x=>x.cw+'-'+x.cl; const proj=x=>num1(x.projW)+'-'+num1(x.projL);
  const pctTxt=x=>x>0&&x<0.005?'<1%':(x>0.995&&x<1?'>99%':Math.round(x*100)+'%');
  let html='<div id="conf-race" data-team="'+esc(name)+'">'+head+'<div class="grid g4">'
    +tile(fbs?'Wins the '+t.conf:'Wins or shares the title', pctTxt(odds(me)), fbs?'title game Dec 4-5':'best '+t.conf+' record')
    +tile(fbs?'Reaches the title game':'Outright title', pctTxt(fbs?me.tg:me.outright), fbs?'top two in the standings':'no one tied with them')
    +tile('Projected '+t.conf+' record', proj(me), 'now '+rec(me))
    +tile('Spot in the race', '#'+(k+1)+' of '+R.rows.length, k===0?'the favorite':'favorite: '+tshort(R.rows[0].t.name)+' '+pctTxt(odds(R.rows[0])))+'</div>';
  const maxO=Math.max(0.01,...R.rows.map(odds));
  html+='<div class="tblwrap" style="margin-top:12px"><table class="tbl confrace"><thead><tr><th class="rk">#</th><th>Team</th><th class="r">'+esc(t.conf)+' now</th><th class="r">Projected</th>'+(fbs?'<th class="r">Title game</th><th>Champion</th>':'<th class="r">Outright</th><th>Wins or shares</th>')+'</tr></thead><tbody>'
    +R.rows.map((x,i)=>'<tr class="click'+(x.t.name===name?' hl':'')+'" data-href="#/team/'+enc(x.t.name)+'"><td class="rk num">'+(i+1)+'</td><td>'+chip(x.t.name,{norank:true})+'</td><td class="r">'+rec(x)+'</td><td class="r muted">'+proj(x)+'</td><td class="r">'+cfpPct(fbs?x.tg:x.outright)+'</td><td class="crodds"><span class="rbar"><i style="width:'+Math.max(2,Math.round(100*odds(x)/maxO))+'%;background:'+uiColor(x.t)+'"></i></span><b>'+cfpPct(odds(x))+'</b></td></tr>').join('')
    +'</tbody></table></div><div class="mini" style="margin-top:6px">'+(fbs?'From '+CFP_SIMS.toLocaleString()+' simulations of the rest of the season, the same run behind the playoff odds: the top two in the standings meet for the title.':'From 4,000 simulations of the '+R.left+' '+esc(t.conf)+' games left, using this page\'s ratings. Conference tiebreakers for the playoff auto bid are not modeled.')+'</div></div>';
  return html; }
/* ---------- TV guide, control-room deck: next-kickoff countdown and the day's counters ---------- */
let TVX_TIMER=null;
/* the next televised kickoff from now (FBS games and the featured FCS team); ties go to the bigger game */
function tvxNext(){ const now=Date.now(); let best=null; tvAllG().forEach(g=>{ if(g.played||g.live||g.tbd||!g.tv) return; if(g.status==='CANCELED'||g.status==='POSTPONED') return; if(g.fcsOnly&&!team(g.away).featured&&!team(g.home).featured) return; const k=kickMs(g); if(k==null||k<now) return; if(!best||k<best.k||(k===best.k&&interest(g)>interest(best.g))) best={g,k}; }); return best; }
function tvxFmt(ms){ if(!(ms>0)) ms=0; const s=Math.floor(ms/1000); const d=Math.floor(s/86400), h=Math.floor(s%86400/3600), m=Math.floor(s%3600/60), x=s%60; const p=n=>String(n).padStart(2,'0'); return (d?'<span class="d">'+d+'<i>d</i></span>':'')+'<span>'+p(h)+'</span><i>:</i><span>'+p(m)+'</span><i>:</i><span>'+p(x)+'</span>'; }
function tvxTick(){ const el=document.getElementById('tvx-count'); if(!el){ if(!(location.hash||'').startsWith('#/tv')){ clearInterval(TVX_TIMER); TVX_TIMER=null; } return; } const left=+el.dataset.t-Date.now(); el.innerHTML=tvxFmt(left); if(left<=0) el.closest('.tvx-next')?.classList.add('kicked'); }
function tvDeckHTML(grid, stream, rows){ const liveN=tvAllG().filter(g=>g.live&&(!g.fcsOnly||tvMine(g))).length; const nx=tvxNext();
  const ranked=grid.concat(stream).filter(x=>x.g&&team(x.g.away).ap&&team(x.g.home).ap).length;
  const stat=(n,l)=>'<div class="tvx-stat"><b>'+n+'</b><span>'+l+'</span></div>';
  let next='';
  if(liveN){ next=tvFlipHTML(tvAllG().filter(g=>g.live&&g.as!=null&&g.hs!=null&&(!g.fcsOnly||tvMine(g)))); }
  else if(nx){ const g=nx.g, a=team(g.away), h=team(g.home);
    next='<a class="tvx-next" href="#/game/'+g.id+'"><div class="tvx-lbl">Next kickoff</div><div class="tvx-count" id="tvx-count" data-t="'+nx.k+'">'+tvxFmt(nx.k-Date.now())+'</div><div class="tvx-game">'+tlogo(a,'tvx-lg')+(a.ap?'<span class="tvx-rk">#'+a.ap+'</span>':'')+'<b>'+esc(tshort(a.name))+'</b><span class="tvx-at">'+(g.neutral?'vs':'at')+'</span>'+tlogo(h,'tvx-lg')+(h.ap?'<span class="tvx-rk">#'+h.ap+'</span>':'')+'<b>'+esc(tshort(h.name))+'</b><span class="tvx-meta">'+(g.post?esc(bowlShort(g.postName))+' &middot; ':'')+esc(fmtDate(g.date,true).slice(0,3))+' '+esc(kick(g))+' &middot; '+esc(tvShort(g.tv))+'</span></div></a>'; }
  return '<div class="tvx-deck'+(next?'':' solo')+'">'+next+'<div class="tvx-stats">'+stat(grid.length,'on TV')+stat(stream.length,'streaming')+stat(ranked,'top-25 clashes')+stat(rows.length,'networks')+'</div></div>'; }
/* the control-room look belongs to the TV page only */
window.addEventListener('hashchange', ()=>{ if(!(location.hash||'').startsWith('#/tv')) document.body.classList.remove('tvmode'); });
/* ---------- game preview, airier layout and plainer copy (2026-09-30) ---------- */
/* the story line up top, the numbers next, then each side's last game and the keys as aligned rows; nothing said twice */
const pvTxt = s => unesc(String(s||'')).replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
const halfStr = x => { const r=Math.round(x*2)/2; return Number.isInteger(r)?String(r):r.toFixed(1); };
/* yards, ball security and the stat leaders from one game, as label / value rows */
function loStatsHTML(g, name){ const rows=[]; const b=boxFor(g); const side=b?boxSide(b,name):null; const ts=side?(b.team[side]||{}):null;
  if(ts&&ts.totalYards){ const plays=bfrac(ts.completionAttempts)[1]+bnum(ts.rushingAttempts); const to=bnum(ts.turnovers); const d=sideDef(b,side); const third=String(ts.thirdDownEff||'').match(/^(\d+)-(\d+)$/);
    rows.push(['Yards', '<b>'+esc(ts.totalYards)+'</b> <span class="dim">&middot;</span> '+esc(ts.netPassingYards||0)+' pass, '+esc(ts.rushingYards||0)+' rush'+(plays?' <span class="dim">&middot;</span> '+num1(bnum(ts.totalYards)/plays)+' a play':'')]);
    const misc=[to+' turnover'+(to===1?'':'s')]; if(third) misc.push(third[1]+' of '+third[2]+' on third down'); if(d.sacks) misc.push(d.sacks+' sack'+(d.sacks===1?'':'s')+' by the D'); rows.push(['Ball', misc.join(' <span class="dim">&middot;</span> ')]); }
  leadersFor(g,name).forEach(x=>rows.push([CATL[x.cat]||x.cat, '<b>'+playerLink(name, x.n)+'</b> <span class="dim">'+esc(x.pos)+'</span> '+esc(statLine(x.v))]));
  return rows.length ? '<div class="lo2-s">'+rows.map(r=>'<div><span class="k">'+esc(r[0])+'</span><span>'+r[1]+'</span></div>').join('')+'</div>' : ''; }
function lastOutHTML(t, g){ if(t.other) return ''; const prev=lastGameBefore(t.name,g.date); const lg=(teamGames[t.name]||[]).filter(x=>x.played&&x.date<g.date).sort((a,b)=>a.date<b.date?1:-1)[0]||null;
  const head='<div class="lo2-t">'+chip(t.name,{norank:true})+'<span class="lo2-k">'+(lg&&prev&&lg!==prev&&!prev.live?'latest result':'last time out')+'</span></div>';
  const last25=t.rec2025?' They went '+esc(t.rec2025)+' in 2025.':'';
  if(prev&&prev.live) return '<div class="lo2">'+head+'<p class="lo2-h">Still playing '+esc(tshort(prev.home===t.name?prev.away:prev.home))+' when this page was built.</p></div>';
  if(!lg) return '<div class="lo2">'+head+'<p class="lo2-h">'+(prev?'No 2026 results yet.':'Season opener, so nothing on film yet.')+last25+'</p></div>';
  const home=lg.home===t.name; const hl=headlineFor(lg); const c=covered(lg,home?'home':'away');
  return '<div class="lo2">'+head+'<div class="lo2-r"><a href="#/game/'+lg.id+'">'+resultStr(lg,t.name)+'</a>'+(lg.spread!=null?'<span class="lo2-sp">'+esc(spreadStr(lg,{short:true}))+'</span>':'')+pillATS(c)+'</div>'+(hl?'<p class="lo2-h">'+esc(hl)+'</p>':'')+loStatsHTML(lg,t.name)+'</div>'; }
function previewKeys(g){ const a=team(g.away), h=team(g.home); const keys=[]; const add=(tag,text)=>keys.push({tag,text});
  const hasLast=t=>!t.other&&(teamGames[t.name]||[]).some(x=>x.played&&x.date<g.date);
  /* both quarterbacks already show in the last-time-out cards; only say it here when a side has no game yet */
  if(!(hasLast(a)&&hasLast(h))){ const qa=qbLine(a,g), qh=qbLine(h,g); if(qa||qh) add('QBs', [qa?'<b>'+esc(qa.n)+'</b> ('+esc(tshort(a.name))+')'+(qa.line?': '+esc(qa.line):''):null, qh?'<b>'+esc(qh.n)+'</b> ('+esc(tshort(h.name))+')'+(qh.line?': '+esc(qh.line):''):null].filter(Boolean).join(' &middot; ')); }
  [a,h].forEach(t=>{ if(t.other) return; const lg=lastGameBefore(t.name,g.date); if(!lg||!lg.played) return; const home=lg.home===t.name; const pf=home?lg.hs:lg.as, pa=home?lg.as:lg.hs; const opp=team(home?lg.away:lg.home); const on=esc(tshort(opp.name)), tn=esc(t.disp); const sp=lg.spread==null?null:(home?lg.spread:-lg.spread);
    if(sp!=null&&sp<=-14&&pf>pa&&pf-pa<=7) add('Form', tn+' was a '+Math.abs(sp)+'-point favorite last week and beat '+on+' by just '+(pf-pa)+'. Wake-up call or warning sign?');
    else if(sp!=null&&sp<0&&pf<pa) add('Form', tn+' lost outright to '+on+' as a '+Math.abs(sp)+'-point favorite. Watch for a response.');
    else if(sp!=null&&sp>=7&&pf>pa) add('Form', tn+' beat '+on+' as a '+sp+'-point underdog, and the ratings moved up with it.');
    else if(pf-pa>=35) add('Form', tn+' won by '+(pf-pa)+' last week, but '+on+(opp.level==='FCS'?' is an FCS team':' rates just '+num1(opp.rating))+', so take it with a grain of salt.'); });
  [a,h].forEach(t=>{ if(t.other) return; const lg=lastGameBefore(t.name,g.date); if(!lg||!lg.played) return; const o=t.name===a.name?h:a; const L=leadersFor(lg,t.name); const ru=L.find(x=>x.cat==='rushingYards'), pa=L.find(x=>x.cat==='passingYards');
    if(ru&&ydsIn(ru.v)>=150) add('Ground game', esc(ru.n)+' ran for '+ydsIn(ru.v)+' yards last week, so the '+esc(tshort(o.name))+' run defense is the matchup to watch.');
    else if(pa&&ydsIn(pa.v)>=300) add('Passing game', esc(pa.n)+' threw for '+ydsIn(pa.v)+' yards last week. The '+esc(tshort(o.name))+' secondary is next up.'); });
  const sa=a.other?null:stats(a.name), sh=h.other?null:stats(h.name); if(sa&&sh&&sa.gp&&sh.gp){ const aa=sa.pa/sa.gp, ha=sh.pa/sh.gp; if(aa<=10||ha<=10){ const d=aa<=ha?a:h; const s=d===a?sa:sh; add('Defense', esc(d.disp)+' is allowing '+num1(s.pa/s.gp)+' points a game'+(s.gp===1?' (one game in)':'')+'.'); } }
  [[a,h],[h,a]].forEach(([t,o])=>{ if(t.level==='FCS'&&o.level==='FBS'){ const n=FCS_WINS.length; add('FCS factor', 'The ratings make '+esc(o.disp)+' '+num1(Math.abs(o.rating-t.rating))+' points better than '+esc(t.disp)+' before home field. '+(n?'FCS teams have beaten FBS teams '+n+' time'+(n===1?'':'s')+' this season ('+FCS_WINS.slice(0,3).map(x=>esc(tshort(team(x.home).level==='FCS'?x.home:x.away))).join(', ')+(n>3?' and more':'')+').':'No FCS team has beaten an FBS team yet this season.')); } });
  const mv=moveNote(g); if(mv) add('Line move', mv);
  const wx=weatherNote(g); if(wx) add('Weather', wx);
  { const inj=injuriesFor(g).filter(x=>/out|doubtful|suspend/i.test(x.status||'')); if(inj.length) add('Injuries', inj.slice(0,4).map(x=>esc(x.pos+' '+x.n)+' <span class="dim">('+esc(tshort(x.team))+', '+esc(String(x.status).toLowerCase())+')</span>').join(' &middot; ')); }
  if(g.tbd){ add('Market','No line yet, and no projection until the opponent is named.'); return keys; }
  const ps=projScore(g); if(ps.pace!=null&&g.total!=null&&Math.abs(ps.pace-g.total)>=8) add('Pace', 'Against FBS teams these two have averaged '+num1(ps.pace)+' total points a game, and the posted total is '+g.total+'. Small sample, but it leans to the '+(ps.pace>g.total?'over':'under')+'.');
  const dk=draftKey(g); if(dk) add('Draft', dk);
  return keys; }
/* a short scouting line; the full list lives in the Draft stock card beside the preview */
function draftKey(g){ const a=team(g.away), h=team(g.home); const pa=teamProspects(a.name), ph=teamProspects(h.name); const n=pa.length+ph.length; if(!n) return null;
  const rk=d=>d.bb!=null?d.bb:(d.dt!=null?d.dt:(d.pick!=null?d.pick:999)); const top=pa.map(d=>({d,t:a})).concat(ph.map(d=>({d,t:h}))).sort((x,y)=>rk(x.d)-rk(y.d))[0]; const r1=pa.concat(ph).filter(d=>d.round===1).length;
  return n+' NFL draft prospect'+(n===1?'':'s')+' on the field ('+esc(tshort(a.name))+' '+pa.length+', '+esc(tshort(h.name))+' '+ph.length+')'+(r1?', '+r1+' of them projected first-rounder'+(r1===1?'':'s'):'')+'. Top name: '+esc(top.d.pos)+' <b>'+playerLink(top.t.name, top.d.n)+'</b> of '+esc(tshort(top.t.name))+(top.d.bb!=null?', No. '+top.d.bb+' on the consensus big board':(top.d.dt!=null?', No. '+top.d.dt+' on the Drafttek board':(top.d.pick!=null?', pick '+top.d.pick+' in the mock draft':'')))+'.'; }
/* model projection beside what the betting line implies, then the lean against the spread */
function pickHTML(g){ if(g.tbd) return ''; const p=proj(g); const ps=projScore(g); const hand=PREVIEWS[g.id]; const im=implied(g); const fav=p.diff>0?g.home:g.away;
  const col=(lbl,big,sub)=>'<div class="pk2"><div class="eyebrow">'+lbl+'</div>'+big+'<div class="mini">'+sub+'</div></div>';
  const score=(A,H)=>'<div class="scoreproj">'+esc(tshort(g.away))+' '+A+' <span class="dim">&middot;</span> '+esc(tshort(g.home))+' '+H+'</div>';
  let ats='';
  if(g.spread!=null){ const e=p.edge; const who=e>0?g.home:g.away; const mkt=g.spread<0?g.home:g.away; const n=Math.abs(g.spread); let side, conf, cls='line';
    if(Math.abs(e)>=3){ side=tshort(who)+' '+(who===mkt?'-'+n:'+'+n); conf='Strong lean: '+num1(Math.abs(e))+' points off the market'; cls='gold'; }
    else if(Math.abs(e)>=1.5){ side=tshort(who)+' '+(who===mkt?'-'+n:'+'+n); conf='Slight lean: '+num1(Math.abs(e))+' points off the market'; cls='acc'; }
    else { side='Pass'; conf='The market has this priced about right'; }
    ats=col('Against the spread', '<div class="big"><span class="pill '+cls+'">'+esc(side)+'</span></div>', esc(conf)); }
  return '<div class="pick pick2">'+col('Model projection', score(ps.a,ps.h), pct(Math.max(p.pHome,p.pAway))+' '+esc(tshort(fav))+' to win')
    +(im?col('Betting line implies', score(halfStr(im.away),halfStr(im.home)), esc(spreadStr(g,{short:true}))+' &middot; total '+g.total):col('Betting line', '<div class="scoreproj dim">Not posted yet</div>', 'the model goes it alone for now'))
    +ats+(hand&&hand.pick?'<div class="pnote"><div class="eyebrow">The call</div>'+esc(hand.pick)+'</div>':'')+'</div>'; }
function keyRowsHTML(list){ return '<div class="pv-keys">'+list.map(k=>'<div class="pkey"><div class="pkey-t"><span class="pill '+(k.cls||'line')+'">'+esc(k.tag)+'</span></div><div class="pkey-x">'+k.text+'</div></div>').join('')+'</div>'; }
/* "Jamo's preview" / "Jamo's recap": headline, dek and the opening paragraphs, the rest behind a "Read the full ..." button.
   A played game shows the recap first and the preview folded up (headline only) underneath. */
function articleCardHTML(ar,kind,folded){ if(!ar||!ar.body) return '';
  const inl=s=>esc(s).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g,'$1<i>$2</i>');
  const blk=b=>{ b=b.trim(); if(!b) return ''; if(b.startsWith('## ')) return '<h4>'+inl(b.slice(3))+'</h4>'; if(/^- /.test(b)) return '<ul>'+b.split('\n').filter(l=>l.trim()).map(l=>'<li>'+inl(l.replace(/^- /,''))+'</li>').join('')+'</ul>'; return '<p>'+inl(b).replace(/\n/g,'<br>')+'</p>'; };
  const bl=ar.body.split(/\n{2,}/).filter(b=>b.trim()); const n=0; /* teasers (Jamo, 2026-10-21: less on the page): headline and dek, the whole piece one tap away */
  const head=bl.slice(0,n).map(blk).join(''), rest=bl.slice(n).map(blk).join(''); const word=esc(ar.label||(kind==='recap'?'recap':'preview'));
  return '<div class="card ar'+(kind==='recap'?' ar-recap':'')+(folded?' ar-folded':'')+'"><div class="hd"><h3>Jamo\'s '+word+'</h3>'+(folded?'<span class="mini">written before the game</span>':ar.updated?'<span class="mini">updated '+esc(ar.updated)+'</span>':'')+'</div><div class="bd">'
    +'<h2 class="ar-t">'+esc(ar.title||'')+'</h2>'+(ar.dek?'<p class="ar-dek">'+esc(ar.dek)+'</p>':'')
    +(head?'<div class="ar-body">'+head+'</div>':'')
    +(rest?'<details class="ar-more"><summary><span class="ar-open">Read the full '+word+'</span><span class="ar-close">Show less</span></summary><div class="ar-body">'+rest+(ar.sources?'<p class="ar-src"><b>Sources:</b> '+esc(ar.sources)+'</p>':'')+'</div></details>':'')
    +'</div></div>'; }
/* official highlight videos (sports-hub/highlights/fetch_highlights.pl -> d-hl): a final's card, best video first */
const HL = loadJSON('d-hl') || {};
function hlLink(g){ const L=HL[g.id]; return L&&L[0]?L[0].u:''; }
function hlName(v){ return /extended/i.test(v.t)?'Extended highlights':/full game/i.test(v.t)?'Full game highlights':'Game highlights'; }
function hlCardHTML(g){ const L=HL[g.id]; if(!g.played||!L||!L.length) return ''; return '<div class="card hl-card"><div class="hd"><h3>Highlights</h3><span class="mini">official video · opens YouTube</span></div><div class="bd hl-list">'+L.map(v=>'<a class="hl-v" href="'+esc(v.u)+'" target="_blank" rel="noopener"><span class="hl-play">&#9654;</span><span class="hl-tx"><b>'+esc(hlName(v))+'</b><span class="mini dim">'+esc(v.ch)+(v.len?' · '+esc(v.len):'')+'</span></span></a>').join('')+'</div></div>'; }
function articleHTML(g){ const A=ARTICLES[g.id], hl=hlCardHTML(g); if(!A) return hl; const done=g.played||g.live; return hl+articleHTML0(A,done); }
function articleHTML0(A,done){
  return (done?articleCardHTML(A.recap,'recap'):'')+articleCardHTML(A.preview,'preview',done&&!!A.recap); }
/* Jamo's column (patch88): the newest col-YYYY-MM-DD-* article from the last three weeks, on the Gameday page */
function latestColumn(){ const ks=Object.keys(ARTICLES).filter(k=>/^col-\d{4}-\d\d-\d\d/.test(k)&&ARTICLES[k].preview&&ARTICLES[k].preview.body).sort(); const k=ks[ks.length-1]; if(!k) return null; return (Date.now()-Date.parse(k.slice(4,14)+'T12:00:00Z'))/864e5<=21?k:null; }
function columnHTML(){ const k=latestColumn(); if(!k) return ''; return '<div class="col-slot" id="column">'+articleCardHTML(ARTICLES[k].preview,'preview')+'<div class="mini col-link"><a href="#/column/'+enc(k)+'">Open as its own page ›</a></div></div>'; }
function renderColumn(id){ setNav('week'); const A=ARTICLES[id]; const back=backBar('#/week'); if(!A||!A.preview){ view.innerHTML=back+'<div class="note">That column was not found. <a href="#/week">Back to Gameday.</a></div>'; return; } view.innerHTML=back+articleCardHTML(A.preview,'preview').replace('<details class="ar-more">','<details class="ar-more" open>'); }
function previewHTML(g){ const a=team(g.away), h=team(g.home); const hand=PREVIEWS[g.id]; const keys=previewKeys(g); const lede=hand&&hand.angle?hand.angle:storyline(g);
  return '<div class="card pv pv2"><div class="hd"><h3>Game preview</h3><span class="mini">'+esc(fmtDate(g.date))+' &middot; '+esc(kick(g))+(g.tv?' &middot; '+esc(tvShort(g.tv)):'')+'</span></div><div class="bd">'
    +'<p class="pv-lede'+(hand&&hand.angle?'':' gen')+'">'+esc(lede)+'</p>'+pickHTML(g)
    +((a.other&&h.other)?'':'<div class="pv-sec">Last time out</div><div class="pvgrid lo2g">'+lastOutHTML(a,g)+lastOutHTML(h,g)+'</div>')
    +(keys.length?'<div class="pv-sec">Keys to the game</div>'+keyRowsHTML(keys.map(k=>({tag:k.tag,text:k.text,cls:TAGCLS[k.tag]}))):'')+'</div></div>'; }
function recapHTML(g){ const a=team(g.away), h=team(g.home); const hl=headlineFor(g); const has=t=>!t.other&&(boxFor(g)||leadersFor(g,t.name).length); if(!hl&&!has(a)&&!has(h)) return '';
  return '<div class="card pv pv2"><div class="hd"><h3>How it went</h3><span class="mini">final '+g.as+'-'+g.hs+(g.spread!=null?' &middot; '+esc(spreadStr(g,{short:true})):'')+'</span></div><div class="bd">'+(hl?'<p class="pv-lede">'+esc(hl)+'</p>':'')
    +'<div class="pvgrid lo2g">'+[a,h].map(t=>{ if(t.other) return ''; const pts=t===a?g.as:g.hs; const won=pts>(t===a?g.hs:g.as); return '<div class="lo2"><div class="lo2-t">'+chip(t.name,{norank:true})+'<span class="lo2-k"><b class="'+(won?'pos':'neg')+'">'+pts+'</b> points</span></div>'+(loStatsHTML(g,t.name)||'<p class="lo2-h">No stat leaders recorded.</p>')+'</div>'; }).join('')+'</div></div></div>'; }
/* the "What to watch" card shares the row layout and drops the angle already used as the preview's opening line */
function watchHTML(g){ let items=watchItems(g); if(!g.played&&!g.live){ const lede=pvTxt(PREVIEWS[g.id]&&PREVIEWS[g.id].angle?PREVIEWS[g.id].angle:storyline(g)); items=items.filter(it=>{ const t=pvTxt(it.text); return !(t===lede||lede.startsWith(t)||t.startsWith(lede)); }); } if(!items.length) return '';
  return '<div class="card pv2" style="margin-top:14px"><div class="hd"><h3>What to watch</h3><span class="mini">'+items.length+' angle'+(items.length>1?'s':'')+'</span></div><div class="bd">'+keyRowsHTML(items.map(it=>({tag:it.tag,text:it.text,cls:TAGCLS[it.tag]})))+'</div></div>'; }
/* ---------- live win-probability chart on game pages (ESPN play-by-play, via the live proxy) ---------- */
/* live games read it from the live summary every poll; finished games fetch it once (ESPN ids from d-ids) */
const ESPNID={}; (document.getElementById('d-ids')?.textContent||'').split('\n').forEach(l=>{ const p=l.trim().split('|'); if(p.length>=4&&p[0]) ESPNID[p[1]+'|'+norm(p[2])+'|'+norm(p[3])]=p[0]; });
const WP={}, WP_PEND={};
function espnIdOf(g){ return LIVE.ids[g.id] || ESPNID[g.date+'|'+g.away+'|'+g.home] || null; }
/* the hub's own live win chance (sports-hub/polish/winodds.js, 2026-11-10, Jamo picked "Our own live win odds"): it
   replaces the ESPN line (wpChartHTML, no longer shown) - woNow for a live game, woTag for score rows, woHTML for the line
   through the game (starts from the pregame ratings, projAt) */
function woNow(g){ if(!g.live||g.tbd||!window.JSHOdds) return null; const pj=proj(g); const ph=JSHOdds.now({lg:'cfb',mu:pj.mu,sd:pj.blended?SD_MKT:SD,as:g.as,hs:g.hs,per:g.per,det:g.clk}); return {t:ph>=0.5?g.home:g.away, p:Math.max(ph,1-ph)}; }
function woTag(g){ const w=woNow(g); return w?'<span class="wo-tag" title="Hub win chance">'+esc(tshort(w.t))+' '+JSHOdds.pc(w.p)+'</span>':''; }
function woHTML(g){ if(!(g.played||g.live)||g.tbd||!window.JSHOdds) return ''; const eid=espnIdOf(g); if(!eid) return ''; const a=team(g.away), h=team(g.home); const [ca,ch]=pairColors(a,h); return '<div class="wo" data-lg="cfb" data-id="'+esc(eid)+'" data-mu="'+projAt(g).diff.toFixed(2)+'" data-sd="'+SD+'" data-a="'+esc(a.name)+'" data-h="'+esc(h.name)+'" data-an="'+esc(tshort(a.name))+'" data-hn="'+esc(tshort(h.name))+'" data-ac="'+esc(ca)+'" data-hc="'+esc(ch)+'"></div>'; }
/* Follow a game (sports-hub/polish/follow.js, 2026-11-10): what the Follow button needs to know about a game */
window.JSH_GAME=function(id){ const g=GI[id]; if(!g||g.tbd) return null; const eid=espnIdOf(g); if(!eid) return null; const a=team(g.away), h=team(g.home); const [ca,ch]=pairColors(a,h); const la=logoOf(a), lh=logoOf(h); return {lg:'cfb', eid:String(eid), gid:String(g.id), live:!!(g.live&&LIVE.last&&Date.now()-LIVE.last<90000), as:g.as, hs:g.hs, det:g.clk, per:g.per, a:tshort(a.name), h:tshort(h.name), an:a.name, hn:h.name, ac:ca, hc:ch, al:la?(la.icon||la.wm||''):'', hl:lh?(lh.icon||lh.wm||''):'', mu:+proj(g).diff.toFixed(2), sd:SD, href:'/cfb/#/game/'+encodeURIComponent(g.id), ln:(g.spread==null||isNaN(g.spread))?null:-g.spread, done:!!g.played, d:String(g.date||'')}; }; /* 2026-12-10 season badges (Jamo: "Update the hub some more"): this team's played games for /sports/badges.js, which turns them into earned badges on the team page. Every badge comes from these scores; nothing else is read. */ window.JSH_SEASON=function(id){ const t=T[norm(id)]; if(!t||t.other) return null; const s=stats(t.name); return {lg:'cfb', games:s.played.map(g=>{ const home=g.home===t.name; const o=team(home?g.away:g.home); const os=(o.other||o.tbd)?null:stats(o.name); return {d:g.date, home, neutral:!!g.neutral, opp:tshort(o.name), rk:o.ap||0, ow:os?os.w:0, ol:os?os.l:0, pf:home?g.hs:g.as, pa:home?g.as:g.hs, ats:covered(g,home?'home':'away')}; })}; };
function wpData(g){ const s=LIVE.sum[g.id]; return (s&&s.wp&&s.wp.p&&s.wp.p.length>1)?s.wp:(WP[g.id]||null); }
function wpFetch(g){ if(WP[g.id]!==undefined||WP_PEND[g.id]) return; const id=espnIdOf(g); if(!id){ WP[g.id]=null; return; } WP_PEND[g.id]=1;
  fetch(LIVE_API+'/game?event='+id).then(r=>r.ok?r.json():null).then(j=>{ WP[g.id]=(j&&j.wp&&j.wp.p&&j.wp.p.length>1)?j.wp:null; }).catch(()=>{ WP[g.id]=null; }).finally(()=>{ delete WP_PEND[g.id]; const el=document.getElementById('wpc-'+g.id); if(el) el.outerHTML=wpChartHTML(g); }); }
const wpClock=(t)=>{ if(t>=3600) return 'OT'; const q=Math.min(4,Math.floor(t/900)+1); const left=q*900-t; return 'Q'+q+' '+Math.floor(left/60)+':'+String(Math.round(left%60)).padStart(2,'0'); };
function wpChartHTML(g){ if(!(g.played||g.live)||!LIVE.on||g.tbd) return ''; const d=wpData(g);
  if(!d){ if(g.played) wpFetch(g); return (g.played&&WP[g.id]===null)?'':'<div class="wpc-ph" id="wpc-'+g.id+'"></div>'; }
  const a=team(g.away), h=team(g.home); const [ca,ch]=pairColors(a,h); const P=d.p; const last=P[P.length-1];
  const T=Math.max(3600, last[0]); const X=t=>t/T*1000, Y=v=>v*2; /* viewBox 1000 x 200: away 100% at the top, home 100% at the bottom */
  const xy=P.map(p=>[X(p[0]),Y(p[1])]); const line=xy.map((q,i)=>(i?'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1)).join('');
  const area=line+'L'+xy[xy.length-1][0].toFixed(1)+' 100L'+xy[0][0].toFixed(1)+' 100Z';
  const gid='wpg'+g.id.replace(/[^a-z0-9]/gi,'');
  let grid=''; for(let q=1;q<=4;q++) grid+='<line x1="'+X(q*900)+'" y1="0" x2="'+X(q*900)+'" y2="200"/>';
  const labs=[1,2,3,4].map(q=>'<span style="left:'+(X((q-.5)*900)/10)+'%">Q'+q+'</span>').join('')+(T>3600?'<span style="left:'+(X((3600+T)/2)/10)+'%">OT</span>':'');
  const at=(i)=>'left:'+(xy[i][0]/10).toFixed(2)+'%;top:'+(xy[i][1]/2).toFixed(2)+'%';
  const dots=(d.sc||[]).filter(s=>P[s[0]]).map(s=>'<i class="wpc-dot" style="'+at(s[0])+';background:'+(s[1]==='h'?ch:ca)+'"></i>').join('');
  const hNow=last[1], aNow=100-hNow; const lead=hNow>=50?h:a; const lp=Math.max(hNow,aNow);
  let head;
  if(g.live) head='<span class="wpc-now" style="color:'+(lead===h?ch:ca)+'">'+tlogo(lead,'wpc-lg')+esc(tshort(lead.name))+' <b>'+Math.round(lp)+'%</b></span><span class="mini">to win right now</span>';
  else { const win=g.hs>g.as?h:(g.as>g.hs?a:null); if(win){ const wh=win===h; const vals=P.map(p=>wh?p[1]:100-p[1]); let mi=0; vals.forEach((v,i)=>{ if(v<vals[mi]) mi=i; }); const low=vals[mi];
      head='<span class="wpc-now" style="color:'+(wh?ch:ca)+'">'+tlogo(win,'wpc-lg')+esc(tshort(win.name))+' won</span><span class="mini">'+(low<50?'down to <b>'+Math.round(Math.max(1,low))+'%</b> at '+wpClock(P[mi][0])+(low<=20?' &middot; a real comeback':''):'ahead in win chance the whole way')+'</span>'; }
    else head='<span class="mini">Final</span>'; }
  const sw=(d.sw||[]).filter(s=>P[s.i]).slice(0,3).map(s=>{ const toHome=s.d>0; const t=toHome?h:a; return '<div class="wpc-sw"><span class="k">'+(s.per>4?'OT':'Q'+s.per)+' '+esc(s.clk)+'</span><span class="wpc-d" style="color:'+(toHome?ch:ca)+'">+'+Math.round(Math.abs(s.d))+'% '+esc(tshort(t.name))+'</span><span class="wpc-tx">'+esc(String(s.txt).replace(/^\(\d+:\d+\)\s*/,''))+'</span></div>'; }).join('');
  return '<div class="card wpc'+(g.live?' islive':'')+'" id="wpc-'+g.id+'"><div class="hd"><h3>'+(g.live?'<span class="livedot"></span>':'')+'Win probability</h3><span class="mini">ESPN, play by play</span></div><div class="bd">'
    +'<div class="wpc-head">'+head+'</div>'
    +'<div class="wpc-plot" data-g="'+esc(g.id)+'"><div class="wpc-tm top" style="color:'+ca+'">'+tlogo(a,'wpc-lg')+esc(tshort(a.name))+'</div><div class="wpc-tm bot" style="color:'+ch+'">'+tlogo(h,'wpc-lg')+esc(tshort(h.name))+'</div>'
    +'<svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-label="Win probability chart"><defs><linearGradient id="'+gid+'" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="200"><stop offset="0" stop-color="'+ca+'"/><stop offset=".5" stop-color="'+ca+'"/><stop offset=".5" stop-color="'+ch+'"/><stop offset="1" stop-color="'+ch+'"/></linearGradient></defs>'
    +'<g class="wpc-grid">'+grid+'</g><line class="wpc-mid" x1="0" y1="100" x2="1000" y2="100"/><path class="wpc-area" d="'+area+'" fill="url(#'+gid+')"/><path class="wpc-line" d="'+line+'" stroke="url(#'+gid+')"/></svg>'
    +dots+'<i class="wpc-end'+(g.live?' live':'')+'" style="'+at(xy.length-1)+';background:'+(hNow>=50?ch:ca)+'"></i><div class="wpc-tip" hidden></div></div>'
    +'<div class="wpc-q">'+labs+'</div>'
    +(sw?'<div class="wpc-sws"><div class="eyebrow">Biggest swings</div>'+sw+'</div>':'')+'</div></div>'; }
/* hover or drag across the chart for the win chance at any moment */
document.addEventListener('pointermove', e=>{ const plot=e.target.closest&&e.target.closest('.wpc-plot'); document.querySelectorAll('.wpc-tip:not([hidden])').forEach(t=>{ if(!plot||!plot.contains(t)) t.hidden=true; }); if(!plot) return;
  const g=GI[plot.dataset.g]; const d=g&&wpData(g); if(!d) return; const r=plot.getBoundingClientRect(); const fx=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)); const P=d.p; const T=Math.max(3600,P[P.length-1][0]); const t=fx*T; if(t>P[P.length-1][0]+30){ plot.querySelector('.wpc-tip').hidden=true; return; }
  let i=0; while(i<P.length-1&&P[i+1][0]<=t) i++; const hv=P[i][1]; const a=team(g.away), h=team(g.home); const tip=plot.querySelector('.wpc-tip'); tip.hidden=false; tip.style.left=(P[i][0]/T*100)+'%'; tip.style.top=(hv)+'%';
  tip.innerHTML='<b>'+wpClock(P[i][0])+'</b>'+esc(tshort(h.name))+' '+Math.round(hv)+'% &middot; '+esc(tshort(a.name))+' '+Math.round(100-hv)+'%'; }, {passive:true});
/* ---------- team season strip: every game as a tile under the team header (results, live, model win chance to come) ---------- */
function seasonStripHTML(name){ const t=team(name); if(!t||t.other) return ''; const s=stats(name); const gs=(teamGames[name]||[]).slice().sort((x,y)=>x.date<y.date?-1:1); if(!gs.length) return '';
  const byWeek={}; gs.forEach(g=>{ (byWeek[g.week]=byWeek[g.week]||[]).push(g); });
  const ws=gs.map(g=>g.week).filter(w=>w<=13); const lo=Math.min(...ws), hi=Math.max(...ws);
  const nextG=gs.find(g=>!g.played&&!g.live&&g.status!=='CANCELED'&&g.status!=='POSTPONED');
  const tileFor=(g,i)=>{ const home=g.home===name; const o=team(home?g.away:g.home); const where=g.neutral?'vs':(home?'vs':'@');
    const opp='<div class="ss-o">'+tlogo(o,'ss-lg')+'</div><div class="ss-n"><span class="dim">'+where+'</span> '+(o.ap?'<span class="ss-rk">'+o.ap+'</span>':'')+esc(tshort(o.name))+'</div>';
    const wk='<div class="ss-w">'+(g.week===14?'Champ':g.week===15?'Army-Navy':'Wk '+g.week)+'</div>';
    const st='--i:'+i;
    if(g.status==='CANCELED'||g.status==='POSTPONED') return '<a class="ss off" style="'+st+'" href="#/game/'+g.id+'">'+wk+opp+'<div class="ss-r dim">'+(g.status==='CANCELED'?'Canceled':'Postponed')+'</div></a>';
    if(g.played||g.live){ const pf=home?g.hs:g.as, pa=home?g.as:g.hs; const res=g.live?'':(pf>pa?'W':(pf<pa?'L':'T')); const cls=g.live?'live':(res==='W'?'win':(res==='L'?'loss':''));
      return '<a class="ss '+cls+'" style="'+st+'" href="#/game/'+g.id+'">'+wk+opp+'<div class="ss-r">'+(g.live?'<span class="livedot"></span>':'<b>'+res+'</b> ')+pf+'-'+pa+'</div></a>'; }
    if(g.tbd) return '<a class="ss" style="'+st+'" href="#/game/'+g.id+'">'+wk+'<div class="ss-o"><span class="ss-lg wsw"></span></div><div class="ss-n">TBD</div><div class="ss-r dim">'+esc(fmtDate(g.date,true).slice(5))+'</div></a>';
    const p=proj(g); const pw=home?p.pHome:p.pAway; const pc=Math.round(pw*100); const tone=pc>=65?'fav':(pc<=35?'dog':'');
    return '<a class="ss up '+tone+(g===nextG?' next':'')+'" style="'+st+'" href="#/game/'+g.id+'" title="Model: '+pc+'% to win">'+wk+opp+'<div class="ss-r"><b>'+pc+'%</b></div><div class="ss-bar"><i style="width:'+pc+'%;background:'+uiColor(t)+'"></i></div>'+(g===nextG?'<div class="ss-next">Next</div>':'')+'</a>'; };
  let i=0; const tiles=[];
  for(let w=lo; w<=Math.max(hi,lo); w++){ const list=byWeek[w]; if(list) list.forEach(g=>tiles.push(tileFor(g,i++))); else tiles.push('<div class="ss bye" style="--i:'+(i++)+'"><div class="ss-w">Wk '+w+'</div><div class="ss-bye">Bye</div></div>'); }
  gs.filter(g=>g.week>13).forEach(g=>tiles.push(tileFor(g,i++)));
  /* on narrow screens start the row at the next game (one finished game still in view); not on the quiet live refreshes */
  if(!QUIET) setTimeout(()=>{ const r=document.querySelector('.ss-row'); const n=r&&r.querySelector('.ss.next'); if(r&&n&&r.scrollWidth>r.clientWidth) r.scrollLeft=Math.max(0,n.offsetLeft-r.offsetLeft-n.offsetWidth-14); },0);
  const left=s.upcoming.length; const fw=s.w+s.expWins; const games=s.w+s.l+left; const proW=Math.round(fw), proL=Math.max(0,games-proW);
  return '<div class="sstrip'+(QUIET?'':' anim')+'"><div class="ss-head"><span class="eyebrow">2026 season</span><span class="ss-sum"><b>'+s.w+'-'+s.l+'</b>'+(s.cw+s.cl?' <span class="dim">('+s.cw+'-'+s.cl+' conf)</span>':'')+(left?' <span class="dim">&middot;</span> model finish <b>'+proW+'-'+proL+'</b> <span class="dim">('+num1(fw)+' wins)</span>':'')+'</span></div><div class="ss-row">'+tiles.join('')+'</div></div>'; }
/* ---------- player analytics (2026-10-09, after the NFL and NBA hubs'): leaderboards by position and level
   (#/players/<group>), a compare tool for up to four players (#/players/compare/<id>|<id>...) and an Analytics section on
   player pages. Everything is worked out on the page from the box scores (BOX, box.txt): season totals, per-game rates, a
   player's share of his team's carries, catches and receiving yards, the NCAA passer efficiency rating and so on.
   Positions come from the depth charts (first real position; return and holding spots skipped), else from the stat line.
   Percentiles rank a player against the qualified players at his position in his own level (FBS or FCS).
   Styles: ../sports-hub/pl/pl.css (pl:start .. pl:end in p1.html). ---------- */
const PL_GROUPS=[['QB','QB','Quarterbacks','quarterbacks','quarterback'],['RB','RB','Running backs','running backs','running back'],['WR','WR','Wide receivers','wide receivers','wide receiver'],['TE','TE','Tight ends','tight ends','tight end'],['DL','DL','Defensive linemen','defensive linemen','defensive lineman'],['LB','LB','Linebackers','linebackers','linebacker'],['DB','DB','Defensive backs','defensive backs','defensive back'],['K','K','Kickers','kickers','kicker'],['P','P','Punters','punters','punter']];
const PL_COLORS=['#2f7cf6','#f2711c','#16a571','#d6336c'];
const PLS={g:'QB', lvl:'FBS', per:false, all:false, adv:false, team:'', q:'', sort:{}, dir:{}, sel:[], tr:{}};
try{ const o=JSON.parse(localStorage.getItem('cfb-players')||'{}'); if(PL_GROUPS.some(x=>x[0]===o.g)) PLS.g=o.g; if(o.lvl==='FCS') PLS.lvl='FCS'; PLS.per=!!o.per; PLS.all=!!o.all; PLS.adv=!!o.adv; }catch(e){}
function plSave(){ try{ localStorage.setItem('cfb-players', JSON.stringify({g:PLS.g, lvl:PLS.lvl, per:PLS.per, all:PLS.all, adv:PLS.adv})); }catch(e){} }
const plGrp=g=>PL_GROUPS.find(x=>x[0]===g)||PL_GROUPS[0];
const plA=w=>(/^[aeiou]/i.test(w)?'an ':'a ')+esc(w);
const plDv=(a,b)=>b?(a||0)/b:null;
/* box-score columns -> season fields */
const PL_CATMAP={ passing:{'C/ATT':['pc','pa'],YDS:'py',TD:'ptd',INT:'pi'}, rushing:{CAR:'rc',YDS:'ry',TD:'rtd',LONG:'rlong'}, receiving:{REC:'xr',YDS:'xy',TD:'xtd',LONG:'xlong'},
  fumbles:{FUM:'fum',LOST:'fl',REC:'frec'}, defensive:{TOT:'tkl',SOLO:'solo',SACKS:'dsk',TFL:'dtfl',PD:'dpd','QB HUR':'dhur',TD:'dtd'}, interceptions:{INT:'dint',YDS:'diy',TD:'ditd'},
  kicking:{FG:['fgm','fga'],LONG:'fgl',XP:['xpm','xpa'],PTS:'kpts'}, punting:{NO:'ptn',YDS:'pty',TB:'pttb','In 20':'pt20'}, kickReturns:{NO:'krn',YDS:'kry',TD:'krtd'}, puntReturns:{NO:'prn',YDS:'pry',TD:'prtd'} };
const PL_MAXF=new Set(['rlong','xlong','fgl']);
/* depth chart labels -> groups (return, holding, snapping and kickoff spots are skipped) */
const PL_POS={QB:'QB',RB:'RB',FB:'RB',WR:'WR',SB:'WR',TE:'TE',DE:'DL',DT:'DL',NT:'DL',DL:'DL',LDE:'DL',RDE:'DL',LDT:'DL',RDT:'DL',JACK:'DL',RUSH:'DL',EDGE:'DL',BUCK:'DL',STUD:'DL',LEO:'DL',VIPER:'DL',VYPER:'DL',
  LB:'LB',MLB:'LB',WLB:'LB',SLB:'LB',OLB:'LB',ILB:'LB',LOLB:'LB',ROLB:'LB',LILB:'LB',RILB:'LB',SAM:'LB',MACK:'LB',MAC:'LB',WOLF:'LB',DOG:'LB',CAT:'LB',MAXX:'LB',
  CB:'DB',LCB:'DB',RCB:'DB',FCB:'DB',BCB:'DB',FS:'DB',SS:'DB',S:'DB',NB:'DB',DB:'DB',STAR:'DB',BAN:'DB',MONEY:'DB',ROVER:'DB',JOKER:'DB',SPEAR:'DB',SPUR:'DB',STING:'DB',HUSKY:'DB',CASH:'DB',BS:'DB',CHEET:'DB',
  PK:'K',K:'K',P:'P',PT:'P'};
const PL_POSC={};
function plDepthPos(team,name){ let m=PL_POSC[team]; if(!m){ m=PL_POSC[team]={}; const d=DEPTH[team]; if(d&&d.depth) d.depth.forEach(p=>{ const lab=String(p.pos).replace(/\d+$/,'').replace(/-.*$/,'').toUpperCase(); if(!PL_POS[lab]) return; (p.players||[]).forEach(pl=>{ const k=dkey(pl.n); if(pl.n&&!m[k]) m[k]=lab; }); }); } return m[dkey(name)]||''; }
function plGuess(s,gp){ if((s.pa||0)>=3*gp) return 'QB'; if(s.fga||s.xpa) return 'K'; if(s.ptn) return 'P'; const off=(s.rc||0)+(s.xr||0), def=(s.tkl||0)+(s.dpd||0)+(s.dint||0);
  if(off>def){ return (s.rc||0)>=(s.xr||0)?'RB':'WR'; } if(!def) return null; if((s.dpd||0)+(s.dint||0)>=Math.max(1,(s.dsk||0)+(s.dtfl||0))) return 'DB'; if((s.dsk||0)+(s.dtfl||0)*0.5>=(s.tkl||0)*0.25) return 'DL'; return 'LB'; }

/* every stat: l name, s column header, f value from the season totals, fmt how it prints, per a count that can show per game,
   lo lower is better, neu no better or worse */
const PL_M={
  gp:{l:'Games played',s:'G',f:(s,p)=>p.gp,fmt:'i',neu:1,tip:'BYU players: official games played from BYU’s stats. Other teams: games with a recorded stat in the box score.'},
  pc:{l:'Completions',s:'Cmp',f:s=>s.pc||0,fmt:'i',per:1}, pa:{l:'Pass attempts',s:'Att',f:s=>s.pa||0,fmt:'i',per:1},
  cmpp:{l:'Completion rate',s:'Cmp%',f:s=>plDv(s.pc,s.pa),fmt:'p1'}, py:{l:'Passing yards',s:'Yds',f:s=>s.py||0,fmt:'i',per:1},
  pyg:{l:'Passing yards per game',s:'Yds/G',f:(s,p)=>plDv(s.py,p.gp),fmt:'1'}, ptd:{l:'Passing touchdowns',s:'TD',f:s=>s.ptd||0,fmt:'i',per:1},
  pi:{l:'Interceptions thrown',s:'INT',f:s=>s.pi||0,fmt:'i',per:1,lo:1}, ypa:{l:'Yards per attempt',s:'Y/A',f:s=>plDv(s.py,s.pa),fmt:'1'},
  aya:{l:'Adjusted yards per attempt',s:'AY/A',f:s=>plDv((s.py||0)+20*(s.ptd||0)-45*(s.pi||0),s.pa),fmt:'2',tip:'Yards per attempt with a 20-yard bonus for each touchdown and a 45-yard penalty for each interception'},
  eff:{l:'Passer efficiency rating',s:'Eff',f:s=>s.pa?(8.4*(s.py||0)+330*(s.ptd||0)+100*(s.pc||0)-200*(s.pi||0))/s.pa:null,fmt:'1',tip:'The NCAA passing efficiency formula; around 140 is average in FBS and 170+ is elite'},
  tdp:{l:'Touchdown rate',s:'TD%',f:s=>plDv(s.ptd,s.pa),fmt:'p1'}, intp:{l:'Interception rate',s:'INT%',f:s=>plDv(s.pi,s.pa),fmt:'p1',lo:1},
  psh:{l:'Share of team pass attempts',s:'Att%',f:s=>plDv(s.pa,s.tpa),fmt:'p',neu:1},
  totyg:{l:'Total yards per game',s:'Tot/G',f:(s,p)=>plDv((s.py||0)+(s.ry||0),p.gp),fmt:'1',tip:'Passing plus rushing yards'},
  resp:{l:'Touchdowns responsible for',s:'TDs',f:s=>(s.ptd||0)+(s.rtd||0)+(s.xtd||0),fmt:'i',per:1},
  rc:{l:'Carries',s:'Car',f:s=>s.rc||0,fmt:'i',per:1}, ry:{l:'Rushing yards',s:'Rush',f:s=>s.ry||0,fmt:'i',per:1},
  ryg:{l:'Rushing yards per game',s:'Rush/G',f:(s,p)=>plDv(s.ry,p.gp),fmt:'1'}, ypc:{l:'Yards per carry',s:'YPC',f:s=>plDv(s.ry,s.rc),fmt:'1'},
  rtd:{l:'Rushing touchdowns',s:'Rush TD',f:s=>s.rtd||0,fmt:'i',per:1}, rlong:{l:'Longest run',s:'Long',f:s=>s.rc?s.rlong||0:null,fmt:'i'},
  rsh:{l:'Carry share',s:'Car%',f:s=>plDv(s.rc,s.trc),fmt:'p',tip:'His share of the team\'s carries in the games he played'},
  scrim:{l:'Yards from scrimmage',s:'Scrim',f:s=>(s.ry||0)+(s.xy||0),fmt:'i',per:1}, scrimg:{l:'Scrimmage yards per game',s:'Scr/G',f:(s,p)=>plDv((s.ry||0)+(s.xy||0),p.gp),fmt:'1'},
  touch:{l:'Touches',s:'Tch',f:s=>(s.rc||0)+(s.xr||0),fmt:'i',per:1}, ypt:{l:'Yards per touch',s:'Y/Tch',f:s=>plDv((s.ry||0)+(s.xy||0),(s.rc||0)+(s.xr||0)),fmt:'1'},
  ttd:{l:'Total touchdowns',s:'TD',f:s=>(s.rtd||0)+(s.xtd||0),fmt:'i',per:1}, tdg:{l:'Touchdowns per game',s:'TD/G',f:(s,p)=>plDv((s.rtd||0)+(s.xtd||0),p.gp),fmt:'2'},
  fl:{l:'Fumbles lost',s:'FL',f:s=>s.fl||0,fmt:'i',per:1,lo:1},
  xr:{l:'Receptions',s:'Rec',f:s=>s.xr||0,fmt:'i',per:1}, xrg:{l:'Receptions per game',s:'Rec/G',f:(s,p)=>plDv(s.xr,p.gp),fmt:'1'},
  xy:{l:'Receiving yards',s:'Yds',f:s=>s.xy||0,fmt:'i',per:1}, xyg:{l:'Receiving yards per game',s:'Yds/G',f:(s,p)=>plDv(s.xy,p.gp),fmt:'1'},
  xtd:{l:'Receiving touchdowns',s:'TD',f:s=>s.xtd||0,fmt:'i',per:1}, xtdg:{l:'Receiving touchdowns per game',s:'TD/G',f:(s,p)=>plDv(s.xtd,p.gp),fmt:'2'},
  ypr:{l:'Yards per catch',s:'Y/R',f:s=>plDv(s.xy,s.xr),fmt:'1'}, xlong:{l:'Longest catch',s:'Long',f:s=>s.xr?s.xlong||0:null,fmt:'i'},
  xrsh:{l:'Catch share',s:'Rec%',f:s=>plDv(s.xr,s.txr),fmt:'p',tip:'His share of the team\'s receptions in the games he played'},
  ysh:{l:'Receiving yards share',s:'Yds%',f:s=>plDv(s.xy,s.txy),fmt:'p',tip:'His share of the team\'s receiving yards in the games he played'},
  tdsh:{l:'Receiving touchdown share',s:'TD%',f:s=>plDv(s.xtd,s.txtd),fmt:'p'},
  dom:{l:'Dominator rating',s:'Dom',f:s=>(s.txy&&s.txtd)?((s.xy||0)/s.txy+(s.xtd||0)/s.txtd)/2:(s.txy?(s.xy||0)/s.txy/2:null),fmt:'p',tip:'The average of his share of the team\'s receiving yards and receiving touchdowns: the classic college measure of how much an offense runs through a receiver. 30% and up is a true number one'},
  tkl:{l:'Tackles',s:'Tkl',f:s=>s.tkl||0,fmt:'i',per:1}, tklg:{l:'Tackles per game',s:'Tkl/G',f:(s,p)=>plDv(s.tkl,p.gp),fmt:'1'},
  solo:{l:'Solo tackles',s:'Solo',f:s=>s.solo||0,fmt:'i',per:1}, dtfl:{l:'Tackles for loss',s:'TFL',f:s=>s.dtfl||0,fmt:'h',per:1},
  tflg:{l:'Tackles for loss per game',s:'TFL/G',f:(s,p)=>plDv(s.dtfl,p.gp),fmt:'2'}, dsk:{l:'Sacks',s:'Sk',f:s=>s.dsk||0,fmt:'h',per:1},
  skg:{l:'Sacks per game',s:'Sk/G',f:(s,p)=>plDv(s.dsk,p.gp),fmt:'2'}, dhur:{l:'QB hurries',s:'Hur',f:s=>s.dhur||0,fmt:'i',per:1},
  hurg:{l:'QB hurries per game',s:'Hur/G',f:(s,p)=>plDv(s.dhur,p.gp),fmt:'2'}, dpd:{l:'Passes defended',s:'PD',f:s=>s.dpd||0,fmt:'i',per:1},
  pdg:{l:'Passes defended per game',s:'PD/G',f:(s,p)=>plDv(s.dpd,p.gp),fmt:'2'}, dint:{l:'Interceptions',s:'INT',f:s=>s.dint||0,fmt:'i',per:1},
  frec:{l:'Fumble recoveries',s:'FR',f:s=>s.frec||0,fmt:'i',per:1}, take:{l:'Takeaways',s:'TA',f:s=>(s.dint||0)+(s.frec||0),fmt:'i',per:1},
  dtdall:{l:'Defensive touchdowns',s:'TD',f:s=>(s.dtd||0)+(s.ditd||0),fmt:'i',per:1},
  havg:{l:'Disruptive plays per game',s:'Disr/G',f:(s,p)=>plDv((s.dtfl||0)+(s.dpd||0)+(s.dint||0)+(s.frec||0)+(s.dhur||0),p.gp),fmt:'2',tip:'Tackles for loss, passes defended, interceptions, fumble recoveries and quarterback hurries per game'},
  fgm:{l:'Field goals made',s:'FGM',f:s=>s.fgm||0,fmt:'i',per:1}, fga:{l:'Field goal attempts',s:'FGA',f:s=>s.fga||0,fmt:'i',per:1,neu:1},
  fgp:{l:'Field goal rate',s:'FG%',f:s=>plDv(s.fgm,s.fga),fmt:'p'}, fgl:{l:'Longest field goal',s:'Long',f:s=>s.fgm?s.fgl||0:null,fmt:'i'},
  xpm:{l:'Extra points made',s:'XPM',f:s=>s.xpm||0,fmt:'i',per:1}, xpa:{l:'Extra point attempts',s:'XPA',f:s=>s.xpa||0,fmt:'i',per:1,neu:1},
  xpp:{l:'Extra point rate',s:'XP%',f:s=>plDv(s.xpm,s.xpa),fmt:'p'}, kpts:{l:'Points',s:'Pts',f:s=>s.kpts||0,fmt:'i',per:1},
  kptsg:{l:'Points per game',s:'Pts/G',f:(s,p)=>plDv(s.kpts,p.gp),fmt:'1'},
  ptn:{l:'Punts',s:'Punts',f:s=>s.ptn||0,fmt:'i',per:1,neu:1}, pavg:{l:'Average',s:'Avg',f:s=>plDv(s.pty,s.ptn),fmt:'1'},
  pt20:{l:'Punts inside the 20',s:'In20',f:s=>s.pt20||0,fmt:'i',per:1}, pt20p:{l:'Inside-the-20 rate',s:'In20%',f:s=>plDv(s.pt20,s.ptn),fmt:'p'},
  pttb:{l:'Touchbacks',s:'TB',f:s=>s.pttb||0,fmt:'i',per:1,lo:1},
};
const PL_REC={std:['gp','xr','xy','ypr','xtd','xlong','xyg','xrg'], adv:['gp','ysh','xrsh','tdsh','dom','xyg','xrg','ypr','xtdg'], key:['xyg','xrg','ypr','xtdg','ysh','xrsh','dom'], radar:['xyg','xrg','ypr','xtdg','ysh','xrsh','dom'], head:['xr','xy','xtd','dom'], trend:['xy','xr','ysh']};
const PL_DEFS={std:['gp','tkl','solo','dtfl','dsk','dhur','dpd','dint','frec','dtdall'], adv:['gp','tklg','tflg','skg','hurg','pdg','havg','take']};
const plQd=p=>p.gp>=0.6*p.tg&&(p.s.tkl||0)>=p.tg;
const PL_CFG={
  QB:{q:p=>(p.s.pa||0)>=15*p.tg, qtxt:'15 pass attempts per team game', sort:'py', asort:'eff', std:['gp','pc','pa','cmpp','py','ptd','pi','ypa','eff','ry','rtd'], adv:['gp','eff','aya','tdp','intp','pyg','totyg','resp','ypc','psh'], key:['eff','aya','ypa','cmpp','tdp','intp','pyg','ryg','totyg'], radar:['eff','aya','cmpp','tdp','intp','pyg','ryg'], head:['py','ptd','pi','eff'], trend:['py','eff','ptd','ry']},
  RB:{q:p=>(p.s.rc||0)>=7*p.tg, qtxt:'7 carries per team game', sort:'scrim', asort:'ypc', std:['gp','rc','ry','ypc','rtd','rlong','xr','xy','xtd','scrim','fl'], adv:['gp','ryg','scrimg','rsh','xrsh','ypc','ypt','touch','tdg'], key:['ryg','ypc','scrimg','rsh','xrsh','tdg','ypt'], radar:['ryg','ypc','scrimg','rsh','xrsh','tdg','ypt'], head:['ry','ypc','ttd','xy'], trend:['ry','scrim','rc']},
  WR:Object.assign({q:p=>(p.s.xr||0)>=2*p.tg, qtxt:'2 catches per team game', sort:'xy', asort:'dom'}, PL_REC),
  TE:Object.assign({q:p=>(p.s.xr||0)>=1*p.tg, qtxt:'1 catch per team game', sort:'xy', asort:'dom'}, PL_REC),
  DL:Object.assign({q:plQd, qtxt:'a tackle per team game and 60% of the games', sort:'dsk', asort:'havg', key:['tflg','skg','hurg','havg','tklg','pdg'], radar:['tflg','skg','hurg','havg','tklg','pdg'], head:['dsk','dtfl','dhur','tkl'], trend:['tkl','dtfl','dsk']}, PL_DEFS),
  LB:Object.assign({q:plQd, qtxt:'a tackle per team game and 60% of the games', sort:'tkl', asort:'havg', key:['tklg','tflg','skg','pdg','hurg','havg'], radar:['tklg','tflg','skg','pdg','hurg','havg'], head:['tkl','dtfl','dsk','dpd'], trend:['tkl','dtfl','dsk']}, PL_DEFS),
  DB:Object.assign({q:plQd, qtxt:'a tackle per team game and 60% of the games', sort:'dpd', asort:'havg', key:['pdg','tklg','havg','tflg'], radar:['pdg','tklg','havg','tflg','skg'], head:['dint','dpd','tkl','take'], trend:['tkl','dpd','dint']}, PL_DEFS),
  K:{q:p=>(p.s.fga||0)+(p.s.xpa||0)>=1.5*p.tg, qtxt:'1.5 kicks per team game', sort:'fgm', std:['gp','fgm','fga','fgp','fgl','xpm','xpa','xpp','kpts'], adv:null, key:['fgp','xpp','fgl','kptsg'], radar:[], head:['fgm','fgp','fgl','kpts'], trend:['kpts','fgm']},
  P:{q:p=>(p.s.ptn||0)>=2*p.tg, qtxt:'2 punts per team game', sort:'pavg', std:['gp','ptn','pavg','pt20','pt20p','pttb'], adv:null, key:['pavg','pt20p','pttb'], radar:[], head:['ptn','pavg','pt20','pttb'], trend:['pavg','ptn']},
};
const PL_TR={ py:{l:'Passing yards',f:e=>e.pa?e.py||0:null,fmt:'i'}, eff:{l:'Passer efficiency',f:e=>e.pa?(8.4*(e.py||0)+330*(e.ptd||0)+100*(e.pc||0)-200*(e.pi||0))/e.pa:null,fmt:'1'}, ptd:{l:'Passing touchdowns',f:e=>e.pa?e.ptd||0:null,fmt:'i'},
  ry:{l:'Rushing yards',f:e=>e.ry||0,fmt:'i'}, rc:{l:'Carries',f:e=>e.rc||0,fmt:'i'}, scrim:{l:'Scrimmage yards',f:e=>(e.ry||0)+(e.xy||0),fmt:'i'},
  xy:{l:'Receiving yards',f:e=>e.xy||0,fmt:'i'}, xr:{l:'Receptions',f:e=>e.xr||0,fmt:'i'}, ysh:{l:'Receiving yards share',f:e=>plDv(e.xy,e.txy),fmt:'p'},
  tkl:{l:'Tackles',f:e=>e.tkl||0,fmt:'i'}, dtfl:{l:'Tackles for loss',f:e=>e.dtfl||0,fmt:'h'}, dsk:{l:'Sacks',f:e=>e.dsk||0,fmt:'h'}, dpd:{l:'Passes defended',f:e=>e.dpd||0,fmt:'i'}, dint:{l:'Interceptions',f:e=>e.dint||0,fmt:'i'},
  kpts:{l:'Points',f:e=>e.kpts||0,fmt:'i'}, fgm:{l:'Field goals made',f:e=>e.fgm||0,fmt:'i'}, pavg:{l:'Punt average',f:e=>plDv(e.pty,e.ptn),fmt:'1'}, ptn:{l:'Punts',f:e=>e.ptn||0,fmt:'i'} };
function plFmt(v, f){ if(v==null||!isFinite(v)) return '—'; const sg=x=>(x>0?'+':x<0?'−':'');
  switch(f){ case 'i': return Math.round(v).toLocaleString('en-US'); case '1': return v.toFixed(1); case '2': return v.toFixed(2); case 's1': return sg(v)+Math.abs(v).toFixed(1);
    case 'p': return Math.round(v*100)+'%'; case 'p1': return (v*100).toFixed(1)+'%'; case 'h': return Number.isInteger(v)?String(v):v.toFixed(1); default: return String(v); } }
function plHeat(pc){ if(pc==null) return 'var(--line)'; const t=Math.max(0,Math.min(100,pc))/100; const A=[47,111,214], M=[150,156,166], B=[232,89,12]; const mx=(x,y,k)=>x.map((v,i)=>Math.round(v+(y[i]-v)*k)); return 'rgb('+(t<.5?mx(A,M,t*2):mx(M,B,(t-.5)*2)).join(',')+')'; }

/* ---------- data: every player in every FBS and FCS box score, rebuilt when a new box score arrives ---------- */
let PLD=null, PLD_N=-1;
/* official participation (patch90): team|player|GP|GS from BYU's official stats; a box score only lists players with a stat */
function plOffG(team,name){ return plPart()[team+'|'+dkey(name)]||null; }
let PLPART=null; function plPart(){ if(PLPART) return PLPART; PLPART={}; (loadText('d-part')||'').split('\n').forEach(l=>{ const p=l.split('|'); if(p.length>=4&&p[0]) PLPART[p[0]+'|'+dkey(p[1])]={gp:+p[2], gs:+p[3]}; }); return PLPART; }
function plAdd(e, cat, L, s){ const map=PL_CATMAP[cat]; if(!map) return; L.forEach((lab,i)=>{ const f=map[lab]; const v=s[i]; if(!f||v==null||v==='') return;
  if(Array.isArray(f)){ const fr=bfrac(v); e[f[0]]=(e[f[0]]||0)+fr[0]; e[f[1]]=(e[f[1]]||0)+fr[1]; } else if(PL_MAXF.has(f)) e[f]=Math.max(e[f]||0,bnum(v)); else e[f]=(e[f]||0)+bnum(v); }); }
/* 2026-11-28 (smoothness): this is the heaviest sum on the site - every stat line of every player in ~1,700 box scores - and it
   used to run in one go the first time a page asked, freezing a phone for about a second (4.5 s on a slow one) when Players was
   tapped. Same sums, same order, but done in steps: plWork(until) carries on from where it stopped and hands back when the clock
   passes `until`. plWarm (below) runs it a few milliseconds at a time while the phone is idle after the page has drawn, so the
   answer is usually ready before it is asked for; plData() finishes whatever is left on the spot. */
let PLW=null;
function plWork(until){ const nBox=Object.keys(BOX).length; if(PLD&&PLD_N===nBox) return true;
  if(!PLW||PLW.n!==nBox) PLW={n:nBox, boxes:Object.values(BOX), i:0, P:{}, TG:{}, ph:1, dk:new Map()};
  const W=PLW, P=W.P, TG=W.TG, late=()=>until&&performance.now()>until;
  const dk=n=>{ let v=W.dk.get(n); if(v===undefined){ v=dkey(n); W.dk.set(n,v); } return v; };   /* the same name comes up in a dozen games */
  while(W.ph===1){ if(W.i>=W.boxes.length){ W.pl=Object.values(P); W.pi=0; W.byG={}; W.ph=2; break; }
    const b=W.boxes[W.i++]; const gm=GAME_BY_KEY[b.key]; const wk=gm?gm.week:0;
    ['A','H'].forEach(side=>{ const tn=side==='H'?b.home:b.away, on=side==='H'?b.away:b.home; const t=T[tn]; if(!t||(t.level!=='FBS'&&t.level!=='FCS')) return; const my=b.players[side]; if(!my||!Object.keys(my).length) return;
      TG[tn]=(TG[tn]||0)+1;
      const rows={}; Object.keys(my).forEach(cat=>{ const L=BOXL[cat]||[]; my[cat].forEach(p=>{ const k=tn+'|'+dk(p.n); const r=rows[k]||(rows[k]={n:p.n,e:{}}); plAdd(r.e,cat,L,p.s); }); });
      const tot={tpa:0,trc:0,txr:0,txy:0,txtd:0}; Object.values(rows).forEach(r=>{ tot.tpa+=r.e.pa||0; tot.trc+=r.e.rc||0; tot.txr+=r.e.xr||0; tot.txy+=r.e.xy||0; tot.txtd+=r.e.xtd||0; });
      Object.entries(rows).forEach(([k,r])=>{ const p=P[k]||(P[k]={id:k, n:r.n, t:tn, lvl:t.level, s:{}, wk:[]}); const e=Object.assign(r.e, tot);
        Object.entries(e).forEach(([f,v])=>{ if(PL_MAXF.has(f)) p.s[f]=Math.max(p.s[f]||0,v); else p.s[f]=(p.s[f]||0)+v; }); p.wk.push(Object.assign({k:wk, o:on}, e)); }); });
    if(late()) return false; }
  while(W.ph===2){ if(W.pi>=W.pl.length){ W.gs=Object.entries(W.byG); W.gi=0; W.nq={}; W.ph=3; break; } const byG=W.byG;
    for(let c=0; c<120&&W.pi<W.pl.length; c++){ const p=W.pl[W.pi++]; p.gp=p.wk.length; { const op=plPart()[p.t+'|'+dk(p.n)]; if(op){ p.gp=Math.max(p.gp, op.gp); p.gs=op.gs; p.gpOff=1; } } p.tg=Math.max(p.gp, TG[p.t]||0); p.wk.sort((a,b)=>a.k-b.k);
      const dp=plDepthPos(p.t,p.n); p.pos=dp||''; p.g=(dp?PL_POS[dp]:null)||plGuess(p.s,p.gp); if(p.g==='QB'&&(p.s.pa||0)<1&&!dp) p.g=null; if(!p.g||!PL_CFG[p.g]) continue;
      if(!p.pos) p.pos=p.g; p.m={}; p.pc={}; (byG[p.g+'|'+p.lvl]||(byG[p.g+'|'+p.lvl]=[])).push(p); }
    if(late()) return false; }
  while(W.ph===3){ if(W.gi>=W.gs.length){ W.ph=4; break; } const [gk,list]=W.gs[W.gi]; const n=W.nq;   /* one position group: its numbers first, then its percentile ranks a stat at a time */
    if(!W.keys){ const c=PL_CFG[gk.split('|')[0]]; W.keys=[...new Set([].concat(c.std, c.adv||[], c.key, c.radar, c.head, [c.sort]))];
      list.forEach(p=>{ p.q=!!c.q(p); W.keys.forEach(k=>{ const v=PL_M[k].f(p.s,p); p.m[k]=(v==null||!isFinite(v))?null:v; }); });
      W.qs=list.filter(p=>p.q); n[gk]=W.qs.length; W.ki=0; }
    else if(W.ki<W.keys.length){ const k=W.keys[W.ki++]; const m=PL_M[k], arr=W.qs.map(p=>p.m[k]).filter(v=>v!=null).sort((a,b)=>a-b);
      list.forEach(p=>{ const v=p.m[k]; if(v==null||!arr.length){ p.pc[k]=null; return; } let lo=0, hi=arr.length; while(lo<hi){ const md=(lo+hi)>>1; if(arr[md]<v) lo=md+1; else hi=md; } let eq=0; while(lo+eq<arr.length&&arr[lo+eq]===v) eq++; const pr=(lo+eq/2)/arr.length*100; p.pc[k]=Math.round(m.lo?100-pr:pr); }); }
    else { W.keys=null; W.qs=null; W.gi++; }
    if(late()) return false; }
  const byId={}; Object.values(W.byG).flat().forEach(p=>{ byId[p.id]=p; });
  const last=Math.max(0,...W.boxes.map(b=>{ const gm=GAME_BY_KEY[b.key]; return gm?gm.week:0; }));
  PLD={byG:W.byG, byId, n:W.nq, last}; PLD_N=nBox; PLW=null; return true; }
function plData(){ plWork(0); return PLD; }
/* 10 ms of it, then 12 ms off, starting once the page has drawn - short enough to fit inside one frame, so animations keep their
   pace. It waits while a finger is on the screen or the page is scrolling, and while the tab is hidden. (Idle callbacks were tried
   first: with snow or a ticker moving there is almost no idle time, and the sum took over 20 s on a slow phone.) */
(function plWarm(){ let last=0; const ev=['touchstart','touchmove','wheel','scroll','keydown','pointerdown'], mark=()=>{ last=performance.now(); };
  ev.forEach(t=>addEventListener(t,mark,{passive:true,capture:true}));
  const go=()=>{ if(document.hidden||performance.now()-last<350){ setTimeout(go,250); return; }
    let done=true; try{ done=plWork(performance.now()+10); }catch(e){ done=true; }
    if(!done) setTimeout(go,12); else { ev.forEach(t=>removeEventListener(t,mark,{capture:true})); window.JSH_PL_READY=Math.round(performance.now()); } };
  setTimeout(go,1500); })();
const plList=(g,lvl)=>(plData().byG[g+'|'+lvl]||[]);
function plVal(p,k,per){ const v=p.m[k]; return (per&&PL_M[k].per&&v!=null&&p.gp)?v/p.gp:v; }
const plHref=p=>'#/player/'+enc(p.t)+'/'+enc(p.n);
function plFace(p, cls){ const t=team(p.t), lg=logoOf(t); return '<span class="'+(cls||'pl-face')+'" style="--tc:'+uiColor(t)+'">'+(lg?'<img class="lg" src="'+esc(lg.icon)+'" alt="" loading="lazy">':'')+'</span>'; }
function plTeamTag(p){ return esc(tshort(p.t)); }
const plShort=n=>{ const a=String(n).split(' '); return a.length>1?a[0][0]+'. '+a.slice(1).join(' '):n; };
function plBest(sel,k){ const m=PL_M[k]; if(m.neu||sel.length<2) return null; let b=null, bv=null; sel.forEach(p=>{ const v=p.m[k]; if(v==null) return; if(bv==null||(m.lo?v<bv:v>bv)){ b=p; bv=v; } }); return sel.filter(p=>p.m[k]===bv).length>1?null:b; }
const plLvlSeg=(attr)=>'<div class="seg">'+['FBS','FCS'].map(l=>'<button type="button" data-pllvl="'+l+'" class="'+(PLS.lvl===l?'on':'')+'">'+l+'</button>').join('')+'</div>';
const plSrc='Worked out on this page from every box score (ESPN), updated with each refresh. Positions come from the depth charts.';

/* ---------- leaderboards ---------- */
function renderPlayers(a, b){ setNav('players'); if(String(a||'').toLowerCase()==='compare') return renderPlayerCompare(b);
  const gr=PL_GROUPS.find(x=>x[0]===String(a||'').toUpperCase()); if(gr&&gr[0]!==PLS.g){ PLS.g=gr[0]; PLS.q=''; plSave(); }
  const g=PLS.g, c=PL_CFG[g], gi=plGrp(g), D=plData();
  let html='<div class="page-head"><div><div class="eyebrow">Player stats &middot; '+esc(PLS.lvl)+' &middot; through Week '+D.last+'</div><h1>'+esc(gi[2])+'</h1><div class="sub">Season numbers for every '+esc(PLS.lvl)+' '+esc(gi[4])+', the box-score kind and the shares and rates behind them. Tap a column to sort it; tick up to four players to compare them side by side.</div></div></div>';
  html+='<div class="seg pl-seg">'+PL_GROUPS.map(x=>'<a href="#/players/'+x[0].toLowerCase()+'" class="'+(x[0]===g?'on':'')+'">'+esc(x[1])+'</a>').join('')+'</div>';
  const teams=Object.values(T).filter(t=>t.level===PLS.lvl).sort((x,y)=>x.disp.localeCompare(y.disp));
  html+='<div class="pl-tools"><input type="search" id="pl-q" placeholder="Find '+plA(gi[4])+'" value="'+esc(PLS.q)+'" autocomplete="off">'+plLvlSeg()+'<select id="pl-team" aria-label="Team"><option value="">All teams</option>'+teams.map(t=>'<option value="'+esc(t.name)+'"'+(PLS.team===t.name?' selected':'')+'>'+esc(t.disp)+'</option>').join('')+'</select>'
    +(c.adv?'<div class="seg"><button type="button" data-plv="adv:0" class="'+(PLS.adv?'':'on')+'">Standard</button><button type="button" data-plv="adv:1" class="'+(PLS.adv?'on':'')+'">Advanced</button></div>':'')
    +'<div class="seg"><button type="button" data-plv="per:0" class="'+(PLS.per?'':'on')+'">Totals</button><button type="button" data-plv="per:1" class="'+(PLS.per?'on':'')+'">Per game</button></div>'
    +'<label class="pl-chk"><input type="checkbox" id="pl-all"'+(PLS.all?' checked':'')+'> Include small samples</label><a class="btn sm" href="#/players/compare">Compare players</a></div>';
  html+='<div id="pl-tbl">'+plTableHTML(g)+'</div>';
  html+='<div class="pl-note">Qualified: at least '+esc(c.qtxt)+' ('+(D.n[g+'|'+PLS.lvl]||0)+' '+esc(PLS.lvl)+' '+esc(gi[3])+'). Percentiles are against the qualified players at the same position and level. <span class="pl-legend">Percentile shading: low <i></i> high</span> &middot; flipped where lower is better, so orange always means good. '+plSrc+'</div>';
  html+='<div id="pl-cbar">'+plBarHTML()+'</div><div class="pl-pad"></div>';
  view.innerHTML=html; }
function plTableHTML(g){ const c=PL_CFG[g], cols=(PLS.adv&&c.adv)?c.adv:c.std; const def0=(PLS.adv&&c.asort)?c.asort:c.sort; const sk=(PLS.sort[g]&&cols.includes(PLS.sort[g]))?PLS.sort[g]:(cols.includes(def0)?def0:cols[1]); const dir=PLS.dir[g]&&PLS.sort[g]===sk?PLS.dir[g]:(PL_M[sk].lo?1:-1);
  let list=plList(g,PLS.lvl); if(!PLS.all) list=list.filter(p=>p.q); if(PLS.team) list=list.filter(p=>p.t===PLS.team); if(PLS.q){ const q=dkey(PLS.q); if(q) list=list.filter(p=>dkey(p.n).includes(q)||dkey(p.t).includes(q)); }
  list=list.slice().sort((x,y)=>{ const a=plVal(x,sk,PLS.per), b=plVal(y,sk,PLS.per); if(a==null&&b==null) return x.n.localeCompare(y.n); if(a==null) return 1; if(b==null) return -1; return (a-b)*dir||x.n.localeCompare(y.n); });
  if(!list.length) return '<div class="note">No '+esc(PLS.lvl)+' '+esc(plGrp(g)[3])+' match'+(PLS.all?'':'. Small samples are hidden; tick "Include small samples" to see everyone')+'.</div>';
  const head='<tr><th class="pl-nm">Player</th>'+cols.map(k=>{ const m=PL_M[k]; return '<th class="r sort'+(k===sk?' sorted'+(dir>0?' asc':''):'')+'" data-plk="'+k+'" title="'+esc(m.l+(m.tip?': '+m.tip:''))+'">'+esc(m.s)+'</th>'; }).join('')+'</tr>';
  const rows=list.slice(0,300).map((p,i)=>{ const on=PLS.sel.includes(p.id);
    return '<tr class="click'+(on?' pl-on':'')+'" data-href="'+plHref(p)+'"><td class="pl-nm"><div class="pl-nmw"><button type="button" class="pl-ck'+(on?' on':'')+'" data-pl="'+esc(p.id)+'" aria-pressed="'+on+'" title="'+(on?'Remove from':'Add to')+' compare"></button><span class="pl-rk">'+(i+1)+'</span>'+plFace(p)+'<span class="pl-who"><b class="pl-nf">'+esc(p.n)+'</b><b class="pl-ns">'+esc(plShort(p.n))+'</b><span class="pl-sub">'+plTeamTag(p)+' &middot; '+esc(p.pos)+(p.q?'':' &middot; <i>small sample</i>')+'</span></span></div></td>'
      +cols.map(k=>{ const m=PL_M[k], v=plVal(p,k,PLS.per), per=PLS.per&&m.per; const pc=p.pc[k]; const shade=!m.per&&!m.neu&&pc!=null; return '<td class="r'+(k===sk?' srt':'')+'"'+(shade?' style="background:color-mix(in srgb,'+plHeat(pc)+' 22%,transparent)" title="'+pc+'th percentile"':'')+'>'+plFmt(v, per?'1':m.fmt)+'</td>'; }).join('')+'</tr>'; }).join('');
  return '<div class="tblwrap pl-wrap"><table class="tbl pl-tbl"><thead>'+head+'</thead><tbody>'+rows+'</tbody></table></div>'+(list.length>300?'<div class="pl-note">Showing the top 300 of '+list.length+'; search or pick a team to narrow it.</div>':''); }
function plBarHTML(){ const D=plData(); const sel=PLS.sel.map(id=>D.byId[id]).filter(Boolean); if(!sel.length) return '';
  return '<div class="pl-cbar"><span class="pl-cbar-l">Compare</span>'+sel.map((p,i)=>'<span class="pl-cchip" style="--pc:'+PL_COLORS[i]+'">'+esc(plShort(p.n))+'<button type="button" data-plx="'+esc(p.id)+'" aria-label="Remove '+esc(p.n)+'">&times;</button></span>').join('')
    +(sel.length>=2?'<a class="btn primary sm" href="'+plCmpHref(sel.map(p=>p.id))+'">Compare '+sel.length+'</a>':'<span class="pl-cbar-h">tick one more</span>')+'<button type="button" class="btn sm" data-plclear="1">Clear</button></div>'; }
/* ids hold a team name and a name key ("BYU|jakeretzlaff"), so they are joined with "~" and encoded */
const plCmpHref=ids=>'#/players/compare/'+enc(ids.join('~'));
function plRefreshBoard(full){ if(full||!document.getElementById('pl-tbl')){ if(/^#\/players/.test(location.hash||'')&&!/compare/.test(location.hash)) renderPlayers(); else if(/compare/.test(location.hash||'')) renderPlayerCompare(PLS.sel.join('~')); return; } document.getElementById('pl-tbl').innerHTML=plTableHTML(PLS.g); const b=document.getElementById('pl-cbar'); if(b) b.innerHTML=plBarHTML(); }
function plToggle(id){ const D=plData(); const p=D.byId[id]; if(!p) return; if(PLS.sel.includes(id)) PLS.sel=PLS.sel.filter(x=>x!==id); else { const g0=PLS.sel.length&&D.byId[PLS.sel[0]]?D.byId[PLS.sel[0]].g:p.g; if(g0!==p.g) PLS.sel=[]; if(PLS.sel.length>=4) PLS.sel.shift(); PLS.sel.push(id); } plRefreshBoard(); }

/* ---------- compare ---------- */
function renderPlayerCompare(ids){ setNav('players'); const D=plData();
  let sel=(ids?String(ids).split('~'):PLS.sel.slice()).map(x=>D.byId[x]).filter(Boolean); const g=sel.length?sel[0].g:PLS.g; const other=sel.filter(p=>p.g!==g); sel=sel.filter(p=>p.g===g).slice(0,4);
  PLS.g=g; PLS.sel=sel.map(p=>p.id); const c=PL_CFG[g], gi=plGrp(g); const lvls=[...new Set(sel.map(p=>p.lvl))];
  let html='<div class="page-head"><div><div class="eyebrow">Compare players &middot; '+esc(gi[2])+'</div><h1>'+(sel.length>=2?sel.map(p=>esc(p.n)).join(' <span class="dim">vs</span> '):'Compare '+esc(gi[3]))+'</h1><div class="sub">Season to date, through Week '+D.last+'. Percentiles rank each player against the qualified '+esc(gi[3])+' in his own level (at least '+esc(c.qtxt)+'); 50 is average, and higher is always better.'+(lvls.length>1?' <b>An FBS and an FCS player are each ranked within their own level.</b>':'')+'</div></div></div>';
  html+='<div class="seg pl-seg">'+PL_GROUPS.map(x=>'<button type="button" data-plg="'+x[0]+'" class="'+(x[0]===g?'on':'')+'">'+esc(x[1])+'</button>').join('')+'</div>';
  html+='<div class="pl-pick">'+sel.map((p,i)=>'<span class="pl-cchip" style="--pc:'+PL_COLORS[i]+'">'+esc(p.n)+'<button type="button" data-rm="'+esc(p.id)+'" aria-label="Remove '+esc(p.n)+'">&times;</button></span>').join('')
    +(sel.length<4?'<div class="pl-add"><input type="search" id="pl-add" placeholder="'+(sel.length?'Add another '+esc(gi[4]):'Find '+plA(gi[4]))+' (FBS or FCS)" autocomplete="off"><div class="pl-addres" id="pl-addres" hidden></div></div>':'<span class="dim" style="font-size:13px">four is the limit</span>')
    +'<a class="btn sm" href="#/players/'+g.toLowerCase()+'">All '+esc(gi[3])+'</a></div>';
  if(other.length) html+='<div class="note" style="margin-bottom:12px">Left out '+other.map(p=>esc(p.n)).join(', ')+': a comparison stays within one position.</div>';
  if(sel.length<2){ const sug=plList(g,PLS.lvl).filter(p=>p.q&&!PLS.sel.includes(p.id)).sort((a,b)=>(b.m[c.sort]||0)-(a.m[c.sort]||0)).slice(0,12);
    if(sel.length===1) html+='<div class="pl-cards">'+plCardHTML(sel[0],0)+'</div><div class="sec"><h2>How he ranks</h2><span class="muted">percentile among qualified '+esc(sel[0].lvl)+' '+esc(gi[3])+'</span></div><div class="card pl-acard">'+plPctRows(sel, c.key)+'</div>';
    html+='<div class="sec"><h2>'+(sel.length?'Pick someone to compare with':'Pick two to four '+esc(gi[3]))+'</h2><span class="muted">'+esc(PLS.lvl)+' leaders, or search above</span></div><div class="pl-sugg">'+sug.map(p=>'<button type="button" class="pl-opt" data-add="'+esc(p.id)+'">'+plFace(p,'pl-face sm')+'<span><b>'+esc(p.n)+'</b> <span class="dim">'+esc(tshort(p.t))+'</span></span></button>').join('')+'</div><div class="pl-pad"></div>';
    view.innerHTML=html; return; }
  const lead=sel.map(p=>c.key.filter(k=>plBest(sel,k)===p).length); const counted=c.key.filter(k=>plBest(sel,k)).length;
  html+='<div class="pl-cards">'+sel.map((p,i)=>plCardHTML(p,i,lead[i],counted)).join('')+'</div>';
  html+='<div class="sec"><h2>Percentile rankings</h2><span class="muted">'+esc(gi[2])+', through Week '+D.last+'</span></div><div class="card pl-acard">'+plPctRows(sel, c.key)+'</div>';
  const radar=c.radar&&c.radar.length>=5?plRadar(sel, c.radar):'';
  html+='<div class="pl-viz'+(radar?'':' one')+'">'+(radar?'<div class="card pl-acard"><div class="pl-h3">Profile</div>'+radar+'<div class="pl-legend2">'+sel.map((p,i)=>'<span style="--pc:'+PL_COLORS[i]+'"><span class="pl-dot"></span>'+esc(plShort(p.n))+'</span>').join('')+'</div></div>':'')+plTrendBlock(sel,g)+'</div>';
  html+='<div class="sec"><h2>Every number</h2><span class="muted">best in each row highlighted &middot; small figure is the percentile</span></div>'+plCmpTable(sel,g)+'<div class="pl-note">'+plSrc+'</div>';
  view.innerHTML=html; }
function plCardHTML(p,i,lead,of){ const c=PL_CFG[p.g];
  return '<div class="pl-card" style="--pc:'+PL_COLORS[i]+'"><button type="button" class="pl-x" data-rm="'+esc(p.id)+'" aria-label="Remove '+esc(p.n)+'">&times;</button><div class="pl-card-top">'+plFace(p,'pl-face lg')+'<div class="pl-card-id"><a class="pl-card-n" href="'+plHref(p)+'">'+esc(p.n)+'</a><div class="pl-card-m">'+esc(team(p.t).disp)+' &middot; '+esc(p.pos)+' &middot; '+esc(p.lvl)+'</div></div></div>'
    +'<div class="pl-card-st">'+c.head.map(k=>'<div><b>'+plFmt(p.m[k],PL_M[k].fmt)+'</b><span>'+esc(PL_M[k].s)+'</span></div>').join('')+'</div>'
    +'<div class="pl-card-f">'+p.gp+' game'+(p.gp===1?'':'s')+(p.gs!=null?' ('+p.gs+' start'+(p.gs===1?'':'s')+')':'')+(p.q?'':' &middot; <span class="pl-warn">small sample</span>')+(lead!=null&&of?' &middot; <b>leads '+lead+' of '+of+'</b> key numbers':'')+'</div></div>'; }
function plPctRows(sel, keys){ const solo=sel.length===1;
  return '<div class="pl-pr'+(solo?' pl-solo':'')+'">'+keys.map(k=>{ const m=PL_M[k]; const best=plBest(sel,k);
    return '<div class="pl-pr-row"><div class="pl-pr-k"'+(m.tip?' title="'+esc(m.tip)+'"':'')+'>'+esc(m.l)+(m.tip?' <span class="pl-i">i</span>':'')+'</div><div class="pl-pr-bars">'+sel.map((p,i)=>{ const pc=p.pc[k]; const col=m.neu?'var(--ink-3)':plHeat(pc); const w=pc==null?0:pc;
      return '<div class="pl-pr-b'+(best===p?' best':'')+'" style="--pc:'+PL_COLORS[i]+'"><span class="pl-dot"></span><div class="pl-track">'+(pc==null?'':'<i style="width:'+w+'%;background:'+col+'"></i><b style="left:'+w+'%;background:'+col+'">'+pc+'</b>')+'</div><span class="pl-pr-v">'+plFmt(p.m[k],m.fmt)+'</span></div>'; }).join('')+'</div></div>'; }).join('')+'</div>'; }
function plRadar(sel, keys){ const N=keys.length, R=104, cx=180, cy=150; const pt=(i,r)=>{ const a=-Math.PI/2+i*2*Math.PI/N; return [cx+r*Math.cos(a), cy+r*Math.sin(a)]; }; const P2=a=>a.map(x=>x.toFixed(1)).join(',');
  let s='<svg class="pl-radar" viewBox="0 0 360 300" role="img" aria-label="Percentile profile">';
  [25,50,75,100].forEach(v=>{ s+='<polygon class="ring'+(v===50?' mid':'')+'" points="'+keys.map((k,i)=>P2(pt(i,R*v/100))).join(' ')+'"/>'; });
  keys.forEach((k,i)=>{ const e=pt(i,R), l=pt(i,R+14); const an=Math.abs(l[0]-cx)<10?'middle':l[0]>cx?'start':'end'; s+='<line class="ax" x1="'+cx+'" y1="'+cy+'" x2="'+e[0].toFixed(1)+'" y2="'+e[1].toFixed(1)+'"/><text x="'+l[0].toFixed(1)+'" y="'+(l[1]+(l[1]>cy+4?9:l[1]<cy-4?-1:4)).toFixed(1)+'" text-anchor="'+an+'"><title>'+esc(PL_M[k].l)+'</title>'+esc(PL_M[k].s)+'</text>'; });
  sel.forEach((p,j)=>{ s+='<polygon class="pl-poly" style="--pc:'+PL_COLORS[j]+'" points="'+keys.map((k,i)=>P2(pt(i,R*Math.max(3,p.pc[k]||0)/100))).join(' ')+'"><title>'+esc(p.n)+'</title></polygon>'; });
  return s+'</svg>'; }
function plTicks(lo,hi,n){ const st0=(hi-lo)/n||1; const mag=Math.pow(10,Math.floor(Math.log10(st0))); const st=[1,2,2.5,5,10].map(m=>m*mag).find(x=>x>=st0-1e-12)||10*mag; const out=[]; for(let v=Math.ceil(lo/st-1e-9)*st; v<=hi+1e-9; v+=st) out.push(+v.toFixed(6)); return out; }
function plTrendBlock(sel,g){ const c=PL_CFG[g]; const tk=(PLS.tr[g]&&c.trend.includes(PLS.tr[g]))?PLS.tr[g]:c.trend[0];
  return '<div class="card pl-acard pl-trend" id="pl-trend"><div class="pl-h3">Week by week</div><div class="seg pl-trseg">'+c.trend.map(k=>'<button type="button" data-pltr="'+k+'" class="'+(k===tk?'on':'')+'">'+esc(PL_TR[k].l)+'</button>').join('')+'</div>'+plTrendSVG(sel,tk)+'</div>'; }
function plTrendSVG(sel,tk){ const tr=PL_TR[tk]; const wset=new Set(); sel.forEach(p=>p.wk.forEach(e=>wset.add(e.k))); const wks=[...wset].sort((a,b)=>a-b); if(!wks.length) return '<div class="note">No games yet.</div>';
  const ser=sel.map(p=>wks.map(w=>{ const e=p.wk.find(x=>x.k===w); if(!e) return null; const v=tr.f(e); return v==null||!isFinite(v)?null:v; }));
  const vals=ser.flat().filter(v=>v!=null); if(!vals.length) return '<div class="note">No week-by-week numbers for this yet.</div>';
  const W=640, H=250, L=46, Rr=14, T0=12, B=28; let lo=Math.min(0,...vals), hi=Math.max(...vals); if(hi===lo) hi=lo+1; hi+=(hi-lo)*.08; const ticks=plTicks(lo,hi,4); lo=Math.min(lo,ticks[0]); hi=Math.max(hi,ticks[ticks.length-1]);
  const x=i=>wks.length===1?(L+W-Rr)/2:L+i*(W-L-Rr)/(wks.length-1), y=v=>T0+(hi-v)*(H-T0-B)/(hi-lo); const tf=tr.fmt==='p'?(v=>Math.round(v*100)+'%'):(v=>String(+v.toFixed(2)));
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(tr.l)+' by week"><g class="grid">'+ticks.map(v=>'<line x1="'+L+'" x2="'+(W-Rr)+'" y1="'+y(v).toFixed(1)+'" y2="'+y(v).toFixed(1)+'"/><text x="'+(L-8)+'" y="'+(y(v)+4).toFixed(1)+'" text-anchor="end">'+esc(tf(v))+'</text>').join('')+'</g>';
  s+=wks.map((w,i)=>'<text x="'+x(i).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle">Wk '+w+'</text>').join('');
  ser.forEach((vs,j)=>{ let d='', pen=false; vs.forEach((v,i)=>{ if(v==null){ pen=false; return; } d+=(pen?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)+' '; pen=true; });
    s+='<g style="--pc:'+PL_COLORS[j]+'"><path class="ln" d="'+d.trim()+'"/>'+vs.map((v,i)=>v==null?'':'<circle class="pt" cx="'+x(i).toFixed(1)+'" cy="'+y(v).toFixed(1)+'" r="4.5"><title>'+esc(sel[j].n+' · Week '+wks[i]+': '+plFmt(v,tr.fmt))+'</title></circle>').join('')+'</g>'; });
  return s+'</svg><div class="pl-legend2">'+sel.map((p,i)=>'<span style="--pc:'+PL_COLORS[i]+'"><span class="pl-dot"></span>'+esc(plShort(p.n))+'</span>').join('')+'<span class="dim">a gap means a bye or a game he missed</span></div>'; }
function plCmpTable(sel,g){ const c=PL_CFG[g]; const keys=[...new Set(c.std.concat(c.adv||[]))];
  return '<div class="tblwrap"><table class="tbl pl-ctbl"><thead><tr><th>Stat</th>'+sel.map((p,i)=>'<th class="r" style="--pc:'+PL_COLORS[i]+'"><span class="pl-dot"></span>'+esc(plShort(p.n))+'</th>').join('')+'</tr></thead><tbody>'
    +keys.map(k=>{ const m=PL_M[k], best=plBest(sel,k); return '<tr><td'+(m.tip?' title="'+esc(m.tip)+'"':'')+'>'+esc(m.l)+'</td>'+sel.map(p=>{ const pc=p.pc[k]; return '<td class="r'+(best===p?' pl-best':'')+'">'+plFmt(p.m[k],m.fmt)+(pc!=null&&!m.per&&!m.neu?'<span class="pl-pcs" style="color:'+plHeat(pc)+'">'+pc+'</span>':'')+'</td>'; }).join('')+'</tr>'; }).join('')+'</tbody></table></div>'; }
function plAddSearch(q){ const r=document.getElementById('pl-addres'); if(!r) return; const k=dkey(q); if(!k){ r.hidden=true; return; } const D=plData(), g=PLS.g;
  const hit=p=>!PLS.sel.includes(p.id)&&dkey(p.n).includes(k); const rank=(a,b)=>(b.q-a.q)||((b.gp||0)-(a.gp||0));
  let list=['FBS','FCS'].flatMap(l=>plList(g,l)).filter(hit).sort(rank).slice(0,8); let elsewhere=false;
  if(!list.length){ list=Object.values(D.byId).filter(hit).sort(rank).slice(0,6); elsewhere=list.length>0; }
  r.innerHTML=list.length?(elsewhere?'<div class="pl-none">No '+esc(plGrp(g)[3])+' by that name. Other positions (starts a new comparison):</div>':'')+list.map(p=>'<button type="button" class="pl-opt" data-add="'+esc(p.id)+'">'+plFace(p,'pl-face sm')+'<span><b>'+esc(p.n)+'</b> <span class="dim">'+esc(tshort(p.t))+' &middot; '+esc(p.pos)+'</span></span></button>').join(''):'<div class="pl-none">Nobody by that name</div>';
  r.hidden=false; }

/* ---------- the Analytics section on a player page ---------- */
function plAnalyticsHTML(teamName, name){ const D=plData(); const p=D.byId[norm(teamName)+'|'+dkey(name)]; if(!p) return ''; const c=PL_CFG[p.g], gi=plGrp(p.g);
  return '<div class="sec" id="s-analytics"><h2>Analytics</h2><span class="muted">percentile among '+(D.n[p.g+'|'+p.lvl]||0)+' qualified '+esc(p.lvl)+' '+esc(gi[3])+' &middot; through Week '+D.last+'</span></div><div class="card pl-acard">'
    +(p.q?'':'<div class="pl-warnbox">Small sample: under the qualifying line ('+esc(c.qtxt)+'), so read these as early signs.</div>')
    +plPctRows([p], c.key)+'<div class="pl-acts"><a class="btn sm primary" href="'+plCmpHref([p.id])+'">Compare with another '+esc(gi[4])+'</a><a class="btn sm" href="#/players/'+p.g.toLowerCase()+'" data-pllvl-go="'+p.lvl+'">All '+esc(p.lvl)+' '+esc(gi[3])+'</a></div></div>'; }

/* ---------- controls ---------- */
document.addEventListener('click', e=>{ const t=e.target;
  const lv=t.closest('[data-pllvl]'); if(lv){ PLS.lvl=lv.dataset.pllvl; PLS.team=''; plSave(); plRefreshBoard(true); return; }
  const lg=t.closest('[data-pllvl-go]'); if(lg){ PLS.lvl=lg.dataset.pllvlGo; PLS.team=''; plSave(); }
  const ck=t.closest('[data-pl]'); if(ck){ e.preventDefault(); plToggle(ck.dataset.pl); return; }
  const x=t.closest('[data-plx]'); if(x){ e.preventDefault(); PLS.sel=PLS.sel.filter(i=>i!==x.dataset.plx); plRefreshBoard(); return; }
  if(t.closest('[data-plclear]')){ PLS.sel=[]; plRefreshBoard(); return; }
  const th=t.closest('th[data-plk]'); if(th){ const g=PLS.g, k=th.dataset.plk; if(PLS.sort[g]===k) PLS.dir[g]=-(PLS.dir[g]||(PL_M[k].lo?1:-1)); else { PLS.sort[g]=k; PLS.dir[g]=PL_M[k].lo?1:-1; } plRefreshBoard(); return; }
  const v=t.closest('[data-plv]'); if(v){ const [k,val]=v.dataset.plv.split(':'); PLS[k]=val==='1'; plSave(); plRefreshBoard(true); return; }
  const ad=t.closest('[data-add]'); if(ad){ e.preventDefault(); const p=plData().byId[ad.dataset.add]; if(!p) return; const ids=(p.g===PLS.g?PLS.sel.filter(i=>i!==p.id):[]).concat(p.id).slice(-4); location.hash=plCmpHref(ids); return; }
  const rm=t.closest('[data-rm]'); if(rm){ e.preventDefault(); const ids=PLS.sel.filter(i=>i!==rm.dataset.rm); PLS.sel=ids; location.hash=ids.length?plCmpHref(ids):'#/players/compare'; return; }
  const gb=t.closest('[data-plg]'); if(gb){ e.preventDefault(); PLS.g=gb.dataset.plg; PLS.sel=[]; plSave(); if(location.hash==='#/players/compare') renderPlayerCompare(''); else location.hash='#/players/compare'; return; }
  const trb=t.closest('[data-pltr]'); if(trb){ PLS.tr[PLS.g]=trb.dataset.pltr; const box=document.getElementById('pl-trend'); const D=plData(); if(box) box.outerHTML=plTrendBlock(PLS.sel.map(i=>D.byId[i]).filter(Boolean), PLS.g); return; }
  if(!t.closest('.pl-add')){ const r=document.getElementById('pl-addres'); if(r) r.hidden=true; } });
document.addEventListener('input', e=>{ if(e.target.id==='pl-q'){ PLS.q=e.target.value; const b=document.getElementById('pl-tbl'); if(b) b.innerHTML=plTableHTML(PLS.g); } else if(e.target.id==='pl-add') plAddSearch(e.target.value); });
document.addEventListener('change', e=>{ if(e.target.id==='pl-team'){ PLS.team=e.target.value; plRefreshBoard(); } else if(e.target.id==='pl-all'){ PLS.all=e.target.checked; plSave(); plRefreshBoard(); } });
document.addEventListener('keydown', e=>{ if(e.target.id==='pl-add'&&e.key==='Enter'){ const b=document.querySelector('#pl-addres [data-add]'); if(b){ e.preventDefault(); b.click(); } } else if(e.target.id==='pl-add'&&e.key==='Escape'){ const r=document.getElementById('pl-addres'); if(r) r.hidden=true; } });
/* ---------- home / about ---------- */
function renderHome(){ renderWeek(CUR_WEEK); }
function aboutHTML(){ return '<h2>How the numbers work</h2><p><b>Power rating</b> starts from each team\'s 2025 results (pulled a quarter of the way toward its conference average, since rosters turn over), then blends in each 2026 result. Each game is worth one "vote": the scoring margin (capped at 28, home field of 2.5 removed) plus the opponent\'s rating. The preseason number counts as four games, so early-season results move things but don\'t swing them wildly. The whole league is re-solved 20 times so opponent strength settles.</p><p><b>Strength of record (SOR)</b> asks how hard a record was to earn: the chance a typical top-25 team (the 25th-best rating) would have gone as well or better against the same schedule, home and road included. Lower is more impressive.</p><p><b>Model line</b> is the rating gap plus 2.5 for the home team. <b>Win probability</b> assumes results scatter around that line with a 16-point standard deviation, which is about what college football produces.</p><p><b>Edge</b> is the model line minus the market line. It is a lean, not a pick, and so far this season the model has not beaten closing lines (the odds board keeps its running record), so treat an edge as a second opinion rather than a reason to bet. For a finished game, "Model had", the pregame win chance and the edge come from the ratings as they stood before kickoff.</p><p><b>Projected record</b> adds up win probabilities for the games left. <b>Bowl %</b> is the chance of reaching 6 wins.</p><p><b>Schedule strength</b> is the average power rating of all opponents on the schedule. <b>FCS teams</b> are rated the same way. Their preseason number comes from every 2025 FCS result, playoffs included, pulled a quarter of the way back toward their league\'s typical level for roster turnover. Division II and NAIA opponents carry a fixed placeholder.</p><p>Scores, schedule, and lines are a snapshot from '+asOfDisp()+'. The site refreshes itself every morning and night, Saturday afternoon and evening, and Sunday after the AP poll comes out; live scores move on their own during games.</p><p style="text-align:right"><button class="btn" id="dlg-close">Close</button></p>'; }

/* ---------- TV guide: one day of games laid out by network and kickoff, like the Saturday grid in the paper ---------- */
const TV_SLOT = 210;   // minutes a game holds its network on the grid (the usual broadcast window)
const TV_TRIM = 30;    // a network's next game may kick this much before that window closes; the earlier block is cut short instead of opening a second lane
/* networks drawn on the grid, top to bottom: key, full name, wordmark */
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
  ['NFLN', 'NFL Network', '<span class="nw-two nfl"><b>NFL</b>NETWORK</span>'],
  ['ACCN', 'ACC Network', '<span class="nw-two acc"><b>ACCN</b>ACC NETWORK</span>'],
  ['SECN', 'SEC Network', '<span class="nw-two secn"><b>SEC</b>NETWORK</span>'],
  ['BTN', 'Big Ten Network', '<span class="nw-two b1g"><b>B1G</b>NETWORK</span>'],
  ['CBSSN', 'CBS Sports Network', '<span class="nw-two cbssn"><b>CBS SPORTS</b>NETWORK</span>'],
  ['Peacock', 'Peacock', '<span class="nw-peacock">peacock<i></i></span>'],
  ['Prime', 'Prime Video', '<span class="nw-prime">prime video</span>'],
];
/* first network in the feed's simulcast list, lower-cased -> grid row */
const TV_ALIAS = {'abc':'ABC','cbs':'CBS','fox':'FOX','nbc':'NBC','cw':'CW','the cw':'CW','cw network':'CW','espn':'ESPN','espn deportes':'ESPN','espn2':'ESPN2','espnu':'ESPNU','espnews':'ESPNEWS','tnt':'TNT','trutv':'truTV','fs1':'FS1','fs2':'FS2','usa':'USA','usa net':'USA','usa network':'USA','nfl network':'NFLN','nfln':'NFLN','acc network':'ACCN','accn':'ACCN','sec network':'SECN','secn':'SECN','big ten network':'BTN','btn':'BTN','cbs sports network':'CBSSN','cbssn':'CBSSN','peacock':'Peacock','prime video':'Prime','amazon prime video':'Prime'};
/* streaming services: listed under the grid instead of drawn on it */
const TV_STREAM = {'espn+':'ESPN+','sec network+':'SECN+','secn+':'SECN+','acc network extra':'ACCNX','accnx':'ACCNX','mountain west+':'MW+','mw+':'MW+'};
const TV_PILL = {'ESPN+':'espn','SECN+':'secn','ACCNX':'acc','MW+':'mw'};
/* the header photo arrives as a data URI block (build.sh); anything else is ignored */
const FRANK = (s => /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(s) ? s : '')(loadText('d-frank').trim());
let TV_SCOPE = 'fbs';
let TV_VIEW = {key:null, left:0};   // sideways scroll of the grid, kept across live refreshes of the same day
let TV_LAST = {hash:null, day:null}; // the day on screen, so a live refresh never swaps it out from under the viewer

function tvNet(tv){ const raw=String(tv||'').split(/\s*[&/]\s*/)[0].trim(); if(!raw) return null; const k=raw.toLowerCase(); if(TV_ALIAS[k]) return {key:TV_ALIAS[k], grid:true}; return {key:TV_STREAM[k]||raw, grid:false}; }
function tvMins(t){ const m=String(t||'').match(/^(\d{1,2}):(\d{2}) (AM|PM)$/); return m ? ((+m[1])%12+(m[3]==='PM'?12:0))*60+(+m[2]) : null; }
function tvAddDay(d, n){ const p=d.split('-').map(Number); return new Date(Date.UTC(p[0], p[1]-1, p[2]+n)).toISOString().slice(0,10); }
/* the TV night a game belongs to: anything kicking before 6 AM Eastern is the tail of the previous day */
function tvSlot(date, time){ const m=tvMins(time); if(m==null) return {day:date, m:null}; return m<360 ? {day:tvAddDay(date,-1), m:m+1440} : {day:date, m}; }
/* minutes past midnight Eastern on the grid's day, same clock the kickoffs use (kickMs switches offsets on Nov 1) */
function tvClock(m){ const h=Math.floor(m/60)%24; return tzTime(((h%12)||12)+':'+String(m%60).padStart(2,'0')+' '+(h>=12?'PM':'AM')); }
function tvNowMins(day){ const base=Date.parse(day+'T00:00:00'+(day>='2026-11-01'?'-05:00':'-04:00')); return isNaN(base) ? null : (Date.now()-base)/60000; }
function tvDayLabel(d){ const p=d.split('-').map(Number); return DOW[new Date(p[0], p[1]-1, p[2]).getDay()]+' '+MON[p[1]-1]+' '+p[2]; }
const tvIsSat = d => new Date(d+'T12:00:00Z').getUTCDay()===6;
/* the TV night the clock is in right now (6 AM to 6 AM Eastern), which outlasts the calendar date on a late Saturday */
function tvTonight(){ const d0=new Date(Date.now()-4*3600e3).toISOString().slice(0,10); for(const d of [tvAddDay(d0,-1), d0, tvAddDay(d0,1)]){ const m=tvNowMins(d); if(m!=null&&m>=360&&m<1800) return d; } return todayStr; }
/* bowls and the Playoff in the TV guide (2026-12-16, Jamo: "Add the TV guide for Bowls and Playoffs in college football"):
   Game Day's copies of bowls.txt (POSTG, kept live by the postseason scoreboard poll) are one more "week" on the guide,
   TV_POST_W, with its own Bowls & CFP pill; a game whose teams are both still to be set is a placeholder row. */
const TV_POST_W = 99;
function tvPostGames(){ if(!BOWLS.length) return []; gd2PostInit(); return Object.values(POSTG); }
function tvAllG(){ return G.concat(tvPostGames()); }
function tvWeekPills(active){ const ws=WEEKS.concat(BOWLS.length?[TV_POST_W]:[]); const i=ws.indexOf(active); const prev=ws[i-1], next=ws[i+1];
  const href=w=>'#/tv/'+(w===TV_POST_W?'bowls':w), lab=w=>w===TV_POST_W?'Bowls &amp; CFP':w===15?'Army-Navy':w===14?'Champ.':'Wk '+w;
  return '<div class="wk">'+(i>0&&prev!=null?'<a href="'+href(prev)+'" class="arrow" title="Previous week">&lsaquo;</a>':'')+ws.map(w=>'<a href="'+href(w)+'" class="'+(w===active?'on':'')+'">'+lab(w)+'</a>').join('')+(i>=0&&next!=null?'<a href="'+href(next)+'" class="arrow" title="Next week">&rsaquo;</a>':'')+'</div>'; }
function tvGames(scope){ const out=[];
  tvPostGames().forEach(g=>{ const s=tvSlot(g.date, g.kt||g.time); const net=tvNet(g.tv);
    if(g.away==='TBD'&&g.home==='TBD'){ out.push({champ:{week:TV_POST_W, date:g.date, time:g.kt, tv:g.tv, venue:'', label:bowlShort(g.postName), sub:(/Playoff/.test(g.postName)?'Teams set by earlier Playoff games':'Teams to be announced')+(g.postSite?' · '+g.postSite.split(',')[0]:''), href:'#/schedule/bowls'}, day:s.day, m:s.m, week:TV_POST_W, net}); return; }
    out.push({g, day:s.day, m:s.m, week:TV_POST_W, net}); });
  G.forEach(g=>{ if(scope!=='all' && g.fcsOnly && !tvMine(g)) return; const s=tvSlot(g.date, g.kt||g.time); const net=tvNet(g.tv);
    /* a TV window whose teams are not named yet ("TBA at TBA") is listed as a placeholder, not a game */
    if(/^TB[AD]$/i.test(g.away)&&/^TB[AD]$/i.test(g.home)){ out.push({champ:{week:g.week, date:g.date, time:g.kt||g.time, tv:g.tv, venue:'', label:(g.level==='FBS'?'Game':'FCS game')+', teams TBA', sub:'Matchup to be announced', href:'#/week/'+g.week+(g.fcsOnly?'/fcs':'')}, day:s.day, m:s.m, week:g.week, net}); return; }
    out.push({g, day:s.day, m:s.m, week:g.week, net}); });
  /* title games (and FCS windows) before the pairings are set; FCS ones only in the FBS + FCS view */
  CHAMP.forEach(c=>{ if(c.week<14||(c.fcs&&scope!=='all')) return; const s=tvSlot(c.date, c.time); out.push({champ:c, day:s.day, m:s.m, week:c.week, net:tvNet(c.tv)}); });
  return out; }
function tvDays(items, w){ const c={}; items.forEach(x=>{ if(x.week===w) c[x.day]=(c[x.day]||0)+1; }); return Object.keys(c).sort().map(d=>({d, n:c[d]})); }
function tvOnGrid(x){ return !!(x.net&&x.net.grid&&x.m!=null&&!tvOff(x)); }
/* a game on right now wins; then tonight's slate; then the next Saturday with TV games; then the day with the most TV games */
function tvDefaultDay(items, w){
  const live=items.find(x=>x.g&&x.g.live&&(w==null||x.week===w)); if(live) return live.day;
  const night=tvTonight();
  if(w==null && items.some(x=>x.day===night)) return night;
  const wk=w==null?(schedPostOn()?TV_POST_W:CUR_WEEK):w; const days=tvDays(items, wk); if(!days.length) return null;
  if(days.some(x=>x.d===night)) return night;
  if(wk===TV_POST_W){ const nx=days.find(x=>x.d>night); return nx?nx.d:days[days.length-1].d; }
  const tvN=d=>items.filter(x=>x.day===d&&x.week===wk&&tvOnGrid(x)).length;
  const ahead=days.filter(x=>x.d>night);
  const sat=ahead.find(x=>tvIsSat(x.d)&&tvN(x.d)>0); if(sat) return sat.d;
  const pool=ahead.length?ahead:days;
  return pool.slice().sort((a,b)=>tvN(b.d)-tvN(a.d)||b.n-a.n||(tvIsSat(b.d)-tvIsSat(a.d))||(a.d<b.d?-1:1))[0].d; }
/* same-slot tiebreak: favorite team first, then the best-ranked game */
function tvPri(x){ if(!x.g) return 50; const a=team(x.g.away), h=team(x.g.home); return (isFav(x.g)?100:0)+Math.max(a.ap?26-a.ap:0, h.ap?26-h.ap:0); }
/* bar color: the team's true primary (the white logo cards frame it on either theme), swapped for its
   alternate when the primary is too pale to carry white type */
function tvBarColor(t){ const rgb=hexRgb(t&&t.color); if(!rgb) return uiColor(t); if(lum(rgb)>0.5){ const alt=hexRgb(t.alt); if(alt&&lum(alt)<0.3) return rgbHex(alt); } return rgbHex(rgb); }
/* type on a bar: white or near-black, whichever reads better (the site's monoInk keeps white down to 2.4:1) */
function tvInk(bg){ const c=hexRgb(bg); if(!c) return '#FFFFFF'; return contrast(c,[255,255,255])>=contrast(c,[18,26,36]) ? '#FFFFFF' : '#121A24'; }
function tvInitials(t){ if(t.tbd) return '?'; return t.disp.split(/\s+/).filter(x=>/[A-Za-z]/.test(x)).map(x=>x[0].toUpperCase()).slice(0,3).join(''); }
function tvName(t){ return (t.ap?'<i>#'+t.ap+'</i>':'')+esc(tshort(t.name)); }
function tvOff(x){ return !!x.g && (x.g.status==='POSTPONED'||x.g.status==='CANCELED'); }

function tvBlock(x, start, span){
  const pos='left:'+((x.m-start)/span*100).toFixed(3)+'%;width:calc('+((x.end-x.m)/span*100).toFixed(3)+'% - 5px)';
  if(x.champ){ const c=x.champ; const kl=tvClock(x.m)+' '+tzInfo().lbl; const tip='<b>'+esc(c.label)+'</b><br>'+esc(kl)+' · '+esc(c.tv)+(c.venue?'<br>'+esc(c.venue):'');
    return '<a class="tvg champ" href="'+(c.href||'#/week/'+c.week)+'" style="'+pos+'" data-tip="'+esc(tip)+'" aria-label="'+esc(c.label+', '+kl+', '+(c.tv||'TV to be announced'))+'"><span class="tvg-bars"><span class="tvg-bar"><span class="tvg-nm">'+esc(c.label)+'</span></span><span class="tvg-bar sub"><span class="tvg-nm">'+esc(c.venue?c.venue.split(',')[0]:(c.sub||(c.fcs?'Matchup to be announced':'Matchup set after the regular season')))+'</span></span></span></a>'; }
  const g=x.g, a=team(g.away), h=team(g.home); const done=(g.played||g.live)&&g.as!=null&&g.hs!=null; const lead=(done&&g.as!==g.hs)?(g.as>g.hs?'a':'h'):null;
  const kickLbl=tvClock(x.m)+' '+tzInfo().lbl; const delayed=g.time==='Delayed'||g.status==='DELAYED';
  const logo=t=>{ const l=logoOf(t); if(l) return '<span class="tvg-lg"><img src="'+l.icon+'" alt="" loading="lazy"></span>'; const bg=uiColor(t); return '<span class="tvg-lg"><span class="tvg-mono" style="background:'+bg+';color:'+tvInk(bg)+'">'+esc(tvInitials(t))+'</span></span>'; };
  /* the losing side of a final keeps full-strength type on a darkened bar */
  const bar=(t, s)=>{ const lose=g.played&&lead&&lead!==s; let bg=tvBarColor(t); const rgb=lose&&hexRgb(bg); if(rgb) bg=rgbHex(mix(rgb,[0,0,0],0.35)); return '<span class="tvg-bar'+(lose?' lose':'')+'" style="background:'+bg+';color:'+tvInk(bg)+'">'+(s==='h'?'<span class="tvg-at">'+(g.neutral?'vs':'@')+'</span>':'')+'<span class="tvg-nm">'+tvName(t)+'</span>'+(done?'<b class="tvg-sc">'+scoreSpan(g, s, s==='a'?g.as:g.hs)+'</b>':'')+'</span>'; };
  const strip = (g.live&&done) ? '<span class="tvg-strip live"><span class="livedot"></span>'+esc(g.clk||'In progress')+'</span>' : g.played ? '<span class="tvg-strip">Final</span>' : delayed ? '<span class="tvg-strip warn">Delayed</span>' : g.post ? '<span class="tvg-strip bowl">'+esc(bowlShort(g.postName))+'</span>' : '';
  const line = g.spread!=null ? spreadStr(g,{short:true})+(g.total!=null?' · O/U '+g.total:'') : '';
  const tip=(g.post?esc(bowlShort(g.postName))+'<br>':'')+'<b>'+esc(a.disp)+(g.neutral?' vs ':' at ')+esc(h.disp)+'</b><br>'+esc(kickLbl)+' · '+esc(g.tv)+(done?'<br>'+(g.played?'Final ':esc(g.clk||'In progress')+' · ')+g.as+'-'+g.hs:(delayed?'<br>Delayed':'')+(line?'<br>'+esc(line):''))+(g.neutral?'<br>'+esc(g.neutral):'');
  const rk=t=>(t.ap?'number '+t.ap+' ':'')+t.disp;
  const state=(g.live&&done)?', live, '+(g.clk||'in progress')+', '+g.as+' to '+g.hs : g.played?', final, '+g.as+' to '+g.hs : delayed?', delayed':'';
  const aria=(g.post?bowlShort(g.postName)+': ':'')+rk(a)+(g.neutral?' vs ':' at ')+rk(h)+', '+kickLbl+', '+g.tv+state;
  return '<a class="tvg'+((g.live&&done)?' live':'')+(g.played?' done':'')+(isFav(g)?' fav':'')+'" href="#/game/'+g.id+'" style="'+pos+'" data-tip="'+esc(tip)+'" aria-label="'+esc(aria)+'">'+logo(a)+'<span class="tvg-bars">'+bar(a,'a')+bar(h,'h')+strip+'</span>'+logo(h)+'</a>'; }

function tvRow(x){
  const st = tvOff(x) ? (x.g.status==='POSTPONED'?'Postponed':'Canceled') : (x.m==null ? 'TBA' : tvClock(x.m));
  const tv = x.g ? x.g.tv : x.champ.tv;
  const pill = x.net ? '<span class="tvp '+(x.net.grid?'onair':(TV_PILL[x.net.key]||''))+'" title="'+esc(tv)+'">'+esc(x.net.key)+'</span>' : '<span class="tvp none">TV TBA</span>';
  if(x.champ) return '<a class="tvs" href="'+(x.champ.href||'#/week/'+x.champ.week)+'"><span class="tvs-t">'+esc(st)+'</span>'+pill+'<span class="tvs-m"><b>'+esc(x.champ.label)+'</b></span></a>';
  const g=x.g, a=team(g.away), h=team(g.home); const done=(g.played||g.live)&&g.as!=null&&g.hs!=null;
  return '<a class="tvs'+(isFav(g)?' fav':'')+'" href="#/game/'+g.id+'"><span class="tvs-t'+(tvOff(x)?' off':'')+'">'+esc(st)+'</span>'+pill+'<span class="tvs-m">'+tvName(a)+' <span class="dim">'+(g.neutral?'vs':'@')+'</span> '+tvName(h)+'</span>'+(done?'<span class="tvs-sc'+(g.live?' live':'')+'">'+g.as+'-'+g.hs+(g.played?' <span class="dim">F</span>':'')+'</span>':'')+'</a>'; }

/* The page scrolls the grid vertically and the grid scrolls itself sideways, so the time header sits outside it:
   sticky under the site's top bar, with its sideways position copied from the grid. */
function tvStick(){ const f=document.getElementById('tvframe'); if(!f) return; const t=document.querySelector('.top'); const cs=t&&getComputedStyle(t); f.style.setProperty('--tvtop', ((t&&(cs.position==='sticky'||cs.position==='fixed'))?Math.round(t.getBoundingClientRect().height):0)+'px'); }
if(window.ResizeObserver){ const t=document.querySelector('.top'); if(t) new ResizeObserver(tvStick).observe(t); }
window.addEventListener('resize', ()=>{ tvStick(); tvAxisClear(); tvNamesSoon(); });
/* scroll the grid so minute m (Eastern) sits near the left edge, landing on a whole hour so the first time label is never half under the corner */
function tvScrollTo(m, smooth){ const f=document.getElementById('tvframe'), wrap=document.getElementById('tvwrap'); if(!f||!wrap) return; const start=+f.dataset.start, span=+f.dataset.span; const lanes=wrap.querySelector('.tvlanes'); if(!lanes||!span) return;
  const lw=lanes.getBoundingClientRect().width, hourPx=lw/(span/60);
  let x=m==null ? 0 : Math.max(0, (m-start)/span*lw); x=Math.min(x, Math.max(0, wrap.scrollWidth-wrap.clientWidth)); x=Math.floor(x/hourPx)*hourPx;
  const anim=!!smooth && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  try{ wrap.scrollTo({left:x, behavior:anim?'smooth':'auto'}); }catch(e){ wrap.scrollLeft=x; } }
/* the Now pill sits in the time row: blank out any hour label it covers */
function tvAxisClear(){ const lab=document.getElementById('tvnowlab'); const L=(lab&&!lab.hidden)?[lab.offsetLeft-lab.offsetWidth/2-3, lab.offsetLeft+lab.offsetWidth/2+3]:null;
  document.querySelectorAll('.tvax').forEach(ax=>{ const a=ax.offsetLeft, b=a+ax.offsetWidth; ax.classList.toggle('under', !!L && a<L[1] && b>L[0]); }); }
function tvNowTick(){ const f=document.getElementById('tvframe'); if(!f) return; const start=+f.dataset.start, span=+f.dataset.span; const m=tvNowMins(f.dataset.day); const on=m!=null&&m>=start&&m<=start+span;
  ['tvnow','tvnowlab'].forEach(id=>{ const el=document.getElementById(id); if(!el) return; el.hidden=!on; if(on) el.style.left=((m-start)/span*100).toFixed(3)+'%'; });
  tvAxisClear(); }
setInterval(tvNowTick, 30000);
/* keep the selected pill of a sideways-scrolling strip in view without moving the page */
function tvCenter(sel){ const on=document.querySelector(sel); if(!on) return; const s=on.parentElement; if(s.scrollWidth<=s.clientWidth) return; s.scrollLeft += on.getBoundingClientRect().left - s.getBoundingClientRect().left - (s.clientWidth-on.offsetWidth)/2; }

/* ---------- where the ball is + play-by-play (2026-11-21, Jamo: "I also want game cards to have live play by play
   easier to find and to know who has the ball and where") ----------
   - ballSpot reads the feed's "1st & 10 at IOWA 40" into a spot on a 0-100 line (0 = the away team's goal line,
     100 = the home team's), using the two teams' feed abbreviations (g.abA / g.abH).
   - ballLineHTML = "[logo] Illinois ball · 1st & 10 at IOWA 40"; ballBarHTML = the small field strip with the ball,
     the line to gain and an arrow in the direction of the drive. Both are on the live cards and the scoreboard rows.
   - pbpHTML = the newest plays first, on the game page's live card (the feed's `plays`, the last 40). */
function ballSpot(g){ if(!g||!g.live||!g.dd) return null; const m=String(g.dd).match(/\bat\s+(?:([A-Za-z&'.\-]+)\s+)?(\d{1,2})\s*$/); if(!m) return null; const yd=+m[2]; let x=null;
  if(yd===50) x=50; else if(m[1]){ const ab=m[1].toUpperCase(); if(g.abH&&ab===String(g.abH).toUpperCase()) x=100-yd; else if(g.abA&&ab===String(g.abA).toUpperCase()) x=yd; }
  if(x==null) return null; const dm=String(g.dd).match(/&\s*(\d{1,2})\b/); const dist=dm?+dm[1]:null;
  const off=g.pos==='home'?'h':(g.pos==='away'?'a':null); let gain=null; if(off&&dist!=null){ gain=off==='a'?x+dist:x-dist; if(gain<=0||gain>=100) gain=null; }
  return {x, off, gain}; }
function ballWhere(g){ const t=g.pos?team(g.pos==='home'?g.home:g.away):null; return (t?tshort(t.name)+' ball':'Ball')+(g.dd?', '+g.dd:''); }
function ballLineHTML(g){ if(!g.live) return ''; const t=g.pos?team(g.pos==='home'?g.home:g.away):null; if(!t&&!g.dd) return '';
  return '<span class="ballline">'+(t?tlogo(t,'bl-lg')+'<b>'+esc(tshort(t.name))+' ball</b>':'')+(g.dd?'<span>'+esc(g.dd)+'</span>':'')+(g.rz?'<span class="pill loss">red zone</span>':'')+'</span>'; }
function ballBarHTML(g, big){ const s=ballSpot(g); if(!s) return ''; const a=team(g.away), h=team(g.home); const [ca,ch]=pairColors(a,h); const oc=s.off==='a'?ca:(s.off==='h'?ch:'#ffc53d');
  const ez=(c, ab, side)=>'<i class="fb-ez '+side+'" style="background:'+c+';color:'+tvInk(c)+'">'+(big&&ab?esc(String(ab).slice(0,5)):'')+'</i>';
  return '<span class="fbar'+(big?' big':'')+(g.rz?' rz':'')+'" role="img" aria-label="'+esc(ballWhere(g))+'" style="--fo:'+oc+'">'+ez(ca, g.abA, 'a')+'<span class="fb-f">'+(s.gain!=null?'<i class="fb-gain" style="left:'+s.gain+'%"></i>':'')+'<i class="fb-ball'+(s.off?' '+s.off:'')+'" style="left:'+s.x+'%"></i></span>'+ez(ch, g.abH, 'h')+'</span>'; }
/* scoreboard row: who has it and where, the last play, and a straight line to the play-by-play */
function gmLiveHTML(g){ if(!g.live) return ''; const line=ballLineHTML(g), bar=ballBarHTML(g);
  return '<div class="gmlive">'+((line||bar)?'<div class="gml-top">'+line+bar+'</div>':'')+'<div class="gml-bot">'+(g.last?'<div class="gml-last"><b>Last play</b>'+esc(pbpClean(g.last))+'</div>':'<div class="gml-last"></div>')+(window.JSHOdds&&JSHOdds.spark?JSHOdds.spark(g.id):'')+'<a class="gml-pbp" href="#/game/'+g.id+'" data-pbp="'+g.id+'">Play-by-play &rsaquo;</a></div></div>'; }
/* game page, top of the live card */
function pbpNowHTML(g){ if(!g.live) return ''; const line=ballLineHTML(g), bar=ballBarHTML(g, true); if(!line&&!bar&&!g.last) return '';
  return '<div class="pbp-now">'+line+bar+(g.last?'<div class="pbp-last"><b>Last play</b>'+esc(pbpClean(g.last))+'</div>':'')+'</div>'; }
function pbpCardHTML(g){ if(!g.live) return ''; const j=LIVE.sum[g.id];
  return '<div class="card pv live pbpcard" style="margin-top:14px"><div class="hd"><h3><span class="livedot"></span>Live</h3><span class="mini">'+esc(g.clk||(j&&j.det)||'In progress')+'</span></div><div class="bd">'+pbpNowHTML(g)+(j?pbpHTML(g, j):'<div class="mini">Loading the plays…</div>')+'</div></div>'; }
function pbpClean(s){ return String(s||'').replace(/^\s*\(\d{1,2}:\d{2}\)\s*/,''); }
const PBP_ALL={};   // game id -> the full list is open
let PBP_JUMP=null;  // game id whose play-by-play the page should scroll to once it is drawn
function pbpHTML(g, j){ const ps=(j&&j.plays)||[]; if(!ps.length) return '<div class="pbp" id="pbp"></div>'; const hid=LIVE.sumTeam(g,'home'), aid=LIVE.sumTeam(g,'away'); const a=team(g.away), h=team(g.home);
  const all=!!PBP_ALL[g.id]; const list=ps.slice().reverse(); const show=all?list:list.slice(0,6);
  const row=p=>{ const t=p.tm&&p.tm===hid?h:(p.tm&&p.tm===aid?a:null); const plain=/rush|pass|sack|scramble|reception|incompletion|run/i.test(p.ty||'');
    const yd=(plain&&p.yd!=null&&p.yd!==0)?((p.yd>0?'+':'')+p.yd+' yd'):'';
    const flag=p.sc?'<span class="pill gold">Score</span>':(p.to?'<span class="pill loss">Turnover</span>':(p.pen?'<span class="pill line">Penalty</span>':''));
    return '<li class="pbp-p'+(p.sc?' sc':'')+(p.to?' to':'')+'">'+(t?tlogo(t,'pbp-lg'):'<span class="pbp-lg none"></span>')+'<div class="pbp-b"><div class="pbp-k"><b>'+(p.per?(p.per>4?'OT ':'Q'+p.per+' '):'')+esc(p.clk||'')+'</b>'+(p.dd?'<span>'+esc(p.dd)+'</span>':'')+(yd?'<span class="pbp-yd'+(p.yd<0?' neg':'')+'">'+yd+'</span>':'')+flag+'</div><div class="pbp-t">'+esc(pbpClean(p.tx))+'</div></div></li>'; };
  return '<div class="pbp" id="pbp"><div class="pbp-h"><div class="eyebrow">Play-by-play</div><span class="mini">newest first'+(j.drive&&g.live&&j.drive.desc?' · this drive: '+esc(j.drive.desc):'')+'</span></div><ol class="pbp-l">'+show.map(row).join('')+'</ol>'
    +(list.length>6?'<button class="btn sm pbp-more" type="button" data-pbpall="'+g.id+'">'+(all?'Show fewer plays':'Show the last '+list.length+' plays')+'</button>':'')+'</div>'; }
function pbpJump(){ let n=0; const tick=()=>{ if(!PBP_JUMP) return; if((location.hash||'').indexOf('#/game/'+PBP_JUMP)!==0){ if(++n>8) PBP_JUMP=null; else setTimeout(tick,150); return; }
    const el=document.querySelector('#pbp .pbp-l')||(n>20?document.querySelector('.card.pv.live'):null); if(el){ PBP_JUMP=null; const box=el.closest('.pbp')||el; try{ box.scrollIntoView({block:'start', behavior:'auto'}); }catch(e){} return; }
    if(++n>32){ PBP_JUMP=null; return; } setTimeout(tick,250); }; setTimeout(tick,60); }
document.addEventListener('click', e=>{ const t=e.target.closest&&e.target.closest('[data-pbp],[data-pbpall]'); if(!t) return;
  if(t.dataset.pbpall){ PBP_ALL[t.dataset.pbpall]=!PBP_ALL[t.dataset.pbpall]; rerenderQuiet(); return; }
  e.stopPropagation(); PBP_JUMP=t.dataset.pbp; pbpJump(); }, true);
/* TV grid: a block that runs off either side of the screen keeps its team names inside the part you can see */
let TV_NAMES_RAF=0;
function tvNames(){ TV_NAMES_RAF=0; const wrap=document.getElementById('tvwrap'); if(!wrap) return; const net=wrap.querySelector('.tvnet'); const wr=wrap.getBoundingClientRect(); const L=wr.left+(net?net.offsetWidth:0), R=wr.right;
  const bs=Array.from(wrap.querySelectorAll('.tvg')); const rs=bs.map(b=>b.getBoundingClientRect()); const lws=bs.map(b=>{ const lg=b.querySelector('.tvg-lg'); return lg?lg.offsetWidth:0; });
  bs.forEach((b,i)=>{ const r=rs[i]; let pl=Math.max(0, L-r.left-lws[i]), pr=Math.max(0, r.right-R-lws[i]); const vis=Math.min(r.right,R)-Math.max(r.left,L); if(vis<84||r.width-pl-pr-2*lws[i]<64){ pl=0; pr=0; }
    pl=Math.round(pl); pr=Math.round(pr); if(b._pl!==pl){ b.style.setProperty('--pl', pl+'px'); b._pl=pl; } if(b._pr!==pr){ b.style.setProperty('--pr', pr+'px'); b._pr=pr; } }); }
function tvNamesSoon(){ if(!TV_NAMES_RAF) TV_NAMES_RAF=requestAnimationFrame(tvNames); }

/* ---------- TV guide 2 (2026-11-21, Jamo: "Improve the TV guide and enhance that as well") ----------
   - What's on: a list by state (on now, coming up by kickoff, finished), the default on phones; the grid stays one tap away.
   - Flip to: the three live games most worth switching to, each with its channel and the reason.
   - Quick filters: all, my teams, top 25, free TV (the over-the-air networks). */
let TV_MODE=null;        // 'list' | 'grid'; phones start on the list, bigger screens on the grid, the choice is remembered
let TV_FILT='all';
let TV_DONE_OPEN=false;  // the Finished fold, kept open across live refreshes once opened
const TV_FREE={ABC:1,CBS:1,FOX:1,NBC:1,CW:1};
const TV_FILTS=[['all','All','Every game on this day'],['mine','My teams','Your favorite team and the featured teams'],['top','Top 25','Games with a ranked team'],['free','Free TV','ABC, CBS, FOX, NBC and The CW: free with an antenna']];
function tvModeGet(){ if(TV_MODE) return TV_MODE; let m=null; try{ m=localStorage.getItem('cfb-tvmode'); }catch(e){} TV_MODE=(m==='list'||m==='grid') ? m : (window.innerWidth<760?'list':'grid'); return TV_MODE; }
const TV_MINE=new Set(Object.values(FEATURED).map(f=>norm(f.name)));
function tvMine(g){ return isFav(g)||TV_MINE.has(g.away)||TV_MINE.has(g.home); }
function tvPass(x, f){ if(f==='all') return true; if(f==='free') return !!(x.net&&TV_FREE[x.net.key]); if(!x.g) return false; const a=team(x.g.away), h=team(x.g.home); if(f==='mine') return tvMine(x.g); if(f==='top') return !!(a.ap||h.ap); return true; }
function tvLead(g){ return g.as>g.hs?'a':(g.hs>g.as?'h':null); }
/* the leader was a 7-point underdog on the line, or (no line) is unranked against a ranked team */
function tvUpset(g){ const L=tvLead(g); if(!L) return null; const lt=team(L==='a'?g.away:g.home), tt=team(L==='a'?g.home:g.away); const has=g.spread!=null&&!isNaN(g.spread); const dog=has ? (L==='a' ? g.spread<=-7 : g.spread>=7) : (!!tt.ap&&!lt.ap); return dog ? {lt, tt} : null; }
/* how much a live game is worth flipping to: close and late first, then ranked teams and upsets; your team always leads */
function tvHeat(g){ const a=team(g.away), h=team(g.home); const d=Math.abs((+g.as||0)-(+g.hs||0)), per=+g.per||0; const late=per>=5?2.4:per===4?2:per===3?1.3:per===2?0.8:0.5;
  let s=(d<=3?40:d<=8?28:d<=14?12:d<=21?3:0)*late; if(a.ap&&h.ap) s+=22; else if(a.ap||h.ap) s+=8; if(per>=2&&tvUpset(g)) s+=18*late; if(!g.fbs) s-=10; if(tvMine(g)) s+=1000; return s; }
function tvWhy(g, short){ const a=team(g.away), h=team(g.home); const d=Math.abs((+g.as||0)-(+g.hs||0)), per=+g.per||0; const up=tvUpset(g);
  if(per>=5) return 'Overtime';
  if(d===0&&per>=2) return 'Tied';
  if(up&&per>=2) return short ? 'Upset watch' : 'Upset watch: '+tshort(up.lt.name)+' leads'+(up.tt.ap?' #'+up.tt.ap+' '+tshort(up.tt.name):'');
  if(d<=8&&per>=3) return 'One-score game';
  if(short) return '';
  if(tvMine(g)) return 'Your team';
  if(a.ap&&h.ap) return 'Top-25 matchup';
  if(d===0) return 'Tied';
  if(d<=8) return /half/i.test(g.clk||'') ? 'One-score game at the half' : 'Close early';
  if(a.ap||h.ap){ const r=a.ap?a:h; return '#'+r.ap+' '+tshort(r.name); }
  return ''; }
function tvqNet(net){ if(!net) return '<span class="tvp none">TV TBA</span>'; if(net.grid){ const n=TV_NETS.find(z=>z[0]===net.key); if(n) return '<span class="nwt" title="'+esc(n[1])+'">'+n[2]+'</span>'; } return '<span class="tvp '+(TV_PILL[net.key]||'')+'">'+esc(net.key)+'</span>'; }
function tvFlipHTML(live){ const top=live.slice().sort((p,q)=>tvHeat(q)-tvHeat(p)).slice(0,3); const nm=t=>(t.ap?'<i>#'+t.ap+'</i>':'')+esc(tshort(t.name));
  return '<div class="tvx-next live tvflip"><div class="tvx-lbl"><span class="livedot"></span>Flip to<span class="tvflip-n">'+live.length+' game'+(live.length===1?'':'s')+' on now</span></div>'
    +top.map(g=>{ const why=tvWhy(g); return '<a class="tvflip-g'+(isFav(g)?' fav':'')+'" href="#/game/'+g.id+'"><span class="tvq-n">'+tvqNet(tvNet(g.tv))+'</span><span class="tvflip-m"><span class="tvflip-t">'+nm(team(g.away))+' <b>'+g.as+'</b><u>-</u><b>'+g.hs+'</b> '+nm(team(g.home))+'</span><span class="tvflip-w">'+(why?'<em>'+esc(why)+'</em> · ':'')+'<span class="nw">'+esc(g.clk||'In progress')+'</span></span></span></a>'; }).join('')+'</div>'; }
function tvqTeam(g, s){ const t=team(s==='a'?g.away:g.home); const done=(g.played||g.live)&&g.as!=null&&g.hs!=null; const L=done?tvLead(g):null;
  return '<span class="tvq-tm'+(g.played&&L&&L!==s?' lose':'')+'">'+tlogo(t,'tvq-lg')+'<span class="tvq-nm">'+(t.ap?'<i>#'+t.ap+'</i>':'')+esc(tshort(t.name))+(g.live&&g.pos===(s==='a'?'away':'home')?'<span class="tvq-ball" title="has the ball"></span>':'')+'</span>'+(done?'<b class="tvq-sc">'+scoreSpan(g, s, s==='a'?g.as:g.hs)+'</b>':'')+'</span>'; }
function tvqRow(x){
  if(x.champ) return '<a class="tvq" href="'+(x.champ.href||'#/week/'+x.champ.week)+'"><span class="tvq-n">'+tvqNet(x.net)+'</span><span class="tvq-m"><span class="tvq-tm"><span class="tvq-nm">'+esc(x.champ.label)+'</span></span><span class="tvq-sub">'+esc(x.champ.venue?x.champ.venue.split(',')[0]:(x.champ.sub||'Matchup to be announced'))+'</span></span></a>';
  const g=x.g; let sub='';
  if(tvOff(x)) sub='<span class="off">'+(g.status==='POSTPONED'?'Postponed':'Canceled')+'</span>';
  else if(g.live){ const why=tvWhy(g, true); sub='<b><span class="livedot"></span>'+esc(g.clk||'In progress')+'</b>'+(why?'<span class="why">'+esc(why)+'</span>':''); }
  else if(g.played) sub='<span>Final</span>';
  else if(g.time==='Delayed'||g.status==='DELAYED') sub='<span class="off">Delayed</span>';
  if(g.post) sub='<span class="tvq-bowl">'+esc(bowlShort(g.postName))+'</span>'+sub;
  return '<a class="tvq'+(g.live?' live':'')+(g.played?' done':'')+(isFav(g)?' fav':'')+'" href="#/game/'+g.id+'"><span class="tvq-n">'+tvqNet(x.net)+'</span><span class="tvq-m">'+tvqTeam(g,'a')+tvqTeam(g,'h')+(sub?'<span class="tvq-sub">'+sub+'</span>':'')+'</span></a>'; }
function tvListHTML(items, day){
  const off=items.filter(tvOff), ok=items.filter(x=>!tvOff(x));
  const now=ok.filter(x=>x.g&&x.g.live).sort((p,q)=>tvHeat(q.g)-tvHeat(p.g));
  const done=ok.filter(x=>x.g&&x.g.played&&!x.g.live);
  const up=ok.filter(x=>!(x.g&&(x.g.live||x.g.played)));
  const timed=up.filter(x=>x.m!=null), tba=up.filter(x=>x.m==null).concat(off);
  const order=k=>{ const i=TV_NETS.findIndex(n=>n[0]===k); return i<0?99:i; };
  const byPri=(p,q)=>tvPri(q)-tvPri(p) || order(p.net&&p.net.key)-order(q.net&&q.net.key);
  const sec=(cls, title, note)=>'<div class="tvq-sec '+cls+'"><h3>'+title+'</h3><span>'+note+'</span></div>';
  const rows=arr=>'<div class="tvq-rows">'+arr.map(tvqRow).join('')+'</div>';
  if(!items.length) return '<div class="note">No games match on this day. Pick another day, week or filter above.</div>';
  let html='<div class="tvq-list">';
  if(now.length) html+=sec('live','<span class="livedot"></span>On now', plur(now.length,'game')+' · the best to watch first')+rows(now);
  if(timed.length){ const nowM=tvNowMins(day); const groups=[]; timed.slice().sort((p,q)=>p.m-q.m||byPri(p,q)).forEach(x=>{ const gp=groups[groups.length-1]; if(gp&&gp.m===x.m) gp.a.push(x); else groups.push({m:x.m, a:[x]}); });
    html+=sec('up','Coming up', plur(timed.length,'game'));
    groups.forEach(gp=>{ const left=nowM==null?null:Math.round(gp.m-nowM); const rel=(left!=null&&left>0&&left<720) ? (left<60 ? 'in '+left+' min' : 'in '+Math.floor(left/60)+' hr'+(left%60?' '+(left%60)+' min':'')) : (left!=null&&left<=0&&left>-240 ? 'kicking off' : '');
      html+='<div class="tvq-h"><b>'+esc(tvClock(gp.m))+'</b>'+(rel?'<span>'+rel+'</span>':'')+'<i>'+plur(gp.a.length,'game')+'</i></div>'+rows(gp.a); }); }
  if(tba.length) html+=sec('tba','Not set yet', 'kickoff time to be announced'+(off.length?' · '+off.length+' postponed or canceled':''))+rows(tba.slice().sort(byPri));
  if(done.length){ const open=TV_DONE_OPEN||(!now.length&&!timed.length); html+='<details class="tvq-done" id="tvq-done"'+(open?' open':'')+'><summary><h3>Finished</h3><span>'+plur(done.length,'game')+' · tap to '+(open?'hide':'show')+' the scores</span></summary>'+rows(done.slice().sort((p,q)=>(p.m==null?1e9:p.m)-(q.m==null?1e9:q.m)||byPri(p,q)))+'</details>'; }
  return html+'</div>'; }
function tvWire(){ view.querySelectorAll('[data-tvmode]').forEach(b=>{ b.onclick=()=>{ TV_MODE=b.dataset.tvmode; try{ localStorage.setItem('cfb-tvmode', TV_MODE); }catch(e){} rerenderQuiet(); }; });
  view.querySelectorAll('[data-tvf]').forEach(b=>{ b.onclick=()=>{ TV_FILT=b.dataset.tvf; rerenderQuiet(); }; });
  const dn=document.getElementById('tvq-done'); if(dn) dn.addEventListener('toggle', ()=>{ TV_DONE_OPEN=dn.open; const s=dn.querySelector('summary span'); if(s) s.textContent=s.textContent.replace(/tap to (show|hide)/, 'tap to '+(dn.open?'hide':'show')); }); }

/* the scoreboard's Live now band shows the best six until asked for the rest (2026-11-21) */
let LIVE_ALL=false;
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('.livemore'); if(!b) return; LIVE_ALL=!LIVE_ALL; rerenderQuiet(); });

function renderTV(key, scope){ setNav('tv'); document.body.classList.add('tvmode');
  scope = (scope==='all'||scope==='fbs') ? scope : TV_SCOPE; TV_SCOPE=scope;
  const items=tvGames(scope); let day=null, w=null;
  if(/^\d{4}-\d{2}-\d{2}$/.test(key||'')) day=key;
  else if(/^\d+$/.test(key||'') && WEEKS.includes(+key)) w=+key;
  else if(key==='bowls'&&BOWLS.length) w=TV_POST_W;
  if(!day && QUIET && TV_LAST.hash===location.hash && TV_LAST.day) day=TV_LAST.day;
  if(!day && w!=null) day=tvDefaultDay(items, w);
  if(!day) day=tvDefaultDay(items, null) || todayStr;
  const dayAll=items.filter(x=>x.day===day); const fcount={}; TV_FILTS.forEach(f=>{ fcount[f[0]]=dayAll.filter(x=>tvPass(x,f[0])).length; }); if(!fcount[TV_FILT]) TV_FILT='all'; const onDay=dayAll.filter(x=>tvPass(x,TV_FILT)); const mode=tvModeGet();
  if(w==null){ const cnt={}; onDay.forEach(x=>cnt[x.week]=(cnt[x.week]||0)+1); const best=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0]; w = best!=null ? +best : CUR_WEEK; }
  const grid=onDay.filter(tvOnGrid);
  const stream=onDay.filter(x=>x.net&&!x.net.grid&&!tvOff(x));
  const rest=onDay.filter(x=>!grid.includes(x)&&!stream.includes(x));
  const byTime=(p,q)=>(p.m==null?1e9:p.m)-(q.m==null?1e9:q.m) || tvPri(q)-tvPri(p);
  /* lanes: a network gets a second row only when two of its games actually overlap */
  const byNet={}; grid.slice().sort(byTime).forEach(x=>(byNet[x.net.key]=byNet[x.net.key]||[]).push(x));
  const rows=TV_NETS.filter(n=>byNet[n[0]]).map(n=>{ const lanes=[]; byNet[n[0]].forEach(x=>{ x.end=x.m+TV_SLOT; const lane=lanes.find(L=>L[L.length-1].end-TV_TRIM<=x.m); if(lane){ const prev=lane[lane.length-1]; if(prev.end>x.m) prev.end=x.m; lane.push(x); } else lanes.push([x]); }); return {n, lanes}; });
  /* whole hours either side of the day's games, never narrower than eight */
  let start=0, span=0;
  if(grid.length){ let lo=Math.floor(Math.min(...grid.map(x=>x.m))/60)*60, hi=Math.ceil(Math.max(...grid.map(x=>x.end))/60)*60; if(hi-lo<480){ lo=Math.max(0, lo-Math.floor((480-(hi-lo))/120)*60); hi=lo+480; } start=lo; span=hi-lo; }
  const hours=span/60, tz=tzInfo();
  const nowM=tvNowMins(day); const nowIn=!!span && nowM!=null && nowM>=start && nowM<=start+span; const nowPc=nowIn ? ((nowM-start)/span*100).toFixed(3) : '0';
  const tally=[grid.length?grid.length+' on TV':'', stream.length?stream.length+' streaming':'', rest.length?rest.length+' not set yet':''].filter(Boolean);

  let html='<div class="tvhero">'+(FRANK?'<div class="tvset"><img src="'+FRANK+'" alt="Frank Costanza pointing at the camera" width="360" height="271"></div>':'')
    +'<div class="tvhero-txt"><div class="eyebrow">CFB on TV</div><h1 class="tvlogo"><span>TV</span><span>Guide</span></h1>'
    +'<div class="sub"><b>'+esc(fmtDateLong(day))+'</b> · '+(w===TV_POST_W?'Bowls and Playoff':'Week&nbsp;'+w)+'<br>'+(tally.length?tally.join(' · ')+' · ':'')+'times in '+esc(tz.name)+' <a href="#/settings">change</a></div></div>'
    +tvWeekPills(w)+'</div>'; html+=tvDeckHTML(grid, stream, rows);
  const days=tvDays(items, w);
  html+='<div class="toolbar tvbar">'+(days.length?'<div class="seg tvdays">'+days.map(d=>'<a href="#/tv/'+d.d+'" class="'+(d.d===day?'on':'')+'">'+esc(tvDayLabel(d.d))+'<span class="n">'+d.n+'</span></a>').join('')+'</div>':'')
    +'<div class="seg">'+[['fbs','FBS'],['all','FBS + FCS']].map(s=>'<a href="#/tv/'+day+'/'+s[0]+'" class="'+(scope===s[0]?'on':'')+'" title="'+(s[0]==='fbs'?'Games with an FBS team, plus featured FCS teams':'Every Division I game')+'">'+s[1]+'</a>').join('')+'</div>'
    +'<div class="seg tvmodeseg">'+[['list','List'],['grid','Grid']].map(s=>'<button type="button" data-tvmode="'+s[0]+'" class="'+(mode===s[0]?'on':'')+'" aria-pressed="'+(mode===s[0])+'">'+s[1]+'</button>').join('')+'</div>'
    +((nowIn&&mode==='grid')?'<button class="btn sm" id="tv-now" type="button"><span class="livedot"></span>Jump to now</button>':'')+'</div>';
  html+='<div class="tvfilt" role="group" aria-label="Show">'+TV_FILTS.filter(f=>f[0]==='all'||fcount[f[0]]).map(f=>'<button type="button" data-tvf="'+f[0]+'" class="'+(TV_FILT===f[0]?'on':'')+'" aria-pressed="'+(TV_FILT===f[0])+'" title="'+esc(f[2])+'">'+f[1]+'<span class="n">'+fcount[f[0]]+'</span></button>').join('')+'</div>';

  if(mode==='list') html+=tvListHTML(onDay, day); else {
  if(grid.length){
    let axis='', lines='';
    for(let i=0;i<hours;i++){ const pc=(i/hours*100).toFixed(3); axis+='<span class="tvax" style="left:'+pc+'%">'+esc(tvClock(start+i*60).replace(':00 ',' '))+'</span>'; lines+=(i?'<i class="tvl" style="left:'+pc+'%"></i>':'')+'<i class="tvl half" style="left:'+((i+0.5)/hours*100).toFixed(3)+'%"></i>'; }
    html+='<div class="tvframe" id="tvframe" style="--hours:'+hours+'" data-day="'+day+'" data-start="'+start+'" data-span="'+span+'">';
    html+='<div class="tvhead" id="tvhead" aria-hidden="true"><div class="tvhead-in"><div class="tvcorner"><span>'+esc(tvDayLabel(day).split(' ')[0])+'</span><span class="dim">'+esc(tz.lbl)+'</span></div><div class="tvaxis">'+axis+'<span class="tvnowlab" id="tvnowlab" style="left:'+nowPc+'%"'+(nowIn?'':' hidden')+'>Now</span></div></div></div>';
    html+='<div class="tvwrap" id="tvwrap" tabindex="0" role="region" aria-label="TV grid for '+esc(fmtDateLong(day))+', networks down the side and kickoff times across"><div class="tvgrid">';
    html+='<div class="tvlines" aria-hidden="true">'+lines+'</div><div class="tvnowl" aria-hidden="true"><i id="tvnow" style="left:'+nowPc+'%"'+(nowIn?'':' hidden')+'></i></div>';
    rows.forEach((r,i)=>{ html+='<div class="tvrow'+(i%2?' alt':'')+'"><div class="tvnet" title="'+esc(r.n[1])+'"><span class="nwt">'+r.n[2]+'</span></div><div class="tvlanes">'+r.lanes.map(L=>'<div class="tvlane">'+L.map(x=>tvBlock(x, start, span)).join('')+'</div>').join('')+'</div></div>'; });
    html+='</div></div></div>';
    html+='<div class="mini tvfoot">Each block covers the usual 3&frac12;-hour broadcast window and is cut short when that network\'s next game kicks off. The rank before a name is the CFP committee\'s once it ranks teams, the AP poll before that. Tap a game for the preview, the line and live scores.</div>';
  } else html+='<div class="note">'+(onDay.length?'No game on this day has both a TV network and a kickoff time yet. What is known is listed below.':'No games on this day. Pick another day or week above.')+'</div>';

  const list=(title, sub, arr)=>'<div class="card tvcard"><div class="hd"><h3>'+title+'</h3><span class="mini">'+sub+'</span></div><div class="bd"><div class="tvsl">'+arr.slice().sort(byTime).map(tvRow).join('')+'</div></div></div>';
  if(stream.length){ const nets=[...new Set(stream.map(x=>x.net.key))].sort((a,b)=>(TV_PILL[a]?0:1)-(TV_PILL[b]?0:1)||a.localeCompare(b)); html+=list(nets.every(k=>TV_PILL[k])?'Streaming':'Streaming &amp; regional TV', nets.map(esc).join(' · '), stream); }
  if(rest.length){ const offN=rest.filter(tvOff).length; html+=list('Not on the grid yet', 'network or kickoff time still to be announced'+(offN?' · '+offN+' postponed or canceled':''), rest); } }

  const vkey=day+'|'+scope; const prev=document.getElementById('tvwrap');
  if(prev&&TV_VIEW.key===vkey) TV_VIEW.left=prev.scrollLeft;
  view.innerHTML=html; TV_LAST={hash:location.hash, day}; tvWire(); if(!TVX_TIMER) TVX_TIMER=setInterval(tvxTick,1000);
  tvCenter('.tvdays .on'); tvCenter('.tvhero .wk .on');
  const wrap=document.getElementById('tvwrap'), head=document.getElementById('tvhead');
  if(wrap&&head){
    tvStick();
    wrap.addEventListener('scroll', ()=>{ head.scrollLeft=wrap.scrollLeft; TV_VIEW.left=wrap.scrollLeft; tvNamesSoon(); }, {passive:true});
    /* a mouse wheel over the time bar pans the grid until it hits either end, then lets the page scroll */
    head.addEventListener('wheel', e=>{ const max=wrap.scrollWidth-wrap.clientWidth; if(max<=0||Math.abs(e.deltaX)>Math.abs(e.deltaY)) return; if((e.deltaY>0&&wrap.scrollLeft>=max-1)||(e.deltaY<0&&wrap.scrollLeft<=0)) return; e.preventDefault(); wrap.scrollLeft+=e.deltaY; }, {passive:false});
    /* a block that takes keyboard focus behind the sticky network column is scrolled clear of it */
    wrap.addEventListener('focusin', e=>{ const b=e.target.closest&&e.target.closest('.tvg'); if(!b) return; const net=b.closest('.tvrow').querySelector('.tvnet'); const nr=net.getBoundingClientRect().right, br=b.getBoundingClientRect(), wr=wrap.getBoundingClientRect(); if(br.left<nr+4) wrap.scrollLeft-=nr+4-br.left; else if(br.right>wr.right-4) wrap.scrollLeft+=Math.min(br.right-wr.right+4, br.left-nr-4); });
    if(TV_VIEW.key===vkey) wrap.scrollLeft=TV_VIEW.left;
    else { TV_VIEW={key:vkey, left:0}; tvScrollTo(nowIn ? nowM-40 : null); }
    head.scrollLeft=wrap.scrollLeft;
    tvAxisClear(); tvNames();
  }
  const jb=document.getElementById('tv-now'); if(jb) jb.onclick=()=>{ const m=tvNowMins(day); if(m!=null) tvScrollTo(m-40, true); }; }
/* ---------- routing ---------- */
function route(){ view.classList.remove('in'); void view.offsetWidth; try{ routeInner(); }catch(err){ console.error(err); view.innerHTML='<div class="note">Part of this page failed to load ('+esc(err&&err.message||String(err))+'). <a href="#/">Back to Gameday</a></div>'; } applyPageTheme(); renderTicker(); animateScores(view); initSubnav(); if(LIVE.on&&!LIVE.busy&&liveGameId()) liveGameRefresh(); setTimeout(()=>view.classList.add('in'),0); }
function routeInner(){ const h=location.hash||'#/'; const parts=h.replace(/^#\/?/,'').split('#')[0].split('/').map(dec); const r=parts[0]||''; if(!QUIET) window.scrollTo(0,0); if(r===''||r==='week'){ if(parts[1]==='bowls'||(!parts[1]&&BOWLS.length&&schedPostOn())) renderBowlBoard(parts[1]==='bowls'?parts[2]:undefined); else renderWeek(+parts[1]||CUR_WEEK, parts[2]); } else if(r==='schedule'){ renderSchedule(parts[1], parts[2]); } else if(r==='tv'){ renderTV(parts[1], parts[2]); } else if(r==='lines'){ renderLines(+parts[1]||CUR_WEEK, parts[2]); } else if(r==='rankings'){ renderRankings(parts[1], parts[2]); } else if(r==='standings'){ renderStandings(parts[1]); } else if(r==='teams'){ renderTeams(parts[1]); } else if(r==='team'){ renderTeam(parts[1]||''); const anchor=h.split('#').slice(2)[0]; if(anchor&&!QUIET){ const el=document.getElementById(anchor); if(el) setTimeout(()=>{ gotoSection(el,true); initSubnav(); },0); } } else if(r==='game'){ renderGame(parts[1]); } else if(r==='recruiting'){ renderRecruiting(parts[1]); } else if(r==='column'){ renderColumn(parts[1]); } else if(r==='injuries'){ renderInjuries(parts[1]); } else if(r==='flags'){ renderFlags(); } else if(r==='field'){ renderField(); } else if(r==='transfers'){ renderTransfers(parts[1]); } else if(r==='previews'){ renderPreviews(+parts[1]||CUR_WEEK); } else if(r==='draft'){ renderDraft(parts[1], parts[2]); } else if(r==='settings'){ renderSettings(); } else if(r==='playoff'){ renderPlayoff(parts[1]); } else if(r==='bowls'){ renderBowls(); } else if(r==='scenarios'){ renderScenarios(parts[1]); } else if(r==='gameday'){ renderGameday(parts[1]); } else if(r==='board'){ renderBoard(); } else if(r==='player'){ renderPlayer(parts[1], parts[2]); } else if(r==='players'){ renderPlayers(parts[1], parts[2]); } else if(r==='compare'){ renderCompare(parts[1], parts[2]); } else if(r==='digest'){ renderDigest(parts[1]); } else if(r==='my'){ if(parts[1]==='bets') renderBets(); else renderMy(parts[1]); } else renderHome(); }
window.addEventListener('hashchange', route);
document.addEventListener('click', e=>{ const tr=e.target.closest('tr.click, .gm.click, .dgr.click'); if(tr && !e.target.closest('a') && !e.target.closest('button')){ location.hash=tr.dataset.href; } });
document.addEventListener('keydown', e=>{ if(e.key!=='Enter') return; const el=e.target.closest && e.target.closest('.gm.click'); if(el){ location.hash=el.dataset.href; } });
/* Back control: steps back through the app's own history, else to the parent view */
/* 2026-11-06: putting you back where you were on Back moved to the shared top bar (sports-hub/hubbar.html), which covers
   all four sections; this only counts the app's own history for the Back button */
let NAV_SEQ=1;
try{ if(history.state&&history.state.kr) NAV_SEQ=history.state.kr; else history.replaceState(Object.assign({},history.state||{},{kr:1}),''); }catch(e){}
window.addEventListener('hashchange', ()=>{ try{ if(history.state&&history.state.kr){ NAV_SEQ=history.state.kr; } else { NAV_SEQ=NAV_SEQ+1; history.replaceState(Object.assign({},history.state||{},{kr:NAV_SEQ}),''); } }catch(e){} });
/* 11-29: the trail sits beside the Back button in its own column, so a long one wraps under itself (on a phone its last word used to drop to a line of its own under the button) */
function backBar(fallback, crumbs){ return '<div class="crumb bb"><a href="#/" class="backbtn" data-fallback="'+esc(fallback)+'">&lsaquo; Back</a>'+(crumbs?'<span class="bb-t">'+crumbs+'</span>':'')+'</div>'; }
document.addEventListener('click', e=>{ const b=e.target.closest('a.backbtn'); if(!b) return; e.preventDefault(); const k=(history.state&&history.state.kr)||1; if(k>1) history.back(); else location.hash=b.dataset.fallback; });
document.addEventListener('click', e=>{ const j=e.target.closest('button.jump'); if(!j) return; const el=document.getElementById(j.dataset.target); if(el) el.scrollIntoView({block:'start'}); });
/* search */
{ const q=$('#q'), res=$('#qres'); let sel=0; const run=()=>{ const v=q.value.trim().toLowerCase(); if(!v){ res.hidden=true; return; } const hits=Object.values(T).filter(t=>t.disp.toLowerCase().includes(v)||t.name.toLowerCase().includes(v)||(t.mascot||'').toLowerCase().includes(v)||(t.conf||'').toLowerCase()===v).sort((a,b)=>(a.disp.toLowerCase().startsWith(v)?0:1)-(b.disp.toLowerCase().startsWith(v)?0:1)).slice(0,8); sel=0; res.innerHTML=hits.map((t,i)=>'<button data-n="'+esc(t.name)+'" class="'+(i===sel?'on':'')+'">'+chip(t.name,{nolink:true})+'<span class="mini">'+esc(t.conf)+' · '+recStr(t.name)+'</span></button>').join('')||'<div class="mini" style="padding:8px">No team matches.</div>'; res.hidden=false; res.querySelectorAll('button').forEach(b=>b.onclick=()=>{ location.hash='#/team/'+enc(b.dataset.n); res.hidden=true; q.value=''; }); }; q.addEventListener('input',run); q.addEventListener('focus',run); document.addEventListener('keydown',e=>{ if(e.key==='/'&&!/input|textarea|select/i.test((document.activeElement||{}).tagName||'')){ e.preventDefault(); q.focus(); q.select(); } }); q.addEventListener('keydown',e=>{ const bs=res.querySelectorAll('button'); if(e.key==='ArrowDown'){ sel=Math.min(bs.length-1,sel+1); e.preventDefault(); } else if(e.key==='ArrowUp'){ sel=Math.max(0,sel-1); e.preventDefault(); } else if(e.key==='Enter'){ if(bs[sel]) bs[sel].click(); return; } else if(e.key==='Escape'){ res.hidden=true; return; } else return; bs.forEach((b,i)=>b.classList.toggle('on',i===sel)); }); document.addEventListener('click',e=>{ if(!e.target.closest('.search')) res.hidden=true; }); }
/* patch127 (2026-11-06, Jamo picked 1, 2 and 3 of "Let's enhance the college football hub some more"):
   1. #/rooting[/<team>[/impact]] = Saturday rooting guide: every game of the current week that moves the favorite team's
      Playoff (and conference title game) odds by more than simulation noise, in kickoff order or biggest first, with time,
      TV and who to root for; the team's own game on top. Uses the same focus-team sim as #/scenarios (CFP_CACHE.focus).
      A small card on the scoreboard links to it (and shows the top three once the sim has run this visit - never runs it).
   2. Kickoff weather card on game pages (under the win-chance bar) and the game-day screen (under the rivalry card):
      d-wx = weather.json from fetch_weather.pl (National Weather Service hourly forecast at the home stadium's city).
   3. Common opponents card on game pages (before Projected starters): both teams' results this season against every
      team they have both played.
   These wrappers sit last in the script so they run after every older renderGame / renderGameday / renderWeek wrapper. */
const WX127=(()=>{ try{ const o=JSON.parse((document.getElementById('d-wx')||{}).textContent||'{}'); return (o&&o.games)||{}; }catch(e){ return {}; } })();
const DAY127=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], RG_SIMS127=12000;
function day127(d){ const [y,m,dd]=d.split('-').map(Number); return DAY127[new Date(y,m-1,dd).getDay()]; }
function kickMin127(g){ const m=String(g.time||'').match(/^(\d{1,2}):(\d{2}) (AM|PM)$/); return m?((+m[1])%12+(m[3]==='PM'?12:0))*60+(+m[2]):9999; }
function wxIcon127(s){ s=(s||'').toLowerCase(); return /thunder/.test(s)?'⛈️':/snow|flurr|sleet|wintry/.test(s)?'🌨️':/rain|shower|drizzle/.test(s)?'🌧️':/fog|haze|smoke/.test(s)?'🌫️':/clear/.test(s)?'🌙':/partly|mostly cloudy/.test(s)?'⛅':/cloudy|overcast/.test(s)?'☁️':'☀️'; }
function wxNote127(w){ const k=w.k, snow=/snow|flurr|sleet|wintry/i.test((w.h||[]).map(h=>h.s).join(' ')), wm=w.wmax||0, lo=w.lo!=null?w.lo:k.t, hi=w.hi!=null?w.hi:k.t, pm=w.pmax||0; const out=[];
  if(pm>=60) out.push(snow?'Snow likely during the game':'Rain likely: a wet ball for both teams'); else if(pm>=30) out.push((snow?'Some chance of snow':'Some chance of rain')+' ('+pm+'%)');
  if(wm>=20) out.push('Strong wind (up to '+wm+' mph): tough on kickers and deep passes'); else if(wm>=13) out.push('Breezy (up to '+wm+' mph): can push kicks around');
  if(lo<=32) out.push('Below freezing'); else if(lo<=40&&!out.length) out.push('A cold one'); if(hi>=90) out.push('Hot: watch for heavy rotation');
  if(!out.length) return {txt:'Good football weather: '+(hi>=80?'warm':lo<50?'cool':'mild')+', dry and '+(wm<=6?'calm':'light wind')+'.', warn:false};
  return {txt:out.join(' · ')+'.', warn:pm>=60||wm>=20||lo<=32||hi>=90}; }
function wxCardHTML127(g){ const w=g&&!g.played&&WX127[g.id]; if(!w) return '';
  const place=esc(w.v||'')+(w.c?' · '+esc(w.c):'');
  if(w.in) return '<section class="card wx127 wx-in"><div class="bd"><span class="wx-ic sm">🏟️</span><div><b>Indoors</b> <span class="muted">at '+place+'. Weather won’t be a factor.</span></div></div></section>';
  const k=w.k||{}, hrs=(w.h||[]).slice(0,4), lbl=['Kickoff','+1 hr','+2 hrs','+3 hrs'], n=wxNote127(w);
  let upd=''; const at=Date.parse(w.at||''); if(at){ const hh=Math.round((Date.now()-at)/3600000); upd=hh<=0?'updated within the hour':hh===1?'updated an hour ago':hh<48?'updated '+hh+' hours ago':''; }
  return '<section class="card wx127"><div class="hd"><h3>Kickoff weather</h3><span class="mini">'+place+'</span></div><div class="bd">'
    +'<div class="wx-main"><div class="wx-ic">'+wxIcon127(k.s)+'</div><div class="wx-t">'+Math.round(k.t)+'°<small>F</small></div><div class="wx-s">'+esc(k.s||'')+'<span class="muted"> at kickoff · '+esc(tzTime(g.time))+' '+tzInfo().lbl+'</span></div></div>'
    +'<div class="wx-stats"><div><b>'+(k.w!=null?(k.w<=2?'Calm':esc(k.wd||'')+' '+k.w+' mph'):'—')+'</b><span>Wind</span></div><div><b>'+(w.pmax!=null?w.pmax:k.p||0)+'%</b><span>'+(/snow|flurr|sleet/i.test(k.s||'')?'Snow':'Rain')+' chance</span></div><div><b>'+(w.lo!=null&&w.hi!=null&&w.lo!==w.hi?Math.round(w.lo)+'–'+Math.round(w.hi)+'°':Math.round(k.t)+'°')+'</b><span>Game temps</span></div></div>'
    +(hrs.length>1?'<div class="wx-hrs">'+hrs.map((h,i)=>'<div class="wx-hr"><div class="l">'+lbl[i]+'</div><div class="i">'+wxIcon127(h.s)+'</div><div class="v">'+Math.round(h.t)+'°</div><div class="l">'+(h.w!=null&&h.w>2?h.w+' mph':'calm')+(h.p>=20?' · '+h.p+'%':'')+'</div></div>').join('')+'</div>':'')
    +'<div class="wx-note'+(n.warn?' warn':'')+'">'+esc(n.txt)+'</div>'
    +'<div class="mini dim" style="margin-top:6px">National Weather Service hourly forecast for '+esc((w.c||'').split(',')[0])+(upd?', '+upd:'')+'. It firms up as kickoff gets closer.</div></div></section>'; }
function coHTML127(g){ if(!g||isTBD(g.away)||isTBD(g.home)) return ''; const A=team(g.away).name, B=team(g.home).name;
  const res=nm=>{ const m={}; G.forEach(x=>{ if(!x.played||x.id===g.id||x.as==null) return; const an=team(x.away).name, hn=team(x.home).name; let opp, us, them, site; if(an===nm){ opp=hn; us=x.as; them=x.hs; site=x.neutral?'n':'a'; } else if(hn===nm){ opp=an; us=x.hs; them=x.as; site=x.neutral?'n':'h'; } else return; if(opp===A||opp===B||isTBD(opp)) return; (m[opp]=m[opp]||[]).push({x,us,them,site}); }); return m; };
  const ra=res(A), rb=res(B); const common=Object.keys(ra).filter(o=>rb[o]); if(!common.length) return '';
  const first=o=>[...ra[o],...rb[o]].map(r=>r.x.date).sort()[0]; common.sort((p,q)=>first(p)<first(q)?-1:1);
  const sum=(m)=>{ let w=0,l=0,mg=0,n=0; common.forEach(o=>m[o].forEach(r=>{ if(r.us>r.them) w++; else if(r.us<r.them) l++; mg+=r.us-r.them; n++; })); return {w,l,avg:n?mg/n:0,n}; };
  const sa=sum(ra), sb=sum(rb); const sg=v=>(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(1);
  const cell=rs=>rs.map(r=>{ const wl=r.us>r.them?'W':r.us<r.them?'L':'T'; return '<div class="co-r '+(wl==='W'?'w':wl==='L'?'l':'')+'"><b>'+wl+' '+r.us+'–'+r.them+'</b><span>'+(r.site==='h'?'home':r.site==='a'?'away':'neutral')+' · '+esc(fmtDate(r.x.date,false))+'</span></div>'; }).join('');
  const diff=sa.avg-sb.avg, lead=Math.abs(diff)<0.5?'About even against them':(diff>0?esc(team(A).disp):esc(team(B).disp))+' by '+Math.abs(diff).toFixed(1)+' points a game';
  return '<section class="card co127"><div class="hd"><h3>Common opponents</h3><span class="mini">'+common.length+' this season</span></div><div class="bd">'
    +'<div class="co-sum">'+[[A,sa],[B,sb]].map(([nm,s])=>'<div>'+chip(nm,{short:true})+'<b>'+s.w+'-'+s.l+'</b><span>'+sg(s.avg)+' a game</span></div>').join('')+'</div>'
    +'<div class="co-lead">Edge: <b>'+lead+'</b></div>'
    +'<div class="tblwrap"><table class="tbl co-tbl"><thead><tr><th>Opponent</th><th>'+esc(tshort(A))+'</th><th>'+esc(tshort(B))+'</th></tr></thead><tbody>'
    +common.map(o=>'<tr><td>'+chip(o,{short:true})+'</td><td>'+cell(ra[o])+'</td><td>'+cell(rb[o])+'</td></tr>').join('')+'</tbody></table></div>'
    +'<div class="mini dim" style="margin-top:6px">Scores from both teams’ games this season. Margins don’t adjust for where or when the games were played, or who was hurt.</div></div></section>'; }
function rg127(R, t, wk0){ const x=R&&R.by[t.name], F=R&&R.focus; if(!x||!F||!F.games||!F.games.length) return null;   /* wk0 (11-28, the playoff watch): a named week instead of the earliest one with a game still open */
  const confd=t.conf!=='Ind'&&(CFP_P4.indexOf(t.conf)>=0||CFP_G6.indexOf(t.conf)>=0);
  const wk=wk0!=null?wk0:Math.min.apply(null,F.games.map(o=>o.g.week)), list=F.games.filter(o=>o.g.week===wk);
  const zsw=(o,k)=>{ const p=x[k==='mk'?'make':'tg']||0, nh=o.ph*R.sims, na=(1-o.ph)*R.sims; if(nh<1||na<1||o.h[k]==null||o.a[k]==null) return 0; const se=Math.sqrt(Math.max(p*(1-p),0.0025)*(1/nh+1/na)); return Math.abs(o.h[k]-o.a[k])/se; };
  const rows=list.filter(o=>!o.mine).map(o=>{ if(o.h.mk==null||o.a.mk==null) return null; const dt=confd&&o.h.tg!=null&&o.a.tg!=null; const d=(o.h.mk-o.a.mk)+(dt?0.5*(o.h.tg-o.a.tg):0), dk=Math.abs(o.h.mk-o.a.mk)+(dt?0.5*Math.abs(o.h.tg-o.a.tg):0);
    const z=Math.max(zsw(o,'mk'),dt?zsw(o,'tg'):0); return {o, home:d>=0, dk, big:z>=3&&dk>=0.01&&o.ph>=0.03&&o.ph<=0.97}; }).filter(Boolean);
  return {x, confd, wk, me:list.find(o=>o.mine), rows, big:rows.filter(r=>r.big), small:rows.filter(r=>!r.big)}; }
function rgRow127(r, I, max, compact){ const g=r.o.g, wn=r.home?g.home:g.away, ls=r.home?g.away:g.home, good=r.home?r.o.h:r.o.a, bad=r.home?r.o.a:r.o.h, pr=r.home?r.o.ph:1-r.o.ph;
  const pts=v=>{ const n=Math.round(v*1000)/10; return (n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(1); };
  const dmk=good.mk-bad.mk, dtg=I.confd&&good.tg!=null&&bad.tg!=null?good.tg-bad.tg:null; const useTg=dtg!=null&&Math.abs(dtg)>Math.abs(dmk)*1.5;
  const w=Math.max(6,Math.round(r.dk/max*100));
  return '<div class="rg-row"><a class="rg-when" href="#/game/'+g.id+'" title="Game page"><b>'+(g.time&&g.time!=='TBD'?esc(tzTime(g.time)):'TBD')+'</b><span>'+day127(g.date)+(g.tv?' · '+esc(g.tv):'')+'</span></a>'
    +'<div class="rg-who"><div class="rg-ch"><span class="rg-lbl">Root for</span>'+chip(wn,{short:true})+'<span class="dim">over</span>'+chip(ls,{short:true})+'</div>'
    +(compact?'':'<div class="mini">Playoff '+scnPct(good.mk)+' if it happens, '+scnPct(bad.mk)+' if not'+(dtg!=null&&Math.abs(dtg)>=0.01?' · title game '+scnPct(good.tg)+' vs '+scnPct(bad.tg):'')+' · '+Math.round(pr*100)+'% likely</div>')+'</div>'
    +'<div class="rg-imp"><span class="rg-bar"><i style="width:'+w+'%"></i></span><b>'+pts(useTg?dtg:dmk)+'</b><span>'+(useTg?'title game':'Playoff')+'</span></div></div>'; }
/* ---------- playoff watch on the scoreboard (2026-11-28, Jamo: "include games that affect BYU's playoff implication. Live and
   finished games") ----------
   The rooting guide (below) lists the coming week's games that move a team's Playoff chances, but a game drops out of it the
   moment it kicks off, because the simulation only plays games that are still open. This keeps the week's list through the
   day: pwCompute(w, name) plays the season out with week w (and anything after it) put back to "not played yet", and keeps, for
   each game that clears the same noise test as the guide, who the team needs and what its Playoff / title-game chances are
   either way. The scoreboard band (pwBandHTML) lays those against what has actually happened: still to come, in progress
   (going the right way or not), final (went the team's way or not).
   The sum is 12,000 seasons - seconds on a phone - so it is done at publish time for the default team (window.__jshPrecalc ->
   scripts/precalc.cjs -> <script id="d-pre-pw<week>">) and used when its key matches: the week, the team, and every result
   before that week. A phone with another favorite, or a key that does not match, gets a "Work it out" button instead of a
   freeze; its answer is kept (localStorage jsh-cfb-pw). Results inside the week never change the key, so scores arriving
   during the day only move rows between "to come", "live" and "final". */
function pwKey(w, name){ let k=7; G.forEach(g=>{ if(g.level==='FBS'&&g.week<w&&g.played) k=(Math.imul(k,31)+g.hs*131+g.as*17+g.week)>>>0; }); return 'v1|'+w+'|'+name+'|'+k; }
function pwCompute(w, name){ const t=T[name]; if(!t||t.level!=='FBS') return null;
  const keepF=CFP_FOCUS, keepC=CFP_CACHE, keepS=CFP_SIMS, undo=[]; let out=null;
  G.forEach(g=>{ if(g.week>=w&&(g.played||g.live)){ undo.push([g,g.played,g.live]); g.played=false; g.live=false; } });
  try{ CFP_FOCUS=name; CFP_SIMS=RG_SIMS127; CFP_CACHE=null; const R=cfpSim(), I=rg127(R,t,w);   /* week w by name: an older game still open (a postponement) must not hide it */
    if(I){ const r4=v=>v==null?null:Math.round(v*1e4)/1e4, two=o=>({mk:r4(o.mk), tg:r4(o.tg)});
      out={w, name, sims:R.sims, make:r4(I.x.make), tg:r4(I.x.tg), confd:!!I.confd,
        me:I.me?{id:I.me.g.id, ph:r4(I.me.ph), h:two(I.me.h), a:two(I.me.a)}:null,
        big:I.big.map(r=>({id:r.o.g.id, home:!!r.home, dk:r4(r.dk), ph:r4(r.o.ph), h:two(r.o.h), a:two(r.o.a)}))}; } }
  finally{ undo.forEach(u=>{ u[0].played=u[1]; u[0].live=u[2]; }); CFP_FOCUS=keepF; CFP_CACHE=keepC; CFP_SIMS=keepS; }
  return out; }
function pwGet(w, name){ const key=pwKey(w,name), M=pwGet.mem||(pwGet.mem={}); if(M[key]!==undefined) return M[key]; let s=null;
  try{ const el=document.getElementById('d-pre-pw'+w); if(el&&el.textContent){ const o=JSON.parse(el.textContent); if(o&&o.k===key) s=o.s; } }catch(e){}
  if(!s){ try{ const o=JSON.parse(localStorage.getItem('jsh-cfb-pw')||'{}'); if(o&&o[key]) s=o[key]; }catch(e){} }
  return M[key]=s; }
function pwKeep(w, name, s){ const key=pwKey(w,name); (pwGet.mem||(pwGet.mem={}))[key]=s; if(!s) return;
  try{ const o=JSON.parse(localStorage.getItem('jsh-cfb-pw')||'{}'), ks=Object.keys(o); while(ks.length>3) delete o[ks.shift()]; o[key]=s; localStorage.setItem('jsh-cfb-pw', JSON.stringify(o)); }catch(e){} }
function pwBandHTML(w){ try{ return pwBand(w); }catch(e){ return ''; } }   /* an extra: it must never take the scoreboard down with it */
function pwBand(w){ const nm=cfpFocus(), t=T[nm]; if(!t||t.level!=='FBS'||w<CUR_WEEK-1||w>14) return '';
  if(!G.some(g=>g.week===w&&g.level==='FBS'&&g.date<=CFP_SEL)) return '';
  const who=esc(t.disp), enc1=encodeURIComponent(t.name), sec=sub=>'<div class="sec pw-sec"><h2>'+who+' playoff watch</h2><span class="muted">'+sub+'</span></div>';
  const s=pwGet(w,nm); if(s&&s.none) return '';   /* worked out, and no game that week clearly moves the team's chances */
  if(!s) return sec('Week '+w)+'<div class="card pw-card"><div class="bd pw-ask"><span>Which of this week’s games move '+who+'’s Playoff chances, who to root for, and how they are going.</span><button class="btn sm" type="button" data-pwrun="'+w+'">Work it out</button></div></div>';
  const pts=v=>{ const n=Math.round(v*1000)/10; return (n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(1); };
  const nmS=x=>esc(tshort(x)), lg=x=>tlogo(team(x),'pw-lg');
  const tm=(x,bold,sc)=>'<span class="pw-t'+(bold?' b':'')+'">'+lg(x)+nmS(x)+(sc==null?'':' <span class="pw-sc">'+sc+'</span>')+'</span>';   /* a team - logo, name, score - is one piece that never breaks apart */
  const rows=[]; let good=0, bad=0, liveN=0, soon=0, wait=0;
  const add=(r, mine)=>{ const g=GI[r.id]; if(!g||g.week!==w) return; const want=r.home?g.home:g.away, other=r.home?g.away:g.home, G1=r.home?r.h:r.a, B1=r.home?r.a:r.h;
    if(G1.mk==null||B1.mk==null) return;
    const dmk=G1.mk-B1.mk, dtg=s.confd&&G1.tg!=null&&B1.tg!=null?G1.tg-B1.tg:null, useTg=!mine&&dtg!=null&&Math.abs(dtg)>Math.abs(dmk)*1.5, d=useTg?dtg:dmk, lab=useTg?'title game':'Playoff';
    const both='Playoff '+scnPct(G1.mk)+(mine?' with a win, ':' if '+nmS(want)+' '+(g.played?'won, ':'wins, '))+scnPct(B1.mk)+(mine?' with a loss':' if not')+(dtg!=null&&Math.abs(dtg)>=0.01?' · title game '+scnPct(G1.tg)+' or '+scnPct(B1.tg):'');
    const wPts=r.home?g.hs:g.as, oPts=r.home?g.as:g.hs; let cls, st, top, sub, imp, ord;
    if(g.played){ const won=wPts>oPts; if(!mine){ if(won) good++; else bad++; } cls=won?'good':'bad'; st='<span class="pw-mark" aria-hidden="true">'+(won?'✓':'✕')+'</span>'; ord=2;
      /* a finished game shows what it did: the team's chance with this result against where it stood coming into the week */
      const k=useTg?'tg':'mk', now=(won?G1:B1)[k], alt=(won?B1:G1)[k], base=useTg?s.tg:s.make, moved=base==null?(won?d:-d):now-base;
      top=tm(won?want:other,true)+'<span class="dim">beat</span>'+tm(won?other:want,false,Math.max(wPts,oPts)+'-'+Math.min(wPts,oPts));
      sub=(mine?(won?'With the win: ':'After the loss: '):(won?'What '+who+' needed · ':who+' needed '+nmS(want)+' · '))+(useTg?'title game ':'Playoff ')+scnPct(now)+(mine?(won?'. A loss would have left ':'. A win would have made it ')+scnPct(alt):', not '+scnPct(alt));
      imp='<b>'+pts(moved)+'</b><i>'+lab+'</i>'; }
    else if(g.live){ if(g.stale) wait++; else liveN++; const lead=wPts===oPts?0:(wPts>oPts?1:-1); cls=(g.stale?'wait':'live')+(lead>0?' up':lead<0?' down':''); st=g.stale?'<span class="pw-when">Awaiting<br>final</span>':'<span class="pw-live"><span class="livedot"></span>Live</span>'; ord=0;
      top=(mine?'':'<span class="pw-k">Root for</span>')+tm(want,true,wPts)+'<span class="dim">'+(mine?(r.home?'vs':'at'):'over')+'</span>'+tm(other,false,oPts);
      sub='<b class="pw-how">'+(g.stale?'Last score the page has · '+(lead>0?(mine?who+' ahead':'going '+who+'’s way'):lead<0?(mine?who+' behind':'going the wrong way'):'tied'):esc(g.clk||'In progress')+' · '+(lead>0?(mine?who+' leads':'going '+who+'’s way'):lead<0?(mine?who+' trails':'going the wrong way'):'tied'))+'</b> · '+both; imp='<b>'+pts(Math.abs(d))+'</b><i>'+lab+' swing</i>'; }
    else { soon++; cls='soon'; st='<span class="pw-when"><b>'+(g.time&&g.time!=='TBD'?esc(tzTime(g.time)):'TBD')+'</b>'+day127(g.date)+'</span>'; ord=1;
      top=(mine?'':'<span class="pw-k">Root for</span>')+tm(want,true)+'<span class="dim">'+(mine?(r.home?'vs':'at'):'over')+'</span>'+tm(other,false);
      sub=(g.tv?esc(tvShort(g.tv))+' · ':'')+both; imp='<b>'+pts(Math.abs(d))+'</b><i>'+lab+' swing</i>'; }
    rows.push({ord:mine?-1:ord, k:Math.abs(d), kick:kickMs(g)||0, html:'<a class="pw-row '+cls+(mine?' mine':'')+'" href="#/game/'+g.id+'"><span class="pw-st">'+st+'</span><span class="pw-main"><span class="pw-top">'+top+'</span><span class="pw-sub">'+sub+'</span></span><span class="pw-imp">'+imp+'</span></a>'}); };
  if(s.me){ const g=GI[s.me.id]; if(g) add({id:s.me.id, home:team(g.home).name===t.name, h:s.me.h, a:s.me.a}, true); }
  s.big.forEach(r=>add(r,false));
  if(!rows.length) return '';
  rows.sort((a,b)=>a.ord-b.ord || (a.ord===1?a.kick-b.kick:b.k-a.k));
  const fin=good+bad, bits=[]; if(fin) bits.push(good+' of '+fin+' finished game'+(fin>1?'s':'')+' went '+who+'’s way'); if(liveN) bits.push(liveN+' in progress'); if(wait) bits.push(wait+' awaiting a final'); if(soon) bits.push(soon+' to come');
  return sec('Week '+w+(bits.length?' · '+bits.join(' · '):''))+'<div class="card pw-card"><div class="bd">'+rows.map(r=>r.html).join('')
    +'<div class="mini dim pw-foot">'+who+' came into the week at '+scnT(s.make)+' to make the Playoff'+(s.confd&&s.tg>=0.005?' and '+scnT(s.tg)+' to reach the '+esc(t.conf)+' title game':'')+'. The numbers are '+who+'’s chances either way, from '+(s.sims||RG_SIMS127).toLocaleString()+' run-throughs of the season as it stood before Week '+w+' kicked off; only games that clearly move them are listed. <a href="#/rooting/'+enc1+'">Rooting guide ›</a> · <a href="#/scenarios/'+enc1+'">What has to happen ›</a></div></div></div>'; }
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('[data-pwrun]'); if(!b) return; const w=+b.dataset.pwrun, nm=cfpFocus(); b.disabled=true; b.textContent='Playing out the season '+RG_SIMS127.toLocaleString()+' times…';
  setTimeout(()=>{ let s=null; try{ s=pwCompute(w,nm); }catch(x){} pwKeep(w,nm,(s&&(s.big.length||s.me))?s:{none:1}); rerenderQuiet(); }, 40); });
/* publish time: last week's, this week's and next week's lists for the default team, shipped with the page (scripts/precalc.cjs) */
window.__jshPrecalc=function(){ const out={}, nm=cfpFocus(); [CUR_WEEK-2, CUR_WEEK-1, CUR_WEEK, CUR_WEEK+1].forEach(w=>{ if(!WEEKS.includes(w)||w>14) return;   /* a week either side of what the phone may call "this week": the publish machine runs on UTC and can roll over first */ let s=null; try{ s=pwCompute(w,nm); }catch(e){} out['pw'+w]={k:pwKey(w,nm), s:(s&&(s.big.length||s.me))?s:{none:1}}; }); return out; };   /* next week too, so looking ahead needs no button; a week with nothing to show says so rather than offering one */
function renderRooting(name, sort){ setNav('rooting'); const t=(name&&T[name]&&T[name].level==='FBS')?T[name]:(T[cfpFocus()]||T['BYU']); sort=sort==='impact'?'impact':'time';
  if(!t||t.level!=='FBS'){ view.innerHTML=backBar('#/scenarios')+'<div class="note">The rooting guide covers FBS teams in the College Football Playoff race.</div>'; return; }
  CFP_FOCUS=t.name; const nm=esc(t.disp), cn=esc(t.conf), base='#/rooting/'+encodeURIComponent(t.name), N=RG_SIMS127.toLocaleString();
  const head=backBar('#/scenarios/'+encodeURIComponent(t.name),'<a href="#/scenarios/'+encodeURIComponent(t.name)+'">What has to happen</a>')+'<div class="page-head"><div><div class="eyebrow">'+chip(t.name,{norank:true})+' · '+recStr(t.name)+'</div><h1>Rooting guide</h1><div class="sub">This week’s games that move '+nm+'’s chances of reaching the Playoff'+(t.conf!=='Ind'?' and the '+cn+' title game':'')+', with who to root for, when they kick off and where to watch. From '+N+' simulations of the rest of the season.</div></div></div>';
  /* a bigger batch than the other playoff pages (4,000), so smaller real swings clear the noise; other pages reuse it */
  if(!cfpReady()||(CFP_CACHE.sims||0)<RG_SIMS127){ const h=location.hash, run=()=>{ if(location.hash!==h) return; const keep=CFP_SIMS; CFP_SIMS=RG_SIMS127; CFP_CACHE=null; try{ cfpSim(); } finally { CFP_SIMS=keep; } renderRooting(t.name, sort); };
    if(QUIET&&view.querySelector('.rg-me,.rg-list')){ setTimeout(run, 30); return; }   // a live update: keep the old guide up while it reruns
    view.innerHTML=head+'<div class="note">Playing out the rest of the season '+N+' times…</div><div class="skel-grid" style="margin-top:12px"><div class="skel skel-card"></div><div class="skel skel-card"></div></div>'; setTimeout(run, 30); return; }
  const I=rg127(CFP_CACHE, t); if(!I){ view.innerHTML=head+'<div class="note">No games left to simulate for '+nm+'.</div>'; return; }
  const x=I.x; let html=head+'<div class="grid g4" style="margin-bottom:14px">'+tile('Playoff now',scnT(x.make),x.seed?'average seed '+num1(x.seed):'')+(I.confd?tile(t.conf+' title game',scnT(x.tg),'the top two meet'):'')+tile('Games that matter',String(I.big.length),'week '+I.wk+(I.me?'':' · '+t.disp+' is off'))+'</div>';
  if(I.me){ const g=I.me.g, home=team(g.home).name===t.name, opp=home?g.away:g.home, W=home?I.me.h:I.me.a, L=home?I.me.a:I.me.h, pw=home?I.me.ph:1-I.me.ph;
    html+='<div class="card rg-me"><div class="hd"><h3>Root for '+nm+' first</h3><span class="mini">'+day127(g.date)+' '+esc(tzTime(g.time))+(g.tv?' · '+esc(g.tv):'')+'</span></div><div class="bd"><div class="rg-ch">'+chip(t.name,{short:true})+'<span class="dim">'+(g.neutral?'vs':home?'vs':'at')+'</span>'+chip(opp,{short:true})+'<span class="mini">'+nm+' wins '+Math.round(pw*100)+'% of the simulations</span></div>'
      +'<div class="rg-wl"><div class="w"><span>With a win</span><b>'+scnPct(W.mk)+'</b><em>Playoff</em>'+(I.confd?'<b>'+scnPct(W.tg)+'</b><em>title game</em>':'')+'</div><div class="l"><span>With a loss</span><b>'+scnPct(L.mk)+'</b><em>Playoff</em>'+(I.confd?'<b>'+scnPct(L.tg)+'</b><em>title game</em>':'')+'</div></div><a class="mini" href="#/game/'+g.id+'">Game page ›</a></div></div>'; }
  html+='<div class="sec rg-sec"><h2>Then root for</h2><div class="seg"><a href="'+base+'/time" class="'+(sort==='time'?'on':'')+'">In kickoff order</a><a href="'+base+'/impact" class="'+(sort==='impact'?'on':'')+'">Biggest first</a></div></div>';
  if(I.big.length){ const max=Math.max.apply(null,I.big.map(r=>r.dk)); const rows=I.big.slice().sort(sort==='impact'?(a,b)=>b.dk-a.dk:(a,b)=>a.o.g.date===b.o.g.date?kickMin127(a.o.g)-kickMin127(b.o.g):(a.o.g.date<b.o.g.date?-1:1));
    html+='<div class="card rg-list"><div class="bd">'+rows.map(r=>rgRow127(r,I,max,false)).join('')+'</div></div>'; }
  else html+='<div class="note">No other game this week moves '+nm+'’s odds by more than simulation noise.</div>';
  if(I.small.length){ html+='<details class="card rg-small"><summary><b>'+I.small.length+' other game'+(I.small.length===1?'':'s')+'</b> <span class="muted">barely move it (within simulation noise)</span></summary><div class="bd">'+I.small.slice().sort((a,b)=>b.dk-a.dk).map(r=>{ const g=r.o.g, wn=r.home?g.home:g.away, ls=r.home?g.away:g.home; return '<div class="rg-sm">'+chip(wn,{short:true})+' <span class="dim">over</span> '+chip(ls,{short:true})+' <span class="mini">'+day127(g.date)+' '+esc(tzTime(g.time))+'</span></div>'; }).join('')+'</div></details>'; }
  html+='<div class="note" style="margin-top:14px"><b>How to read this.</b> Each number is the difference in '+nm+'’s Playoff chances (or title game chances, when that moves more) between the result you want and the other one, across the simulations. Swings of a point or so can be noise, so only the games that clear the noise are listed. Conference tiebreakers are simplified and the committee is a stand-in: a guide, not a guarantee. <a href="#/scenarios/'+encodeURIComponent(t.name)+'">The full road, week by week ›</a></div>';
  view.innerHTML=html; }
function rgTeaser127(){ const t=T[cfpFocus()]; if(!t||t.level!=='FBS') return ''; const nm=esc(t.disp); let top='';
  if(cfpReady()){ const I=rg127(CFP_CACHE,t); if(I&&I.big.length){ const max=Math.max.apply(null,I.big.map(r=>r.dk)); top=I.big.slice().sort((a,b)=>b.dk-a.dk).slice(0,3).map(r=>rgRow127(r,I,max,true)).join(''); } }
  return '<div class="card rg-teaser"><a class="rg-tlink" href="#/rooting"><span class="rg-ic">📣</span><span><b>Rooting guide</b><span class="muted">The games to root for this week to help '+nm+'’s Playoff chances</span></span><span class="rg-go">›</span></a>'+(top?'<div class="bd">'+top+'</div>':'')+'</div>'; }
{ const _rg127=renderGame; renderGame=function(id){ _rg127(id); const g=GI[id]; if(!g) return;
    const w=wxCardHTML127(g); if(w){ const at=view.querySelector('.wpb')||view.querySelector('.gd-links')||view.querySelector('.ghead'); if(at) at.insertAdjacentHTML('afterend', w); }
    const c=coHTML127(g); if(c){ const sec=[...view.querySelectorAll('.sec')].find(s=>/Projected starters/i.test(s.textContent)), bot=view.querySelector('.gbot'); if(sec) sec.insertAdjacentHTML('beforebegin', c); else if(bot) bot.insertAdjacentHTML('beforebegin', c); else view.insertAdjacentHTML('beforeend', c); } }; }
{ const _rgd127=renderGameday; renderGameday=function(id){ _rgd127(id); const m=(location.hash||'').match(/^#\/gameday\/([^\/#?]+)/); let g=(id&&GI[id])||(m&&GI[dec(m[1])]); if(!g){ const a=view.querySelector('a[href^="#/game/"]'); g=a&&GI[dec(a.getAttribute('href').slice(7))]; } if(!g) return; const w=wxCardHTML127(g); if(!w||view.querySelector('.wx127')) return; const at=view.querySelector('.rv-card')||view.querySelector('.gd-links'); if(at) at.insertAdjacentHTML('afterend', w); }; }
{ const _rw127=renderWeek; renderWeek=function(w, filter){ _rw127(w, filter); if((filter&&filter!=='all')||(w&&WEEKS.includes(w)&&w!==CUR_WEEK)) return; if(view.querySelector('.pw-card .pw-row')) return; /* 11-29: the playoff watch above already lists these games and links to the guide */ const c=rgTeaser127(); if(!c) return; const at=[...view.querySelectorAll('.sec')].find(s=>/Games to watch/i.test(s.textContent))||view.querySelector('.daygrp'); if(at) at.insertAdjacentHTML('beforebegin', c); }; }
/* ---------- Committee view (2026-12-01, Jamo: "Using this criteria, build the college football top 25", then "Add it to the site as a
   page") - #/committee: a Top 25 built the way the CFP selection committee says it compares teams, from this page's own data:
   1. strength of schedule - every team starts from its strength of record (sorAll: wins above what a Top-25-level team would expect
      against the same schedule - who you played, not just whether you won);
   2. head-to-head - between teams whose records are close (within CM_BAND wins), the winner moves up to just ahead of the team it beat,
      past the teams between only if it is close to each of them and none of them beat it (a three-way circle stays on the record);
   3. common opponents - side-by-side close teams that did not meet: more wins against shared opponents, or the same wins and 14+
      points better, with each game's margin capped at 17 so running up the score earns nothing;
   4. other factors (injuries, a coach's absence) are NOT applied: this page only has hand-checked injury news for BYU, and the
      rules say never to fill that gap by guessing.
   Recomputed from the data on every visit, so it follows each refresh. No ESPN FPI, BPI or strength of record. */
const CM_BAND=0.5, CM_CAP=17;
function cmCompute(){ const S=sorAll(); const by=S.by; const pool=S.order.slice(0,40);
  const res=n=>(teamGames[n]||[]).filter(g=>g.played&&g.as!=null).map(g=>{ const home=team(g.home).name===n, o=team(home?g.away:g.home), us=home?g.hs:g.as, them=home?g.as:g.hs; return {o:o.name, us, them, w:us>them, g}; });
  const R={}; pool.forEach(n=>R[n]=res(n)); const wa=n=>by[n].wa;
  const met=(x,y)=>R[x].filter(r=>r.o===y); const beat=(x,y)=>{ const m=met(x,y); return m.length&&m.every(r=>r.w); };
  const order=pool.slice(), why={};
  for(let it=0;it<80;it++){ let moved=false;
    for(let i=0;i<order.length&&!moved;i++) for(let j=i+1;j<order.length;j++){ const hi=order[i], lo=order[j];
      if(Math.abs(wa(hi)-wa(lo))>CM_BAND||!beat(lo,hi)) continue; const btw=order.slice(i,j);
      if(btw.some(k=>beat(k,lo)||Math.abs(wa(k)-wa(lo))>CM_BAND)) continue;
      order.splice(j,1); order.splice(i,0,lo); const m=met(lo,hi)[0]; (why[lo]=why[lo]||[]).push({k:'h2h', o:hi, txt:'beat '+tshort(hi)+' '+m.us+'-'+m.them}); moved=true; break; }
    if(!moved) break; }
  const cap=m=>Math.max(-CM_CAP,Math.min(CM_CAP,m));
  for(let it=0;it<40;it++){ let moved=false;
    for(let i=0;i<order.length-1;i++){ const a=order[i], b=order[i+1]; if(Math.abs(wa(a)-wa(b))>CM_BAND||met(a,b).length) continue;
      const ob={}; R[b].forEach(r=>{ (ob[r.o]=ob[r.o]||[]).push(r); }); let n=0, wb=0, wA=0, mg=0;
      R[a].forEach(ra=>{ (ob[ra.o]||[]).forEach(rb=>{ if(ra.o===a||ra.o===b) return; n++; wA+=ra.w?1:0; wb+=rb.w?1:0; mg+=cap(rb.us-rb.them)-cap(ra.us-ra.them); }); });
      if(n>=2&&(wb>wA||(wb===wA&&mg>=14))){ order[i]=b; order[i+1]=a; (why[b]=why[b]||[]).push({k:'co', o:a, txt:(wb>wA?'went '+wb+'-'+(n-wb)+' against '+n+' shared opponents, '+tshort(a)+' '+wA+'-'+(n-wA):'same '+wb+'-'+(n-wb)+' as '+tshort(a)+' against '+n+' shared opponents, by '+mg+' more points (each game capped at '+CM_CAP+')')}); moved=true; } }
    if(!moved) break; }
  /* close calls the principles did not move: a head-to-head winner left behind because the records are too far apart, or a circle */
  const close=[]; order.slice(0,25).forEach((lo,j)=>{ order.slice(0,j).forEach(hi=>{ if(beat(lo,hi)&&!(why[lo]||[]).some(x=>x.o===hi)) close.push({lo,hi,m:met(lo,hi)[0], gap:wa(hi)-wa(lo)}); }); });
  return {order, why, close, R, by}; }
function renderCommittee(){ setNav('committee'); let C; try{ C=cmCompute(); }catch(e){ view.innerHTML='<div class="note">The committee view could not be worked out from the data.</div>'; return; }
  const P=(POLLS.CFP&&POLLS.CFP.ranks)||{}, cfpWk=POLLS.CFP&&POLLS.CFP.week; const open=G.some(g=>g.level==='FBS'&&!g.played&&g.week<=13&&g.status!=='CANCELED'&&g.status!=='POSTPONED');
  const srank={}; C.order.forEach((n,i)=>srank[n]=i+1); const sorR=n=>C.by[n]&&C.by[n].rank;
  const wins=n=>C.R[n].filter(r=>r.w&&sorR(r.o)&&sorR(r.o)<=25).sort((a,b)=>sorR(a.o)-sorR(b.o)).map(r=>tshort(r.o));
  const losses=n=>C.R[n].filter(r=>!r.w).map(r=>tshort(r.o)+' '+r.us+'-'+r.them);
  const mv=n=>{ const c=P[n], m=srank[n]; if(!c) return '<span class="cm-mv nr">NR</span>'; const d=c-m; return '<span class="cm-mv'+(d>0?' up':d<0?' dn':'')+'" title="College Football Playoff ranking: '+c+'">'+(d>0?'▲'+d:d<0?'▼'+(-d):'=')+'<small>CFP '+c+'</small></span>'; };
  let html='<div class="page-head"><div><div class="eyebrow">Rankings · committee view</div><h1>The committee’s way</h1><div class="sub">A Top 25 built with the four principles the College Football Playoff selection committee says it uses to compare teams, from this page’s own numbers. It updates with every refresh'+(open?'; some regular-season games are still to play':'')+'.</div></div></div>';
  html+='<div class="cm-how"><div><b>1</b><span><em>Strength of schedule.</em> Every team starts from its strength of record: wins above what a Top 25 team would expect against the same schedule.</span></div><div><b>2</b><span><em>Head-to-head.</em> When two records are close (within half a win), the winner of their game moves ahead.</span></div><div><b>3</b><span><em>Common opponents.</em> Close teams that did not play: results against shared opponents, margins capped at 17 so running it up earns nothing.</span></div><div><b>4</b><span><em>Other factors.</em> Not applied: this page only has checked injury news for BYU, and it does not guess for anyone else.</span></div></div>';
  html+='<div class="tblwrap"><table class="tbl cm-tbl"><thead><tr><th class="rk">#</th><th>Team</th><th class="c">Record</th><th class="c">vs CFP</th><th>Wins over the Top 25</th><th>Losses</th></tr></thead><tbody>';
  C.order.slice(0,25).forEach((n,i)=>{ const s=stats(n), t=team(n), w=wins(n), l=losses(n), y=(C.why[n]||[]).map(x=>'<span class="cm-why '+x.k+'">'+(x.k==='h2h'?'Head-to-head: ':'Common opponents: ')+esc(x.txt)+'</span>').join('');
    html+='<tr class="click'+(t.featured?' hl':'')+'" data-href="#/team/'+enc(n)+'"><td class="rk">'+(i+1)+'</td><td>'+chip(n,{norank:true})+'<div class="cm-sub">'+esc(t.conf)+' · strength of record #'+(sorR(n)||'—')+'</div>'+y+'</td><td class="c"><b>'+s.w+'-'+s.l+'</b></td><td class="c">'+mv(n)+'</td><td class="cm-w">'+(w.length?esc(w.join(', ')):'<span class="dim">none</span>')+'</td><td class="cm-l">'+(l.length?esc(l.join('; ')):'<span class="dim">none</span>')+'</td></tr>'; });
  html+='</tbody></table></div>';
  const miss=C.order.slice(25,30).map(n=>chip(n,{short:true,norank:true})+' <span class="dim">'+recStr(n)+'</span>').join(' · ');
  if(miss) html+='<div class="mini" style="margin:8px 0 0"><b>Just missed:</b> '+miss+'</div>';
  if(C.close.length) html+='<div class="sec"><h2>Close calls left on the record</h2><span class="muted">a head-to-head winner still behind the team it beat, because the records are more than half a win apart or the teams beat each other in a circle</span></div><div class="card"><div class="bd cm-close">'+C.close.slice(0,8).map(x=>'<div>'+chip(x.lo,{short:true,norank:true})+' <span class="dim">(#'+srank[x.lo]+')</span> beat '+chip(x.hi,{short:true,norank:true})+' <span class="dim">(#'+srank[x.hi]+')</span> '+x.m.us+'-'+x.m.them+' <span class="mini">· records '+num1(Math.abs(x.gap))+' wins apart</span></div>').join('')+'</div></div>';
  html+='<div class="mini dim" style="margin-top:12px">“vs CFP” compares this order with the committee’s own ranking'+(cfpWk?' ('+esc(cfpWk)+')':'')+'. Wins over the Top 25 use the strength-of-record order. <a href="#/rankings/cfp">The real CFP ranking ›</a></div>';
  view.innerHTML=html; }
/* ---------- coaching carousel + transfer portal wire (2026-12-02, Jamo: "have college football head coaching tab and portal tab. For teams that fire and hire coaches. For portal, have players that have entered portal and have teams needs and who’s in portal for each team. Also add what makes sense for those things") ---------- */
const COACH=loadJSON('d-coaches')||{}, PWIRE=loadJSON('d-portalwire')||{};
const PW_WIN={2027:['2027-01-04','2027-01-13']}[PWIRE.cycle||2027]||null;   /* the NCAA’s Division I transfer-window table: football, FBS and FCS */
const ccIso=()=>{ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const ccDays=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
const ccD=d=>d?fmtDate(d,false):'';
const ccHub=n=>{ const k=norm(String(n||'').replace(/&amp;/g,'&')); return T[k]||null; };
const ccN=v=>(+v||0).toLocaleString('en-US');
const ccPl=(n,w)=>n+' '+w+(n===1?'':'s');
const CC=(COACH.changes||[]).map(c=>Object.assign({},c,{t:ccHub(c.school)})).filter(c=>c.t&&c.t.level==='FBS');
const CC_BY={}; CC.forEach(c=>{ CC_BY[c.t.name]=c; });
function ccWhy(c){ if(c.leftFor){ const o=ccHub(c.leftFor); return 'Left for '+(o?o.disp:c.leftFor); } const r=c.reason||''; return r&&!/permanent/i.test(r)?r:(c.out?'Out':''); }
/* the team page’s coach line follows the carousel */
CC.forEach(c=>{ const t=c.t; if(c.in){ t.coach=c.in; t.coachNote=(c.reported?'reported hire':'hired'+(c.inDate?' '+ccD(c.inDate):''))+(c.out?'; replaces '+c.out:''); }
  else if(c.out){ const w=ccWhy(c).toLowerCase()+(c.outDate?' '+ccD(c.outDate):''); if(c.interim){ t.coach=c.interim; t.coachNote='interim; '+c.out+' '+w; } else { t.coach=c.out; t.coachNote=w+'; job open'; } } });
const CC_DIR=[]; Object.keys(COACH.coaches||{}).forEach(n=>{ const t=ccHub(n); if(t&&t.level==='FBS') CC_DIR.push(Object.assign({t},COACH.coaches[n])); });

/* the wire */
const PW=(PWIRE.entries||[]).map(e=>Object.assign({},e,{t:e.from?ccHub(e.from):null, tt:e.to?ccHub(e.to):null}));
const PW_BY={}; PW.forEach(e=>{ if(e.t&&e.status!=='back') (PW_BY[e.t.name]=PW_BY[e.t.name]||[]).push(e); });
const PW_GRP={QB:'QB',RB:'RB',WR:'WR',TE:'TE',OL:'OL',OT:'OL',OG:'OL',IOL:'OL',C:'OL',DL:'DL',DT:'DL',DE:'DL',EDGE:'DL',LB:'LB',CB:'DB',S:'DB',DB:'DB',K:'ST',P:'ST',LS:'ST'};
const PW_GL={QB:'Quarterbacks',RB:'Running backs',WR:'Receivers',TE:'Tight ends',OL:'Offensive line',DL:'Defensive line',LB:'Linebackers',DB:'Defensive backs',ST:'Specialists'};
const PW_ORDER=['QB','RB','WR','TE','OL','DL','LB','DB'];
function pwTeam(name){ return {out:PW_BY[name]||[], inn:PW.filter(e=>e.tt&&e.tt.name===name&&e.status==='committed')}; }
function pwProd(e){ if(!e.t) return null; let D; try{ D=plData(); }catch(x){ return null; } const p=D&&D.byId&&D.byId[e.t.name+'|'+dkey(e.name)]; if(!p) return null; const s=p.s||{}, b=[];
  if((s.pa||0)>=20) b.push(ccN(s.py)+' pass yds, '+(s.ptd||0)+' TD, '+(s.pi||0)+' INT');
  if((s.rc||0)>=15) b.push(ccN(s.ry)+' rush yds'+(s.rtd?', '+s.rtd+' TD':''));
  if((s.xr||0)>=5) b.push(s.xr+' catches, '+ccN(s.xy)+' yds'+(s.xtd?', '+s.xtd+' TD':''));
  if((s.tkl||0)>=5) b.push(Math.round(s.tkl)+' tackles'+(s.dsk?', '+(Math.round(s.dsk*10)/10)+' sacks':'')+(s.dint?', '+s.dint+' INT':''));
  if(s.fga) b.push((s.fgm||0)+'/'+s.fga+' FG'); if(s.ptn) b.push(s.ptn+' punts');
  return {p, line:b.slice(0,2).join(' · ')||(p.gp?ccPl(p.gp,'game'):'')}; }
function pwStat(e){ return e.status==='committed'?'<span class="pw-st go">Committed'+(e.tt?' to '+esc(e.tt.disp):'')+'</span>':e.status==='back'?'<span class="pw-st back">Staying put</span>':e.soft?'<span class="pw-st soft">Expected to enter</span>':'<span class="pw-st in">Entering</span>'; }
function pwSrc(e){ const a=e.url?'<a href="'+esc(e.url)+'" target="_blank" rel="noopener">'+esc(e.via||'report')+'</a>':esc(e.via||''); return a+(e.via2?', '+esc(e.via2):''); }
function pwWho(e){ const pr=pwProd(e); return {pr, name:pr?'<a class="plink" href="'+plHref(pr.p)+'">'+esc(e.name)+'</a>':'<b>'+esc(e.name)+'</b>'}; }
function pwFrom(e){ return e.t?chip(e.t.name,{norank:true,short:true}):'<span class="chip"><span class="nm">'+esc(e.fromRaw||'')+'</span></span>'; }
function pwRow(e, noFrom){ const w=pwWho(e); const yrs=e.elig!=null?' · '+ccPl(e.elig,'year')+' left':'';
  return '<tr><td>'+w.name+'<div class="cm-sub">'+(e.pos?'<span class="pw-pos">'+esc(e.pos)+'</span>':'')+yrs.replace(/^ · /,'')+'</div>'+(noFrom?'':'<div class="cm-sub pw-fm">'+esc(e.t?tshort(e.t.name):(e.fromRaw||''))+'</div>')+'</td>'+(noFrom?'':'<td class="pw-fc">'+pwFrom(e)+(e.t?'<div class="cm-sub">'+esc(e.t.conf)+(e.t.level==='FCS'?' (FCS)':'')+'</div>':'<div class="cm-sub">below Division I</div>')+'</td>')+'<td class="pw-prod">'+(w.pr&&w.pr.line?esc(w.pr.line):'<span class="dim">—</span>')+'</td><td>'+pwStat(e)+'<div class="cm-sub">'+esc(ccD(e.status==='in'?e.date:(e.moved||e.date)))+' · '+pwSrc(e)+'</div></td></tr>'; }
function pwWindow(){ if(!PW_WIN) return null; const t=ccIso(), a=PW_WIN[0], b=PW_WIN[1]; const span=ccD(a)+' to '+ccD(b);
  if(t<a){ const d=ccDays(t,a); return {v:d+' day'+(d===1?'':'s'), sub:'until the window opens · '+span, txt:'opens '+ccD(a)}; }
  if(t<=b){ const d=ccDays(a,t)+1, n=ccDays(a,b)+1; return {v:'Day '+d+' of '+n, sub:'window open · closes '+ccD(b), txt:'is open until '+ccD(b)}; }
  return {v:'Closed', sub:'the window ran '+span, txt:'closed '+ccD(b)}; }
function pwTabs(on){ const fav=(SETTINGS.fav&&T[SETTINGS.fav])?SETTINGS.fav:'BYU'; const it=[['wire','#/portal','The wire'],['teams','#/portal/teams','By team'],['needs','#/portal/needs','Team needs'],['team','#/portal/team/'+enc(fav),tshort(fav)]];
  if(portalYears().length) it.push(['hist','#/transfers/byu',((RCLASS&&RCLASS.team)||'BYU')+' portal history']); it.push(['lv','#/transfers/down','Between FBS and FCS']);
  return '<div class="toolbar"><div class="seg">'+it.map(x=>'<a href="'+x[1]+'" class="'+(x[0]===on?'on':'')+'">'+esc(x[2])+'</a>').join('')+'</div></div>'; }
function pwFoot(){ return '<div class="mini dim" style="margin-top:12px">Sources: public reports from On3 (@TransferPortal, @PeteNakos), 247Sports (@247SportsPortal) and ESPN, read at every refresh; each row links to its report. This is a running list of what those reporters have posted, not the complete official portal list, so a busy day can miss names. This season’s numbers are from the box scores on this site.'+(PWIRE.updated?' Last checked '+esc(PWIRE.updated)+' MT.':'')+'</div>'; }

/* roster needs: starter and backup spots on the depth chart held by a senior or by a player on the wire */
const PN_CACHE={};
function pnGrp(lab){ const L=String(lab).replace(/\d+$/,'').replace(/-.*$/,'').toUpperCase(); if(/^(LT|LG|RG|RT|OL|OT|OG|C)$/.test(L)) return 'OL'; const g=PL_POS[L]; return PW_GL[g]&&g!=='ST'?g:null; }
function pwNeeds(name){ if(name in PN_CACHE) return PN_CACHE[name]; const d=DEPTH[name]; if(!d||!d.depth||!d.depth.length) return (PN_CACHE[name]=null);
  const inP=new Set((PW_BY[name]||[]).map(e=>dkey(e.name))); const G={}; PW_ORDER.forEach(g=>G[g]={g, st:0, out:[], bk:0, bkOut:0, next:[]}); const seen=new Set();
  d.depth.forEach(p=>{ if(p.sec==='S') return; const g=pnGrp(p.pos); if(!g) return; (p.players||[]).slice(0,2).forEach((pl,i)=>{ if(!pl||!pl.n) return; const k=g+'|'+dkey(pl.n); if(seen.has(k)) return; seen.add(k);
    const por=inP.has(dkey(pl.n)), sr=/\b(SR|GR)\b/.test(pl.cls||''); const x=G[g];
    if(i===0){ x.st++; if(por||sr) x.out.push({n:pl.n, why:por?'portal':'senior'}); else x.next.push({n:pl.n, cls:pl.cls, st:1}); } else { x.bk++; if(por||sr) x.bkOut++; else x.next.push({n:pl.n, cls:pl.cls}); } }); });
  const rows=PW_ORDER.map(g=>{ const x=G[g]; x.f=x.st?x.out.length/x.st:0; x.lvl=!x.st?'':x.f>=0.5?'high':x.out.length?'med':(x.bk&&x.bkOut/x.bk>=0.5?'low':''); return x; });
  const ranked=rows.filter(x=>x.lvl==='high'||x.lvl==='med').sort((a,b)=>b.f-a.f||b.out.length-a.out.length);
  return (PN_CACHE[name]={rows, ranked, top:ranked.slice(0,3).map(x=>x.g)}); }
const PN_LAB={high:'Big need',med:'Some need',low:'Depth',  '':'Set'};
function pnCell(x){ if(!x||!x.st) return '<td class="c dim">—</td>'; return '<td class="c"><span class="pn pn-'+(x.lvl||'ok')+'" title="'+esc(PW_GL[x.g]+': '+x.out.length+' of '+x.st+' starters leaving'+(x.out.length?' ('+x.out.map(o=>o.n+', '+o.why).join('; ')+')':''))+'">'+x.out.length+'/'+x.st+'</span></td>'; }
const PN_NOTE='A starter counts as leaving when the depth chart lists him as a senior or graduate, or he is on the portal wire. Big need: at least half the group’s starters. A few seniors may still have a year left, and injuries are not considered.';

function renderPortalWire(grp, lvl){ setNav('transfers'); grp=PW_GL[grp]?grp:'all'; lvl=['fbs','p4','fcs'].indexOf(lvl)>=0?lvl:'all'; const W=pwWindow();
  const live=PW.filter(e=>e.status!=='back'); const isP4=e=>e.t&&(P4.has(e.t.conf)||e.t.name==='Notre Dame');
  const rows=PW.filter(e=>(grp==='all'||PW_GRP[e.pos]===grp)&&(lvl==='all'||(lvl==='fbs'&&e.t&&e.t.level==='FBS')||(lvl==='p4'&&isP4(e))||(lvl==='fcs'&&e.t&&e.t.level==='FCS')));
  let html=backBar('#/players')+'<div class="page-head"><div><div class="eyebrow">Transfer portal · '+esc(String(PWIRE.cycle||''))+' cycle</div><h1>Who’s in the portal</h1><div class="sub">Players reported to be entering the transfer portal, newest first'+(W?'. The window '+esc(W.txt)+'; until it opens a player can only announce that he plans to enter':'')+'.</div></div></div>'+pwTabs('wire');
  if(!PW.length){ view.innerHTML=html+'<div class="note">No portal reports on file yet. The list fills in as players announce.</div>'+pwFoot(); return; }
  html+='<div class="grid g6 tl-row">'+tile('On the wire', live.length, 'players reported so far')+tile('From FBS teams', live.filter(e=>e.t&&e.t.level==='FBS').length, live.filter(isP4).length+' from the Power 4')+tile('Quarterbacks', live.filter(e=>e.pos==='QB').length, 'the market everyone watches')+tile('Found a new home', PW.filter(e=>e.status==='committed').length, 'committed to a new school')+(W?tile('Portal window', W.v, W.sub):'')+'</div>';
  const base='#/portal/wire/';
  html+='<div class="toolbar"><div class="seg">'+[['all','All']].concat(PW_ORDER.concat(['ST']).map(g=>[g,g==='ST'?'K/P':g])).map(x=>'<a href="'+base+x[0]+'/'+lvl+'" class="'+(x[0]===grp?'on':'')+'">'+x[1]+'</a>').join('')+'</div><div class="seg">'+[['all','Every level'],['fbs','FBS'],['p4','Power 4'],['fcs','FCS']].map(x=>'<a href="'+base+grp+'/'+x[0]+'" class="'+(x[0]===lvl?'on':'')+'">'+x[1]+'</a>').join('')+'</div></div>';
  html+=rows.length?'<div class="tblwrap"><table class="tbl pw-tbl"><thead><tr><th>Player</th><th class="pw-fc">From</th><th>'+esc(String(COACH.season||(PWIRE.cycle?PWIRE.cycle-1:'')))+' season</th><th>Status</th></tr></thead><tbody>'+rows.map(e=>pwRow(e)).join('')+'</tbody></table></div>':'<div class="note">Nobody on the wire matches that filter yet.</div>';
  view.innerHTML=html+pwFoot(); }

function renderPortalTeams(){ setNav('transfers'); const names=Object.keys(PW_BY).sort((a,b)=>PW_BY[b].length-PW_BY[a].length||T[a].disp.localeCompare(T[b].disp));
  let html=backBar('#/players')+'<div class="page-head"><div><div class="eyebrow">Transfer portal · by team</div><h1>Who each team is losing</h1><div class="sub">Every team with a player on the portal wire, most departures first. Tap a team for its full picture: who is leaving, who is coming and where the roster is thin.</div></div></div>'+pwTabs('teams');
  if(!names.length){ view.innerHTML=html+'<div class="note">No team has a player on the wire yet.</div>'+pwFoot(); return; }
  html+='<div class="tblwrap"><table class="tbl pw-tbl pw-teams"><thead><tr><th>Team</th><th class="c">In the portal</th><th>Who</th><th>Biggest needs</th></tr></thead><tbody>';
  names.forEach(n=>{ const t=T[n], L=PW_BY[n], nd=pwNeeds(n), c=CC_BY[n];
    html+='<tr class="click" data-href="#/portal/team/'+enc(n)+'"><td>'+chip(n,{norank:true})+'<div class="cm-sub">'+esc(t.conf)+(t.level==='FCS'?' (FCS)':'')+(c?' · '+(c.in?'new coach':'coaching change'):'')+'</div></td><td class="c"><b>'+L.length+'</b></td><td class="pw-prod">'+esc(L.map(e=>e.name+' ('+(e.pos||'?')+')').join(', '))+'</td><td>'+(nd&&nd.top.length?esc(nd.top.join(', ')):'<span class="dim">—</span>')+'</td></tr>'; });
  view.innerHTML=html+'</tbody></table></div><div class="mini" style="margin-top:8px"><a href="#/portal/needs">See every team’s needs by conference &rsaquo;</a></div>'+pwFoot(); }

function renderPortalNeeds(conf){ setNav('transfers'); const favT=SETTINGS.fav&&T[SETTINGS.fav]; if(CONF_ORDER.indexOf(conf)<0) conf=(favT&&CONF_ORDER.indexOf(favT.conf)>=0)?favT.conf:CONF_ORDER[0];
  const teams=FBS.filter(t=>t.conf===conf).sort((a,b)=>a.disp.localeCompare(b.disp));
  let html=backBar('#/players')+'<div class="page-head"><div><div class="eyebrow">Transfer portal · team needs</div><h1>Where every roster is thin</h1><div class="sub">For each position group: how many of the starters on the depth chart are seniors or already on the portal wire. The redder the box, the more that team needs the portal there.</div></div></div>'+pwTabs('needs');
  html+='<div class="toolbar"><div class="seg">'+CONF_ORDER.map(c=>'<a href="#/portal/needs/'+enc(c)+'" class="'+(c===conf?'on':'')+'">'+esc(c)+'</a>').join('')+'</div></div>';
  html+='<div class="tblwrap"><table class="tbl pn-tbl"><thead><tr><th>Team</th>'+PW_ORDER.map(g=>'<th class="c" title="'+esc(PW_GL[g])+'">'+g+'</th>').join('')+'<th class="c">Portal</th></tr></thead><tbody>';
  teams.forEach(t=>{ const nd=pwNeeds(t.name); const out=(PW_BY[t.name]||[]).length;
    html+='<tr class="click'+(t.name===SETTINGS.fav?' hl':'')+'" data-href="#/portal/team/'+enc(t.name)+'"><td>'+chip(t.name,{norank:true,short:true})+'</td>'+(nd?nd.rows.map(pnCell).join(''):PW_ORDER.map(()=>'<td class="c dim">—</td>').join(''))+'<td class="c">'+(out?'<b>'+out+'</b>':'<span class="dim">0</span>')+'</td></tr>'; });
  html+='</tbody></table></div><div class="pn-key"><span class="pn pn-high">3/5</span> big need <span class="pn pn-med">1/5</span> some need <span class="pn pn-low">0/5</span> starters back, backups leaving <span class="pn pn-ok">0/5</span> set</div><div class="mini" style="margin-top:8px">Each box is starters leaving out of starters listed. '+PN_NOTE+' Depth charts are Ourlads’ latest.</div>';
  view.innerHTML=html+pwFoot(); }

function renderPortalTeam(name){ setNav('transfers'); const t=ccHub(name)||T[(SETTINGS.fav&&T[SETTINGS.fav])?SETTINGS.fav:'BYU']; const n=t.name; const P=pwTeam(n), nd=pwNeeds(n), c=CC_BY[n]; const s=stats(n);
  let html=backBar('#/team/'+enc(n), '<a href="#/portal">Portal</a><span class="dim"> &rsaquo; </span><a href="#/team/'+enc(n)+'">'+esc(t.disp)+'</a>')+'<div class="page-head"><div><div class="eyebrow">Transfer portal · '+esc(t.conf)+(t.level==='FCS'?' (FCS)':'')+'</div><h1>'+esc(t.disp)+' and the portal</h1><div class="sub">Who is leaving '+esc(t.disp)+', who is coming, where the roster is thin for next season and which players on the wire play those spots.</div></div></div>'+pwTabs(n===((SETTINGS.fav&&T[SETTINGS.fav])?SETTINGS.fav:'BYU')?'team':'');
  html+='<div class="grid g6 tl-row">'+tile('In the portal', P.out.length, P.out.length?'reported so far':'nobody reported yet')+tile('Coming in', P.inn.length, 'transfers committed')+tile('Biggest needs', nd&&nd.top.length?nd.top.join(', '):'—', nd?(nd.top.length?'starters leaving':'no starter is leaving'):'no depth chart on file')+tile('Head coach', c?(c.in?'New':'Open'):'Settled', c?(c.in?c.in:(c.out||'')+' is out'):(t.coach||''))+tile(String(COACH.season||'')+' record', s.w+'-'+s.l, t.prank?'power rating No. '+t.prank:'')+'</div>';
  if(c) html+='<div class="note cc-inline">'+(c.out?'<b>'+esc(c.out)+'</b> '+esc(ccWhy(c).toLowerCase())+(c.outDate?' '+esc(ccD(c.outDate)):'')+'. ':'')+(c.in?'<b>'+esc(c.in)+'</b> '+(c.reported?'is reported to be the next coach':'is the new coach')+(c.inFrom?' ('+esc(c.inFrom)+')':'')+'. ':'The job is open'+(c.interim?'; '+esc(c.interim)+' is the interim':'')+'. ')+'A coaching change usually means more roster movement. <a href="#/coaches">The carousel &rsaquo;</a></div>';
  const head='<thead><tr><th>Player</th><th>'+esc(String(COACH.season||''))+' season</th><th>Status</th></tr></thead>';
  html+='<div class="sec"><h2>Leaving</h2><span class="muted">'+ccPl(P.out.length,'player')+' on the wire</span></div>'+(P.out.length?'<div class="tblwrap"><table class="tbl pw-tbl">'+head+'<tbody>'+P.out.map(e=>pwRow(e,true)).join('')+'</tbody></table></div>':'<div class="note">No '+esc(t.disp)+' player has been reported in the portal yet.</div>');
  if(P.inn.length) html+='<div class="sec"><h2>Coming in</h2><span class="muted">'+ccPl(P.inn.length,'transfer')+' committed</span></div><div class="tblwrap"><table class="tbl pw-tbl"><thead><tr><th>Player</th><th class="pw-fc">From</th><th>Last season</th><th>Status</th></tr></thead><tbody>'+P.inn.map(e=>pwRow(e)).join('')+'</tbody></table></div>';
  if(nd){ html+='<div class="sec"><h2>Roster needs</h2><span class="muted">from the depth chart</span></div><div class="tblwrap"><table class="tbl pn-list"><thead><tr><th>Group</th><th class="c">Starters leaving</th><th>Who</th><th>Back next season</th></tr></thead><tbody>';
    nd.rows.forEach(x=>{ if(!x.st) return; html+='<tr><td><b>'+esc(PW_GL[x.g])+'</b><div class="cm-sub pn-w pn-w-'+(x.lvl||'ok')+'">'+PN_LAB[x.lvl||'']+'</div></td><td class="c"><span class="pn pn-'+(x.lvl||'ok')+'">'+x.out.length+'/'+x.st+'</span></td><td class="pw-prod">'+(x.out.length?x.out.map(o=>playerLink(n,o.n)+' <span class="dim">('+o.why+')</span>').join(', '):'<span class="dim">nobody</span>')+'</td><td class="pw-prod">'+(x.next.length?x.next.slice(0,4).map(o=>esc(o.n)+' <span class="dim">('+esc(String(o.cls||'').toLowerCase().replace(/\b[a-z]/g,m=>m.toUpperCase()).replace(/^Rs /,'RS '))+(o.st?', starter':'')+')</span>').join(', '):'<span class="dim">nobody on the two-deep</span>')+'</td></tr>'; });
    html+='</tbody></table></div><div class="mini" style="margin-top:8px">'+PN_NOTE+'</div>';
    const want=new Set(nd.ranked.map(x=>x.g)); const fits=PW.filter(e=>e.status==='in'&&(!e.t||e.t.name!==n)&&want.has(PW_GRP[e.pos])).slice(0,12);
    if(want.size) html+='<div class="sec"><h2>On the wire at those spots</h2><span class="muted">'+esc([...want].join(', '))+'</span></div>'+(fits.length?'<div class="tblwrap"><table class="tbl pw-tbl"><thead><tr><th>Player</th><th class="pw-fc">From</th><th>'+esc(String(COACH.season||''))+' season</th><th>Status</th></tr></thead><tbody>'+fits.map(e=>pwRow(e)).join('')+'</tbody></table></div><div class="mini" style="margin-top:8px">Newest reports first. This is who is available at those positions, not a list of players '+esc(t.disp)+' is recruiting.</div>':'<div class="note">Nobody on the wire plays those positions yet.</div>'); }
  else html+='<div class="note" style="margin-top:14px">There is no depth chart on file for '+esc(t.disp)+', so roster needs can’t be worked out.</div>';
  if(RCLASS&&RCLASS.team===n&&portalYears().length) html+='<div class="mini" style="margin-top:12px"><a href="#/transfers/byu">'+esc(n)+'’s past portal classes, with ratings &rsaquo;</a></div>';
  view.innerHTML=html+pwFoot(); }

/* the carousel */
function ccTabs(on){ return '<div class="toolbar"><div class="seg"><a href="#/coaches" class="'+(on==='car'?'on':'')+'">The carousel</a><a href="#/coaches/all" class="'+(on==='all'?'on':'')+'">Every head coach</a></div></div>'; }
function ccCard(c, today){ const t=c.t; const st=c.in?(c.reported?'rep':'in'):'open'; const s=stats(t.name); const days=c.outDate?(c.in?(c.inDate?ccDays(c.outDate,c.inDate):null):ccDays(c.outDate,today)):null;
  const meta=[String(COACH.season||'')+': '+s.w+'-'+s.l]; if(t.rec2025) meta.push('2025: '+t.rec2025); if(t.prank) meta.push('power rating No. '+t.prank); if(days!=null&&days>=0) meta.push(c.in?(days?'filled in '+ccPl(days,'day'):'filled the same day'):(days?'open '+ccPl(days,'day'):'opened today'));
  const l=[]; if(c.inSrc) l.push('<a href="'+esc(c.inSrc)+'" target="_blank" rel="noopener">hire report</a>'); if(c.src&&c.src!==c.inSrc) l.push('<a href="'+esc(c.src)+'" target="_blank" rel="noopener">'+(c.inSrc?'exit report':'report')+'</a>'); const pn=(PW_BY[t.name]||[]).length; l.push('<a href="#/portal/team/'+enc(t.name)+'">'+(pn?pn+' in the portal · ':'')+'roster needs &rsaquo;</a>');
  return '<div class="cc-card '+st+'" style="--tc:'+uiColor(t)+'"><div class="cc-top">'+chip(t.name,{norank:true})+'<span class="cc-conf">'+esc(t.conf)+'</span><span class="cc-tag '+st+'">'+(st==='open'?'Open':st==='rep'?'Reported':'Filled')+'</span></div>'
    +(c.in?'<div class="cc-row"><em>In</em><span><b>'+esc(c.in)+'</b>'+(c.inFrom?' · '+esc(c.inFrom):'')+(c.inDate?' · '+(c.reported?'reported ':'hired ')+esc(ccD(c.inDate)):(c.reported?' · reported, not yet announced':''))+'</span></div>':'')
    +(c.out?'<div class="cc-row"><em>Out</em><span><b>'+esc(c.out)+'</b> · '+esc(ccWhy(c))+(c.outDate?' '+esc(ccD(c.outDate)):'')+(c.buyout?' · buyout '+esc(c.buyout):'')+'</span></div>':'')
    +(c.interim?'<div class="cc-row"><em>Interim</em><span>'+esc(c.interim)+(c.bowl?' (through the bowl)':'')+'</span></div>':'')
    +'<div class="cc-meta">'+esc(meta.join(' · '))+'</div><div class="cc-links">'+l.join(' · ')+'</div></div>'; }
function renderCoaches(tab, arg){ setNav('coaches'); if(tab==='all') return renderCoachList(arg); const today=ccIso(); const yr=String(COACH.season||'');
  const open=CC.filter(c=>!c.in).sort((a,b)=>(a.t.prank||999)-(b.t.prank||999)), filled=CC.filter(c=>c.in).sort((a,b)=>(b.inDate||b.outDate||'').localeCompare(a.inDate||a.outDate||''));
  let buy=0, buyN=0; CC.forEach(c=>{ const m=/\$([\d.]+)\s*million/i.exec(c.buyout||''); if(m){ buy+=+m[1]; buyN++; } }); const rep=filled.filter(c=>c.reported).length;
  let html=backBar('#/teams')+'<div class="page-head"><div><div class="eyebrow">Coaches · '+esc(yr)+' carousel</div><h1>The coaching carousel</h1><div class="sub">Every FBS head-coaching change of this cycle: who is out, who is in and which jobs are still open. It is checked at every refresh.</div></div></div>'+ccTabs('car');
  if(!CC.length){ view.innerHTML=html+'<div class="note">No head-coaching changes on record yet this cycle.</div>'; return; }
  html+='<div class="grid g6 tl-row">'+tile('Jobs changed', CC.length, 'FBS head-coaching jobs this cycle')+tile('Still open', open.length, open.length?'no permanent coach yet':'every job is filled')+tile('Filled', filled.length, rep?rep+' reported, not yet announced':'new coaches named')+tile('Power 4 jobs', CC.filter(c=>P4.has(c.t.conf)).length, 'SEC, Big Ten, Big 12, ACC')+(buyN?tile('Reported buyouts', '$'+(Math.round(buy*10)/10)+'M', buyN+' fired coach'+(buyN===1?'':'es')+', before any offsets'):'')+'</div>';
  if(open.length) html+='<div class="sec"><h2>Open jobs</h2><span class="muted">'+open.length+' · strongest program first</span></div><div class="cc-grid">'+open.map(c=>ccCard(c,today)).join('')+'</div>';
  if(filled.length) html+='<div class="sec"><h2>Filled</h2><span class="muted">'+filled.length+' · newest first</span></div><div class="cc-grid">'+filled.map(c=>ccCard(c,today)).join('')+'</div>';
  const dom=CC.filter(c=>c.leftFor&&ccHub(c.leftFor)).map(c=>{ const to=ccHub(c.leftFor); return '<div><b>'+esc(to.disp)+'</b> '+(c.reported?'is reported to be hiring':'hired')+' '+esc(c.out)+' away from <b>'+esc(c.t.disp)+'</b>, which '+(c.in?'then hired '+esc(c.in):'is now open')+'.</div>'; });
  if(dom.length) html+='<div class="sec"><h2>Dominoes</h2><span class="muted">one hire opens another job</span></div><div class="card cm-close">'+dom.join('')+'</div>';
  const ev=[]; CC.forEach(c=>{ if(c.out&&c.outDate) ev.push({d:c.outDate, x:'<b>'+esc(c.t.disp)+'</b>: '+esc(c.out)+' '+esc(ccWhy(c).toLowerCase())}); if(c.in&&c.inDate) ev.push({d:c.inDate, x:'<b>'+esc(c.t.disp)+'</b> '+(c.reported?'reported to hire ':'hired ')+esc(c.in)}); });
  if(ev.length){ const byD={}; ev.forEach(e=>(byD[e.d]=byD[e.d]||[]).push(e.x)); html+='<div class="sec"><h2>Timeline</h2><span class="muted">newest first</span></div><div class="card cc-tl">'+Object.keys(byD).sort().reverse().map(d=>'<div><em>'+esc(ccD(d))+'</em><span>'+byD[d].join(' · ')+'</span></div>').join('')+'</div>'; }
  html+='<div class="mini dim" style="margin-top:12px">Sources: the coaching-changes tables on Wikipedia’s '+esc(yr)+' FBS season page (every row there cites its own report, linked on each card), ESPN’s carousel tracker for moves Wikipedia has not logged yet, and Wikipedia’s list of FBS coaches for hires marked Reported. Buyouts are the full reported figures. “Power rating” is this site’s own.'+(COACH.updated?' Last checked '+esc(COACH.updated)+' MT.':'')+'</div>';
  view.innerHTML=html; }
function renderCoachList(conf){ setNav('coaches'); const yr=+COACH.season||0; const favT=SETTINGS.fav&&T[SETTINGS.fav]; if(conf!=='all'&&CONF_ORDER.indexOf(conf)<0) conf=(favT&&CONF_ORDER.indexOf(favT.conf)>=0)?favT.conf:'all';
  const all=CC_DIR.map(e=>{ const c=CC_BY[e.t.name]; const r=Object.assign({},e); if(c&&c.in){ r.coach=c.in; r.isNew=1; r.since=yr+1; if(!(e.coach&&dkey(e.coach)===dkey(c.in))){ r.w=r.l=0; r.cw=r.cl=null; } r.vacant=r.interim=false; } else if(c&&!c.in){ r.open=1; r.coach=c.interim||''; r.interim=!!c.interim; r.w=r.l=r.cw=r.cl=null; } else if(e.vacant){ r.open=1; r.coach=''; }
    r.yrs=(!r.open&&!r.isNew&&r.since&&r.since<=yr)?yr-r.since+1:0; r.pct=(r.w+r.l)>0?r.w/(r.w+r.l):null; return r; });
  const rows=all.filter(r=>conf==='all'||r.t.conf===conf).sort((a,b)=>(b.yrs-a.yrs)||((b.w||0)-(a.w||0))||a.t.disp.localeCompare(b.t.disp));
  const est=all.filter(r=>r.yrs>0); const longest=est.slice().sort((a,b)=>b.yrs-a.yrs)[0], most=est.slice().sort((a,b)=>(b.w||0)-(a.w||0))[0], best=est.filter(r=>r.yrs>=3&&r.pct!=null).sort((a,b)=>b.pct-a.pct)[0]; const avg=est.length?est.reduce((s,r)=>s+r.yrs,0)/est.length:0;
  let html=backBar('#/teams')+'<div class="page-head"><div><div class="eyebrow">Coaches · every FBS program</div><h1>Every head coach</h1><div class="sub">Who runs each FBS program, how long he has been there and his record, longest-tenured first.</div></div></div>'+ccTabs('all');
  if(!all.length){ view.innerHTML=html+'<div class="note">The list of head coaches has not loaded yet.</div>'; return; }
  html+='<div class="grid g6 tl-row">'+(longest?tile('Longest tenure', longest.coach, tshort(longest.t.name)+' · since '+longest.since):'')+(most?tile('Most wins at his school', most.coach, most.w+'-'+most.l+' at '+tshort(most.t.name)):'')+(best?tile('Best win rate', best.coach, Math.round(best.pct*1000)/10+'% at '+tshort(best.t.name)+' · 3+ seasons'):'')+tile('Average tenure', (Math.round(avg*10)/10)+' seasons', 'across '+est.length+' settled jobs')+tile('New for '+(yr+1), all.filter(r=>r.isNew).length, all.filter(r=>r.open).length+' jobs still open')+'</div>';
  html+='<div class="toolbar"><div class="seg">'+[['all','All FBS']].concat(CONF_ORDER.map(c=>[c,c])).map(x=>'<a href="#/coaches/all/'+enc(x[0])+'" class="'+(x[0]===conf?'on':'')+'">'+esc(x[1])+'</a>').join('')+'</div></div>';
  html+='<div class="tblwrap"><table class="tbl cc-tbl"><thead><tr><th>Team</th><th>Head coach</th><th class="c">Since</th><th class="c">At the school</th><th class="c">Career (FBS)</th><th class="c">'+yr+'</th><th>Coordinators</th></tr></thead><tbody>';
  rows.forEach(r=>{ const s=stats(r.t.name); const tag=r.open?'<span class="cc-tag open">Open</span>':r.isNew?'<span class="cc-tag in">New</span>':r.interim?'<span class="cc-tag rep">Interim</span>':'';
    html+='<tr class="click'+(r.t.name===SETTINGS.fav?' hl':'')+'" data-href="#/team/'+enc(r.t.name)+'"><td>'+chip(r.t.name,{norank:true,short:true})+'<div class="cm-sub">'+esc(r.t.conf)+'</div></td><td>'+(r.coach?'<b>'+esc(r.coach)+'</b>':'<span class="dim">to be named</span>')+' '+tag+(r.yrs?'<div class="cm-sub">'+(r.yrs===1?'first season':'season '+r.yrs)+'</div>':r.open&&r.interim?'<div class="cm-sub">interim</div>':'')+'</td><td class="c">'+(r.open?'—':(r.since||'—'))+'</td><td class="c">'+(r.yrs&&r.w!=null?'<b>'+r.w+'-'+r.l+'</b>'+(r.pct!=null?'<div class="cm-sub">'+(Math.round(r.pct*1000)/10)+'%</div>':''):'<span class="dim">—</span>')+'</td><td class="c">'+(r.cw!=null&&!r.open?r.cw+'-'+r.cl:'<span class="dim">—</span>')+'</td><td class="c">'+s.w+'-'+s.l+'</td><td class="pw-prod">'+(r.oc||r.dc?(r.oc?'<span class="dim">OC</span> '+esc(r.oc):'')+(r.oc&&r.dc?'<br>':'')+(r.dc?'<span class="dim">DC</span> '+esc(r.dc):''):'<span class="dim">—</span>')+'</td></tr>'; });
  html+='</tbody></table></div><div class="mini dim" style="margin-top:12px">Source: Wikipedia’s list of current FBS head coaches, with this cycle’s changes from the carousel applied; records there can trail the latest game by a few days. Coordinators are as listed there, and a new coach usually brings his own.'+(COACH.updated?' Last checked '+esc(COACH.updated)+' MT.':'')+'</div>';
  view.innerHTML=html; }

/* team pages: one line under the header that points at the offseason pages */
function ccTeamStrip(name){ const t=T[name]; if(!t||(t.level!=='FBS'&&t.level!=='FCS')) return; const hd=view.querySelector('.thead'); if(!hd||view.querySelector('.cc-strip')) return; const c=CC_BY[name], out=(PW_BY[name]||[]).length, nd=pwNeeds(name); const b=[];
  if(c) b.push('<a href="#/coaches"><b>Coaching change:</b> '+esc(c.in?(c.in+(c.reported?' reported as the next coach':' hired')):((c.out||'')+' '+ccWhy(c).toLowerCase()+', job open'))+'</a>');
  if(out) b.push('<a href="#/portal/team/'+enc(name)+'"><b>'+out+'</b> in the portal</a>');
  if(nd&&nd.top.length) b.push('<a href="#/portal/team/'+enc(name)+'">Needs: <b>'+esc(nd.top.join(', '))+'</b></a>');
  if(!b.length) return; if(!out&&!(nd&&nd.top.length)) b.push('<a href="#/portal/team/'+enc(name)+'">Portal and roster needs</a>');
  hd.insertAdjacentHTML('afterend','<div class="cc-strip"><span class="cc-strip-l">Offseason</span>'+b.join('<i>·</i>')+'</div>'); }
{ const _rt=renderTeam; renderTeam=function(name){ _rt(name); try{ ccTeamStrip(norm(name)); }catch(e){} }; }
/* the scoreboard points at the offseason pages from the end of the regular season to the end of the portal window */
function ccOffBand(){ const m=new Date().getMonth(); if(!(m>=10||m<=1)||(!CC.length&&!PW.length)||view.querySelector('.cc-off')) return; const at=view.querySelector('.sec'); if(!at) return; const fav=(SETTINGS.fav&&T[SETTINGS.fav])?SETTINGS.fav:'BYU'; const nd=pwNeeds(fav), W=pwWindow(), open=CC.filter(c=>!c.in).length, live=PW.filter(e=>e.status!=='back').length; const b=[];
  if(CC.length) b.push('<a href="#/coaches"><em>Coaching carousel</em><span>'+(open?ccPl(open,'job')+' open':'every job filled')+' · '+(CC.length-open)+' filled</span></a>');
  b.push('<a href="#/portal"><em>Transfer portal</em><span>'+live+' on the wire'+(W?' · '+(W.v==='Closed'?'window closed':/^Day/.test(W.v)?'window open':'opens in '+W.v):'')+'</span></a>');
  if(nd&&nd.top.length) b.push('<a href="#/portal/team/'+enc(fav)+'"><em>'+esc(tshort(fav))+' needs</em><span>'+esc(nd.top.join(', '))+'</span></a>');
  at.insertAdjacentHTML('beforebegin','<div class="cc-off" aria-label="Offseason">'+b.join('')+'</div>'); }
{ const _rw=renderWeek; renderWeek=function(w, filter){ _rw(w, filter); try{ ccOffBand(); }catch(e){} }; }
{ const _rcc=routeInner; routeInner=function(){ const h=location.hash||'#/'; const p=h.replace(/^#\/?/,'').split('#')[0].split('/').map(dec);
  if(p[0]==='coaches'){ if(!QUIET) window.scrollTo(0,0); renderCoaches(p[1],p[2]); return; }
  if(p[0]==='portal'){ if(!QUIET) window.scrollTo(0,0); if(p[1]==='team') renderPortalTeam(p[2]); else if(p[1]==='teams') renderPortalTeams(); else if(p[1]==='needs') renderPortalNeeds(p[2]); else renderPortalWire(p[2],p[3]); return; }
  _rcc(); }; }
/* ---------- BYU football history (2026-12-02, Jamo: "Add BYU Football history tab in their page. Every season and every game/result, including stats and ranking week by week" + "Include News headlines for old games where applicable") ----------
   Data: byu_history.json (fetch_byu_history.pl), published beside the page and fetched only when the History tab or a
   #/history page opens, so the hub's first load does not grow. Headlines are the newspaper stories Wikipedia's season
   articles cite for each game (and ESPN's recap headline from 2001 on); nothing here is written by the site. */
const BH_V=((document.getElementById('d-byuhv')||{}).textContent||'').trim();
let BH=null, BH_P=null;
const BH_ALIAS={'cal':'California','usf':'South Florida','colorado teachers':'Northern Colorado','colorado state–greeley':'Northern Colorado','colorado state-greeley':'Northern Colorado','colorado state college of education':'Northern Colorado','arizona state–flagstaff':'Northern Arizona','arizona state-flagstaff':'Northern Arizona','north texas state':'North Texas','northeast louisiana':'UL Monroe','idaho southern branch':'Idaho State','wichita':'Wichita State','west texas state':'West Texas A&M','utah agricultural':'Utah State','utah aggies':'Utah State','utah state agricultural':'Utah State','utah agricultural college':'Utah State','colorado agricultural':'Colorado State','colorado a&m':'Colorado State','colorado aggies':'Colorado State','new mexico a&m':'New Mexico State','texas western':'UTEP','texas mines':'UTEP','texas college of mines':'UTEP','arizona state teachers':'Arizona State','tempe state':'Arizona State','arizona state college':'Arizona State','san diego state college':'San Diego State','montana state college':'Montana State','fresno state college':'Fresno State','long beach state':'Long Beach State','miami (fl)':'Miami','miami (oh)':'Miami (OH)','brigham young':'BYU','hawaii':'Hawai’i',"hawai'i":'Hawai’i','san jose state':'San José State','unlv':'UNLV','utep':'UTEP','tcu':'TCU','smu':'SMU','lsu':'LSU','ucla':'UCLA','usc':'USC','ucf':'UCF'};
function bhOpp(n){ let s=String(n||'').replace(/[\s\u0394\u2020\u2021*^#\u00a7\u2666]+$/,'').trim();   /* footnote marks: UtahΔ, Wyoming* */ const k=s.toLowerCase(); if(BH_ALIAS[k]) return BH_ALIAS[k]; const nm=norm(s); if(T[nm]) return nm;
  for(const t of Object.values(T)){ if(t.mascot&&(s===t.name+' '+t.mascot||s===t.disp+' '+t.mascot)) return t.name; }
  const m=/^(.*?)\s+(Cougars|Utes|Aggies|Rams|Lobos|Cowboys|Falcons|Aztecs|Rebels|Wolf Pack|Broncos|Bulldogs|Rainbow Warriors|Warriors|Miners|Spartans|Sun Devils|Wildcats|Bears|Ducks|Beavers|Huskies|Trojans|Bruins|Cardinal|Golden Bears|Buffaloes|Horned Frogs|Mustangs|Owls|Midshipmen|Black Knights|Fighting Irish|Bobcats|Grizzlies|Vandals|Hornets|Panthers|Tigers|Hurricanes|Seminoles|Gators|Cornhuskers|Hawkeyes|Badgers|Wolverines|Buckeyes|Longhorns|Sooners|Red Raiders|Jayhawks|Mountaineers|Cyclones|Knights|Bearcats|Golden Eagles|Eagles|Hokies|Cavaliers|Tar Heels|Blue Devils|Demon Deacons|Orange|Yellow Jackets|Wolfpack|Terrapins|Nittany Lions|Scarlet Knights|Hoosiers|Boilermakers|Fighting Illini|Golden Gophers|Crimson Tide|Razorbacks|Volunteers|Commodores|Gamecocks|Rainbows|Thunderbirds|Lumberjacks|Roadrunners|Monarchs|Flames|Chanticleers|Blazers|Golden Hurricane|Hilltoppers|Blue Raiders|Mean Green|Red Wolves|Ragin’ Cajuns|Warhawks|Jaguars|Dukes|Zips|Rockets|Chippewas|Redhawks|RedHawks|Bulls|Cardinals|Gaels|Titans|Anteaters)$/.exec(s);
  if(m){ const b=norm(m[1]); if(T[b]) return b; const k2=m[1].toLowerCase(); if(BH_ALIAS[k2]) return BH_ALIAS[k2]; return m[1]; }
  return s; }
function bhPrep(d){ const S=(d.seasons||[]).map(s=>{ const g=(s.games||[]).filter(x=>x.opp); let w=0,l=0,t=0,pf=0,pa=0; g.forEach(x=>{ x.o=bhOpp(x.opp); if(x.us!=null) x.us=+x.us; if(x.them!=null) x.them=+x.them; if(x.att!=null) x.att=+x.att; if(x.res==='W') w++; else if(x.res==='L') l++; else if(x.res==='T') t++; if(x.us!=null&&x.res!=='C'){ pf+=x.us; pa+=x.them; } });
    const conf=String(s.conf||'').replace(/ Conference$/,'').replace(/^Western Athletic$/,'WAC').replace(/^Mountain West$/,'Mountain West').replace(/^Rocky Mountain$/,'Rocky Mountain').replace(/^Skyline$/,'Skyline');
    return Object.assign({}, s, {games:g, w, l, t, pf, pa, confS:conf, title:/conference/i.test(s.champ||'')||(/national/i.test(s.champ||'')&&/^T?[–-]?1st/.test(String(s.st||''))), div:/division/i.test(s.champ||'')}); }); return {updated:d.updated, S, byY:Object.fromEntries(S.map(s=>[s.y,s]))}; }
function bhLoad(){ if(BH) return Promise.resolve(BH); if(!BH_P) BH_P=fetch('byu_history.json?v='+encodeURIComponent(BH_V||'1')).then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }).then(d=>{ BH=bhPrep(d); return BH; }).catch(e=>{ BH_P=null; throw e; }); return BH_P; }
const bhRec=(w,l,t)=>w+'-'+l+(t?'-'+t:'');
const bhPct=(w,l,t)=>(w+l+t)?((w+t/2)/(w+l+t)):0;
function bhSite(g){ return g.site==='A'?'at ':g.site==='N'?'vs ':''; }
function bhOppHTML(g, link){ const t=T[g.o]; const rk=g.ork?'<span class="bh-rk">No. '+esc(String(g.ork))+'</span> ':''; const nm=esc(t?t.disp:g.o); return esc(bhSite(g))+rk+(link!==false?'<a href="#/history/BYU/vs/'+enc(g.o)+'">'+nm+'</a>':nm); }
function bhRes(g){ if(g.res==='C') return '<span class="bh-res c">Canceled</span>'; if(g.us==null) return '<span class="bh-res">'+esc(g.res||'')+'</span>'; return '<span class="bh-res '+(g.res==='W'?'w':g.res==='L'?'l':'t')+'">'+esc(g.res)+' '+g.us+'–'+g.them+(g.ot?' <small>'+esc(g.ot)+'</small>':'')+'</span>'; }
function bhHead(g){ const h=g.hl, e=g.espn&&g.espn.hl; if(h&&h.t){ const a=h.url?'<a href="'+esc(h.url)+'" target="_blank" rel="noopener">'+esc(h.t)+'</a>':esc(h.t); return '<div class="bh-hl"><span class="bh-q">“</span>'+a+'<span class="bh-q">”</span>'+(h.src||h.d?'<span class="bh-src"> — '+esc([h.src,h.d].filter(Boolean).join(', '))+'</span>':'')+'</div>'; }
  if(e) return '<div class="bh-hl"><span class="bh-q">“</span>'+(g.espn.id?'<a href="https://www.espn.com/college-football/game/_/gameId/'+esc(g.espn.id)+'" target="_blank" rel="noopener">'+esc(e)+'</a>':esc(e))+'<span class="bh-q">”</span><span class="bh-src"> — ESPN recap</span></div>'; return ''; }
function bhBox(g){ const E=g.espn; if(!E||(!E.byu&&!E.lead)) return ''; const b=E.byu||{}, o=E.opp||{}; const row=(lab,k)=>(b[k]!=null||o[k]!=null)?'<tr><td>'+lab+'</td><td class="r">'+esc(b[k]??'—')+'</td><td class="r">'+esc(o[k]??'—')+'</td></tr>':'';
  const L=(E.lead||[]).map(x=>'<span><em>'+esc({passingYards:'Pass',rushingYards:'Rush',receivingYards:'Rec'}[x.k]||x.k)+'</em> '+esc(x.n)+(x.v?' · '+esc(x.v):'')+'</span>').join('');
  return '<details class="bh-box"><summary>Box score</summary><table class="tbl bh-bt"><thead><tr><th></th><th class="r">BYU</th><th class="r">'+esc((T[g.o]&&tshort(g.o))||'Opp')+'</th></tr></thead><tbody>'+row('Total yards','totalYards')+row('Passing','netPassingYards')+row('Comp-Att','completionAttempts')+row('Rushing','rushingYards')+row('Yards per play','yardsPerPlay')+row('First downs','firstDowns')+row('Third down','thirdDownEff')+row('Turnovers','turnovers')+row('Penalties','totalPenaltiesYards')+row('Possession','possessionTime')+'</tbody></table>'+(L?'<div class="bh-lead">'+L+'</div>':'')+'</details>'; }
function bhGameHTML(g, showYear){ const place=[g.stad,g.city].filter(Boolean).join(', '); const meta=[showYear?String(g.d||'').slice(0,4):'', place, g.att?g.att.toLocaleString('en-US')+' fans':'', g.tv||''].filter(Boolean);
  const rk=g.rk||(g.espn&&g.espn.rk); const dt=g.d?fmtDate(g.d,false)+(showYear?', '+g.d.slice(0,4):''):(g.ds||'');
  return '<div class="bh-g '+(g.res==='W'?'w':g.res==='L'?'l':'')+'"><div class="bh-g1"><span class="bh-dt">'+esc(dt)+'</span><span class="bh-op">'+bhOppHTML(g)+'</span>'+bhRes(g)+'</div><div class="bh-g2">'+(rk?'<span class="bh-me">BYU No. '+esc(String(rk))+'</span>':'')+(g.note?'<span class="bh-note">'+esc(g.note)+'</span>':'')+(g.hc?'<span class="bh-note">Homecoming</span>':'')+(meta.length?'<span>'+esc(meta.join(' · '))+'</span>':'')+'</div>'+bhHead(g)+bhBox(g)+'</div>'; }
function bhChart(s){ const P=s.polls||{}; const series=[['ap','AP','#e0a82e'],['coaches','Coaches','#4f8dff'],['cfp','CFP','#e2554d']].filter(x=>P[x[0]]&&P[x[0]].some(e=>/^\d+$/.test(e.r)));
  let pts; if(!series.length){ const g=s.games.filter(x=>x.rk||(x.espn&&x.espn.rk)); if(g.length<2) return ''; pts=[['game','BYU’s rank going into each game','#e0a82e', g.map((x,i)=>({w:i,r:String(x.rk||x.espn.rk)}))]]; }
  else pts=series.map(x=>[x[0],x[1],x[2],P[x[0]]]);
  const maxW=Math.max(...pts.map(p=>Math.max(...p[3].map(e=>e.w)))), minW=Math.min(...pts.map(p=>Math.min(...p[3].map(e=>e.w)))), W=600, H=200, padL=30, padR=14, padT=12, padB=26;
  const X=w=>padL+(maxW===minW?0:(w-minW)/(maxW-minW))*(W-padL-padR), Y=r=>padT+(r-1)/24*(H-padT-padB);
  let svg='<svg viewBox="0 0 '+W+' '+H+'" class="bh-ch" role="img" aria-label="Week-by-week ranking">';
  [1,5,10,15,20,25].forEach(r=>{ svg+='<line x1="'+padL+'" x2="'+(W-padR)+'" y1="'+Y(r)+'" y2="'+Y(r)+'" class="bh-grid"/><text x="'+(padL-6)+'" y="'+(Y(r)+4)+'" class="bh-ax" text-anchor="end">'+r+'</text>'; });
  for(let w=minW; w<=maxW; w++){ if(maxW-minW>12&&w%2) continue; svg+='<text x="'+X(w)+'" y="'+(H-8)+'" class="bh-ax" text-anchor="middle">'+(pts[0][0]==='game'?w+1:(w===0?'Pre':w))+'</text>'; }
  pts.forEach(p=>{ let d='', on=false; p[3].forEach(e=>{ const r=+e.r; if(!/^\d+$/.test(e.r)||r>25){ on=false; return; } d+=(on?'L':'M')+X(e.w).toFixed(1)+' '+Y(r).toFixed(1)+' '; on=true; });
    svg+='<path d="'+d+'" fill="none" stroke="'+p[2]+'" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>';
    p[3].forEach(e=>{ if(/^\d+$/.test(e.r)&&+e.r<=25) svg+='<circle cx="'+X(e.w).toFixed(1)+'" cy="'+Y(+e.r).toFixed(1)+'" r="3.2" fill="'+p[2]+'"><title>'+esc(p[1])+' '+(pts[0][0]==='game'?'game '+(e.w+1):e.w===0?'preseason':'week '+e.w)+': No. '+e.r+(e.fp?' ('+e.fp+' first-place votes)':'')+'</title></circle>'; }); });
  svg+='</svg>';
  const key=pts.map(p=>'<span><i style="background:'+p[2]+'"></i>'+esc(p[1])+'</span>').join('');
  const last=pts.filter(p=>p[0]!=='game').map(p=>{ const L=p[3][p[3].length-1]; return L?esc(p[1])+' final: '+(/^\d+$/.test(L.r)?'No. '+L.r:'unranked'):''; }).filter(Boolean).join(' · ');
  return '<div class="card bh-chc"><div class="bh-chk">'+key+'</div>'+svg+'<div class="mini dim">Week by week'+(pts[0][0]==='game'?' (no weekly poll table for this season, so this is BYU’s rank going into each game)':'')+'. Below the line means unranked that week.'+(last?' '+last+'.':'')+'</div></div>'; }
function bhTiles(H){ let w=0,l=0,t=0; H.S.forEach(s=>{ w+=s.w; l+=s.l; t+=s.t; }); const bw=H.S.filter(s=>s.bowlRes==='W').length, bl=H.S.filter(s=>s.bowlRes==='L').length, bt=H.S.filter(s=>s.bowlRes==='T').length;
  const nat=H.S.filter(s=>/national/i.test(s.champ||'')).map(s=>s.y); const ct=H.S.filter(s=>s.title).length; const ranked=H.S.filter(s=>s.ap).length;
  const co={}; H.S.forEach(s=>{ const c=s.coach||'—'; (co[c]=co[c]||{w:0,l:0,t:0,n:0,from:s.y,to:s.y}); co[c].w+=s.w; co[c].l+=s.l; co[c].t+=s.t; co[c].n++; co[c].to=s.y; }); const top=Object.entries(co).sort((a,b)=>b[1].w-a[1].w)[0];
  return '<div class="grid g6 tl-row">'+tile('All-time record', bhRec(w,l,t), (bhPct(w,l,t)*100).toFixed(1)+'% over '+H.S.filter(s=>s.games.length).length+' seasons')+tile('National title', nat.length?nat.join(', '):'—', nat.length?nat.map(y=>{ const s=H.byY[y]; return bhRec(s.w,s.l,s.t)+(s.ap==='1'?', No. 1 in the final AP poll':''); }).join('; '):'')+tile('Conference titles', ct, 'outright or shared, plus '+H.S.filter(s=>s.div).length+' division titles')+tile('Bowl record', bhRec(bw,bl,bt), H.S.filter(s=>s.bowl).length+' bowl trips')+tile('Final AP Top 25', ranked+' seasons', 'best: No. '+Math.min(...H.S.filter(s=>s.ap).map(s=>+s.ap)))+(top?tile('Most wins', top[0], top[1].w+'-'+top[1].l+(top[1].t?'-'+top[1].t:'')+', '+top[1].from+'–'+top[1].to):'')+'</div>'; }
function bhSeasonsHTML(H, compact){ const decs=[...new Set(H.S.map(s=>Math.floor(s.y/10)*10))].sort((a,b)=>b-a);
  let html='<div class="toolbar"><div class="seg bh-dec"><button type="button" data-dec="all" class="on">All</button>'+decs.map(d=>'<button type="button" data-dec="'+d+'">'+d+'s</button>').join('')+'</div></div>';
  html+='<div class="tblwrap"><table class="tbl bh-st"><thead><tr><th>Season</th><th class="c">Record</th><th class="c">Conf</th><th class="c">Final AP</th><th>Bowl</th></tr></thead><tbody>';
  H.S.slice().reverse().forEach(s=>{ const rec=s.games.length?bhRec(s.w,s.l,s.t):String(s.ov||'').replace(/–/g,'-'); const bowl=s.bowl?'<span class="bh-res '+(s.bowlRes==='W'?'w':s.bowlRes==='L'?'l':'t')+'">'+esc(s.bowlRes||'')+'</span> '+esc(s.bowl):'<span class="dim">—</span>';
    const nat=/national/i.test(s.champ||'');
    html+='<tr class="click'+(nat?' bh-nat':'')+'" data-dec="'+Math.floor(s.y/10)*10+'" data-href="#/history/BYU/'+s.y+'"><td><b>'+s.y+'</b>'+(nat?' <span class="bh-champ">National champions</span>':s.title?' <span class="bh-ct">Conference champions</span>':s.div?' <span class="bh-ct">Division title</span>':'')+'<div class="cm-sub">'+esc(s.coach||'')+(s.confS?' · '+esc(s.confS):'')+'</div></td><td class="c"><b>'+esc(rec)+'</b></td><td class="c">'+esc(String(s.cr||'').replace(/–/g,'-'))+(s.st?'<div class="cm-sub">'+esc(s.st)+'</div>':'')+'</td><td class="c">'+(s.ap?'<b>'+esc(s.ap)+'</b>':'<span class="dim">—</span>')+'</td><td class="bh-bw">'+bowl+'</td></tr>'; });
  return html+'</tbody></table></div>'; }
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('.bh-dec button[data-dec]'); if(!b) return; const v=b.dataset.dec; b.parentElement.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b)); const tb=b.closest('.toolbar').nextElementSibling; if(tb) tb.querySelectorAll('tr[data-dec]').forEach(r=>{ r.hidden=v!=='all'&&r.dataset.dec!==v; }); });
function bhFoot(H){ return '<div class="mini dim" style="margin-top:12px">Sources: Wikipedia’s list of BYU seasons and its article for each season (schedule, results, weekly polls and the newspaper stories they cite, linked as headlines), and ESPN for box scores and recaps from 2001 on. Some old newspaper links need a subscription to read. Titles are as Wikipedia’s season list marks them.'+(H&&H.updated?' Last checked '+esc(H.updated)+' MT.':'')+'</div>'; }
function bhPending(where){ return '<div class="note bh-wait">'+(where||'Loading 100+ years of BYU football…')+'</div>'; }
/* the History tab on BYU's team page */
function bhTeamTab(){ const v=document.getElementById('view'); const sec=v&&v.querySelector('#s-hist'); if(!sec) return; const box=v.querySelector('#bh-team'); if(!box||box.dataset.done) return; box.dataset.done='1';
  bhLoad().then(H=>{ if(!box.isConnected) return; box.innerHTML=bhTiles(H)+'<div class="bh-links"><a href="#/history/BYU/opponents">Every opponent, all-time &rsaquo;</a><a href="#/history/BYU/1984">1984: the national title season &rsaquo;</a><a href="#/history/BYU/future">Future schedules &rsaquo;</a></div>'+bhSeasonsHTML(H)+bhFoot(H); }).catch(()=>{ box.dataset.done=''; box.innerHTML='<div class="note">The history could not be loaded. Check the connection and open the tab again.</div>'; }); }
{ const _rt=renderTeam; renderTeam=function(name){ _rt(name); if(norm(name)!=='BYU') return; const v=document.getElementById('view'); if(!v||v.querySelector('#s-hist')) return;
  v.insertAdjacentHTML('beforeend','<div class="sec" id="s-hist"><h2>BYU football history</h2><span class="muted">every season since 1922 · tap a season for its games</span></div><div id="bh-team">'+bhPending()+'</div>');
  setTimeout(()=>{ const s=v.querySelector('#s-hist'); if(s&&!s.classList.contains('jt-off')) bhTeamTab(); }, 60); }; }
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('.jtab button[data-t="hist"]'); if(b) setTimeout(bhTeamTab, 0); });
/* #/history/BYU[/year | /opponents | /vs/<team>] */
function renderBYUHistory(a, b){ setNav('teams'); const back=backBar('#/team/BYU','<a href="#/team/BYU">BYU</a><span class="dim"> &rsaquo; </span><a href="#/history/BYU">History</a>');
  if(!BH){ view.innerHTML=back+bhPending(); const h=location.hash; bhLoad().then(()=>{ if(location.hash===h) renderBYUHistory(a,b); }).catch(()=>{ if(location.hash===h) view.innerHTML=back+'<div class="note">The history could not be loaded. Check the connection and try again.</div>'; }); return; }
  const H=BH; let html=back;
  if(/^\d{4}$/.test(a||'')&&H.byY[+a]){ const s=H.byY[+a], i=H.S.indexOf(s), pv=H.S[i-1], nx=H.S[i+1]; const nat=/national/i.test(s.champ||'');
    const ranked=s.games.filter(g=>g.ork&&g.res==='W').length, home=s.games.filter(g=>g.site==='H'), hw=home.filter(g=>g.res==='W').length;
    html+='<div class="page-head"><div><div class="eyebrow">BYU football history · '+esc(s.confS||'')+'</div><h1>'+s.y+' BYU Cougars'+(nat?' <span class="bh-champ big">National champions</span>':'')+'</h1><div class="sub">'+esc(s.coach||'')+', head coach'+(s.st?' · '+esc(s.st)+' in the '+esc(s.confS||'conference'):'')+(s.bowl?' · '+esc(s.bowl)+(s.bowlRes?' ('+esc(s.bowlRes==='W'?'won':s.bowlRes==='L'?'lost':'tied')+')':''):'')+'</div></div></div>';
    html+='<div class="bh-nav">'+(pv?'<a href="#/history/BYU/'+pv.y+'">&lsaquo; '+pv.y+'</a>':'<span></span>')+'<a href="#/history/BYU">All seasons</a>'+(nx?'<a href="#/history/BYU/'+nx.y+'">'+nx.y+' &rsaquo;</a>':'<span></span>')+'</div>';
    html+='<div class="grid g6 tl-row">'+tile('Record', s.games.length?bhRec(s.w,s.l,s.t):String(s.ov||'').replace(/–/g,'-'), s.cr?'conference '+String(s.cr).replace(/–/g,'-'):'')+tile('Final AP', s.ap?'No. '+s.ap:'Unranked', s.coaches?'Coaches No. '+s.coaches:'')+tile('Points', s.pf+'–'+s.pa, s.games.length?(s.pf/s.games.length).toFixed(1)+' scored a game, '+(s.pa/s.games.length).toFixed(1)+' allowed':'')+tile('Wins over ranked teams', ranked, home.length?'home '+hw+'-'+(home.length-hw):'')+'</div>';
    html+=bhChart(s);
    html+='<div class="sec"><h2>Every game</h2><span class="muted">'+s.games.length+' games'+(s.games.some(g=>g.espn)?' · tap Box score for the stats':'')+'</span></div>'+(s.games.length?'<div class="bh-gl">'+s.games.map(g=>bhGameHTML(g)).join('')+'</div>':'<div class="note">No game-by-game record for this season yet.</div>');
    view.innerHTML=html+bhFoot(H); return; }
  if(a==='opponents'){ const O={}; H.S.forEach(s=>s.games.forEach(g=>{ if(!g.res||g.res==='C') return; const k=g.o; const o=O[k]||(O[k]={o:k,w:0,l:0,t:0,first:s.y,last:s.y,streak:'',pf:0,pa:0,n:0}); o.n++; o[g.res==='W'?'w':g.res==='L'?'l':'t']++; o.last=s.y; if(g.us!=null){ o.pf+=g.us; o.pa+=g.them; } o.seq=(o.seq||[]).concat(g.res); }));
    const rows=Object.values(O).map(o=>{ const sq=o.seq; let k=0; while(k<sq.length&&sq[sq.length-1-k]===sq[sq.length-1]) k++; o.streak=sq[sq.length-1]+k; return o; }).sort((x,y)=>y.n-x.n||x.o.localeCompare(y.o));
    html+='<div class="page-head"><div><div class="eyebrow">BYU football history</div><h1>Every opponent</h1><div class="sub">BYU’s record against all '+rows.length+' opponents since 1922, most-played first. Tap one for every meeting.</div></div></div>';
    html+='<div class="tblwrap"><table class="tbl bh-st"><thead><tr><th>Opponent</th><th class="c">Games</th><th class="c">Record</th><th class="c">Streak</th><th class="c">Span</th></tr></thead><tbody>'+rows.map(o=>'<tr class="click" data-href="#/history/BYU/vs/'+enc(o.o)+'"><td>'+(T[o.o]?chip(o.o,{norank:true,nolink:true}):'<b>'+esc(o.o)+'</b>')+'</td><td class="c">'+o.n+'</td><td class="c"><b>'+bhRec(o.w,o.l,o.t)+'</b><div class="cm-sub">'+(bhPct(o.w,o.l,o.t)*100).toFixed(0)+'%</div></td><td class="c"><span class="bh-res '+(o.streak[0]==='W'?'w':o.streak[0]==='L'?'l':'t')+'">'+esc(o.streak)+'</span></td><td class="c">'+o.first+(o.last!==o.first?'–'+o.last:'')+'</td></tr>').join('')+'</tbody></table></div>';
    view.innerHTML=html+bhFoot(H); return; }
  if(a==='vs'&&b){ const G=[]; H.S.forEach(s=>s.games.forEach(g=>{ if(g.o===b) G.push(g); })); let w=0,l=0,t=0; G.forEach(g=>{ if(g.res==='W') w++; else if(g.res==='L') l++; else if(g.res==='T') t++; }); const tt=T[b];
    html+='<div class="page-head"><div><div class="eyebrow">BYU football history · head to head</div><h1>BYU vs '+esc(tt?tt.disp:b)+'</h1><div class="sub">'+G.length+' meetings · BYU '+bhRec(w,l,t)+(G.length?' · first '+esc(String(G[0].d||'').slice(0,4))+', last '+esc(String(G[G.length-1].d||'').slice(0,4)):'')+'</div></div></div>';
    html+='<div class="bh-gl">'+G.slice().reverse().map(g=>bhGameHTML(g,true)).join('')+'</div>'+(tt?'<div class="mini" style="margin-top:8px"><a href="#/team/'+enc(b)+'">'+esc(tt.disp)+' this season &rsaquo;</a></div>':'');
    view.innerHTML=html+bhFoot(H); return; }
  html+='<div class="page-head"><div><div class="eyebrow">BYU football</div><h1>BYU football history</h1><div class="sub">Every season since 1922. Tap a season for every game: results, the newspaper headline, box scores from 2001 on, and the week-by-week polls.</div></div></div>'+bhTiles(H)+'<div class="bh-links"><a href="#/history/BYU/opponents">Every opponent, all-time &rsaquo;</a><a href="#/history/BYU/1984">1984: the national title season &rsaquo;</a><a href="#/history/BYU/future">Future schedules &rsaquo;</a></div>'+bhSeasonsHTML(H);
  view.innerHTML=html+bhFoot(H); }
/* #/history/BYU/future: BYU's announced future games (FBSchedules.com via fetch_future.pl -> d-future), one card per
   season after this one, each game with BYU's all-time record against that opponent from the History data. */
const BF=loadJSON('d-future');
/* this season = the year BYU's first game on the hub's schedule is played in (its bowl can fall in January) */
function bfSeason(){ let y=0; G.forEach(g=>{ if(g.home!=='BYU'&&g.away!=='BYU') return; const n=+String(g.date||'').slice(0,4); if(n&&(!y||n<y)) y=n; }); return y||new Date().getFullYear(); }
function bfRecs(H){ const R={}; H.S.forEach(s=>s.games.forEach(g=>{ if(g.res!=='W'&&g.res!=='L'&&g.res!=='T') return; const r=R[g.o]||(R[g.o]={w:0,l:0,t:0,n:0,last:0}); r.n++; r[g.res==='W'?'w':g.res==='L'?'l':'t']++; r.last=s.y; })); return R; }
/* never played: the first future game reads First meeting, later ones name the year of that first meeting */
function bfRecHTML(r, first){ return r&&r.n?'<b>BYU '+bhRec(r.w,r.l,r.t)+'</b> all-time · last met '+r.last:first?'Never played · first meeting '+esc(String(first)):'<b>First meeting</b>'; }
function bfFill(){ const v=document.getElementById('view'); if(!v||!v.querySelector('.bf-rec.wait')) return;
  bhLoad().then(H=>{ const R=bfRecs(H), F={}; v.querySelectorAll('.bf-rec.wait').forEach(el=>{ const o=el.dataset.o; el.classList.remove('wait'); el.innerHTML=bfRecHTML(R[o], F[o]); if(R[o]&&R[o].n) return; if(!F[o]) F[o]=el.dataset.y;
    /* never played: no head-to-head page to open, so the name is plain text */ const ln=el.parentElement&&el.parentElement.querySelector('.bf-op a'); if(ln) ln.replaceWith(document.createTextNode(ln.textContent)); }); })
  .catch(()=>{ v.querySelectorAll('.bf-rec.wait').forEach(el=>{ el.classList.remove('wait'); el.textContent='All-time record could not be loaded'; }); }); }
function bfWhere(g, t){ if(g.site==='N') return 'Neutral site'+(g.loc?' · '+g.loc:''); if(g.site==='A') return 'Away'+(t&&t.city?' · '+t.city:''); return 'Home · Provo'; }
function renderBYUFuture(){ setNav('teams'); const back=backBar('#/history/BYU','<a href="#/team/BYU">BYU</a><span class="dim"> &rsaquo; </span><a href="#/history/BYU">History</a>');
  const cur=bfSeason(); const S=((BF&&BF.seasons)||[]).filter(s=>+s.year>cur&&s.games&&s.games.length).sort((x,y)=>x.year-y.year);
  let html=back+'<div class="page-head"><div><div class="eyebrow">BYU football</div><h1>Future schedules</h1><div class="sub">BYU’s announced games for '+(S.length?S[0].year+(S.length>1?'–'+S[S.length-1].year:''):'the seasons ahead')+', with the all-time record against each opponent. Tap a team for every past meeting.</div></div></div>';
  html+='<div class="note bf-note">These are the <b>non-conference</b> games BYU has scheduled. The Big 12 has not announced conference schedules for these seasons yet, so they will fill in later. FBSchedules.com lists all of these as tentative: dates and sites can change.</div>';
  if(!S.length) html+='<div class="note">No future games are listed right now.</div>';
  S.forEach(s=>{ html+='<div class="card bf-yr"><div class="bf-yh"><h2 class="bf-y">'+esc(String(s.year))+'</h2><span class="muted">'+s.games.length+' game'+(s.games.length===1?'':'s')+' announced</span></div>'+s.games.map(g=>{ const o=bhOpp(g.opp), t=T[o]||T[norm(g.opp)]; const nm=t?t.disp:g.opp;
      const dt=g.date?fmtDate(g.date):'TBA'; const pre=g.site==='A'?'at ':g.site==='N'?'vs ':'';
      return '<div class="bf-g '+(g.site==='H'?'h':g.site==='A'?'a':'n')+'"><span class="bf-dt'+(g.date?'':' tba')+'">'+esc(dt)+'</span><span class="bf-op">'+(t?tlogo(t,'bf-lg'):'')+'<span>'+esc(pre)+'<a href="#/history/BYU/vs/'+enc(o)+'">'+esc(nm)+'</a></span></span><span class="bf-wh">'+esc(bfWhere(g,t))+'</span><span class="bf-rec wait" data-o="'+esc(o)+'" data-y="'+esc(String(s.year))+'">Checking the all-time record…</span></div>'; }).join('')+'</div>'; });
  html+='<div class="bh-links"><a href="#/history/BYU">BYU football history &rsaquo;</a><a href="#/history/BYU/opponents">Every opponent, all-time &rsaquo;</a></div>';
  html+='<div class="mini dim" style="margin-top:12px">Source: <a href="'+esc((BF&&BF.source)||'https://fbschedules.com/ncaa/byu/')+'" target="_blank" rel="noopener">FBSchedules.com</a> (BYU’s future schedules)'+(BF&&BF.updated?', checked '+esc(BF.updated)+' MT':'')+'. All-time records from the BYU history pages.</div>';
  view.innerHTML=html; bfFill(); }
{ const _bh=renderBYUHistory; renderBYUHistory=function(a,b){ if(a==='future') return renderBYUFuture(); return _bh(a,b); }; }
{ const _rbh=routeInner; routeInner=function(){ const h=location.hash||'#/'; const p=h.replace(/^#\/?/,'').split('#')[0].split('/').map(dec);
  if(p[0]==='history'&&(p[1]||'BYU')==='BYU'){ if(!QUIET) window.scrollTo(0,0); renderBYUHistory(p[2],p[3]); return; } _rbh(); }; }
{ const _rcm=routeInner; routeInner=function(){ const h=location.hash||'#/'; const p=h.replace(/^#\/?/,'').split('#')[0].split('/'); if(p[0]==='committee'){ if(!QUIET) window.scrollTo(0,0); renderCommittee(); return; } _rcm(); }; }
/* 12-05 BYU articles (Jamo: "Add BYU articles regarding their recruiting, games, portal, and offseason as well"; on the site, and ongoing).
   Data: the same d-articles block as the game articles (sports-hub/articles/articles.pl, files in cfb-hub/articles/).
   - Stand-alone pieces: articles/byu-YYYY-MM-DD-<slug>.json + .md, json "cat": recruiting | portal | offseason | season.
   - BYU game previews and recaps: the usual <game id>.json/.md and <game id>.recap.json/.md (also shown on the game page).
   Pages: #/articles/byu[/<cat>] (list, newest first) and #/article/<id> (one piece). BYU's team page gets an Articles tab
   (#s-news, polish/tabs.js) with the latest eight. */
const BA_CATS=[['all','All'],['game','Games'],['recruiting','Recruiting'],['portal','Portal'],['offseason','Offseason'],['season','Season']];
const BA_LBL={game:'Game',recruiting:'Recruiting',portal:'Portal',offseason:'Offseason',season:'Season'};
function baList(){ const out=[]; Object.keys(ARTICLES).forEach(k=>{ const A=ARTICLES[k]||{};
    if(/^byu-\d{4}-\d\d-\d\d-/.test(k)){ const a=A.preview; if(a&&a.body) out.push({id:k,a:a,date:k.slice(4,14),cat:BA_LBL[a.cat]?a.cat:'offseason',href:'#/article/'+enc(k)}); return; }
    const g=GI[k]; if(!g||[g.home,g.away].indexOf('BYU')<0) return;
    ['recap','preview'].forEach(kind=>{ const a=A[kind]; if(a&&a.body) out.push({id:k,kind:kind,a:a,date:g.date,cat:'game',href:'#/game/'+enc(k)}); }); });
  /* same date: a later "posted" time first (12-05, Jamo: "newest on top"); pieces without one keep their old order after those with it */
  const pt=x=>{ const t=Date.parse(x.a&&x.a.posted||''); return isNaN(t)?-Infinity:t; };
  return out.sort((x,y)=>x.date<y.date?1:x.date>y.date?-1:(pt(y)-pt(x))||(x.kind==='recap'?-1:y.kind==='recap'?1:0)); }
function baItemHTML(x){ const tag=x.cat==='game'?(x.kind==='recap'?'Recap':'Preview'):BA_LBL[x.cat];
  return '<a class="ba-it" href="'+x.href+'"><span class="ba-cat ba-'+esc(x.cat)+'">'+esc(tag)+'</span><span class="ba-tx"><b>'+esc(x.a.title||'')+'</b>'+(x.a.dek?'<span class="ba-dek">'+esc(x.a.dek)+'</span>':'')+'<span class="mini dim">'+esc(fmtDate(x.date))+'</span></span><span class="ba-go" aria-hidden="true">&rsaquo;</span></a>'; }
function baListHTML(L,n){ if(!L.length) return '<div class="note">No BYU articles here yet. New ones are added as news breaks.</div>'; return '<div class="card ba-list"><div class="bd">'+L.slice(0,n||L.length).map(baItemHTML).join('')+'</div></div>'; }
function renderBYUArticles(cat){ setNav('articles'); cat=BA_LBL[cat]?cat:'all'; const L=baList(), F=cat==='all'?L:L.filter(x=>x.cat===cat);
  view.innerHTML=backBar('#/team/BYU','<a href="#/team/BYU">BYU</a> · Articles')+'<div class="sec"><h2>BYU articles</h2><span class="muted">games, recruiting, the portal and the offseason · newest first</span></div>'
    +'<div class="toolbar"><div class="seg ba-seg">'+BA_CATS.filter(([k])=>k==='all'||L.some(x=>x.cat===k)).map(([k,l])=>'<a href="#/articles/byu'+(k==='all'?'':'/'+k)+'" class="'+(k===cat?'on':'')+'">'+l+'</a>').join('')+'</div></div>'+baListHTML(F); }
function renderArticle(id){ setNav('articles'); const A=ARTICLES[id]; const back=backBar('#/articles/byu','<a href="#/articles/byu">BYU articles</a>');
  if(!A||!A.preview||!/^byu-/.test(id)){ view.innerHTML=back+'<div class="note">That article was not found. <a href="#/articles/byu">All BYU articles</a></div>'; return; }
  view.innerHTML=back+articleCardHTML(A.preview,'preview').replace('<details class="ar-more">','<details class="ar-more" open>')+'<div class="mini ba-more"><a href="#/articles/byu">More BYU articles &rsaquo;</a></div>'; }
{ const _rba=routeInner; routeInner=function(){ const h=location.hash||'#/'; const p=h.replace(/^#\/?/,'').split('#')[0].split('/').map(dec); if(p[0]==='articles'){ if(!QUIET) window.scrollTo(0,0); renderBYUArticles(p[2]); return; } if(p[0]==='article'){ if(!QUIET) window.scrollTo(0,0); renderArticle(p[1]); return; } _rba(); }; }
{ const _rtb=renderTeam; renderTeam=function(name){ _rtb(name); if(norm(name)!=='BYU') return; const v=document.getElementById('view'); if(!v||v.querySelector('#s-news')) return; const L=baList(); if(!L.length) return;
  v.insertAdjacentHTML('beforeend','<div class="sec" id="s-news"><h2>BYU articles</h2><span class="muted"><a href="#/articles/byu">All '+L.length+' &rsaquo;</a></span></div>'+baListHTML(L,8)); }; }
{ const _ri127=routeInner; routeInner=function(){ const h=location.hash||'#/'; const p=h.replace(/^#\/?/,'').split('#')[0].split('/').map(dec); if(p[0]==='rooting'){ if(!QUIET) window.scrollTo(0,0); renderRooting(p[1], p[2]); return; } _ri127(); }; }
/* patch128 (2026-11-07, Jamo: "Add average yards per play in the college football and NFL hubs. Include it in a live
   game."): yards per play = total yards / offensive plays (passes + runs; in college a sack already counts as a run).
   ESPN's live college feed has no yards-per-play stat, so it is worked out here. Season numbers come from the box
   scores of finished games (a game in progress is left out, so the live card can compare today with the season).
   1. Live: a "Yards per play" strip on the game page's live card (so far, the team's season average as a tick, plays
      run), a worked-out row with the season average in the game-day screen's Team stats, and YPP on the jumbotron rows.
   2. Team page: a Yards per play card under the Season stats tiles (gained, allowed, net, FBS ranks, game by game);
      follows the All games / vs P4 only switch.
   3. Rankings > Yards per play (#/rankings/ypp/net|off|def): every FBS team. */
function yp128Plays(ts){ ts=ts||{}; return bfrac(ts.completionAttempts)[1]+bnum(ts.rushingAttempts); }
function yp128Of(ts){ const p=yp128Plays(ts); return p?bnum((ts||{}).totalYards)/p:null; }
function yp128Season(name, p4){ const o={g:0,yds:0,plays:0,aYds:0,aPlays:0,games:[]};
  (BOX_BY_TEAM[name]||[]).forEach(b=>{ const side=boxSide(b,name); if(!side) return; const gm=GAME_BY_KEY[b.key]; if(gm&&gm.live) return; const oppN=side==='H'?b.away:b.home; if(p4&&!isP4T(oppN)) return;
    const opp=side==='H'?'A':'H'; const ts=b.team[side]||{}, os=b.team[opp]||{}; const p=yp128Plays(ts), ap=yp128Plays(os); if(!p||!ap||(!ts.totalYards&&!os.totalYards)) return;
    o.g++; o.yds+=bnum(ts.totalYards); o.plays+=p; o.aYds+=bnum(os.totalYards); o.aPlays+=ap;
    o.games.push({opp:oppN, home:side==='H', date:b.date||(gm&&gm.date)||'', id:gm&&gm.id, off:bnum(ts.totalYards)/p, def:bnum(os.totalYards)/ap, p}); });
  o.off=o.plays?o.yds/o.plays:null; o.def=o.aPlays?o.aYds/o.aPlays:null; o.net=(o.off!=null&&o.def!=null)?o.off-o.def:null; o.ppg=o.g?o.plays/o.g:null;
  o.games.sort((x,y)=>String(x.date).localeCompare(String(y.date))); return o; }
const YP128_ALL={}, YP128_AT={};
function yp128All(p4){ const ck=p4?'p4':'all'; if(YP128_ALL[ck]&&Date.now()-YP128_AT[ck]<4000) return YP128_ALL[ck]; const m={}; FBS.forEach(t=>{ m[t.name]=yp128Season(t.name, p4); }); const L=Object.keys(m).filter(k=>m[k].g);
  const rk=(k,low)=>{ L.forEach(x=>{ const v=m[x][k]; m[x][k+'R']=v==null?null:1+L.filter(y=>m[y][k]!=null&&(low?m[y][k]<v:m[y][k]>v)).length; }); };
  rk('off'); rk('def',1); rk('net'); YP128_AT[ck]=Date.now(); return YP128_ALL[ck]={m, n:L.length}; }
const yp128Ord=n=>n+(n%100>=11&&n%100<=13?'th':({1:'st',2:'nd',3:'rd'})[n%10]||'th');
/* the live card strip: this game so far, the team's season average as a tick on the bar */
function yp128LiveHTML(g){ const j=LIVE.sum[g.id]; if(!j||!j.teams||j.teams.length<2) return ''; const A=j.teams.find(x=>x.ha==='away'), H=j.teams.find(x=>x.ha==='home'); if(!A||!H) return '';
  const a=team(g.away), h=team(g.home); const [ca,ch]=pairColors(a,h);
  const R=[[a,A.stats||{},ca],[h,H.stats||{},ch]].map(([t,s,c])=>{ const p=yp128Plays(s); const S=yp128Season(t.name); return {t,c,p,v:p?bnum(s.totalYards)/p:null,avg:S.off,g:S.g}; });
  if(!R.some(r=>r.p)) return ''; const max=Math.max(8, ...R.map(r=>Math.max(r.v||0, r.avg||0)))*1.08;
  const row=r=>{ const d=(r.v!=null&&r.avg!=null)?(Math.round(r.v*10)-Math.round(r.avg*10))/10:null; const lg=logoOf(r.t);
    return '<div class="yp128-r" style="--tc:'+r.c+'"><span class="yp128-t">'+(lg?'<img src="'+lg.icon+'" alt="">':'')+'<b>'+esc(tshort(r.t.name))+'</b></span><b class="yp128-v">'+(r.v==null?'—':num1(r.v))+'</b>'
      +'<span class="yp128-bar" aria-hidden="true"><i style="width:'+(r.v?Math.min(100,100*r.v/max).toFixed(1):0)+'%"></i>'+(r.avg!=null?'<u style="left:'+Math.min(100,100*r.avg/max).toFixed(1)+'%"></u>':'')+'</span>'
      +'<span class="yp128-s">'+(r.avg!=null?'season '+num1(r.avg)+(d!=null&&Math.abs(d)>=0.05?' <em class="'+(d>0?'pos':'neg')+'">'+(d>0?'▲':'▼')+num1(Math.abs(d))+'</em>':''):'no season average yet')+'<span class="dim"> · '+r.p+' play'+(r.p===1?'':'s')+'</span></span></div>'; };
  return '<div class="yp128"><div class="yp128-h"><span>Yards per play</span><em>'+(g.live?'so far':'final')+'</em></div>'+R.map(row).join('')
    +'<div class="mini dim yp128-n">Total yards ÷ offensive plays (passes and runs). The tick on each bar is the team’s season average'+(g.live?' before today':'')+'.</div></div>'; }
/* team page card, under the Season stats tiles */
function yp128TeamHTML(name, p4){ const fbs=T[name]&&T[name].level==='FBS'; const all=yp128All(!!p4); const S=(fbs&&all.m[name])||yp128Season(name, p4); if(!S.g) return ''; const n=all.n;
  const rk=r=>(fbs&&r)?yp128Ord(r)+' of '+n+' FBS':''; const sep=(x,y)=>x&&y?x+' · '+y:(x||y);
  const tiles='<div class="grid g3 yp128-tiles">'+tile('Gained', num1(S.off), sep(rk(S.offR), S.ppg?Math.round(S.ppg)+' plays a game':''))+tile('Allowed', num1(S.def), sep(rk(S.defR),'fewer is better'))+tile('Net', sgn(S.net), rk(S.netR)||'gained minus allowed')+'</div>';
  const gr=S.games.slice().reverse().map(x=>{ const net=x.off-x.def; return '<tr'+(x.id?' class="click" data-href="#/game/'+enc(x.id)+'"':'')+'><td>'+(x.home?'vs ':'at ')+esc(tshort(x.opp))+'</td><td class="r">'+num1(x.off)+'</td><td class="r">'+num1(x.def)+'</td><td class="r '+(net>0.05?'pos':net<-0.05?'neg':'')+'">'+sgn(net)+'</td></tr>'; }).join('');
  return '<div id="s-ypp" class="sec"><h2>Yards per play'+(p4?' vs P4':'')+'</h2><span class="muted">'+S.g+' game'+(S.g>1?'s':'')+' · total yards ÷ plays</span><a class="yp128-all" href="#/rankings/ypp">All FBS teams ›</a></div><div class="card yp128-card"><div class="bd">'+tiles
    +'<details class="yp128-gd"><summary>Game by game</summary><table class="tbl yp128-gt"><thead><tr><th>Opponent</th><th class="r">Gained</th><th class="r">Allowed</th><th class="r">Net</th></tr></thead><tbody>'+gr+'</tbody></table></details>'
    +'<div class="mini dim" style="margin-top:6px">Total yards ÷ offensive plays (passes and runs; a sack counts as a run in college), from ESPN box scores. Newest game first.</div></div></div>'; }
/* Rankings > Yards per play */
function yp128PageHTML(sort){ sort=['net','off','def'].indexOf(sort)>=0?sort:'net'; const all=yp128All(false); const rows=FBS.map(t=>({t, s:all.m[t.name]})).filter(r=>r.s&&r.s.g);
  rows.sort((x,y)=>sort==='def'?x.s.def-y.s.def:y.s[sort]-x.s[sort]); const fav=SETTINGS.fav||'BYU';
  const cell=(v,r,fmt,b)=>'<td class="r">'+(v==null?'<span class="dim">—</span>':(b?'<b>':'')+fmt(v)+(b?'</b>':'')+' <span class="dim yp128-rk">'+r+'</span>')+'</td>';
  const segs=[['net','Net'],['off','Offense'],['def','Defense']];
  let h='<div class="toolbar"><div class="seg">'+segs.map(k=>'<a href="#/rankings/ypp/'+k[0]+'" class="'+(sort===k[0]?'on':'')+'">'+k[1]+'</a>').join('')+'</div></div>';
  h+='<div class="tblwrap"><table class="tbl"><thead><tr><th class="rk">#</th><th>Team</th><th>Conf</th><th>Record</th><th class="r">Gained / play</th><th class="r">Allowed / play</th><th class="r">Net / play</th><th class="r">Plays / g</th></tr></thead><tbody>'
    +rows.map((r,i)=>'<tr class="click'+(r.t.name===fav?' hl':'')+'" data-href="#/team/'+enc(r.t.name)+'"><td class="rk num">'+(i+1)+'</td><td>'+chip(r.t.name,{norank:true})+'</td><td class="muted">'+esc(r.t.conf)+'</td><td>'+recStr(r.t.name)+'</td>'
      +cell(r.s.off,r.s.offR,num1,sort==='off')+cell(r.s.def,r.s.defR,num1,sort==='def')+cell(r.s.net,r.s.netR,sgn,sort==='net')+'<td class="r muted">'+Math.round(r.s.ppg)+'</td></tr>').join('')+'</tbody></table></div>'
    +'<div class="mini" style="margin-top:8px">'+rows.length+' FBS teams. Small gray numbers are each team’s rank in that column. Net is yards gained per play minus yards allowed per play. Every game counts, FCS opponents included (Rankings › P4 games only has the Power 4 version). From ESPN box scores of finished games.</div>';
  return h; }
/* Game day “now” strip (2026-11-24): situation · last play · hub win % under the jumbotron; TV mode cycles focus panels */
function gdNowHTML(g){ if(!g) return ''; const a=team(g.away), h=team(g.home);
  const us=[g.home,g.away].indexOf('BYU')>=0?'BYU':(SETTINGS.fav&&[g.home,g.away].indexOf(SETTINGS.fav)>=0?SETTINGS.fav:g.home);
  const pUs=gd2WinUs(g,us); const winPct=pUs==null?null:Math.round(pUs*100);
  const C=typeof jfClock==='function'?jfClock(g):{per:g.clk||'', clk:''};
  const sit=g.live?(esc(C.per)+(C.clk?' '+esc(C.clk):'')+(g.dd?' · '+esc(g.dd):'')+(g.pos?' · '+(g.pos==='home'?esc(tshort(h.name)):esc(tshort(a.name)))+' ball':''))
    :(g.played?'Final':esc(fmtDate(g.date,true))+' · '+esc(kick(g)));
  const last=g.live&&g.last?g.last:(LIVE.sum[g.id]&&LIVE.sum[g.id].drive&&(LIVE.sum[g.id].drive.plays||[]).slice(-1)[0])||'';
  const chips=[];
  if(g.live) chips.push('<span class="chip live"><span class="pill-live">LIVE</span> '+esc(C.per)+(C.clk?' '+esc(C.clk):'')+'</span>');
  else if(g.played) chips.push('<span class="chip">Final</span>');
  else chips.push('<span class="chip">'+esc(fmtDate(g.date,true))+' · '+esc(kick(g))+'</span>');
  if(g.live&&g.dd) chips.push('<span class="chip">'+esc(g.dd)+(g.pos?' · '+(g.pos==='home'?esc(tshort(h.name)):esc(tshort(a.name)))+' ball':'')+'</span>');
  if(g.live&&g.rz) chips.push('<span class="chip rz">Red zone</span>');
  if(g.played){ const won=(us===g.home?g.hs:g.as)>(us===g.home?g.as:g.hs); chips.push('<span class="chip win">'+esc(tshort(us))+' '+(won?'won':'lost')+'</span>'); }
  else if(winPct!=null) chips.push('<span class="chip win">Hub: '+esc(tshort(us))+' '+winPct+'%</span>');
  if(last) chips.push('<span class="chip">'+esc(String(last).slice(0,72))+'</span>');
  const playTxt=last?String(last).slice(0,90):(g.live?'Waiting on the next play…':g.played?'Final':'Kickoff still ahead');
  const winTxt=g.played?((us===g.home?g.hs:g.as)>(us===g.home?g.as:g.hs)?esc(tshort(us))+' won':esc(tshort(us))+' lost'):(winPct==null?'—':esc(tshort(us))+' '+winPct+'% to win');
  const panels=[
    '<div class="gd-now-panel on" data-k="sit"><span>'+sit+'</span><small>Situation</small></div>',
    '<div class="gd-now-panel" data-k="play"><span>'+esc(playTxt)+'</span><small>Last play</small></div>',
    '<div class="gd-now-panel" data-k="win"><span>'+winTxt+'</span><small>'+(g.played?'Final':'Hub win chance')+'</small></div>'
  ];
  return '<div class="gd-now" role="status"><div class="gd-now-focus">'+panels.join('')+'</div><div class="gd-now-chips">'+chips.join('')+'</div></div>'; }
{ const _gdNow=renderGameday; renderGameday=function(id){ _gdNow(id); if(gd2RpRoute()) return; const m=(location.hash||'').match(/^#\/gameday\/([^\/#?]+)/); let g=(id&&gd2Game(id))||(m&&gd2Game(dec(m[1]))); if(!g) return; const jt=view.querySelector('.jt'); if(jt&&(g.home==='BYU'||g.away==='BYU')) jt.classList.add('byu-floor'); if(view.querySelector('.gd-now')) return; if(jt) jt.insertAdjacentHTML('afterend', gdNowHTML(g)); else { const hero=view.querySelector('.gd2,.gd-hero'); if(hero) hero.insertAdjacentHTML('afterend', gdNowHTML(g)); } }; }
/* Playbooks (2026-11-25): offense and defense from the box scores, plus how the season has actually gone.
   A sack counts as a rush play in the college box score, same as the yards-per-play card. Nothing here is a called play. */
function playPack(name, p4){ const o={g:0,rushY:0,passY:0,rushA:0,passA:0,comp:0,td3:0,td3a:0,fd4:0,fd4a:0,aRushY:0,aPassY:0,aRushA:0,aPassA:0,opp3:0,opp3a:0,opp4:0,opp4a:0,sacks:0,tfl:0,ints:0,to:0,take:0,yds:0,aYds:0,games:[]};
  (BOX_BY_TEAM[name]||[]).forEach(b=>{ const side=boxSide(b,name); if(!side) return; const oppN=side==='H'?b.away:b.home; if(p4&&!isP4T(oppN)) return; const opp=side==='H'?'A':'H'; const ts=b.team[side]||{}, os=b.team[opp]||{}; if(!ts.totalYards&&!os.totalYards) return;
    const att=bfrac(ts.completionAttempts), oatt=bfrac(os.completionAttempts); o.g++; o.rushY+=bnum(ts.rushingYards); o.passY+=bnum(ts.netPassingYards); o.rushA+=bnum(ts.rushingAttempts); o.passA+=att[1]; o.comp+=att[0]; o.yds+=bnum(ts.totalYards); o.aYds+=bnum(os.totalYards);
    o.aRushY+=bnum(os.rushingYards); o.aPassY+=bnum(os.netPassingYards); o.aRushA+=bnum(os.rushingAttempts); o.aPassA+=oatt[1]; const t3=bfrac(ts.thirdDownEff), f4=bfrac(ts.fourthDownEff), ot3=bfrac(os.thirdDownEff), of4=bfrac(os.fourthDownEff);
    o.td3+=t3[0]; o.td3a+=t3[1]; o.fd4+=f4[0]; o.fd4a+=f4[1]; o.opp3+=ot3[0]; o.opp3a+=ot3[1]; o.opp4+=of4[0]; o.opp4a+=of4[1]; o.to+=bnum(ts.turnovers); o.take+=bnum(os.turnovers); const d=sideDef(b,side); o.sacks+=d.sacks; o.tfl+=d.tfl; o.ints+=d.ints;
    const gm=GAME_BY_KEY[b.key]; o.games.push({opp:oppN, home:side==='H', id:gm&&gm.id, yds:bnum(ts.totalYards), ay:bnum(os.totalYards), pf:gm&&gm.played?(side==='H'?gm.hs:gm.as):null, pa:gm&&gm.played?(side==='H'?gm.as:gm.hs):null}); });
  return o; }
function pbVal(e, lab){ const i=(BOXL[e.cat]||[]).indexOf(lab); return i<0?0:e.s[i]; }
function pbPct(n, d){ return d?Math.round(100*n/d):null; }
function pbNum(n){ const x=Math.round(n*10)/10; return Math.abs(x-Math.round(x))<0.001?String(Math.round(x)):x.toFixed(1); }
function pbSacks(n){ return n?(', '+pbNum(n)+' sack'+(n===1?'':'s')):''; }
function pbChip(k, v){ return '<span><b>'+esc(String(v))+'</b> '+esc(k)+'</span>'; }
function pbRows(name, list){ return list.filter(Boolean).map(x=>'<div class="pb-row"><div><b>'+playerLink(name, x.n)+'</b><div class="mini">'+esc(x.line)+'</div>'+(x.pct==null?'':'<div class="pb-bar"><b style="width:'+Math.max(6, Math.min(100, x.pct))+'%"></b></div>')+'</div><span class="pb-pct">'+(x.pct==null?'':x.pct+'%')+'</span></div>').join(''); }
function playbooksHTML(name){ const t=T[name]; if(!t||t.other) return ''; const p4=!!(STATS_P4&&t.level==='FBS'); const pk=playPack(name, p4); if(!pk.g) return ''; const sb=seasonBox(name, p4); const calls=pk.rushA+pk.passA; const rushP=pbPct(pk.rushA, calls); const passP=calls?100-rushP:null; const col=uiColor(t);
  const rk=k=>{ const e=t.level==='FBS'?statRkOf(name,k,p4):null; return e?myOrd(e.r):''; };
  const ident=rushP==null?'':(rushP>=58?'They run it more than they throw it.':rushP<=40?'They throw it more than they run it.':'The call sheet is close to even, run and pass.');
  const rushers=Object.values(sb.players).filter(e=>e.cat==='rushing'&&pbVal(e,'YDS')>0).sort((a,b)=>pbVal(b,'YDS')-pbVal(a,'YDS'));
  const recs=Object.values(sb.players).filter(e=>e.cat==='receiving'&&pbVal(e,'YDS')>0).sort((a,b)=>pbVal(b,'YDS')-pbVal(a,'YDS'));
  const qbs=Object.values(sb.players).filter(e=>e.cat==='passing'&&pbVal(e,'YDS')>0).sort((a,b)=>pbVal(b,'YDS')-pbVal(a,'YDS'));
  const rushSum=rushers.reduce((n,e)=>n+pbVal(e,'YDS'),0), recSum=recs.reduce((n,e)=>n+pbVal(e,'YDS'),0);
  const offRows=pbRows(name, qbs.slice(0,1).map(e=>{ const att=(BOXL.passing||[]).indexOf('C/ATT'); const comp=att<0?0:e.s[att], tries=att<0?0:e.den[att]; return {n:e.n, pct:null, line:comp+'/'+tries+', '+Math.round(pbVal(e,'YDS'))+' yds, '+pbVal(e,'TD')+' TD, '+pbVal(e,'INT')+' INT'}; }).concat(rushers.slice(0,3).map(e=>({n:e.n, pct:pbPct(pbVal(e,'YDS'), rushSum), line:pbVal(e,'CAR')+' car, '+Math.round(pbVal(e,'YDS'))+' yds, '+pbVal(e,'TD')+' TD'}))).concat(recs.slice(0,3).map(e=>({n:e.n, pct:pbPct(pbVal(e,'YDS'), recSum), line:pbVal(e,'REC')+' rec, '+Math.round(pbVal(e,'YDS'))+' yds, '+pbVal(e,'TD')+' TD'}))));
  const tacklers=Object.values(sb.players).filter(e=>e.cat==='defensive'&&pbVal(e,'TOT')>0).sort((a,b)=>pbVal(b,'TOT')-pbVal(a,'TOT'));
  const tkSum=tacklers.reduce((n,e)=>n+pbVal(e,'TOT'),0);
  const ints=Object.values(sb.players).filter(e=>e.cat==='interceptions'&&pbVal(e,'INT')>0).sort((a,b)=>pbVal(b,'INT')-pbVal(a,'INT'));
  const defRows=pbRows(name, tacklers.slice(0,4).map(e=>({n:e.n, pct:pbPct(pbVal(e,'TOT'), tkSum), line:pbNum(pbVal(e,'TOT'))+' tackles'+pbSacks(pbVal(e,'SACKS'))+(pbVal(e,'TFL')?', '+pbNum(pbVal(e,'TFL'))+' TFL':'')})).concat(ints.slice(0,2).map(e=>({n:e.n, pct:null, line:pbNum(pbVal(e,'INT'))+' INT'+(pbVal(e,'TD')?', '+pbNum(pbVal(e,'TD'))+' TD':'')}))));
  const rRun=rk('aRush'), rPass=rk('aPass'); let did=''; if(rRun&&rPass){ const er=statRkOf(name,'aRush',p4).r, ep=statRkOf(name,'aPass',p4).r; did=er+20<ep?'Stronger against the run than the pass.':ep+20<er?'Stronger against the pass than the run.':'About even against the run and the pass.'; }
  const aCalls=pk.aRushA+pk.aPassA; const aRushP=pbPct(pk.aRushA, aCalls);
  const off='<div class="pbk" style="--pb:'+col+'"><div class="hd"><h3>Offense playbook</h3><span class="mini">'+(p4?'vs Power 4 · ':'')+pk.g+' game'+(pk.g>1?'s':'')+'</span></div><div class="bd"><p class="pb-id">'+esc(ident)+(rushP!=null?' '+rushP+'% of plays are runs, '+passP+'% are passes.':'')+'</p>'+(rushP!=null?'<div class="pb-split" aria-hidden="true"><i class="run" style="width:'+rushP+'%"></i><i class="pass" style="width:'+passP+'%"></i></div><div class="pb-leg"><span>Run '+rushP+'%</span><span>Pass '+passP+'%</span></div>':'')+offRows+'<div class="pb-chips">'+[pk.td3a?pbChip('3rd down', pk.td3+'/'+pk.td3a):'', pk.fd4a?pbChip('4th down', pk.fd4+'/'+pk.fd4a):'', rk('ypp')?pbChip('yards per play', rk('ypp')):'', rk('ppg')?pbChip('scoring', rk('ppg')):''].filter(Boolean).join('')+'</div><div class="mini dim" style="margin-top:8px">Shares are of the rushing or receiving yards in the box score. A sack counts as a rush play.</div></div></div>';
  const def='<div class="pbk pbk-def"><div class="hd"><h3>Defense playbook</h3><span class="mini">'+pbNum(pk.sacks)+' sacks · '+pbNum(pk.tfl)+' TFL</span></div><div class="bd"><p class="pb-id">'+esc(did||'Built from what opponents have been able to do.')+(aRushP!=null?' Opponents have run it on '+aRushP+'% of their plays.':'')+'</p>'+(aRushP!=null?'<div class="pb-split" aria-hidden="true"><i class="run" style="width:'+aRushP+'%"></i><i class="pass" style="width:'+(100-aRushP)+'%"></i></div><div class="pb-leg"><span>Run '+aRushP+'%</span><span>Pass '+(100-aRushP)+'%</span></div>':'')+defRows+'<div class="pb-chips">'+[pk.opp3a?pbChip('opp. 3rd down', pk.opp3+'/'+pk.opp3a):'', pk.take?pbChip('takeaways', pk.take):'', rk('papg')?pbChip('points allowed', rk('papg')):'', rk('aYpp')?pbChip('yards per play allowed', rk('aYpp')):''].filter(Boolean).join('')+'</div></div></div>';
  const played=(stats(name).played||[]).filter(g=>!p4||isP4T(g.home===name?g.away:g.home));
  const bag=(pred)=>{ let w=0,l=0,pf=0,pa=0,n=0; played.forEach(g=>{ if(pred&&!pred(g)) return; const home=g.home===name; const a=home?g.hs:g.as, b=home?g.as:g.hs; n++; pf+=a; pa+=b; if(a>b) w++; else l++; }); return {n,w,l,pf,pa}; };
  const home=bag(g=>g.home===name&&!g.neutral), road=bag(g=>g.away===name&&!g.neutral), close=bag(g=>Math.abs(g.hs-g.as)<=8), boom=bag(g=>{ const home=g.home===name; return (home?g.hs:g.as)>=30; });
  const big=pk.games.filter(g=>g.pf!=null&&g.yds>=450), stingy=pk.games.filter(g=>g.pf!=null&&g.ay<=275);
  const shape='<div class="pb-shape"><div class="hd"><h3>How the games have gone</h3><span class="mini">'+(p4?'Power 4 games only':'from the results')+'</span></div><div class="bd"><div class="grid g4">'+tile('Home', home.n?home.w+'-'+home.l:'—', home.n?num1(home.pf/home.n)+' scored, '+num1(home.pa/home.n)+' allowed':'')+tile('Road', road.n?road.w+'-'+road.l:'—', road.n?num1(road.pf/road.n)+' scored, '+num1(road.pa/road.n)+' allowed':'')+tile('One-score', close.n?close.w+'-'+close.l:'—', 'decided by 8 or fewer')+tile('When they score 30+', boom.n?boom.w+'-'+boom.l:'—', boom.n?boom.n+' game'+(boom.n>1?'s':''):'none yet')+'</div><div class="pb-chips" style="margin-top:12px">'+pbChip('450-yard days', big.length?(big.filter(g=>g.pf>g.pa).length+'-'+(big.length-big.filter(g=>g.pf>g.pa).length)):'0')+pbChip('held under 275 yards', stingy.length?stingy.filter(g=>g.pf>g.pa).length+'-'+(stingy.length-stingy.filter(g=>g.pf>g.pa).length):'0')+'</div><div class="mini dim" style="margin-top:8px">450-yard days and the yards they allowed come from the box scores. The records next to them are wins and losses in those games.</div></div></div>';
  return '<div class="pbk-grid">'+off+def+'</div>'+shape; }
function gamePlaybooksHTML(g){ if(!g) return ''; const a=team(g.away), h=team(g.home); if(!a||!h||a.other||h.other||a.tbd||h.tbd) return '';
  const bit=n=>{ const pk=playPack(n, false); const calls=pk.rushA+pk.passA; if(!pk.g||!calls) return ''; const rp=pbPct(pk.rushA, calls); return '<a class="pbk-mini" href="#/team/'+enc(n)+'#s-analytics"><b>'+esc(tshort(n))+'</b><span>'+rp+'% run · '+(100-rp)+'% pass</span><span class="dim">'+pk.g+' games · open the playbook</span></a>'; };
  const A=bit(a.name), H=bit(h.name); if(!A&&!H) return ''; return '<div class="pbk-vs"><span class="pbk-k">Playbooks</span>'+A+H+'</div>'; }
if(!document.getElementById('pbk-css')){ const st=document.createElement('style'); st.id='pbk-css'; st.textContent=''
  +'.pbk-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:12px 0}'
  +'.pbk,.pb-shape{border:1px solid var(--line);border-radius:18px;background:var(--surface);box-shadow:inset 0 1px 0 rgba(255,255,255,.05),0 18px 36px -26px rgba(0,0,0,.75)}'
  +'.pbk .hd,.pb-shape .hd{display:flex;justify-content:space-between;gap:8px;align-items:baseline;padding:14px 14px 0}'
  +'.pbk .hd h3,.pb-shape .hd h3{margin:0;font-size:16px}'
  +'.pbk .bd,.pb-shape .bd{padding:10px 14px 14px}'
  +'.pb-id{margin:0 0 10px;font-size:14.5px;line-height:1.45}'
  +'.pb-split{display:flex;height:12px;border-radius:99px;overflow:hidden;background:var(--surface-3)}'
  +'.pb-split i.run{background:var(--pb,#1f6feb)}.pbk-def .pb-split i.run{background:#c24545}'
  +'.pb-split i.pass{background:color-mix(in srgb,var(--pb,#1f6feb) 42%,#9ec0ff)}.pbk-def .pb-split i.pass{background:#6d8cae}'
  +'.pb-leg{display:flex;justify-content:space-between;margin-top:4px;font-size:12px;color:var(--ink-2)}'
  +'.pb-row{display:grid;grid-template-columns:minmax(0,1fr) 44px;gap:8px;align-items:center;margin-top:10px}'
  +'.pb-bar{height:6px;border-radius:99px;background:var(--surface-3);overflow:hidden;margin-top:4px}'
  +'.pb-bar b{display:block;height:100%;border-radius:99px;background:var(--pb,#1f6feb)}.pbk-def .pb-bar b{background:#c24545}'
  +'.pb-pct{font-variant-numeric:tabular-nums;font-weight:700;text-align:right}'
  +'.pb-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}'
  +'.pb-chips span{font-size:12px;padding:4px 8px;border-radius:999px;background:var(--surface-2);border:1px solid var(--line)}'
  /* 11-28 (Jamo: "Fix the playbook alignment"): the label on its own line and the two teams side by side in equal cards, the way
     the NFL game page has it. It was a wrapping row: on a phone the label sat beside the first card and the second card
     dropped underneath at a different width. One team with numbers gets the full row. */
  +'.pbk-vs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0;max-width:760px}'
  +'.pbk-k{grid-column:1/-1;font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--ink-3)}'
  +'.pbk-mini{display:flex;flex-direction:column;gap:3px;min-width:0;padding:12px 14px;border-radius:14px;border:1px solid var(--line);background:var(--surface);color:inherit;text-decoration:none}'
  +'.pbk-mini:only-of-type{grid-column:1/-1}'
  +'.pbk-mini b{font-size:15px}.pbk-mini span{font-size:13.5px;line-height:1.3;color:var(--ink-2)}.pbk-mini .dim{font-size:12.5px;color:var(--ink-3)}'
  +'@media (max-width:760px){.pbk-grid{grid-template-columns:1fr}}';
  document.head.appendChild(st); }
{ const _pbTeam=renderTeam; renderTeam=function(name){ _pbTeam(name); if(view.querySelector('.pbk-grid')) return; const slot=view.querySelector('#s-analytics'); const html=playbooksHTML(norm(name)); if(slot&&html) slot.insertAdjacentHTML('afterend', html); }; }
{ const _pbGame=renderGame; renderGame=function(id){ _pbGame(id); if(view.querySelector('.pbk-vs')) return; const g=GI[id]; const html=g?gamePlaybooksHTML(g):''; const h=view.querySelector('.ghead'); if(h&&html) h.insertAdjacentHTML('afterend', html); }; }
/* BYU football depth (2026-11-25): a stacked deck under the team header, and a second "floor" under the Game day board */
if(!document.getElementById('byu-depth-css')){ const st=document.createElement('style'); st.id='byu-depth-css'; st.textContent=''
  +'html body .thead.byu-deep{overflow:hidden;background:linear-gradient(165deg,#003da5 0%,#002e5d 42%,#04101f 100%);color:#fff;border-color:rgba(255,255,255,.16);'
  +'box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 22px 40px -22px rgba(0,0,0,.75)}'/* 12-10: the hard "stacked deck" layers read as a stray strip on phones (Jamo: "Clean this up"); one soft shadow now */
  +'html body .thead.byu-deep .ttl h1,html body .thead.byu-deep .eyebrow,html body .thead.byu-deep .meta{color:#fff}'
  +'html body .thead.byu-deep .meta,html body .thead.byu-deep .eyebrow{color:#c9d7ee}'
  +'html body .thead.byu-deep .ranks .rb{background:rgba(0,0,0,.28);border-color:rgba(255,255,255,.16);color:#fff}'
  +'html body .thead.byu-deep .ranks .rb .k{color:#b7c6e0}'
  +'.byu-depth{position:relative;margin:16px 0 20px}/* 12-08: room for the stacked card behind it (it hangs ~28px below), so it no longer covers the Offseason strip */'
  +'.byu-stack{display:none}'
  +'.byu-face{position:relative;padding:16px 16px 14px;border-radius:20px;color:#fff;background:linear-gradient(180deg,rgba(10,28,58,.96),rgba(5,12,24,.96));border:1px solid rgba(255,255,255,.14);box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 22px 40px -24px rgba(0,0,0,.8)}'
  +'.byu-k{font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#9eb6de}'
  +'.byu-plates{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:10px}'
  +'.byu-p{padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1)}'
  +'.byu-p span{display:block;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#9eb6de}'
  +'.byu-p b{display:block;margin-top:2px;font-family:var(--disp);font-size:26px;font-weight:800;letter-spacing:-.03em;line-height:1.05}'
  +'.byu-p small{display:block;margin-top:3px;font-size:12px;color:#c5d2e8}'
  +'.byu-next{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 12px;margin-top:12px;padding:10px 12px;border-radius:14px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.1);color:#fff}'
  +'.byu-next .k{font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#fcd56b}'
  +'.byu-next b{font-size:16px}'
  +'.byu-next span:last-child{color:#c5d2e8;font-size:13px}'
  +'html body .ghead.byu-deep{overflow:visible;box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 16px 0 -8px rgba(0,30,70,.45),0 34px 0 -14px rgba(0,12,32,.35),0 48px 40px -26px rgba(0,0,0,.65)}'
  +'.jt.byu-floor{box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 18px 0 -8px rgba(0,30,70,.5),0 36px 0 -16px rgba(0,12,32,.38),0 52px 44px -28px rgba(0,0,0,.7)}'
  +'@media (max-width:720px){.byu-plates{grid-template-columns:1fr 1fr}.byu-p b{font-size:22px}}';
  document.head.appendChild(st); }
function byuDepthHTML(){ const name='BYU'; const t=T[name]; if(!t) return ''; const s=stats(name);
  const nxt=s.upcoming&&s.upcoming[0]; const g=nxt&&nxt.g; const opp=g&&team(g.home===name?g.away:g.home); const home=g&&g.home===name; const p=g&&typeof proj==='function'?proj(g):null; const pw=p?(home?p.pHome:p.pAway):null;
  const close=(s.played||[]).filter(x=>Math.abs((x.hs||0)-(x.as||0))<=8); const cw=close.filter(x=>(x.home===name?x.hs-x.as:x.as-x.hs)>0).length;
  const plates=[['Record',s.w+'-'+s.l,s.cw+'-'+s.cl+' in the Big 12'],['Power',num1(t.rating),'points vs. an average FBS team']/* 12-08: was AP + CFP, already in the header chips */,['Points',s.gp?num1(s.pf/s.gp):'—',s.gp?'allow '+num1(s.pa/s.gp)+' a game':''],['One-score',close.length?cw+'-'+(close.length-cw):'—','decided by 8 or fewer']];
  const next=g&&opp?'<a class="byu-next" href="#/gameday/'+enc(g.id)+'"><span class="k">'+(g.live?'Live now':'Next')+'</span><b>'+(g.neutral?'vs ':home?'vs ':'at ')+esc(tshort(opp.name))+'</b><span>'+esc(fmtDate(g.date,true))+' · '+esc(kick(g))+(g.tv?' · '+esc(tvShort(g.tv)):'')+(g.spread!=null?' · '+esc(spreadStr(g,{short:true})):'')+(pw!=null?' · hub '+Math.round(pw*100)+'%':'')+'</span></a>':'';
  return '<section class="byu-depth" aria-label="BYU at a glance"><div class="byu-stack" aria-hidden="true"></div><div class="byu-face"><div class="byu-k">Cougar football</div><div class="byu-plates">'+plates.map(x=>'<div class="byu-p"><span>'+x[0]+'</span><b>'+esc(String(x[1]))+'</b><small>'+esc(x[2])+'</small></div>').join('')+'</div>'+next+'</div></section>'; }
{ const _byuTeam=renderTeam; renderTeam=function(name){ _byuTeam(name); if(norm(name)!=='BYU') return; const head=view.querySelector('.thead'); if(!head||view.querySelector('.byu-depth')) return; head.classList.add('byu-deep'); head.insertAdjacentHTML('afterend', byuDepthHTML()); }; }
{ const _byuGame=renderGame; renderGame=function(id){ _byuGame(id); const g=GI[id]; if(!g||(g.home!=='BYU'&&g.away!=='BYU')) return; const h=view.querySelector('.ghead'); if(h) h.classList.add('byu-deep'); }; }
/* as-of + about */
function asofBar(){ const el=$('#asof'); const played=G.filter(g=>g.played).length; const ageDays=Math.max(0,Math.round((new Date(todayStr)-new Date(AS_OF_DATE))/86400000)); el.innerHTML='<span><i class="dot '+(ageDays<=1?'ok':'warn')+'" title="'+(ageDays===0?'built today':ageDays===1?'built yesterday':'built '+ageDays+' days ago')+' · '+played+' finals · '+G.filter(g=>g.spread!=null).length+' games with lines"></i>Updated <b>'+esc(asOfDisp())+'</b> · times in '+tzInfo().name+' <a href="#/settings">change</a><span class="asof-x"> · '+played+' finals · '+G.filter(g=>g.spread!=null).length+' games with lines · '+Object.keys(DEPTH).filter(k=>DEPTH[k].depth&&DEPTH[k].depth.length).length+' depth charts</span>'+(ageDays>=2?' · <b class="stale">'+ageDays+' days old</b>':'')+'</span><button id="about">How the numbers work</button> <span id="livestamp"></span>'; $('#about').onclick=()=>{ const d=$('#dlg'); d.innerHTML=aboutHTML(); d.showModal(); $('#dlg-close').onclick=()=>d.close(); }; } asofBar();
/* ---------- BYU game day, livelier (2026-12-05, Jamo: "Apply the same game night upgrades to BYU game day") ----------
   The Jazz game-night pass brought over: fewer repeats (the "now" chip strip is for TV mode only), two team colors that can be
   told apart, a tale of the tape, players to watch as cards, both starting lineups as jersey badges, the all-time series from
   BYU's history file, and a banner in the winner's colors after the final. Injury skips in the lineup: BYU only from the
   verified list (house rule), the opponent from Covers' unofficial feed, and the note says which. */
function gdxLift(c){ const r=hexRgb(String(c)); if(!r||!isDarkMode()||lum(r)>0.03) return c; const m=mix(r,[255,255,255],0.3); return '#'+m.map(v=>('0'+Math.round(v).toString(16)).slice(-2)).join(''); }   /* a near-black team color would vanish on the dark page */
function gdxLast(n){ const w=String(n||'').trim().split(/\s+/); while(w.length>1&&/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(w[w.length-1])) w.pop(); return w[w.length-1]||''; }
function gdxBase(t){ if(t&&t.name==='BYU') return '#0062B8'; const c=hexRgb((t&&t.color)||''); return c?rgbHex(c):'#5B6573'; }   /* gd2Col lightens anything near BYU blue, which turned navy teams grey here */
function gdxPair(a, h, us){ let ca=gdxLift(gdxBase(a)), ch=gdxLift(gdxBase(h)); const x=hexRgb(String(ca)), y=hexRgb(String(ch)); const far=(p,q)=>p&&q&&Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])>=95;
  if(x&&y&&!far(x,y)){ const o=us===h.name?a:h, keep=hexRgb(String(o===a?ch:ca)); const alt=hexRgb(o.alt||''); let nc;
    if(alt&&lum(alt)>0.04&&lum(alt)<0.85&&far(alt,keep)) nc=o.alt;   /* the other team's second color, unless it is black, white or close too */
    else { const base=hexRgb(String(o===a?ca:ch)); const m=mix(base,[255,255,255],0.45); nc='#'+m.map(v=>('0'+Math.round(v).toString(16)).slice(-2)).join(''); }
    if(o===a) ca=nc; else ch=nc; }
  return [ca, ch]; }
function gdxInk(c){ const r=hexRgb(String(c)); return r&&lum(r)>0.45?'#111':'#fff'; }
function gdxForm(name){ return (teamGames[name]||[]).filter(g=>g.played).sort((x,y)=>x.date<y.date?-1:1).slice(-5).map(g=>{ const us=g.home===name?g.hs:g.as, th=g.home===name?g.as:g.hs; return us>th?'W':us<th?'L':'T'; }); }
function gdxTapeHTML(g, us){ const a=team(g.away), h=team(g.home); if(a.other||h.other||a.tbd||h.tbd) return ''; const [ca,ch]=gdxPair(a,h,us);
  const S=n=>{ const s=stats(n), P=playPack(n); const gp=s.w+s.l; return {s, P, gp, ppg:gp?s.pf/gp:null, opp:gp?s.pa/gp:null, ypg:P.g?P.yds/P.g:null, aypg:P.g?P.aYds/P.g:null, tom:P.g?(P.take-P.to)/P.g:null}; }; const A=S(a.name), H=S(h.name); if(!A.gp&&!H.gp) return '';
  const n1=v=>v==null?'—':(Math.round(v*10)/10).toFixed(1), sg=v=>v==null?'—':(v>0?'+':'')+(Math.round(v*10)/10).toFixed(1);
  const rk=t=>t.cfp?'No. '+t.cfp:t.ap?'No. '+t.ap:'NR'; const pr=t=>t.prank?'No. '+t.prank:'—'; const so=n=>{ const r=sorRank(n); return r?'No. '+r:'—'; };
  const fa=gdxForm(a.name), fh=gdxForm(h.name), fw=f=>f.length?f.filter(x=>x==='W').length/f.length:null;
  const rows=[['Record', recStr(a.name), recStr(h.name), A.gp?A.s.w/A.gp:null, H.gp?H.s.w/H.gp:null, 1],
    ['Conference', A.s.cw+'-'+A.s.cl, H.s.cw+'-'+H.s.cl, (A.s.cw+A.s.cl)?A.s.cw/(A.s.cw+A.s.cl):null, (H.s.cw+H.s.cl)?H.s.cw/(H.s.cw+H.s.cl):null, 1],
    ['Last 5', fa.join(''), fh.join(''), fw(fa), fw(fh), 1],
    ['Points per game', n1(A.ppg), n1(H.ppg), A.ppg, H.ppg, 1], ['Allowed per game', n1(A.opp), n1(H.opp), A.opp, H.opp, -1],
    ['Yards per game', n1(A.ypg), n1(H.ypg), A.ypg, H.ypg, 1], ['Yards allowed', n1(A.aypg), n1(H.aypg), A.aypg, H.aypg, -1],
    ['Turnover margin', sg(A.tom), sg(H.tom), A.tom, H.tom, 1],
    ['Ranking', rk(a), rk(h), a.cfp||a.ap?-(a.cfp||a.ap):-40, h.cfp||h.ap?-(h.cfp||h.ap):-40, 1],
    ['Power rating', pr(a), pr(h), a.prank?-a.prank:null, h.prank?-h.prank:null, 1], ['Strength of record', so(a.name), so(h.name), sorRank(a.name)?-sorRank(a.name):null, sorRank(h.name)?-sorRank(h.name):null, 1]];
  const bar=(va,vh,dir)=>{ if(va==null||vh==null||!dir) return '<div class="gt-bar none"></div>'; let X=dir<0?-va:va, Y=dir<0?-vh:vh; const lo=Math.min(X,Y), off=lo<0?-lo+1e-9:0; X+=off; Y+=off; const t=(X+Y)||1; const f=Math.max(8,Math.min(92,X/t*100));
    return '<div class="gt-bar"><i style="width:'+f.toFixed(1)+'%;background:'+ca+'"></i><i style="width:'+(100-f).toFixed(1)+'%;background:'+ch+'"></i></div>'; };
  const better=(va,vh,dir)=>va==null||vh==null||!dir||va===vh?'':((dir>0?va>vh:va<vh)?'a':'h');
  const form=s=>s.split('').map(x=>'<i class="gx-f '+(x==='W'?'w':x==='L'?'l':'')+'">'+x+'</i>').join('');
  const lg=t=>{ const l=logoOf(t); return l?'<img class="gt-li" src="'+l.icon+'" alt="">':''; };
  return '<section class="gt card" style="--ca:'+ca+';--ch:'+ch+'"><div class="gt-hd"><span>'+lg(a)+esc(tshort(a.name))+'</span><em>Tale of the tape</em><span>'+esc(tshort(h.name))+lg(h)+'</span></div>'
    +rows.map(r=>{ const b=better(r[3],r[4],r[5]); const v=(x,k)=>r[0]==='Last 5'?'<span class="gx-fr">'+form(x)+'</span>':esc(String(x)); return '<div class="gt-r"><b class="'+(b==='a'?'up':'')+'">'+v(r[1])+'</b><div class="gt-m"><em>'+esc(r[0])+'</em>'+bar(r[3],r[4],r[5])+'</div><b class="'+(b==='h'?'up':'')+'">'+v(r[2])+'</b></div>'; }).join('')+'</section>'; }
function gdxNo(name, pn){ const d=DEPTH[name]; if(!d||!d.depth) return ''; const k=dkey(pn); for(const p of d.depth) for(const x of (p.players||[])) if(x.n&&dkey(x.n)===k) return x.no||''; return ''; }
function gdxHurt(name, pn){ const k=dkey(pn); const F=INJF.teams&&INJF.teams[name];
  if(F){ const p=(F.players||[]).find(x=>dkey(x.name)===k); if(!p) return null; const c=p.cls||injCls(p.status); return {st:String(p.status||'').split(/\s+[-–]\s+/)[0], out:/^out/i.test(p.status||'')||c==='out', ver:1}; }
  if(name==='BYU') return null;   /* BYU: verified list only */
  const L=INJC_STALE?null:INJC[name]; const x=L&&L.find(y=>dkey(y.n)===k); return x?{st:x.st, out:/^out/i.test(x.st||''), ver:0}:null; }
function gdxWatchHTML(g, us){ const a=team(g.away), h=team(g.home); const [ca,ch]=gdxPair(a,h,us);
  const cards=[[a,ca],[h,ch]].flatMap(([t,c])=>{ if(t.other||t.tbd) return []; const sb=seasonBox(t.name); if(!sb.g) return [];
    const best=(cat,lab)=>{ const i=(BOXL[cat]||[]).indexOf(lab); if(i<0) return null; let b=null; Object.values(sb.players).forEach(e=>{ if(e.cat===cat&&(!b||e.s[i]>b.s[i])) b=e; }); return b?{e:b, v:b.s[i]}:null; };
    return [['passing','YDS','Passer','pass yds'],['rushing','YDS','Runner','rush yds'],['receiving','YDS','Receiver','rec yds'],['defensive','TOT','Tackler','tackles']].map(([cat,lab,role,unit])=>{ const x=best(cat,lab); if(!x||!x.v) return '';
      const no=gdxNo(t.name,x.e.n), hu=gdxHurt(t.name,x.e.n); const line=seasonStatLine(x.e).replace(/ · .*$/,'');
      return '<a class="gw gx" href="#/player/'+enc(t.name)+'/'+enc(x.e.n)+'" style="--tc:'+c+'"><span class="gw-face"><span class="gw-no">'+esc(no||role[0])+'</span></span><span class="gw-t"><span class="gw-n">'+esc(x.e.n)+'</span><span class="gw-sub">'+esc(tshort(t.name))+' · '+role+(hu?' · <i class="gw-q">'+esc(hu.st)+(hu.ver?'':' (unofficial)')+'</i>':'')+'</span></span><span class="gw-big"><b>'+Math.round(x.v).toLocaleString('en-US')+'</b><small>'+esc(unit.toUpperCase())+'</small></span><span class="gw-mini">'+esc(line)+'</span></a>'; }).filter(Boolean); });
  if(!cards.length) return ''; return '<div class="sec"><h2>Players to watch</h2><span class="muted">season leaders</span></div><div class="gw-grid">'+cards.join('')+'</div>'; }
const GDX_ORD={QB:1,RB:2,FB:3,'WR-X':4,WR1:4,'WR-Z':5,WR2:5,'WR-SL':6,'WR-H':6,'WR-F':6,'WR-Y':6,WR3:6,TE:7,LT:8,OL1:8,LG:9,OL2:9,C:10,OL3:10,RG:11,OL4:11,RT:12,OL5:12};
function gdxUnit(name, sec){ const d=DEPTH[name]; if(!d||!d.depth) return {list:[], subs:[]}; const used=new Set(), list=[], subs=[];
  d.depth.filter(p=>p.sec===sec).forEach(p=>{ let pick=null, skipped=null; for(const x of (p.players||[])){ if(!x.n||used.has(dkey(x.n))) continue; const hu=gdxHurt(name,x.n); if(hu&&hu.out){ if(!skipped) skipped={x,hu}; continue; } pick=x; break; }
    if(pick){ used.add(dkey(pick.n)); list.push({p:pick, pos:String(p.pos).replace(/^WR-?(SL|X|Z|H|F|Y|\d)?$/,'WR').replace(/^OL\d$/,'OL').replace(/^DE\d$/,'DE').replace(/^DT\d$/,'DT').replace(/^(LB|CB|S)\d$/,'$1'), o:GDX_ORD[p.pos]||50, hu:gdxHurt(name,pick.n)}); if(skipped) subs.push({in:pick, out:skipped}); } });
  if(sec==='O') list.sort((x,y)=>x.o-y.o); return {list, subs}; }
function gdxLineupHTML(g, us){ const a=team(g.away), h=team(g.home); const [ca,ch]=gdxPair(a,h,us);
  const side=(t,c)=>{ if(t.other||t.tbd) return ''; const O=gdxUnit(t.name,'O'), D=gdxUnit(t.name,'D'); if(!O.list.length&&!D.list.length) return '';
    const row=(lab,U)=>U.list.length?'<div class="gx-u"><span class="gx-ul">'+lab+'</span><div class="gx-row">'+U.list.map(x=>'<a class="g5-p" href="#/player/'+enc(t.name)+'/'+enc(x.p.n)+'"><span class="g5-no">'+esc(x.p.no||'?')+'</span><span class="g5-n">'+esc(gdxLast(x.p.n))+'</span><span class="g5-s">'+esc(x.pos)+'</span>'+(x.hu?'<span class="g5-q">'+esc(x.hu.st)+'</span>':'')+'</a>').join('')+'</div></div>':'';
    const subs=O.subs.concat(D.subs); const ver=!!(INJF.teams&&INJF.teams[t.name]);
    return '<div class="g5 gx5" style="--tc:'+c+';--ti:'+gdxInk(c)+'"><div class="g5-hd">'+chip(t.name,{norank:true})+'<a class="mini" href="#/team/'+enc(t.name)+'#s-depth">depth chart</a></div>'+row('Offense',O)+row('Defense',D)
      +(subs.length?'<div class="g5-note">'+subs.map(s=>esc(s.in.n)+' in for '+esc(s.out.x.n)+' ('+esc(s.out.hu.st.toLowerCase())+')').join(' · ')+(ver?' · from the verified injury report':' · per Covers, unofficial')+'</div>':'')+'</div>'; };
  const A=side(a,ca), H=side(h,ch); if(!A&&!H) return '';
  return '<div class="sec"><h2>Starting lineups</h2><span class="muted">from each depth chart; anyone ruled out is skipped</span></div><div class="g5-wrap gx-wrap">'+A+H+'</div>'; }
function gdxFinalHTML(g, us){ if(!g.played) return ''; const a=team(g.away), h=team(g.home); if(g.hs===g.as) return ''; const W=g.hs>g.as?h:a, L=W===h?a:h; const won=W.name===us; const c=gd2Col(W);
  return '<div class="gf'+(won?' won':'')+'" style="--tc:'+c+'"><span class="gf-k">Final</span><b>'+esc(tshort(W.name))+' win'+(won?'s!':'s')+'</b><span class="gf-s">'+Math.max(g.hs,g.as)+'-'+Math.min(g.hs,g.as)+' over '+esc(tshort(L.name))+'</span></div>'; }
function gdxSeries(g, us){ const a=team(g.away), h=team(g.home); if(us!=='BYU') return; const opp=us===g.home?a:h; const box=view.querySelector('.gx-ser'); if(!box||typeof bhLoad!=='function') return;
  bhLoad().then(H=>{ if(!box.isConnected) return; const G=[]; H.S.forEach(s=>s.games.forEach(x=>{ if(x.o===opp.name&&x.res&&x.res!=='C'&&x.d!==g.date) G.push(x); })); if(!G.length){ box.remove(); return; }
    let w=0,l=0,t=0; G.forEach(x=>{ if(x.res==='W') w++; else if(x.res==='L') l++; else t++; }); const last=G.slice(-3).reverse();
    box.innerHTML='<span class="gs-k">All-time vs '+esc(tshort(opp.name))+'</span><a class="gs-g" href="#/history/BYU/vs/'+enc(opp.name)+'"><b>BYU '+w+'-'+l+(t?'-'+t:'')+'</b> in '+G.length+' meetings &rsaquo;</a>'+last.map(x=>'<span class="gs-g"><b class="'+(x.res==='W'?'gx-w':'gx-l')+'">'+x.res+'</b> '+x.us+'-'+x.them+' <span class="dim">'+esc(String(x.d||'').slice(0,4))+'</span></span>').join(''); }).catch(()=>box.remove()); }
{ const _gdx=renderGameday; renderGameday=function(id){ _gdx(id); if(typeof gd2RpRoute==='function'&&gd2RpRoute()) return; const m=(location.hash||'').match(/^#\/gameday\/([^\/#?]+)/); const g=(id&&gd2Game(id))||(m&&gd2Game(dec(m[1]))); if(!g||view.querySelector('.gt, .gx-wrap, .gf')) return;
  const us=[g.home,g.away].indexOf('BYU')>=0?'BYU':(SETTINGS.fav&&[g.home,g.away].indexOf(SETTINGS.fav)>=0?SETTINGS.fav:g.home);
  try{
    const hero=view.querySelector('.jt, .gd2-hero, .gd2, .gd-hero'); if(g.played&&hero) hero.insertAdjacentHTML('afterend', gdxFinalHTML(g,us));
    /* a drive chart that is not there is not worth a card */
    view.querySelectorAll('.card').forEach(c=>{ if((/drive chart is not available/i.test(c.textContent)||(!g.live&&!g.played&&/^\s*Drive by drive/.test(c.textContent)))&&c.textContent.length<160) (c.parentElement&&c.parentElement.children.length===1&&!c.parentElement.classList.contains('gmain')?c.parentElement:c).remove(); });
    const links=view.querySelector('.gd-links'); if(links) links.insertAdjacentHTML('afterend', '<div class="gs gx-ser"></div>'); gdxSeries(g,us);
    /* players to watch as cards, then the tale of the tape and the lineups before kickoff */
    const pw=[...view.querySelectorAll('.card')].find(c=>{ const t=c.querySelector('.hd h3'); return t&&/Players to watch/.test(t.textContent); }); const watch=gdxWatchHTML(g,us);
    if(pw&&watch){ const cell=pw; const grid=cell.parentElement; cell.remove(); grid.insertAdjacentHTML('afterend', watch); if(grid.children.length===1) grid.classList.remove('g2'); }
    if(!g.live&&!g.played){ const ser=view.querySelector('.gx-ser'); const at=ser||links; const t=gdxTapeHTML(g,us); if(at&&t) at.insertAdjacentHTML('afterend', t);
      const lu=gdxLineupHTML(g,us); const inj=[...view.querySelectorAll('.card')].find(c=>{ const t2=c.querySelector('.hd h3'); return t2&&/Injury report/.test(t2.textContent); }); if(lu){ if(inj) (inj.parentElement&&inj.parentElement!==view?inj.parentElement:inj).insertAdjacentHTML('beforebegin', lu); else view.insertAdjacentHTML('beforeend', lu); } }
  }catch(e){ console.warn('game day extras', e); } }; }
/* 12-06 (Jamo: "enhance the design and UI/UX"): on a small week the same game showed up three times on the scoreboard (Next
   kickoffs, Game of the week, Games to watch). The Game of the week card keeps it; a repeat in the other two strips goes,
   and a strip left empty takes its heading with it. */
{ const _rwDup=renderWeek; renderWeek=function(w, filter){ _rwDup(w, filter); try{ const gw=document.querySelector('a.gotw'); if(!gw) return; const id=gw.getAttribute('href');
    document.querySelectorAll('.watchgrid, .livegrid').forEach(grid=>{ grid.querySelectorAll('a.wcard').forEach(a=>{ if(a.getAttribute('href')===id) a.remove(); });
      if(!grid.querySelector('a, .card')){ const sec=grid.previousElementSibling; if(sec&&sec.classList.contains('sec')) sec.remove(); grid.remove(); } }); }catch(e){} }; }
route();
if(LIVE.on){ setTimeout(()=>{ livePoll(true).then(liveSchedule); }, 30); }
connectDb();
})();
