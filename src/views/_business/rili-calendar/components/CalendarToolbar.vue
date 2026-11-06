<script setup lang="ts">
/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页：主视图工具栏
 *
 * 依赖：@/components/custom/svg-icon.vue、./CalendarSearchBar.vue、../types
 * 被依赖：index.vue
 * 约束：
 *  1. 标题、翻页按钮、「今天」按钮、视图切换（日/周/月/列表）都在这里；
 *     左侧栏的收起 / 展开切换按钮也放在标题左侧（按钮在工具栏、状态在页面层）；
 *     检索区（关键词 + 人员 + 分类）在行最右侧，条件由页面层持有、经本组件透传；
 *  2. class 命名沿用参考页的 .big-calendar-header / .calendar-month-header 体系；
 *  3. 参考页的「周 / 月」分段控件是静态的（切不动），本页把它做成真正可切换的，
 *     并按使用习惯补上「日」「列表」视图 —— 四种视图共用同一套工具栏。
 */
import { nextTick, onBeforeUnmount, ref } from 'vue';
import SvgIcon from '@/components/custom/svg-icon.vue';
import { $t } from '@/locales';
import type { CalendarPersonFilter, CalendarViewMode } from '../types';
import CalendarSearchBar from './CalendarSearchBar.vue';

interface Props {
  /** 标题：随视图模式变化（2026年10月 / 10月19日 - 10月25日 / 2026年10月21日 星期三） */
  title: string;
  /** 是否正展示当月（决定「今天」按钮是否为禁用态） */
  isCurrentMonth: boolean;
  /** 当前视图模式 */
  viewMode: CalendarViewMode;
  /** 左侧栏是否已收起（只决定切换按钮的图标方向与展开态，收起本身由页面层实现） */
  sidebarCollapsed: boolean;
  /** 检索关键词 */
  keyword: string;
  /** 检索人员 */
  persons: CalendarPersonFilter[];
  /** 检索分类 */
  categories: string[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 上一期 / 下一期（周期由当前模式决定） */
  shift: [offset: number];
  /** 回到今天 */
  today: [];
  /** 切换视图模式 */
  changeMode: [mode: CalendarViewMode];
  /** 收起 / 展开左侧栏 */
  toggleSidebar: [];
  /** 检索关键词变化 */
  'update:keyword': [value: string];
  /** 检索人员变化 */
  'update:persons': [value: CalendarPersonFilter[]];
  /** 检索分类变化 */
  'update:categories': [value: string[]];
  /** 新建日程 */
  createEvent: [];
}>();

defineOptions({ name: 'RiliCalendarToolbar' });

/** 视图切换项：日 / 周 / 月 / 列表（由细到粗，列表用于按天扫读） */
const VIEW_OPTIONS: { mode: CalendarViewMode; label: string }[] = [
  { mode: 'day', label: $t('calendar.viewDay') },
  { mode: 'week', label: $t('calendar.viewWeek') },
  { mode: 'month', label: $t('calendar.viewMonth') },
  { mode: 'agenda', label: $t('calendar.viewAgenda') }
];

/** 每个视图模式对应的快捷键（显示在 title 提示里，让快捷键可被发现） */
const VIEW_SHORTCUT: Record<CalendarViewMode, string> = {
  day: 'D',
  week: 'W',
  month: 'M',
  agenda: 'L'
};

/**
 * 「今天」按钮的高亮反馈
 *
 * 已经在当月时点「今天」没有任何可见变化，用户会以为按钮坏了；
 * 给一次短促的高亮，明确表达「已经在这里了」。
 */
const todayFlash = ref(false);
/** 反馈定时器：连点时重置计时，不叠加多个动画 */
let flashTimer: ReturnType<typeof setTimeout> | null = null;

function handleToday() {
  emit('today');
  if (!props.isCurrentMonth) return;

  // 先复位再置位，保证连点时动画能重新播放
  todayFlash.value = false;
  nextTick(() => {
    todayFlash.value = true;
  });
  if (flashTimer) clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    todayFlash.value = false;
  }, 600);
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer);
});
</script>

