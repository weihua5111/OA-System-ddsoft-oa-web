<script setup lang="ts">
// 20261226：FE-AUDIT-105 战略联动地图（FE-W35-01 战略—风险—审计项目联动映射）。
// 以“战略目标（OBJ-2026-*）→ 关键风险（ERM 风险/偏好 ERM-APP-*）→ 审计项目（PRJ-2026-*）”
// 三段链路呈现映射视图，支持主题/审计类型/状态/关键词筛选、链路卡片与映射明细表、详情抽屉。
// 演示数据来自 demo/ext/fe-audit-101-114.ts，不接后端。
import { computed, defineOptions, h, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import {
  AUDIT_TYPE_MAP,
  type AuditProjectType,
  MAP_AUDIT_STATUS_MAP,
  type MapAuditStatus,
  type StrategyMapRow,
  strategyMapRows
} from '../demo/ext/fe-audit-101-114';

defineOptions({ name: 'AuditStrategyMap' });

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
    width: 76,
    fixed: 'right' as const,
    render: (r: StrategyMapRow) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '链路')
  }
];
</script>

<template>
  <AuditPage
    title="战略联动地图"
    desc="FE-W35-01 战略—风险—审计项目联动映射：将集团战略目标拆解为关键风险与风险偏好，再映射到年度审计项目，支撑审计计划与战略执行同频共振"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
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
      </div>
      <NButton size="small" @click="reset">重置筛选</NButton>
    </template>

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
      <NEmpty v-if="!filtered.length" description="暂无符合条件的映射链路" size="small" />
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
          <NEmpty description="暂无映射明细" size="small" />
        </template>
      </NDataTable>
    </div>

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
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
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
.flow-objective {
  border-left: 3px solid var(--pv-primary);
}
.flow-risk {
  border-left: 3px solid var(--pv-warning);
}
.flow-project {
  border-left: 3px solid var(--pv-success);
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
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.5;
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
.chain {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 16px 0;
}
.chain-item {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.chain-item label {
  display: block;
  font-size: 11px;
  color: var(--pv-muted);
  margin-bottom: 4px;
}
.chain-item p {
  margin: 0 0 4px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.55;
}
.chain-arrow {
  text-align: center;
  color: var(--pv-faint);
  font-size: 14px;
  line-height: 1;
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.7;
  white-space: pre-wrap;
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
