// The pup's bones at rest: where each one turns, and what it hangs from. She faces +z and stands on y = 0.
export const BONES = [
  ['hips', null, [0, 0.62, -0.32]],
  ['chest', 'hips', [0, 0.66, 0.02]],
  ['neck', 'chest', [0, 0.82, 0.26]],
  ['head', 'neck', [0, 1.08, 0.36]],
  ['jaw', 'head', [0, 1.09, 0.6]],
  ['earL', 'head', [0.27, 1.55, 0.3]],
  ['earL2', 'earL', [0.46, 1.34, 0.33]],
  ['earR', 'head', [-0.27, 1.55, 0.3]],
  ['earR2', 'earR', [-0.46, 1.34, 0.33]],
  ['tail1', 'hips', [0, 0.78, -0.55]],
  ['tail2', 'tail1', [0, 0.95, -0.72]],
  ['tail3', 'tail2', [0, 1.14, -0.76]],
  ['armL', 'chest', [0.17, 0.56, 0.2]],
  ['foreL', 'armL', [0.18, 0.31, 0.19]],
  ['pawL', 'foreL', [0.18, 0.09, 0.21]],
  ['armR', 'chest', [-0.17, 0.56, 0.2]],
  ['foreR', 'armR', [-0.18, 0.31, 0.19]],
  ['pawR', 'foreR', [-0.18, 0.09, 0.21]],
  ['legL', 'hips', [0.17, 0.56, -0.36]],
  ['shinL', 'legL', [0.19, 0.31, -0.33]],
  ['footL', 'shinL', [0.19, 0.09, -0.4]],
  ['legR', 'hips', [-0.17, 0.56, -0.36]],
  ['shinR', 'legR', [-0.19, 0.31, -0.33]],
  ['footR', 'shinR', [-0.19, 0.09, -0.4]],
];
export const NAMES = BONES.map((b) => b[0]);
export const REST = Object.fromEntries(BONES.map((b) => [b[0], b[2]]));
