<script setup lang="ts">
/**
 * 20261106-chenweihua-日历「日程列表」视图
 *
 * 依赖：../utils/calendarItems（CalendarItem / groupItemsByDay）、../constants、@/locales
 * 被依赖：views/_business/rili-calendar/index.vue
 * 约束：
 *  1. 列表视图按「天」分组，组头显示日期 + 星期 + 条数；空组不渲染；
 *  2. 个人日程点击进入编辑，流程实例点击由页面层决定跳转，组件只抛 selectItem；
 *  3. 当天没有任何条目时给空态 + 新建入口，不留白屏。
 */
import { computed } from 'vue';
import SvgIcon from '@/components/custom/svg-icon.vue';
import { $t } from '@/locales';
import emptyLogoUrl from '../assets/web-empty.png';
import { EVENT_TYPE_NAMES, groupItemsByDay, itemUrgencyClass } from '../utils/calendarItems';
import type { CalendarItem } from '../utils/calendarItems';
import type {
  AgendaCategoryItem,
  AgendaCategoryKey,
  AgendaCategoryMeta,
  AgendaFlowTab
} from '../utils/agendaCategories';
import { MONTH_KEYS, WEEK_LABELS_FULL_KEYS } from '../constants';

interface Props {
  /** 当前可见范围内的条目 */
  items: CalendarItem[];
  /** 选中日期（高亮当天分组） */
  selectedIso?: string;
  /** 是否加载中 */
  loading?: boolean;
  /** 加载失败文案 */
  error?: string;
  /** 顶部分类分段器（为空时不渲染） */
  categories?: AgendaCategoryMeta[];
  /** 当前选中的分类 */
  activeCategory?: AgendaCategoryKey;
  /** 当前分类的条目（流程分类同时含待办+已办，由 flowTab 过滤） */
  categoryItems?: AgendaCategoryItem[];
  /** 该分类是否仍有在途数据源（有可见条目时不再拦截渲染，见 showCategoryLoading） */
  categoryLoading?: boolean;
  /** 分类数据加载失败文案 */
  categoryError?: string;
  /** 流程二级页签计数 */
  flowCounts?: { todo: number; done: number };
  /** 流程当前页签 */
  flowTab?: AgendaFlowTab;
}

const props = withDefaults(defineProps<Props>(), {
  selectedIso: '',
  loading: false,
  error: '',
  categories: () => [],
  activeCategory: 'schedule',
  categoryItems: () => [],
  categoryLoading: false,
  categoryError: '',
  flowCounts: () => ({ todo: 0, done: 0 }),
  flowTab: 'todo'
});

const emit = defineEmits<{
  /** 点击某个条目 */
  selectItem: [item: CalendarItem];
  /** 点击「新建日程」 */
  create: [];
  /** 点击某个日期分组 */
  selectDate: [iso: string];
  /** 切换顶部分类 */
  'update:activeCategory': [key: AgendaCategoryKey];
  /** 切换流程待办/已办 */
  'update:flowTab': [tab: AgendaFlowTab];
  /** 点击分类列表条目（由页面层负责跳转） */
  selectCategoryItem: [item: AgendaCategoryItem];
}>();

defineOptions({ name: 'RiliCalendarAgendaView' });

/** 当前分类实际展示的条目（流程按二级页签过滤） */
const visibleCategoryItems = computed(() =>
  props.activeCategory === 'flow'
    ? props.categoryItems.filter(item => item.flowTab === props.flowTab)
    : props.categoryItems
);

/**
 * 分类列表的加载态。
 * 20261112-chenweihua：只有「仍在加载且一条都还没到手」才整块转圈。
 * 各分类已改为回来一个上屏一个，迟到的数据源会直接追加进列表，
 * 不该再把已经拿到的条目重新藏回 loading 后面。
 */
const showCategoryLoading = computed(() => props.categoryLoading && visibleCategoryItems.value.length === 0);

/** 分类条目的左侧色条样式 */
function categoryItemStyle(item: AgendaCategoryItem) {
  return { '--item-color': item.color || 'var(--rili-primary-solid)' };
}

/**
 * 分类条目 → 按紧急程度着色的类名
 *
 * 20261127-chenweihua：分类列表（流程/任务/项目…）里只有流程条目带 urgency，
 * 其余分类恒为 undefined，这里返回空串即保持原配色。
 */
function categoryUrgencyClass(item: AgendaCategoryItem): string {
  if (item.urgency === 'very_urgent') return 'is-very-urgent';
  if (item.urgency === 'urgent') return 'is-urgent';
  return '';
}

