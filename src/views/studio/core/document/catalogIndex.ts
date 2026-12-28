/**
 * STUDIO-AI-03-WP1：Studio Catalog 快照只读索引（用于与 AI-01/AI-02 Catalog 对齐的软校验）。
 *
 * 为什么只做只读索引且默认 tolerant：
 *   - Catalog 快照由 AI-01 导出、AI-02 会新增类型后重新生成；UI Document v2 Schema 不写死
 *     type 枚举，避免快照滞后时把新类型或存量页面一刀切拒绝；
 *   - 校验器默认对「不在 Catalog 的 type」给 warning，strict 模式升级为 error（CI / 生成强校验）；
 *   - 解析失败（文件缺失/损坏）由调用方决定降级为 CATALOG_UNAVAILABLE，不阻断文档结构校验。
 *
 * 20261227-chenweihua
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { FRONTEND_REPO_ROOT } from './uiDocumentSchema';

/** 与后端 StudioCatalogLoader 同名的环境变量，便于统一覆盖 Catalog 快照路径 */
export const STUDIO_CATALOG_ENV = 'STUDIO_CATALOG_PATH';
export const STUDIO_CATALOG_RELATIVE = '../ddsoft-oa-service/spec/studio/catalog/v1/catalog.json';
export const DEFAULT_STUDIO_CATALOG_PATH = path.resolve(FRONTEND_REPO_ROOT, STUDIO_CATALOG_RELATIVE);

/** Catalog 只读索引：type 集合 + 每个 type 的 props 字段 → 类型名 */
export interface UiCatalogIndex {
  path: string;
  types: ReadonlySet<string>;
  propsByType: ReadonlyMap<string, ReadonlyMap<string, string>>;
}

export function resolveStudioCatalogPath(overridePath?: string): string {
  const explicit = overridePath?.trim();
  if (explicit) return path.resolve(process.cwd(), explicit);
  const fromEnv = process.env[STUDIO_CATALOG_ENV]?.trim();
  if (fromEnv) return path.resolve(process.cwd(), fromEnv);
  return DEFAULT_STUDIO_CATALOG_PATH;
}

const catalogCache = new Map<string, UiCatalogIndex>();

export function clearStudioCatalogCache(): void {
  catalogCache.clear();
}

/**
 * 加载 Catalog 快照索引；失败抛 Error（包含路径与原因），由调用方决定降级。
 * 只读取 components[].type 与 propsSchema[].{name,type}，不依赖快照其余字段。
 */
export function loadStudioCatalogIndex(options?: { catalogPath?: string; forceReload?: boolean }): UiCatalogIndex {
  const resolvedPath = resolveStudioCatalogPath(options?.catalogPath);
  if (options?.forceReload !== true) {
    const cached = catalogCache.get(resolvedPath);
    if (cached) return cached;
  }
  if (!existsSync(resolvedPath)) {
    throw new Error(`Studio Catalog 快照不存在: ${resolvedPath}（可用环境变量 ${STUDIO_CATALOG_ENV} 覆盖）`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(resolvedPath, 'utf8'));
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Studio Catalog 快照读取/解析失败: ${resolvedPath}（${detail}）`, { cause: error });
  }
  const components = (parsed as { components?: unknown } | null)?.components;
  if (!Array.isArray(components)) {
    throw new TypeError(`Studio Catalog 快照缺少 components 数组: ${resolvedPath}`);
  }
  const types = new Set<string>();
  const propsByType = new Map<string, Map<string, string>>();
  for (const item of components) {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) continue;
    const component = item as { type?: unknown; propsSchema?: unknown };
    if (typeof component.type !== 'string' || !component.type) continue;
    types.add(component.type);
    const propMap = new Map<string, string>();
    if (Array.isArray(component.propsSchema)) {
      for (const prop of component.propsSchema) {
        if (prop === null || typeof prop !== 'object' || Array.isArray(prop)) continue;
        const { name, type } = prop as { name?: unknown; type?: unknown };
        if (typeof name === 'string' && typeof type === 'string') propMap.set(name, type);
      }
    }
    propsByType.set(component.type, propMap);
  }
  const index: UiCatalogIndex = { path: resolvedPath, types, propsByType };
  catalogCache.set(resolvedPath, index);
  return index;
}
