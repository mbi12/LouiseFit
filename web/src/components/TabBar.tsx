import { Icon, type IconName } from './Icon';

export type TabKey = 'home' | 'study' | 'sports' | 'progress' | 'profile';

const TABS: { key: TabKey; label: string; icon: IconName }[] = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'study', label: 'Study', icon: 'book' },
  { key: 'sports', label: 'Sports', icon: 'dumbbell' },
  { key: 'progress', label: 'Progress', icon: 'chart' },
  { key: 'profile', label: 'Profile', icon: 'user' },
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
          <span className="tabbar__icon">
            <Icon name={t.icon} size={23} strokeWidth={active === t.key ? 2 : 1.7} />
          </span>
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

export const TAB_META: Record<TabKey, { eyebrow: string; title: string }> = {
  home: { eyebrow: 'LouiseFit', title: 'Home' },
  study: { eyebrow: 'Focus', title: 'Study' },
  sports: { eyebrow: 'Move', title: 'Sports' },
  progress: { eyebrow: 'Your work', title: 'Progress' },
  profile: { eyebrow: 'You', title: 'Profile' },
};
