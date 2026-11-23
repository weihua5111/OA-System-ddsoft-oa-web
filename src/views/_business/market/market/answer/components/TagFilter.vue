<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NCheckbox, NCheckboxGroup, NIcon, NSpace, NTag } from 'naive-ui';
import { ChevronForwardOutline, FlameOutline } from '@vicons/ionicons5';

export interface TagItem {
  id?: string | number;
  name: string;
  count?: number;
  color?: string;
}

const props = withDefaults(
  defineProps<{
    tags: TagItem[];
    modelValue?: string[];
    viewMode?: 'cloud' | 'list' | 'checkbox';
    showCount?: boolean;
    showHotTags?: boolean;
    showLoadMore?: boolean;
    hotTags?: string[];
    maxSelect?: number;
    multiple?: boolean;
  }>(),
  {
    viewMode: 'cloud',
    showCount: true,
    showHotTags: false,
    showLoadMore: false,
    hotTags: () => ['JavaScript', 'Vue', 'TypeScript', 'React', 'Node.js'],
    maxSelect: 5,
    multiple: true
  }
);

const emit = defineEmits<{
  'update:modelValue': [value: string[]];
  change: [tags: TagItem[]];
  'tag-click': [tag: TagItem];
  'more-click': [];
}>();

// 状态
const selectedValues = ref<string[]>(props.modelValue || []);
const loading = ref(false);
const hasMore = ref(true);
const pageSize = ref(20);
const currentPage = ref(1);

// 计算显示的标签
const displayTags = computed(() => {
  const start = 0;
  const end = currentPage.value * pageSize.value;
  return props.tags.slice(start, end);
});

// 已选中的标签对象
const selectedTags = computed(() => {
  return props.tags.filter(tag => selectedValues.value.includes(tag.name));
});

// 监听选中值变化
watch(
  selectedValues,
  newVal => {
    emit('update:modelValue', newVal);
    emit('change', selectedTags.value);
  },
  { deep: true }
);

// 监听外部值变化
watch(
  () => props.modelValue,
  newVal => {
    selectedValues.value = newVal || [];
  },
  { deep: true }
);

// 计算标签热度
const getTagHeat = (count: number | undefined, index: number): string => {
  if (count && count > 1000) return 'high';
  if (count && count > 500) return 'medium-high';
  if (count && count > 100) return 'medium';
  if (index < 5) return 'medium-low';
  return 'low';
};

// 计算标签大小
const getTagSize = (count: number | undefined, index: number): number => {
  const baseSize = 13;
  if (count && count > 1000) return baseSize + 8;
  if (count && count > 500) return baseSize + 6;
  if (count && count > 100) return baseSize + 4;
  if (count && count > 50) return baseSize + 2;
  if (index < 3) return baseSize + 4;
  if (index < 10) return baseSize + 2;
  return baseSize;
};

// 格式化数量
const formatCount = (count: number | undefined): string => {
  if (!count) return '0';
  if (count >= 10000) return `${(count / 10000).toFixed(1)}w`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return count.toString();
};

// 是否已选中
const isSelected = (tag: TagItem): boolean => {
  return selectedValues.value.includes(tag.name);
};

// 点击标签
const handleTagClick = (tag: TagItem) => {
  if (props.multiple) {
    const index = selectedValues.value.indexOf(tag.name);
    if (index > -1) {
      selectedValues.value = selectedValues.value.filter(v => v !== tag.name);
    } else {
      if (selectedValues.value.length >= props.maxSelect) {
        return;
      }
      selectedValues.value = [...selectedValues.value, tag.name];
    }
  } else {
    selectedValues.value = [tag.name];
  }
  emit('tag-click', tag);
};

// 移除标签
const handleTagRemove = (tag: TagItem) => {
  selectedValues.value = selectedValues.value.filter(v => v !== tag.name);
};

// 清除全部
const handleClearAll = () => {
  selectedValues.value = [];
};

// 查看更多
const handleMoreTags = () => {
  emit('more-click');
};

// 加载更多
const handleLoadMore = async () => {
  loading.value = true;
  currentPage.value++;
  if (displayTags.value.length >= props.tags.length) {
    hasMore.value = false;
  }
  loading.value = false;
};

// 暴露方法
defineExpose({
  getSelectedTags: () => selectedTags.value,
  clearSelection: () => {
    selectedValues.value = [];
  },
  reset: () => {
    selectedValues.value = [];
    currentPage.value = 1;
    hasMore.value = true;
  }
});
</script>

