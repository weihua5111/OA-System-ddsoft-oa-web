<script setup lang="ts">
// 20261225-chenweihua：FE-W30-10 风险报告。
// 风险报告列表（编号 / 报告名 / 期次 / 类别 / 等级 / 状态；类别 + 等级 + 关键词筛选 + 分页）+
// 风险矩阵缩略（5×5 纯 CSS）+ 详情抽屉（重大风险 TOP5 / 应对措施）+ 新建报告弹窗。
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
import dayjs from 'dayjs';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcOpsApi } from '../api/grc-core-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C01TraceTimeline,
  addTrace,
  exportCsv,
  fileStamp,
  overlayList,
  overlayPage,
  overlayRemove,
  overlayUpsert,
  traceScope
} from '../demo/ext/depth-C01';
import type { C01Column } from '../demo/ext/depth-C01';
import type { RiskReport, RiskReportLevel, RiskReportStatus, RiskTopItem } from '../demo/ext/grc-core-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGrcRiskReport' });

const LEVEL_MAP: Record<RiskReportLevel, string> = {
  HIGH: '高',
  MEDIUM: '中',
  LOW: '低'
};
const LEVEL_OPTIONS = (Object.keys(LEVEL_MAP) as RiskReportLevel[]).map(k => ({ label: LEVEL_MAP[k], value: k }));
const LEVEL_TAG: Record<RiskReportLevel, 'error' | 'warning' | 'success'> = {
  HIGH: 'error',
  MEDIUM: 'warning',
  LOW: 'success'
};
const STATUS_MAP: Record<RiskReportStatus, string> = {
  DRAFT: '草稿',
  REVIEWED: '已复核',
  ISSUED: '已印发'
};
const STATUS_TAG: Record<RiskReportStatus, 'default' | 'info' | 'success'> = {
  DRAFT: 'default',
  REVIEWED: 'info',
  ISSUED: 'success'
};

const loading = ref(false);
const err = ref('');
const rows = ref<RiskReport[]>([]);
const total = ref(0);
const categoryOptions = ref<string[]>([]);
const selected = ref<RiskReport | null>(null);

