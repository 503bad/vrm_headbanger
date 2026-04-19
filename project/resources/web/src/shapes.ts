/**
 * 位相形状関数群
 * 引数 p ∈ [0,1) を入力し、0〜1 の強度を返す。
 * p=0 が拍頭（最下点）。
 */

function easeInCubic(k: number): number  { return k * k * k; }
function easeOutCubic(k: number): number { return 1 - Math.pow(1 - k, 3); }

/**
 * ヘドバン用:
 *   p=0   → 1.0（最下点）
 *   p=0.7 → 0.0（上限）
 *   p=1.0 → 1.0（次の最下点に向けて加速中）
 */
export function headbangShape(p: number): number {
  if (p < 0.7) {
    return 1 - easeOutCubic(p / 0.7);
  } else {
    return easeInCubic((p - 0.7) / 0.3);
  }
}

/**
 * 足リズム用:
 *   p=0   → 1.0（拍頭で沈み込み）
 *   p=0.5 → 0.0（中立）
 *   p=1.0 → 1.0（次の拍頭へ）
 */
export function footShape(p: number): number {
  return (Math.cos(p * 2 * Math.PI) + 1) / 2;
}
