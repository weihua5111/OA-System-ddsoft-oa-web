/**
 * 任务模块用户目录（单例缓存）
 *
 * 只做一件事：把 /admin/userselector/list 的用户映射成 id/姓名/部门，
 * 供选人组件与任务表格共用。全站只请求一次，失败后允许下次重试。
 */
import { computed, ref } from 'vue';
import { getUserSelectorList } from '@/service/api/systemDesign';

export interface DirectoryUser {
  id: string;
  name: string;
  deptName?: string;
}

const users = ref<DirectoryUser[]>([]);
const loaded = ref(false);
let inflight: Promise<void> | null = null;

/** 兼容后端几种分页壳：数组 / { data: [] } / { rows: [] } / R<{ data: [] }> */
function extractList(res: unknown): unknown[] {
  if (Array.isArray(res)) return res;
  const value = (res ?? {}) as Record<string, any>;
  if (Array.isArray(value.data)) return value.data;
  if (Array.isArray(value.rows)) return value.rows;
  if (Array.isArray(value.data?.data)) return value.data.data;
  if (Array.isArray(value.data?.rows)) return value.data.rows;
  if (Array.isArray(value.data?.list)) return value.data.list;
  return [];
}

async function load(): Promise<void> {
  try {
    const res = await getUserSelectorList({ pageSize: 1000 });
    const list = extractList(res)
      .map(item => {
        const row = item as Record<string, any>;
        return {
          id: String(row.userId ?? row.id ?? ''),
          name: String(row.name || row.nickname || row.username || ''),
          deptName: row.deptName || row.dept_name || ''
        };
      })
      .filter(user => user.id && user.name);
    users.value = list;
    loaded.value = true;
  } catch {
    // 失败不缓存空结果：下次打开选人/列表时还能重试
    users.value = [];
  }
}

export function ensureUserDirectory(): Promise<void> {
  if (loaded.value) return Promise.resolve();
  if (!inflight) {
    inflight = load().finally(() => {
      inflight = null;
    });
  }
  return inflight;
}

const nameMap = computed(() => new Map(users.value.map(user => [user.id, user.name])));

/** 姓名回退为「用户{id}」，不伪造姓名；空 id 显示未分配 */
export function userNameOf(id?: string | null): string {
  if (!id) return '未分配';
  return nameMap.value.get(id) || `用户${id}`;
}

export function useUserDirectory() {
  return { users, loaded, ensureUserDirectory, userNameOf };
}
