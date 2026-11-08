import { request } from '@/service/request';
import type { AffairTaskList, AffairTaskResult } from '@/types/api/affair-progress';
import { AFFAIR_PAGE_SIZE, collectAffairPages, nextAffairPage } from './affair-paging';

/**
 * 个人全部办件，与 /workflow/workflow/approval「全部」Tab 同一批流程实例。
 *
 * 与审批页「一次 pageSize=1000」不同，这里按 100 一页翻到取全：受理编号查询在前端做，
 * 只取第一页会漏掉后面的办件。每次请求都带 pageSize 上限，累计受
 * AFFAIR_MAX_RECORDS 约束；触顶或空页提前结束时由 truncated 如实上报，页面提示用户，
 * 不把不完整结果伪装成「查无此件」。
 */
export async function fetchAffairTasks(): Promise<AffairTaskResult> {
  const pages: AffairTaskList[] = [];
  let pageNum: number | null = 1;

  while (pageNum !== null) {
    // eslint-disable-next-line no-await-in-loop -- 必须串行：下一页页码依赖上一页的 total/已加载条数，且 /all 每次都做五路并集重查询，并发深分页会压垮后端
    const res = await request<AffairTaskList>({
      url: '/workflow/task/all',
      method: 'get',
      params: { pageNum, pageSize: AFFAIR_PAGE_SIZE }
    });
    pages.push(res.data ?? { list: [], total: 0, pageNum, pageSize: AFFAIR_PAGE_SIZE });
    pageNum = nextAffairPage(pages);
  }

  return collectAffairPages(pages);
}
