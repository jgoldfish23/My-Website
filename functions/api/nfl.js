// Live NFL scores for /nfl (NFL Gameday Zone): a read-only, edge-cached proxy of ESPN's public feeds.
// GET /api/nfl/scoreboard?week=N&stype=2|3  -> slimmed events for one week (2 = regular season, 3 = playoffs)
// GET /api/nfl/game?event=ID               -> slimmed summary: linescore, team + player stats, scoring, current drive
const ESPN = "https://site.web.api.espn.com/apis/site/v2/sports/football/nfl";
const SEASON = 2026;
const ALLOWED_ORIGINS = ["djgolding.com", "www.djgolding.com", "localhost", "127.0.0.1"];
const TTL = 30; // seconds at the edge; the page polls every 30s during games

function corsHeaders(request) {
  const origin = request.headers.get("origin");
  try {
    if (origin && ALLOWED_ORIGINS.includes(new URL(origin).hostname)) {
      return { "access-control-allow-origin": origin, "vary": "origin" };
    }
  } catch (e) { /* malformed origin header: no CORS */ }
  return {};
}

function json(request, body, status, cacheable) {
  const headers = {
    "content-type": "application/json",
    "cache-control": cacheable ? "public, max-age=" + TTL : "no-store",
    ...corsHeaders(request),
  };
  return new Response(JSON.stringify(body), { status: status || 200, headers });
}

// Eastern-time calendar date for an ISO instant (DST ends Nov 1, 2026; starts Mar 14, 2027)
function etDate(iso) {
  const off = (iso >= "2026-11-01T06:00Z" && iso < "2027-03-14T07:00Z") ? 5 : 4;
  return new Date(new Date(iso).getTime() - off * 3600e3).toISOString().slice(0, 10);
}

function slimEvent(e) {
  const cp = e.competitions[0];
  const h = cp.competitors.find((x) => x.homeAway === "home");
  const a = cp.competitors.find((x) => x.homeAway === "away");
  const st = e.status || {};
  const sit = cp.situation || {};
  const o = (cp.odds || [])[0] || {};
  const team = (c) => ({ id: c.team.id, ab: c.team.abbreviation, n: c.team.location, s: c.score, ls: (c.linescores || []).map((l) => l.value) });
  return {
    id: e.id,
    date: etDate(cp.date),
    st: (st.type && st.type.name || "").replace("STATUS_", ""),
    det: st.type && st.type.shortDetail || "",
    per: st.period || 0,
    clk: st.displayClock || "",
    away: team(a),
    home: team(h),
    pos: sit.possession || "",
    dd: sit.downDistanceText || "",
    last: sit.lastPlay && sit.lastPlay.text ? String(sit.lastPlay.text).slice(0, 180) : "",
    rz: !!sit.isRedZone,
    odds: o.details ? { det: o.details, ou: o.overUnder } : null,
  };
}

/* the hub's own win chance (2026-11-10): every scoring change as [period, seconds left in the period, away, home], and
   where the game stands now as [period, seconds left], so the pages draw their own line (never ESPN's) */
function clockSecs(c) { const s = String(c || "").trim(); let m = /^(\d+):(\d+(?:\.\d+)?)$/.exec(s); if (m) return +m[1] * 60 + +m[2]; m = /^(\d+(?:\.\d+)?)$/.exec(s); return m ? +m[1] : 0; }
function scoreLine(list, isScore) {
  const out = []; let la = -1, lh = -1;
  (list || []).forEach((p) => {
    if (isScore && !isScore(p)) return;
    const a = +p.awayScore, h = +p.homeScore;
    if (!isFinite(a) || !isFinite(h) || (a === la && h === lh)) return;
    la = a; lh = h; out.push([(p.period && p.period.number) || 0, clockSecs(p.clock && p.clock.displayValue), a, h]);
  });
  return out;
}
function nowAt(st) { return [(st && st.period) || 0, clockSecs(st && st.displayClock)]; }

