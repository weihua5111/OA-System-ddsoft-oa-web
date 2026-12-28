<script setup lang="ts">
// 20261225-chenweihua：FE-W26-01 业务领域树（23 领域 / 最多 4 级）。
// 左侧树（可折叠 + 关键词 / 状态筛选）+ 右侧节点明细与操作；新增 / 编辑 / 移动 / 启停 / 删除。
// 数据出口：stdApi.bizDomain（契约 w26-std.md §1）；选中节点可跳转条目库并按领域联动筛选。
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C03';
import { stdApi } from '../api/std-api';
import { errText, toastError, toastOk } from '../feedback';
import { BIZ_DOMAIN_STATUS_MAP, BIZ_DOMAIN_STATUS_OPTIONS } from '../constants/std';
import type { BizDomainCmd, BizDomainNode, BizDomainTreeQuery } from '../types/std';
import { c03Csv } from '../demo/ext/depth-C03';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const router = useRouter();
const loading = ref(true);
const err = ref('');
const tree = ref<BizDomainNode[]>([]);
const selectedId = ref('');
const expanded = ref<Set<string>>(new Set());
const keyword = ref('');
const status = ref<string | null>(null);

/** 扁平索引：id → 节点，O(1) 查找与父级定位；避免递归 O(n²) */
const index = computed(() => {
  const m = new Map<string, BizDomainNode>();
  const walk = (nodes: BizDomainNode[]): void => {
    nodes.forEach(n => {
      m.set(n.id, n);
      walk(n.children);
    });
  };
  walk(tree.value);
  return m;
});

const selected = computed<BizDomainNode | null>(() => index.value.get(selectedId.value) || null);

/** 可见行：仅渲染展开节点，折叠子树不进 DOM（4 000 节点量级下保持轻量） */
const visible = computed<Array<{ node: BizDomainNode; depth: number }>>(() => {
  const out: Array<{ node: BizDomainNode; depth: number }> = [];
  const walk = (nodes: BizDomainNode[], depth: number): void => {
    nodes.forEach(n => {
      out.push({ node: n, depth });
      if (expanded.value.has(n.id)) walk(n.children, depth + 1);
    });
  };
  walk(tree.value, 0);
  return out;
});

async function load(keepId?: string): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const query: BizDomainTreeQuery = {
      keyword: keyword.value.trim() || undefined,
      status: status.value || undefined
    };
    tree.value = await stdApi.bizDomain.tree(query);
    // 关键词命中后自动展开命中链，保证上下文可见
    if (keyword.value.trim()) {
      const ids = new Set<string>();
      const collect = (nodes: BizDomainNode[]): void => {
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
    if (keepId && index.value.has(keepId)) selectedId.value = keepId;
    else if (selectedId.value && !index.value.has(selectedId.value)) selectedId.value = '';
    if (!selectedId.value) selectedId.value = tree.value[0]?.id || '';
  } catch (e) {
    err.value = errText(e);
    tree.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  load();
}

function toggleExpand(id: string): void {
  const next = new Set(expanded.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  expanded.value = next;
}

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  parentName: '',
  form: { code: '', name: '', sort: 1, domainOwnerName: '', remark: '' },
  saving: false
});

function openCreateChild(): void {
  const p = selected.value;
  if (p && p.level >= 4) {
    toastError('领域层级最多 4 级，当前已是末级');
    return;
  }
  modal.mode = 'create';
  modal.parentName = p ? p.name : '（根领域）';
  modal.form = {
    code: '',
    name: '',
    sort: (p?.children.length || 0) + 1,
    domainOwnerName: p?.domainOwnerName || '',
    remark: p?.remark || ''
  };
  modal.show = true;
}

