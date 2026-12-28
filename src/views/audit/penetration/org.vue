<script setup lang="ts">
// 20261225-chenweihua：FE-W20-01 组织穿透（集团→板块→子公司→项目部多层级树 + 节点详情 + 穿透明细）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { penCoreApi } from '../api/pen-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { ORG_LEVEL_MAP, TRACE_STATUS_MAP } from '../demo/ext/pen-core';
import type { PenOrgNode, PenOrgTrace, TraceStatus } from '../demo/ext/pen-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import LightTag from '../components/LightTag.vue';
import { checkRange, downloadCsv, requireFields, uid, useDepthTrail } from '../demo/ext/depth-C09';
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
const traceAll = ref<PenOrgTrace[]>([]);
const selectedId = ref('');
const detail = ref<PenOrgNode | null>(null);
const detailLoading = ref(false);
const expanded = reactive<Set<string>>(new Set());
const query = reactive({ level: null as string | null, category: null as string | null, pageNum: 1, pageSize: 8 });

/** 穿透明细在前端内存态维护：按当前选中节点与类别筛选，分页仅作用于展示 */
const filteredTraces = computed<PenOrgTrace[]>(() =>
  traceAll.value.filter(
    t => (!selectedId.value || t.orgId === selectedId.value) && (!query.category || t.category === query.category)
  )
);
const traces = computed<PenOrgTrace[]>(() =>
  filteredTraces.value.slice((query.pageNum - 1) * query.pageSize, query.pageNum * query.pageSize)
);
const traceTotal = computed(() => filteredTraces.value.length);

const { trailMap, ensure: ensureTrail, log: logTrail } = useDepthTrail();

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

/** 按当前组织与类别导出穿透明细 CSV（基于当前筛选全量，非当前分页） */
function exportTraces(): void {
  const list = filteredTraces.value;
  if (!list.length) {
    toastError('当前筛选条件下没有可导出的穿透明细');
    return;
  }
  const count = downloadCsv(
    `组织穿透明细-${selected.value?.name || 'org'}-${new Date().toISOString().slice(0, 10)}.csv`,
    ['编号', '穿透主题', '摘要', '类别', '金额(万元)', '状态', '责任人', '日期'],
    list.map(t => [t.id, t.topic, t.summary, t.category, t.amountWan, TRACE_STATUS_MAP[t.status], t.ownerName, t.at])
  );
  toastOk(`已导出 ${count} 条穿透明细`);
}

