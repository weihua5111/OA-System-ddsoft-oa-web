<script setup lang="ts">
// 20261225-chenweihua：FE-W20-01 组织穿透（集团→板块→子公司→项目部多层级树 + 节点详情 + 穿透明细）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { penCoreApi } from '../api/pen-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { ORG_LEVEL_MAP, TRACE_STATUS_MAP } from '../demo/ext/pen-core';
import type { PenOrgNode, PenOrgTrace, TraceStatus } from '../demo/ext/pen-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import LightTag from '../components/LightTag.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditPenOrg' });

interface FlatNode {
  node: PenOrgNode;
  depth: number;
  children: PenOrgNode[];
}

// 类型适配：接口静态类型把 children 声明为 PenOrgNode[]，运行时为递归树；本地补递归结构以通过遍历类型检查。
type OrgTreeNode = PenOrgNode & { children?: OrgTreeNode[] };

const loading = ref(false);
const err = ref('');
const tree = ref<OrgTreeNode[]>([]);
const traces = ref<PenOrgTrace[]>([]);
const traceTotal = ref(0);
const selectedId = ref('');
const detail = ref<PenOrgNode | null>(null);
const detailLoading = ref(false);
const expanded = reactive<Set<string>>(new Set());
const query = reactive({ level: null as string | null, category: null as string | null, pageNum: 1, pageSize: 8 });

const flat = computed<FlatNode[]>(() => {
  const out: FlatNode[] = [];
  const walk = (nodes: OrgTreeNode[], depth: number): void => {
    nodes.forEach(n => {
      out.push({ node: n, depth, children: n.children || [] });
      if (expanded.has(n.id)) walk(n.children || [], depth + 1);
    });
  };
  walk(tree.value, 0);
  return out;
});

const kpi = computed(() => {
  const all: PenOrgNode[] = [];
  const walk = (nodes: OrgTreeNode[]): void => {
    nodes.forEach(n => {
      all.push(n);
      walk(n.children || []);
    });
  };
  walk(tree.value);
  const risks = all.reduce((s, n) => s + n.riskCount, 0);
  const issues = all.reduce((s, n) => s + n.issueCount, 0);
  const rectify = all.length ? Math.round(all.reduce((s, n) => s + n.rectifyRate, 0) / all.length) : 0;
  return { nodes: all.length, risks, issues, rectify };
});

const selected = computed<PenOrgNode | null>(() => detail.value);

const CATEGORY_OPTIONS = [
  { label: '资金活动', value: '资金活动' },
  { label: '工程分包', value: '工程分包' },
  { label: '担保抵押', value: '担保抵押' },
  { label: '采购管理', value: '采购管理' },
  { label: '资产管理', value: '资产管理' },
  { label: '合同履约', value: '合同履约' },
  { label: '合规', value: '合规' }
];

const LEVEL_OPTIONS = [
  { label: '集团', value: '集团' },
  { label: '板块', value: '板块' },
  { label: '子公司', value: '子公司' },
  { label: '项目部', value: '项目部' }
];

function statusTagType(s: TraceStatus): 'warning' | 'info' | 'success' | 'default' {
  if (s === 'PENDING') return 'warning';
  if (s === 'CHECKING') return 'info';
  if (s === 'RECTIFIED') return 'success';
  return 'default';
}

