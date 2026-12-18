import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Public, read-only viewer. No commands exist here: this page only ever
// reads public.json, which Ripple's owner publishes after each heartbeat.
// ---------- config ----------
const PUBLIC_JSON_URL = './public.json';
const STATE_POLL_MS = 15000;

// Where each place sits, and — separately — where Ripple actually stands
// when he's there. The two used to be the same point, which meant he stood
// dead center inside the holt's mound and was hidden behind its walls.
const PLACES = {
  holt:          { pos: new THREE.Vector3(-10, 0, -7),  stand: new THREE.Vector3(-10, 0, -4.3) },
  pool:          { pos: new THREE.Vector3(5, 0, -6),    stand: new THREE.Vector3(5, 0, -2.6) },
  sun_rock:      { pos: new THREE.Vector3(10, 0, 1),    stand: new THREE.Vector3(10, 0.5, 1) },
  river:         { pos: new THREE.Vector3(-1, 0, 10),   stand: new THREE.Vector3(-1, 0, 7.6) },
  pebble_beach:  { pos: new THREE.Vector3(-8, 0, 6),    stand: new THREE.Vector3(-8, 0, 6) },
  art_corner:    { pos: new THREE.Vector3(3, 0, 8),     stand: new THREE.Vector3(3, 0, 8.9) }
};
const SCENE_CENTER = new THREE.Vector3(0, 0, 1);

// ---------- renderer / scene / camera ----------
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 500);
// An elevated, angled overview — a third-angle-style view of the whole
// land, not a tight over-the-shoulder follow cam. Start wide so everything
// is visible, then the person can drag/zoom freely from here.
camera.position.set(22, 20, 26);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 6;
controls.maxDistance = 55;
controls.maxPolarAngle = Math.PI * 0.49;
controls.target.copy(SCENE_CENTER);
controls.update();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- lighting (day/night) ----------
const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x33401f, 0.6);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -25;
sun.shadow.camera.right = 25;
sun.shadow.camera.top = 25;
sun.shadow.camera.bottom = -25;
scene.add(sun);
scene.add(sun.target);

function dayFraction() {
  const d = new Date();
  return (d.getHours() * 60 + d.getMinutes()) / (24 * 60);
}

function updateDayNight() {
  const t = dayFraction();
  const angle = (t - 0.25) / (0.83 - 0.25) * Math.PI;
  const sunHeight = Math.sin(Math.max(0, Math.min(Math.PI, angle)));
  const isDay = t > 0.23 && t < 0.85;
  sun.position.set(Math.cos(angle) * 20, Math.max(2, sunHeight * 22), 8);
  sun.target.position.set(0, 0, 0);
  sun.intensity = isDay ? 0.5 + sunHeight * 1.0 : 0.05;

  const dayTop = new THREE.Color(0x8fc7ff);
  const nightTop = new THREE.Color(0x060a1a);
  const nightBottom = new THREE.Color(0x121a30);
  const mix = isDay ? Math.min(1, sunHeight + 0.3) : 0;
  const top = nightTop.clone().lerp(dayTop, mix);
  const bottom = nightBottom.clone().lerp(new THREE.Color(0xdff3ff), mix);
  scene.background = top;
  hemi.intensity = isDay ? 0.5 + sunHeight * 0.4 : 0.15;
  hemi.color = top;
  if (fog) fog.color = top;
  if (ground) ground.material.emissive = bottom.clone().multiplyScalar(0.03);
}

const fog = new THREE.Fog(0x8fc7ff, 45, 140);
scene.fog = fog;

// ---------- ground ----------
let ground;
{
  const geo = new THREE.PlaneGeometry(90, 90, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: 0x6fae3e, flatShading: true });
  ground = new THREE.Mesh(geo, mat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
}

function lowPolyMat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, ...extra });
}

// ---------- places (built from simple shapes) ----------
function buildHolt(center) {
  const g = new THREE.Group();
  const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 0), lowPolyMat(0x7a5a3a));
  mound.position.set(0, 1.1, 0);
  mound.castShadow = true; mound.receiveShadow = true;
  g.add(mound);
  const doorway = new THREE.Mesh(new THREE.CircleGeometry(0.6, 12), lowPolyMat(0x1c140d));
  doorway.position.set(0, 0.7, 2.15);
  g.add(doorway);
  g.position.copy(center);
  scene.add(g);
}

