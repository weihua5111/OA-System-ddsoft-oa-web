<script setup lang="ts">
// 20261226：需求追溯 FE-W01-01（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：风险分类框架（W0）。左树右详情，最多 3 级，风险只能挂叶子分类。
// 接口：GET /audit/v1/risk/category/tree，以及 create / update / status / delete。
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PageAiAdvice from './components/PageAiAdvice.vue';
import './demo/ext/depth-advice-C03';
import { auditApi } from './api';
import { errText, toastError, toastOk } from './feedback';
import { DIMENSION_MAP, DIMENSION_OPTIONS } from './constants';
import type { RiskCategoryCmd, RiskCategoryNode } from './types';
import { c03Csv } from './demo/ext/depth-C03';

const router = useRouter();
const loading = ref(true);
const err = ref('');
const tree = ref<RiskCategoryNode[]>([]);
const selectedId = ref<string>('');
const keyword = ref('');

/** 扁平化为带层级的行，便于一次渲染与检索 */
const flat = computed(() => {
  const out: Array<RiskCategoryNode & { depth: number }> = [];
  const kw = keyword.value.trim().toLowerCase();
  const walk = (nodes: RiskCategoryNode[], depth: number, parentHit: boolean): void => {
    nodes.forEach(n => {
      const selfHit = !kw || parentHit || n.name.toLowerCase().includes(kw) || n.code.toLowerCase().includes(kw);
      if (selfHit) out.push({ ...n, depth });
      walk(
        n.children || [],
        depth + 1,
        parentHit || (kw ? n.name.toLowerCase().includes(kw) || n.code.toLowerCase().includes(kw) : false)
      );
    });
  };
  walk(tree.value, 0, false);
  if (kw)
    return out.filter(n => {
      // 保留命中节点及其祖先链：简单按 path 判定
      return (
        n.name.toLowerCase().includes(kw) ||
        n.code.toLowerCase().includes(kw) ||
        n.path.split('/').some(id => id && flatName(id).includes(kw))
      );
    });
  return out;
});

const index = computed(() => {
  const m = new Map<string, RiskCategoryNode>();
  const walk = (nodes: RiskCategoryNode[]): void => {
    nodes.forEach(n => {
      m.set(n.id, n);
      walk(n.children || []);
    });
  };
  walk(tree.value);
  return m;
});

function flatName(id: string): string {
  const hit = index.value.get(id);
  return hit ? hit.name.toLowerCase() : '';
}

const selected = computed<RiskCategoryNode | null>(() => index.value.get(selectedId.value) || null);

async function load(keepId?: string): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    tree.value = await auditApi.category.tree();
    if (keepId && index.value.has(keepId)) selectedId.value = keepId;
    else if (!selectedId.value || !index.value.has(selectedId.value)) selectedId.value = tree.value[0]?.id || '';
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(() => load());

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  parentName: '',
  dimension: 'OPERATION',
  form: { code: '', name: '', sort: 1, remark: '' },
  saving: false
});

/** 新增分类的挂载父节点；'0' 表示根分类（空树时也可创建） */
const createParentId = ref<string>('');

function openCreateRoot(): void {
  modal.mode = 'create';
  createParentId.value = '0';
  modal.parentName = '（根分类）';
  modal.dimension = 'OPERATION';
  modal.form = { code: '', name: '', sort: (tree.value?.length || 0) + 1, remark: '' };
  modal.show = true;
}

function openCreateChild(): void {
  const p = selected.value;
  if (!p) return;
  if (p.level >= 3) {
    toastError('分类层级最多 3 级，当前已是末级');
    return;
  }
  modal.mode = 'create';
  createParentId.value = p.id;
  modal.parentName = p.name;
  modal.dimension = p.dimension;
  modal.form = { code: '', name: '', sort: (p.children?.length || 0) + 1, remark: '' };
  modal.show = true;
}

