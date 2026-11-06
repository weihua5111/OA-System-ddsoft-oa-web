<script setup lang="ts">
/**
 * OKR KR 权重 + 达成进度条
 * 20261010-chenweihua:条上标出 start / target 两个绝对位置点，
 * 让「基线→目标→当前」的三点关系一眼可见，这是 KR 讨论时最常被追问的信息。
 *
 * 20261106-chenweihua：接线后端契约改两处 ——
 * 1. 语义色改用与评分页同一档口径（`scoreLevelOf` + `SCORE_LEVEL_COLOR`）。
 *    旧的 `ACHIEVEMENT_COLOR[calcAchievement()]` 三档是 mock 时代自定的，后端没有对应枚举，
 *    同一进度在进度条上绿、在评分页蓝，是「同一事实两种颜色」。
 * 2. `direction` 取后端小写码 `increase | decrease`（旧的大写 UP/DOWN 后端不认）。
 */
import { computed } from 'vue';
import { PLACEHOLDER, scoreLevelColor } from '@/views/okr/utils/format';
import { calcProgressPercent, scoreLevelOf } from '@/views/okr/utils/score';
import type { KrDirection } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    /** KR 权重 0-100 */
    weight?: number;
    /** 当前达成度 0-100；🔴 null = 算不出（无可评分 KR 或未传），显示 -- 而不是伪造成 0% */
    achievement?: number | null;
    /** 期初基线值，用于在条上标 start 起点 */
    startValue?: number;
    /** 目标值，用于在条上标 target 终点 */
    targetValue?: number;
    /** 当前值，用于在条上标当前位置 */
    currentValue?: number;
    /**
     * 指标方向：decrease 型基线在右、目标在左，标记需反向摆放。
     * 🔴 允许 null —— `OkrKeyResult.direction` 是可空列（历史数据未填），
     * 表格直接透传现值，不能强迫每个调用点都先兜成 increase。
     */
    direction?: KrDirection | null;
    /** 紧凑模式（表格内嵌） */
    compact?: boolean;
    /** 条宽 */
    width?: string;
  }>(),
  {
    weight: 0,
    achievement: null,
    startValue: 0,
    targetValue: 0,
    currentValue: 0,
    direction: 'increase',
    compact: false,
    width: '100%'
  }
);

/** 达成度 → 语义色，与评分页档位同源；null 走 scoreLevelColor 的空档灰，不猜颜色 */
const barColor = computed(() =>
  scoreLevelColor(scoreLevelOf(props.achievement === null ? null : props.achievement / 100))
);

/** 无数据时条子画空（0%），而不是画一根 0% 的红条——后者看着像「已评分且为零」 */
const clamped = computed(() => {
  if (props.achievement === null) return 0;
  return Math.min(Math.max(props.achievement, 0), 100);
});

/** 达成度读数：null 显示 --，与评分页、详情页的空值口径一致 */
const achievementText = computed(() => (props.achievement === null ? PLACEHOLDER : `${props.achievement.toFixed(1)}%`));

/** 三个标记点：起点永远在 0%，终点 100%，当前位置按达成度 */
const markers = computed(() => {
  const list = [{ key: 'start', left: 0 }];
  if (props.currentValue !== props.startValue) {
    list.push({
      key: 'current',
      left: calcProgressPercent({
        start: props.startValue,
        target: props.targetValue,
        current: props.currentValue,
        direction: props.direction
      })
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
      <span class="okr-kr-weight-bar__value">{{ achievementText }}</span>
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
