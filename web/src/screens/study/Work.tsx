import { useMemo, useState } from 'react';
import { useStore } from '../../store';
import { Card, Empty, Group, Row, Section, Segmented } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { AssignmentSheet } from '../../components/AssignmentSheet';
import { ExamSheet } from '../../components/ExamSheet';
import { useToast } from '../../components/Toast';
import { haptic } from '../../haptics';
import { dueLabel, dueState, examLabel, revisionProgress, sortExams, sortAssignments } from '../../study';
import type { Assignment, Exam } from '../../types';

export function WorkTab() {
  const { assignments, exams, updateAssignment } = useStore();
  const notify = useToast();
  const [filter, setFilter] = useState<'open' | 'done'>('open');
  const [sheet, setSheet] = useState<{ open: boolean; item?: Assignment }>({ open: false });
  const [examSheet, setExamSheet] = useState<{ open: boolean; item?: Exam }>({ open: false });

  const list = useMemo(
    () => sortAssignments(assignments).filter((a) => (filter === 'open' ? a.status !== 'done' : a.status === 'done')),
    [assignments, filter],
  );
  const examList = useMemo(() => sortExams(exams), [exams]);

  return (
    <>
      <Section
        title="Assignments"
        action={
          <button type="button" className="section__action" onClick={() => setSheet({ open: true })}>
            + New
          </button>
        }
      >
        <Segmented
          label="Which assignments"
          value={filter}
          options={[
            { value: 'open', label: 'Open' },
            { value: 'done', label: 'Done' },
          ]}
          onChange={(v) => setFilter(v as 'open' | 'done')}
        />
        {list.length === 0 ? (
          <Card>
            <Empty
              icon="flag"
              title={filter === 'open' ? 'Nothing due' : 'Nothing finished yet'}
              body={
                filter === 'open'
                  ? 'Add what has to be handed in and the deadline counts down for you.'
                  : 'Completed assignments are kept here.'
              }
              action={
                filter === 'open' ? (
                  <button
                    type="button"
                    className="btn btn--secondary btn--block"
                    onClick={() => setSheet({ open: true })}
                  >
                    Add an assignment
                  </button>
                ) : undefined
              }
            />
          </Card>
        ) : (
          <div className="task-list">
            {list.map((a) => {
              const state = dueState(a);
              return (
                <div className={`task${state === 'overdue' ? ' task--late' : ''}`} key={a.id}>
                  <button
                    type="button"
                    className="task__check"
                    aria-pressed={a.status === 'done'}
                    aria-label={`Mark ${a.title} ${a.status === 'done' ? 'not done' : 'done'}`}
                    onClick={() => {
                      updateAssignment(a.id, {
                        status: a.status === 'done' ? 'todo' : 'done',
                      });
                      haptic('medium');
                      if (a.status !== 'done') notify(`Done: ${a.title}`);
                    }}
                  >
                    {a.status === 'done' ? <Icon name="check" size={14} /> : null}
                  </button>
                  <button
                    type="button"
                    className="task__main"
                    onClick={() => setSheet({ open: true, item: a })}
                    aria-label={`Edit assignment ${a.title}`}
                  >
                    <span className="task__title">{a.title}</span>
                    <span className="task__sub">
                      {a.subject} · {dueLabel(a)}
                      {a.priority === 'high' ? ' · high priority' : ''}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      <Section
        title="Exams"
        action={
          <button type="button" className="section__action" onClick={() => setExamSheet({ open: true })}>
            + New
          </button>
        }
      >
        {examList.length === 0 ? (
          <Card>
            <Empty
              icon="calendar"
              title="No exams yet"
              body="Add an exam and it counts down on Home, with a revision list you can tick off."
            />
          </Card>
        ) : (
          <Group>
            {examList.map((e) => {
              const progress = revisionProgress(e);
              return (
                <Row
                  key={e.id}
                  icon="calendar"
                  tone={e.done ? 'muted' : 'accent'}
                  title={`${e.title}${e.done ? ' · done' : ''}`}
                  sub={`${e.subject} · ${e.date}${e.time ? ` at ${e.time}` : ''}${
                    progress.total > 0 ? ` · revision ${progress.done}/${progress.total}` : ''
                  }`}
                  value={examLabel(e)}
                  valueTone="pink"
                  chevron
                  onClick={() => setExamSheet({ open: true, item: e })}
                  ariaLabel={`Edit exam ${e.title}`}
                />
              );
            })}
          </Group>
        )}
      </Section>

      {sheet.open && (
        <AssignmentSheet assignment={sheet.item} onClose={() => setSheet({ open: false })} />
      )}
      {examSheet.open && <ExamSheet exam={examSheet.item} onClose={() => setExamSheet({ open: false })} />}
    </>
  );
}
