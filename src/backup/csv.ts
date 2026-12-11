import type { DrinkItem, Measurement, Session } from '../db/types';

function esc(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv<T>(rows: T[], cols: { key: string; get: (r: T) => unknown }[]): string {
  const head = cols.map((c) => esc(c.key)).join(',');
  const body = rows.map((r) => cols.map((c) => esc(c.get(r))).join(','));
  // Excelで文字化けしないようにBOMを付ける
  return '﻿' + [head, ...body].join('\r\n') + '\r\n';
}

export function sessionsCsv(rows: Session[]) {
  return toCsv(rows, [
    { key: 'id', get: (r) => r.id },
    { key: 'startAt', get: (r) => r.startAt },
    { key: 'endAt', get: (r) => r.endAt },
    { key: 'ateMeal', get: (r) => r.ateMeal },
    { key: 'sleepHours', get: (r) => r.sleepHours },
    { key: 'condition', get: (r) => r.condition },
    { key: 'checkerId', get: (r) => r.checkerId },
    { key: 'excluded', get: (r) => r.excluded },
    { key: 'note', get: (r) => r.note },
  ]);
}

export function drinksCsv(rows: DrinkItem[]) {
  return toCsv(rows, [
    { key: 'id', get: (r) => r.id },
    { key: 'sessionId', get: (r) => r.sessionId },
    { key: 'addedAt', get: (r) => r.addedAt },
    { key: 'name', get: (r) => r.name },
    { key: 'volumeMl', get: (r) => r.volumeMl },
    { key: 'abvPercent', get: (r) => r.abvPercent },
    { key: 'count', get: (r) => r.count },
    { key: 'pureAlcoholG', get: (r) => r.pureAlcoholG },
  ]);
}

export function measurementsCsv(rows: Measurement[]) {
  return toCsv(rows, [
    { key: 'id', get: (r) => r.id },
    { key: 'sessionId', get: (r) => r.sessionId },
    { key: 'measuredAt', get: (r) => r.measuredAt },
    { key: 'valueMgL', get: (r) => r.valueMgL },
    { key: 'overRange', get: (r) => r.overRange },
    { key: 'waitedOk', get: (r) => r.waitedOk },
    { key: 'checkerId', get: (r) => r.checkerId },
    { key: 'note', get: (r) => r.note },
  ]);
}

export function downloadText(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
