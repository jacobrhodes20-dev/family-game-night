# Handoff: build a Top Chef version of the family watch-along game

You are picking up a working family game and making a spin-off of it for **Top Chef**. Jacob Rhodes started the game and owns it. He plays with his wife Heather and his son Jacob Jr. on Android phones and a tablet, plus an optional Claude computer player. They currently play the Survivor version every week, and **that game must keep working while you build this one.**

Read this whole file before changing anything. Everything here was true on 2026-12-13.

---

## 1. Ground rules (from Jacob, non-negotiable)

1. **No spoilers, ever.**
   - Never say or show a Top Chef result in chat: who won, who went home, who returned.
   - The answer key you build is sealed inside the page, and nobody, Claude included, sees it until the family taps Reveal after watching.
   - The Claude host and the Claude player must never be given results either.
2. **Free hosting only.** Everything below is already on free plans. Don't add anything paid.
3. **Keep it simple.** Jacob likes a game the whole family can pick up. When in doubt, cut a feature rather than add a setting.
4. **Kid friendly.** Jacob Jr. plays, so keep all copy, AI prompts and art clean.
5. **Ask before building when a request is vague, expensive or hard to undo.** Don't build things when Jacob is just thinking out loud.
6. **Always show a draft before sending any email**, and wait for his go-ahead.
7. **Only the game starter (owner) controls shared options and the run-the-show buttons.** Keep that rule in the new game.
8. **Security:**
   - Never type passwords or verification codes; Jacob signs in himself.
   - Accepting terms and granting OAuth access need his explicit OK.
   - The Claude API key is an encrypted Cloudflare secret (`ANTHROPIC_API_KEY`). Never ask for it, print it or move it.
   - Don't run `wrangler login`, `wrangler logout`, or any deploy to the Cloudflare project `first-article`. It belongs to a different project (Jacob's First Article YouTube channel) on the same account.
   - Don't change First Article's Cloudflare Access settings.
   - Don't edit anything under `C:\Users\jacob\Pants on Fire\`.
9. **Don't touch the live Survivor game data.** That's game code `PRRN` and anything else under `wa/games/` you didn't create. If you test against the real server, use a throwaway game and delete it afterwards.

---

## 2. What exists today

| Piece | Where |
|---|---|
| Code repo | GitHub `jacobrhodes20-dev/family-game-night`, branch `main` |
| Survivor page, built (what players load) | `watch-along.html` (repo root) |
| Survivor page, source | `dev/survivor_template.html` (has a `__KEY__` placeholder where the sealed key goes) |
| Build script | `dev/build.py` |
| Browser tests | `dev/tests/*.js` (Playwright) |
| Claude host and Claude player (server side) | `functions/api/host.js`, `functions/api/agent.js` (Cloudflare Pages Functions, served at `/api/host`) |
| Landing page | `index.html` |
| Art | `hero.jpg`, `art/` (Survivor-themed, AI-generated) |
| Live site (main) | https://family-game-night-d5d.pages.dev/watch-along |
| Backup site | https://jacobrhodes20-dev.github.io/family-game-night/ (GitHub Pages: no Claude features, caches about 10 min) |
| Database | Firebase Realtime Database, project `family-game-night-b62a5` |

**Deploys are automatic.** A push to `main` deploys to Cloudflare Pages in about 20–40 seconds. Nothing else to run.

**Commits.** Commit as Jacob:

```
git -c user.name="Jacob Rhodes" -c user.email="jacobrhodes20-dev@users.noreply.github.com" commit -m "..."
git -c push.negotiate=true push origin HEAD:main
```

Add a `Co-Authored-By: Claude <noreply@anthropic.com>` trailer. Your session needs push access to the repo (in Claude Code on the web, attach it with `add_repo`, access `push`).

---

## 3. How the Survivor game works (the thing you're copying)

### Gameplay ("Version 4")

