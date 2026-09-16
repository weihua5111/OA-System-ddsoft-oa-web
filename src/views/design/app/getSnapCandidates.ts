/**
 * 2026-09-17 chenweihua：吸附候选对象公共判定（Phase1）。
 * 意图：Guide / Spacing 共用同一套排除规则，避免两处过滤器漂移。
 * 不含分组遍历、ignore/pick 等场景差异，那些仍由调用方处理。
 */
import type { FabricObject } from 'fabric';
import { WorkSpaceDrawType } from '@/views/design/configs/canvas';

/** 是否可作为边对齐 / 等距的静物候选 */
export function isSnapEligibleObject(obj: FabricObject, activeObj?: FabricObject | null): boolean {
  if (!obj?.visible) return false;
  if (activeObj && obj === activeObj) return false;
  if ((obj as any).id === WorkSpaceDrawType) return false;
  if ((obj as any).gridLine) return false;
  const name = obj.name?.toLowerCase?.() ?? '';
  if (name.includes('reference')) return false;
  return true;
}
