import { VRM } from '@pixiv/three-vrm';

/**
 * Procedural idle animation (fallback when no VRMA loaded).
 * Sets natural arm position, then adds subtle breathing/sway.
 */
// Finger bone names for both hands
const FINGER_BONES_L = [
  'leftThumbMetacarpal', 'leftThumbProximal', 'leftThumbDistal',
  'leftIndexProximal',   'leftIndexIntermediate',   'leftIndexDistal',
  'leftMiddleProximal',  'leftMiddleIntermediate',  'leftMiddleDistal',
  'leftRingProximal',    'leftRingIntermediate',    'leftRingDistal',
  'leftLittleProximal',  'leftLittleIntermediate',  'leftLittleDistal',
] as const;
const FINGER_BONES_R = [
  'rightThumbMetacarpal', 'rightThumbProximal', 'rightThumbDistal',
  'rightIndexProximal',   'rightIndexIntermediate',   'rightIndexDistal',
  'rightMiddleProximal',  'rightMiddleIntermediate',  'rightMiddleDistal',
  'rightRingProximal',    'rightRingIntermediate',    'rightRingDistal',
  'rightLittleProximal',  'rightLittleIntermediate',  'rightLittleDistal',
] as const;

export function applyIdle(vrm: VRM, tSec: number): void {
  const bones = vrm.humanoid;

  // Natural arm-down position.
  // leftUpperArm points in -X in normalized T-pose, so +Z lowers it.
  // rightUpperArm points in +X, so -Z lowers it.
  const lArm = bones.getNormalizedBoneNode('leftUpperArm');
  const rArm = bones.getNormalizedBoneNode('rightUpperArm');
  if (lArm) lArm.rotation.set(0, 0,  1.2);
  if (rArm) rArm.rotation.set(0, 0, -1.2);

  // Slight elbow bend (forearm rotates inward)
  const lLower = bones.getNormalizedBoneNode('leftLowerArm');
  const rLower = bones.getNormalizedBoneNode('rightLowerArm');
  if (lLower) lLower.rotation.set(0, 0,  0.12);
  if (rLower) rLower.rotation.set(0, 0, -0.12);

  // Natural finger curl: +Z curls left fingers toward palm, -Z for right
  const curlL = 0.45;
  const curlR = -0.45;
  for (const name of FINGER_BONES_L) {
    const b = bones.getNormalizedBoneNode(name as any);
    if (b) b.rotation.z = curlL;
  }
  for (const name of FINGER_BONES_R) {
    const b = bones.getNormalizedBoneNode(name as any);
    if (b) b.rotation.z = curlR;
  }

  // Breathing (period 4.5s)
  const breath = Math.sin(tSec * 2 * Math.PI / 4.5) * 0.04;
  const chest = bones.getNormalizedBoneNode('chest');
  if (chest) chest.rotation.x = breath;

  // Weight shift (period 12s)
  const sway = Math.sin(tSec * 2 * Math.PI / 12) * 0.018;
  const hips = bones.getNormalizedBoneNode('hips');
  if (hips) hips.rotation.z = sway;

  // Head micro-movement (period 8.3s)
  const neckYaw = Math.sin(tSec * 2 * Math.PI / 8.3) * 0.035;
  const head = bones.getNormalizedBoneNode('head');
  if (head) head.rotation.y = neckYaw;
}
