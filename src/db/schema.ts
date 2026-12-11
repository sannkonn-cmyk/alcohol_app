import Dexie, { type EntityTable } from 'dexie';
import type { Checker, DrinkItem, DrinkPreset, Measurement, Session, Settings } from './types';
import { nowIso } from '../logic/time';

export const SCHEMA_VERSION = 1;

export class AppDB extends Dexie {
  sessions!: EntityTable<Session, 'id'>;
  drinks!: EntityTable<DrinkItem, 'id'>;
  measurements!: EntityTable<Measurement, 'id'>;
  presets!: EntityTable<DrinkPreset, 'id'>;
  checkers!: EntityTable<Checker, 'id'>;
  settings!: EntityTable<Settings, 'id'>;

  constructor(name = 'alcohol-app') {
    super(name);
    // スキーマを変えるときは version(2) を足して upgrade で移行する（既存データを壊さない）
    this.version(SCHEMA_VERSION).stores({
      sessions: 'id, startAt, endAt',
      drinks: 'id, sessionId, addedAt',
      measurements: 'id, sessionId, measuredAt',
      presets: 'id, order',
      checkers: 'id',
      settings: 'id',
    });
  }
}

export const db = new AppDB();

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

export const DEFAULT_PRESETS: Omit<DrinkPreset, 'id'>[] = [
  { category: 'ビール', name: 'ビール 350ml缶', volumeMl: 350, abvPercent: 5, order: 1 },
  { category: '日本酒', name: '日本酒 1合', volumeMl: 180, abvPercent: 15, order: 2 },
  { category: 'チューハイ', name: 'チューハイ 350ml缶', volumeMl: 350, abvPercent: 5, order: 3 },
  { category: 'ワイン', name: 'ワイン グラス1杯', volumeMl: 120, abvPercent: 12, order: 4 },
  { category: 'ウイスキー', name: 'ハイボール 350ml缶', volumeMl: 350, abvPercent: 7, order: 5 },
  { category: 'ウイスキー', name: 'ウイスキー ロック（シングル）', volumeMl: 30, abvPercent: 40, order: 6 },
];

/** 初回起動時の初期データ（プリセット6件・半導体式チェッカー1件・設定） */
export async function ensureSeed(target: AppDB = db): Promise<void> {
  await target.transaction('rw', target.settings, target.presets, target.checkers, async () => {
    const s = await target.settings.get('main');
    if (s) return;
    const checkerId = uid();
    await target.checkers.add({
      id: checkerId,
      name: '',
      sensorType: 'semiconductor',
      upperLimitMgL: 0.5,
      active: true,
    });
    await target.presets.bulkAdd(DEFAULT_PRESETS.map((p) => ({ ...p, id: uid() })));
    await target.settings.add({
      id: 'main',
      bodyWeightKg: 100,
      defaultCheckerId: checkerId,
      safetyMarginH: 1,
      showLegalLine: false,
      installedAt: nowIso(),
      setupDone: false,
    });
  });
}
