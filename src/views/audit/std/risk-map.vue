<script setup lang="ts">
// 20261225-chenweihua：FE-W26-02 四级风险地图。
// 左侧层级树（来源 / 状态 / 业务落点 / 关键词筛选）+ 右侧表格 / 树表双视图；
// 详情抽屉含「纳入风险库」按钮与结果回显；新增 / 编辑 / 移动 / 启停 / 删除 / 批量纳入风险库。
// 数据出口：stdApi.riskMap（契约 w26-std.md §3）。
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C03';
import { stdApi } from '../api/std-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  RISK_MAP_STATUS_MAP,
  RISK_MAP_STATUS_OPTIONS,
  RISK_SOURCE_MAP,
  RISK_SOURCE_OPTIONS,
  riskMapStatusTagType
} from '../constants/std';
import type { BizDomainNode, RiskMapCmd, RiskMapNode, RiskMapStatus, RiskMapTreeQuery } from '../types/std';
import { c03Csv } from '../demo/ext/depth-C03';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const loading = ref(true);
const err = ref('');
const tree = ref<RiskMapNode[]>([]);
const bizTree = ref<BizDomainNode[]>([]);
const selectedId = ref('');
const expanded = ref<Set<string>>(new Set());
const viewMode = ref<'table' | 'tree'>('table');
const query = reactive({
  sourceType: null as string | null,
  status: null as string | null,
  bizNodeId: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 20
});

const index = computed(() => {
  const m = new Map<string, RiskMapNode>();
  const walk = (nodes: RiskMapNode[]): void => {
    nodes.forEach(n => {
      m.set(n.id, n);
      walk(n.children);
    });
  };
  walk(tree.value);
  return m;
});

const bizIndex = computed(() => {
  const m = new Map<string, string>();
  const walk = (nodes: BizDomainNode[]): void => {
    nodes.forEach(n => {
      m.set(n.id, n.name);
      walk(n.children);
    });
  };
  walk(bizTree.value);
  return m;
});

const bizOptions = computed(() => {
  const out: Array<{ label: string; value: string }> = [];
  const walk = (nodes: BizDomainNode[], depth: number): void => {
    nodes.forEach(n => {
      out.push({ label: `${'　'.repeat(depth)}${n.name}`, value: n.id });
      walk(n.children, depth + 1);
    });
  };
  walk(bizTree.value, 0);
  return out;
});

/** 表格视图：扁平化全部命中节点，客户端分页（208+ 节点量级下避免全量渲染） */
const flatRows = computed(() => {
  const out: RiskMapNode[] = [];
  const walk = (nodes: RiskMapNode[]): void => {
    nodes.forEach(n => {
      out.push(n);
      walk(n.children);
    });
  };
  walk(tree.value);
  return out;
});

const pagedRows = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return flatRows.value.slice(start, start + query.pageSize);
});

const pageCount = computed(() => Math.max(1, Math.ceil(flatRows.value.length / query.pageSize)));

/** 树表视图：仅渲染展开节点 */
const visible = computed<Array<{ node: RiskMapNode; depth: number }>>(() => {
  const out: Array<{ node: RiskMapNode; depth: number }> = [];
  const walk = (nodes: RiskMapNode[], depth: number): void => {
    nodes.forEach(n => {
      out.push({ node: n, depth });
      if (expanded.value.has(n.id)) walk(n.children, depth + 1);
    });
  };
  walk(tree.value, 0);
  return out;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const q: RiskMapTreeQuery = {
      sourceType: query.sourceType || undefined,
      status: query.status || undefined,
      bizNodeId: query.bizNodeId || undefined,
      keyword: query.keyword.trim() || undefined
    };
    tree.value = await stdApi.riskMap.tree(q);
    if (query.keyword.trim()) {
      const ids = new Set<string>();
      const collect = (nodes: RiskMapNode[]): void => {
        nodes.forEach(n => {
          if (n.children.length) {
            ids.add(n.id);
            collect(n.children);
          }
        });
      };
      collect(tree.value);
      expanded.value = ids;
    }
  } catch (e) {
    err.value = errText(e);
    tree.value = [];
  } finally {
    loading.value = false;
  }
}

