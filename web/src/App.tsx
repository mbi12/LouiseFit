import { useEffect, useState } from 'react';
import { StoreProvider, useStore } from './store';
import { ToastProvider } from './components/Toast';
import { TabBar, TAB_META, type TabKey } from './components/TabBar';
import { EntryEditor } from './components/EntryEditor';
import { HomeScreen } from './screens/Home';
import { StudyScreen } from './screens/Study';
import { SportsScreen } from './screens/Sports';
import { ProgressScreen } from './screens/Progress';
import { ProfileScreen } from './screens/Profile';
import { greeting } from './date';
import type { Entry } from './types';

const DAY_LABEL = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

function Header({ tab }: { tab: TabKey }) {
  const { settings } = useStore();
  const now = new Date();
  const name = settings.name.trim();
  const meta = TAB_META[tab];

  if (tab === 'home') {
    return (
      <header className="header">
        <p className="header__eyebrow">{DAY_LABEL.format(now).toUpperCase()}</p>
        <h1 className="header__title">
          {greeting(now)}
          {name ? `, ${name}` : ''}
        </h1>
      </header>
    );
  }

  return (
    <header className="header">
      <p className="header__eyebrow">{meta.eyebrow}</p>
      <h1 className="header__title">{meta.title}</h1>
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
      <Header tab={tab} />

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
