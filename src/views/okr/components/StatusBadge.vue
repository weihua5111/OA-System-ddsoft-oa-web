<script setup lang="ts">
/**
 * OKR 状态徽章（O 状态 / KR 状态 / 周期状态 / 阻塞状态 四合一）
 * 20261010-chenweihua:四类状态字典结构完全一致，合并成一个组件 + 合并字典查表，
 * 比拆四个几乎一样的组件好维护；未知状态回退中性灰，避免把裸枚举值渲染到界面。
 */
import { computed } from 'vue';
import {
  BLOCKER_STATUS_COLOR,
  BLOCKER_STATUS_LABEL,
  CYCLE_STATUS_COLOR,
  CYCLE_STATUS_LABEL,
  OBJECTIVE_STATUS_COLOR,
  OBJECTIVE_STATUS_LABEL
} from '@/types/api/okr';
import { OKR_FALLBACK_COLOR } from '@/views/okr/tokens';

const props = withDefaults(
  defineProps<{
    /** 状态值 */
    status: string;
    /** 徽章尺寸 */
    size?: 'tiny' | 'small' | 'medium';
    /** 是否显示圆点 */
    showDot?: boolean;
  }>(),
  { size: 'small', showDot: true }
);

/** 四类状态字典合并为一张表，用 Object.assign 避免手写 12 条映射 */
const LABEL_MAP: Record<string, string> = {
  ...OBJECTIVE_STATUS_LABEL,
  ...CYCLE_STATUS_LABEL,
  ...BLOCKER_STATUS_LABEL
};

const COLOR_MAP: Record<string, string> = {
  ...OBJECTIVE_STATUS_COLOR,
  ...CYCLE_STATUS_COLOR,
  ...BLOCKER_STATUS_COLOR
};

/** 未登记状态的兜底色（与 CONFIDENCE 未知回退同策略，统一取自 tokens） */
const FALLBACK_COLOR = OKR_FALLBACK_COLOR;

const label = computed(() => LABEL_MAP[props.status] ?? props.status);
const color = computed(() => COLOR_MAP[props.status] ?? FALLBACK_COLOR);
</script>

<template>
  <span class="okr-status-badge" :class="`okr-status-badge--${size}`">
    <i v-if="showDot" class="okr-status-badge__dot" :style="{ background: color }" />
    <span class="okr-status-badge__text" :style="{ color }">{{ label }}</span>
  </span>
</template>

<style scoped>
.okr-status-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--okr-space-inline);
  border-radius: var(--okr-radius-badge);
  background: var(--okr-surface-muted);
  font-weight: 500;
  font-family: var(--okr-font-family);
}

.okr-status-badge--tiny {
  padding: 1px 6px;
  font-size: 11px;
  line-height: var(--okr-font-micro-line);
}

.okr-status-badge--small {
  padding: 2px 8px;
  font-size: 12px;
  line-height: 18px;
}

.okr-status-badge--medium {
  padding: 4px 10px;
  font-size: 13px;
  line-height: 20px;
}

.okr-status-badge__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.okr-status-badge__text {
  white-space: nowrap;
}
</style>
