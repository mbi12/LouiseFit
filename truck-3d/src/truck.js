import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tyreTexture } from './textures.js';

/**
 * truck.js — the Scania S730 Highline exterior, built entirely from code.
 *
 * Front of the truck faces -Z. Cab: 2.5 m wide, floor y=1.12, roof y≈3.85.
 * Doors are hinged groups so they really open. Every painted panel that
 * carries artwork uses a crop of YOUR uploaded skin image.
 */

const PAINT = new THREE.Color('#f2f5fb');
const BLUE = new THREE.Color('#1b3fae');

function paintMat() {
  return new THREE.MeshPhysicalMaterial({
    color: PAINT, metalness: 0.15, roughness: 0.28,
    clearcoat: 1, clearcoatRoughness: 0.12,
  });
}
function bluePaintMat() {
  return new THREE.MeshPhysicalMaterial({
    color: BLUE, metalness: 0.2, roughness: 0.3,
    clearcoat: 1, clearcoatRoughness: 0.15,
  });
}
function chromeMat() {
  return new THREE.MeshStandardMaterial({ color: '#e8ecf2', metalness: 1, roughness: 0.12 });
}
function darkPlasticMat() {
  return new THREE.MeshStandardMaterial({ color: '#1c1e24', metalness: 0.2, roughness: 0.7 });
}
function glassMat() {
  return new THREE.MeshPhysicalMaterial({
    color: '#0d1420', metalness: 0.9, roughness: 0.08,
    transparent: true, opacity: 0.82, envMapIntensity: 1.4,
  });
}
function skinMat(tex) {
  return new THREE.MeshStandardMaterial({
    map: tex, metalness: 0.15, roughness: 0.35,
    polygonOffset: true, polygonOffsetFactor: -1,
  });
}

function box(w, h, d, mat, x = 0, y = 0, z = 0, rounded = 0) {
  const geo = rounded > 0
    ? new RoundedBoxGeometry(w, h, d, 3, rounded)
    : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function plane(w, h, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/* ------------------------------------------------------------------ */
/* Wheels                                                              */
/* ------------------------------------------------------------------ */

function makeWheel(skin) {
  const g = new THREE.Group();
  const R = 0.52, W = 0.34;

  const tyreTex = tyreTexture();
  const treadMat = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.95 });
  const sideMat = new THREE.MeshStandardMaterial({ map: tyreTex, roughness: 0.9 });
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(R, R, W, 40), [treadMat, sideMat, sideMat]);
  tyre.rotation.z = Math.PI / 2;
  tyre.castShadow = true; tyre.receiveShadow = true;
  g.add(tyre);

  // Rim
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, W + 0.02, 28), chromeMat());
  rim.rotation.z = Math.PI / 2;
  rim.castShadow = true;
  g.add(rim);

  // Hub + badge
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, W + 0.06, 20), chromeMat());
  hub.rotation.z = Math.PI / 2;
  g.add(hub);
  const badge = plane(0.14, 0.14, skinMat(skin.badgeSmall), 0, 0, 0);
  badge.rotation.y = Math.PI / 2;
  badge.position.x = (W + 0.06) / 2 + 0.002;
  g.add(badge);
  const badge2 = badge.clone();
  badge2.rotation.y = -Math.PI / 2;
  badge2.position.x = -((W + 0.06) / 2 + 0.002);
  g.add(badge2);

  // Lug nuts
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 6), chromeMat());
    lug.rotation.z = Math.PI / 2;
    lug.position.set((W + 0.02) / 2, Math.cos(a) * 0.19, Math.sin(a) * 0.19);
    g.add(lug);
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* Doors (hinged, openable)                                            */
/* ------------------------------------------------------------------ */

function makeDoor(skin, side) {
  // side: -1 left (driver), +1 right. Hinge at the FRONT edge of the door.
  const DOOR_W = 1.8, DOOR_H = 2.23, DOOR_Y = 1.12 + DOOR_H / 2;
  const hingeZ = -2.35;

  const pivot = new THREE.Group();
  pivot.position.set(side * 1.25, 0, hingeZ);

  const body = new THREE.Group();
  body.position.set(0, 0, DOOR_W / 2); // door extends rearward from hinge
  pivot.add(body);

  const tex = side < 0 ? skin.doorLeft : skin.doorRight;
  const outer = plane(DOOR_W, DOOR_H, skinMat(tex), 0, DOOR_Y, 0, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0);
  // plane() with rotation: position it on the outer face
  outer.position.set(side * 0.012, DOOR_Y, 0);
  body.add(outer);

  // Door structure behind the skin panel
  const frame = box(0.06, DOOR_H, DOOR_W, paintMat(), 0, DOOR_Y, 0, 0.02);
  body.add(frame);

  // Window glass (sits over the black window area of the skin)
  const glass = plane(1.42, 0.68, glassMat(), side * 0.045, 2.86, 0, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0);
  body.add(glass);

  // Handle
  const handle = box(0.03, 0.05, 0.34, chromeMat(), side * 0.05, 2.18, 0.62);
  body.add(handle);

  // Lower blue trim echoing the skin swoosh
  const trim = box(0.02, 0.16, DOOR_W - 0.1, bluePaintMat(), side * 0.045, 1.32, 0);
  body.add(trim);

  pivot.userData = { side, open: false, target: 0, angle: 0 };
  return pivot;
}