function openEdit(): void {
  const p = selected.value;
  if (!p) return;
  modal.mode = 'edit';
  modal.parentName = p.parentId === '0' ? '（根分类）' : index.value.get(p.parentId)?.name || '-';
  modal.dimension = p.dimension;
  modal.form = { code: p.code, name: p.name, sort: p.sort, remark: p.remark || '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写分类名称');
    return;
  }
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      const parentId = createParentId.value || selected.value?.id || '0';
      const cmd: RiskCategoryCmd = {
        name: modal.form.name.trim(),
        code: modal.form.code.trim() || undefined,
        parentId,
        sort: Number(modal.form.sort) || 0,
        remark: modal.form.remark
      };
      const created = (await auditApi.category.create(cmd)) as RiskCategoryNode | undefined;
      modal.show = false;
      toastOk(parentId === '0' ? '已新增根分类' : '已新增子分类');
      await load(created?.id || (parentId === '0' ? undefined : parentId));
    } else {
      const p = selected.value!;
      const cmd: RiskCategoryCmd = {
        name: modal.form.name.trim(),
        code: modal.form.code.trim(),
        sort: Number(modal.form.sort) || 0,
        remark: modal.form.remark
      };
      await auditApi.category.update(p.id, cmd);
      modal.show = false;
      toastOk('已保存');
      await load(p.id);
    }
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function toggleStatus(): Promise<void> {
  const p = selected.value;
  if (!p) return;
  try {
    await auditApi.category.changeStatus(p.id, p.status === 'ENABLE' ? 'DISABLE' : 'ENABLE');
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
    await auditApi.category.remove(p.id);
    toastOk('已删除');
    selectedId.value = '';
    await load();
  } catch (e) {
    toastError(e);
  }
}

function goRisks(categoryId: string): void {
  router.push({ path: '/audit/risk/list', query: { categoryId } });
}

/** 导出当前检索结果（扁平树行，真实 CSV Blob 下载，带 BOM） */
function exportTree(): void {
  if (!flat.value.length) {
    toastError('当前没有可导出的分类数据');
    return;
  }
  c03Csv(
    '风险分类框架',
    ['分类编码', '分类名称', '风险维度', '层级', '排序', '状态', '直接挂接风险数', '备注'],
    flat.value.map(n => [
      n.code,
      n.name,
      DIMENSION_MAP[n.dimension] || n.dimension,
      n.level,
      n.sort,
      n.status === 'ENABLE' ? '启用' : '停用',
      n.riskCount,
      n.remark || ''
    ])
  );
  toastOk(`已导出 ${flat.value.length} 条分类`);
}

const childColumns = [
  { title: '编码', key: 'code', width: 160 },
  { title: '名称', key: 'name', minWidth: 180 },
  { title: '层级', key: 'level', width: 90, render: (c: RiskCategoryNode) => `L${c.level}` },
  { title: '排序', key: 'sort', width: 90 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (c: RiskCategoryNode) => (c.status === 'ENABLE' ? '启用' : '停用')
  },
  { title: '风险数', key: 'riskCount', width: 90 }
];

