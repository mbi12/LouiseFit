import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

type Tone = 'pink' | 'lavender' | 'peach' | 'accent' | 'muted';
export type CardTone = 'dark' | 'pink' | 'lavender' | 'peach' | 'accent';

export function Section({
  title,
  action,
  children,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="section">
      {(title || action) && (
        <div className="section__head">
          {title && <h2 className="section__title">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Card({
  children,
  tone = 'dark',
  flat = false,
}: {
  children: ReactNode;
  tone?: CardTone;
  flat?: boolean;
}) {
  const toneClass = tone === 'dark' ? '' : ` card--${tone}`;
  return (
    <div className={`card${toneClass}${flat ? ' card--flat' : ''}`}>{children}</div>
  );
}

export function Mini({
  tone = 'pink',
  label,
  value,
  hint,
  icon,
}: {
  tone?: 'pink' | 'lavender' | 'accent' | 'peach';
  label: string;
  value: string;
  hint?: string;
  icon?: IconName;
}) {
  return (
    <div className={`mini mini--${tone}`}>
      <div className="mini__top">
        <span className="mini__label">{label}</span>
        {icon && (
          <span className="mini__icon">
            <Icon name={icon} size={19} strokeWidth={2} />
          </span>
        )}
      </div>
      <span className="mini__value">{value}</span>
      {hint && <span className="mini__hint">{hint}</span>}
    </div>
  );
}

export function Group({ children }: { children: ReactNode }) {
  return <div className="group">{children}</div>;
}

export function Row({
  icon,
  tone = 'muted',
  title,
  sub,
  value,
  valueTone,
  onClick,
  chevron = false,
  accessory,
  ariaLabel,
}: {
  icon?: IconName;
  tone?: Tone;
  title: string;
  sub?: string;
  value?: string;
  valueTone?: 'pink' | 'lavender' | 'accent';
  onClick?: () => void;
  chevron?: boolean;
  accessory?: ReactNode;
  ariaLabel?: string;
}) {
  const body = (
    <>
      {icon && (
        <span className={`row__icon${tone !== 'muted' ? ` row__icon--${tone}` : ''}`}>
          <Icon name={icon} size={17} />
        </span>
      )}
      <span className="row__body">
        <span className="row__title">{title}</span>
        {sub && <span className="row__sub">{sub}</span>}
      </span>
      {value && (
        <span className={`row__value${valueTone ? ` row__value--${valueTone}` : ''}`}>
          {value}
        </span>
      )}
      {accessory}
      {chevron && (
        <span className="row__chevron">
          <Icon name="chevronRight" size={17} />
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button type="button" className="row" onClick={onClick} aria-label={ariaLabel}>
        {body}
      </button>
    );
  }
  return <div className="row">{body}</div>;
}

export interface StripDay {
  letter: string;
  num: number;
  isToday: boolean;
  marked: boolean;
}

export function WeekStrip({
  monthLabel,
  days,
}: {
  monthLabel: string;
  days: StripDay[];
}) {
  return (
    <div className="week-strip">
      <div className="week-strip__head">
        <span className="week-strip__month">{monthLabel}</span>
      </div>
      <div className="week-strip__days">
        {days.map((d, i) => (
          <div
            key={`${d.letter}-${d.num}-${i}`}
            className={`day${d.isToday ? ' day--today' : ''}${d.marked ? ' day--marked' : ''}`}
          >
            <span className="day__letter">{d.letter}</span>
            <span className="day__num">{d.num}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Donut({
  segments,
  size = 104,
  thickness = 14,
  centerValue,
  centerLabel,
}: {
  segments: { value: number; color: string }[];
  size?: number;
  thickness?: number;
  centerValue: string;
  centerLabel: string;
}) {
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, seg) => s + seg.value, 0);
  let offset = 0;

  return (
    <div className="donut__chart" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`${centerLabel}: ${centerValue}`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--track)"
          strokeWidth={thickness}
        />
        {total > 0 &&
          segments.map((seg, i) => {
            if (seg.value <= 0) return null;
            const len = (seg.value / total) * c;
            const dash = `${Math.max(0, len - 3)} ${c - Math.max(0, len - 3)}`;
            const el = (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth={thickness}
                strokeLinecap="round"
                strokeDasharray={dash}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            );
            offset += len;
            return el;
          })}
      </svg>
      <div className="donut__center">
        <span className="donut__value">{centerValue}</span>
        <span className="donut__label">{centerLabel}</span>
      </div>
    </div>
  );
}

export function Legend({
  items,
}: {
  items: { color: string; name: string; value: string }[];
}) {
  return (
    <div className="legend">
      {items.map((it) => (
        <div key={it.name} className="legend__item">
          <span className="legend__dot" style={{ background: it.color }} aria-hidden="true" />
          <span className="legend__name">{it.name}</span>
          <span className="legend__value">{it.value}</span>
        </div>
      ))}
    </div>
  );
}

export function ProgressRing({
  fraction,
  label,
  sub,
  size = 112,
  tone = 'accent',
  stroke = 11,
}: {
  fraction: number;
  label: string;
  sub?: string;
  size?: number;
  tone?: 'accent' | 'lavender';
  stroke?: number;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, fraction));
  return (
    <svg
      className="ring"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`${label}${sub ? `, ${sub}` : ''}`}
    >
      <circle
        className="ring__track"
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
      />
      <circle
        className={`ring__value${tone === 'lavender' ? ' ring__value--lavender' : ''}`}
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - clamped)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text
        className="ring__text"
        x="50%"
        y={sub ? '45%' : '52%'}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={size * 0.22}
      >
        {label}
      </text>
      {sub && (
        <text
          className="ring__sub"
          x="50%"
          y="62%"
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={size * 0.1}
        >
          {sub}
        </text>
      )}
    </svg>
  );
}

export function WeekBars({
  data,
  label = 'Study minutes per day this week',
  unit = 'min',
}: {
  data: { label: string; value: number; isToday: boolean }[];
  label?: string;
  unit?: string;
}) {
  const max = Math.max(30, ...data.map((d) => d.value));
  return (
    <div className="bars" role="img" aria-label={label}>
      {data.map((d, i) => (
        <div
          key={`${d.label}-${i}`}
          className={`bars__col${d.isToday ? ' bars__col--today' : ''}`}
        >
          <div className="bars__track">
            <div
              className="bars__fill"
              style={{
                height: d.value === 0 ? '3px' : `${Math.max(8, (d.value / max) * 100)}%`,
                opacity: d.value === 0 ? 0.25 : 1,
              }}
              title={`${d.label}: ${d.value} ${unit}`}
            />
          </div>
          <span className="bars__label">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stepper({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  format = (v: number) => String(v),
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
}) {
  const id = useId();
  return (
    <div className="stepper">
      <label className="stepper__label" htmlFor={id}>
        {label}
      </label>
      <div className="stepper__controls">
        <button
          type="button"
          className="stepper__btn"
          onClick={() => onChange(Math.max(min, value - step))}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
        >
          <Icon name="minus" size={17} />
        </button>
        <output className="stepper__value" id={id} aria-live="polite">
          {format(value)}
        </output>
        <button
          type="button"
          className="stepper__btn"
          onClick={() => onChange(Math.min(max, value + step))}
          disabled={value >= max}
          aria-label={`Increase ${label}`}
        >
          <Icon name="plus" size={17} />
        </button>
      </div>
    </div>
  );
}

export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // The effect below must run once, on open. A sheet whose parent re-renders —
  // a form typing into its own state, say — hands it a new `onClose` every
  // keystroke, and re-running would pull focus out of the field being typed in.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      // Keep focus inside the sheet: tabbing out of it should never reach the
      // page behind, which the keyboard can't see anyway.
      const sheet = ref.current;
      if (!sheet) return;
      const focusable = sheet.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === sheet)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      opener?.focus?.();
    };
  }, []);

  return (
    <div
      className="sheet-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={ref}
      >
        <div className="sheet__grabber" aria-hidden="true" />
        <div className="sheet__header">
          <h2 className="sheet__title">{title}</h2>
          <button type="button" className="sheet__close" onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      onClick={() => onChange(!checked)}
    >
      <span className="switch__knob" />
    </button>
  );
}

export function Empty({
  icon = 'sparkle',
  title,
  body,
  action,
}: {
  icon?: IconName;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty__icon">
        <Icon name={icon} size={21} />
      </span>
      <p className="empty__title">{title}</p>
      <p className="empty__body">{body}</p>
      {action}
    </div>
  );
}