function buildPool(center) {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.4, 16), lowPolyMat(0x9c9284));
  rim.position.y = 0.2;
  g.add(rim);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 0.3, 16), lowPolyMat(0x2d9cdb, { transparent: true, opacity: 0.85 }));
  water.position.y = 0.3;
  g.add(water);
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 4.5), lowPolyMat(0x6fae3e));
  ramp.position.set(-3, 1.6, -1.5);
  ramp.rotation.x = -0.5;
  ramp.rotation.z = 0.05;
  ramp.castShadow = true;
  g.add(ramp);
  const rampSupport = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3, 0.4), lowPolyMat(0x7a5a3a));
  rampSupport.position.set(-3.6, 1.4, -3);
  g.add(rampSupport);
  g.position.copy(center);
  scene.add(g);
}

function buildSunRock(center) {
  const rock = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.5, 2.2), lowPolyMat(0xb0a28a));
  rock.position.copy(center).add(new THREE.Vector3(0, 0.25, 0));
  rock.castShadow = true; rock.receiveShadow = true;
  scene.add(rock);
}

function buildRiver() {
  const river = new THREE.Mesh(new THREE.BoxGeometry(10, 0.25, 4), lowPolyMat(0x2d7fdb, { transparent: true, opacity: 0.85 }));
  river.position.set(-1, 0.12, 11.5);
  river.rotation.y = 0.15;
  scene.add(river);
}

function buildPebbleBeach(center) {
  const g = new THREE.Group();
  const sand = new THREE.Mesh(new THREE.CircleGeometry(2.6, 14), lowPolyMat(0xd9c38a));
  sand.rotation.x = -Math.PI / 2;
  sand.position.y = 0.02;
  g.add(sand);
  const colors = [0x9a9a9a, 0x8a8a8a, 0xb5b5b5, 0x7e7e7e];
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.18 + Math.random() * 0.12, 6, 5), lowPolyMat(colors[i % colors.length]));
    s.position.set((Math.random() - 0.5) * 3.6, 0.15, (Math.random() - 0.5) * 3.6);
    s.castShadow = true;
    g.add(s);
  }
  g.position.copy(center);
  scene.add(g);
}

function buildArtCorner(center) {
  const g = new THREE.Group();
  const stone = new THREE.Mesh(new THREE.BoxGeometry(2, 0.2, 1.4), lowPolyMat(0x8e8e8e));
  stone.position.y = 0.1;
  g.add(stone);
  const easel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 0.08), lowPolyMat(0xe9dfc8));
  easel.position.set(0, 1.1, -1.1);
  easel.rotation.x = -0.15;
  easel.castShadow = true;
  g.add(easel);
  g.position.copy(center);
  scene.add(g);
}

function buildTree(x, z, scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 2.2, 6), lowPolyMat(0x6b4a30));
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  g.add(trunk);
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 0), lowPolyMat(0x4f8f3a));
  leaves.position.y = 2.9;
  leaves.castShadow = true;
  g.add(leaves);
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  scene.add(g);
}

function buildTrees() {
  // A loose ring well outside the ~13-unit circle the places sit in, so
  // trees frame the land and are visible around Ripple without ever
  // sitting between the default camera and the action.
  const ringRadius = 20;
  const count = 16;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 2 ? 0.12 : -0.08);
    const r = ringRadius + (i % 3) * 2.5;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r + 1;
    buildTree(x, z, 0.85 + (i % 4) * 0.12);
  }
  // a couple of closer trees near the holt and pebble beach, placed to the
  // side rather than in front, so they read as nearby without blocking him
  buildTree(-14.5, -10, 1.0);
  buildTree(-12.5, 9.5, 0.9);
  buildTree(8, -8, 0.95);
}

buildHolt(PLACES.holt.pos);
buildPool(PLACES.pool.pos);
buildSunRock(PLACES.sun_rock.pos);
buildRiver();
buildPebbleBeach(PLACES.pebble_beach.pos);
buildArtCorner(PLACES.art_corner.pos);
buildTrees();

