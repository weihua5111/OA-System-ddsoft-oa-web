/**
 * 指标在线动态监测 — 数据适配层 DS（传输与门面）
 *
 * 依赖：data/contract.ts（契约）、data/demoReaders.ts、data/demoWriters.ts、data/stream.ts
 * 被依赖：模块内全部视图，只经 DS.get(key, params) / DS.mutate(key, payload)
 * 约束：接口模式复用 OA 的 baseURL 与登录态，本层不自持 apiBase / token；
 *       读在接口失败时降级演示数据（后端未开工时模块仍可完整走通）；
 *       写不降级：服务端没写成功就不能回成功，界面必须显性报错；
 *       接口落地后删除 demo* 三文件与本层的降级分支即可。
 */
import { request } from '@/service/request';
import { getServiceBaseURL } from '@/utils/service';
import { getSessionToken } from '@/utils/auth/tokenStore';
import { errText } from '../utils';
import { PATHS, STREAM_PATH } from './contract';
import type {
  DsKey,
  DsMode,
  DsQuery,
  HealthInfo,
  ReadKey,
  ReadResult,
  WriteKey,
  WriteOutcomeMap,
  WritePayload
} from './contract';
import { readers } from './demoReaders';
import { writers } from './demoWriters';
import { ovr } from './demoState';
import { clearOverrides } from './overrides';
import { openStream } from './stream';
import type { StreamHandle, StreamTransport } from './stream';
import { REALTIME, round } from './demo';

/** 契约类型统一从本模块转出，视图层只需 import from './data/service' */
export * from './contract';

/* 运行状态 */

const LS_MODE = 'indicator.ds.mode';
const DEMO_LATENCY = 40;
const API_TIMEOUT = 8000;
const RECENT_LIMIT = 30;

/** 实时通道地址前缀（与请求层同一 baseURL，避免两套配置） */
const isHttpProxy = import.meta.env.DEV && import.meta.env.VITE_HTTP_PROXY === 'Y';
const { baseURL } = getServiceBaseURL(import.meta.env as Env.ImportMeta, isHttpProxy);

export interface RequestTrace {
  key: DsKey;
  mode: string;
  ms: number;
  ok: boolean;
  time: string;
  error?: string;
}

// 20261115-chenweihua：按用户口径「默认开、切换后走后台接口、和 partner 演示开关一样」——
// 开关开＝演示数据且默认开，拨关即切后台接口（接口态链路已打通、门禁已开）。演示数据保留不删，LS 记住上次选择。
/** 读数据源模式：隐私模式 / 策略禁用时 localStorage 会抛错，兜底同样回演示态，不能让模块 import 就崩 */
function readMode(): DsMode {
  try {
    return (window.localStorage.getItem(LS_MODE) as DsMode | null) ?? 'demo';
  } catch {
    return 'demo';
  }
}

const state = {
  mode: readMode(),
  fallback: false,
  /** 配置世代：切换数据源后，旧模式的在途请求不得再改降级状态 */
  gen: 0
};

const recent: RequestTrace[] = [];
const fallbackListeners = new Set<(on: boolean) => void>();

function now() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function setFallback(on: boolean) {
  if (state.fallback === on) return;
  state.fallback = on;
  fallbackListeners.forEach(fn => fn(on));
}

function record(key: DsKey, trace: { mode: string; t0: number; ok: boolean; error?: string }) {
  const entry: RequestTrace = {
    key,
    mode: trace.mode,
    ms: Date.now() - trace.t0,
    ok: trace.ok,
    time: now(),
    error: trace.error
  };
  recent.unshift(entry);
  if (recent.length > RECENT_LIMIT) recent.pop();
}

function delay(ms: number) {
  return new Promise<void>(resolve => {
    window.setTimeout(resolve, ms);
  });
}

/* 接口模式传输 */

async function apiRequest<T>(key: DsKey, params: object): Promise<T> {
  const def = PATHS[key];
  const args = params as Record<string, unknown>;
  // 路径可含多个占位符（如 /api/indicators/{id}/calibers/{cid}/versions）
  const url = def.p.replace(/\{(\w+)\}/g, (_, k: string) => encodeURIComponent(String(args[k] ?? '')));
  const isGet = def.m === 'GET';
  const res = await request<T>({
    url,
    method: def.m,
    timeout: API_TIMEOUT,
    skipGlobalError: true,
    params: isGet ? params : undefined,
    data: isGet ? undefined : params
  });
  if (res.error) throw new Error(res.error.message || '接口请求失败');
  if (res.data === null || res.data === undefined) throw new Error('接口返回空数据');
  return res.data;
}

/** 返回 null 表示接口失败、已降级；调用方据此走演示数据 */
async function tryApi<T>(key: DsKey, params: object, ctx: { t0: number; gen: number }): Promise<T | null> {
  try {
    const data = await apiRequest<T>(key, params);
    record(key, { mode: 'api', t0: ctx.t0, ok: true });
    if (ctx.gen === state.gen) setFallback(false);
    return data;
  } catch (err) {
    record(key, { mode: 'api→demo', t0: ctx.t0, ok: false, error: errText(err) });
    if (ctx.gen === state.gen) setFallback(true);
    return null;
  }
}

