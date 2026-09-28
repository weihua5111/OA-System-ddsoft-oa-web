/**
 * 矢量几何统一出口（M9）。
 * 20260918-chenweihua
 */

export type { CubicSeg } from './types';
export { evalCubic, splitCubic, closestPoint, cubicDerivative } from './bezier';
export { flattenCubic, flattenCubics } from './flatten';
export { bboxOfCubic, bboxOfCubics } from './bbox';
export { simplify } from './simplify';
export { subPathToD, subPathsToD } from './pathSvg';
export { subPathToCubics, flattenSubPath, flattenSubPaths } from './pathFlat';
export { toVector, canConvertToVector } from './toVector';
export { booleanOperate, localToWorld, worldToLocalPoint, polygonArea, vectorWorldArea } from './bool';
export { estimateBoolPoints, shouldOffloadBool } from './boolCost';
export { fitCubic, cubicsToSubPath } from './fit';
export {
  cloneSubPath,
  insertAnchor,
  removeAnchors,
  toggleSmooth,
  dragHandle,
  breakAt,
  closeSubPath,
  reverseSubPath,
  simplifySubPath,
  resolveAnchorKind,
  setAnchorKind,
  cycleAnchorKind,
  mapAnchorsInSub
} from './pathEdit';
export type { AnchorKind } from './pathEdit';
