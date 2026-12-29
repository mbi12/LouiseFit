// Renders the LouiseFit app icon from the same emblem the app draws on screen,
// so the home-screen tile and the splash can never drift apart.
//
// Usage:  npm i --no-save @napi-rs/canvas && node scripts/make-icons.mjs
//
// The emblem lives in TypeScript, so it is bundled with esbuild (already a dev
// dependency of Vite) before Node can run it.
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import esbuild from 'esbuild';
import { createCanvas } from '@napi-rs/canvas';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');

const bundlePath = path.join(await mkdtemp(path.join(tmpdir(), 'louisefit-')), 'emblem.mjs');

await esbuild.build({
  stdin: {
    contents: `export { drawEmblem } from ${JSON.stringify(path.join(root, 'src/components/emblem.ts'))};`,
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  outfile: bundlePath,
  logLevel: 'error',
});

const { drawEmblem } = await import(bundlePath);

const targets = [
  { file: 'icon-512.png', size: 512 },
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-180.png', size: 180 },
  { file: 'favicon.png', size: 64 },
];

for (const { file, size } of targets) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  // Same blush field as the splash screen.
  const bg = ctx.createRadialGradient(size * 0.2, size * 0.16, 0, size * 0.5, size * 0.5, size * 0.95);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(0.46, '#FDF0F7');
  bg.addColorStop(1, '#EFE4FF');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Rings and page lines turn to mud under ~180px.
  drawEmblem(ctx, size, 0, 0.4, [], size >= 180);

  await writeFile(path.join(root, 'public', file), canvas.toBuffer('image/png'));
  console.log(`${file}  ${size}x${size}`);

}

// These are flat artwork, so a 256-colour palette is visually identical and
// about a fifth of the bytes — and they sit in the service worker's precache,
// where every kilobyte is paid on first load.
try {
  const files = targets.map((t) => JSON.stringify(path.join(root, 'public', t.file))).join(',');
  execFileSync('python3', [
    '-c',
    `from PIL import Image\nfor f in (${files},):\n    Image.open(f).convert('RGB').convert('P', palette=Image.ADAPTIVE, colors=256).save(f, optimize=True)`,
  ]);
  console.log('web icons quantised to a 256-colour palette');
} catch {
  console.warn('Could not quantise the icons (no python3 + Pillow): they will be ~5x larger.');
}

// The iOS app icon, which is the one size Xcode asks for. It stays out of
// public/ on purpose: it is 550 KiB, the web app uses icon-180, and nothing
// should be precached that no browser will ever ask for. App Store review also
// rejects an icon with any transparency in it, so this one is fully opaque.
const iconset = path.join(root, 'ios/App/App/Assets.xcassets/AppIcon.appiconset');
if (existsSync(iconset)) {
  const size = 1024;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const bg = ctx.createRadialGradient(size * 0.2, size * 0.16, 0, size * 0.5, size * 0.5, size * 0.95);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(0.46, '#FDF0F7');
  bg.addColorStop(1, '#EFE4FF');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  drawEmblem(ctx, size, 0, 0.4, [], true);
  const iconPath = path.join(iconset, 'AppIcon-512@2x.png');
  await writeFile(iconPath, canvas.toBuffer('image/png'));
  console.log('ios AppIcon-512@2x.png  1024x1024');

  // App Store Connect rejects an app icon that carries an alpha channel, even
  // when every pixel is opaque — which canvas's PNG always does. Flatten it if
  // Pillow is around; otherwise say so rather than shipping a rejection.
  try {
    execFileSync('python3', [
      '-c',
      `from PIL import Image; Image.open(${JSON.stringify(iconPath)}).convert('RGB').save(${JSON.stringify(iconPath)})`,
    ]);
    console.log('ios icon flattened to RGB (no alpha)');
  } catch {
    console.warn('Could not flatten the icon (no python3 + Pillow). Convert it to RGB before upload.');
  }
}

// The iOS launch screen: the same blush field with the emblem in the middle, so
// the native launch and the app's own splash meet without a seam.
const splashSet = path.join(root, 'ios/App/App/Assets.xcassets/Splash.imageset');
if (existsSync(splashSet)) {
  // iPhone 12's own pixels (1170x2532 at 3x), one image rather than three
  // 1.5 MB copies of the same thing, aspect-filled by the launch storyboard.
  const W = 1170;
  const H = 2532;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const bg = ctx.createRadialGradient(W * 0.2, H * 0.1, 0, W * 0.5, H * 0.45, H * 0.75);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(0.46, '#FDF0F7');
  bg.addColorStop(1, '#EFE4FF');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const emblem = 420;
  ctx.save();
  ctx.translate((W - emblem) / 2, (H - emblem) / 2);
  drawEmblem(ctx, emblem, 0, 0.4, [], true);
  ctx.restore();

  await writeFile(path.join(splashSet, 'splash.png'), canvas.toBuffer('image/png'));
  for (const stale of [
    'splash-2732x2732.png',
    'splash-2732x2732-1.png',
    'splash-2732x2732-2.png',
  ]) {
    await rm(path.join(splashSet, stale), { force: true });
  }
  console.log(`ios launch image  ${W}x${H}`);
}

