<script setup lang="ts">
// 20261225-chenweihua：FE-W26-14 六维贯通关联视图。
// 选择主对象（手册条目 / 风险 / 控制 / 制度 / 合规义务）；纯 SVG 绘制制度 → 义务 → 条目 → 风险 → 控制 → RCM 六列链路，
// 标注已关联 / 未关联；下方关联清单支持仅看未关联、节点下钻对应列表页、导出当前筛选关联清单 CSV。
import { computed, defineOptions, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCheckbox, NDataTable, NEmpty, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAReadonlyBadge from '../components/gap/GapAReadonlyBadge.vue';
import '../demo/ext/depth-advice-C03';
import PanelCard from '../components/PanelCard.vue';
import { stdExtraApi } from '../api/std-extra-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { DIMENSION_MAP, MAIN_TYPE_MAP } from '../demo/ext/std-extra';
import type { DimKey, MainType, TraceGroup, TraceNode, TraceOption, TraceRelation } from '../demo/ext/std-extra';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'StdTrace' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const options = ref<TraceOption[]>([]);
const group = ref<TraceGroup | null>(null);
const onlyUnlinked = ref(false);
const mainCode = ref('HB-2026-001');

const ROUTE_MAP: Record<DimKey, string> = {
  POLICY: '/audit/control/policy',
  OBLIGATION: '/audit/compliance/obligation',
  HANDBOOK: '/audit/std/handbook',
  RISK: '/audit/risk/list',
  CONTROL: '/audit/control/list',
  RCM: '/audit/rcm/list'
};

const COLUMN_ORDER: DimKey[] = ['POLICY', 'OBLIGATION', 'HANDBOOK', 'RISK', 'CONTROL', 'RCM'];

const groupedOptions = computed(() => {
  const types: MainType[] = ['HANDBOOK', 'RISK', 'CONTROL', 'POLICY', 'OBLIGATION'];
  return types.map(t => ({
    label: MAIN_TYPE_MAP[t],
    type: 'group' as const,
    children: options.value
      .filter(o => o.mainType === t)
      .map(o => ({ label: `${o.mainCode} ${o.mainName}`, value: o.mainCode }))
  }));
});

async function loadOptions(): Promise<void> {
  options.value = await stdExtraApi.trace.options();
}

async function loadTrace(code: string): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    group.value = await stdExtraApi.trace.build(code);
  } catch (e) {
    err.value = errText(e);
    group.value = null;
  } finally {
    loading.value = false;
  }
}

async function loadAll(): Promise<void> {
  try {
    await loadOptions();
  } catch (e) {
    err.value = errText(e);
    toastError(e);
  }
  await loadTrace(mainCode.value);
}

onMounted(loadAll);

function switchMain(code: string): void {
  mainCode.value = code;
  loadTrace(code);
}

// ---------------- 链路 SVG ----------------

const COL_W = 170;
const COL_GAP = 20;
const ROW_H = 56;
const NODE_H = 40;
const SVG_W = COLUMN_ORDER.length * COL_W + (COLUMN_ORDER.length - 1) * COL_GAP;

const cols = computed<TraceNode[][]>(() => COLUMN_ORDER.map(k => (group.value ? group.value.columns[k] : [])));

const maxRows = computed(() => Math.max(1, ...cols.value.map(c => c.length)));
const svgH = computed(() => maxRows.value * ROW_H + 32);

function colX(col: number): number {
  return col * (COL_W + COL_GAP) + 5;
}

interface TracePos {
  col: number;
  row: number;
  node: TraceNode;
}

const positioned = computed<TracePos[][]>(() =>
  cols.value.map((nodes, col) => nodes.map((node, row) => ({ col, row, node })))
);

const links = computed(() => {
  const out: Array<{ x1: number; y1: number; x2: number; y2: number; linked: boolean }> = [];
  for (let c = 0; c < positioned.value.length - 1; c += 1) {
    const left = positioned.value[c];
    const right = positioned.value[c + 1];
    left.forEach(l => {
      right.forEach(r => {
        out.push({
          x1: colX(l.col) + COL_W - 10,
          y1: l.row * ROW_H + 24 + NODE_H / 2,
          x2: colX(r.col) + 10,
          y2: r.row * ROW_H + 24 + NODE_H / 2,
          linked: l.node.linked && r.node.linked
        });
      });
    });
  }
  return out;
});

function nodeX(pos: TracePos): number {
  return colX(pos.col);
}
function nodeY(pos: TracePos): number {
  return pos.row * ROW_H + 24;
}

// ---------------- 关联清单 ----------------

const relations = computed(() => {
  if (!group.value) return [];
  const list = group.value.relations;
  return onlyUnlinked.value ? list.filter(r => !r.linked) : list;
});

function drill(dim: DimKey): void {
  router.push(ROUTE_MAP[dim]);
}

