<script setup lang="tsx">
/**
 * 运行记录与审计日志。20261221-chenweihua：运行记录定位失败与耗时，审计日志记录每次工具调用摘要并支持 CSV 导出。
 */
import { h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NInput,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { downloadAudits, fetchAudits, fetchRunDetail, fetchRuns } from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiAuditLog, AiRun, AiRunDetail, AiRunStep } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { errText, fmtTime, statusLabel, statusTagType, timestampToDateStr, triggerLabel } from '../shared';
import { useAiPageBridge } from '../embed/pageBridge';
import RunEvalCaseModal from './RunEvalCaseModal.vue';

defineOptions({ name: 'AiRunPage' });

const message = useMessage();
const { hasAuth } = useAuth();

const statusOptions = [
  { label: '成功', value: 'SUCCESS' },
  { label: '失败', value: 'FAILED' },
  { label: '运行中', value: 'RUNNING' },
  { label: '待审批', value: 'WAITING_APPROVAL' },
  { label: '已停止', value: 'STOPPED' }
];
const triggerOptions = ['CHAT', 'DEBUG', 'AUTOMATION', 'WORKFLOW', 'EVAL', 'MCP', 'EMBED'].map(v => ({
  label: triggerLabel(v),
  value: v
}));

// ---- 运行记录 ----
const runLoading = ref(false);
const runs = ref<AiRun[]>([]);
const runStatus = ref<string | null>(null);
const runTrigger = ref<string | null>(null);
const runRange = ref<[number, number] | null>(null);
const showDetail = ref(false);
const detailLoading = ref(false);
const detail = ref<AiRunDetail | null>(null);
const runIdQuery = ref('');
const showEvalCase = ref(false);

const runPagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: ({ itemCount }: { itemCount?: number }) => `共 ${itemCount ?? 0} 条`,
  onChange: (page: number) => {
    runPagination.page = page;
    loadRuns();
  },
  onUpdatePageSize: (size: number) => {
    runPagination.pageSize = size;
    runPagination.page = 1;
    loadRuns();
  }
});

const runColumns: DataTableColumns<AiRun> = [
  { title: '运行 ID', key: 'id', width: 110, ellipsis: { tooltip: true } },
  {
    title: '触发方式',
    key: 'triggerType',
    width: 100,
    render: row => triggerLabel(row.triggerType)
  },
  { title: '用户', key: 'userId', width: 90 },
  { title: '模型', key: 'modelName', width: 130, ellipsis: { tooltip: true }, render: row => row.modelName || '-' },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row =>
      h(NTag, { size: 'small', type: statusTagType(row.status), round: true }, () => statusLabel(row.status))
  },
  {
    title: 'Token(入/出)',
    key: 'totalTokens',
    width: 130,
    render: row => `${row.promptTokens || 0} / ${row.completionTokens || 0}`
  },
  { title: '耗时', key: 'durationMs', width: 90, render: row => (row.durationMs ? `${row.durationMs}ms` : '-') },
  { title: '开始时间', key: 'createTime', width: 160, render: row => fmtTime(row.createTime) },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    fixed: 'right',
    render: row =>
      h(NButton, { text: true, size: 'small', type: 'primary', onClick: () => openRunDetail(row) }, () => '详情')
  }
];

function buildRange(): { from?: string; to?: string } {
  if (!runRange.value) return {};
  const from = timestampToDateStr(runRange.value[0]);
  const to = timestampToDateStr(runRange.value[1]);
  return { from: from ? from.slice(0, 10) : undefined, to: to ? to.slice(0, 10) : undefined };
}

async function loadRuns(): Promise<void> {
  runLoading.value = true;
  try {
    const range = buildRange();
    const res = await fetchRuns({
      status: runStatus.value || undefined,
      triggerType: runTrigger.value || undefined,
      from: range.from,
      to: range.to,
      pageNum: runPagination.page,
      pageSize: runPagination.pageSize
    });
    runs.value = res.rows || [];
    runPagination.itemCount = Number(res.total || 0);
  } catch (e) {
    message.error(errText(e));
  } finally {
    runLoading.value = false;
  }
}