**Season picks.** Each player drafts up to 4 castaways. Picks lock when their first episode starts; earlier episodes are back-scored at lock time. Points per episode:
- each surviving pick: +1 (episodes 1–6), +2 (7–11), +3 (12)
- each pick that makes the merge: +5
- each immunity win by a pick: +2
- each pick in the final: +10
- the pick who wins the season: +25

**Home challenges.**
- When the show's **reward** or **immunity** challenge starts, the owner taps that moment.
- Every phone gets the same mini-game from the same random seed. Best score wins +2.
- Whoever wins the home *immunity* challenge is safe at the family vote.
- There are 9 games in a no-repeat rotation (`nextType()` / `H.bag`): Reaction, Memory, Puzzle (unscramble a cast name), Slide puzzle, Number hunt, Stop the clock, Fire starter, Balance, Coconut toss.
- A computer player gets a believable result in each.

**Predict the boot.** Before the show's tribal, everyone picks who goes home. The owner taps **Tribal council** to lock picks. A correct pick is +3, and either name counts in a double boot.

**"Our tribal" (optional).**
- A family vote after the show's tribal: most votes loses 5 points, and the immunity winner can't be voted for (but still votes).
- If the vote ties, there's a revote in which the tied players don't vote.
- If the revote also ties, a **coin toss** between the tied players decides who loses the points. This was just changed from a rock draw, which didn't work with 4 players.

**Twists menu.** Always visible, so it gives nothing away:
- **Second tribal:** everyone makes a second prediction.
- **Bonus challenge:** an extra home challenge.
- **No reward challenge tonight.**

**Reveal.** After the episode the owner taps Reveal. Picks and predictions are scored against the sealed key and season totals update. Next episode.

**Finale.** The owner enters the winner and the finalists by hand (`finres`). The key doesn't hold the finale.

**Claude, the computer player (optional).**
- It drafts, plays challenges and predicts.
- At the family vote it decides for itself, through the API (`agent.js`).
- It has a private chat with each player, keeps a notebook (`g.cnote`), and reaches out on its own at key moments (`reach`).
- It picks its own nickname, shown as `Name (Claude)`.
- It must never see the key.

**Claude, the host (optional).** It writes short lines at the opening, each challenge, tribal, the family vote and the recap. Read aloud is optional, per phone.

**Polish.**
- Avatars: 20 carved masks, or a selfie that's cartoonized on the phone. Only a 160 px cartoon is uploaded.
- Full-screen "big moments": episode start, challenge win, voted out with torch snuff, reveal.
- Real flame canvas animations.
- A "That's me" button that reclaims a player who rejoins from a new phone.
- `APPV` makes older pages reload themselves.

### Code architecture (`dev/survivor_template.html`, about 114 KB, one file)

**Show data at the top:** `CAST`, tribe colours (`SAVU`), early boots (`EARLY`), scoring constants (`WIN`, `FIN`, `MERGE`, `IMM`, `CH`, `PRED`, `SNUFF`), `EPS` (which episodes can be played), `pickPts(picks, ep)`, `RULES` (the How-to-play HTML).

**Sealed key.** `const KEY="__KEY__"` is filled at build time. `keys()` decodes it as `JSON.parse(atob(KEY.reversed))`. The Survivor shape is `{eps: {"4": {out: [names], imm: [names]}, ...}}`, read by `outIn(e)`, `pickPts` and `reveal()`. It is reversed base64, so it's hidden from casual viewing, not encrypted. That is fine for a family.

