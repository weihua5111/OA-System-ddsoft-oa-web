/**
 * 协同任务模块的「当前登录用户」统一口径。
 *
 * 为什么单独抽一层：本模块原先多处（个人看板「我负责的」、数据权限范围、转派默认值）
 * 直接引用 Mock 数据集里的 CURRENT_USER（id=u1、deptName=研发部），把它当成当前登录人。
 * 一旦页面已对接真实后端，这些假值就会被当成查询参数发出去：
 *   - ownerId=u1 → 后端 OaTaskQueryDTO.ownerId 是 Long，绑定直接失败（400 + ERROR 日志）；
 *   - 数据权限按 u1 过滤真实任务 → 真实 userId 是数字，任务全部被过滤掉，看板空白。
 * 故所有需要「我是谁」的地方一律走这里，未登录时返回空值，调用方据此「不传该参数」，
 * 绝不把 Mock 值当兜底传给后端。
 */
import { useAuthStore } from '@/store/modules/auth';

/** 当前登录用户 ID（数字串口径，与后端 sys_user.user_id 一致；未登录返回空串） */
export function getCurrentUserId(): string {
  const authStore = useAuthStore();
  return String(authStore.userInfo?.user?.userId ?? '');
}

/** 当前登录用户显示名（昵称优先，登录名兜底） */
export function getCurrentUserName(): string {
  const authStore = useAuthStore();
  const user = authStore.userInfo?.user;
  return user?.nickName || user?.userName || '';
}

/** 当前登录用户所属部门 ID（数字串；未设置返回空串） */
export function getCurrentUserDeptId(): string {
  const authStore = useAuthStore();
  return String(authStore.userInfo?.user?.deptId ?? '');
}
