import * as THREE from 'three';

/**
 * textures.js — every texture in the truck.
 *
 * The blue/white "Highway Legends" artwork is YOUR uploaded skin
 * (public/textures/exterior-skin.jpg). We crop the real picture per panel:
 * doors, grille, roof, rear, side strips, badges — so the truck wears
 * the exact artwork from your file.
 *
 * Interior textures (wood, dials, screen, seats) are generated on canvas
 * to match your interior photo: light wood dash + purple metallic trim.
 */

const SKIN_URL = '/textures/exterior-skin.jpg';

/** Crop rectangles inside the 640×640 skin image (x, y, w, h). */
export const SKIN_CROPS = {
  doorLeft:     { x: 74,  y: 40,  w: 186, h: 268 },
  doorRight:    { x: 380, y: 40,  w: 186, h: 268 },
  grille:       { x: 244, y: 190, w: 152, h: 118 },
  frontUpper:   { x: 244, y: 110, w: 152, h: 66  },
  roofFront:    { x: 244, y: 30,  w: 152, h: 60  },
  rearGriffin:  { x: 74,  y: 354, w: 186, h: 166 },
  roofPanel:    { x: 274, y: 354, w: 166, h: 166 },
  sidePanel:    { x: 454, y: 354, w: 96,  h: 166 },
  stripHighway: { x: 264, y: 534, w: 176, h: 42  },
  stripPower:   { x: 264, y: 590, w: 176, h: 40  },
  stripLeft:    { x: 4,   y: 30,  w: 62,  h: 268 },
  stripRight:   { x: 574, y: 30,  w: 62,  h: 268 },
  stripBl:      { x: 4,   y: 354, w: 52,  h: 166 },
  stripBr:      { x: 564, y: 354, w: 72,  h: 166 },
  // Griffin badge (from the left-door logo) — used on wheel, grille, mirrors
  badge:        { x: 96,  y: 128, w: 92,  h: 96  },
  badgeSmall:   { x: 100, y: 132, w: 84,  h: 88  },
};

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function cropToTexture(img, rect, { flipX = false, srgb = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.round(rect.w));
  canvas.height = Math.max(2, Math.round(rect.h));
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (flipX) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h, 0, 0, canvas.width, canvas.height);
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Load the skin and build every panel texture from it. */
export async function loadSkinTextures(onProgress) {
  const img = await loadImage(SKIN_URL);
  onProgress?.(0.35, 'Cropping your skin artwork…');
  const out = {};
  for (const [key, rect] of Object.entries(SKIN_CROPS)) {
    out[key] = cropToTexture(img, rect);
  }
  // Right door artwork is a mirror of the left in the skin — keep as-is.
  return out;
}

/* ------------------------------------------------------------------ */
/* Procedural interior textures (matched to the reference photo)       */
/* ------------------------------------------------------------------ */

