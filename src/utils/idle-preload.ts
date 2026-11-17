/**
 * 全局「真闲」预加载调度器。
 *
 * 目标：把散落在各处的「闲时暖机」（设计器 / RevoGrid / 预览宿主 / IM 面板）统一收口，
 * 并在真正空闲时，分批预热全部懒加载路由组件 + 少数最重的第三方库 chunk，
 * 让用户点到任何页面时都几乎秒开。IM 悬浮球「点了好久才弹出」就是这类问题的一个缩影。
 *
 * 「真闲」与以往只用 requestIdleCallback 不同，需同时满足：
 *   1. 主线程空闲（requestIdleCallback 回调内）；
 *   2. 无进行中的业务请求（@sa/axios 拦截器维护的计数为 0）；
 *   3. 用户持续无交互达 IDLE_AFTER_MS；
 *   4. 省流模式未开启、页面可见、不在设计器编辑/预览路径。
 * 任何一条不满足即让路暂停，绝不与正在使用的功能或并发请求抢带宽。
 *
 * 限流：同时进行中的任务不超过 MAX_INFLIGHT，避免一次空闲把 493 个 chunk 全打出去。
 */
import { getPendingRequestCount } from '@sa/axios';
import { preloadDesignerModule } from '@/utils/preload';
import { ensureRevoGrid } from '@/utils/revogrid';
import { requestFilePreviewHost } from '@/components/file-viewer/host-bootstrap';
import { views } from '@/router/elegant/imports';

/** 判定「真闲」所需的用户交互静默时长（毫秒） */
const IDLE_AFTER_MS = 5000;
/** 登录后重型暖机（设计器 / RevoGrid / 预览宿主）的延迟，与原 scheduleIdle*Warmup 的 12s 口径一致 */
const HEAVY_WARMUP_DELAY_MS = 12000;
/** 同时进行中的预加载任务上限：既不瞬间打满全部 chunk 请求，也留出并发余量 */
const MAX_INFLIGHT = 3;

interface IdleTask {
  /** 最早可执行时间戳（Date.now() 毫秒），实现「登录后延迟 N 秒再暖」 */
  readyAt: number;
  run: () => Promise<void>;
}

/** 是否已启动（保证只初始化一次） */
let started = false;
const tasks: IdleTask[] = [];
let inflight = 0;
let lastUserInteractionAt = 0;

type IdleDeadlineLike = { timeRemaining: () => number; didTimeout: boolean };

/** 用 requestIdleCallback 排一次调度；不支持的环境退回 setTimeout */
function requestIdle(cb: (deadline: IdleDeadlineLike) => void): void {
  const win = window as unknown as {
    requestIdleCallback?: (cb: (deadline: IdleDeadlineLike) => void, opts?: { timeout?: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(cb, { timeout: 2000 });
  } else {
    setTimeout(() => cb({ timeRemaining: () => 50, didTimeout: true }), 500);
  }
}

/** 监听用户交互，刷新「最近一次交互」时间戳（静默判定的依据） */
function bindInteractionListeners(): void {
  const mark = () => {
    lastUserInteractionAt = Date.now();
  };
  // capture + passive：最早捕获、不干扰业务事件，也不阻塞滚动
  const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
  events.forEach(type => window.addEventListener(type, mark, { passive: true, capture: true }));
}

/** 是否满足「真闲」的全部条件 */
function isTrulyIdle(): boolean {
  if (document.visibilityState !== 'visible') return false;
  if (getPendingRequestCount() !== 0) return false;
  if (Date.now() - lastUserInteractionAt < IDLE_AFTER_MS) return false;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return false;
  const path = window.location.pathname || '';
  if (path.startsWith('/design/editor') || path.startsWith('/design/preview')) return false;
  return true;
}

/** 取出队列里最早可执行的任务（未到 readyAt 的留在队列，靠 requestIdle 的 timeout 兜底唤醒） */
function popNextReadyTask(): IdleTask | undefined {
  const now = Date.now();
  for (let i = 0; i < tasks.length; i += 1) {
    if (tasks[i].readyAt <= now) {
      return tasks.splice(i, 1)[0];
    }
  }
  return undefined;
}

/** 启动单个任务：占用一个并发名额，完成后释放并排下一轮 */
function launchTask(task: IdleTask): void {
  inflight += 1;
  task
    .run()
    .catch(() => {})
    .finally(() => {
      inflight -= 1;
      requestIdle(drain);
    });
}

/** 单个空闲片：尽量启动任务，直到并发打满或没有可执行任务 */
function drain(): void {
  if (!isTrulyIdle()) {
    requestIdle(drain);
    return;
  }
  while (inflight < MAX_INFLIGHT) {
    const task = popNextReadyTask();
    if (!task) break;
    launchTask(task);
  }
  if (tasks.length > 0) requestIdle(drain);
}

/** 注册一个预加载任务（供 startIdleScheduler 内部组装清单使用） */
function registerTask(run: () => Promise<void>, minDelayMs = 0): void {
  tasks.push({ readyAt: Date.now() + minDelayMs, run });
}

/**
 * 登录后启动一次：绑定交互监听、组装全部预加载任务、开始调度。
 * 幂等，重复调用无副作用。
 */
export function startIdleScheduler(): void {
  if (started || typeof window === 'undefined') return;
  started = true;

  lastUserInteractionAt = Date.now();
  bindInteractionListeners();

  // ── 1. 重型暖机（排前，12s 后 ready 即优先执行，保持原「登录后延时暖」语义）──
  // 设计器：先拉 vue chunk + 插件注册，再拉 fabric extension（与原 runIdleWarmBatches 顺序一致）
  registerTask(async () => {
    await preloadDesignerModule({ immediate: true });
    const { preloadDesignModules } = await import('@/router/guard/design');
    preloadDesignModules();
  }, HEAVY_WARMUP_DELAY_MS);
  // RevoGrid 表格内核（部门管理等页面）
  registerTask(() => ensureRevoGrid().then(() => {}), HEAVY_WARMUP_DELAY_MS);
  // 文件预览宿主（打开附件/文件列表相关页面需要）
  registerTask(() => {
    requestFilePreviewHost();
    return Promise.resolve();
  }, HEAVY_WARMUP_DELAY_MS);
  // IM 全屏消息面板（悬浮球点击目标）
  registerTask(() => import('@/views/_business/im/im/components/ImFloatChatModal.vue').then(() => {}));

  // ── 2. 少数最重的第三方库补充清单（其余大库由下方路由组件预热间接覆盖）──
  registerTask(() => import('echarts').then(() => {}));
  registerTask(() => import('@tiptap/vue-3').then(() => {}));

  // ── 3. 全部懒加载路由组件（约 493 个，逐个预热，命中后进入页面秒开）──
  // views 类型是「同步组件 | 懒加载函数」，但 elegant 生成的 views 实际全部是 () => import(...)，
  // 用 typeof === 'function' 过滤后断言为懒加载函数类型（运行时安全，仅类型窄化）。
  const lazyLoaders = Object.values(views).filter(view => typeof view === 'function') as Array<() => Promise<unknown>>;
  lazyLoaders.forEach(loader => {
    registerTask(() => loader().then(() => {}));
  });

  requestIdle(drain);
}
