<script setup lang="ts">
// 20261226：需求追溯 FE-W14-01（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-W30-01 内控组织与职责。
// 组织架构树（董事会 / 审计与风险委员会 / 内控主责部门 / 业务部门 / 所属单位，带职责数徽标）+
// 选中节点职责清单 + 岗位人员表（关键词筛选 + 分页）+ 详情抽屉 + 编辑职责弹窗。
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcMainApi } from '../api/grc-core-main-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C01TraceTimeline,
  addTrace,
  exportCsv,
  fileStamp,
  overlayList,
  overlayNewId,
  overlayPage,
  overlayRemove,
  overlayUpsert,
  traceScope
} from '../demo/ext/depth-C01';
import type { C01Column } from '../demo/ext/depth-C01';
import type { OrgNode, OrgNodeType, OrgPosition } from '../demo/ext/grc-core-main';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGrcOrg' });

const loading = ref(false);
const err = ref('');
const tree = ref<OrgNode[]>([]);
const selectedId = ref('');
const selected = ref<OrgNode | null>(null);
const positions = ref<OrgPosition[]>([]);
const total = ref(0);

const query = reactive({ keyword: '', pageNum: 1, pageSize: 8 });

/** 当前选中节点的岗位覆盖层键（按节点隔离） */
const positionKey = computed(() => `c01-org-position:${selectedId.value}`);

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

interface FlatNode {
  node: OrgNode;
  depth: number;
}

