import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { Card, Empty, Group, ProgressRing, Row, Section, Tile, WeekBars } from '../components/ui';
import { Icon } from '../components/Icon';
import { formatDayLabel, formatMinutes, weekLabel, weekRange, weekdayLong } from '../date';
import {
  dayBuckets,
  goalFraction,
  studyMinutes,
  workoutCount,
  workoutMinutes,
} from '../logic';
import type { Entry } from '../types';

export function ProgressScreen({ onEditEntry }: { onEditEntry: (entry: Entry) => void }) {
  const { entries, settings } = useStore();
  const [weekOffset, setWeekOffset] = useState(0);

  const range = weekRange(weekOffset);
  const buckets = useMemo(() => dayBuckets(entries, range.start), [entries, range.start]);

  const weekStudy = studyMinutes(entries, range);
  const weekWorkouts = workoutCount(entries, range);
  const weekMove = workoutMinutes(entries, range);
  const weekTarget = settings.dailyStudyGoal * 7;
  const fraction = goalFraction(weekStudy, weekTarget);
  const activeDays = buckets.filter((b) => b.studyMin > 0 || b.workouts > 0).length;

  const sessions = entries
    .filter((e) => {
      const t = new Date(e.date).getTime();
      return t >= range.start.getTime() && t < range.end.getTime();
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const dayFormatter = (d: Date) =>
    d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  return (
    <>
      <Section>
        <Card tight>
          <div className="week">
            <button
              type="button"
              className="week__btn"
              onClick={() => setWeekOffset((w) => w - 1)}
              aria-label="Previous week"
            >
              <Icon name="chevronLeft" size={18} />
            </button>
            <div className="week__meta">
              <span className="week__label">{weekLabel(weekOffset)}</span>
              <span className="week__range">
                {dayFormatter(range.start)} – {dayFormatter(new Date(range.end.getTime() - 1))}
              </span>
            </div>
            <button
              type="button"
              className="week__btn"
              onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
              disabled={weekOffset >= 0}
              aria-label="Next week"
            >
              <Icon name="chevronRight" size={18} />
            </button>
          </div>
        </Card>
      </Section>

      <Section title="Totals">
        <div className="grid-2">
          <Tile
            icon="book"
            tone="lavender"
            label="Study"
            value={formatMinutes(weekStudy)}
            hint={`${activeDays} active ${activeDays === 1 ? 'day' : 'days'}`}
          />
          <Tile
            icon="dumbbell"
            label="Workouts"
            value={String(weekWorkouts)}
            hint={weekMove > 0 ? `${weekMove} min moved` : 'Sets and reps'}
          />
        </div>
      </Section>

      <Section title="Study balance">
        <Card>
          <div className="hero">
            <ProgressRing
              fraction={fraction}
              label={`${Math.round(fraction * 100)}%`}
              sub={`of ${formatMinutes(weekTarget)}`}
              size={96}
              tone="lavender"
            />
            <div className="hero__meta">
              <span className="hero__value">{formatMinutes(weekStudy)}</span>
              <span className="hero__note">
                {weekStudy >= weekTarget
                  ? 'Weekly target met. Nice work.'
                  : `${formatMinutes(weekTarget - weekStudy)} left of your weekly target.`}
              </span>
            </div>
          </div>
          <WeekBars
            data={buckets.map((b) => ({ label: b.label, value: b.studyMin, isToday: b.isToday }))}
          />
          <p className="tiny">
            Target is your daily goal × 7. Every number here is calculated from the date on each
            entry — nothing is hard-coded.
          </p>
        </Card>
      </Section>

      <Section title="Day by day">
        {activeDays === 0 ? (
          <Card>
            <Empty
              icon="calendar"
              title="Nothing recorded this week"
              body="Log a study session or a workout and the breakdown appears here."
            />
          </Card>
        ) : (
          <Group>
            {buckets
              .filter((b) => b.studyMin > 0 || b.workouts > 0)
              .map((b) => {
                const bits: string[] = [];
                if (b.studyMin > 0) bits.push(`${b.studyMin} min study`);
                if (b.workouts > 0)
                  bits.push(`${b.workouts} ${b.workouts === 1 ? 'workout' : 'workouts'}`);
                return (
                  <Row
                    key={b.date.toISOString()}
                    icon="calendar"
                    tone={b.isToday ? 'pink' : 'muted'}
                    title={`${weekdayLong(b.date)}${b.isToday ? ' · today' : ''}`}
                    sub={formatDayLabel(b.date)}
                    value={bits.join(' · ')}
                  />
                );
              })}
          </Group>
        )}
      </Section>

      <Section title="Sessions">
        {sessions.length === 0 ? (
          <Card>
            <Empty
              icon="flag"
              title="No sessions in this week"
              body="Use the arrows above to move between weeks."
            />
          </Card>
        ) : (
          <Group>
            {sessions.map((e) => (
              <Row
                key={e.id}
                icon={e.kind === 'study' ? 'book' : 'dumbbell'}
                tone={e.kind === 'study' ? 'lavender' : 'pink'}
                title={e.title}
                sub={formatDayLabel(new Date(e.date))}
                value={e.kind === 'study' ? `${e.minutes ?? 0} min` : 'Workout'}
                chevron
                onClick={() => onEditEntry(e)}
                ariaLabel={`Edit ${e.title}`}
              />
            ))}
          </Group>
        )}
      </Section>
    </>
  );
}
