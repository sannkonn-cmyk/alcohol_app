import { describe, expect, it } from 'vitest';
import type { Measurement } from '../db/types';
import { pureAlcoholG } from './alcohol';
import { computeZero, paceOf } from './zeroTime';
import { detectDrift, paceForChecker, percentile, summarizePace } from './pace';
import { countOf, maxGrams, zeroEta } from './predict';
import { addHours, dayKey, fmtRelative, fmtTime, hoursBetween } from './time';

const START = '2026-12-10T19:00:00.000+09:00';
let seq = 0;
const m = (hoursFromStart: number, value: number, extra: Partial<Measurement> = {}): Measurement => ({
  id: `m${seq++}`,
  sessionId: 's1',
  measuredAt: addHours(START, hoursFromStart),
  valueMgL: value,
  waitedOk: true,
  overRange: false,
  checkerId: 'c1',
  ...extra,
});
const drinksAt = (...hs: number[]) => hs.map((h) => ({ addedAt: addHours(START, h) }));
const s = { startAt: START };

describe('純アルコール量', () => {
  it('仕様書のプリセット値と一致する', () => {
    expect(pureAlcoholG(350, 5)).toBe(14);
    expect(pureAlcoholG(180, 15)).toBe(21.6);
    expect(pureAlcoholG(120, 12)).toBe(11.52);
    expect(pureAlcoholG(350, 7)).toBe(19.6);
    expect(pureAlcoholG(30, 40)).toBe(9.6);
    expect(pureAlcoholG(350, 5, 0.5)).toBe(7);
  });
});

describe('ゼロ到達時刻 T0（ケースA〜D）', () => {
  it('ケースA：正の値が2点以上 → 回帰直線のゼロ時刻（最後の正と最初の0の間に収める）', () => {
    // 0.30→0.20→0.10 （1時間に -0.10）→ 回帰ゼロは 7h、0.00 は 8h
    const r = computeZero(s, [m(4, 0.3), m(5, 0.2), m(6, 0.1), m(8, 0)], drinksAt(0, 1));
    expect(r.zeroCase).toBe('A');
    expect(hoursBetween(START, r.t0!)).toBeCloseTo(7, 5);
    expect(r.usableForPace).toBe(true);
    expect(r.slopeMgLPerH).toBeCloseTo(-0.1, 5);
  });

  it('ケースA：回帰ゼロが最初の0.00より後なら、最初の0.00の時刻に収める', () => {
    const r = computeZero(s, [m(4, 0.3), m(5, 0.25), m(6, 0)], drinksAt(0));
    expect(hoursBetween(START, r.t0!)).toBeCloseTo(6, 5);
  });

  it('ケースA：正の値が1点だけ → 最初の0.00の時刻', () => {
    const r = computeZero(s, [m(5, 0.1), m(7, 0)], drinksAt(0));
    expect(r.zeroCase).toBe('A');
    expect(hoursBetween(START, r.t0!)).toBeCloseTo(7, 5);
    expect(r.usableForPace).toBe(true);
  });

  it('ケースA：最後の正の値と最初の0.00の間が3時間超 → 使わない', () => {
    const r = computeZero(s, [m(3, 0.2), m(6.5, 0)], drinksAt(0));
    expect(r.zeroCase).toBe('A');
    expect(r.gapTooLong).toBe(true);
    expect(r.usableForPace).toBe(false);
  });

  it('ケースB：0.00 なし、ピーク後の正の値が2点以上で右下がり → 推定', () => {
    // ピーク 0.25 以降：0.25(3h)→0.15(4h)→0.05(5h) → ゼロは 5.5h
    const r = computeZero(s, [m(2, 0.2), m(3, 0.25), m(4, 0.15), m(5, 0.05)], drinksAt(0));
    expect(r.zeroCase).toBe('B');
    expect(r.estimated).toBe(true);
    expect(hoursBetween(START, r.t0!)).toBeCloseTo(5.5, 5);
    expect(r.usableForPace).toBe(true);
  });

  it('ケースC：最初の測定ですでに 0.00 → 分からない・使わない', () => {
    const r = computeZero(s, [m(9, 0)], drinksAt(0));
    expect(r.zeroCase).toBe('C');
    expect(r.t0).toBeNull();
    expect(r.usableForPace).toBe(false);
  });

  it('ケースD：正の値が1点だけ', () => {
    const r = computeZero(s, [m(5, 0.1)], drinksAt(0));
    expect(r.zeroCase).toBe('D');
    expect(r.usableForPace).toBe(false);
  });

  it('ケースD：右下がりでない', () => {
    const r = computeZero(s, [m(4, 0.1), m(5, 0.15)], drinksAt(0));
    expect(r.zeroCase).toBe('D');
  });

  it('測定がなければ none', () => {
    expect(computeZero(s, [], []).zeroCase).toBe('none');
  });

  it('Hi はピーク判定と回帰に使わず、計算結果に影響しない', () => {
    const base = computeZero(s, [m(4, 0.3), m(5, 0.2), m(6, 0.1), m(8, 0)], drinksAt(0));
    const withHi = computeZero(
      s,
      [m(2, 0.5, { overRange: true }), m(4, 0.3), m(5, 0.2), m(6, 0.1), m(8, 0)],
      drinksAt(0),
    );
    expect(withHi.t0).toBe(base.t0);
    expect(withHi.points[0].reason).toBe('hi');
  });

  it('Hi のあとに 0.00 → ケースA（最初の0.00の時刻）', () => {
    const r = computeZero(s, [m(3, 0.5, { overRange: true }), m(5, 0)], drinksAt(0));
    expect(r.zeroCase).toBe('A');
    expect(hoursBetween(START, r.t0!)).toBeCloseTo(5, 5);
  });

  it('最後の1杯から15分以内の測定と、チェックを外した測定は計算に使わない', () => {
    const r = computeZero(
      s,
      [m(2.1, 0.6), m(4, 0.3), m(5, 0.2, { waitedOk: false }), m(6, 0.1), m(8, 0)],
      drinksAt(0, 2), // 2h に最後の1杯 → 2.1h の測定は口の中のアルコール
    );
    expect(r.points.find((p) => p.m.valueMgL === 0.6)!.reason).toBe('mouth');
    expect(r.points.find((p) => p.m.valueMgL === 0.2)!.reason).toBe('not_waited');
    // 0.30(4h), 0.10(6h) で回帰 → 7h
    expect(hoursBetween(START, r.t0!)).toBeCloseTo(7, 5);
  });

  it('分解ペース r = G ÷ (T0 − 飲み始め)', () => {
    expect(paceOf(42, START, addHours(START, 7))).toBeCloseTo(6, 5);
    expect(paceOf(42, START, START)).toBeNull();
  });
});