function childRowProps(c: RiskCategoryNode): Record<string, unknown> {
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
    title="风险分类框架"
    desc="十类风险域 → 业务子类（最多 3 级）；风险必须挂在叶子分类下，分类停用后不可新增风险"
  >
    <PageAiAdvice page-key="risk-category" />
    <template #actions>
      <NInput v-model:value="keyword" size="small" placeholder="搜索分类名称 / 编码" clearable style="width: 220px" />
      <NButton size="small" :loading="loading" @click="load(selectedId)">刷新</NButton>
      <NButton size="small" @click="exportTree">导出</NButton>
      <NButton size="small" type="primary" @click="openCreateRoot">新增根分类</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !tree.length">
      <div class="layout">
        <aside class="tree-panel">
          <div class="panel-title">风险分类树</div>
          <div class="tree-list">
            <button
              v-for="n in flat"
              :key="n.id"
              class="tree-row"
              :class="{ active: n.id === selectedId, disabled: n.status === 'DISABLE' }"
              :style="{ paddingLeft: 10 + n.depth * 16 + 'px' }"
              @click="selectedId = n.id"
            >
              <span class="tree-dot" :class="'dim-' + n.dimension.toLowerCase()" />
              <span class="tree-name">{{ n.name }}</span>
              <span class="tree-cnt" :title="`直接挂接风险 ${n.riskCount} 项`">{{ n.riskCount }}</span>
            </button>
            <div v-if="!flat.length" class="tree-empty">
              <NEmpty description="未找到匹配分类" size="small">
                <template #extra>
                  <NButton size="tiny" type="primary" @click="openCreateRoot">新增根分类</NButton>
                </template>
              </NEmpty>
            </div>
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
                  <NTag size="small" :bordered="false" type="info">
                    {{ DIMENSION_MAP[selected.dimension] || selected.dimension }}
                  </NTag>
                  <NTag size="small" :bordered="false" :type="selected.status === 'ENABLE' ? 'success' : 'default'">
                    {{ selected.status === 'ENABLE' ? '启用' : '停用' }}
                  </NTag>
                  <span>层级 L{{ selected.level }}</span>
                  <span>排序 {{ selected.sort }}</span>
                  <span>子树风险 {{ selected.riskCount }} 项</span>
                </div>
              </div>
              <div class="d-actions">
                <NButton size="small" type="primary" :disabled="selected.level >= 3" @click="openCreateChild">
                  新增子分类
                </NButton>
                <NButton size="small" @click="openEdit">编辑</NButton>
                <NButton size="small" @click="toggleStatus">
                  {{ selected.status === 'ENABLE' ? '停用' : '启用' }}
                </NButton>
                <NPopconfirm @positive-click="remove">
                  <template #trigger>
                    <NButton size="small" type="error" secondary>删除</NButton>
                  </template>
                  确认删除分类「{{ selected.name }}」？存在子分类或已挂风险时会被拒绝。
                </NPopconfirm>
              </div>
            </div>

            <div class="info-grid">
              <div class="info-cell">
                <label>分类路径</label>
                <span>{{ selected.path }}</span>
              </div>
              <div class="info-cell">
                <label>上级分类</label>
                <span>{{ selected.parentId === '0' ? '（根分类）' : index.get(selected.parentId)?.name || '-' }}</span>
              </div>
              <div class="info-cell">
                <label>风险维度（继承）</label>
                <span>{{ DIMENSION_MAP[selected.dimension] || selected.dimension }}</span>
              </div>
              <div class="info-cell">
                <label>说明</label>
                <span>{{ selected.remark || '-' }}</span>
              </div>
            </div>

            <div class="sub-head">
              <span class="sub-title">下级分类（{{ selected.children?.length || 0 }}）</span>
              <NButton text type="primary" size="tiny" @click="goRisks(selected.id)">查看该分类下风险 →</NButton>
            </div>
            <NDataTable
              class="dt"
              :columns="childColumns"
              :data="selected.children || []"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(c: RiskCategoryNode) => c.id"
              :row-props="childRowProps"
            >
              <template #empty>
                <NEmpty
                  :description="`当前为叶子分类${selected.level >= 3 ? '（已达最大层级）' : ''}，可直接挂接风险`"
                  size="small"
                />
              </template>
            </NDataTable>
          </template>
          <div v-else class="empty">
            <NEmpty description="请选择左侧分类" size="small" />
          </div>
        </section>
      </div>
    </NSpin>

    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.mode === 'create' ? (createParentId === '0' ? '新增根分类' : '新增子分类') : '编辑分类'"
      style="width: 520px"
    >
      <div class="form">
        <div class="f-row">
          <label>上级分类</label>
          <span class="ro">{{ modal.parentName }}</span>
        </div>
        <div v-if="modal.mode === 'create'" class="f-row">
          <label>风险维度</label>
          <NSelect
            :value="modal.dimension"
            size="small"
            disabled
            :options="DIMENSION_OPTIONS.map(o => ({ label: o.label, value: o.value }))"
          />
        </div>
        <div class="f-row">
          <label>分类编码</label>
          <NInput
            v-model:value="modal.form.code"
            size="small"
            :placeholder="modal.mode === 'create' ? '留空自动生成' : ''"
          />
        </div>
        <div class="f-row">
          <label>
            分类名称
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.name"
            size="small"
            maxlength="64"
            show-count
            placeholder="如：合同签订与履约风险"
          />
        </div>
        <div class="f-row">
          <label>排序</label>
          <NInputNumber v-model:value="modal.form.sort" size="small" :min="0" :max="9999" style="width: 140px" />
        </div>
        <div class="f-row">
          <label>说明</label>
          <NInput v-model:value="modal.form.remark" type="textarea" size="small" :rows="2" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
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
  gap: 2px;
  max-height: calc(100vh - 230px);
  overflow-y: auto;
}
.tree-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 30px;
  padding-right: 8px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  transition:
    background 0.15s ease,
    color 0.15s ease;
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
.tree-dot {
  flex: 0 0 auto;
  width: 7px;
  height: 7px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-faint);
}
.dim-strategy {
  background: #6a5acd;
}
.dim-finance {
  background: #2f9e6e;
}
.dim-operation {
  background: #5b7bb5;
}
.dim-compliance {
  background: #d99a1c;
}
.dim-it {
  background: #2b8fa8;
}
.dim-fraud {
  background: #c0392b;
}
.dim-integrity {
  background: #8a6d3b;
}
/* 20261227-chenweihua：新增风险维度圆点配色 */
.dim-market {
  background: #c25b7a;
}
.dim-hse {
  background: #3a8f7a;
}
.dim-reputation {
  background: #8e6cc9;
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
  gap: 8px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
  margin: 12px 0;
  padding: 12px 0;
  border-top: 1px solid var(--pv-border-soft);
  border-bottom: 1px solid var(--pv-border-soft);
}
.info-cell {
  display: flex;
  gap: 10px;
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
.sub-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.n-data-table-tr:hover .n-data-table-td) {
  background: var(--pv-primary-softer);
}
.tree-empty {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}
.empty {
  display: flex;
  justify-content: center;
  padding: 20px;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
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
  gap: 8px;
}
</style>
