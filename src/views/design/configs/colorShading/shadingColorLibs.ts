import { ShadingColorLibs_PART_1 } from './parts/part-1';
import { ShadingColorLibs_PART_2 } from './parts/part-2';
import { ShadingColorLibs_PART_3 } from './parts/part-3';
import { ShadingColorLibs_PART_4 } from './parts/part-4';
import { ShadingColorLibs_PART_5 } from './parts/part-5';

/**
 * ShadingColorLibs（由 parts/ 各分片按原顺序合并，顺序与拆分前完全一致）
 */
export const ShadingColorLibs: typeof ShadingColorLibs_PART_1 = [
  ...ShadingColorLibs_PART_1,
  ...ShadingColorLibs_PART_2,
  ...ShadingColorLibs_PART_3,
  ...ShadingColorLibs_PART_4,
  ...ShadingColorLibs_PART_5
];
