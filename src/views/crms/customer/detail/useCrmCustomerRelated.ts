/**
 * 客户详情页的「联系人 / 跟进记录」共享取数
 *
 * 20261106-chenweihua（审计 F3）：客户详情首访实测 26 个接口、去重后 22，
 * 重复的两条正是这两份数据 ——
 * - `GET /crm/contact/page?customerId=…&pageSize=50`：概览面板要「首联系人」发一次，
 *   动态时间线要「联系人动态」发一次；概览里还嵌着时间线，两个组件同一次挂载各打各的。
 * - `GET /crm/followup/page?bizType=customer&bizId=…&pageSize=50`：概览数附件数发一次，
 *   时间线发一次，index 切到跟进/附件页签还会发第三次。
 * 同一个客户、同一个 50 行的查询，在一次进入页面里打两遍，纯属三个组件互不知情。
 *
 * 这里把「同一次进入页面只打一遍」做实：按客户 ID 共享在途请求，
 * 结果在 TTL 内复用；写操作后调用方用 `force` 或 `invalidateCustomerRelated` 让缓存失效。
 */
import { crmContactApi, crmFollowupApi } from '@/service/api/crms';
import type { CrmContact, CrmFollowup } from '@/types/api/crms';

/** 复用窗口：一次页面停留内的重复读取全部命中；跨页跳回来超过 60s 会重新拉 */
const RELATED_TTL = 60 * 1000;

/** 一次 50 行：动态时间线按 50 条展示，概览的计数与首联系人也落在这 50 条里 */
const RELATED_PAGE_SIZE = 50;

/**
 * 按 key（客户 ID）共享在途请求的缓存。
 *
 * 失败不留缓存：否则一次网络抖动会把这一页的相关数据钉死在空值上一个 TTL 窗口。
 */
function createKeyedCache<T>(ttlMs: number) {
  const slots = new Map<string, { at: number; promise: Promise<T[]> }>();
  return {
    get(key: string, force: boolean, loader: () => Promise<T[]>): Promise<T[]> {
      const hit = slots.get(key);
      if (!force && hit && Date.now() - hit.at < ttlMs) return hit.promise;
      const promise = loader().catch(error => {
        // 只清自己这一次：失败后重试会建立新槽位，无条件清空会误删别人的在途结果
        if (slots.get(key)?.promise === promise) slots.delete(key);
        throw error;
      });
      slots.set(key, { at: Date.now(), promise });
      return promise;
    },
    clear(key?: string): void {
      if (key) {
        slots.delete(key);
        return;
      }
      slots.clear();
    }
  };
}

const contactCache = createKeyedCache<CrmContact>(RELATED_TTL);
const followupCache = createKeyedCache<CrmFollowup>(RELATED_TTL);

/** 客户名下的联系人（前 50 条） */
export function fetchCustomerContacts(customerId: string, force = false): Promise<CrmContact[]> {
  return contactCache.get(customerId, force, async () => {
    const res = await crmContactApi.page({ customerId, pageNum: 1, pageSize: RELATED_PAGE_SIZE });
    return res.rows;
  });
}

/** 客户名下的跟进记录（前 50 条） */
export function fetchCustomerFollowups(customerId: string, force = false): Promise<CrmFollowup[]> {
  return followupCache.get(customerId, force, async () => {
    const res = await crmFollowupApi.page({
      bizType: 'customer',
      bizId: customerId,
      pageNum: 1,
      pageSize: RELATED_PAGE_SIZE
    });
    return res.rows;
  });
}

/**
 * 写操作后让某个客户的相关数据失效（不传则整表清空）。
 *
 * 跟进记录新增/评论、联系人新增都走这里，下一次读取必然重新打接口。
 */
export function invalidateCustomerRelated(customerId?: string): void {
  contactCache.clear(customerId);
  followupCache.clear(customerId);
}