// ── Android ──────────────────────────────────────────────────────────────────
// Same emblem, the sizes Android asks for: legacy launcher icons per density, an
// adaptive-icon foreground with the 66% safe zone, and the launch splash in the
// app's own colours so there is no white flash and nothing of Capacitor's.
const androidRes = path.join(root, 'android/app/src/main/res');
if (existsSync(androidRes)) {
  const paint = (size) => {
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    const bg = ctx.createRadialGradient(size * 0.2, size * 0.16, 0, size * 0.5, size * 0.5, size * 0.95);
    bg.addColorStop(0, '#FFFFFF');
    bg.addColorStop(0.46, '#FDF0F7');
    bg.addColorStop(1, '#EFE4FF');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
    return { canvas, ctx };
  };

  const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  for (const [density, size] of Object.entries(densities)) {
    const dir = path.join(androidRes, `mipmap-${density}`);
    if (!existsSync(dir)) continue;

    const square = paint(size);
    drawEmblem(square.ctx, size, 0, 0.4, [], size >= 180);
    await writeFile(path.join(dir, 'ic_launcher.png'), square.canvas.toBuffer('image/png'));

    // Round icon: the same artwork, masked to a circle.
    const round = paint(size);
    round.ctx.save();
    round.ctx.beginPath();
    round.ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    round.ctx.clip();
    drawEmblem(round.ctx, size, 0, 0.4, [], size >= 180);
    round.ctx.restore();
    await writeFile(path.join(dir, 'ic_launcher_round.png'), round.canvas.toBuffer('image/png'));

    // Adaptive foreground: transparent, emblem inside the 66% safe zone.
    const fgSize = Math.round(size * 2.25);
    const fg = createCanvas(fgSize, fgSize);
    const fgCtx = fg.getContext('2d');
    const emblem = Math.round(fgSize * 0.66);
    fgCtx.save();
    fgCtx.translate((fgSize - emblem) / 2, (fgSize - emblem) / 2);
    drawEmblem(fgCtx, emblem, 0, 0.4, [], true);
    fgCtx.restore();
    await writeFile(path.join(dir, 'ic_launcher_foreground.png'), fg.toBuffer('image/png'));
  }
  console.log('android launcher icons  mdpi–xxxhdpi');

  const splashes = {
    drawable: [720, 1280],
    'drawable-port-mdpi': [320, 480],
    'drawable-port-hdpi': [480, 800],
    'drawable-port-xhdpi': [720, 1280],
    'drawable-port-xxhdpi': [960, 1600],
    'drawable-port-xxxhdpi': [1280, 1920],
  };
  for (const [dir, [w, h]] of Object.entries(splashes)) {
    const target = path.join(androidRes, dir);
    if (!existsSync(target)) continue;
    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext('2d');
    const bg = ctx.createRadialGradient(w * 0.2, h * 0.1, 0, w * 0.5, h * 0.45, h * 0.8);
    bg.addColorStop(0, '#FFFFFF');
    bg.addColorStop(0.46, '#FDF0F7');
    bg.addColorStop(1, '#EFE4FF');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const emblem = Math.round(w * 0.34);
    ctx.save();
    ctx.translate((w - emblem) / 2, (h - emblem) / 2);
    drawEmblem(ctx, emblem, 0, 0.4, [], true);
    ctx.restore();
    await writeFile(path.join(target, 'splash.png'), canvas.toBuffer('image/png'));
  }
  console.log('android splash screens  every density');

  // Flat blush behind a flat emblem: a palette costs nothing visible and about
  // a fifth of the bytes, which matters because these ship inside the APK.
  try {
    const dirs = Object.keys(splashes).map((d) => JSON.stringify(path.join(androidRes, d, 'splash.png')));
    execFileSync('python3', [
      '-c',
      `from PIL import Image\nfor f in (${dirs.join(',')},):\n    Image.open(f).convert('RGB').convert('P', palette=Image.ADAPTIVE, colors=256).save(f, optimize=True)`,
    ]);
    console.log('android splashes quantised');
  } catch {
    console.warn('Could not quantise the Android splashes (no python3 + Pillow).');
  }
}

await rm(path.dirname(bundlePath), { recursive: true, force: true });
