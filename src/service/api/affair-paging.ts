import type { AffairTaskList, AffairTaskResult } from '@/types/api/affair-progress';

/**
 * 办件进度页的「分页取全」策略（纯函数，不依赖 request 层，边界可直接单测）。
 *
 * 依赖：src/types/api/affair-progress.ts 的 /workflow/task/all 分页契约
 * 被依赖：src/service/api/affair-progress.ts
 *
 * 约束：
 *  - 受理编号查询只能在前端做：后端 /all 的 sn 参数按 instId 匹配、keyword 按
 *    instName / procKey 匹配，都没有「流水号」语义（范围外问题，见交付报告 §7）。
 *    只取第 1 页会让第 1 页之外的办件永远查不到，因此必须翻页取全后再过滤。
 *  - 每次请求都带 pageSize 上限，禁止无 limit 的全量拉取（§3.1）；
 *    这里是「按页批量取」，不是循环内单条查，不构成 N+1。
 *  - 累计硬上限与审批页「全部」Tab 的 pageSize=1000 同口径；触顶必须如实告知用户，
 *    不能静默截断后把「未查询到」当成真实结论。
 */

/** 单次请求分页上限 */
export const AFFAIR_PAGE_SIZE = 100;

/** 累计取回上限（与 /workflow/workflow/approval「全部」Tab 的 pageSize 同口径） */
export const AFFAIR_MAX_RECORDS = 1000;

/** 分页字段实测会序列化成字符串，统一转数字；非法值按 0 处理 */
function toCount(value: number | string | null | undefined): number {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

/**
 * 已取回的分页 -> 下一页页码；null 表示已取全 / 触顶 / 服务端无更多数据。
 * 页码按已取回的页数推导，不读响应里的 pageNum（实测该字段也可能是字符串）。
 */
export function nextAffairPage(pages: AffairTaskList[]): number | null {
  const last = pages[pages.length - 1];
  // 空页：服务端 total 异常或已越界时立即停止，避免无限翻页
  if (!last || (last.list?.length ?? 0) === 0) return null;

  const loaded = pages.reduce((count, page) => count + (page.list?.length ?? 0), 0);
  const total = pages.reduce((max, page) => Math.max(max, toCount(page.total)), 0);
  if (total === 0 || loaded >= Math.min(total, AFFAIR_MAX_RECORDS)) return null;
  return pages.length + 1;
}

/** 聚合已取回分页；已加载条数小于服务端 total 即为截断，页面需如实提示 */
export function collectAffairPages(pages: AffairTaskList[]): AffairTaskResult {
  const tasks = pages.flatMap(page => page.list ?? []);
  const total = pages.reduce((max, page) => Math.max(max, toCount(page.total)), 0);
  return { tasks, total, truncated: tasks.length < total };
}
