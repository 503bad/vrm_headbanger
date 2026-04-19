import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

import { updateTransport, isPlaying, getPhase } from './phase';
import { recordKick, resetHistory, kickRate }    from './kickCounter';
import { shouldAcceptKick, resetThinning }       from './thinning';
import { judge, getSensitivity }                 from './judge';
import { setState, updateWeights, getWeights, resetWeights } from './stateMachine';
import { applyIdle }                             from './idle';
import { addPose }                               from './applyPose';
import { headbangBottom, footRhythmDown }        from './poses';
import { headbangShape, footShape }              from './shapes';
import { loadIdleVrma, updateIdleVrma, hasIdleVrma, clearIdleVrma } from './idleVrma';
import { initUI, syncUIFromPlugin, toast, ParamName } from './ui';
import { logEvent, resetLogClock, downloadLog, LOG_ENABLED } from './logger';

// ---- msgTag 定数（HeadbangVRM.h の enum と一致させる） -------------------
const kMsgTagTransport  = 0;
const kMsgTagKick       = 1;
const kMsgTagInit       = 2;
const kMsgTagParamUpdate = 3;

const kMsgTagParamChange = 0;
const kMsgTagVrmPath     = 1;
const kMsgTagVrmaPath    = 2;

// ---- Three.js セットアップ -----------------------------------------------
const container = document.getElementById('app') as HTMLDivElement;

const scene    = new THREE.Scene();
const camera   = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
camera.position.set(0, 1.4, -2.5);
camera.lookAt(0, 1.3, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setClearColor(0x111111, 1);
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.1;
controls.mouseButtons = { LEFT: null as any, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
controls.target.set(0, 1.3, 0);
controls.update();

const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.position.set(1, 2, 1.5);
scene.add(dirLight);
scene.add(new THREE.AmbientLight(0xffffff, 0.4));

// ---- 状態変数 ------------------------------------------------------------
let currentVrm: VRM | null = null;
let division = 0.5;
let wasPlaying = false;
let currentVrmaUrl: string | null = null;
let currentVrmaObjectUrl: string | null = null;
let lastHeartbeatSec = 0;
let lastKnownPpq = 0;

// ---- VRM ロード ----------------------------------------------------------
async function loadVrm(url: string): Promise<void> {
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));

  const gltf = await loader.loadAsync(url);
  const vrm: VRM = gltf.userData.vrm;

  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.combineSkeletons(gltf.scene);

  if (currentVrm) {
    scene.remove(currentVrm.scene);
    VRMUtils.deepDispose(currentVrm.scene);
    clearIdleVrma();
  }

  scene.add(vrm.scene);
  currentVrm = vrm;
  // setState は same-state で no-op になるため、DAW停止中の差し替えでも確実にリセット
  setState('stopped');
  resetWeights();
  fitCamera(vrm);

  if (currentVrmaUrl) {
    await loadIdleVrma(currentVrmaUrl, vrm);
  }

  toast('VRM loaded');
}

function fitCamera(vrm: VRM): void {
  const head = vrm.humanoid.getNormalizedBoneNode('head');
  if (!head) return;
  const headY = head.getWorldPosition(new THREE.Vector3()).y;
  camera.position.set(0, headY - 0.1, -2.5);
  controls.target.set(0, headY - 0.15, 0);
  controls.update();
}

