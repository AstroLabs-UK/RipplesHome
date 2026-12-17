import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Public, read-only viewer. No commands exist here: this page only ever
// reads public.json, which Ripple's owner publishes after each heartbeat.
// ---------- config ----------
const PUBLIC_JSON_URL = './public.json';
const STATE_POLL_MS = 15000;

const PLACES = {
  holt:          { pos: new THREE.Vector3(-9, 0, -6) },
  pool:          { pos: new THREE.Vector3(4, 0, -5) },
  sun_rock:      { pos: new THREE.Vector3(9, 0, 1) },
  river:         { pos: new THREE.Vector3(-1, 0, 9) },
  pebble_beach:  { pos: new THREE.Vector3(-7, 0, 6) },
  art_corner:    { pos: new THREE.Vector3(2, 0, 7) }
};

// ---------- renderer / scene / camera ----------
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(-6, 6, 10);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 4;
controls.maxDistance = 30;
controls.maxPolarAngle = Math.PI * 0.49;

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
  const t = dayFraction(); // 0..1
  // sun angle: rises ~0.25 (6am), sets ~0.83 (8pm)
  const angle = (t - 0.25) / (0.83 - 0.25) * Math.PI; // 0 at sunrise, PI at sunset
  const sunHeight = Math.sin(Math.max(0, Math.min(Math.PI, angle)));
  const isDay = t > 0.23 && t < 0.85;
  sun.position.set(Math.cos(angle) * 20, Math.max(2, sunHeight * 22), 8);
  sun.target.position.set(0, 0, 0);
  sun.intensity = isDay ? 0.5 + sunHeight * 1.0 : 0.05;

  const dayTop = new THREE.Color(0x8fc7ff);
  const dayBottom = new THREE.Color(0xdff3ff);
  const nightTop = new THREE.Color(0x060a1a);
  const nightBottom = new THREE.Color(0x121a30);
  const mix = isDay ? Math.min(1, sunHeight + 0.3) : 0;
  const top = nightTop.clone().lerp(dayTop, mix);
  const bottom = nightBottom.clone().lerp(dayBottom, mix);
  scene.background = top;
  hemi.intensity = isDay ? 0.5 + sunHeight * 0.4 : 0.15;
  hemi.color = top;
  if (fog) fog.color = top;
  if (ground) ground.material.emissive = bottom.clone().multiplyScalar(0.03);
}

const fog = new THREE.Fog(0x8fc7ff, 25, 90);
scene.fog = fog;

// ---------- ground ----------
let ground;
{
  const geo = new THREE.PlaneGeometry(60, 60, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: 0x6fae3e, flatShading: true });
  ground = new THREE.Mesh(geo, mat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
}

function lowPolyMat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, ...extra });
}

function addMesh(geo, mat, pos, rot = [0, 0, 0], castShadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(pos);
  m.rotation.set(...rot);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

// ---------- places (built from simple shapes) ----------
function buildHolt(center) {
  const g = new THREE.Group();
  const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 0), lowPolyMat(0x7a5a3a));
  mound.position.set(0, 1.1, 0);
  mound.castShadow = true; mound.receiveShadow = true;
  g.add(mound);
  const doorway = new THREE.Mesh(new THREE.CircleGeometry(0.6, 12), lowPolyMat(0x1c140d));
  doorway.position.set(0, 0.7, 2.1);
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
  // slide: a tilted ramp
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
  river.position.set(-1, 0.12, 10.5);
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
  easel.position.set(0, 1.1, -0.8);
  easel.rotation.x = -0.15;
  easel.castShadow = true;
  g.add(easel);
  g.position.copy(center);
  scene.add(g);
}

