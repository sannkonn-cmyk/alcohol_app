/** 純アルコール量 G[g] = 量[ml] × 杯数 × 度数[%]/100 × 0.8 */
export function pureAlcoholG(volumeMl: number, abvPercent: number, count = 1): number {
  return Math.round(volumeMl * count * (abvPercent / 100) * 0.8 * 100) / 100;
}
export function fmtG(g: number): string {
  return (Math.round(g * 10) / 10).toFixed(1);
}
