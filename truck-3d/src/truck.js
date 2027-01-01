import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tyreTexture } from './textures.js';

/**
 * truck.js — Scania S730 Highline exterior, v2 "real bodywork".
 *
 * v1 was boxes. v2 bends geometry: crowned roof, curved windshield,
 * recessed chrome grille, glazed sides, dual rear wheels, fender arches,
 * shutlines, wipers, contact shadow. Same envelope as v1 so the interior
 * and cameras stay valid:
 *   width 2.5 · floor y=1.12 · roof y=3.85 · front z=-3.0 · cab rear z=+0.6
 *   door opening z -2.35..-0.55, door hinge at z=-2.35
 * Front of the truck faces -Z.
 */

const PAINT = new THREE.Color('#f2f5fb');
const BLUE = new THREE.Color('#1b3fae');

function paintMat() {
  return new THREE.MeshPhysicalMaterial({
    color: PAINT, metalness: 0.25, roughness: 0.3,
    clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1,
  });
}
function bluePaintMat() {
  return new THREE.MeshPhysicalMaterial({
    color: BLUE, metalness: 0.3, roughness: 0.32,
    clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.1,
  });
}
function chromeMat() {
  return new THREE.MeshStandardMaterial({ color: '#e8ecf2', metalness: 1, roughness: 0.1, envMapIntensity: 1.4 });
}
function darkPlasticMat() {
  return new THREE.MeshStandardMaterial({ color: '#1c1e24', metalness: 0.25, roughness: 0.65 });
}
function glassMat() {
  return new THREE.MeshPhysicalMaterial({
    color: '#1a2836', metalness: 0.6, roughness: 0.08,
    transparent: true, opacity: 0.42, envMapIntensity: 1.6, side: THREE.DoubleSide,
  });
}
function skinMat(tex) {
  return new THREE.MeshStandardMaterial({
    map: tex, metalness: 0.15, roughness: 0.32, envMapIntensity: 0.9,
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

/** Bend a plane's vertices along Z with fn(x, y) → dz. */
function bendGeometry(geo, fn) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, pos.getZ(i) + fn(pos.getX(i), pos.getY(i)));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/* ------------------------------------------------------------------ */
/* Wheels — proper tyres with rounded shoulders, vented rims, duals    */
/* ------------------------------------------------------------------ */

function makeWheel(skin, dual = false) {
  const g = new THREE.Group();
  const R = 0.52;
  const W = dual ? 0.32 : 0.36;

  const treadMat = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.95 });
  const sideMat = new THREE.MeshStandardMaterial({ map: tyreTexture(), roughness: 0.9 });

  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(R, R, W, 44), [treadMat, sideMat, sideMat]);
  tyre.rotation.z = Math.PI / 2;
  tyre.castShadow = true; tyre.receiveShadow = true;
  g.add(tyre);

  // Rounded shoulders
  for (const sx of [-(W / 2 - 0.015), W / 2 - 0.015]) {
    const shoulder = new THREE.Mesh(new THREE.TorusGeometry(R - 0.055, 0.062, 10, 40), treadMat);
    shoulder.rotation.y = Math.PI / 2;
    shoulder.position.x = sx;
    shoulder.castShadow = true;
    g.add(shoulder);
  }

  // Rim body + vented face
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, W + 0.02, 30), chromeMat());
  rim.rotation.z = Math.PI / 2;
  rim.castShadow = true;
  g.add(rim);

  const faceX = W / 2 + 0.015;
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.025, 30), chromeMat());
  face.rotation.z = Math.PI / 2;
  face.position.x = faceX;
  g.add(face);
  const face2 = face.clone();
  face2.position.x = -faceX;
  g.add(face2);

  const holeMat = new THREE.MeshStandardMaterial({ color: '#3a3f4a', metalness: 0.8, roughness: 0.4 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    for (const fx of [faceX + 0.005, -(faceX + 0.005)]) {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10), holeMat);
      hole.rotation.z = Math.PI / 2;
      hole.position.set(fx, Math.cos(a) * 0.185, Math.sin(a) * 0.185);
      g.add(hole);
    }
  }

  // Hub cap + griffin badge
  for (const fx of [faceX + 0.02, -(faceX + 0.02)]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.035, 22), chromeMat());
    cap.rotation.z = Math.PI / 2;
    cap.position.x = fx;
    g.add(cap);
  }
  const badge = plane(0.14, 0.14, skinMat(skin.badgeSmall), 0, 0, 0);
  badge.rotation.y = Math.PI / 2;
  badge.position.x = faceX + 0.04;
  g.add(badge);
  const badge2 = badge.clone();
  badge2.rotation.y = -Math.PI / 2;
  badge2.position.x = -(faceX + 0.04);
  g.add(badge2);

  // Lug nuts
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.31;
    for (const fx of [W / 2 + 0.03, -(W / 2 + 0.03)]) {
      const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.028, 6), chromeMat());
      lug.rotation.z = Math.PI / 2;
      lug.position.set(fx, Math.cos(a) * 0.26, Math.sin(a) * 0.26);
      g.add(lug);
    }
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* Doors (hinged, openable) — same pivot envelope as v1                */
/* ------------------------------------------------------------------ */

