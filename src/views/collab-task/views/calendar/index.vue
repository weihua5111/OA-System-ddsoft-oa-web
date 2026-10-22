<script setup lang="ts">
/**
 * 日历视图（§6.3.6 月/周/日三模式）
 * 复用项目已安装 @fullcalendar/vue3（避免新增依赖，§13.1）；
 * 任务块展示在计划时间上；点击跳转详情；拖拽调整日期。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NCard, useMessage } from 'naive-ui';
import FullCalendar from '@fullcalendar/vue3';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin, { type EventDropArg } from '@fullcalendar/interaction';
import type { CalendarOptions } from '@fullcalendar/core';
import { fetchViewList, updateTask } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { useAuthStore } from '@/store/modules/auth';
import type { Task } from '@/types/api/collab-task';
import { PRIORITY_COLOR } from '@/types/api/collab-task';

defineOptions({ name: 'CollabTaskViewsCalendar' });

const router = useRouter();
const store = useCollabTaskStore();
const authStore = useAuthStore();
const message = useMessage();
const tasks = ref<Task[]>([]);

async function load() {
  tasks.value = (await fetchViewList({ pageSize: 200 })).data;
}
onMounted(load);
watch(() => store.version, load);

/**
 * 20261022-chenweihua：日历可见性——仅当当前用户为任务负责人/参与人/抄送人/监控人之一时可见，
 * 监控人字段（monitorIds）后续由业务定义；userId 统一转字符串比对，规避类型差异。
 */
function isVisibleToMe(t: Task): boolean {
  const me = String(authStore.userInfo?.user?.userId ?? '');
  if (!me) return false;
  return (
    String(t.assigneeId) === me ||
    (t.participantIds || []).map(String).includes(me) ||
    (t.ccIds || []).map(String).includes(me) ||
    (t.monitorIds || []).map(String).includes(me)
  );
}

/** FullCalendar 事件（按优先级着色；仅取有计划区间且当前用户可见的任务） */
const events = computed(() =>
  tasks.value
    .filter(t => (t.planStart || t.planEnd) && isVisibleToMe(t))
    .map(t => ({
      id: t.id,
      title: t.title,
      start: t.planStart || t.planEnd,
      end: t.planEnd ? addDay(t.planEnd) : undefined,
      backgroundColor: PRIORITY_COLOR[t.priority],
      borderColor: PRIORITY_COLOR[t.priority],
      textColor: '#fff',
      extendedProps: { code: t.code }
    }))
);

/** 截止日期作为 end 需 +1 天（FC 半开区间） */
function addDay(dateStr: string): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

function onEventClick(info: { event: { id: string } }) {
  store.visit({ id: info.event.id, title: '日历任务' });
  router.push({ name: 'collab-task_report_detail', params: { id: info.event.id } });
}

/** 拖拽改期 → 更新任务计划时间 */
async function onEventDrop(info: EventDropArg) {
  const id = info.event.id;
  const start = info.event.startStr.slice(0, 10);
  // FC end 为半开区间，回退一天得到实际截止日
  const end = info.event.endStr
    ? new Date(new Date(info.event.endStr).getTime() - 86400000).toISOString().slice(0, 10)
    : start;
  await updateTask(id, { planStart: start, planEnd: end }, '日历拖拽调整日期');
  message.success('已调整任务日期');
  store.bump();
  load();
}

/**
 * FullCalendar 配置（经 options 整体传入，与项目内 MeetingList 等可用页面保持一致；
 * 避免插件在 props 单独传入时被重复初始化导致 "viewType '' is not available"）
 */
const calendarOptions = computed<CalendarOptions>(() => ({
  plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin],
  initialView: 'dayGridMonth',
  headerToolbar: { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay' },
  events: events.value,
  locale: 'zh-cn',
  editable: true,
  selectable: true,
  height: 'auto'
}));
</script>

<template>
  <NCard size="small" :bordered="true">
    <FullCalendar :options="calendarOptions" @eventClick="onEventClick" @eventDrop="onEventDrop" />
  </NCard>
</template>
