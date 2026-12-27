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
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { specialCoreApi } from '../api/special-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  ECON_STATUS_MAP,
  ECON_STATUS_OPTIONS,
  type EconReport,
  type EconResp,
  type EconStatus
} from '../demo/ext/special-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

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
  form: {
    leaderName: '',
    orgName: '',
    position: '',
    tenureStart: null as string | null,
    tenureEnd: null as string | null,
    auditYear: currentYear
  }
});

function openCreate(): void {
  modal.form = {
    leaderName: '',
    orgName: '',
    position: '',
    tenureStart: null,
    tenureEnd: null,
    auditYear: currentYear
  };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!modal.form.leaderName.trim() || !modal.form.orgName.trim()) {
    toastError('请填写领导人员姓名与被审计单位');
    return;
  }
  if (!modal.form.tenureStart || !modal.form.tenureEnd) {
    toastError('请选择任期起止日期');
    return;
  }
  if (modal.form.tenureEnd < modal.form.tenureStart) {
    toastError('任期结束日期不能早于开始日期');
    return;
  }
  const payload = {
    leaderName: modal.form.leaderName.trim(),
    orgName: modal.form.orgName.trim(),
    position: modal.form.position.trim(),
    tenureStart: modal.form.tenureStart,
    tenureEnd: modal.form.tenureEnd,
    auditYear: modal.form.auditYear
  };
  modal.saving = true;
  try {
    await specialCoreApi.econResp.create(payload);
    toastOk('任期项目已创建');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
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
    width: 150,
    render: (r: EconResp) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ];
      if (r.status !== 'CLOSED') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => generateReport(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '生成报告'),
              default: () => '确认基于当前台账生成评价报告？'
            }
          )
        );
      }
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
            <NEmpty description="暂无任期台账" size="small" />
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
        <span class="card-extra">共 {{ reports.length }} 份</span>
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
          <NEmpty description="暂无评价报告" size="small" />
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
          <label>指标体系评分</label>
          <div v-for="score in detail.item.scores" :key="score.dimension" class="score-block">
            <div class="score-head">
              <span>{{ score.dimension }}</span>
              <span class="score-num">{{ score.score }} / {{ score.fullMark }}</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" :style="{ width: `${(score.score / score.fullMark) * 100}%` }" />
            </div>
            <div class="score-note">{{ score.note }}</div>
          </div>
        </div>

        <div class="d-block">
          <label>审计发现</label>
          <p>任期内累计发现问题 {{ detail.item.findings }} 项，综合评价结论以正式评价报告为准。</p>
        </div>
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

    <!-- 新建任期项目 -->
    <NModal v-model:show="modal.show" preset="card" :style="{ width: '560px' }" title="新建任期项目">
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
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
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
</style>
