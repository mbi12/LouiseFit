export type HapticStrength = 'light' | 'medium' | 'strong';

const PATTERN: Record<HapticStrength, number | number[]> = {
  light: 8,
  medium: 14,
  strong: [0, 16, 22, 20],
};

/* iOS has no Vibration API. Since 17.4 Safari fires the real Taptic Engine when
   a checkbox with the (undocumented, but shipped) `switch` attribute is toggled,
   so the strongest haptic available to a web app is one of those — clicked from
   inside a user gesture. Nothing about this is a hack of the user's data: it is
   a 1px invisible control, never read, never submitted. */
let control: HTMLInputElement | null = null;

function iosSwitch(): HTMLInputElement | null {
  if (typeof document === 'undefined') return null;
  if (control && control.isConnected) return control;
  try {
    const label = document.createElement('label');
    label.className = 'haptic';
    label.setAttribute('aria-hidden', 'true');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    control = input;
    return input;
  } catch {
    return null;
  }
}

/** Fire a haptic if the device can. Silently does nothing on desktop. */
export function haptic(strength: HapticStrength = 'medium'): void {
  try {
    const nav = navigator as Navigator & { vibrate?: (p: number | number[]) => boolean };
    if (typeof nav.vibrate === 'function') {
      nav.vibrate(PATTERN[strength]);
      return;
    }
  } catch {
    // Some browsers expose vibrate but throw without a permission; fall through.
  }

  const input = iosSwitch();
  if (!input) return;
  const tap = () => {
    try {
      input.click();
    } catch {
      // no-op
    }
  };
  tap();
  // Two taps a frame or two apart land as a firmer knock than one.
  if (strength === 'strong') window.setTimeout(tap, 26);
}
