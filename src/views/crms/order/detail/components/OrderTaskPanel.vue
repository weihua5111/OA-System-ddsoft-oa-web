<script setup lang="ts">
/**
 * 订单详情 · 任务记录卡片列表
 *
 * 20261029-chenweihua：原型的「任务记录」页签是**卡片流**而不是表格 ——
 * 每张卡片一格：开始时间 / 任务标题 / 负责人员 / 任务状态 / 紧要程度 / 详情。
 * 卡片本体复用办公域的 {@link CrmTaskCard}，避免两处各画一遍。
 *
 * 20261029-chenweihua：任务状态 / 开始时间 / 关键词三个筛选在前端做 ——
 * 后端任务查询没有 bizId 过滤位（只能取回一页再按业务字段筛），
 * 再让后端按条件过滤只会让「翻到第二页就没了」的现象更严重。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NDatePicker, NDropdown, NInput, NSelect, NSpace } from 'naive-ui';
import { CRM_TASK_STATUS_LABEL } from '@/types/api/crms';
import type { CrmTask, CrmTaskStatus } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { buildCrmExportFileName, exportCrmCsv } from '@/views/crms/utils/export';
import CrmTaskCard from '@/views/crms/office/components/CrmTaskCard.vue';
import CrmTaskCardHeader from '@/views/crms/office/components/CrmTaskCardHeader.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';

interface Props {
  /** 任务列表 */
  tasks: CrmTask[];
  /** 加载中 */
  loading?: boolean;
  /** 新建任务的跳转处理（由页面给，跳到任务中心带上业务对象） */
  onCreate: (taskType: 'followup' | 'normal') => void;
  /** 任务详情跳转 */
  onOpen: (task: CrmTask) => void;
}

const props = withDefaults(defineProps<Props>(), { loading: false });

const status = ref<string | null>(null);
const startRange = ref<[string, string] | null>(null);
const keyword = ref('');
const page = ref(1);
const pageSize = 10;

/** 任务状态下拉：原型有「全部」，所以第一项用空串而不是 null */
const statusOptions = [
  { label: '全部', value: '' },
  ...buildCrmOptions(CRM_TASK_STATUS_LABEL).map(item => ({ label: item.label, value: item.value }))
];

/** 「添加」下拉（Axure 注释原文：跟进任务 / 普通任务） */
const createOptions = [
  { label: '跟进任务', key: 'followup' },
  { label: '普通任务', key: 'normal' }
];

function matchStatus(row: CrmTask): boolean {
  if (!status.value) return true;
  return row.status === (status.value as CrmTaskStatus);
}

function matchStart(row: CrmTask): boolean {
  if (!startRange.value) return true;
  const day = (row.startTime ?? row.deadline ?? '').slice(0, 10);
  if (!day) return false;
  return day >= startRange.value[0] && day <= startRange.value[1];
}

function matchKeyword(row: CrmTask): boolean {
  const kw = keyword.value.trim();
  if (!kw) return true;
  const owner = row.ownerName ?? '';
  return row.title.includes(kw) || owner.includes(kw);
}

const filtered = computed(() => props.tasks.filter(row => matchStatus(row) && matchStart(row) && matchKeyword(row)));

const total = computed(() => filtered.value.length);
const pageRows = computed(() => {
  const start = (page.value - 1) * pageSize;
  return filtered.value.slice(start, start + pageSize);
});

watch([status, startRange, keyword], () => {
  page.value = 1;
});

/** 导出当前筛选结果 */
function handleExport(): void {
  exportCrmCsv(
    filtered.value,
    [
      { title: '任务编号', key: 'taskNo' },
      { title: '任务标题', key: 'title' },
      { title: '状态', key: 'status', get: row => CRM_TASK_STATUS_LABEL[row.status] ?? row.status },
      { title: '开始时间', key: 'startTime', get: row => formatCrmDateTime(row.startTime) },
      { title: '截止时间', key: 'deadline', get: row => formatCrmDateTime(row.deadline) },
      { title: '负责人', key: 'ownerName', get: row => formatCrmText(row.ownerName) }
    ],
    buildCrmExportFileName('订单任务记录')
  );
}
</script>

<template>
  <div class="crm-order-task-panel">
    <div class="crm-order-task-panel__bar">
      <span class="crm-order-task-panel__title">
        <span class="crm-order-task-panel__flag" />
        任务记录
      </span>
      <NSpace :size="8" align="center" :wrap="true">
        <NSelect
          :value="status"
          :options="statusOptions"
          size="small"
          placeholder="任务状态"
          @update:value="v => (status = v)"
        />
        <NDatePicker
          :formatted-value="startRange"
          type="daterange"
          size="small"
          clearable
          @update:formatted-value="v => (startRange = v)"
        />
        <NInput :value="keyword" size="small" placeholder="搜索关键词" clearable @update:value="v => (keyword = v)" />
        <NButton size="small" type="primary" @click="handleExport">导出</NButton>
        <NDropdown :options="createOptions" @select="key => props.onCreate(key === 'followup' ? 'followup' : 'normal')">
          <NButton size="small" type="primary">添加 ▾</NButton>
        </NDropdown>
      </NSpace>
    </div>

    <NSpin :show="props.loading">
      <NEmpty v-if="!pageRows.length" description="暂无任务记录" size="small" />

      <div v-else class="crm-order-task-panel__cards">
        <!-- 20261123-chenweihua：卡片行内标签已抽成统一表头，这里同步补上 -->
        <CrmTaskCardHeader />
        <CrmTaskCard v-for="row in pageRows" :key="row.id" :task="row" @detail="props.onOpen" />
      </div>
    </NSpin>

    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="total"
      :show-select="false"
      @update:page="v => (page = v)"
    />
  </div>
</template>

<style scoped>
.crm-order-task-panel__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.crm-order-task-panel__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
}

.crm-order-task-panel__flag {
  display: inline-block;
  width: 10px;
  height: 12px;
  background: rgb(var(--n-text-color-3));
}

.crm-order-task-panel__cards {
  border-top: 1px solid rgb(var(--n-border-color));
}
</style>
