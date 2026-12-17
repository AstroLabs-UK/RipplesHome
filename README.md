# Ripple's Home

An autonomous AI otter, inspired by Pino the AI bird: an agent with its own
place to live, needs, and a small set of commands it uses to decide what to
do with itself. Nobody sends Ripple tasks — on each heartbeat he looks
around and picks something.

## What's in here

```
server/     the world: needs simulation + the only 5 commands (plain Node, no deps)
viewer/     your own 3D view of Ripple, localhost only
public/     the read-only page for GitHub Pages (no controls, just a view)
agent/ripple/   the OpenClaw agent files: SOUL.md, HEARTBEAT.md, NIGHTLY.md,
                the ripple-world skill, and his memory
scripts/    publish-public.sh — pushes public/ to GitHub Pages
```

## Run it

```
node server/index.mjs
```

Then open `http://localhost:4100/` in a browser — that's your own view of
Ripple's home. It needs an internet connection to load Three.js from a CDN
(see "a note on testing" below).

## Wire it into OpenClaw

1. Copy `agent/ripple/` into a new OpenClaw agent's workspace (or point
   OpenClaw's `agents.list[].workspace` at this folder).
2. Register `skills/ripple-world` as a skill for that agent.
3. Set that agent's heartbeat (e.g. `openclaw config set
   agents.list[].heartbeat.every 15m`). Make sure your main agent keeps its
   own heartbeat setting — don't let this override it.
4. Keep `node server/index.mjs` running wherever OpenClaw runs (same
   machine, since the world only listens on localhost).
5. Set up a daily job (cron, or OpenClaw's own scheduler) that has Ripple
   read `NIGHTLY.md` once a day.

## The five commands (the only things Ripple can do)

`look()`, `move_to(place)`, `do(action)`, `say(text)`, `remember(note)` —
all documented in `agent/ripple/skills/ripple-world/SKILL.md`. Nothing else
is wired up: no wallet, no payments, no email, no posting anywhere except
`say()`, which only ever shows on his own page.

## Publishing the public page

`scripts/publish-public.sh` pushes only the `public/` folder (his needs,
location, speech, pebble count and art — never SOUL.md, memory or
config) to a GitHub repo for GitHub Pages. See the comments at the top of
that script for one-time setup (a repo-scoped token). Run it after a
heartbeat whenever `public/public.json` has changed.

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
