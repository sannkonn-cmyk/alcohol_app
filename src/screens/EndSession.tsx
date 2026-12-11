import { useState } from 'react';
import { useData } from '../data';
import { endSession } from '../db/repo';
import { nav } from '../router';
import { BigButton, Card, Field, Header, inputCls, Segmented } from '../components/ui';
import { fmtTime, fromInputValue, hoursBetween, nowIso, toInputValue } from '../logic/time';
import type { Meal } from '../db/types';

export default function EndSession() {
  const { active } = useData();
  const [now] = useState(nowIso);
  const lastDrink = active?.drinks.map((d) => d.addedAt).sort().at(-1);
  // 12時間以上たっていたら、初期値は最後の1杯の時刻
  const overdue = active ? hoursBetween(active.session.startAt, now) >= 12 : false;
  const [mode, setMode] = useState<'now' | 'last' | 'custom'>(overdue && lastDrink ? 'last' : 'now');
  const [custom, setCustom] = useState(toInputValue(lastDrink ?? now));
  const [meal, setMeal] = useState<Meal | undefined>();

  if (!active) {
    return (
      <div>
        <Header title="飲み終わり" />
        <Card>いまは飲酒中ではありません。</Card>
      </div>
    );
  }
  const endAt = mode === 'now' ? now : mode === 'last' ? lastDrink! : fromInputValue(custom);
  const invalid = endAt < active.session.startAt;

  return (
    <div className="space-y-4">
      <Header title="飲み終わり" />
      <Card className="space-y-3">
        <div className="text-sm text-slate-400">飲み終わりの時刻</div>
        <Segmented
          options={[
            { value: 'now', label: `今 ${fmtTime(now)}` },
            ...(lastDrink ? [{ value: 'last' as const, label: `最後の1杯 ${fmtTime(lastDrink)}` }] : []),
            { value: 'custom', label: '時刻を指定' },
          ]}
          value={mode}
          onChange={(v) => v && setMode(v)}
        />
        {mode === 'custom' && (
          <Field label="時刻">
            <input type="datetime-local" className={inputCls} value={custom} onChange={(e) => setCustom(e.target.value)} />
          </Field>
        )}
        {invalid && <div className="text-sm text-rose-400">飲み始め（{fmtTime(active.session.startAt)}）より前になっています</div>}
      </Card>
      <Card className="space-y-3">
        <div className="text-sm text-slate-400">食事</div>
        <Segmented<Meal>
          options={[
            { value: 'none', label: 'なし' },
            { value: 'light', label: '軽め' },
            { value: 'full', label: 'しっかり' },
          ]}
          value={meal}
          onChange={setMeal}
        />
      </Card>
      <BigButton
        disabled={!meal || invalid}
        onClick={async () => {
          await endSession(active.session.id, endAt, meal!);
          nav('/');
        }}
      >
        保存
      </BigButton>
      {!meal && <p className="text-center text-xs text-slate-500">食事を選ぶと保存できます</p>}
    </div>
  );
}
