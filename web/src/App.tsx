import { useEffect, useState } from 'react';
import { StoreProvider, useStore } from './store';
import { ToastProvider } from './components/Toast';
import { TabBar, TAB_META, type TabKey } from './components/TabBar';
import { EntryEditor } from './components/EntryEditor';
import { Icon } from './components/Icon';
import { HomeScreen } from './screens/Home';
import { StudyScreen } from './screens/Study';
import { SportsScreen } from './screens/Sports';
import { ProgressScreen } from './screens/Progress';
import { ProfileScreen } from './screens/Profile';
import { greeting } from './date';
import type { Entry } from './types';

/** The app's name, set once, so every place that shows it matches. */
export function Wordmark() {
  return (
    <span className="wordmark">
      Louise<span className="wordmark__fit">Fit</span>
    </span>
  );
}

function Header({ tab, onNavigate }: { tab: TabKey; onNavigate: (t: TabKey) => void }) {
  const { settings } = useStore();
  const now = new Date();
  const name = settings.name.trim();
  const meta = TAB_META[tab];

  return (
    <header className="header">
      <div>
        <p className="header__eyebrow">
          {tab === 'home' ? <Wordmark /> : meta.eyebrow}
        </p>
        <h1 className="header__title">
          {tab === 'home' ? (
            <>
              {greeting(now)}
              {name ? `, ${name}` : ''}
            </>
          ) : (
            meta.title
          )}
        </h1>
      </div>
      {tab !== 'profile' && (
        <div className="header__actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => onNavigate('profile')}
            aria-label="Open profile"
          >
            <Icon name="user" size={19} />
          </button>
        </div>
      )}
    </header>
  );
}

function Shell() {
  const [tab, setTab] = useState<TabKey>('home');
  const [editing, setEditing] = useState<Entry | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  return (
    <div className="app">
      <Header tab={tab} onNavigate={setTab} />

      <main className="main">
        {tab === 'home' && <HomeScreen onNavigate={setTab} onEditEntry={setEditing} />}
        {tab === 'study' && <StudyScreen onEditEntry={setEditing} />}
        {tab === 'sports' && <SportsScreen onEditEntry={setEditing} />}
        {tab === 'progress' && <ProgressScreen onEditEntry={setEditing} />}
        {tab === 'profile' && <ProfileScreen />}
      </main>

      <TabBar active={tab} onChange={setTab} />

      {editing && <EntryEditor entry={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export function Root() {
  return (
    <StoreProvider>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </StoreProvider>
  );
}
