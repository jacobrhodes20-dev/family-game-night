// Claude as the game-night host. Runs on Cloudflare Pages (free plan).
// The Claude API key lives only in Cloudflare (secret ANTHROPIC_API_KEY); phones never see it.
// The function reads the game itself from Firebase, so callers can't make it say arbitrary things,
// and it writes the host's line back into the game for every phone to show.

const FB_KEY = "AIzaSyAP2mxi6VePeJfpP0IXMZ5w9DoVnhF06As"; // public Firebase web key (not a secret)
const FB_DB = "https://family-game-night-b62a5-default-rtdb.firebaseio.com";
const MODEL = "claude-haiku-5-5";
const PER_EPISODE = 60; // Claude calls per game per episode (host lines + Claude the player)
const PER_DAY = 400;    // host lines per day across all games (protects the API credit)
import { AGENT_KINDS, agentSystem, CHAT_PER_PLAYER, agentPrompt, agentApply } from "./agent.js";
const KINDS = ["open", "ch", "tribal", "vote", "recap"].concat(AGENT_KINDS);

let tok = null, tokAt = 0;
async function token() {
  if (tok && Date.now() - tokAt < 50 * 60e3) return tok;
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FB_KEY}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ returnSecureToken: true }) });
  const j = await r.json();
  if (!j.idToken) throw new Error("firebase sign-in failed");
  tok = j.idToken; tokAt = Date.now(); return tok;
}
async function getNode(path, t) {
  const r = await fetch(`${FB_DB}/${path}.json?auth=${t}`, { headers: { "X-Firebase-ETag": "true" } });
  if (!r.ok) throw new Error("firebase read " + r.status);
  return { etag: r.headers.get("ETag"), val: await r.json() };
}
async function putNode(path, t, etag, val) {
  const r = await fetch(`${FB_DB}/${path}.json?auth=${t}`, {
    method: "PUT", headers: { "if-match": etag, "content-type": "application/json" }, body: JSON.stringify(val) });
  return r.ok;
}
async function bumpDay(t) {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  for (let i = 0; i < 5; i++) {
    const { etag, val } = await getNode(`wa/aiuse/${day}`, t);
    const n = (typeof val === "number" ? val : 0) + 1;
    if (n > PER_DAY) return false;
    if (await putNode(`wa/aiuse/${day}`, t, etag, n)) return true;
  }
  return false;
}

const SYSTEM = `You are the host of a family game night: a phone game a family plays while watching an episode of a jungle survival reality show they recorded.
You are an original host character. Never name, quote or imitate any real TV host. Family-friendly, warm, playful, a little dramatic.
You do NOT know what happens on the real show. Never guess, hint at or mention any real result, castaway's fate or future episode. Talk only about the family's own game, using only the facts given.
Reply with JSON only: {"host": "...", "player": "..."}.
"host": one to three short spoken sentences, no emoji, no quotation marks inside.
"player": only if the computer player (shown as "Name (Claude)") is in the game and the moment involves it, one short cheeky line in its own voice; otherwise "".`;

// Chef Night games (g.show === "tc") get a kitchen version of the same host. Survivor games have no show field.
const SYSTEM_TC = `You are the host of a family game night: a phone game a family plays while watching an episode of a cooking competition show they recorded.
You are an original host character. Never name, quote or imitate any real TV host, judge or chef. Family-friendly, warm, playful, a little dramatic, with kitchen flair.
You do NOT know what happens on the real show. Never guess, hint at or mention any real result, chef's fate or future episode. Talk only about the family's own game, using only the facts given.
Reply with JSON only: {"host": "...", "player": "..."}.
"host": one to three short spoken sentences, no emoji, no quotation marks inside.
"player": only if the computer player (shown as "Name (Claude)") is in the game and the moment involves it, one short cheeky line in its own voice; otherwise "".`;
const isTC = g => g && g.show === "tc";

