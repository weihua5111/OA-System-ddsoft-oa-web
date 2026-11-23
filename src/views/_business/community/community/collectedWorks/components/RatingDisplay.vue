<script setup lang="ts">
/**
 * 评分展示组件
 * 显示星级评分，支持只读和可编辑模式
 * @author chenweihua
 */
import { computed, ref } from 'vue';

const props = withDefaults(defineProps<Props>(), {
  score: 0,
  count: 0,
  readonly: true,
  maxStars: 5,
  size: 'medium',
  showScore: true,
  showCount: true
});

const emit = defineEmits<{
  (e: 'update:score', value: number): void;
  (e: 'rate', value: number): void;
}>();

defineOptions({ name: 'RatingDisplay' });

interface Props {
  /** 当前评分 */
  score?: number;
  /** 评分人数 */
  count?: number;
  /** 是否只读模式 */
  readonly?: boolean;
  /** 最大星数 */
  maxStars?: number;
  /** 尺寸：small, medium, large */
  size?: 'small' | 'medium' | 'large';
  /** 显示数字评分 */
  showScore?: boolean;
  /** 显示评分人数 */
  showCount?: boolean;
}

const currentScore = ref(props.score);
const hoverScore = ref(0);

const displayScore = computed(() => {
  return hoverScore.value || currentScore.value;
});

const stars = computed(() => {
  const result: Array<{ index: number; filled: boolean; half: boolean }> = [];
  const score = displayScore.value;

  for (let i = 1; i <= props.maxStars; i++) {
    if (score >= i) {
      result.push({ index: i, filled: true, half: false });
    } else if (score >= i - 0.5) {
      result.push({ index: i, filled: false, half: true });
    } else {
      result.push({ index: i, filled: false, half: false });
    }
  }
  return result;
});

const sizeClass = computed(() => {
  return `stars-${props.size}`;
});

function handleMouseEnter(index: number) {
  if (!props.readonly) {
    hoverScore.value = index;
  }
}

function handleMouseLeave() {
  if (!props.readonly) {
    hoverScore.value = 0;
  }
}

function handleClick(index: number) {
  if (props.readonly) return;

  currentScore.value = index;
  emit('update:score', index);
  emit('rate', index);
  window.$message.success(`您给出了 ${index} 星评价`);
}

function formatCount(num: number): string {
  if (num >= 10000) {
    return `${(num / 10000).toFixed(1)}万人评分`;
  }
  if (num >= 1000) {
    return `${Math.floor(num / 1000)}k+人评分`;
  }
  return `${num}人评分`;
}

const formatScore = (score?: number) => {
  return (score || 0).toFixed(1);
};
</script>

<template>
  <div class="rating-display" :class="{ clickable: !readonly }">
    <!-- 星级显示 -->
    <div class="stars" :class="sizeClass">
      <span
        v-for="star in stars"
        :key="star.index"
        class="star"
        role="button"
        tabindex="0"
        @mouseenter="handleMouseEnter(star.index)"
        @mouseleave="handleMouseLeave"
        @click="handleClick(star.index)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <!-- 满星 -->
        <icon-park-outline-star v-if="star.filled" theme="filled" />
        <!-- 半星 -->
        <icon-park-outline-star-half-one v-else-if="star.half" theme="filled" />
        <!-- 空星 -->
        <icon-park-outline-star v-else />
      </span>
    </div>

    <!-- 数字评分 -->
    <span v-if="showScore && score > 0" class="score-text">
      {{ formatScore(score) }}
    </span>

    <!-- 评分人数 -->
    <span v-if="showCount && count > 0" class="count-text">
      {{ formatCount(count) }}
    </span>
  </div>
</template>

<style scoped>
.rating-display {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.rating-display.clickable .star {
  cursor: pointer;
  transition:
    transform 0.2s,
    color 0.2s;
}

.rating-display.clickable .star:hover {
  transform: scale(1.2);
}

.stars {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.stars-small {
  gap: 1px;
}

.stars-small .star {
  font-size: 14px;
  color: var(--n-warning-color);
}

.stars-medium .star {
  font-size: 18px;
  color: var(--n-warning-color);
}

.stars-large .star {
  font-size: 24px;
  color: var(--n-warning-color);
}

.stars .star:not(.filled):not(.half) {
  color: var(--n-border-color);
}

.score-text {
  font-size: 16px;
  font-weight: 600;
  color: var(--n-warning-color);
}

.count-text {
  font-size: 12px;
  color: var(--n-text-color-3);
}
</style>
