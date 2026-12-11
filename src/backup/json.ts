import { db, SCHEMA_VERSION, type AppDB } from '../db/schema';
import { nowIso } from '../logic/time';

export const APP_ID = 'alcohol-app';

export interface BackupFile {
  app: typeof APP_ID;
  schemaVersion: number;
  exportedAt: string;
  data: {
    sessions: unknown[];
    drinks: unknown[];
    measurements: unknown[];
    presets: unknown[];
    checkers: unknown[];
    settings: unknown[];
  };
}

export async function exportAll(target: AppDB = db): Promise<BackupFile> {
  const [sessions, drinks, measurements, presets, checkers, settings] = await Promise.all([
    target.sessions.toArray(),
    target.drinks.toArray(),
    target.measurements.toArray(),
    target.presets.toArray(),
    target.checkers.toArray(),
    target.settings.toArray(),
  ]);
  return {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: nowIso(),
    data: { sessions, drinks, measurements, presets, checkers, settings },
  };
}

export function parseBackup(text: string): BackupFile {
  let obj: unknown;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error('JSONとして読めませんでした');
  }
  const f = obj as Partial<BackupFile>;
  if (f.app !== APP_ID || typeof f.schemaVersion !== 'number' || !f.data) {
    throw new Error('このアプリの書き出しファイルではありません');
  }
  if (f.schemaVersion > SCHEMA_VERSION) {
    throw new Error('新しいバージョンのアプリで書き出されたファイルです。アプリを更新してください');
  }
  for (const k of ['sessions', 'drinks', 'measurements', 'presets', 'checkers', 'settings'] as const) {
    if (!Array.isArray(f.data[k])) throw new Error(`データ「${k}」がありません`);
  }
  return f as BackupFile;
}

/** 全データを消してから読み込む（完全に置き換え） */
export async function importAll(file: BackupFile, target: AppDB = db): Promise<void> {
  const d = file.data;
  await target.transaction(
    'rw',
    [target.sessions, target.drinks, target.measurements, target.presets, target.checkers, target.settings],
    async () => {
      await Promise.all([
        target.sessions.clear(),
        target.drinks.clear(),
        target.measurements.clear(),
        target.presets.clear(),
        target.checkers.clear(),
        target.settings.clear(),
      ]);
      await target.sessions.bulkAdd(d.sessions as never[]);
      await target.drinks.bulkAdd(d.drinks as never[]);
      await target.measurements.bulkAdd(d.measurements as never[]);
      await target.presets.bulkAdd(d.presets as never[]);
      await target.checkers.bulkAdd(d.checkers as never[]);
      await target.settings.bulkAdd(d.settings as never[]);
    },
  );
}
