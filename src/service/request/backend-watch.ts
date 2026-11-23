/**
 * 后端「启动/重启窗口」的等待与恢复提示（20261117-chenweihua）。
 *
 * 【要解决的问题】后端重启一次要 60~300s，这段时间前端请求要么被拒连、要么被吊到
 * axios 超时，用户只看到一条「后台 10s 内未返回响应」，不知道后台正在启动，于是
 * 反复点刷新、反复重试，把请求又压回正在启动的后端。
 *
 * 【做法】发现「连不上 / 超时」时，不再多加提示，而是起一个 2s 的轻量探活：
 * 用原始 fetch 打 /actuator/health（不走 axios 拦截器，不会再次触发提示），
 * 收到 200/401/403 任意一个都说明**进程已经在监听**（401 只是没带 Basic 凭据，
 * 进程活着才可能鉴权失败）；拿到响应就提示「已恢复」并停止探活。
 *
 * 【为什么判活不看 5xx】dev 走 Vite 代理，后端没起来时代理自己会回 500/502，
 * 那不是后端的回答，是网关的回答 —— 据此判活会把「还没起来」当成「已恢复」。
 */

import { getServiceBaseURL } from '@/utils/service';
import {
  type ClientTimeoutReport,
  browserEvidenceBase,
  newClientTraceId,
  reportClientTimeout
} from './client-timeout-report';

/** 触发这次等待流程的那条失败请求；等待事件与它共用 traceId，才能把提示和请求对上 */
type TriggerEvidence = Pick<
  ClientTimeoutReport,
  'traceId' | 'uri' | 'httpMethod' | 'timeoutMs' | 'elapsedMs' | 'errorCode' | 'message' | 'breakdown'
>;

const isHttpProxy = import.meta.env.DEV && import.meta.env.VITE_HTTP_PROXY === 'Y';

// 与本仓其它请求层同一套 baseURL 计算方式（import.meta.env 与 Env.ImportMeta 的
// 结构差异是既有类型基线的一部分，这里沿用同样的窄化写法，不新增类型错误）。
const { baseURL } = getServiceBaseURL(import.meta.env as unknown as Env.ImportMeta, isHttpProxy);

/** 探活间隔：2s 足够灵敏，又不至于把正在启动的后端压垮 */
const PROBE_INTERVAL_MS = 2000;
/** 单次探活超时：探活必须是"轻"的，超过 3s 就当没通 */
const PROBE_TIMEOUT_MS = 3000;
/** 最长等待：超过 3 分钟还没起来，说明不是启动慢，提示改用人工排查 */
const MAX_WAIT_MS = 180000;

let watching = false;
let startedAt = 0;
let watchStartedAt = 0;
let timer: number | undefined;

/**
 * 把「等待中 / 已恢复 / 等待超时」也落到慢日志。
 *
 * 提示本身做了去重，一轮重启只弹一条；但排查需要知道这一轮是被哪条请求触发的、
 * 等了多久、最后有没有恢复。事件与触发请求共用 traceId，管控台按 ID 一查就能串起来。
 */
function reportBackendEvent(
  eventType: NonNullable<ClientTimeoutReport['eventType']>,
  trigger: TriggerEvidence | undefined,
  waitedMs: number,
  detail: string
) {
  reportClientTimeout({
    traceId: trigger?.traceId || newClientTraceId(),
    uri: trigger?.uri || '/actuator/health',
    httpMethod: trigger?.httpMethod || 'GET',
    timeoutMs: trigger?.timeoutMs,
    elapsedMs: waitedMs,
    errorCode: trigger?.errorCode,
    message: trigger?.message,
    breakdown: trigger?.breakdown,
    ...browserEvidenceBase(),
    eventType,
    waitedMs,
    detail
  });
}

/** 单次探活：任何「后端自己的」HTTP 响应都算活着 */
async function probeAlive(): Promise<boolean> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);

  try {
    const response = await fetch(`${baseURL}/actuator/health`, {
      method: 'GET',
      signal: controller.signal,
      credentials: 'omit',
      cache: 'no-store'
    });

    // 401/403 = 鉴权拦住但进程活着；5xx 视为网关/后端未就绪
    return response.status === 200 || response.status === 401 || response.status === 403;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timeout);
  }
}

function stopWatching() {
  watching = false;
  if (timer !== undefined) {
    window.clearInterval(timer);
    timer = undefined;
  }
}

/** 正在显示的那条「等待中」提示（naive-ui 的 MessageReactive，用 destroy() 关掉） */
let activeNotice: { destroy: () => void } | null = null;

/** 收起「等待中」提示 */
function closeActiveNotice() {
  activeNotice?.destroy();
  activeNotice = null;
}

/** 两次探活之间的等待（第一次失败后给后端一个短缓冲，避免把一次抖动当成重启） */
function wait(ms: number) {
  return new Promise<void>(resolve => {
    window.setTimeout(resolve, ms);
  });
}

/**
 * 请求失败后确认后端状态。
 *
 * 返回 `alive`：后端进程仍在监听，这次失败只是接口慢/单次超时，
 * 不进入「等待重启」流程，避免每次超时都弹一条「未响应」再补一条「已恢复」；
 * 返回 `down`：连续两次探活都没通，才判定后端确实不在，显示等待提示。
 */
export async function watchBackendRecovery(trigger?: TriggerEvidence): Promise<'alive' | 'down'> {
  // 已有等待流程在跑，说明此前已经判定为 down；直接复用，不重复提示
  if (watching) return 'down';

  watching = true;
  watchStartedAt = Date.now();

  // 第一次探活：通 → 后端活着，本次只是超时，立即返回，不启动任何提示
  if (await probeAlive()) {
    watching = false;
    return 'alive';
  }

  // 第一次没通，隔 2s 再探一次：仍通说明刚才只是瞬时抖动，也不打扰用户
  await wait(PROBE_INTERVAL_MS);
  if (await probeAlive()) {
    watching = false;
    return 'alive';
  }

  startedAt = Date.now();

  // 先落证据再弹提示：上报失败会暂存本地，后端恢复后由 backend:ready 补报。
  reportBackendEvent(
    'BACKEND_DOWN',
    trigger,
    Date.now() - watchStartedAt,
    `连续 2 次 /actuator/health 探活失败（间隔 ${PROBE_INTERVAL_MS}ms），开始等待恢复`
  );

  // duration: 0 = 不自动消失，等探活有结论再收起（避免一句「等待中」3 秒后自己消失）
  activeNotice = window.$message?.warning('后台服务未响应，正在等待其启动/重启完成…', { duration: 0 }) ?? null;

  timer = window.setInterval(async () => {
    if (await probeAlive()) {
      const waitedMs = Date.now() - startedAt;
      reportBackendEvent('BACKEND_RECOVERED', trigger, waitedMs, '探活成功，收起等待提示');
      stopWatching();
      closeActiveNotice();
      window.$message?.success('后台服务已恢复，请重试当前操作（必要时刷新页面）', { duration: 4000 });
      window.dispatchEvent(new CustomEvent('backend:ready'));
      return;
    }

    if (Date.now() - startedAt > MAX_WAIT_MS) {
      const waitedMs = Date.now() - startedAt;
      reportBackendEvent('BACKEND_STILL_DOWN', trigger, waitedMs, '等待超过 3 分钟仍未就绪，提示人工排查');
      stopWatching();
      closeActiveNotice();
      window.$message?.error('后台仍未就绪（已等待 3 分钟），请确认后端进程与端口 8083 是否正常', { duration: 8000 });
    }
  }, PROBE_INTERVAL_MS);

  return 'down';
}
