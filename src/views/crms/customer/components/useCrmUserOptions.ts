/**
 * 系统用户选项（负责人 / 协作人 / 转交目标）
 *
 * 20261026-chenweihua：
 * - 走用户选择器接口 `/admin/userselector/list` 而不是管理端 `/system/user/list`：
 *   后者带 system:user:list 权限，普通成员必然 403，负责人下拉会直接空掉。
 *
 * 20261106-chenweihua（审计 F1）：取数与文案格式化全部收口到
 * `@/views/crms/utils/crm-picker.ts` —— 之前这里自己实现了一遍同样的映射，
 * 两边各缓存各的，同一页面两个筛选条同时展开就是两次 pageSize=1000 的全量查询
 * （140 页重复接口普查实测：客户列表、客户筛选一次导航内各出现 2 次）。
 * 现在这里只剩「组件状态壳」：缓存、在途共享、失败标记都由 crm-picker 提供。
 */
import { ref } from 'vue';
import type { Ref } from 'vue';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';

/**
 * 用户下拉选项，附带转移命令需要的负责人姓名与部门。
 *
 * 20261026-chenweihua：用 `type` 而不是 `interface` ——
 * Naive UI 的 `SelectBaseOption` 带索引签名，TypeScript 只给类型别名隐式索引签名，
 * interface 没有，用 interface 时赋给 `:options` 会类型不兼容。
 */
export type CrmUserOption = {
  label: string;
  value: string;
  name: string;
  deptId: string | null;
  deptName: string | null;
};

export interface CrmUserOptions {
  options: Ref<CrmUserOption[]>;
  loading: Ref<boolean>;
  /** 列表拉取失败：调用方要给出可见提示，不能让人对着空下拉框干瞪眼 */
  failed: Ref<boolean>;
  load: (force?: boolean) => Promise<void>;
}

export function useCrmUserOptions(): CrmUserOptions {
  const options = ref<CrmUserOption[]>([]);
  const loading = ref(false);
  const failed = ref(false);

  /**
   * @param force 绕过缓存重新拉（默认复用：命中缓存时这里几乎不产生请求）
   */
  async function load(force = false): Promise<void> {
    loading.value = true;
    failed.value = false;
    try {
      const list = await fetchCrmUserOptions(force);
      options.value = list.map(item => ({
        label: item.label,
        value: item.value,
        name: item.name ?? '',
        deptId: item.deptId ?? null,
        deptName: item.deptName ?? null
      }));
    } catch {
      failed.value = true;
    } finally {
      loading.value = false;
    }
  }

  return { options, loading, failed, load };
}
