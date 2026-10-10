<script setup lang="ts">
/**
 * OKR KR 权重 + 达成进度条
 * 20261010-chenweihua:条上标出 start / target 两个绝对位置点，
 * 让「基线→目标→当前」的三点关系一眼可见，这是 KR 讨论时最常被追问的信息。
 */
import { computed } from 'vue';
import { ACHIEVEMENT_COLOR } from '@/types/api/okr';
import { calcAchievement, calcProgress } from '@/views/okr/utils/score';

const props = withDefaults(
  defineProps<{
    /** KR 权重 0-100 */
    weight?: number;
    /** 当前达成度 0-100 */
    achievement?: number;
    /** 期初基线值，用于在条上标 start 起点 */
    startValue?: number;
    /** 目标值，用于在条上标 target 终点 */
    targetValue?: number;
    /** 当前值，用于在条上标当前位置 */
    currentValue?: number;
    /** 指标方向：DOWN 型基线在右、目标在左，标记需反向摆放 */
    direction?: 'UP' | 'DOWN';
    /** 紧凑模式（表格内嵌） */
    compact?: boolean;
    /** 条宽 */
    width?: string;
  }>(),
  {
    weight: 0,
    achievement: 0,
    startValue: 0,
    targetValue: 0,
    currentValue: 0,
    direction: 'UP',
    compact: false,
    width: '100%'
  }
);

/** 达成度 → 语义色；用 calcAchievement 派生保证三档口径全站一致 */
const barColor = computed(() => {
  const progress = props.achievement / 100;
  return ACHIEVEMENT_COLOR[calcAchievement(progress)];
});

const clamped = computed(() => Math.min(Math.max(props.achievement, 0), 100));

/** 三个标记点：起点永远在 0%，终点 100%，当前位置按达成度 */
const markers = computed(() => {
  const list = [{ key: 'start', left: 0 }];
  if (props.currentValue !== props.startValue) {
    list.push({
      key: 'current',
      left: Math.min(
        Math.max(
          calcProgress({
            start: props.startValue,
            target: props.targetValue,
            current: props.currentValue,
            direction: props.direction
          }) * 100,
          0
        ),
        100
      )
    });
  }
  list.push({ key: 'target', left: 100 });
  return list;
});
</script>

<template>
  <div class="okr-kr-weight-bar" :class="{ 'okr-kr-weight-bar--compact': compact }" :style="{ width }">
    <div class="okr-kr-weight-bar__meta">
      <span class="okr-kr-weight-bar__weight">权重 {{ weight }}%</span>
      <span class="okr-kr-weight-bar__value">{{ achievement.toFixed(1) }}%</span>
    </div>
    <div class="okr-kr-weight-bar__track">
      <div class="okr-kr-weight-bar__fill" :style="{ width: `${clamped}%`, background: barColor }" />
      <i
        v-for="marker in markers"
        :key="marker.key"
        class="okr-kr-weight-bar__marker"
        :class="`okr-kr-weight-bar__marker--${marker.key}`"
        :style="{ left: `${marker.left}%` }"
      />
    </div>
  </div>
</template>

<style scoped>
.okr-kr-weight-bar {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.okr-kr-weight-bar__meta {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  line-height: var(--okr-font-micro-line);
  color: var(--okr-text-tertiary);
  font-variant-numeric: tabular-nums;
}

.okr-kr-weight-bar__track {
  position: relative;
  height: 8px;
  border-radius: var(--okr-radius-pill);
  background: var(--okr-surface-muted);
}

.okr-kr-weight-bar--compact .okr-kr-weight-bar__track {
  height: 6px;
}

.okr-kr-weight-bar__fill {
  height: 100%;
  border-radius: var(--okr-radius-pill);
  transition: width 0.4s ease;
}

.okr-kr-weight-bar__marker {
  position: absolute;
  top: 50%;
  width: 6px;
  height: 6px;
  margin-left: -3px;
  border-radius: 50%;
  background: var(--okr-surface);
  border: 1px solid var(--okr-border-strong);
  transform: translateY(-50%);
}

.okr-kr-weight-bar__marker--current {
  width: 8px;
  height: 8px;
  margin-left: -4px;
  border-color: var(--okr-text-secondary);
}
</style>