async function loadTree(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    tree.value = await penCoreApi.org.tree(query.level);
    const allIds: string[] = [];
    const collect = (nodes: OrgTreeNode[]): void => {
      nodes.forEach(n => {
        allIds.push(n.id);
        collect(n.children || []);
      });
    };
    collect(tree.value);
    allIds.forEach(id => expanded.add(id));
    const stillExists = selectedId.value && allIds.includes(selectedId.value);
    if ((!selectedId.value || !stillExists) && tree.value.length) {
      selectedId.value = tree.value[0].id;
      await loadDetail(selectedId.value);
    }
    await loadTraces();
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

async function loadDetail(id: string): Promise<void> {
  detailLoading.value = true;
  try {
    detail.value = await penCoreApi.org.detail(id);
  } catch (e) {
    toastError(e);
  } finally {
    detailLoading.value = false;
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 按当前组织与类别导出穿透明细 CSV（最多 500 条） */
async function exportTraces(): Promise<void> {
  try {
    const page = await penCoreApi.org.tracePage({
      orgId: selectedId.value || undefined,
      category: query.category || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的穿透明细');
      return;
    }
    const lines = [
      ['编号', '穿透主题', '摘要', '类别', '金额(万元)', '状态', '责任人', '日期'].map(csvCell).join(','),
      ...list.map(t =>
        [t.id, t.topic, t.summary, t.category, t.amountWan, TRACE_STATUS_MAP[t.status], t.ownerName, t.at]
          .map(csvCell)
          .join(',')
      )
    ];
    const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `组织穿透明细-${selected.value?.name || 'org'}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toastOk(`已导出 ${list.length} 条穿透明细`);
  } catch (e) {
    toastError(e);
  }
}

async function loadTraces(): Promise<void> {
  try {
    const page = await penCoreApi.org.tracePage({
      orgId: selectedId.value || undefined,
      category: query.category || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    traces.value = page.rows;
    traceTotal.value = page.total;
  } catch (e) {
    err.value = errText(e);
  }
}

async function selectNode(id: string): Promise<void> {
  selectedId.value = id;
  await loadDetail(id);
  query.pageNum = 1;
  await loadTraces();
}

function toggle(id: string): void {
  if (expanded.has(id)) expanded.delete(id);
  else expanded.add(id);
}

function onLevelChange(): void {
  query.pageNum = 1;
  loadTree();
}

function onCategoryChange(): void {
  query.pageNum = 1;
  loadTraces();
}

const pageCount = computed(() => Math.max(1, Math.ceil(traceTotal.value / query.pageSize)));

const drawer = reactive({ show: false, node: null as PenOrgNode | null, trace: null as PenOrgTrace | null });

function openDrawer(node: PenOrgNode): void {
  drawer.node = node;
  drawer.trace = null;
  drawer.show = true;
}

function openTraceDrawer(t: PenOrgTrace): void {
  drawer.trace = t;
  drawer.node = null;
  drawer.show = true;
}

const traceColumns = [
  { title: '编号', key: 'id', width: 130, render: (t: PenOrgTrace) => h('span', { class: 'mono' }, t.id) },
  {
    title: '穿透主题',
    key: 'topic',
    minWidth: 240,
    render: (t: PenOrgTrace) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openTraceDrawer(t) }, () => t.topic),
        h('div', { class: 'sub-text', title: t.summary }, t.summary)
      ])
  },
  { title: '类别', key: 'category', width: 110 },
  {
    title: '金额(万元)',
    key: 'amountWan',
    width: 120,
    align: 'right' as const,
    render: (t: PenOrgTrace) => h('span', { class: 'num' }, t.amountWan.toLocaleString())
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (t: PenOrgTrace) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(t.status) }, () => TRACE_STATUS_MAP[t.status])
  },
  { title: '日期', key: 'at', width: 110 }
];

onMounted(loadTree);
</script>

<template>
  <AuditPage title="组织穿透" desc="集团 → 板块 → 二级单位 → 项目部多层级穿透，节点风险/问题数徽标与穿透明细台账">
    <PageAiAdvice page-key="penetration/org" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.level"
          size="small"
          clearable
          class="f-level"
          placeholder="层级筛选"
          :options="LEVEL_OPTIONS"
          @update:value="onLevelChange"
        />
      </AuditFilterBar>
      <AuditFilterBar>
        <NSelect
          v-model:value="query.category"
          size="small"
          clearable
          class="f-category"
          placeholder="穿透类别"
          :options="CATEGORY_OPTIONS"
          @update:value="onCategoryChange"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="loadTree">刷新</NButton>
    </template>

    <NSpin :show="loading">
      <div class="kpi">
        <div class="stat-card">
          <span class="stat-num">{{ kpi.nodes }}</span>
          <span class="stat-label">穿透节点</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.risks }}</span>
          <span class="stat-label">风险项</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.issues }}</span>
          <span class="stat-label">问题线索</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.rectify }}%</span>
          <span class="stat-label">平均整改率</span>
        </div>
      </div>

      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div class="layout">
        <PanelCard title="组织穿透树">
          <template #extra>
            <span class="pc-note">{{ flat.length }} 个节点 · 点击展开或选中查看</span>
          </template>
          <div class="tree" role="tree" aria-label="组织穿透树">
            <button
              v-for="f in flat"
              :key="f.node.id"
              type="button"
              role="treeitem"
              class="tree-row"
              :class="{ on: selectedId === f.node.id }"
              :style="{ paddingLeft: `${10 + f.depth * 18}px` }"
              @click="selectNode(f.node.id)"
            >
              <span v-if="f.children.length" class="tree-toggle" @click.stop="toggle(f.node.id)">
                {{ expanded.has(f.node.id) ? '−' : '+' }}
              </span>
              <span v-else class="tree-toggle ghost" />
              <LightTag :tone="f.node.level === '集团' ? 'info' : 'neutral'" :text="ORG_LEVEL_MAP[f.node.level]" />
              <span class="tree-name">{{ f.node.name }}</span>
              <span class="tree-badge">风险 {{ f.node.riskCount }}</span>
              <span class="tree-badge mute">问题 {{ f.node.issueCount }}</span>
            </button>
            <div v-if="!flat.length"><NEmpty description="暂无穿透节点" size="small" /></div>
          </div>
        </PanelCard>

        <div class="col">
          <PanelCard v-if="selected" :title="selected.name">
            <template #extra>
              <span class="pc-note">{{ selected.scope }}</span>
            </template>
            <NSpin :show="detailLoading">
              <div class="d-grid">
                <div>
                  <label>负责人</label>
                  {{ selected.ownerName }}
                </div>
                <div>
                  <label>最近审计</label>
                  {{ selected.lastAuditAt }}
                </div>
                <div>
                  <label>风险项</label>
                  {{ selected.riskCount }}
                </div>
                <div>
                  <label>问题线索</label>
                  {{ selected.issueCount }}
                </div>
              </div>
              <div class="bar-row">
                <div class="bar-head">
                  <span>整改率</span>
                  <span class="bar-val">{{ selected.rectifyRate }}%</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" :style="{ width: `${selected.rectifyRate}%` }" />
                </div>
              </div>
              <p class="summary">{{ selected.summary }}</p>
              <NButton size="small" @click="openDrawer(selected)">查看节点详情</NButton>
            </NSpin>
          </PanelCard>

          <PanelCard title="穿透明细台账">
            <template #extra>
              <span class="pc-note">共 {{ traceTotal }} 条</span>
              <NButton size="tiny" ghost type="primary" @click="exportTraces">导出 CSV</NButton>
            </template>
            <NDataTable
              class="dt"
              :columns="traceColumns"
              :data="traces"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: PenOrgTrace) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无穿透明细" size="small" />
              </template>
            </NDataTable>
            <div class="pager">
              <span class="pager-text">共 {{ traceTotal }} 条</span>
              <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), loadTraces())">
                上一页
              </NButton>
              <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
              <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), loadTraces())">
                下一页
              </NButton>
            </div>
          </PanelCard>
        </div>
      </div>

      <NDrawer v-model:show="drawer.show" :width="560" placement="right">
        <NDrawerContent v-if="drawer.node" :title="drawer.node.name" closable>
          <div class="d-grid">
            <div>
              <label>层级</label>
              {{ ORG_LEVEL_MAP[drawer.node.level] }}
            </div>
            <div>
              <label>负责人</label>
              {{ drawer.node.ownerName }}
            </div>
            <div>
              <label>最近审计</label>
              {{ drawer.node.lastAuditAt }}
            </div>
            <div>
              <label>风险项</label>
              {{ drawer.node.riskCount }}
            </div>
            <div>
              <label>问题线索</label>
              {{ drawer.node.issueCount }}
            </div>
            <div>
              <label>整改率</label>
              {{ drawer.node.rectifyRate }}%
            </div>
          </div>
          <div class="d-block">
            <label>穿透范围</label>
            <p>{{ drawer.node.scope }}</p>
          </div>
          <div class="d-block">
            <label>节点说明</label>
            <p>{{ drawer.node.summary }}</p>
          </div>
        </NDrawerContent>
        <NDrawerContent v-else-if="drawer.trace" :title="drawer.trace.topic" closable>
          <div class="d-grid">
            <div>
              <label>编号</label>
              {{ drawer.trace.id }}
            </div>
            <div>
              <label>类别</label>
              {{ drawer.trace.category }}
            </div>
            <div>
              <label>金额(万元)</label>
              {{ drawer.trace.amountWan.toLocaleString() }}
            </div>
            <div>
              <label>责任人</label>
              {{ drawer.trace.ownerName }}
            </div>
            <div>
              <label>状态</label>
              {{ TRACE_STATUS_MAP[drawer.trace.status] }}
            </div>
            <div>
              <label>日期</label>
              {{ drawer.trace.at }}
            </div>
          </div>
          <div class="d-block">
            <label>线索说明</label>
            <p>{{ drawer.trace.summary }}</p>
          </div>
        </NDrawerContent>
      </NDrawer>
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
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.col > .pc {
  flex: 1 1 0;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.f-level {
  width: 150px;
}
.f-category {
  width: 160px;
}
.pc-note {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.tree {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.tree-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
  padding: 8px 12px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.tree-row:hover {
  background: var(--pv-fill);
}
.tree-row.on {
  background: var(--pv-primary-soft);
}
.tree-toggle {
  flex: 0 0 16px;
  width: 16px;
  text-align: center;
  font-size: 12px;
  color: var(--pv-muted);
}
.tree-toggle.ghost {
  visibility: hidden;
}
.tree-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.tree-badge {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-text-2);
  white-space: nowrap;
}
.tree-badge.mute {
  color: var(--pv-muted);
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
.bar-row {
  margin: 8px 0 12px;
}
.bar-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--pv-text-2);
  margin-bottom: 4px;
}
.bar-val {
  font-variant-numeric: tabular-nums;
}
.bar-track {
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color));
}
.summary {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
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
  max-width: 280px;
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
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
