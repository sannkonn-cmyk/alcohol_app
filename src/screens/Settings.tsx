import { useRef, useState } from 'react';
import { useData } from '../data';
import { db, uid } from '../db/schema';
import { updateSettings } from '../db/repo';
import { Card, Field, Header, inputCls, Segmented, SmallButton, Stepper, Toggle } from '../components/ui';
import { exportAll, importAll, parseBackup } from '../backup/json';
import { downloadText, drinksCsv, measurementsCsv, sessionsCsv } from '../backup/csv';
import { dayKey, fmtDateTime, nowIso } from '../logic/time';
import { fmtG, pureAlcoholG } from '../logic/alcohol';
import type { Checker, DrinkPreset, SensorType } from '../db/types';

export default function SettingsScreen() {
  const d = useData();
  const s = d.settings;
  return (
    <div className="space-y-4">
      <Header title="設定" showBack={false} />

      <Card className="space-y-4">
        <Field label="体重" hint="記録が2件以下のときの一般目安（体重 × 0.1 g/時）に使います。">
          <Stepper value={s.bodyWeightKg} onChange={(v) => updateSettings({ bodyWeightKg: v })} step={1} min={30} max={200} digits={0} unit="kg" />
        </Field>
        <Field label="安全マージン" hint="予測のゼロ見込み時刻に足す余裕。">
          <Stepper value={s.safetyMarginH} onChange={(v) => updateSettings({ safetyMarginH: v })} step={0.5} min={0} max={6} unit="時間" />
        </Field>
        <Toggle
          checked={s.showLegalLine}
          onChange={(v) => updateSettings({ showLegalLine: v })}
          label="0.15mg/L の参考線をグラフに表示（目標はあくまで 0.00）"
        />
      </Card>

      <Checkers />
      <Presets />
      <DataSection />

      <Card className="space-y-2 text-sm text-slate-400">
        <p>⚠️ 運転していいかは、乗る前の実測で判断してください。予測は、飲む量と切り上げる時刻を決めるための道具です。</p>
        <p>このアプリは医療機器ではなく、個人の記録用ツールです。</p>
        <p>データはこの端末のブラウザ（IndexedDB）だけに保存されます。Chromeの「サイトデータを削除」をすると記録も消えるので、ときどき書き出してください。</p>
      </Card>
    </div>
  );
}

function Checkers() {
  const d = useData();
  const [editId, setEditId] = useState<string | null>(null);
  const add = async () => {
    const id = uid();
    await db.checkers.add({ id, name: '新しいチェッカー', sensorType: 'semiconductor', upperLimitMgL: 0.5, active: true, startedUsingAt: dayKey(nowIso()) });
    setEditId(id);
  };
  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">アルコールチェッカー</h2>
        <SmallButton onClick={add}>＋ 追加</SmallButton>
      </div>
      <p className="text-xs text-slate-500">分解ペースは機種ごとに集計します。機種を変えたら、新しい機種の記録が3件たまるまでは前の機種と比べて遅い側を使います。</p>
      {d.checkers.map((c) => (
        <div key={c.id} className="rounded-xl bg-slate-950/60 p-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => updateSettings({ defaultCheckerId: c.id })}
              className={`h-6 w-6 shrink-0 rounded-full border-2 ${d.settings.defaultCheckerId === c.id ? 'border-amber-400 bg-amber-500' : 'border-slate-500'}`}
              aria-label="使用中にする"
            />
            <div className="flex-1">
              <div className="font-semibold">{c.name || '（名前なし）'}{!c.active && <span className="ml-2 text-xs text-slate-500">使用終了</span>}</div>
              <div className="text-xs text-slate-400">
                {SENSOR[c.sensorType]}・上限 {c.upperLimitMgL.toFixed(2)} mg/L
                {c.startedUsingAt && `・${c.startedUsingAt}〜`}
                {c.replaceAfterMonths && `・交換目安 ${c.replaceAfterMonths}か月`}
              </div>
            </div>
            <SmallButton onClick={() => setEditId(editId === c.id ? null : c.id)}>編集</SmallButton>
          </div>
          {editId === c.id && <CheckerForm c={c} onDone={() => setEditId(null)} />}
        </div>
      ))}
      <p className="text-xs text-slate-500">● が今使っている機種（新しい飲酒に記録されます）</p>
    </Card>
  );
}