function makeDoor(skin, side) {
  const DOOR_W = 1.8, DOOR_H = 2.23, DOOR_Y = 1.12 + DOOR_H / 2;
  const hingeZ = -2.35;

  const pivot = new THREE.Group();
  pivot.position.set(side * 1.25, 0, hingeZ);

  const body = new THREE.Group();
  body.position.set(0, 0, DOOR_W / 2);
  pivot.add(body);

  const trimMat = chromeMat();

  // Outer skin (your artwork)
  const tex = side < 0 ? skin.doorLeft : skin.doorRight;
  body.add(plane(DOOR_W, DOOR_H, skinMat(tex), side * 0.04, DOOR_Y, 0, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0));

  // Thin structure
  body.add(box(0.05, DOOR_H, DOOR_W, paintMat(), 0, DOOR_Y, 0, 0.015));

  // Window glass + chrome outline strips
  body.add(plane(1.42, 0.66, glassMat(), side * 0.02, 3.02, 0, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0));
  body.add(box(0.012, 0.025, 1.46, trimMat, side * 0.018, 3.33, 0));
  body.add(box(0.012, 0.025, 1.46, trimMat, side * 0.018, 2.71, 0));
  body.add(box(0.012, 0.64, 0.025, trimMat, side * 0.018, 3.02, -0.72));
  body.add(box(0.012, 0.64, 0.025, trimMat, side * 0.018, 3.02, 0.72));

  // Handle + key barrel
  body.add(box(0.03, 0.05, 0.34, trimMat, side * 0.05, 2.18, 0.62));
  const key = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 12), trimMat);
  key.rotation.x = Math.PI / 2;
  key.position.set(side * 0.045, 2.1, 0.5);
  body.add(key);

  // Lower blue trim
  body.add(box(0.02, 0.16, DOOR_W - 0.1, bluePaintMat(), side * 0.045, 1.32, 0));

  /* ---- Inner door card: one contoured panel (wood insert + black card) ---- */
  const cardMat = new THREE.MeshStandardMaterial({ color: '#1a1b20', roughness: 0.85 });
  const purpleTrim = new THREE.MeshStandardMaterial({ color: '#6d28d9', metalness: 0.7, roughness: 0.35 });
  const wood = new THREE.MeshPhysicalMaterial({ map: woodTexture(), roughness: 0.4, metalness: 0.05, clearcoat: 0.5 });
  const cx = -side * 0.045; // card face (inward of the door)

  const card = new THREE.Group();
  body.add(card);

  card.add(box(0.05, 2.2, 1.76, cardMat, cx, 2.235, 0, 0.02));
  // Wood insert with purple surround
  card.add(box(0.03, 0.85, 1.5, wood, cx + -side * 0.028, 2.88, 0, 0.01));
  card.add(box(0.012, 0.035, 1.56, purpleTrim, cx + -side * 0.045, 3.325, 0));
  card.add(box(0.012, 0.035, 1.56, purpleTrim, cx + -side * 0.045, 2.435, 0));
  card.add(box(0.012, 0.93, 0.035, purpleTrim, cx + -side * 0.045, 2.88, -0.765));
  card.add(box(0.012, 0.93, 0.035, purpleTrim, cx + -side * 0.045, 2.88, 0.765));
  // Armrest + window switches
  card.add(box(0.16, 0.08, 0.8, cardMat, cx + -side * 0.035, 2.16, 0.1, 0.03));
  card.add(box(0.02, 0.05, 0.34, purpleTrim, cx + -side * 0.06, 2.24, -0.2));
  // Door pull
  card.add(box(0.04, 0.045, 0.26, trimMat, cx + -side * 0.045, 2.5, 0.35, 0.015));
  // Speaker with purple ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 10, 28), purpleTrim);
  ring.rotation.y = Math.PI / 2;
  ring.position.set(cx + -side * 0.03, 1.66, 0.42);
  card.add(ring);
  const cone = new THREE.Mesh(new THREE.CircleGeometry(0.155, 24), cardMat);
  cone.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  cone.position.set(cx + -side * 0.032, 1.66, 0.42);
  card.add(cone);
  // Lower pocket
  card.add(box(0.04, 0.32, 0.75, cardMat, cx + -side * 0.02, 1.42, 0.35, 0.01));

  pivot.userData = { side, open: false, target: 0, angle: 0 };
  return pivot;
}

