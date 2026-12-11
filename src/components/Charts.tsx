/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
} from 'recharts';
import type { SessionStat } from '../logic/analyze';
import { hoursBetween, ms, fmtTime } from '../logic/time';
import { summarizePace } from '../logic/pace';
import { nav } from '../router';
import { formatInTimeZone } from 'date-fns-tz';

const AXIS = { stroke: '#64748b', fontSize: 11 };
const GRID = '#1e293b';

export const BANDS = [
  { max: 20, label: '〜20g', color: '#38bdf8' },
  { max: 40, label: '20〜40g', color: '#34d399' },
  { max: 60, label: '40〜60g', color: '#fbbf24' },
  { max: Infinity, label: '60g〜', color: '#fb7185' },
];
export function bandColor(g: number) {
  return BANDS.find((b) => g < b.max)!.color;
}

function Legend({ items }: { items: { label: string; color: string; shape?: 'dot' | 'ring' | 'line' | 'dash' | 'tri' | 'faint' }[] }) {
  return (
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
      {items.map((it) => (
        <span key={it.label} className="flex items-center gap-1.5">
          <svg width="18" height="10" aria-hidden>
            {it.shape === 'line' && <line x1="0" y1="5" x2="18" y2="5" stroke={it.color} strokeWidth="2.5" />}
            {it.shape === 'dash' && <line x1="0" y1="5" x2="18" y2="5" stroke={it.color} strokeWidth="2" strokeDasharray="4 3" />}
            {it.shape === 'ring' && <circle cx="9" cy="5" r="4" fill="none" stroke={it.color} strokeWidth="2" />}
            {it.shape === 'tri' && <path d="M9 0 L14 9 L4 9 Z" fill={it.color} />}
            {it.shape === 'faint' && <circle cx="9" cy="5" r="4" fill={it.color} opacity="0.3" />}
            {(!it.shape || it.shape === 'dot') && <circle cx="9" cy="5" r="4" fill={it.color} />}
          </svg>
          {it.label}
        </span>
      ))}
    </div>
  );
}

const dot = (color: string, opts: { hollow?: boolean; opacity?: number; r?: number } = {}) =>
  function Dot(p: any) {
    if (p.cx == null || p.cy == null) return <g />;
    const sid = p.payload?.sid;
    return (
      <circle
        cx={p.cx}
        cy={p.cy}
        r={opts.r ?? 5}
        fill={opts.hollow ? '#0b1120' : color}
        stroke={color}
        strokeWidth={opts.hollow ? 2 : 1}
        opacity={opts.opacity ?? 1}
        onClick={sid ? () => nav('/session/' + sid) : undefined}
        style={sid ? { cursor: 'pointer' } : undefined}
      />
    );
  };

const tri = (color: string) =>
  function Tri(p: any) {
    if (p.cx == null || p.cy == null) return <g />;
    const sid = p.payload?.sid;
    return (
      <path
        d={`M${p.cx} ${p.cy - 7} L${p.cx + 6} ${p.cy + 4} L${p.cx - 6} ${p.cy + 4} Z`}
        fill={color}
        onClick={sid ? () => nav('/session/' + sid) : undefined}
      />
    );
  };

const noDot = () => <g />;

/** 測定値（mg/L）の縦軸：0.05 / 0.1 / 0.2 刻みのきりのいい目盛り */
function mgTicks(maxV: number): { domain: [number, number]; ticks: number[] } {
  const step = maxV <= 0.2 ? 0.05 : maxV <= 0.6 ? 0.1 : 0.2;
  const top = Math.max(step, Math.ceil((maxV + 1e-9) / step) * step);
  const ticks: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);
  return { domain: [0, top], ticks };
}

