import { useState } from 'react';
import { useData } from '../data';
import { addMeasurement, updateSession } from '../db/repo';
import { nav } from '../router';
import { BigButton, Card, Field, Header, inputCls, Segmented, SmallButton, Stepper, Toggle } from '../components/ui';
import { NumPad, digitsToValue } from '../components/NumPad';
import { MiniCurve } from '../components/Charts';
import { fmtDateTime, fmtRelative, fmtTime, fromInputValue, nowIso, toInputValue } from '../logic/time';
import { isMouthAlcoholTime } from '../logic/zeroTime';
import { fmtG } from '../logic/alcohol';
import { CASE_LABEL } from './common';
import type { Condition } from '../db/types';

export default function MeasureInput({ sid }: { sid?: string }) {
  const d = useData();
  const [now] = useState(nowIso);
  const [sessionId, setSessionId] = useState<string | undefined>(sid ?? d.latest?.session.id);
  const [digits, setDigits] = useState('');
  const [hi, setHi] = useState(false);
  const [timeMode, setTimeMode] = useState<'now' | 'custom'>('now');
  const [custom, setCustom] = useState(toInputValue(now));
  const [waitedOk, setWaitedOk] = useState(true);
  const [sleep, setSleep] = useState<number | undefined>();
  const [condition, setCondition] = useState<Condition | undefined>();
  const [savedFor, setSavedFor] = useState<string | null>(null);

  if (savedFor) return <Result sessionId={savedFor} />;

  const st = sessionId ? d.statById.get(sessionId) : undefined;
  if (!st) {
    return (
      <div>
        <Header title="測定する" />
        <Card>先に飲酒を記録してください。</Card>
      </div>
    );
  }
  const checker = d.checkers.find((c) => c.id === st.session.checkerId) ?? d.currentChecker;
  const upper = checker?.upperLimitMgL ?? 0.5;
  const value = hi ? upper : digitsToValue(digits);
  const measuredAt = timeMode === 'now' ? now : fromInputValue(custom);
  const isFirst = st.measurements.length === 0;
  const mouth = isMouthAlcoholTime(measuredAt, st.drinks);
  const options = d.stats.slice(0, 10);

  const save = async () => {
    if (value === null) return;
    await addMeasurement({
      sessionId: st.session.id,
      measuredAt,
      valueMgL: value,
      waitedOk,
      overRange: hi,
      checkerId: st.session.checkerId,
    });
    if (isFirst && (sleep !== undefined || condition)) {
      await updateSession(st.session.id, { sleepHours: sleep, condition });
    }
    setSavedFor(st.session.id);
  };

  return (
    <div className="space-y-3">
      <Header title="測定する" />

      <div className="text-center">
        <div className="text-xs text-slate-400">測定値 (mg/L)</div>
        <div className={`num text-6xl font-black ${hi ? 'text-rose-400' : value === 0 ? 'text-emerald-400' : 'text-slate-50'}`}>
          {hi ? 'Hi' : value === null ? <span className="text-slate-600">0.00</span> : value.toFixed(2)}
        </div>
        {hi && <div className="text-xs text-rose-300">上限（{upper.toFixed(2)}）超え として記録</div>}
      </div>

      <NumPad digits={digits} onDigits={setDigits} hi={hi} onHi={setHi} />

      {mouth && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
          ⚠️ 口の中のアルコールで高く出やすい時間帯です（最後の1杯から15分以内）。この測定は計算に使いません。
        </div>
      )}

      <Card className="space-y-3">
        <Segmented
          options={[
            { value: 'now', label: `今 ${fmtTime(now)}` },
            { value: 'custom', label: '時刻を指定' },
          ]}
          value={timeMode}
          onChange={(v) => v && setTimeMode(v)}
        />
        {timeMode === 'custom' && (
          <input type="datetime-local" className={inputCls} value={custom} onChange={(e) => setCustom(e.target.value)} />
        )}
        <Toggle checked={waitedOk} onChange={setWaitedOk} label="飲食・歯みがきから15分以上空けた" />
        <Field label="どの飲酒の測定？">
          <select className={inputCls} value={st.session.id} onChange={(e) => setSessionId(e.target.value)}>
            {options.map((o) => (
              <option key={o.session.id} value={o.session.id}>
                {fmtDateTime(o.session.startAt)}〜 {fmtG(o.totalG)}g{o.session.endAt ? '' : '（飲酒中）'}
              </option>
            ))}
          </select>
        </Field>
      </Card>

      {isFirst && (
        <Card className="space-y-3">
          <div className="text-sm text-slate-400">この飲酒で最初の測定です（任意）</div>
          <Field label="睡眠時間">
            {sleep === undefined ? (
              <SmallButton className="w-full" onClick={() => setSleep(6.5)}>入力する</SmallButton>
            ) : (
              <Stepper value={sleep} onChange={setSleep} step={0.5} min={0} max={16} unit="時間" />
            )}
          </Field>
          <Field label="体調">
            <Segmented<Condition>
              allowNone
              options={[
                { value: 'good', label: '良い' },
                { value: 'normal', label: '普通' },
                { value: 'tired', label: '疲れ気味' },
              ]}
              value={condition}
              onChange={setCondition}
            />
          </Field>
        </Card>
      )}

      <BigButton tone="sky" disabled={value === null} onClick={save}>
        保存
      </BigButton>
    </div>
  );
}

function Result({ sessionId }: { sessionId: string }) {
  const d = useData();
  const st = d.statById.get(sessionId);
  if (!st) return null;
  const checker = d.checkers.find((c) => c.id === st.session.checkerId);
  const last = [...st.measurements].sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))[0];
  const zero = last && !last.overRange && last.valueMgL === 0;
  return (
    <div className="space-y-4">
      <Header title="保存しました" showBack={false} />
      <Card className="space-y-2 text-center">
        <div className="text-sm text-slate-400">{fmtRelative(last.measuredAt)} の測定</div>
        <div className={`num text-5xl font-black ${zero ? 'text-emerald-400' : 'text-amber-300'}`}>
          {last.overRange ? 'Hi' : last.valueMgL.toFixed(2)}
          <span className="ml-1 text-base font-normal text-slate-400">mg/L</span>
        </div>
        {st.zero.slopeMgLPerH !== null ? (
          <div className="text-lg">
            1時間あたり <b className="num text-sky-300">{st.zero.slopeMgLPerH.toFixed(3)}</b> mg/L
          </div>
        ) : (
          <div className="text-sm text-slate-500">下がり方は、ピーク後の測定が2点以上になると出ます</div>
        )}
        <div className="text-sm text-slate-400">判定：{CASE_LABEL[st.zero.zeroCase]}</div>
        {st.r !== null && <div className="text-sm text-slate-300">この飲酒の分解ペース {st.r.toFixed(1)} g/時</div>}
      </Card>
      <Card>
        <MiniCurve stat={st} upperLimit={checker?.upperLimitMgL ?? 0.5} />
      </Card>
      <div className="grid grid-cols-2 gap-3">
        <BigButton tone="slate" onClick={() => nav('/session/' + sessionId)}>詳細</BigButton>
        <BigButton onClick={() => nav('/')}>ホームへ</BigButton>
      </div>
    </div>
  );
}
