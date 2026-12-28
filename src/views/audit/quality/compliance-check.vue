<script setup lang="ts">
// 20261225-chenweihua：FE-W10-06 合规检查（轻量）。
// 制度 / 流程 / 权限 / 日志四类检查项 + 运行检查（内存计算刷新）+ 结果详情抽屉 + 不通过项生成整改。
// 数据出口：qaCoreApi.compliance。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import { qaCoreApi } from '../api/qa-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportRowsAuto } from '../demo/ext/depth-C11';
import { CHECK_CATEGORY_MAP, CHECK_STATUS_MAP } from '../demo/ext/qa-core';
import type { CheckCategory, CheckStatus, ComplianceItem } from '../demo/ext/qa-core';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import GapAFormModal from '../components/gap/GapAFormModal.vue';
import { gapAId, useGapAForm } from '../components/gap/gapA-kit';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditQualityComplianceCheck' });

const loading = ref(false);
const err = ref('');
const rows = ref<ComplianceItem[]>([]);
const category = ref<CheckCategory | null>(null);
const lastRunAt = ref('');
const summary = reactive({ pass: 0, fail: 0, warn: 0 });
const detail = ref<ComplianceItem | null>(null);
const detailDrawer = ref(false);

const CATEGORY_OPTIONS = (Object.keys(CHECK_CATEGORY_MAP) as CheckCategory[]).map(k => ({
  label: CHECK_CATEGORY_MAP[k],
  value: k
}));

const filtered = computed(() => {
  if (!category.value) return rows.value;
  return rows.value.filter(r => r.category === category.value);
});

// 20261227 L2-A：合规检查项新增/编辑/删除演示内存态（既有「运行检查 / 生成整改」逻辑不变）
const checkStatusOptions = (Object.keys(CHECK_STATUS_MAP) as CheckStatus[]).map(k => ({
  label: CHECK_STATUS_MAP[k],
  value: k
}));
const {
  selectedId: gapASelectedId,
  show: gapAShow,
  editingId: gapAEditingId,
  model: gapAModel,
  fields: gapAFields,
  rowOptions: gapAOptions,
  openCreate: openGapACreate,
  openEdit: openGapAEdit,
  submit: submitGapA,
  removeSelected: removeGapA
} = useGapAForm<ComplianceItem>(rows, {
  label: '合规检查项',
  idPrefix: 'QC-ITEM',
  fields: [
    { key: 'name', label: '检查项名称', required: true, span: true, placeholder: '请输入检查项名称' },
    { key: 'category', label: '检查类别', type: 'select', required: true, options: CATEGORY_OPTIONS },
    { key: 'checkType', label: '检测方式', placeholder: '如：系统配置核查 / 制度审阅' },
    { key: 'status', label: '状态', type: 'select', options: checkStatusOptions }
  ],
  optionLabel: row => row.name,
  toForm: row => ({ name: row.name, category: row.category, checkType: row.checkType, status: row.status }),
  build: values =>
    ({
      id: gapAId('QC-ITEM'),
      name: String(values.name ?? ''),
      category: (values.category as CheckCategory) || 'POLICY',
      checkType: String(values.checkType ?? '人工检查'),
      status: (values.status as CheckStatus) || 'WARN',
      detail: '演示新增检查项，尚未运行检查。',
      lastRunAt: '—',
      suggestion: '请按检查程序执行并记录结果。'
    }) as ComplianceItem,
  toPatch: values => ({
    name: String(values.name ?? ''),
    category: values.category as CheckCategory,
    checkType: String(values.checkType ?? ''),
    status: values.status as CheckStatus
  })
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    rows.value = await qaCoreApi.compliance.items();
    summary.pass = rows.value.filter(r => r.status === 'PASS').length;
    summary.fail = rows.value.filter(r => r.status === 'FAIL').length;
    summary.warn = rows.value.filter(r => r.status === 'WARN').length;
    lastRunAt.value = rows.value[0]?.lastRunAt || '';
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

async function runCheck(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const res = await qaCoreApi.compliance.run();
    summary.pass = res.pass;
    summary.fail = res.fail;
    summary.warn = res.warn;
    lastRunAt.value = res.runAt;
    await load();
    toastOk(`检查完成：通过 ${res.pass} 项，提示 ${res.warn} 项，不通过 ${res.fail} 项`);
  } catch (e) {
    toastError(e);
  } finally {
    loading.value = false;
  }
}

async function openDetail(it: ComplianceItem): Promise<void> {
  try {
    detail.value = await qaCoreApi.compliance.detail(it.id);
    detailDrawer.value = true;
  } catch (e) {
    toastError(e);
  }
}

async function createRemediation(it: ComplianceItem): Promise<void> {
  try {
    await qaCoreApi.compliance.createRemediation(it.id);
    toastOk('已生成整改事项，纳入跟踪闭环');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function statusType(s: CheckStatus): 'success' | 'warning' | 'error' {
  if (s === 'PASS') return 'success';
  if (s === 'WARN') return 'warning';
  return 'error';
}

const columns = [
  {
    title: '类别',
    key: 'category',
    width: 90,
    render: (it: ComplianceItem) =>
      h(NTag, { size: 'tiny', bordered: false, type: 'info' }, () => CHECK_CATEGORY_MAP[it.category])
  },
  {
    title: '检查项',
    key: 'name',
    minWidth: 200,
    render: (it: ComplianceItem) => h('span', { class: 'cell-main' }, it.name)
  },
  { title: '检测方式', key: 'checkType', width: 150 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (it: ComplianceItem) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusType(it.status) }, () => CHECK_STATUS_MAP[it.status])
  },
  {
    title: '最近运行',
    key: 'lastRunAt',
    width: 150,
    render: (it: ComplianceItem) => h('span', { class: 'num' }, it.lastRunAt)
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (it: ComplianceItem) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(it) }, () => '详情')
      ];
      if (it.status !== 'PASS') {
        ops.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => createRemediation(it) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '生成整改'),
              default: () => '确认将该检查不通过项生成整改事项并纳入跟踪闭环？'
            }
          )
        );
      }
      return h('div', { class: 'ops' }, ops);
    }
  }
];