<template>
  <div class="big-calendar-header">
    <div class="big-calendar-header-left">
      <div class="calendar-month-header">
        <!--
          侧栏收起 / 展开：放在标题左侧（与左侧栏相邻，符合「控制旁边那块区域」的直觉）。
          图标必须命中离线图标包（src/assets/iconify/local-icon-bundle.json），
          mdi:dock-left 不在包内，用 line-md:menu-fold-* 等价替代。
        -->
        <button
          id="calendar-sidebar-toggle"
          type="button"
          class="calendar-sidebar-toggle"
          :aria-expanded="!sidebarCollapsed"
          :aria-label="sidebarCollapsed ? $t('calendar.expandSidebar') : $t('calendar.collapseSidebar')"
          :title="sidebarCollapsed ? $t('calendar.expandSidebar') : $t('calendar.collapseSidebar')"
          @click="emit('toggleSidebar')"
        >
          <SvgIcon
            :icon="sidebarCollapsed ? 'line-md:menu-fold-right' : 'line-md:menu-fold-left'"
            class="iconfont icon-shousuo"
          />
        </button>
        <div class="big-calendar-header-month">{{ title }}</div>
        <div class="calendar-month-header-zone">
          <div>
            <div
              class="calendar-month-header-btn left-btn"
              :title="$t('calendar.prevPeriod')"
              @click="emit('shift', -1)"
            >
              <SvgIcon icon="mdi:chevron-left" class="iconfont icon-shanjiantou-zuo" />
            </div>
          </div>
          <div>
            <div
              class="month-time"
              :class="{ 'over-time': isCurrentMonth, 'today-flash': todayFlash }"
              :title="$t('calendar.backToToday')"
              @click="handleToday"
            >
              {{ $t('calendar.today') }}
            </div>
          </div>
          <div>
            <div
              class="calendar-month-header-btn right-btn"
              :title="$t('calendar.nextPeriod')"
              @click="emit('shift', 1)"
            >
              <SvgIcon icon="mdi:chevron-right" class="iconfont icon-shanjiantou-you" />
            </div>
          </div>
        </div>
      </div>
      <div class="wecalendar-radio-group" role="radiogroup" :aria-label="$t('calendar.switchView')">
        <div
          v-for="option in VIEW_OPTIONS"
          :key="option.mode"
          class="wecalendar-radio-group-item"
          :class="{ selected: option.mode === viewMode }"
          role="radio"
          :aria-checked="option.mode === viewMode"
          :title="$t('calendar.viewModeTitle', { mode: option.label, key: VIEW_SHORTCUT[option.mode] })"
          tabindex="0"
          @click="emit('changeMode', option.mode)"
          @keydown.enter.prevent="emit('changeMode', option.mode)"
          @keydown.space.prevent="emit('changeMode', option.mode)"
        >
          {{ option.label }}
        </div>
      </div>
    </div>

    <!-- 行最右侧：新建日程 + 关键词 + 人员/分类筛选 -->
    <div class="big-calendar-header-right">
      <button
        type="button"
        class="calendar-create-btn"
        :title="$t('calendar.createEvent')"
        @click="emit('createEvent')"
      >
        <SvgIcon icon="carbon:add" class="iconfont" />
        <span>{{ $t('calendar.createEvent') }}</span>
      </button>
      <CalendarSearchBar
        :keyword="keyword"
        :persons="persons"
        :categories="categories"
        @update:keyword="emit('update:keyword', $event)"
        @update:persons="emit('update:persons', $event)"
        @update:categories="emit('update:categories', $event)"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
/* ---------- 工具栏 ---------- */
/*
 * 工具栏改成一条「带子」：收高度 + 加贯穿的底边框 + 给左右两组之间加一条竖分隔。
 *
 * 为什么：原来 20px 内边距 + 纯 space-between，标题组和检索区之间留下 180px+ 空白，
 * 两组控件读起来像「断成两截」；收成 16px + 底边框 + 竖分隔后，
 * 中间那段空白才读作「刻意留出的间距」，而不是控件没对齐。
 */
.big-calendar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 24px;
  background-color: var(--rili-bg-page);
  border-bottom: 1px solid var(--rili-line-3);
}