const query = reactive({
  category: null as string | null,
  level: null as RiskReportLevel | null,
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
const categorySelectOptions = computed(() => categoryOptions.value.map(c => ({ label: c, value: c })));

function cellClass(count: number): string {
  if (count <= 0) return 'c0';
  if (count <= 2) return 'c1';
  if (count <= 4) return 'c2';
  return 'c3';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, cats] = await Promise.all([
      grcOpsApi.riskReport.page({
        category: query.category || undefined,
        level: query.level || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      grcOpsApi.riskReport.categoryOptions()
    ]);
    const mergedPage = overlayPage('c01-risk-report', page.rows || [], page.total || 0);
    rows.value = mergedPage.rows;
    total.value = mergedPage.total;
    categoryOptions.value = cats || [];
    if (!selected.value && rows.value.length) selected.value = rows.value[0];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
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
  query.category = null;
  query.level = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

function pick(item: RiskReport): void {
  selected.value = item;
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as RiskReport | null });

const modal = reactive({
  show: false,
  saving: false,
  editId: '',
  form: { name: '', period: '', category: '', level: 'MEDIUM' as RiskReportLevel, summary: '' }
});

function currentPeriod(): string {
  const d = dayjs();
  return `${d.year()} 年第 ${Math.floor(d.month() / 3) + 1} 季度`;
}

async function openDetail(item: RiskReport): Promise<void> {
  try {
    const fetched = await grcOpsApi.riskReport.detail(item.id);
    const [merged] = overlayList('c01-risk-report', [fetched]);
    detail.item = merged ?? fetched;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function review(item: RiskReport): Promise<void> {
  try {
    await grcOpsApi.riskReport.review(item.id);
    addTrace(traceScope('grc-risk-report', item.id), '复核风险报告', item.name);
    toastOk('报告已复核并留痕');
    await load();
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  }
}

async function issue(item: RiskReport): Promise<void> {
  try {
    await grcOpsApi.riskReport.issue(item.id);
    addTrace(traceScope('grc-risk-report', item.id), '印发风险报告', item.name);
    toastOk('报告已印发并留痕');
    await load();
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 编辑 / 删除 / 导出 / 子表维护 ----------------

function openEdit(item: RiskReport): void {
  modal.editId = item.id;
  modal.form = {
    name: item.name,
    period: item.period,
    category: item.category,
    level: item.level,
    summary: item.summary
  };
  modal.show = true;
}

async function removeReport(item: RiskReport): Promise<void> {
  overlayRemove('c01-risk-report', item.id);
  addTrace(traceScope('grc-risk-report', item.id), '删除风险报告', item.name);
  toastOk('报告已删除（演示内存态，刷新复位）');
  if (detail.item?.id === item.id) detail.show = false;
  if (selected.value?.id === item.id) selected.value = null;
  await load();
}

const exportColumns: C01Column<RiskReport>[] = [
  { title: '编号', key: 'code' },
  { title: '报告名称', key: 'name' },
  { title: '期次', key: 'period' },
  { title: '风险类别', key: 'category' },
  { title: '等级', key: 'level', format: r => LEVEL_MAP[r.level] },
  { title: '状态', key: 'status', format: r => STATUS_MAP[r.status] },
  { title: '重大风险数', key: 'topRisks', format: r => String(r.topRisks.length) },
  { title: '摘要', key: 'summary' }
];

async function exportReports(): Promise<void> {
  try {
    const page = await grcOpsApi.riskReport.page({
      category: query.category || undefined,
      level: query.level || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const exportRows = overlayList('c01-risk-report', page.rows || []);
    const count = exportCsv(`风险报告台账-${fileStamp()}`, exportColumns, exportRows);
    toastOk(`已按当前筛选导出 ${count} 条报告（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

function persistReport(): void {
  if (!detail.item) return;
  overlayUpsert('c01-risk-report', detail.item, true);
  if (selected.value?.id === detail.item.id) selected.value = detail.item;
}

function updateMatrixCell(ri: number, ci: number, value: number | null): void {
  const item = detail.item;
  if (!item) return;
  if (value === null || !Number.isFinite(value) || value < 0) {
    toastError('矩阵计数须为不小于 0 的整数');
    return;
  }
  item.matrix[ri][ci] = Math.floor(value);
  persistReport();
}

const riskModal = reactive({
  show: false,
  editIndex: -1,
  form: { rank: 1, name: '', level: 'HIGH' as RiskReportLevel, owner: '', measure: '' }
});

function openRiskCreate(): void {
  riskModal.editIndex = -1;
  riskModal.form = { rank: (detail.item?.topRisks.length ?? 0) + 1, name: '', level: 'HIGH', owner: '', measure: '' };
  riskModal.show = true;
}

function openRiskEdit(index: number): void {
  const r = detail.item?.topRisks[index];
  if (!r) return;
  riskModal.editIndex = index;
  riskModal.form = { rank: r.rank, name: r.name, level: r.level, owner: r.owner, measure: r.measure };
  riskModal.show = true;
}

function submitRisk(): void {
  const item = detail.item;
  if (!item) return;
  if (!riskModal.form.name.trim()) {
    toastError('请填写风险名称');
    return;
  }
  if (!riskModal.form.owner.trim()) {
    toastError('请填写风险责任人');
    return;
  }
  if (!riskModal.form.measure.trim()) {
    toastError('请填写应对措施');
    return;
  }
  const risk: RiskTopItem = {
    rank: Number(riskModal.form.rank) || item.topRisks.length + 1,
    name: riskModal.form.name.trim(),
    level: riskModal.form.level,
    owner: riskModal.form.owner.trim(),
    measure: riskModal.form.measure.trim()
  };
  if (riskModal.editIndex >= 0) {
    item.topRisks[riskModal.editIndex] = risk;
    addTrace(traceScope('grc-risk-report', item.id), '编辑重大风险', risk.name);
  } else {
    item.topRisks.push(risk);
    addTrace(traceScope('grc-risk-report', item.id), '新增重大风险', risk.name);
  }
  persistReport();
  riskModal.show = false;
  toastOk('重大风险已保存并留痕');
}

function removeRisk(index: number): void {
  const item = detail.item;
  if (!item) return;
  const [removed] = item.topRisks.splice(index, 1);
  item.topRisks.forEach((r, i) => {
    r.rank = i + 1;
  });
  persistReport();
  addTrace(traceScope('grc-risk-report', item.id), '删除重大风险', removed?.name ?? '');
  toastOk('重大风险已删除，排名已重排');
}

// ---------------- 新建 / 编辑报告 ----------------

function openCreate(): void {
  modal.editId = '';
  modal.form = { name: '', period: currentPeriod(), category: '', level: 'MEDIUM', summary: '' };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写报告名称');
    return;
  }
  if (!f.period.trim()) {
    toastError('请填写报告期次');
    return;
  }
  modal.saving = true;
  try {
    if (modal.editId) {
      const origin = rows.value.find(r => r.id === modal.editId) ?? detail.item;
      if (!origin) throw new Error('报告不存在或已被删除');
      const updated: RiskReport = {
        ...origin,
        name: f.name.trim(),
        period: f.period.trim(),
        category: f.category.trim(),
        level: f.level,
        summary: f.summary.trim()
      };
      overlayUpsert('c01-risk-report', updated, true);
      addTrace(traceScope('grc-risk-report', updated.id), '编辑风险报告', updated.name);
      toastOk('报告已更新（演示内存态，刷新复位）');
      if (detail.item?.id === updated.id) detail.item = updated;
      if (selected.value?.id === updated.id) selected.value = updated;
    } else {
      await grcOpsApi.riskReport.create(f);
      addTrace(traceScope('grc-risk-report', '*'), '新建风险报告', f.name.trim());
      toastOk('报告已新建（草稿）');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

function rowClass(r: RiskReport): string {
  return selected.value && selected.value.id === r.id ? 'active-row' : '';
}

function rowProps(r: RiskReport): Record<string, unknown> {
  return {
    style: 'cursor: pointer;',
    onClick: () => pick(r)
  };
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (r: RiskReport) => h('span', { class: 'mono' }, r.code) },
  {
    title: '报告名称',
    key: 'name',
    minWidth: 180,
    render: (r: RiskReport) =>
      h(
        'button',
        {
          class: 'link',
          type: 'button',
          onClick: (e: Event) => {
            e.stopPropagation();
            openDetail(r);
          }
        },
        () => r.name
      )
  },
  { title: '期次', key: 'period', width: 120, render: (r: RiskReport) => h('span', { class: 'muted' }, r.period) },
  { title: '类别', key: 'category', width: 110 },
  {
    title: '等级',
    key: 'level',
    width: 80,
    render: (r: RiskReport) =>
      h(NTag, { size: 'tiny', bordered: false, type: LEVEL_TAG[r.level] }, () => LEVEL_MAP[r.level])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: RiskReport) =>
      h(NTag, { size: 'tiny', bordered: false, type: STATUS_TAG[r.status] }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 246,
    fixed: 'right' as const,
    render: (r: RiskReport) =>
      h('div', { class: 'ops', onClick: (e: Event) => e.stopPropagation() }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => review(r) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'primary', size: 'tiny', disabled: r.status !== 'DRAFT' }, () => '复核'),
            default: () => `确认复核通过风险报告「${r.name}」？`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => issue(r) },
          {
            trigger: () =>
              h(
                NButton,
                { text: true, type: 'success', size: 'tiny', disabled: r.status !== 'REVIEWED' },
                () => '印发'
              ),
            default: () => `确认印发风险报告「${r.name}」？印发后将对全集团发布。`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeReport(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除报告「${r.name}」？删除仅在当前演示会话生效。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="风险报告" desc="周期 / 专项风险报告：风险矩阵分布、重大风险清单与应对措施跟踪">
    <PageAiAdvice page-key="grc/risk-report" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="风险类别"
          clearable
          :options="categorySelectOptions"
          style="width: 160px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="风险等级"
          clearable
          :options="LEVEL_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 报告名 / 期次"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportReports">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建报告</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div class="two-col">
        <PanelCard title="" :extra="rangeText">
          <NDataTable
            class="dt"
            :columns="columns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :scroll-x="980"
            :row-key="(r: RiskReport) => r.id"
            :row-class-name="rowClass"
            :row-props="rowProps"
          >
            <template #empty>
              <NEmpty description="暂无符合条件的风险报告" size="small">
                <NButton size="tiny" type="primary" @click="openCreate">新建报告</NButton>
              </NEmpty>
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
        </PanelCard>

        <PanelCard
          :title="selected ? `${selected.name} · 风险矩阵` : '风险矩阵'"
          :extra="selected ? selected.period : ''"
        >
          <div v-if="selected" class="matrix">
            <div v-for="(row, ri) in selected.matrix" :key="ri" class="matrix-row">
              <div v-for="(count, ci) in row" :key="ci" class="matrix-cell" :class="cellClass(count)">
                {{ count }}
              </div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无矩阵数据" size="small" /></div>
          <div class="matrix-legend">
            <span class="lg">
              <i class="c0" />
              无
            </span>
            <span class="lg">
              <i class="c1" />
              低
            </span>
            <span class="lg">
              <i class="c2" />
              中
            </span>
            <span class="lg">
              <i class="c3" />
              高
            </span>
          </div>
        </PanelCard>
      </div>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="LEVEL_TAG[detail.item.level]">
              {{ LEVEL_MAP[detail.item.level] }}风险
            </NTag>
            <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.item.status]">
              {{ STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>{{ detail.item.period }}</span>
          </div>
        </div>
        <div class="d-block">
          <label>报告摘要</label>
          <p>{{ detail.item.summary }}</p>
        </div>
        <div class="d-block">
          <div class="d-label-row">
            <label>重大风险 TOP{{ detail.item.topRisks.length }}</label>
            <NButton size="tiny" type="primary" ghost @click="openRiskCreate">新增风险</NButton>
          </div>
          <div class="risk-list">
            <div v-for="(r, i) in detail.item.topRisks" :key="`${r.rank}-${r.name}`" class="risk-row">
              <span class="risk-rank">{{ r.rank }}</span>
              <div class="risk-main">
                <div class="risk-head">
                  <span class="risk-name">{{ r.name }}</span>
                  <NTag size="tiny" :bordered="false" :type="LEVEL_TAG[r.level]">{{ LEVEL_MAP[r.level] }}</NTag>
                  <span class="row-ops">
                    <NButton text type="primary" size="tiny" @click="openRiskEdit(i)">编辑</NButton>
                    <NPopconfirm @positive-click="removeRisk(i)">
                      <template #trigger>
                        <NButton text type="error" size="tiny">删除</NButton>
                      </template>
                      确认删除该重大风险？
                    </NPopconfirm>
                  </span>
                </div>
                <div class="muted">责任人：{{ r.owner }}</div>
                <div class="risk-measure">应对措施：{{ r.measure }}</div>
              </div>
            </div>
          </div>
          <NEmpty v-if="!detail.item.topRisks.length" description="暂无重大风险，可点击右上角新增" size="small">
            <NButton size="tiny" type="primary" @click="openRiskCreate">新增重大风险</NButton>
          </NEmpty>
        </div>
        <div class="d-block">
          <label>风险矩阵分布（单元格可直接编辑计数）</label>
          <div class="matrix matrix-edit">
            <div v-for="(row, ri) in detail.item.matrix" :key="ri" class="matrix-row">
              <NInputNumber
                v-for="(count, ci) in row"
                :key="ci"
                :value="count"
                size="tiny"
                :min="0"
                :show-button="false"
                class="matrix-input"
                :class="cellClass(count)"
                @update:value="(v: number | null) => updateMatrixCell(ri, ci, v)"
              />
            </div>
          </div>
          <NEmpty v-if="!detail.item.matrix.length" description="暂无矩阵数据" size="small" />
        </div>
        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.item.id" entity="grc-risk-report" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportReports">导出 CSV</NButton>
            <NButton size="small" @click="openEdit(detail.item)">编辑</NButton>
            <NPopconfirm @positive-click="review(detail.item)">
              <template #trigger>
                <NButton size="small" type="primary" :disabled="detail.item.status !== 'DRAFT'">复核</NButton>
              </template>
              确认复核通过该报告？
            </NPopconfirm>
            <NPopconfirm @positive-click="issue(detail.item)">
              <template #trigger>
                <NButton size="small" type="success" :disabled="detail.item.status !== 'REVIEWED'">印发</NButton>
              </template>
              确认印发该报告？
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建 / 编辑报告 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editId ? '编辑风险报告' : '新建风险报告'"
      style="width: 640px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            报告名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>
            期次
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.period" size="small" placeholder="如：2026 年第四季度" />
        </div>
        <div class="f-row">
          <label>风险类别</label>
          <NInput v-model:value="modal.form.category" size="small" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect v-model:value="modal.form.level" size="small" :options="LEVEL_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>报告摘要</label>
          <NInput v-model:value="modal.form.summary" type="textarea" :rows="3" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">
            {{ modal.editId ? '保存' : '创建' }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 重大风险新增 / 编辑 -->
    <NModal
      v-model:show="riskModal.show"
      preset="card"
      :title="riskModal.editIndex >= 0 ? '编辑重大风险' : '新增重大风险'"
      style="width: 560px"
    >
      <div class="modal-form">
        <div class="modal-row">
          <label>排名</label>
          <NInputNumber
            v-model:value="riskModal.form.rank"
            size="small"
            :min="1"
            :show-button="false"
            style="width: 110px"
          />
          <label>风险等级</label>
          <NSelect v-model:value="riskModal.form.level" size="small" :options="LEVEL_OPTIONS" style="width: 120px" />
        </div>
        <label>
          风险名称
          <i>*</i>
        </label>
        <NInput v-model:value="riskModal.form.name" size="small" maxlength="120" />
        <label>
          责任人
          <i>*</i>
        </label>
        <NInput v-model:value="riskModal.form.owner" size="small" />
        <label>
          应对措施
          <i>*</i>
        </label>
        <NInput v-model:value="riskModal.form.measure" type="textarea" :rows="3" size="small" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="riskModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitRisk">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.two-col {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(300px, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.tbl th {
  padding: 10px 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.tbl td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
  cursor: pointer;
}
.tbl tbody tr:last-child td {
  border-bottom: 0;
}
.tbl tr.active td {
  background: var(--pv-primary-softer);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.muted {
  color: var(--pv-muted);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.empty-inline {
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
.matrix {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.matrix-row {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
}
.matrix-cell {
  height: 40px;
  border-radius: var(--pv-radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.matrix-cell.c0 {
  background: var(--pv-fill);
  color: var(--pv-muted);
}
.matrix-cell.c1 {
  background: rgb(var(--pv-success-color) / 0.18);
}
.matrix-cell.c2 {
  background: rgb(var(--pv-warning-color) / 0.22);
}
.matrix-cell.c3 {
  background: rgb(var(--pv-error-color) / 0.24);
}
.matrix-legend {
  display: flex;
  gap: 16px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.lg {
  display: flex;
  align-items: center;
  gap: 6px;
}
.lg i {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 3px;
}
.lg i.c0 {
  background: var(--pv-fill);
}
.lg i.c1 {
  background: rgb(var(--pv-success-color) / 0.18);
}
.lg i.c2 {
  background: rgb(var(--pv-warning-color) / 0.22);
}
.lg i.c3 {
  background: rgb(var(--pv-error-color) / 0.24);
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
}
.risk-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.risk-row {
  display: flex;
  gap: 10px;
}
.risk-rank {
  flex: 0 0 22px;
  height: 22px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  color: var(--pv-muted);
  font-size: 12px;
  line-height: 22px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.risk-main {
  flex: 1 1 auto;
  min-width: 0;
}
.risk-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.risk-name {
  font-size: 13px;
  color: var(--pv-text);
}
.risk-measure {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-text-2);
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
/* 20261227-chenweihua：--pv-fill / --pv-primary-softer 都是半透明色，直接当背景会让固定列（操作列）
   在横向滚动时透出下层内容，这里统一叠加在不透明卡片底色上 */
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.n-data-table-tr.active-row .n-data-table-td) {
  background: var(--pv-primary-softer);
}
.d-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.d-label-row label {
  margin: 0;
}
.row-ops {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}
.drawer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.matrix-edit .matrix-input {
  width: 100%;
}
.matrix-edit .matrix-input :deep(.n-input__input-el) {
  text-align: center;
  font-weight: 600;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.modal-form label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.modal-form label i {
  color: var(--pv-error);
  font-style: normal;
  margin-left: 2px;
}
.modal-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
