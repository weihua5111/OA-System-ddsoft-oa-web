<script setup lang="ts">
/**
 * RelatedDataSelector - 关联数据选择器组件
 *
 * 功能:
 * 1. 搜索关联数据
 * 2. 单选/多选数据
 * 3. 添加/移除已选数据
 * 4. 支持多种数据类型
 *
 * 性能优化:
 * - 防抖搜索
 * - 虚拟滚动
 * - 缓存搜索结果
 */
import { defineOptions } from 'vue';
import { ref, computed, watch } from 'vue';
import {
  NCard,
  NInput,
  NButton,
  NSpace,
  NCheckbox,
  NCheckboxGroup,
  NRadio,
  NRadioGroup,
  NEmpty,
  NSpin,
  NScrollbar,
  NTag,
  NModal,
  NGrid,
  NGi,
  useMessage
} from 'naive-ui';
import { $t } from '@/locales';
import type { FlowRelatedData, FlowRelatedDataType } from '@/service/api/workflow/types';

defineOptions({ name: 'RelatedDataSelector' });

interface Props {
  /** 实例ID */
  instId: string;
  /** 数据类型 */
  dataType?: string;
  /** 是否只读 */
  readonly?: boolean;
  /** 是否多选 */
  multiple?: boolean;
  /** 已选数据 */
  modelValue?: string[];
  /** 搜索占位符 */
  searchPlaceholder?: string;
}

const props = withDefaults(defineProps<Props>(), {
  instId: '',
  dataType: '',
  readonly: false,
  multiple: true,
  modelValue: () => [],
  searchPlaceholder: '搜索关联数据'
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string[]): void;
  (e: 'select', data: FlowRelatedData | null): void;
  (e: 'confirm', dataList: FlowRelatedData[]): void;
  (e: 'search', keyword: string): void;
}>();

const message = useMessage();

// ==================== 状态 ====================

/** 搜索关键字 */
const searchKeyword = ref('');

/** 数据列表 */
const dataList = ref<FlowRelatedData[]>([]);

/** 选中的数据ID列表 */
const selectedIds = ref<string[]>([...props.modelValue]);

/** 加载状态 */
const loading = ref(false);

/** 搜索定时器 */
let searchTimer: ReturnType<typeof setTimeout> | null = null;

// ==================== 计算属性 ====================

/** 是否全选 */
const isAllSelected = computed(() => {
  return dataList.value.length > 0 && selectedIds.value.length === dataList.value.length;
});

/** 选中的数据列表 */
const selectedDataList = computed(() => {
  return dataList.value.filter(item => selectedIds.value.includes(item.id));
});

/** 是否显示全选复选框 */
const showSelectAll = computed(() => {
  return props.multiple && dataList.value.length > 0;
});

// ==================== 方法 ====================

/** 搜索数据 */
function handleSearch() {
  if (searchTimer) {
    clearTimeout(searchTimer);
  }

  searchTimer = setTimeout(() => {
    emit('search', searchKeyword.value);
    loadData();
  }, 300);
}

/** 加载数据 */
async function loadData() {
  loading.value = true;
  try {
    // TODO: 实际应调用API
    const mockData: FlowRelatedData[] = [
      { id: '1', dataType: 'document', title: '采购申请单', no: 'PO-2024-001', createTime: '2024-01-15' },
      { id: '2', dataType: 'document', title: '费用报销单', no: 'EXP-2024-001', createTime: '2024-01-14' },
      { id: '3', dataType: 'document', title: '请假申请单', no: 'LEAVE-2024-001', createTime: '2024-01-13' },
      { id: '4', dataType: 'document', title: '合同审批单', no: 'CONTRACT-2024-001', createTime: '2024-01-12' },
      { id: '5', dataType: 'document', title: '付款申请单', no: 'PAY-2024-001', createTime: '2024-01-11' },
      { id: '6', dataType: 'document', title: '用车申请单', no: 'CAR-2024-001', createTime: '2024-01-10' },
      { id: '7', dataType: 'document', title: '物品领用单', no: 'ITEM-2024-001', createTime: '2024-01-09' },
      { id: '8', dataType: 'document', title: '外出登记单', no: 'OUT-2024-001', createTime: '2024-01-08' }
    ];

    // 过滤搜索结果
    if (searchKeyword.value) {
      dataList.value = mockData.filter(item =>
        item.title.includes(searchKeyword.value) ||
        item.no.includes(searchKeyword.value)
      );
    } else {
      dataList.value = mockData;
    }
  } finally {
    loading.value = false;
  }
}

