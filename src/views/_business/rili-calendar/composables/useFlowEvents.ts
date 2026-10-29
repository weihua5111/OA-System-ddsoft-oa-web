/**
 * 20261026-chenweihua-腾讯日历「日程管理」复刻页的流程实例数据源
 *
 * 依赖：@/service/api/workflow/flowCalendar、../utils/flowEvents
 * 被依赖：index.vue（把 events 传给 MonthCalendar / TimeGridCalendar）
 * 约束：
 *  1. 可见范围变化才重新拉取，且区间一变立刻 abort 上一个在飞请求（见 load 里的
 *     controller）—— 既保证旧数据不会覆盖新月份，也避免快速翻月时请求在浏览器
 *     连接池里排队被 axios 判成超时；组件卸载同样要取消；
 *  2. 后端把所有 Number 序列化成字符串，状态字段必须先归一化成数字再比较。
 */
import { onScopeDispose, ref, watch } from 'vue';
import type { ComputedRef } from 'vue';
import { fetchFlowCalendarInstances } from '@/service/api/workflow/flowCalendar';
import type { FlowCalendarInstance } from '@/service/api/workflow/flowCalendar';
import { parseLocalTime } from '../utils/flowEvents';
import type { FlowCalendarEvent, FlowEventState } from '../utils/flowEvents';

/** 日历要展示的时间区间 */
export interface FlowEventRange {
  start: Date;
  end: Date;
}

/** 实例状态：终态（已完成 / 已退回 / 已作废） */
const FINISHED_STATUS = new Set([3, 9, 99]);

/**
 * 把后端可能序列化成字符串的数字归一化成 number
 *
 * @param value 后端返回的值
 * @param fallback 取不到时的默认值
 */
function toNumber(value: number | string | undefined | null, fallback: number): number {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? fallback : parsed;
}

/**
 * 判定流程实例在日历上的状态
 *
 * @param status 实例状态：1-进行中 2-已挂起 3-已完成 9-已退回 99-已作废
 * @param timeOutStatus 超时状态：0-未超时 1-即将超时（预警） 2-已超时
 * @returns running（绿）/ warning（橙）/ done（灰）
 *
 * 20261026-chenweihua：判定顺序是「先终态、再超时、最后进行中」。
 * 终态优先是因为已办结的实例即使残留了超时标记，它在日历上也不该再显示成橙色。
 */
export function resolveFlowState(status: number, timeOutStatus: number): FlowEventState {
  if (FINISHED_STATUS.has(status)) return 'done';
  if (timeOutStatus >= 1) return 'warning';
  return 'running';
}

/** 后端条目 → 日历事件 */
function toCalendarEvent(item: FlowCalendarInstance, now: Date): FlowCalendarEvent | null {
  const start = parseLocalTime(item.startTime);
  if (!start) return null;

  const end = parseLocalTime(item.endTime);
  const status = toNumber(item.status, 1);
  const timeOutStatus = toNumber(item.timeOutStatus, 0);

  return {
    instId: item.instId,
    title: item.title || item.stepName || item.sn || '流程实例',
    sn: item.sn || '',
    starterName: item.starterName || '',
    curhandler: item.curhandler || '',
    stepName: item.stepName || '',
    start,
    end,
    // 进行中的实例没有审核结束时间，色条延伸到当前时刻
    effectiveEnd: end && end.getTime() > start.getTime() ? end : now,
    state: resolveFlowState(status, timeOutStatus),
    taskId: item.taskId || '',
    formId: item.formId || '',
    procKey: item.procKey || ''
  };
}

/**
 * 拉取并维护日历上的流程实例
 *
 * @param range 当前可见的时间区间（随视图模式与翻页变化）
 */
export function useFlowEvents(range: ComputedRef<FlowEventRange>) {
  /** 日历上的流程实例 */
  const events = ref<FlowCalendarEvent[]>([]);
  /** 加载中 */
  const loading = ref(false);
  /** 加载失败时的错误文案 */
  const error = ref('');

  /**
   * 当前在飞请求的取消控制器（null = 没有在飞请求）
   *
   * 20261029-chenweihua-修「GET /workflow/task/calendar -> timeout of 10000ms exceeded」：
   * 原实现只靠请求序号丢弃过期响应，请求本身照样在浏览器里跑完。连点翻月时
   * 实测同一时刻能攒到 20 个在飞日历请求，而同源 HTTP/1.1 连接上限只有 6 条，
   * 多出来的全在浏览器连接池里排队 —— 而 axios 的 10s 超时是 XHR 原生计时，
   * 从 send() 起算、把排队等待也计入，于是队列尾部成批 abort 成 timeout。
   * 这也解释了「服务端日志里每条日历请求都只要几百毫秒，用户却看到超时」：
   * 慢的是排队，不是后端，而且被 abort 的请求根本没打到后端。
   * 现在区间一变（或组件卸载）先 abort 上一个，任意时刻最多 1 个在飞请求。
   */
  let controller: AbortController | null = null;

  /** 拉取指定区间的流程实例 */
  async function load(target: FlowEventRange) {
    // 区间已经变了：上一个请求的结果再回来也没人要么就是脏数据，直接掐掉腾出连接
    controller?.abort();
    const own = new AbortController();
    controller = own;

    loading.value = true;
    error.value = '';
    try {
      const res = await fetchFlowCalendarInstances(
        {
          startTime: formatRangeTime(target.start),
          endTime: formatRangeTime(target.end)
        },
        own.signal
      );
      // 已被更新的请求取代（含被自己 abort 的情况）：不写数据、不写错误、不关 loading
      if (controller !== own) return;

      // 扁平封装（createFlatRequest）把超时/断网这类传输失败收敛成了 { data: null, error } 而非抛异常，
      // 只看 catch 会把它当成「这个月没有流程」画成空白。这里显式认下来，让 UI 说真话。
      if (res.error) {
        error.value = res.error.message || '流程实例加载失败';
        events.value = [];
        return;
      }

      const now = new Date();
      // 显式标注 item 类型：request 的扁平封装把 data 收敛成了 any，不标注会报隐式 any
      const list = ((res.data || []) as FlowCalendarInstance[])
        .map((item: FlowCalendarInstance) => toCalendarEvent(item, now))
        .filter((item): item is FlowCalendarEvent => Boolean(item));
      events.value = list;
    } catch (err) {
      if (controller !== own) return;
      error.value = err instanceof Error ? err.message : '流程实例加载失败';
      events.value = [];
    } finally {
      // 只有「还是当前这次请求」才允许收尾，否则会把新请求的 loading 关掉
      if (controller === own) {
        loading.value = false;
      }
    }
  }

  /** 手动刷新当前区间 */
  function refresh() {
    return load(range.value);
  }

  watch(
    () => `${range.value.start.getTime()}-${range.value.end.getTime()}`,
    () => {
      load(range.value);
    },
    { immediate: true }
  );

  // 组件销毁（路由切走、wecom 待办子 Tab 卸载）时不要在后台留一个没人要结果的请求
  onScopeDispose(() => {
    controller?.abort();
    controller = null;
  });

  return { events, loading, error, refresh };
}

/** 把 Date 格式化成后端要的 "yyyy-MM-dd HH:mm:ss"（本地时区） */
export function formatRangeTime(date: Date): string {
  const pad = (n: number) => `${n}`.padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

/** 供其它组件复用的：把区间写进查询参数 */
export function toQueryRange(range: FlowEventRange): { startTime: string; endTime: string } {
  return { startTime: formatRangeTime(range.start), endTime: formatRangeTime(range.end) };
}
