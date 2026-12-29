<script setup lang="tsx">
/**
 * 智能体 / 工作流 / 自动化任务使用明细日志抽屉（20261230-chenweihua）。
 * 按目标 ID 查询运行记录，展示「谁在什么时间使用了什么、输入输出、耗时 Token 与执行步骤」，
 * 供智能体管理、工作流编排、自动化任务三处【操作】栏的【日志】按钮统一复用。
 */
import { computed, h, reactive, ref, watch } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NModal,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchRunDetail, fetchRuns } from '@/service/api/ai';
import type { AiRun, AiRunDetail, AiRunStep } from '@/types/api/ai';
import { errText, fmtTime, statusLabel, statusTagType, timestampToDateStr, triggerLabel } from '../shared';

type UsageLogTargetType = 'AGENT' | 'WORKFLOW' | 'AUTOMATION';

const props = defineProps<{
  show: boolean;
  targetType: UsageLogTargetType;
  targetId: string | null;
  targetName?: string;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
}>();

defineOptions({ name: 'AiUsageLogDrawer' });

const message = useMessage();

const targetTypeLabels: Record<UsageLogTargetType, string> = {
  AGENT: '智能体',
  WORKFLOW: '工作流',
  AUTOMATION: '自动化任务'
};

const statusOptions = [
  { label: '成功', value: 'SUCCESS' },
  { label: '失败', value: 'FAILED' },
  { label: '运行中', value: 'RUNNING' },
  { label: '待审批', value: 'WAITING_APPROVAL' },
  { label: '已停止', value: 'STOPPED' }
];

const loading = ref(false);
const rows = ref<AiRun[]>([]);
const statusFilter = ref<string | null>(null);
const dateRange = ref<[number, number] | null>(null);

const showDetail = ref(false);
const detailLoading = ref(false);
const detail = ref<AiRunDetail | null>(null);

const visible = computed({
  get: () => props.show,
  set: (value: boolean) => emit('update:show', value)
});

const drawerTitle = computed(() => {
  const label = targetTypeLabels[props.targetType];
  const name = (props.targetName || '').trim();
  return name ? `${label}使用明细：${name}` : `${label}使用明细`;
});

const pagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: ({ itemCount }: { itemCount?: number }) => `共 ${itemCount ?? 0} 条`,
  onChange: (page: number) => {
    pagination.page = page;
    loadRuns();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    loadRuns();
  }
});

const columns: DataTableColumns<AiRun> = [
  { title: '时间', key: 'createTime', width: 165, render: row => fmtTime(row.createTime) },
  { title: '用户', key: 'userId', width: 90, render: row => row.userId || '-' },
  { title: '触发方式', key: 'triggerType', width: 100, render: row => triggerLabel(row.triggerType) },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: row =>
      h(NTag, { size: 'small', type: statusTagType(row.status), round: true }, () => statusLabel(row.status))
  },
  {
    title: '模型',
    key: 'modelName',
    width: 130,
    ellipsis: { tooltip: true },
    render: row => row.modelName || '-'
  },
  {
    title: 'Token(入/出)',
    key: 'totalTokens',
    width: 120,
    render: row => `${row.promptTokens || 0} / ${row.completionTokens || 0}`
  },
  { title: '耗时', key: 'durationMs', width: 86, render: row => (row.durationMs ? `${row.durationMs}ms` : '-') },
  {
    title: '输入',
    key: 'inputText',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: row => row.inputText || '-'
  },
  {
    title: '操作',
    key: 'actions',
    width: 76,
    fixed: 'right',
    render: row =>
      h(NButton, { text: true, size: 'small', type: 'primary', onClick: () => openDetail(row) }, () => '明细')
  }
];

/** 将日期范围转换为后端可识别的 YYYY-MM-DD，避免时区偏移导致边界漏记 */
function buildRange(): { from?: string; to?: string } {
  if (!dateRange.value) return {};
  const from = timestampToDateStr(dateRange.value[0]);
  const to = timestampToDateStr(dateRange.value[1]);
  return { from: from ? from.slice(0, 10) : undefined, to: to ? to.slice(0, 10) : undefined };
}

/** 按当前目标类型组装查询参数：智能体走 agentId，工作流走 workflowId，自动化走 automationId */
function buildQueryParams(): Record<string, unknown> {
  const range = buildRange();
  const params: Record<string, unknown> = {
    status: statusFilter.value || undefined,
    from: range.from,
    to: range.to
  };
  if (props.targetType === 'AGENT') params.agentId = props.targetId;
  else if (props.targetType === 'WORKFLOW') params.workflowId = props.targetId;
  else params.automationId = props.targetId;
  return params;
}

async function loadRuns(): Promise<void> {
  if (!props.targetId) {
    rows.value = [];
    pagination.itemCount = 0;
    return;
  }
  loading.value = true;
  try {
    const res = await fetchRuns({
      ...buildQueryParams(),
      pageNum: pagination.page,
      pageSize: pagination.pageSize
    });
    rows.value = res.rows || [];
    pagination.itemCount = Number(res.total || 0);
  } catch (e) {
    rows.value = [];
    pagination.itemCount = 0;
    message.error(errText(e));
  } finally {
    loading.value = false;
  }
}

function searchRuns(): void {
  pagination.page = 1;
  loadRuns();
}

async function openDetail(row: AiRun): Promise<void> {
  showDetail.value = true;
  detailLoading.value = true;
  detail.value = null;
  try {
    detail.value = await fetchRunDetail(row.id);
  } catch (e) {
    message.error(errText(e));
  } finally {
    detailLoading.value = false;
  }
}

