/**
 * 20261106-chenweihua-个人日程数据源
 *
 * 依赖：@/service/api/oa/calendar、./useFlowEvents（区间格式化 / 区间类型）
 * 被依赖：views/_business/rili-calendar/index.vue
 * 约束：
 *  1. 与 useFlowEvents 相同的取消策略：区间一变立刻 abort 上一个在飞请求，
 *     任意时刻最多 1 个区间查询，避免快速翻月时请求堆积成超时；
 *  2. 增删改后重新拉当前区间（后端负责重复序列展开，前端不做本地插入，
 *     否则「重复日程只改一次发生」这类语义会与后端不一致）；
 *  3. 业务错误（HTTP 200 + code != 200）由 request 扁平封装收敛到 res.error，
 *     这里显式处理，让 UI 能说明失败原因。
 */
import { onScopeDispose, ref, watch } from 'vue';
import type { ComputedRef } from 'vue';
import {
  createCalendarEvent,
  deleteCalendarEvent,
  fetchCalendarEvents,
  updateCalendarEvent
} from '@/service/api/oa/calendar';
import type { CalendarEventSavePayload, PersonalCalendarEvent } from '@/service/api/oa/calendar';
import { formatRangeTime } from './useFlowEvents';
import type { FlowEventRange } from './useFlowEvents';

export function usePersonalEvents(range: ComputedRef<FlowEventRange>) {
  /** 当前窗口内的个人日程 */
  const events = ref<PersonalCalendarEvent[]>([]);
  /** 区间查询加载中 */
  const loading = ref(false);
  /** 加载失败文案 */
  const error = ref('');
  /** 写操作（新建 / 编辑 / 删除）进行中 */
  const saving = ref(false);

  let controller: AbortController | null = null;

  async function load(target: FlowEventRange) {
    controller?.abort();
    const own = new AbortController();
    controller = own;

    loading.value = true;
    error.value = '';
    try {
      const res = await fetchCalendarEvents(
        {
          startTime: formatRangeTime(target.start),
          endTime: formatRangeTime(target.end)
        },
        own.signal
      );
      if (controller !== own) return;

      if (res.error) {
        error.value = res.error.message || '日程加载失败';
        events.value = [];
        return;
      }
      events.value = (res.data || []) as PersonalCalendarEvent[];
    } catch (err) {
      if (controller !== own) return;
      error.value = err instanceof Error ? err.message : '日程加载失败';
      events.value = [];
    } finally {
      if (controller === own) loading.value = false;
    }
  }

  function refresh() {
    return load(range.value);
  }

  /** 新建日程；成功返回保存后的数据，失败抛错由调用方提示 */
  async function createEvent(payload: CalendarEventSavePayload): Promise<PersonalCalendarEvent> {
    saving.value = true;
    try {
      const res = await createCalendarEvent(payload);
      if (res.error || !res.data) {
        throw new Error(res.error?.message || '新建日程失败');
      }
      await refresh();
      return res.data;
    } finally {
      saving.value = false;
    }
  }

  /** 编辑日程（重复事件修改整个序列） */
  async function updateEvent(id: string, payload: CalendarEventSavePayload): Promise<PersonalCalendarEvent> {
    saving.value = true;
    try {
      const res = await updateCalendarEvent(id, payload);
      if (res.error || !res.data) {
        throw new Error(res.error?.message || '保存日程失败');
      }
      await refresh();
      return res.data;
    } finally {
      saving.value = false;
    }
  }

  /** 删除日程（重复事件删除整个序列） */
  async function removeEvent(id: string): Promise<void> {
    saving.value = true;
    try {
      const res = await deleteCalendarEvent(id);
      if (res.error) {
        throw new Error(res.error.message || '删除日程失败');
      }
      await refresh();
    } finally {
      saving.value = false;
    }
  }

  watch(
    () => `${range.value.start.getTime()}-${range.value.end.getTime()}`,
    () => {
      load(range.value);
    },
    { immediate: true }
  );

  onScopeDispose(() => {
    controller?.abort();
    controller = null;
  });

  return { events, loading, error, saving, refresh, createEvent, updateEvent, removeEvent };
}
