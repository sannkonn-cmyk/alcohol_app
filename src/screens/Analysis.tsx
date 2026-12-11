import { useState } from 'react';
import { useData } from '../data';
import { Card, Header, Segmented } from '../components/ui';
import { PaceBadge } from '../components/PaceBadge';
import { AmountTimeChart, CurvesChart, PaceTrendChart } from '../components/Charts';
import { conditionTable, paceRecords } from '../logic/analyze';
import { detectDrift } from '../logic/pace';

export default function Analysis() {
  const d = useData();
  const [tab, setTab] = useState<'1' | '2' | '3'>('2');
  const [basis, setBasis] = useState<'start' | 'end'>('start');
  const { pace, settings } = d;
  const recs = paceRecords(d.stats).filter((r) => r.checkerId === settings.defaultCheckerId);
  const drift = detectDrift(recs.map((r) => r.r));
  const usableCount = d.stats.filter((s) => s.r !== null).length;
  const conds = conditionTable(d.stats);

  return (
    <div className="space-y-4">
      <Header title="分析" showBack={false} />

      <Card className="space-y-2">
        <div className="text-sm text-slate-400">自分の分解ペース</div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label="中央値" value={pace.rMed !== null ? pace.rMed.toFixed(1) : '—'} unit="g/時" />
          <Stat label="遅い側（予測用）" value={pace.rSlow.toFixed(1)} unit="g/時" accent />
          <Stat label="使える記録" value={String(usableCount)} unit="件" />
        </div>
        <PaceBadge pace={pace} />
      </Card>

      {drift.drift && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
          🔧 チェッカーの値がずれているかも：直近5件の中央値 {drift.recent!.toFixed(1)} g/時、それ以前 {drift.before!.toFixed(1)} g/時（30%以上の差）
        </div>
      )}

      <Segmented
        options={[
          { value: '1', label: '消化曲線' },
          { value: '2', label: '量×時間' },
          { value: '3', label: '推移' },
        ]}
        value={tab}
        onChange={(v) => v && setTab(v)}
      />

      <Card>
        {tab === '1' && (
          <>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-bold">消化曲線（全部重ね）</h2>
              <div className="w-40">
                <Segmented
                  options={[{ value: 'start', label: '飲み始め' }, { value: 'end', label: '飲み終わり' }]}
                  value={basis}
                  onChange={(v) => v && setBasis(v)}
                />
              </div>
            </div>
            <CurvesChart stats={d.stats} basis={basis} showLegalLine={settings.showLegalLine} upperLimit={d.currentChecker?.upperLimitMgL ?? 0.5} />
          </>
        )}
        {tab === '2' && (
          <>
            <h2 className="mb-2 font-bold">飲んだ量とゼロまでの時間</h2>
            <AmountTimeChart stats={d.stats} rMed={pace.rMed} rSlow={pace.rSlow} />
          </>
        )}
        {tab === '3' && (
          <>
            <h2 className="mb-2 font-bold">ペースの推移</h2>
            <PaceTrendChart stats={d.stats} bodyWeightKg={settings.bodyWeightKg} />
          </>
        )}
      </Card>

      <Card className="space-y-3">
        <div>
          <h2 className="font-bold">条件別のペース（中央値）</h2>
          <p className="text-xs text-slate-500">見るだけの参考表示です。予測の計算には入れません。</p>
        </div>
        {conds.map((g) => (
          <div key={g.group}>
            <div className="mb-1 text-sm text-slate-400">{g.group}</div>
            <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${g.rows.length}, minmax(0,1fr))` }}>
              {g.rows.map((r) => (
                <div key={r.label} className="rounded-xl bg-slate-950/60 p-2 text-center">
                  <div className="text-xs text-slate-400">{r.label}</div>
                  <div className="num text-lg font-bold">{r.rMed !== null ? r.rMed.toFixed(1) : <span className="text-sm font-normal text-slate-500">件数不足</span>}</div>
                  <div className="text-xs text-slate-500">{r.n}件</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}

function Stat({ label, value, unit, accent }: { label: string; value: string; unit: string; accent?: boolean }) {
  return (
    <div className="rounded-xl bg-slate-950/60 p-2">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className={`num text-2xl font-black ${accent ? 'text-amber-300' : ''}`}>{value}</div>
      <div className="text-[11px] text-slate-500">{unit}</div>
    </div>
  );
}
