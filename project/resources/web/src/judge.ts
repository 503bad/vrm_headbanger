import { kickRate } from './kickCounter';
import { getState, setState } from './stateMachine';
import { logEvent } from './logger';

let sensitivity = 1.5;
const GAP_RATIO  = 0.6;

export function setSensitivity(s: number): void {
  logEvent('SENS', `sensitivity set`, { value: s });
  sensitivity = s;
}

export function getSensitivity(): number {
  return sensitivity;
}

/** State transition check (call every frame) */
export function judge(nowMs: number): void {
  const state = getState();
  if (state === 'stopped') return;

  const rate  = kickRate(nowMs);
  const upper = sensitivity;
  const lower = sensitivity * GAP_RATIO;

  if (state === 'foot'     && rate >= upper) {
    logEvent('JUDGE', 'foot->headbang trigger', { rate: rate.toFixed(3), upper });
    setState('headbang');
  } else if (state === 'headbang' && rate < lower) {
    logEvent('JUDGE', 'headbang->foot trigger', { rate: rate.toFixed(3), lower });
    setState('foot');
  }
}