/* ------------------------------------------------------------------ */
/* Main build                                                          */
/* ------------------------------------------------------------------ */

export function buildTruck(skin) {
  const truck = new THREE.Group();
  const paint = paintMat();
  const blue = bluePaintMat();
  const chrome = chromeMat();
  const dark = darkPlasticMat();

  const CAB_W = 2.5, CAB_X = CAB_W / 2; // 1.25
  const FLOOR = 1.12, ROOF = 3.85;

  /* ---------------- Chassis ---------------- */
  const chassis = new THREE.Group();
  for (const sx of [-0.42, 0.42]) {
    chassis.add(box(0.16, 0.24, 6.4, dark, sx, 0.62, 0.25));
  }
  chassis.add(box(1.0, 0.1, 6.2, dark, 0, 0.52, 0.25)); // crossmembers hint
  truck.add(chassis);

  /* ---------------- Cab shell ---------------- */
  const cab = new THREE.Group();
  truck.add(cab);

  // Lower front (grille surround) — z -3.0 .. -2.72, y 1.05 .. 2.45
  cab.add(box(CAB_W, 1.4, 0.28, paint, 0, 1.75, -2.86, 0.04));

  // Windshield frame + glass (sloped)
  const wsAngle = Math.atan2(0.28, 1.1); // run/rise
  const wsLen = Math.hypot(0.28, 1.1);
  const ws = plane(2.3, wsLen, glassMat(), 0, 3.0, -2.86, -wsAngle, 0, 0);
  cab.add(ws);
  // Windshield pillars
  for (const sx of [-1.18, 1.18]) {
    const p = box(0.14, wsLen, 0.1, paint, sx, 3.0, -2.86, 0.02);
    p.rotation.x = -wsAngle;
    cab.add(p);
  }
  // Centre divider
  const div = box(0.06, wsLen, 0.06, paint, 0, 3.0, -2.86, 0.01);
  div.rotation.x = -wsAngle;
  cab.add(div);

  // Roof
  cab.add(box(CAB_W, 0.3, 3.32, paint, 0, ROOF - 0.15, -1.06, 0.05));
  // Roof artwork (sunroof panel from the skin)
  const roofArt = plane(1.7, 1.7, skinMat(skin.roofPanel), 0, ROOF + 0.002, -1.1, -Math.PI / 2, 0, 0);
  cab.add(roofArt);

  // Sun visor with roof-front artwork
  cab.add(box(2.4, 0.22, 0.5, paint, 0, 3.62, -2.95, 0.03));
  const visorArt = plane(2.2, 0.2, skinMat(skin.roofFront), 0, 3.62, -3.205, 0, Math.PI, 0);
  cab.add(visorArt);

  // Rear cab panel + rear griffin artwork
  cab.add(box(CAB_W, ROOF - 1.05, 0.12, paint, 0, (ROOF + 1.05) / 2, 0.6, 0.03));
  const rearArt = plane(1.9, 1.7, skinMat(skin.rearGriffin), 0, 2.45, 0.665, 0, 0, 0);
  cab.add(rearArt);

  // Side structure: front pillars + rear side panels (door opening between)
  for (const side of [-1, 1]) {
    const sx = side * CAB_X;
    // A-pillar / front side (z -3.0 .. -2.35)
    cab.add(box(0.1, ROOF - 1.05, 0.65, paint, sx, (ROOF + 1.05) / 2, -2.675, 0.02));
    // Rear side panel (z -0.55 .. 0.6)
    cab.add(box(0.1, ROOF - 1.05, 1.15, paint, sx, (ROOF + 1.05) / 2, 0.025, 0.02));
    // Side artwork strips on rear panels
    const stripTex = side < 0 ? skin.stripLeft : skin.stripRight;
    const strip = plane(1.05, 2.5, skinMat(stripTex), side * (CAB_X + 0.055), 2.45, 0.025, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0);
    cab.add(strip);
    // Upper side panel artwork (vertical SCANIA)
    const sideArt = plane(0.9, 1.5, skinMat(skin.sidePanel), side * (CAB_X + 0.055), 3.0, 0.025, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0);
    cab.add(sideArt);
    // Lower side skirt below door + steps
    cab.add(box(0.08, 0.37, 1.8, blue, side * (CAB_X - 0.02), 0.94, -1.45, 0.02));
    const skirtArt = plane(1.7, 0.34, skinMat(skin.stripHighway), side * (CAB_X + 0.025), 0.94, -1.45, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0);
    cab.add(skirtArt);
    for (let i = 0; i < 3; i++) {
      cab.add(box(0.34, 0.05, 0.9, dark, side * (CAB_X + 0.12), 0.98 - i * 0.22, -1.45, 0.01));
    }
    // Blue wheel-arch trim over front wheel
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 10, 24, Math.PI), blue);
    arch.position.set(side * (CAB_X + 0.01), 0.52, -2.2);
    arch.rotation.y = Math.PI / 2;
    arch.castShadow = true;
    cab.add(arch);
  }

  /* ---------------- Grille & front ---------------- */
  const front = new THREE.Group();
  truck.add(front);

  // Upper front artwork (badge panel above grille)
  front.add(plane(1.9, 0.85, skinMat(skin.frontUpper), 0, 2.28, -3.005, 0, Math.PI, 0));
  // Grille artwork panel
  front.add(plane(1.9, 1.45, skinMat(skin.grille), 0, 1.62, -3.005, 0, Math.PI, 0));

  // Chrome grille frame + slats over the artwork
  front.add(box(1.7, 0.08, 0.04, chrome, 0, 2.12, -3.02));
  front.add(box(1.7, 0.08, 0.04, chrome, 0, 1.86, -3.02));
  front.add(box(1.7, 0.08, 0.04, chrome, 0, 1.6, -3.02));
  front.add(box(1.7, 0.08, 0.04, chrome, 0, 1.34, -3.02));
  // Grille badge
  front.add(plane(0.3, 0.3, skinMat(skin.badge), 0, 2.28, -3.03, 0, Math.PI, 0));

  // Headlights
  const headlightMats = [];
  for (const side of [-1, 1]) {
    const housing = box(0.52, 0.34, 0.1, dark, side * 0.98, 1.78, -3.0, 0.03);
    front.add(housing);
    const lensMat = new THREE.MeshStandardMaterial({
      color: '#dfe9ff', emissive: '#bcd2ff', emissiveIntensity: 0.25,
      metalness: 0.4, roughness: 0.15,
    });
    headlightMats.push(lensMat);
    front.add(plane(0.44, 0.26, lensMat, side * 0.98, 1.78, -3.055, 0, Math.PI, 0));
    // LED strip
    const ledMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.6 });
    headlightMats.push(ledMat);
    front.add(box(0.44, 0.045, 0.02, ledMat, side * 0.98, 1.94, -3.05));
    // Indicator
    const indMat = new THREE.MeshStandardMaterial({ color: '#ff9f1a', emissive: '#ff9f1a', emissiveIntensity: 0.3 });
    headlightMats.push(indMat);
    front.add(box(0.12, 0.1, 0.02, indMat, side * 0.78, 1.62, -3.05));
  }

  // Bumper
  front.add(box(2.4, 0.42, 0.22, dark, 0, 1.12, -3.02, 0.05));
  front.add(box(2.4, 0.14, 0.24, blue, 0, 0.94, -3.02, 0.03));
  // Fog lights
  const fogMat = new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#ffe9a8', emissiveIntensity: 0.2 });
  headlightMats.push(fogMat);
  for (const side of [-1, 1]) {
    front.add(box(0.3, 0.12, 0.03, fogMat, side * 0.85, 1.12, -3.13));
  }
  // Number plate
  front.add(box(0.52, 0.13, 0.02, new THREE.MeshStandardMaterial({ color: '#f5f7fa', roughness: 0.4 }), 0, 1.12, -3.135));

  /* ---------------- Mirrors ---------------- */
  for (const side of [-1, 1]) {
    const arm = box(0.04, 0.04, 0.5, dark, side * 1.32, 3.15, -2.62);
    truck.add(arm);
    const head = box(0.08, 0.62, 0.3, dark, side * 1.38, 2.95, -2.85, 0.03);
    truck.add(head);
    const mirrorFace = plane(0.26, 0.56, new THREE.MeshStandardMaterial({ color: '#cfd8e6', metalness: 1, roughness: 0.05 }), side * 1.425, 2.95, -2.85, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0);
    truck.add(mirrorFace);
    const badgeBack = plane(0.2, 0.2, skinMat(skin.badgeSmall), side * 1.345, 2.95, -2.85, 0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0);
    truck.add(badgeBack);
  }

  /* ---------------- Roof details ---------------- */
  // Marker lights
  const markerMat = new THREE.MeshStandardMaterial({ color: '#ffb020', emissive: '#ffb020', emissiveIntensity: 0.4 });
  headlightMats.push(markerMat);
  for (let i = -2; i <= 2; i++) {
    truck.add(box(0.09, 0.05, 0.03, markerMat, i * 0.32, 3.78, -2.78));
  }
  // Air horns
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.09, 0.55, 16), chrome);
    horn.rotation.x = Math.PI / 2;
    horn.position.set(side * 0.55, 3.82, -2.3);
    horn.castShadow = true;
    truck.add(horn);
  }
  // Sunroof hint
  truck.add(box(0.7, 0.03, 0.7, dark, 0, 3.86, -1.1));

  /* ---------------- Exhaust & tanks ---------------- */
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 20), chrome);
  stack.position.set(1.05, 2.2, 0.85);
  stack.castShadow = true;
  truck.add(stack);
  const stackTip = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.18, 20), dark);
  stackTip.position.set(1.05, 3.55, 0.85);
  truck.add(stackTip);

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.5, 24), chrome);
  tank.rotation.x = Math.PI / 2;
  tank.position.set(0.85, 0.62, -0.9);
  tank.castShadow = true;
  truck.add(tank);

  const batteryBox = box(0.7, 0.4, 0.5, dark, -0.85, 0.62, -0.9);
  truck.add(batteryBox);

  /* ---------------- Rear ---------------- */
  // Fifth wheel
  const fifth = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 28), dark);
  fifth.position.set(0, 1.18, 1.9);
  fifth.castShadow = true;
  truck.add(fifth);

  // Rear lights
  const tailMat = new THREE.MeshStandardMaterial({ color: '#ff2a2a', emissive: '#ff2a2a', emissiveIntensity: 0.35 });
  headlightMats.push(tailMat);
  for (const side of [-1, 1]) {
    truck.add(box(0.34, 0.2, 0.06, tailMat, side * 1.05, 0.85, 3.42));
    // Mudguard over rear wheels
    truck.add(box(0.5, 0.08, 2.4, dark, side * 1.05, 1.12, 2.2));
    // Mudflap
    truck.add(box(0.5, 0.55, 0.03, dark, side * 1.05, 0.55, 3.35));
    const flapBadge = plane(0.22, 0.22, skinMat(skin.badgeSmall), side * 1.05, 0.6, 3.37, 0, 0, 0);
    truck.add(flapBadge);
  }
  // Rear bumper with POWER | PRIDE | LEGACY strip
  truck.add(box(2.3, 0.3, 0.1, dark, 0, 0.7, 3.42));
  truck.add(plane(2.1, 0.28, skinMat(skin.stripPower), 0, 0.7, 3.475, 0, 0, 0));
  // Rear wheel-arch blue trim
  for (const side of [-1, 1]) {
    for (const wz of [1.6, 2.8]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 10, 24, Math.PI), blue);
      arch.position.set(side * 1.06, 0.52, wz);
      arch.rotation.y = Math.PI / 2;
      arch.castShadow = true;
      truck.add(arch);
    }
  }

  /* ---------------- Wheels ---------------- */
  const wheels = [];
  const wheelPositions = [
    [-1.02, 0.52, -2.2], [1.02, 0.52, -2.2],
    [-1.02, 0.52, 1.6], [1.02, 0.52, 1.6],
    [-1.02, 0.52, 2.8], [1.02, 0.52, 2.8],
  ];
  for (const [x, y, z] of wheelPositions) {
    const w = makeWheel(skin);
    w.position.set(x, y, z);
    truck.add(w);
    wheels.push(w);
  }

  /* ---------------- Doors ---------------- */
  const doorL = makeDoor(skin, -1);
  const doorR = makeDoor(skin, 1);
  truck.add(doorL, doorR);

  return {
    group: truck,
    doors: { left: doorL, right: doorR },
    wheels,
    headlightMats,
    setDoors(open) {
      doorL.userData.target = open ? -1.15 : 0;
      doorR.userData.target = open ? 1.15 : 0;
      doorL.userData.open = open;
      doorR.userData.open = open;
    },
    updateDoors(dt) {
      for (const d of [doorL, doorR]) {
        const u = d.userData;
        u.angle += (u.target - u.angle) * Math.min(1, dt * 5);
        d.rotation.y = u.angle;
      }
    },
  };
}
