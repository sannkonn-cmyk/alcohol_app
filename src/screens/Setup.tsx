import { useState } from 'react';
import { useData } from '../data';
import { db } from '../db/schema';
import { updateSettings } from '../db/repo';
import { BigButton, Card, Field, inputCls, SafetyNote, Stepper } from '../components/ui';

export default function Setup() {
  const { settings, currentChecker } = useData();
  const [name, setName] = useState(currentChecker?.name ?? '');
  const [limit, setLimit] = useState(currentChecker?.upperLimitMgL ?? 0.5);
  const [weight, setWeight] = useState(settings.bodyWeightKg);

  const save = async () => {
    if (currentChecker) {
      await db.checkers.update(currentChecker.id, { name: name.trim() || 'アルコールチェッカー', upperLimitMgL: limit });
    }
    await updateSettings({ bodyWeightKg: weight, setupDone: true });
  };

  return (
    <div className="space-y-4 pt-6">
      <h1 className="text-2xl font-black">はじめに 🍺📈</h1>
      <p className="text-sm text-slate-400">
        飲んだ量と、翌朝のアルコールチェッカーの測定値を記録して、自分の分解ペースを推定するアプリです。データはこの端末の中だけに保存されます。
      </p>
      <SafetyNote />
      <Card className="space-y-4">
        <Field label="アルコールチェッカーの機種名">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="例：〇〇 アルコールチェッカー" />
        </Field>
        <Field label="数値で表示できる上限（mg/L）" hint="これを超えると「Hi」と表示される値。取説で確認してください。">
          <Stepper value={limit} onChange={setLimit} step={0.05} min={0.1} max={3} digits={2} unit="mg/L" />
        </Field>
        <Field label="体重" hint="記録が少ないうちの一般目安（体重×0.1 g/時）に使います。">
          <Stepper value={weight} onChange={setWeight} step={1} min={30} max={200} digits={0} unit="kg" />
        </Field>
      </Card>
      <BigButton onClick={save}>はじめる</BigButton>
      <p className="text-xs text-slate-500">医療機器ではなく、個人の記録用ツールです。</p>
    </div>
  );
}
