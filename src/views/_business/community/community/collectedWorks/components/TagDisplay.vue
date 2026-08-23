<script setup lang="ts">
/**
 * 标签展示组件
 * 支持标签的展示、筛选、编辑
 * @author chenweihua
 */
import { ref, computed } from 'vue';

defineOptions({ name: 'TagDisplay' });

interface Props {
  /** 标签列表（JSON字符串或数组） */
  tags?: string | string[];
  /** 是否只读模式 */
  readonly?: boolean;
  /** 最大显示数量，0表示全部显示 */
  maxShow?: number;
  /** 标签类型：default, primary, info, success, warning, error */
  tagType?: 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error';
  /** 是否可点击筛选 */
  clickable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  tags: () => [],
  readonly: false,
  maxShow: 0,
  tagType: 'default',
  clickable: false
});

const emit = defineEmits<{
  (e: 'tag-click', tag: string): void;
  (e: 'tags-change', tags: string[]): void;
}>();

const localTags = ref<string[]>([]);

function parseTags() {
  if (Array.isArray(props.tags)) {
    localTags.value = props.tags;
  } else if (typeof props.tags === 'string') {
    try {
      localTags.value = JSON.parse(props.tags);
    } catch {
      localTags.value = props.tags.split(',').filter(Boolean);
    }
  } else {
    localTags.value = [];
  }
}

const displayTags = computed(() => {
  parseTags();
  if (props.maxShow > 0 && localTags.value.length > props.maxShow) {
    return {
      visible: localTags.value.slice(0, props.maxShow),
      hidden: localTags.value.length - props.maxShow
    };
  }
  return { visible: localTags.value, hidden: 0 };
});

function handleTagClick(tag: string) {
  if (props.clickable) {
    emit('tag-click', tag);
  }
}

function getTagColor(index: number): 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error' {
  if (props.tagType !== 'default') return props.tagType;
  const colors: Array<'default' | 'primary' | 'info' | 'success' | 'warning' | 'error'> = [
    'default',
    'primary',
    'info',
    'success',
    'warning'
  ];
  return colors[index % colors.length];
}

parseTags();
</script>

<template>
  <div class="tag-display">
    <!-- 空状态 -->
    <span v-if="localTags.length === 0" class="no-tags">暂无标签</span>

    <!-- 标签列表 -->
    <template v-else>
      <n-tag
        v-for="(tag, index) in displayTags.visible"
        :key="index"
        :type="getTagColor(index)"
        :bordered="false"
        :clickable="clickable"
        size="small"
        round
        @click="handleTagClick(tag)"
      >
        {{ tag }}
      </n-tag>

      <!-- 隐藏的标签数量 -->
      <n-tooltip v-if="displayTags.hidden > 0" trigger="hover">
        <template #trigger>
          <n-tag type="info" :bordered="false" size="small" round>
            +{{ displayTags.hidden }}
          </n-tag>
        </template>
        <div class="hidden-tags">
          <span
            v-for="(tag, index) in localTags.slice(maxShow)"
            :key="index"
            class="hidden-tag-item"
          >
            {{ tag }}
          </span>
        </div>
      </n-tooltip>
    </template>
  </div>
</template>

<style scoped>
.tag-display {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.no-tags {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.hidden-tags {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-width: 200px;
}

.hidden-tag-item {
  font-size: 12px;
  padding: 2px 4px;
  background: var(--n-color-target);
  border-radius: 4px;
}
</style>