function searchRuns(): void {
  runPagination.page = 1;
  loadRuns();
}

async function openRunDetail(row: { id: string }): Promise<void> {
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

function searchByRunId(): void {
  const id = runIdQuery.value.trim();
  if (!id) {
    searchRuns();
    return;
  }
  openRunDetail({ id });
}

async function copySummary(): Promise<void> {
  if (!detail.value) return;
  const r = detail.value.run;
  const lines = [
    `运行 #${r.id}`,
    `状态：${statusLabel(r.status)}`,
    `触发：${triggerLabel(r.triggerType)}`,
    `模型：${r.modelName || '-'}`,
    `Token：${r.promptTokens || 0} / ${r.completionTokens || 0}`,
    `耗时：${r.durationMs || 0}ms`,
    `时间：${fmtTime(r.createTime)}`,
    `输入：${r.inputText || '-'}`,
    `输出：${r.outputText || '-'}`,
    r.errorMessage ? `错误：${r.errorMessage}` : ''
  ].filter(Boolean);
  try {
    await navigator.clipboard.writeText(lines.join('\n'));
    message.success('运行摘要已复制');
  } catch {
    message.error('复制失败，请检查浏览器剪贴板权限');
  }
}

function stepOutput(step: AiRunStep): string {
  const text = step.errorMessage || step.outputText || '';
  return text;
}

// ---- 审计日志 ----
const auditLoading = ref(false);
const exporting = ref(false);
const audits = ref<AiAuditLog[]>([]);
const auditSuccess = ref<string | null>(null);
const auditTool = ref<string | null>(null);
const auditRange = ref<[number, number] | null>(null);

const auditPagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: ({ itemCount }: { itemCount?: number }) => `共 ${itemCount ?? 0} 条`,
  onChange: (page: number) => {
    auditPagination.page = page;
    loadAudits();
  },
  onUpdatePageSize: (size: number) => {
    auditPagination.pageSize = size;
    auditPagination.page = 1;
    loadAudits();
  }
});

const auditColumns: DataTableColumns<AiAuditLog> = [
  { title: '时间', key: 'createTime', width: 160, render: row => fmtTime(row.createTime) },
  { title: '工具编码', key: 'toolCode', width: 160 },
  { title: '用户', key: 'userId', width: 90 },
  { title: '智能体', key: 'agentId', width: 90 },
  {
    title: '结果',
    key: 'success',
    width: 80,
    render: row =>
      h(NTag, { size: 'small', type: row.success ? 'success' : 'error', round: true }, () =>
        row.success ? '成功' : '失败'
      )
  },
  { title: '耗时', key: 'durationMs', width: 90, render: row => `${row.durationMs || 0}ms` },
  { title: '参数摘要', key: 'paramsDigest', ellipsis: { tooltip: true }, minWidth: 150 },
  { title: '结果摘要', key: 'resultDigest', ellipsis: { tooltip: true }, minWidth: 150 },
  {
    title: '错误信息',
    key: 'errorMessage',
    ellipsis: { tooltip: true },
    minWidth: 140,
    render: row => row.errorMessage || '-'
  }
];

function auditQuery(): Record<string, unknown> {
  const range = auditRange.value
    ? {
        from: (timestampToDateStr(auditRange.value[0]) || '').slice(0, 10),
        to: (timestampToDateStr(auditRange.value[1]) || '').slice(0, 10)
      }
    : { from: undefined, to: undefined };
  return {
    toolCode: auditTool.value || undefined,
    success: auditSuccess.value === null ? undefined : auditSuccess.value === 'true',
    from: range.from || undefined,
    to: range.to || undefined
  };
}

async function loadAudits(): Promise<void> {
  auditLoading.value = true;
  try {
    const res = await fetchAudits({
      ...auditQuery(),
      pageNum: auditPagination.page,
      pageSize: auditPagination.pageSize
    });
    audits.value = res.rows || [];
    auditPagination.itemCount = Number(res.total || 0);
  } catch (e) {
    message.error(errText(e));
  } finally {
    auditLoading.value = false;
  }
}

function searchAudits(): void {
  auditPagination.page = 1;
  loadAudits();
}

