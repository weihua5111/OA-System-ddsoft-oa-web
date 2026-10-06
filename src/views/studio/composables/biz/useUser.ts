/**
 * 2026-10-06 chenweihua
 * useUser / useGreeter — 用户信息与时段问候组合式函数
 * 所有带问候横幅/用户信息组件共用
 */

import { computed } from 'vue';

/** 用户信息（由调用方传入或从 store 读取） */
export interface UserInfo {
  userName?: string;
  nickName?: string;
  avatar?: string;
  department?: string;
}

/**
 * 2026-10-06 chenweihua
 * useUser — 用户信息解析
 * 优先 nickName，其次 userName，兜底 "同事"
 */
export function useUser(user?: UserInfo) {
  const displayName = computed(() => {
    return user?.nickName || user?.userName || '同事';
  });

  const avatarUrl = computed(() => user?.avatar || '');

  const department = computed(() => user?.department || '');

  return {
    displayName,
    avatarUrl,
    department
  };
}

/**
 * 2026-10-06 chenweihua
 * useGreeter — 按时段生成问候语
 * 6 段划分：凌晨/早晨/上午/中午/下午/晚上
 */
export function useGreeter(hour?: number) {
  const h = hour ?? new Date().getHours();

  const greeting = computed(() => {
    if (h < 5) return '夜深了，注意休息';
    if (h < 9) return '早上好，开启美好一天';
    if (h < 12) return '上午好，工作顺利';
    if (h < 14) return '中午好，记得休息';
    if (h < 18) return '下午好，保持专注';
    return '晚上好，今天辛苦了';
  });

  const period = computed(() => {
    if (h < 5) return 'night';
    if (h < 9) return 'morning';
    if (h < 12) return 'forenoon';
    if (h < 14) return 'noon';
    if (h < 18) return 'afternoon';
    return 'evening';
  });

  return {
    greeting,
    period
  };
}
