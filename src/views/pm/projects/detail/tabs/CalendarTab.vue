<script setup lang="ts">
// 20261127-chenweihua：日历 tab——月/周网格按任务计划区间铺排；
// 拖条改期走 pmTaskApi.update（带 version 乐观锁），点击条开 TaskDrawer。
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import dayjs from 'dayjs';
import { ChevronBackOutline, ChevronForwardOutline } from '@vicons/ionicons5';
import { pmTaskApi } from '@/service/api/pm';
import type { PmTask } from '@/types/api/pm';
import TaskDrawer from '@/views/pm/components/TaskDrawer.vue';
import CalendarGrid from '../components/calendar/CalendarGrid.vue';
import { buildWeeks, startOfWeek } from '../components/calendar/layout';
import { pmErrText } from '../components/kanban/types';

const props = defineProps<{ projectId: string }>();
const message = useMessage();

const mode = ref<'month' | 'week'>('month');
const anchor = ref<number>(Date.now());
const loading = ref(false);
const loadFailed = ref(false);
const updating = ref(false);
const tasks = ref<PmTask[]>([]);
const drawerShow = ref(false);
const drawerTaskId = ref<string | null>(null);

const gridStart = computed(() => {
  const d = dayjs(anchor.value);
  if (mode.value === 'week') return startOfWeek(d);
  return startOfWeek(d.startOf('month'));
});

const gridEnd = computed(() => {
  if (mode.value === 'week') return gridStart.value.add(6, 'day');
  const monthEnd = dayjs(anchor.value).endOf('month');
  return startOfWeek(monthEnd).add(6, 'day');
});

/** 可视网格可能横跨相邻月，逐月拉取后按 id 去重合并 */
const monthsNeeded = computed(() => {
  const set = new Set<string>();
  for (let d = gridStart.value; !d.isAfter(gridEnd.value, 'day'); d = d.add(1, 'day')) {
    set.add(d.format('YYYY-MM'));
  }
  return [...set];
});

const rangeLabel = computed(() => {
  if (mode.value === 'month') return dayjs(anchor.value).format('YYYY年M月');
  return `${gridStart.value.format('YYYY年M月D日')} – ${gridEnd.value.format('M月D日')}`;
});

const weeks = computed(() =>
  buildWeeks({
    tasks: tasks.value,
    gridStart: gridStart.value,
    gridEnd: gridEnd.value,
    month: mode.value === 'month' ? dayjs(anchor.value).month() : gridStart.value.add(3, 'day').month()
  })
);

async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const results = await Promise.all(monthsNeeded.value.map(m => pmTaskApi.calendar(props.projectId, m)));
    const byId = new Map<string, PmTask>();
    for (const data of results) {
      for (const t of data ?? []) byId.set(String(t.id), t);
    }
    tasks.value = [...byId.values()];
  } catch {
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

function shift(step: number) {
  anchor.value =
    mode.value === 'month'
      ? dayjs(anchor.value).add(step, 'month').valueOf()
      : dayjs(anchor.value)
          .add(step * 7, 'day')
          .valueOf();
}

function goToday() {
  anchor.value = Date.now();
}

function openTask(id: string) {
  drawerTaskId.value = id;
  drawerShow.value = true;
}

async function onReschedule(payload: { task: PmTask; newStart: string; newEnd: string }) {
  updating.value = true;
  try {
    await pmTaskApi.update({
      id: payload.task.id,
      plannedStart: payload.newStart,
      plannedEnd: payload.newEnd,
      version: payload.task.version
    });
    message.success('计划日期已更新');
  } catch (e) {
    message.error(pmErrText(e));
  } finally {
    updating.value = false;
    await load();
  }
}

watch(
  () => monthsNeeded.value.join(','),
  () => {
    load();
  },
  { immediate: true }
);
</script>

<template>
  <div class="calendar-tab pv-panel">
    <div class="calendar-toolbar">
      <NRadioGroup v-model:value="mode" size="small">
        <NRadioButton value="month">月</NRadioButton>
        <NRadioButton value="week">周</NRadioButton>
      </NRadioGroup>
      <NDatePicker
        v-model:value="anchor"
        :type="mode === 'month' ? 'month' : 'week'"
        :clearable="false"
        class="anchor-picker"
      />
      <NButton size="small" quaternary @click="shift(-1)">
        <template #icon>
          <NIcon><ChevronBackOutline /></NIcon>
        </template>
      </NButton>
      <NButton size="small" quaternary @click="shift(1)">
        <template #icon>
          <NIcon><ChevronForwardOutline /></NIcon>
        </template>
      </NButton>
      <NButton size="small" @click="goToday">今天</NButton>
      <span class="range-label">{{ rangeLabel }}</span>
      <span class="toolbar-hint">点击任务看详情，拖动任务条改期</span>
    </div>

    <NSpin :show="loading || updating">
      <div class="calendar-body">
        <NResult v-if="loadFailed" status="error" title="日历加载失败" description="网络或服务异常，请重试">
          <template #footer>
            <NButton @click="load">重试</NButton>
          </template>
        </NResult>
        <template v-else>
          <CalendarGrid :weeks="weeks" :tall="mode === 'week'" @open="openTask" @reschedule="onReschedule" />
          <NEmpty v-if="!loading && tasks.length === 0" class="calendar-empty" description="本时段暂无计划任务" />
        </template>
      </div>
    </NSpin>

    <TaskDrawer
      :task-id="drawerTaskId ?? ''"
      :show="drawerShow"
      :project-id="projectId"
      @update:show="drawerShow = $event"
      @saved="load"
    />
  </div>
</template>

<style scoped>
.calendar-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.anchor-picker {
  width: 150px;
}
.range-label {
  margin-left: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  white-space: nowrap;
}
.toolbar-hint {
  flex: 1;
  font-size: 12px;
  color: var(--text-3);
  text-align: right;
  white-space: nowrap;
}
.calendar-body {
  min-height: 240px;
}
.calendar-empty {
  padding: 24px 0;
}
</style>
