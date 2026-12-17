/**
 * 全局「真闲」预加载调度器。
 *
 * 目标：把散落在各处的「闲时暖机」（设计器 / RevoGrid / 预览宿主 / IM 面板）统一收口，
 * 并在真正空闲时分批预热「当前用户菜单里的路由组件」+ 少数最重的第三方库 chunk，
 * 让用户点到菜单页面时几乎秒开。IM 悬浮球「点了好久才弹出」就是这类问题的一个缩影。
 *
 * 20261120-chenweihua：预热范围从「全部 493 个懒加载路由」收敛为「用户菜单可见的路由」。
 * 原因：全量预热意味着每次登录后都要在后台下载几十 MB 的页面 chunk（dist 里 JS 合计约 56MB），
 * 与用户真正点击的页面、接口请求抢同一批 HTTP 连接与带宽——这恰恰是「登录后第一次访问仍然慢」
 * 的直接来源；而绝大多数用户一次会话只看几个菜单页面，其余 chunk 纯属白下载，
 * 还会把大量页面模块常驻内存。菜单路由是用户真实会点的集合（通常十几到几十个），
 * 既保住了「点到就秒开」，又不会把带宽吃光；菜单以外的页面仍由 hover / 视口预取兜底
 * （见 src/router/preload.ts）。
 *
 * 「真闲」与以往只用 requestIdleCallback 不同，需同时满足：
 *   1. 主线程空闲（requestIdleCallback 回调内）；
 *   2. 无进行中的业务请求（@sa/axios 拦截器维护的计数为 0）；
 *   3. 用户持续无交互达 IDLE_AFTER_MS；
 *   4. 省流模式未开启、页面可见、不在设计器编辑/预览路径。
 * 任何一条不满足即让路暂停，绝不与正在使用的功能或并发请求抢带宽。
 *
 * 限流：同时进行中的任务不超过 MAX_INFLIGHT，避免一次空闲把整批 chunk 全打出去。
 */
import { getPendingRequestCount } from '@sa/axios';
import { ensureRevoGrid } from '@/utils/revogrid';
import {
  enterWarmWindow,
  isDeviceWorthyOfPreload,
  isPreloadDisabledByUrl,
  isWarmBudgetExhausted,
  leaveWarmWindow,
  startWarmByteMeter
} from '@/utils/preload-policy';
import { requestFilePreviewHost } from '@/components/file-viewer/host-bootstrap';
import { isStudioPreviewPathname } from '@/views/studio/route';

/** 判定「真闲」所需的用户交互静默时长（毫秒） */
const IDLE_AFTER_MS = 5000;
/** 登录后重型暖机（设计器 / RevoGrid / 预览宿主）的延迟：让菜单路由预热先跑完，不与首访页面抢带宽 */
const HEAVY_WARMUP_DELAY_MS = 20000;
/** 同时进行中的预加载任务上限：留出并发余量给真实点击的页面 */
const MAX_INFLIGHT = 2;
/**
 * 20261214：单次会话最多预热多少个菜单路由。
 *
 * 原来是把菜单里**全部**可见路由都排进队列（通常十几到几十个），实测这些 chunk 在首屏之后
 * 持续占用连接与主线程；用户一次会话真正会点的通常只有几个。取 topN 之后，
 * 排在后面的菜单页仍由 hover / 视口预取兜底（src/router/preload.ts），体验不降。
 */
const WARM_TOP_N = 12;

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
  // 20261214：路径早已从 /design/* 改名为 /studio/*，这里原先只挡了旧前缀，
  // 于是 Studio 编辑器/预览深链会被当成普通页面持续预热（实测预览页首屏后仍在拉 hr/recruit 等无关路由 chunk）。
  if (path.startsWith('/design/editor') || path.startsWith('/design/preview')) return false;
  if (path.startsWith('/studio/editor') || path.startsWith('/studio/preview')) return false;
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
  // 20261214：只有任务执行期间发起的资源才计入字节预算（见 preload-policy 的 warmWindows）
  enterWarmWindow();
  task
    .run()
    .catch(() => {})
    .finally(() => {
      leaveWarmWindow();
      inflight -= 1;
      requestIdle(drain);
    });
}

