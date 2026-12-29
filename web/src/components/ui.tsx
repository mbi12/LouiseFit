import { useEffect, useId, useRef, type ReactNode } from 'react';

export function Card({
  children,
  title,
  action,
  flush = false,
  as = 'section',
}: {
  children: ReactNode;
  title?: string;
  action?: ReactNode;
  flush?: boolean;
  as?: 'section' | 'div';
}) {
  const Tag = as;
  return (
    <Tag className={flush ? 'card card--flush' : 'card'}>
      {(title || action) && (
        <div className="card__header">
          {title && <h2 className="card__title">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </Tag>
  );
}

export function Stat({
  label,
  value,
  hint,
  accent = 'berry',
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: 'berry' | 'lavender' | 'coral';
}) {
  return (
    <div className="stat">
      <span className={`stat__label accent-${accent}`}>{label}</span>
      <span className="stat__value">{value}</span>
      {hint && <span className="stat__hint">{hint}</span>}
    </div>
  );
}

export function Empty({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <p className="empty__title">{title}</p>
      <p className="empty__body">{body}</p>
      {action}
    </div>
  );
}

export function ProgressRing({
  fraction,
  label,
  sub,
  size = 108,
}: {
  fraction: number;
  label: string;
  sub?: string;
  size?: number;
}) {
  const stroke = 10;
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
        className="ring__value"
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
        y={sub ? '47%' : '52%'}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={size * 0.2}
      >
        {label}
      </text>
      {sub && (
        <text
          className="ring__sub"
          x="50%"
          y="63%"
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={size * 0.105}
        >
          {sub}
        </text>
      )}
    </svg>
  );
}

export function WeekBars({
  data,
}: {
  data: { label: string; value: number; isToday: boolean }[];
}) {
  const max = Math.max(30, ...data.map((d) => d.value));
  return (
    <div className="bars" role="img" aria-label="Study minutes per day this week">
      {data.map((d, i) => (
        <div key={`${d.label}-${i}`} className={`bars__col${d.isToday ? ' bars__col--today' : ''}`}>
          <div className="bars__track">
            <div
              className="bars__fill"
              style={{
                height: d.value === 0 ? '3px' : `${Math.max(6, (d.value / max) * 100)}%`,
                opacity: d.value === 0 ? 0.35 : 1,
              }}
              title={`${d.label}: ${d.value} min`}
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
      <label className="field__label" htmlFor={id}>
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
          −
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
          +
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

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
        <div className="sheet__header">
          <h2 className="sheet__title">{title}</h2>
          <button type="button" className="sheet__close" onClick={onClose} aria-label="Close">
            ✕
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