<template>
  <div class="tag-filter">
    <!-- 标签云视图 -->
    <div v-if="viewMode === 'cloud'" class="tag-cloud">
      <div
        v-for="(tag, index) in displayTags"
        :key="tag.id || tag.name"
        class="tag-item"
        :class="[`heat-${getTagHeat(tag.count, index)}`, { active: isSelected(tag) }]"
        :style="{ fontSize: getTagSize(tag.count, index) + 'px' }"
        role="button"
        tabindex="0"
        @click="handleTagClick(tag)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <span class="tag-name">{{ tag.name }}</span>
        <span v-if="showCount" class="tag-count">{{ formatCount(tag.count) }}</span>
      </div>
    </div>

    <!-- 标签列表视图 -->
    <div v-else-if="viewMode === 'list'" class="tag-list">
      <div
        v-for="tag in displayTags"
        :key="tag.id || tag.name"
        class="tag-list-item"
        :class="[{ active: isSelected(tag) }]"
        role="button"
        tabindex="0"
        @click="handleTagClick(tag)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <span class="tag-name">{{ tag.name }}</span>
        <span v-if="showCount" class="tag-count">{{ formatCount(tag.count) }}</span>
      </div>
    </div>

    <!-- 多选标签视图 -->
    <div v-else-if="viewMode === 'checkbox'" class="tag-checkbox">
      <NCheckboxGroup v-model:value="selectedValues">
        <NSpace>
          <NCheckbox v-for="tag in displayTags" :key="tag.id || tag.name" :value="tag.name" :label="tag.name" />
        </NSpace>
      </NCheckboxGroup>
    </div>

    <!-- 热门标签快捷入口 -->
    <div v-if="showHotTags" class="hot-tags">
      <div class="hot-tags-header">
        <span class="hot-title">热门标签</span>
        <NButton text type="primary" size="small" @click="handleMoreTags">
          查看更多
          <template #icon>
            <NIcon aria-hidden="true">
              <NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon>
            </NIcon>
          </template>
        </NButton>
      </div>
      <div class="hot-tags-list">
        <NTag
          v-for="(tag, index) in hotTags"
          :key="index"
          type="info"
          size="small"
          :bordered="false"
          @click="handleTagClick(tag)"
        >
          <template #icon>
            <NIcon size="12" aria-hidden="true">
              <NIcon aria-hidden="true"><FlameOutline /></NIcon>
            </NIcon>
          </template>
          {{ tag }}
        </NTag>
      </div>
    </div>

    <!-- 已选标签 -->
    <div v-if="selectedTags.length > 0" class="selected-tags">
      <div class="selected-header">
        <span class="selected-title">已选标签</span>
        <NButton text type="primary" size="tiny" @click="handleClearAll">清除全部</NButton>
      </div>
      <div class="selected-list">
        <NTag v-for="tag in selectedTags" :key="tag.id || tag.name" closable @close="handleTagRemove(tag)">
          {{ tag.name }}
        </NTag>
      </div>
    </div>

    <!-- 加载更多 -->
    <div v-if="hasMore && showLoadMore" class="load-more">
      <NButton text type="primary" :loading="loading" @click="handleLoadMore">加载更多标签</NButton>
    </div>
  </div>
</template>

<style scoped>
.tag-filter {
  padding: 8px 0;
}

/* 标签云视图 */
.tag-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: flex-start;
}

.tag-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 18px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  background: var(--hover-bg-color);
  user-select: none;
}

.tag-item:hover {
  transform: scale(1.05);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.tag-item.active {
  transform: scale(1.05);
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

.heat-medium-high {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
  color: #fff;
}

.heat-medium {
  background: rgba(102, 126, 234, 0.15);
  color: #667eea;
}

.heat-medium-low {
  background: rgba(102, 126, 234, 0.08);
  color: #667eea;
}

.heat-low {
  background: var(--fill-3);
  color: var(--text-2);
}

/* 列表视图 */
.tag-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.tag-list-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.tag-list-item:hover {
  background: var(--surface-bg-color);
}

.tag-list-item.active {
  background: rgba(102, 126, 234, 0.1);
  color: #667eea;
}

.tag-list-item .tag-name {
  font-size: 14px;
}

.tag-list-item .tag-count {
  font-size: 12px;
  color: var(--text-3);
}

/* 热门标签 */
.hot-tags {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

.hot-tags-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.hot-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.hot-tags-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* 已选标签 */
.selected-tags {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

.selected-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.selected-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.selected-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* 加载更多 */
.load-more {
  text-align: center;
  margin-top: 16px;
  padding-top: 16px;
}
</style>
