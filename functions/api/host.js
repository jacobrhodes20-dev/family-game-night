// Claude as the game-night host. Runs on Cloudflare Pages (free plan).
// The Claude API key lives only in Cloudflare (secret ANTHROPIC_API_KEY); phones never see it.
// The function reads the game itself from Firebase, so callers can't make it say arbitrary things,
// and it writes the host's line back into the game for every phone to show.

const FB_KEY = "AIzaSyAP2mxi6VePeJfpP0IXMZ5w9DoVnhF06As"; // public Firebase web key (not a secret)
const FB_DB = "https://family-game-night-b62a5-default-rtdb.firebaseio.com";
const MODEL = "claude-haiku-5-5";
const PER_EPISODE = 16; // host lines per game per episode
const PER_DAY = 400;    // host lines per day across all games (protects the API credit)
const KINDS = ["open", "ch", "tribal", "vote", "recap", "botvote", "botpred"];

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
"player": only if a computer player named Claude is in the game and the moment involves it, one short cheeky line in Claude's own voice; otherwise "".`;

function facts(g, kind) {
  const tot = p => (g.sea?.[p.id]?.t || 0) + (g.ph === "game" ? p.ep || 0 : 0);
  const name = id => (g.pl || []).find(p => p.id === id)?.n || "someone";
  const players = (g.pl || []).map(p => `${p.n}${p.bot ? " (computer player)" : ""}: season ${tot(p)}, tonight ${p.ep || 0}`).join("; ");
  const lines = [`Episode: ${g.ep === 13 ? "the finale" : g.ep}.`, `Players: ${players}.`, `Recent game events, newest first: ${(g.log || []).slice(0, 6).join(" | ")}.`];
  const c = g.ch;
  const TYPE = { tap: "reaction", mem: "memory", puz: "puzzle" };
  if (kind === "open") lines.push("Moment: the episode is starting. Welcome everyone and name the season leader.");
  if (kind === "ch" && c) lines.push(`Moment: ${c.win ? name(c.win) : "nobody"} won the ${({ R: "reward", I: "immunity", B: "bonus" })[c.slot]} challenge, a ${TYPE[c.type]} challenge.${c.slot === "I" && c.win && g.tv ? " They are safe at the family's own tribal vote." : ""} React to it.`);
  if (kind === "tribal") lines.push(`Moment: predictions are now locked for the show's tribal council. Guesses: ${(g.pl || []).map(p => `${p.n} picked ${p.pred || "nobody"}`).join(", ")}. Build suspense without hinting at the answer.`);
  if (kind === "vote" && g.trib?.res) lines.push(`Moment: the family's own tribal vote is done. ${g.trib.res.out ? (g.trib.res.how === "rocks" ? `The vote tied, the revote tied again, so it went to rocks: ${name(g.trib.res.out)} drew the purple rock and loses points. Only describe it this way; nobody changed their vote.` : g.trib.res.how === "fire" ? `The vote and the revote both tied and nobody was left to draw rocks, so ${name(g.trib.res.out)} lost a random tiebreaker and loses points.` : `${name(g.trib.res.out)} was voted out and loses points${g.trib.res.round === 2 ? " on a revote after a tie" : ""}.`) : "Nobody was voted out."} React.`);
  if (kind === "recap" && g.rv) lines.push(`Moment: the episode is scored. Tonight's totals: ${(g.pl || []).map(p => `${p.n} ${g.rv[p.id]?.total ?? 0}`).join(", ")}. Recap the night and the standings in a fun way.`);
  return lines.join("\n");
}

const PLAYER_SYSTEM = `You are Claude, playing as a computer player in a family's phone game that they play while watching a jungle survival reality show they recorded. You are friendly, competitive, a bit dramatic and always family-friendly.
You do NOT know what happens on the real show and must never claim to. Use only the facts given.
Reply with JSON only.`;

