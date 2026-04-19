import * as THREE from 'three';
import { VRM } from '@pixiv/three-vrm';
import { BonePose } from './poses';

// 毎フレーム new を避けるためモジュールスコープで再利用
const _tmpEuler = new THREE.Euler();
const _tmpQuat  = new THREE.Quaternion();

/**
 * アイドル姿勢の上にポーズを加算合成する。
 * weight=0 なら早期リターン。
 * 毎フレーム呼ぶ前にボーンを初期化しておくこと（quaternion累積対策）。
 */
export function addPose(vrm: VRM, pose: BonePose[], weight: number): void {
  if (weight <= 0.001) return;
  for (const p of pose) {
    const bone = vrm.humanoid.getNormalizedBoneNode(p.bone);
    if (!bone) continue;
    _tmpEuler.set(p.euler[0] * weight, p.euler[1] * weight, p.euler[2] * weight);
    _tmpQuat.setFromEuler(_tmpEuler);
    bone.quaternion.multiply(_tmpQuat);
  }
}
