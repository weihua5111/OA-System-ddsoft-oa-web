<script setup lang="ts">
// 20261225-chenweihua：FE-W18-01 数据治理审计。
// 数据域清单 + 质量规则检查结果（完整性/准确性/一致性/及时性评分条，数据域/结果筛选 + 分页）；
// 问题明细抽屉；「发起检查」内存操作。数据出口：govDataAiApi.dataCheck。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import SpecialMethodPanel from '../special/parts/SpecialMethodPanel.vue';
import AuditPage from '../components/AuditPage.vue';
import { govDataAiApi } from '../api/gov-data-ai-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  type C11ExportColumn,
  type C11Trace,
  applyOverlay,
  exportRowsCsv,
  nextId,
  overlayCreate,
  overlayMergeDetail,
  overlayRemove,
  overlayUpdate,
  todayText,
  useC11BatchDelete
} from '../demo/ext/depth-C11';
import {
  type DataDomain,
  type DataIssue,
  type DataQualityCheck,
  QUALITY_DIMENSION_MAP,
  QUALITY_RESULT_MAP,
  QUALITY_RESULT_OPTIONS,
  type QualityResult,
  RISK_LEVEL_MAP,
  RISK_LEVEL_OPTIONS
} from '../demo/ext/gov-data-ai';

type DetailItem = DataQualityCheck & { traces?: C11Trace[] };

const OV_KEY = 'c11-gov-data-check';

defineOptions({ name: 'AuditGovData' });

const loading = ref(false);
const err = ref('');
const domains = ref<DataDomain[]>([]);
const rows = ref<DataQualityCheck[]>([]);
const allRows = ref<DataQualityCheck[]>([]);
const total = ref(0);

