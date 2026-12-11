import { addHours, hoursBetween } from './time';

/** ゼロ見込み時刻 = 飲み始め + G / r + 安全マージン */
export function zeroEta(startAt: string, totalG: number, r: number, marginH: number): string {
  return addHours(startAt, totalG / r + marginH);
}

/** G_max = r × (運転予定時刻 − 安全マージン − 飲み始め予定時刻)。切り捨て、0未満は0 */
export function maxGrams(startAt: string, driveAt: string, r: number, marginH: number): number {
  const h = hoursBetween(startAt, driveAt) - marginH;
  return Math.max(0, Math.floor(r * h));
}

/** 「ビール350ml缶なら○本」（切り捨て、0.5本刻み） */
export function countOf(gMax: number, gramsPerDrink: number): number {
  if (gramsPerDrink <= 0) return 0;
  return Math.floor((gMax / gramsPerDrink) * 2) / 2;
}
