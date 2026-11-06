/**
 * OKR 负责人下拉选项
 *
 * 20261106-chenweihua：接后端后「负责人」必须是真实 userId，不再是 mock 时代的姓名字符串 ——
 * `ObjectiveCmd.ownerId` 是 Long，塞姓名会直接被 Jackson 判成非法数字报 400，
 * 而后端还有一条「同一周期同一负责人只能有一个顶层目标」的唯一约束，
 * 用姓名当 id 会让这条约束变成「同名即冲突」。
 *
 * 走 `/admin/userselector/list` 而不是 `/system/user/list`：
 * 后者带 `system:user:list` 权限，普通成员打开新建目标弹窗就会 403、下拉直接空掉。
 * 与 crms 模块的同一份实现同接口同文案格式（`姓名（部门名）`），
 * 但 OKR 不 import crms 的内部文件：跨业务模块引用会让两个模块被迫一起发布。
 */
import { ref } from 'vue';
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
 * 用 `type` 而不是 `interface`：Naive UI 的 `SelectBaseOption` 带索引签名，
 * TypeScript 只给类型别名隐式索引签名，用 interface 赋给 `:options` 会类型不兼容。
 */
export type OkrUserOption = {
  label: string;
  value: string;
  name: string;
  deptId: string | null;
  deptName: string | null;
};

/** 同一接口有两种返回形状：数组，或带 total 的 { total, data } 分页包装 */
function extractRows(payload: unknown): UserSelectorRow[] {
  if (Array.isArray(payload)) return payload as UserSelectorRow[];
  if (payload && typeof payload === 'object') {
    const inner = (payload as { data?: unknown }).data;
    if (Array.isArray(inner)) return inner as UserSelectorRow[];
  }
  return [];
}

export function useOkrUserOptions() {
  const options = ref<OkrUserOption[]>([]);
  const loading = ref(false);
  /** 列表拉取失败：页面要给出可见提示，不能让人对着空下拉框干瞪眼 */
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
        .filter((item): item is OkrUserOption => item !== null);
    } catch {
      failed.value = true;
    } finally {
      loading.value = false;
    }
  }

  return { options, loading, failed, load };
}
