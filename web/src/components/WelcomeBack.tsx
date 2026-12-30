import { useMemo } from 'react';
import { useStore } from '../store';
import { Card } from './ui';
import { Icon } from './Icon';
import { softReturn } from '../returning';
import { useAppReady } from '../ready';

/**
 * The card she gets after a few quiet days. It is not a telling-off and it is
 * not a broken streak: one true sentence, and a real button that puts her in a
 * ten-minute session. It disappears the moment she logs anything.
 */
export function WelcomeBack({ onStart }: { onStart: () => void }) {
  const { entries } = useStore();
  const ready = useAppReady();

  const away = useMemo(() => {
    if (!ready) return null;
    return softReturn(entries, new Date());
  }, [ready, entries]);

  if (!away) return null;

  return (
    <Card tone="peach">
      <div className="row-between">
        <span className="hero__eyebrow">
          <Icon name="sparkle" size={14} strokeWidth={2} /> Hello again
        </span>
        <span className="tiny">{away.days} days quiet</span>
      </div>
      <p className="hero__title">{away.heading}</p>
      <p className="wellness__line">{away.body}</p>
      <button type="button" className="btn btn--primary btn--sm" onClick={onStart}>
        Start ten minutes
      </button>
    </Card>
  );
}
