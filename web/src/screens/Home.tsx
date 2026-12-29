import { useStore } from '../store';
import { Card, Empty, Group, ProgressRing, Row, Section, Tile } from '../components/ui';
import { Icon } from '../components/Icon';
import type { TabKey } from '../components/TabBar';
import { dayRange, formatDayLabel, formatMinutes, formatTimeOfDay, weekRange } from '../date';
import { goalFraction, recentEntries, studyMinutes, workoutCount } from '../logic';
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
  const goal = settings.dailyStudyGoal;
  const fraction = goalFraction(todayStudy, goal);
  const remaining = Math.max(0, goal - todayStudy);

  const note =
    todayStudy === 0
      ? `Goal is ${formatMinutes(goal)} today — a short session still counts.`
      : remaining === 0
        ? 'Goal reached. Anything more is a bonus.'
        : `${formatMinutes(remaining)} left of today's goal.`;

  return (
    <>
      <Section>
        <Card hero>
          <div className="hero">
            <ProgressRing
              fraction={fraction}
              label={`${Math.round(fraction * 100)}%`}
              sub={`${todayStudy}/${goal}`}
              size={104}
            />
            <div className="hero__meta">
              <span className="hero__label">Today&rsquo;s focus</span>
              <span className="hero__value">{formatMinutes(todayStudy)}</span>
              <span className="hero__note">{note}</span>
            </div>
          </div>
        </Card>
      </Section>

      <Section title="Quick actions">
        <div className="quick">
          <button
            type="button"
            className="quick__tile quick__tile--lavender"
            onClick={() => onNavigate('study')}
          >
            <span className="quick__icon">
              <Icon name="play" size={18} />
            </span>
            <span className="quick__label">Start focus</span>
            <span className="quick__hint">Timer or manual</span>
          </button>
          <button
            type="button"
            className="quick__tile quick__tile--pink"
            onClick={() => onNavigate('sports')}
          >
            <span className="quick__icon">
              <Icon name="dumbbell" size={18} />
            </span>
            <span className="quick__label">Log workout</span>
            <span className="quick__hint">Sets, reps or cardio</span>
          </button>
        </div>
      </Section>

      <Section title="This week">
        <div className="grid-2">
          <Tile
            icon="book"
            tone="lavender"
            label="Focus"
            value={formatMinutes(weekStudy)}
            hint={`${todayStudy} min today`}
          />
          <Tile
            icon="dumbbell"
            label="Workouts"
            value={String(weekWorkouts)}
            hint={`${todayWorkouts} today`}
          />
        </div>
      </Section>

      <Section
        title="Recent activity"
        action={
          entries.length > 0 ? <span className="section__action">{entries.length} logged</span> : undefined
        }
      >
        {recent.length === 0 ? (
          <Card>
            <Empty
              title="Nothing logged yet"
              body="Your study sessions and workouts will appear here once you log your first one."
            />
          </Card>
        ) : (
          <Group>
            {recent.map((e) => (
              <Row
                key={e.id}
                icon={e.kind === 'study' ? 'book' : 'dumbbell'}
                tone={e.kind === 'study' ? 'lavender' : 'pink'}
                title={e.title}
                sub={`${formatDayLabel(new Date(e.date))} · ${formatTimeOfDay(e.date)}`}
                value={e.kind === 'study' ? `${e.minutes ?? 0} min` : 'Logged'}
                chevron
                onClick={() => onEditEntry(e)}
                ariaLabel={`Edit ${e.title}, ${formatDayLabel(new Date(e.date))}`}
              />
            ))}
          </Group>
        )}
      </Section>
    </>
  );
}