function csvCell(v: unknown): string {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function timestamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

/** 导出当前筛选结果为带 BOM 的 CSV（Excel 可直接打开），真实触发浏览器下载 */
function exportList(): void {
  if (!group.value) {
    toastError('请先选择主对象');
    return;
  }
  const list = relations.value;
  if (!list.length) {
    toastError('当前筛选条件下没有可导出的关联记录');
    return;
  }
  try {
    const header = ['维度', '对象编号', '对象名称', '关联关系', '说明', '关联状态'];
    const lines = [header.join(',')];
    list.forEach(r => {
      lines.push(
        [DIMENSION_MAP[r.dimension], r.objectCode, r.objectName, r.relation, r.note, r.linked ? '已关联' : '未关联']
          .map(csvCell)
          .join(',')
      );
    });
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `六维关联清单_${group.value.mainCode}_${timestamp()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toastOk(`已导出 ${list.length} 条关联记录（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

const relationColumns = [
  {
    title: '维度',
    key: 'dimension',
    width: 120,
    render: (r: TraceRelation) =>
      h(NTag, { size: 'tiny', bordered: false, type: r.linked ? 'info' : 'warning' }, () => DIMENSION_MAP[r.dimension])
  },
  {
    title: '对象编号',
    key: 'objectCode',
    width: 150,
    render: (r: TraceRelation) => h('span', { class: 'mono' }, r.objectCode)
  },
  { title: '对象名称', key: 'objectName', minWidth: 180 },
  { title: '关联关系', key: 'relation', width: 120 },
  { title: '说明 / 置信度', key: 'note', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'ops',
    width: 96,
    render: (r: TraceRelation) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => drill(r.dimension) }, () => '查看')
  }
];
</script>

<template>
  <AuditPage title="六维贯通关联视图" desc="以主对象为中心贯通制度 / 合规义务 / 手册条目 / 风险 / 控制 / RCM 矩阵">
    <PageAiAdvice page-key="std/trace" />
    <!-- 20261227 L2-A：六维贯通关联视图为只读分析，不做假表单 -->
    <GapAReadonlyBadge
      block
      label="只读报表"
      reason="本页为标准六维贯通关联分析视图，按维度展示标准、制度、流程、风险、控制与底稿的关联关系，仅支持维度切换、筛选与下钻查看，不提供新增、编辑、删除等维护入口；页面无提交、关闭、作废等状态流转，故不存在二次确认场景。"
    />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NCheckbox v-model:checked="onlyUnlinked" size="small">仅看未关联</NCheckbox>
        <NButton size="small" @click="exportList">导出关联清单</NButton>
      </AuditFilterBar>
      <NSelect
        v-model:value="mainCode"
        size="small"
        :options="groupedOptions"
        class="w-320"
        @update:value="switchMain"
      />
      <NButton size="small" :loading="loading" @click="loadAll">刷新</NButton>
    </template>

    <PanelCard title="六维关联链路" :extra="group ? `${MAIN_TYPE_MAP[group.mainType]} · ${group.mainName}` : ''">
      <NSpin :show="loading">
        <div v-if="err" class="err">{{ err }}</div>
        <div v-else-if="group" class="trace-svg-wrap">
          <svg :viewBox="`0 0 ${SVG_W} ${svgH}`" class="trace-svg">
            <line
              v-for="(l, i) in links"
              :key="`ln-${i}`"
              :x1="l.x1"
              :y1="l.y1"
              :x2="l.x2"
              :y2="l.y2"
              class="trace-link"
              :class="{ off: !l.linked }"
            />
            <g v-for="col in positioned" :key="col[0]?.col ?? 'empty'">
              <g v-for="pos in col" :key="pos.node.code" class="trace-node" @click="drill(COLUMN_ORDER[pos.col])">
                <rect
                  :x="nodeX(pos)"
                  :y="nodeY(pos)"
                  :width="COL_W - 10"
                  :height="NODE_H"
                  class="node-rect"
                  :class="{ off: !pos.node.linked }"
                />
                <text :x="nodeX(pos) + 10" :y="nodeY(pos) + 16" class="node-code" :class="{ off: !pos.node.linked }">
                  {{ pos.node.code }}
                </text>
                <text :x="nodeX(pos) + 10" :y="nodeY(pos) + 31" class="node-name" :class="{ off: !pos.node.linked }">
                  {{ pos.node.name }}
                </text>
              </g>
            </g>
            <text
              v-for="(label, i) in COLUMN_ORDER"
              :key="label"
              :x="colX(i) + (COL_W - 10) / 2"
              y="15"
              class="col-title"
              text-anchor="middle"
            >
              {{ DIMENSION_MAP[label] }}
            </text>
          </svg>
        </div>
        <div v-else-if="!loading" class="empty-wrap">
          <NEmpty description="未找到贯通链路" size="small" />
        </div>
      </NSpin>
    </PanelCard>

    <PanelCard title="关联清单">
      <NDataTable
        class="dt"
        :columns="relationColumns"
        :data="relations"
        :bordered="false"
        size="small"
        :pagination="false"
        :row-key="(r: TraceRelation) => `${r.dimension}-${r.objectCode}`"
      >
        <template #empty>
          <NEmpty description="暂无关联记录" size="small" />
        </template>
      </NDataTable>
    </PanelCard>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  margin-bottom: 12px;
}
.w-320 {
  width: 320px;
}
.trace-svg-wrap {
  overflow-x: auto;
}
.trace-svg {
  width: 100%;
  min-width: 960px;
}
.trace-link {
  stroke: var(--pv-primary);
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.trace-link.off {
  stroke: var(--pv-border);
}
.trace-node {
  cursor: pointer;
}
.node-rect {
  fill: var(--pv-primary-softer);
  stroke: var(--pv-primary);
  stroke-width: 1;
  rx: 4;
}
.node-rect.off {
  fill: var(--pv-surface);
  stroke: var(--pv-border-soft);
}
.node-code {
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  fill: var(--pv-text);
}
.node-code.off {
  fill: var(--pv-muted);
}
.node-name {
  font-size: 11px;
  fill: var(--pv-text-2);
}
.node-name.off {
  fill: var(--pv-muted);
}
.col-title {
  font-size: 12px;
  font-weight: 600;
  fill: var(--pv-text-2);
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.empty-wrap {
  padding: 24px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
</style>
