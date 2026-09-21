/**
 * 实例属性展开（文档 07 §3.4）。不写回 schema。
 * 20260919-chenweihua
 */

import type { ComponentDef } from '../../types/component';
import type { ComponentSchema } from '../../types/schema';

export function applyInstanceProps(
  byPath: Map<string, ComponentSchema>,
  def: ComponentDef,
  propValues: Record<string, unknown> | undefined
): void {
  const values = propValues ?? {};
  for (const prop of def.properties) {
    if (prop.type === 'variant') continue;
    const path = prop.targetPath;
    if (!path) continue;
    const node = byPath.get(path);
    if (!node) continue;
    const raw = values[prop.id] !== undefined ? values[prop.id] : prop.default;
    if (prop.type === 'boolean') {
      node.hidden = raw === false;
      continue;
    }
    if (prop.type === 'text') {
      node.props = { ...node.props, text: raw == null ? '' : String(raw) };
      continue;
    }
    if (prop.type === 'swap' && typeof raw === 'string' && raw.length > 0) {
      node.componentId = raw;
    }
  }
}
