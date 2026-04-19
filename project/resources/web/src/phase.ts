interface TransportState {
  bpm: number;
  ppq: number;
  playing: boolean;
  receivedAtMs: number;
}

let transport: TransportState = {
  bpm: 120, ppq: 0, playing: false, receivedAtMs: 0,
};

export function updateTransport(bpm: number, ppq: number, playing: boolean): void {
  transport = { bpm, ppq, playing, receivedAtMs: performance.now() };
}

export function isPlaying(): boolean {
  return transport.playing;
}

/** 現在の拍位置（ppq）を線形外挿で取得 */
export function currentPpq(): number {
  if (!transport.playing) return transport.ppq;
  const elapsedSec = (performance.now() - transport.receivedAtMs) / 1000;
  return transport.ppq + elapsedSec * transport.bpm / 60;
}

/**
 * division に基づく周期での位相 [0, 1)
 * division: 1/1=1.0, 1/2=0.5, 1/4=0.25
 * 周期 = 4 * division 拍（1/2 → 2拍、1/4 → 1拍）
 */
export function getPhase(division: number): number {
  const beatsPerCycle = 4 * division;
  const ppq = currentPpq();
  const raw = (ppq / beatsPerCycle) % 1;
  return raw < 0 ? raw + 1 : raw;
}