function slimSummary(j) {
  const bs = j.boxscore || {};
  const teams = (bs.teams || []).map((t) => ({
    id: t.team.id,
    ab: t.team.abbreviation,
    ha: t.homeAway,
    stats: Object.fromEntries((t.statistics || []).map((s) => [s.name, s.displayValue])),
  }));
  const players = (bs.players || []).map((pt) => ({
    id: pt.team.id,
    cats: (pt.statistics || []).map((c) => ({
      name: c.name,
      labels: c.labels || [],
      rows: (c.athletes || [])
        .filter((x) => x.stats && x.stats.length && x.athlete && !/^\s*team\s*$/i.test(x.athlete.displayName || ""))
        .slice(0, c.name === "defensive" ? 14 : 8)
        .map((x) => ({ n: x.athlete.displayName, pos: x.athlete.position && x.athlete.position.abbreviation || "", s: x.stats })),
    })),
  }));
  const scoring = (j.scoringPlays || []).slice(-16).map((s) => ({
    per: s.period && s.period.number,
    clk: s.clock && s.clock.displayValue,
    team: s.team && s.team.id,
    text: String(s.text || "").slice(0, 180),
    as: s.awayScore,
    hs: s.homeScore,
  }));
  const hdr = j.header && j.header.competitions && j.header.competitions[0] || {};
  const st = hdr.status || {};
  const cur = j.drives && j.drives.current;
  const drive = cur ? { desc: cur.description || "", plays: (cur.plays || []).slice(-4).map((p) => String(p.text || "").slice(0, 180)) } : null;
  // drive chart (2026-12-03): every possession with its spots on ESPN's 0-100 line (0 = the home goal line)
  const homeTeamId = ((hdr.competitors || []).find((x) => x.homeAway === "home") || {}).id; const seenD = new Set();
  const drives = ((j.drives && j.drives.previous) || []).concat(cur ? [cur] : []).filter((d) => d && !seenD.has(d.id) && seenD.add(d.id)).map((d) => ({
    team: d.team && d.team.id, desc: d.description || "", res: d.displayResult || d.result || "", sc: !!d.isScore,
    per: d.start && d.start.period && d.start.period.number, clk: (d.start && d.start.clock && d.start.clock.displayValue) || "", cur: !!(cur && d.id === cur.id),
    sy: d.start && d.start.yardLine, ey: d.end && d.end.yardLine, yds: d.yards, pl: d.offensivePlays,
    el: (d.timeElapsed && d.timeElapsed.displayValue) || "", ha: d.team && homeTeamId && String(d.team.id) === String(homeTeamId) ? "h" : "a" }));
  // play-by-play (2026-11-22): the last 40 plays, oldest first (same shape as /api/cfb)
  const plays = [], seenPlay = new Set();
  ((j.drives && j.drives.previous) || []).concat(cur ? [cur] : []).forEach((d) => {
    ((d && d.plays) || []).forEach((p) => {
      if (!p || seenPlay.has(p.id)) return;
      seenPlay.add(p.id);
      const s = p.start || {}, e = p.end || {};
      plays.push({
        id: p.id, per: p.period && p.period.number, clk: (p.clock && p.clock.displayValue) || "",
        tm: (s.team && s.team.id) || (d.team && d.team.id) || "", ty: (p.type && p.type.text) || "",
        tx: String(p.text || "").slice(0, 220), dd: s.downDistanceText || "",
        ys: s.yardsToEndzone, ye: e.yardsToEndzone, et: (e.team && e.team.id) || "",
        yd: p.statYardage, sc: !!p.scoringPlay, to: !!p.isTurnover, pen: !!p.isPenalty,
      });
    });
  });
  // key plays (2026-12-06): the whole game's turnovers, 25+ yard plays, fourth-down tries and missed or blocked kicks, oldest first
  const kp = [];
  plays.forEach((p) => {
    const ty = String(p.ty || ""), dd = String(p.dd || "");
    let tag = "";
    const notPlay = /kickoff|punt|timeout|field goal|extra point|two-minute|end period|end of|end quarter|end game|coin toss/i;
    const fourth = /^4th/.test(dd) && !notPlay.test(ty) && !/penalty/i.test(ty) && !p.pen;
    const isPick = /interception|fumble/i.test(ty + " " + p.tx);
    if (p.to && (isPick || !fourth)) tag = "Turnover";
    else if (/missed field goal|blocked/i.test(ty) || /\bno good\b|\bblocked\b/i.test(p.tx)) tag = /block/i.test(ty + p.tx) ? "Blocked kick" : "Missed kick";
    else if (fourth) {
      const m = dd.match(/&\s*(\d+|Goal)/i);
      const need = m ? (/goal/i.test(m[1]) ? (+p.ys || 0) : +m[1]) : 0;
      tag = p.sc || (!p.to && p.yd != null && need && +p.yd >= need) ? "4th down: made it" : "4th down: stopped";
    } else if (!p.pen && Math.abs(+p.yd || 0) >= 25 && !notPlay.test(ty)) tag = "Big play";
    if (tag) kp.push({ per: p.per, clk: p.clk, ha: homeTeamId && String(p.tm) === String(homeTeamId) ? "h" : "a", tag, tx: p.tx, dd: p.dd, sc: p.sc });
  });
  const wp = j.winprobability || [];
  return {
    t: Date.now(),
    tl: scoreLine(j.scoringPlays), pc: nowAt(st),
    st: (st.type && st.type.name || "").replace("STATUS_", ""),
    det: st.type && st.type.shortDetail || "",
    ls: (hdr.competitors || []).map((c) => ({ id: c.id, ha: c.homeAway, s: c.score, ls: (c.linescores || []).map((l) => l.displayValue) })),
    teams,
    players,
    scoring,
    drive, drives,
    plays: plays.slice(-40), kp: kp.slice(0, 24),
    wp: wp.length ? Math.round((wp[wp.length - 1].homeWinPercentage || 0) * 100) : null,
  };
}

