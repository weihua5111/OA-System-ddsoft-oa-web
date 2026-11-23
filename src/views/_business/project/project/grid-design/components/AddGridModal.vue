<script setup lang="ts">
/**
 * 新建网格弹窗组件
 * 用于选择要添加的组件
 *
 * 功能说明：
 * 1. 组件选择列表展示
 * 2. 分组筛选
 * 3. 搜索功能
 */
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NEmpty, NGi, NGrid, NIcon, NInput, NModal, NSelect, NSpace, NTag } from 'naive-ui';
import type { GridComponentOption } from '../types';

interface Props {
  /** 弹窗是否可见 */
  visible: boolean;
  /** 可用组件列表 */
  components: GridComponentOption[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'add-grid', component: string): void;
}>();

/** 搜索关键词 */
const searchKeyword = ref('');
/** 选中的组件 */
const selectedComponent = ref<string | null>(null);
/** 选中的分组 */
const selectedGroup = ref<string | null>(null);

/** 组件分组选项 */
const groupOptions = computed(() => {
  const groups = new Set<string>();
  props.components.forEach(c => {
    if (c.group) groups.add(c.group);
  });
  return [{ label: '全部', value: 'all' }, ...Array.from(groups).map(g => ({ label: g, value: g }))];
});

/** 过滤后的组件列表 */
const filteredComponents = computed(() => {
  let result = props.components;

  // 按分组过滤
  if (selectedGroup.value && selectedGroup.value !== 'all') {
    result = result.filter(c => c.group === selectedGroup.value);
  }

  // 按关键词搜索
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(
      c =>
        c.label.toLowerCase().includes(keyword) ||
        c.value.toLowerCase().includes(keyword) ||
        c.description?.toLowerCase().includes(keyword)
    );
  }

  return result;
});

/** 是否确认按钮可用 */
const confirmDisabled = computed(() => !selectedComponent.value);

/** 组件选项（用于选择器） */
const componentOptions = computed(() =>
  filteredComponents.value.map(c => ({
    label: c.label,
    value: c.value,
    description: c.description
  }))
);

/** 处理确认 */
function handleOk() {
  if (selectedComponent.value) {
    emit('add-grid', selectedComponent.value);
    handleCancel();
  }
}

/** 处理取消 */
function handleCancel() {
  selectedComponent.value = null;
  searchKeyword.value = '';
  selectedGroup.value = null;
  emit('update:visible', false);
}

/** 处理组件选择 */
function handleComponentSelect(value: string) {
  selectedComponent.value = value;
}

/** 处理弹窗关闭 */
function handleUpdateVisible(value: boolean) {
  emit('update:visible', value);
}

/** 选择组件卡片 */
function selectComponent(component: GridComponentOption) {
  selectedComponent.value = component.value;
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="添加组件"
    style="width: 600px; max-width: 90vw"
    :mask-closable="false"
    @update:show="handleUpdateVisible"
  >
    <div class="add-grid-modal">
      <!-- 搜索和筛选 -->
      <div class="filter-bar">
        <NInput v-model:value="searchKeyword" placeholder="搜索组件..." clearable style="flex: 1">
          <template #prefix>
            <NIcon aria-hidden="true">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
                <path
                  fill-rule="evenodd"
                  d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                  clip-rule="evenodd"
                />
              </svg>
            </NIcon>
          </template>
        </NInput>
        <NSelect
          v-model:value="selectedGroup"
          :options="groupOptions"
          placeholder="分组筛选"
          clearable
          style="width: 150px"
        />
      </div>

      <!-- 组件列表 -->
      <div class="component-list">
        <NGrid v-if="filteredComponents.length > 0" :cols="3" :x-gap="12" :y-gap="12">
          <NGi v-for="component in filteredComponents" :key="component.value">
            <div
              class="component-card"
              :class="{ 'is-selected': selectedComponent === component.value }"
              role="button"
              tabindex="0"
              @click="selectComponent(component)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="component-icon">
                <NTag size="small" :bordered="false">
                  {{ component.label.charAt(0) }}
                </NTag>
              </div>
              <div class="component-info">
                <div class="component-name">{{ component.label }}</div>
                <div v-if="component.description" class="component-desc">
                  {{ component.description }}
                </div>
              </div>
              <div v-if="component.group" class="component-group">
                <NTag size="tiny" type="info">{{ component.group }}</NTag>
              </div>
            </div>
          </NGi>
        </NGrid>

        <NEmpty v-else description="未找到匹配的组件" />
      </div>

      <!-- 选中提示 -->
      <div v-if="selectedComponent" class="selected-tip">
        已选择: {{ filteredComponents.find(c => c.value === selectedComponent)?.label || selectedComponent }}
      </div>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :disabled="confirmDisabled" @click="handleOk">添加</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.add-grid-modal {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.filter-bar {
  display: flex;
  gap: 12px;
  align-items: center;
}

.component-list {
  max-height: 400px;
  overflow-y: auto;
  padding: 4px;
}

.component-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  background: var(--hover-bg-color);
  border: 2px solid transparent;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.component-card:hover {
  background: var(--fill-3);
  transform: translateY(-2px);
}

.component-card.is-selected {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
}

.component-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  background: rgb(var(--primary-color));
  color: #fff;
  border-radius: 8px;
  font-size: 18px;
  font-weight: 600;
}

.component-info {
  flex: 1;
}

.component-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 4px;
}

.component-desc {
  font-size: 12px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.component-group {
  position: absolute;
  top: 8px;
  right: 8px;
}

.selected-tip {
  padding: 12px;
  background: rgb(var(--primary-color) / 0.06);
  border-radius: 8px;
  color: rgb(var(--primary-color));
  font-size: 14px;
  text-align: center;
}

:deep(.component-card) {
  position: relative;
}
</style>