.big-calendar-header-left {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

/*
 * 右侧检索区：靠父级的 space-between 自然贴右。
 *
 * min-width: 0 是必须的 —— flex 子项默认 min-width: auto，收缩不到内容宽度以下，
 * 加了它才能让区内的搜索框/选择框在窗口变窄时先压缩自身，而不是把整行撑出横向滚动。
 *
 * 左边的竖分隔：给两组控件一个明确的视觉边界。
 */
.big-calendar-header-right {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding-left: 16px;
}

/*
 * 新建日程：工具栏里唯一的主色实心按钮，位置固定在检索区左侧。
 *
 * 高度对齐检索区控件（34px）：一行里三种控件（按钮 / 输入框 / 选择框）同高才不像拼出来的。
 * hover / active 只改底色深浅，不改边框宽度 —— 边框是布局属性，改它会让整行控件位移。
 */
.calendar-create-btn {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  height: 34px;
  padding: 0 12px;
  font-family: inherit;
  font-size: 14px;
  color: var(--rili-on-primary);
  cursor: pointer;
  background-color: var(--rili-primary-solid);
  border: none;
  border-radius: 6px;
  box-sizing: border-box;
  appearance: none;
}

.calendar-create-btn:hover {
  background-color: var(--rili-primary-hover);
}

.calendar-create-btn:active {
  background-color: var(--rili-primary-active);
}

.calendar-create-btn:focus-visible {
  outline: 1px solid var(--rili-primary);
  outline-offset: 2px;
}

.calendar-create-btn .iconfont {
  font-size: 16px;
}

.big-calendar-header-right::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 0;
  width: 1px;
  height: 20px;
  background: var(--rili-line-5);
  transform: translateY(-50%);
}

/*
 * 侧栏收起 / 展开按钮
 *
 * 尺寸与标题行等高（.calendar-month-header-zone 为 32px），用 flex 居中保证图标
 * 在按钮里上下左右都居中 —— Chrome 给 button 内部匿名容器设了 align-items: flex-start，
 * 不显式改 flex + 居中的话图标会偏上。
 *
 * 描边照「上一期 / 今天 / 下一期」那组的外框规格（.calendar-month-header-zone：
 * 1px rgba(0,20,92,.08) + 3px 圆角），两个按钮挨着才像是同一组控件。
 * box-sizing 显式写死：加边框后 32×32 的外尺寸必须不变，否则会把标题行撑高 2px。
 */
.calendar-sidebar-toggle {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 32px;
  height: 32px;
  margin-right: 8px;
  padding: 0;
  color: var(--rili-text-2);
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--rili-line-5);
  border-radius: 3px;
  appearance: none;
}

/*
 * 同 .sideBar_mini-toggle：收起侧栏会让按钮自身左移 240px，
 * 指针不动时 :hover 不重算，底色会残留 —— 所以只做颜色 + 描边反馈（两者都不影响布局）。
 */
.calendar-sidebar-toggle:hover {
  color: var(--rili-primary);
  border-color: var(--rili-ring-strong);
}

/* :focus-visible 只在键盘导航时画焦点环，鼠标点击后不留「常驻按下」态 */
.calendar-sidebar-toggle:focus-visible {
  outline: 1px solid var(--rili-primary);
  outline-offset: -1px;
}

.calendar-sidebar-toggle:active {
  color: var(--rili-primary-active);
}

/* 图标随按钮放大一档（Iconify 的 svg 是 1em × 1em，靠 font-size 控制尺寸） */
.calendar-sidebar-toggle .iconfont {
  font-size: 20px;
}

/*
 * 标题宽度：参考页是固定 122px（只放「2026年10月」）。
 * 改成 min-width —— 月视图下渲染结果与 122px 完全一致，
 * 而周/日视图的标题更长（「10月19日 - 10月25日」）需要能撑开。
 */
.big-calendar-header-month {
  font-size: 18px;
  min-width: 122px;
  font-weight: 500;
  font-family:
    PingFang SC,
    'Microsoft YaHei',
    sans-serif;
  white-space: nowrap;
}

.calendar-month-header {
  display: flex;
  justify-content: space-between;
  justify-items: center;
  margin-bottom: 0;
  font-size: 14px;
  align-items: center;
  color: var(--rili-text-1);
}

/*
 * 翻页组：「‹ 今天 ›」三块合成一个分段按钮组。
 *
 * 为什么：原来三块各自带完整边框，接缝处出现双线、hover 时还会因 border 变化而位移；
 * 合成一个外框 + 内部细分隔线后是一整条控件，也与日/周/月 分段控件同一套视觉语言。
 */
