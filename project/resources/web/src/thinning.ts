/**
 * Kick deduplication: ignores rapid duplicate notes within a short window.
 * Uses a fixed minimum gap of 0.15 beats regardless of division.
 */
let lastKickPpq = -Infinity;

export function shouldAcceptKick(ppq: number, _division: number): boolean {
  const minGapBeats = 0.15;
  if (ppq - lastKickPpq < minGapBeats) return false;
  lastKickPpq = ppq;
  return true;
}

export function resetThinning(): void {
  lastKickPpq = -Infinity;
}
