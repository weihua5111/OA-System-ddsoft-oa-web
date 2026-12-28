<script setup lang="ts">
// 20261225-chenweihua：FE-W06-11 数据安全与脱敏。四个分区：脱敏规则、导出审批、访问日志、异常查询检测；
// 新增脱敏规则、审批通过/驳回、异常标记处置；各分区筛选/分页/内存操作，Tab 切换。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTab,
  NTabs,
  NTag
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import GapAFormModal from '../components/gap/GapAFormModal.vue';
import { useGapAForm } from '../components/gap/gapA-kit';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { analyticsCoreApi } from '../api/analytics-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c08FilterDeleted, useC08Delete } from '../demo/ext/depth-C08';
import {
  ANOMALY_TYPE_MAP,
  EXPORT_STATUS_MAP,
  EXPORT_STATUS_OPTIONS,
  MASK_ALGORITHM_MAP,
  MASK_ALGORITHM_OPTIONS
} from '../demo/ext/analytics-core';
import type { Anomaly, ExportApproval, MaskRule } from '../demo/ext/analytics-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAnalyticsSecurity' });

const loading = ref(false);
const err = ref('');
const activeTab = ref('mask');

const maskRules = ref<MaskRule[]>([]);
const exports = ref<ExportApproval[]>([]);
const logs = ref<
  Array<{ id: string; time: string; user: string; dataset: string; operation: string; result: string; ip: string }>
>([]);
const anomalies = ref<Anomaly[]>([]);

const exportQuery = reactive({ keyword: '', status: null as string | null, pageNum: 1, pageSize: 8 });
const exportTotal = ref(0);
const exportPageCount = computed(() => Math.max(1, Math.ceil(exportTotal.value / exportQuery.pageSize)));
const exportRange = computed(() =>
  exportTotal.value
    ? `第 ${(exportQuery.pageNum - 1) * exportQuery.pageSize + 1}-${Math.min(exportTotal.value, exportQuery.pageNum * exportQuery.pageSize)} 条 / 共 ${exportTotal.value} 条`
    : '共 0 条'
);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [mask, expPage, logList, anmList] = await Promise.all([
      analyticsCoreApi.security.maskRules(),
      analyticsCoreApi.security.exportPage({
        keyword: exportQuery.keyword.trim() || undefined,
        status: exportQuery.status || undefined,
        pageNum: exportQuery.pageNum,
        pageSize: exportQuery.pageSize
      }),
      analyticsCoreApi.security.accessLogs(),
      analyticsCoreApi.security.anomalies()
    ]);
    maskRules.value = c08FilterDeleted('analytics.maskRule', mask || []);
    exports.value = c08FilterDeleted('analytics.exportApproval', expPage.rows || []);
    exportTotal.value = expPage.total;
    logs.value = logList;
    anomalies.value = c08FilterDeleted('analytics.anomaly', anmList || []);
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const { removingId: maskRemovingId, removeOne: removeMaskRule } = useC08Delete('analytics.maskRule', load, {
  entityLabel: '脱敏规则'
});
const { removingId: exportRemovingId, removeOne: removeExport } = useC08Delete('analytics.exportApproval', load, {
  entityLabel: '导出审批单'
});
const { removingId: anomalyRemovingId, removeOne: removeAnomaly } = useC08Delete('analytics.anomaly', load, {
  entityLabel: '异常记录'
});

function searchExport(): void {
  exportQuery.pageNum = 1;
  load();
}

// ---------------- 脱敏规则 ----------------

const maskModal = reactive({
  show: false,
  saving: false,
  form: { field: '', algorithm: 'MASK' as MaskRule['algorithm'], roleExempt: '' }
});

function openMaskCreate(): void {
  maskModal.form = { field: '', algorithm: 'MASK', roleExempt: '' };
  maskModal.show = true;
}

async function submitMask(): Promise<void> {
  const f = maskModal.form;
  if (!f.field.trim()) {
    toastError('请填写脱敏字段');
    return;
  }
  maskModal.saving = true;
  try {
    await analyticsCoreApi.security.maskRuleCreate(f);
    toastOk('脱敏规则已新增');
    maskModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    maskModal.saving = false;
  }
}

