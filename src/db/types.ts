export type ISODateTime = string; // ISO 8601（+09:00付き）

export type Meal = 'none' | 'light' | 'full';
export type Condition = 'good' | 'normal' | 'tired';

export interface Session {
  id: string;
  startAt: ISODateTime;
  endAt: ISODateTime | null; // 飲酒中は null
  ateMeal: Meal | null; // 飲み終わり時に入力（それまでは null）
  sleepHours?: number;
  condition?: Condition;
  checkerId: string;
  excluded: boolean;
  note?: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface DrinkItem {
  id: string;
  sessionId: string;
  name: string;
  volumeMl: number;
  abvPercent: number;
  count: number; // 0.5刻み可（プリセットのタップは1件=1杯）
  pureAlcoholG: number;
  addedAt: ISODateTime;
}

export interface Measurement {
  id: string;
  sessionId: string;
  measuredAt: ISODateTime;
  valueMgL: number;
  waitedOk: boolean;
  overRange: boolean; // 「Hi」表示。true のとき valueMgL は機種の上限値
  checkerId: string;
  note?: string;
}

export interface DrinkPreset {
  id: string;
  category: string;
  name: string;
  volumeMl: number;
  abvPercent: number;
  order: number;
}

export type SensorType = 'semiconductor' | 'fuel_cell' | 'unknown';

export interface Checker {
  id: string;
  name: string;
  sensorType: SensorType;
  upperLimitMgL: number;
  active: boolean;
  startedUsingAt?: string; // 使い始めた日（YYYY-MM-DD）
  replaceAfterMonths?: number; // 取説の交換時期（月）
}

export interface Settings {
  id: 'main';
  bodyWeightKg: number;
  defaultCheckerId: string;
  safetyMarginH: number;
  showLegalLine: boolean;
  lastBackupAt?: ISODateTime;
  installedAt: ISODateTime;
  setupDone: boolean;
}