/** 按天分组后的渲染数据 */
const groups = computed(() => groupItemsByDay(props.items));

/** 组头文案：11月6日 周四 */
function dayLabel(date: Date): string {
  return `${$t('calendar.monthDay', { month: $t(MONTH_KEYS[date.getMonth()]), day: date.getDate() })} ${$t(
    WEEK_LABELS_FULL_KEYS[date.getDay()]
  )}`;
}

/** 组头是否今天 */
function isToday(date: Date): boolean {
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()
  );
}

/** 时间文案：全天 / 09:00 */
function timeLabel(item: CalendarItem): string {
  if (item.allDay) return $t('calendar.allDay');
  const pad = (n: number) => `${n}`.padStart(2, '0');
  return `${pad(item.start.getHours())}:${pad(item.start.getMinutes())}`;
}

/** 结束时间文案（同一天才显示 end，否则只显示 start） */
function endLabel(item: CalendarItem): string {
  if (item.allDay || !item.end) return '';
  const pad = (n: number) => `${n}`.padStart(2, '0');
  const sameDay =
    item.end.getFullYear() === item.start.getFullYear() &&
    item.end.getMonth() === item.start.getMonth() &&
    item.end.getDate() === item.start.getDate();
  return sameDay ? `${pad(item.end.getHours())}:${pad(item.end.getMinutes())}` : '';
}

/** 条目副标题：类型 · 地点 · 重复 */
function metaLabel(item: CalendarItem): string {
  const parts: string[] = [];
  if (item.source === 'flow') {
    if (item.location) parts.push(item.location);
  } else {
    parts.push(item.personal?.eventTypeName || EVENT_TYPE_NAMES[item.eventType || 'personal'] || '');
    if (item.location) parts.push(item.location);
  }
  if (item.recurrenceRule && item.recurrenceRule !== 'NONE') parts.push($t('calendar.recurring'));
  return parts.filter(Boolean).join(' · ');
}

/** 条目主题色（行内样式变量） */
function itemStyle(item: CalendarItem) {
  return { '--item-color': item.color };
}
</script>

<template>
  <div class="calendar-agenda">
    <!-- 顶部工具栏：流程待办/已办在左，分类分段器整体居中 -->
    <div v-if="categories.length" class="calendar-agenda-toolbar">
      <!-- 流程分类：待办 / 已办的二级页签，靠左显示 -->
      <div v-if="activeCategory === 'flow'" class="calendar-agenda-flowtabs">
        <button
          type="button"
          class="calendar-agenda-flowtab"
          :class="{ active: flowTab === 'todo' }"
          @click="emit('update:flowTab', 'todo')"
        >
          {{ $t('calendar.todo') }}({{ flowCounts.todo }})
        </button>
        <button
          type="button"
          class="calendar-agenda-flowtab"
          :class="{ active: flowTab === 'done' }"
          @click="emit('update:flowTab', 'done')"
        >
          {{ $t('calendar.done') }}({{ flowCounts.done }})
        </button>
      </div>

      <!-- 顶部分类分段器：流程/任务/项目/合同/日程/目标/信息/消息，计数随当月数据实时变化 -->
      <div class="calendar-agenda-categories" role="tablist">
        <button
          v-for="category in categories"
          :key="category.key"
          type="button"
          class="calendar-agenda-category"
          :class="{ active: category.key === activeCategory }"
          role="tab"
          :aria-selected="category.key === activeCategory"
          @click="emit('update:activeCategory', category.key)"
        >
          {{ $t(category.label) }}({{ category.count }})
        </button>
      </div>
    </div>

    <!-- 非「日程」分类：统一走简洁卡片列表 -->
    <template v-if="activeCategory !== 'schedule'">
      <div v-if="showCategoryLoading" class="calendar-agenda-state">{{ $t('calendar.loading') }}</div>
      <template v-else>
        <!-- 某个数据源失败时提示，但已加载的分类照常展示 -->
        <div v-if="categoryError" class="calendar-agenda-warn">{{ categoryError }}</div>
        <div v-if="!visibleCategoryItems.length" class="calendar-agenda-state">{{ $t('common.noData') }}</div>
        <div v-else class="calendar-agenda-list calendar-agenda-category-list">
          <div
            v-for="item in visibleCategoryItems"
            :key="item.id"
            class="calendar-agenda-item"
            :class="categoryUrgencyClass(item)"
            :style="categoryItemStyle(item)"
            @click="emit('selectCategoryItem', item)"
          >
            <div class="calendar-agenda-time">
              <span class="start">{{ item.time }}</span>
            </div>
            <span class="calendar-agenda-bar" />
            <div class="calendar-agenda-body">
              <!--
 20261112-chenweihua-紧急程度前置标签：档位由数据层决定，只有「紧急 / 非常紧急」才带值，
                     「一般」不渲染（避免满屏灰标签把提醒作用冲淡）。
                     文案与配色完全复刻工作台待办列表的 .urgent-tag（橙 #f0a020 / 红 #ff4d4f）。
