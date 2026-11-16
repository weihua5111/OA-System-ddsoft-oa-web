/**
 * 菜单访问弹框：判定请求、展示状态与站内直达匹配
 *
 * 依赖：
 *   - service/api/system/menu-admin：fetchCheckMenuPopup（后端按策略判定并计数）
 *   - views/_common/menu-admin/defaultMenu：getNodeClickUrl（节点 URL 归一）
 * 被依赖：
 *   - global-menu/composables/use-default-menu：点击菜单时判定
 *   - App.vue 挂载的 MenuVisitPopup 组件：展示
 * 约束：
 *   - 计数只在后端做：前端本地计数换浏览器/清缓存即失真，需求明确要求存后端
 *   - 「每次访问」等策略的判定不可在前端复用缓存结果，否则同一次访问会被算两次/零次
 */
import { reactive } from 'vue';
import { fetchCheckMenuPopup } from '@/service/api/system/menu-admin';
import type { MenuItem } from '@/service/api/system/menu-admin';
import { type AppMenuOption, getNodeClickUrl } from '@/views/_common/menu-admin/defaultMenu';

/** 弹框展示状态：模块级单例，菜单点击与弹框组件不在同一组件树 */
export const menuVisitPopupState = reactive({
  visible: false,
  text: '',
  url: '',
  /** 自动关闭秒数，0 表示不自动关闭 */
  autoClose: 5,
  /** 每次命中自增：弹框已显示时再次命中，组件据此重置倒计时 */
  tick: 0
});

/**
 * 整页跳转的等待者。
 *
 * 当前窗口整页跳转会销毁本页，弹框随之消失；只有等用户关闭弹框后再跳才看得到提示。
 * 新窗口/弹框打开不会销毁本页，不需要等待。
 */
let afterClose: (() => void) | null = null;

/** 请求后端判定并展示弹框，返回本次是否真的弹出 */
export async function requestMenuVisitPopup(node?: MenuItem | null): Promise<boolean> {
  const menuId = node ? String(node.id ?? node.menuId ?? '') : '';
  // 未开启弹框的菜单直接跳过：侧栏节点已带 popupEnable，没必要每次都打一次接口
  if (!menuId || String(node?.popupEnable ?? '') !== '1') {
    return false;
  }
  try {
    const res: any = await fetchCheckMenuPopup(menuId);
    if (res?.error) {
      return false;
    }
    const data = res?.data;
    if (!data?.show) {
      return false;
    }
    menuVisitPopupState.text = String(data.text ?? '');
    menuVisitPopupState.url = String(data.url ?? '');
    menuVisitPopupState.autoClose = Number(data.autoClose ?? 5);
    menuVisitPopupState.visible = true;
    menuVisitPopupState.tick += 1;
    return true;
  } catch (error) {
    // 判定失败只影响弹框，不能连累菜单本身打不开；保留日志便于定位（如接口 404/网络异常）
    console.warn('[menu-popup] 访问弹框判定失败，本次不弹', error);
    return false;
  }
}

/** 关闭弹框，并唤醒等待中的整页跳转 */
export function closeMenuVisitPopup(): void {
  menuVisitPopupState.visible = false;
  const callback = afterClose;
  afterClose = null;
  callback?.();
}

/** 等待用户关闭弹框（整页跳转场景使用） */
export function waitMenuVisitPopupClose(): Promise<void> {
  return new Promise(resolve => {
    // 连续触发时先唤醒上一个等待者，避免旧的 Promise 永远悬在那里
    afterClose?.();
    afterClose = resolve;
  });
}

/**
 * 把任意地址归一成站内路径，用于与当前路由比较。
 * 外链、纯锚点、非法地址一律返回 undefined：跨站地址不可能由本系统路由承载。
 */
function toComparablePath(raw?: string | null): string | undefined {
  const text = String(raw ?? '').trim();
  if (!text || text.startsWith('#')) {
    return undefined;
  }
  try {
    const parsed = new URL(text, window.location.origin);
    if (parsed.origin !== window.location.origin) {
      return undefined;
    }
    const path = parsed.pathname.replace(/\/+$/, '');
    return path || '/';
  } catch {
    return undefined;
  }
}

/** 在菜单树中找出「URL 命中当前路径且开启了访问弹框」的节点 */
export function findMenuPopupNodeByPath(menus: AppMenuOption[], targetPath: string): MenuItem | undefined {
  const target = toComparablePath(targetPath);
  if (!target) {
    return undefined;
  }

  let matched: MenuItem | undefined;
  const walk = (list: AppMenuOption[]) => {
    for (const option of list) {
      // _node 是菜单树挂载的原始节点，字段名由 defaultMenu 既有约定固定，不能改名
      // eslint-disable-next-line no-underscore-dangle
      const node = option._node;
      if (node && String(node.popupEnable ?? '') === '1') {
        // 依次比对菜单配置的链接、路由路径与节点 path：
        // 后台菜单可能只配了其中一个，三者归一后任一相同即视为同一访问目标
        const candidates = [getNodeClickUrl(node), option.routePath, node.path];
        for (const candidate of candidates) {
          const nodePath = toComparablePath(candidate);
          if (nodePath && nodePath === target) {
            matched = node;
            return;
          }
        }
      }
      if (option.children && option.children.length > 0) {
        walk(option.children);
        if (matched) return;
      }
    }
  };

  walk(menus);
  return matched;
}

/** 站内直达（刷新、直接输地址、从别处跳转）时判定弹框 */
export async function checkRouteMenuVisitPopup(menus: AppMenuOption[], targetPath: string): Promise<void> {
  const node = findMenuPopupNodeByPath(menus, targetPath);
  if (!node) {
    return;
  }
  await requestMenuVisitPopup(node);
}
