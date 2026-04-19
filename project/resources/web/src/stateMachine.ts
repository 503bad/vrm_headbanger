import { logEvent } from './logger';

type State = 'stopped' | 'foot' | 'headbang';

interface SM {
  state: State;
  footWeight: number;
  bangWeight: number;
  targetFoot: number;
  targetBang: number;
}

const sm: SM = {
  state: 'stopped',
  footWeight: 0, bangWeight: 0,
  targetFoot: 0, targetBang: 0,
};

export function setState(next: State): void {
  if (sm.state === next) return;
  logEvent('STATE', `${sm.state} -> ${next}`);
  sm.state    = next;
  sm.targetFoot = (next === 'foot')     ? 1 : 0;
  sm.targetBang = (next === 'headbang') ? 1 : 0;
}

export function getState(): State {
  return sm.state;
}

/** 毎フレーム呼んで weight を目標値へ線形補間（0.8s クロスフェード）*/
export function updateWeights(dt: number): void {
  const fadeRate = 1 / 0.8;
  sm.footWeight += (sm.targetFoot - sm.footWeight) * Math.min(1, dt * fadeRate);
  sm.bangWeight += (sm.targetBang - sm.bangWeight) * Math.min(1, dt * fadeRate);
}

export function getWeights(): { foot: number; bang: number } {
  return { foot: sm.footWeight, bang: sm.bangWeight };
}

export function resetWeights(): void {
  sm.footWeight = 0;
  sm.bangWeight = 0;
  sm.targetFoot = 0;
  sm.targetBang = 0;
}