/** グラフ1：消化曲線（全部重ね） */
export function CurvesChart({
  stats,
  basis,
  showLegalLine,
  upperLimit,
  height = 280,
}: {
  stats: SessionStat[];
  basis: 'start' | 'end';
  showLegalLine: boolean;
  upperLimit: number;
  height?: number;
}) {
  const series = stats
    .filter((s) => s.session.endAt !== null && !s.session.excluded && s.measurements.length > 0)
    .map((s) => {
      const origin = basis === 'start' ? s.session.startAt : s.session.endAt!;
      const color = bandColor(s.totalG);
      const pt = (m: SessionStat['measurements'][number]) => ({
        x: hoursBetween(origin, m.measuredAt),
        y: m.valueMgL,
        sid: s.session.id,
      });
      const usable = s.zero.points.filter((p) => p.usable).map((p) => pt(p.m));
      const faint = s.zero.points.filter((p) => !p.usable && p.reason !== 'hi').map((p) => pt(p.m));
      const hi = s.zero.points.filter((p) => p.reason === 'hi').map((p) => ({ ...pt(p.m), y: upperLimit }));
      return { id: s.session.id, color, usable, faint, hi };
    });

  if (series.length === 0) return <Empty text="測定のある飲酒がまだありません" />;
  const all = series.flatMap((s) => [...s.usable, ...s.faint, ...s.hi]);
  const xMin = Math.min(0, ...all.map((p) => p.x));
  const yAx = mgTicks(Math.max(showLegalLine ? 0.15 : 0, ...all.map((p) => p.y)));

  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <ScatterChart margin={{ top: 8, right: 8, bottom: 16, left: -12 }}>
          <CartesianGrid stroke={GRID} />
          <XAxis
            type="number"
            dataKey="x"
            domain={[Math.floor(xMin), 'auto']}
            {...AXIS}
            tickFormatter={(v) => `${v}h`}
            label={{ value: basis === 'start' ? '飲み始めからの時間' : '飲み終わりからの時間', position: 'insideBottom', offset: -8, fill: '#94a3b8', fontSize: 11 }}
          />
          <YAxis type="number" dataKey="y" domain={yAx.domain} ticks={yAx.ticks} {...AXIS} tickFormatter={(v) => v.toFixed(2)} />
          {showLegalLine && (
            <ReferenceLine y={0.15} stroke="#fb7185" strokeDasharray="4 4" strokeOpacity={0.5} label={{ value: '0.15', fill: '#fb7185', fontSize: 10, position: 'right' }} />
          )}
          <ReferenceLine y={0} stroke="#22c55e" strokeWidth={2.5} />
          {series.map((s) => (
            <Scatter key={s.id} data={s.usable} line={{ stroke: s.color, strokeWidth: 1.5 }} shape={dot(s.color)} isAnimationActive={false} />
          ))}
          {series.map((s) => (
            <Scatter key={s.id + 'f'} data={s.faint} shape={dot(s.color, { opacity: 0.3 })} isAnimationActive={false} />
          ))}
          {series.map((s) => (
            <Scatter key={s.id + 'h'} data={s.hi} shape={tri(s.color)} isAnimationActive={false} />
          ))}
        </ScatterChart>
      </ResponsiveContainer>
      <Legend
        items={[
          ...BANDS.map((b) => ({ label: b.label, color: b.color })),
          { label: 'Hi（上限超え）', color: '#94a3b8', shape: 'tri' as const },
          { label: '計算に使わない点', color: '#94a3b8', shape: 'faint' as const },
          { label: '0.00', color: '#22c55e', shape: 'line' as const },
        ]}
      />
      <p className="mt-1 text-xs text-slate-500">縦軸 mg/L。点をタップすると、その飲酒の詳細へ。</p>
    </div>
  );
}

/** グラフ2：飲んだ量とゼロまでの時間 */
export function AmountTimeChart({ stats, rMed, rSlow, height = 280 }: { stats: SessionStat[]; rMed: number | null; rSlow: number; height?: number }) {
  const pts = stats.filter((s) => s.r !== null && s.hoursToZero !== null);
  const solid = pts.filter((s) => !s.zero.estimated).map((s) => ({ x: s.totalG, y: s.hoursToZero!, sid: s.session.id }));
  const hollow = pts.filter((s) => s.zero.estimated).map((s) => ({ x: s.totalG, y: s.hoursToZero!, sid: s.session.id }));
  const gMax = Math.max(60, ...pts.map((p) => p.totalG)) * 1.1;
  const line = (r: number) => [
    { x: 0, y: 0 },
    { x: gMax, y: gMax / r },
  ];
  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <ScatterChart margin={{ top: 8, right: 8, bottom: 16, left: -12 }}>
          <CartesianGrid stroke={GRID} />
          <XAxis
            type="number"
            dataKey="x"
            domain={[0, Math.ceil(gMax / 10) * 10]}
            {...AXIS}
            label={{ value: '合計の純アルコール量 (g)', position: 'insideBottom', offset: -8, fill: '#94a3b8', fontSize: 11 }}
          />
          <YAxis type="number" dataKey="y" domain={[0, 'auto']} {...AXIS} tickFormatter={(v) => `${v}h`} />
          <Scatter data={line(rSlow)} line={{ stroke: '#fbbf24', strokeWidth: 2.5 }} shape={noDot} isAnimationActive={false} />
          {rMed !== null && (
            <Scatter data={line(rMed)} line={{ stroke: '#94a3b8', strokeWidth: 2, strokeDasharray: '5 4' }} shape={noDot} isAnimationActive={false} />
          )}
          <Scatter data={solid} shape={dot('#38bdf8', { r: 6 })} isAnimationActive={false} />
          <Scatter data={hollow} shape={dot('#38bdf8', { r: 6, hollow: true })} isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
      <Legend
        items={[
          { label: '飲酒1回（0.00を確認）', color: '#38bdf8' },
          { label: '推定（ケースB）', color: '#38bdf8', shape: 'ring' },
          { label: `遅い側ペース ${rSlow.toFixed(1)} g/h`, color: '#fbbf24', shape: 'line' },
          ...(rMed !== null ? [{ label: `中央値ペース ${rMed.toFixed(1)} g/h`, color: '#94a3b8', shape: 'dash' as const }] : []),
        ]}
      />
      {pts.length === 0 && <p className="mt-1 text-xs text-slate-500">ペースが出せた飲酒がまだありません。直線は今の予測に使うペースです。</p>}
    </div>
  );
}

