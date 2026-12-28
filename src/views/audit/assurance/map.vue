<script setup lang="ts">
// 20261225-chenweihua：FE-W16-01 保证地图。
// 风险领域 × 三道防线覆盖矩阵：色点表示覆盖 / 部分 / 缺失；顶部覆盖率统计；年度 / 单位筛选；
// 点击单元格弹出详情抽屉（承担部门、检查频次、最近检查、说明）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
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
import { assuranceCoreApi } from '../api/assurance-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { MapCellCmd, MapDomain, MapLine, MapStatus } from '../demo/ext/assurance-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { createTraceMap, exportTableCsv, fileStamp, nowText, requireFields } from '../demo/ext/depth-C10';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAssuranceMap' });

const LOAD_LINES: Array<{ key: MapLine; label: string; desc: string }> = [
  { key: 'FIRST', label: '第一道防线 · 业务条线', desc: '业务部门日常自查与复核' },
  { key: 'SECOND', label: '第二道防线 · 风控合规', desc: '风控、合规与职能监督' },
  { key: 'THIRD', label: '第三道防线 · 内部审计', desc: '独立审计与专项监督' }
];

const STATUS_MAP: Record<MapStatus, string> = { COVERED: '覆盖', PARTIAL: '部分覆盖', MISSING: '缺失' };
const STATUS_TAG: Record<MapStatus, 'success' | 'warning' | 'error'> = {
  COVERED: 'success',
  PARTIAL: 'warning',
  MISSING: 'error'
};

const loading = ref(false);
const err = ref('');
const allRows = ref<MapDomain[]>([]);

// 矩阵数据无年度维度，年度筛选不做展示；责任单位筛选在前端派生
const query = reactive({ org: null as string | null });

const orgOptions = computed(() => [...new Set(allRows.value.map(r => r.ownerOrg))].map(o => ({ label: o, value: o })));

const rows = computed(() => (query.org ? allRows.value.filter(r => r.ownerOrg === query.org) : allRows.value));

