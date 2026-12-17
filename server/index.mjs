// Ripple's world server. Plain Node http, no dependencies.
// Holds the needs simulation and the only commands an agent may call.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_PATH = path.join(__dirname, 'state.json');
const WORLD_PATH = path.join(__dirname, 'world.json');
const PUBLIC_JSON_PATH = path.join(__dirname, '..', 'public', 'public.json');
const VIEWER_DIR = path.join(__dirname, '..', 'viewer');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const PORT = process.env.PORT || 4100;
const MAX_SPEECH_CHARS = 80;
const ALLOWED_PLACES = new Set();
const world = JSON.parse(fs.readFileSync(WORLD_PATH, 'utf8'));
for (const key of Object.keys(world.places)) ALLOWED_PLACES.add(key);

function loadState() {
  return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
}
function saveState(state) {
  state.updated_at = new Date().toISOString();
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}
function clamp(n) {
  return Math.max(0, Math.min(100, n));
}

// Advance needs for the minutes elapsed since the last update, applying
// natural drift (hunger rises, energy falls, boredom creeps up, heat
// settles toward a neutral 35). The server does this math, never the agent.
function tickNaturalDrift(state) {
  const now = Date.now();
  const last = state.updated_at ? new Date(state.updated_at).getTime() : now;
  const minutes = Math.max(0, (now - last) / 60000);
  if (minutes === 0) return state;
  const n = state.needs;
  n.food = clamp(n.food - 0.15 * minutes);
  n.energy = clamp(n.energy - 0.1 * minutes);
  n.joy = clamp(n.joy - 0.08 * minutes);
  n.boredom = clamp(n.boredom + 0.2 * minutes);
  // heat drifts back toward a neutral 35
  n.heat = clamp(n.heat + (35 - n.heat) * Math.min(1, 0.05 * minutes));
  return state;
}

function applyAction(state, action) {
  const effect = world.effects[action];
  if (!effect) throw new Error(`unknown action: ${action}`);
  const n = state.needs;
  for (const key of ['energy', 'food', 'joy', 'boredom', 'heat']) {
    if (typeof effect[key] === 'number') n[key] = clamp(n[key] + effect[key]);
  }
  // Repeating the same action back-to-back raises boredom extra, so the
  // agent is nudged toward variety rather than looping one action forever.
  state.last_action_counts[action] = (state.last_action_counts[action] || 0) + 1;
  if (state.last_action === action) {
    n.boredom = clamp(n.boredom + 6);
  } else {
    // reset the streak counter for other actions when the action changes
    for (const key of Object.keys(state.last_action_counts)) {
      if (key !== action) state.last_action_counts[key] = 0;
    }
  }
  state.last_action = action;
  return effect.duration_min || 5;
}

function placeAllowsAction(place, action) {
  const p = world.places[place];
  return !!p && p.actions.includes(action);
}

function writePublicJson(state) {
  const pub = {
    location: state.location,
    location_name: world.places[state.location]?.name || state.location,
    activity: state.last_action,
    needs: state.needs,
    speech: state.speech_until && Date.now() < state.speech_until ? state.speech : null,
    pebbles: state.pebbles,
    art: state.art.slice(-12),
    updated_at: state.updated_at
  };
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  fs.writeFileSync(PUBLIC_JSON_PATH, JSON.stringify(pub, null, 2));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj, null, 2);
  res.writeHead(code, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
    'Access-Control-Allow-Origin': '*'
  });
  res.end(body);
}

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};

function serveStatic(res, rootDir, urlPath) {
  let rel = urlPath === '/' ? '/index.html' : urlPath;
  const full = path.normalize(path.join(rootDir, rel));
  if (!full.startsWith(rootDir)) {
    res.writeHead(403);
    return res.end('forbidden');
  }
  fs.readFile(full, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end('not found');
    }
    const ext = path.extname(full);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  // --- Viewer (owner-only, localhost) ---
  if (req.method === 'GET' && url.pathname.startsWith('/public-assets')) {
    return serveStatic(res, PUBLIC_DIR, url.pathname.slice('/public-assets'.length) || '/');
  }
  const API_PATHS = new Set(['/look', '/move_to', '/do', '/say', '/remember', '/state']);
  if (req.method === 'GET' && !API_PATHS.has(url.pathname)) {
    const rel = url.pathname.startsWith('/viewer') ? url.pathname.slice('/viewer'.length) || '/' : url.pathname;
    return serveStatic(res, VIEWER_DIR, rel);
  }

  // --- look(): read-only snapshot ---
  if (req.method === 'GET' && url.pathname === '/look') {
    let state = loadState();
    state = tickNaturalDrift(state);
    saveState(state);
    writePublicJson(state);
    const place = world.places[state.location];
    return sendJson(res, 200, {
      place: state.location,
      place_name: place.name,
      description: place.description,
      possible_actions: place.actions,
      nearby_places: Object.keys(world.places).filter((p) => p !== state.location),
      time: new Date().toISOString(),
      needs: state.needs,
      pebbles: state.pebbles
    });
  }

  // --- commands: only these five exist ---
  if (req.method === 'POST' && url.pathname === '/move_to') {
    const body = await readBody(req).catch(() => ({}));
    const place = body.place;
    if (!ALLOWED_PLACES.has(place)) return sendJson(res, 400, { error: 'unknown place', allowed: [...ALLOWED_PLACES] });
    let state = loadState();
    state = tickNaturalDrift(state);
    state.location = place;
    saveState(state);
    writePublicJson(state);
    return sendJson(res, 200, { ok: true, location: place });
  }

  if (req.method === 'POST' && url.pathname === '/do') {
    const body = await readBody(req).catch(() => ({}));
    const action = body.action;
    let state = loadState();
    state = tickNaturalDrift(state);
    if (!placeAllowsAction(state.location, action)) {
      return sendJson(res, 400, {
        error: 'action not available here',
        location: state.location,
        allowed_here: world.places[state.location].actions
      });
    }
    if (action === 'stack_pebbles') state.pebbles += 1;
    if (action === 'draw') {
      state.art.push({ id: `art-${Date.now()}`, at: new Date().toISOString() });
    }
    const durationMin = applyAction(state, action);
    saveState(state);
    writePublicJson(state);
    return sendJson(res, 200, { ok: true, action, needs: state.needs, duration_min: durationMin });
  }

  if (req.method === 'POST' && url.pathname === '/say') {
    const body = await readBody(req).catch(() => ({}));
    let text = String(body.text || '').slice(0, MAX_SPEECH_CHARS);
    let state = loadState();
    state.speech = text;
    state.speech_until = Date.now() + 60_000;
    saveState(state);
    writePublicJson(state);
    return sendJson(res, 200, { ok: true, text });
  }

  if (req.method === 'POST' && url.pathname === '/remember') {
    // Private: appended to the agent's own memory log by the agent itself.
    // The server only acknowledges; it does not store this (the agent's
    // workspace files are the memory store).
    const body = await readBody(req).catch(() => ({}));
    return sendJson(res, 200, { ok: true, noted: String(body.note || '').slice(0, 500) });
  }

  if (req.method === 'GET' && url.pathname === '/state') {
    let state = loadState();
    state = tickNaturalDrift(state);
    saveState(state);
    return sendJson(res, 200, state);
  }

  res.writeHead(404);
  res.end('not found');
});

server.listen(PORT, () => {
  console.log(`Ripple's world server listening on http://localhost:${PORT}`);
});
