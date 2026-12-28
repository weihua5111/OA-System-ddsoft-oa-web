/**
 * 组装数据求值根：数据源（mock/static/运行态缓存）+ 变量。
 * 编辑态优先 mock，其次 static；预览可注入 runtimeSnapshot。
 * 20260923-chenweihua
 */

import type { DataSource } from '../../types/datasource';
import type { VariableDef } from '../../types/event';
import type { DataRoots } from './expression';

export interface BuildDataRootsOptions {
  dataSources: readonly DataSource[];
  variables?: readonly VariableDef[];
  /** 预览侧 fetchData 写入的缓存：sourceId → payload */
  runtimeSnapshot?: ReadonlyMap<string, unknown>;
  /** 循环展开时的 item/index */
  extras?: Readonly<Record<string, unknown>>;
  /** true=编辑态：只用 mock/static，不读 runtime */
  editor?: boolean;
}

/** 取数据源当前可见数据。20260923-chenweihua */
export function resolveSourcePayload(
  source: DataSource,
  runtimeSnapshot: ReadonlyMap<string, unknown> | undefined,
  editor: boolean
): unknown {
  if (!editor && runtimeSnapshot?.has(source.id)) return runtimeSnapshot.get(source.id);
  if (source.type === 'static') {
    return source.staticData !== undefined ? source.staticData : source.mock;
  }
  if (source.type === 'mock') {
    return source.mock !== undefined ? source.mock : source.staticData;
  }
  // http / action：编辑态强制 mock；预览无缓存时也回落 mock
  if (source.mock !== undefined) return source.mock;
  if (!editor && source.staticData !== undefined) return source.staticData;
  return undefined;
}

/**
 * 构建求值根。根键 = 数据源 id + 唯一 name + 变量 name。
 * 冲突时 id 优先于 name；变量与数据源同名时数据源优先（显式绑 id）。
 * 20260923-chenweihua
 */
export function buildDataRoots(opts: BuildDataRootsOptions): DataRoots {
  const roots: Record<string, unknown> = { ...(opts.extras ?? {}) };
  const editor = opts.editor === true;
  const byName = new Map<string, string>();

  for (const ds of opts.dataSources) {
    const payload = resolveSourcePayload(ds, opts.runtimeSnapshot, editor);
    roots[ds.id] = payload;
    const name = ds.name.trim();
    if (name && !byName.has(name)) {
      byName.set(name, ds.id);
      if (!(name in roots)) roots[name] = payload;
    }
  }

  for (const v of opts.variables ?? []) {
    const name = v.name.trim();
    if (!name || name in roots) continue;
    roots[name] = v.defaultValue;
  }

  return roots;
}
