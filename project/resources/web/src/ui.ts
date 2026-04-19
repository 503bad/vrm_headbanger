import { setSensitivity } from './judge';

let suppressUIEvent = false;

export type ParamName = 'kickNote' | 'division' | 'sensitivity';

export function initUI(onParamChange: (name: ParamName, value: number) => void): void {
  const kickNote  = document.getElementById('kick-note')       as HTMLInputElement;
  const division  = document.getElementById('division')         as HTMLSelectElement;
  const sensitivity = document.getElementById('sensitivity')    as HTMLInputElement;
  const sensValue = document.getElementById('sensitivity-value') as HTMLSpanElement;

  kickNote.addEventListener('change', () => {
    if (suppressUIEvent) return;
    const v = parseInt(kickNote.value, 10);
    if (!isNaN(v)) onParamChange('kickNote', v);
  });

  division.addEventListener('change', () => {
    if (suppressUIEvent) return;
    const v = parseFloat(division.value);
    if (!isNaN(v)) onParamChange('division', v);
  });

  sensitivity.addEventListener('input', () => {
    if (suppressUIEvent) return;
    const v = parseFloat(sensitivity.value);
    sensValue.textContent = v.toFixed(1);
    setSensitivity(v);
    onParamChange('sensitivity', v);
  });

  document.getElementById('load-vrm')!.addEventListener('click', () => {
    (document.getElementById('vrm-file') as HTMLInputElement).click();
  });
  document.getElementById('load-vrma')!.addEventListener('click', () => {
    (document.getElementById('vrma-file') as HTMLInputElement).click();
  });

  const aboutOverlay = document.getElementById('about-overlay')!;
  document.getElementById('open-about')!.addEventListener('click', () => {
    aboutOverlay.classList.add('open');
  });
  document.getElementById('about-close')!.addEventListener('click', () => {
    aboutOverlay.classList.remove('open');
  });
  aboutOverlay.addEventListener('click', (e) => {
    if (e.target === aboutOverlay) aboutOverlay.classList.remove('open');
  });
}

/** C++からのパラメータ更新をUIに反映（イベント発火なし） */
export function syncUIFromPlugin(name: ParamName, value: number): void {
  suppressUIEvent = true;
  try {
    const kickNoteEl   = document.getElementById('kick-note')        as HTMLInputElement;
    const divisionEl   = document.getElementById('division')          as HTMLSelectElement;
    const sensitivityEl = document.getElementById('sensitivity')      as HTMLInputElement;
    const sensValueEl  = document.getElementById('sensitivity-value') as HTMLSpanElement;

    if (name === 'kickNote') {
      kickNoteEl.value = String(Math.round(value));
    } else if (name === 'division') {
      // C++からは実数値（1.0/0.5/0.25）で来るとは限らないのでindexで判断
      const divVal = value >= 0.99 ? '1' : value >= 0.49 ? '0.5' : '0.25';
      divisionEl.value = divVal;
    } else if (name === 'sensitivity') {
      sensitivityEl.value = String(value);
      sensValueEl.textContent = value.toFixed(1);
      setSensitivity(value);
    }
  } finally {
    suppressUIEvent = false;
  }
}

/** トースト通知 */
export function toast(msg: string, level: 'info' | 'error' = 'info'): void {
  const container = document.getElementById('toast-container')!;
  const el = document.createElement('div');
  el.textContent = msg;
  el.style.cssText = `
    padding: 8px 12px; border-radius: 4px;
    background: ${level === 'error' ? '#a33' : '#333'};
    color: white; font: 12px sans-serif;
    opacity: 1; transition: opacity 0.5s;
  `;
  container.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; }, 2500);
  setTimeout(() => { el.remove(); }, 3000);
}
