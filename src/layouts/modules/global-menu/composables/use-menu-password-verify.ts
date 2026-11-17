/**
 * 菜单访问密码校验：点击菜单前的运行时判定与口令弹框状态
 *
 * 依赖：
 *   - service/api/system/menu-verify：fetchGetMenuVerifyType / fetchVerifyMenuPassword
 *   - components/MenuPasswordModal.vue：展示输入框（App.vue 挂载一次）
 *   - use-default-menu：点击菜单时调用 requireMenuPassword 作为导航前置门禁
 *
 * 约束：
 *   - 判定必须按后端返回结果，前端不做缓存：同一菜单的口令有效期由后端 verify_cache_minutes 控制；
 *   - 未配置验证（reqType/verifyType 为 0）的菜单不得发起任何额外请求，避免点击延迟；
 *   - 判定/校验链路异常一律放行并打日志：密码校验失败不应导致菜单打不开。
 */
import { reactive } from 'vue';
import {
  VerifyType,
  fetchCheckMenuAccess,
  fetchGetMenuVerifyType,
  fetchVerifyMenuPassword
} from '@/service/api/system/menu-verify';

/** 弹框状态：模块级单例，菜单点击与弹框组件不在同一组件树 */
export const menuPasswordState = reactive({
  visible: false,
  menuId: '',
  menuName: '',
  loading: false,
  errorText: '',
  /** 每次弹出自增，组件据此清空上一次输入 */
  tick: 0
});

/** 等待一次校验结果的 resolver；同一时刻只允许一个弹框 */
let pendingResolve: ((passed: boolean) => void) | null = null;

/** 收尾：关闭弹框并把结果交回给等待方 */
function settle(passed: boolean) {
  const resolve = pendingResolve;
  pendingResolve = null;
  menuPasswordState.visible = false;
  menuPasswordState.loading = false;
  menuPasswordState.errorText = '';
  menuPasswordState.menuId = '';
  menuPasswordState.menuName = '';
  resolve?.(passed);
}

/**
 * 点击菜单前的门禁。
 *
 * 按 verifyType 分流：
 *   - 0：无需验证，直接放行（不产生任何请求）；
 *   - 1 密码：弹口令框，交后端 `/fe/sys/menu/verify/pwd` 校验；
 *   - 2 手机 / 3 用户 / 4 部门 / 5 角色：请求 `/fe/sys/menu/verify/access`，
 *     由后端按当前登录身份判名单；不通过则提示原因并拦下本次导航。
 *
 * @param node 后台菜单节点；节点上的 reqType 即 verifyType（0-5），由后端菜单列表直接下发
 * @returns true 表示放行（无需验证 / 校验通过），false 表示用户取消或校验未通过
 */
export async function requireMenuAccess(
  node?: { id?: unknown; name?: unknown; reqType?: unknown } | null
): Promise<boolean> {
  const menuId = node ? String(node.id ?? '') : '';
  const rawType = Number(node?.reqType ?? 0);
  // 未配置验证：直接放行，不打接口
  if (!menuId || !Number.isFinite(rawType) || rawType === VerifyType.NONE) {
    return true;
  }

  const verifyType = await resolveVerifyType(menuId, rawType);
  if (verifyType === VerifyType.NONE) {
    return true;
  }
  if (verifyType === VerifyType.PASSWORD) {
    return promptPassword(menuId, String(node?.name ?? ''));
  }
  return checkAccessList(menuId);
}

/** 读取服务端判定的验证类型；判定失败/未配置按 0 处理（放行） */
async function resolveVerifyType(menuId: string, fallbackType: number): Promise<number> {
  try {
    const res: any = await fetchGetMenuVerifyType(menuId);
    if (!res?.data) {
      return fallbackType;
    }
    if (!res.data.needVerify) {
      return VerifyType.NONE;
    }
    return Number(res.data.verifyType ?? fallbackType);
  } catch (error) {
    // 判定失败按“放行”处理：校验链路故障不应让菜单打不开
    console.warn('[menu-verify] 读取验证类型失败，本次直接放行', error);
    return VerifyType.NONE;
  }
}

/** 弹口令框并等待 submitMenuPassword / cancelMenuPassword 的结果 */
function promptPassword(menuId: string, menuName: string): Promise<boolean> {
  return new Promise<boolean>(resolve => {
    // 连续点击时先放掉上一个等待中的导航，避免旧 Promise 永远悬着
    pendingResolve?.(false);
    pendingResolve = resolve;
    menuPasswordState.menuId = menuId;
    menuPasswordState.menuName = menuName;
    menuPasswordState.errorText = '';
    menuPasswordState.loading = false;
    menuPasswordState.visible = true;
    menuPasswordState.tick += 1;
  });
}

/** 手机/用户/部门/角色：后端按当前登录身份判名单，前端只展示结论 */
async function checkAccessList(menuId: string): Promise<boolean> {
  try {
    const res: any = await fetchCheckMenuAccess(menuId);
    if (res?.data?.verified) {
      return true;
    }
    window.$message?.error(String(res?.data?.message || '无权访问该菜单'));
    return false;
  } catch (error) {
    // 网络/接口异常一律放行并留日志，避免名单校验故障把菜单全锁死
    console.warn('[menu-verify] 准入校验失败，本次直接放行', error);
    return true;
  }
}

/** 弹框内提交口令；校验通过后关闭并放行，失败只提示不关闭 */
export async function submitMenuPassword(password: string): Promise<void> {
  if (!menuPasswordState.menuId) {
    return;
  }
  if (!password) {
    menuPasswordState.errorText = '请输入密码';
    return;
  }
  menuPasswordState.loading = true;
  menuPasswordState.errorText = '';
  try {
    const res: any = await fetchVerifyMenuPassword(menuPasswordState.menuId, password);
    const verified = Boolean(res?.data?.verified);
    if (verified) {
      settle(true);
      return;
    }
    menuPasswordState.errorText = res?.data?.message ? String(res.data.message) : '密码不正确';
  } catch (error: any) {
    // 网络/接口异常按“校验未通过”处理：此时用户可重试或取消，不会误放行
    menuPasswordState.errorText = error?.message ? String(error.message) : '校验失败，请重试';
  } finally {
    menuPasswordState.loading = false;
  }
}

/** 用户取消（或关闭弹框）：不放行本次导航 */
export function cancelMenuPassword(): void {
  settle(false);
}