function facts(g, kind) {
  const tot = p => (g.sea?.[p.id]?.t || 0) + (g.ph === "game" ? p.ep || 0 : 0);
  const name = id => (g.pl || []).find(p => p.id === id)?.n || "someone";
  const players = (g.pl || []).map(p => `${p.n}${p.bot ? " (computer player)" : ""}: season ${tot(p)}, tonight ${p.ep || 0}`).join("; ");
  const tc = isTC(g), finale = tc ? g.ep === g.finEp : g.ep === 13;
  const lines = [`Episode: ${finale ? "the finale" : g.ep}.`, `Players: ${players}.`, `Recent game events, newest first: ${(g.log || []).slice(0, 6).join(" | ")}.`];
  const c = g.ch;
  const TYPE = tc
    ? { tap: "order-up reaction", puz: "unscramble", basket: "mystery-basket memory", pots: "pots-on-the-stove", rush: "ticket-rush", chop: "chop-it", clock: "perfect-sear timing", balance: "carry-the-tray", toss: "pancake-flip" }
    : { tap: "reaction", mem: "memory", puz: "puzzle", slide: "slide puzzle", hunt: "number hunt", clock: "stop-the-clock", fire: "fire-starting", balance: "balance", toss: "coconut toss" };
  if (kind === "open") lines.push("Moment: the episode is starting. Welcome everyone and name the season leader.");
  if (kind === "ch" && c && tc && c.slot === "I") lines.push(`Moment: the family's two-course Elimination challenge is over. ${c.win ? `${name(c.win)} won it${g.tv ? " and is safe at the family's own judges' table vote" : ""}.` : "Nobody won it outright."}${g.bottom?.length ? ` On the bottom: ${g.bottom.map(name).join(" and ")}.` : ""} React to it.`);
  else if (kind === "ch" && c && tc) lines.push(`Moment: ${c.win ? name(c.win) : "nobody"} won the family's ${({ R: "Quickfire", I: "Elimination", B: "bonus" })[c.slot]} challenge, a ${TYPE[c.type]} mini-game.${c.slot === "R" && c.win ? " They get the advantage in the Elimination challenge." : ""} React to it.`);
  else if (kind === "ch" && c) lines.push(`Moment: ${c.win ? name(c.win) : "nobody"} won the ${({ R: "reward", I: "immunity", B: "bonus" })[c.slot]} challenge, a ${TYPE[c.type]} challenge.${c.slot === "I" && c.win && g.tv ? " They are safe at the family's own tribal vote." : ""} React to it.`);
  if (kind === "tribal" && tc) lines.push(`Moment: predictions are now locked for the show's judges' table, where one chef is told to pack their knives. Guesses: ${(g.pl || []).map(p => `${p.n} picked ${p.pred || "nobody"}`).join(", ")}. Build suspense without hinting at the answer.`);
  else if (kind === "tribal") lines.push(`Moment: predictions are now locked for the show's tribal council. Guesses: ${(g.pl || []).map(p => `${p.n} picked ${p.pred || "nobody"}`).join(", ")}. Build suspense without hinting at the answer.`);
  if (kind === "vote" && g.trib?.res && tc) lines.push(`Moment: the family's own judges' table vote is done. ${g.trib.res.out ? (g.trib.res.how === "coin" ? `The vote tied, the revote tied again, so it went to a coin toss between the tied players: ${name(g.trib.res.out)} lost the toss, packs their knives for the night and loses points. Only describe it this way; nobody changed their vote.` : `${name(g.trib.res.out)} got the most votes, packs their knives for the night and loses points${g.trib.res.round === 2 ? " on a revote after a tie" : ""}.`) : "Nobody was sent home."} React.`);
  else if (kind === "vote" && g.trib?.res) lines.push(`Moment: the family's own tribal vote is done. ${g.trib.res.out ? (g.trib.res.how === "coin" ? `The vote tied, the revote tied again, so it went to a coin toss between the tied players: ${name(g.trib.res.out)} lost the toss and loses points. Only describe it this way; nobody changed their vote.` : `${name(g.trib.res.out)} was voted out and loses 5 points${g.trib.res.round === 2 ? " on a revote after a tie" : ""}. They stay in the family game and keep playing; nobody ever leaves it.`) : "Nobody was voted out."} React.`);
  if (kind === "recap" && g.rv) lines.push(`Moment: the episode is scored. Tonight's totals: ${(g.pl || []).map(p => `${p.n} ${g.rv[p.id]?.total ?? 0}`).join(", ")}. Recap the night and the standings in a fun way.`);
  return lines.join("\n");
}

async function askClaude(env, system, content) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, max_tokens: 1500, system, messages: [{ role: "user", content }] }),
  });
  if (!r.ok) throw new Error("claude " + r.status);
  const out = await r.json();
  const text = (out.content || []).filter(b => b.type === "text").map(b => b.text || "").join("").trim();
  const raw = text ? text.slice(0, 600) : `[no text; stop=${out.stop_reason}; blocks=${(out.content || []).map(b => b.type).join(",")}]`;
  try { const o = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); o._raw = raw; return o; } catch { return { text, _raw: raw }; }
}

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export async function onRequestGet({ env }) {
  return json({ ok: !!env.ANTHROPIC_API_KEY });
}

