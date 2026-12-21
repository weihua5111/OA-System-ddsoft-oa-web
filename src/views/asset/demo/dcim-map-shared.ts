// DCIM VO → 演示类型映射的公共转换：数值/布尔中性默认、未知枚举原样透传、字符串数组安全解析。
// 依赖：./dcim-types。被依赖：./dcim-map、./dcim-map-more。
// 约束：不伪造业务值；解析失败只给空结构，缺失数值一律 0。
import type { RackUnitView } from './dcim-types';

export const str = (value?: string | null): string => value ?? '';

export const num = (value?: string | number | null): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

export const bool = (value?: boolean | number | string | null): boolean =>
  value === true || value === 1 || value === '1' || value === 'true';

// 后端 status/type 等直接存中文或原枚举值，演示层按目标联合类型原样透传，未知值不改写。
export const enumVal = <T>(value?: string | null): T => (value ?? '') as T;

// 后端把多值字段序列化为字符串；优先按 JSON 解析，失败再按常见分隔符拆分，均失败给空数组。
export function strList(value?: string | null): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    // 非 JSON 继续走分隔符拆分
  }
  return value
    .split(/[、,，]/)
    .map(item => item.trim())
    .filter(Boolean);
}

// 机柜正视图是结构化数组；无法解析时不构造 U 位数据，避免伪造占用情况。
export function rackViews(value?: string | null): RackUnitView[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is RackUnitView =>
          Boolean(item) && typeof item === 'object' && typeof (item as RackUnitView).u === 'number'
      );
    }
  } catch {
    // 结构不可解析，保持空视图
  }
  return [];
}