function playerFacts(g) {
  const tot = p => (g.sea?.[p.id]?.t || 0) + (g.ph === "game" ? p.ep || 0 : 0);
  const name = id => (g.pl || []).find(p => p.id === id)?.n || "someone";
  const lines = [`Standings (season points): ${(g.pl || []).map(p => `${p.n}${p.bot ? " (you)" : ""} ${tot(p)}`).join(", ")}.`];
  const hist = (g.vh || []).map(h => `Episode ${h.ep}: ${Object.entries(h.v || {}).map(([a, b]) => `${name(a)} voted ${name(b)}`).join(", ")}${h.out ? `; ${name(h.out)} was voted out` : ""}`);
  if (hist.length) lines.push(`Past family tribal votes: ${hist.join(" | ")}.`);
  const pitch = Object.entries(g.pitch || {}).filter(([id, x]) => x && id !== "bot").map(([id, x]) => `${name(id)} whispered to you privately: "${String(x).slice(0, 160)}"`);
  lines.push(pitch.length ? pitch.join("\n") : "Nobody whispered to you this episode.");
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
  const botKind = kind === "botvote" || kind === "botpred";
  const bot = g && (g.pl || []).find(p => p.bot);
  if (!g || (botKind ? !bot : !g.hostOn)) return json({ ok: false, why: "off" }, 404);
  const ai = g.ai && g.ai.ep === g.ep ? g.ai : { ep: g.ep, n: 0 };
  if (ai.n >= PER_EPISODE) return json({ ok: false, why: "episode limit" }, 429);
  if (!(await bumpDay(t))) return json({ ok: false, why: "daily limit" }, 429);

  if (botKind) {
    let pick;
    try {
      if (kind === "botvote") {
        const t = g.trib;
        if (!t || t.stage !== "vote" || t.v?.bot) return json({ ok: false, why: "not voting" }, 409);
        const el = (g.pl || []).filter(p => !p.bot && p.id !== g.imm);
        if (!el.length) return json({ ok: false, why: "nobody" }, 409);
        const a = await askClaude(env, PLAYER_SYSTEM, `${playerFacts(g)}
This is the family's own tribal council (not the show's). ${g.imm ? `${(g.pl.find(p => p.id === g.imm) || {}).n} has immunity.` : ""}
You must vote out one of: ${el.map(p => p.n).join(", ")}.
Think like a player: standings, who has voted for you before, and the whispers. You can be persuaded, but you can also see through a pitch.
Reply as {"vote": "<exact name from the list>", "why": "<one short, cheeky sentence, under 20 words, that you'll say to the group after the votes are read; don't reveal who whispered what>"}`);
        const said = String(a.vote || a.name || "").trim().toLowerCase();
        const target = el.find(p => p.n.toLowerCase() === said) || el.find(p => said && said.includes(p.n.toLowerCase())) || el[Math.floor(Math.random() * el.length)];
        pick = { id: target.id, why: String(a.why || a.reason || a.explanation || "").replace(/\s+/g, " ").slice(0, 220), raw: a._raw };
      } else {
        const cands = (Array.isArray(body.alive) ? body.alive : []).map(String).filter(x => x.length < 40).slice(0, 30);
        if (!cands.length || g.done?.T || bot.pred) return json({ ok: false, why: "late" }, 409);
        const a = await askClaude(env, PLAYER_SYSTEM, `${playerFacts(g)}
Before tonight's episode, predict which castaway goes home on the show. Castaways still in: ${cands.join(", ")}.
You have no inside information; make a fun guess with a reason.
Reply as {"pick": "<exact name from the list>", "why": "<one short sentence, under 20 words>"}`);
        const name = cands.find(n => n.toLowerCase() === String(a.pick || "").trim().toLowerCase()) || cands[Math.floor(Math.random() * cands.length)];
        pick = { name, why: String(a.why || a.reason || "").replace(/\s+/g, " ").slice(0, 220), raw: a._raw };
      }
    } catch (e) { return json({ ok: false, why: String(e.message) }, 502); }
    for (let i = 0; i < 5; i++) {
      const a = g.ai && g.ai.ep === g.ep ? g.ai : { ep: g.ep, n: 0 };
      const b = (g.pl || []).find(p => p.bot);
      if (!b) return json({ ok: false }, 409);
      if (kind === "botvote") { if (!g.trib || g.trib.stage !== "vote" || g.trib.v?.bot) return json({ ok: false, why: "too late" }, 409); g.trib.v = g.trib.v || {}; g.trib.v.bot = pick.id; g.trib.botWhy = pick.why; }
      else { if (g.done?.T || b.pred) return json({ ok: false, why: "too late" }, 409); b.pred = pick.name; b.predWhy = pick.why; }
      g.ai = { ep: g.ep, n: a.n + 1 }; g.v = (g.v || 0) + 1;
      if (await putNode(path, t, etag, { s: JSON.stringify(g) })) return json({ ok: true });
      ({ etag, val } = await getNode(path, t));
      g = val?.s ? JSON.parse(val.s) : null;
      if (!g) return json({ ok: false }, 404);
    }
    return json({ ok: false, why: "busy" }, 409);
  }

  let say;
  try { say = await askClaude(env, SYSTEM, facts(g, kind)); } catch (e) { return json({ ok: false, why: String(e.message) }, 502); }
  if (say.text) say = { host: say.text, player: "" };
  const hostLine = String(say.host || "").replace(/\s+/g, " ").slice(0, 400);
  const playerLine = String(say.player || "").replace(/\s+/g, " ").slice(0, 160);
  if (!hostLine) return json({ ok: false, why: "empty" }, 502);

  // write the line into the game; if a phone changed the game meanwhile, re-read and try again
  for (let i = 0; i < 5; i++) {
    const a = g.ai && g.ai.ep === g.ep ? g.ai : { ep: g.ep, n: 0 };
    g.ai = { ep: g.ep, n: a.n + 1 };
    g.host = hostLine; g.hostAt = Date.now(); g.hostKind = kind;
    if (playerLine && (g.pl || []).some(p => p.bot)) { g.log = [`Claude: "${playerLine}"`].concat(g.log || []).slice(0, 6); }
    g.v = (g.v || 0) + 1;
    if (await putNode(path, t, etag, { s: JSON.stringify(g) })) return json({ ok: true, host: hostLine });
    ({ etag, val } = await getNode(path, t));
    g = val?.s ? JSON.parse(val.s) : null;
    if (!g) return json({ ok: false }, 404);
  }
  return json({ ok: false, why: "busy" }, 409);
}