// ---- リサイズ対応 --------------------------------------------------------
function resize(): void {
  const w = container.clientWidth  || window.innerWidth;
  const h = container.clientHeight || window.innerHeight;
  renderer.setSize(w, h, true);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---- ボーン初期化（quaternion 累積防止） ---------------------------------
function resetBones(vrm: VRM): void {
  const names = [
    'hips','spine','chest','neck','head',
    'leftShoulder','rightShoulder',
    'leftUpperArm','rightUpperArm',
    'leftLowerArm','rightLowerArm',
    'leftHand','rightHand',
    'leftUpperLeg','rightUpperLeg',
    'leftLowerLeg','rightLowerLeg',
    'leftFoot','rightFoot',
    'leftThumbMetacarpal','leftThumbProximal','leftThumbDistal',
    'leftIndexProximal','leftIndexIntermediate','leftIndexDistal',
    'leftMiddleProximal','leftMiddleIntermediate','leftMiddleDistal',
    'leftRingProximal','leftRingIntermediate','leftRingDistal',
    'leftLittleProximal','leftLittleIntermediate','leftLittleDistal',
    'rightThumbMetacarpal','rightThumbProximal','rightThumbDistal',
    'rightIndexProximal','rightIndexIntermediate','rightIndexDistal',
    'rightMiddleProximal','rightMiddleIntermediate','rightMiddleDistal',
    'rightRingProximal','rightRingIntermediate','rightRingDistal',
    'rightLittleProximal','rightLittleIntermediate','rightLittleDistal',
  ] as const;
  for (const name of names) {
    vrm.humanoid.getNormalizedBoneNode(name)?.rotation.set(0, 0, 0);
  }
}

// ---- メインループ --------------------------------------------------------
const clock = new THREE.Clock();

function tick(): void {
  const dt  = clock.getDelta();
  const now = performance.now();
  const tSec = now / 1000;

  controls.update();
  if (isPlaying()) judge(now);
  updateWeights(dt);

  // Heartbeat log: once per second while playing
  if (isPlaying() && Math.floor(tSec) !== lastHeartbeatSec) {
    lastHeartbeatSec = Math.floor(tSec);
    const { foot, bang } = getWeights();
    logEvent('HB', 'heartbeat', {
      foot: foot.toFixed(2),
      bang: bang.toFixed(2),
      kickRate: kickRate(now).toFixed(3),
      div: division,
    });
  }

  if (currentVrm) {
    resetBones(currentVrm);

    if (hasIdleVrma()) {
      updateIdleVrma(dt);
    } else {
      applyIdle(currentVrm, tSec);
    }

    const { foot, bang } = getWeights();
    if (foot > 0.001) addPose(currentVrm, footRhythmDown, footShape(getPhase(division)) * foot);
    if (bang > 0.001) addPose(currentVrm, headbangBottom, headbangShape(getPhase(division)) * bang);

    currentVrm.update(dt);
  }

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

// ---- iPlug2 通信: JS → C++ ----------------------------------------------
// SAMFUI はiPlug2のWebView JSヘルパが定義するグローバル関数
function sendToPlugin(msgTag: number, jsonStr: string): void {
  try {
    const encoded = btoa(jsonStr);
    (window as any).IPlugSendMsg({ msg: 'SAMFUI', msgTag, ctrlTag: -1, data: encoded });
  } catch (_) { /* ignore outside plugin */ }
}

// ---- iPlug2 通信: C++ → JS ----------------------------------------------
// iPlug2 が SAMFD(msgTag, dataSize, base64data) をグローバルに呼ぶ
(window as any).SAMFD = function(msgTag: number, _dataSize: number, base64msg: string) {
  let json: any;
  try { json = JSON.parse(atob(base64msg)); } catch (e) {
    console.error('[SAMFD] parse error', e, base64msg);
    return;
  }
  console.log('[SAMFD] tag=' + msgTag, json);

  switch (msgTag) {
    case kMsgTagInit: {
      division = json.division ?? 0.5;
      syncUIFromPlugin('kickNote',    json.kickNote    ?? 36);
      syncUIFromPlugin('division',    json.division    ?? 0.5);
      syncUIFromPlugin('sensitivity', json.sensitivity ?? 1.5);
      break;
    }
    case kMsgTagTransport: {
      const playing: boolean = json.playing;
      logEvent('TRANSPORT', playing ? 'play' : 'stop', { bpm: json.bpm, ppq: json.ppq });
      // Detect DAW loop: ppq jumped backward while already playing
      if (playing && wasPlaying && json.ppq < lastKnownPpq - 1.0) {
        resetHistory();
        resetThinning();
        logEvent('TRANSPORT', 'loop detected — thinning+history reset', { from: lastKnownPpq.toFixed(3), to: json.ppq.toFixed(3) });
      }
      lastKnownPpq = json.ppq;
      updateTransport(json.bpm, json.ppq, playing);
      if (playing && !wasPlaying) {
        resetLogClock();
        resetHistory();
        resetThinning();
        lastKnownPpq = json.ppq;
        setState('foot');
        logEvent('TRANSPORT', 'play start', { bpm: json.bpm, division, sensitivity: getSensitivity() });
      } else if (!playing) {
        setState('stopped');
      }
      wasPlaying = playing;
      break;
    }
    case kMsgTagKick: {
      const accepted = shouldAcceptKick(json.ppq, division);
      if (accepted) recordKick(performance.now());
      logEvent('KICK', accepted ? 'accepted' : 'thinned', {
        ppq: json.ppq?.toFixed(3),
        velocity: json.velocity,
      });
      break;
    }
    case kMsgTagParamUpdate: {
      const name = json.name as ParamName;
      const value: number = json.value;
      syncUIFromPlugin(name, value);
      if (name === 'division') division = value;
      break;
    }
  }
};

// ---- UI イベント ---------------------------------------------------------
initUI((name, value) => {
  if (name === 'division') division = value;
  sendToPlugin(kMsgTagParamChange, JSON.stringify({ name, value }));
});

(document.getElementById('vrm-file') as HTMLInputElement).addEventListener('change', async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  try {
    await loadVrm(url);
    sendToPlugin(kMsgTagVrmPath, file.name);
  } catch (err) {
    toast(`VRM load failed: ${err}`, 'error');
  } finally {
    URL.revokeObjectURL(url);
  }
});

(document.getElementById('vrma-file') as HTMLInputElement).addEventListener('change', async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  try {
    if (!currentVrm) throw new Error('VRMを先に読み込んでください');
    await loadIdleVrma(url, currentVrm);
    // 古い VRMA の blob URL を解放してから差し替え
    if (currentVrmaObjectUrl) URL.revokeObjectURL(currentVrmaObjectUrl);
    currentVrmaObjectUrl = url;
    currentVrmaUrl = url;
    toast('Idle VRMA loaded');
    sendToPlugin(kMsgTagVrmaPath, file.name);
  } catch (err) {
    URL.revokeObjectURL(url);
    toast(`VRMA load failed: ${err}`, 'error');
  }
});

