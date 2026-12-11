import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db/schema';
import type { Checker, DrinkItem, DrinkPreset, Measurement, Session, Settings } from './db/types';
import { buildStats, paceRecords, type SessionStat } from './logic/analyze';
import { paceForChecker, type PaceSummary } from './logic/pace';
import { nowIso } from './logic/time';

export interface AppData {
  sessions: Session[]; // 新しい順
  drinks: DrinkItem[];
  measurements: Measurement[];
  presets: DrinkPreset[];
  checkers: Checker[];
  settings: Settings;
  stats: SessionStat[]; // 新しい順
  statById: Map<string, SessionStat>;
  active: SessionStat | undefined; // 飲酒中
  latest: SessionStat | undefined; // 直近の飲酒
  pace: PaceSummary; // 今の機種で予測に使うペース
  currentChecker: Checker | undefined;
}

const Ctx = createContext<AppData | null>(null);

export function DataProvider({ children }: { children: (d: AppData | null) => ReactNode }) {
  const raw = useLiveQuery(async () => {
    const [sessions, drinks, measurements, presets, checkers, settings] = await Promise.all([
      db.sessions.toArray(),
      db.drinks.toArray(),
      db.measurements.toArray(),
      db.presets.orderBy('order').toArray(),
      db.checkers.toArray(),
      db.settings.get('main'),
    ]);
    return { sessions, drinks, measurements, presets, checkers, settings };
  });

  const data = useMemo<AppData | null>(() => {
    if (!raw || !raw.settings) return null;
    const sessions = [...raw.sessions].sort((a, b) => b.startAt.localeCompare(a.startAt));
    const stats = buildStats(sessions, raw.drinks, raw.measurements);
    const statById = new Map(stats.map((s) => [s.session.id, s]));
    const active = stats.find((s) => s.session.endAt === null);
    const pace = paceForChecker(paceRecords(stats), raw.settings.defaultCheckerId, raw.settings.bodyWeightKg);
    return {
      ...raw,
      settings: raw.settings,
      sessions,
      stats,
      statById,
      active,
      latest: stats[0],
      pace,
      currentChecker: raw.checkers.find((c) => c.id === raw.settings!.defaultCheckerId),
    };
  }, [raw]);

  return <Ctx.Provider value={data}>{children(data)}</Ctx.Provider>;
}

export function useData(): AppData {
  const d = useContext(Ctx);
  if (!d) throw new Error('data not ready');
  return d;
}

/** 30秒ごとに更新される「今」 */
export function useNow(intervalMs = 30_000): string {
  const [now, setNow] = useState(nowIso);
  useEffect(() => {
    const t = setInterval(() => setNow(nowIso()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