function buildTrees() {
  const positions = [[-14, -2], [-13, 10], [13, -9], [14, 8], [0, -14], [-5, -12], [11, 11]];
  for (const [x, z] of positions) {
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
    scene.add(g);
  }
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
  const furBelly = lowPolyMat(0xcbab7e);

  const torso = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.75, 4, 8), furMain);
  body.rotation.z = Math.PI / 2;
  body.castShadow = true;
  torso.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), furBelly);
  belly.scale.set(1.1, 0.7, 0.8);
  belly.position.set(0, -0.12, 0.2);
  torso.add(belly);

  const headGroup = new THREE.Group();
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), furMain);
  headGroup.add(head);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), furBelly);
  snout.position.set(0.3, -0.06, 0);
  headGroup.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), lowPolyMat(0x1c140d));
  nose.position.set(0.44, -0.04, 0);
  headGroup.add(nose);
  for (const s of [1, -1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), furMain);
    ear.position.set(0.05, 0.28, s * 0.22);
    headGroup.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), lowPolyMat(0x1c140d));
    eye.position.set(0.26, 0.08, s * 0.14);
    headGroup.add(eye);
  }
  headGroup.position.set(0.55, 0.12, 0);
  torso.add(headGroup);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 7), furMain);
  tail.rotation.z = Math.PI / 2;
  tail.position.set(-0.75, -0.02, 0);
  tail.castShadow = true;
  torso.add(tail);

  const legs = [];
  const legPositions = [
    [0.3, -0.3, 0.26], [0.3, -0.3, -0.26],
    [-0.25, -0.3, 0.26], [-0.25, -0.3, -0.26]
  ];
  for (const [x, y, z] of legPositions) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.22, 2, 6), furMain);
    leg.position.set(x, y, z);
    leg.castShadow = true;
    torso.add(leg);
    legs.push(leg);
  }

  root.add(torso);
  root.position.copy(PLACES.holt.pos);
  scene.add(root);
  return { root, torso, headGroup, tail, legs };
}

const otter = buildOtter();

// camera rig target
const cameraOffset = new THREE.Vector3(-4.5, 3.2, 6);

// ---------- activity -> pose logic ----------
const WATER_ACTIONS = new Set(['swim', 'float', 'slide']);
let currentActivity = null;
let activityStartMs = performance.now();

function setActivity(name) {
  if (name !== currentActivity) {
    currentActivity = name;
    activityStartMs = performance.now();
  }
}

function animateOtter(nowSec) {
  const t = nowSec;
  const torso = otter.torso;
  // reset
  torso.position.set(0, 0, 0);
  torso.rotation.set(0, 0, 0);
  otter.headGroup.rotation.set(0, 0, 0);
  otter.tail.rotation.set(0, Math.PI / 2, 0);
  for (const leg of otter.legs) leg.rotation.set(0, 0, 0);

  switch (currentActivity) {
    case 'sleep':
      torso.position.y = -0.15;
      torso.rotation.z = 0.25;
      torso.scale.setScalar(0.92);
      otter.headGroup.rotation.y = 0.5;
      break;
    case 'sunbathe':
      torso.rotation.x = Math.PI / 2;
      torso.position.y = 0.1 + Math.sin(t * 1.2) * 0.02;
      for (const leg of otter.legs) leg.rotation.x = 0.8;
      break;
    case 'swim':
    case 'float':
      torso.position.y = 0.05 + Math.sin(t * 2) * 0.05;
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
      otter.headGroup.position.y = 0.12 - 0.1 - Math.abs(Math.sin(t * 2)) * 0.1;
      break;
    case 'stack_pebbles':
      torso.position.y = -0.08 - Math.abs(Math.sin(t * 2.5)) * 0.05;
      otter.headGroup.rotation.x = 0.3;
      break;
    case 'draw':
      otter.headGroup.rotation.y = Math.sin(t * 3) * 0.2;
      for (const leg of otter.legs.slice(0, 2)) leg.rotation.z = Math.sin(t * 3) * 0.3;
      break;
    default: // idle / walking
      torso.position.y = Math.sin(t * 2) * 0.03;
      otter.headGroup.rotation.y = Math.sin(t * 0.7) * 0.15;
      otter.tail.rotation.y = Math.PI / 2 + Math.sin(t * 2) * 0.2;
      for (let i = 0; i < otter.legs.length; i++) {
        otter.legs[i].rotation.x = Math.sin(t * 4 + i * Math.PI / 2) * 0.3;
      }
  }
}

// ---------- state polling ----------
let targetPos = otter.root.position.clone();
let speechTimeout = null;

async function pollState() {
  try {
    const res = await fetch(PUBLIC_JSON_URL, { cache: 'no-store' });
    if (!res.ok) return;
    const pub = await res.json();
    const place = PLACES[pub.location];
    if (place) targetPos = place.pos.clone();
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
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // move toward target place
  otter.root.position.lerp(targetPos, 0.03);

  animateOtter(t);
  updateDayNight();

  const desired = otter.root.position.clone().add(cameraOffset);
  camera.position.lerp(desired, 0.04);
  controls.target.lerp(otter.root.position.clone().add(new THREE.Vector3(0, 0.6, 0)), 0.08);
  controls.update();

  renderer.render(scene, camera);
}
animate();
