<script setup lang="ts">
/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页（页面外壳）
 *
 * 20261026-chenweihua-新增：日历里显示流程实例（日 / 周 / 月三个视图都画）。
 *
 * 依赖：./components/CalendarSidebar.vue、./components/CalendarToolbar.vue、
 *      ./components/MonthCalendar.vue、./components/TimeGridCalendar.vue、
 *      ./composables/useCalendarGrid、./composables/useFlowEvents
 * 被依赖：src/router/routes/index.ts（view key: rili-calendar）、
 *      src/views/wecom/index.vue（待办子 Tab 内嵌同一组件）
 * 约束：
 *  1. 页面外壳与左侧「创建」菜单的行为保持参考页一致；
 *  2. 右侧主视图支持 日 / 周 / 月 三种模式：日与周共用 TimeGridCalendar（1 列 / 7 列），
 *     月用 MonthCalendar（42 格）；三者的工具栏是同一个 CalendarToolbar；
 *  3. 流程实例的时间条：起点 = 实例新建时间，终点 = 审核结束时间；
 *     配色：进行中=绿、已超时或预警=橙、已完成=灰。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDrawer, NDrawerContent, NSpace, NTag } from 'naive-ui';
import CalendarSidebar from './components/CalendarSidebar.vue';
import CalendarToolbar from './components/CalendarToolbar.vue';
import MonthCalendar from './components/MonthCalendar.vue';
import TimeGridCalendar from './components/TimeGridCalendar.vue';
import { useCalendarGrid } from './composables/useCalendarGrid';
import { useFlowEvents } from './composables/useFlowEvents';
import type { FlowEventRange } from './composables/useFlowEvents';
import type { FlowCalendarEvent } from './utils/flowEvents';
import type { CreateMenuItem } from './types';

defineOptions({ name: 'RiliCalendar' });

const router = useRouter();

const {
  viewMode,
  cells,
  timeGridDays,
  selectedIso,
  titleLabel,
  miniYearLabel,
  miniMonthLabel,
  selectedDateLabel,
  isCurrentMonth,
  shiftPeriod,
  goToday,
  selectDate,
  setViewMode
} = useCalendarGrid();

/**
 * 当前可见的时间区间
 *
 * 月视图取 42 格的首尾两天（月初零点 → 月末 23:59:59），
 * 周视图取选中日所在周的 7 天，日视图取选中日当天。
 */
const visibleRange = computed<FlowEventRange>(() => {
  if (viewMode.value === 'week') {
    const days = timeGridDays.value;
    const first = days[0]?.date ?? new Date();
    const last = days[days.length - 1]?.date ?? first;
    return {
      start: new Date(first.getFullYear(), first.getMonth(), first.getDate()),
      end: new Date(last.getFullYear(), last.getMonth(), last.getDate(), 23, 59, 59)
    };
  }
  if (viewMode.value === 'day') {
    const day = timeGridDays.value[0]?.date ?? new Date();
    return {
      start: new Date(day.getFullYear(), day.getMonth(), day.getDate()),
      end: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59)
    };
  }
  const first = cells.value[0]?.date ?? new Date();
  const last = cells.value[cells.value.length - 1]?.date ?? first;
  return {
    start: new Date(first.getFullYear(), first.getMonth(), first.getDate()),
    end: new Date(last.getFullYear(), last.getMonth(), last.getDate(), 23, 59, 59)
  };
});

/** 日历上的流程实例 */
const { events: flowEvents } = useFlowEvents(visibleRange);

/**
 * 选中的流程实例（明细抽屉）
 *
 * 抽屉而不是浮层：实例信息有六七项（标题、流水号、发起人、当前步骤、起止时间、状态），
 * 浮层放不下还容易被时间轴上的其它色块挡住。
 */
const activeEvent = ref<FlowCalendarEvent | null>(null);
const detailVisible = ref(false);

/** 打开某个流程实例的明细 */
function handleSelectEvent(event: FlowCalendarEvent) {
  activeEvent.value = event;
  detailVisible.value = true;
}

/** 实例状态对应的标签文案与配色 */
const stateText = computed(() => {
  const state = activeEvent.value?.state;
  if (state === 'done') return '已完成';
  if (state === 'warning') return '已超时 / 预警';
  return '进行中';
});

const stateTagType = computed<'success' | 'warning' | 'default'>(() => {
  const state = activeEvent.value?.state;
  if (state === 'done') return 'default';
  if (state === 'warning') return 'warning';
  return 'success';
});

