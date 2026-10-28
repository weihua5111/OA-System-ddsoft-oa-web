/**
 * 系统用户选项（负责人 / 协作人 / 转交目标）
 *
 * 20261026-chenweihua：
 * - 走用户选择器接口 `/admin/userselector/list` 而不是管理端 `/system/user/list`：
 *   后者带 system:user:list 权限，普通成员必然 403，负责人下拉会直接空掉。
 * - 不用 `@/views/cmrs/utils/crm-picker.ts` 的原因：转移命令的入参需要负责人姓名与部门
 *   （契约 §4.1 的 transfer），那里只给了 label/value，这里多留了 deptId / deptName。
 *   两边同一接口、同一套文案格式，避免同一个部门名在两个页面写法不一致。
 */
import { ref } from 'vue';
import type { Ref } from 'vue';
import { getUserSelectorList } from '@/service/api/im-contacts';

/** 用户选择器返回行（只声明用得到的字段，其余一律忽略） */
interface UserSelectorRow {
  id?: string | number;
  userId?: string | number;
  name?: string;
  nickname?: string;
  username?: string;
  deptId?: string | number;
  deptName?: string;
}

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
  load: () => Promise<void>;
}

/** 同一接口有两种返回形状：数组，或带 total 的 { total, data } 分页包装 */
function extractRows(payload: unknown): UserSelectorRow[] {
  if (Array.isArray(payload)) return payload as UserSelectorRow[];
  if (payload && typeof payload === 'object') {
    const inner = (payload as { data?: unknown }).data;
    if (Array.isArray(inner)) return inner as UserSelectorRow[];
  }
  return [];
}

export function useCrmUserOptions(): CrmUserOptions {
  const options = ref<CrmUserOption[]>([]);
  const loading = ref(false);
  const failed = ref(false);

  async function load(): Promise<void> {
    loading.value = true;
    failed.value = false;
    try {
      const { data, error } = await getUserSelectorList({ pageNum: 1, pageSize: 1000 });
      if (error) {
        failed.value = true;
        return;
      }
      options.value = extractRows(data as unknown)
        .map(row => {
          const id = row.userId ?? row.id;
          if (id === undefined || id === null) return null;
          const name = row.name || row.nickname || row.username || String(id);
          return {
            label: row.deptName ? `${name}（${row.deptName}）` : name,
            value: String(id),
            name,
            deptId: row.deptId === undefined || row.deptId === null ? null : String(row.deptId),
            deptName: row.deptName ?? null
          };
        })
        .filter((item): item is CrmUserOption => item !== null);
    } catch {
      failed.value = true;
    } finally {
      loading.value = false;
    }
  }

  return { options, loading, failed, load };
}
