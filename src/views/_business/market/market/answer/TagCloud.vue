<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    tags: string[];
    showCount?: boolean;
    showLegend?: boolean;
    counts?: Record<string, number>;
  }>(),
  {
    showCount: false,
    showLegend: false,
    counts: () => ({})
  }
);

const emit = defineEmits(['tag-click']);

// 根据索引计算标签热度等级
const getTagHeat = (index: number): string => {
  const heat = index % 5;
  if (heat === 0) return 'high';
  if (heat <= 2) return 'medium';
  return 'low';
};

// 根据索引计算标签大小
const getTagSize = (index: number): number => {
  const baseSize = 13;
  const heat = index % 5;
  if (heat === 0) return baseSize + 6;
  if (heat === 1) return baseSize + 4;
  if (heat === 2) return baseSize + 2;
  if (heat === 3) return baseSize;
  return baseSize - 1;
};

// 获取标签数量
const getTagCount = (index: number): number => {
  const tag = props.tags[index];
  return props.counts[tag] || Math.floor(Math.random() * 1000) + 100;
};

// 点击标签
const handleTagClick = (tag: string) => {
  emit('tag-click', tag);
};
</script>

<template>
  <div class="tag-cloud">
    <div class="tags-wrapper">
      <div
        v-for="(tag, index) in tags"
        :key="index"
        class="tag-item"
        :class="[`heat-${getTagHeat(index)}`]"
        :style="{ fontSize: getTagSize(index) + 'px' }"
        role="button"
        tabindex="0"
        @click="handleTagClick(tag)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <span class="tag-name">{{ tag }}</span>
        <span v-if="showCount" class="tag-count">{{ getTagCount(index) }}</span>
      </div>
    </div>
    <div v-if="showLegend" class="tag-legend">
      <span class="legend-item">
        <span class="legend-dot heat-high"></span>
        热门
      </span>
      <span class="legend-item">
        <span class="legend-dot heat-medium"></span>
        一般
      </span>
      <span class="legend-item">
        <span class="legend-dot heat-low"></span>
        冷门
      </span>
    </div>
  </div>
</template>

<style scoped>
.tag-cloud {
  padding: 8px 0;
}

.tags-wrapper {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: flex-start;
}

.tag-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 16px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  background: var(--hover-bg-color);
}

.tag-item:hover {
  transform: scale(1.05);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.tag-name {
  font-weight: 500;
}

.tag-count {
  font-size: 11px;
  opacity: 0.7;
}

/* 热度样式 */
.heat-high {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
}

.heat-medium {
  background: rgba(102, 126, 234, 0.1);
  color: #667eea;
}

.heat-low {
  background: var(--fill-3);
  color: var(--text-2);
}

/* 图例 */
.tag-legend {
  display: flex;
  justify-content: center;
  gap: 20px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-3);
}

.legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.legend-dot.heat-high {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.legend-dot.heat-medium {
  background: rgba(102, 126, 234, 0.3);
}

.legend-dot.heat-low {
  background: #e0e0e0;
}
</style>
