/**
 * 按来源 + id 解析模板 build，供面板点击 / 画布投放共用。
 * 20260923-chenweihua
 */

import type { ContainerSize } from '../core/coords';
import type { Point } from '../types/geometry';
import type { ComponentSchema } from '../types/schema';
import { prepareTemplateNodes } from './apply';
import { findBoardTemplate } from './catalog';
import { findPageTemplate } from './pageTemplates';
import { findUiComponentPreset } from './uiPresets';

export type TemplateSource = 'ui' | 'page' | 'board';

export function resolveTemplateBuild(
  source: TemplateSource,
  id: string
): ((left: number, top: number) => ComponentSchema[]) | null {
  if (source === 'ui') return findUiComponentPreset(id)?.build ?? null;
  if (source === 'page') return findPageTemplate(id)?.build ?? null;
  return findBoardTemplate(id)?.build ?? null;
}

/** 撤销栈文案。20260923-chenweihua */
export function templateInsertLabel(source: TemplateSource): string {
  if (source === 'ui') return '插入组件预设';
  if (source === 'page') return '插入页面模板';
  return '插入模板';
}

/**
 * 画布投放：世界坐标为组左上角，layout + 钳画布 + 层序。
 * 20260923-chenweihua
 */
export function placeTemplateAtWorld(
  source: TemplateSource,
  id: string,
  world: Point,
  canvas: ContainerSize
): ComponentSchema[] | null {
  const build = resolveTemplateBuild(source, id);
  if (!build) return null;
  return prepareTemplateNodes(build, Math.round(world.x), Math.round(world.y), canvas);
}