/** グラフ3：ペースの推移 */
export function PaceTrendChart({ stats, bodyWeightKg, height = 260 }: { stats: SessionStat[]; bodyWeightKg: number; height?: number }) {
  const pts = stats
    .filter((s) => s.r !== null)
    .sort((a, b) => a.session.startAt.localeCompare(b.session.startAt));
  if (pts.length === 0) return <Empty text="ペースが出せた飲酒がまだありません" />;
  const dots = pts.map((s) => ({ x: ms(s.session.startAt), y: s.r!, sid: s.session.id }));
  const slow = pts.map((s, i) => ({
    x: ms(s.session.startAt),
    y: summarizePace(pts.slice(0, i + 1).map((p) => p.r!), bodyWeightKg).rSlow,
  }));
  const fmt = (v: number) => formatInTimeZone(new Date(v), 'Asia/Tokyo', 'M/d');
  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <ScatterChart margin={{ top: 8, right: 8, bottom: 8, left: -12 }}>
          <CartesianGrid stroke={GRID} />
          <XAxis type="number" dataKey="x" domain={['dataMin', 'dataMax']} {...AXIS} tickFormatter={fmt} />
          <YAxis type="number" dataKey="y" domain={[0, 'auto']} {...AXIS} />
          <Scatter data={slow} line={{ stroke: '#fbbf24', strokeWidth: 2.5 }} lineType="joint" shape={noDot} isAnimationActive={false} />
          <Scatter data={dots} shape={dot('#38bdf8')} isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
      <Legend
        items={[
          { label: '飲酒ごとのペース r (g/h)', color: '#38bdf8' },
          { label: 'その時点の遅い側', color: '#fbbf24', shape: 'line' },
        ]}
      />
    </div>
  );
}

/** 1回分の小さな消化曲線 */
export function MiniCurve({ stat, upperLimit, height = 160 }: { stat: SessionStat; upperLimit: number; height?: number }) {
  const origin = stat.session.startAt;
  const usable = stat.zero.points.filter((p) => p.usable).map((p) => ({ x: hoursBetween(origin, p.m.measuredAt), y: p.m.valueMgL }));
  const faint = stat.zero.points.filter((p) => !p.usable && p.reason !== 'hi').map((p) => ({ x: hoursBetween(origin, p.m.measuredAt), y: p.m.valueMgL }));
  const hi = stat.zero.points.filter((p) => p.reason === 'hi').map((p) => ({ x: hoursBetween(origin, p.m.measuredAt), y: upperLimit }));
  const t0 = stat.zero.t0 ? [{ x: hoursBetween(origin, stat.zero.t0), y: 0 }] : [];
  if (usable.length + faint.length + hi.length === 0) return <Empty text="まだ測定がありません" />;
  const yAx = mgTicks(Math.max(...[...usable, ...faint, ...hi].map((p) => p.y)));
  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <ScatterChart margin={{ top: 8, right: 8, bottom: 4, left: -12 }}>
          <CartesianGrid stroke={GRID} />
          <XAxis type="number" dataKey="x" domain={[0, 'auto']} {...AXIS} tickFormatter={(v) => `${v}h`} />
          <YAxis type="number" dataKey="y" domain={yAx.domain} ticks={yAx.ticks} {...AXIS} tickFormatter={(v) => v.toFixed(2)} />
          <ReferenceLine y={0} stroke="#22c55e" strokeWidth={2} />
          <Scatter data={usable} line={{ stroke: '#fbbf24', strokeWidth: 2 }} shape={dot('#fbbf24')} isAnimationActive={false} />
          <Scatter data={faint} shape={dot('#fbbf24', { opacity: 0.3 })} isAnimationActive={false} />
          <Scatter data={hi} shape={tri('#fb7185')} isAnimationActive={false} />
          <Scatter data={t0} shape={dot('#22c55e', { r: 6, hollow: stat.zero.estimated })} isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
      <p className="text-xs text-slate-500">
        横軸：飲み始め {fmtTime(origin)} からの時間 ／ 緑の点：ゼロ到達{stat.zero.estimated ? '（推定）' : ''}
      </p>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-slate-700 text-sm text-slate-500">{text}</div>;
}
