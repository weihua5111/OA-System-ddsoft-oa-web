<script setup lang="ts">
// 20261225-chenweihua：FE-W20-07 层级穿透（穿透层级配置 + 单位 × 风险领域热力矩阵 + 穿透统计）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NPopconfirm, NSpin } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { penCoreApi } from '../api/pen-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { PenHeatCell, PenHierLevel } from '../demo/ext/pen-core';
import { DepthFormDrawer, DepthTrailTimeline, useDepthTrail } from '../demo/ext/depth-C09';

defineOptions({ name: 'AuditPenHierarchy' });

const loading = ref(false);
const err = ref('');
const levels = ref<PenHierLevel[]>([]);
const matrix = reactive({ rows: [] as string[], domains: [] as string[], cells: [] as PenHeatCell[] });

const kpi = computed(() => {
  const unitCount = levels.value.reduce((s, l) => s + l.unitCount, 0);
  const covered = levels.value.reduce((s, l) => s + l.coveredCount, 0);
  const issues = levels.value.reduce((s, l) => s + l.issueCount, 0);
  const rate = unitCount ? Math.round((covered / unitCount) * 100) : 0;
  return { unitCount, covered, issues, rate };
});

/** 热力矩阵列数由演示数据 domains 决定，避免写死 8 列导致错位/溢出 */
const matrixStyle = computed(() => ({
  gridTemplateColumns: `160px repeat(${Math.max(1, matrix.domains.length)}, minmax(88px, 1fr))`,
  minWidth: `${160 + matrix.domains.length * 96}px`
}));

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出层级配置 + 热力矩阵 CSV（两段式） */
function exportMatrix(): void {
  if (!matrix.rows.length || !matrix.domains.length) return;
  const lines: string[] = [];
  lines.push(['穿透层级配置'].map(csvCell).join(','));
  lines.push(['层级', '穿透范围', '负责人', '单位数', '已覆盖', '覆盖率(%)', '问题数'].map(csvCell).join(','));
  levels.value.forEach(l =>
    lines.push(
      [
        l.level,
        l.scope,
        l.ownerName,
        l.unitCount,
        l.coveredCount,
        l.unitCount ? Math.round((l.coveredCount / l.unitCount) * 100) : 0,
        l.issueCount
      ]
        .map(csvCell)
        .join(',')
    )
  );
  lines.push('');
  lines.push(['穿透热力矩阵（行为层级，列为风险领域，值为穿透强度）'].map(csvCell).join(','));
  lines.push(['层级', ...matrix.domains].map(csvCell).join(','));
  matrix.rows.forEach(r => {
    lines.push([r, ...matrix.domains.map(d => cellAt(r, d)?.value ?? 0)].map(csvCell).join(','));
  });
  const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `层级穿透热力矩阵-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  // 仅前端演示态下载，不写后端
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function cellAt(row: string, col: string): PenHeatCell | undefined {
  return matrix.cells.find(c => c.row === row && c.col === col);
}

function onCell(r: string, d: string): void {
  const c = cellAt(r, d);
  if (c) openCell(c);
}

function levelClass(level: number): string {
  return `lv-${level}`;
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [lv, mx] = await Promise.all([penCoreApi.hierarchy.levels(), penCoreApi.hierarchy.matrix()]);
    levels.value = lv;
    matrix.rows = mx.rows;
    matrix.domains = mx.domains;
    matrix.cells = mx.cells;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

const drawer = reactive({ show: false, level: null as PenHierLevel | null, cell: null as PenHeatCell | null });

function openLevel(l: PenHierLevel): void {
  drawer.level = l;
  drawer.cell = null;
  drawer.show = true;
}

function openCell(c: PenHeatCell): void {
  drawer.cell = c;
  drawer.level = null;
  drawer.show = true;
}

const { trailMap, log: logTrail } = useDepthTrail();

// ---------------- 层级配置维护（页面内存态，刷新复位） ----------------

const levelModal = reactive({
  show: false,
  saving: false,
  editKey: '',
  model: { level: '', scope: '', ownerName: '', unitCount: 0, coveredCount: 0, issueCount: 0 }
});
const levelFields = [
  { key: 'level', label: '层级名称', required: true },
  { key: 'ownerName', label: '负责人', required: true },
  { key: 'unitCount', label: '单位数', type: 'number' as const, min: 0 },
  { key: 'coveredCount', label: '已覆盖', type: 'number' as const, min: 0 },
  { key: 'issueCount', label: '问题数', type: 'number' as const, min: 0 },
  { key: 'scope', label: '穿透范围', type: 'textarea' as const }
];

function openLevelCreate(): void {
  levelModal.editKey = '';
  levelModal.model = { level: '', scope: '', ownerName: '', unitCount: 0, coveredCount: 0, issueCount: 0 };
  levelModal.show = true;
}

function openLevelEdit(l: PenHierLevel): void {
  levelModal.editKey = l.level;
  levelModal.model = {
    level: l.level,
    scope: l.scope,
    ownerName: l.ownerName,
    unitCount: l.unitCount,
    coveredCount: l.coveredCount,
    issueCount: l.issueCount
  };
  levelModal.show = true;
}

function submitLevel(): void {
  const m = levelModal.model;
  if (!m.level.trim() || !m.ownerName.trim()) {
    toastError('请填写层级名称与负责人');
    return;
  }
  if (m.coveredCount > m.unitCount) {
    toastError('已覆盖单位数不能大于单位总数');
    return;
  }
  if (levelModal.editKey) {
    const target = levels.value.find(x => x.level === levelModal.editKey);
    if (target) Object.assign(target, { ...m, level: m.level.trim() });
    logTrail(`level:${m.level}`, '编辑层级配置', `更新「${m.level}」覆盖与问题数据`);
    toastOk('层级配置已更新（演示内存态）');
  } else {
    if (levels.value.some(x => x.level === m.level.trim())) {
      toastError('该层级已存在，请勿重复新增');
      return;
    }
    levels.value.push({ ...m, level: m.level.trim() });
    logTrail(`level:${m.level}`, '新增层级配置', `新增「${m.level}」`);
    toastOk('层级已新增（演示内存态，刷新复位）');
  }
  levelModal.show = false;
}

function removeLevel(l: PenHierLevel): void {
  levels.value = levels.value.filter(x => x.level !== l.level);
  logTrail(`level:${l.level}`, '删除层级配置', `删除「${l.level}」`);
  if (drawer.level?.level === l.level) drawer.show = false;
  toastOk('层级已删除（演示内存态）');
}

// ---------------- 热力矩阵单元格维护 ----------------

const cellModal = reactive({
  show: false,
  saving: false,
  model: { row: '', col: '', value: 0, level: 0 }
});
const cellFields = [
  { key: 'value', label: '穿透强度值', type: 'number' as const, min: 0, max: 100, required: true },
  {
    key: 'level',
    label: '风险等级',
    type: 'select' as const,
    required: true,
    options: [
      { label: '低', value: 0 },
      { label: '较低', value: 1 },
      { label: '较高', value: 2 },
      { label: '高', value: 3 }
    ]
  }
];

function openCellEdit(c: PenHeatCell): void {
  cellModal.model = { row: c.row, col: c.col, value: c.value, level: c.level };
  cellModal.show = true;
}

function submitCell(): void {
  const target = cellAt(cellModal.model.row, cellModal.model.col);
  if (!target) {
    toastError('矩阵单元格不存在');
    return;
  }
  Object.assign(target, { value: cellModal.model.value, level: cellModal.model.level });
  logTrail(
    `cell:${target.row}-${target.col}`,
    '调整热力值',
    `${target.row} × ${target.col} → ${target.value}（等级 ${target.level}）`
  );
  toastOk('热力单元格已更新（演示内存态）');
  cellModal.show = false;
  if (drawer.cell) drawer.cell = target;
}

const levelColumns = [
  {
    title: '层级',
    key: 'level',
    width: 120,
    render: (l: PenHierLevel) =>
      h('button', { class: 'link', type: 'button', onClick: () => openLevel(l) }, () => l.level)
  },
  { title: '穿透范围', key: 'scope', minWidth: 260, ellipsis: { tooltip: true } },
  { title: '负责人', key: 'ownerName', width: 120 },
  {
    title: '单位数',
    key: 'unitCount',
    width: 90,
    align: 'right' as const,
    render: (l: PenHierLevel) => h('span', { class: 'num' }, String(l.unitCount))
  },
  {
    title: '已覆盖',
    key: 'coveredCount',
    width: 90,
    align: 'right' as const,
    render: (l: PenHierLevel) => h('span', { class: 'num' }, String(l.coveredCount))
  },
  {
    title: '覆盖率',
    key: 'rate',
    width: 180,
    render: (l: PenHierLevel) => {
      const rate = l.unitCount ? Math.round((l.coveredCount / l.unitCount) * 100) : 0;
      return h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${rate}%` } })]);
    }
  },
  {
    title: '问题数',
    key: 'issueCount',
    width: 90,
    align: 'right' as const,
    render: (l: PenHierLevel) => h('span', { class: 'num' }, String(l.issueCount))
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    fixed: 'right' as const,
    render: (l: PenHierLevel) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openLevelEdit(l) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeLevel(l) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除层级「${l.level}」配置？`
          }
        )
      ])
  }
];

onMounted(load);
</script>

<template>
  <AuditPage title="层级穿透" desc="集团 / 板块 / 二级单位 / 项目部穿透层级配置，单位与风险领域穿透结果热力矩阵">
    <PageAiAdvice page-key="penetration/hierarchy" />
    <template #actions>
      <NButton size="small" type="primary" @click="openLevelCreate">新增层级</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <NSpin :show="loading">
      <div class="kpi">
        <div class="stat-card">
          <span class="stat-num">{{ kpi.unitCount }}</span>
          <span class="stat-label">穿透单位数</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.covered }}</span>
          <span class="stat-label">已覆盖单位</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.rate }}%</span>
          <span class="stat-label">穿透覆盖率</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.issues }}</span>
          <span class="stat-label">发现问题数</span>
        </div>
      </div>

      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <PanelCard title="穿透层级配置">
        <template #extra>
          <span class="pc-note">{{ levels.length }} 个穿透层级</span>
          <NButton size="tiny" type="primary" ghost @click="openLevelCreate">新增层级</NButton>
        </template>
        <NDataTable
          class="dt"
          :columns="levelColumns"
          :data="levels"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: PenHierLevel) => r.level"
        >
          <template #empty>
            <NEmpty description="暂无层级配置，可点击右上角新增" size="small">
              <NButton size="tiny" type="primary" @click="openLevelCreate">新增层级</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </PanelCard>

      <PanelCard title="穿透结果热力矩阵">
        <template #extra>
          <span class="pc-note">行：单位层级 · 列：风险领域 · 颜色越深问题越集中</span>
          <NButton size="tiny" ghost type="primary" :disabled="!matrix.rows.length" @click="exportMatrix">
            导出矩阵 CSV
          </NButton>
        </template>
        <div class="legend">
          <span class="legend-item">
            <i class="dot lv-0" />
            低
          </span>
          <span class="legend-item">
            <i class="dot lv-1" />
            较低
          </span>
          <span class="legend-item">
            <i class="dot lv-2" />
            较高
          </span>
          <span class="legend-item">
            <i class="dot lv-3" />
            高
          </span>
        </div>
        <div v-if="matrix.rows.length" class="matrix-scroll">
          <div class="matrix" :style="matrixStyle">
            <div class="matrix-head"></div>
            <div v-for="d in matrix.domains" :key="d" class="matrix-head-cell">{{ d }}</div>
            <template v-for="r in matrix.rows" :key="r">
              <div class="matrix-row-label">{{ r }}</div>
              <button
                v-for="d in matrix.domains"
                :key="d"
                type="button"
                class="matrix-cell"
                :class="levelClass(cellAt(r, d)?.level ?? 0)"
                :disabled="!cellAt(r, d)"
                @click="onCell(r, d)"
              >
                {{ cellAt(r, d)?.value ?? 0 }}
              </button>
            </template>
          </div>
        </div>
        <NEmpty v-else description="暂无热力矩阵数据" size="small" />
      </PanelCard>

      <NDrawer v-model:show="drawer.show" :width="560" placement="right">
        <NDrawerContent v-if="drawer.level" :title="drawer.level.level" closable>
          <div class="d-grid">
            <div>
              <label>负责人</label>
              {{ drawer.level.ownerName }}
            </div>
            <div>
              <label>单位数</label>
              {{ drawer.level.unitCount }}
            </div>
            <div>
              <label>已覆盖</label>
              {{ drawer.level.coveredCount }}
            </div>
            <div>
              <label>问题数</label>
              {{ drawer.level.issueCount }}
            </div>
            <div>
              <label>覆盖率</label>
              {{ drawer.level.unitCount ? Math.round((drawer.level.coveredCount / drawer.level.unitCount) * 100) : 0 }}%
            </div>
          </div>
          <div class="d-block">
            <label>穿透范围</label>
            <p>{{ drawer.level.scope }}</p>
          </div>
          <div class="d-block">
            <label>维护留痕</label>
            <DepthTrailTimeline :items="trailMap.get(`level:${drawer.level.level}`) || []" />
          </div>
          <template #footer>
            <div class="drawer-footer">
              <NButton size="small" @click="drawer.show = false">关闭</NButton>
              <NButton size="small" type="primary" @click="openLevelEdit(drawer.level)">编辑层级</NButton>
              <NPopconfirm @positive-click="removeLevel(drawer.level)">
                <template #trigger>
                  <NButton size="small" type="error" ghost>删除</NButton>
                </template>
                确认删除该层级配置？
              </NPopconfirm>
            </div>
          </template>
        </NDrawerContent>
        <NDrawerContent v-else-if="drawer.cell" :title="`${drawer.cell.row} · ${drawer.cell.col}`" closable>
          <div class="d-grid">
            <div>
              <label>单位</label>
              {{ drawer.cell.row }}
            </div>
            <div>
              <label>风险领域</label>
              {{ drawer.cell.col }}
            </div>
            <div>
              <label>穿透强度值</label>
              {{ drawer.cell.value }}
            </div>
            <div>
              <label>风险等级</label>
              {{ ['低', '较低', '较高', '高'][drawer.cell.level] }}
            </div>
          </div>
          <div class="d-block">
            <label>说明</label>
            <p>该单元格反映本单位在对应风险领域的穿透问题集中度，数值越高越需纳入下一轮穿透检查重点。</p>
          </div>
          <div class="d-block">
            <label>维护留痕</label>
            <DepthTrailTimeline :items="trailMap.get(`cell:${drawer.cell.row}-${drawer.cell.col}`) || []" />
          </div>
          <template #footer>
            <div class="drawer-footer">
              <NButton size="small" @click="drawer.show = false">关闭</NButton>
              <NButton size="small" type="primary" @click="openCellEdit(drawer.cell)">调整热力值</NButton>
            </div>
          </template>
        </NDrawerContent>
      </NDrawer>

      <DepthFormDrawer
        v-model:show="levelModal.show"
        :title="levelModal.editKey ? '编辑穿透层级' : '新增穿透层级'"
        :fields="levelFields"
        :model="levelModal.model"
        :saving="levelModal.saving"
        @submit="submitLevel"
      />
      <DepthFormDrawer
        v-model:show="cellModal.show"
        title="调整矩阵单元格"
        :fields="cellFields"
        :model="cellModal.model"
        :saving="cellModal.saving"
        @submit="submitCell"
      />
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.kpi {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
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
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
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
.dt :deep(.bar-track) {
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color));
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
  display: flex;
  align-items: center;
  gap: 6px;
}
.dot {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: var(--pv-radius-sm);
}
.matrix-scroll {
  overflow-x: auto;
  padding-bottom: 8px;
}
.matrix {
  display: grid;
  gap: 6px;
}
.pc-note {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.matrix-head {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  text-align: center;
  padding: 6px 4px;
}
.matrix-head-cell {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  text-align: center;
  padding: 6px 4px;
}
.matrix-row-label {
  font-size: 12px;
  color: var(--pv-text-2);
  align-self: center;
  padding-right: 8px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.matrix-cell {
  height: 40px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  color: var(--pv-text);
}
.matrix-cell.lv-0 {
  background: var(--pv-fill);
  color: var(--pv-muted);
}
.matrix-cell.lv-1 {
  background: var(--pv-primary-soft);
  color: var(--pv-text);
}
.matrix-cell.lv-2 {
  background: rgb(var(--primary-color) / 0.55);
  color: #fff;
}
.matrix-cell.lv-3 {
  background: var(--pv-error);
  color: #fff;
}
.matrix-cell:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 4px 0 12px;
  font-size: 12px;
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
.ops {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.drawer-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
