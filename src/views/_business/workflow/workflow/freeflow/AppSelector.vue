<script setup lang="ts">
/**
 * 流程选择器组件
 * 用于选择自由流程的流程定义
 */
import { defineOptions } from 'vue';
import { computed, onMounted, ref, watch } from 'vue';
import { NCard, NEmpty, NGi, NGrid, NInput, NModal, NSpin, NTag, useMessage } from 'naive-ui';
import { fetchFreeFlowList } from '@/service/api/workflow';
import type { FlowDefinition } from '@/service/api/workflow/types';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  multiple: false,
  selectedIds: () => []
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', selected: FlowDefinition | FlowDefinition[]): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'AppSelector' });

interface Props {
  visible: boolean;
  /** 是否多选 */
  multiple?: boolean;
  /** 已选中的流程ID */
  selectedIds?: string[];
}

const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const tableData = ref<FlowDefinition[]>([]);
const selectedId = ref<string | null>(props.selectedIds[0] || null);
const searchKeyword = ref('');

// ==================== 计算属性 ====================
const isSingleMode = computed(() => !props.multiple);

const filteredData = computed(() => {
  if (!searchKeyword.value) return tableData.value;
  const keyword = searchKeyword.value.toLowerCase();
  return tableData.value.filter(
    item => item.name?.toLowerCase().includes(keyword) || item.description?.toLowerCase().includes(keyword)
  );
});

// ==================== 方法 ====================

/** 加载流程列表 */
async function loadData() {
  loading.value = true;
  try {
    const res = await fetchFreeFlowList({ status: 'published' });
    tableData.value = res.data?.list || [];
  } catch {
    message.error('加载流程列表失败');
  } finally {
    loading.value = false;
  }
}

/** 选择流程 */
function selectItem(item: FlowDefinition) {
  if (isSingleMode.value) {
    selectedId.value = item.id;
  }
}

/** 确认选择 */
function handleConfirm() {
  if (isSingleMode.value) {
    const selected = tableData.value.find(item => item.id === selectedId.value);
    if (selected) {
      emit('confirm', selected);
    } else {
      message.warning('请选择一个流程');
      return;
    }
  } else {
    const selected = tableData.value.filter(item => props.selectedIds.includes(item.id));
    emit('confirm', selected);
  }
  handleClose();
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

/** 刷新 */
function handleRefresh() {
  loadData();
}

// ==================== 生命周期 ====================
watch(
  () => props.visible,
  val => {
    if (val) {
      selectedId.value = props.selectedIds[0] || null;
      loadData();
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    :mask-closable="false"
    preset="card"
    :title="$t('workflow.freeflow.selectProcess')"
    style="width: 800px; max-width: 90vw"
    @update:show="val => emit('update:visible', val)"
  >
    <div class="mb-4">
      <NInput v-model:value="searchKeyword" placeholder="搜索流程名称..." clearable>
        <template #prefix>
          <Icon icon="material-symbols:search" aria-hidden="true" />
        </template>
      </NInput>
    </div>

    <NSpin :show="loading">
      <NEmpty v-if="!loading && filteredData.length === 0" description="暂无数据" />

      <NGrid v-else :cols="2" :x-gap="12" :y-gap="12">
        <NGi
          v-for="item in filteredData"
          :key="item.id"
          class="app-selector-item cursor-pointer border rounded-lg p-3 transition-all hover:shadow-md"
          :class="[selectedId === item.id ? 'border-primary bg-primary/5' : 'border-gray-200 dark:border-gray-700']"
          @click="selectItem(item)"
        >
          <div class="flex items-start gap-3">
            <div
              class="h-10 w-10 flex items-center justify-center rounded-lg text-lg text-white font-bold"
              :style="{ backgroundColor: item.color || '#5470C6' }"
            >
              {{ item.name?.charAt(0) || '?' }}
            </div>
            <div class="min-w-0 flex-1">
              <div class="truncate text-sm font-medium">{{ item.name }}</div>
              <div class="mt-1 truncate text-xs text-gray-500">
                {{ item.description || '暂无描述' }}
              </div>
              <div class="mt-2 flex items-center gap-2">
                <NTag v-if="item.version" type="info" size="small">v{{ item.version }}</NTag>
                <NTag v-if="item.categoryName" type="default" size="small">
                  {{ item.categoryName }}
                </NTag>
              </div>
            </div>
            <div v-if="selectedId === item.id" class="i-material-symbols:check-circle text-xl text-primary" />
          </div>
        </NGi>
      </NGrid>
    </NSpin>

    <template #footer>
      <div class="flex justify-end gap-3">
        <NButton @click="handleClose">
          {{ $t('common.cancel') }}
        </NButton>
        <NButton type="primary" @click="handleConfirm">
          {{ $t('common.confirm') }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.app-selector-item:hover {
  background-color: var(--n-color-hover);
}
</style>