// KPI 与当前筛选矩阵保持一致，避免静态统计与表格脱节
const stats = computed(() => {
  let covered = 0;
  let partial = 0;
  let missing = 0;
  rows.value.forEach(d => {
    (Object.keys(d.cells) as MapLine[]).forEach(line => {
      const s = d.cells[line].status;
      if (s === 'COVERED') covered += 1;
      else if (s === 'PARTIAL') partial += 1;
      else missing += 1;
    });
  });
  const total = covered + partial + missing;
  return {
    coverageRate: total ? Math.round((covered / total) * 100) : 0,
    partialCount: partial,
    missingCount: missing,
    totalCells: total
  };
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    allRows.value = await assuranceCoreApi.map.list();
  } catch (e) {
    err.value = errText(e);
    allRows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 导出（当前筛选全量矩阵扁平化） ----------------

function exportCsv(): void {
  const flatRows = rows.value.flatMap(d =>
    (Object.keys(d.cells) as MapLine[]).map(line => {
      const c = d.cells[line];
      return {
        domain: d.name,
        org: d.ownerOrg,
        line: LOAD_LINES.find(l => l.key === line)?.label || line,
        status: STATUS_MAP[c.status],
        dept: c.dept,
        frequency: c.frequency,
        lastCheck: c.lastCheck,
        note: c.note
      };
    })
  );
  if (!flatRows.length) {
    toastError('当前筛选结果为空，无可导出数据');
    return;
  }
  exportTableCsv(
    `保证地图覆盖矩阵-${fileStamp()}.csv`,
    [
      { title: '风险领域', key: 'domain' },
      { title: '归口单位', key: 'org' },
      { title: '防线', key: 'line' },
      { title: '覆盖状态', key: 'status' },
      { title: '承担部门', key: 'dept' },
      { title: '检查频次', key: 'frequency' },
      { title: '最近检查', key: 'lastCheck' },
      { title: '覆盖说明', key: 'note' }
    ],
    flatRows
  );
  toastOk(`已导出 ${flatRows.length} 个覆盖单元格（CSV）`);
}

const detail = reactive({ show: false, domain: null as MapDomain | null, line: null as MapLine | null });

// ---------------- 领域新增 / 删除 ----------------

const domainModal = reactive({ show: false, saving: false, form: { name: '', ownerOrg: '' } });

function openDomainCreate(): void {
  domainModal.form = { name: '', ownerOrg: query.org || '' };
  domainModal.show = true;
}

async function submitDomain(): Promise<void> {
  const errMsg = requireFields([
    { label: '风险领域名称', value: domainModal.form.name },
    { label: '归口单位', value: domainModal.form.ownerOrg }
  ]);
  if (errMsg) {
    toastError(errMsg);
    return;
  }
  domainModal.saving = true;
  try {
    await assuranceCoreApi.map.create({ name: domainModal.form.name, ownerOrg: domainModal.form.ownerOrg });
    toastOk('风险领域已新增，默认三条防线均为缺失，可逐格维护');
    domainModal.show = false;
    await load();
  } catch (e) {
    toastError(e, '新增失败');
  } finally {
    domainModal.saving = false;
  }
}

async function removeDomain(domain: MapDomain): Promise<void> {
  try {
    await assuranceCoreApi.map.remove(domain.id);
    toastOk(`风险领域「${domain.name}」已删除`);
    detail.show = false;
    await load();
  } catch (e) {
    toastError(e, '删除失败');
  }
}

// ---------------- 单元格详情与维护 ----------------

const trace = createTraceMap();

function traceKey(domainId: string, line: MapLine): string {
  return `${domainId}:${line}`;
}

function openCell(domain: MapDomain, line: MapLine): void {
  detail.domain = domain;
  detail.line = line;
  detail.show = true;
  const key = traceKey(domain.id, line);
  if (!trace.map[key]) {
    trace.ensure(key, [
      {
        at:
          domain.cells[line].lastCheck && domain.cells[line].lastCheck !== '—'
            ? domain.cells[line].lastCheck
            : nowText(),
        operator: '系统种子',
        action: '矩阵单元格初始化',
        note: STATUS_MAP[domain.cells[line].status]
      }
    ]);
  }
}

const currentCell = computed(() => {
  if (!detail.domain || !detail.line) return null;
  return detail.domain.cells[detail.line];
});

const currentLineLabel = computed(() => LOAD_LINES.find(l => l.key === detail.line)?.label || '');

const cellTraces = computed(() =>
  detail.domain && detail.line ? trace.map[traceKey(detail.domain.id, detail.line)] || [] : []
);

const cellModal = reactive({
  show: false,
  saving: false,
  form: { status: 'COVERED' as MapStatus, dept: '', frequency: '', lastCheck: '', note: '' }
});

function openCellEdit(): void {
  if (!currentCell.value) return;
  const c = currentCell.value;
  cellModal.form = {
    status: c.status,
    dept: c.dept === '待明确' ? '' : c.dept,
    frequency: c.frequency === '未设置' ? '' : c.frequency,
    lastCheck: c.lastCheck && c.lastCheck !== '—' ? c.lastCheck : '',
    note: c.note
  };
  cellModal.show = true;
}

async function submitCell(): Promise<void> {
  if (!detail.domain || !detail.line) return;
  const errMsg = requireFields([
    { label: '承担部门', value: cellModal.form.dept },
    { label: '检查频次', value: cellModal.form.frequency }
  ]);
  if (errMsg) {
    toastError(errMsg);
    return;
  }
  const cmd: MapCellCmd = { ...cellModal.form, lastCheck: cellModal.form.lastCheck || '—' };
  cellModal.saving = true;
  try {
    await assuranceCoreApi.map.cellUpdate(detail.domain.id, detail.line, cmd);
    trace.push(traceKey(detail.domain.id, detail.line), '更新覆盖单元格', {
      note: `状态：${STATUS_MAP[cmd.status]}；承担部门：${cmd.dept}；频次：${cmd.frequency}`
    });
    toastOk('覆盖单元格已保存，矩阵统计已实时重算');
    cellModal.show = false;
    await load();
    // load 后 detail.domain 引用为旧对象，重新定位以保持抽屉数据最新
    const fresh = allRows.value.find(d => d.id === detail.domain?.id);
    if (fresh) detail.domain = fresh;
  } catch (e) {
    toastError(e, '保存失败');
  } finally {
    cellModal.saving = false;
  }
}

const mapColumns = [
  {
    title: '风险领域',
    key: 'name',
    width: 180,
    render: (r: MapDomain) =>
      h('div', {}, [h('div', { class: 'domain-name' }, r.name), h('div', { class: 'sub-text' }, `归口：${r.ownerOrg}`)])
  },
  ...LOAD_LINES.map(line => ({
    title: line.label,
    key: line.key,
    minWidth: 220,
    render: (r: MapDomain) => {
      const cell = r.cells[line.key];
      return h('button', { class: 'cell', type: 'button', onClick: () => openCell(r, line.key) }, [
        h('i', { class: ['dot', `dot-${STATUS_TAG[cell.status]}`] }),
        h('span', {}, STATUS_MAP[cell.status])
      ]);
    }
  }))
];
</script>

<template>
  <AuditPage
    title="保证地图"
    desc="三道防线在各风险领域的覆盖矩阵：色点表示覆盖程度，点击单元格查看承担部门、频次与最近检查"
  >
    <PageAiAdvice page-key="assurance/map" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.org"
          size="small"
          placeholder="责任单位"
          clearable
          :options="orgOptions"
          style="width: 200px"
        />
        <div class="legend">
          <span class="legend-item">
            <i class="dot dot-success" />
            覆盖
          </span>
          <span class="legend-item">
            <i class="dot dot-warning" />
            部分覆盖
          </span>
          <span class="legend-item">
            <i class="dot dot-error" />
            缺失
          </span>
        </div>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openDomainCreate">新增风险领域</NButton>
    </template>

    <div class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.coverageRate }}%</span>
        <span class="kpi-label">整体覆盖率</span>
        <span class="kpi-sub">覆盖单元格 / 全部 {{ stats.totalCells }} 个</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ rows.length }}</span>
        <span class="kpi-label">风险领域</span>
        <span class="kpi-sub">纳入矩阵评估的业务领域</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.partialCount }}</span>
        <span class="kpi-label">部分覆盖</span>
        <span class="kpi-sub">需补充监督程序或样本</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.missingCount }}</span>
        <span class="kpi-label">缺失覆盖</span>
        <span class="kpi-sub">需纳入后续监督计划</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="mapColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无保证地图数据，可新增风险领域并逐防线维护覆盖情况" size="small">
              <NButton size="small" type="primary" @click="openDomainCreate">新增风险领域</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>
    </div>

    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.domain && detail.line" closable>
        <template #header>
          {{ detail.domain.name }} · {{ currentLineLabel }}
        </template>
        <div v-if="currentCell" class="cell-body">
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="STATUS_TAG[currentCell.status]">
              {{ STATUS_MAP[currentCell.status] }}
            </NTag>
            <span>最近检查：{{ currentCell.lastCheck }}</span>
          </div>
          <div class="d-grid">
            <div>
              <label>承担部门</label>
              {{ currentCell.dept }}
            </div>
            <div>
              <label>检查频次</label>
              {{ currentCell.frequency }}
            </div>
            <div>
              <label>所属防线</label>
              {{ currentLineLabel }}
            </div>
          </div>
          <div class="d-block">
            <label>覆盖说明</label>
            <p>{{ currentCell.note || '—' }}</p>
          </div>

          <div class="d-block">
            <label>维护轨迹</label>
            <ul class="trace-list">
              <li v-for="(t, i) in cellTraces" :key="i">
                <div class="trace-head">
                  <span class="trace-action">{{ t.action }}</span>
                  <span class="trace-at">{{ t.at }}</span>
                </div>
                <div class="trace-meta">
                  {{ t.operator }}
                  <template v-if="t.note">· {{ t.note }}</template>
                </div>
              </li>
              <li v-if="!cellTraces.length" class="trace-empty">暂无维护记录</li>
            </ul>
          </div>
        </div>

        <template #footer>
          <div class="drawer-foot">
            <NPopconfirm :positive-button-props="{ type: 'error' }" @positive-click="removeDomain(detail.domain!)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除领域</NButton>
              </template>
              确认删除风险领域「{{ detail.domain.name }}」及其三条防线覆盖矩阵？此操作仅作用于演示内存态。
            </NPopconfirm>
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" :disabled="!currentCell" @click="openCellEdit">编辑覆盖单元格</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="domainModal.show" preset="card" title="新增风险领域" style="width: 480px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            风险领域
            <i>*</i>
          </label>
          <NInput
            v-model:value="domainModal.form.name"
            size="small"
            maxlength="60"
            placeholder="如：境外投资与汇率风险"
          />
        </div>
        <div class="f-row span2">
          <label>
            归口单位
            <i>*</i>
          </label>
          <NInput v-model:value="domainModal.form.ownerOrg" size="small" maxlength="40" placeholder="如：海外事业部" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="domainModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="domainModal.saving" @click="submitDomain">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="cellModal.show" preset="card" title="编辑覆盖单元格" style="width: 520px">
      <div class="form-grid">
        <div class="f-row">
          <label>
            覆盖状态
            <i>*</i>
          </label>
          <NSelect
            v-model:value="cellModal.form.status"
            size="small"
            :options="(Object.keys(STATUS_MAP) as MapStatus[]).map(s => ({ label: STATUS_MAP[s], value: s }))"
          />
        </div>
        <div class="f-row">
          <label>最近检查</label>
          <input v-model="cellModal.form.lastCheck" type="date" class="date-native" />
        </div>
        <div class="f-row">
          <label>
            承担部门
            <i>*</i>
          </label>
          <NInput
            v-model:value="cellModal.form.dept"
            size="small"
            maxlength="40"
            placeholder="如：审计部 / 风控合规部"
          />
        </div>
        <div class="f-row">
          <label>
            检查频次
            <i>*</i>
          </label>
          <NInput
            v-model:value="cellModal.form.frequency"
            size="small"
            maxlength="30"
            placeholder="如：每年一次 / 季度"
          />
        </div>
        <div class="f-row span2">
          <label>覆盖说明</label>
          <NInput
            v-model:value="cellModal.form.note"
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
          <NButton size="small" @click="cellModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="cellModal.saving" @click="submitCell">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi-card {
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
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-text-2);
}
.kpi-sub {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.legend {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-left: auto;
  font-size: 12px;
  color: var(--pv-muted);
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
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
.dt :deep(.domain-name) {
  font-size: 13px;
  color: var(--pv-text);
  font-weight: 600;
}
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.cell) {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  cursor: pointer;
}
.dt :deep(.cell:hover) {
  border-color: var(--pv-primary);
}
.dt :deep(.dot) {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.dt :deep(.dot-success) {
  background: var(--pv-success);
}
.dt :deep(.dot-warning) {
  background: var(--pv-warning);
}
.dt :deep(.dot-error) {
  background: var(--pv-error);
}
.domain-name {
  font-size: 13px;
  color: var(--pv-text);
  font-weight: 600;
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  cursor: pointer;
}
.cell:hover {
  border-color: var(--pv-primary);
}
.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.dot-success {
  background: var(--pv-success);
}
.dot-warning {
  background: var(--pv-warning);
}
.dot-error {
  background: var(--pv-error);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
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
.date-native {
  width: 100%;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text);
  font-size: 12px;
  box-sizing: border-box;
}
.date-native:focus {
  outline: none;
  border-color: var(--pv-primary);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.drawer-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}
.trace-list {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.trace-list li {
  padding: 8px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.trace-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}
.trace-action {
  color: var(--pv-text);
  font-weight: 600;
}
.trace-at {
  color: var(--pv-muted);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.trace-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
.trace-empty {
  color: var(--pv-muted);
  font-size: 12px;
  text-align: center;
  padding: 12px 0;
}
</style>
