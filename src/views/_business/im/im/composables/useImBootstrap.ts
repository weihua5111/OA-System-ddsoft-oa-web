/**
 * IM 全局轻量引导
 *
 * 浮窗 ImDialog 下线后，业务页仍需：
 * 1) 会话列表 → 悬浮球未读角标
 * 2) WebSocket 连接 → 实时未读/消息写入 systemDesign
 *
 * /wecom 全量初始化仍由 useWecomIm.initialize 负责；
 * connect() 幂等；多 Tab 仅 Leader 真正建连。
 */
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import {
  addConnectionListener,
  connect,
  ensureImTabLeadership,
  removeConnectionListener
} from '@/views/_business/im/im/composables/useImWebSocket';

let bootstrapped = false;
let bootstrapping: Promise<void> | null = null;

function onWsStateChange(connected: boolean) {
  useSystemDesignStore().setWebsockState(connected);
}

/**
 * 布局级 IM 轻量引导（幂等）
 * - 仅拉会话列表（不预热历史）
 * - 多 Tab Leader Election 后由 Leader 连接实时通道
 */
export async function bootstrapImRuntime(): Promise<void> {
  if (bootstrapped) return;
  if (bootstrapping) return bootstrapping;

  bootstrapping = (async () => {
    const store = useSystemDesignStore();
    addConnectionListener(onWsStateChange);

    try {
      await store.hydratePersistFromIdb();
    } catch (e) {
      console.warn('[useImBootstrap] IndexedDB hydrate 失败:', e);
    }

    try {
      await store.getMessageList({ preloadHistory: false });
    } catch (e) {
      console.warn('[useImBootstrap] 会话列表加载失败:', e);
    }

    // 先选举；Follower 的 connect 会被守卫跳过，Leader 切换时 onBecomeLeader 再建连
    ensureImTabLeadership();

    try {
      await connect();
    } catch (e) {
      console.warn('[useImBootstrap] IM 连接失败:', e);
    }

    // 未读 IM 桌面通知权限（拒绝也不影响应用内弹窗）
    try {
      const { requestNotificationPermission } = await import('@/views/_business/im/im/composables/useImWebSocket');
      requestNotificationPermission();
    } catch {
      /* ignore */
    }

    bootstrapped = true;
  })().finally(() => {
    bootstrapping = null;
  });

  return bootstrapping;
}

/** 测试或登出时可重置（一般不必调用） */
export function resetImBootstrap() {
  removeConnectionListener(onWsStateChange);
  bootstrapped = false;
  bootstrapping = null;
}
