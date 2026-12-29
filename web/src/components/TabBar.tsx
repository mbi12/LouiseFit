export type TabKey = 'home' | 'study' | 'sports' | 'progress' | 'profile';

const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: 'home', label: 'Home', icon: '🏠' },
  { key: 'study', label: 'Study', icon: '📚' },
  { key: 'sports', label: 'Sports', icon: '🏃' },
  { key: 'progress', label: 'Progress', icon: '📈' },
  { key: 'profile', label: 'Profile', icon: '👤' },
];

export function TabBar({
  active,
  onChange,
}: {
  active: TabKey;
  onChange: (tab: TabKey) => void;
}) {
  return (
    <nav className="tabbar" aria-label="Main sections">
      {TABS.map((t) => (
        <button
          key={t.key}
          type="button"
          className="tabbar__btn"
          aria-current={active === t.key ? 'page' : undefined}
          onClick={() => onChange(t.key)}
        >
          <span className="tabbar__icon" aria-hidden="true">
            {t.icon}
          </span>
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

export const TAB_TITLES: Record<TabKey, { eyebrow: string; title: string }> = {
  home: { eyebrow: 'LouiseFit', title: 'Home' },
  study: { eyebrow: 'Focus', title: 'Study' },
  sports: { eyebrow: 'Move', title: 'Sports' },
  progress: { eyebrow: 'Your work', title: 'Progress' },
  profile: { eyebrow: 'You', title: 'Profile' },
};