const flatTree = computed<FlatNode[]>(() => {
  const out: FlatNode[] = [];
  const walk = (nodes: OrgNode[], depth: number): void => {
    nodes.forEach(n => {
      out.push({ node: n, depth });
      walk(
        tree.value.filter(x => x.parentId === n.id),
        depth + 1
      );
    });
  };
  walk(
    tree.value.filter(x => !x.parentId),
    0
  );
  return out;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const list = await grcMainApi.org.tree();
    tree.value = overlayList('c01-org-node', list || []);
    if (!selectedId.value && tree.value.length) selectedId.value = tree.value[0].id;
    if (selectedId.value) await loadDetail(selectedId.value);
  } catch (e) {
    err.value = errText(e);
    tree.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function loadDetail(id: string): Promise<void> {
  try {
    selected.value = await grcMainApi.org.detail(id);
    await loadPositions();
  } catch (e) {
    toastError(e);
  }
}

async function loadPositions(): Promise<void> {
  if (!selectedId.value) return;
  try {
    const page = await grcMainApi.org.positions(selectedId.value, {
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    const merged = overlayPage(positionKey.value, page.rows || [], page.total || 0);
    positions.value = merged.rows;
    total.value = merged.total;
  } catch (e) {
    toastError(e);
    positions.value = [];
    total.value = 0;
  }
}

function selectNode(id: string): void {
  selectedId.value = id;
  query.pageNum = 1;
  loadDetail(id);
}

function search(): void {
  query.pageNum = 1;
  loadPositions();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false });

function openDetail(): void {
  if (selected.value) detail.show = true;
}

// ---------------- 编辑职责 ----------------

const modal = reactive({ show: false, saving: false, dutiesText: '' });

function openEdit(): void {
  if (!selected.value) return;
  modal.dutiesText = selected.value.duties.join('\n');
  modal.show = true;
}

async function submitDuties(): Promise<void> {
  if (!selected.value) return;
  const duties = modal.dutiesText
    .split('\n')
    .map(d => d.trim())
    .filter(Boolean);
  if (!duties.length) {
    toastError('职责清单不能为空');
    return;
  }
  modal.saving = true;
  try {
    await grcMainApi.org.updateDuties(selected.value.id, duties);
    addTrace(traceScope('grc-org', selected.value.id), '编辑职责清单', `保存 ${duties.length} 条职责条目`);
    toastOk('职责已保存');
    modal.show = false;
    await loadDetail(selected.value.id);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 组织节点维护（新增 / 编辑 / 删除，演示内存覆盖层） ----------------

const nodeModal = reactive({
  show: false,
  saving: false,
  editId: '',
  form: { code: '', name: '', type: 'OWNER_DEPT' as OrgNodeType, parentId: '', summary: '' }
});

const nodeTypeMap: Record<OrgNodeType, string> = {
  BOARD: '决策层',
  COMMITTEE: '专门委员会',
  OWNER_DEPT: '主责部门',
  BIZ_DEPT: '业务部门',
  UNIT: '所属单位'
};

const nodeTypeOptions = (Object.keys(nodeTypeMap) as OrgNodeType[]).map(v => ({ label: nodeTypeMap[v], value: v }));

function openNodeCreate(parent?: OrgNode): void {
  nodeModal.editId = '';
  nodeModal.form = {
    code: '',
    name: '',
    type: 'OWNER_DEPT',
    parentId: parent?.id ?? selectedId.value,
    summary: ''
  };
  nodeModal.show = true;
}

function openNodeEdit(node: OrgNode): void {
  nodeModal.editId = node.id;
  nodeModal.form = {
    code: node.code,
    name: node.name,
    type: node.type,
    parentId: node.parentId,
    summary: node.summary
  };
  nodeModal.show = true;
}

async function submitNode(): Promise<void> {
  const f = nodeModal.form;
  if (!f.code.trim()) {
    toastError('请填写组织编号');
    return;
  }
  if (!f.name.trim()) {
    toastError('请填写组织名称');
    return;
  }
  if (!f.summary.trim()) {
    toastError('请填写组织职责概述');
    return;
  }
  nodeModal.saving = true;
  try {
    const existed = Boolean(nodeModal.editId);
    const prev = tree.value.find(n => n.id === nodeModal.editId);
    const node: OrgNode = {
      id: nodeModal.editId || overlayNewId('ORG'),
      parentId: f.parentId || '',
      code: f.code.trim(),
      name: f.name.trim(),
      type: f.type,
      summary: f.summary.trim(),
      duties: prev?.duties ?? [],
      people: prev?.people ?? []
    };
    overlayUpsert('c01-org-node', node, existed);
    addTrace(
      traceScope('grc-org', node.id),
      existed ? '编辑组织节点' : '新增组织节点',
      `${node.code} ${node.name}（${nodeTypeMap[node.type]}）`
    );
    toastOk(existed ? '组织节点已更新（演示内存态，刷新复位）' : '组织节点已新增（演示内存态，刷新复位）');
    nodeModal.show = false;
    selectedId.value = node.id;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    nodeModal.saving = false;
  }
}

async function removeNode(node: OrgNode): Promise<void> {
  overlayRemove('c01-org-node', node.id);
  addTrace(traceScope('grc-org', node.id), '删除组织节点', `${node.code} ${node.name}`);
  toastOk('组织节点已删除（演示内存态，刷新复位）');
  if (selectedId.value === node.id) selectedId.value = '';
  await load();
}

// ---------------- 岗位人员维护（新增 / 编辑 / 删除） ----------------

const posModal = reactive({
  show: false,
  saving: false,
  editId: '',
  form: { name: '', title: '', dept: '', dutyText: '', contact: '', status: 'ACTIVE' as OrgPosition['status'] }
});

function openPosCreate(): void {
  posModal.editId = '';
  posModal.form = {
    name: '',
    title: '',
    dept: selected.value?.name ?? '',
    dutyText: '',
    contact: '',
    status: 'ACTIVE'
  };
  posModal.show = true;
}

function openPosEdit(p: OrgPosition): void {
  posModal.editId = p.id;
  posModal.form = {
    name: p.name,
    title: p.title,
    dept: p.dept,
    dutyText: p.dutyText,
    contact: p.contact,
    status: p.status
  };
  posModal.show = true;
}

function syncPeople(p: OrgPosition): void {
  if (!selected.value) return;
  const idx = selected.value.people.findIndex(x => x.id === p.id);
  if (idx >= 0) selected.value.people.splice(idx, 1, p);
  else selected.value.people.push(p);
}

function submitPos(): void {
  if (!selected.value) {
    toastError('请先选择组织节点');
    return;
  }
  const f = posModal.form;
  if (!f.name.trim()) {
    toastError('请填写姓名');
    return;
  }
  if (!f.title.trim()) {
    toastError('请填写职务');
    return;
  }
  if (!f.dept.trim()) {
    toastError('请填写所属部门');
    return;
  }
  if (!f.dutyText.trim()) {
    toastError('请填写职责说明');
    return;
  }
  const existed = Boolean(posModal.editId);
  const pos: OrgPosition = {
    id: posModal.editId || overlayNewId('POS'),
    nodeId: selected.value.id,
    name: f.name.trim(),
    title: f.title.trim(),
    dept: f.dept.trim(),
    dutyText: f.dutyText.trim(),
    contact: f.contact.trim(),
    status: f.status
  };
  overlayUpsert(positionKey.value, pos, existed);
  syncPeople(pos);
  addTrace(
    traceScope('grc-org', selected.value.id),
    existed ? '编辑岗位人员' : '新增岗位人员',
    `${pos.name} · ${pos.title}`
  );
  toastOk(existed ? '岗位信息已更新' : '岗位人员已新增');
  posModal.show = false;
  loadPositions();
}

function removePos(p: OrgPosition): void {
  overlayRemove(positionKey.value, p.id);
  if (selected.value) {
    const idx = selected.value.people.findIndex(x => x.id === p.id);
    if (idx >= 0) selected.value.people.splice(idx, 1);
  }
  addTrace(traceScope('grc-org', selectedId.value), '删除岗位人员', `${p.name} · ${p.title}`);
  toastOk('岗位人员已删除');
  loadPositions();
}

// ---------------- 导出 ----------------

const positionExportColumns: C01Column<OrgPosition>[] = [
  { title: '姓名', key: 'name' },
  { title: '职务', key: 'title' },
  { title: '部门', key: 'dept' },
  { title: '职责说明', key: 'dutyText' },
  { title: '联系方式', key: 'contact' },
  { title: '状态', key: 'status', format: p => (p.status === 'ACTIVE' ? '在职' : '离职') }
];

async function exportPositions(): Promise<void> {
  if (!selected.value) {
    toastError('请先选择组织节点');
    return;
  }
  try {
    const page = await grcMainApi.org.positions(selected.value.id, {
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const rows = overlayList(positionKey.value, page.rows || []);
    const count = exportCsv(`岗位人员台账-${selected.value.code}-${fileStamp()}`, positionExportColumns, rows);
    addTrace(traceScope('grc-org', selected.value.id), '导出岗位台账 CSV', `导出 ${count} 条`);
    toastOk(`已导出 ${count} 条岗位人员（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

const nodeTypeLabel = (t: OrgNodeType): string => nodeTypeMap[t] || t;

const positionColumns = [
  { title: '姓名', key: 'name', width: 100 },
  { title: '职务', key: 'title', width: 140 },
  { title: '部门', key: 'dept', width: 140 },
  {
    title: '职责说明',
    key: 'dutyText',
    minWidth: 200,
    render: (p: OrgPosition) => h('span', { class: 'ellipsis', title: p.dutyText }, p.dutyText)
  },
  {
    title: '联系方式',
    key: 'contact',
    width: 110,
    render: (p: OrgPosition) => h('span', { class: 'muted' }, p.contact)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (p: OrgPosition) =>
      h(NTag, { size: 'tiny', bordered: false, type: p.status === 'ACTIVE' ? 'success' : 'default' }, () =>
        p.status === 'ACTIVE' ? '在职' : '离职'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 110,
    fixed: 'right' as const,
    render: (p: OrgPosition) =>
      h('div', { class: 'ops-cell' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openPosEdit(p) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removePos(p) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除岗位人员「${p.name} · ${p.title}」？删除仅在当前演示会话生效。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="内控组织与职责"
    desc="内控治理层级、职责分工与岗位人员安排，覆盖决策层、专门委员会、主责部门、业务部门与所属单位"
  >
    <PageAiAdvice page-key="grc/org" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="姓名 / 职务 / 部门"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="openDetail">详情</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="openNodeCreate()">新增组织</NButton>
      <NButton size="small" :disabled="!selected" @click="exportPositions">导出岗位</NButton>
      <NButton size="small" :disabled="!selected" @click="openEdit">编辑职责</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div class="layout">
        <PanelCard title="组织架构">
          <template #extra>
            <span class="extra-tip">点击节点查看职责与岗位</span>
            <NButton size="tiny" type="primary" ghost @click="openNodeCreate()">新增节点</NButton>
          </template>
          <div class="tree">
            <div v-if="!flatTree.length && !loading" class="tree-empty">
              <NEmpty description="暂无组织节点" size="small">
                <NButton size="tiny" type="primary" @click="openNodeCreate()">新增组织节点</NButton>
              </NEmpty>
            </div>
            <button
              v-for="item in flatTree"
              :key="item.node.id"
              class="tree-node"
              :class="{ active: item.node.id === selectedId }"
              :style="{ paddingLeft: `${12 + item.depth * 16}px` }"
              @click="selectNode(item.node.id)"
            >
              <span class="tree-name">{{ item.node.name }}</span>
              <NTag size="tiny" :bordered="false" type="info">{{ item.node.duties.length }} 项职责</NTag>
            </button>
          </div>
        </PanelCard>

        <div class="right-col">
          <PanelCard v-if="selected" :title="selected.name">
            <template #extra>
              <NTag size="small" :bordered="false" type="info">{{ nodeTypeLabel(selected.type) }}</NTag>
              <NButton size="tiny" @click="openEdit">编辑职责</NButton>
              <NButton size="tiny" @click="openNodeEdit(selected)">编辑组织</NButton>
              <NPopconfirm @positive-click="removeNode(selected)">
                <template #trigger>
                  <NButton size="tiny" type="error" ghost>删除组织</NButton>
                </template>
                确认删除组织节点「{{ selected.name }}」？其岗位与职责配置将一并从当前演示会话移除（刷新复位）。
              </NPopconfirm>
            </template>
            <div class="summary">{{ selected.summary }}</div>
            <div class="duty-head">
              <span>职责清单（{{ selected.duties.length }}）</span>
              <NButton text type="primary" size="tiny" @click="openEdit">维护职责</NButton>
            </div>
            <div v-if="selected.duties.length" class="duty-list">
              <div v-for="(d, i) in selected.duties" :key="i" class="duty-item">
                <span class="duty-no">{{ i + 1 }}</span>
                <span>{{ d }}</span>
              </div>
            </div>
            <div v-else><NEmpty description="暂无职责条目" size="small" /></div>
          </PanelCard>

          <PanelCard title="岗位人员">
            <template #extra>
              <span class="extra-tip">{{ rangeText }}</span>
              <NButton size="tiny" type="primary" @click="openPosCreate">新增岗位</NButton>
              <NButton size="tiny" @click="exportPositions">导出 CSV</NButton>
            </template>
            <NDataTable
              class="dt"
              :columns="positionColumns"
              :data="positions"
              :bordered="false"
              size="small"
              :pagination="false"
              :scroll-x="980"
              :row-key="(r: OrgPosition) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无岗位人员" size="small">
                  <NButton size="tiny" type="primary" @click="openPosCreate">新增岗位人员</NButton>
                </NEmpty>
              </template>
            </NDataTable>
            <div class="pager">
              <span class="pager-text">{{ rangeText }}</span>
              <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), loadPositions())">
                上一页
              </NButton>
              <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
              <NButton
                size="tiny"
                :disabled="query.pageNum >= pageCount"
                @click="((query.pageNum += 1), loadPositions())"
              >
                下一页
              </NButton>
            </div>
          </PanelCard>
        </div>
      </div>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="selected" closable>
        <div class="d-head">
          <div class="d-name">{{ selected.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" type="info">{{ nodeTypeLabel(selected.type) }}</NTag>
            <span>编号 {{ selected.code }}</span>
          </div>
        </div>
        <div class="d-block">
          <label>组织职责概述</label>
          <p>{{ selected.summary }}</p>
        </div>
        <div class="d-block">
          <label>职责清单（{{ selected.duties.length }}）</label>
          <div v-for="(d, i) in selected.duties" :key="i" class="duty-item">
            <span class="duty-no">{{ i + 1 }}</span>
            <span>{{ d }}</span>
          </div>
          <NEmpty v-if="!selected.duties.length" description="暂无职责条目" size="small" />
        </div>
        <div class="d-block">
          <div class="d-label-row">
            <label>岗位人员（{{ selected.people.length }}）</label>
            <NButton size="tiny" type="primary" ghost @click="openPosCreate">新增岗位</NButton>
          </div>
          <div v-for="p in selected.people" :key="p.id" class="person-row">
            <div class="person-main">
              <span class="person-name">{{ p.name }}</span>
              <span class="muted">{{ p.title }} · {{ p.dept }} · {{ p.contact || '未留联系方式' }}</span>
              <span class="muted person-duty">{{ p.dutyText }}</span>
            </div>
            <div class="person-ops">
              <NButton text type="primary" size="tiny" @click="openPosEdit(p)">编辑</NButton>
              <NPopconfirm @positive-click="removePos(p)">
                <template #trigger>
                  <NButton text type="error" size="tiny">删除</NButton>
                </template>
                确认删除「{{ p.name }}」？仅当前演示会话生效。
              </NPopconfirm>
            </div>
          </div>
          <NEmpty v-if="!selected.people.length" description="暂无岗位人员" size="small">
            <NButton size="tiny" type="primary" @click="openPosCreate">新增岗位人员</NButton>
          </NEmpty>
        </div>
        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="selected.id" entity="grc-org" />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportPositions">导出岗位 CSV</NButton>
            <NButton size="small" @click="openEdit">编辑职责</NButton>
            <NButton size="small" type="primary" @click="openPosCreate">新增岗位</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 编辑职责 -->
    <NModal v-model:show="modal.show" preset="card" title="编辑职责" style="width: 640px">
      <div class="form-block">
        <label>职责条目（每行一条）</label>
        <NInput v-model:value="modal.dutiesText" type="textarea" :rows="8" size="small" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitDuties">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增 / 编辑组织节点 -->
    <NModal
      v-model:show="nodeModal.show"
      preset="card"
      :title="nodeModal.editId ? '编辑组织节点' : '新增组织节点'"
      style="width: 560px"
    >
      <div class="form-grid">
        <label>
          组织编号
          <i>*</i>
        </label>
        <NInput v-model:value="nodeModal.form.code" size="small" placeholder="如 ORG-OWNER-01" />
        <label>
          组织名称
          <i>*</i>
        </label>
        <NInput v-model:value="nodeModal.form.name" size="small" placeholder="如 内控合规部" />
        <label>组织类型</label>
        <NSelect v-model:value="nodeModal.form.type" size="small" :options="nodeTypeOptions" />
        <label>上级节点</label>
        <NSelect
          v-model:value="nodeModal.form.parentId"
          size="small"
          clearable
          placeholder="不选则为一级节点"
          :options="tree.map(n => ({ label: `${n.code} ${n.name}`, value: n.id }))"
        />
        <label>
          职责概述
          <i>*</i>
        </label>
        <NInput v-model:value="nodeModal.form.summary" type="textarea" :rows="3" size="small" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="nodeModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="nodeModal.saving" @click="submitNode">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增 / 编辑岗位人员 -->
    <NModal
      v-model:show="posModal.show"
      preset="card"
      :title="posModal.editId ? '编辑岗位人员' : '新增岗位人员'"
      style="width: 560px"
    >
      <div class="form-grid">
        <label>
          姓名
          <i>*</i>
        </label>
        <NInput v-model:value="posModal.form.name" size="small" />
        <label>
          职务
          <i>*</i>
        </label>
        <NInput v-model:value="posModal.form.title" size="small" placeholder="如 内控经理" />
        <label>
          所属部门
          <i>*</i>
        </label>
        <NInput v-model:value="posModal.form.dept" size="small" />
        <label>联系方式</label>
        <NInput v-model:value="posModal.form.contact" size="small" placeholder="手机号 / 分机" />
        <label>在职状态</label>
        <NSelect
          v-model:value="posModal.form.status"
          size="small"
          :options="[
            { label: '在职', value: 'ACTIVE' },
            { label: '离职', value: 'INACTIVE' }
          ]"
        />
        <label>
          职责说明
          <i>*</i>
        </label>
        <NInput v-model:value="posModal.form.dutyText" type="textarea" :rows="3" size="small" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="posModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="posModal.saving" @click="submitPos">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: minmax(280px, 360px) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
  min-width: 0;
}
.right-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.right-col > .pc {
  flex: 1 1 0;
}
.tree {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.tree-node {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid transparent;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  cursor: pointer;
  text-align: left;
  font-size: 13px;
  color: var(--pv-text-2);
}
.tree-node:hover {
  background: var(--pv-fill);
}
.tree-node.active {
  border-color: var(--pv-primary);
  background: var(--pv-primary-softer);
  color: var(--pv-text);
}
.tree-name {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.summary {
  font-size: 13px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.duty-head {
  margin: 12px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.duty-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.duty-item {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  font-size: 13px;
  color: var(--pv-text);
  line-height: 1.55;
}
.duty-no {
  flex: 0 0 18px;
  height: 18px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  color: var(--pv-muted);
  font-size: 11px;
  line-height: 18px;
  text-align: center;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.tbl th {
  padding: 10px 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.tbl td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.tbl tbody tr:last-child td {
  border-bottom: 0;
}
.ellipsis {
  max-width: 260px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.muted {
  color: var(--pv-muted);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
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
}
.person-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.person-name {
  font-size: 13px;
  color: var(--pv-text);
}
.form-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}
.form-block label {
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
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
.extra-tip {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.tree-empty {
  padding: 12px 0;
}
.ops-cell {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.d-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.d-label-row label {
  margin: 0;
}
.person-row {
  flex-direction: row;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.person-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.person-duty {
  line-height: 1.5;
}
.person-ops {
  display: flex;
  flex: 0 0 auto;
  gap: 2px;
}
.form-grid {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  gap: 10px 12px;
  align-items: center;
  font-size: 12px;
}
.form-grid label {
  color: var(--pv-text-2);
}
.form-grid label i {
  color: var(--pv-error);
  font-style: normal;
  margin-left: 2px;
}
</style>
