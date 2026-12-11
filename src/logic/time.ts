import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { ja } from 'date-fns/locale';

export const TZ = 'Asia/Tokyo';
const HOUR = 3600_000;

export function toIso(d: Date): string {
  return formatInTimeZone(d, TZ, "yyyy-MM-dd'T'HH:mm:ss.SSSXXX");
}
export function nowIso(): string {
  return toIso(new Date());
}
export function ms(iso: string): number {
  return new Date(iso).getTime();
}
export function hoursBetween(fromIso: string, toIsoStr: string): number {
  return (ms(toIsoStr) - ms(fromIso)) / HOUR;
}
export function addHours(iso: string, h: number): string {
  return toIso(new Date(ms(iso) + h * HOUR));
}
/** JSTの日付キー（YYYY-MM-DD） */
export function dayKey(iso: string | Date): string {
  return formatInTimeZone(typeof iso === 'string' ? new Date(iso) : iso, TZ, 'yyyy-MM-dd');
}
export function fmtTime(iso: string): string {
  return formatInTimeZone(new Date(iso), TZ, 'HH:mm');
}
export function fmtDate(iso: string): string {
  return formatInTimeZone(new Date(iso), TZ, 'M/d(E)', { locale: ja });
}
export function fmtDateTime(iso: string): string {
  return formatInTimeZone(new Date(iso), TZ, 'M/d(E) HH:mm', { locale: ja });
}
/** 「今日 06:40」「明日 06:40」「12/14(日) 06:40」 */
export function fmtRelative(iso: string, now: string = nowIso()): string {
  const diffDays = Math.round((ms(dayKey(iso) + 'T00:00:00+09:00') - ms(dayKey(now) + 'T00:00:00+09:00')) / (24 * HOUR));
  const t = fmtTime(iso);
  if (diffDays === 0) return `今日 ${t}`;
  if (diffDays === 1) return `明日 ${t}`;
  if (diffDays === -1) return `昨日 ${t}`;
  return `${fmtDate(iso)} ${t}`;
}
/** 「2時間10分」 */
export function fmtDuration(h: number): string {
  if (!isFinite(h)) return '—';
  const totalMin = Math.max(0, Math.round(h * 60));
  const hh = Math.floor(totalMin / 60);
  const mm = totalMin % 60;
  if (hh === 0) return `${mm}分`;
  return mm === 0 ? `${hh}時間` : `${hh}時間${mm}分`;
}
/** <input type="datetime-local"> 用 */
export function toInputValue(iso: string): string {
  return formatInTimeZone(new Date(iso), TZ, "yyyy-MM-dd'T'HH:mm");
}
export function fromInputValue(v: string): string {
  return toIso(fromZonedTime(v, TZ));
}
/** 指定日（JST）のHH:mm。dayOffset=1で明日 */
export function atJst(hhmm: string, dayOffset = 0, base: string = nowIso()): string {
  const d = new Date(ms(dayKey(base) + 'T00:00:00+09:00') + dayOffset * 24 * HOUR);
  return fromInputValue(`${dayKey(d)}T${hhmm}`);
}
