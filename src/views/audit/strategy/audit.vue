<script setup lang="ts">
// 20261226：需求追溯 FE-W19-01（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：W19-01 战略审计。
// 战略举措清单（责任部门 / 里程碑 / 进度 / 状态），状态 / 年度 + 关键词筛选与分页；
// 战略目标达成度卡（纯 CSS 进度条）、战略风险提示、举措详情抽屉、「发起战略审计」弹窗内存操作。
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
import { c10StratCoreApi, stratCoreApi } from '../api/strat-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { C10TraceList, createPageTrail, exportTableCsv, fileStamp, requireFields } from '../demo/ext/depth-C10';
import {
  ACTION_STATUS_MAP,
  ACTION_STATUS_OPTIONS,
  type ActionStatus,
  type ActionUpdateCmd,
  type GoalCmd,
  RISK_LEVEL_MAP,
  type RiskLevel,
  type StrategyAction,
  type StrategyGoal
} from '../demo/ext/strat-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import SpecialMethodPanel from '../special/parts/SpecialMethodPanel.vue';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const riskOptions = (Object.keys(RISK_LEVEL_MAP) as RiskLevel[]).map(k => ({ label: RISK_LEVEL_MAP[k], value: k }));

defineOptions({ name: 'AuditStrategyAudit' });

const pageTrail = createPageTrail();

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
/** 本地时区当天 yyyy-MM-dd（演示表单默认值，禁止写死日期） */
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
const rows = ref<StrategyAction[]>([]);
const total = ref(0);
const goals = ref<StrategyGoal[]>([]);

