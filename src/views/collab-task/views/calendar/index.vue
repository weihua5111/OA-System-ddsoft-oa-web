<script setup lang="ts">
/**
 * 日历视图（§6.3.6 月/周/日三模式）
 * 复用项目已安装 @fullcalendar/vue3（避免新增依赖，§13.1）；
 * 任务块展示在计划时间上；点击跳转详情；拖拽调整日期。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NCard, NSpace, NSpin, NText, useMessage } from 'naive-ui';
import FullCalendar from '@fullcalendar/vue3';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin, { type EventResizeDoneArg } from '@fullcalendar/interaction';
import type { CalendarOptions, DateSelectArg, EventDropArg } from '@fullcalendar/core';
import { fetchViewList, updateTask } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { useAuthStore } from '@/store/modules/auth';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import type { Task } from '@/types/api/collab-task';
import { PRIORITY_COLOR } from '@/types/api/collab-task';
import TaskFormDrawer from '@/views/collab-task/components/TaskFormDrawer.vue';

defineOptions({ name: 'CollabTaskViewsCalendar' });

const router = useRouter();
const store = useCollabTaskStore();
const authStore = useAuthStore();
const message = useMessage();
const { can } = usePerms();
const tasks = ref<Task[]>([]);
const loading = ref(false);
/** 单页上限 200：达到上限时明示，避免误以为看到了全部任务 */
const truncated = ref(false);

async function load() {
  loading.value = true;
  try {
    tasks.value = (await fetchViewList({ pageSize: 200 })).data;
    truncated.value = tasks.value.length >= 200;
  } catch (e) {
    message.error(e instanceof Error ? `日历加载失败：${e.message}` : '日历加载失败，请稍后重试');
  } finally {
    loading.value = false;
  }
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

function onEventClick(info: { event: { id: string; title: string } }) {
  const title = tasks.value.find(t => t.id === info.event.id)?.title || info.event.title;
  store.visit({ id: info.event.id, title });
  router.push({ name: 'collab-task_report_detail', params: { id: info.event.id } });
}

/**
 * 拖拽改期 / 拉伸改工期共用落库逻辑。
 * 20261115-chenweihua 失败必须 info.revert()：否则日历停在一个后端没保存的日期上，
 * 刷新后「改期静默丢失」。拉伸（resize）此前没有处理器，同样在这里接住。
 */
async function persistDateChange(info: EventDropArg | EventResizeDoneArg) {
  if (!can('task:update')) {
    info.revert();
    message.warning('无任务编辑权限，无法调整日期');
    return;
  }
  const id = info.event.id;
  const start = info.event.startStr.slice(0, 10);
  // FC end 为半开区间，回退一天得到实际截止日
  const end = info.event.endStr
    ? new Date(new Date(info.event.endStr).getTime() - 86400000).toISOString().slice(0, 10)
    : start;
  try {
    await updateTask(id, { planStart: start, planEnd: end }, '日历调整日期');
    message.success('已调整任务日期');
    store.bump();
    load();
  } catch (e) {
    info.revert();
    message.error(e instanceof Error ? `调整失败：${e.message}` : '调整失败，已恢复原日期');
  }
}

function onEventDrop(info: EventDropArg) {
  return persistDateChange(info);
}

function onEventResize(info: EventResizeDoneArg) {
  return persistDateChange(info);
}

/** 框选日期 → 新建任务并预填计划区间 */
const showForm = ref(false);
const presetDates = ref<{ start: string; end: string } | null>(null);

function onSelectRange(info: DateSelectArg) {
  if (!can('task:create')) {
    message.warning('无任务新建权限');
    return;
  }
  const start = info.startStr.slice(0, 10);
  const end = info.endStr ? new Date(new Date(info.endStr).getTime() - 86400000).toISOString().slice(0, 10) : start;
  presetDates.value = { start, end: end < start ? start : end };
  showForm.value = true;
}

function onTaskSaved() {
  showForm.value = false;
  store.bump();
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
    <template #header>
      <NSpace align="center" justify="space-between" style="width: 100%">
        <span>任务日历（拖拽改期 / 拉伸改工期 / 框选日期新建任务）</span>
        <NText v-if="truncated" depth="3" style="font-size: 12px">仅展示前 200 条任务，完整数据见列表视图</NText>
      </NSpace>
    </template>
    <NSpin :show="loading">
      <FullCalendar
        :options="calendarOptions"
        @eventClick="onEventClick"
        @eventDrop="onEventDrop"
        @eventResize="onEventResize"
        @select="onSelectRange"
      />
    </NSpin>
    <TaskFormDrawer
      :show="showForm"
      :preset-dates="presetDates"
      @update:show="showForm = $event"
      @saved="onTaskSaved"
    />
  </NCard>
</template>
