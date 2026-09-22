/**
 * Canvas2D 引擎出口（白板模式）。20260923-chenweihua（P1-T28-01）
 */

export { default as StudioCanvas2D } from './Canvas2D.vue';
export { createCanvas2DRenderer } from './renderer';
export {
  createRenderRequestState,
  requestRender,
  requestPan,
  requestZoom,
  requestRenderActive
} from './renderRequest';
export { buildHitIndex, hitNodeAt } from './hit';
export {
  drawNodeWorld,
  drawNodesWorld,
  resolveSolidFill,
  hitTableCell,
  setImageDrawReadyListener,
  clearImageDrawCache
} from './draw';