/** 演示态模拟推送：在副本上做轻微抖动，不污染演示源数据 */
function demoTick() {
  return REALTIME.map(item => {
    const drift = 1 + (Math.random() - 0.5) * 0.004;
    const curve = [...item.curve];
    const last = curve[curve.length - 1] ?? item.value;
    curve.push(round(last * drift, 4));
    return { ...item, value: round(item.value * drift, 4), curve: curve.slice(-24) };
  });
}

/* 对外 API */

async function get<K extends ReadKey>(key: K, params: DsQuery = {}): Promise<ReadResult[K]> {
  const t0 = Date.now();
  const gen = state.gen;
  if (state.mode === 'api') {
    const data = await tryApi<ReadResult[K]>(key, params, { t0, gen });
    if (data !== null) return data;
  }
  await delay(DEMO_LATENCY);
  try {
    const data = readers[key](params);
    record(key, { mode: 'demo', t0, ok: true });
    return data;
  } catch (err) {
    record(key, { mode: 'demo', t0, ok: false, error: errText(err) });
    throw err;
  }
}

/**
 * 写操作。
 *
 * 读操作在接口模式下允许降级到演示数据（后端未开工时页面仍可走通）；
 * 写操作不允许降级：服务端没写成功却回一个「成功」，用户会以为数据已入库，
 * 刷新后才发现丢了 —— 这是最典型的企业级数据一致性事故。
 * 因此 api 模式写失败一律抛错，由界面显性提示；演示态写才落到本地覆盖层。
 */
async function mutate<K extends WriteKey>(key: K, payload: WritePayload[K]): Promise<WriteOutcomeMap[K]> {
  const t0 = Date.now();
  if (state.mode === 'api') {
    try {
      const data = await apiRequest<WriteOutcomeMap[K]>(key, payload);
      record(key, { mode: 'api', t0, ok: true });
      setFallback(false);
      return data;
    } catch (err) {
      record(key, { mode: 'api', t0, ok: false, error: errText(err) });
      setFallback(true);
      throw new Error(`保存失败：${errText(err)}`, { cause: err });
    }
  }
  await delay(DEMO_LATENCY);
  try {
    const data = writers[key](payload);
    record(key, { mode: 'demo', t0, ok: true });
    return data;
  } catch (err) {
    record(key, { mode: 'demo', t0, ok: false, error: errText(err) });
    throw err;
  }
}

export interface ConnectionResult {
  ok: boolean;
  ms: number;
  message: string;
}

export const DS = {
  PATHS,
  get,
  mutate,
  /** 异常检测与归因（POST /api/analysis/anomaly，走统一 DS.get 的 demo/api 双态） */
  detectAnomaly(params: DsQuery = {}) {
    return get('anomalyDetect', params);
  },
  /**
   * 实时通道（规划文档 FE-P0-06）。
   * api 模式走 SSE，失败自动降级轮询；demo 模式走可关闭的模拟推送。
   * 返回的 handle 必须 close()，否则定时器与连接会泄漏。
   */
  stream(
    key: string,
    handler: (event: { type: string; key: string; payload: unknown; at: string }) => void,
    options?: {
      demo?: () => unknown;
      poll?: () => Promise<unknown>;
      onTransport?: (transport: StreamTransport) => void;
    }
  ): StreamHandle {
    if (state.mode === 'api') {
      return openStream({
        key,
        url: `${baseURL}${STREAM_PATH}?key=${encodeURIComponent(key)}`,
        token: getSessionToken(),
        handler,
        poll: options?.poll,
        onTransport: options?.onTransport
      });
    }
    return openStream({
      key,
      url: '',
      handler,
      demo: options?.demo ?? (() => demoTick()),
      onTransport: options?.onTransport
    });
  },
  get mode(): DsMode {
    return state.mode;
  },
  get fallback() {
    return state.fallback;
  },
  get favorites(): string[] {
    return ovr.favorites;
  },
  get hints(): Record<string, string> {
    return ovr.hints;
  },
  get recent(): RequestTrace[] {
    return recent;
  },
  isFavorite(id: string) {
    return ovr.favorites.includes(id);
  },
  hintOf(id: string) {
    return ovr.hints[id] ?? '';
  },
  setMode(mode: DsMode) {
    state.gen += 1;
    state.mode = mode;
    try {
      window.localStorage.setItem(LS_MODE, mode);
    } catch {
      /* 隐私模式写不进去：本次会话内仍生效，只是刷新后回到默认 */
    }
    setFallback(false);
  },
  onFallbackChange(fn: (on: boolean) => void) {
    fallbackListeners.add(fn);
    return () => {
      fallbackListeners.delete(fn);
    };
  },
  async testConnection(): Promise<ConnectionResult> {
    const t0 = Date.now();
    try {
      const info = await apiRequest<HealthInfo>('health', {});
      const ms = Date.now() - t0;
      return { ok: info.ok, ms, message: `连接成功（${ms}ms）` };
    } catch (err) {
      const ms = Date.now() - t0;
      return { ok: false, ms, message: `连接失败：${errText(err)}` };
    }
  },
  resetDemo() {
    clearOverrides();
    window.location.reload();
  }
};