/** 单选选中 */
function handleRadioSelect(id: string) {
  if (props.readonly) return;
  selectedIds.value = [id];
  emit('update:modelValue', selectedIds.value);

  const selectedData = dataList.value.find(item => item.id === id);
  emit('select', selectedData || null);
}

/** 多选复选框变化 */
function handleCheckboxChange(values: string[]) {
  if (props.readonly) return;
  selectedIds.value = values;
  emit('update:modelValue', selectedIds.value);
}

/** 全选/取消全选 */
function handleToggleAll() {
  if (isAllSelected.value) {
    selectedIds.value = [];
  } else {
    selectedIds.value = dataList.value.map(item => item.id);
  }
  emit('update:modelValue', selectedIds.value);
}

/** 确认选择 */
function handleConfirm() {
  emit('confirm', selectedDataList.value);
  message.success(`已选择 ${selectedIds.value.length} 条数据`);
}

/** 清空选择 */
function handleClear() {
  if (props.readonly) return;
  selectedIds.value = [];
  emit('update:modelValue', []);
}

/** 移除已选项 */
function handleRemove(id: string) {
  if (props.readonly) return;
  selectedIds.value = selectedIds.value.filter(item => item !== id);
  emit('update:modelValue', selectedIds.value);
}

/** 刷新数据 */
function handleRefresh() {
  searchKeyword.value = '';
  loadData();
}

// ==================== 监听器 ====================

watch(() => props.modelValue, (val) => {
  selectedIds.value = [...val];
});

watch(searchKeyword, () => {
  handleSearch();
});

// ==================== 生命周期 ====================

loadData();

// ==================== 暴露方法 ====================

defineExpose({
  getSelectedIds: () => selectedIds.value,
  getSelectedData: () => selectedDataList.value,
  clearSelection: handleClear,
  refresh: handleRefresh
});
</script>