const C11_TITLE_MAP = {
  id: '编号',
  code: '编号',
  name: '名称',
  title: '标题',
  status: '状态',
  keyword: '关键词',
  createdAt: '创建时间',
  updatedAt: '更新时间',
  createTime: '创建时间',
  ownerName: '负责人',
  owner: '责任部门',
  ownerDept: '归口部门',
  desc: '说明',
  description: '描述',
  level: '等级',
  type: '类型',
  result: '结果',
  action: '动作',
  remark: '备注',
  opinion: '意见',
  conclusion: '结论',
  score: '得分',
  total: '综合得分',
  year: '年度',
  category: '分类',
  dimension: '维度',
  domainName: '所属领域',
  method: '方法',
  frequency: '频率',
  dueDate: '截止日期',
  finishedAt: '完成时间',
  operator: '操作人',
  reason: '原因',
  measure: '整改措施',
  deadline: '整改期限',
  progress: '进度',
  grade: '评级',
  version: '版本',
  publisher: '发布人',
  publishedAt: '发布时间',
  deptName: '部门',
  projectName: '项目名称',
  auditPeriod: '审计期间',
  scope: '范围',
  objective: '目标',
  content: '内容',
  detail: '详情',
  sampleSize: '样本量',
  findingCount: '发现数',
  riskLevel: '风险等级',
  closeOpinion: '闭环意见',
  summary: '总结',
  note: '备注说明',
  value: '数值',
  unit: '单位',
  target: '目标值',
  actual: '实际值',
  trend: '趋势',
  classify: '密级',
  contacts: '联系方式',
  amount: '金额'
};

