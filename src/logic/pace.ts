/** 体重あたりの一般的な目安（g/時/kg） */
export const GENERAL_RATE_PER_KG = 0.1;

export type PaceSource = 'own' | 'own_few' | 'general' | 'switching';

export interface PaceSummary {
  n: number;
  /** 中央値（データ不足のときは null） */
  rMed: number | null;
  /** 予測に使う遅い側 */
  rSlow: number;
  source: PaceSource;
}

export function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** パーセンタイル（線形補間, p は 0〜1） */
export function percentile(xs: number[], p: number): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const pos = (s.length - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

/** 件数ごとの r_med / r_slow の選び方（仕様書の表） */
export function summarizePace(rs: number[], bodyWeightKg: number): PaceSummary {
  const n = rs.length;
  if (n >= 5) return { n, rMed: median(rs), rSlow: percentile(rs, 0.2)!, source: 'own' };
  if (n >= 3) return { n, rMed: median(rs), rSlow: Math.min(...rs), source: 'own_few' };
  return { n, rMed: null, rSlow: bodyWeightKg * GENERAL_RATE_PER_KG, source: 'general' };
}

export interface PaceRecord {
  r: number;
  checkerId: string;
  at: string; // 飲み始め時刻
}

/**
 * 機種ごとに集計する。今の機種の記録が3件未満で、前の機種の記録があるときは
 * 「両方のうち遅い側」を使う。
 */
export function paceForChecker(records: PaceRecord[], currentCheckerId: string, bodyWeightKg: number): PaceSummary {
  const cur = records.filter((r) => r.checkerId === currentCheckerId).map((r) => r.r);
  const curSummary = summarizePace(cur, bodyWeightKg);
  if (cur.length >= 3) return curSummary;

  const others = records
    .filter((r) => r.checkerId !== currentCheckerId)
    .sort((a, b) => a.at.localeCompare(b.at));
  if (others.length === 0) return curSummary;
  const prevId = others[others.length - 1].checkerId;
  const prev = others.filter((r) => r.checkerId === prevId).map((r) => r.r);
  const prevSummary = summarizePace(prev, bodyWeightKg);
  if (prevSummary.source === 'general') return curSummary;
  const candidates = [prevSummary.rSlow, ...cur];
  return {
    n: cur.length + prev.length,
    rMed: prevSummary.rMed,
    rSlow: Math.min(...candidates),
    source: 'switching',
  };
}

export const PACE_SOURCE_LABEL: Record<PaceSource, string> = {
  own: '自分のデータ',
  own_few: '自分のデータ（件数少なめ）',
  general: 'データ不足・一般目安',
  switching: '機種切替中（前の機種と比べて遅い側）',
};

/**
 * チェッカーのずれ検知：直近5件の中央値がそれ以前の中央値から30%以上変わったら true。
 * それ以前が3件未満のときは判定しない。
 */
export function detectDrift(rsByDate: number[]): { drift: boolean; recent: number | null; before: number | null } {
  if (rsByDate.length < 8) return { drift: false, recent: null, before: null };
  const recent = median(rsByDate.slice(-5))!;
  const before = median(rsByDate.slice(0, -5))!;
  return { drift: Math.abs(recent - before) / before >= 0.3, recent, before };
}
