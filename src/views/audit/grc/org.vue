<script setup lang="ts">
// 20261226：需求追溯 FE-W14-01（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-W30-01 内控组织与职责。
// 组织架构树（董事会 / 审计与风险委员会 / 内控主责部门 / 业务部门 / 所属单位，带职责数徽标）+
// 选中节点职责清单 + 岗位人员表（关键词筛选 + 分页）+ 详情抽屉 + 编辑职责弹窗。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcMainApi } from '../api/grc-core-main-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { OrgNode, OrgPosition } from '../demo/ext/grc-core-main';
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
    tree.value = list || [];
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
    positions.value = page.rows || [];
    total.value = page.total || 0;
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
    toastOk('职责已保存');
    modal.show = false;
    await loadDetail(selected.value.id);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const nodeTypeLabel = (t: OrgNode['type']): string => {
  const map: Record<OrgNode['type'], string> = {
    BOARD: '决策层',
    COMMITTEE: '专门委员会',
    OWNER_DEPT: '主责部门',
    BIZ_DEPT: '业务部门',
    UNIT: '所属单位'
  };
  return map[t] || t;
};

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
  }
];
</script>

<template>
  <AuditPage
    title="内控组织与职责"
    desc="内控治理层级、职责分工与岗位人员安排，覆盖决策层、专门委员会、主责部门、业务部门与所属单位"
  >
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
      <NButton size="small" :disabled="!selected" @click="openEdit">编辑职责</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div class="layout">
        <PanelCard title="组织架构" extra="点击节点查看职责与岗位">
          <div class="tree">
            <div v-if="!flatTree.length && !loading"><NEmpty description="暂无组织节点" size="small" /></div>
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
          <PanelCard v-if="selected" :title="selected.name" :extra="nodeTypeLabel(selected.type)">
            <div class="summary">{{ selected.summary }}</div>
            <div class="duty-head">职责清单</div>
            <div v-if="selected.duties.length" class="duty-list">
              <div v-for="(d, i) in selected.duties" :key="i" class="duty-item">
                <span class="duty-no">{{ i + 1 }}</span>
                <span>{{ d }}</span>
              </div>
            </div>
            <div v-else><NEmpty description="暂无职责条目" size="small" /></div>
          </PanelCard>

          <PanelCard title="岗位人员" :extra="rangeText">
            <NDataTable
              class="dt"
              :columns="positionColumns"
              :data="positions"
              :bordered="false"
              size="small"
              :pagination="false"
              :scroll-x="860"
              :row-key="(r: OrgPosition) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无岗位人员" size="small" />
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
          <label>岗位人员（{{ selected.people.length }}）</label>
          <div v-for="p in selected.people" :key="p.id" class="person-row">
            <span class="person-name">{{ p.name }}</span>
            <span class="muted">{{ p.title }} · {{ p.dept }}</span>
          </div>
          <NEmpty v-if="!selected.people.length" description="暂无岗位人员" size="small" />
        </div>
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
</style>