async function upstream(url) {
  // ESPN refuses server calls on one of its two hosts and has switched which one (site.api earlier in 2026, site.web.api
  // from Oct 16, 2026), so try site.api first and fall back to site.web.api on a 403
  for (const u of [url.replace("://site.web.api.espn.com/", "://site.api.espn.com/"), url]) {
    const res = await fetch(u, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; djgolding.com live scores)", "accept": "application/json" },
      cf: { cacheTtl: TTL, cacheEverything: true },
    });
    if (res.ok) return res.json();
    if (res.status !== 403) throw new Error("upstream " + res.status);
  }
  throw new Error("upstream 403");
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const p = url.pathname;
  try {
    if (p === "/api/nfl/scoreboard") {
      const week = parseInt(url.searchParams.get("week"), 10);
      const stype = url.searchParams.get("stype") === "3" ? 3 : 2;
      if (!(week >= 1 && week <= 18)) return json(request, { error: "week must be 1-18" }, 400);
      const j = await upstream(ESPN + "/scoreboard?dates=" + SEASON + "&seasontype=" + stype + "&week=" + week + "&limit=100");
      return json(request, { t: Date.now(), week, stype, games: (j.events || []).map(slimEvent) }, 200, true);
    }
    if (p === "/api/nfl/game") {
      const id = url.searchParams.get("event") || "";
      if (!/^\d{6,12}$/.test(id)) return json(request, { error: "event id" }, 400);
      const j = await upstream(ESPN + "/summary?event=" + id);
      return json(request, slimSummary(j), 200, true);
    }
    return json(request, { error: "not found" }, 404);
  } catch (e) {
    return json(request, { error: String(e.message || e) }, 502);
  }
}
