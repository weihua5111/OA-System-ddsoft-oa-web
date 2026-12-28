<script setup lang="ts">
// 20261226：FE-AUDIT-105 战略联动地图（FE-W35-01 战略—风险—审计项目联动映射）。
// 以“战略目标（OBJ-2026-*）→ 关键风险（ERM 风险/偏好 ERM-APP-*）→ 审计项目（PRJ-2026-*）”
// 三段链路呈现映射视图，支持主题/审计类型/状态/关键词筛选、链路卡片与映射明细表、详情抽屉。
// 演示数据来自 demo/ext/fe-audit-101-114.ts，不接后端。
import { computed, defineOptions, h, nextTick, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { toastError, toastOk } from '../feedback';
import { C10TraceList, createPageTrail, exportTableCsv, fileStamp, requireFields } from '../demo/ext/depth-C10';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  AUDIT_TYPE_MAP,
  type AuditProjectType,
  MAP_AUDIT_STATUS_MAP,
  type MapAuditStatus,
  type StrategyMapRow,
  strategyMapRows
} from '../demo/ext/fe-audit-101-114';

defineOptions({ name: 'AuditStrategyMap' });

const pageTrail = createPageTrail();

/** 本地只读种子同步初始化，首帧后关闭加载态（无后端请求） */
const loading = ref(true);
onMounted(() => {
  nextTick().then(() => {
    loading.value = false;
  });
});

const rows = ref<StrategyMapRow[]>(strategyMapRows.map(r => ({ ...r })));

const query = reactive({
  keyword: '',
  theme: null as string | null,
  auditType: null as AuditProjectType | null,
  auditStatus: null as MapAuditStatus | null
});

const themeOptions = computed(() => [...new Set(rows.value.map(r => r.theme))].map(t => ({ label: t, value: t })));
const typeOptions = (Object.entries(AUDIT_TYPE_MAP) as [AuditProjectType, string][]).map(([value, label]) => ({
  label,
  value
}));
const statusOptions = (Object.entries(MAP_AUDIT_STATUS_MAP) as [MapAuditStatus, string][]).map(([value, label]) => ({
  label,
  value
}));

const filtered = computed(() =>
  rows.value.filter(r => {
    if (query.theme && r.theme !== query.theme) return false;
    if (query.auditType && r.auditType !== query.auditType) return false;
    if (query.auditStatus && r.auditStatus !== query.auditStatus) return false;
    const kw = query.keyword.trim().toLowerCase();
    if (
      kw &&
      ![
        r.objectiveCode,
        r.objective,
        r.target,
        r.riskCode,
        r.riskName,
        r.projectCode,
        r.projectName,
        r.owner,
        r.note
      ].some(v => v.toLowerCase().includes(kw))
    ) {
      return false;
    }
    return true;
  })
);

const stats = computed(() => ({
  objectives: new Set(rows.value.map(r => r.objectiveCode)).size,
  risks: new Set(rows.value.map(r => r.riskCode)).size,
  projects: new Set(rows.value.map(r => r.projectCode)).size,
  ongoing: rows.value.filter(r => r.auditStatus === 'ONGOING').length,
  planned: rows.value.filter(r => r.auditStatus === 'PLANNED').length,
  avgCoverage: Math.round(
    rows.value.filter(r => r.coverage > 0).reduce((s, r) => s + r.coverage, 0) /
      Math.max(1, rows.value.filter(r => r.coverage > 0).length)
  )
}));

function riskTagType(level: string): 'error' | 'warning' | 'info' | 'default' {
  if (level === '高') return 'error';
  if (level === '中高') return 'warning';
  if (level === '中') return 'info';
  return 'default';
}
function statusTagType(s: MapAuditStatus): 'default' | 'info' | 'warning' | 'success' {
  if (s === 'PLANNED') return 'default';
  if (s === 'ONGOING') return 'warning';
  if (s === 'REPORTED') return 'info';
  return 'success';
}
function coverageColor(c: number): string {
  if (c >= 90) return 'var(--pv-success)';
  if (c >= 60) return 'var(--pv-primary)';
  if (c > 0) return 'var(--pv-warning)';
  return 'var(--pv-faint)';
}