// ---------- Ripple the otter (hand-built, low poly, rigged by groups) ----------
function buildOtter() {
  const root = new THREE.Group();
  const furMain = lowPolyMat(0x7a5436);
  const furDark = lowPolyMat(0x5e4027);
  const furBelly = lowPolyMat(0xcbab7e);
  const darkMat = lowPolyMat(0x1c140d);

  const torso = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.78, 4, 8), furMain);
  body.rotation.z = Math.PI / 2;
  body.castShadow = true;
  torso.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), furBelly);
  belly.scale.set(1.15, 0.65, 0.8);
  belly.position.set(0, -0.14, 0.2);
  torso.add(belly);

  const headGroup = new THREE.Group();
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.33, 10, 8), furMain);
  head.scale.set(1, 0.92, 1);
  headGroup.add(head);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), furBelly);
  snout.scale.set(1.15, 0.85, 0.9);
  snout.position.set(0.32, -0.08, 0);
  headGroup.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), darkMat);
  nose.position.set(0.47, -0.06, 0);
  headGroup.add(nose);
  // whiskers: thin tapered cylinders fanning out from the snout
  for (const side of [1, -1]) {
    for (let i = 0; i < 3; i++) {
      const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.002, 0.34, 4), darkMat);
      whisker.position.set(0.4, -0.06 + i * 0.03, side * 0.1);
      whisker.rotation.z = Math.PI / 2;
      whisker.rotation.y = side * (0.5 + i * 0.22);
      headGroup.add(whisker);
    }
  }
  for (const s of [1, -1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), furDark);
    ear.scale.set(0.8, 1, 0.6);
    ear.position.set(0.03, 0.29, s * 0.23);
    headGroup.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 6), darkMat);
    eye.position.set(0.27, 0.09, s * 0.15);
    headGroup.add(eye);
  }
  headGroup.position.set(0.55, 0.12, 0);
  torso.add(headGroup);

  // tail: tapered and flattened top-to-bottom, like a paddle, not a cone
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.95, 7), furMain);
  tail.rotation.z = Math.PI / 2;
  tail.scale.set(1, 1, 0.55);
  tail.position.set(-0.78, -0.03, 0);
  tail.castShadow = true;
  torso.add(tail);

  const legs = [];
  const paws = [];
  const legPositions = [
    [0.3, -0.3, 0.26], [0.3, -0.3, -0.26],
    [-0.25, -0.3, 0.26], [-0.25, -0.3, -0.26]
  ];
  for (const [x, y, z] of legPositions) {
    const legGroup = new THREE.Group();
    legGroup.position.set(x, y, z);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.2, 2, 6), furMain);
    legGroup.add(leg);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), furDark);
    paw.scale.set(1, 0.6, 1.3);
    paw.position.set(0, -0.17, 0.05);
    legGroup.add(paw);
    legGroup.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    torso.add(legGroup);
    legs.push(legGroup);
    paws.push(paw);
  }

  // torso sits a little above ground so legs/belly don't clip the plane
  torso.position.y = 0.42;
  root.add(torso);
  root.position.copy(PLACES.holt.stand);
  scene.add(root);
  return { root, torso, headGroup, tail, legs, baseY: 0.42 };
}

const otter = buildOtter();

// ---------- activity -> pose logic ----------
let currentActivity = null;
let activityStartMs = performance.now();

