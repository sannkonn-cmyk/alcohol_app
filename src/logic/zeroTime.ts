import type { DrinkItem, Measurement, Session } from '../db/types';
import { addHours, hoursBetween, ms } from './time';

/** 口の中のアルコールの影響を受けやすい時間（分） */
export const MOUTH_ALCOHOL_MIN = 15;
/** ケースA：最後の正の値と最初の0.00の間がこれを超えたらペース計算に使わない */
export const MAX_GAP_H = 3;

export type ZeroCase = 'A' | 'B' | 'C' | 'D' | 'none';

export interface PointInfo {
  m: Measurement;
  /** 計算に使えるか（Hi・15分以内・チェック外しは false） */
  usable: boolean;
  reason?: 'hi' | 'mouth' | 'not_waited';
}

export interface ZeroResult {
  zeroCase: ZeroCase;
  /** ゼロ到達時刻（分からないときは null） */
  t0: string | null;
  /** ペース計算に使うか */
  usableForPace: boolean;
  /** 推定（ケースB）か */
  estimated: boolean;
  /** ピーク後の回帰の傾き（mg/L/時、負の値）。2点未満や右下がりでないときは null */
  slopeMgLPerH: number | null;
  /** ケースAで間隔が3時間を超えた */
  gapTooLong: boolean;
  points: PointInfo[];
}

/** 測定が「最後の1杯から15分以内」か */
export function isMouthAlcoholTime(measuredAt: string, drinks: Pick<DrinkItem, 'addedAt'>[]): boolean {
  const t = ms(measuredAt);
  return drinks.some((d) => {
    const dt = ms(d.addedAt);
    return dt <= t && t - dt < MOUTH_ALCOHOL_MIN * 60_000;
  });
}

export function classifyPoints(measurements: Measurement[], drinks: Pick<DrinkItem, 'addedAt'>[]): PointInfo[] {
  return [...measurements]
    .sort((a, b) => ms(a.measuredAt) - ms(b.measuredAt))
    .map((m) => {
      if (m.overRange) return { m, usable: false, reason: 'hi' as const };
      if (!m.waitedOk) return { m, usable: false, reason: 'not_waited' as const };
      if (isMouthAlcoholTime(m.measuredAt, drinks)) return { m, usable: false, reason: 'mouth' as const };
      return { m, usable: true };
    });
}

/** 最小二乗法の直線 y = a + b x */
export function linearRegression(xs: number[], ys: number[]): { a: number; b: number } | null {
  const n = xs.length;
  if (n < 2) return null;
  const mx = xs.reduce((s, v) => s + v, 0) / n;
  const my = ys.reduce((s, v) => s + v, 0) / n;
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (xs[i] - mx) ** 2;
    sxy += (xs[i] - mx) * (ys[i] - my);
  }
  if (sxx === 0) return null;
  const b = sxy / sxx;
  return { a: my - b * mx, b };
}

/** ピーク（最大値）以降の点。同じ最大値が複数あれば最初の点から */
function postPeak(points: Measurement[]): Measurement[] {
  if (points.length === 0) return [];
  let peakIdx = 0;
  points.forEach((p, i) => {
    if (p.valueMgL > points[peakIdx].valueMgL) peakIdx = i;
  });
  return points.slice(peakIdx);
}

function regress(origin: string, pts: Measurement[]) {
  const xs = pts.map((p) => hoursBetween(origin, p.measuredAt));
  const ys = pts.map((p) => p.valueMgL);
  return linearRegression(xs, ys);
}

/**
 * 1回の飲酒のゼロ到達時刻 T0 を求める（仕様書のケースA〜D）。
 * - Hi（上限超え）はピーク判定と回帰には使わない。ただし「正の値が出た」という事実としてはケース判定に使う。
 * - 最後の1杯から15分以内・「15分以上空けた」を外した測定は計算に使わない。
 */
export function computeZero(
  session: Pick<Session, 'startAt'>,
  measurements: Measurement[],
  drinks: Pick<DrinkItem, 'addedAt'>[],
): ZeroResult {
  const points = classifyPoints(measurements, drinks);
  const base: ZeroResult = {
    zeroCase: 'none',
    t0: null,
    usableForPace: false,
    estimated: false,
    slopeMgLPerH: null,
    gapTooLong: false,
    points,
  };
  // 計算に使う点：通常の数値の測定＋Hi（Hi は「正」の印としてだけ使う）
  const seq = points.filter((p) => p.usable || p.reason === 'hi').map((p) => p.m);
  if (seq.length === 0) return base;

  const isPos = (m: Measurement) => m.overRange || m.valueMgL > 0;
  const isZero = (m: Measurement) => !m.overRange && m.valueMgL === 0;
  const origin = session.startAt;

  // ケースC：最初の測定ですでに 0.00
  if (isZero(seq[0])) return { ...base, zeroCase: 'C' };

  const firstZeroIdx = seq.findIndex(isZero);

  if (firstZeroIdx > 0) {
    // ケースA：正の値のあとに 0.00
    const before = seq.slice(0, firstZeroIdx);
    const firstZero = seq[firstZeroIdx];
    const lastPos = [...before].reverse().find(isPos)!;
    const numericPos = before.filter((m) => !m.overRange && m.valueMgL > 0);
    const after = postPeak(numericPos);
    const line = after.length >= 2 ? regress(origin, after) : null;
    const slope = line && line.b < 0 ? line.b : null;

    let t0 = firstZero.measuredAt;
    if (line && line.b < 0) {
      const xZero = -line.a / line.b;
      const lo = hoursBetween(origin, lastPos.measuredAt);
      const hi = hoursBetween(origin, firstZero.measuredAt);
      t0 = addHours(origin, Math.min(hi, Math.max(lo, xZero)));
    }
    const gapTooLong = hoursBetween(lastPos.measuredAt, firstZero.measuredAt) > MAX_GAP_H;
    return {
      ...base,
      zeroCase: 'A',
      t0,
      usableForPace: !gapTooLong,
      slopeMgLPerH: slope,
      gapTooLong,
    };
  }

  // 0.00 は出ていない
  const numericPos = seq.filter((m) => !m.overRange && m.valueMgL > 0);
  const after = postPeak(numericPos);
  const line = after.length >= 2 ? regress(origin, after) : null;
  if (line && line.b < 0) {
    // ケースB：ピーク後の正の値が2点以上あり右下がり → 回帰直線がゼロになる時刻（推定）
    const lastH = hoursBetween(origin, after[after.length - 1].measuredAt);
    const xZero = Math.max(lastH, -line.a / line.b);
    return {
      ...base,
      zeroCase: 'B',
      t0: addHours(origin, xZero),
      usableForPace: true,
      estimated: true,
      slopeMgLPerH: line.b,
    };
  }
  // ケースD：正の値が1点だけ、または右下がりでない
  return { ...base, zeroCase: 'D' };
}

/** 分解ペース r = G合計 ÷ (T0 − 飲み始め) [g/時] */
export function paceOf(totalG: number, startAt: string, t0: string): number | null {
  const h = hoursBetween(startAt, t0);
  if (h <= 0 || totalG <= 0) return null;
  return totalG / h;
}