const SENSOR: Record<SensorType, string> = { semiconductor: '半導体式', fuel_cell: '燃料電池式', unknown: '不明' };

function CheckerForm({ c, onDone }: { c: Checker; onDone: () => void }) {
  const [v, setV] = useState(c);
  return (
    <div className="mt-3 space-y-3">
      <Field label="機種名"><input className={inputCls} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
      <Field label="センサー">
        <Segmented<SensorType>
          options={[{ value: 'semiconductor', label: '半導体' }, { value: 'fuel_cell', label: '燃料電池' }, { value: 'unknown', label: '不明' }]}
          value={v.sensorType}
          onChange={(x) => x && setV({ ...v, sensorType: x })}
        />
      </Field>
      <Field label="数値で表示できる上限（これを超えると Hi）">
        <Stepper value={v.upperLimitMgL} onChange={(x) => setV({ ...v, upperLimitMgL: x })} step={0.05} min={0.1} max={3} digits={2} unit="mg/L" />
      </Field>
      <Field label="使い始めた日">
        <input type="date" className={inputCls} value={v.startedUsingAt ?? ''} onChange={(e) => setV({ ...v, startedUsingAt: e.target.value || undefined })} />
      </Field>
      <Field label="取説の交換時期（か月、空欄なら知らせない）">
        <input className={inputCls} inputMode="numeric" value={v.replaceAfterMonths ?? ''} onChange={(e) => setV({ ...v, replaceAfterMonths: Number(e.target.value) || undefined })} />
      </Field>
      <Toggle checked={v.active} onChange={(x) => setV({ ...v, active: x })} label="使用中（交換時期のお知らせ対象）" />
      <div className="grid grid-cols-2 gap-2">
        <SmallButton onClick={onDone}>やめる</SmallButton>
        <SmallButton tone="amber" onClick={async () => { await db.checkers.put(v); onDone(); }}>保存</SmallButton>
      </div>
    </div>
  );
}

function Presets() {
  const { presets } = useData();
  const [editId, setEditId] = useState<string | null>(null);
  const move = async (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= presets.length) return;
    const a = presets[i];
    const b = presets[j];
    await db.transaction('rw', db.presets, async () => {
      await db.presets.update(a.id, { order: b.order });
      await db.presets.update(b.id, { order: a.order });
    });
  };
  const add = async () => {
    const id = uid();
    const order = Math.max(0, ...presets.map((p) => p.order)) + 1;
    await db.presets.add({ id, category: 'その他', name: '新しいお酒', volumeMl: 350, abvPercent: 5, order });
    setEditId(id);
  };
  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">お酒のプリセット</h2>
        <SmallButton onClick={add}>＋ 追加</SmallButton>
      </div>
      <p className="text-xs text-slate-500">入力画面では「種類」ごとにまとめて並びます。</p>
      {presets.map((p, i) => (
        <div key={p.id} className="rounded-xl bg-slate-950/60 p-3">
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <div className="text-xs text-slate-500">{p.category}</div>
              <div className="font-semibold">{p.name}</div>
              <div className="text-xs text-slate-400">{p.volumeMl}ml・{p.abvPercent}%・{fmtG(pureAlcoholG(p.volumeMl, p.abvPercent))}g</div>
            </div>
            <SmallButton onClick={() => move(i, -1)} disabled={i === 0} aria-label="上へ">↑</SmallButton>
            <SmallButton onClick={() => move(i, 1)} disabled={i === presets.length - 1} aria-label="下へ">↓</SmallButton>
            <SmallButton onClick={() => setEditId(editId === p.id ? null : p.id)}>編集</SmallButton>
          </div>
          {editId === p.id && <PresetForm p={p} onDone={() => setEditId(null)} />}
        </div>
      ))}
    </Card>
  );
}

