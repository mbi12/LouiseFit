import { useEffect, useState } from 'react';
import { StoreProvider, useStore } from './store';
import { ToastProvider } from './components/Toast';
import { TabBar, TAB_META, type TabKey } from './components/TabBar';
import { EntryEditor } from './components/EntryEditor';
import { Icon } from './components/Icon';
import { AnimatedEmblem } from './components/Logo';
import { Splash } from './components/Splash';
import { ReminderRunner } from './components/ReminderRunner';
import { HomeScreen } from './screens/Home';
import { StudyScreen } from './screens/Study';
import { SportsScreen } from './screens/Sports';
import { ProgressScreen } from './screens/Progress';
import { Onboarding } from './components/Onboarding';
import { InstallPrompt } from './components/InstallPrompt';
import { hasOnboarded } from './onboarding';
import { ProfileScreen } from './screens/Profile';
import { greeting } from './date';
import { useKeyboardInset } from './viewport';
import { ReadyContext } from './ready';
import { applyTheme } from './theme';
import type { Entry } from './types';

/** The app's mark: the emblem in miniature plus the name, set once. */
export function Wordmark() {
  return (
    <span className="brand-mark">
      <AnimatedEmblem size={32} />
      <span className="wordmark">
        Louise<span className="wordmark__fit">Fit</span>
      </span>
    </span>
  );
}

function Header({
  tab,
  onNavigate,
  onBack,
}: {
  tab: TabKey;
  onNavigate: (t: TabKey) => void;
  onBack: () => void;
}) {
  const { settings } = useStore();
  const now = new Date();
  const name = settings.name.trim();
  // Same circle as the one on Profile and on Home: her photo if she added one,
  // her initial if she only added a name, and the plain icon before either.
  const initial = (name || 'L').slice(0, 1).toUpperCase();
  const hasFace = Boolean(settings.avatar) || Boolean(name);

  return (
    <header className="header">
      {/* The corner button sits in its own fixed-height row with the eyebrow, so
          it lands in the same pixel on every screen however long the title is. */}
      <div className="header__top">
        <p className="header__eyebrow">
          <Wordmark />
        </p>
        <div className="header__actions">
          {tab === 'profile' ? (
            <button type="button" className="icon-btn" onClick={onBack} aria-label="Back">
              <Icon name="chevronLeft" size={20} />
            </button>
          ) : (
            <button
              type="button"
              className={`icon-btn${hasFace ? ' icon-btn--avatar' : ''}`}
              onClick={() => onNavigate('profile')}
              aria-label="Open profile"
            >
              {settings.avatar ? (
                <img src={settings.avatar} alt="" className="avatar__img" />
              ) : hasFace ? (
                <span className="icon-btn__initial" aria-hidden="true">
                  {initial}
                </span>
              ) : (
                <Icon name="user" size={19} />
              )}
            </button>
          )}
        </div>
      </div>
      <h1 className="header__title">
        {tab === 'home' ? (
          <>
            {greeting(now)}
            {name ? `, ${name}` : ''}
          </>
        ) : (
          TAB_META[tab].title
        )}
      </h1>
    </header>
  );
}

function Shell() {
  useKeyboardInset();
  const { settings } = useStore();

  // One place decides the palette. The boot script in index.html has already
  // set it from the saved choice before the first paint; this keeps it true
  // when she flips the switch.
  useEffect(() => {
    applyTheme(settings.night);
  }, [settings.night]);

  const [tab, setTab] = useState<TabKey>('home');
  // Profile is pushed over whatever section she was in, so Back returns there.
  const [returnTo, setReturnTo] = useState<TabKey>('home');
  const [editing, setEditing] = useState<Entry | null>(null);

  const navigate = (next: TabKey) => {
    if (next === 'profile' && tab !== 'profile') setReturnTo(tab);
    setTab(next);
  };

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  return (
    <div className="app">
      <Header tab={tab} onNavigate={navigate} onBack={() => setTab(returnTo)} />

      <main className="main">
        {tab === 'home' && <HomeScreen onNavigate={navigate} onEditEntry={setEditing} />}
        {tab === 'study' && <StudyScreen onEditEntry={setEditing} />}
        {tab === 'sports' && <SportsScreen onEditEntry={setEditing} />}
        {tab === 'progress' && (
          <ProgressScreen onEditEntry={setEditing} onStart={(next) => navigate(next)} />
        )}
        {tab === 'profile' && <ProfileScreen />}
      </main>

      {/* No tab is "current" on Profile, so the section she came from stays lit. */}
      <TabBar active={tab === 'profile' ? returnTo : tab} onChange={navigate} />

      {/* The one place a reminder is raised, whatever screen she is on. */}
      <ReminderRunner />

      {/* On the way in, once, until she installs it or says not now. It sits
          under the splash and under any sheet, so it never covers a question. */}
      <InstallPrompt />

      {editing && <EntryEditor entry={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

/**
 * The welcome questions, mounted only once the loading screen has finished — so
 * the first thing she sees after it is three short questions, not an app full of
 * zeros, and one Escape cannot dismiss both.
 */
function WelcomeGate() {
  const [open, setOpen] = useState(() => !hasOnboarded());
  if (!open) return null;
  return <Onboarding onDone={() => setOpen(false)} />;
}

export function Root() {
  const [loading, setLoading] = useState(true);

  return (
    <StoreProvider>
      <ToastProvider>
        <ReadyContext.Provider value={!loading}>
          <Shell />
          {loading ? <Splash onDone={() => setLoading(false)} /> : <WelcomeGate />}
        </ReadyContext.Provider>
      </ToastProvider>
    </StoreProvider>
  );
}
