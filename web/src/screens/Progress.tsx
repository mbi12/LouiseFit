import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { Card, Empty, ProgressRing, Stat, WeekBars } from '../components/ui';
import {
  formatDayLabel,
  formatMinutes,
  weekLabel,
  weekRange,
  weekdayLong,
} from '../date';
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
  const activeDays = buckets.filter((b) => b.studyMin > 0 || b.workouts > 0).length;

  return (
    <>
      <Card>
        <div className="week-nav">
          <button
            type="button"
            className="week-nav__btn"
            onClick={() => setWeekOffset((w) => w - 1)}
            aria-label="Previous week"
          >
            ‹
          </button>
          <span className="week-nav__label">{weekLabel(weekOffset)}</span>
          <button
            type="button"
            className="week-nav__btn"
            onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
            disabled={weekOffset >= 0}
            aria-label="Next week"
          >
            ›
          </button>
        </div>
        <p className="tiny">
          {range.start.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} –{' '}
          {new Date(range.end.getTime() - 1).toLocaleDateString(undefined, {
            day: 'numeric',
            month: 'short',
          })}
        </p>
      </Card>

      <Card>
        <div className="stat-grid">
          <Stat
            label="Study"
            value={formatMinutes(weekStudy)}
            hint={`${activeDays} active ${activeDays === 1 ? 'day' : 'days'}`}
            accent="lavender"
          />
          <Stat
            label="Workouts"
            value={String(weekWorkouts)}
            hint={weekMove > 0 ? `${weekMove} min moved` : 'Sets and reps logged'}
            accent="berry"
          />
        </div>
      </Card>

      <Card title="Study balance">
        <div className="row row--between">
          <ProgressRing
            fraction={goalFraction(weekStudy, weekTarget)}
            label={`${Math.round(goalFraction(weekStudy, weekTarget) * 100)}%`}
            sub={`of ${formatMinutes(weekTarget)}`}
            size={96}
          />
          <div className="stack" style={{ flex: 1 }}>
            <p className="muted" style={{ margin: 0 }}>
              Weekly target is your daily goal × 7.
            </p>
            <p className="tiny">
              {weekStudy >= weekTarget
                ? 'Target met. Nice work.'
                : `${formatMinutes(weekTarget - weekStudy)} left this week.`}
            </p>
          </div>
        </div>
        <WeekBars data={buckets.map((b) => ({ label: b.label, value: b.studyMin, isToday: b.isToday }))} />
        <p className="tiny">
          Bars show study minutes. Totals are calculated from each entry's date — nothing is
          hard-coded.
        </p>
      </Card>

      <Card title="Day by day" flush>
        {activeDays === 0 ? (
          <Empty
            title="Nothing recorded this week"
            body="Log a study session or a workout and the breakdown appears here."
          />
        ) : (
          <div className="list">
            {buckets
              .filter((b) => b.studyMin > 0 || b.workouts > 0)
              .map((b) => (
                <div key={b.date.toISOString()} className="list__item">
                  <span className="list__body">
                    <span className="list__title">
                      {weekdayLong(b.date)}
                      {b.isToday ? ' · today' : ''}
                    </span>
                    <span className="list__meta">{formatDayLabel(b.date)}</span>
                  </span>
                  <span className="list__value">
                    {b.studyMin > 0 && <span className="accent-lavender">{b.studyMin} min </span>}
                    {b.workouts > 0 && (
                      <span className="accent-berry">
                        {b.workouts} {b.workouts === 1 ? 'workout' : 'workouts'}
                      </span>
                    )}
                  </span>
                </div>
              ))}
          </div>
        )}
      </Card>

      <Card title="This week's sessions" flush>
        {weekStudy === 0 && weekWorkouts === 0 ? (
          <Empty title="No sessions in this week" body="Try switching weeks with the arrows above." />
        ) : (
          <div className="list">
            {entries
              .filter((e) => {
                const t = new Date(e.date).getTime();
                return t >= range.start.getTime() && t < range.end.getTime();
              })
              .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
              .map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className="list__item"
                  onClick={() => onEditEntry(e)}
                  aria-label={`Edit ${e.title}`}
                >
                  <span className={`list__icon list__icon--${e.kind}`} aria-hidden="true">
                    {e.kind === 'study' ? '📕' : '🏅'}
                  </span>
                  <span className="list__body">
                    <span className="list__title">{e.title}</span>
                    <span className="list__meta">{formatDayLabel(new Date(e.date))}</span>
                  </span>
                  <span className="list__value">
                    {e.kind === 'study' ? `${e.minutes ?? 0} min` : 'Workout'}
                  </span>
                </button>
              ))}
          </div>
        )}
      </Card>
    </>
  );
}