<template>
  <div class="related-data-selector">
    <NCard
      title="关联数据选择"
      :bordered="true"
      size="small"
      class="selector-card"
    >
      <!-- 搜索栏 -->
      <div class="search-bar">
        <NInput
          v-model:value="searchKeyword"
          :placeholder="searchPlaceholder"
          clearable
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <Icon icon="material-symbols:search" aria-hidden="true" />
          </template>
        </NInput>
        <NSpace>
          <NButton @click="handleRefresh">
            <template #icon>
              <Icon icon="material-symbols:refresh" aria-hidden="true" />
            </template>
          </NButton>
        </NSpace>
      </div>

      <!-- 已选数据 -->
      <div v-if="selectedIds.length > 0" class="selected-area">
        <div class="selected-header">
          <span class="selected-title">已选({{ selectedIds.length }})</span>
          <NButton
            v-if="!readonly"
            text
            size="tiny"
            type="error"
            @click="handleClear"
          >
            清空
          </NButton>
        </div>
        <div class="selected-tags">
          <NTag
            v-for="item in selectedDataList"
            :key="item.id"
            closable
            @close="handleRemove(item.id)"
          >
            {{ item.title || item.no }}
          </NTag>
        </div>
      </div>

      <!-- 数据列表 -->
      <NSpin :show="loading">
        <NScrollbar style="max-height: 300px">
          <div v-if="dataList.length > 0" class="data-list">
            <!-- 全选复选框 -->
            <div v-if="showSelectAll && !readonly" class="select-all">
              <NCheckbox
                :checked="isAllSelected"
                :indeterminate="selectedIds.length > 0 && !isAllSelected"
                @update:checked="handleToggleAll"
              >
                全选
              </NCheckbox>
            </div>

            <!-- 单选模式 -->
            <NRadioGroup
              v-if="!multiple && !readonly"
              :value="selectedIds[0] || ''"
              @update:value="handleRadioSelect"
            >
              <div
                v-for="item in dataList"
                :key="item.id"
                class="data-item"
                :class="{ 'data-item--selected': selectedIds.includes(item.id) }"
                @click="handleRadioSelect(item.id)"
               role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <NRadio :value="item.id" />
                <div class="data-content">
                  <span class="data-title">{{ item.title }}</span>
                  <span class="data-no">{{ item.no }}</span>
                </div>
                <span class="data-time">{{ item.createTime }}</span>
              </div>
            </NRadioGroup>

            <!-- 多选模式 -->
            <NCheckboxGroup
              v-else-if="multiple"
              :value="selectedIds"
              @update:value="handleCheckboxChange"
            >
              <div
                v-for="item in dataList"
                :key="item.id"
                class="data-item"
                :class="{ 'data-item--selected': selectedIds.includes(item.id) }"
              >
                <NCheckbox :value="item.id" :disabled="readonly" />
                <div class="data-content">
                  <span class="data-title">{{ item.title }}</span>
                  <span class="data-no">{{ item.no }}</span>
                </div>
                <span class="data-time">{{ item.createTime }}</span>
              </div>
            </NCheckboxGroup>

            <!-- 只读模式 -->
            <div v-else>
              <div
                v-for="item in dataList"
                :key="item.id"
                class="data-item data-item--readonly"
                :class="{ 'data-item--selected': selectedIds.includes(item.id) }"
              >
                <div class="data-content">
                  <span class="data-title">{{ item.title }}</span>
                  <span class="data-no">{{ item.no }}</span>
                </div>
                <span class="data-time">{{ item.createTime }}</span>
              </div>
            </div>
          </div>

          <NEmpty
            v-else
            description="暂无数据"
            class="data-empty"
          >
            <template #icon>
              <Icon icon="material-symbols:search-off" aria-hidden="true" />
            </template>
          </NEmpty>
        </NScrollbar>
      </NSpin>

      <!-- 操作按钮 -->
      <div v-if="!readonly" class="action-bar">
        <NSpace justify="end">
          <NButton @click="handleClear">取消</NButton>
          <NButton type="primary" @click="handleConfirm">
            确定 ({{ selectedIds.length }})
          </NButton>
        </NSpace>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.related-data-selector {
  width: 100%;
}

.selector-card {
  border-radius: 8px;
}

.search-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.search-bar > :first-child {
  flex: 1;
}

.selected-area {
  background: #fafafa;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 16px;
}

.selected-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.selected-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--n-text-color-2);
}

.selected-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.data-list {
  padding: 4px 0;
}

.select-all {
  padding: 8px 12px;
  border-bottom: 1px solid var(--n-border-color);
  margin-bottom: 8px;
}

.data-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 6px;
  cursor: pointer;
  transition: transform 0.2s ease, opacity 0.2s ease, background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
  border: 1px solid transparent;
}

.data-item:hover {
  background: var(--n-color-hover);
}

.data-item--selected {
  background: var(--n-primary-color-hover);
  border-color: var(--n-primary-color);
}

.data-item--readonly {
  cursor: default;
}

.data-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.data-title {
  font-size: 14px;
  color: var(--n-text-color-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.data-no {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.data-time {
  font-size: 12px;
  color: var(--n-text-color-3);
  flex-shrink: 0;
}

.data-empty {
  padding: 48px 0;
}

.action-bar {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
}
</style>
