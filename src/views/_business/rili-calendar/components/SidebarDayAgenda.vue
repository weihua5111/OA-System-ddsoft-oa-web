<script setup lang="ts">
/**
 * 20261106-chenweihua-侧栏「选中日日程」列表
 *
 * 依赖：@/components/custom/svg-icon.vue、../assets/web-empty.png、../utils/calendarItems
 * 被依赖：components/CalendarSidebar.vue
 * 约束：
 *  1. 只渲染选中日的条目（全天条目排最前），点击条目回调给页面层：
 *     个人日程进编辑器、流程实例开详情页；
 *  2. 空态沿用参考页的插画 + 「暂无日程」文案，并给一个新建入口；
 *  3. 组件保持轻量，不持有数据源。
 */
import SvgIcon from '@/components/custom/svg-icon.vue';
import { $t } from '@/locales';
import emptyLogoUrl from '../assets/web-empty.png';
import { EVENT_TYPE_NAMES, itemUrgencyClass } from '../utils/calendarItems';
import type { CalendarItem } from '../utils/calendarItems';

interface Props {
  /** 选中日标题：今天 (周三) */
  dateLabel: string;
  /** 选中日的条目 */
  items: CalendarItem[];
  /** 是否加载中 */
  loading?: boolean;
  /** 加载失败文案 */
  error?: string;
}

withDefaults(defineProps<Props>(), {
  loading: false,
  error: ''
});

const emit = defineEmits<{
  selectItem: [item: CalendarItem];
  create: [];
}>();

defineOptions({ name: 'RiliSidebarDayAgenda' });

function timeLabel(item: CalendarItem): string {
  if (item.allDay) return $t('calendar.allDay');
  const pad = (n: number) => `${n}`.padStart(2, '0');
  return `${pad(item.start.getHours())}:${pad(item.start.getMinutes())}`;
}

function metaLabel(item: CalendarItem): string {
  if (item.source === 'flow') return item.location || '';
  return item.personal?.eventTypeName || EVENT_TYPE_NAMES[item.eventType || 'personal'] || '';
}
</script>

<template>
  <div class="event-list-mode">
    <div class="date-title">
      <span>{{ dateLabel }}</span>
      <button type="button" class="date-add" :title="$t('calendar.addSchedule')" @click="emit('create')">
        <SvgIcon icon="carbon:add" class="icon" />
      </button>
    </div>

    <div v-if="loading" class="hint">{{ $t('calendar.loading') }}</div>

    <!-- 部分来源失败时已加载的条目仍然有效：提示放在列表上方，不整片替换 -->
    <div v-else-if="items.length" class="day-items">
      <div v-if="error" class="hint error">{{ error }}</div>
      <div
        v-for="item in items"
        :key="item.key"
        class="day-item"
        :class="itemUrgencyClass(item)"
        :style="{ '--item-color': item.color }"
        :title="item.title"
        @click="emit('selectItem', item)"
      >
        <span class="day-item-bar" />
        <div class="day-item-body">
          <div class="day-item-title">{{ item.title }}</div>
          <div class="day-item-meta">
            <span class="time">{{ timeLabel(item) }}</span>
            <span v-if="metaLabel(item)" class="meta">{{ metaLabel(item) }}</span>
          </div>
        </div>
        <SvgIcon
          v-if="item.recurrenceRule && item.recurrenceRule !== 'NONE'"
          icon="mdi:repeat"
          class="day-item-repeat"
        />
      </div>
    </div>

    <div v-else-if="error" class="hint error">{{ error }}</div>

    <div v-else class="empty">
      <img class="logo" :src="emptyLogoUrl" alt="" />
      <div class="text-title">{{ $t('calendar.noSchedule') }}</div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.event-list-mode {
  padding: 16px 8px 32px 16px;
  overflow-y: auto;
  flex: 1;
}

.date-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 500;
  color: var(--rili-text-1);
  line-height: 16px;
  margin-bottom: 16px;
}

.date-add {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  color: var(--rili-primary);
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 2px;
}

.date-add:hover {
  background: var(--rili-primary-tint);
}

.date-add .icon {
  font-size: 16px;
}

.hint {
  font-size: 12px;
  color: var(--rili-text-3);
  text-align: center;
  padding: 24px 0;
}

.hint.error {
  color: var(--rili-badge-work);
}

.day-items {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.day-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 6px 8px;
  cursor: pointer;
  border-radius: 3px;
}

.day-item:hover {
  background: var(--rili-bg-subtle);
}

/*
 * 20261127-chenweihua：流程条目按紧急程度着色，与流程详情页顶栏同口径
 * （紧急=--warn-soft/--warn-text，非常紧急=--danger-soft/--danger-text）。
 * 左侧色条继续表达条目的来源/状态，档位只体现在底色与标题文字色上；
 * 写在 .day-item:hover 之后，紧急条目悬停时不会被灰色 hover 底冲淡档位色。
 * 一般档位不加类，保持透明底与原文字色。
 */
.day-item.is-urgent {
  background: var(--warn-soft);
}

.day-item.is-very-urgent {
  background: var(--danger-soft);
}

.day-item.is-urgent .day-item-title {
  color: var(--warn-text);
}

.day-item.is-very-urgent .day-item-title {
  color: var(--danger-text);
}

.day-item-bar {
  width: 3px;
  align-self: stretch;
  flex-shrink: 0;
  background: var(--item-color);
  border-radius: 2px;
}

.day-item-body {
  flex: 1;
  min-width: 0;
}

.day-item-title {
  font-size: 13px;
  color: var(--rili-text-1);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.day-item-meta {
  display: flex;
  gap: 6px;
  margin-top: 2px;
  font-size: 11px;
  color: var(--rili-text-3);
  overflow: hidden;
  white-space: nowrap;
}

.day-item-meta .time {
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.day-item-meta .meta {
  overflow: hidden;
  text-overflow: ellipsis;
}

.day-item-repeat {
  font-size: 14px;
  color: var(--rili-text-3);
  flex-shrink: 0;
  margin-top: 2px;
}

.empty {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding-top: 24px;
}

.empty .logo {
  width: 88px;
  height: 88px;
  object-fit: contain;
  opacity: 0.92;
}

html.dark .empty .logo {
  filter: brightness(0.62) saturate(0.9);
  opacity: 0.85;
}

.empty .text-title {
  font-family: var(--font-sans);
  font-size: 14px;
  color: var(--rili-text-3);
  text-align: center;
  line-height: 22px;
  margin-top: 8.78px;
}
</style>
