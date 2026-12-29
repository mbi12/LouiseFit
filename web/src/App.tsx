import { useEffect, useState } from 'react';
import { StoreProvider } from './store';
import { ToastProvider } from './components/Toast';
import { TabBar, TAB_TITLES, type TabKey } from './components/TabBar';
import { EntryEditor } from './components/EntryEditor';
import { HomeScreen } from './screens/Home';
import { StudyScreen } from './screens/Study';
import { SportsScreen } from './screens/Sports';
import { ProgressScreen } from './screens/Progress';
import { ProfileScreen } from './screens/Profile';
import type { Entry } from './types';

export function App() {
  const [tab, setTab] = useState<TabKey>('home');
  const [editing, setEditing] = useState<Entry | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  const header = TAB_TITLES[tab];

  return (
    <div className="app">
      <header className="app__header">
        <p className="app__eyebrow">{header.eyebrow}</p>
        <h1 className="app__title">{header.title}</h1>
      </header>

      <main className="app__main">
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
        <App />
      </ToastProvider>
    </StoreProvider>
  );
}