/** 步骤输出优先展示错误信息，便于审计定位失败节点 */
function stepText(step: AiRunStep): string {
  return step.errorMessage || step.outputText || '';
}

watch(
  () => [props.show, props.targetType, props.targetId] as const,
  ([show, , targetId]) => {
    if (!show) return;
    statusFilter.value = null;
    dateRange.value = null;
    pagination.page = 1;
    detail.value = null;
    showDetail.value = false;
    rows.value = [];
    if (targetId) loadRuns();
  }
);
</script>

<template>
  <NDrawer v-model:show="visible" :width="960" placement="right">
    <NDrawerContent :title="drawerTitle" closable>
      <div class="log-desc">
        记录谁在什么时间使用了该{{ targetTypeLabels[targetType] }}，包含输入输出、Token、耗时与执行步骤，用于审计追溯。
      </div>
      <div class="log-filter">
        <NSpace align="center" size="small">
          <NSelect
            v-model:value="statusFilter"
            :options="statusOptions"
            placeholder="全部状态"
            clearable
            style="width: 130px"
            @update:value="searchRuns"
          />
          <NDatePicker v-model:value="dateRange" type="daterange" clearable size="medium" @update:value="searchRuns" />
        </NSpace>
        <NButton size="small" :loading="loading" @click="loadRuns">刷新</NButton>
      </div>
      <NDataTable
        remote
        :columns="columns"
        :data="rows"
        :loading="loading"
        :pagination="pagination"
        :row-key="row => row.id"
        :scroll-x="1120"
        size="small"
      />

      <NModal
        v-model:show="showDetail"
        preset="card"
        :title="detail?.run?.id ? `使用明细 #${detail.run.id}` : '使用明细'"
        :bordered="false"
        :style="{ width: '760px', maxWidth: '94vw' }"
      >
        <template v-if="detail">
          <div class="log-detail-meta">
            <NTag :type="statusTagType(detail.run.status)" round size="small">
              {{ statusLabel(detail.run.status) }}
            </NTag>
            <span>用户：{{ detail.run.userId || '-' }}</span>
            <span>时间：{{ fmtTime(detail.run.createTime) }}</span>
            <span>触发：{{ triggerLabel(detail.run.triggerType) }}</span>
            <span>模型：{{ detail.run.modelName || '-' }}</span>
            <span>Token：{{ detail.run.promptTokens || 0 }} / {{ detail.run.completionTokens || 0 }}</span>
            <span>耗时：{{ detail.run.durationMs || 0 }}ms</span>
            <span v-if="detail.run.finishedTime">结束：{{ fmtTime(detail.run.finishedTime) }}</span>
          </div>
          <div class="log-detail-block">
            <div class="log-detail-title">输入</div>
            <pre class="log-detail-pre">{{ detail.run.inputText || '-' }}</pre>
          </div>
          <div class="log-detail-block">
            <div class="log-detail-title">输出</div>
            <pre class="log-detail-pre">{{ detail.run.outputText || '-' }}</pre>
          </div>
          <div v-if="detail.run.errorMessage" class="log-detail-block">
            <div class="log-detail-title">错误</div>
            <pre class="log-detail-pre is-error">{{ detail.run.errorMessage }}</pre>
          </div>
          <div class="log-detail-block">
            <div class="log-detail-title">执行步骤（{{ detail.steps.length }}）</div>
            <div v-if="detail.steps.length" class="log-step-list">
              <div v-for="step in detail.steps" :key="`${step.seq}_${step.name}`" class="log-step-item">
                <div class="log-step-head">
                  <span class="log-step-seq">#{{ step.seq }}</span>
                  <span class="log-step-name">{{ step.name || step.stepType }}</span>
                  <NTag size="small" :type="statusTagType(step.status)" round>{{ statusLabel(step.status) }}</NTag>
                  <span class="log-step-time">{{ step.durationMs || 0 }}ms</span>
                </div>
                <div v-if="step.inputText" class="log-step-text">入：{{ step.inputText }}</div>
                <div v-if="stepText(step)" class="log-step-text">出：{{ stepText(step) }}</div>
              </div>
            </div>
            <div v-else class="log-detail-empty">该运行没有步骤记录</div>
          </div>
        </template>
        <div v-else-if="detailLoading" class="log-detail-empty">加载中…</div>
      </NModal>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.log-desc {
  margin-bottom: 10px;
  font-size: 12px;
  line-height: 1.6;
  color: rgb(var(--base-text-color, 31 41 55) / 60%);
}
.log-filter {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.log-detail-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-bottom: 12px;
  font-size: 12px;
  color: rgb(var(--base-text-color, 31 41 55) / 75%);
}
.log-detail-block {
  margin-bottom: 14px;
}
.log-detail-title {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  color: rgb(var(--base-text-color, 31 41 55) / 75%);
}
.log-detail-pre {
  margin: 0;
  padding: 10px;
  max-height: 220px;
  overflow-y: auto;
  border-radius: 6px;
  background: rgba(128, 128, 128, 0.1);
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
}
.log-detail-pre.is-error {
  color: #e05252;
}
.log-detail-empty {
  font-size: 12px;
  color: rgb(var(--base-text-color, 31 41 55) / 55%);
}
.log-step-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.log-step-item {
  padding: 8px 10px;
  border: 1px solid rgba(128, 128, 128, 0.22);
  border-radius: 8px;
}
.log-step-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.log-step-seq {
  opacity: 0.55;
}
.log-step-name {
  font-weight: 600;
}
.log-step-time {
  margin-left: auto;
  opacity: 0.55;
}
.log-step-text {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
  color: rgb(var(--base-text-color, 31 41 55) / 80%);
}
</style>
