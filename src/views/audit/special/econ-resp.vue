<script setup lang="ts">
// 20261225-chenweihua：FE-W13-01 经济责任审计台账。
// 任期台账筛选（状态 / 年度 / 关键词）+ 指标体系评分卡（三重一大 / 经营业绩 / 廉洁从业）+ 评价报告列表与详情抽屉；
// 支持新建任期项目、生成评价报告（内存操作）。数据出口：specialCoreApi.econResp。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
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
import AuditPage from '../components/AuditPage.vue';
import { c10SpecialCoreApi, specialCoreApi } from '../api/special-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { createTraceMap, exportTableCsv, fileStamp, requireFields } from '../demo/ext/depth-C10';
import {
  ECON_STATUS_MAP,
  ECON_STATUS_OPTIONS,
  type EconFinding,
  type EconReport,
  type EconResp,
  type EconScore,
  type EconStatus,
  SEVERITY_OPTIONS,
  type Severity
} from '../demo/ext/special-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import SpecialMethodPanel from './parts/SpecialMethodPanel.vue';
import EconBench from './bench/econ/EconBench.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const trails = createTraceMap();

const ECON_NEXT_ACTIONS: Record<EconStatus, { value: EconStatus; label: string }[]> = {
  DRAFT: [{ value: 'ONGOING', label: '启动审计' }],
  ONGOING: [
    { value: 'REPORTED', label: '出具报告' },
    { value: 'CLOSED', label: '归档' }
  ],
  REPORTED: [{ value: 'CLOSED', label: '归档' }],
  CLOSED: []
};

const FINDING_STATUS_MAP: Record<EconFinding['status'], string> = {
  OPEN: '待整改',
  RECTIFYING: '整改中',
  CLOSED: '已闭环'
};

defineOptions({ name: 'AuditSpecialEconResp' });

const loading = ref(false);
const err = ref('');
const rows = ref<EconResp[]>([]);
const reports = ref<EconReport[]>([]);

const query = reactive({
  status: null as EconStatus | null,
  auditYear: null as number | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const currentYear = new Date().getFullYear();
const yearOptions = [currentYear - 1, currentYear, currentYear + 1].map(y => ({
  label: `${y} 年度`,
  value: y
}));

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return rows.value.filter(i => {
    if (query.status && i.status !== query.status) return false;
    if (query.auditYear && i.auditYear !== query.auditYear) return false;
    if (text && ![i.leaderName, i.orgName, i.position, i.code].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const pageRows = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return filtered.value.slice(start, start + query.pageSize);
});

const stats = computed(() => ({
  total: rows.value.length,
  ongoing: rows.value.filter(i => i.status === 'ONGOING').length,
  reported: rows.value.filter(i => i.status === 'REPORTED').length,
  closed: rows.value.filter(i => i.status === 'CLOSED').length
}));

function statusTagType(status: EconStatus): 'default' | 'info' | 'success' | 'warning' {
  if (status === 'ONGOING') return 'info';
  if (status === 'REPORTED') return 'warning';
  if (status === 'CLOSED') return 'success';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, reportList] = await Promise.all([
      specialCoreApi.econResp.page({ pageNum: 1, pageSize: 500 }),
      specialCoreApi.econResp.reports()
    ]);
    rows.value = page.rows || [];
    reports.value = reportList || [];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    reports.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
}

function reset(): void {
  query.status = null;
  query.auditYear = null;
  query.keyword = '';
  query.pageNum = 1;
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as EconResp | null });

async function openDetail(item: EconResp): Promise<void> {
  try {
    detail.item = await specialCoreApi.econResp.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

const reportDetail = reactive({ show: false, report: null as EconReport | null });

function openReport(report: EconReport): void {
  reportDetail.report = report;
  reportDetail.show = true;
}

// ---------------- 新建任期项目 ----------------

const modal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    leaderName: '',
    orgName: '',
    position: '',
    owner: '',
    tenureStart: null as string | null,
    tenureEnd: null as string | null,
    auditYear: currentYear
  }
});

function openCreate(): void {
  modal.editingId = '';
  modal.form = {
    leaderName: '',
    orgName: '',
    position: '',
    owner: '',
    tenureStart: null,
    tenureEnd: null,
    auditYear: currentYear
  };
  modal.show = true;
}

