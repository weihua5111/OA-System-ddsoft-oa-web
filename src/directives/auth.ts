/**
 * 按钮权限指令 v-auth —— 目录约定见 docs/20261015-按钮权限开发规范.md
 *
 * 用法：
 *   <NButton v-auth="USER_PERMS.add.code">新增</NButton>
 *   <NButton v-auth="[USER_PERMS.edit.code, USER_PERMS.add.code]">批量</NButton>   // 任一命中即可见
 *   <NButton v-auth.disable="USER_PERMS.remove.code">删除</NButton>              // 无权限时禁用而非移除
 *
 * 与 `v-if="hasAuth(...)"` 的关系：
 *   - 语义完全等价（都走 useAuth().hasAuth 的同一套超管放行逻辑）；
 *   - 区别是 v-auth 在「指令挂载期」就决定移除/禁用，模板里不出现 hasAuth 调用，
 *     便于静态扫描器（scripts/scan-perms.mjs）把权限点归属到页面；
 *   - 指令内部做的是 `el.parentNode.removeChild(el)`，不是 `v-if` 的虚拟 DOM 卸载，
 *     因此不要在 v-auth 元素上同时挂 `ref` 并期望它一直存在。
 *
 * 重要：本指令**不**做运行时权限码采集（不做 DOM 反射扫描）——权限点必须显式传入，
 *      这是设计方案中明确否决「运行时自动识别按钮」的落地约束。
 */

import type { Directive, DirectiveBinding } from 'vue';
import { useAuthStore } from '@/store/modules/auth';

type AuthValue = string | string[] | undefined | null;

/** 判定当前用户是否命中任一权限码（与 useAuth().hasAuth 保持同一套超管放行逻辑） */
function check(value: AuthValue): boolean {
  if (!value || (Array.isArray(value) && value.length === 0)) {
    return true; // 没传权限码视为不限制，避免误伤
  }

  const authStore = useAuthStore();

  if (!authStore.isLogin) return false;

  const { permissions, roles } = authStore.userInfo;

  // 超管放行：与 src/hooks/business/auth.ts 的 hasAuth 完全对齐，
  // 否则 admin 账号在静态路由模式下会看不到全部按钮。
  if (
    permissions.includes('*:*:*') ||
    roles.includes('admin') ||
    roles.includes('superadmin') ||
    authStore.isStaticSuper
  ) {
    return true;
  }

  const codes = Array.isArray(value) ? value : [value];
  return codes.some(code => Boolean(code) && permissions.includes(code));
}

/** 记录被移除元素的占位注释，便于调试时定位是哪个按钮被权限拦掉了 */
function markRemoved(el: HTMLElement, codes: AuthValue) {
  const desc = Array.isArray(codes) ? codes.join(' | ') : codes;
  const holder = document.createComment(` v-auth removed: ${desc} `);
  el.parentNode?.insertBefore(holder, el);
}

function applyEl(el: HTMLElement, binding: DirectiveBinding<AuthValue>) {
  const passed = check(binding.value);

  if (passed) {
    // 无权限 → 有权限：解除先前 disable 模式的禁用态（指令值动态变化时进入）
    if (el.dataset.vAuthDisabled === '1') {
      el.classList.remove('v-auth-disabled');
      el.removeAttribute('aria-disabled');
      el.dataset.vAuthDisabled = '0';
    }
    return;
  }

  if (binding.modifiers.disable) {
    // 无权限但保留元素：置灰 + 禁止交互
    el.classList.add('v-auth-disabled');
    el.setAttribute('aria-disabled', 'true');
    el.dataset.vAuthDisabled = '1';
    return;
  }

  // 默认行为：从 DOM 移除（等价 v-if=false）
  if (el.parentNode) {
    markRemoved(el, binding.value);
    el.parentNode.removeChild(el);
  }
}

export const vAuth: Directive<HTMLElement, AuthValue> = {
  mounted(el, binding) {
    applyEl(el, binding);
  },
  updated(el, binding) {
    // 指令值可能从字面量变为响应式 ref 解析后的新值；此时元素可能已被移除，
    // isConnected 为 false 则无需处理（无法恢复，需靠重新渲染）。
    if (!el.isConnected) return;
    applyEl(el, binding);
  }
};

export default vAuth;
