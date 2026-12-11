import { useState } from 'react';
import { useData, useNow } from '../data';
import { addDrink, addPresetDrink, removeLastDrink, startSession } from '../db/repo';
import { nav } from '../router';
import { BigButton, Card, Field, Header, inputCls, SmallButton, Stepper } from '../components/ui';
import { PaceBadge } from '../components/PaceBadge';
import { fmtG, pureAlcoholG } from '../logic/alcohol';
import { fmtRelative } from '../logic/time';
import { etaFor } from './common';
import type { DrinkItem, DrinkPreset } from '../db/types';

export default function DrinkInput() {
  const { active, presets, pace, settings } = useData();
  const now = useNow();
  if (!active) {
    return (
      <div>
        <Header title="1杯追加" />
        <Card className="space-y-3">
          <p>いまは飲酒中ではありません。</p>
          <BigButton onClick={async () => { await startSession(); }}>🍺 飲み始める</BigButton>
        </Card>
      </div>
    );
  }
  const st = active;
  const eta = etaFor(st, pace, settings.safetyMarginH);
  const key = (x: { name: string; volumeMl: number; abvPercent: number }) => `${x.name}|${x.volumeMl}|${x.abvPercent}`;
  const counts = new Map<string, number>();
  for (const d of st.drinks) counts.set(key(d), (counts.get(key(d)) ?? 0) + d.count);
  const presetKeys = new Set(presets.map(key));
  const others = groupOthers(st.drinks.filter((d) => !presetKeys.has(key(d))));
  const categories = [...new Set(presets.map((p) => p.category))];

  return (
    <div className="space-y-4">
      <Header title="1杯追加" />
      <Card className="sticky top-16 z-10 border-amber-500/40">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-xs text-slate-400">合計 純アルコール</div>
            <div className="num text-3xl font-black">{fmtG(st.totalG)}<span className="ml-1 text-base font-normal text-slate-400">g</span></div>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-400">今やめたらゼロ見込み</div>
            <div className="num text-xl font-black text-amber-300">{eta ? fmtRelative(eta.slow, now) : '—'}</div>
          </div>
        </div>
        <div className="mt-2"><PaceBadge pace={pace} /></div>
      </Card>

      {categories.map((cat) => (
        <section key={cat}>
          <h2 className="mb-2 text-sm font-semibold text-slate-400">{cat}</h2>
          <div className="space-y-2">
            {presets.filter((p) => p.category === cat).map((p) => (
              <PresetRow key={p.id} p={p} count={counts.get(key(p)) ?? 0} sessionId={st.session.id} />
            ))}
          </div>
        </section>
      ))}

      {others.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-slate-400">その他</h2>
          <div className="space-y-2">
            {others.map((o) => (
              <div key={key(o)} className="flex gap-2">
                <div className="flex min-h-16 flex-1 items-center justify-between rounded-2xl border border-slate-700 bg-slate-800 px-4">
                  <span>{o.name}<span className="ml-2 text-xs text-slate-400">{o.volumeMl}ml・{o.abvPercent}%</span></span>
                  <span className="num text-2xl font-black">×{o.count}</span>
                </div>
                <SmallButton className="min-h-16 min-w-14 text-2xl" onClick={() => removeLastDrink(st.session.id, o)} aria-label={`${o.name}を1つ減らす`}>−</SmallButton>
              </div>
            ))}
          </div>
        </section>
      )}

      <ManualAdd sessionId={st.session.id} />

      <BigButton tone="slate" onClick={() => nav('/end')}>飲み終わり</BigButton>
    </div>
  );
}

function PresetRow({ p, count, sessionId }: { p: DrinkPreset; count: number; sessionId: string }) {
  return (
    <div className="flex gap-2">
      <button
        onClick={() => addPresetDrink(sessionId, p)}
        className="flex min-h-16 flex-1 items-center justify-between rounded-2xl bg-amber-500 px-4 text-left text-slate-950 active:bg-amber-400"
      >
        <span>
          <span className="block font-bold">{p.name}</span>
          <span className="text-xs opacity-70">{p.volumeMl}ml・{p.abvPercent}%・{fmtG(pureAlcoholG(p.volumeMl, p.abvPercent))}g</span>
        </span>
        <span className="num text-2xl font-black">×{count}</span>
      </button>
      <SmallButton className="min-h-16 min-w-14 text-2xl" disabled={count === 0} onClick={() => removeLastDrink(sessionId, p)} aria-label={`${p.name}を1つ減らす`}>
        −
      </SmallButton>
    </div>
  );
}

function ManualAdd({ sessionId }: { sessionId: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [ml, setMl] = useState('');
  const [abv, setAbv] = useState('');
  const [count, setCount] = useState(1);
  const volume = Number(ml);
  const pct = Number(abv);
  const ok = volume > 0 && pct > 0 && pct <= 100;
  if (!open) {
    return (
      <SmallButton className="w-full min-h-14" onClick={() => setOpen(true)}>
        ＋ プリセットにないお酒（量と度数を入力）
      </SmallButton>
    );
  }
  return (
    <Card className="space-y-3">
      <Field label="名前（任意）">
        <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="例：レモンサワー 500ml" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="量 (ml)">
          <input className={inputCls} inputMode="decimal" value={ml} onChange={(e) => setMl(e.target.value)} />
        </Field>
        <Field label="度数 (%)">
          <input className={inputCls} inputMode="decimal" value={abv} onChange={(e) => setAbv(e.target.value)} />
        </Field>
      </div>
      <Field label="杯数">
        <Stepper value={count} onChange={setCount} step={0.5} min={0.5} max={20} />
      </Field>
      {ok && <div className="text-sm text-slate-400">純アルコール {fmtG(pureAlcoholG(volume, pct, count))} g</div>}
      <div className="grid grid-cols-2 gap-2">
        <SmallButton onClick={() => setOpen(false)}>やめる</SmallButton>
        <SmallButton
          tone="amber"
          disabled={!ok}
          onClick={async () => {
            await addDrink(sessionId, { name: name.trim() || `${volume}ml ${pct}%`, volumeMl: volume, abvPercent: pct, count });
            setOpen(false);
            setName(''); setMl(''); setAbv(''); setCount(1);
          }}
        >
          追加
        </SmallButton>
      </div>
    </Card>
  );
}

function groupOthers(ds: DrinkItem[]) {
  const m = new Map<string, { name: string; volumeMl: number; abvPercent: number; count: number }>();
  for (const d of ds) {
    const k = `${d.name}|${d.volumeMl}|${d.abvPercent}`;
    const cur = m.get(k);
    if (cur) cur.count += d.count;
    else m.set(k, { name: d.name, volumeMl: d.volumeMl, abvPercent: d.abvPercent, count: d.count });
  }
  return [...m.values()];
}