function openEdit(item: EconResp): void {
  modal.editingId = item.id;
  modal.form = {
    leaderName: item.leaderName,
    orgName: item.orgName,
    position: item.position,
    owner: item.owner,
    tenureStart: item.tenureStart,
    tenureEnd: item.tenureEnd,
    auditYear: item.auditYear
  };
  modal.show = true;
}

async function refreshDetail(id: string): Promise<void> {
  if (detail.show && detail.item?.id === id) {
    detail.item = await specialCoreApi.econResp.detail(id);
  }
}

async function submitCreate(): Promise<void> {
  const f = modal.form;
  const msg = requireFields([
    { label: '领导人员姓名', value: f.leaderName },
    { label: '被审计单位', value: f.orgName },
    { label: '任期开始日期', value: f.tenureStart },
    { label: '任期结束日期', value: f.tenureEnd }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  if (f.tenureEnd! < f.tenureStart!) {
    toastError('任期结束日期不能早于开始日期');
    return;
  }
  const payload = {
    leaderName: f.leaderName.trim(),
    orgName: f.orgName.trim(),
    position: f.position.trim(),
    tenureStart: f.tenureStart!,
    tenureEnd: f.tenureEnd!,
    auditYear: f.auditYear,
    owner: f.owner.trim()
  };
  modal.saving = true;
  try {
    if (modal.editingId) {
      await c10SpecialCoreApi.econ.update(modal.editingId, payload);
      trails.push(modal.editingId, '编辑任期台账', { note: `${payload.leaderName} · ${payload.orgName}` });
      toastOk('任期项目已更新');
      await refreshDetail(modal.editingId);
    } else {
      const id = await specialCoreApi.econResp.create(payload);
      trails.ensure(id, [
        { time: '', operator: '当前用户', action: '创建任期台账', note: `${payload.leaderName} · ${payload.orgName}` }
      ]);
      toastOk('任期项目已创建（演示内存态，刷新复位）');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function removeItem(item: EconResp): Promise<void> {
  try {
    await c10SpecialCoreApi.econ.remove(item.id);
    toastOk(`台账 ${item.code} 已删除（演示内存态）`);
    if (detail.item?.id === item.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function changeStatus(item: EconResp, status: EconStatus): Promise<void> {
  try {
    await c10SpecialCoreApi.econ.status(item.id, status);
    trails.push(item.id, `状态流转为${ECON_STATUS_MAP[status]}`);
    toastOk(`状态已更新为${ECON_STATUS_MAP[status]}`);
    await load();
    await refreshDetail(item.id);
  } catch (e) {
    toastError(e);
  }
}

function exportLedger(): void {
  if (!filtered.value.length) {
    toastError('当前筛选结果为空，无可导出数据');
    return;
  }
  exportTableCsv(
    `经济责任审计台账-${fileStamp()}.csv`,
    [
      { title: '编号', key: 'code' },
      { title: '领导人员', key: 'leaderName' },
      { title: '职务', key: 'position' },
      { title: '被审计单位', key: 'orgName' },
      { title: '任期开始', key: 'tenureStart' },
      { title: '任期结束', key: 'tenureEnd' },
      { title: '审计年度', key: 'auditYear' },
      { title: '综合得分', render: (r: EconResp) => avgScore(r) },
      { title: '状态', render: (r: EconResp) => ECON_STATUS_MAP[r.status] },
      { title: '发现问题数', key: 'findings' },
      { title: '主审', key: 'owner' }
    ],
    filtered.value
  );
  toastOk(`已按当前筛选导出 ${filtered.value.length} 条台账（CSV）`);
}

function exportReports(): void {
  if (!reports.value.length) {
    toastError('暂无评价报告可导出');
    return;
  }
  exportTableCsv(
    `经济责任评价报告清单-${fileStamp()}.csv`,
    [
      { title: '报告编号', key: 'code' },
      { title: '标题', key: 'title' },
      { title: '领导人员', key: 'leaderName' },
      { title: '单位', key: 'orgName' },
      { title: '出具时间', key: 'issuedAt' },
      { title: '问题数', key: 'findings' },
      { title: '结论', key: 'conclusion' }
    ],
    reports.value
  );
  toastOk(`已导出 ${reports.value.length} 份报告清单（CSV）`);
}

// ---------------- 评分维护 ----------------

const scoreModal = reactive({ show: false, saving: false, id: '', dimension: '', score: 0, note: '' });

function openScore(item: EconResp, score: EconScore): void {
  scoreModal.id = item.id;
  scoreModal.dimension = score.dimension;
  scoreModal.score = score.score;
  scoreModal.note = score.note;
  scoreModal.show = true;
}

async function submitScore(): Promise<void> {
  if (!Number.isFinite(scoreModal.score) || scoreModal.score < 0 || scoreModal.score > 100) {
    toastError('评分须为 0-100 的数字');
    return;
  }
  scoreModal.saving = true;
  try {
    await c10SpecialCoreApi.econ.scoreSave(scoreModal.id, {
      dimension: scoreModal.dimension,
      score: scoreModal.score,
      note: scoreModal.note
    });
    trails.push(scoreModal.id, '更新指标评分', { note: `${scoreModal.dimension}=${scoreModal.score}` });
    toastOk('评分已保存');
    scoreModal.show = false;
    await load();
    await refreshDetail(scoreModal.id);
  } catch (e) {
    toastError(e);
  } finally {
    scoreModal.saving = false;
  }
}

// ---------------- 审计发现子表 ----------------

const findingModal = reactive({
  show: false,
  saving: false,
  id: '',
  editingId: '',
  form: { title: '', severity: 'MID' as Severity, status: 'OPEN' as EconFinding['status'], owner: '', dueDate: '' }
});

function openFindingCreate(item: EconResp): void {
  findingModal.id = item.id;
  findingModal.editingId = '';
  findingModal.form = { title: '', severity: 'MID', status: 'OPEN', owner: item.owner, dueDate: '' };
  findingModal.show = true;
}

function openFindingEdit(item: EconResp, finding: EconFinding): void {
  findingModal.id = item.id;
  findingModal.editingId = finding.id;
  findingModal.form = {
    title: finding.title,
    severity: finding.severity,
    status: finding.status,
    owner: finding.owner,
    dueDate: finding.dueDate
  };
  findingModal.show = true;
}

async function submitFinding(): Promise<void> {
  const f = findingModal.form;
  if (!f.title.trim()) {
    toastError('请填写问题标题');
    return;
  }
  if (!f.owner.trim()) {
    toastError('请填写整改责任人');
    return;
  }
  findingModal.saving = true;
  try {
    if (findingModal.editingId) {
      await c10SpecialCoreApi.econ.findingUpdate(findingModal.id, findingModal.editingId, { ...f });
      trails.push(findingModal.id, '编辑审计发现', { note: f.title });
    } else {
      await c10SpecialCoreApi.econ.findingAdd(findingModal.id, { ...f });
      trails.push(findingModal.id, '新增审计发现', { note: f.title });
    }
    toastOk('审计发现已保存');
    findingModal.show = false;
    await load();
    await refreshDetail(findingModal.id);
  } catch (e) {
    toastError(e);
  } finally {
    findingModal.saving = false;
  }
}

async function removeFinding(item: EconResp, finding: EconFinding): Promise<void> {
  try {
    await c10SpecialCoreApi.econ.findingRemove(item.id, finding.id);
    trails.push(item.id, '删除审计发现', { note: finding.title });
    toastOk('审计发现已删除');
    await load();
    await refreshDetail(item.id);
  } catch (e) {
    toastError(e);
  }
}

async function generateReport(item: EconResp): Promise<void> {
  try {
    const newId = await specialCoreApi.econResp.generateReport(item.id);
    toastOk('评价报告已生成');
    await load();
    const created = typeof newId === 'string' ? reports.value.find(r => r.id === newId) : undefined;
    if (created) openReport(created);
  } catch (e) {
    toastError(e);
  }
}

function avgScore(item: EconResp): number {
  if (!item.scores.length) return 0;
  return Math.round(item.scores.reduce((s, x) => s + x.score, 0) / item.scores.length);
}

const respColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: EconResp) => h('span', { class: 'mono' }, r.code) },
  {
    title: '领导人员 / 职务',
    key: 'leaderName',
    minWidth: 160,
    render: (r: EconResp) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.leaderName),
        h('div', { class: 'sub-text' }, r.position)
      ])
  },
  { title: '被审计单位', key: 'orgName', minWidth: 160 },
  {
    title: '任期',
    key: 'tenure',
    width: 170,
    render: (r: EconResp) => h('span', { class: 'nowrap' }, `${r.tenureStart} ~ ${r.tenureEnd}`)
  },
  {
    title: '年度',
    key: 'auditYear',
    width: 80,
    render: (r: EconResp) => h('span', { class: 'nowrap' }, String(r.auditYear))
  },
  {
    title: '综合得分',
    key: 'score',
    minWidth: 160,
    render: (r: EconResp) =>
      h('div', { class: 'score-line' }, [
        h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${avgScore(r)}%` } })]),
        h('span', { class: 'score-num' }, String(avgScore(r)))
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: EconResp) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => ECON_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 250,
    fixed: 'right' as const,
    render: (r: EconResp) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        r.status !== 'CLOSED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑')
          : null,
        ...ECON_NEXT_ACTIONS[r.status].map(a =>
          h(
            NPopconfirm,
            { onPositiveClick: () => changeStatus(r, a.value) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => a.label),
              default: () => `确认将台账状态流转为「${ECON_STATUS_MAP[a.value]}」？非法流转将被阻断。`
            }
          )
        ),
        r.status !== 'CLOSED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => generateReport(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'info', size: 'tiny' }, () => '出报告'),
                default: () => '确认基于当前台账生成评价报告？'
              }
            )
          : null,
        r.status !== 'CLOSED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeItem(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除台账 ${r.code}？仅作用于演示内存态，刷新后复位。`
              }
            )
          : null
      ];
      return h('div', { class: 'ops' }, btns);
    }
  }
];

