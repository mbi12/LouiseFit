import { useStore } from '../store';
import { Card, Empty, ProgressRing, Stat } from '../components/ui';
import type { TabKey } from '../components/TabBar';
import {
  dayRange,
  formatDayLabel,
  formatMinutes,
  formatTimeOfDay,
  greeting,
  weekRange,
} from '../date';
import {
  goalFraction,
  recentEntries,
  studyMinutes,
  workoutCount,
} from '../logic';
import type { Entry } from '../types';

export function HomeScreen({
  onNavigate,
  onEditEntry,
}: {
  onNavigate: (tab: TabKey) => void;
  onEditEntry: (entry: Entry) => void;
}) {
  const { entries, settings } = useStore();
  const today = new Date();
  const todayRange = dayRange(today);
  const week = weekRange(0, today);

  const todayStudy = studyMinutes(entries, todayRange);
  const todayWorkouts = workoutCount(entries, todayRange);
  const weekStudy = studyMinutes(entries, week);
  const weekWorkouts = workoutCount(entries, week);
  const recent = recentEntries(entries, 4);
  const name = settings.name.trim();

  return (
    <>
      <Card>
        <div className="row row--between">
          <div className="stack">
            <p className="muted" style={{ fontWeight: 600 }}>
              {greeting(today)}
              {name ? `, ${name}` : ''}
            </p>
            <p className="tiny">
              {today.toLocaleDateString(undefined, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </p>
          </div>
          <ProgressRing
            fraction={goalFraction(todayStudy, settings.dailyStudyGoal)}
            label={`${Math.round(goalFraction(todayStudy, settings.dailyStudyGoal) * 100)}%`}
            sub={`${todayStudy}/${settings.dailyStudyGoal} min`}
            size={86}
          />
        </div>
        <p className="tiny">
          {todayStudy === 0
            ? `Your goal today is ${formatMinutes(settings.dailyStudyGoal)}. A short session still counts.`
            : todayStudy >= settings.dailyStudyGoal
              ? 'Goal reached today — anything else is a bonus.'
              : `${formatMinutes(settings.dailyStudyGoal - todayStudy)} to go on today's goal.`}
        </p>
      </Card>

      <Card>
        <div className="stat-grid">
          <Stat
            label="Focus this week"
            value={formatMinutes(weekStudy)}
            hint={`${todayStudy} min today`}
            accent="lavender"
          />
          <Stat
            label="Workouts this week"
            value={String(weekWorkouts)}
            hint={`${todayWorkouts} today`}
            accent="berry"
          />
        </div>
      </Card>

      <Card title="Quick actions">
        <div className="btn-row">
          <button
            type="button"
            className="btn btn--lavender"
            onClick={() => onNavigate('study')}
          >
            📚 Start focus
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onNavigate('sports')}
          >
            🏃 Log workout
          </button>
        </div>
      </Card>

      <Card
        title="Recent activity"
        action={
          entries.length > 0 ? (
            <span className="tiny">{entries.length} logged</span>
          ) : undefined
        }
        flush
      >
        {recent.length === 0 ? (
          <Empty
            title="Nothing logged yet"
            body="Your study sessions and workouts will appear here once you log your first one."
          />
        ) : (
          <div className="list">
            {recent.map((e) => (
              <button
                key={e.id}
                type="button"
                className="list__item"
                onClick={() => onEditEntry(e)}
                aria-label={`Edit ${e.title}, ${formatDayLabel(new Date(e.date))}`}
              >
                <span
                  className={`list__icon list__icon--${e.kind}`}
                  aria-hidden="true"
                >
                  {e.kind === 'study' ? '📕' : '🏅'}
                </span>
                <span className="list__body">
                  <span className="list__title">{e.title}</span>
                  <span className="list__meta">
                    {formatDayLabel(new Date(e.date))} · {formatTimeOfDay(e.date)}
                  </span>
                </span>
                <span className="list__value">
                  {e.kind === 'study' ? `${e.minutes ?? 0} min` : 'Logged'}
                </span>
              </button>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