/* ------------------------------------------------------------------ */
/* Contact shadow (soft ellipse under the truck)                       */
/* ------------------------------------------------------------------ */

function contactShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.translate(128, 64);
  ctx.scale(1, 0.5);
  const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, 122);
  grad.addColorStop(0, 'rgba(0,0,0,0.75)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(-128, -128, 256, 256);
  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(7.4, 3.4),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.022;
  return m;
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
  const rubber = new THREE.MeshStandardMaterial({ color: '#15161a', roughness: 0.9 });

  const CAB_W = 2.5, CAB_X = CAB_W / 2;
  const FLOOR = 1.12, ROOF = 3.85;
  const emissives = []; // headlight & lamp materials

  truck.add(contactShadow());

  /* ---------------- Chassis ---------------- */
  for (const sx of [-0.44, 0.44]) {
    truck.add(box(0.16, 0.24, 6.4, dark, sx, 0.62, 0.25));
  }
  truck.add(box(0.9, 0.08, 6.2, dark, 0, 0.52, 0.25));

  /* ================= CAB ================= */
  const cab = new THREE.Group();
  truck.add(cab);

  /* ---- Roof: crowned, drooping toward the front ---- */
  const roofGeo = new THREE.PlaneGeometry(CAB_W, 3.32, 16, 12);
  bendGeometry(roofGeo, (x, y) => {
    const t = (y + 1.66) / 3.32; // 0 rear → 1 front
    return 0.06 * (1 - (x / 1.25) ** 2) - 0.12 * t ** 3;
  });
  const roofPaint = paint.clone();
  roofPaint.side = THREE.DoubleSide;
  const roof = new THREE.Mesh(roofGeo, roofPaint);
  roof.rotation.x = -Math.PI / 2;
  roof.position.set(0, ROOF, -1.06);
  roof.castShadow = true;
  cab.add(roof);

  // Roof art panel (bends with the crown)
  const roofArtGeo = new THREE.PlaneGeometry(1.7, 1.7, 10, 10);
  bendGeometry(roofArtGeo, (x, y) => 0.06 * (1 - (x / 1.25) ** 2) - 0.12 * ((y + 1.66) / 3.32) ** 3);
  const roofArt = new THREE.Mesh(roofArtGeo, skinMat(skin.roofPanel));
  roofArt.rotation.x = -Math.PI / 2;
  roofArt.position.set(0, ROOF + 0.012, -1.06);
  cab.add(roofArt);

  // Rear roof cap (thickness at the back)
  cab.add(box(CAB_W - 0.06, 0.26, 0.5, paint, 0, ROOF - 0.14, 0.32, 0.05));

  /* ---- Windshield: curved glass, rubber frame, chrome base ---- */
  const rake = 0.2556; // top leans back
  const wsGeo = new THREE.PlaneGeometry(2.26, 1.02, 14, 8);
  bendGeometry(wsGeo, (x) => -0.09 * (x / 1.13) ** 2);
  const ws = new THREE.Mesh(wsGeo, glassMat());
  ws.rotation.x = rake;
  ws.position.set(0, 3.22, -2.85);
  ws.castShadow = true;
  cab.add(ws);

  const wsFrameGeo = new THREE.PlaneGeometry(2.42, 1.16, 14, 8);
  bendGeometry(wsFrameGeo, (x) => -0.09 * (x / 1.21) ** 2);
  const wsFrame = new THREE.Mesh(wsFrameGeo, rubber);
  wsFrame.rotation.x = rake;
  wsFrame.position.set(0, 3.22, -2.83);
  cab.add(wsFrame);

  cab.add(box(2.34, 0.05, 0.05, chrome, 0, 2.7, -2.955)); // chrome base strip

  // Wipers
  for (const sx of [-0.5, 0.35]) {
    const wiper = box(0.62, 0.018, 0.03, rubber, sx, 2.78, -2.94);
    wiper.rotation.x = rake;
    wiper.rotation.z = sx < 0 ? -0.16 : 0.22;
    cab.add(wiper);
  }

  /* ---- A-pillars + front side blocks with quarter glass ---- */
  for (const side of [-1, 1]) {
    const sx = side * CAB_X;
    const pillar = box(0.13, 1.12, 0.16, paint, side * 1.13, 3.24, -2.82, 0.03);
    pillar.rotation.x = rake;
    cab.add(pillar);

    // Front side block z -3.0..-2.35
    cab.add(box(0.12, ROOF - FLOOR, 0.65, paint, sx, (ROOF + FLOOR) / 2, -2.675, 0.03));
    // Quarter window + chrome outline (not a solid slab)
    cab.add(plane(0.5, 0.62, glassMat(), side * (CAB_X + 0.062), 3.14, -2.68, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0));
    cab.add(box(0.012, 0.03, 0.54, chrome, side * (CAB_X + 0.06), 3.46, -2.68));
    cab.add(box(0.012, 0.03, 0.54, chrome, side * (CAB_X + 0.06), 2.82, -2.68));
    cab.add(box(0.012, 0.66, 0.03, chrome, side * (CAB_X + 0.06), 3.14, -2.94));
    cab.add(box(0.012, 0.66, 0.03, chrome, side * (CAB_X + 0.06), 3.14, -2.42));
  }

  /* ---- Rear side panels + windows + skin strips ---- */
  for (const side of [-1, 1]) {
    const sx = side * CAB_X;
    cab.add(box(0.12, ROOF - FLOOR, 1.15, paint, sx, (ROOF + FLOOR) / 2, 0.025, 0.03));
    // Rear side window + chrome outline
    cab.add(plane(0.7, 0.58, glassMat(), side * (CAB_X + 0.062), 3.14, -0.15, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0));
    cab.add(box(0.012, 0.03, 0.74, chrome, side * (CAB_X + 0.06), 3.44, -0.15));
    cab.add(box(0.012, 0.03, 0.74, chrome, side * (CAB_X + 0.06), 2.84, -0.15));
    cab.add(box(0.012, 0.62, 0.03, chrome, side * (CAB_X + 0.06), 3.14, -0.53));
    cab.add(box(0.012, 0.62, 0.03, chrome, side * (CAB_X + 0.06), 3.14, 0.23));
    // Side skin artwork (lower)
    const stripTex = side < 0 ? skin.stripLeft : skin.stripRight;
    cab.add(plane(1.05, 1.7, skinMat(stripTex), side * (CAB_X + 0.065), 1.95, 0.025, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0));
    // Vertical SCANIA strip near the rear edge
    cab.add(plane(0.42, 1.7, skinMat(skin.sidePanel), side * (CAB_X + 0.065), 2.2, 0.42, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0));
    // Door shutlines (front + top edges of the opening)
    cab.add(box(0.015, 2.23, 0.03, rubber, side * (CAB_X + 0.005), 2.235, -2.36));
    cab.add(box(0.015, 0.03, 1.84, rubber, side * (CAB_X + 0.005), 3.36, -1.45));
    cab.add(box(0.015, 0.03, 1.84, rubber, side * (CAB_X + 0.005), 1.11, -1.45));
    // Lower skirt + artwork + steps
    cab.add(box(0.08, 0.34, 1.8, blue, side * (CAB_X - 0.02), 0.95, -1.45, 0.03));
    cab.add(plane(1.7, 0.34, skinMat(skin.stripHighway), side * (CAB_X + 0.03), 0.95, -1.45, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0));
    // Steps: attached to the skirt with riser plates
    for (let i = 0; i < 2; i++) {
      cab.add(box(0.26, 0.045, 0.95, dark, side * (CAB_X + 0.06), 0.86 - i * 0.2, -1.45, 0.01));
      cab.add(box(0.02, 0.2, 0.95, dark, side * (CAB_X + 0.17), 0.96 - i * 0.2, -1.45));
    }
    // Front wheel-arch trim hugging the body
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.045, 10, 26, Math.PI), blue);
    arch.position.set(side * (CAB_X - 0.03), 0.52, -2.2);
    arch.rotation.y = Math.PI / 2;
    arch.castShadow = true;
    cab.add(arch);
  }

  /* ---- Rear cab wall + griffin art ---- */
  cab.add(box(CAB_W, ROOF - 1.05, 0.12, paint, 0, (ROOF + 1.05) / 2, 0.6, 0.03));
  cab.add(plane(1.9, 1.7, skinMat(skin.rearGriffin), 0, 2.45, 0.665, 0, 0, 0));

  /* ================= FRONT ================= */
  const front = new THREE.Group();
  truck.add(front);

  // Front body (below windshield base)
  front.add(box(CAB_W, 1.7, 0.28, paint, 0, 1.87, -2.86, 0.05));

  // Skin artwork: upper badge strip + grille
  front.add(plane(1.9, 0.62, skinMat(skin.frontUpper), 0, 2.41, -3.005, 0, Math.PI, 0));
  front.add(plane(1.9, 1.2, skinMat(skin.grille), 0, 1.56, -3.005, 0, Math.PI, 0));

  // Chrome grille surround + real 3D slats
  front.add(box(1.7, 0.09, 0.06, chrome, 0, 2.14, -3.0, 0.02));
  front.add(box(1.7, 0.09, 0.06, chrome, 0, 0.9, -3.0, 0.02));
  for (const sx of [-0.81, 0.81]) {
    front.add(box(0.09, 1.32, 0.06, chrome, sx, 1.52, -3.0, 0.02));
  }
  for (let i = 0; i < 5; i++) {
    const slat = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 1.56, 14), chromeMat());
    slat.rotation.z = Math.PI / 2;
    slat.position.set(0, 1.02 + i * 0.24, -2.982);
    slat.castShadow = true;
    front.add(slat);
  }
  // Vertical centre bars (Scania style)
  for (const sx of [-0.27, 0.27]) {
    front.add(box(0.05, 1.2, 0.045, chrome, sx, 1.5, -2.985));
  }
  // Griffin badge
  front.add(plane(0.3, 0.3, skinMat(skin.badge), 0, 1.5, -3.045, 0, Math.PI, 0));

  // Headlights — housings, chrome bezel, lens, LED, indicator
  for (const side of [-1, 1]) {
    front.add(box(0.56, 0.4, 0.12, dark, side * 0.98, 1.78, -3.0, 0.04));
    front.add(box(0.48, 0.32, 0.02, chrome, side * 0.98, 1.78, -3.065));
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: '#dfe9ff', emissive: '#bcd2ff', emissiveIntensity: 0.25,
      metalness: 0.3, roughness: 0.12, clearcoat: 1,
    });
    emissives.push(lensMat);
    front.add(box(0.4, 0.22, 0.03, lensMat, side * 0.98, 1.76, -3.07, 0.02));
    const ledMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.6 });
    emissives.push(ledMat);
    front.add(box(0.42, 0.045, 0.02, ledMat, side * 0.98, 1.94, -3.07));
    const indMat = new THREE.MeshStandardMaterial({ color: '#ff9f1a', emissive: '#ff9f1a', emissiveIntensity: 0.3 });
    emissives.push(indMat);
    front.add(box(0.14, 0.09, 0.02, indMat, side * 0.8, 1.6, -3.07));
  }

  // Bumper: body-colour top, dark air dam, plate, fogs, tow hook
  front.add(box(2.44, 0.34, 0.24, paint, 0, 1.2, -3.04, 0.06));
  front.add(box(2.3, 0.18, 0.22, dark, 0, 0.96, -3.03, 0.05));
  front.add(box(0.52, 0.13, 0.02, new THREE.MeshStandardMaterial({ color: '#f5f7fa', roughness: 0.4 }), 0, 1.12, -3.165));
  const fogMat = new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#ffe9a8', emissiveIntensity: 0.2 });
  emissives.push(fogMat);
  for (const side of [-1, 1]) {
    front.add(box(0.3, 0.12, 0.03, fogMat, side * 0.85, 0.98, -3.15));
  }
  front.add(box(0.08, 0.06, 0.1, chrome, -0.6, 1.0, -3.14));

  /* ---- Sun visor with roof-front artwork (bent) ---- */
  /* ---- Sun visor with roof-front artwork (faces out, tucks toward the cab) ---- */
  const visorGeo = new THREE.PlaneGeometry(2.4, 0.5, 14, 4);
  bendGeometry(visorGeo, (x, y) => 0.10 * ((y + 0.25) / 0.5) ** 2 + 0.02 * (x / 1.2) ** 2);
  const visorMat = paint.clone();
  visorMat.side = THREE.DoubleSide;
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.rotation.set(0.5, Math.PI, 0);
  visor.position.set(0, 3.64, -2.98);
  visor.castShadow = true;
  front.add(visor);

  const visorArtGeo = new THREE.PlaneGeometry(2.3, 0.46, 14, 4);
  bendGeometry(visorArtGeo, (x, y) => 0.10 * ((y + 0.23) / 0.46) ** 2 + 0.02 * (x / 1.15) ** 2);
  const visorArtMat = skinMat(skin.roofFront);
  visorArtMat.side = THREE.DoubleSide;
  const visorArt = new THREE.Mesh(visorArtGeo, visorArtMat);
  visorArt.rotation.set(0.5, Math.PI, 0);
  visorArt.position.set(0, 3.63, -3.0);
  front.add(visorArt);

  /* ---- Mirrors (slim dual arms + convex) ---- */
  for (const side of [-1, 1]) {
    truck.add(box(0.03, 0.03, 0.45, dark, side * 1.28, 3.18, -2.62));
    truck.add(box(0.03, 0.32, 0.03, dark, side * 1.34, 3.04, -2.84));
    truck.add(box(0.07, 0.6, 0.28, dark, side * 1.37, 2.9, -2.85, 0.02));
    truck.add(plane(0.25, 0.55, new THREE.MeshStandardMaterial({ color: '#cfd8e6', metalness: 1, roughness: 0.05 }), side * 1.408, 2.9, -2.85, 0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0));
    // Small convex mirror below
    const convex = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), chromeMat());
    convex.rotation.x = Math.PI / 2;
    convex.position.set(side * 1.35, 2.54, -2.78);
    truck.add(convex);
    truck.add(plane(0.2, 0.2, skinMat(skin.badgeSmall), side * 1.332, 2.9, -2.85, 0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0));
  }

  /* ---- Roof details ---- */
  const markerMat = new THREE.MeshStandardMaterial({ color: '#ffb020', emissive: '#ffb020', emissiveIntensity: 0.4 });
  emissives.push(markerMat);
  for (let i = -2; i <= 2; i++) {
    truck.add(box(0.09, 0.05, 0.03, markerMat, i * 0.32, 3.83, -2.7));
  }
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.09, 0.55, 16), chromeMat());
    horn.rotation.x = Math.PI / 2;
    horn.position.set(side * 0.55, ROOF + 0.06, -2.3);
    horn.castShadow = true;
    truck.add(horn);
  }
  // Antennas
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.006, 0.5, 8), dark);
  ant.position.set(1.05, ROOF + 0.28, 0.1);
  truck.add(ant);

  /* ---- Exhaust, tanks, battery box ---- */
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 20), chromeMat());
  stack.position.set(1.05, 2.2, 0.85);
  stack.castShadow = true;
  truck.add(stack);
  const stackTip = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.18, 20), dark);
  stackTip.position.set(1.05, 3.55, 0.85);
  truck.add(stackTip);
  // Heat shield
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.2, 20, 1, true), chromeMat());
  shield.position.set(1.05, 2.5, 0.85);
  truck.add(shield);

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.5, 24), chromeMat());
  tank.rotation.x = Math.PI / 2;
  tank.position.set(0.85, 0.62, -0.9);
  tank.castShadow = true;
  truck.add(tank);
  for (const tz of [-1.4, -0.4]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.02, 8, 28), dark);
    strap.position.set(0.85, 0.62, tz);
    truck.add(strap);
  }
  truck.add(box(0.7, 0.4, 0.5, dark, -0.85, 0.62, -0.9, 0.03));

  /* ---- Fifth wheel ---- */
  const fifth = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 28), dark);
  fifth.position.set(0, 1.18, 1.9);
  fifth.castShadow = true;
  truck.add(fifth);

  /* ---- Rear lights, mudguards, mudflaps, bumper ---- */
  const tailMat = new THREE.MeshStandardMaterial({ color: '#ff2a2a', emissive: '#ff2a2a', emissiveIntensity: 0.35 });
  const amberMat = new THREE.MeshStandardMaterial({ color: '#ff9f1a', emissive: '#ff9f1a', emissiveIntensity: 0.3 });
  emissives.push(tailMat, amberMat);
  for (const side of [-1, 1]) {
    // Taillight cluster on cab rear corners
    truck.add(box(0.16, 0.55, 0.07, dark, side * 1.18, 1.7, 0.66, 0.02));
    truck.add(plane(0.1, 0.34, tailMat, side * 1.18, 1.62, 0.7, 0, 0, 0));
    truck.add(plane(0.1, 0.12, amberMat, side * 1.18, 1.88, 0.7, 0, 0, 0));
    // Mudguards over the outer duals
    truck.add(box(0.55, 0.07, 2.4, rubber, side * 1.08, 1.14, 2.2, 0.02));
    // Mudflaps
    truck.add(box(0.5, 0.55, 0.03, rubber, side * 1.08, 0.55, 3.35));
    truck.add(plane(0.22, 0.22, skinMat(skin.badgeSmall), side * 1.08, 0.6, 3.37, 0, 0, 0));
  }
  truck.add(box(2.3, 0.3, 0.1, dark, 0, 0.7, 3.42, 0.03));
  truck.add(plane(2.1, 0.28, skinMat(skin.stripPower), 0, 0.7, 3.475, 0, 0, 0));
  // Underrun bar
  truck.add(box(2.2, 0.1, 0.06, dark, 0, 0.52, 3.4));

  /* ================= WHEELS ================= */
  const wheels = [];
  // Front axle (single, wide)
  for (const sx of [-1.02, 1.02]) {
    const w = makeWheel(skin, false);
    w.position.set(sx, 0.52, -2.2);
    truck.add(w);
    wheels.push(w);
  }
  // Rear axles — duals
  for (const rz of [1.6, 2.8]) {
    for (const sx of [-1.06, -0.68, 0.68, 1.06]) {
      const w = makeWheel(skin, true);
      w.position.set(sx, 0.52, rz);
      truck.add(w);
      wheels.push(w);
    }
  }
  /* ================= DOORS ================= */
  const doorL = makeDoor(skin, -1);
  const doorR = makeDoor(skin, 1);
  truck.add(doorL, doorR);

  return {
    group: truck,
    doors: { left: doorL, right: doorR },
    wheels,
    headlightMats: emissives,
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