async function c11ExportCsv(): Promise<void> {
  try {
    const list = await qaCoreApi.compliance.items();
    exportRowsAuto({
      fileBase: '合规检查记录',
      title: '合规检查记录',
      rows: list as unknown as Record<string, unknown>[],
      titleMap: C11_TITLE_MAP
    });
    toastOk(`已导出 ${list.length} 条记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

onMounted(load);
</script>

<template>
  <AuditPage title="合规检查" desc="制度、流程、权限与日志四类合规项自动检测与整改跟踪">
    <PageAiAdvice page-key="quality/compliance-check" />
    <template #actions>
      <NButton size="small" @click="c11ExportCsv">导出 CSV</NButton>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="category"
          size="small"
          clearable
          placeholder="检查类别"
          :options="CATEGORY_OPTIONS"
          style="width: 130px"
        />
      </AuditFilterBar>
      <NButton size="small" type="primary" :loading="loading" @click="runCheck">运行检查</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="summary">
        <div class="sum-card">
          <span class="sum-num">{{ summary.pass }}</span>
          <span class="sum-label">通过</span>
        </div>
        <div class="sum-card warn">
          <span class="sum-num">{{ summary.warn }}</span>
          <span class="sum-label">提示</span>
        </div>
        <div class="sum-card fail">
          <span class="sum-num">{{ summary.fail }}</span>
          <span class="sum-label">不通过</span>
        </div>
        <div class="sum-meta">最近运行：{{ lastRunAt || '尚未运行' }}</div>
      </div>

      <section class="panel">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="filtered"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ComplianceItem) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无匹配的检查项" size="small" />
          </template>
        </NDataTable>
      </section>
    </NSpin>

    <NDrawer v-model:show="detailDrawer" :width="520" placement="right">
      <NDrawerContent v-if="detail" :title="detail.name" closable>
        <div class="d-grid">
          <div class="d-item">
            <label>类别</label>
            <NTag size="tiny" :bordered="false" type="info">{{ CHECK_CATEGORY_MAP[detail.category] }}</NTag>
          </div>
          <div class="d-item">
            <label>检测方式</label>
            <span>{{ detail.checkType }}</span>
          </div>
          <div class="d-item">
            <label>状态</label>
            <NTag size="tiny" :bordered="false" :type="statusType(detail.status)">
              {{ CHECK_STATUS_MAP[detail.status] }}
            </NTag>
          </div>
          <div class="d-item">
            <label>最近运行</label>
            <span class="num">{{ detail.lastRunAt }}</span>
          </div>
          <div class="d-item span2">
            <label>检查结果</label>
            <span>{{ detail.detail }}</span>
          </div>
          <div class="d-item span2">
            <label>整改建议</label>
            <span>{{ detail.suggestion }}</span>
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NPopconfirm v-if="detail.status !== 'PASS'" @positive-click="createRemediation(detail)">
              <template #trigger>
                <NButton size="small" type="warning">生成整改事项</NButton>
              </template>
              确认依据本次检查结果生成整改事项？将同步至整改跟踪台账。
            </NPopconfirm>
            <NButton size="small" @click="detail = null">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 20261227 L2-A：检查项维护（演示内存态，刷新复位） -->
    <GapAToolbar
      v-model:selected-id="gapASelectedId"
      label="合规检查项"
      :options="gapAOptions"
      create-text="新增检查项"
      edit-text="编辑检查项"
      delete-text="删除检查项"
      confirm-text="确认删除选中的合规检查项？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有演示数据。"
      @create="openGapACreate"
      @edit="openGapAEdit"
      @delete="removeGapA"
    />
    <GapAFormModal
      v-model:show="gapAShow"
      :title="gapAEditingId === null ? '新增合规检查项' : '编辑合规检查项'"
      :fields="gapAFields"
      :model="gapAModel"
      submit-text="保存"
      @submit="submitGapA"
    />
  </AuditPage>
</template>

<style scoped>
.summary {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}
.sum-card {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.sum-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
}
.sum-card.warn .sum-num {
  color: var(--pv-warning);
}
.sum-card.fail .sum-num {
  color: var(--pv-error);
}
.sum-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.sum-meta {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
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
.dt :deep(.cell-main) {
  color: var(--pv-text);
}
.dt :deep(.ops) {
  display: flex;
  gap: 8px;
  white-space: nowrap;
}
.num {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.d-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.d-item {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 12px;
  font-size: 12px;
}
.d-item span {
  color: var(--pv-text);
  line-height: 1.6;
}
.d-item label {
  color: var(--pv-muted);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
</style>