.calendar-month-header-zone {
  display: flex;
  height: 32px;
  line-height: 32px;
  font-weight: 400;
  cursor: pointer;
  margin-right: 12px;
  border: 1px solid var(--rili-line-5);
  border-radius: 3px;
  overflow: hidden;
}

/*
 * 「今天」按钮
 *
 * hover / active 用 inset box-shadow 而不是改 border：
 * border 是布局属性，改它会让 52px 宽的按钮在 hover 时撑宽 2px，整组控件位移。
 */
.calendar-month-header .month-time {
  box-sizing: border-box;
  height: 32px;
  width: 52px;
  text-align: center;
  border-left: 1px solid var(--rili-line-5);
  border-right: 1px solid var(--rili-line-5);
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    box-shadow 0.15s ease;
}

.calendar-month-header .month-time:hover {
  color: var(--rili-primary-hover);
  box-shadow: inset 0 0 0 1px var(--rili-primary-hover);
}

.calendar-month-header .month-time:active {
  background-color: var(--rili-bg-fill);
  box-shadow: inset 0 0 0 1px var(--rili-ring-strong);
  color: var(--rili-text-2);
}

/*
 * 已在当月时「今天」不可用。
 *
 * 参考页用 #cbccd2，在白底上太浅，第一眼像按钮坏了；
 * 改成中性灰文字 + 浅底 + default 光标，读作「当前就在这一期」。
 */
.calendar-month-header .month-time.over-time {
  color: var(--rili-text-3);
  background-color: var(--rili-bg-fill);
  cursor: default;
}

.calendar-month-header .month-time.over-time:hover {
  color: var(--rili-text-3);
  background-color: var(--rili-bg-fill);
  box-shadow: none;
}

/*
 * 点「今天」但已在当月：短促高亮一次。
 *
 * 为什么需要：已在当月时「今天」是禁用态，点击没有任何可见反馈，
 * 用户会以为按钮坏了。0.6s 的高亮把「已经在这里了」说清楚。
 */
.calendar-month-header .month-time.today-flash {
  animation: today-flash 0.6s ease;
}

@keyframes today-flash {
  0% {
    background-color: var(--rili-primary-flash);
    color: var(--rili-primary);
  }
  100% {
    background-color: var(--rili-bg-fill);
    color: var(--rili-text-3);
  }
}

/* 外框由父容器 .calendar-month-header-zone 承担，按钮自身只留内部细分隔线 */
.calendar-month-header-btn {
  width: 32px;
  text-align: center;
  box-sizing: border-box;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.calendar-month-header-btn.left-btn {
  border-right: 1px solid var(--rili-line-5);
}

.calendar-month-header-btn.right-btn {
  border-left: 1px solid var(--rili-line-5);
}

.calendar-month-header-btn:hover {
  color: var(--rili-primary-hover);
  background-color: var(--rili-bg-fill);
}

.calendar-month-header-btn:active {
  background-color: var(--rili-bg-fill);
  color: var(--rili-text-2);
}

/* ---------- 日 / 周 / 月 切换 ---------- */
/*
 * 整组共用一个外框 + 轻投影。
 *
 * 为什么：原来三项各自是 #f7f8fb 的裸块，在白色页面上几乎分不出边界，
 * 看上去像三个浮着的字；加外框后它才是一个明确的「分段控件」。
 */
.wecalendar-radio-group {
  display: flex;
  border: 1px solid var(--rili-line-5);
  border-radius: 3px;
  overflow: hidden;
  box-shadow: var(--rili-shadow-xs);
}

.wecalendar-radio-group-item {
  background-color: var(--rili-bg-fill);
  padding: 5px 14px;
  color: var(--rili-text-1);
  font-size: 14px;
  line-height: 22px;
  cursor: pointer;
  user-select: none;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

/* 项与项之间用细分隔线，不各自画圆角（圆角交给整组外框） */
.wecalendar-radio-group-item + .wecalendar-radio-group-item {
  border-left: 1px solid var(--rili-line-5);
}

.wecalendar-radio-group-item:hover {
  color: var(--rili-primary-hover);
}

.wecalendar-radio-group-item.selected {
  background-color: var(--rili-primary-solid);
  color: var(--rili-on-primary);
}

.wecalendar-radio-group-item.selected:hover {
  color: var(--rili-on-primary);
}
</style>