async function onExport(): Promise<void> {
  exporting.value = true;
  try {
    await downloadAudits(auditQuery());
    message.success('导出已开始');
  } catch (e) {
    message.error(errText(e));
  } finally {
    exporting.value = false;
  }
}

useAiPageBridge({
  context: () => ({
    page: '运行与审计',
    runStatus: runStatus.value || 'ALL',
    runTriggerType: runTrigger.value || 'ALL',
    runCount: runs.value.length,
    auditCount: audits.value.length
  }),
  actions: [
    {
      code: 'run.filter',
      name: '筛选运行记录',
      description:
        '按状态/触发方式筛选运行记录，参数：{"status":"SUCCESS|FAILED|RUNNING|WAITING_APPROVAL|STOPPED"}，{"triggerType":"CHAT|DEBUG|AUTOMATION|WORKFLOW|EVAL|MCP|EMBED"}，留空字符串表示清除',
      confirmText: '确认按该条件筛选运行记录？',
      run: args => {
        if (typeof args.status === 'string') {
          const next = args.status.trim().toUpperCase();
          if (next && !statusOptions.some(opt => opt.value === next)) throw new Error(`不支持的状态：${args.status}`);
          runStatus.value = next || null;
        }
        if (typeof args.triggerType === 'string') {
          const next = args.triggerType.trim().toUpperCase();
          if (next && !triggerOptions.some(opt => opt.value === next))
            throw new Error(`不支持的触发方式：${args.triggerType}`);
          runTrigger.value = next || null;
        }
        searchRuns();
        return `已筛选运行记录：状态=${runStatus.value || '全部'}，触发=${runTrigger.value || '全部'}`;
      }
    },
    {
      code: 'run.open_detail',
      name: '查看运行详情',
      description: '按运行记录 ID 打开详情抽屉，参数：{"id":"运行记录ID"}',
      confirmText: '确认打开该运行记录详情？',
      run: async args => {
        const id = typeof args.id === 'string' ? args.id.trim() : '';
        const target = runs.value.find(r => r.id === id);
        if (!target) throw new Error('当前列表未找到该运行记录，请先筛选或刷新');
        await openRunDetail(target);
        return `已打开运行记录 ${target.id} 详情`;
      }
    },
    {
      code: 'run.refresh',
      name: '刷新运行与审计',
      description: '重新加载运行记录与审计日志，参数：{}',
      confirmText: '确认刷新运行记录与审计日志？',
      run: async () => {
        await loadRuns();
        await loadAudits();
        return `已刷新：运行记录 ${runs.value.length} 条，审计日志 ${audits.value.length} 条`;
      }
    }
  ]
});

onMounted(async () => {
  await loadRuns();
  await loadAudits();
});
</script>