-->
              <span
                v-if="item.urgency"
                class="calendar-agenda-urgent"
                :class="item.urgency === 'very_urgent' ? 'is-very-urgent' : 'is-urgent'"
              >
                {{ item.urgency === 'very_urgent' ? $t('wecom.veryUrgentTag') : $t('wecom.urgentTag') }}
              </span>
              <div class="calendar-agenda-title">{{ item.title }}</div>
              <div v-if="item.meta" class="calendar-agenda-meta">{{ item.meta }}</div>
            </div>
          </div>
        </div>
      </template>
    </template>

    <!-- 日程分类：沿用按天分组 -->
    <template v-else>
      <div v-if="loading" class="calendar-agenda-state">{{ $t('calendar.loading') }}</div>
      <div v-else-if="error && !groups.length" class="calendar-agenda-state error">{{ error }}</div>
      <div v-else>
        <!-- 只有一个数据源失败时列表仍然可用：给提示条而不是把已加载的数据整片换掉 -->
        <div v-if="error" class="calendar-agenda-warn">{{ error }}</div>

        <div v-if="!groups.length" class="calendar-agenda-empty">
          <img class="logo" :src="emptyLogoUrl" alt="" />
          <div class="text">{{ $t('calendar.noSchedule') }}</div>
          <button type="button" class="calendar-agenda-create" @click="emit('create')">
            <SvgIcon icon="carbon:add" class="icon" />
            {{ $t('calendar.addSchedule') }}
          </button>
        </div>

        <div v-else class="calendar-agenda-list">
          <section
            v-for="group in groups"
            :key="group.iso"
            class="calendar-agenda-group"
            :class="{ selected: group.iso === selectedIso }"
          >
            <header class="calendar-agenda-header" @click="emit('selectDate', group.iso)">
              <span class="calendar-agenda-day">{{ dayLabel(group.date) }}</span>
              <span v-if="isToday(group.date)" class="calendar-agenda-today">{{ $t('calendar.today') }}</span>
              <span class="calendar-agenda-count">{{ group.items.length }}</span>
            </header>
            <div class="calendar-agenda-items">
              <div
                v-for="item in group.items"
                :key="item.key"
                class="calendar-agenda-item"
                :class="[{ flow: item.source === 'flow' }, itemUrgencyClass(item)]"
                :style="itemStyle(item)"
                @click="emit('selectItem', item)"
              >
                <div class="calendar-agenda-time">
                  <span class="start">{{ timeLabel(item) }}</span>
                  <span v-if="endLabel(item)" class="end">{{ endLabel(item) }}</span>
                </div>
                <span class="calendar-agenda-bar" />
                <div class="calendar-agenda-body">
                  <div class="calendar-agenda-title">{{ item.title }}</div>
                  <div v-if="metaLabel(item)" class="calendar-agenda-meta">{{ metaLabel(item) }}</div>
                </div>
                <SvgIcon
                  v-if="item.recurrenceRule && item.recurrenceRule !== 'NONE'"
                  icon="mdi:repeat"
                  class="calendar-agenda-repeat"
                />
              </div>
            </div>
          </section>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
.calendar-agenda {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  /*
   * 20261112-chenweihua-内边距收紧：原 16px 24px 48px 留白偏大，滚到底会先看到
   * 一段无意义空白（本组件内没有任何绝对定位的底部悬浮元素依赖这 48px，
   * 仅有的两处定位是工具栏的 absolute 与日期分组的 sticky，都不涉及底部留白）。
   * 改为上下 8px、左右 12px，与列表行的 8px 12px 内边距同口径。
   */
  padding: 8px 12px;
  background: var(--rili-bg-page);
}

/* 顶部工具栏：流程页签靠左，分类分段器整体居中 */
.calendar-agenda-toolbar {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12px;
}

/* 顶部分类分段器（流程/任务/项目/合同/日程/目标/信息/消息） */
.calendar-agenda-categories {
  display: flex;
  align-items: center;
  flex: 0 1 auto;
  gap: 2px;
  min-width: 0;
  padding: 3px;
  overflow-x: auto;
  background: var(--rili-bg-fill);
  border-radius: 6px;
  scrollbar-width: none;
}

