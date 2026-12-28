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
import { startImUnreadBadge, stopImUnreadBadge } from '@/views/_business/im/im/utils/im-browser-notification';
import { startImAiAutopilot, stopImAiAutopilot } from '@/views/_business/im/im/composables/useImAiAutopilot';

let bootstrapped = false;
let bootstrapping: Promise<void> | null = null;

function onWsStateChange(connected: boolean) {
  useSystemDesignStore().setWebsockState(connected);
}

/**
 * 空闲期预热会话历史（20261207-chenweihua）。
 *
 * 悬浮弹框要做「点开即显示消息」：会话列表在上面已入 store，但消息体还没拉。
 * 这里在浏览器空闲时补「上次选中会话」的历史（与 /wecom 首屏同一口径），
 * 再把最近 5 个会话预热进内存，弹框首次打开时消息区直接有内容。
 * 只做普通历史拉取，不触发已读回写（restore 后标记为被动词条，与 useWecomIm 首屏一致）。
 * 失败只记日志，不影响会话列表与实时通道。
 */
function scheduleHistoryPrewarm(store: ReturnType<typeof useSystemDesignStore>) {
  const run = () => {
    if (!store.messageList?.length) return;
    store
      .restoreSelectedSessionFromServer()
      .then(() => store.setPassiveReadSession(store.selectMsgIndex))
      .catch(e => console.warn('[useImBootstrap] 选中会话历史预热失败:', e))
      .finally(() => {
        store.preloadRecentSessionHistory(5).catch(e => console.warn('[useImBootstrap] 最近会话预热失败:', e));
      });
  };
  const win = window as unknown as {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
  };
  if (typeof win.requestIdleCallback === 'function') win.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 2500);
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

    // 会话列表就绪后，空闲期把最近会话的历史预热到内存（悬浮弹框点开即有消息）
    scheduleHistoryPrewarm(store);

    // 先选举；Follower 的 connect 会被守卫跳过，Leader 切换时 onBecomeLeader 再建连
    ensureImTabLeadership();

    // 20261228-chenweihua：启动按会话 AI 接管后台引擎（仅处理已接管会话；先建立基线再建实时连接，避免把历史消息当新消息回复）
    startImAiAutopilot();

    try {
      await connect();
    } catch (e) {
      console.warn('[useImBootstrap] IM 连接失败:', e);
    }

    // 标题与 favicon 未读徽标（全局跟随 store.totalUnread，免打扰会话照样计未读）
    startImUnreadBadge();

    bootstrapped = true;
  })().finally(() => {
    bootstrapping = null;
  });

  return bootstrapping;
}

/** 测试或登出时可重置（一般不必调用） */
export function resetImBootstrap() {
  removeConnectionListener(onWsStateChange);
  stopImUnreadBadge();
  stopImAiAutopilot();
  bootstrapped = false;
  bootstrapping = null;
}