<template>
  <div class="ai-page">
    <div class="ai-page-head">
      <div>
        <h2 class="ai-page-title">运行与审计</h2>
        <p class="ai-page-desc">查看每次对话/流程的执行步骤，以及工具调用的审计留痕</p>
      </div>
    </div>

    <NCard size="small">
      <NTabs type="line" animated>
        <NTabPane name="runs" tab="运行记录">
          <div class="filter-bar">
            <NSpace align="center">
              <NSelect
                v-model:value="runStatus"
                :options="statusOptions"
                placeholder="全部状态"
                clearable
                style="width: 130px"
                @update:value="searchRuns"
              />
              <NSelect
                v-model:value="runTrigger"
                :options="triggerOptions"
                placeholder="全部触发方式"
                clearable
                style="width: 150px"
                @update:value="searchRuns"
              />
              <NDatePicker
                v-model:value="runRange"
                type="daterange"
                clearable
                size="medium"
                @update:value="searchRuns"
              />
              <NInput
                v-model:value="runIdQuery"
                placeholder="运行号"
                clearable
                style="width: 190px"
                @keyup.enter="searchByRunId"
              />
              <NButton size="small" @click="searchByRunId">按运行号查询</NButton>
            </NSpace>
            <NButton size="small" :loading="runLoading" @click="loadRuns">刷新</NButton>
          </div>
          <NDataTable
            remote
            :columns="runColumns"
            :data="runs"
            :loading="runLoading"
            :pagination="runPagination"
            :row-key="row => row.id"
            :scroll-x="1100"
            size="small"
          />
        </NTabPane>
        <NTabPane name="audits" tab="审计日志">
          <div class="filter-bar">
            <NSpace align="center">
              <NSelect
                v-model:value="auditSuccess"
                :options="[
                  { label: '成功', value: 'true' },
                  { label: '失败', value: 'false' }
                ]"
                placeholder="全部结果"
                clearable
                style="width: 120px"
                @update:value="searchAudits"
              />
              <NDatePicker v-model:value="auditRange" type="daterange" clearable @update:value="searchAudits" />
            </NSpace>
            <NSpace>
              <NButton size="small" :loading="auditLoading" @click="loadAudits">刷新</NButton>
              <NButton
                v-if="hasAuth(AI_PERMS.auditExport.code)"
                size="small"
                type="primary"
                secondary
                :loading="exporting"
                @click="onExport"
              >
                导出 CSV
              </NButton>
            </NSpace>
          </div>
          <NDataTable
            remote
            :columns="auditColumns"
            :data="audits"
            :loading="auditLoading"
            :pagination="auditPagination"
            :row-key="row => row.id"
            :scroll-x="1100"
            size="small"
          />
        </NTabPane>
      </NTabs>
    </NCard>

    <NDrawer v-model:show="showDetail" :width="640" placement="right">
      <NDrawerContent title="运行详情" closable>
        <template v-if="detail">
          <div class="detail-meta">
            <NTag :type="statusTagType(detail.run.status)" round size="small">
              {{ statusLabel(detail.run.status) }}
            </NTag>
            <span>ID：{{ detail.run.id }}</span>
            <span>触发：{{ triggerLabel(detail.run.triggerType) }}</span>
            <span>Token：{{ detail.run.promptTokens || 0 }} / {{ detail.run.completionTokens || 0 }}</span>
            <span>耗时：{{ detail.run.durationMs || 0 }}ms</span>
          </div>
          <div class="detail-actions">
            <NButton size="small" @click="copySummary">复制运行摘要</NButton>
            <NButton
              v-if="detail.run.agentId && hasAuth(AI_PERMS.evalAdd.code)"
              size="small"
              type="primary"
              secondary
              @click="showEvalCase = true"
            >
              加入评测集
            </NButton>
          </div>
          <div class="detail-block">
            <div class="detail-title">输入</div>
            <pre class="detail-pre">{{ detail.run.inputText || '-' }}</pre>
          </div>
          <div class="detail-block">
            <div class="detail-title">输出</div>
            <pre class="detail-pre">{{ detail.run.outputText || '-' }}</pre>
          </div>
          <div v-if="detail.run.errorMessage" class="detail-block">
            <div class="detail-title">错误</div>
            <pre class="detail-pre is-error">{{ detail.run.errorMessage }}</pre>
          </div>
          <div class="detail-block">
            <div class="detail-title">执行步骤（{{ detail.steps.length }}）</div>
            <div v-if="detail.steps.length" class="step-list">
              <div v-for="step in detail.steps" :key="`${step.seq}_${step.name}`" class="step-item">
                <div class="step-head">
                  <span class="step-seq">#{{ step.seq }}</span>
                  <span class="step-name">{{ step.name || step.stepType }}</span>
                  <NTag size="small" :type="statusTagType(step.status)" round>{{ statusLabel(step.status) }}</NTag>
                  <span class="step-time">{{ step.durationMs || 0 }}ms</span>
                </div>
                <div v-if="step.inputText" class="step-text">入：{{ step.inputText }}</div>
                <div v-if="stepOutput(step)" class="step-text">出：{{ stepOutput(step) }}</div>
              </div>
            </div>
            <div v-else class="detail-empty">该运行没有步骤记录</div>
          </div>
        </template>
        <div v-else-if="detailLoading" class="detail-empty">加载中…</div>
      </NDrawerContent>
    </NDrawer>
    <RunEvalCaseModal v-model:show="showEvalCase" :run="detail?.run || null" />
  </div>
</template>

<style scoped src="./index.css"></style>