const query = reactive({
  status: null as ActionStatus | null,
  year: null as number | null,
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

const yearOptions = [2026, 2025].map(y => ({ label: `${y} 年`, value: y }));

const riskAlerts = computed(() => rows.value.filter(a => a.riskLevel === 'HIGH' || a.riskLevel === 'MEDIUM'));

function statusTagType(s: ActionStatus): 'info' | 'success' | 'warning' | 'default' {
  if (s === 'MILESTONE') return 'success';
  if (s === 'DELAYED') return 'warning';
  if (s === 'DONE') return 'default';
  return 'info';
}

function riskTagType(level: 'HIGH' | 'MEDIUM' | 'LOW'): 'error' | 'warning' | 'success' {
  if (level === 'HIGH') return 'error';
  if (level === 'MEDIUM') return 'warning';
  return 'success';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, goalList] = await Promise.all([
      stratCoreApi.action.page({
        status: query.status || undefined,
        year: query.year || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      stratCoreApi.action.goals()
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    goals.value = goalList || [];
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
  query.status = null;
  query.year = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as StrategyAction | null });

function openDetail(item: StrategyAction): void {
  detail.item = item;
  detail.show = true;
}

// ---------------- 发起战略审计弹窗 ----------------

const modal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    name: '',
    ownerDept: '',
    ownerName: '',
    year: 2026,
    milestone: '',
    targetDesc: '',
    dueAt: todayStr(),
    riskNote: '',
    riskLevel: 'LOW' as RiskLevel,
    progress: 0,
    status: 'NOT_STARTED' as ActionStatus
  }
});

function emptyForm() {
  return {
    name: '',
    ownerDept: '',
    ownerName: '',
    year: 2026,
    milestone: '',
    targetDesc: '',
    dueAt: todayStr(),
    riskNote: '',
    riskLevel: 'LOW' as RiskLevel,
    progress: 0,
    status: 'NOT_STARTED' as ActionStatus
  };
}

function openCreate(): void {
  modal.editingId = '';
  modal.form = emptyForm();
  modal.show = true;
}

function openEdit(a: StrategyAction): void {
  modal.editingId = a.id;
  modal.form = {
    name: a.name,
    ownerDept: a.ownerDept,
    ownerName: a.ownerName,
    year: a.year,
    milestone: a.milestone,
    targetDesc: a.targetDesc,
    dueAt: a.dueAt,
    riskNote: a.riskNote,
    riskLevel: a.riskLevel,
    progress: a.progress,
    status: a.status
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  const msg = requireFields([
    { label: '举措名称', value: f.name },
    { label: '责任部门', value: f.ownerDept }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  if (!f.dueAt) {
    toastError('请选择计划完成日期');
    return;
  }
  modal.saving = true;
  try {
    if (modal.editingId) {
      const cmd: ActionUpdateCmd = {
        name: f.name,
        ownerDept: f.ownerDept,
        ownerName: f.ownerName,
        year: f.year,
        milestone: f.milestone,
        targetDesc: f.targetDesc,
        dueAt: f.dueAt,
        riskLevel: f.riskLevel,
        riskNote: f.riskNote,
        progress: Number(f.progress) || 0,
        status: f.status
      };
      await c10StratCoreApi.action.update(modal.editingId, cmd);
      pageTrail.push('编辑战略举措', f.name);
      toastOk('战略举措已更新');
    } else {
      await stratCoreApi.action.create({
        name: f.name,
        ownerDept: f.ownerDept,
        ownerName: f.ownerName,
        year: f.year,
        milestone: f.milestone,
        targetDesc: f.targetDesc,
        dueAt: f.dueAt,
        riskNote: f.riskNote
      });
      pageTrail.push('发起战略审计事项', f.name);
      toastOk('战略审计事项已发起');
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

async function removeAction(a: StrategyAction): Promise<void> {
  try {
    await c10StratCoreApi.action.remove(a.id);
    pageTrail.push('删除战略举措', a.code);
    toastOk(`举措 ${a.code} 已删除`);
    if (detail.item?.id === a.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const progressModal = reactive({ show: false, saving: false, id: '', progress: 0 });

function openProgress(a: StrategyAction): void {
  progressModal.id = a.id;
  progressModal.progress = a.progress;
  progressModal.show = true;
}

async function submitProgress(): Promise<void> {
  try {
    await c10StratCoreApi.action.progress(progressModal.id, Number(progressModal.progress) || 0);
    pageTrail.push('更新举措进度', `进度 ${progressModal.progress}%`);
    toastOk('推进进度已更新，达 100% 自动标记完成');
    progressModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 战略目标维护 ----------------

const goalModal = reactive({ show: false, saving: false, editingId: '', form: emptyGoal() });

function emptyGoal(): GoalCmd {
  return { name: '', target: 0, actual: 0, note: '' };
}

function openGoalCreate(): void {
  goalModal.editingId = '';
  goalModal.form = emptyGoal();
  goalModal.show = true;
}

function openGoalEdit(g: StrategyGoal): void {
  goalModal.editingId = g.id;
  goalModal.form = { name: g.name, target: g.target, actual: g.actual, note: g.note };
  goalModal.show = true;
}

async function submitGoal(): Promise<void> {
  const f = goalModal.form;
  if (!f.name.trim()) {
    toastError('请填写目标名称');
    return;
  }
  if (Number(f.target) <= 0) {
    toastError('目标值必须为正数');
    return;
  }
  goalModal.saving = true;
  try {
    if (goalModal.editingId) {
      await c10StratCoreApi.goal.update(goalModal.editingId, f);
      pageTrail.push('编辑战略目标', f.name);
      toastOk('战略目标已更新，达成率已重算');
    } else {
      await c10StratCoreApi.goal.create(f);
      pageTrail.push('新增战略目标', f.name);
      toastOk('战略目标已新增');
    }
    goalModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    goalModal.saving = false;
  }
}

async function removeGoal(g: StrategyGoal): Promise<void> {
  try {
    await c10StratCoreApi.goal.remove(g.id);
    pageTrail.push('删除战略目标', g.code);
    toastOk(`目标 ${g.code} 已删除`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportCsv(): Promise<void> {
  try {
    const page = await stratCoreApi.action.page({
      status: query.status || undefined,
      year: query.year || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出数据');
      return;
    }
    exportTableCsv(
      `战略举措台账-${fileStamp()}.csv`,
      [
        { title: '编号', key: 'code' },
        { title: '举措名称', key: 'name' },
        { title: '责任部门', key: 'ownerDept' },
        { title: '责任人', key: 'ownerName' },
        { title: '年度', key: 'year' },
        { title: '里程碑', key: 'milestone' },
        { title: '目标描述', key: 'targetDesc' },
        { title: '计划完成', key: 'dueAt' },
        { title: '进度(%)', key: 'progress' },
        { title: '状态', render: (r: StrategyAction) => ACTION_STATUS_MAP[r.status] },
        { title: '风险', render: (r: StrategyAction) => RISK_LEVEL_MAP[r.riskLevel] },
        { title: '风险说明', key: 'riskNote' }
      ],
      page.rows
    );
    toastOk(`已按当前筛选导出 ${page.rows.length} 条举措（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

const actionColumns = [
  { title: '举措编号', key: 'code', width: 108, render: (a: StrategyAction) => h('span', { class: 'mono' }, a.code) },
  {
    title: '战略举措',
    key: 'name',
    minWidth: 200,
    render: (a: StrategyAction) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(a) }, () => a.name),
        h('div', { class: 'sub-text', title: a.targetDesc }, a.targetDesc)
      ])
  },
  {
    title: '责任部门 / 责任人',
    key: 'owner',
    width: 150,
    render: (a: StrategyAction) => h('span', { class: 'ellipsis' }, `${a.ownerDept} · ${a.ownerName}`)
  },
  {
    title: '里程碑',
    key: 'milestone',
    minWidth: 140,
    render: (a: StrategyAction) => h('span', { class: 'ellipsis', title: a.milestone }, a.milestone)
  },
  {
    title: '推进进度',
    key: 'progress',
    width: 170,
    render: (a: StrategyAction) =>
      h('div', { class: 'prog-cell' }, [
        h('div', { class: 'prog-track' }, [
          h('i', { class: ['prog-fill', { lag: a.status === 'DELAYED' }], style: { width: `${a.progress}%` } })
        ]),
        h('span', { class: 'prog-num' }, `${a.progress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (a: StrategyAction) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(a.status) }, () => ACTION_STATUS_MAP[a.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 220,
    render: (a: StrategyAction) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(a) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(a) }, () => '编辑'),
        h(NButton, { text: true, type: 'info', size: 'tiny', onClick: () => openProgress(a) }, () => '进度'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeAction(a) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除战略举措 ${a.code}？仅作用于演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="战略审计" desc="战略举措推进跟踪、目标达成度与战略风险提示；举措执行偏差纳入审计关注">
    <PageAiAdvice page-key="strategy/audit" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="举措状态"
          clearable
          :options="ACTION_STATUS_OPTIONS"
          class="w-120"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          class="w-110"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="举措 / 部门 / 责任人 / 里程碑"
          clearable
          class="w-240"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">发起战略审计</NButton>
    </template>

    <div class="goals">
      <div v-for="g in goals" :key="g.id" class="goal-card">
        <div class="goal-head">
          <span class="goal-name" :title="g.name">{{ g.name }}</span>
          <span class="goal-head-right">
            <span class="goal-val">{{ g.attainment }}%</span>
            <NButton size="tiny" text type="primary" @click="openGoalEdit(g)">维护</NButton>
            <NPopconfirm @positive-click="removeGoal(g)">
              <template #trigger>
                <NButton size="tiny" text type="error">删除</NButton>
              </template>
              确认删除该战略目标？
            </NPopconfirm>
          </span>
        </div>
        <div class="goal-track">
          <i class="goal-fill" :class="{ lag: g.attainment < 90 }" :style="{ width: `${g.attainment}%` }" />
        </div>
        <div class="goal-meta">目标 {{ g.target }} · 实际 {{ g.actual }}（{{ g.note }}）</div>
      </div>
      <div class="goal-card goal-add" @click="openGoalCreate">
        <NButton size="small" type="primary" dashed>新增战略目标</NButton>
      </div>
      <NEmpty v-if="!goals.length" description="暂无战略目标，可新增" size="small" />
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="alert-panel">
      <div class="alert-title">战略风险提示</div>
      <div v-if="riskAlerts.length" class="alert-list">
        <div v-for="a in riskAlerts" :key="a.id" class="alert-row">
          <NTag size="tiny" :bordered="false" :type="riskTagType(a.riskLevel)">
            {{ RISK_LEVEL_MAP[a.riskLevel] }}风险
          </NTag>
          <button class="link" @click="openDetail(a)">{{ a.name }}</button>
          <span class="alert-note">{{ a.riskNote }}</span>
        </div>
      </div>
      <NEmpty v-else description="当前无中高等级战略风险提示" size="small" />
    </div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="actionColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: StrategyAction) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无战略举措数据，可发起战略审计事项" size="small">
              <NButton size="small" type="primary" @click="openCreate">发起战略审计</NButton>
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

    <!-- 举措详情 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ ACTION_STATUS_MAP[detail.item.status] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="riskTagType(detail.item.riskLevel)">
              {{ RISK_LEVEL_MAP[detail.item.riskLevel] }}风险
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>责任部门</label>
            {{ detail.item.ownerDept }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.item.ownerName }}
          </div>
          <div>
            <label>年度</label>
            {{ detail.item.year }} 年
          </div>
          <div>
            <label>启动日期</label>
            {{ detail.item.startedAt }}
          </div>
          <div>
            <label>计划完成</label>
            {{ detail.item.dueAt }}
          </div>
          <div>
            <label>当前进度</label>
            {{ detail.item.progress }}%
          </div>
        </div>
        <div class="d-block">
          <label>战略目标</label>
          <p>{{ detail.item.targetDesc || '-' }}</p>
        </div>
        <div class="d-block">
          <label>里程碑安排</label>
          <p>{{ detail.item.milestone || '-' }}</p>
        </div>
        <div class="d-block">
          <label>战略风险提示</label>
          <p>{{ detail.item.riskNote || '-' }}</p>
        </div>
        <div class="d-block">
          <label>操作轨迹（演示内存态，刷新复位）</label>
          <C10TraceList :items="pageTrail.items" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="openEdit(detail.item!)">编辑</NButton>
            <NButton size="small" type="info" @click="openProgress(detail.item!)">更新进度</NButton>
            <NPopconfirm :positive-button-props="{ type: 'error' }" @positive-click="removeAction(detail.item!)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该战略举措？仅作用于演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 发起 / 编辑战略审计 -->
    <NDrawer v-model:show="modal.show" :width="640" placement="right">
      <NDrawerContent :title="modal.editingId ? '编辑战略举措' : '发起战略审计'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              举措名称
              <i>*</i>
            </label>
            <NInput
              v-model:value="modal.form.name"
              size="small"
              maxlength="120"
              placeholder="如：重点板块战略落地跟踪审计"
            />
          </div>
          <div class="f-row">
            <label>
              责任部门
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.ownerDept" size="small" placeholder="如：战略发展部" />
          </div>
          <div class="f-row">
            <label>责任人</label>
            <NInput v-model:value="modal.form.ownerName" size="small" placeholder="部门-姓名" />
          </div>
          <div class="f-row">
            <label>年度</label>
            <NSelect v-model:value="modal.form.year" size="small" :options="yearOptions" />
          </div>
          <div class="f-row">
            <label>计划完成</label>
            <NDatePicker
              :value="parseDate(modal.form.dueAt)"
              type="date"
              size="small"
              clearable
              class="w-full"
              placeholder="选择计划完成日期"
              @update:value="(v: number | null) => (modal.form.dueAt = v ? dateToStr(v) : '')"
            />
          </div>
          <div class="f-row span2">
            <label>里程碑安排</label>
            <NInput v-model:value="modal.form.milestone" size="small" placeholder="阶段性目标与节点" />
          </div>
          <div class="f-row span2">
            <label>战略目标</label>
            <NInput v-model:value="modal.form.targetDesc" type="textarea" size="small" :rows="2" />
          </div>
          <div class="f-row span2">
            <label>风险提示</label>
            <NInput v-model:value="modal.form.riskNote" type="textarea" size="small" :rows="2" />
          </div>
          <template v-if="modal.editingId">
            <div class="f-row">
              <label>风险等级</label>
              <NSelect v-model:value="modal.form.riskLevel" size="small" :options="riskOptions" />
            </div>
            <div class="f-row">
              <label>状态</label>
              <NSelect v-model:value="modal.form.status" size="small" :options="ACTION_STATUS_OPTIONS" />
            </div>
            <div class="f-row span2">
              <label>推进进度(%)</label>
              <NInput v-model:number="modal.form.progress" size="small" />
            </div>
          </template>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">
              {{ modal.editingId ? '保存' : '发起' }}
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="progressModal.show" preset="card" title="更新推进进度" style="width: 420px">
      <div class="f-row">
        <label>进度(%)</label>
        <NInput v-model:number="progressModal.progress" size="small" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="progressModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="progressModal.saving" @click="submitProgress">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="goalModal.show"
      preset="card"
      :title="goalModal.editingId ? '编辑战略目标' : '新增战略目标'"
      style="width: 520px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            目标名称
            <i>*</i>
          </label>
          <NInput v-model:value="goalModal.form.name" size="small" />
        </div>
        <div class="f-row">
          <label>
            目标值
            <i>*</i>
          </label>
          <NInput v-model:number="goalModal.form.target" size="small" />
        </div>
        <div class="f-row">
          <label>实际值</label>
          <NInput v-model:number="goalModal.form.actual" size="small" />
        </div>
        <div class="f-row span2">
          <label>说明</label>
          <NInput v-model:value="goalModal.form.note" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="goalModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="goalModal.saving" @click="submitGoal">保存</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="strategy/audit" />
  </AuditPage>
</template>

<style scoped>
.w-full {
  width: 100%;
}
.goal-head-right {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.goal-add {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px dashed var(--pv-border);
  cursor: pointer;
  min-height: 110px;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.goals {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.goal-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.goal-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.goal-name {
  font-size: 13px;
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.goal-val {
  flex: 0 0 auto;
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.goal-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.goal-fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color) / 0.7);
}
.goal-fill.lag {
  background: rgb(var(--warning-color) / 0.8);
}
.goal-meta {
  font-size: 12px;
  color: var(--pv-muted);
  line-height: 1.5;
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
.w-120 {
  width: 120px;
}
.w-240 {
  width: 240px;
}
.alert-panel {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.alert-title {
  margin-bottom: 12px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.alert-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.alert-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
}
.alert-note {
  flex: 1 1 240px;
  min-width: 0;
  color: var(--pv-text-2);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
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
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 320px;
}
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 220px;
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
.dt :deep(.prog-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.prog-track) {
  flex: 1 1 auto;
  min-width: 0;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.prog-fill) {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color) / 0.7);
}
.dt :deep(.prog-fill.lag) {
  background: rgb(var(--warning-color) / 0.8);
}
.dt :deep(.prog-num) {
  flex: 0 0 44px;
  text-align: right;
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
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
  white-space: pre-wrap;
}
@media (max-width: 1280px) {
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