describe('自分のペースのまとめ方', () => {
  it('0〜2件 → 体重×0.1、データ不足・一般目安', () => {
    expect(summarizePace([], 100)).toEqual({ n: 0, rMed: null, rSlow: 10, source: 'general' });
    expect(summarizePace([7, 8], 80)).toEqual({ n: 2, rMed: null, rSlow: 8, source: 'general' });
  });
  it('3〜4件 → 中央値と最小値', () => {
    const p = summarizePace([8, 6, 7, 9], 100);
    expect(p.rMed).toBe(7.5);
    expect(p.rSlow).toBe(6);
    expect(p.source).toBe('own_few');
  });
  it('5件以上 → 中央値と20パーセンタイル', () => {
    const rs = [5, 6, 7, 8, 9];
    const p = summarizePace(rs, 100);
    expect(p.rMed).toBe(7);
    expect(p.rSlow).toBeCloseTo(5.8, 5);
    expect(p.source).toBe('own');
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 0.2)).toBe(3);
  });
  it('機種を変えたら、新しい機種が3件たまるまでは遅い側を使う', () => {
    const old = [5, 6, 7, 8, 9].map((r, i) => ({ r, checkerId: 'old', at: `2026-11-0${i + 1}` }));
    const p = paceForChecker([...old, { r: 4.5, checkerId: 'new', at: '2026-12-01' }], 'new', 100);
    expect(p.source).toBe('switching');
    expect(p.rSlow).toBe(4.5);
    const p2 = paceForChecker([...old, { r: 9, checkerId: 'new', at: '2026-12-01' }], 'new', 100);
    expect(p2.rSlow).toBeCloseTo(5.8, 5);
    const newOnes = [7, 8, 9].map((r, i) => ({ r, checkerId: 'new', at: `2026-12-0${i + 1}` }));
    expect(paceForChecker([...old, ...newOnes], 'new', 100).source).toBe('own_few');
  });
  it('直近5件の中央値が30%以上変わったらずれ警告', () => {
    expect(detectDrift([7, 7, 7, 7, 7, 7]).drift).toBe(false);
    expect(detectDrift([7, 7, 7, 4.5, 4.5, 4.5, 4.5, 4.5]).drift).toBe(true);
    expect(detectDrift([7, 7, 7, 7, 7, 6, 6, 6]).drift).toBe(false);
  });
});

describe('予測', () => {
  it('ゼロ見込み時刻 = 飲み始め + G/r + マージン', () => {
    expect(zeroEta(START, 42, 6, 1)).toBe(addHours(START, 8));
  });
  it('飲める上限は切り捨て、0以下は0', () => {
    const drive = '2026-12-11T07:00:00.000+09:00';
    expect(maxGrams(START, drive, 6.1, 1)).toBe(67); // 6.1 × 11 = 67.1
    expect(maxGrams(START, addHours(START, 0.5), 6, 1)).toBe(0);
    expect(countOf(67, 14)).toBe(4.5);
  });
});

describe('日本時間の扱い', () => {
  it('深夜0時をまたいでも経過時間と日付が正しい', () => {
    const a = '2026-12-10T23:30:00.000+09:00';
    const b = '2026-12-11T01:15:00.000+09:00';
    expect(hoursBetween(a, b)).toBe(1.75);
    expect(dayKey(a)).toBe('2026-12-10');
    expect(dayKey(b)).toBe('2026-12-11');
    expect(fmtTime(b)).toBe('01:15');
    expect(fmtRelative(b, a)).toBe('明日 01:15');
    // UTC表記で渡されてもJSTで扱う
    expect(dayKey('2026-12-10T15:30:00.000Z')).toBe('2026-12-11');
  });
  it('保存形式は +09:00 付きの ISO 8601', () => {
    expect(addHours(START, 5.5)).toBe('2026-12-11T00:30:00.000+09:00');
  });
});
