/** Sends each log line directly to C++ via IPlugSendMsg → written to Desktop/HeadbangVRM_debug.log */

const kMsgTagDebugLog = 3;  // EMsgTagsToPlugin::kMsgTagDebugLog

export let LOG_ENABLED = false;

let startMs = performance.now();

function ts(): string {
  const elapsed = ((performance.now() - startMs) / 1000).toFixed(3);
  return `[${elapsed.padStart(8)}s]`;
}

function sendLine(line: string): void {
  try {
    // btoa requires Latin1; encode UTF-8 first
    const encoded = btoa(unescape(encodeURIComponent(line)));
    (window as any).IPlugSendMsg({ msg: 'SAMFUI', msgTag: kMsgTagDebugLog, ctrlTag: -1, data: encoded });
  } catch (_) { /* outside plugin — ignore */ }
}

export function logEvent(category: string, msg: string, data?: Record<string, unknown>): void {
  if (!LOG_ENABLED) return;
  const dataStr = data ? ' ' + JSON.stringify(data) : '';
  const line = `${ts()} [${category}] ${msg}${dataStr}`;
  sendLine(line);
}

export function resetLogClock(): void {
  if (!LOG_ENABLED) return;
  startMs = performance.now();
  sendLine('=== session start ===');
}

/** No-op: kept for compatibility. Logging is now continuous via C++. */
export function downloadLog(): void {}