async function loadBizTree(): Promise<void> {
  bizTree.value = await stdApi.bizDomain.tree();
}

onMounted(async () => {
  await Promise.all([load(), loadBizTree()]);
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.sourceType = null;
  query.status = null;
  query.bizNodeId = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

function toggleExpand(id: string): void {
  const next = new Set(expanded.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  expanded.value = next;
}

// ---------------- 详情抽屉 / 纳入风险库 ----------------

const detail = reactive({ show: false, node: null as RiskMapNode | null, syncing: false, syncMsg: '' });

function bizName(id?: string | null): string {
  return id ? bizIndex.value.get(id) || '-' : '-';
}

async function openDetail(node: RiskMapNode): Promise<void> {
  detail.node = node;
  detail.syncMsg = '';
  detail.show = true;
}

async function syncToRisk(): Promise<void> {
  if (!detail.node) return;
  detail.syncing = true;
  try {
    const r = await stdApi.riskMap.syncToRisk(detail.node.id);
    detail.node = { ...detail.node, riskId: r.riskId };
    detail.syncMsg = r.created ? `已纳入风险库，风险编号 ${r.riskCode}` : `已关联既有风险 ${r.riskCode}`;
    toastOk(r.created ? '已纳入风险库' : '已关联既有风险');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    detail.syncing = false;
  }
}

async function batchSync(): Promise<void> {
  try {
    const r = await stdApi.riskMap.batchSync();
    toastOk(`成功纳入 ${r.success} 条，跳过 ${r.skipped} 条（共 ${r.total} 条）`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  parentName: '',
  form: {
    code: '',
    name: '',
    sourceType: 'OTHER' as RiskMapCmd['sourceType'],
    sourceRaw: '',
    bizNodeId: null as string | null,
    description: '',
    remark: '',
    sort: 1
  },
  saving: false
});

function openCreateChild(): void {
  const p = index.value.get(selectedId.value);
  if (p && p.level >= 4) {
    toastError('风险地图层级最多 4 级，当前已是末级');
    return;
  }
  modal.mode = 'create';
  modal.parentName = p ? p.name : '（根节点）';
  modal.form = {
    code: '',
    name: '',
    sourceType: 'OTHER',
    sourceRaw: '',
    bizNodeId: null,
    description: '',
    remark: '',
    sort: (p?.children.length || 0) + 1
  };
  modal.show = true;
}

/** 导出风险地图完整树（扁平，不受折叠影响） */
function exportMap(): void {
  const out: RiskMapNode[] = [];
  const walk = (nodes: RiskMapNode[]): void => {
    nodes.forEach(n => {
      out.push(n);
      walk(n.children || []);
    });
  };
  walk(tree.value);
  if (!out.length) {
    toastError('当前没有可导出的风险地图节点');
    return;
  }
  c03Csv(
    '风险地图',
    ['节点编码', '节点名称', '层级', '排序', '来源类型', '来源原文', '状态', '已纳入风险ID', '描述', '备注'],
    out.map(n => [
      n.code,
      n.name,
      n.level,
      n.sort,
      RISK_SOURCE_MAP[n.sourceType] || n.sourceType,
      n.sourceRaw || '',
      RISK_MAP_STATUS_MAP[n.status] || n.status,
      n.riskId || '',
      n.description || '',
      n.remark || ''
    ])
  );
  toastOk(`已导出 ${out.length} 个风险地图节点`);
}

function openEdit(): void {
  const n = index.value.get(selectedId.value);
  if (!n) return;
  modal.mode = 'edit';
  modal.parentName = n.parentId === '0' ? '（根节点）' : index.value.get(n.parentId)?.name || '-';
  modal.form = {
    code: n.code,
    name: n.name,
    sourceType: n.sourceType,
    sourceRaw: n.sourceRaw || '',
    bizNodeId: n.bizNodeId ?? null,
    description: n.description || '',
    remark: n.remark || '',
    sort: n.sort
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写风险名称');
    return;
  }
  modal.saving = true;
  try {
    const cmd: RiskMapCmd = {
      name: f.name.trim(),
      code: f.code.trim() || undefined,
      sourceType: f.sourceType || 'OTHER',
      sourceRaw: f.sourceRaw,
      bizNodeId: f.bizNodeId || null,
      description: f.description,
      remark: f.remark,
      sort: Number(f.sort) || 0
    };
    if (modal.mode === 'create') {
      cmd.parentId = selectedId.value || '0';
      const id = await stdApi.riskMap.create(cmd);
      modal.show = false;
      toastOk('已新增风险节点');
      await load();
      selectedId.value = id;
    } else if (selectedId.value) {
      await stdApi.riskMap.update(selectedId.value, cmd);
      modal.show = false;
      toastOk('已保存');
      await load();
    }
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 移动 ----------------

const moveModal = reactive({ show: false, parentId: '0', saving: false });

const parentOptions = computed(() => {
  const self = index.value.get(selectedId.value);
  const opts: Array<{ label: string; value: string }> = [{ label: '（根节点）', value: '0' }];
  if (!self) return opts;
  const blocked = new Set<string>([self.id]);
  const collect = (id: string): void => {
    index.value.get(id)?.children.forEach(c => {
      blocked.add(c.id);
      collect(c.id);
    });
  };
  collect(self.id);
  const walk = (nodes: RiskMapNode[], depth: number): void => {
    nodes.forEach(n => {
      if (!blocked.has(n.id)) opts.push({ label: `${'　'.repeat(depth)}${n.name}`, value: n.id });
      walk(n.children, depth + 1);
    });
  };
  walk(tree.value, 0);
  return opts;
});

function openMove(): void {
  const n = index.value.get(selectedId.value);
  if (!n) return;
  moveModal.parentId = n.parentId;
  moveModal.show = true;
}

async function submitMove(): Promise<void> {
  if (!selectedId.value) return;
  moveModal.saving = true;
  try {
    await stdApi.riskMap.move(selectedId.value, moveModal.parentId);
    moveModal.show = false;
    toastOk('已调整上级节点');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    moveModal.saving = false;
  }
}

// ---------------- 启停 / 删除 ----------------

async function changeStatus(node: RiskMapNode, status: RiskMapStatus): Promise<void> {
  try {
    await stdApi.riskMap.status(node.id, status);
    const toastMap: Record<string, string> = { ACTIVE: '已启用', OBSOLETE: '已废止', DRAFT: '已恢复草稿' };
    toastOk(toastMap[status] || '已更新');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function remove(node: RiskMapNode): Promise<void> {
  try {
    await stdApi.riskMap.remove(node.id);
    toastOk('已删除');
    selectedId.value = '';
    await load();
  } catch (e) {
    toastError(e);
  }
}

function onRowClick(node: RiskMapNode): void {
  selectedId.value = node.id;
  openDetail(node);
}

function stopOpsClick(e: Event): void {
  e.stopPropagation();
}

const tableColumns = [
  { title: '编码', key: 'code', width: 110, render: (n: RiskMapNode) => h('span', { class: 'mono' }, n.code) },
  { title: '名称', key: 'name', minWidth: 160 },
  { title: '层级', key: 'level', width: 70, render: (n: RiskMapNode) => `L${n.level}` },
  {
    title: '来源',
    key: 'sourceType',
    width: 110,
    render: (n: RiskMapNode) => RISK_SOURCE_MAP[n.sourceType] || n.sourceType
  },
  {
    title: '业务落点',
    key: 'bizNodeId',
    minWidth: 160,
    ellipsis: { tooltip: true },
    render: (n: RiskMapNode) => bizName(n.bizNodeId)
  },
  {
    title: '已入库',
    key: 'riskId',
    width: 90,
    render: (n: RiskMapNode) =>
      n.riskId
        ? h(NTag, { size: 'tiny', type: 'success', bordered: false }, () => '是')
        : h('span', { class: 'muted' }, '否')
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (n: RiskMapNode) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: riskMapStatusTagType(n.status) },
        () => RISK_MAP_STATUS_MAP[n.status] || n.status
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (n: RiskMapNode) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(n) }, () => '详情')
      ];
      if (n.status !== 'ACTIVE') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => changeStatus(n, 'ACTIVE') },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '启用'),
              default: () => `确认启用风险节点「${n.name}」？`
            }
          )
        );
      }
      if (n.status !== 'OBSOLETE') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => changeStatus(n, 'OBSOLETE') },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '废止'),
              default: () => `确认废止风险节点「${n.name}」？废止后不再参与新评估。`
            }
          )
        );
      }
      btns.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => remove(n) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除风险节点「${n.name}」？存在子节点或已纳入风险库时会被拒绝。`
          }
        )
      );
      return h('div', { class: 'ops', onClick: stopOpsClick }, btns);
    }
  }
];

interface TreeRow {
  node: RiskMapNode;
  depth: number;
}

const treeColumns = [
  {
    title: '名称',
    key: 'name',
    minWidth: 200,
    render: (row: TreeRow) =>
      h('span', { class: 'tree-cell', style: { paddingLeft: `${row.depth * 16}px` } }, row.node.name)
  },
  { title: '编码', key: 'code', width: 110, render: (row: TreeRow) => h('span', { class: 'mono' }, row.node.code) },
  { title: '层级', key: 'level', width: 70, render: (row: TreeRow) => `L${row.node.level}` },
  {
    title: '来源',
    key: 'sourceType',
    width: 110,
    render: (row: TreeRow) => RISK_SOURCE_MAP[row.node.sourceType] || row.node.sourceType
  },
  {
    title: '业务落点',
    key: 'bizNodeId',
    minWidth: 160,
    ellipsis: { tooltip: true },
    render: (row: TreeRow) => bizName(row.node.bizNodeId)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (row: TreeRow) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: riskMapStatusTagType(row.node.status) },
        () => RISK_MAP_STATUS_MAP[row.node.status] || row.node.status
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (row: TreeRow) =>
      h('div', { class: 'ops', onClick: stopOpsClick }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(row.node) }, () => '详情'),
        h(
          NPopconfirm,
          { onPositiveClick: () => remove(row.node) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除风险节点「${row.node.name}」？`
          }
        )
      ])
  }
];

