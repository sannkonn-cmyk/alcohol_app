import type { PaceSummary } from '../logic/pace';
import { PACE_SOURCE_LABEL } from '../logic/pace';
import { cx } from './ui';

export function PaceBadge({ pace }: { pace: PaceSummary }) {
  const warn = pace.source === 'general';
  return (
    <span
      className={cx(
        'inline-block rounded-full px-2 py-0.5 text-xs font-semibold',
        warn ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-700 text-slate-300',
      )}
    >
      {warn ? '⚠ ' : ''}
      {PACE_SOURCE_LABEL[pace.source]}
      {pace.source !== 'general' ? `（${pace.n}件）` : ''}
    </span>
  );
}