// ---------------- 导出审批 ----------------

const busyId = ref('');

async function approve(item: ExportApproval): Promise<void> {
  busyId.value = item.id;
  try {
    await analyticsCoreApi.security.approve(item.id);
    toastOk(`导出申请 ${item.code} 已批准，审批结果已留痕`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    busyId.value = '';
  }
}

async function reject(item: ExportApproval): Promise<void> {
  busyId.value = item.id;
  try {
    await analyticsCoreApi.security.reject(item.id);
    toastOk(`导出申请 ${item.code} 已驳回，审批结果已留痕`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    busyId.value = '';
  }
}

// ---------------- 异常处置 ----------------

async function resolve(anm: Anomaly): Promise<void> {
  busyId.value = anm.id;
  try {
    await analyticsCoreApi.security.resolveAnomaly(anm.id);
    toastOk(`异常 ${anm.code} 已标记处置，处置状态已更新`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    busyId.value = '';
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadCsv(filename: string, header: string[], rows: Array<Array<string | number>>): void {
  if (!rows.length) {
    toastError('当前没有可导出的数据');
    return;
  }
  const lines = [header.map(csvCell).join(','), ...rows.map(r => r.map(csvCell).join(','))];
  const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${rows.length} 条记录`);
}

/** 导出当前筛选条件下的导出审批单（最多 500 条） */
async function exportApprovals(): Promise<void> {
  try {
    const page = await analyticsCoreApi.security.exportPage({
      keyword: exportQuery.keyword.trim() || undefined,
      status: exportQuery.status || undefined,
      pageNum: 1,
      pageSize: 500
    });
    downloadCsv(
      `数据导出审批单-${new Date().toISOString().slice(0, 10)}.csv`,
      ['单号', '申请人', '数据集', '导出条数', '用途', '状态'],
      page.rows.map(r => [r.code, r.applicant, r.dataset, r.rowCount, r.purpose, EXPORT_STATUS_MAP[r.status]])
    );
  } catch (e) {
    toastError(e);
  }
}

/** 导出全部访问日志 */
function exportLogs(): void {
  downloadCsv(
    `数据访问日志-${new Date().toISOString().slice(0, 10)}.csv`,
    ['时间', '用户', '数据集', '操作', '结果', '来源 IP'],
    logs.value.map(r => [r.time, r.user, r.dataset, r.operation, r.result, r.ip])
  );
}

const anomalyRiskType: Record<string, 'error' | 'warning' | 'default'> = { 高: 'error', 中: 'warning', 低: 'default' };

type AccessLogRow = (typeof logs.value)[number];

function exportTagType(status: ExportApproval['status']): 'success' | 'error' | 'warning' {
  if (status === 'APPROVED') return 'success';
  if (status === 'REJECTED') return 'error';
  return 'warning';
}

const maskColumns = [
  { title: '规则编号', key: 'code', width: 110, render: (r: MaskRule) => h('span', { class: 'mono' }, r.code) },
  { title: '脱敏字段', key: 'field', minWidth: 120 },
  { title: '算法', key: 'algorithm', width: 100, render: (r: MaskRule) => MASK_ALGORITHM_MAP[r.algorithm] },
  {
    title: '角色豁免',
    key: 'roleExempt',
    minWidth: 160,
    render: (r: MaskRule) => h('span', { class: 'ellipsis', title: r.roleExempt }, r.roleExempt)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: MaskRule) =>
      h(NTag, { size: 'small', bordered: false, type: r.status === 'ACTIVE' ? 'success' : 'default' }, () =>
        r.status === 'ACTIVE' ? '启用' : '停用'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    fixed: 'right' as const,
    render: (r: MaskRule) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => removeMaskRule(r.id, r.field) },
        {
          trigger: () =>
            h(
              NButton,
              { text: true, type: 'error', size: 'tiny', loading: maskRemovingId.value === r.id },
              () => '删除'
            ),
          default: () => `确认删除脱敏规则「${r.field}」？演示内存态，刷新复位。`
        }
      )
  }
];

const exportColumns = [
  { title: '单号', key: 'code', width: 120, render: (r: ExportApproval) => h('span', { class: 'mono' }, r.code) },
  { title: '申请人', key: 'applicant', width: 90 },
  { title: '数据集', key: 'dataset', minWidth: 140 },
  {
    title: '导出条数',
    key: 'rowCount',
    width: 90,
    render: (r: ExportApproval) => h('span', { class: 'num' }, String(r.rowCount))
  },
  {
    title: '用途',
    key: 'purpose',
    minWidth: 160,
    render: (r: ExportApproval) => h('span', { class: 'ellipsis', title: r.purpose }, r.purpose)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: ExportApproval) =>
      h(NTag, { size: 'small', bordered: false, type: exportTagType(r.status) }, () => EXPORT_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    fixed: 'right' as const,
    render: (r: ExportApproval) =>
      h('div', { class: 'ops' }, [
        r.status === 'PENDING'
          ? h('div', { class: 'ops' }, [
              h(
                NPopconfirm,
                { onPositiveClick: () => approve(r), positiveText: '确认批准', negativeText: '取消' },
                {
                  trigger: () =>
                    h(
                      NButton,
                      { text: true, type: 'success', size: 'tiny', loading: busyId.value === r.id },
                      () => '通过'
                    ),
                  default: () => `确认批准 ${r.applicant} 对「${r.dataset}」的导出申请（${r.rowCount} 条）？`
                }
              ),
              h(
                NPopconfirm,
                { onPositiveClick: () => reject(r), positiveText: '确认驳回', negativeText: '取消' },
                {
                  trigger: () =>
                    h(
                      NButton,
                      { text: true, type: 'error', size: 'tiny', loading: busyId.value === r.id },
                      () => '驳回'
                    ),
                  default: () => `确认驳回 ${r.applicant} 对「${r.dataset}」的导出申请？驳回后申请人可重新提交。`
                }
              )
            ])
          : h('span', { class: 'ops-done' }, '已处理'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeExport(r.id, r.code) },
          {
            trigger: () =>
              h(
                NButton,
                { text: true, type: 'error', size: 'tiny', loading: exportRemovingId.value === r.id },
                () => '删除'
              ),
            default: () => `确认删除导出审批单「${r.code}」？演示内存态，刷新复位。`
          }
        )
      ])
  }
];

const logColumns = [
  { title: '时间', key: 'time', width: 150, render: (r: AccessLogRow) => h('span', { class: 'num' }, r.time) },
  { title: '用户', key: 'user', width: 90 },
  { title: '数据集', key: 'dataset', minWidth: 140 },
  { title: '操作', key: 'operation', width: 90 },
  {
    title: '结果',
    key: 'result',
    width: 80,
    render: (r: AccessLogRow) =>
      h(NTag, { size: 'small', bordered: false, type: r.result === '成功' ? 'success' : 'error' }, () => r.result)
  },
  { title: '来源 IP', key: 'ip', width: 130, render: (r: AccessLogRow) => h('span', { class: 'mono' }, r.ip) }
];

const anomalyColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: Anomaly) => h('span', { class: 'mono' }, r.code) },
  { title: '用户', key: 'user', width: 90 },
  { title: '异常类型', key: 'type', width: 110, render: (r: Anomaly) => ANOMALY_TYPE_MAP[r.type] },
  {
    title: '详情',
    key: 'detail',
    minWidth: 180,
    render: (r: Anomaly) => h('span', { class: 'ellipsis', title: r.detail }, r.detail)
  },
  {
    title: '风险级',
    key: 'riskLevel',
    width: 80,
    render: (r: Anomaly) =>
      h(NTag, { size: 'small', bordered: false, type: anomalyRiskType[r.riskLevel] }, () => r.riskLevel)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: Anomaly) =>
      h(NTag, { size: 'small', bordered: false, type: r.status === 'RESOLVED' ? 'success' : 'warning' }, () =>
        r.status === 'RESOLVED' ? '已处置' : '待处置'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    fixed: 'right' as const,
    render: (r: Anomaly) =>
      h('div', { class: 'ops' }, [
        r.status === 'OPEN'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => resolve(r), positiveText: '确认处置', negativeText: '取消' },
              {
                trigger: () =>
                  h(
                    NButton,
                    { text: true, type: 'primary', size: 'tiny', loading: busyId.value === r.id },
                    () => '标记处置'
                  ),
                default: () => `确认将异常 ${r.code} 标记为已处置？处置记录将保留在异常台账中。`
              }
            )
          : h('span', { class: 'ops-done' }, '已处置'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeAnomaly(r.id, r.code) },
          {
            trigger: () =>
              h(
                NButton,
                { text: true, type: 'error', size: 'tiny', loading: anomalyRemovingId.value === r.id },
                () => '删除'
              ),
            default: () => `确认删除异常记录「${r.code}」？演示内存态，刷新复位。`
          }
        )
      ])
  }
];
// 20261227 L2-A：脱敏规则编辑演示内存态收口（新增规则与导出审批沿用既有逻辑）
const maskAlgorithmOptions = [
  { label: '掩码 MASK', value: 'MASK' },
  { label: '加密 ENCRYPT', value: 'ENCRYPT' },
  { label: '哈希 HASH', value: 'HASH' },
  { label: '替换 REPLACE', value: 'REPLACE' },
  { label: '截断 TRUNCATE', value: 'TRUNCATE' }
];
const maskStatusOptions = [
  { label: '启用', value: 'ACTIVE' },
  { label: '停用', value: 'DISABLED' }
];
const {
  selectedId: gapASelectedId,
  show: gapAShow,
  model: gapAModel,
  fields: gapAFields,
  rowOptions: gapAOptions,
  openEdit: openGapAEdit,
  submit: submitGapA
} = useGapAForm<MaskRule>(maskRules, {
  label: '脱敏规则',
  idPrefix: 'DA-MASK',
  fields: [
    { key: 'field', label: '敏感字段', required: true, span: true },
    { key: 'algorithm', label: '脱敏算法', type: 'select', options: maskAlgorithmOptions },
    { key: 'status', label: '状态', type: 'select', options: maskStatusOptions },
    { key: 'roleExempt', label: '豁免角色' }
  ],
  optionLabel: row => `${row.code} ${row.field}`,
  toForm: row => ({
    field: row.field,
    algorithm: row.algorithm,
    status: row.status,
    roleExempt: row.roleExempt
  }),
  toPatch: values => ({
    field: String(values.field ?? ''),
    algorithm: values.algorithm as MaskRule['algorithm'],
    status: values.status as MaskRule['status'],
    roleExempt: String(values.roleExempt ?? '')
  })
});
</script>

<template>
  <AuditPage
    title="数据安全与脱敏"
    desc="脱敏规则、导出审批、访问日志与异常查询检测，敏感字段按角色豁免访问，操作全程留痕"
  >
    <PageAiAdvice page-key="analytics/security" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar v-if="activeTab === 'mask'">
        <NButton size="small" @click="openMaskCreate">新增规则</NButton>
      </AuditFilterBar>
      <AuditFilterBar v-if="activeTab === 'export'">
        <NInput
          v-model:value="exportQuery.keyword"
          size="small"
          placeholder="申请人 / 数据集 / 用途"
          clearable
          class="f-keyword"
          @keyup.enter="searchExport"
        />
        <NSelect
          v-model:value="exportQuery.status"
          size="small"
          placeholder="状态"
          clearable
          class="f-select"
          :options="EXPORT_STATUS_OPTIONS"
          @update:value="searchExport"
        />
        <NButton size="small" type="primary" @click="searchExport">查询</NButton>
        <NButton size="small" ghost type="primary" :loading="loading" @click="exportApprovals">导出审批单 CSV</NButton>
      </AuditFilterBar>
      <AuditFilterBar v-if="activeTab === 'log'">
        <NButton size="small" ghost type="primary" :disabled="!logs.length" @click="exportLogs">
          导出访问日志 CSV
        </NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <PanelCard title="安全分区">
      <NTabs v-model:value="activeTab" type="line">
        <NTab name="mask" tab="脱敏规则" />
        <NTab name="export" tab="导出审批" />
        <NTab name="log" tab="访问日志" />
        <NTab name="anomaly" tab="异常检测" />
      </NTabs>

      <NSpin :show="loading">
        <!-- 脱敏规则 -->
        <div v-if="activeTab === 'mask'" class="tab-pane">
          <NDataTable
            class="dt"
            :columns="maskColumns"
            :data="maskRules"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: MaskRule) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无脱敏规则，可新增字段脱敏策略" size="small">
                <NButton size="small" type="primary" @click="openMaskCreate">新增规则</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </div>

        <!-- 导出审批 -->
        <div v-if="activeTab === 'export'" class="tab-pane">
          <NDataTable
            class="dt"
            :columns="exportColumns"
            :data="exports"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: ExportApproval) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无导出审批单" size="small" />
            </template>
          </NDataTable>
          <div class="pager">
            <span class="pager-text">{{ exportRange }}</span>
            <NButton size="tiny" :disabled="exportQuery.pageNum <= 1" @click="((exportQuery.pageNum -= 1), load())">
              上一页
            </NButton>
            <span class="pager-cur">{{ exportQuery.pageNum }} / {{ exportPageCount }}</span>
            <NButton
              size="tiny"
              :disabled="exportQuery.pageNum >= exportPageCount"
              @click="((exportQuery.pageNum += 1), load())"
            >
              下一页
            </NButton>
          </div>
        </div>

        <!-- 访问日志 -->
        <div v-if="activeTab === 'log'" class="tab-pane">
          <NDataTable
            class="dt"
            :columns="logColumns"
            :data="logs"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: AccessLogRow) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无访问日志" size="small" />
            </template>
          </NDataTable>
        </div>

        <!-- 异常检测 -->
        <div v-if="activeTab === 'anomaly'" class="tab-pane">
          <NDataTable
            class="dt"
            :columns="anomalyColumns"
            :data="anomalies"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: Anomaly) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无异常记录" size="small" />
            </template>
          </NDataTable>
        </div>
      </NSpin>
    </PanelCard>

    <!-- 新增脱敏规则 -->
    <NDrawer v-model:show="maskModal.show" :width="480" placement="right">
      <NDrawerContent title="新增脱敏规则" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              脱敏字段
              <i>*</i>
            </label>
            <NInput v-model:value="maskModal.form.field" size="small" />
          </div>
          <div class="f-row span2">
            <label>脱敏算法</label>
            <NSelect v-model:value="maskModal.form.algorithm" size="small" :options="MASK_ALGORITHM_OPTIONS" />
          </div>
          <div class="f-row span2">
            <label>角色豁免</label>
            <NInput v-model:value="maskModal.form.roleExempt" type="textarea" size="small" :rows="2" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="maskModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="maskModal.saving" @click="submitMask">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
    <!-- 20261227 L2-A：脱敏规则编辑（演示内存态，刷新复位） -->
    <GapAToolbar
      label="脱敏规则"
      :options="gapAOptions"
      v-model:selected-id="gapASelectedId"
      :show-create="false"
      :show-delete="false"
      edit-text="编辑规则"
      @edit="openGapAEdit"
    />
    <GapAFormModal
      v-model:show="gapAShow"
      title="编辑脱敏规则"
      :fields="gapAFields"
      :model="gapAModel"
      submit-text="保存修改"
      @submit="submitGapA"
    />
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.tab-pane {
  padding-top: 12px;
  min-width: 0;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.f-keyword {
  width: 220px;
}
.f-select {
  width: 130px;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  display: block;
  max-width: 240px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.ops) {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.ops-done) {
  font-size: 12px;
  color: var(--pv-muted);
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