function tableRowProps(n: RiskMapNode): Record<string, unknown> {
  return { style: 'cursor: pointer', onClick: () => onRowClick(n) };
}

function treeRowProps(row: TreeRow): Record<string, unknown> {
  return { style: 'cursor: pointer', onClick: () => onRowClick(row.node) };
}
</script>

<template>
  <AuditPage
    title="四级风险地图"
    desc="风险事项按来源 / 业务落点归集为最多 4 级地图；纳入风险库后回填风险编号，已纳入节点不可删除"
  >
    <PageAiAdvice page-key="std/risk-map" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.sourceType"
          size="small"
          placeholder="风险来源"
          clearable
          :options="RISK_SOURCE_OPTIONS.map(o => ({ label: o.label, value: o.value }))"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="RISK_MAP_STATUS_OPTIONS.map(o => ({ label: o.label, value: o.value }))"
          style="width: 110px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.bizNodeId"
          size="small"
          placeholder="业务落点"
          clearable
          :options="bizOptions"
          style="width: 200px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="风险名称 / 编码"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NSelect
        v-model:value="viewMode"
        size="small"
        :options="[
          { label: '表格视图', value: 'table' },
          { label: '树表视图', value: 'tree' }
        ]"
        style="width: 110px"
      />
      <NButton size="small" @click="batchSync">批量纳入风险库</NButton>
      <NButton size="small" @click="exportMap">导出</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreateChild">新增根节点</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="layout">
      <aside class="tree-panel">
        <div class="panel-title">层级树（{{ visible.length }}）</div>
        <div class="tree-list">
          <div v-if="!visible.length && !loading">
            <NEmpty description="暂无风险节点" size="small">
              <template #extra>
                <NButton size="tiny" type="primary" @click="openCreateChild">新增根节点</NButton>
              </template>
            </NEmpty>
          </div>
          <button
            v-for="row in visible"
            :key="row.node.id"
            class="tree-row"
            :class="{ active: row.node.id === selectedId }"
            :style="{ paddingLeft: 10 + row.depth * 16 + 'px' }"
            @click="onRowClick(row.node)"
          >
            <span
              v-if="row.node.children.length"
              class="tree-arrow"
              :class="{ open: expanded.has(row.node.id) }"
              @click.stop="toggleExpand(row.node.id)"
            >
              ▸
            </span>
            <span v-else class="tree-arrow-placeholder" />
            <span class="tree-name">{{ row.node.name }}</span>
            <NTag v-if="row.node.riskId" size="tiny" type="success" :bordered="false">已入库</NTag>
          </button>
        </div>
      </aside>

      <section class="detail-panel">
        <div class="panel-head">
          <span class="panel-title">风险节点列表</span>
          <div class="head-actions">
            <NButton size="small" type="primary" @click="openCreateChild">新增风险节点</NButton>
            <NButton size="small" :disabled="!selectedId" @click="openEdit">编辑</NButton>
            <NButton size="small" :disabled="!selectedId" @click="openMove">移动</NButton>
          </div>
        </div>

        <NSpin :show="loading">
          <NDataTable
            v-if="viewMode === 'table'"
            class="dt"
            :columns="tableColumns"
            :data="pagedRows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: RiskMapNode) => r.id"
            :row-class-name="() => 'clickable'"
            :row-props="tableRowProps"
          >
            <template #empty>
              <NEmpty description="暂无风险节点" size="small" />
            </template>
          </NDataTable>

          <NDataTable
            v-else
            class="dt"
            :columns="treeColumns"
            :data="visible"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: TreeRow) => r.node.id"
            :row-class-name="() => 'clickable'"
            :row-props="treeRowProps"
          >
            <template #empty>
              <NEmpty description="暂无风险节点" size="small" />
            </template>
          </NDataTable>
        </NSpin>

        <div v-if="viewMode === 'table'" class="pager">
          <span class="pager-text">共 {{ flatRows.length }} 条</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </section>
    </div>

    <!-- 新增 / 编辑 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.mode === 'create' ? '新增风险节点' : '编辑风险节点'"
      style="width: 560px"
    >
      <div class="form">
        <div class="f-row">
          <label>上级节点</label>
          <span class="ro">{{ modal.parentName }}</span>
        </div>
        <div class="f-row">
          <label>风险编码</label>
          <NInput
            v-model:value="modal.form.code"
            size="small"
            :disabled="modal.mode === 'edit'"
            :placeholder="modal.mode === 'create' ? '留空自动生成' : ''"
          />
        </div>
        <div class="f-row">
          <label>
            风险名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="64" />
        </div>
        <div class="f-row">
          <label>风险来源</label>
          <NSelect
            v-model:value="modal.form.sourceType"
            size="small"
            :options="RISK_SOURCE_OPTIONS.map(o => ({ label: o.label, value: o.value }))"
          />
        </div>
        <div class="f-row">
          <label>来源说明</label>
          <NInput v-model:value="modal.form.sourceRaw" size="small" placeholder="如：全面风险管理信息表" />
        </div>
        <div class="f-row">
          <label>业务落点</label>
          <NSelect v-model:value="modal.form.bizNodeId" size="small" clearable :options="bizOptions" />
        </div>
        <div class="f-row">
          <label>排序</label>
          <NInputNumber v-model:value="modal.form.sort" size="small" :min="0" :max="9999" style="width: 140px" />
        </div>
        <div class="f-row">
          <label>描述</label>
          <NInput v-model:value="modal.form.description" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row">
          <label>备注</label>
          <NInput v-model:value="modal.form.remark" size="small" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 移动 -->
    <NModal v-model:show="moveModal.show" preset="card" title="移动风险节点" style="width: 480px">
      <div class="form">
        <div class="f-row">
          <label>目标上级</label>
          <NSelect v-model:value="moveModal.parentId" size="small" :options="parentOptions" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="moveModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="moveModal.saving" @click="submitMove">确认移动</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent :title="detail.node ? `${detail.node.code} · ${detail.node.name}` : '风险节点详情'" closable>
        <template v-if="detail.node">
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="riskMapStatusTagType(detail.node.status)">
              {{ RISK_MAP_STATUS_MAP[detail.node.status] || detail.node.status }}
            </NTag>
            <NTag size="small" :bordered="false" type="info">L{{ detail.node.level }}</NTag>
            <span>来源：{{ RISK_SOURCE_MAP[detail.node.sourceType] || detail.node.sourceType }}</span>
          </div>
          <div class="d-grid">
            <div>
              <label>编码</label>
              {{ detail.node.code }}
            </div>
            <div>
              <label>业务落点</label>
              {{ bizName(detail.node.bizNodeId) }}
            </div>
            <div>
              <label>来源说明</label>
              {{ detail.node.sourceRaw || '-' }}
            </div>
          </div>
          <div class="d-block">
            <label>描述</label>
            <p>{{ detail.node.description || '-' }}</p>
          </div>
          <div class="d-block">
            <label>纳入风险库</label>
            <div v-if="detail.node.riskId" class="sync-echo">
              <NTag size="small" type="success" :bordered="false">已纳入风险库</NTag>
              <span class="muted">风险 ID：{{ detail.node.riskId }}</span>
            </div>
            <div v-else class="sync-echo">
              <NButton size="small" type="primary" :loading="detail.syncing" @click="syncToRisk">纳入风险库</NButton>
            </div>
            <div v-if="detail.syncMsg" class="sync-msg">{{ detail.syncMsg }}</div>
          </div>
          <div class="d-block">
            <label>备注</label>
            <p>{{ detail.node.remark || '-' }}</p>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.tree-panel,
.detail-panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  white-space: nowrap;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.head-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.tree-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: calc(100vh - 260px);
  overflow-y: auto;
}
.tree-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 32px;
  padding-right: 8px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.tree-row:hover {
  background: var(--pv-fill);
  color: var(--pv-text);
}
.tree-row.active {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}
.tree-arrow {
  flex: 0 0 auto;
  width: 14px;
  color: var(--pv-muted);
  transition: transform 0.15s ease;
}
.tree-arrow.open {
  transform: rotate(90deg);
}
.tree-arrow-placeholder {
  flex: 0 0 auto;
  width: 14px;
}
.tree-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.tree-panel .panel-title {
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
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
.dt :deep(.n-data-table-tr.clickable) {
  cursor: pointer;
}
.dt :deep(.n-data-table-tr.clickable:hover .n-data-table-td) {
  background: var(--pv-primary-softer);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.tree-cell) {
  display: inline-block;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.muted {
  color: var(--pv-muted);
}
.dt :deep(.muted) {
  color: var(--pv-muted);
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
.form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.ro {
  color: var(--pv-text);
  font-weight: 500;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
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
.sync-echo {
  display: flex;
  align-items: center;
  gap: 8px;
}
.sync-msg {
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-success);
}
</style>