/** 单个空闲片：尽量启动任务，直到并发打满或没有可执行任务 */
function drain(): void {
  // 20261214：字节预算用尽即收工。必须在这里直接清空队列并不再重排 ——
  // 否则 requestIdle 会一直空转到会话结束，白占一个空闲回调。
  if (isWarmBudgetExhausted()) {
    if (tasks.length > 0) {
      console.info(`[预热] 字节预算已用尽，放弃剩余 ${tasks.length} 个预热任务`);
      tasks.length = 0;
    }
    return;
  }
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
  // 20261214：只读预览深链是「发给别人看的一屏」，不需要任何暖机。
  // 这里直接不启动（而不是启动后靠 isTrulyIdle 一直空转重排），省掉监听与调度本身的开销。
  if (isStudioPreviewPathname(window.location.pathname || '')) return;
  // 20261214：?preload=off 显式关闭；设备/连接不达标（核数、内存、省流、2g/3g、高 RTT）同样完全不预热。
  // 两条都是「直接不启动」，不靠 isTrulyIdle 空转 —— 空转本身也要占空闲回调。
  if (isPreloadDisabledByUrl()) return;
  if (!isDeviceWorthyOfPreload()) return;
  started = true;

  // 字节预算从这里开始计量：只有预热启动之后发起的资源才算预热开销。
  startWarmByteMeter();

  lastUserInteractionAt = Date.now();
  bindInteractionListeners();

  // ── 1. 重型暖机（排前，12s 后 ready 即优先执行，保持原「登录后延时暖」语义）──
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
  // 改为预热按需入口：直接 import('echarts') 会把完整包拖下来，抵消图表页的按需收益
  registerTask(() => import('@/utils/echarts').then(() => {}));
  registerTask(() => import('@tiptap/vue-3').then(() => {}));

  // ── 3. 当前用户菜单里的路由组件（见文件头 20261120 说明：不再全量预热 493 个路由）──
  registerTask(() => warmMenuRoutes(0));

  requestIdle(drain);
}

/**
 * 预热「用户菜单可见路由」的懒加载组件。
 *
 * 为什么按菜单而不是按 views 全量表：views 里是全部 493 个页面，其中大部分与当前用户无关，
 * 全量预热等于每次登录都在后台拉几十 MB；菜单才是这个账号真实会点的集合。
 *
 * 取数链路：菜单项的 key 即路由 name（App.Global.Menu 类型注释已明确），
 * 因此直接用 router.getRoutes() 按 name 命中路由记录，取 components.default 的懒加载函数。
 *
 * 容错：菜单尚未就绪（登录后菜单接口还没回来）时本轮拿不到数据，
 * 隔 5s 重试，最多 3 次；仍为空则放弃——hover / 视口预取仍会兜底，不影响任何功能。
 *
 * @param attempt 已重试次数
 */
async function warmMenuRoutes(attempt: number): Promise<void> {
  try {
    const [{ useRouteStore }, { getVueRouter }] = await Promise.all([
      import('@/store/modules/route'),
      import('@/router')
    ]);

    // 递归收集菜单树里的全部路由 name（分组节点也收，命中不到路由记录时自然被跳过）
    const menuRouteNames = new Set<string>();
    const topLevelMenuNames = new Set<string>();
    const collectNames = (items: App.Global.Menu[], topLevel = true) => {
      items.forEach(item => {
        menuRouteNames.add(item.key);
        if (topLevel) topLevelMenuNames.add(item.key);
        if (item.children?.length) collectNames(item.children, false);
      });
    };
    collectNames(useRouteStore().menus);

    const loaders = new Map<string, () => Promise<unknown>>();
    const currentRouteName = getVueRouter().currentRoute.value.name;
    // 显式声明记录形状：getVueRouter() 的返回类型在存量配置下推不出回调参数，避免 implicit any
    const routeRecords = getVueRouter().getRoutes() as unknown as Array<{
      name?: string | symbol;
      components?: Record<string, unknown>;
    }>;
    routeRecords.forEach(record => {
      if (typeof record.name !== 'string' || !menuRouteNames.has(record.name)) return;
      const component = record.components?.default;
      // 只预热真正的懒加载组件；同步组件（如公共壳子）早已随入口加载，无需重复
      if (typeof component === 'function') loaders.set(record.name, component as () => Promise<unknown>);
    });

    if (loaders.size === 0) {
      if (attempt < 3) registerTask(() => warmMenuRoutes(attempt + 1), 5000);
      return;
    }

    // 用户当前所在页与默认首页优先，其次一级菜单，其余排最后；每个页面单独成任务，随时给用户操作让路
    const warmPriority = (name: string): number => {
      if (name === currentRouteName || name === 'wecom-workbench') return 0;
      return topLevelMenuNames.has(name) ? 1 : 2;
    };
    // 20261214：只取前 WARM_TOP_N 个。菜单里其余路由仍由 hover / 视口预取兜底。
    const ordered = [...loaders].sort((a, b) => warmPriority(a[0]) - warmPriority(b[0]));
    const picked = ordered.slice(0, WARM_TOP_N);
    picked.forEach(([, loader]) => registerTask(() => loader().then(() => {})));
    console.info(`[预热] 菜单路由候选 ${loaders.size} 个，本次预热 ${picked.length} 个（上限 ${WARM_TOP_N}）`);
  } catch {
    // 路由/菜单尚未初始化：静默放弃本次预热
  }
}
