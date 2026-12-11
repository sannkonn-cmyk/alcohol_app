import type { Checker, DrinkItem, Measurement, Session } from '../db/types';
import { computeZero, paceOf, type ZeroResult } from './zeroTime';
import { median, type PaceRecord } from './pace';

export interface SessionStat {
  session: Session;
  drinks: DrinkItem[];
  measurements: Measurement[];
  totalG: number;
  zero: ZeroResult;
  /** ペース（計算対象外なら null） */
  r: number | null;
  /** 飲み始めからゼロまで（時間） */
  hoursToZero: number | null;
}

export function sessionTotalG(drinks: DrinkItem[]): number {
  return drinks.reduce((s, d) => s + d.pureAlcoholG, 0);
}

export function buildStats(sessions: Session[], drinks: DrinkItem[], measurements: Measurement[]): SessionStat[] {
  const dBy = groupBy(drinks, (d) => d.sessionId);
  const mBy = groupBy(measurements, (m) => m.sessionId);
  return sessions.map((s) => {
    const ds = dBy.get(s.id) ?? [];
    const msr = mBy.get(s.id) ?? [];
    const totalG = sessionTotalG(ds);
    const zero = computeZero(s, msr, ds);
    const eligible = !s.excluded && s.endAt !== null;
    const r = eligible && zero.usableForPace && zero.t0 ? paceOf(totalG, s.startAt, zero.t0) : null;
    const hoursToZero = zero.t0 ? (new Date(zero.t0).getTime() - new Date(s.startAt).getTime()) / 3600_000 : null;
    return { session: s, drinks: ds, measurements: msr, totalG, zero, r, hoursToZero };
  });
}

export function paceRecords(stats: SessionStat[]): PaceRecord[] {
  return stats
    .filter((st) => st.r !== null)
    .map((st) => ({ r: st.r!, checkerId: st.session.checkerId, at: st.session.startAt }))
    .sort((a, b) => a.at.localeCompare(b.at));
}

export interface ConditionRow {
  label: string;
  n: number;
  rMed: number | null; // 3件未満は null（件数不足）
}

/** 条件別の比較（見るだけの参考表示） */
export function conditionTable(stats: SessionStat[]): { group: string; rows: ConditionRow[] }[] {
  const usable = stats.filter((s) => s.r !== null);
  const row = (label: string, pred: (s: SessionStat) => boolean): ConditionRow => {
    const rs = usable.filter(pred).map((s) => s.r!);
    return { label, n: rs.length, rMed: rs.length >= 3 ? median(rs) : null };
  };
  return [
    {
      group: '食事',
      rows: [
        row('なし', (s) => s.session.ateMeal === 'none'),
        row('軽め', (s) => s.session.ateMeal === 'light'),
        row('しっかり', (s) => s.session.ateMeal === 'full'),
      ],
    },
    {
      group: '睡眠',
      rows: [
        row('6時間未満', (s) => s.session.sleepHours !== undefined && s.session.sleepHours < 6),
        row('6時間以上', (s) => s.session.sleepHours !== undefined && s.session.sleepHours >= 6),
      ],
    },
    {
      group: '体調',
      rows: [
        row('良い', (s) => s.session.condition === 'good'),
        row('普通', (s) => s.session.condition === 'normal'),
        row('疲れ気味', (s) => s.session.condition === 'tired'),
      ],
    },
  ];
}

/** チェッカーの交換時期を過ぎているか */
export function checkerNeedsReplace(c: Checker, today: string): boolean {
  if (!c.startedUsingAt || !c.replaceAfterMonths) return false;
  const [y, m, d] = c.startedUsingAt.split('-').map(Number);
  const due = new Date(Date.UTC(y, m - 1 + c.replaceAfterMonths, d));
  return today >= due.toISOString().slice(0, 10);
}

function groupBy<T>(xs: T[], key: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of xs) {
    const k = key(x);
    const arr = m.get(k);
    if (arr) arr.push(x);
    else m.set(k, [x]);
  }
  return m;
}
