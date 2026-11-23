<script setup lang="ts">
/**

 * 模板库组件
 * 左侧组件选择面板，支持分组展示和拖拽
 */
import { computed, ref } from 'vue';
import { NCollapse, NCollapseItem, NEmpty, NIcon, NInput, NScrollbar, NTag } from 'naive-ui';
import { GridOutline } from '@vicons/ionicons5';
import type { GridComponentOption } from '../types';

interface Props {
  components: GridComponentOption[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'select', component: GridComponentOption): void;
}>();

/** 搜索关键词 */
const searchKeyword = ref('');

/** 展开的分组 */
const expandedGroups = ref<string[]>(['basic', '原有组件']);

/** 组件分组数据 */
const groupedComponents = computed(() => {
  const groups: Record<string, GridComponentOption[]> = {};

  props.components.forEach(comp => {
    const group = comp.group || '默认组件';
    if (!groups[group]) {
      groups[group] = [];
    }
    groups[group].push(comp);
  });

  return groups;
});

/** 过滤后的分组 */
const filteredGroups = computed(() => {
  if (!searchKeyword.value) {
    return groupedComponents.value;
  }

  const keyword = searchKeyword.value.toLowerCase();
  const filtered: Record<string, GridComponentOption[]> = {};

  Object.entries(groupedComponents.value).forEach(([group, comps]) => {
    const matched = comps.filter(
      c =>
        c.label.toLowerCase().includes(keyword) ||
        c.value.toLowerCase().includes(keyword) ||
        c.description?.toLowerCase().includes(keyword)
    );

    if (matched.length > 0) {
      filtered[group] = matched;
    }
  });

  return filtered;
});

/** 分组键列表 */
const groupKeys = computed(() => Object.keys(filteredGroups.value));

/** 拖拽开始 */
function handleDragStart(event: DragEvent, component: GridComponentOption) {
  if (event.dataTransfer) {
    event.dataTransfer.setData('application/json', JSON.stringify(component));
    event.dataTransfer.effectAllowed = 'copy';
  }
}

/** 选择组件 */
function selectComponent(component: GridComponentOption) {
  emit('select', component);
}
</script>

<template>
  <div class="template-library">
    <!-- 标题 -->
    <div class="library-header">
      <NIcon :component="GridOutline" :size="18" aria-hidden="true" />
      <span>组件库</span>
    </div>

    <!-- 搜索框 -->
    <div class="library-search">
      <NInput v-model:value="searchKeyword" placeholder="搜索组件..." clearable size="small">
        <template #prefix>
          <NIcon aria-hidden="true">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
              <path
                fill-rule="evenodd"
                d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                clip-rule="evenodd"
              />
            </svg>
          </NIcon>
        </template>
      </NInput>
    </div>

    <!-- 组件列表 -->
    <NScrollbar class="library-scroll">
      <div v-if="groupKeys.length === 0" class="empty-state">
        <NEmpty description="未找到组件" size="small" />
      </div>

      <NCollapse
        v-else
        :default-expanded-names="expandedGroups"
        @update:expanded-names="(val: string[]) => (expandedGroups = val)"
      >
        <NCollapseItem v-for="group in groupKeys" :key="group" :title="group" :name="group">
          <template #header>
            <div class="group-header">
              <span>{{ group }}</span>
              <NTag size="tiny" round>{{ filteredGroups[group]?.length || 0 }}</NTag>
            </div>
          </template>

          <div class="component-grid">
            <div
              v-for="comp in filteredGroups[group]"
              :key="comp.value"
              class="component-item"
              draggable="true"
              role="button"
              tabindex="0"
              @dragstart="handleDragStart($event, comp)"
              @click="selectComponent(comp)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="component-icon">
                <NTag size="small" :bordered="false" type="primary">
                  {{ comp.label.charAt(0) }}
                </NTag>
              </div>
              <div class="component-info">
                <div class="component-name">{{ comp.label }}</div>
                <div v-if="comp.description" class="component-desc">
                  {{ comp.description }}
                </div>
              </div>
            </div>
          </div>
        </NCollapseItem>
      </NCollapse>
    </NScrollbar>

    <!-- 提示信息 -->
    <div class="library-tip">
      <span>拖拽组件到画布添加</span>
    </div>
  </div>
</template>

<style scoped>
.template-library {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: rgb(var(--container-bg-color));
  border-right: 1px solid var(--line-color);
}

.library-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
}

.library-search {
  padding: 12px;
  border-bottom: 1px solid var(--line-color);
}

.library-scroll {
  flex: 1;
  overflow: hidden;
}

.empty-state {
  padding: 24px;
  text-align: center;
}

.group-header {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.component-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  padding: 8px;
}

.component-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 8px;
  background: var(--hover-bg-color);
  border: 1px solid transparent;
  border-radius: 6px;
  cursor: grab;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.component-item:hover {
  background: var(--fill-3);
  border-color: rgb(var(--primary-color));
  transform: translateY(-2px);
}

.component-item:active {
  cursor: grabbing;
}

.component-icon {
  display: flex;
  align-items: center;
  justify-content: center;
}

.component-info {
  text-align: center;
  width: 100%;
}

.component-name {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.component-desc {
  font-size: 10px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 2px;
}

.library-tip {
  padding: 8px 12px;
  font-size: 11px;
  color: var(--text-3);
  text-align: center;
  border-top: 1px solid var(--line-color);
  background: var(--hover-bg-color);
}

:deep(.n-collapse-item__header) {
  padding: 8px 12px !important;
}

:deep(.n-collapse-item__content-wrapper) {
  padding: 0 !important;
}

:deep(.n-collapse-item__content-inner) {
  padding: 0 !important;
}
</style>
