import { db, uid } from './schema';
import type { DrinkPreset, Measurement, Meal, Session, Settings } from './types';
import { nowIso } from '../logic/time';
import { pureAlcoholG } from '../logic/alcohol';

export async function getSettings(): Promise<Settings> {
  return (await db.settings.get('main'))!;
}
export async function updateSettings(patch: Partial<Settings>) {
  await db.settings.update('main', patch);
}

export async function activeSession(): Promise<Session | undefined> {
  const open = await db.sessions.filter((s) => s.endAt === null).toArray();
  return open.sort((a, b) => b.startAt.localeCompare(a.startAt))[0];
}

export async function latestSession(): Promise<Session | undefined> {
  return db.sessions.orderBy('startAt').last();
}

export async function startSession(startAt = nowIso()): Promise<string> {
  const settings = await getSettings();
  const id = uid();
  const now = nowIso();
  await db.sessions.add({
    id,
    startAt,
    endAt: null,
    ateMeal: null,
    checkerId: settings.defaultCheckerId,
    excluded: false,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function addDrink(
  sessionId: string,
  d: { name: string; volumeMl: number; abvPercent: number; count?: number },
  addedAt = nowIso(),
) {
  const count = d.count ?? 1;
  await db.drinks.add({
    id: uid(),
    sessionId,
    name: d.name,
    volumeMl: d.volumeMl,
    abvPercent: d.abvPercent,
    count,
    pureAlcoholG: pureAlcoholG(d.volumeMl, d.abvPercent, count),
    addedAt,
  });
  await touch(sessionId);
}

export async function addPresetDrink(sessionId: string, p: DrinkPreset) {
  await addDrink(sessionId, { name: p.name, volumeMl: p.volumeMl, abvPercent: p.abvPercent });
}

/** 同じお酒の最後の1件を取り消す */
export async function removeLastDrink(sessionId: string, match: { name: string; volumeMl: number; abvPercent: number }) {
  const items = await db.drinks.where('sessionId').equals(sessionId).toArray();
  const last = items
    .filter((d) => d.name === match.name && d.volumeMl === match.volumeMl && d.abvPercent === match.abvPercent)
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt))[0];
  if (last) await db.drinks.delete(last.id);
  await touch(sessionId);
}

export async function endSession(sessionId: string, endAt: string, ateMeal: Meal) {
  await db.sessions.update(sessionId, { endAt, ateMeal, updatedAt: nowIso() });
}

export async function updateSession(sessionId: string, patch: Partial<Session>) {
  await db.sessions.update(sessionId, { ...patch, updatedAt: nowIso() });
}

export async function deleteSession(sessionId: string) {
  await db.transaction('rw', db.sessions, db.drinks, db.measurements, async () => {
    await db.drinks.where('sessionId').equals(sessionId).delete();
    await db.measurements.where('sessionId').equals(sessionId).delete();
    await db.sessions.delete(sessionId);
  });
}

export async function addMeasurement(m: Omit<Measurement, 'id'>): Promise<string> {
  const id = uid();
  await db.measurements.add({ ...m, id });
  return id;
}

async function touch(sessionId: string) {
  await db.sessions.update(sessionId, { updatedAt: nowIso() });
}
