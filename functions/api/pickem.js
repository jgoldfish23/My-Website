// Bowl Pick'em (2026-12-10, Jamo: "a pickem challenge I can share with friends"). One pool for the 2026-27 bowl season.
// The page is djgolding.com/pickem (built by the sports hub). Each friend joins with a display name and a 4-8 digit PIN;
// the PIN only protects their own picks. Stored in the site's KV store under "pickem:2026:e:<id>".
//
// GET  /api/pickem                      -> { season, now, entries: [{ id, name, picks, tb, n, savedAt }] }
//      Picks are shown only for games that have kicked off, and the tiebreaker only once the title game has.
// POST /api/pickem { action: "join", name, pin }                 -> creates the entry, or signs in when the PIN matches
// POST /api/pickem { action: "save", name, pin, picks, tb }      -> picks = { gameId: team name or null }; a game that has
//      kicked off keeps whatever was saved before (its id comes back in "locked")
// POST /api/pickem { action: "remove", id, adminPin }            -> the commissioner (Jamo's predictions PIN) removes an entry
//
// The games and their kickoffs come from /pickem/games.json, which the hub rebuilds with every data refresh, so the
// lock time is the server's, never the phone's.
import { clientIp, originOk, rateLimit, tooMany } from "./_guard.js";

const SEASON = "2026";
const PRE = "pickem:" + SEASON + ":e:";
const ADMIN_KEY = "picks:pin"; // the hash of Jamo's predictions PIN (functions/api/picks.js)
const MAX_ENTRIES = 300;
const ALLOWED_ORIGINS = ["djgolding.com", "www.djgolding.com", "localhost", "127.0.0.1"];