export async function onRequestPost({ request, env }) {
  if (!env.ANTHROPIC_API_KEY) return json({ ok: false, why: "no key" }, 503);
  const origin = request.headers.get("origin") || "";
  const host = new URL(request.url).host;
  if (origin && new URL(origin).host !== host) return json({ ok: false }, 403);
  let body; try { body = await request.json(); } catch { return json({ ok: false }, 400); }
  const code = String(body.code || ""), kind = String(body.kind || "");
  if (!/^[A-Z]{4}$/.test(code) || !KINDS.includes(kind)) return json({ ok: false }, 400);

  const t = await token();
  const path = `wa/games/${code}`;
  let { etag, val } = await getNode(path, t);
  let g = val?.s ? JSON.parse(val.s) : null;
  const botKind = AGENT_KINDS.includes(kind);
  const bot = g && (g.pl || []).find(p => p.bot);
  if (!g || (botKind ? !bot : !g.hostOn)) return json({ ok: false, why: "off" }, 404);
  const ai = g.ai && g.ai.ep === g.ep ? g.ai : { ep: g.ep, n: 0 };
  if (ai.n >= PER_EPISODE) return json({ ok: false, why: "episode limit" }, 429);
  if (kind === "chat") {
    const pid = String(body.pid || "");
    const th = (g.dm || {})[pid] || [];
    if (!(g.pl || []).some(p => p.id === pid && !p.bot) || !th.length || th[th.length - 1].f !== "p") return json({ ok: false, why: "nothing to answer" }, 409);
    if (th.filter(m => m.f === "p" && m.ep === g.ep).length > CHAT_PER_PLAYER) return json({ ok: false, why: "chat limit" }, 429);
  }
  if (!(await bumpDay(t))) return json({ ok: false, why: "daily limit" }, 429);

  if (botKind) {
    const req = { pid: String(body.pid || ""), at: String(body.at || ""), alive: (Array.isArray(body.alive) ? body.alive : []).map(String).filter(x => x.length < 40).slice(0, 30) };
    let a;
    try { a = await askClaude(env, agentSystem(g), agentPrompt(g, kind, req)); } catch (e) { return json({ ok: false, why: String(e.message) }, 502); }
    for (let i = 0; i < 6; i++) {
      if (!agentApply(g, kind, req, a)) return json({ ok: false, why: "too late" }, 409);
      const n = g.ai && g.ai.ep === g.ep ? g.ai.n : 0;
      g.ai = { ep: g.ep, n: n + 1 }; g.v = (g.v || 0) + 1;
      if (await putNode(path, t, etag, { s: JSON.stringify(g) })) return json({ ok: true });
      ({ etag, val } = await getNode(path, t));
      g = val?.s ? JSON.parse(val.s) : null;
      if (!g) return json({ ok: false }, 404);
    }
    return json({ ok: false, why: "busy" }, 409);
  }

  let say;
  try { say = await askClaude(env, isTC(g) ? SYSTEM_TC : SYSTEM, facts(g, kind)); } catch (e) { return json({ ok: false, why: String(e.message) }, 502); }
  if (say.text) say = { host: say.text, player: "" };
  const hostLine = String(say.host || "").replace(/\s+/g, " ").slice(0, 400);
  const playerLine = String(say.player || "").replace(/\s+/g, " ").slice(0, 160);
  if (!hostLine) return json({ ok: false, why: "empty" }, 502);

  // write the line into the game; if a phone changed the game meanwhile, re-read and try again
  for (let i = 0; i < 5; i++) {
    const a = g.ai && g.ai.ep === g.ep ? g.ai : { ep: g.ep, n: 0 };
    g.ai = { ep: g.ep, n: a.n + 1 };
    g.host = hostLine; g.hostAt = Date.now(); g.hostKind = kind;
    if (playerLine && (g.pl || []).some(p => p.bot)) { g.log = [`${(g.pl || []).find(p => p.bot).n}: "${playerLine}"`].concat(g.log || []).slice(0, 6); }
    g.v = (g.v || 0) + 1;
    if (await putNode(path, t, etag, { s: JSON.stringify(g) })) return json({ ok: true, host: hostLine });
    ({ etag, val } = await getNode(path, t));
    g = val?.s ? JSON.parse(val.s) : null;
    if (!g) return json({ ok: false }, 404);
  }
  return json({ ok: false, why: "busy" }, 409);
}