const saveLogBtn = document.getElementById('save-log') as HTMLButtonElement;
saveLogBtn.style.display = LOG_ENABLED ? '' : 'none';
saveLogBtn.addEventListener('click', () => { downloadLog(); toast('Log saved'); });

// ---- 背景画像 ------------------------------------------------------------
const appEl = document.getElementById('app')!;

document.getElementById('load-bg')!.addEventListener('click', () => {
  (document.getElementById('bg-file') as HTMLInputElement).click();
});

(document.getElementById('bg-file') as HTMLInputElement).addEventListener('change', (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  appEl.style.backgroundImage = `url(${url})`;
  renderer.setClearColor(0x000000, 0);
  toast('Background loaded');
});

document.getElementById('clear-bg')!.addEventListener('click', () => {
  appEl.style.backgroundImage = '';
  renderer.setClearColor(0x111111, 1);
  toast('Background cleared');
});


document.getElementById('clear-vrma')!.addEventListener('click', () => {
  clearIdleVrma();
  currentVrmaUrl = null;
  if (currentVrmaObjectUrl) { URL.revokeObjectURL(currentVrmaObjectUrl); currentVrmaObjectUrl = null; }
  toast('Idle VRMA cleared');
});


// ---- デフォルト VRM 読み込み ---------------------------------------------
loadVrm('./assets/default.vrm').catch(() => {
  toast('default.vrm not found – load a VRM to start', 'info');
});

// ---- 開発時ショートカット ------------------------------------------------
if (import.meta.env.DEV) {
  window.addEventListener('keydown', (e) => {
    if (e.key === ' ') {
      const playing = !wasPlaying;
      updateTransport(120, 0, playing);
      if (playing) { resetHistory(); resetThinning(); setState('foot'); wasPlaying = true; }
      else { setState('stopped'); wasPlaying = false; }
    } else if (e.key === 'k' || e.key === 'K') {
      recordKick(performance.now());
    } else if (e.key === 'r' || e.key === 'R') {
      loadVrm('./assets/default.vrm').catch(console.error);
    }
  });
}
