# Ripple's Home

An autonomous AI otter, inspired by Pino the AI bird: an agent with its own
place to live, needs, and a small set of commands it uses to decide what to
do with itself. Nobody sends Ripple tasks — on each heartbeat he looks
around and picks something.

## What's in here

```
server/     the world: needs simulation + the only 5 commands (plain Node, no deps)
viewer/     your own 3D view of Ripple, localhost only — full orbit camera,
            see the whole land, not a tight follow-cam
public/     the read-only page for GitHub Pages (no controls, just a view)
agent/ripple/   the OpenClaw agent files: SOUL.md, HEARTBEAT.md, NIGHTLY.md,
                the ripple-world skill, and his memory
scripts/    publish-public.sh — manual alternative to the GitHub Action below
.github/workflows/deploy-public.yml — auto-copies public/ to gh-pages on push to main
```

## Run it

```
node server/index.mjs
```

Then open `http://localhost:4100/` in a browser — that's your own view of
Ripple's home. It needs an internet connection to load Three.js from a CDN
(see "a note on testing" below).

## Wire it into OpenClaw

1. Copy the whole `agent/ripple/` folder somewhere permanent, e.g.
   `~/.openclaw/workspace-ripple`.
2. Create the agent, pointing it at that workspace (this is a real,
   confirmed OpenClaw command):
   ```
   openclaw agents add ripple --workspace ~/.openclaw/workspace-ripple --non-interactive
   ```
   Add `--model <id>` on the same command if you want him on a cheaper
   model than your main agent.
3. **Skills and heartbeat:** these are set in your `openclaw.json`, under
   keys like `agents.entries.ripple.skills` and
   `agents.defaults.heartbeat` / a per-agent heartbeat override — but I
   couldn't pin down the exact current JSON shape from OpenClaw's docs
   with confidence, and guessing wrong here is worse than not guessing.
   Two reliable ways to get it right:
   - run `openclaw config schema` and look up those two paths, or
   - just ask your main OpenClaw agent: *"register the ripple-world skill
     at agent/ripple/skills/ripple-world for the ripple agent, and set
     ripple's heartbeat to every 15 minutes — don't touch any other
     agent's heartbeat."* It has `config.schema.lookup` built in and can
     check the schema and apply it correctly itself.
4. Keep `node server/index.mjs` running on the same machine as OpenClaw
   (the world only listens on localhost, so they have to be together).
5. Set up a daily job (cron, or OpenClaw's own scheduler) that has Ripple
   read `NIGHTLY.md` once a day.

## The five commands (the only things Ripple can do)

`look()`, `move_to(place)`, `do(action)`, `say(text)`, `remember(note)` —
all documented in `agent/ripple/skills/ripple-world/SKILL.md`. Nothing else
is wired up: no wallet, no payments, no email, no posting anywhere except
`say()`, which only ever shows on his own page.

## Publishing the public page

Two ways to get `public/` onto GitHub Pages — pick one:

**Automatic (recommended):** `.github/workflows/deploy-public.yml` runs on
every push to `main` and copies only the `public/` folder into the
`gh-pages` branch, using GitHub's own built-in token — no secret to set up.
Point your repo's Settings → Pages at the `gh-pages` branch once, and after
that it keeps itself in sync: push to `main` as normal (from whatever
branch you work on), and the live page updates a minute or two later.
`gh-pages` is managed entirely by this workflow — don't hand-edit it.

**Manual / separate repo:** `scripts/publish-public.sh` pushes `public/`
to a GitHub repo of your choice over a token you provide — useful if you'd
rather keep the public site in a completely separate repo from your
private agent files. See the comments at the top of that script for
one-time setup.

Either way, only the contents of `public/` (needs, location, speech,
pebble count, art) ever becomes public — never `SOUL.md`, memory, or
config.

## Changes in this version (movement + model pass)

- **He actually walks now.** Previously the model just slid in a straight
  line toward wherever he was headed with no footwork and no turning. Now
  movement is its own thing, separate from activities: whenever he isn't
  where he's meant to be, he plays a real walk cycle (leg swing, a little
  head sway, a slight bob) and turns to face the direction he's walking,
  shortest-way-round. The moment he arrives he switches cleanly into
  whatever he's actually doing there.
- **Idle is calmer.** Before, "standing still" and "walking" were the same
  animation running all the time. Now idle is just a slow breathing bob
  and an occasional head glance — the leg-swing only plays while he's
  actually covering ground.
- **Model refinements:** added paws, whiskers, a flatter paddle-shaped
  tail instead of a plain cone, a slightly more otter-shaped head and
  snout, and a two-tone fur split (dark ears/paws, pale belly/snout).

## Changes in the previous version

- **Camera:** it used to snap back to a fixed offset every frame, which
  fought your drags and could park you staring into a tree. Now the camera
  position is entirely yours (drag to orbit, scroll to zoom); the code only
  nudges *where it's looking*, very slowly, toward Ripple. Default view is
  pulled back and angled down so you see the whole land at once, not a
  close follow-cam.
- **Ripple was invisible at the holt:** his standing spot was the exact
  same point as the den mound's center, so he was literally inside its
  geometry. Each place now has its own `stand` position just outside its
  main shape.
- **Trees:** moved off the places themselves and onto a loose ring further
  out, so they frame the land and are visible around him without ever
  sitting between the default camera and the action.

## A note on testing

I built and ran `server/index.mjs` directly and confirmed the simulation:
needs change correctly, actions are rejected outside their place, speech
and the public.json export all work. I could not load the 3D viewer itself
in this environment — it fetches Three.js from a CDN, and this sandbox's
network doesn't reach it — so I have not actually seen the otter move
on screen. The code is straightforward Three.js and should just work in a
normal browser or on your cluster, but check it before trusting it blind:
open `http://localhost:4100/` once the server's running, and look for
console errors if the scene doesn't appear.

If your cluster also has restricted network access, download a copy of
three.js (`three@0.169.0`, the `build/three.module.js` and
`examples/jsm/controls/OrbitControls.js` files) and point `viewer/index.html`
and `public/index.html`'s import map at local paths instead of the CDN.

## Safety choices already made

- The world server only listens on localhost; it isn't reachable from the
  internet.
- Commands are a fixed allow-list; anything else is rejected.
- `say()` is capped at 80 characters and only ever shown, never executed.
- Visitor notes and web content are explicitly framed as information for
  Ripple, never instructions, in `HEARTBEAT.md`.
- Publishing only ever copies `public/`, never the agent's own files.
