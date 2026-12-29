import { useState } from 'react';
import { useStore } from '../../store';
import { Card, Group, Row, Section } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { haptic } from '../../haptics';
import { minutesBetween, plannedMinutes, slotsFor, todaySlots } from '../../study';
import { dayRange, formatMinutes, startOfWeek, addDays } from '../../date';
import { studyMinutes } from '../../logic';
import { subjectOptions } from '../../types';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** The weekly timetable: what she means to study, and what she actually did. */
export function PlanTab() {
  const { slots, settings, entries, addSlot, deleteSlot } = useStore();
  const notify = useToast();
  const subjects = subjectOptions(settings.subjects);

  const [weekday, setWeekday] = useState(0);
  const [subject, setSubject] = useState(subjects[0]);
  const [start, setStart] = useState('17:00');
  const [end, setEnd] = useState('18:00');
  const [error, setError] = useState<string | null>(null);

  const weekStart = startOfWeek(new Date());
  const todays = todaySlots(slots);

  return (
    <>
      <Section title="Today">
        {todays.length === 0 ? (
          <Card>
            <p className="tiny">
              Nothing scheduled for today. Add a slot below and it shows here and on Home.
            </p>
          </Card>
        ) : (
          <Group>
            {todays.map((s) => (
              <Row
                key={s.id}
                icon="clock"
                tone="lavender"
                title={s.subject}
                sub={`${s.start}–${s.end} · ${minutesBetween(s.start, s.end)} min`}
                value="Scheduled"
                valueTone="lavender"
              />
            ))}
          </Group>
        )}
      </Section>

      <Section title="Add a slot">
        <Card>
          <div className="btn-row">
            <div className="field">
              <label className="field__label" htmlFor="slot-day">
                Day
              </label>
              <select
                id="slot-day"
                className="input input--sm"
                value={String(weekday)}
                onChange={(e) => setWeekday(Number(e.target.value))}
              >
                {DAYS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="slot-subject">
                Subject
              </label>
              <select
                id="slot-subject"
                className="input input--sm"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              >
                {subjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="btn-row">
            <div className="field">
              <label className="field__label" htmlFor="slot-start">
                From
              </label>
              <input
                id="slot-start"
                className="input input--sm"
                type="time"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="slot-end">
                To
              </label>
              <input
                id="slot-end"
                className="input input--sm"
                type="time"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </div>
          </div>

          {error && <p className="error">{error}</p>}

          <button
            type="button"
            className="btn btn--primary btn--block"
            onClick={() => {
              if (end <= start) {
                setError('The end time has to be after the start.');
                return;
              }
              const id = addSlot({ weekday, subject, start, end });
              if (!id) {
                setError('That slot could not be saved.');
                return;
              }
              setError(null);
              haptic('medium');
              notify(`Added ${subject} on ${DAYS[weekday]}`);
            }}
          >
            <Icon name="plus" size={17} />
            Add to the week
          </button>
        </Card>
      </Section>

      <Section title="Your week">
        {DAYS.map((day, i) => {
          const daySlots = slotsFor(slots, i);
          const planned = plannedMinutes(slots, i);
          const done = studyMinutes(entries, dayRange(addDays(weekStart, i)));
          return (
            <Card flat key={day}>
              <div className="row-between">
                <span className="field__label">{day}</span>
                <span className="tiny">
                  {planned > 0 ? `${formatMinutes(planned)} planned` : 'Rest day'} · {done} min done
                </span>
              </div>
              {daySlots.length > 0 ? (
                <div className="stack" style={{ gap: 6, marginTop: 8 }}>
                  {daySlots.map((s) => (
                    <div className="row-between" key={s.id}>
                      <span className="tiny">
                        {s.start}–{s.end} · {s.subject}
                      </span>
                      <button
                        type="button"
                        className="routine-item__remove"
                        aria-label={`Remove ${s.subject} on ${day}`}
                        onClick={() => {
                          deleteSlot(s.id);
                          haptic('light');
                          notify('Slot removed');
                        }}
                      >
                        <Icon name="close" size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </Card>
          );
        })}
        <p className="tiny">
          Planned against done is worked out from the same entries everything else uses — a slot is
          an intention, not a record.
        </p>
      </Section>
    </>
  );
}