const reportColumns = [
  { title: '报告编号', key: 'code', width: 130, render: (r: EconReport) => h('span', { class: 'mono' }, r.code) },
  {
    title: '报告标题',
    key: 'title',
    minWidth: 180,
    render: (r: EconReport) =>
      h('button', { class: 'link', type: 'button', onClick: () => openReport(r) }, () => r.title)
  },
  {
    title: '领导人员 / 单位',
    key: 'leaderName',
    minWidth: 180,
    render: (r: EconReport) => `${r.leaderName} · ${r.orgName}`
  },
  {
    title: '出具时间',
    key: 'issuedAt',
    width: 110,
    render: (r: EconReport) => h('span', { class: 'nowrap' }, r.issuedAt)
  },
  {
    title: '问题数',
    key: 'findings',
    width: 80,
    render: (r: EconReport) => h('span', { class: 'nowrap' }, String(r.findings))
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (r: EconReport) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openReport(r) }, () => '查看')
      ])
  }
];
</script>

<template>
  <AuditPage title="经济责任审计" desc="领导人员任期台账：三重一大决策、经营业绩与廉洁从业综合评价">
    <PageAiAdvice page-key="special/econ-resp" />
    <EconBench />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="审计状态"
          clearable
          :options="ECON_STATUS_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.auditYear"
          size="small"
          placeholder="审计年度"
          clearable
          :options="yearOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="姓名 / 单位 / 职务 / 编号"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportLedger">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建任期项目</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">任期台账</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.ongoing }}</span>
        <span class="kpi-label">审计中</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.reported }}</span>
        <span class="kpi-label">已出报告</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.closed }}</span>
        <span class="kpi-label">已归档</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="respColumns"
          :data="pageRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: EconResp) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无任期台账，可新建任期经济责任审计项目" size="small">
              <NButton size="small" type="primary" @click="openCreate">新建任期项目</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">共 {{ filtered.length }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <span class="card-title">评价报告列表</span>
        <span class="card-extra">
          共 {{ reports.length }} 份
          <NButton size="tiny" quaternary type="primary" @click="exportReports">导出清单</NButton>
        </span>
      </div>
      <NDataTable
        class="dt"
        :columns="reportColumns"
        :data="reports"
        :bordered="false"
        size="small"
        :pagination="false"
        :row-key="(r: EconReport) => r.id"
      >
        <template #empty>
          <NEmpty description="暂无评价报告，可在台账中生成" size="small" />
        </template>
      </NDataTable>
    </div>

    <!-- 任期台账详情 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.leaderName }} · {{ detail.item.position }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ ECON_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>审计年度 {{ detail.item.auditYear }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>被审计单位</label>
            {{ detail.item.orgName }}
          </div>
          <div>
            <label>任期起止</label>
            {{ detail.item.tenureStart }} ~ {{ detail.item.tenureEnd }}
          </div>
          <div>
            <label>主审人员</label>
            {{ detail.item.owner }}
          </div>
        </div>

        <div class="d-block">
          <label>指标体系评分（逐项可编辑）</label>
          <div v-for="score in detail.item.scores" :key="score.dimension" class="score-block">
            <div class="score-head">
              <span>{{ score.dimension }}</span>
              <span class="score-num">
                {{ score.score }} / {{ score.fullMark }}
                <NButton
                  v-if="detail.item.status !== 'CLOSED'"
                  size="tiny"
                  text
                  type="primary"
                  @click="openScore(detail.item!, score)"
                >
                  编辑
                </NButton>
              </span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" :style="{ width: `${(score.score / score.fullMark) * 100}%` }" />
            </div>
            <div class="score-note">{{ score.note }}</div>
          </div>
        </div>

        <div class="d-block">
          <label>
            审计发现（{{ detail.item.findingList?.length || 0 }}）
            <NButton
              v-if="detail.item.status !== 'CLOSED'"
              size="tiny"
              quaternary
              type="primary"
              @click="openFindingCreate(detail.item)"
            >
              新增发现
            </NButton>
          </label>
          <NEmpty v-if="!detail.item.findingList?.length" description="暂无审计发现，可新增并跟踪整改" size="small">
            <NButton
              v-if="detail.item.status !== 'CLOSED'"
              size="tiny"
              type="primary"
              @click="openFindingCreate(detail.item)"
            >
              新增发现
            </NButton>
          </NEmpty>
          <div v-for="f in detail.item.findingList" :key="f.id" class="finding-item">
            <div class="finding-head">
              <span class="finding-title">{{ f.title }}</span>
              <NTag
                size="tiny"
                :bordered="false"
                :type="f.status === 'CLOSED' ? 'success' : f.status === 'RECTIFYING' ? 'warning' : 'error'"
              >
                {{ FINDING_STATUS_MAP[f.status] }}
              </NTag>
              <NTag size="tiny" :bordered="false">
                {{ SEVERITY_OPTIONS.find(o => o.value === f.severity)?.label || f.severity }}
              </NTag>
            </div>
            <div class="score-note">责任人：{{ f.owner }} ｜ 整改期限：{{ f.dueDate || '未设置' }}</div>
            <div v-if="detail.item.status !== 'CLOSED'" class="finding-ops">
              <NButton size="tiny" text type="primary" @click="openFindingEdit(detail.item!, f)">编辑</NButton>
              <NPopconfirm @positive-click="removeFinding(detail.item!, f)">
                <template #trigger>
                  <NButton size="tiny" text type="error">删除</NButton>
                </template>
                确认删除该审计发现？
              </NPopconfirm>
            </div>
          </div>
          <p class="score-note">任期内累计发现问题 {{ detail.item.findings }} 项，综合评价结论以正式评价报告为准。</p>
        </div>

        <div class="d-block">
          <label>操作轨迹（演示内存态）</label>
          <ul class="trace-list">
            <li v-for="(t, i) in trails.map[detail.item.id] || []" :key="i">
              <span class="trace-time">{{ t.time }}</span>
              <span class="trace-action">{{ t.action }}</span>
              <span class="trace-meta">
                {{ t.operator }}
                <template v-if="t.note">· {{ t.note }}</template>
              </span>
            </li>
            <li v-if="!(trails.map[detail.item.id] || []).length" class="trace-empty">暂无写操作轨迹</li>
          </ul>
        </div>

        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton v-if="detail.item.status !== 'CLOSED'" size="small" type="primary" @click="openEdit(detail.item!)">
              编辑台账
            </NButton>
            <NPopconfirm
              v-for="a in ECON_NEXT_ACTIONS[detail.item.status]"
              :key="a.value"
              @positive-click="changeStatus(detail.item!, a.value)"
            >
              <template #trigger>
                <NButton size="small" type="warning">{{ a.label }}</NButton>
              </template>
              确认流转为「{{ ECON_STATUS_MAP[a.value] }}」？
            </NPopconfirm>
            <NPopconfirm
              v-if="detail.item.status !== 'CLOSED'"
              :positive-button-props="{ type: 'error' }"
              @positive-click="removeItem(detail.item!)"
            >
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该台账？仅作用于演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 报告详情 -->
    <NDrawer v-model:show="reportDetail.show" :width="560" placement="right">
      <NDrawerContent v-if="reportDetail.report" closable>
        <div class="d-head">
          <div class="d-name">{{ reportDetail.report.title }}</div>
          <div class="d-meta">
            <span>编号 {{ reportDetail.report.code }}</span>
            <span>出具时间 {{ reportDetail.report.issuedAt }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>领导人员</label>
            {{ reportDetail.report.leaderName }}
          </div>
          <div>
            <label>被审计单位</label>
            {{ reportDetail.report.orgName }}
          </div>
          <div>
            <label>问题数</label>
            {{ reportDetail.report.findings }} 项
          </div>
        </div>
        <div class="d-block">
          <label>综合结论</label>
          <p>{{ reportDetail.report.conclusion }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建 / 编辑任期项目 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :style="{ width: '560px' }"
      :title="modal.editingId ? '编辑任期台账' : '新建任期项目'"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            领导人员
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.leaderName" size="small" placeholder="如：陈国栋" />
        </div>
        <div class="f-row span2">
          <label>
            被审计单位
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.orgName" size="small" placeholder="如：集团本部经营管理部" />
        </div>
        <div class="f-row">
          <label>职务</label>
          <NInput v-model:value="modal.form.position" size="small" placeholder="如：总经理" />
        </div>
        <div class="f-row">
          <label>主审人员</label>
          <NInput v-model:value="modal.form.owner" size="small" placeholder="如：内控审计部-罗静" />
        </div>
        <div class="f-row">
          <label>审计年度</label>
          <NSelect v-model:value="modal.form.auditYear" size="small" :options="yearOptions" />
        </div>
        <div class="f-row">
          <label>
            任期开始
            <i>*</i>
          </label>
          <NDatePicker
            v-model:formatted-value="modal.form.tenureStart"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            placeholder="选择开始日期"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>
            任期结束
            <i>*</i>
          </label>
          <NDatePicker
            v-model:formatted-value="modal.form.tenureEnd"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            placeholder="选择结束日期"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 评分维护 -->
    <NModal v-model:show="scoreModal.show" preset="card" title="维护指标评分" style="width: 480px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>评分维度</label>
          <NInput :value="scoreModal.dimension" size="small" readonly />
        </div>
        <div class="f-row">
          <label>得分(0-100)</label>
          <NInputNumber v-model:value="scoreModal.score" size="small" :min="0" :max="100" style="width: 100%" />
        </div>
        <div class="f-row span2">
          <label>评价说明</label>
          <NInput v-model:value="scoreModal.note" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="scoreModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="scoreModal.saving" @click="submitScore">保存评分</NButton>
        </div>
      </template>
    </NModal>

    <!-- 审计发现新增 / 编辑 -->
    <NModal
      v-model:show="findingModal.show"
      preset="card"
      :title="findingModal.editingId ? '编辑审计发现' : '新增审计发现'"
      style="width: 560px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            问题标题
            <i>*</i>
          </label>
          <NInput v-model:value="findingModal.form.title" size="small" placeholder="如：三重一大决策记录不完整" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect v-model:value="findingModal.form.severity" size="small" :options="SEVERITY_OPTIONS" />
        </div>
        <div class="f-row">
          <label>整改状态</label>
          <NSelect
            v-model:value="findingModal.form.status"
            size="small"
            :options="Object.entries(FINDING_STATUS_MAP).map(([value, label]) => ({ value, label }))"
          />
        </div>
        <div class="f-row">
          <label>
            责任人
            <i>*</i>
          </label>
          <NInput v-model:value="findingModal.form.owner" size="small" />
        </div>
        <div class="f-row">
          <label>整改期限</label>
          <NDatePicker
            v-model:formatted-value="findingModal.form.dueDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="findingModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="findingModal.saving" @click="submitFinding">保存</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="special/econ-resp" />
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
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
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.card-extra {
  font-size: 12px;
  color: var(--pv-muted);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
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
}
.dt :deep(.nowrap) {
  white-space: nowrap;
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
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.score-line) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.bar-track) {
  flex: 1;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
  min-width: 60px;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dt :deep(.score-num) {
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.score-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.bar-track {
  flex: 1;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
  min-width: 60px;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.score-num {
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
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
.score-block {
  margin-bottom: 12px;
}
.score-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
  font-size: 12px;
  color: var(--pv-text);
}
.score-note {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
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
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: var(--pv-muted);
  padding: 6px 8px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.trace-time {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.trace-action {
  color: var(--pv-text);
  font-weight: 600;
}
.trace-empty {
  justify-content: center;
}
.finding-item {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  padding: 8px 10px;
  margin-bottom: 8px;
}
.finding-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.finding-title {
  font-size: 12px;
  color: var(--pv-text);
  font-weight: 600;
}
.finding-ops {
  margin-top: 4px;
  display: flex;
  gap: 8px;
}
</style>