/** 时间格式化（明细里显示 yyyy-MM-dd HH:mm） */
function formatTimeText(date: Date | null): string {
  if (!date) return '—';
  const pad = (n: number) => `${n}`.padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/**
 * 跳到流程审批详情页
 *
 * 详情页要 dataId（任务ID）与 formId 两个参数，缺一个都会提示「参数错误」。
 * 实例没有表单ID时退回审批列表页，不给用户一个点了就报错的空链接。
 */
function goToApprovalDetail() {
  const event = activeEvent.value;
  detailVisible.value = false;
  if (!event) return;
  if (event.taskId && event.formId) {
    router.push({
      path: '/workflow/workflow/approval/detail',
      query: { dataId: event.taskId, formId: event.formId }
    });
    return;
  }
  router.push('/workflow/workflow/approval');
}

/**
 * 详情按钮的文案
 *
 * 有任务ID+表单ID才进详情页，否则只能进审批列表 —— 文案跟着实际去向走，
 * 不让按钮写着「详情」却把人送到列表页。
 */
const detailButtonText = computed(() => {
  const event = activeEvent.value;
  return event?.taskId && event?.formId ? '查看审批详情' : '去流程审批列表';
});

/** 左上角「创建」菜单项：跳到 OA 对应模块 */
function handleCreate(item: CreateMenuItem) {
  router.push(item.path);
}

/**
 * 键盘快捷键
 *
 * T = 回到今天 / ← → = 上一期·下一期 / M W D = 月·周·日
 *
 * 为什么要在输入框里让路：工具栏右侧的检索区有输入框，
 * 不排除的话用户打字会连带触发翻页 —— 这是键盘劫持最常见的翻车方式。
 */
function handleKeydown(event: KeyboardEvent) {
  if (event.metaKey || event.ctrlKey || event.altKey) return;

  const target = event.target as HTMLElement | null;
  const tag = target?.tagName ?? '';
  if (target?.isContentEditable || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (event.key === 'ArrowLeft') {
    shiftPeriod(-1);
    return;
  }
  if (event.key === 'ArrowRight') {
    shiftPeriod(1);
    return;
  }

  /*
   * 字母快捷键用 if 链而不是 switch：
   * switch 的最后一个 case 里写 `return;` 会被 no-useless-return 当成「多余的返回」删掉
   * （从最后一个 case 落到 switch 末尾与 return 等价），删完 no-fallthrough 又会报 default 可达 ——
   * 两条规则在这个写法上互相打架。if 链没有这个问题。
   */
  const key = event.key.toLowerCase();
  if (key === 't') {
    goToday();
    return;
  }
  if (key === 'm') {
    setViewMode('month');
    return;
  }
  if (key === 'w') {
    setViewMode('week');
    return;
  }
  if (key === 'd') {
    setViewMode('day');
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown));

/**
 * 左侧栏是否收起
 *
 * 状态放在页面层而不是侧栏内部：切换按钮在主视图工具栏里（标题左侧），
 * 由它控制、由侧栏消费，放在任一子组件里都要跨组件通信。
 */
const sidebarCollapsed = ref(false);

/** 收起 / 展开左侧栏 */
function toggleSidebar() {
  sidebarCollapsed.value = !sidebarCollapsed.value;
}
</script>

<template>
  <div class="rili-calendar">
    <div class="month-zone">
      <CalendarSidebar
        :cells="cells"
        :mini-year-label="miniYearLabel"
        :mini-month-label="miniMonthLabel"
        :selected-iso="selectedIso"
        :selected-date-label="selectedDateLabel"
        :collapsed="sidebarCollapsed"
        @shift="shiftPeriod"
        @select-date="selectDate"
        @create="handleCreate"
      />
      <div class="simple-month-zone">
        <div class="big-calendar simple-month">
          <CalendarToolbar
            :title="titleLabel"
            :is-current-month="isCurrentMonth"
            :view-mode="viewMode"
            :sidebar-collapsed="sidebarCollapsed"
            @shift="shiftPeriod"
            @today="goToday"
            @change-mode="setViewMode"
            @toggle-sidebar="toggleSidebar"
          />
          <MonthCalendar
            v-if="viewMode === 'month'"
            :cells="cells"
            :selected-iso="selectedIso"
            :events="flowEvents"
            @select-date="selectDate"
            @select-event="handleSelectEvent"
          />
          <TimeGridCalendar
            v-else
            :days="timeGridDays"
            :selected-iso="selectedIso"
            :events="flowEvents"
            @select-date="selectDate"
            @select-event="handleSelectEvent"
          />
        </div>
      </div>
    </div>

    <!--
      流程实例明细
      不用 v-model:show —— 本仓库 ESLint 启用的 vue/no-v-model-argument 是 Vue2 时代的规则，
      Vue3 里具名 v-model 才是标准写法，但仓库口径是改成 :show + @update:show（见 docs/avue-crud-task-checklist.md）。
    -->
    <NDrawer :show="detailVisible" :width="380" @update:show="(value: boolean) => (detailVisible = value)">
      <NDrawerContent :title="activeEvent?.title || '流程实例'" closable>
        <div v-if="activeEvent" class="flow-detail">
          <div class="flow-detail-row">
            <span class="flow-detail-label">状态</span>
            <NTag :type="stateTagType" size="small">{{ stateText }}</NTag>
          </div>
          <div class="flow-detail-row">
            <span class="flow-detail-label">流水号</span>
            <span class="flow-detail-value">{{ activeEvent.sn || '—' }}</span>
          </div>
          <div class="flow-detail-row">
            <span class="flow-detail-label">发起人</span>
            <span class="flow-detail-value">{{ activeEvent.starterName || '—' }}</span>
          </div>
          <div class="flow-detail-row">
            <span class="flow-detail-label">当前步骤</span>
            <span class="flow-detail-value">{{ activeEvent.stepName || '—' }}</span>
          </div>
          <div class="flow-detail-row">
            <span class="flow-detail-label">当前办理人</span>
            <span class="flow-detail-value">{{ activeEvent.curhandler || '—' }}</span>
          </div>
          <div class="flow-detail-row">
            <span class="flow-detail-label">新建时间</span>
            <span class="flow-detail-value">{{ formatTimeText(activeEvent.start) }}</span>
          </div>
          <div class="flow-detail-row">
            <span class="flow-detail-label">审核结束时间</span>
            <span class="flow-detail-value">{{ formatTimeText(activeEvent.end) }}</span>
          </div>
          <NSpace class="flow-detail-actions">
            <NButton type="primary" size="small" @click="goToApprovalDetail">{{ detailButtonText }}</NButton>
          </NSpace>
        </div>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped lang="scss">
/*
 参考页的数字使用 DIN 字体（腾讯日历从 CDN 加载）。
 CDN 不可达时浏览器自动回退到后面的本地字体栈，不影响布局。

 font-display: swap —— 不加的话字体加载期间数字会「隐形等待」（FOIT），
 在慢网下日历格子的日期会整片空白，等于首屏不可用；swap 则是先显示回退字体、到位再换。
 */
@font-face {
  font-family: DIN-Medium;
  font-display: swap;
  src: url('https://cdn.calendar.tencent.com/webssr/_next/static/media/DIN-Medium.d29afc0d.eot');
  src:
    url('https://cdn.calendar.tencent.com/webssr/_next/static/media/DIN-Medium.4d4aeeed.woff') format('woff'),
    url('https://cdn.calendar.tencent.com/webssr/_next/static/media/DIN-Medium.662d664c.ttf') format('truetype'),
    url('https://cdn.calendar.tencent.com/webssr/_next/static/media/DIN-Medium.8f3fec2e.svg') format('svg');
}

.rili-calendar {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--rili-bg-page);
  font-family:
    PingFangSC-Regular,
    'PingFang SC',
    system-ui,
    -apple-system,
    'Microsoft YaHei',
    helvetica neue,
    arial,
    sans-serif;
}

.month-zone {
  width: 100%;
  height: 100%;
  display: flex;
}

/* ---------- 右侧主视图外壳 ---------- */
.simple-month-zone {
  flex: 1;
  height: 100%;
}

.big-calendar {
  display: flex;
  height: 100%;
  width: 100%;
  flex-direction: column;
}

/* ---------- 流程实例明细 ---------- */
.flow-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.flow-detail-row {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 13px;
}

.flow-detail-label {
  flex-shrink: 0;
  width: 84px;
  color: var(--rili-text-2);
}

.flow-detail-value {
  flex: 1;
  color: var(--rili-text-1);
  word-break: break-all;
}

.flow-detail-actions {
  margin-top: 8px;
}
</style>
