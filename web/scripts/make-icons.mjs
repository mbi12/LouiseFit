// Renders the LouiseFit app icon from the same SVG used for the favicon,
// so the home-screen icon and the browser tab never drift apart.
// Usage: node scripts/make-icons.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const svg = await readFile(path.join(root, 'public', 'favicon.svg'));

const targets = [
  { file: 'icon-512.png', size: 512 },
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-180.png', size: 180 },
];

for (const { file, size } of targets) {
  const out = await sharp(svg, { density: 384 }).resize(size, size).png().toBuffer();
  await writeFile(path.join(root, 'public', file), out);
  console.log(`${file}  ${size}x${size}  ${out.length} bytes`);
}
