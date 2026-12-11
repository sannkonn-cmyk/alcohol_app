import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { AppDB, ensureSeed, uid } from '../db/schema';
import { exportAll, importAll, parseBackup } from './json';
import { drinksCsv } from './csv';

describe('JSONの書き出しと読み込み', () => {
  it('書き出し → 全データを消す → 読み込みで完全に元に戻る', async () => {
    const dbx = new AppDB('test-' + uid());
    await ensureSeed(dbx);
    const sid = uid();
    await dbx.sessions.add({
      id: sid,
      startAt: '2026-12-10T19:00:00.000+09:00',
      endAt: '2026-12-10T23:00:00.000+09:00',
      ateMeal: 'full',
      sleepHours: 6.5,
      condition: 'good',
      checkerId: 'c',
      excluded: false,
      note: 'メモ, "引用"',
      createdAt: '2026-12-10T19:00:00.000+09:00',
      updatedAt: '2026-12-10T23:00:00.000+09:00',
    });
    await dbx.drinks.add({ id: uid(), sessionId: sid, name: 'ビール 350ml缶', volumeMl: 350, abvPercent: 5, count: 1, pureAlcoholG: 14, addedAt: '2026-12-10T19:05:00.000+09:00' });
    await dbx.measurements.add({ id: uid(), sessionId: sid, measuredAt: '2026-12-11T06:00:00.000+09:00', valueMgL: 0.05, waitedOk: true, overRange: false, checkerId: 'c' });

    const before = await exportAll(dbx);
    const text = JSON.stringify(before);
    await Promise.all(dbx.tables.map((t) => t.clear()));
    expect(await dbx.sessions.count()).toBe(0);

    await importAll(parseBackup(text), dbx);
    const after = await exportAll(dbx);
    expect(after.data).toEqual(before.data);
    expect(after.schemaVersion).toBe(1);
  });

  it('別のファイルは読み込まない', () => {
    expect(() => parseBackup('{"foo":1}')).toThrow();
    expect(() => parseBackup('not json')).toThrow();
  });

  it('CSVはカンマや改行をエスケープする', () => {
    const csv = drinksCsv([{ id: '1', sessionId: 's', name: 'a,"b"', volumeMl: 1, abvPercent: 1, count: 1, pureAlcoholG: 0, addedAt: 'x' }]);
    expect(csv).toContain('"a,""b"""');
  });
});
