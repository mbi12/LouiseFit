import { Icon, type IconName } from './Icon';

export type TabKey = 'home' | 'study' | 'sports' | 'progress' | 'profile';

/* Profile is not a tab: it is reached from the button in the header corner and
   dismissed from the same corner, the way a pushed page works on iOS. Keeping
   it out of the bar also leaves the four real sections evenly spaced. */
const TABS: { key: TabKey; label: string; icon: IconName }[] = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'study', label: 'Study', icon: 'book' },
  { key: 'sports', label: 'Sports', icon: 'dumbbell' },
  { key: 'progress', label: 'Progress', icon: 'chart' },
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
          <Icon name={t.icon} size={22} strokeWidth={active === t.key ? 2.1 : 1.8} />
          <span className="sr-only">{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

/* Titles only: the wordmark sits above them on every screen now, so there is no
   second label line competing with it. */
export const TAB_META: Record<TabKey, { title: string }> = {
  home: { title: 'Home' },
  study: { title: 'Study' },
  sports: { title: 'Sports' },
  progress: { title: 'Progress' },
  profile: { title: 'Profile' },
};
