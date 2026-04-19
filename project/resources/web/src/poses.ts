import { VRMHumanBoneName } from '@pixiv/three-vrm';

export interface BonePose {
  bone: VRMHumanBoneName;
  euler: [number, number, number]; // x, y, z (radians)
}

/**
 * Headbang bottom pose (heavy forward lean).
 *
 * Axis conventions (from idle.ts ground truth):
 *   - Spine/neck/head: X<0 = forward lean
 *   - leftUpperArm points in -X in normalized T-pose:
 *       Z>0 lowers the arm (same as idle Z=1.2)
 *       X>0 swings arm backward in world space (compensates torso lean)
 *   - leftLowerArm / leftHand / left fingers: Z>0 curls inward (same convention)
 *   - Right-side bones: Z<0 for the same movements (mirror)
 *   - Shoulder: Y>0 protracts leftShoulder tip toward +Z (forward)
 *
 * Hips (root) excluded — moving root causes quaternion drift.
 * Legs: hip flex + knee bend + ankle compensation for a braced stance.
 */
export const headbangBottom: BonePose[] = [
  // --- upper body lean ---
  { bone: 'spine',         euler: [-0.40, 0, 0] },
  { bone: 'chest',         euler: [-0.95, 0, 0] },
  { bone: 'neck',          euler: [-0.35, 0, 0] },
  { bone: 'head',          euler: [-0.30, 0, 0] },
  // Shoulders protract slightly forward with torso lean (Y>0 → left tip toward +Z)
  { bone: 'leftShoulder',  euler: [0, 0.06, 0] },
  { bone: 'rightShoulder', euler: [0,-0.06, 0] },
  // Upper arms: X>0 swings arm backward to compensate forward torso lean
  { bone: 'leftUpperArm',  euler: [0.50, 0, -0.5] },
  { bone: 'rightUpperArm', euler: [0.50, 0, 0.5] },
  // Lower arms: Z>0 / Z<0 adds elbow curl (same axis as idle's Z=0.12 bend)
  { bone: 'leftLowerArm',  euler: [0, -1.5, 0.22] },
  { bone: 'rightLowerArm', euler: [0, 1.5,-0.22] },
  // Wrist: slight curl using Z (same axis as finger curl)
  { bone: 'leftHand',      euler: [0, 0, 0.15] },
  { bone: 'rightHand',     euler: [0, 0,-0.15] },
  // Thumb: curl toward palm with Z (idle.ts uses +Z for all left finger bones)
  { bone: 'leftThumbMetacarpal',  euler: [0, 0, 0.40] },
  { bone: 'leftThumbProximal',    euler: [0, 0, 0.28] },
  { bone: 'rightThumbMetacarpal', euler: [0, 0,-0.40] },
  { bone: 'rightThumbProximal',   euler: [0, 0,-0.28] },
  // Fingers: light curl using Z (idle.ts: +Z curls left, -Z curls right)
  { bone: 'leftIndexProximal',       euler: [0, 0, 0.30] },
  { bone: 'leftIndexIntermediate',   euler: [0, 0, 0.40] },
  { bone: 'leftMiddleProximal',      euler: [0, 0, 0.30] },
  { bone: 'leftMiddleIntermediate',  euler: [0, 0, 0.40] },
  { bone: 'leftRingProximal',        euler: [0, 0, 0.30] },
  { bone: 'leftRingIntermediate',    euler: [0, 0, 0.40] },
  { bone: 'leftLittleProximal',      euler: [0, 0, 0.30] },
  { bone: 'leftLittleIntermediate',  euler: [0, 0, 0.40] },
  { bone: 'rightIndexProximal',      euler: [0, 0,-0.30] },
  { bone: 'rightIndexIntermediate',  euler: [0, 0,-0.40] },
  { bone: 'rightMiddleProximal',     euler: [0, 0,-0.30] },
  { bone: 'rightMiddleIntermediate', euler: [0, 0,-0.40] },
  { bone: 'rightRingProximal',       euler: [0, 0,-0.30] },
  { bone: 'rightRingIntermediate',   euler: [0, 0,-0.40] },
  { bone: 'rightLittleProximal',     euler: [0, 0,-0.30] },
  { bone: 'rightLittleIntermediate', euler: [0, 0,-0.40] },
  // --- lower body: braced stance ---
  { bone: 'leftUpperLeg',  euler: [ 0.10, 0.05, 0] },
  { bone: 'rightUpperLeg', euler: [ 0.10,-0.05, 0] },
  { bone: 'leftLowerLeg',  euler: [-0.15, 0, 0] },
  { bone: 'rightLowerLeg', euler: [-0.15, 0, 0] },
  { bone: 'leftFoot',      euler: [ 0.08, 0, 0] },
  { bone: 'rightFoot',     euler: [ 0.08, 0, 0] },
];

/** Foot rhythm: sink on beat. Hips excluded (root bone). */
export const footRhythmDown: BonePose[] = [
  { bone: 'spine',         euler: [0.06, 0, 0] },
  { bone: 'leftUpperLeg',  euler: [0.12, 0, 0] },
  { bone: 'rightUpperLeg', euler: [0.12, 0, 0] },
  { bone: 'leftLowerLeg',  euler: [-0.18, 0, 0] },
  { bone: 'rightLowerLeg', euler: [-0.18, 0, 0] },
];