.calendar-agenda-categories::-webkit-scrollbar {
  display: none;
}

.calendar-agenda-category {
  flex-shrink: 0;
  padding: 5px 12px;
  font-size: 13px;
  line-height: 18px;
  color: var(--rili-text-2);
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 4px;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.calendar-agenda-category:hover {
  color: var(--rili-text-1);
}

/* 选中项：浮起一层白底 + 主色文字，与未选中项形成明确层级 */
.calendar-agenda-category.active {
  font-weight: 500;
  color: var(--rili-primary);
  background: var(--rili-bg-elevated);
  box-shadow: var(--rili-shadow-xs);
}

/* 流程二级页签（待办/已办）：绝对定位在工具栏左侧 */
.calendar-agenda-flowtabs {
  position: absolute;
  top: 50%;
  left: 0;
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 16px;
  transform: translateY(-50%);
}

.calendar-agenda-flowtab {
  padding: 2px 0 5px;
  font-size: 13px;
  color: var(--rili-text-2);
  cursor: pointer;
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  transition:
    color 0.15s ease,
    border-color 0.15s ease;
}

.calendar-agenda-flowtab:hover {
  color: var(--rili-text-1);
}

.calendar-agenda-flowtab.active {
  font-weight: 500;
  color: var(--rili-primary);
  border-bottom-color: var(--rili-primary);
}

/*
 * 分类列表没有「天」分组，条目间距为 0（行与行的断句交给下面的发丝分隔线）。
 * 20261112-chenweihua-选择器必须写成 .calendar-agenda-list.calendar-agenda-category-list：
 * 同元素上两个单类选择器权重相同，谁在文件里靠后谁赢，而本块的 gap 覆盖规则原先写在
 * .calendar-agenda-list { gap: 20px }（文末）之前，实际一直是 20px 生效、2px 从未生效过——
 * 这正是「行间距偏大」的直接原因，加一个类把权重提到 (0,2,0) 才是真的覆盖。
 */
.calendar-agenda-list.calendar-agenda-category-list {
  gap: 0;
}

.calendar-agenda-state {
  padding: 64px 0;
  color: var(--rili-text-3);
  text-align: center;
}

.calendar-agenda-state.error {
  color: var(--rili-badge-work);
}

.calendar-agenda-warn {
  margin-bottom: 12px;
  padding: 8px 12px;
  font-size: 13px;
  color: var(--rili-flow-warning-text, #b45309);
  background: var(--rili-flow-warning-bg, #fff7ed);
  border-radius: 4px;
}

.calendar-agenda-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 360px;
  gap: 8px;
}

.calendar-agenda-empty .logo {
  width: 88px;
  height: 88px;
  object-fit: contain;
  opacity: 0.92;
}

.calendar-agenda-empty .text {
  font-size: 14px;
  color: var(--rili-text-3);
}

.calendar-agenda-create {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
  padding: 6px 14px;
  font-size: 14px;
  color: var(--rili-primary);
  cursor: pointer;
  background: var(--rili-primary-tint);
  border: none;
  border-radius: 3px;
}

.calendar-agenda-create .icon {
  font-size: 16px;
}

.calendar-agenda-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.calendar-agenda-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  cursor: pointer;
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--rili-bg-page);
}

.calendar-agenda-day {
  font-size: 15px;
  font-weight: 500;
  color: var(--rili-text-1);
}

.calendar-agenda-today {
  padding: 1px 6px;
  font-size: 12px;
  color: #fff;
  background: var(--rili-primary-solid);
  border-radius: 2px;
}

.calendar-agenda-count {
  font-size: 12px;
  color: var(--rili-text-3);
}

.calendar-agenda-group.selected .calendar-agenda-day {
  color: var(--rili-primary-hover);
}

.calendar-agenda-items {
  display: flex;
  flex-direction: column;
  gap: 0;
  margin-top: 6px;
}

/*
 * 20261112-chenweihua-行样式由「白卡片 + 缝隙」改为「透明行 + 发丝分隔线 + 悬停高亮」
 * （用户确认的方案，备选是斑马线；列表条目本身已带左侧色条，再叠深浅底色会三种颜色打架，
 *  所以只加一条极淡的横线断句 + 悬停反馈）。
 * 原实现每行底色是 --rili-bg-elevated（浅色 #fff），而列表所在页面底色 --rili-bg-page
 * 浅色同样取 container 白，卡片底等于没底，行与行只能靠缝隙勉强分开，看上去就是「一片纯白」。
 * 分隔线取日历自有的 --rili-line-5（亮 rgba(0,20,92,.08) / 暗 rgba(255,255,255,.14)），
 * 不能用 --rili-border —— 那是 2px 的宽度变量，不是颜色。
 * 悬停底改 --rili-bg-fill：原 --rili-bg-cell-hover 浅色是 #fbfcff，在白底上几乎看不出差别；
 * #f7f8fb（暗色 #242424，比 28,28,28 的页面底亮一档）两种主题下都能看清压在哪一行。
 * 行内上下内边距同时从 10px 收到 8px，去掉缝隙后整行密度才是真正「紧一点」。
 */
