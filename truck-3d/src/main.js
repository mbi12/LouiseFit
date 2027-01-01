import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadSkinTextures } from './textures.js';
import { buildTruck } from './truck.js';
import { buildInterior } from './interior.js';

/* ------------------------------------------------------------------ */
/* Renderer / scene / camera                                           */
/* ------------------------------------------------------------------ */

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#9fb4d8');
scene.fog = new THREE.Fog('#9fb4d8', 30, 90);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 1.0;

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.05, 300);
camera.position.set(8, 3.6, -8);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.8, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 0.4;
controls.maxDistance = 30;
controls.maxPolarAngle = Math.PI * 0.55;
controls.autoRotateSpeed = 1.2;

/* ------------------------------------------------------------------ */
/* Lights                                                              */
/* ------------------------------------------------------------------ */

const hemi = new THREE.HemisphereLight('#dfe9ff', '#3a4152', 0.9);
scene.add(hemi);

const sun = new THREE.DirectionalLight('#fff2dd', 2.2);
sun.position.set(10, 14, -6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -10; sun.shadow.camera.right = 10;
sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
sun.shadow.camera.far = 50;
sun.shadow.bias = -0.0004;
scene.add(sun);

const fill = new THREE.DirectionalLight('#bcd2ff', 0.5);
fill.position.set(-8, 6, 8);
scene.add(fill);

/* ------------------------------------------------------------------ */
/* Showroom floor                                                      */
/* ------------------------------------------------------------------ */

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(40, 64),
  new THREE.MeshStandardMaterial({ color: '#232b3d', roughness: 0.85, metalness: 0.1 }),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const platform = new THREE.Mesh(
  new THREE.CircleGeometry(7.5, 64),
  new THREE.MeshStandardMaterial({ color: '#2b3550', roughness: 0.6, metalness: 0.25 }),
);
platform.rotation.x = -Math.PI / 2;
platform.position.y = 0.01;
platform.receiveShadow = true;
scene.add(platform);

const ring = new THREE.Mesh(
  new THREE.RingGeometry(7.4, 7.55, 80),
  new THREE.MeshStandardMaterial({ color: '#2f6bff', emissive: '#2f6bff', emissiveIntensity: 0.7, roughness: 0.4 }),
);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.02;
scene.add(ring);

const grid = new THREE.GridHelper(80, 80, '#3a4a6e', '#2a3550');
grid.position.y = 0.005;
grid.material.transparent = true;
grid.material.opacity = 0.35;
scene.add(grid);

/* ------------------------------------------------------------------ */
/* Build the truck                                                     */
/* ------------------------------------------------------------------ */

const loaderFill = document.getElementById('loader-fill');
const loaderText = document.getElementById('loader-text');
const loader = document.getElementById('loader');

let truck = null;
let interior = null;
let headlightSpots = [];

async function boot() {
  const skin = await loadSkinTextures((p, msg) => {
    loaderFill.style.width = `${Math.round(p * 100)}%`;
    loaderText.textContent = msg;
  });

  truck = buildTruck(skin);
  scene.add(truck.group);

  interior = buildInterior(skin);
  scene.add(interior.group);
  // Door inner panels ride with the doors
  truck.doors.left.add(interior.doorPanels.left);
  truck.doors.right.add(interior.doorPanels.right);

  // Headlight beams
  for (const side of [-1, 1]) {
    const spot = new THREE.SpotLight('#cfe2ff', 0, 30, 0.32, 0.45, 1.2);
    spot.position.set(side * 0.98, 1.78, -3.05);
    spot.target.position.set(side * 1.1, 0.4, -14);
    spot.castShadow = false;
    scene.add(spot, spot.target);
    headlightSpots.push(spot);
  }

  loaderFill.style.width = '100%';
  loaderText.textContent = 'Ready — Highway Legends';
  setTimeout(() => loader.classList.add('done'), 350);
}

boot();

/* ------------------------------------------------------------------ */
/* Camera presets + smooth transitions                                 */
/* ------------------------------------------------------------------ */

const VIEWS = {
  orbit:     { pos: [8, 3.6, -8],     tgt: [0, 1.8, 0] },
  front:     { pos: [0, 1.7, -9.5],   tgt: [0, 1.7, 0] },
  side:      { pos: [9.5, 2.0, -0.5], tgt: [0, 1.8, 0] },
  rear:      { pos: [6.5, 3.2, 8.5],  tgt: [0, 1.8, 0.5] },
  driver:    { pos: [-0.55, 2.5, -1.35], tgt: [-0.55, 2.15, -2.7] },
  passenger: { pos: [0.55, 2.5, -1.35],  tgt: [0.55, 2.15, -2.7] },
  dash:      { pos: [-0.55, 2.4, -1.95], tgt: [0.35, 2.3, -2.6] },
  top:       { pos: [0, 12, -0.5],    tgt: [0, 1, 0] },
};
const INTERIOR_VIEWS = new Set(['driver', 'passenger', 'dash']);

let camAnim = null;
function flyTo(name) {
  const v = VIEWS[name];
  if (!v) return;
  camAnim = {
    t: 0, dur: 1.4,
    fromPos: camera.position.clone(), toPos: new THREE.Vector3(...v.pos),
    fromTgt: controls.target.clone(), toTgt: new THREE.Vector3(...v.tgt),
  };
  document.querySelectorAll('#cameras button').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === name);
  });
  if (INTERIOR_VIEWS.has(name)) setDoors(true);
}

