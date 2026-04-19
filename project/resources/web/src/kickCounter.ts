const kickTimestamps: number[] = [];
const WINDOW_SEC = 4;
let windowStartMs = 0;

export function recordKick(atMs: number): void {
  kickTimestamps.push(atMs);
  pruneOld(atMs);
}

function pruneOld(nowMs: number): void {
  while (kickTimestamps.length > 0 && nowMs - kickTimestamps[0] > WINDOW_SEC * 1000) {
    kickTimestamps.shift();
  }
}

/** Kick frequency over last 4 seconds (hits/sec).
 *  再生開始から4秒未満の間は実経過時間で割り、過小評価を防ぐ。 */
export function kickRate(nowMs: number): number {
  pruneOld(nowMs);
  const elapsed = windowStartMs > 0
    ? Math.min((nowMs - windowStartMs) / 1000, WINDOW_SEC)
    : WINDOW_SEC;
  return elapsed > 0 ? kickTimestamps.length / elapsed : 0;
}

export function resetHistory(): void {
  kickTimestamps.length = 0;
  windowStartMs = performance.now();
}
