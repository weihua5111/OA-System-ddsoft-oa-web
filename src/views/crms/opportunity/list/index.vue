<script setup lang="ts">
/**
 * CRM商机看板页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDatePicker,

  NEmpty,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NModal,
  NProgress,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { getLocale } from '@/utils/format';
import { deleteOpportunity, fetchOpportunityList, saveOpportunity } from '@/views/crm/api';
import {
  type CrmOpportunity,
  type CrmOpportunityQuery,
  type CrmOpportunityStage,
  CrmOpportunityStageColors,
  CrmOpportunityStageLabels,
  CrmOpportunityStageOptions
} from '@/views/crm/types';

defineOptions({ name: 'CrmOpportunity' });

const message = useMessage();
const dialog = useDialog();

// 抽屉宽度
const drawerWidth = computed(() => {
  return Math.round(window.innerWidth * 0.85);
});

// 状态定义

const loading = ref(false);
const opportunities = ref<CrmOpportunity[]>([]);
const total = ref(0);

// 搜索筛选
const searchKeyword = ref('');
const filterStage = ref<string | null>(null);

// 详情抽屉
const detailVisible = ref(false);
const currentOpportunity = ref<CrmOpportunity | null>(null);

// 表单弹窗
const formVisible = ref(false);
const formData = ref<Partial<CrmOpportunity>>({});
const isEdit = ref(false);
const formLoading = ref(false);

// 看板阶段配置

interface StageConfig {
  key: CrmOpportunityStage;
  label: string;
  color: string;
  opportunities: CrmOpportunity[];
}

const stageConfigs: Array<Omit<StageConfig, 'opportunities'>> = [
  { key: 'potential', label: '潜在需求', color: '#94a3b8' },
  { key: 'qualified', label: '需求确认', color: '#3b82f6' },
  { key: 'solution', label: '方案制定', color: '#8b5cf6' },
  { key: 'proposal', label: '方案提交', color: '#f59e0b' },
  { key: 'negotiation', label: '商务谈判', color: '#f97316' },
  { key: 'contracting', label: '合同签订', color: '#22c55e' },
  { key: 'won', label: '已成交', color: '#10b981' },
  { key: 'lost', label: '已流失', color: '#ef4444' }
];

const kanbanColumns = computed<StageConfig[]>(() => {
  return stageConfigs.map(config => ({
    ...config,
    opportunities: opportunities.value.filter(o => o.stage === config.key)
  }));
});

// 总金额统计
const totalAmount = computed(() => {
  return opportunities.value.reduce((sum, o) => sum + o.estimatedAmount, 0);
});

// 计算属性 - 替换模板中的filter方法调用
const activeOpportunityCount = computed(
  () => opportunities.value.filter(o => !['won', 'lost'].includes(o.stage)).length
);
const wonOpportunityCount = computed(() => opportunities.value.filter(o => o.stage === 'won').length);
const lostOpportunityCount = computed(() => opportunities.value.filter(o => o.stage === 'lost').length);

// 工具函数

function formatCurrency(value: number): string {
  if (value >= 100000000) {
    return `${(value / 100000000).toFixed(2)}亿`;
  }
  if (value >= 10000) {
    return `${(value / 10000).toFixed(2)}万`;
  }
  return value.toLocaleString(getLocale());
}

// 数据加载

async function loadData() {
  loading.value = true;
  try {
    const params: CrmOpportunityQuery = {
      pageNo: 1,
      pageSize: 100,
      keyword: searchKeyword.value || undefined,
      stage: (filterStage.value as CrmOpportunityStage) || undefined
    };
    const res = await fetchOpportunityList(params);
    opportunities.value = res.data.rows || [];
    total.value = res.data.total || 0;
  } catch {
    message.error('加载商机列表失败');
  } finally {
    loading.value = false;
  }
}

// 操作

function openDetail(opp: CrmOpportunity) {
  currentOpportunity.value = opp;
  detailVisible.value = true;
}

function handleAdd() {
  formData.value = {
    opportunityName: '',
    customerName: '',
    contactName: '',
    stage: 'potential',
    estimatedAmount: 0,
    probability: 10,
    expectedCloseDate: new Date().toISOString().split('T')[0],
    remark: ''
  };
  isEdit.value = false;
  formVisible.value = true;
}

function handleEdit(row: CrmOpportunity) {
  formData.value = { ...row };
  isEdit.value = true;
  formVisible.value = true;
}

async function handleSave() {
  formLoading.value = true;
  try {
    await saveOpportunity(formData.value);
    message.success(isEdit.value ? '修改成功' : '新建成功');
    formVisible.value = false;
    loadData();
  } catch {
    message.error('保存失败');
  } finally {
    formLoading.value = false;
  }
}

function handleDelete(row: CrmOpportunity) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除商机"${row.opportunityName}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteOpportunity(row.id);
        message.success('删除成功');
        loadData();
      } catch {
        message.error('删除失败');
      }
    }
  });
}

function handleSearch() {
  loadData();
}

function handleReset() {
  searchKeyword.value = '';
  filterStage.value = null;
  loadData();
}

// 拖拽相关（简化版）

function handleDragStart(e: DragEvent, opp: CrmOpportunity) {
  e.dataTransfer?.setData('opportunityId', opp.id);
}

function handleDrop(e: DragEvent, stage: CrmOpportunityStage) {
  e.preventDefault();
  const oppId = e.dataTransfer?.getData('opportunityId');
  if (oppId) {
    const opp = opportunities.value.find(o => o.id === oppId);
    if (opp && opp.stage !== stage) {
      opp.stage = stage;
      message.success(`已将"${opp.opportunityName}"移动到${CrmOpportunityStageLabels[stage]}`);
    }
  }
}

function handleDragOver(e: DragEvent) {
  e.preventDefault();
}

// 生命周期

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="opportunity-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          商机看板
          <span class="ml-2 text-sm text-gray-500 font-normal">可视化商机跟进过程，拖拽调整商机阶段</span>
        </h1>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-5 mb-4 gap-4">
        <NCard size="small" class="!border-l-4 !border-l-blue-500">
          <div class="text-xs text-gray-500">商机总数</div>
          <div class="text-2xl font-bold">{{ total }}</div>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-green-500">
          <div class="text-xs text-gray-500">商机总额</div>
          <div class="text-2xl text-green-600 font-bold">{{ formatCurrency(totalAmount) }}</div>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-orange-500">
          <div class="text-xs text-gray-500">进行中</div>
          <div class="text-2xl text-orange-600 font-bold">
            {{ activeOpportunityCount }}
          </div>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-teal-500">
          <div class="text-xs text-gray-500">已成交</div>
          <div class="text-2xl text-teal-600 font-bold">
            {{ wonOpportunityCount }}
          </div>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-red-500">
          <div class="text-xs text-gray-500">已流失</div>
          <div class="text-2xl text-red-600 font-bold">
            {{ lostOpportunityCount }}
          </div>
        </NCard>
      </div>

      <!-- 搜索筛选 -->
      <NCard class="mb-4">
        <div class="flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索商机名称、客户..."
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
          <NSelect
            v-model:value="filterStage"
            :options="CrmOpportunityStageOptions"
            placeholder="商机阶段"
            clearable
            style="width: 130px"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton type="primary" @click="handleAdd">新建商机</NButton>
        </div>
      </NCard>

      <!-- 看板 -->
      <div class="kanban-wrapper">
        <div class="kanban-board">
          <div
            v-for="column in kanbanColumns"
            :key="column.key"
            class="kanban-column"
            @drop="handleDrop($event, column.key)"
            @dragover="handleDragOver"
          >
            <!-- 列头 -->
            <div class="kanban-column-header" :style="{ borderTopColor: column.color }">
              <div class="flex items-center justify-between">
                <span class="font-medium">{{ column.label }}</span>
                <NTag size="small" :style="{ backgroundColor: column.color + '20', color: column.color }">
                  {{ column.opportunities.length }}
                </NTag>
              </div>
              <div class="mt-1 text-xs text-gray-400">
                {{ formatCurrency(column.opportunities.reduce((sum, o) => sum + o.estimatedAmount, 0)) }}
              </div>
            </div>

            <!-- 卡片列表 -->
            <div class="kanban-column-content">
              <div
                v-for="opp in column.opportunities"
                :key="opp.id"
                class="kanban-card"
                draggable="true"
                role="button"
                tabindex="0"
                @dragstart="handleDragStart($event, opp)"
                @click="openDetail(opp)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="kanban-card-header">
                  <span class="kanban-card-title">{{ opp.opportunityName }}</span>
                </div>
                <div class="kanban-card-customer">{{ opp.customerName }}</div>
                <div class="kanban-card-footer">
                  <span class="kanban-card-amount">{{ formatCurrency(opp.estimatedAmount) }}</span>
                  <span class="kanban-card-probability">{{ opp.probability }}%</span>
                </div>
                <div class="kanban-card-progress">
                  <NProgress
                    type="line"
                    :percentage="opp.probability"
                    :color="column.color"
                    rail-color="#e5e7eb"
                    :height="4"
                    :border-radius="2"
                    :show-indicator="false"
                  />
                </div>
                <div class="kanban-card-owner">
                  <span class="text-xs text-gray-400">{{ opp.ownerName }}</span>
                </div>
              </div>

              <NEmpty v-if="column.opportunities.length === 0" description="暂无商机" size="small" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 详情抽屉 -->
    <NModal v-model:show="detailVisible" :width="drawerWidth" closable preset="card" :mask-closable="false">
        <NEmpty v-if="!currentOpportunity" description="加载中..." />

        <div v-else class="px-2">
          <NCard title="基本信息" size="small" class="mb-4">
            <NGrid :cols="2" :x-gap="16" :y-gap="12">
              <NGridItem class="col-span-2">
                <div class="text-xs text-gray-500">商机名称</div>
                <div class="font-medium">{{ currentOpportunity.opportunityName }}</div>
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">客户名称</div>
                <div>{{ currentOpportunity.customerName }}</div>
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">商机阶段</div>
                <NTag
                  :style="{
                    backgroundColor: CrmOpportunityStageColors[currentOpportunity.stage] + '20',
                    color: CrmOpportunityStageColors[currentOpportunity.stage]
                  }"
                >
                  {{ CrmOpportunityStageLabels[currentOpportunity.stage] }}
                </NTag>
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">预计金额</div>
                <div class="text-orange-600 font-medium">{{ formatCurrency(currentOpportunity.estimatedAmount) }}</div>
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">赢单概率</div>
                <div>{{ currentOpportunity.probability }}%</div>
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">预计成交日期</div>
                <div>{{ currentOpportunity.expectedCloseDate }}</div>
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">负责人</div>
                <div>{{ currentOpportunity.ownerName }}</div>
              </NGridItem>
            </NGrid>
          </NCard>
        </div>

        <template #footer>
          <div class="flex justify-end gap-3">
            <NButton @click="detailVisible = false">关闭</NButton>
            <NButton type="primary" @click="handleEdit(currentOpportunity!)">编辑</NButton>
          </div>
        </template>
    </NModal>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="formVisible"
      preset="card"
      :title="isEdit ? '编辑商机' : '新建商机'"
      style="width: 90%; max-width: 600px"
      :mask-closable="false"
    >
      <NGrid :cols="2" :x-gap="16" :y-gap="12">
        <NGridItem class="col-span-2">
          <NFormItem label="商机名称" path="opportunityName" required>
            <NInput v-model:value="formData.opportunityName" placeholder="请输入商机名称" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="客户名称" path="customerName" required>
            <NInput v-model:value="formData.customerName" placeholder="请输入客户名称" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="商机阶段" path="stage" required>
            <NSelect v-model:value="formData.stage" :options="CrmOpportunityStageOptions" placeholder="请选择" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="预计金额" path="estimatedAmount" required>
            <NInput
              :value="formData.estimatedAmount as any"
              @update:value="(v: string) => (formData.estimatedAmount = v as any)"
              placeholder="单位：元"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="赢单概率" path="probability">
            <NInput
              :value="formData.probability as any"
              @update:value="(v: string) => (formData.probability = v as any)"
              placeholder="0-100%"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem class="col-span-2">
          <NFormItem label="预计成交日期" path="expectedCloseDate">
            <NDatePicker
              v-model:formatted-value="formData.expectedCloseDate"
              value-format="yyyy-MM-dd"
              type="date"
              style="width: 100%"
            />
          </NFormItem>
        </NGridItem>
      </NGrid>

      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="formVisible = false">取消</NButton>
          <NButton type="primary" :loading="formLoading" @click="handleSave">
            {{ isEdit ? '保存修改' : '创建商机' }}
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.opportunity-container {
  height: 100%;
  overflow: hidden;
  background: #f5f6f8;
}

.kanban-wrapper {
  overflow-x: auto;
  padding-bottom: 16px;
}

.kanban-board {
  display: flex;
  gap: 12px;
  min-width: max-content;
  height: calc(100vh - 340px);
}

.kanban-column {
  width: 260px;
  min-width: 260px;
  background: #f5f6f8;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
}

.kanban-column-header {
  padding: 12px;
  border-top: 3px solid;
  background: rgb(var(--container-bg-color));
  border-radius: 8px 8px 0 0;
}

.kanban-column-content {
  flex: 1;
  padding: 8px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.kanban-card {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 12px;
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.kanban-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  transform: translateY(-2px);
}

.kanban-card-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.kanban-card-customer {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 4px;
}

.kanban-card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
}

.kanban-card-amount {
  font-size: 14px;
  font-weight: 600;
  color: #f59e0b;
}

.kanban-card-probability {
  font-size: 12px;
  color: var(--text-3);
}

.kanban-card-progress {
  margin-top: 8px;
}

.kanban-card-owner {
  margin-top: 8px;
  text-align: right;
}

:deep(.n-card) {
  border-radius: 12px;
}
</style>