function setActivity(name) {
  if (name !== currentActivity) {
    currentActivity = name;
    activityStartMs = performance.now();
  }
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function resetPose() {
  const torso = otter.torso;
  torso.position.set(0, otter.baseY, 0);
  torso.rotation.set(0, 0, 0);
  torso.scale.set(1, 1, 1);
  otter.headGroup.position.set(0.55, 0.12, 0);
  otter.headGroup.rotation.set(0, 0, 0);
  otter.tail.rotation.set(0, Math.PI / 2, 0);
  for (const leg of otter.legs) leg.rotation.set(0, 0, 0);
}

// Walking is driven by how far he physically is from where he's headed,
// not by his activity — so he always visibly walks between places instead
// of popping into his next pose. walkPhase only advances while moving, so
// his legs don't keep swinging the instant he arrives.
function animateWalking(walkPhase) {
  const torso = otter.torso;
  torso.position.y = otter.baseY + Math.sin(walkPhase * 2) * 0.035;
  otter.tail.rotation.y = Math.PI / 2 + Math.sin(walkPhase) * 0.25;
  otter.headGroup.rotation.y = Math.sin(walkPhase * 0.5) * 0.1;
  for (let i = 0; i < otter.legs.length; i++) {
    otter.legs[i].rotation.x = Math.sin(walkPhase * 2 + i * Math.PI / 2) * 0.45;
  }
}

function animateOtter(nowSec, isMoving, walkPhase) {
  const t = nowSec;
  const torso = otter.torso;
  const baseY = otter.baseY;
  resetPose();

  if (isMoving) {
    animateWalking(walkPhase);
    return;
  }

  switch (currentActivity) {
    case 'sleep':
      torso.position.y = baseY - 0.2;
      torso.rotation.z = 0.25;
      torso.scale.setScalar(0.92);
      otter.headGroup.rotation.y = 0.5;
      break;
    case 'sunbathe':
      torso.rotation.x = Math.PI / 2;
      torso.position.y = 0.32 + Math.sin(t * 1.2) * 0.02;
      for (const leg of otter.legs) leg.rotation.x = 0.8;
      break;
    case 'swim':
    case 'float':
      torso.position.y = 0.1 + Math.sin(t * 2) * 0.05;
      torso.rotation.x = currentActivity === 'float' ? Math.PI / 2 + 0.3 : 0.1;
      otter.tail.rotation.y = Math.PI / 2 + Math.sin(t * 6) * 0.5;
      break;
    case 'slide': {
      const dt = (performance.now() - activityStartMs) / 1000;
      torso.position.z = -Math.min(dt * 2, 3);
      torso.rotation.x = 0.4;
      break;
    }
    case 'fish':
    case 'eat':
      otter.headGroup.position.y = 0.12 - Math.abs(Math.sin(t * 2)) * 0.1;
      break;
    case 'stack_pebbles':
      torso.position.y = baseY - 0.1 - Math.abs(Math.sin(t * 2.5)) * 0.05;
      otter.headGroup.rotation.x = 0.3;
      break;
    case 'draw':
      otter.headGroup.rotation.y = Math.sin(t * 3) * 0.2;
      for (const leg of otter.legs.slice(0, 2)) leg.rotation.z = Math.sin(t * 3) * 0.3;
      break;
    default: // standing still, not doing a specific action
      torso.position.y = otter.baseY + Math.sin(t * 1.1) * 0.015;
      otter.headGroup.rotation.y = Math.sin(t * 0.35) * 0.12;
      otter.tail.rotation.y = Math.PI / 2 + Math.sin(t * 0.8) * 0.08;
  }
}

// ---------- state polling ----------
let targetPos = otter.root.position.clone();

async function pollState() {
  try {
    const res = await fetch(PUBLIC_JSON_URL, { cache: 'no-store' });
    if (!res.ok) return;
    const pub = await res.json();
    const place = PLACES[pub.location];
    if (place) targetPos = place.stand.clone();
    updateHud(pub.needs, pub.location_name);
    setActivity(pub.activity);
    showSpeech(pub.speech);
    updateLastSeen(pub.updated_at);
  } catch (e) {
    // public.json not published yet
  }
}

function updateLastSeen(iso) {
  const el = document.getElementById('last-seen');
  if (!el) return;
  if (!iso) { el.textContent = ''; return; }
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  el.textContent = mins <= 1 ? 'just now' : `${mins} min ago`;
}

function updateHud(needs, placeName) {
  if (!needs) return;
  document.getElementById('place-line').textContent = placeName || '—';
  for (const key of ['energy', 'food', 'joy', 'boredom', 'heat']) {
    const el = document.getElementById('bar-' + key);
    if (el) el.style.width = Math.round(needs[key]) + '%';
  }
}

function showSpeech(text) {
  const el = document.getElementById('speech');
  if (text) {
    el.textContent = text;
    el.style.display = 'block';
  } else {
    el.style.display = 'none';
  }
}

pollState();
setInterval(pollState, STATE_POLL_MS);

// ---------- render loop ----------
document.getElementById('loading').remove();
const clock = new THREE.Clock();
let walkPhase = 0;
const ARRIVE_EPSILON = 0.08;
function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.1);
  const t = clock.getElapsedTime();

  const toTarget = new THREE.Vector3().subVectors(targetPos, otter.root.position);
  toTarget.y = 0;
  const isMoving = toTarget.length() > ARRIVE_EPSILON;

  if (isMoving) {
    walkPhase += delta * 6;
    // turn to face the direction he's actually walking, shortest-way-round.
    // His model is built facing local +x (the head sits at x > 0), so the
    // yaw that points local +x at toTarget is atan2(-z, x), not atan2(x, z).
    const desiredYaw = Math.atan2(-toTarget.z, toTarget.x);
    otter.root.rotation.y = lerpAngle(otter.root.rotation.y, desiredYaw, 0.1);
  }

  otter.root.position.lerp(targetPos, 0.03);
  animateOtter(t, isMoving, walkPhase);
  updateDayNight();

  // The camera is fully yours: drag to orbit, scroll to zoom. We only ever
  // nudge where it's *looking*, very gently, toward Ripple — we never touch
  // camera.position, so nothing fights your hand on the controls.
  controls.target.lerp(otter.root.position.clone().add(new THREE.Vector3(0, 0.6, 0)), 0.01);
  controls.update();

  renderer.render(scene, camera);
}
animate();