function canvasTex(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Light beech/oak wood grain — the dash & door wood in your photo. */
export function woodTexture() {
  return canvasTex(512, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#e3c496');
    grad.addColorStop(0.5, '#d9b47e');
    grad.addColorStop(1, '#e8cd9f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Long grain streaks
    for (let i = 0; i < 90; i++) {
      const y = Math.random() * h;
      const alpha = 0.05 + Math.random() * 0.14;
      const dark = Math.random() > 0.35;
      ctx.strokeStyle = dark ? `rgba(120,82,40,${alpha})` : `rgba(255,240,210,${alpha})`;
      ctx.lineWidth = 0.6 + Math.random() * 2.2;
      ctx.beginPath();
      ctx.moveTo(-20, y);
      for (let x = 0; x <= w + 20; x += 32) {
        ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 4 + (Math.random() - 0.5) * 3);
      }
      ctx.stroke();
    }
    // A few knots
    for (let i = 0; i < 5; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 6 + Math.random() * 12;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, 'rgba(110,72,34,0.55)');
      g.addColorStop(1, 'rgba(110,72,34,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  });
}

/** Purple metallic trim — centre console, button surrounds, speaker rings. */
export function purpleTexture() {
  return canvasTex(256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#8b3dff');
    grad.addColorStop(0.45, '#5b21b6');
    grad.addColorStop(0.55, '#7c3aed');
    grad.addColorStop(1, '#4c1d95');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Brushed streaks
    for (let i = 0; i < 140; i++) {
      const y = Math.random() * h;
      ctx.strokeStyle = `rgba(255,255,255,${0.03 + Math.random() * 0.06})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + (Math.random() - 0.5) * 6); ctx.stroke();
    }
  });
}

/** Instrument cluster — two dials + centre display (like the photo). */
export function clusterTexture() {
  return canvasTex(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#0a0c12';
    ctx.fillRect(0, 0, w, h);

    const dial = (cx, cy, r, label, max, value, unit) => {
      ctx.strokeStyle = '#cfd6e4';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#11141d';
      ctx.beginPath(); ctx.arc(cx, cy, r - 4, 0, Math.PI * 2); ctx.fill();
      // ticks: 240° sweep starting at 150°
      const start = Math.PI * 0.83, sweep = Math.PI * 1.34;
      for (let i = 0; i <= 24; i++) {
        const a = start + (sweep * i) / 24;
        const big = i % 4 === 0;
        const r1 = r - (big ? 26 : 14), r2 = r - 6;
        ctx.strokeStyle = big ? '#e8ecf5' : '#8a93a8';
        ctx.lineWidth = big ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
      }
      // numbers
      ctx.fillStyle = '#e8ecf5';
      ctx.font = `600 ${Math.round(r * 0.22)}px Arial`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = 0; i <= 6; i++) {
        const a = start + (sweep * i) / 6;
        const v = Math.round((max * i) / 6);
        ctx.fillText(String(v), cx + Math.cos(a) * (r - r * 0.42), cy + Math.sin(a) * (r - r * 0.42));
      }
      // needle
      const na = start + sweep * (value / max);
      ctx.strokeStyle = '#ff3b30';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(na) * (r - 34), cy + Math.sin(na) * (r - 34));
      ctx.stroke();
      ctx.fillStyle = '#e8ecf5';
      ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill();
      ctx.font = `700 ${Math.round(r * 0.2)}px Arial`;
      ctx.fillStyle = '#9aa7c7';
      ctx.fillText(label, cx, cy + r * 0.55);
      ctx.font = `500 ${Math.round(r * 0.14)}px Arial`;
      ctx.fillText(unit, cx, cy + r * 0.75);
    };

    dial(240, 256, 180, 'SPEED', 120, 0, 'km/h');
    dial(784, 256, 180, 'RPM', 30, 0, 'x100');

    // Centre display
    ctx.fillStyle = '#0d1b3e';
    ctx.fillRect(452, 120, 120, 272);
    ctx.strokeStyle = '#2f6bff'; ctx.lineWidth = 3;
    ctx.strokeRect(452, 120, 120, 272);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '700 34px Arial'; ctx.textAlign = 'center';
    ctx.fillText('SCANIA', 512, 180);
    ctx.font = '500 22px Arial'; ctx.fillStyle = '#9aa7c7';
    ctx.fillText('S730', 512, 216);
    ctx.fillText('READY', 512, 300);
    ctx.fillStyle = '#34d399';
    ctx.beginPath(); ctx.arc(512, 340, 12, 0, Math.PI * 2); ctx.fill();
  });
}

/** Centre infotainment screen. */
export function screenTexture() {
  return canvasTex(640, 400, (ctx, w, h) => {
    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, w, h);
    // Map-ish blocks
    ctx.fillStyle = '#0e1a33';
    ctx.fillRect(16, 16, w - 32, h - 110);
    ctx.strokeStyle = '#1e3a6e'; ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(16, 40 + i * 34);
      ctx.bezierCurveTo(w * 0.3, 20 + i * 40, w * 0.6, 60 + i * 30, w - 16, 40 + i * 34);
      ctx.stroke();
    }
    ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(80, h - 130);
    ctx.bezierCurveTo(200, 120, 380, 260, 540, 90);
    ctx.stroke();
    ctx.fillStyle = '#a855f7';
    ctx.beginPath(); ctx.arc(540, 90, 10, 0, Math.PI * 2); ctx.fill();
    // Bottom bar
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, h - 86, w, 86);
    ctx.fillStyle = '#e8ecf5';
    ctx.font = '600 26px Arial'; ctx.textAlign = 'left';
    ctx.fillText('♪  Highway Legends FM', 20, h - 34);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9aa7c7';
    ctx.fillText('21:47', w - 20, h - 34);
    ctx.fillStyle = '#2f6bff';
    ctx.font = '700 22px Arial';
    ctx.fillText('SCANIA', w - 20, 44);
  });
}

/** Black leather seat with purple stitching. */
export function seatTexture() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#17181d';
    ctx.fillRect(0, 0, w, h);
    // Subtle grain
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.4, 1.4);
    }
    // Purple stitching diamonds
    ctx.strokeStyle = 'rgba(168,85,247,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    for (let y = 32; y < h; y += 56) {
      ctx.beginPath(); ctx.moveTo(16, y); ctx.lineTo(w - 16, y); ctx.stroke();
    }
    ctx.setLineDash([]);
  });
}

/** Dark carpet floor. */
export function carpetTexture() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#101014';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.2, 1.2);
    }
  });
}

/** Plain dark plastic (dash upper, pillars). */
export function plasticTexture() {
  return canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#23252c';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.2, 1.2);
    }
  });
}

/** Tyre sidewall ring text-ish detail. */
export function tyreTexture() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#141416';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 100, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 78, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.font = '700 16px Arial'; ctx.textAlign = 'center';
    ctx.fillText('315/80 R22.5', w / 2, h / 2 - 88);
  });
}
