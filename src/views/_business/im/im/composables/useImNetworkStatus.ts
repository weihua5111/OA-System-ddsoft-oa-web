/**
 * P0-3: 浏览器网络状态（navigator.onLine + online/offline 事件）
 * 模块级单例，SessionList / wecom-chat 等共用同一份状态。
 */
import { type ComputedRef, type Ref, computed, readonly, ref } from 'vue';

const isOnlineRef = ref(typeof navigator !== 'undefined' ? Boolean(navigator.onLine) : true);

let listenersBound = false;
let lastAnnouncedOnline: boolean | null = null;

function syncFromNavigator() {
  if (typeof navigator === 'undefined') return;
  const next = Boolean(navigator.onLine);
  const prev = isOnlineRef.value;
  isOnlineRef.value = next;
  // 仅在状态真正变化时 toast，避免多组件挂载重复提示
  if (lastAnnouncedOnline === null) {
    lastAnnouncedOnline = next;
    return;
  }
  if (prev === false && next === true && lastAnnouncedOnline === false) {
    window.$message?.success('网络已恢复');
  }
  lastAnnouncedOnline = next;
}

function bindWindowListeners() {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;
  window.addEventListener('online', syncFromNavigator);
  window.addEventListener('offline', syncFromNavigator);
  syncFromNavigator();
}

bindWindowListeners();

export interface ImNetworkStatus {
  /** 浏览器认为当前在线 */
  isOnline: Readonly<Ref<boolean>>;
  /** 浏览器认为当前离线 */
  isOffline: ComputedRef<boolean>;
  /** 立即用 navigator.onLine 刷新一次 */
  refresh: () => void;
}

/**
 * IM 网络在线状态。可在任意组件 setup 中调用。
 */
export function useImNetworkStatus(): ImNetworkStatus {
  bindWindowListeners();
  return {
    isOnline: readonly(isOnlineRef),
    isOffline: computed(() => !isOnlineRef.value),
    refresh: syncFromNavigator
  };
}
