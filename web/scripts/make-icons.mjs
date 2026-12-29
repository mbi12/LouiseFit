// Renders the LouiseFit app icon from the same emblem the app draws on screen,
// so the home-screen tile and the splash can never drift apart.
//
// Usage:  npm i --no-save @napi-rs/canvas && node scripts/make-icons.mjs
//
// The emblem lives in TypeScript, so it is bundled with esbuild (already a dev
// dependency of Vite) before Node can run it.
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

await rm(path.dirname(bundlePath), { recursive: true, force: true });