/** 加载全量穿透明细到前端内存态（演示态增删改在本地进行，刷新复位） */
async function loadTraces(): Promise<void> {
  try {
    const page = await penCoreApi.org.tracePage({ pageNum: 1, pageSize: 500 });
    traceAll.value = page.rows || [];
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
}

// ---------------- 节点维护（前端内存态） ----------------

function findNode(nodes: OrgTreeNode[], id: string): OrgTreeNode | null {
  for (const n of nodes) {
    if (n.id === id) return n;
    const hit = findNode(n.children || [], id);
    if (hit) return hit;
  }
  return null;
}

function removeNodeRecursive(nodes: OrgTreeNode[], id: string): boolean {
  const idx = nodes.findIndex(n => n.id === id);
  if (idx >= 0) {
    nodes.splice(idx, 1);
    return true;
  }
  for (const n of nodes) {
    if (removeNodeRecursive(n.children || [], id)) return true;
  }
  return false;
}

const nodeModal = reactive({
  show: false,
  editId: '',
  saving: false,
  form: {
    name: '',
    code: '',
    level: '子公司' as PenOrgNode['level'],
    parentId: '',
    ownerName: '',
    riskCount: 0,
    issueCount: 0,
    rectifyRate: 0,
    scope: '',
    summary: ''
  }
});

const parentOptions = computed(() => {
  const out: Array<{ label: string; value: string }> = [];
  const walk = (nodes: OrgTreeNode[], depth: number): void => {
    nodes.forEach(n => {
      out.push({ label: `${'　'.repeat(depth)}${n.name}`, value: n.id });
      walk(n.children || [], depth + 1);
    });
  };
  walk(tree.value, 0);
  return out;
});

function openNodeCreate(parent?: PenOrgNode): void {
  nodeModal.editId = '';
  nodeModal.form = {
    name: '',
    code: `ORG-${Date.now().toString(36).toUpperCase()}`,
    level: '子公司',
    parentId: parent?.id || selectedId.value || '',
    ownerName: '',
    riskCount: 0,
    issueCount: 0,
    rectifyRate: 0,
    scope: '',
    summary: ''
  };
  nodeModal.show = true;
}

function openNodeEdit(node: PenOrgNode): void {
  nodeModal.editId = node.id;
  nodeModal.form = {
    name: node.name,
    code: node.code,
    level: node.level,
    parentId: node.parentId,
    ownerName: node.ownerName,
    riskCount: node.riskCount,
    issueCount: node.issueCount,
    rectifyRate: node.rectifyRate,
    scope: node.scope,
    summary: node.summary
  };
  nodeModal.show = true;
}

function submitNode(): void {
  const f = nodeModal.form;
  const errMsg = requireFields(f as unknown as Record<string, unknown>, [
    ['name', '节点名称'],
    ['code', '节点编号'],
    ['ownerName', '负责人']
  ]);
  if (errMsg) {
    toastError(errMsg);
    return;
  }
  const rangeErr = checkRange(f.rectifyRate, [0, 100], '整改率');
  if (rangeErr) {
    toastError(rangeErr);
    return;
  }
  nodeModal.saving = true;
  try {
    if (nodeModal.editId) {
      const target = findNode(tree.value, nodeModal.editId);
      if (!target) throw new Error('节点不存在或已被删除');
      Object.assign(target, { ...f });
      if (detail.value?.id === target.id) detail.value = target;
      logTrail(target.id, '编辑组织节点', `更新节点「${f.name}」基本信息与整改率`);
      toastOk('节点已更新（演示内存态）');
    } else {
      const node: OrgTreeNode = {
        id: uid('ORG'),
        ...f,
        lastAuditAt: new Date().toISOString().slice(0, 10),
        children: []
      };
      const parent = f.parentId ? findNode(tree.value, f.parentId) : null;
      if (parent) (parent.children ||= []).push(node);
      else tree.value.push(node);
      expanded.add(node.id);
      selectedId.value = node.id;
      detail.value = node;
      logTrail(node.id, '新增组织节点', `在「${parent?.name || '集团根节点'}」下新增节点「${f.name}」`);
      toastOk('节点已新增（演示内存态，刷新复位）');
    }
    nodeModal.show = false;
  } catch (e) {
    toastError(e);
  } finally {
    nodeModal.saving = false;
  }
}

function removeNode(node: PenOrgNode): void {
  const childNodes = (node as PenOrgNode & { children?: PenOrgNode[] }).children;
  if (childNodes?.length) {
    toastError('该节点下仍有子节点，请先删除或迁移子节点');
    return;
  }
  removeNodeRecursive(tree.value, node.id);
  logTrail(node.id, '删除组织节点', `删除节点「${node.name}」`);
  if (selectedId.value === node.id) {
    selectedId.value = tree.value[0]?.id || '';
    detail.value = tree.value[0] || null;
    if (selectedId.value) selectNode(selectedId.value);
  }
  toastOk('节点已删除（演示内存态）');
}

// ---------------- 穿透明细维护 ----------------

const TRACE_FLOW: Record<TraceStatus, TraceStatus | null> = {
  PENDING: 'CHECKING',
  CHECKING: 'RECTIFIED',
  RECTIFIED: 'CLOSED',
  CLOSED: null
};

const TRACE_NEXT_LABEL: Record<TraceStatus, string> = {
  PENDING: '开始核查',
  CHECKING: '核查完成·整改',
  RECTIFIED: '复核销号',
  CLOSED: '已销号'
};

const traceModal = reactive({
  show: false,
  editId: '',
  saving: false,
  form: {
    topic: '',
    category: '资金活动',
    amountWan: 0,
    status: 'PENDING' as TraceStatus,
    ownerName: '',
    at: new Date().toISOString().slice(0, 10),
    summary: '',
    orgId: ''
  }
});

function openTraceCreate(): void {
  traceModal.editId = '';
  traceModal.form = {
    topic: '',
    category: query.category || '资金活动',
    amountWan: 0,
    status: 'PENDING',
    ownerName: selected.value?.ownerName || '',
    at: new Date().toISOString().slice(0, 10),
    summary: '',
    orgId: selectedId.value
  };
  traceModal.show = true;
}

function openTraceEdit(t: PenOrgTrace): void {
  traceModal.editId = t.id;
  traceModal.form = {
    topic: t.topic,
    category: t.category,
    amountWan: t.amountWan,
    status: t.status,
    ownerName: t.ownerName,
    at: t.at,
    summary: t.summary,
    orgId: t.orgId
  };
  traceModal.show = true;
}

function submitTrace(): void {
  const f = traceModal.form;
  const errMsg = requireFields(f as unknown as Record<string, unknown>, [
    ['topic', '穿透主题'],
    ['category', '穿透类别'],
    ['ownerName', '责任人'],
    ['at', '日期']
  ]);
  if (errMsg) {
    toastError(errMsg);
    return;
  }
  if (typeof f.amountWan !== 'number' || f.amountWan < 0) {
    toastError('金额需为不小于 0 的数字');
    return;
  }
  traceModal.saving = true;
  try {
    if (traceModal.editId) {
      const target = traceAll.value.find(t => t.id === traceModal.editId);
      if (!target) throw new Error('明细不存在或已被删除');
      Object.assign(target, { ...f });
      logTrail(target.id, '编辑穿透明细', `更新「${f.topic}」`);
      toastOk('明细已更新（演示内存态）');
    } else {
      const item: PenOrgTrace = { id: uid('TRC'), ...f };
      traceAll.value.unshift(item);
      logTrail(item.id, '登记穿透明细', `新增「${item.topic}」，金额 ${item.amountWan} 万元`);
      toastOk('明细已登记（演示内存态，刷新复位）');
    }
    traceModal.show = false;
    query.pageNum = 1;
  } catch (e) {
    toastError(e);
  } finally {
    traceModal.saving = false;
  }
}

function removeTrace(t: PenOrgTrace): void {
  const idx = traceAll.value.findIndex(x => x.id === t.id);
  if (idx >= 0) traceAll.value.splice(idx, 1);
  logTrail(t.id, '删除穿透明细', `删除「${t.topic}」`);
  toastOk('明细已删除（演示内存态）');
}

function advanceTrace(t: PenOrgTrace): void {
  const next = TRACE_FLOW[t.status];
  if (!next) {
    toastError('该明细已销号关闭，不可继续流转');
    return;
  }
  const prev = t.status;
  t.status = next;
  logTrail(t.id, '状态流转', `${TRACE_STATUS_MAP[prev]} → ${TRACE_STATUS_MAP[next]}`);
  toastOk(`已流转为「${TRACE_STATUS_MAP[next]}」`);
}

function ensureTraceTrail(t: PenOrgTrace): void {
  if (!ensureTrail(t.id).length) {
    logTrail(t.id, '明细登记', `登记于 ${t.at}，责任人 ${t.ownerName}`);
  }
}

function ensureNodeTrail(n: PenOrgNode): void {
  if (!ensureTrail(n.id).length) {
    logTrail(n.id, '节点建档', `层级 ${ORG_LEVEL_MAP[n.level]}，负责人 ${n.ownerName}`);
  }
}

function openNodeDrawer(node: PenOrgNode): void {
  ensureNodeTrail(node);
  openDrawer(node);
}

function openTraceDrawerEx(t: PenOrgTrace): void {
  ensureTraceTrail(t);
  openTraceDrawer(t);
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
        h('button', { class: 'link', type: 'button', onClick: () => openTraceDrawerEx(t) }, () => t.topic),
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
  { title: '日期', key: 'at', width: 110 },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    fixed: 'right' as const,
    render: (t: PenOrgTrace) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            disabled: t.status === 'CLOSED',
            onClick: () => advanceTrace(t)
          },
          () => TRACE_NEXT_LABEL[t.status]
        ),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraceEdit(t) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeTrace(t) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除穿透明细「${t.topic}」？删除后不可恢复（演示内存态）。`
          }
        )
      ])
  }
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
            <NButton size="tiny" type="primary" ghost @click="openNodeCreate()">新增节点</NButton>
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
              <div class="card-actions">
                <NButton size="small" @click="openNodeDrawer(selected)">查看节点详情</NButton>
                <NButton size="small" type="primary" ghost @click="openNodeEdit(selected)">编辑节点</NButton>
                <NButton size="small" type="primary" ghost @click="openNodeCreate(selected)">新增下级</NButton>
              </div>
            </NSpin>
          </PanelCard>

          <PanelCard title="穿透明细台账">
            <template #extra>
              <span class="pc-note">共 {{ traceTotal }} 条</span>
              <NButton size="tiny" type="primary" ghost @click="openTraceCreate">新增明细</NButton>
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
                <NEmpty description="暂无穿透明细，可点击右上角新增" size="small">
                  <NButton size="tiny" type="primary" @click="openTraceCreate">新增明细</NButton>
                </NEmpty>
              </template>
            </NDataTable>
            <div class="pager">
              <span class="pager-text">共 {{ traceTotal }} 条</span>
              <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
              <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
              <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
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
          <div class="d-block">
            <label>流转与维护轨迹</label>
            <ul v-if="trailMap.get(drawer.node.id)?.length" class="trail-list">
              <li v-for="t in trailMap.get(drawer.node.id)" :key="t.id" class="trail-item">
                <div class="trail-head">
                  <span class="trail-action">{{ t.action }}</span>
                  <span class="trail-meta">{{ t.at }} · {{ t.operator }}</span>
                </div>
                <p v-if="t.detail" class="trail-detail">{{ t.detail }}</p>
              </li>
            </ul>
            <NEmpty v-else description="暂无维护轨迹" size="small" />
          </div>
          <template #footer>
            <div class="drawer-footer">
              <NButton size="small" @click="drawer.show = false">关闭</NButton>
              <NButton size="small" type="primary" ghost @click="openNodeCreate(drawer.node)">新增下级</NButton>
              <NButton size="small" type="primary" @click="openNodeEdit(drawer.node)">编辑节点</NButton>
              <NPopconfirm @positive-click="removeNode(drawer.node)">
                <template #trigger>
                  <NButton size="small" type="error" ghost>删除节点</NButton>
                </template>
                确认删除节点「{{ drawer.node.name }}」？其下若有子节点将被阻止。
              </NPopconfirm>
            </div>
          </template>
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
          <div class="d-block">
            <label>流转与处理轨迹</label>
            <ul v-if="trailMap.get(drawer.trace.id)?.length" class="trail-list">
              <li v-for="t in trailMap.get(drawer.trace.id)" :key="t.id" class="trail-item">
                <div class="trail-head">
                  <span class="trail-action">{{ t.action }}</span>
                  <span class="trail-meta">{{ t.at }} · {{ t.operator }}</span>
                </div>
                <p v-if="t.detail" class="trail-detail">{{ t.detail }}</p>
              </li>
            </ul>
            <NEmpty v-else description="暂无处理轨迹" size="small" />
          </div>
          <template #footer>
            <div class="drawer-footer">
              <NButton size="small" @click="drawer.show = false">关闭</NButton>
              <NButton
                size="small"
                type="warning"
                ghost
                :disabled="drawer.trace.status === 'CLOSED'"
                @click="advanceTrace(drawer.trace)"
              >
                {{ TRACE_NEXT_LABEL[drawer.trace.status] }}
              </NButton>
              <NButton size="small" type="primary" @click="openTraceEdit(drawer.trace)">编辑</NButton>
              <NPopconfirm
                @positive-click="
                  removeTrace(drawer.trace);
                  drawer.show = false;
                "
              >
                <template #trigger>
                  <NButton size="small" type="error" ghost>删除</NButton>
                </template>
                确认删除该穿透明细？
              </NPopconfirm>
            </div>
          </template>
        </NDrawerContent>
      </NDrawer>

      <!-- 组织节点新增/编辑 -->
      <NDrawer v-model:show="nodeModal.show" :width="560" placement="right">
        <NDrawerContent :title="nodeModal.editId ? '编辑组织节点' : '新增组织节点'" closable>
          <NForm label-placement="left" label-width="92" size="small">
            <NFormItem label="节点名称" required>
              <NInput v-model:value="nodeModal.form.name" placeholder="如：华南区域总部" />
            </NFormItem>
            <NFormItem label="节点编号" required>
              <NInput v-model:value="nodeModal.form.code" />
            </NFormItem>
            <NFormItem label="层级" required>
              <NSelect v-model:value="nodeModal.form.level" :options="LEVEL_OPTIONS" />
            </NFormItem>
            <NFormItem label="上级节点">
              <NSelect
                v-model:value="nodeModal.form.parentId"
                clearable
                :options="parentOptions"
                placeholder="不选则为集团根节点"
              />
            </NFormItem>
            <NFormItem label="负责人" required>
              <NInput v-model:value="nodeModal.form.ownerName" />
            </NFormItem>
            <NFormItem label="风险项数">
              <NInputNumber v-model:value="nodeModal.form.riskCount" :min="0" class="full-w" />
            </NFormItem>
            <NFormItem label="问题线索数">
              <NInputNumber v-model:value="nodeModal.form.issueCount" :min="0" class="full-w" />
            </NFormItem>
            <NFormItem label="整改率(%)">
              <NInputNumber v-model:value="nodeModal.form.rectifyRate" :min="0" :max="100" class="full-w" />
            </NFormItem>
            <NFormItem label="穿透范围">
              <NInput v-model:value="nodeModal.form.scope" type="textarea" :rows="2" />
            </NFormItem>
            <NFormItem label="节点说明">
              <NInput v-model:value="nodeModal.form.summary" type="textarea" :rows="3" />
            </NFormItem>
          </NForm>
          <template #footer>
            <div class="drawer-footer">
              <NButton size="small" @click="nodeModal.show = false">取消</NButton>
              <NButton size="small" type="primary" :loading="nodeModal.saving" @click="submitNode">保存</NButton>
            </div>
          </template>
        </NDrawerContent>
      </NDrawer>

      <!-- 穿透明细新增/编辑 -->
      <NDrawer v-model:show="traceModal.show" :width="560" placement="right">
        <NDrawerContent :title="traceModal.editId ? '编辑穿透明细' : '登记穿透明细'" closable>
          <NForm label-placement="left" label-width="92" size="small">
            <NFormItem label="穿透主题" required>
              <NInput v-model:value="traceModal.form.topic" placeholder="如：资金拆借穿透核查" />
            </NFormItem>
            <NFormItem label="穿透类别" required>
              <NSelect v-model:value="traceModal.form.category" :options="CATEGORY_OPTIONS" />
            </NFormItem>
            <NFormItem label="所属节点">
              <NSelect v-model:value="traceModal.form.orgId" clearable :options="parentOptions" />
            </NFormItem>
            <NFormItem label="金额(万元)">
              <NInputNumber v-model:value="traceModal.form.amountWan" :min="0" :precision="2" class="full-w" />
            </NFormItem>
            <NFormItem label="状态">
              <NSelect
                v-model:value="traceModal.form.status"
                :options="
                  (Object.keys(TRACE_STATUS_MAP) as TraceStatus[]).map(k => ({ label: TRACE_STATUS_MAP[k], value: k }))
                "
              />
            </NFormItem>
            <NFormItem label="责任人" required>
              <NInput v-model:value="traceModal.form.ownerName" />
            </NFormItem>
            <NFormItem label="日期" required>
              <NInput v-model:value="traceModal.form.at" placeholder="YYYY-MM-DD" />
            </NFormItem>
            <NFormItem label="线索说明">
              <NInput v-model:value="traceModal.form.summary" type="textarea" :rows="3" />
            </NFormItem>
          </NForm>
          <template #footer>
            <div class="drawer-footer">
              <NButton size="small" @click="traceModal.show = false">取消</NButton>
              <NButton size="small" type="primary" :loading="traceModal.saving" @click="submitTrace">保存</NButton>
            </div>
          </template>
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
.card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.drawer-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
.full-w {
  width: 100%;
}
.trail-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.trail-item {
  position: relative;
  padding: 8px 10px;
  background: var(--pv-fill);
  border-radius: 0 var(--pv-radius-sm) var(--pv-radius-sm) 0;
}
.trail-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}
.trail-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trail-meta {
  color: var(--pv-muted);
  font-size: 11px;
  white-space: nowrap;
}
.trail-detail {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.5;
}
.ops {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
</style>