document.querySelectorAll('#cameras button').forEach((b) => {
  b.addEventListener('click', () => flyTo(b.dataset.cam));
});

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

const state = { doors: false, lights: false, ignition: false, night: false, rotate: false };

const btnDoors = document.getElementById('btn-doors');
const btnLights = document.getElementById('btn-lights');
const btnIgnition = document.getElementById('btn-ignition');
const btnNight = document.getElementById('btn-night');
const btnRotate = document.getElementById('btn-rotate');

function setDoors(open) {
  state.doors = open;
  btnDoors.classList.toggle('on', open);
  truck?.setDoors(open);
}
function setLights(on) {
  state.lights = on;
  btnLights.classList.toggle('on', on);
  headlightSpots.forEach((s) => (s.intensity = on ? 60 : 0));
  truck?.headlightMats.forEach((m) => (m.emissiveIntensity = on ? 2.2 : 0.25));
}
function setIgnition(on) {
  state.ignition = on;
  btnIgnition.classList.toggle('on', on);
  interior?.setIgnition(on);
}
function setNight(on) {
  state.night = on;
  btnNight.classList.toggle('on', on);
  if (on) {
    scene.background.set('#05070f');
    scene.fog.color.set('#05070f');
    sun.intensity = 0.15;
    hemi.intensity = 0.15;
    fill.intensity = 0.05;
    setLights(true);
  } else {
    scene.background.set('#9fb4d8');
    scene.fog.color.set('#9fb4d8');
    sun.intensity = 2.2;
    hemi.intensity = 0.9;
    fill.intensity = 0.5;
    setLights(false);
  }
}

btnDoors.addEventListener('click', () => setDoors(!state.doors));
btnLights.addEventListener('click', () => setLights(!state.lights));
btnIgnition.addEventListener('click', () => setIgnition(!state.ignition));
btnNight.addEventListener('click', () => setNight(!state.night));
btnRotate.addEventListener('click', () => {
  state.rotate = !state.rotate;
  controls.autoRotate = state.rotate;
  btnRotate.classList.toggle('on', state.rotate);
});

/* Help */
const help = document.getElementById('help');
document.getElementById('btn-help').addEventListener('click', () => (help.hidden = false));
document.getElementById('help-close').addEventListener('click', () => (help.hidden = true));
help.addEventListener('click', (e) => { if (e.target === help) help.hidden = true; });

/* ------------------------------------------------------------------ */
/* Click doors to open them (raycast)                                  */
/* ------------------------------------------------------------------ */

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const partLabel = document.getElementById('part-label');
let downPos = null;

renderer.domElement.addEventListener('pointerdown', (e) => {
  downPos = [e.clientX, e.clientY];
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downPos) return;
  const dx = e.clientX - downPos[0], dy = e.clientY - downPos[1];
  downPos = null;
  if (dx * dx + dy * dy > 36) return; // was a drag, not a click
  if (!truck) return;

  pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects([truck.doors.left, truck.doors.right], true);
  if (hits.length) {
    setDoors(!state.doors);
    showLabel(state.doors ? 'Doors open — step inside!' : 'Doors closed');
  }
});

let labelTimer = null;
function showLabel(text) {
  partLabel.textContent = text;
  partLabel.classList.add('show');
  clearTimeout(labelTimer);
  labelTimer = setTimeout(() => partLabel.classList.remove('show'), 2200);
}

/* ------------------------------------------------------------------ */
/* Resize + loop                                                       */
/* ------------------------------------------------------------------ */

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (camAnim) {
    camAnim.t += dt / camAnim.dur;
    const k = easeInOut(Math.min(camAnim.t, 1));
    camera.position.lerpVectors(camAnim.fromPos, camAnim.toPos, k);
    controls.target.lerpVectors(camAnim.fromTgt, camAnim.toTgt, k);
    if (camAnim.t >= 1) camAnim = null;
  }

  truck?.updateDoors(dt);

  // Gentle idle: marker lights breathe, ring pulses at night
  const t = clock.elapsedTime;
  if (state.night) ring.material.emissiveIntensity = 0.6 + Math.sin(t * 2) * 0.25;

  controls.update();
  renderer.render(scene, camera);
}

animate();
