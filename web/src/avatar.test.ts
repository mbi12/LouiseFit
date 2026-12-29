// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readPhoto } from './avatar';

// jsdom has no 2D context, which is exactly the fallback path we want to cover:
// the original file is used, and refused if it is too big for the phone.
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    null as unknown as CanvasRenderingContext2D,
  );
});

function pngFile(name = 'me.png', size = 64): File {
  const bytes = new Uint8Array(size);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return new File([bytes], name, { type: 'image/png' });
}

describe('readPhoto', () => {
  it('reads a small photo into a data URL', async () => {
    const result = await readPhoto(pngFile());
    expect(result.error).toBeUndefined();
    expect(result.dataUrl?.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('refuses a file that is not an image', async () => {
    const file = new File(['just words'], 'notes.txt', { type: 'text/plain' });
    expect(await readPhoto(file)).toEqual({ error: 'That is not an image file.' });
  });

  it('refuses a photo too big to keep on the phone', async () => {
    // With no canvas to shrink it, a half-megabyte file is over the limit.
    const big = pngFile('huge.png', 500_000);
    const result = await readPhoto(big);
    expect(result.dataUrl).toBeUndefined();
    expect(result.error).toMatch(/too big/i);
  });
});
