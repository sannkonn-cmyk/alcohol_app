import { useState } from 'react';
import { useData } from '../data';
import { Card, Field, Header, inputCls, SafetyNote, Segmented, SmallButton } from '../components/ui';
import { PaceBadge } from '../components/PaceBadge';
import { fmtG, pureAlcoholG } from '../logic/alcohol';
import { countOf, maxGrams, zeroEta } from '../logic/predict';
import { atJst, fmtRelative, fromInputValue, nowIso, toInputValue } from '../logic/time';

export default function Predict() {
  const d = useData();
  const { pace, settings, presets, active } = d;
  const margin = settings.safetyMarginH;
  const [mode, setMode] = useState<'a' | 'b'>('a');
  const [now] = useState(nowIso);
  const defaultStart = active ? active.session.startAt : now;
  const [start, setStart] = useState(toInputValue(defaultStart));
  const [drive, setDrive] = useState(toInputValue(atJst('07:00', 1, now)));
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [extraG, setExtraG] = useState('');

  const startIso = fromInputValue(start);
  const G = presets.reduce((s, p) => s + (counts[p.id] ?? 0) * pureAlcoholG(p.volumeMl, p.abvPercent), 0) + (Number(extraG) || 0);
  const beer = presets.find((p) => p.category === 'ビール') ?? { name: 'ビール 350ml缶', volumeMl: 350, abvPercent: 5 };
  const beerG = pureAlcoholG(beer.volumeMl, beer.abvPercent);

  return (
    <div className="space-y-4">
      <Header title="予測" showBack={false} />
      <SafetyNote />
      <Segmented
        options={[{ value: 'a', label: 'いつゼロ？' }, { value: 'b', label: '何gまで飲める？' }]}
        value={mode}
        onChange={(v) => v && setMode(v)}
      />

      {mode === 'a' ? (
        <>
          <Card className="space-y-3">
            <Field label="飲み始め">
              <input type="datetime-local" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <div className="text-sm text-slate-400">飲む量</div>
            <div className="space-y-2">
              {presets.map((p) => (
                <div key={p.id} className="flex items-center gap-2">
                  <span className="flex-1 text-sm">{p.name}</span>
                  <SmallButton className="min-w-11" onClick={() => setCounts({ ...counts, [p.id]: Math.max(0, (counts[p.id] ?? 0) - 1) })}>−</SmallButton>
                  <span className="num w-8 text-center text-lg font-bold">{counts[p.id] ?? 0}</span>
                  <SmallButton tone="amber" className="min-w-11" onClick={() => setCounts({ ...counts, [p.id]: (counts[p.id] ?? 0) + 1 })}>＋</SmallButton>
                </div>
              ))}
            </div>
            <Field label="その他（純アルコール g を直接）">
              <input className={inputCls} inputMode="decimal" value={extraG} onChange={(e) => setExtraG(e.target.value)} placeholder="0" />
            </Field>
          </Card>
          <Card className="space-y-1 text-center">
            <div className="text-sm text-slate-400">合計 {fmtG(G)} g のとき、ゼロ見込み</div>
            {G > 0 ? (
              <>
                <div className="num text-4xl font-black text-amber-300">{fmtRelative(zeroEta(startIso, G, pace.rSlow, margin), now)}</div>
                {pace.rMed !== null && (
                  <div className="text-sm text-slate-500">参考：中央値ペースなら {fmtRelative(zeroEta(startIso, G, pace.rMed, margin), now)}</div>
                )}
              </>
            ) : (
              <div className="text-lg text-slate-500">飲む量を入れてください</div>
            )}
            <div className="pt-2"><PaceBadge pace={pace} /></div>
            <div className="text-xs text-slate-500">ペース {pace.rSlow.toFixed(1)} g/時・安全マージン {margin} 時間を含む</div>
          </Card>
        </>
      ) : (
        <>
          <Card className="space-y-3">
            <Field label="明日乗る時刻">
              <input type="datetime-local" className={inputCls} value={drive} onChange={(e) => setDrive(e.target.value)} />
            </Field>
            <Field label="飲み始め（予定）">
              <input type="datetime-local" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} />
            </Field>
          </Card>
          <LimitCard />
        </>
      )}
    </div>
  );

  function LimitCard() {
    const gMax = maxGrams(startIso, fromInputValue(drive), pace.rSlow, margin);
    const gMed = pace.rMed !== null ? maxGrams(startIso, fromInputValue(drive), pace.rMed, margin) : null;
    return (
      <Card className="space-y-1 text-center">
        <div className="text-sm text-slate-400">今夜飲める上限</div>
        {gMax <= 0 ? (
          <div className="py-2 text-xl font-black text-rose-300">明日のその時刻に乗るなら、今夜は飲まない</div>
        ) : (
          <>
            <div className="num text-5xl font-black text-amber-300">{gMax}<span className="ml-1 text-lg font-normal text-slate-400">g</span></div>
            <div className="text-lg">{beer.name}なら <b className="num text-2xl">{countOf(gMax, beerG)}</b> 本</div>
            {gMed !== null && <div className="text-sm text-slate-500">参考：中央値ペースなら {gMed} g</div>}
          </>
        )}
        <div className="pt-2"><PaceBadge pace={pace} /></div>
        <div className="text-xs text-slate-500">ペース {pace.rSlow.toFixed(1)} g/時・安全マージン {margin} 時間を差し引き済み</div>
      </Card>
    );
  }
}
