import { useState } from 'react';
import { useData } from '../data';
import { db } from '../db/schema';
import { addDrink, deleteSession, updateSession } from '../db/repo';
import { back, nav } from '../router';
import { BigButton, Card, Field, Header, inputCls, Segmented, SmallButton, Stepper, Toggle } from '../components/ui';
import { MiniCurve } from '../components/Charts';
import { fmtG, pureAlcoholG } from '../logic/alcohol';
import { fmtDateTime, fmtTime, fromInputValue, toInputValue } from '../logic/time';
import { CASE_LABEL, CONDITION_LABEL, MEAL_LABEL } from './common';
import type { Condition, Meal } from '../db/types';

export default function SessionDetail({ id }: { id: string }) {
  const d = useData();
  const st = d.statById.get(id);
  const [editing, setEditing] = useState(false);
  if (!st) {
    return (
      <div>
        <Header title="飲酒の詳細" />
        <Card>見つかりませんでした（削除済み？）</Card>
      </div>
    );
  }
  const s = st.session;
  const checker = d.checkers.find((c) => c.id === s.checkerId);
  const reasonLabel = { hi: 'Hi', mouth: '15分以内', not_waited: '15分空けず' } as const;

  return (
    <div className="space-y-4">
      <Header title={`${fmtDateTime(s.startAt)}〜`} />

      <Card className="space-y-2">
        <Row k="合計" v={`${fmtG(st.totalG)} g`} />
        <Row k="飲み終わり" v={s.endAt ? fmtDateTime(s.endAt) : '飲酒中'} />
        <Row k="食事" v={s.ateMeal ? MEAL_LABEL[s.ateMeal] : '—'} />
        <Row k="睡眠" v={s.sleepHours !== undefined ? `${s.sleepHours} 時間` : '—'} />
        <Row k="体調" v={s.condition ? CONDITION_LABEL[s.condition] : '—'} />
        <Row k="判定" v={CASE_LABEL[st.zero.zeroCase] + (st.zero.gapTooLong ? '・間隔3時間超で計算対象外' : '')} />
        <Row k="ゼロ到達" v={st.zero.t0 ? fmtDateTime(st.zero.t0) + (st.zero.estimated ? '（推定）' : '') : '—'} />
        <Row k="分解ペース" v={st.r !== null ? `${st.r.toFixed(1)} g/時` : '—'} />
        <Row k="下がり方（参考）" v={st.zero.slopeMgLPerH !== null ? `${st.zero.slopeMgLPerH.toFixed(3)} mg/L/時` : '—'} />
        <Row k="チェッカー" v={checker?.name || '—'} />
        {s.note && <Row k="メモ" v={s.note} />}
        {s.excluded && <div className="rounded-lg bg-slate-700 px-2 py-1 text-sm">分析から除外中</div>}
      </Card>

      <Card>
        <MiniCurve stat={st} upperLimit={checker?.upperLimitMgL ?? 0.5} />
      </Card>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">測定</h2>
          <SmallButton tone="sky" onClick={() => nav('/measure?sid=' + s.id)}>＋ 測定を追加</SmallButton>
        </div>
        {st.zero.points.length === 0 && <p className="text-sm text-slate-500">まだ測定がありません</p>}
        {st.zero.points.map((p) => (
          <div key={p.m.id} className="flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2">
            <span className="num w-28 text-sm text-slate-400">{fmtDateTime(p.m.measuredAt)}</span>
            <span className={`num flex-1 text-lg font-bold ${p.usable ? '' : 'text-slate-500'}`}>
              {p.m.overRange ? 'Hi' : p.m.valueMgL.toFixed(2)}
              {p.reason && <span className="ml-2 text-xs font-normal">（{reasonLabel[p.reason]}・計算に使わない）</span>}
            </span>
            <SmallButton onClick={() => confirm('この測定を削除しますか？') && db.measurements.delete(p.m.id)} aria-label="測定を削除">🗑</SmallButton>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <h2 className="font-bold">お酒</h2>
        {st.drinks
          .slice()
          .sort((a, b) => a.addedAt.localeCompare(b.addedAt))
          .map((x) => (
            <div key={x.id} className="flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2">
              <span className="num w-12 text-sm text-slate-400">{fmtTime(x.addedAt)}</span>
              <span className="flex-1 text-sm">{x.name} ×{x.count}</span>
              <span className="num text-sm text-slate-400">{fmtG(x.pureAlcoholG)}g</span>
              <SmallButton onClick={() => db.drinks.delete(x.id)} aria-label="お酒を削除">🗑</SmallButton>
            </div>
          ))}
        <AddDrinkForm sessionId={s.id} defaultAt={s.endAt ?? s.startAt} />
      </section>

      {editing ? (
        <EditForm id={id} onDone={() => setEditing(false)} />
      ) : (
        <SmallButton className="w-full min-h-12" onClick={() => setEditing(true)}>✏️ 時刻・条件を編集</SmallButton>
      )}

      <Toggle
        checked={s.excluded}
        onChange={(v) => updateSession(s.id, { excluded: v })}
        label="分析から外す（測り間違いなど）"
      />

      <BigButton
        tone="rose"
        className="min-h-12 text-base"
        onClick={async () => {
          if (!confirm('この飲酒と、その測定・お酒をすべて削除しますか？')) return;
          await deleteSession(s.id);
          back();
        }}
      >
        この飲酒を削除
      </BigButton>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-slate-400">{k}</span>
      <span className="text-right">{v}</span>
    </div>
  );
}

function AddDrinkForm({ sessionId, defaultAt }: { sessionId: string; defaultAt: string }) {
  const { presets } = useData();
  const [open, setOpen] = useState(false);
  const [presetId, setPresetId] = useState(presets[0]?.id ?? '');
  const [count, setCount] = useState(1);
  const [at, setAt] = useState(toInputValue(defaultAt));
  if (!open) return <SmallButton className="w-full" onClick={() => setOpen(true)}>＋ お酒を追加</SmallButton>;
  const p = presets.find((x) => x.id === presetId);
  return (
    <Card className="space-y-3">
      <select className={inputCls} value={presetId} onChange={(e) => setPresetId(e.target.value)}>
        {presets.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      <Stepper value={count} onChange={setCount} step={0.5} min={0.5} max={20} />
      <input type="datetime-local" className={inputCls} value={at} onChange={(e) => setAt(e.target.value)} />
      {p && <div className="text-sm text-slate-400">{fmtG(pureAlcoholG(p.volumeMl, p.abvPercent, count))} g</div>}
      <div className="grid grid-cols-2 gap-2">
        <SmallButton onClick={() => setOpen(false)}>やめる</SmallButton>
        <SmallButton
          tone="amber"
          disabled={!p}
          onClick={async () => {
            await addDrink(sessionId, { name: p!.name, volumeMl: p!.volumeMl, abvPercent: p!.abvPercent, count }, fromInputValue(at));
            setOpen(false);
          }}
        >
          追加
        </SmallButton>
      </div>
    </Card>
  );
}

function EditForm({ id, onDone }: { id: string; onDone: () => void }) {
  const d = useData();
  const s = d.statById.get(id)!.session;
  const [start, setStart] = useState(toInputValue(s.startAt));
  const [end, setEnd] = useState(s.endAt ? toInputValue(s.endAt) : '');
  const [meal, setMeal] = useState<Meal | undefined>(s.ateMeal ?? undefined);
  const [sleep, setSleep] = useState<number | undefined>(s.sleepHours);
  const [condition, setCondition] = useState<Condition | undefined>(s.condition);
  const [note, setNote] = useState(s.note ?? '');
  const [checkerId, setCheckerId] = useState(s.checkerId);
  const startIso = fromInputValue(start);
  const endIso = end ? fromInputValue(end) : null;
  const invalid = endIso !== null && endIso < startIso;
  return (
    <Card className="space-y-3">
      <Field label="飲み始め"><input type="datetime-local" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
      <Field label="飲み終わり"><input type="datetime-local" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
      {invalid && <div className="text-sm text-rose-400">飲み終わりが飲み始めより前です</div>}
      <Field label="食事">
        <Segmented<Meal> options={[{ value: 'none', label: 'なし' }, { value: 'light', label: '軽め' }, { value: 'full', label: 'しっかり' }]} value={meal} onChange={setMeal} />
      </Field>
      <Field label="睡眠時間">
        {sleep === undefined ? (
          <SmallButton className="w-full" onClick={() => setSleep(6.5)}>入力する</SmallButton>
        ) : (
          <div className="flex gap-2">
            <div className="flex-1"><Stepper value={sleep} onChange={setSleep} step={0.5} min={0} max={16} unit="時間" /></div>
            <SmallButton onClick={() => setSleep(undefined)}>消す</SmallButton>
          </div>
        )}
      </Field>
      <Field label="体調">
        <Segmented<Condition> allowNone options={[{ value: 'good', label: '良い' }, { value: 'normal', label: '普通' }, { value: 'tired', label: '疲れ気味' }]} value={condition} onChange={setCondition} />
      </Field>
      <Field label="チェッカー">
        <select className={inputCls} value={checkerId} onChange={(e) => setCheckerId(e.target.value)}>
          {d.checkers.map((c) => <option key={c.id} value={c.id}>{c.name || '（名前なし）'}</option>)}
        </select>
      </Field>
      <Field label="メモ"><textarea className={inputCls + ' min-h-20 py-2'} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <SmallButton onClick={onDone}>やめる</SmallButton>
        <SmallButton
          tone="amber"
          disabled={invalid}
          onClick={async () => {
            await updateSession(id, {
              startAt: startIso,
              endAt: endIso,
              ateMeal: meal ?? null,
              sleepHours: sleep,
              condition,
              note: note.trim() || undefined,
              checkerId,
            });
            onDone();
          }}
        >
          保存
        </SmallButton>
      </div>
    </Card>
  );
}