/** 导出业务领域树（完整扁平，不受折叠影响；遵循当前查询条件） */
function exportDomains(): void {
  const out: BizDomainNode[] = [];
  const walk = (nodes: BizDomainNode[]): void => {
    nodes.forEach(n => {
      out.push(n);
      walk(n.children || []);
    });
  };
  walk(tree.value);
  if (!out.length) {
    toastError('当前没有可导出的业务领域');
    return;
  }
  c03Csv(
    '业务领域树',
    ['领域编码', '领域名称', '层级', '排序', '状态', '领域负责人', '手册条目数', '手册数', '备注'],
    out.map(n => [
      n.code,
      n.name,
      n.level,
      n.sort,
      BIZ_DOMAIN_STATUS_MAP[n.status] || n.status,
      n.domainOwnerName || '',
      n.itemCount,
      n.handbookCount,
      n.remark || ''
    ])
  );
  toastOk(`已导出 ${out.length} 个业务领域`);
}

function openEdit(): void {
  const p = selected.value;
  if (!p) return;
  modal.mode = 'edit';
  modal.parentName = p.parentId === '0' ? '（根领域）' : index.value.get(p.parentId)?.name || '-';
  modal.form = {
    code: p.code,
    name: p.name,
    sort: p.sort,
    domainOwnerName: p.domainOwnerName || '',
    remark: p.remark || ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写领域名称');
    return;
  }
  modal.saving = true;
  try {
    const cmd: BizDomainCmd = {
      name: f.name.trim(),
      code: f.code.trim() || undefined,
      sort: Number(f.sort) || 0,
      domainOwnerName: f.domainOwnerName.trim() || null,
      remark: f.remark
    };
    if (modal.mode === 'create') {
      cmd.parentId = selected.value?.id || '0';
      const createdId = await stdApi.bizDomain.create(cmd);
      modal.show = false;
      toastOk('已新增子领域');
      await load(createdId);
    } else if (selected.value) {
      await stdApi.bizDomain.update(selected.value.id, cmd);
      modal.show = false;
      toastOk('已保存');
      await load(selected.value.id);
    }
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 移动 ----------------

const moveModal = reactive({ show: false, parentId: '0', saving: false });

/** 移动目标父级选项：排除自身与子孙节点，避免成环 */
const parentOptions = computed(() => {
  const self = selected.value;
  const opts: Array<{ label: string; value: string }> = [{ label: '（根领域）', value: '0' }];
  if (!self) return opts;
  const blocked = new Set<string>([self.id]);
  const collect = (id: string): void => {
    index.value.get(id)?.children.forEach(c => {
      blocked.add(c.id);
      collect(c.id);
    });
  };
  collect(self.id);
  const walk = (nodes: BizDomainNode[], depth: number): void => {
    nodes.forEach(n => {
      if (!blocked.has(n.id)) opts.push({ label: `${'　'.repeat(depth)}${n.name}`, value: n.id });
      walk(n.children, depth + 1);
    });
  };
  walk(tree.value, 0);
  return opts;
});

function openMove(): void {
  if (!selected.value) return;
  moveModal.parentId = selected.value.parentId;
  moveModal.show = true;
}

async function submitMove(): Promise<void> {
  if (!selected.value) return;
  moveModal.saving = true;
  try {
    await stdApi.bizDomain.move(selected.value.id, moveModal.parentId);
    moveModal.show = false;
    toastOk('已调整上级领域');
    await load(selected.value.id);
  } catch (e) {
    toastError(e);
  } finally {
    moveModal.saving = false;
  }
}

// ---------------- 启停 / 删除 ----------------

async function toggleStatus(): Promise<void> {
  const p = selected.value;
  if (!p) return;
  try {
    await stdApi.bizDomain.status(p.id, p.status === 'ENABLE' ? 'DISABLE' : 'ENABLE');
    toastOk(p.status === 'ENABLE' ? '已停用' : '已启用');
    await load(p.id);
  } catch (e) {
    toastError(e);
  }
}

async function remove(): Promise<void> {
  const p = selected.value;
  if (!p) return;
  try {
    await stdApi.bizDomain.remove(p.id);
    toastOk('已删除');
    selectedId.value = '';
    await load();
  } catch (e) {
    toastError(e);
  }
}

function goItems(): void {
  if (!selected.value) return;
  router.push({ path: '/audit/std/handbook', query: { bizNodeId: selected.value.id } });
}

function parentName(id: string): string {
  if (id === '0') return '（根领域）';
  return index.value.get(id)?.name || '-';
}

const childColumns = [
  { title: '编码', key: 'code', width: 140 },
  { title: '名称', key: 'name', minWidth: 180 },
  { title: '层级', key: 'level', width: 90, render: (c: BizDomainNode) => `L${c.level}` },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (c: BizDomainNode) => BIZ_DOMAIN_STATUS_MAP[c.status] || c.status
  },
  {
    title: '条目数',
    key: 'itemCount',
    width: 90,
    align: 'right' as const,
    render: (c: BizDomainNode) => h('span', { class: 'num' }, String(c.itemCount))
  }
];

function childRowClass(): string {
  return 'clickable';
}

function childRowProps(c: BizDomainNode): Record<string, unknown> {
  return {
    style: 'cursor: pointer',
    onClick: () => {
      selectedId.value = c.id;
    }
  };
}
</script>

<template>
  <AuditPage
    title="业务领域树"
    desc="内控手册条目挂载的业务事项主干（最多 4 级）；领域停用后不可新增条目，存在子领域或条目引用时不可删除"
  >
    <PageAiAdvice page-key="std/biz-domain" />
    <template #actions>
      <AuditFilterBar>
        <NInput
          v-model:value="keyword"
          size="small"
          placeholder="搜索领域名称 / 编码"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="status"
          size="small"
          placeholder="状态"
          clearable
          :options="BIZ_DOMAIN_STATUS_OPTIONS.map(o => ({ label: o.label, value: o.value }))"
          style="width: 110px"
          @update:value="search"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="() => load()">刷新</NButton>
      <NButton size="small" @click="exportDomains">导出</NButton>
      <NButton size="small" type="primary" @click="openCreateChild">新增根领域</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !tree.length">
      <div class="layout">
        <aside class="tree-panel">
          <div class="panel-title">业务领域树（{{ visible.length }}）</div>
          <div class="tree-list">
            <div v-if="!visible.length && !loading">
              <NEmpty description="暂无业务领域" size="small">
                <template #extra>
                  <NButton size="tiny" type="primary" @click="openCreateChild">新增根领域</NButton>
                </template>
              </NEmpty>
            </div>
            <button
              v-for="row in visible"
              :key="row.node.id"
              class="tree-row"
              :class="{ active: row.node.id === selectedId, disabled: row.node.status === 'DISABLE' }"
              :style="{ paddingLeft: 10 + row.depth * 16 + 'px' }"
              @click="selectedId = row.node.id"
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
              <span class="tree-cnt" :title="`挂接条目 ${row.node.itemCount} 条`">{{ row.node.itemCount }}</span>
            </button>
          </div>
        </aside>

        <section class="detail-panel">
          <template v-if="selected">
            <div class="detail-head">
              <div>
                <div class="d-name">
                  {{ selected.name }}
                  <span class="d-code">{{ selected.code }}</span>
                </div>
                <div class="d-meta">
                  <NTag size="small" :bordered="false" :type="selected.status === 'ENABLE' ? 'success' : 'default'">
                    {{ BIZ_DOMAIN_STATUS_MAP[selected.status] || selected.status }}
                  </NTag>
                  <NTag size="small" :bordered="false" type="info">层级 L{{ selected.level }}</NTag>
                  <span>排序 {{ selected.sort }}</span>
                  <span>挂接条目 {{ selected.itemCount }} 条</span>
                  <span>涉及手册 {{ selected.handbookCount }} 版</span>
                </div>
              </div>
              <div class="d-actions">
                <NButton size="small" type="primary" :disabled="selected.level >= 4" @click="openCreateChild">
                  新增子领域
                </NButton>
                <NButton size="small" @click="openEdit">编辑</NButton>
                <NButton size="small" @click="openMove">移动</NButton>
                <NButton size="small" @click="toggleStatus">
                  {{ selected.status === 'ENABLE' ? '停用' : '启用' }}
                </NButton>
                <NPopconfirm @positive-click="remove">
                  <template #trigger>
                    <NButton size="small" type="error" secondary>删除</NButton>
                  </template>
                  确认删除领域「{{ selected.name }}」？存在子领域或挂接条目时会被拒绝。
                </NPopconfirm>
                <NButton text type="primary" size="tiny" @click="goItems">查看条目 →</NButton>
              </div>
            </div>

            <div class="info-grid">
              <div class="info-cell">
                <label>上级领域</label>
                <span>{{ parentName(selected.parentId) }}</span>
              </div>
              <div class="info-cell">
                <label>路径</label>
                <span>{{ selected.path }}</span>
              </div>
              <div class="info-cell">
                <label>领域负责人</label>
                <span>{{ selected.domainOwnerName || '-' }}</span>
              </div>
              <div class="info-cell">
                <label>备注</label>
                <span>{{ selected.remark || '-' }}</span>
              </div>
            </div>

            <div class="sub-head">
              <span class="panel-title">下级领域（{{ selected.children.length }}）</span>
            </div>
            <NDataTable
              class="dt"
              :columns="childColumns"
              :data="selected.children"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: BizDomainNode) => r.id"
              :row-class-name="childRowClass"
              :row-props="childRowProps"
            >
              <template #empty>
                <NEmpty description="当前为末级领域，可直接挂接手册条目" size="small" />
              </template>
            </NDataTable>
          </template>
          <NEmpty v-else class="empty" description="请选择左侧领域" size="small" />
        </section>
      </div>
    </NSpin>

    <!-- 新增 / 编辑 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.mode === 'create' ? '新增子领域' : '编辑领域'"
      style="width: 520px"
    >
      <div class="form">
        <div class="f-row">
          <label>上级领域</label>
          <span class="ro">{{ modal.parentName }}</span>
        </div>
        <div class="f-row">
          <label>领域编码</label>
          <NInput
            v-model:value="modal.form.code"
            size="small"
            :disabled="modal.mode === 'edit'"
            :placeholder="modal.mode === 'create' ? '留空自动生成' : ''"
          />
        </div>
        <div class="f-row">
          <label>
            领域名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="64" placeholder="如：组织建设" />
        </div>
        <div class="f-row">
          <label>排序</label>
          <NInputNumber v-model:value="modal.form.sort" size="small" :min="0" :max="9999" style="width: 140px" />
        </div>
        <div class="f-row">
          <label>负责人</label>
          <NInput v-model:value="modal.form.domainOwnerName" size="small" placeholder="部门-姓名" />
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
    <NModal v-model:show="moveModal.show" preset="card" title="移动领域" style="width: 480px">
      <div class="form">
        <div class="f-row">
          <label>目标上级</label>
          <NSelect v-model:value="moveModal.parentId" size="small" :options="parentOptions" />
        </div>
        <div class="f-row">
          <label>当前领域</label>
          <span class="ro">{{ selected?.name }}</span>
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="moveModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="moveModal.saving" @click="submitMove">确认移动</NButton>
        </div>
      </template>
    </NModal>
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
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.tree-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: calc(100vh - 230px);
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
.tree-row.disabled .tree-name {
  text-decoration: line-through;
  opacity: 0.6;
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
.tree-cnt {
  flex: 0 0 auto;
  min-width: 20px;
  padding: 0 4px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  font-size: 11px;
  text-align: center;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.detail-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-code {
  margin-left: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--pv-muted);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
}
.info-cell {
  display: flex;
  gap: 12px;
  font-size: 12px;
  min-width: 0;
}
.info-cell label {
  flex: 0 0 110px;
  color: var(--pv-muted);
}
.info-cell span {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--pv-text);
  word-break: break-all;
}
.sub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.sub-head .panel-title {
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: 0;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.n-data-table-tr.clickable) {
  cursor: pointer;
}
.dt :deep(.n-data-table-tr.clickable:hover .n-data-table-td) {
  background: var(--pv-primary-softer);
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
</style>
