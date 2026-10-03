<script setup lang="ts">
/**
 * 流程选择器组件
 */
import { computed, ref } from 'vue';
import { NButton, NCheckbox, NInput, NModal, NPagination, NSpace, NTable, NTag, useMessage } from 'naive-ui';

interface FlowItem {
  id: string;
  flowName: string;
  flowKey: string;
  category?: string;
}

interface Props {
  show: boolean;
  multiple?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  show: false,
  multiple: false
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'confirm', flows: FlowItem[]): void;
}>();

const message = useMessage();

// 状态
const searchKeyword = ref('');
const selectedFlows = ref<FlowItem[]>([]);
const currentPage = ref(1);
const pageSize = ref(10);

// 模拟流程列表数据
const flowList = ref<FlowItem[]>([
  { id: '1', flowName: '请假申请流程', flowKey: 'leave', category: '人事' },
  { id: '2', flowName: '费用报销流程', flowKey: 'expense', category: '财务' },
  { id: '3', flowName: '采购申请流程', flowKey: 'purchase', category: '采购' },
  { id: '4', flowName: '用车申请流程', flowKey: 'vehicle', category: '行政' },
  { id: '5', flowName: '会议室预约', flowKey: 'meeting', category: '行政' },
  { id: '6', flowName: '合同审批流程', flowKey: 'contract', category: '法务' },
  { id: '7', flowName: '物品领用流程', flowKey: 'inventory', category: '行政' },
  { id: '8', flowName: '加班申请流程', flowKey: 'overtime', category: '人事' },
  { id: '9', flowName: '入职审批流程', flowKey: 'onboarding', category: '人事' },
  { id: '10', flowName: '离职审批流程', flowKey: 'resignation', category: '人事' },
  { id: '11', flowName: '出差申请流程', flowKey: 'travel', category: '行政' },
  { id: '12', flowName: '印章使用流程', flowKey: 'stamp', category: '行政' }
]);

// 过滤后的流程列表
const filteredFlowList = computed(() => {
  if (!searchKeyword.value) {
    return flowList.value;
  }
  const keyword = searchKeyword.value.toLowerCase();
  return flowList.value.filter(
    flow => flow.flowName.toLowerCase().includes(keyword) || flow.flowKey.toLowerCase().includes(keyword)
  );
});

// 分页后的流程列表
const paginatedFlowList = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  return filteredFlowList.value.slice(start, start + pageSize.value);
});

// 总页数
const totalPages = computed(() => Math.ceil(filteredFlowList.value.length / pageSize.value));

// 方法
function handleFlowClick(flow: FlowItem) {
  const index = selectedFlows.value.findIndex(f => f.id === flow.id);
  if (index > -1) {
    selectedFlows.value.splice(index, 1);
  } else if (props.multiple) {
    selectedFlows.value.push(flow);
  } else {
    selectedFlows.value = [flow];
  }
}

function isSelected(flow: FlowItem): boolean {
  return selectedFlows.value.some(f => f.id === flow.id);
}

function handleConfirm() {
  if (selectedFlows.value.length === 0) {
    message.warning('请至少选择一个流程');
    return;
  }
  emit('confirm', selectedFlows.value);
  emit('update:show', false);
}

function handleCancel() {
  emit('update:show', false);
}

function handlePageChange(page: number) {
  currentPage.value = page;
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="选择流程"
    style="width: 700px"
    :bordered="false"
    @update:show="(val: boolean) => emit('update:show', val)"
  >
    <div class="flow-selector">
      <!-- 搜索框 -->
      <div class="search-bar">
        <NInput v-model:value="searchKeyword" placeholder="搜索流程名称..." clearable>
          <template #prefix>
            <NIcon :component="SearchOutline" aria-hidden="true" />
          </template>
        </NInput>
      </div>

      <!-- 已选流程 -->
      <div v-if="selectedFlows.length > 0" class="selected-section">
        <div class="section-label">已选流程 ({{ selectedFlows.length }})</div>
        <div class="selected-flows">
          <div
            v-for="flow in selectedFlows"
            :key="flow.id"
            class="selected-flow-item"
            role="button"
            tabindex="0"
            @click="handleFlowClick(flow)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <span class="flow-name">{{ flow.flowName }}</span>
            <NIcon :component="CloseOutline" size="14" class="close-icon" aria-hidden="true" />
          </div>
        </div>
      </div>

      <!-- 流程表格 -->
      <NTable :data="paginatedFlowList" :bordered="false" size="small">
        <thead>
          <tr>
            <th style="width: 50px">选择</th>
            <th>流程名称</th>
            <th>流程标识</th>
            <th>分类</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="flow in paginatedFlowList"
            :key="flow.id"
            :class="{ selected: isSelected(flow) }"
            style="cursor: pointer"
            @click="handleFlowClick(flow)"
          >
            <td>
              <NCheckbox :checked="isSelected(flow)" />
            </td>
            <td>{{ flow.flowName }}</td>
            <td>
              <NTag size="small" type="info">{{ flow.flowKey }}</NTag>
            </td>
            <td>{{ flow.category || '-' }}</td>
          </tr>
        </tbody>
      </NTable>

      <!-- 分页 -->
      <div v-if="totalPages > 1" class="pagination">
        <NPagination
          v-model:page="currentPage"
          :page-count="totalPages"
          :page-sizes="[10, 20, 50]"
          :page-slot="5"
          @update:page="handlePageChange"
        />
      </div>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.flow-selector {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.search-bar {
  padding: 0 4px;
}

.selected-section {
  background: var(--surface-bg-color);
  border-radius: 8px;
  padding: 12px;
}

.section-label {
  font-size: 12px;
  color: #666;
  margin-bottom: 8px;
}

.selected-flows {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.selected-flow-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.selected-flow-item:hover {
  background: #ffe6e6;
}

.flow-name {
  font-size: 13px;
  color: #333;
}

.close-icon {
  color: #999;
}

.selected-flow-item:hover .close-icon {
  color: #d03050;
}

.selected tr {
  background: #e6f7ff;
}

.pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
