/**
 * Canvas2D 引擎出口（白板模式）。20260923-chenweihua（P1-T28-01～04）
 */

export { default as StudioCanvas2D } from './Canvas2D.vue';
export { createCanvas2DRenderer } from './renderer';
export { createRenderRequestState, requestRender, requestPan, requestZoom, requestRenderActive } from './renderRequest';
export { buildHitIndex, hitNodeAt, type HitIndex } from './hit';
export {
  drawNodeWorld,
  drawNodesWorld,
  resolveSolidFill,
  hitTableCell,
  setImageDrawReadyListener,
  clearImageDrawCache,
  loadImage
} from './draw';
export {
  shouldSamplePenPoint,
  hitPenStroke,
  penBoundsWorld,
  flattenLocalPoints,
  simplifyPenWorld,
  shouldDiscardPenStroke,
  fitPenStrokeToCanvas,
  penPathLength,
  PEN_MAX_DRAFT_POINTS
} from './penStroke';
export { pushLaserPoint, pruneLaserTrail, paintLaserTrail, LASER_PRUNE_INTERVAL_MS } from './laserTrail';