const query = reactive({
  domainId: null as string | null,
  result: null as QualityResult | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const domainOptions = computed(() => domains.value.map(d => ({ label: d.name, value: d.id })));

const QUALITY_DIMENSION_OPTIONS = Object.entries(QUALITY_DIMENSION_MAP).map(([value, label]) => ({ label, value }));

const domainName = (id: string) => domains.value.find(d => d.id === id)?.name || id;

const stats = computed(() => {
  // 顶部统计卡为全量口径，不能只统计当前分页
  const checks = allRows.value;
  const avg = checks.length ? Math.round(checks.reduce((s, c) => s + c.score, 0) / checks.length) : 0;
  const weak = checks.filter(c => c.result !== 'PASS').length;
  return { domainCount: domains.value.length, ruleCount: checks.length, weak, avg };
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [domainList, page, allPage] = await Promise.all([
      govDataAiApi.dataDomain.list(),
      govDataAiApi.dataCheck.page({
        domainId: query.domainId || undefined,
        result: query.result || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      govDataAiApi.dataCheck.page({ pageNum: 1, pageSize: 500 })
    ]);
    domains.value = domainList || [];
    rows.value = applyOverlay(OV_KEY, page.rows || []);
    total.value = page.total || 0;
    allRows.value = applyOverlay(OV_KEY, allPage.rows || []);
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    allRows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.domainId = null;
  query.result = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

async function launchCheck(): Promise<void> {
  try {
    await govDataAiApi.dataCheck.launch();
    toastOk('已发起新一轮数据质量检查');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const detail = reactive({ show: false, item: null as DetailItem | null });
const resultDraft = ref<QualityResult>('PASS');

async function openDetail(item: DataQualityCheck): Promise<void> {
  try {
    const remote = await govDataAiApi.dataCheck.detail(item.id);
    detail.item = overlayMergeDetail(OV_KEY, remote);
    resultDraft.value = remote.result;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 导出（当前筛选全量，真实 CSV 下载） ----------------

async function exportCsv(): Promise<void> {
  try {
    const page = await govDataAiApi.dataCheck.page({
      domainId: query.domainId || undefined,
      result: query.result || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 5000
    });
    const data = applyOverlay(OV_KEY, page.rows || []);
    const columns: C11ExportColumn<DataQualityCheck>[] = [
      { title: '编号', key: 'code' },
      { title: '规则名称', key: 'ruleName' },
      { title: '数据域', format: r => domainName(r.domainId) },
      { title: '维度', format: r => QUALITY_DIMENSION_MAP[r.dimension] },
      { title: '评分', key: 'score' },
      { title: '结果', format: r => QUALITY_RESULT_MAP[r.result] },
      { title: '检查时间', key: 'checkedAt' },
      { title: '问题数', key: 'issueCount' },
      { title: '负责人', key: 'ownerName' },
      { title: '检查口径', key: 'detail' }
    ];
    exportRowsCsv({ fileBase: '数据质量检查记录', title: '数据治理审计-数据质量检查', columns, rows: data });
    toastOk(`已导出当前筛选下 ${data.length} 条检查记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

// ---------------- 新增 / 编辑 / 删除（演示内存态 + 留痕） ----------------

const formModal = reactive({
  show: false,
  saving: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  form: {
    ruleName: '',
    domainId: '',
    dimension: 'COMPLETENESS' as DataQualityCheck['dimension'],
    score: 90,
    result: 'PASS' as QualityResult,
    ownerName: '',
    detail: ''
  }
});

function openCreate(): void {
  formModal.mode = 'create';
  formModal.id = '';
  formModal.form = {
    ruleName: '',
    domainId: domains.value[0]?.id || '',
    dimension: 'COMPLETENESS',
    score: 90,
    result: 'PASS',
    ownerName: '',
    detail: ''
  };
  formModal.show = true;
}

function openEdit(row: DataQualityCheck): void {
  formModal.mode = 'edit';
  formModal.id = row.id;
  formModal.form = {
    ruleName: row.ruleName,
    domainId: row.domainId,
    dimension: row.dimension,
    score: row.score,
    result: row.result,
    ownerName: row.ownerName,
    detail: row.detail
  };
  formModal.show = true;
}

async function submitForm(): Promise<void> {
  const f = formModal.form;
  if (!f.ruleName.trim()) {
    toastError('请填写规则名称');
    return;
  }
  if (!f.domainId) {
    toastError('请选择数据域');
    return;
  }
  if (!f.ownerName.trim()) {
    toastError('请填写负责人');
    return;
  }
  if (f.score === null || f.score < 0 || f.score > 100) {
    toastError('评分需为 0-100 的数字');
    return;
  }
  formModal.saving = true;
  try {
    if (formModal.mode === 'create') {
      const id = nextId('DQC');
      const row: DataQualityCheck = {
        id,
        code: `DQC-${Date.now().toString().slice(-6)}`,
        ruleName: f.ruleName.trim(),
        domainId: f.domainId,
        dimension: f.dimension,
        score: f.score,
        result: f.result,
        checkedAt: todayText(),
        issueCount: 0,
        ownerName: f.ownerName.trim(),
        detail: f.detail.trim(),
        issues: []
      };
      overlayCreate(OV_KEY, row, { action: '新增检查规则', detail: row.ruleName });
      toastOk('检查规则已新增（演示内存态，刷新还原）');
    } else {
      overlayUpdate(OV_KEY, formModal.id, {
        patch: { ...f, ruleName: f.ruleName.trim(), ownerName: f.ownerName.trim(), detail: f.detail.trim() },
        action: '编辑检查规则',
        detail: f.ruleName.trim()
      });
      toastOk('检查规则已保存（演示内存态）');
    }
    formModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    formModal.saving = false;
  }
}

async function removeRow(row: DataQualityCheck): Promise<void> {
  overlayRemove(OV_KEY, row.id, { action: '删除检查规则', detail: row.ruleName });
  toastOk('已删除（演示内存态，刷新还原）');
  if (detail.item?.id === row.id) detail.show = false;
  await load();
}

const { checkedKeys, onCheckedRowKeys, removeChecked } = useC11BatchDelete({
  ovKey: OV_KEY,
  action: '批量删除检查规则',
  label: '检查规则',
  rows: () => rows.value,
  reload: load
});

// ---------------- 详情：结果更新 / 问题子表维护 / 轨迹 ----------------

async function saveResult(): Promise<void> {
  if (!detail.item) return;
  const item = detail.item;
  if (item.result === resultDraft.value) {
    toastError('结果未发生变化');
    return;
  }
  const prev = item.result;
  overlayUpdate(OV_KEY, item.id, {
    patch: { result: resultDraft.value, checkedAt: todayText() },
    action: '更新检查结果',
    detail: `${QUALITY_RESULT_MAP[prev]} → ${QUALITY_RESULT_MAP[resultDraft.value]}`
  });
  detail.item = { ...item, result: resultDraft.value, checkedAt: todayText() };
  toastOk('检查结果已更新并留痕');
  await load();
}

const issueModal = reactive({
  show: false,
  saving: false,
  title: '',
  severity: 'MEDIUM' as DataIssue['severity'],
  desc: ''
});

function openIssueModal(): void {
  issueModal.title = '';
  issueModal.severity = 'MEDIUM';
  issueModal.desc = '';
  issueModal.show = true;
}

function addIssue(): void {
  if (!detail.item) return;
  if (!issueModal.title.trim()) {
    toastError('请填写问题标题');
    return;
  }
  const issue: DataIssue = {
    id: nextId('DI'),
    title: issueModal.title.trim(),
    severity: issueModal.severity,
    desc: issueModal.desc.trim()
  };
  const issues = [...detail.item.issues, issue];
  overlayUpdate(OV_KEY, detail.item.id, {
    patch: { issues, issueCount: issues.length },
    action: '新增问题明细',
    detail: issue.title
  });
  detail.item = { ...detail.item, issues, issueCount: issues.length };
  issueModal.show = false;
  toastOk('问题已追加并留痕');
}

function removeIssue(issueId: string): void {
  if (!detail.item) return;
  const issues = detail.item.issues.filter(i => i.id !== issueId);
  overlayUpdate(OV_KEY, detail.item.id, {
    patch: { issues, issueCount: issues.length },
    action: '删除问题明细',
    detail: issueId
  });
  detail.item = { ...detail.item, issues, issueCount: issues.length };
  toastOk('问题已删除');
}

function exportDetail(): void {
  if (!detail.item) return;
  exportRowsCsv({
    fileBase: `数据质量检查-${detail.item.code}`,
    title: `数据质量检查 ${detail.item.code}`,
    columns: [
      { title: '编号', key: 'code' },
      { title: '规则名称', key: 'ruleName' },
      { title: '评分', key: 'score' },
      { title: '结果', format: r => QUALITY_RESULT_MAP[r.result] },
      { title: '问题标题', format: r => r.issues.map(i => i.title).join('；') }
    ],
    rows: [detail.item]
  });
}

function resultTagType(result: QualityResult): 'success' | 'warning' | 'error' {
  if (result === 'PASS') return 'success';
  if (result === 'WARN') return 'warning';
  return 'error';
}

function scoreBarClass(score: number): string {
  if (score >= 90) return 'ok';
  if (score >= 80) return 'warn';
  return 'bad';
}

const columns = [
  { type: 'selection' as const },
  { title: '编号', key: 'code', width: 100, render: (r: DataQualityCheck) => h('span', { class: 'mono' }, r.code) },
  {
    title: '规则名称',
    key: 'ruleName',
    minWidth: 180,
    render: (r: DataQualityCheck) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.ruleName),
        h('div', { class: 'sub-text', title: r.detail }, r.detail)
      ])
  },
  { title: '数据域', key: 'domainId', minWidth: 120, render: (r: DataQualityCheck) => domainName(r.domainId) },
  { title: '维度', key: 'dimension', width: 100, render: (r: DataQualityCheck) => QUALITY_DIMENSION_MAP[r.dimension] },
  {
    title: '评分',
    key: 'score',
    width: 150,
    render: (r: DataQualityCheck) => [
      h('div', { class: 'bar' }, [
        h('div', { class: ['bar-fill', scoreBarClass(r.score)], style: { width: `${r.score}%` } })
      ]),
      h('span', { class: 'bar-num' }, String(r.score))
    ]
  },
  {
    title: '结果',
    key: 'result',
    width: 90,
    render: (r: DataQualityCheck) =>
      h(NTag, { size: 'small', bordered: false, type: resultTagType(r.result) }, () => QUALITY_RESULT_MAP[r.result])
  },
  {
    title: '检查时间',
    key: 'checkedAt',
    width: 130,
    render: (r: DataQualityCheck) => h('span', { class: 'nowrap' }, r.checkedAt)
  },
  {
    title: '问题',
    key: 'issueCount',
    width: 70,
    render: (r: DataQualityCheck) => h('span', { class: 'nowrap' }, String(r.issueCount))
  },
  {
    title: '操作',
    key: 'ops',
    width: 168,
    render: (r: DataQualityCheck) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRow(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除检查规则「${r.ruleName}」？删除后演示态可通过刷新还原。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="数据治理审计"
    desc="数据域清单与质量规则检查结果：完整性 / 准确性 / 一致性 / 及时性维度评分与问题明细"
  >
    <PageAiAdvice page-key="governance/data" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.domainId"
          size="small"
          placeholder="数据域"
          clearable
          :options="domainOptions"
          style="width: 180px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.result"
          size="small"
          placeholder="检查结果"
          clearable
          :options="QUALITY_RESULT_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="规则名 / 编号 / 负责人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增检查规则</NButton>
      <NPopconfirm @positive-click="launchCheck">
        <template #trigger>
          <NButton size="small" type="primary">发起检查</NButton>
        </template>
        确认立即发起新一轮全量数据质量检查？检查结果将覆盖当前评分。
      </NPopconfirm>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.domainCount }}</span>
        <span class="stat-label">数据域</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.ruleCount }}</span>
        <span class="stat-label">检查规则</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.weak }}</span>
        <span class="stat-label">关注 / 不通过</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.avg }}</span>
        <span class="stat-label">平均得分</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="card">
        <div class="batch-bar">
          <NPopconfirm @positive-click="removeChecked">
            <template #trigger>
              <NButton size="small" type="error" ghost :disabled="!checkedKeys.length">
                批量删除
                <template v-if="checkedKeys.length">（已选 {{ checkedKeys.length }}）</template>
              </NButton>
            </template>
            确认删除勾选的 {{ checkedKeys.length }} 条检查规则？仅删除选中记录，演示态刷新后还原。
          </NPopconfirm>
        </div>
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: DataQualityCheck) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onCheckedRowKeys"
        >
          <template #empty>
            <NEmpty description="暂无数据质量检查记录" size="small" />
          </template>
        </NDataTable>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </div>
    </NSpin>

    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.ruleName }}</div>
          <div class="d-meta">
            <NTag
              size="small"
              :bordered="false"
              :type="detail.item.result === 'PASS' ? 'success' : detail.item.result === 'WARN' ? 'warning' : 'error'"
            >
              {{ QUALITY_RESULT_MAP[detail.item.result] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ QUALITY_DIMENSION_MAP[detail.item.dimension] }}</span>
            <span>数据域：{{ domainName(detail.item.domainId) }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>评分</label>
            {{ detail.item.score }} 分
          </div>
          <div>
            <label>检查时间</label>
            {{ detail.item.checkedAt }}
          </div>
          <div>
            <label>负责人</label>
            {{ detail.item.ownerName }}
          </div>
        </div>

        <div class="d-block">
          <label>检查口径</label>
          <p>{{ detail.item.detail || '-' }}</p>
        </div>

        <div class="d-block">
          <label>检查结果复核</label>
          <div class="inline-form">
            <NSelect v-model:value="resultDraft" size="small" :options="QUALITY_RESULT_OPTIONS" style="width: 140px" />
            <NButton size="small" type="primary" @click="saveResult">更新结果并留痕</NButton>
          </div>
        </div>

        <div class="d-block">
          <div class="block-head">
            <label>问题明细（{{ detail.item.issues.length }}）</label>
            <NButton size="tiny" type="primary" @click="openIssueModal">新增问题</NButton>
          </div>
          <div v-if="detail.item.issues.length" class="issue-list">
            <div v-for="issue in detail.item.issues" :key="issue.id" class="issue-row">
              <NTag
                size="small"
                :bordered="false"
                :type="issue.severity === 'HIGH' ? 'error' : issue.severity === 'MEDIUM' ? 'warning' : 'info'"
              >
                {{ RISK_LEVEL_MAP[issue.severity] }}
              </NTag>
              <div class="issue-main">
                <div class="issue-title">{{ issue.title }}</div>
                <div class="issue-desc">{{ issue.desc || '—' }}</div>
              </div>
              <NButton text type="error" size="tiny" @click="removeIssue(issue.id)">删除</NButton>
            </div>
          </div>
          <NEmpty v-else description="本轮未发现问题，可点击右上角「新增问题」登记" size="small" />
        </div>

        <div class="d-block">
          <label>操作轨迹（{{ detail.item.traces?.length || 0 }}）</label>
          <div v-if="detail.item.traces?.length" class="trace-list">
            <div v-for="t in detail.item.traces" :key="t.id" class="trace-row">
              <span class="trace-time">{{ t.at }}</span>
              <span class="trace-action">{{ t.action }}</span>
              <span class="trace-detail">{{ t.detail }}</span>
              <span class="trace-op">{{ t.operator }}</span>
            </div>
          </div>
          <NEmpty v-else description="暂无本地维护轨迹" size="small" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportDetail">导出本条</NButton>
            <NButton size="small" type="primary" @click="openEdit(detail.item!)">编辑规则</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑检查规则 -->
    <NModal
      v-model:show="formModal.show"
      preset="card"
      :style="{ width: '600px' }"
      :title="formModal.mode === 'create' ? '新增数据质量检查规则' : '编辑数据质量检查规则'"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            规则名称
            <i>*</i>
          </label>
          <NInput
            v-model:value="formModal.form.ruleName"
            size="small"
            maxlength="80"
            placeholder="如：客户主数据完整性检查"
          />
        </div>
        <div class="f-row">
          <label>
            数据域
            <i>*</i>
          </label>
          <NSelect v-model:value="formModal.form.domainId" size="small" :options="domainOptions" />
        </div>
        <div class="f-row">
          <label>质量维度</label>
          <NSelect v-model:value="formModal.form.dimension" size="small" :options="QUALITY_DIMENSION_OPTIONS" />
        </div>
        <div class="f-row">
          <label>评分（0-100）</label>
          <NInputNumber v-model:value="formModal.form.score" size="small" :min="0" :max="100" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>检查结果</label>
          <NSelect v-model:value="formModal.form.result" size="small" :options="QUALITY_RESULT_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>
            负责人
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.ownerName" size="small" maxlength="20" />
        </div>
        <div class="f-row span2">
          <label>检查口径</label>
          <NInput
            v-model:value="formModal.form.detail"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="300"
            show-count
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="formModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="formModal.saving" @click="submitForm">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增问题明细 -->
    <NModal v-model:show="issueModal.show" preset="card" :style="{ width: '480px' }" title="新增问题明细">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            问题标题
            <i>*</i>
          </label>
          <NInput v-model:value="issueModal.title" size="small" maxlength="80" />
        </div>
        <div class="f-row span2">
          <label>严重程度</label>
          <NSelect v-model:value="issueModal.severity" size="small" :options="RISK_LEVEL_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>问题描述</label>
          <NInput v-model:value="issueModal.desc" type="textarea" size="small" :rows="3" maxlength="300" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="issueModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="addIssue">追加</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="governance/data" />
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.batch-bar {
  display: flex;
  justify-content: flex-end;
  padding-bottom: 10px;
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 300px;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.bar) {
  display: inline-block;
  width: 90px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  vertical-align: middle;
  overflow: hidden;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
}
.dt :deep(.bar-fill.ok) {
  background: var(--pv-success);
}
.dt :deep(.bar-fill.warn) {
  background: var(--pv-warning);
}
.dt :deep(.bar-fill.bad) {
  background: var(--pv-error);
}
.dt :deep(.bar-num) {
  margin-left: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.issue-list {
  display: flex;
  flex-direction: column;
}
.issue-row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.issue-row:last-child {
  border-bottom: 0;
}
.issue-title {
  font-size: 12px;
  color: var(--pv-text);
}
.issue-desc {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.issue-main {
  flex: 1;
  min-width: 0;
}
.inline-form {
  display: flex;
  gap: 8px;
  align-items: center;
}
.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.block-head label {
  margin-bottom: 0;
}
.trace-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 220px;
  overflow-y: auto;
}
.trace-row {
  display: grid;
  grid-template-columns: 128px 84px 1fr auto;
  gap: 8px;
  align-items: baseline;
  padding: 6px 8px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 11px;
}
.trace-time {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.trace-action {
  color: var(--pv-primary);
  font-weight: 600;
  white-space: nowrap;
}
.trace-detail {
  color: var(--pv-text-2);
  min-width: 0;
}
.trace-op {
  color: var(--pv-faint);
  white-space: nowrap;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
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
