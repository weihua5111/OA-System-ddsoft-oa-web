<script setup lang="ts">
// 20261225-chenweihua：W19-05 投资审计。
// 投资项目台账（投资额 / 领域 / 阶段 / 状态），领域 / 状态 + 关键词筛选与分页；
// 预算 vs 实际偏差分析（偏差红标）、项目详情抽屉、新增投资弹窗内存操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import SpecialMethodPanel from '../special/parts/SpecialMethodPanel.vue';
import { c10StratOpsApi, stratOpsApi } from '../api/strat-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { C10TraceList, createPageTrail, exportTableCsv, fileStamp } from '../demo/ext/depth-C10';
import {
  INVEST_STAGE_MAP,
  INVEST_STAGE_OPTIONS,
  INVEST_STATUS_MAP,
  INVEST_STATUS_OPTIONS,
  type InvestProject,
  type InvestStage,
  type InvestStatus,
  type InvestUpdateCmd
} from '../demo/ext/strat-ops';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditStrategyInvestment' });

const pageTrail = createPageTrail();

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function dateToStr(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function parseDate(s?: string): number | null {
  if (!s) return null;
  const t = new Date(`${s}T00:00:00`).getTime();
  return Number.isNaN(t) ? null : t;
}

const loading = ref(false);
const err = ref('');
const rows = ref<InvestProject[]>([]);
const total = ref(0);

const query = reactive({
  field: null as string | null,
  stage: null as InvestStage | null,
  status: null as InvestStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const s = (query.pageNum - 1) * query.pageSize + 1;
  const e = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${s}-${e} 条 / 共 ${total.value} 条`;
});

const fieldOptions = computed(() => {
  const set = new Set(rows.value.map(r => r.field));
  return [...set].map(f => ({ label: f, value: f }));
});

const summary = computed(() => {
  const budget = rows.value.reduce((s, r) => s + r.budget, 0);
  const actual = rows.value.reduce((s, r) => s + r.actual, 0);
  const over = rows.value.filter(r => r.deviation > 10).length;
  return { budget, actual, over, count: rows.value.length };
});

function stageTagType(s: InvestStage): 'info' | 'warning' | 'success' | 'default' {
  if (s === 'INIT') return 'info';
  if (s === 'FEASIBILITY') return 'warning';
  if (s === 'IMPLEMENT') return 'info';
  return 'success';
}

function statusTagType(s: InvestStatus): 'info' | 'warning' | 'success' | 'error' {
  if (s === 'PROGRESS') return 'info';
  if (s === 'PAUSED') return 'warning';
  if (s === 'COMPLETED') return 'success';
  return 'error';
}

function deviationTagType(d: number): 'error' | 'warning' | 'success' {
  if (d > 10) return 'error';
  if (d > 0) return 'warning';
  return 'success';
}

function barScale(v: number, target: number): number {
  const max = Math.max(Math.abs(target), Math.abs(v), 1);
  return Math.round((Math.abs(v) / max) * 100);
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await stratOpsApi.invest.page({
      field: query.field || undefined,
      stage: query.stage || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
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
  query.field = null;
  query.stage = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as InvestProject | null });

function openDetail(item: InvestProject): void {
  detail.item = item;
  detail.show = true;
}

// ---------------- 新增投资弹窗 ----------------

const modal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    name: '',
    field: '',
    stage: 'INIT' as InvestStage,
    status: 'PROGRESS' as InvestStatus,
    budget: 0 as number | null,
    actual: 0 as number | null,
    ownerName: '',
    startAt: todayStr(),
    postEvalAt: '',
    note: ''
  }
});

function emptyForm() {
  return {
    name: '',
    field: '',
    stage: 'INIT' as InvestStage,
    status: 'PROGRESS' as InvestStatus,
    budget: 0 as number | null,
    actual: 0 as number | null,
    ownerName: '',
    startAt: todayStr(),
    postEvalAt: '',
    note: ''
  };
}

function openCreate(): void {
  modal.editingId = '';
  modal.form = emptyForm();
  modal.show = true;
}

function openEdit(r: InvestProject): void {
  modal.editingId = r.id;
  modal.form = {
    name: r.name,
    field: r.field,
    stage: r.stage,
    status: r.status,
    budget: r.budget,
    actual: r.actual,
    ownerName: r.ownerName,
    startAt: r.startAt,
    postEvalAt: r.postEvalAt || '',
    note: r.note
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写项目名称');
    return;
  }
  if (!f.field.trim()) {
    toastError('请填写投资领域');
    return;
  }
  if (!f.startAt) {
    toastError('请选择启动日期');
    return;
  }
  if (f.budget === null || f.budget === undefined || Number.isNaN(f.budget) || f.budget <= 0) {
    toastError('预算投资必须为大于 0 的数字');
    return;
  }
  if (f.actual === null || f.actual === undefined || Number.isNaN(f.actual) || f.actual < 0) {
    toastError('已投实际必须为不小于 0 的数字');
    return;
  }
  modal.saving = true;
  try {
    const cmd: InvestUpdateCmd = {
      name: f.name,
      field: f.field,
      stage: f.stage,
      status: f.status,
      budget: Number(f.budget),
      actual: Number(f.actual),
      ownerName: f.ownerName,
      startAt: f.startAt,
      postEvalAt: f.postEvalAt,
      note: f.note
    };
    if (modal.editingId) {
      await c10StratOpsApi.invest.update(modal.editingId, cmd);
      pageTrail.push('编辑投资项目', f.name);
      toastOk('投资项目已更新，偏差已重算');
    } else {
      await stratOpsApi.invest.create({
        name: f.name,
        field: f.field,
        stage: f.stage,
        budget: Number(f.budget),
        actual: Number(f.actual),
        ownerName: f.ownerName,
        startAt: f.startAt,
        note: f.note
      });
      pageTrail.push('登记投资项目', f.name);
      toastOk('投资项目已登记');
    }
    modal.show = false;
    await load();
    if (detail.item && detail.item.id === modal.editingId) {
      const fresh = rows.value.find(r => r.id === modal.editingId);
      if (fresh) detail.item = fresh;
    }
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function removeInvest(r: InvestProject): Promise<void> {
  try {
    await c10StratOpsApi.invest.remove(r.id);
    pageTrail.push('删除投资项目', r.code);
    toastOk(`投资项目 ${r.code} 已删除`);
    if (detail.item?.id === r.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function changeStatus(r: InvestProject, status: InvestStatus): Promise<void> {
  try {
    await c10StratOpsApi.invest.status(r.id, status);
    pageTrail.push('投资项目状态流转', `${r.code} → ${INVEST_STATUS_MAP[status]}`);
    toastOk(`项目 ${r.code} 状态已更新为${INVEST_STATUS_MAP[status]}`);
    await load();
    if (detail.item?.id === r.id) {
      const fresh = rows.value.find(x => x.id === r.id);
      if (fresh) detail.item = fresh;
    }
  } catch (e) {
    toastError(e);
  }
}

async function exportCsv(): Promise<void> {
  try {
    const page = await stratOpsApi.invest.page({
      field: query.field || undefined,
      stage: query.stage || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出数据');
      return;
    }
    exportTableCsv(
      `投资项目台账-${fileStamp()}.csv`,
      [
        { title: '编号', key: 'code' },
        { title: '项目名称', key: 'name' },
        { title: '领域', key: 'field' },
        { title: '阶段', render: (r: InvestProject) => INVEST_STAGE_MAP[r.stage] },
        { title: '状态', render: (r: InvestProject) => INVEST_STATUS_MAP[r.status] },
        { title: '预算(万元)', key: 'budget' },
        { title: '实际(万元)', key: 'actual' },
        { title: '偏差(%)', key: 'deviation' },
        { title: '负责人', key: 'ownerName' },
        { title: '启动', key: 'startAt' },
        { title: '后评价', key: 'postEvalAt' },
        { title: '说明', key: 'note' }
      ],
      page.rows
    );
    toastOk(`已按当前筛选导出 ${page.rows.length} 个项目（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

const investColumns = [
  { title: '项目编号', key: 'code', width: 108, render: (r: InvestProject) => h('span', { class: 'mono' }, r.code) },
  {
    title: '投资项目',
    key: 'name',
    minWidth: 160,
    render: (r: InvestProject) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  { title: '领域', key: 'field', width: 100 },
  {
    title: '阶段',
    key: 'stage',
    width: 92,
    render: (r: InvestProject) =>
      h(NTag, { size: 'tiny', bordered: false, type: stageTagType(r.stage) }, () => INVEST_STAGE_MAP[r.stage])
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: InvestProject) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => INVEST_STATUS_MAP[r.status])
  },
  {
    title: '预算（万元）',
    key: 'budget',
    width: 100,
    render: (r: InvestProject) => h('span', { class: 'num' }, String(r.budget))
  },
  {
    title: '实际（万元）',
    key: 'actual',
    width: 100,
    render: (r: InvestProject) => h('span', { class: 'num' }, String(r.actual))
  },
  {
    title: '偏差',
    key: 'deviation',
    width: 96,
    render: (r: InvestProject) =>
      h(NTag, { size: 'tiny', bordered: false, type: deviationTagType(r.deviation) }, () => `${r.deviation}%`)
  },
  {
    title: '操作',
    key: 'ops',
    width: 200,
    render: (r: InvestProject) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        r.status === 'PROGRESS'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => changeStatus(r, 'PAUSED') },
              {
                trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '暂停'),
                default: () => '确认暂停该投资项目？'
              }
            )
          : null,
        r.status === 'PAUSED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => changeStatus(r, 'PROGRESS') },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '恢复'),
                default: () => '确认恢复该投资项目执行？'
              }
            )
          : null,
        h(
          NPopconfirm,
          { onPositiveClick: () => removeInvest(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除投资项目 ${r.code}？仅作用于演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="投资审计" desc="投资项目台账、预算执行与偏差分析；超概项目履行变更审批并纳入后评价跟踪">
    <PageAiAdvice page-key="strategy/investment" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.field"
          size="small"
          placeholder="投资领域"
          clearable
          :options="fieldOptions"
          class="w-140"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.stage"
          size="small"
          placeholder="阶段"
          clearable
          :options="INVEST_STAGE_OPTIONS"
          class="w-110"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="INVEST_STATUS_OPTIONS"
          class="w-110"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="项目 / 领域 / 责任人"
          clearable
          class="w-220"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增投资</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-cell">
        <span class="kpi-num">{{ summary.count }}</span>
        <span class="kpi-label">投资项目（个）</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ summary.budget }}</span>
        <span class="kpi-label">预算合计（万元）</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ summary.actual }}</span>
        <span class="kpi-label">实际合计（万元）</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ summary.over }}</span>
        <span class="kpi-label">超概项目（个）</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="layout">
      <div class="card">
        <NSpin :show="loading">
          <NDataTable
            class="dt"
            :columns="investColumns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: InvestProject) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无投资项目数据，可登记投资台账" size="small">
                <NButton size="small" type="primary" @click="openCreate">新增投资</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </NSpin>
        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </div>

      <div class="card">
        <div class="card-title">投资偏差分析（预算 vs 实际）</div>
        <div class="legend">
          <span class="legend-item">
            <i class="lg-target" />
            预算
          </span>
          <span class="legend-item">
            <i class="lg-actual" />
            实际
          </span>
        </div>
        <div class="bar-list">
          <div v-for="r in rows" :key="r.id" class="bar-row">
            <div class="bar-head">
              <span class="bar-name">{{ r.name }}</span>
              <span class="bar-val">偏差 {{ r.deviation }}%</span>
            </div>
            <div class="bar-track">
              <i class="bar-target" :style="{ width: `${barScale(r.budget, r.budget)}%` }" />
            </div>
            <div class="bar-track">
              <i
                class="bar-actual"
                :class="{ over: r.deviation > 10 }"
                :style="{ width: `${barScale(r.actual, r.budget)}%` }"
              />
            </div>
          </div>
          <div v-if="!rows.length && !loading"><NEmpty description="暂无偏差数据" size="small" /></div>
        </div>
      </div>
    </div>

    <!-- 项目详情 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="stageTagType(detail.item.stage)">
              {{ INVEST_STAGE_MAP[detail.item.stage] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ INVEST_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>投资领域</label>
            {{ detail.item.field }}
          </div>
          <div>
            <label>项目负责人</label>
            {{ detail.item.ownerName }}
          </div>
          <div>
            <label>启动日期</label>
            {{ detail.item.startAt }}
          </div>
          <div>
            <label>预算投资</label>
            {{ detail.item.budget }} 万元
          </div>
          <div>
            <label>实际投资</label>
            {{ detail.item.actual }} 万元
          </div>
          <div>
            <label>投资偏差</label>
            {{ detail.item.deviation }}%
          </div>
        </div>
        <div class="d-block">
          <label>偏差说明</label>
          <p>{{ detail.item.note || '-' }}</p>
        </div>
        <div class="d-block">
          <label>操作轨迹（演示内存态，刷新复位）</label>
          <C10TraceList :items="pageTrail.items" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="openEdit(detail.item!)">编辑</NButton>
            <NPopconfirm
              v-if="detail.item.status === 'PROGRESS'"
              @positive-click="changeStatus(detail.item!, 'PAUSED')"
            >
              <template #trigger>
                <NButton size="small" type="warning">暂停项目</NButton>
              </template>
              确认暂停该投资项目？
            </NPopconfirm>
            <NPopconfirm
              v-if="detail.item.status === 'PAUSED'"
              @positive-click="changeStatus(detail.item!, 'PROGRESS')"
            >
              <template #trigger>
                <NButton size="small" type="success">恢复执行</NButton>
              </template>
              确认恢复该投资项目？
            </NPopconfirm>
            <NPopconfirm :positive-button-props="{ type: 'error' }" @positive-click="removeInvest(detail.item!)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该投资项目？仅作用于演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑投资 -->
    <NDrawer v-model:show="modal.show" :width="600" placement="right">
      <NDrawerContent :title="modal.editingId ? '编辑投资项目' : '新增投资项目'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              项目名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" maxlength="120" />
          </div>
          <div class="f-row">
            <label>
              投资领域
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.field" size="small" placeholder="如：新能源" />
          </div>
          <div class="f-row">
            <label>所处阶段</label>
            <NSelect v-model:value="modal.form.stage" size="small" :options="INVEST_STAGE_OPTIONS" />
          </div>
          <div v-if="modal.editingId" class="f-row">
            <label>项目状态</label>
            <NSelect v-model:value="modal.form.status" size="small" :options="INVEST_STATUS_OPTIONS" />
          </div>
          <div v-if="modal.editingId" class="f-row">
            <label>后评价日期</label>
            <NDatePicker
              :value="parseDate(modal.form.postEvalAt)"
              type="date"
              size="small"
              clearable
              class="w-full"
              placeholder="选择后评价日期"
              @update:value="(v: number | null) => (modal.form.postEvalAt = v ? dateToStr(v) : '')"
            />
          </div>
          <div class="f-row">
            <label>
              预算投资
              <i>*</i>
            </label>
            <NInput v-model:number="modal.form.budget" size="small" placeholder="万元" />
          </div>
          <div class="f-row">
            <label>已投实际</label>
            <NInput v-model:number="modal.form.actual" size="small" placeholder="万元" />
          </div>
          <div class="f-row">
            <label>项目负责人</label>
            <NInput v-model:value="modal.form.ownerName" size="small" placeholder="部门-姓名" />
          </div>
          <div class="f-row">
            <label>启动日期</label>
            <NDatePicker
              :value="parseDate(modal.form.startAt)"
              type="date"
              size="small"
              clearable
              class="w-full"
              placeholder="选择启动日期"
              @update:value="(v: number | null) => (modal.form.startAt = v ? dateToStr(v) : '')"
            />
          </div>
          <div class="f-row span2">
            <label>项目说明</label>
            <NInput v-model:value="modal.form.note" type="textarea" size="small" :rows="3" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
    <SpecialMethodPanel type-key="strategy/investment" />
  </AuditPage>
</template>

<style scoped>
.w-full {
  width: 100%;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  overflow: hidden;
}
.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding-left: 16px;
  border-left: 1px solid var(--pv-border-soft);
}
.kpi-cell:first-child {
  padding-left: 0;
  border-left: 0;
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
.w-110 {
  width: 110px;
}
.w-140 {
  width: 140px;
}
.w-220 {
  width: 220px;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.card-title {
  margin-bottom: 12px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.lg-target {
  width: 12px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.2);
}
.lg-actual {
  width: 12px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color) / 0.7);
}
.bar-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.bar-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.bar-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.bar-name {
  font-size: 12px;
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.bar-val {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.bar-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.08);
  overflow: hidden;
}
.bar-target {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.2);
}
.bar-actual {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color) / 0.7);
}
.bar-actual.over {
  background: rgb(var(--error-color) / 0.8);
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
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
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
