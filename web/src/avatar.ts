/**
 * Her photo, made small enough to live in the phone's local storage.
 *
 * A camera photo is several megabytes; localStorage is about five in total and
 * the log matters more than the picture. So the file is drawn to a small square
 * canvas and re-encoded as a JPEG. If the browser has no canvas (a test
 * environment, an ancient webview), the original is used instead — and refused
 * if it is too big to be sensible rather than quietly eating the storage.
 */

const MAX_SIDE = 160;
const MAX_DATA_LENGTH = 400_000;

/** Reads the file into a data URL. Rejects nothing: returns an error string. */
function readAsDataUrl(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    } catch {
      resolve(null);
    }
  });
}

/** Draws the photo onto a small square canvas. Undefined when that is not possible. */
function shrink(source: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = document.createElement('canvas').getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) {
      resolve(undefined);
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const side = Math.min(img.width, img.height);
        const canvas = document.createElement('canvas');
        canvas.width = MAX_SIDE;
        canvas.height = MAX_SIDE;
        const context = canvas.getContext('2d');
        if (!context) {
          resolve(undefined);
          return;
        }
        // Centre square crop, so a portrait photo is not squashed.
        context.drawImage(
          img,
          (img.width - side) / 2,
          (img.height - side) / 2,
          side,
          side,
          0,
          0,
          MAX_SIDE,
          MAX_SIDE,
        );
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      } catch {
        resolve(undefined);
      }
    };
    img.onerror = () => resolve(undefined);
    img.src = source;
  });
}

export interface PhotoResult {
  dataUrl?: string;
  error?: string;
}

export async function readPhoto(file: File): Promise<PhotoResult> {
  if (!file.type.startsWith('image/')) {
    return { error: 'That is not an image file.' };
  }
  const raw = await readAsDataUrl(file);
  if (!raw) return { error: 'That photo could not be read.' };
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(raw)) {
    return { error: 'Only PNG, JPEG or WebP photos can be kept.' };
  }

  const small = await shrink(raw);
  const out = small ?? raw;
  if (out.length > MAX_DATA_LENGTH) {
    return {
      error: small
        ? 'That photo is still too large to keep on the phone.'
        : 'That photo is too big to keep on the phone — try a smaller one.',
    };
  }
  return { dataUrl: out };
}
