/**
 * 首屏 / 水合的取数适配层（优化清单 A1 / A2）
 *
 * 20261214-chenweihua
 *
 * 背景：清单 A1/A2 要求后端新增两个能力，前端同步把调用点收敛到这里，**不假设接口已经存在**：
 *
 *  A1 列表接口可选带回首页 content（砍掉「列表 → 首页详情」这一跳）
 *      GET /studio/page/list/{projectId}?withFirstContent=1
 *      → R<StudioPageRecord[]>；sortOrder 最小的那一页带 content，其余页 content 缺省。
 *
 *  A2 项目级批量事件 / 变量（首屏 2 个按页请求降为 1 个批量请求）
 *      GET /studio/event/project/{projectId}     → R<StudioEventRecord[]>（含 pageId / scope / nodeId）
 *      GET /studio/variable/project/{projectId}  → R<StudioVariableRecord[]>（含 pageId；scope=global 的 pageId 为空）
 *
 * 切换方式：把 DOCUMENT_LOAD_FLAGS 里对应开关置 true 即可，调用点（useDocumentSession.load /
 * core/event/persistBridge）不用改一行 —— 这正是把调用收进这一层的目的。
 *
 * 约束：
 *   1. 开关为 false 时**不得发出任何请求**，行为与改造前逐字节一致（默认走现有按页接口）；
 *   2. 批量接口只做「读」：迁移（把 content 内嵌事件搬进独立表）仍由 persistBridge 的按页路径负责，
 *      批量行缺失的页照旧回落到按页水合；
 *   3. 后端就绪后先在这里补契约单测（studioDocumentLoad.spec.ts 已有默认路径用例），再打开开关。
 */

import { request } from '@/service/request';
import type { StudioPageRecord } from '../types';
import { normalizeList, normalizePage } from './wireNormalize';
import { studioEventHttp, studioVariableHttp } from './studioEventHttp';
import type { StudioEventRecord, StudioVariableRecord } from './studioEventHttp';

const BASE = '/studio';

/** A1 / A2 的切换点：后端接口就绪后逐个打开 */
export const DOCUMENT_LOAD_FLAGS = {
  /** A1：listPages 带回首页 content */
  listPagesCarriesFirstContent: false,
  /** A2：项目级批量事件 / 变量 */
  projectBatchSideTables: false
} as const;

export type DocumentLoadFlags = typeof DOCUMENT_LOAD_FLAGS;

/** 测试 / 灰度用：运行期覆盖开关（不落配置，不进 store） */
let flagOverride: Partial<Record<keyof DocumentLoadFlags, boolean>> | null = null;

export function setDocumentLoadFlags(next: Partial<Record<keyof DocumentLoadFlags, boolean>> | null): void {
  flagOverride = next;
}

function flag(name: keyof DocumentLoadFlags): boolean {
  return flagOverride?.[name] ?? DOCUMENT_LOAD_FLAGS[name];
}

type FlatResult<T> = Promise<{ data: T | null; error: unknown }>;

async function unwrap<T>(result: FlatResult<T>): Promise<T> {
  const { data, error } = await result;
  if (error) throw error;
  return data as T;
}

/**
 * A1：首屏页列表。
 * 开关关闭时与 `studioRepository.listPages` 等价（同一路径、同一归一化）。
 */
export async function listPagesForLoad(projectId: string): Promise<StudioPageRecord[]> {
  const url = `${BASE}/page/list/${encodeURIComponent(projectId)}`;
  if (!flag('listPagesCarriesFirstContent')) {
    const raw = await unwrap<unknown>(request({ url, method: 'get' }));
    return normalizeList(raw, normalizePage);
  }
  // 与后端 StudioPageController 的 list 契约一致：withFirstContent=1 时给 sort_order 升序
  // 第一页附带 content（其余页不带），参数名与返回结构已对齐，改契约需同步本行与 normalizeList。
  const raw = await unwrap<unknown>(request({ url, method: 'get', params: { withFirstContent: 1 } }));
  return normalizeList(raw, normalizePage);
}

/** A2 批量结果：按页分桶；未启用或请求失败返回 null（调用方回落按页路径） */
export interface ProjectSideTables {
  eventsByPage: Map<string, StudioEventRecord[]>;
  variablesByPage: Map<string, StudioVariableRecord[]>;
  globalVariables: StudioVariableRecord[];
}

function bucketBy<T extends { pageId: string | null }>(rows: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const pageId = row.pageId ?? '';
    if (!pageId) continue;
    const list = map.get(pageId);
    if (list) list.push(row);
    else map.set(pageId, [row]);
  }
  return map;
}

/**
 * A2：一次拉齐项目内所有页的事件与变量。
 *
 * 返回 null 表示「批量不可用」，调用方必须原样回落到按页水合 ——
 * 这条回落是默认路径，也是后端未就绪时的唯一路径。
 */
export async function loadProjectSideTables(projectId: string): Promise<ProjectSideTables | null> {
  if (!flag('projectBatchSideTables')) return null;
  try {
    const [events, variables] = await Promise.all([
      studioEventHttp.listByProject(projectId),
      studioVariableHttp.listByProject(projectId)
    ]);
    const globals = variables.filter(row => row.scope === 'global');
    return {
      eventsByPage: bucketBy(events),
      variablesByPage: bucketBy(variables.filter(row => row.scope !== 'global')),
      globalVariables: globals
    };
  } catch {
    // 批量接口不可用/报错一律回落：首屏不能因为一个可选优化而失败
    return null;
  }
}
