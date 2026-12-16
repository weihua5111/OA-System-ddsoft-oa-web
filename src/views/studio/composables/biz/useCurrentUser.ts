/**
 * 20261216-chenweihua
 * useCurrentUser —— 素材组件读取「当前登录用户」的唯一入口
 *
 * 取数顺序：auth store → 本地缓存（sso_user / sso_user_info / pro__USER_INFO）。
 * store 优先是因为它有响应式；本地缓存必须保留，studio 的预览态里 store 不一定水合，
 * 少了这级兜底画布上就只能看到设计稿 mock。口径与 LayoutNavUser 完全一致。
 *
 * 后端用户对象字段命名不统一（nickName / nickname / userName、deptName / dept.deptName 等），
 * 这里做多键兜底；取不到一律返回空串，由调用方决定隐藏还是用 mock。
 */
import { type ComputedRef, computed } from 'vue';
import { useAuthStore } from '@/store/modules/auth';

type Dict = Record<string, unknown>;

/** 用户信息卡需要的四个字段 */
export interface CurrentUser {
  /** 姓名 */
  name: string;
  /** 头像原始路径，URL 拼接交给 Avatar 内部的 resolveImStaticUrl */
  avatar: string;
  /** 部门名 */
  dept: string;
  /** 职位 / 岗位名 */
  post: string;
}

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

/** 按候选键顺序取第一个非空字符串 */
function pick(src: Dict | null, keys: string[]): string {
  if (!src) return '';
  for (const k of keys) {
    const v = str(src[k]);
    if (v) return v;
  }
  return '';
}

/** 取嵌套对象上的字段（部门挂在 dept 上、岗位挂在 post 上，与 systemDesign 的 IM 资料卡同规则） */
function pickNested(src: Dict | null, hosts: string[], field: string): string {
  if (!src) return '';
  for (const h of hosts) {
    const o = src[h];
    if (o && typeof o === 'object') {
      const v = str((o as Dict)[field]);
      if (v) return v;
    }
  }
  return '';
}

/** 本地缓存存的是 JSON，pro__* 还会再包一层 { value: ... }；解析失败静默跳过 */
function readCache(key: string): Dict | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const data = parsed && typeof parsed === 'object' && 'value' in parsed ? parsed.value : parsed;
    return data && typeof data === 'object' ? (data as Dict) : null;
  } catch {
    return null;
  }
}

export function useCurrentUser(): { currentUser: ComputedRef<CurrentUser> } {
  const authStore = useAuthStore();

  const currentUser = computed<CurrentUser>(() => {
    const store = (authStore.userInfo?.user || null) as Dict | null;
    // store 里已经拿齐就不必读缓存，省掉两次 JSON.parse
    const needCache = !store || !pick(store, ['nickName', 'nickname', 'name', 'userName', 'username']);
    const sso = needCache ? readCache('sso_user') || readCache('sso_user_info') : null;
    const oa = needCache ? readCache('pro__USER_INFO') : null;

    const NAME_KEYS = ['nickName', 'nickname', 'name', 'userName', 'username'];
    const AVATAR_KEYS = ['avatar', 'photo'];
    const DEPT_KEYS = ['deptName', 'departmentName'];
    const POST_KEYS = ['postName', 'positionName'];

    const from = (keys: string[], nested?: string) =>
      pick(store, keys) ||
      (nested ? pickNested(store, ['dept', 'department', 'post'], nested) : '') ||
      pick(sso, keys) ||
      (nested ? pickNested(sso, ['dept', 'department', 'post'], nested) : '') ||
      pick(oa, keys) ||
      (nested ? pickNested(oa, ['dept', 'department', 'post'], nested) : '');

    return {
      name: from(NAME_KEYS),
      avatar: from(AVATAR_KEYS),
      dept: from(DEPT_KEYS, 'deptName'),
      post: from(POST_KEYS, 'postName')
    };
  });

  return { currentUser };
}