function cors(request) {
  const origin = request.headers.get("origin");
  try { if (origin && ALLOWED_ORIGINS.includes(new URL(origin).hostname)) return { "access-control-allow-origin": origin, "vary": "origin", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET, POST, OPTIONS" }; } catch (e) {}
  return {};
}
function json(request, body, status) {
  return new Response(JSON.stringify(body), { status: status || 200, headers: { "content-type": "application/json", "cache-control": "no-store", ...cors(request) } });
}
async function sha(text) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const pinHash = (id, pin) => sha("jsh-pickem|" + id + "|" + pin);
const adminHash = (pin) => sha("jsh-picks|" + pin);

// "Jamo G." -> "jamo-g"; names are 2-20 letters, digits, spaces and . ' - (curly apostrophe too)
export function cleanName(name) {
  if (typeof name !== "string") return null;
  const n = name.replace(/\s+/g, " ").trim();
  if (n.length < 2 || n.length > 20 || !/^[\p{L}\p{N} .'’-]+$/u.test(n)) return null;
  const id = n.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return id.length >= 1 ? { name: n, id } : null;
}
const pinOk = (pin) => typeof pin === "string" && /^\d{4,8}$/.test(pin);

// the schedule, read from the site's own files and kept for a minute per worker
let GAMES = null, GAMES_AT = 0;
async function games(env, request) {
  if (GAMES && Date.now() - GAMES_AT < 60e3) return GAMES;
  const u = new URL("/pickem/games.json", request.url).toString();
  let res;
  try { res = env.ASSETS ? await env.ASSETS.fetch(new Request(u)) : await fetch(u); } catch (e) { res = null; }
  if (!res || !res.ok) { if (GAMES) return GAMES; throw new Error("schedule unavailable"); }
  const j = await res.json();
  const map = {};
  for (const g of j.games || []) map[g.id] = g;
  GAMES = { season: j.season || SEASON, list: j.games || [], map, title: (j.games || []).find((g) => g.pts === 5) || null };
  GAMES_AT = Date.now();
  return GAMES;
}
export function _resetGames() { GAMES = null; GAMES_AT = 0; }

const kicked = (g, now) => g && now >= g.kick;

function publicEntry(e, G, now) {
  const picks = {};
  let n = 0;
  for (const [gid, team] of Object.entries(e.picks || {})) {
    if (!team) continue;
    n++;
    if (kicked(G.map[gid], now)) picks[gid] = team;
  }
  const tb = G.title && kicked(G.title, now) ? (e.tb == null ? null : e.tb) : undefined;
  return { id: e.id, name: e.name, picks, tb, n, savedAt: e.savedAt || null };
}
const ownEntry = (e) => ({ id: e.id, name: e.name, picks: e.picks || {}, tb: e.tb == null ? null : e.tb, savedAt: e.savedAt || null });

async function badPin(env, request, id) {
  const a = await rateLimit(env, "pickem_bad", clientIp(request), 12, 3600);
  const b = id ? await rateLimit(env, "pickem_badid", id, 25, 3600) : { ok: true };
  return a.ok && b.ok;
}

export async function onRequest({ request, env }) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(request) });
  const kv = env.WEDDING_KV;
  if (!kv) return json(request, { error: "storage", message: "Storage is unavailable right now." }, 503);
  let G;
  try { G = await games(env, request); } catch (e) { return json(request, { error: "schedule", message: "The bowl schedule could not be loaded. Try again in a minute." }, 503); }
  const now = Date.now();

  if (request.method === "GET") {
    const out = [];
    let cursor;
    do {
      const page = await kv.list({ prefix: PRE, cursor });
      const vals = await Promise.all(page.keys.map((k) => kv.get(k.name)));
      for (const v of vals) { if (!v) continue; try { out.push(publicEntry(JSON.parse(v), G, now)); } catch (e) {} }
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor && out.length < MAX_ENTRIES);
    out.sort((a, b) => a.name.localeCompare(b.name));
    return json(request, { season: G.season, now, entries: out });
  }

  if (request.method !== "POST") return json(request, { error: "method" }, 405);
  if (!originOk(request)) return json(request, { error: "forbidden" }, 403);
  const rl = await rateLimit(env, "pickem", clientIp(request), 120, 3600);
  if (!rl.ok) return tooMany(rl.retryAfter, "Too many saves - try again in a little while.");
  const text = await request.text();
  if (text.length > 12000) return json(request, { error: "too big" }, 413);
  let body; try { body = JSON.parse(text); } catch (e) { return json(request, { error: "bad json" }, 400); }
  if (!body || typeof body !== "object") return json(request, { error: "bad json" }, 400);
  const action = body.action;

  if (action === "remove") {
    const id = typeof body.id === "string" ? body.id : "";
    if (!/^[a-z0-9-]{1,30}$/.test(id) || !pinOk(body.adminPin)) return json(request, { error: "bad request" }, 400);
    const saved = await kv.get(ADMIN_KEY);
    if (!saved || saved !== (await adminHash(body.adminPin))) {
      if (!(await badPin(env, request, "admin"))) return tooMany(3600, "Too many wrong PINs - try again later.");
      return json(request, { error: "pin", message: "That isn't the commissioner PIN." }, 403);
    }
    await kv.delete(PRE + id);
    return json(request, { ok: true, removed: id });
  }

  if (action !== "join" && action !== "save") return json(request, { error: "action" }, 400);
  const who = cleanName(body.name);
  if (!who) return json(request, { error: "name", message: "Use a name of 2 to 20 letters or numbers." }, 400);
  if (!pinOk(body.pin)) return json(request, { error: "pin", message: "Use a PIN of 4 to 8 digits." }, 400);
  const key = PRE + who.id;
  const raw = await kv.get(key);
  let entry = raw ? JSON.parse(raw) : null;
  const h = await pinHash(who.id, body.pin);

  if (entry && entry.h !== h) {
    if (!(await badPin(env, request, who.id))) return tooMany(3600, "Too many wrong PINs - try again later.");
    return json(request, { error: "pin", message: action === "join" ? "That name is already taken, or the PIN is wrong." : "That PIN doesn't match." }, 403);
  }

  if (action === "join") {
    if (entry) return json(request, { ok: true, entry: ownEntry(entry), existing: true });
    const count = (await kv.list({ prefix: PRE, limit: MAX_ENTRIES })).keys.length;
    if (count >= MAX_ENTRIES) return json(request, { error: "full", message: "The pool is full." }, 409);
    const j = await rateLimit(env, "pickem_join", clientIp(request), 10, 86400);
    if (!j.ok) return tooMany(j.retryAfter, "That's a lot of new entries from one place - try again tomorrow.");
    entry = { id: who.id, name: who.name, h, picks: {}, tb: null, joined: now, savedAt: now };
    await kv.put(key, JSON.stringify(entry));
    return json(request, { ok: true, entry: ownEntry(entry), existing: false });
  }

  // save
  if (!entry) return json(request, { error: "missing", message: "Join the pool first." }, 404);
  const incoming = body.picks && typeof body.picks === "object" ? body.picks : {};
  const picks = { ...(entry.picks || {}) };
  const locked = [], bad = [];
  for (const [gid, team] of Object.entries(incoming)) {
    const g = G.map[gid];
    if (!g) { bad.push(gid); continue; }
    if ((picks[gid] || null) === (team || null)) continue;
    if (kicked(g, now)) { locked.push(gid); continue; }
    if (team === null || team === "") { delete picks[gid]; continue; }
    if (typeof team !== "string" || !g.away || !g.home || (team !== g.away && team !== g.home)) { bad.push(gid); continue; }
    picks[gid] = team;
  }
  let tb = entry.tb == null ? null : entry.tb;
  if ("tb" in body) {
    const want = body.tb === null || body.tb === "" ? null : Number(body.tb);
    if (want !== null && !(Number.isInteger(want) && want >= 0 && want <= 200)) return json(request, { error: "tb", message: "The tiebreaker is a total from 0 to 200 points." }, 400);
    if (want !== tb) { if (G.title && kicked(G.title, now)) locked.push("tb"); else tb = want; }
  }
  entry = { ...entry, name: who.name, picks, tb, savedAt: now };
  await kv.put(key, JSON.stringify(entry));
  return json(request, { ok: true, entry: ownEntry(entry), locked, bad });
}