.calendar-agenda-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  cursor: pointer;
  border-bottom: 1px solid var(--rili-line-5);
  transition: background-color 0.15s ease;
}

.calendar-agenda-item:hover {
  background: var(--rili-bg-fill);
}

/* 每个列表的末行不画线：分类列表到此结束，日程分组则由下一个日期组头断句 */
.calendar-agenda-item:last-child {
  border-bottom: none;
}

/*
 * 20261127-chenweihua：流程条目按紧急程度着色，与流程详情页顶栏同口径
 * （紧急=--warn-soft/--warn-text，非常紧急=--danger-soft/--danger-text）。
 * 左侧色条仍表达来源（流程=蓝），档位只体现在底色与标题文字色上；
 * 必须写在 .calendar-agenda-item:hover 之后：紧急条目悬停时不能被灰色 hover 底冲淡档位色。
 * 一般档位不加类，保持透明行底与原文字色，与详情页「一般=不着色」一致。
 */
.calendar-agenda-item.is-urgent {
  background: var(--warn-soft);
}

.calendar-agenda-item.is-very-urgent {
  background: var(--danger-soft);
}

.calendar-agenda-item.is-urgent .calendar-agenda-title {
  color: var(--warn-text);
}

.calendar-agenda-item.is-very-urgent .calendar-agenda-title {
  color: var(--danger-text);
}

/*
 * 20261112-chenweihua-列表视图整行只显示一行：
 * 起始/结束时间原先上下两行，会把行高撑到两行，与右侧同行展示的标题/副标题不协调。
 * 宽度由固定 84px 改成「不小于 84px 且随内容增长」——流程分类的时间是「11-07 22:57」
 * 这种 11 字符文案，定宽会被挤到换行；日程分类的「09:00 10:30」同理需要留够位置。
 */
.calendar-agenda-time {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 84px;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}

.calendar-agenda-time .start {
  font-size: 13px;
  color: var(--rili-text-1);
}

.calendar-agenda-time .end {
  font-size: 11px;
  color: var(--rili-text-3);
}

.calendar-agenda-bar {
  width: 3px;
  align-self: stretch;
  flex-shrink: 0;
  background: var(--item-color);
  border-radius: 2px;
}

/*
 * 20261112-chenweihua-标题与副标题同排展示：
 * 原先 body 是纵向块级，标题一行、副标题一行，整条目视高度翻倍。
 * 改成 baseline 对齐的横向 flex 后一行放完；两者都留 min-width:0，
 * 空间不足时各自走自身已有的省略号，不会把色条和时间列挤变形。
 * 标题按内容宽（0 1 auto）、副标题吃掉剩余宽度（1 1 auto），
 * 这样短标题时副标题紧跟其后，长标题时两者一起收缩。
 */
.calendar-agenda-body {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

/*
 * 20261112-chenweihua-紧急程度标签：尺寸与配色完全照搬工作台待办列表的 .urgent-tag，
 * 保证「同一个流程在两个入口看到同一个紧急标记」，不引入第三套视觉语言。
 * 颜色写死实色：日历主题令牌里没有预警/危险色，工作台同样是实色，两端保持一致。
 * flex-shrink: 0 必需——.calendar-agenda-body 是 baseline 横向 flex，长标题会把标签压扁。
 */
.calendar-agenda-urgent {
  flex-shrink: 0;
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 600;
  color: #fff;
  border-radius: 4px;
}

.calendar-agenda-urgent.is-urgent {
  background: #f0a020;
}

.calendar-agenda-urgent.is-very-urgent {
  background: #ff4d4f;
}

.calendar-agenda-title {
  flex: 0 1 auto;
  min-width: 0;
  font-size: 14px;
  color: var(--rili-text-1);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.calendar-agenda-meta {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 12px;
  color: var(--rili-text-3);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.calendar-agenda-repeat {
  font-size: 16px;
  color: var(--rili-text-3);
  flex-shrink: 0;
}
</style>