function reset(): void {
  query.keyword = '';
  query.theme = null;
  query.auditType = null;
  query.auditStatus = null;
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, row: null as StrategyMapRow | null });
function openDetail(r: StrategyMapRow): void {
  detail.row = r;
  detail.show = true;
}

// ---------------- C10 深度补齐：映射链路维护（组件演示内存态，刷新复位；只读种子 ts 不修改） ----------------

function c10Id(prefix: string): string {
  return `${prefix}-c10-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
}

type MapForm = Omit<StrategyMapRow, 'id'>;

function emptyForm(): MapForm {
  return {
    objectiveCode: '',
    objective: '',
    theme: '',
    target: '',
    riskCode: '',
    riskName: '',
    riskLevel: '中',
    appetiteCode: '',
    projectCode: '',
    projectName: '',
    auditType: 'ECONOMIC',
    auditStatus: 'PLANNED',
    coverage: 0,
    owner: '',
    note: ''
  };
}

const formModal = reactive({ show: false, saving: false, editingId: '', form: emptyForm() });

function openCreate(): void {
  formModal.editingId = '';
  formModal.form = emptyForm();
  formModal.show = true;
}

function openEdit(r: StrategyMapRow): void {
  formModal.editingId = r.id;
  const rest: Partial<StrategyMapRow> = { ...r };
  delete rest.id;
  formModal.form = rest as MapForm;
  formModal.show = true;
}

function submitForm(): void {
  const f = formModal.form;
  const msg = requireFields([
    { label: '战略目标编号', value: f.objectiveCode },
    { label: '战略目标', value: f.objective },
    { label: '关键风险', value: f.riskName },
    { label: '审计项目名称', value: f.projectName },
    { label: '审计项目编号', value: f.projectCode }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  if (Number(f.coverage) < 0 || Number(f.coverage) > 100) {
    toastError('审计覆盖率必须在 0-100 之间');
    return;
  }
  if (formModal.editingId) {
    const r = rows.value.find(x => x.id === formModal.editingId);
    if (r) Object.assign(r, f, { coverage: Number(f.coverage) || 0 });
    pageTrail.push('编辑战略映射', f.projectCode);
    toastOk('映射链路已更新');
  } else {
    rows.value.unshift({ id: c10Id('map'), ...f, coverage: Number(f.coverage) || 0 });
    pageTrail.push('新增战略映射', f.projectCode);
    toastOk('映射链路已新增');
  }
  formModal.show = false;
}

function removeRow(r: StrategyMapRow): void {
  const idx = rows.value.findIndex(x => x.id === r.id);
  if (idx >= 0) rows.value.splice(idx, 1);
  if (detail.row?.id === r.id) detail.show = false;
  pageTrail.push('删除战略映射', r.projectCode);
  toastOk(`映射 ${r.projectCode} 已删除`);
}

function changeStatus(r: StrategyMapRow, status: MapAuditStatus): void {
  r.auditStatus = status;
  if (status === 'ONGOING' && r.coverage === 0) r.coverage = 10;
  pageTrail.push('映射项目状态流转', `${r.projectCode} → ${MAP_AUDIT_STATUS_MAP[status]}`);
  toastOk(`项目 ${r.projectCode} 状态已更新为${MAP_AUDIT_STATUS_MAP[status]}`);
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选结果为空，无可导出数据');
    return;
  }
  exportTableCsv(
    `战略风险审计联动地图-${fileStamp()}.csv`,
    [
      { title: '目标编号', key: 'objectiveCode' },
      { title: '战略目标', key: 'objective' },
      { title: '主题', key: 'theme' },
      { title: '目标值', key: 'target' },
      { title: '风险编号', key: 'riskCode' },
      { title: '关键风险', key: 'riskName' },
      { title: '风险等级', key: 'riskLevel' },
      { title: '偏好', key: 'appetiteCode' },
      { title: '项目编号', key: 'projectCode' },
      { title: '审计项目', key: 'projectName' },
      { title: '审计类型', render: (r: StrategyMapRow) => AUDIT_TYPE_MAP[r.auditType] },
      { title: '项目状态', render: (r: StrategyMapRow) => MAP_AUDIT_STATUS_MAP[r.auditStatus] },
      { title: '覆盖率(%)', key: 'coverage' },
      { title: '责任人', key: 'owner' },
      { title: '联动说明', key: 'note' }
    ],
    filtered.value
  );
  toastOk(`已按当前筛选导出 ${filtered.value.length} 条映射（CSV）`);
}

const columns = [
  {
    title: '战略目标',
    key: 'objective',
    minWidth: 230,
    render: (r: StrategyMapRow) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'cell-title' }, r.objective),
        h('div', { class: 'sub-text' }, `${r.objectiveCode} · ${r.theme}`),
        h('div', { class: 'sub-text clamp-2' }, `目标值：${r.target}`)
      ])
  },
  {
    title: '关键风险',
    key: 'riskName',
    minWidth: 230,
    render: (r: StrategyMapRow) =>
      h('div', { class: 'cell-stack' }, [
        h('div', {}, r.riskName),
        h('div', { class: 'sub-text' }, `${r.riskCode} · 偏好 ${r.appetiteCode}`)
      ])
  },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 84,
    render: (r: StrategyMapRow) =>
      h(NTag, { size: 'small', bordered: false, type: riskTagType(r.riskLevel) }, () => r.riskLevel)
  },
  {
    title: '审计项目',
    key: 'projectName',
    minWidth: 240,
    render: (r: StrategyMapRow) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.projectName),
        h('div', { class: 'sub-text' }, `${r.projectCode} · ${AUDIT_TYPE_MAP[r.auditType]}`)
      ])
  },
  {
    title: '项目状态',
    key: 'auditStatus',
    width: 92,
    render: (r: StrategyMapRow) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: statusTagType(r.auditStatus) },
        () => MAP_AUDIT_STATUS_MAP[r.auditStatus]
      )
  },
  {
    title: '审计覆盖率',
    key: 'coverage',
    width: 140,
    render: (r: StrategyMapRow) =>
      h('div', { class: 'score-cell' }, [
        h(
          'div',
          { class: 'prog' },
          h(
            'div',
            { class: 'prog-track' },
            h('div', { class: 'prog-bar', style: { width: `${r.coverage}%`, background: coverageColor(r.coverage) } })
          )
        ),
        h('span', { class: 'score-num' }, r.coverage ? `${r.coverage}%` : '未启动')
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    fixed: 'right' as const,
    render: (r: StrategyMapRow) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '链路'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        r.auditStatus === 'PLANNED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => changeStatus(r, 'ONGOING') },
              {
                trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '进场'),
                default: () => '确认该审计项目进场并转为实施中？'
              }
            )
          : null,
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRow(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除映射 ${r.projectCode}？仅作用于演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="战略联动地图"
    desc="FE-W35-01 战略—风险—审计项目联动映射：将集团战略目标拆解为关键风险与风险偏好，再映射到年度审计项目，支撑审计计划与战略执行同频共振"
  >
    <PageAiAdvice page-key="strategy/map" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.theme"
          size="small"
          placeholder="战略主题"
          clearable
          :options="themeOptions"
          class="w-140"
        />
        <NSelect
          v-model:value="query.auditType"
          size="small"
          placeholder="审计类型"
          clearable
          :options="typeOptions"
          class="w-140"
        />
        <NSelect
          v-model:value="query.auditStatus"
          size="small"
          placeholder="项目状态"
          clearable
          :options="statusOptions"
          class="w-120"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="目标 / 风险 / 项目编号 / 名称 / 责任人"
          clearable
          class="w-300"
        />
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增映射</NButton>
    </template>

    <NSpin :show="loading">
      <div class="stats">
        <div class="stat-card">
          <span class="stat-num">{{ stats.objectives }}</span>
          <span class="stat-label">承接战略目标（项）</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.risks }}</span>
          <span class="stat-label">映射关键风险（项）</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.projects }}</span>
          <span class="stat-label">联动审计项目（个）</span>
        </div>
        <div class="stat-card">
          <span class="stat-num stat-warn">{{ stats.ongoing }}</span>
          <span class="stat-label">审计实施中</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.planned }}</span>
          <span class="stat-label">已立项未进场</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.avgCoverage }}%</span>
          <span class="stat-label">在施项目平均覆盖率</span>
        </div>
      </div>

      <!-- 三段链路地图视图 -->
      <div class="card map-card">
        <div class="panel-head">
          <span class="panel-title">战略 — 风险 — 审计项目 联动链路（{{ filtered.length }} 条映射）</span>
          <span class="panel-extra"><span class="hint">点击任意链路卡片查看映射说明与审计覆盖情况</span></span>
        </div>
        <NEmpty v-if="!filtered.length" description="暂无符合条件的映射链路，可新增战略—风险—项目映射" size="small">
          <NButton size="small" type="primary" @click="openCreate">新增映射</NButton>
        </NEmpty>
        <div v-else class="flow-list">
          <button v-for="r in filtered" :key="r.id" type="button" class="flow-row" @click="openDetail(r)">
            <div class="flow-cell flow-objective">
              <div class="flow-tag">战略目标 · {{ r.objectiveCode }}</div>
              <div class="flow-main">{{ r.objective }}</div>
              <div class="flow-sub">{{ r.theme }} ｜ 目标值：{{ r.target }}</div>
            </div>
            <div class="flow-arrow" aria-hidden="true">→</div>
            <div class="flow-cell flow-risk">
              <div class="flow-tag">
                关键风险 ·
                <NTag size="tiny" :bordered="false" :type="riskTagType(r.riskLevel)">{{ r.riskLevel }}</NTag>
              </div>
              <div class="flow-main">{{ r.riskName }}</div>
              <div class="flow-sub">{{ r.riskCode }} ｜ 风险偏好 {{ r.appetiteCode }}</div>
            </div>
            <div class="flow-arrow" aria-hidden="true">→</div>
            <div class="flow-cell flow-project">
              <div class="flow-tag">审计项目 · {{ r.projectCode }} · {{ AUDIT_TYPE_MAP[r.auditType] }}</div>
              <div class="flow-main">{{ r.projectName }}</div>
              <div class="flow-sub">
                <NTag size="tiny" :bordered="false" :type="statusTagType(r.auditStatus)">
                  {{ MAP_AUDIT_STATUS_MAP[r.auditStatus] }}
                </NTag>
                <span class="flow-cov">覆盖率 {{ r.coverage ? `${r.coverage}%` : '未启动' }}</span>
              </div>
            </div>
          </button>
        </div>
      </div>

      <!-- 映射明细表 -->
      <div class="card">
        <div class="panel-head">
          <span class="panel-title">映射明细台账</span>
        </div>
        <NDataTable
          class="dt"
          :columns="columns"
          :data="filtered"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1480"
          :row-key="(r: StrategyMapRow) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无映射明细，可新增" size="small">
              <NButton size="small" type="primary" @click="openCreate">新增映射</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </div>
    </NSpin>

    <NDrawer v-model:show="detail.show" :width="720" placement="right">
      <NDrawerContent v-if="detail.row" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.row.objective }}</div>
          <div class="d-meta">
            <span class="mono">{{ detail.row.objectiveCode }}</span>
            <NTag size="small" :bordered="false" type="info">{{ detail.row.theme }}</NTag>
            <NTag size="small" :bordered="false" :type="riskTagType(detail.row.riskLevel)">
              风险{{ detail.row.riskLevel }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.row.auditStatus)">
              {{ MAP_AUDIT_STATUS_MAP[detail.row.auditStatus] }}
            </NTag>
          </div>
        </div>

        <div class="chain">
          <div class="chain-item">
            <label>① 战略目标</label>
            <p>{{ detail.row.objective }}</p>
            <span class="sub-text">目标值：{{ detail.row.target }}</span>
          </div>
          <div class="chain-arrow">↓</div>
          <div class="chain-item">
            <label>② 关键风险（{{ detail.row.riskCode }}）</label>
            <p>{{ detail.row.riskName }}</p>
            <span class="sub-text">
              承接风险偏好声明 {{ detail.row.appetiteCode }}，风险等级：{{ detail.row.riskLevel }}
            </span>
          </div>
          <div class="chain-arrow">↓</div>
          <div class="chain-item">
            <label>③ 审计项目（{{ detail.row.projectCode }} · {{ AUDIT_TYPE_MAP[detail.row.auditType] }}）</label>
            <p>{{ detail.row.projectName }}</p>
            <span class="sub-text">
              项目状态：{{ MAP_AUDIT_STATUS_MAP[detail.row.auditStatus] }} ｜ 责任：{{ detail.row.owner }}
            </span>
          </div>
        </div>

        <div class="d-block">
          <label>审计覆盖率</label>
          <div class="score-cell">
            <div class="prog prog-lg">
              <div class="prog-track">
                <div
                  class="prog-bar"
                  :style="{ width: `${detail.row.coverage}%`, background: coverageColor(detail.row.coverage) }"
                />
              </div>
            </div>
            <span class="score-num">{{ detail.row.coverage ? `${detail.row.coverage}%` : '项目尚未进场' }}</span>
          </div>
        </div>
        <div class="d-block">
          <label>联动说明</label>
          <p>{{ detail.row.note }}</p>
        </div>
        <div class="d-block">
          <label>操作轨迹（演示内存态，刷新复位）</label>
          <C10TraceList :items="pageTrail.items" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="openEdit(detail.row!)">编辑映射</NButton>
            <NPopconfirm
              v-if="detail.row.auditStatus === 'PLANNED'"
              @positive-click="changeStatus(detail.row!, 'ONGOING')"
            >
              <template #trigger>
                <NButton size="small" type="warning">进场实施</NButton>
              </template>
              确认该审计项目进场并转为实施中？
            </NPopconfirm>
            <NPopconfirm :positive-button-props="{ type: 'error' }" @positive-click="removeRow(detail.row!)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除映射</NButton>
              </template>
              确认删除该映射？仅作用于演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="formModal.show"
      preset="card"
      :title="formModal.editingId ? '编辑联动映射' : '新增战略—风险—项目映射'"
      style="width: 720px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>
            目标编号
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.objectiveCode" size="small" />
        </div>
        <div class="f-row">
          <label>战略主题</label>
          <NInput v-model:value="formModal.form.theme" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            战略目标
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.objective" size="small" />
        </div>
        <div class="f-row span2">
          <label>目标值</label>
          <NInput v-model:value="formModal.form.target" size="small" />
        </div>
        <div class="f-row">
          <label>风险编号</label>
          <NInput v-model:value="formModal.form.riskCode" size="small" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect
            v-model:value="formModal.form.riskLevel"
            size="small"
            :options="['高', '中高', '中', '低'].map(v => ({ label: v, value: v }))"
          />
        </div>
        <div class="f-row span2">
          <label>
            关键风险
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.riskName" size="small" />
        </div>
        <div class="f-row">
          <label>风险偏好</label>
          <NInput v-model:value="formModal.form.appetiteCode" size="small" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="formModal.form.owner" size="small" />
        </div>
        <div class="f-row">
          <label>
            项目编号
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.projectCode" size="small" />
        </div>
        <div class="f-row">
          <label>审计类型</label>
          <NSelect v-model:value="formModal.form.auditType" size="small" :options="typeOptions" />
        </div>
        <div class="f-row span2">
          <label>
            审计项目
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.projectName" size="small" />
        </div>
        <div class="f-row">
          <label>项目状态</label>
          <NSelect v-model:value="formModal.form.auditStatus" size="small" :options="statusOptions" />
        </div>
        <div class="f-row">
          <label>覆盖率(%)</label>
          <NInput v-model:number="formModal.form.coverage" size="small" />
        </div>
        <div class="f-row span2">
          <label>联动说明</label>
          <NInput v-model:value="formModal.form.note" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="formModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitForm">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.ops {
  display: flex;
  align-items: center;
  gap: 8px;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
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
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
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
.stat-warn {
  color: var(--pv-warning);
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
.w-120 {
  width: 120px;
}
.w-140 {
  width: 140px;
}
.w-300 {
  width: 300px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-extra {
  display: flex;
  align-items: center;
  gap: 8px;
}
.hint {
  font-size: 11px;
  color: var(--pv-muted);
}
.flow-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.flow-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 24px minmax(0, 1fr) 24px minmax(0, 1fr);
  align-items: stretch;
  gap: 8px;
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}
.flow-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  min-width: 0;
  transition: border-color 0.15s ease;
}
.flow-row:hover .flow-cell {
  border-color: var(--pv-primary);
}
.flow-tag {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  color: var(--pv-muted);
}
.flow-main {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.5;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.flow-sub {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
.flow-cov {
  font-variant-numeric: tabular-nums;
}
.flow-arrow {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--pv-faint);
  font-size: 16px;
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
.dt :deep(.mono),
.mono {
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
.dt :deep(.cell-title) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.5;
}
.dt :deep(.sub-text),
.sub-text {
  font-size: 11px;
  color: var(--pv-muted);
}
.clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.5;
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
.score-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 120px;
}
.score-num {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.prog {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  min-width: 60px;
}
.prog-lg {
  min-width: 240px;
}
.prog-track {
  width: 100%;
  height: 6px;
  border-radius: 3px;
  background: var(--pv-fill);
  overflow: hidden;
}
.prog-bar {
  height: 100%;
  border-radius: 3px;
  background: var(--pv-primary);
}
/*
  20261227-chenweihua：战略图谱详情抽屉视觉优化——
  头部信息卡、链路节点卡片（左侧主色竖条 + 悬浮描边）、分区内容卡与覆盖率进度条，层级更清晰。
*/
.d-head {
  margin-bottom: 16px;
  padding: 14px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  background:
    radial-gradient(
      circle 90px at calc(100% + 20px) 0,
      color-mix(in srgb, var(--pv-primary) 10%, transparent) 99%,
      transparent 100%
    ),
    var(--pv-fill);
}
.d-name {
  font-size: 17px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.45;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-meta .mono {
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--pv-fill);
  color: var(--pv-text-2);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
}
.chain {
  display: flex;
  flex-direction: column;
  margin: 0 0 16px;
}
.chain-item {
  position: relative;
  padding: 12px 14px 12px 18px;
  border: 1px solid var(--pv-border-soft);
  border-radius: 8px;
  background: var(--pv-surface);
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}
.chain-item::before {
  content: '';
  position: absolute;
  left: 0;
  top: 10px;
  bottom: 10px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--pv-primary);
  opacity: 0.75;
}
.chain-item:hover {
  border-color: color-mix(in srgb, var(--pv-primary) 45%, var(--pv-border-soft));
  box-shadow: 0 4px 12px rgb(var(--base-text-color) / 0.06);
}
.chain-item label {
  display: block;
  margin-bottom: 6px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--pv-primary);
}
.chain-item p {
  margin: 0 0 4px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.6;
}
.chain-item .sub-text {
  display: block;
  font-size: 12px;
  color: var(--pv-muted);
  line-height: 1.6;
}
.chain-arrow {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 22px;
  color: var(--pv-primary);
  opacity: 0.55;
  font-size: 13px;
  line-height: 1;
}
.d-block {
  margin-bottom: 12px;
  padding: 12px 14px;
  border: 1px solid var(--pv-border-soft);
  border-radius: 8px;
  background: var(--pv-surface);
  font-size: 12px;
}
.d-block > label {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--pv-muted);
}
.d-block > label::before {
  content: '';
  flex: 0 0 auto;
  width: 3px;
  height: 11px;
  border-radius: 2px;
  background: var(--pv-primary);
  opacity: 0.7;
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.7;
  white-space: pre-wrap;
}
/* 抽屉内覆盖率进度条放大加粗，数值突出显示 */
.d-block .score-cell {
  gap: 10px;
  min-width: 0;
}
.d-block .prog-lg {
  min-width: 0;
}
.d-block .prog-track {
  height: 8px;
  border-radius: 4px;
}
.d-block .prog-bar {
  border-radius: 4px;
  transition: width 0.25s ease;
}
.d-block .score-num {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
@media (max-width: 1280px) {
  .flow-row {
    grid-template-columns: minmax(0, 1fr);
  }
  .flow-arrow {
    transform: rotate(90deg);
    height: 16px;
  }
}
</style>
