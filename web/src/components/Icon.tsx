import type { ReactNode } from 'react';

export type IconName =
  | 'home'
  | 'book'
  | 'dumbbell'
  | 'chart'
  | 'user'
  | 'play'
  | 'pause'
  | 'check'
  | 'close'
  | 'chevronRight'
  | 'chevronLeft'
  | 'clock'
  | 'plus'
  | 'minus'
  | 'bell'
  | 'lock'
  | 'download'
  | 'upload'
  | 'trash'
  | 'target'
  | 'timer'
  | 'calendar'
  | 'moon'
  | 'sparkle'
  | 'info'
  | 'flag'
  | 'bolt'
  | 'dots';

const PATHS: Record<IconName, ReactNode> = {
  home: (
    <path d="M3.4 10.6 12 3.6l8.6 7V20a1.4 1.4 0 0 1-1.4 1.4h-4.1v-6.2H9v6.2H4.8A1.4 1.4 0 0 1 3.4 20z" />
  ),
  book: (
    <>
      <path d="M4 5.7A2.7 2.7 0 0 1 6.7 3H20v15.3H6.7A2.7 2.7 0 0 0 4 21z" />
      <path d="M4 18.3a2.7 2.7 0 0 1 2.7-2.7H20" />
    </>
  ),
  dumbbell: (
    <>
      <path d="M4 9.6v4.8M20 9.6v4.8M7.6 7v10M16.4 7v10M7.6 12h8.8" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20h16" />
      <path d="M7.2 20v-8.6M12 20V4.8M16.8 20v-5.4" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.4" r="3.7" />
      <path d="M4.9 20.4a7.1 7.1 0 0 1 14.2 0" />
    </>
  ),
  play: <path d="M8.4 5.6v12.8L19 12z" />,
  pause: <path d="M9.2 5.6v12.8M14.8 5.6v12.8" />,
  check: <path d="M4.8 12.4l4.9 4.9L19.4 6.6" />,
  close: <path d="M6.4 6.4l11.2 11.2M17.6 6.4 6.4 17.6" />,
  chevronRight: <path d="M9.6 5.6 16 12l-6.4 6.4" />,
  chevronLeft: <path d="M14.4 5.6 8 12l6.4 6.4" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 7.4V12l3.2 2" />
    </>
  ),
  plus: <path d="M12 5.6v12.8M5.6 12h12.8" />,
  minus: <path d="M5.6 12h12.8" />,
  bell: (
    <>
      <path d="M6.6 9.6a5.4 5.4 0 0 1 10.8 0c0 3.9 1.4 5.4 1.4 5.4H5.2s1.4-1.5 1.4-5.4" />
      <path d="M10 18.4a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  lock: (
    <>
      <rect x="5.2" y="10.4" width="13.6" height="9.4" rx="2.6" />
      <path d="M8.6 10.4V8a3.4 3.4 0 0 1 6.8 0v2.4" />
    </>
  ),
  upload: <path d="M12 16.2V5.4M7.8 9.6 12 5.4l4.2 4.2M5.4 18.6h13.2" />,
  download: (
    <>
      <path d="M12 4.2v10.2M8.2 10.6 12 14.4l3.8-3.8" />
      <path d="M5 19.2h14" />
    </>
  ),
  trash: (
    <>
      <path d="M4.8 7h14.4M9.6 7V5.4A1.3 1.3 0 0 1 10.9 4.1h2.2a1.3 1.3 0 0 1 1.3 1.3V7" />
      <path d="M6.6 7l.7 12.1a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4L17.4 7" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <circle cx="12" cy="12" r="3.9" />
    </>
  ),
  timer: (
    <>
      <circle cx="12" cy="13.4" r="7.4" />
      <path d="M12 9.6v3.8l2.6 1.6M9.4 3.2h5.2" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="6.2" width="16" height="13.8" rx="2.6" />
      <path d="M8.2 3.6v4M15.8 3.6v4M4 11h16" />
    </>
  ),
  moon: <path d="M20.2 14.6A8.4 8.4 0 1 1 9.4 3.8a6.9 6.9 0 0 0 10.8 10.8z" />,
  sparkle: <path d="M12 3.8l1.7 4.5 4.5 1.7-4.5 1.7L12 16.2l-1.7-4.5-4.5-1.7 4.5-1.7z" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 11.2v5.2M12 8.2v.2" />
    </>
  ),
  flag: (
    <>
      <path d="M6 21V4.2M6 4.2h10.4l-1.8 3.6 1.8 3.6H6" />
    </>
  ),
  bolt: <path d="M13.2 2.8 5.4 13.4h5.4l-1 7.8 8-10.8h-5.4z" />,
  dots: (
    <>
      <circle cx="7" cy="7" r="1.5" />
      <circle cx="17" cy="7" r="1.5" />
      <circle cx="7" cy="17" r="1.5" />
      <circle cx="17" cy="17" r="1.5" />
    </>
  ),
};

export function Icon({
  name,
  size = 22,
  strokeWidth = 1.7,
}: {
  name: IconName;
  size?: number;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
