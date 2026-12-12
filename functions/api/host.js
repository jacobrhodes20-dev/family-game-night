// Claude as the game-night host. Runs on Cloudflare Pages (free plan).
// The Claude API key lives only in Cloudflare (secret ANTHROPIC_API_KEY); phones never see it.
// The function reads the game itself from Firebase, so callers can't make it say arbitrary things,
// and it writes the host's line back into the game for every phone to show.

const FB_KEY = "AIzaSyAP2mxi6VePeJfpP0IXMZ5w9DoVnhF06As"; // public Firebase web key (not a secret)
const FB_DB = "https://family-game-night-b62a5-default-rtdb.firebaseio.com";
const MODEL = "claude-haiku-5-5";
const PER_EPISODE = 16; // host lines per game per episode
const PER_DAY = 400;    // host lines per day across all games (protects the API credit)
const KINDS = ["open", "ch", "tribal", "vote", "recap"];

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
  if (kind === "vote" && g.trib?.res) lines.push(`Moment: the family's own tribal vote is done. ${g.trib.res.out ? `${name(g.trib.res.out)} was voted out and loses points${g.trib.res.tie ? " after a tie broken at random" : ""}.` : "Nobody was voted out."} React.`);
  if (kind === "recap" && g.rv) lines.push(`Moment: the episode is scored. Tonight's totals: ${(g.pl || []).map(p => `${p.n} ${g.rv[p.id]?.total ?? 0}`).join(", ")}. Recap the night and the standings in a fun way.`);
  return lines.join("\n");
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
  if (!g || !g.hostOn) return json({ ok: false, why: "off" }, 404);
  const ai = g.ai && g.ai.ep === g.ep ? g.ai : { ep: g.ep, n: 0 };
  if (ai.n >= PER_EPISODE) return json({ ok: false, why: "episode limit" }, 429);
  if (!(await bumpDay(t))) return json({ ok: false, why: "daily limit" }, 429);

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, max_tokens: 300, system: SYSTEM, messages: [{ role: "user", content: facts(g, kind) }] }),
  });
  if (!r.ok) return json({ ok: false, why: "claude " + r.status }, 502);
  const out = await r.json();
  const text = (out.content || []).map(b => b.text || "").join("").trim();
  let say = { host: "", player: "" };
  try { say = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); } catch { say.host = text; }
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
