import type { Ref } from 'vue';
import { issueConnectionTicket } from '@/utils/auth/tokenStore';
import { getServiceBaseURL } from '@/utils/service';

/**
 * 步骤配置 SSE 实时推送（跨标签页同步）。
 *
 * 20261013-chenweihua：从 ProcessDefSet.vue 抽出（该组件 8849 行，单文件过大导致
 * vite transform 阶段的 code filter 全量扫描成本极高，易触发栈溢出）。
 *
 * 服务端提供 /workflow/step/setting/stream（参见 StepSettingChangeStreamController）：
 *   - [snapshot]  初始快照（含当前版本 etag / maxUpdateTime）
 *   - [change]    配置变更 → 触发远程时间戳检查 → 静默刷新
 *   - [heartbeat] 每 25s 心跳，保持连接活跃
 * 断线后 5s 自动重连（EventSource 原生不支持自定义重连时间，用定时器手动调度）。
 *
 * ⚠️ 三条必须保留的实现约定（改动前请先读原注释）：
 *  1. **不能用裸路径 /workflow/...**：vite 静态资源代理规则对 /workflow 挂了
 *     staticFileBypass，末段无扩展名的请求会被判定为前端 SPA 路由直接放行，
 *     于是拿到的是 Vite 静态中间件的 404，请求根本到不了后端。
 *     必须走 getServiceBaseURL(...).baseURL 与 axios 同口径。
 *  2. **握手必须用连接票据**：sa-token 关闭了 cookie 读取（is-read-cookie: false，
 *     从源头防 CSRF），而 EventSource 发不出 Authorization 头。
 *     票据由 POST /auth/connection-ticket 从已登录会话签发（60s 短时效）。
 *  3. **重连必须重新换票**：旧票据 60s 过期，拿旧 URL 直接重连必然 401。
 *     故 scheduleReconnect 里回调的是 start()（内部换票），而非直接重开旧 URL。
 */
export interface StepSettingSseContext {
  /** 模型 id，为空时不订阅 */
  modelId: () => string | undefined;
  /** 当前选中的流程版本（用户切版本时以它为准） */
  selectedVersion: () => number | 0 | undefined;
  /** 兜底版本（未选版本时用） */
  fallbackProcVersion: () => number | string | undefined;
  /** 本地已加载配置的 update_time 基准 */
  lastLoadedUpdateTime: Ref<number>;
  /** 远程时间戳检查 + 静默刷新（与轮询共用） */
  checkRemoteUpdate: () => void | Promise<void>;
}

export function useStepSettingSse(ctx: StepSettingSseContext) {
  let sseSource: EventSource | null = null;
  let sseReconnectTimer: number | null = null;

  /**
   * 是否"期望保持订阅"。
   * start/stop 会被重连定时器、组件卸载、版本切换多处调用，
   * 用显式意图标志区分"临时断开待重连"与"主动停止"，避免版本切换后订阅被意外终止。
   */
  let sseDesired = false;

  const sseBaseURL = getServiceBaseURL(import.meta.env).baseURL;

  /** 启动 SSE 订阅（每次连接含重连都会重新换票） */
  async function start(): Promise<void> {
    sseDesired = true;
    stop(true);
    const modelId = ctx.modelId();
    if (!modelId) return;

    const ticket = await issueConnectionTicket();
    if (!ticket) {
      // 未登录或换票失败：保留订阅意图，5s 后重试（重试时会重新换票）
      console.warn('[SSE] 连接票据获取失败，5s 后重试');
      scheduleReconnect();
      return;
    }

    try {
      // 带上 procVersion，让服务端按 (modelId, procVersion) 精确推送。
      // 不带版本会被订阅到"该模型全部版本"，用户在版本 A 编辑时会被版本 B 的保存打扰。
      const procVersion = ctx.selectedVersion() || ctx.fallbackProcVersion();
      const params = new URLSearchParams({ modelId, ticket });
      if (procVersion) {
        params.set('procVersion', String(procVersion));
      }
      const url = `${sseBaseURL}/workflow/step/setting/stream?${params.toString()}`;
      sseSource = new EventSource(url, { withCredentials: true });

      // 初始 snapshot（包含当前版本的 etag）
      // snapshot 的服务端 etag 是「当前订阅版本」的 MAX(update_time)，与本地基准同口径。
      // 若其大于本地基准，说明本地配置已落后（例如订阅建立完成前刚好有人保存），
      // 直接触发一次静默刷新，不再等轮询。
      sseSource.addEventListener('snapshot', ev => {
        console.log('[SSE] snapshot received:', (ev as MessageEvent).data);
        try {
          const snap = JSON.parse((ev as MessageEvent).data || '{}');
          const remoteTs = snap?.maxUpdateTime ? Date.parse(snap.maxUpdateTime) : 0;
          if (remoteTs && remoteTs > ctx.lastLoadedUpdateTime.value && ctx.lastLoadedUpdateTime.value > 0) {
            console.log('[SSE] snapshot 显示本地已落后，触发静默刷新');
            ctx.checkRemoteUpdate();
          }
        } catch (e) {
          console.debug('[SSE] snapshot 解析失败（忽略）:', e);
        }
      });

      // 真正的变更事件
      sseSource.addEventListener('change', () => {
        console.log('[SSE] change event received → checkRemoteUpdate');
        ctx.checkRemoteUpdate();
      });

      // 服务端心跳（每 25s 一次），保持连接活跃
      sseSource.addEventListener('heartbeat', () => {
        // 静默；仅用于防止反向代理/网关切断长连接
      });

      // 错误：自动断线重连
      sseSource.onerror = () => {
        console.warn('[SSE] connection error, 5s 后重连');
        // 内部原因断开，保持"期望订阅"意图不变
        stop(true);
        if (sseDesired) {
          scheduleReconnect();
        }
      };
    } catch (e) {
      console.warn('[SSE] 启动失败，5s 后重连:', e);
      scheduleReconnect();
    }
  }

  /** 5 秒后重连，避免网络抖动时频繁重连 */
  function scheduleReconnect(): void {
    if (sseReconnectTimer || !sseDesired) return;
    sseReconnectTimer = window.setTimeout(() => {
      sseReconnectTimer = null;
      if (sseDesired) {
        // 重连必须重新走 start()（异步换票）——旧票据 60 秒过期，
        // 拿旧 URL 直接重连必然 401。
        // 用 then/catch 而非 void：与原实现一致地吞掉异常，避免 unhandledrejection。
        start().catch(e => console.warn('[SSE] 重连失败:', e));
      }
    }, 5000);
  }

  /**
   * 停止 SSE 订阅。
   *
   * @param keepIntent true = 内部原因（重连/换版本），保留"期望订阅"意图；
   *                   false/缺省 = 主动停止（组件卸载/弹窗关闭），同时清空意图
   */
  function stop(keepIntent = false): void {
    if (!keepIntent) {
      sseDesired = false;
    }
    if (sseReconnectTimer) {
      clearTimeout(sseReconnectTimer);
      sseReconnectTimer = null;
    }
    if (sseSource) {
      try {
        sseSource.close();
      } catch {
        // 关闭异常忽略
      }
      sseSource = null;
    }
  }

  return {
    start,
    stop,
    /** 供外部判断"是否仍期望订阅"（如版本切换时决定要不要重建订阅） */
    isDesired: () => sseDesired
  };
}