**Sync.**
- The whole game is one JSON object stored in Firebase at `wa/games/<CODE>` as `{s: "<json string>"}`. Codes are 4 capital letters.
- **Every change goes through `mutate(fn)`**, a Firebase transaction that re-runs `fn` on the newest copy and bumps `H.v`. Player actions go `send(action)` → `act(player, action)`.
- `tickCheck` runs every second on every phone and does clock-driven steps (challenge time limits, Claude's delayed votes) inside `mutate(tick)`.
- `H` is the live game object (alias `S.G`).
- Avatars live at `wa/av/<pid>` (a `data:image/...` string under 60 KB).
- Daily AI-use counters live at `wa/aiuse/<yyyymmdd>`.

**Phases.** `H.ph` is `lobby` → `game` → `rev`, and `fin` at the finale. `H.done` records which moments happened: `R` reward, `I` immunity, `T` tribal lock, `T2` second tribal, `V` family vote.

**Key functions:**
- game flow: `newGame`, `joinMe`, `claimPlayer`, `createGame`, `act`, `lobbyDo`, `moment`, `twist`, `startEp`, `reveal`
- challenges: `startCh`, `endCh`, `nextType`, `playGame` (full-screen mini-game arena), the `GAMES` table (the 6 newer mini-games: setup, scoring `gameScore`, bot results `botGame`), `onTap` (pointerdown-based taps, needed for Android), `playMem`
- family vote: `readVotes`, `startRevote`, `speakVotes`
- Claude player: `addBot`, `botPredict`, `botChallenge`, `botVote` (fallback when the API is off), `aiBot`, `callBot`, `hostSay`, `callHost`
- UI: `render` / `renderBase`, `chatPanel`, `bigMoment`, `detectMoments`, `scores`, `gameOpts`, `picksBlock`, `bind`
- avatars: `avatar`, `MASKS`, `maskSVG`, `cartoonize`, `avatarSheet`

**Owner-only actions:** `OWNER_ONLY = ["moment","twist","reveal","nextep","finres"]`, plus lobby `ep`/`go`/`tv`/`bot`/`rm`. These are enforced in `act()` and hidden in the UI.

**Test hooks.**
- URL hash `#t1`, `#t2`… gives an **offline** local database (localStorage + BroadcastChannel), so several tabs act as several phones.
- `#u1` gives a separate test identity on the real server.
- `?ai=1` forces the Claude features on in local tests.
- `window.__wa = {S, H, send, mutate, dev}`. `dev(fn)` runs `fn({H, readVotes, pl})` inside a transaction, because Playwright can't reach the script-level `H`.

### Server side (`functions/api/host.js` + `agent.js`)

- `POST /api/host` with `{code, kind, ...}`. The function reads the game from Firebase itself (anonymous REST auth), so a phone can't make it say anything it wants. It calls `claude-haiku-5-5` with `max_tokens` 1500 and writes the result back into the game with an ETag compare-and-swap.
- `GET /api/host` is a health check that tells the page whether AI is available.
- **Kinds:**
  - host lines: `open`, `ch`, `tribal`, `vote`, `recap`
  - player agent (`agent.js`): `chat`, `reach`, `botvote`, `botrevote`, `botpred`, `botname`
- **Caps:** `PER_EPISODE` 60 calls per game per episode, `PER_DAY` 400 across all games, `CHAT_PER_PLAYER` 15 messages per episode.
- **Survivor wording is baked in.** The host `SYSTEM` prompt says "jungle survival show" and "tribal council"; `agent.js` `SYSTEM` describes Survivor scoring; the `facts()` lines talk about tribal; `botname` asks for a castaway-style nickname. You must make all of this depend on the show (section 5).

### Firebase rules (already deployed, don't loosen them)

- `wa/games/$code`: code is 4 capital letters; the value is `{s: string}` with `s` under 300,000 characters.
- `wa/aiuse/$day`: a number.
- `wa/av/$pid`: a string starting with `data:image/`, under 60,000 characters.
- Anonymous auth is required.

Firebase web config (public, already in the page): `apiKey AIzaSyAP2mxi6VePeJfpP0IXMZ5w9DoVnhF06As`, `appId 1:1015992596615:web:911d5eac23520acbbae022`, `databaseURL https://family-game-night-b62a5-default-rtdb.firebaseio.com`. The SDK is the firebase compat SDK 10.12.2 from gstatic.

---

## 4. Recommended approach (simplest that works)

**Copy, don't generalize.** The Survivor season is mid-run and the family plays weekly. A shared engine refactor risks breaking it. So:

1. Copy `dev/survivor_template.html` to `dev/topchef_template.html`. Build it to **`top-chef.html`** at the repo root; Cloudflare serves it at `/top-chef`.
2. **Reuse the same Firebase path and server function.**
   - Store Top Chef games under `wa/games/<CODE>` too, so the deployed rules need no change.
   - Add a field `show: "tc"` to `newGame()`. Survivor games have no `show` field, so treat a missing field as Survivor.
3. **Guard both pages.**
   - The Top Chef page must refuse a game without `show === "tc"`, with the message "That code is a Survivor game. Open it at /watch-along."
   - Add the matching one-line guard to the Survivor template ("That's a Top Chef game. Open it at /top-chef.").
   - Rebuild Survivor with `python3 dev/build.py dev/survivor_template.html watch-along.html from:watch-along.html`. This reuses the sealed key already in the built page, so nobody opens it. A rebuild from the current source is byte-identical to the live page, which I checked.
   - Bump its `APPV`.
4. **Make the server prompts show-aware.**
   - In `host.js` and `agent.js`, branch on `g.show === "tc"` for the system prompt, the scoring summary, the moment wording, and the nickname style (kitchen nickname, still shown as `Name (Claude)`).
   - Leave the Survivor text exactly as it is when `show` is missing.
   - Keep caps, auth and the ETag write loop unchanged.
5. Give the Top Chef page its own `localStorage` prefix: change `"wa5"` in `ls` to something like `"tc1"`. Then a phone that plays both keeps separate identities and picks.
6. Link both games from `index.html`.

---

## 5. Top Chef design (confirm the open questions with Jacob first)

Ask Jacob before building:
- **Which season** are they watching?
- **Where** do they watch it (Bravo live, Peacock)?
- **Which episode** will they start on?

Then build the cast list and the sealed key for that season. Proposed mapping, approved in spirit but not in detail, so show him this table and adjust:

| Survivor version | Top Chef version |
|---|---|
| Draft up to 4 castaways | Draft up to 4 chefs |
| Pick survives the episode: +1 / +2 / +3 | Same (raise the amount later in the season) |
| Pick makes the merge: +5 | No merge. Use "pick reaches Restaurant Wars" or drop it (ask) |
| Pick wins immunity: +2 | Pick wins the **Quickfire**: +2. Pick wins the **Elimination challenge**: +3 |
| Pick in final / wins season: +10 / +25 | Same |
| Home reward challenge | Home challenge at the **Quickfire** |
| Home immunity challenge (winner is safe) | Home challenge at the **Elimination challenge**. Winner is safe at "Judges' table" |
| Predict the boot: +3 | Predict who **packs their knives**: +3. Optional second prediction: who wins the Elimination challenge, +3 |
| "Our tribal" family vote: −5 | **"Judges' table"** family vote: −5, same revote and coin-toss tie rule |
| Twists: second tribal, bonus challenge, no reward | Twists: **double elimination**, **no elimination tonight**, **Last Chance Kitchen return** (a returning chef counts as alive again for anyone who drafted them), bonus challenge, **no Quickfire tonight** |
| Finale: owner enters winner + finalists | Same |
| "The family has spoken." + torch snuff | "Please pack your knives and go." + knife-roll or burner-off animation |

**Sealed key shape for Top Chef** (proposal):

```json
{"eps": {"1": {"out": ["Name"], "qf": ["Name"], "ew": ["Name"], "back": []}, ...}}
```

- `out`: eliminated that episode
- `qf`: Quickfire winner(s)
- `ew`: Elimination winner(s)
- `back`: who returned from Last Chance Kitchen

`back` matters for scoring: rewrite `outBefore`/`outIn` so a returned chef counts as alive again. Leave out any episode you can't confirm. The page should then show "Results not sealed for this episode yet" instead of scoring it wrong.

**Building the key without spoiling anyone:**
1. Look up results from reliable sources (official Bravo pages, Wikipedia's season article).
2. Write `key.json` (git-ignored), seal it with the one-liner in `dev/build.py`, then build.
3. **Never paste names or results into chat, commit messages, logs or test output.** Tests should check structure ("episode 3 has 1 out") and never print names.
4. If the season is still airing, seal only episodes that have aired, and tell Jacob the key will need topping up weekly (without saying what's in it).

**Re-themed mini-games.** Keep the engines and change the skin and copy:
- Fire starter → **Light the burner**
- Coconut toss → **Flip the pancake** or **Plate toss**
- Balance → **Carry the tray**
- Stop the clock → **Pull it at 7.00 s** (perfect sear)
- Number hunt → **Find the ingredients**
- Memory → **Recipe order** (the cooking steps in sequence)
- Puzzle → **Unscramble an ingredient or chef name**
- Slide puzzle → **Plate the dish**
- Reaction → **Order up!**

**Look and feel.** Jacob wants a premium, show-quality look, not cartoony or 80s video game:
- Think brushed stainless steel, matte black, warm copper, chalkboard menus, real flame on a burner, knife and plate motifs.
- Swap the 20 carved masks for 20 chef or food avatars, like toques, aprons and fruit-and-veg faces. Keep the selfie cartoonizer.
- Keep the type system rules already in the Survivor page: display face, readable body, no tiny all-caps labels.
- **Don't use Top Chef's logo, wordmark, theme art or any real chef or judge photos.** Make original art in its spirit and call it something like "Chef Night" in the UI.
- Free AI image generation was used for the Survivor art (vidIQ image tool, about 36 credits, which Jacob approved first). **Ask him before spending any credits.**

---

## 6. Build, test, ship

**Setup (once):**

```bash
cd dev/tests && npm init -y >/dev/null && npm i @fontsource/alfa-slab-one @fontsource/barlow @fontsource/permanent-marker
# Playwright: use the preinstalled one if your environment has it (require('playwright')), else npm i playwright
```

**Build and serve:**

```bash
python3 dev/build.py dev/topchef_template.html top-chef.html key.txt    # also writes dev/serve/index.html
(cd dev/serve && python3 -m http.server 8771 &)
cd dev/tests && node tietest.js      # tests load http://localhost:8771/index.html#t<N>
```

**Tests that exist** (all written for Survivor; copy and adapt the selectors and wording for Top Chef):

| Test | What it covers |
|---|---|
| `tietest.js` | Family-vote ties: revote decides, deadlock goes to a coin toss, 3-way deadlock, no tie |
| `gamestest.js` | Each of the 6 newer mini-games produces a result |
| `touchtest.js` | Pixel 7 touch emulation with finger drift (Android tap bug) |
| `ctrltest.js` | Owner-only controls, and the duplicate-name "That's me" claim |
| `chattest.js` | Claude chat and agent call queueing, with `api/host` mocked |
| `fbtest.js` | A full game night with 3 players. It uses the **real** Firebase server, so it only works where gstatic.com and firebaseio.com are reachable. Some sandboxes block them; then rely on the offline `#t` tests |

**Before you call it done:**
1. Run the adapted tests on the Top Chef page.
2. Run `tietest.js` and `ctrltest.js` on the rebuilt Survivor page, to prove you didn't break it.
3. After the push, load `https://family-game-night-d5d.pages.dev/top-chef` and check:
   - `GET /api/host` reports AI available.
   - A throwaway game can be created, joined from a second tab, and played through one challenge.
4. Delete the throwaway game from `wa/games/`.
5. Don't open, read or change `PRRN`.

**Phone gotchas already solved in Survivor (keep them):**
- `pointerdown` taps via `onTap` with `touch-action: none`.
- Don't redraw during a memory round.
- Only the newest vote slip animates.
- The body background must stay transparent behind the fixed hero.
- Rendering on the landing page must not run before a game exists (`if(!S.code && !S.creating) return;`).

---

## 7. Report back to Jacob

Keep the message short and plain:
- the link (`/top-chef`)
- how to start a game
- which episode the sealed results cover, **without naming anyone**
- what you'd like him to decide next

Ask before adding anything beyond the agreed scope.
