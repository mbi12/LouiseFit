import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  woodTexture, purpleTexture, clusterTexture, screenTexture,
  seatTexture, carpetTexture, plasticTexture,
} from './textures.js';

/**
 * interior.js — the full 3D cabin, modelled to match the reference photo:
 * light wood dashboard & door panels, purple metallic centre console and
 * trim, wood-rim steering wheel, twin-dial cluster, black leather seats.
 *
 * Cab interior: x ∈ [-1.15, 1.15], floor y=1.12, ceiling y=3.55.
 * Driver on the left (x=-0.55), exactly like the photo.
 */

function rbox(w, h, d, mat, x = 0, y = 0, z = 0, r = 0.02) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function plane(w, h, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.receiveShadow = true;
  return m;
}

export function buildInterior(skin) {
  const cabin = new THREE.Group();

  const wood = new THREE.MeshPhysicalMaterial({
    map: woodTexture(), roughness: 0.38, metalness: 0.05,
    clearcoat: 0.6, clearcoatRoughness: 0.25,
  });
  const purple = new THREE.MeshPhysicalMaterial({
    map: purpleTexture(), roughness: 0.28, metalness: 0.85,
    clearcoat: 0.5, clearcoatRoughness: 0.2,
  });
  const purplePlain = new THREE.MeshStandardMaterial({ color: '#6d28d9', metalness: 0.7, roughness: 0.35 });
  const leather = new THREE.MeshStandardMaterial({ map: seatTexture(), roughness: 0.85 });
  const carpet = new THREE.MeshStandardMaterial({ map: carpetTexture(), roughness: 1 });
  const plastic = new THREE.MeshStandardMaterial({ map: plasticTexture(), roughness: 0.8 });
  const greyPad = new THREE.MeshStandardMaterial({ color: '#3a3d46', roughness: 0.9 });
  const darkTrim = new THREE.MeshStandardMaterial({ color: '#14151a', roughness: 0.7 });

  /* ---------------- Shell: floor, ceiling, walls ---------------- */
  cabin.add(box(2.3, 0.06, 3.2, carpet, 0, 1.15, -1.15));                    // floor
  cabin.add(box(2.3, 0.05, 3.2, new THREE.MeshStandardMaterial({ color: '#d8dbe2', roughness: 0.9 }), 0, 3.53, -1.15)); // ceiling
  for (const side of [-1, 1]) {
    cabin.add(box(0.05, 2.4, 3.2, plastic, side * 1.13, 2.33, -1.15));      // inner side walls
  }
  cabin.add(box(2.3, 2.4, 0.05, plastic, 0, 2.33, 0.52));                   // rear wall

  /* ---------------- Dashboard ---------------- */
  const dash = new THREE.Group();
  cabin.add(dash);

  // Main wood dash face
  dash.add(rbox(2.24, 0.62, 0.34, wood, 0, 2.28, -2.52, 0.06));
  // Grey upper pad
  dash.add(rbox(2.24, 0.16, 0.42, greyPad, 0, 2.66, -2.5, 0.05));
  // Lower dash / footwell trim
  dash.add(rbox(2.24, 0.5, 0.3, darkTrim, 0, 1.72, -2.55, 0.05));
  // Purple accent strip along the wood
  dash.add(box(2.2, 0.035, 0.02, purplePlain, 0, 2.0, -2.345));
  dash.add(box(2.2, 0.035, 0.02, purplePlain, 0, 2.56, -2.345));

  // --- Instrument cluster (driver side, like the photo) ---
  const clusterGroup = new THREE.Group();
  clusterGroup.position.set(-0.62, 2.42, -2.42);
  clusterGroup.rotation.x = -0.18;
  dash.add(clusterGroup);
  clusterGroup.add(rbox(0.78, 0.42, 0.1, darkTrim, 0, 0, 0, 0.03));
  // Wood surround
  clusterGroup.add(rbox(0.84, 0.48, 0.04, wood, 0, 0, 0.03, 0.02));
  const clusterMat = new THREE.MeshStandardMaterial({
    map: clusterTexture(), emissive: '#ffffff', emissiveMap: clusterTexture(),
    emissiveIntensity: 0, roughness: 0.4,
  });
  clusterGroup.add(plane(0.72, 0.36, clusterMat, 0, 0, 0.055));

  // --- Centre stack: screen + purple buttons + knobs ---
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTexture(), emissive: '#ffffff', emissiveMap: screenTexture(),
    emissiveIntensity: 0, roughness: 0.3,
  });
  dash.add(rbox(0.62, 0.4, 0.06, darkTrim, 0.28, 2.42, -2.36, 0.02));
  dash.add(plane(0.56, 0.35, screenMat, 0.28, 2.42, -2.325));
  // Purple button banks flanking the screen (as in the photo)
  for (const bx of [0.02, 0.54]) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        dash.add(box(0.055, 0.055, 0.02, purplePlain, bx + c * 0.075, 2.52 - r * 0.09, -2.33));
      }
    }
  }
  // Climate knobs row
  for (const kx of [0.08, 0.28, 0.48]) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 20), purplePlain);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(kx, 2.14, -2.33);
    knob.castShadow = true;
    dash.add(knob);
  }
  // Hazard button (red)
  dash.add(box(0.07, 0.05, 0.02, new THREE.MeshStandardMaterial({ color: '#e11d48', roughness: 0.4 }), 0.28, 2.66, -2.33));

  // --- Vents ---
  const ventMat = darkTrim;
  for (const vx of [-1.02, 1.02]) {
    dash.add(rbox(0.2, 0.16, 0.05, ventMat, vx, 2.42, -2.34, 0.02));
    for (let i = 0; i < 4; i++) {
      dash.add(box(0.16, 0.015, 0.01, greyPad, vx, 2.47 - i * 0.035, -2.31));
    }
  }
  // Passenger glovebox
  dash.add(rbox(0.62, 0.3, 0.03, wood, 0.78, 2.14, -2.345, 0.02));
  dash.add(box(0.3, 0.03, 0.02, purplePlain, 0.78, 2.14, -2.325));

  /* ---------------- Steering wheel ---------------- */
  const wheel = new THREE.Group();
  wheel.position.set(-0.55, 2.22, -2.18);
  wheel.rotation.x = 0.42; // tilted toward driver
  cabin.add(wheel);

  // Rim: black leather + wood top arc (like the photo)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.028, 14, 48), darkTrim);
  rim.castShadow = true;
  wheel.add(rim);
  const woodArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.21, 0.03, 14, 24, Math.PI * 0.9),
    wood,
  );
  woodArc.rotation.z = Math.PI * 0.05;
  woodArc.castShadow = true;
  wheel.add(woodArc);

  // Spokes (3) with purple button pads
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3;
    const spoke = box(0.035, 0.19, 0.03, darkTrim, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0);
    spoke.rotation.z = a - Math.PI / 2;
    wheel.add(spoke);
    const pad = box(0.07, 0.09, 0.035, purplePlain, Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.005);
    pad.rotation.z = a - Math.PI / 2;
    wheel.add(pad);
  }
  // Centre badge (your griffin artwork)
  wheel.add(plane(0.13, 0.13, new THREE.MeshStandardMaterial({ map: skin.badgeSmall, roughness: 0.4 }), 0, 0, 0.02));
  // Column
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 14), darkTrim);
  column.rotation.x = Math.PI / 2 - 0.42;
  column.position.set(0, -0.06, 0.22);
  wheel.add(column);
  // Stalks
  for (const sx of [-0.14, 0.14]) {
    const stalk = box(0.02, 0.02, 0.14, darkTrim, sx, 0.1, 0.06);
    wheel.add(stalk);
  }

  /* ---------------- Centre console (purple, like the photo) ---------------- */
  const consoleGroup = new THREE.Group();
  cabin.add(consoleGroup);
  consoleGroup.add(rbox(0.5, 0.55, 1.5, purple, 0, 1.62, -1.75, 0.08));
  consoleGroup.add(rbox(0.54, 0.08, 1.2, purplePlain, 0, 1.92, -1.8, 0.03));
  // Cup holders
  for (const cz of [-1.35, -1.65]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.05, 20), darkTrim);
    cup.position.set(0, 1.97, cz);
    consoleGroup.add(cup);
  }
  // Gear lever with wood knob
  const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 10), chromeSafe());
  lever.position.set(0, 2.1, -1.95);
  lever.rotation.x = 0.25;
  lever.castShadow = true;
  consoleGroup.add(lever);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 16), wood);
  knob.position.set(0, 2.27, -1.99);
  knob.castShadow = true;
  consoleGroup.add(knob);
  // Purple phone holder on passenger side (as in the photo)
  const phone = rbox(0.06, 0.3, 0.2, purplePlain, 0.62, 2.05, -1.9, 0.02);
  phone.rotation.z = -0.15;
  consoleGroup.add(phone);
  consoleGroup.add(rbox(0.05, 0.06, 0.22, purplePlain, 0.6, 1.92, -1.9, 0.01));

  function chromeSafe() {
    return new THREE.MeshStandardMaterial({ color: '#d7dce6', metalness: 1, roughness: 0.2 });
  }

  /* ---------------- Seats ---------------- */
  function makeSeat(x) {
    const seat = new THREE.Group();
    seat.position.set(x, 1.12, -1.05);
    // Suspension base
    seat.add(rbox(0.5, 0.28, 0.5, darkTrim, 0, 0.14, 0, 0.04));
    seat.add(rbox(0.44, 0.1, 0.44, greyPad, 0, 0.32, 0, 0.03));
    // Cushion
    seat.add(rbox(0.52, 0.14, 0.5, leather, 0, 0.44, 0.02, 0.05));
    // Backrest (reclined)
    const back = rbox(0.52, 0.72, 0.14, leather, 0, 0.86, -0.24, 0.05);
    back.rotation.x = 0.12;
    seat.add(back);
    // Headrest
    seat.add(rbox(0.3, 0.18, 0.12, leather, 0, 1.32, -0.3, 0.04));
    // Armrests
    for (const sx of [-0.3, 0.3]) {
      seat.add(rbox(0.07, 0.06, 0.34, darkTrim, sx, 0.62, 0.02, 0.02));
      seat.add(box(0.04, 0.16, 0.04, darkTrim, sx, 0.52, 0.02));
    }
    // Purple piping hint
    seat.add(box(0.54, 0.02, 0.02, purplePlain, 0, 0.52, 0.27));
    return seat;
  }
  cabin.add(makeSeat(-0.55)); // driver (left, like the photo)
  cabin.add(makeSeat(0.55));  // passenger

  /* ---------------- Pedals & footwell ---------------- */
  for (const [px, pw] of [[-0.78, 0.09], [-0.62, 0.09], [-0.46, 0.14]]) {
    const pedal = box(pw, 0.16, 0.03, greyPad, px, 1.28, -2.28);
    pedal.rotation.x = -0.5;
    cabin.add(pedal);
  }
  cabin.add(rbox(0.3, 0.05, 0.2, darkTrim, -0.62, 1.2, -2.2, 0.02)); // footrest

  /* ---------------- Overhead ---------------- */
  cabin.add(rbox(1.2, 0.1, 0.4, plastic, 0, 3.44, -2.3, 0.03));
  const domeMat = new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffedb8', emissiveIntensity: 0.4 });
  cabin.add(box(0.4, 0.02, 0.12, domeMat, 0, 3.39, -2.3));
  // Sun visors
  for (const sx of [-0.55, 0.55]) {
    const visor = box(0.5, 0.02, 0.28, greyPad, sx, 3.36, -2.62);
    visor.rotation.x = 0.15;
    cabin.add(visor);
  }
  // Rear-view mirror
  cabin.add(rbox(0.3, 0.09, 0.03, darkTrim, 0, 3.32, -2.55, 0.01));
  cabin.add(plane(0.27, 0.06, new THREE.MeshStandardMaterial({ color: '#cfd8e6', metalness: 1, roughness: 0.05 }), 0, 3.32, -2.535));

  /* ---------------- Bunk bed behind seats ---------------- */
  cabin.add(rbox(1.9, 0.22, 0.85, new THREE.MeshStandardMaterial({ color: '#2a2d36', roughness: 0.95 }), 0, 1.85, 0.05, 0.05));
  cabin.add(rbox(0.6, 0.12, 0.4, new THREE.MeshStandardMaterial({ color: '#e8e4da', roughness: 1 }), -0.5, 2.0, 0.05, 0.04));
  cabin.add(rbox(1.9, 0.06, 0.85, purplePlain, 0, 1.98, 0.05, 0.02));
  // Curtain
  cabin.add(plane(2.0, 1.1, new THREE.MeshStandardMaterial({ color: '#1b1e28', roughness: 1, side: THREE.DoubleSide }), 0, 2.7, -0.42));

  /* ---------------- Door inner panels (move with the doors) ---------------- */
  function doorPanel(side) {
    const g = new THREE.Group();
    // g sits in door-pivot space: pivot at (side*1.25, 0, -2.35), door centre z=+0.9
    const innerX = side * 0.045;
    // Wood upper panel
    g.add(rbox(0.04, 0.7, 1.6, wood, innerX, 2.75, 0.9, 0.02));
    // Dark lower panel
    g.add(rbox(0.04, 0.9, 1.6, darkTrim, innerX, 1.75, 0.9, 0.02));
    // Purple speaker ring (like the photo)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 12, 32), purplePlain);
    ring.position.set(side * 0.07, 1.55, 0.55);
    ring.rotation.y = Math.PI / 2;
    ring.castShadow = true;
    g.add(ring);
    const cone = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24), darkTrim);
    cone.position.set(side * 0.065, 1.55, 0.55);
    cone.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(cone);
    // Window switches (purple)
    g.add(box(0.03, 0.05, 0.22, purplePlain, side * 0.07, 2.15, 0.45));
    // Armrest
    g.add(rbox(0.1, 0.08, 0.7, darkTrim, side * 0.08, 2.05, 0.9, 0.03));
    // Grab handle
    g.add(rbox(0.04, 0.05, 0.3, greyPad, side * 0.07, 2.3, 1.35, 0.01));
    // Pocket
    g.add(box(0.03, 0.25, 0.6, darkTrim, side * 0.06, 1.35, 1.2));
    return g;
  }

  /* ---------------- Interior light ---------------- */
  const cabinLight = new THREE.PointLight('#ffe9c4', 0, 6, 1.6);
  cabinLight.position.set(0, 3.2, -1.4);
  cabin.add(cabinLight);

  return {
    group: cabin,
    doorPanels: { left: doorPanel(-1), right: doorPanel(1) },
    setIgnition(on) {
      clusterMat.emissiveIntensity = on ? 1.1 : 0;
      screenMat.emissiveIntensity = on ? 0.9 : 0;
      domeMat.emissiveIntensity = on ? 1.2 : 0.4;
      cabinLight.intensity = on ? 2.2 : 0;
    },
  };
}
