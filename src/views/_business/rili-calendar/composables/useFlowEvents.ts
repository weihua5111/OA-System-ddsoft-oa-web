/**
 * 20261026-chenweihua-腾讯日历「日程管理」复刻页的流程实例数据源
 *
 * 依赖：@/service/api/workflow/flowCalendar、../utils/flowEvents
 * 被依赖：index.vue（把 events 传给 MonthCalendar / TimeGridCalendar）
 * 约束：
 *  1. 可见范围变化才重新拉取，且用序号丢弃过期响应 —— 用户快速翻月时，
 *     先发的请求可能后到，晚到的旧数据会把新月份的内容覆盖掉；
 *  2. 后端把所有 Number 序列化成字符串，状态字段必须先归一化成数字再比较。
 */
import { ref, watch } from 'vue';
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

  /** 请求序号：只有最后一次发起的请求才允许写回数据 */
  let requestSeq = 0;

  /** 拉取指定区间的流程实例 */
  async function load(target: FlowEventRange) {
    requestSeq += 1;
    const seq = requestSeq;
    loading.value = true;
    error.value = '';
    try {
      const res = await fetchFlowCalendarInstances({
        startTime: formatRangeTime(target.start),
        endTime: formatRangeTime(target.end)
      });
      // 过期响应直接丢弃：晚到的旧数据会把新月份的内容覆盖掉
      if (seq !== requestSeq) return;

      const now = new Date();
      // 显式标注 item 类型：request 的扁平封装把 data 收敛成了 any，不标注会报隐式 any
      const list = ((res.data || []) as FlowCalendarInstance[])
        .map((item: FlowCalendarInstance) => toCalendarEvent(item, now))
        .filter((item): item is FlowCalendarEvent => Boolean(item));
      events.value = list;
    } catch (err) {
      if (seq !== requestSeq) return;
      error.value = err instanceof Error ? err.message : '流程实例加载失败';
      events.value = [];
    } finally {
      if (seq === requestSeq) {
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
