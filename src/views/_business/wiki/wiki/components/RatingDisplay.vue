<template>
  <div class="rating-display">
    <!-- 星级评分展示 -->
    <div class="rating-stars">
      <template v-for="i in 5" :key="i">
        <div
          :class="[
            'star',
            {
              'star-full': i <= fullStars,
              'star-half': i === halfStar && hasHalfStar,
              'star-empty': i > fullStars && (!hasHalfStar || i > halfStar)
            }
          ]"
          @mouseenter="handleStarHover(i)"
          @mouseleave="handleStarLeave"
          @click="handleStarClick(i)"
        >
          <n-icon size="20" color="#ffd700" aria-hidden="true">
            <Star v-if="i <= fullStars" />
            <StarHalf v-else-if="i === halfStar && hasHalfStar" />
            <StarOutline v-else />
          </n-icon>
        </div>
      </template>
    </div>

    <!-- 评分数值 -->
    <div class="rating-value" v-if="showValue">
      <span class="value">{{ displayRating }}</span>
      <span class="max">/5</span>
      <span class="count" v-if="showCount">({{ formatCount(ratingCount) }}人评分)</span>
    </div>

    <!-- 评分描述 -->
    <div class="rating-desc" v-if="showDesc">
      <span class="desc-text">{{ ratingDescription }}</span>
    </div>

    <!-- 交互式评分 -->
    <div class="rating-interaction" v-if="interactive && !readonly">
      <n-button
        v-if="!hasRated"
        type="primary"
        size="small"
        :disabled="hoverRating === 0 && tempRating === 0"
        @click="submitRating"
      >
        评分
      </n-button>
      <n-button
        v-else
        text
        type="warning"
        size="small"
        @click="handleUndoRating"
      >
        {{ hasRated ? '修改评分' : '' }}
      </n-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { NIcon, NButton, useMessage } from 'naive-ui';
;

interface StarIconProps {
  fill?: string;
  size?: string | number;
}

const StarHalf = {
  name: 'StarHalf',
  props: ['fill', 'size'],
  template: `
    <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <defs>
        <linearGradient :id="'half-' + $attrs.style">
          <stop offset="50%" stop-color="currentColor" />
          <stop offset="50%" stop-color="transparent" />
        </linearGradient>
      </defs>
      <polygon
        points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
        :fill="'url(#half-' + ($attrs.style || 'default') + ')'"
        stroke="currentColor"
      />
    </svg>
  `
};

interface Props {
  rating?: number;
  ratingCount?: number;
  readonly?: boolean;
  interactive?: boolean;
  showValue?: boolean;
  showCount?: boolean;
  showDesc?: boolean;
  size?: 'small' | 'medium' | 'large';
}

const props = withDefaults(defineProps<Props>(), {
  rating: 0,
  ratingCount: 0,
  readonly: false,
  interactive: false,
  showValue: true,
  showCount: true,
  showDesc: false,
  size: 'medium'
});

const emit = defineEmits<{
  (e: 'rate', rating: number): void;
  (e: 'update:rating', rating: number): void;
}>();

const message = useMessage();

const hoverRating = ref(0);
const tempRating = ref(0);
const hasRated = ref(false);

const displayRating = computed(() => {
  if (hoverRating.value > 0) return hoverRating.value;
  if (tempRating.value > 0) return tempRating.value;
  return props.rating;
});

const fullStars = computed(() => {
  const rating = hoverRating.value || props.rating || 0;
  return Math.floor(rating);
});

const hasHalfStar = computed(() => {
  const rating = hoverRating.value || props.rating || 0;
  return rating % 1 >= 0.5;
});

const halfStar = computed(() => fullStars.value + 1);

const ratingDescription = computed(() => {
  const rating = displayRating.value;
  if (rating >= 4.5) return '非常好';
  if (rating >= 3.5) return '很好';
  if (rating >= 2.5) return '一般';
  if (rating >= 1.5) return '较差';
  if (rating > 0) return '很差';
  return '暂无评分';
});

const handleStarHover = (index: number) => {
  if (!props.readonly) {
    hoverRating.value = index;
  }
};

const handleStarLeave = () => {
  hoverRating.value = 0;
};

const handleStarClick = (index: number) => {
  if (props.readonly) return;
  
  tempRating.value = index;
  hasRated.value = true;
  emit('rate', index);
  emit('update:rating', index);
  message.success(`您给出了 ${index} 星评分`);
};

const submitRating = () => {
  const ratingToSubmit = hoverRating.value || tempRating.value;
  if (ratingToSubmit > 0) {
    hasRated.value = true;
    emit('rate', ratingToSubmit);
    emit('update:rating', ratingToSubmit);
    message.success(`您给出了 ${ratingToSubmit} 星评分`);
  }
};

const handleUndoRating = () => {
  hasRated.value = false;
  tempRating.value = 0;
};

const formatCount = (count: number): string => {
  if (count >= 10000) {
    return (count / 10000).toFixed(1) + 'w';
  }
  if (count >= 1000) {
    return (count / 1000).toFixed(1) + 'k';
  }
  return count.toString();
};

watch(() => props.rating, (newVal) => {
  if (newVal > 0) {
    hasRated.value = true;
  }
});
</script>

<style scoped>
.rating-display {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.rating-stars {
  display: flex;
  align-items: center;
  gap: 2px;
}

.star {
  cursor: pointer;
  transition: transform 0.2s;
}

.star:hover {
  transform: scale(1.2);
}

.star-empty {
  opacity: 0.4;
}

.rating-value {
  display: flex;
  align-items: baseline;
  gap: 2px;
}

.value {
  font-size: 18px;
  font-weight: 600;
  color: #ff9800;
}

.max {
  font-size: 12px;
  color: #999;
}

.count {
  font-size: 12px;
  color: #999;
  margin-left: 4px;
}

.rating-desc {
  margin-left: 8px;
}

.desc-text {
  font-size: 14px;
  color: #666;
}

.rating-interaction {
  margin-left: 8px;
}

/* 尺寸变体 */
.rating-display.size-small .star {
  transform: scale(0.8);
}

.rating-display.size-small .star:hover {
  transform: scale(1);
}

.rating-display.size-small .value {
  font-size: 14px;
}

.rating-display.size-large .star {
  transform: scale(1.2);
}

.rating-display.size-large .star:hover {
  transform: scale(1.4);
}

.rating-display.size-large .value {
  font-size: 24px;
}
</style>
