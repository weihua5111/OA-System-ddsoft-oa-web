/**
 * 新建实例时的「待关联业务记录」
 *
 * <p>
 * 20261109-chenweihua：新建实例弹框里也能新建任务 / 日程 / 目标 / 信息，
 * 但实例还不存在 —— 业务记录建好后没法立刻挂到实例上（关联表要 instance_id）。
 * 于是先把「已建好的业务记录 ID」记在这里，等实例创建成功后再统一补挂关联。
 *
 * <p>
 * 与表格草稿（{@code superFormDraftTableDataSource.ts}）是同一套思路：
 * **先在前端缓存，父记录建好后再回写关联**。
 */
import { fetchLinkSuperFormRecord } from '@/service/api/superForm';

/** 业务类型（与超级表单配置里的 bindBusiness 取值一致） */
export type SuperFormBizType = 'task' | 'schedule' | 'goal' | 'info';

/** 一条待关联的业务记录 */
export interface SuperFormPendingRecord {
  /** 业务类型 */
  bizType: SuperFormBizType;
  /** 业务记录 ID */
  bizId: string;
}

/**
 * 把待关联的业务记录挂到实例上。
 *
 * @param instanceId 新建出来的实例 ID
 * @param records    待关联记录
 * @returns 失败原因列表（为空表示全部成功）
 *
 * <p>
 * 失败不能静默吞：实例已经建出来了，但记录没挂上，用户在详情页会看不到刚填的内容，
 * 必须把原因带回去提示。
 */
export async function linkSuperFormPendingRecords(
  instanceId: string,
  records: SuperFormPendingRecord[]
): Promise<string[]> {
  const failures: string[] = [];
  for (const record of records) {
    if (record.bizId) {
      try {
        // 串行补挂：并发会让失败原因与记录对不上，且后端关联表是同一张
        // eslint-disable-next-line no-await-in-loop
        const { error } = await fetchLinkSuperFormRecord(instanceId, record.bizType, record.bizId);
        if (error) {
          failures.push(error.message || `关联${record.bizType}失败`);
        }
      } catch (e: any) {
        failures.push(e?.message || `关联${record.bizType}失败`);
      }
    }
  }
  return failures;
}
