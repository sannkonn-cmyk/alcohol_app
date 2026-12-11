import type { SessionStat } from '../logic/analyze';
import type { PaceSummary } from '../logic/pace';
import { zeroEta } from '../logic/predict';

/** 飲酒の予測ゼロ見込み時刻（遅い側・中央値） */
export function etaFor(stat: SessionStat, pace: PaceSummary, marginH: number) {
  if (stat.totalG <= 0) return null;
  return {
    slow: zeroEta(stat.session.startAt, stat.totalG, pace.rSlow, marginH),
    med: pace.rMed ? zeroEta(stat.session.startAt, stat.totalG, pace.rMed, marginH) : null,
  };
}

export const CASE_LABEL: Record<string, string> = {
  A: '0.00 を確認',
  B: '推定（0.00 未確認）',
  C: '最初から 0.00（計算対象外）',
  D: '測定不足（計算対象外）',
  none: '測定なし',
};

export const MEAL_LABEL = { none: 'なし', light: '軽め', full: 'しっかり' } as const;
export const CONDITION_LABEL = { good: '良い', normal: '普通', tired: '疲れ気味' } as const;
