import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRM } from '@pixiv/three-vrm';
import { VRMAnimationLoaderPlugin, createVRMAnimationClip } from '@pixiv/three-vrm-animation';

let idleMixer:  THREE.AnimationMixer | null = null;
let idleAction: THREE.AnimationAction | null = null;
let idleVrmScene: THREE.Object3D | null = null;

export async function loadIdleVrma(url: string, vrm: VRM): Promise<void> {
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMAnimationLoaderPlugin(parser));

  const gltf = await loader.loadAsync(url);
  const vrmAnim = gltf.userData.vrmAnimations?.[0];
  if (!vrmAnim) throw new Error('VRMA: vrmAnimations が見つかりません');

  const clip = createVRMAnimationClip(vrmAnim, vrm);

  // 既存の再生を停止してから差し替え
  clearIdleVrma();

  idleVrmScene = vrm.scene;
  idleMixer = new THREE.AnimationMixer(vrm.scene);
  idleAction = idleMixer.clipAction(clip);
  idleAction.setLoop(THREE.LoopRepeat, Infinity);
  idleAction.play();
}

export function updateIdleVrma(dt: number): void {
  if (idleMixer) idleMixer.update(dt);
}

export function hasIdleVrma(): boolean {
  return idleMixer !== null;
}

export function clearIdleVrma(): void {
  if (idleAction) { idleAction.stop(); idleAction = null; }
  if (idleMixer) {
    idleMixer.stopAllAction();
    // AnimationClip キャッシュを解放してメモリリークを防ぐ
    if (idleVrmScene) idleMixer.uncacheRoot(idleVrmScene);
    idleMixer = null;
  }
  idleVrmScene = null;
}
