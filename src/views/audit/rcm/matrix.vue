<script setup lang="ts">
// 20261225-chenweihua：FE-W01-04 RCM 操作矩阵（风险 × 控制）。
// 复用 auditApi.rcm 现有接口取最新矩阵明细；风险行左侧固定（sticky），控制列支持列设置显隐；
// 交叉单元格 ● 主控制 / ○ 辅助控制，点击打开详情抽屉；勾选风险行支持批量导出清单 / 批量标记重点。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCheckbox,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NPopconfirm,
  NPopover,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBReadonlyBadge from '../components/gap/gapB-ReadonlyBadge.vue';
import '../demo/ext/depth-advice-C03';
import { auditApi } from '../api';
import { errText, toastError, toastOk } from '../feedback';
import { FREQUENCY_MAP, TEST_METHOD_MAP } from '../constants';
import type { Rcm, RcmDetail, RcmItem } from '../types';
import { c03Csv, c03HtmlReport, c03Table } from '../demo/ext/depth-C03';

defineOptions({ name: 'AuditRcmMatrix' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rcms = ref<Rcm[]>([]);
const detail = ref<RcmDetail | null>(null);
const items = ref<RcmItem[]>([]);
const hiddenCols = ref<Set<string>>(new Set());
const checked = ref<Set<string>>(new Set());
const keyRiskIds = ref<Set<string>>(new Set());
const cellDrawer = reactive({ show: false, item: null as RcmItem | null });

const ROW_LIMIT = 12;
const COL_LIMIT = 10;

interface RiskRow {
  riskId: string;
  riskCode: string;
  riskName: string;
  items: RcmItem[];
}

interface ControlCol {
  controlId: string;
  controlCode: string;
  controlName: string;
  keyControl: number;
}

async function loadRcms(): Promise<void> {
  const page = await auditApi.rcm.page({ pageNum: 1, pageSize: 50 });
  rcms.value = page.rows || [];
  const currentYear = new Date().getFullYear();
  const target =
    rcms.value.find(r => r.rcmYear === currentYear) || rcms.value.find(r => r.rcmYear === 2026) || rcms.value[0];
  if (!target) {
    items.value = [];
    return;
  }
  const d = await auditApi.rcm.detail(target.id);
  detail.value = d;
  items.value = d.items || [];
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    await loadRcms();
  } catch (e) {
    err.value = errText(e);
    items.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const riskRows = computed<RiskRow[]>(() => {
  const map = new Map<string, RiskRow>();
  items.value.forEach(it => {
    const row = map.get(it.riskId) || {
      riskId: it.riskId,
      riskCode: it.riskCode || '',
      riskName: it.riskName || '',
      items: []
    };
    row.items.push(it);
    map.set(it.riskId, row);
  });
  return [...map.values()]
    .sort((a, b) => b.items.length - a.items.length || a.riskCode.localeCompare(b.riskCode))
    .slice(0, ROW_LIMIT);
});

const controlCols = computed<ControlCol[]>(() => {
  const map = new Map<string, ControlCol>();
  items.value.forEach(it => {
    const col = map.get(it.controlId) || {
      controlId: it.controlId,
      controlCode: it.controlCode || '',
      controlName: it.controlName || '',
      keyControl: it.keyControl || 0
    };
    map.set(it.controlId, col);
  });
  return [...map.values()]
    .sort((a, b) => Number(b.keyControl) - Number(a.keyControl) || a.controlCode.localeCompare(b.controlCode))
    .slice(0, COL_LIMIT);
});

const visibleCols = computed(() => controlCols.value.filter(c => !hiddenCols.value.has(c.controlId)));

const cellMap = computed(() => {
  const m = new Map<string, RcmItem>();
  items.value.forEach(it => m.set(`${it.riskId}|${it.controlId}`, it));
  return m;
});

const stats = computed(() => {
  const riskIds = new Set(items.value.map(i => i.riskId));
  const ctlIds = new Set(items.value.map(i => i.controlId));
  const keyCtl = new Set(items.value.filter(i => i.keyControl === 1).map(i => i.controlId));
  return {
    risks: riskIds.size,
    controls: ctlIds.size,
    pairs: items.value.length,
    keyControls: keyCtl.size
  };
});

function cellOf(riskId: string, controlId: string): RcmItem | undefined {
  return cellMap.value.get(`${riskId}|${controlId}`);
}

function toggleCol(id: string): void {
  const next = new Set(hiddenCols.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  hiddenCols.value = next;
}

function toggleRow(riskId: string): void {
  const next = new Set(checked.value);
  if (next.has(riskId)) next.delete(riskId);
  else next.add(riskId);
  checked.value = next;
}

function openCell(item: RcmItem): void {
  cellDrawer.item = item;
  cellDrawer.show = true;
}

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 真实导出勾选风险行及其 RCM 映射控制（CSV，带 BOM，Excel 可直接打开） */
function batchExport(): void {
  if (!checked.value.size) {
    toastError('请先勾选需要导出的风险行');
    return;
  }
  const selectedRows = riskRows.value.filter(r => checked.value.has(r.riskId));
  if (!selectedRows.length) {
    toastError('勾选的风险行不在当前矩阵展示范围内，请刷新后重试');
    return;
  }
  const header = [
    '风险编号',
    '风险名称',
    '控制编号',
    '控制名称',
    '控制类型',
    '控制目标',
    '控制活动',
    '执行频率',
    '测试方法',
    '责任部门',
    '责任岗位',
    '是否重点风险'
  ];
  const lines: string[] = [header.map(csvCell).join(',')];
  selectedRows.forEach(row => {
    const mark = keyRiskIds.value.has(row.riskId) ? '是' : '否';
    if (!row.items.length) {
      lines.push([row.riskCode, row.riskName, '', '', '', '', '', '', '', '', '', mark].map(csvCell).join(','));
      return;
    }
    row.items.forEach(it => {
      lines.push(
        [
          row.riskCode,
          row.riskName,
          it.controlCode,
          it.controlName,
          it.keyControl === 1 ? '主控制（关键控制）' : '辅助控制',
          it.controlObjective || '',
          it.controlActivity || '',
          freqText(it.frequency),
          methodText(it.testMethod),
          it.ownerDept || '',
          it.ownerPost || '',
          mark
        ]
          .map(csvCell)
          .join(',')
      );
    });
  });
  const now = new Date();
  const pad = (n: number): string => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `RCM风险控制矩阵清单-${stamp}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${selectedRows.length} 项风险、${lines.length - 1} 条映射记录（CSV）`);
}

function batchMarkKey(): void {
  if (!checked.value.size) {
    toastError('请先勾选需要标记的风险行');
    return;
  }
  const next = new Set(keyRiskIds.value);
  checked.value.forEach(id => next.add(id));
  keyRiskIds.value = next;
  toastOk(`已标记 ${checked.value.size} 项风险为重点关注（当前会话内生效，可在矩阵中查看重点标记）`);
}

function goList(): void {
  router.push('/audit/rcm/list');
}

/** 导出当前 RCM 全部风险×控制映射明细（不受勾选与矩阵行列截断影响） */
function exportAllItems(): void {
  if (!items.value.length) {
    toastError('当前矩阵暂无明细可导出');
    return;
  }
  c03Csv(
    'RCM风险控制矩阵明细',
    [
      '风险编码',
      '风险名称',
      '控制编码',
      '控制名称',
      '关键控制',
      '控制目标',
      '控制活动',
      '执行频率',
      '测试方法',
      '责任部门',
      '责任岗位',
      '信息系统',
      '需穿行测试',
      '测试程序'
    ],
    items.value.map(it => [
      it.riskCode || '',
      it.riskName || '',
      it.controlCode || '',
      it.controlName || '',
      it.keyControl === 1 ? '是' : '否',
      it.controlObjective || '',
      it.controlActivity || '',
      freqText(it.frequency),
      methodText(it.testMethod),
      it.ownerDept || '',
      it.ownerPost || '',
      it.systemName || '',
      it.walkthroughRequired === 1 ? '是' : '否',
      it.testProcedure || ''
    ])
  );
  toastOk(`已导出全部 ${items.value.length} 条 RCM 映射明细`);
}

/** 导出单元格（单条风险×控制映射）档案 */
function exportCell(it: RcmItem): void {
  const body = c03Table(
    ['项目', '内容'],
    [
      ['风险', `${it.riskCode || ''} ${it.riskName || ''}`],
      ['控制', `${it.controlCode || ''} ${it.controlName || ''}`],
      ['关键控制', it.keyControl === 1 ? '是' : '否'],
      ['控制目标', it.controlObjective || ''],
      ['控制活动', it.controlActivity || ''],
      ['执行频率 / 测试方法', `${freqText(it.frequency)} / ${methodText(it.testMethod)}`],
      ['责任部门 / 岗位', `${it.ownerDept || ''} / ${it.ownerPost || ''}`],
      ['信息系统 / 穿行测试', `${it.systemName || ''} / ${it.walkthroughRequired === 1 ? '是' : '否'}`],
      ['测试程序', it.testProcedure || '']
    ]
  );
  c03HtmlReport(`RCM映射-${it.riskCode || it.id}-${it.controlCode || ''}`, '风险控制矩阵映射详情', body);
  toastOk('该映射详情已导出（HTML，可用 Word 打开）');
}

/** 跳转 RCM 详情页维护明细（矩阵页只做查看与批量标记） */
function goRcmDetail(): void {
  const rcmId = detail.value?.rcm?.id;
  if (!rcmId) {
    toastError('当前未加载 RCM 版本');
    return;
  }
  cellDrawer.show = false;
  router.push(`/audit/rcm/${rcmId}`);
}

function freqText(f?: string | null): string {
  return FREQUENCY_MAP[f || ''] || f || '-';
}

function methodText(m?: string | null): string {
  return TEST_METHOD_MAP[m || ''] || m || '-';
}

const matrixColumns = computed(() => [
  {
    title: '风险 / 控制',
    key: 'risk',
    width: 240,
    fixed: 'left' as const,
    render: (row: RiskRow) =>
      h('div', { class: 'risk-cell' }, [
        h(NCheckbox, {
          checked: checked.value.has(row.riskId),
          'onUpdate:checked': () => toggleRow(row.riskId)
        }),
        h('div', { class: 'risk-text' }, [
          h('div', { class: 'risk-name' }, row.riskName),
          h('div', { class: 'risk-code' }, row.riskCode)
        ]),
        keyRiskIds.value.has(row.riskId)
          ? h(NTag, { size: 'tiny', type: 'warning', bordered: false }, () => '重点')
          : null
      ])
  },
  ...visibleCols.value.map(c => ({
    title: () =>
      h('div', { class: 'ctl-head' }, [
        h('span', { class: 'ctl-code' }, c.controlCode),
        h('span', { class: 'ctl-name', title: c.controlName }, c.controlName)
      ]),
    key: c.controlId,
    width: 130,
    align: 'center' as const,
    render: (row: RiskRow) => {
      const it = cellOf(row.riskId, c.controlId);
      if (!it) return null;
      return h('button', { class: 'cell-btn', type: 'button', onClick: () => openCell(it) }, () =>
        h('span', { class: it.keyControl === 1 ? 'dot main' : 'dot aux' }, it.keyControl === 1 ? '●' : '○')
      );
    }
  }))
]);

const matrixScrollX = computed(() => 240 + visibleCols.value.length * 130);

function rowClassName(row: RiskRow): string {
  return keyRiskIds.value.has(row.riskId) ? 'row-key' : '';
}
</script>

<template>
  <AuditPage
    title="RCM 操作矩阵"
    desc="风险 × 控制矩阵：● 主控制（关键控制）/ ○ 辅助控制；点击交叉单元格查看控制目标、活动、频率与测试程序"
  >
    <PageAiAdvice page-key="rcm/matrix" />
    <template #actions>
      <GapBReadonlyBadge
        reason="风险×控制矩阵为只读分析视图，矩阵单元格由 RCM 明细自动聚合，本页仅支持列设置、导出、会话内重点标记与下钻；矩阵版本与覆盖关系的新增、编辑、删除请前往「RCM 台账」维护，本页不提供假表单。"
      />
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="goList">RCM 台账</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.risks }}</span>
        <span class="stat-label">风险数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.controls }}</span>
        <span class="stat-label">控制数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.pairs }}</span>
        <span class="stat-label">覆盖对数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.keyControls }}</span>
        <span class="stat-label">关键控制数</span>
      </div>
    </div>

    <div class="toolbar">
      <div class="legend">
        <span class="dot main">●</span>
        <span>主控制（关键控制）</span>
        <span class="dot aux">○</span>
        <span>辅助控制</span>
      </div>
      <div class="toolbar-ops">
        <NPopover trigger="click" placement="bottom">
          <template #trigger>
            <NButton size="small">列设置</NButton>
          </template>
          <div class="col-settings">
            <NCheckbox
              v-for="c in controlCols"
              :key="c.controlId"
              :checked="!hiddenCols.has(c.controlId)"
              @update:checked="toggleCol(c.controlId)"
            >
              {{ c.controlCode }} · {{ c.controlName }}
            </NCheckbox>
          </div>
        </NPopover>
        <NButton size="small" @click="exportAllItems">导出全部明细（CSV）</NButton>
        <NButton size="small" @click="batchExport">勾选导出清单（CSV）</NButton>
        <NPopconfirm @positive-click="batchMarkKey">
          <template #trigger>
            <NButton size="small" type="primary">批量标记重点</NButton>
          </template>
          确认将勾选的 {{ checked.size }} 项风险标记为重点关注？标记在当前矩阵会话内高亮保留。
        </NPopconfirm>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <div class="matrix-wrap">
          <NDataTable
            class="dt matrix-dt"
            :columns="matrixColumns"
            :data="riskRows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(row: RiskRow) => row.riskId"
            :scroll-x="matrixScrollX"
            :row-class-name="rowClassName"
          >
            <template #empty>
              <NEmpty description="暂无风险控制矩阵数据" size="small" />
            </template>
          </NDataTable>
        </div>
      </NSpin>
    </div>

    <!-- 单元格详情抽屉 -->
    <NDrawer v-model:show="cellDrawer.show" :width="560" placement="right">
      <NDrawerContent v-if="cellDrawer.item" closable>
        <div class="d-head">
          <div class="d-name">{{ cellDrawer.item.riskName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" type="info">{{ cellDrawer.item.riskCode }}</NTag>
            <NTag v-if="cellDrawer.item.keyControl === 1" size="small" type="warning" :bordered="false">关键控制</NTag>
            <span>{{ cellDrawer.item.controlCode }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>控制目标</label>
          <p>{{ cellDrawer.item.controlObjective || '-' }}</p>
        </div>
        <div class="d-block">
          <label>控制活动</label>
          <p>{{ cellDrawer.item.controlActivity || '-' }}</p>
        </div>
        <div class="d-grid">
          <div>
            <label>执行频率</label>
            {{ freqText(cellDrawer.item.frequency) }}
          </div>
          <div>
            <label>测试方法</label>
            {{ methodText(cellDrawer.item.testMethod) }}
          </div>
          <div>
            <label>责任人</label>
            {{ cellDrawer.item.ownerDept || '-' }} / {{ cellDrawer.item.ownerPost || '-' }}
          </div>
        </div>
        <div class="d-block">
          <label>测试程序</label>
          <p>{{ cellDrawer.item.testProcedure || '-' }}</p>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="exportCell(cellDrawer.item as RcmItem)">导出本格</NButton>
            <NButton size="small" type="primary" ghost :disabled="!detail" @click="goRcmDetail">
              前往 RCM 明细维护
            </NButton>
            <NButton size="small" quaternary @click="cellDrawer.show = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.stats {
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
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.legend {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.toolbar-ops {
  display: flex;
  align-items: center;
  gap: 8px;
}
.col-settings {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 260px;
  max-height: 320px;
  overflow: auto;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.matrix-wrap {
  min-width: 0;
}
.matrix-dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.matrix-dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.matrix-dt :deep(.ctl-head) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 120px;
}
.matrix-dt :deep(.ctl-code) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.matrix-dt :deep(.ctl-name) {
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 160px;
}
.matrix-dt :deep(.risk-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.matrix-dt :deep(.risk-text) {
  min-width: 0;
  flex: 1;
}
.matrix-dt :deep(.risk-name) {
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 180px;
}
.matrix-dt :deep(.risk-code) {
  font-size: 11px;
  color: var(--pv-muted);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.matrix-dt :deep(.cell-btn) {
  padding: 6px 10px;
  border: 0;
  background: transparent;
  cursor: pointer;
  border-radius: var(--pv-radius-sm);
}
.matrix-dt :deep(.cell-btn:hover) {
  background: var(--pv-fill);
}
.matrix-dt :deep(.dot) {
  font-size: 14px;
}
.matrix-dt :deep(.dot.main) {
  color: var(--pv-primary);
}
.matrix-dt :deep(.dot.aux) {
  color: var(--pv-muted);
}
.matrix-dt :deep(.n-data-table-tr.row-key .n-data-table-td) {
  background: var(--pv-primary-soft);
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
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 12px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