function PresetForm({ p, onDone }: { p: DrinkPreset; onDone: () => void }) {
  const [v, setV] = useState({ ...p, volumeMl: String(p.volumeMl), abvPercent: String(p.abvPercent) });
  const ml = Number(v.volumeMl);
  const pct = Number(v.abvPercent);
  const ok = v.name.trim() && v.category.trim() && ml > 0 && pct > 0 && pct <= 100;
  return (
    <div className="mt-3 space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Field label="種類"><input className={inputCls} value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })} /></Field>
        <Field label="名前"><input className={inputCls} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
        <Field label="量 (ml)"><input className={inputCls} inputMode="decimal" value={v.volumeMl} onChange={(e) => setV({ ...v, volumeMl: e.target.value })} /></Field>
        <Field label="度数 (%)"><input className={inputCls} inputMode="decimal" value={v.abvPercent} onChange={(e) => setV({ ...v, abvPercent: e.target.value })} /></Field>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <SmallButton tone="rose" onClick={async () => { if (confirm('このプリセットを削除しますか？（記録済みのお酒は消えません）')) { await db.presets.delete(p.id); onDone(); } }}>削除</SmallButton>
        <SmallButton onClick={onDone}>やめる</SmallButton>
        <SmallButton
          tone="amber"
          disabled={!ok}
          onClick={async () => {
            await db.presets.put({ id: p.id, order: p.order, category: v.category.trim(), name: v.name.trim(), volumeMl: ml, abvPercent: pct });
            onDone();
          }}
        >
          保存
        </SmallButton>
      </div>
    </div>
  );
}

function DataSection() {
  const d = useData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const stamp = () => dayKey(nowIso()).replace(/-/g, '');

  const exportJson = async () => {
    const file = await exportAll();
    downloadText(`alcohol-app-backup-${stamp()}.json`, JSON.stringify(file, null, 2), 'application/json');
    await updateSettings({ lastBackupAt: nowIso() });
    setMsg('書き出しました');
  };
  const importJson = async (f: File) => {
    try {
      const parsed = parseBackup(await f.text());
      if (!confirm(`今のデータをすべて消して、このファイル（${parsed.data.sessions.length}件の飲酒）で置き換えます。よろしいですか？`)) return;
      await importAll(parsed);
      setMsg('読み込みました');
    } catch (e) {
      setMsg('読み込めませんでした：' + (e as Error).message);
    }
  };

  return (
    <Card className="space-y-3">
      <h2 className="font-bold">データの書き出し・読み込み</h2>
      <div className="text-sm text-slate-400">最後の書き出し：{d.settings.lastBackupAt ? fmtDateTime(d.settings.lastBackupAt) : 'まだ'}</div>
      <div className="grid grid-cols-2 gap-2">
        <SmallButton tone="sky" className="min-h-14" onClick={exportJson}>💾 JSONで書き出し</SmallButton>
        <SmallButton className="min-h-14" onClick={() => fileRef.current?.click()}>📂 JSONを読み込み</SmallButton>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) importJson(f);
          e.target.value = '';
        }}
      />
      <div className="text-sm text-slate-400">CSV（表計算ソフトで見る用）</div>
      <div className="grid grid-cols-3 gap-2">
        <SmallButton onClick={() => downloadText(`sessions-${stamp()}.csv`, sessionsCsv(d.sessions), 'text/csv')}>飲酒</SmallButton>
        <SmallButton onClick={() => downloadText(`drinks-${stamp()}.csv`, drinksCsv(d.drinks), 'text/csv')}>お酒</SmallButton>
        <SmallButton onClick={() => downloadText(`measurements-${stamp()}.csv`, measurementsCsv(d.measurements), 'text/csv')}>測定</SmallButton>
      </div>
      {msg && <div className="text-sm text-emerald-300">{msg}</div>}
    </Card>
  );
}
