<script setup lang="ts">
// 20261226：需求追溯 FE-W03-03（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-G1-05 审前调查。
// 调查项（单位基本情况 / 组织架构 / 业务与收入构成 / 财务数据 / 内控现状 / 风险线索 / 信息系统）、
// 资料来源、调查结论、调查人、完成状态、附件数；新增调查项、标记完成、详情抽屉。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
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
import AiAdvice from '../components/AiAdvice.vue';
import { projectApi } from '../api/project-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { PRE_ITEM_TYPE_MAP, PRE_STATUS_MAP } from '../demo/ext/project-ext';
import { c04Advice, downloadCsv, useBatchDelete } from '../demo/ext/depth-C04';
import type { AuditProject, PreItem, PreItemStatus, PreItemType } from '../demo/ext/project-ext';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditProjectPreAudit' });

const route = useRoute();
const router = useRouter();
const pid = String(route.params.id || '');

const TYPE_OPTIONS = (Object.keys(PRE_ITEM_TYPE_MAP) as PreItemType[]).map(k => ({
  label: PRE_ITEM_TYPE_MAP[k],
  value: k
}));
const STATUS_OPTIONS = (Object.keys(PRE_STATUS_MAP) as PreItemStatus[]).map(k => ({
  label: PRE_STATUS_MAP[k],
  value: k
}));

function statusTagType(s: PreItemStatus): 'default' | 'warning' | 'success' {
  if (s === 'DONE') return 'success';
  if (s === 'DOING') return 'warning';
  return 'default';
}

const loading = ref(false);
const err = ref('');
const project = ref<AuditProject | null>(null);
const rows = ref<PreItem[]>([]);
const query = reactive({ keyword: '', type: null as string | null, status: null as string | null });

const filtered = computed(() =>
  rows.value.filter(i => {
    if (query.type && i.itemType !== query.type) return false;
    if (query.status && i.status !== query.status) return false;
    if (
      query.keyword &&
      ![i.conclusion, i.inspector, i.source].some(v => (v || '').toLowerCase().includes(query.keyword.toLowerCase()))
    ) {
      return false;
    }
    return true;
  })
);

const stats = computed(() => ({
  total: rows.value.length,
  done: rows.value.filter(i => i.status === 'DONE').length,
  doing: rows.value.filter(i => i.status === 'DOING').length
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    project.value = await projectApi.project.get(pid);
    rows.value = await projectApi.preItem.list(pid);
  } catch (e) {
    err.value = errText(e);
    project.value = null;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function go(path: string): void {
  router.push(path);
}

// ---------------- 新增 / 详情 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { itemType: 'UNIT_INFO' as PreItemType, source: '', conclusion: '', inspector: '', conclusionText: '' }
});

function openCreate(): void {
  modal.form = { itemType: 'UNIT_INFO', source: '', conclusion: '', inspector: '', conclusionText: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.inspector.trim()) {
    toastError('请填写调查人');
    return;
  }
  if (!modal.form.conclusion.trim()) {
    toastError('请填写调查结论');
    return;
  }
  modal.saving = true;
  try {
    await projectApi.preItem.create({ projectId: pid, ...modal.form });
    toastOk('调查项已新增');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const detail = reactive({ show: false, item: null as PreItem | null });

function openDetail(i: PreItem): void {
  detail.item = i;
  detail.show = true;
}

// ---------------- 完成确认（补充结论说明 / 附件数，留痕） ----------------

const completeModal = reactive({
  show: false,
  saving: false,
  id: '',
  conclusion: '',
  conclusionText: '',
  attachments: 0
});

function openComplete(i: PreItem): void {
  completeModal.id = i.id;
  completeModal.conclusion = i.conclusion;
  completeModal.conclusionText = i.conclusionText || '';
  completeModal.attachments = i.attachments || 0;
  completeModal.show = true;
}

async function removeItem(i: PreItem): Promise<void> {
  try {
    await projectApi.preItem.remove(i.id);
    toastOk('调查项已删除');
    if (detail.item?.id === i.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- r3：编辑未完成调查项 ----------------

const editModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { source: '', inspector: '', conclusion: '', conclusionText: '' }
});

function openEdit(i: PreItem): void {
  editModal.id = i.id;
  editModal.form = {
    source: i.source || '',
    inspector: i.inspector || '',
    conclusion: i.conclusion || '',
    conclusionText: i.conclusionText || ''
  };
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  if (!editModal.form.inspector.trim()) {
    toastError('请填写调查人');
    return;
  }
  if (!editModal.form.conclusion.trim()) {
    toastError('请填写调查结论');
    return;
  }
  editModal.saving = true;
  try {
    await projectApi.preItem.update(editModal.id, { ...editModal.form });
    toastOk('调查项已更新');
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

// ---------------- r3：批量删除（仅未完成项，复用带守卫 remove） ----------------

const batch = useBatchDelete<PreItem>(
  id => projectApi.preItem.remove(id),
  () => filtered.value,
  {
    reload: load,
    canRemove: i => i.status !== 'DONE',
    nameOf: i => `${PRE_ITEM_TYPE_MAP[i.itemType]}·${i.inspector}`
  }
);

async function onBatchRemove(): Promise<void> {
  const result = await batch.runBatchDelete();
  if (result.ok) toastOk(`已批量删除 ${result.ok} 项调查记录`);
  if (result.failed.length) toastError(result.failed.join('；'));
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选条件下没有可导出的调查项');
    return;
  }
  downloadCsv(
    `审前调查_${project.value?.code || pid}.csv`,
    ['调查类别', '资料来源', '调查结论', '结论说明', '调查人', '状态', '附件数'],
    filtered.value.map(i => [
      PRE_ITEM_TYPE_MAP[i.itemType],
      i.source,
      i.conclusion,
      i.conclusionText || '',
      i.inspector,
      PRE_STATUS_MAP[i.status],
      i.attachments
    ])
  );
  toastOk(`已导出 ${filtered.value.length} 条调查项（CSV）`);
}

async function submitComplete(): Promise<void> {
  if (!completeModal.conclusionText.trim()) {
    toastError('请填写结论说明后再标记完成');
    return;
  }
  completeModal.saving = true;
  try {
    await projectApi.preItem.update(completeModal.id, {
      conclusion: completeModal.conclusion,
      conclusionText: completeModal.conclusionText.trim(),
      attachments: Number(completeModal.attachments) || 0
    });
    await projectApi.preItem.complete(completeModal.id);
    toastOk('调查项已完成，结论与附件数已留痕');
    completeModal.show = false;
    detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    completeModal.saving = false;
  }
}

const preColumns = [
  { type: 'selection' as const, width: 40 },
  { title: '调查项', key: 'itemType', width: 150, render: (i: PreItem) => PRE_ITEM_TYPE_MAP[i.itemType] },
  { title: '资料来源', key: 'source', minWidth: 160, render: (i: PreItem) => i.source || '-' },
  {
    title: '调查结论',
    key: 'conclusion',
    minWidth: 220,
    render: (i: PreItem) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(i) }, () => i.conclusion)
  },
  { title: '调查人', key: 'inspector', width: 100 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (i: PreItem) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(i.status) }, () => PRE_STATUS_MAP[i.status])
  },
  {
    title: '附件',
    key: 'attachments',
    width: 80,
    align: 'right' as const,
    render: (i: PreItem) => h('span', { class: 'num' }, String(i.attachments))
  },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    render: (i: PreItem) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(i) }, () => '详情'),
        i.status !== 'DONE'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(i) }, () => '编辑')
          : null,
        h(
          NButton,
          { text: true, type: 'success', size: 'tiny', disabled: i.status === 'DONE', onClick: () => openComplete(i) },
          () => '标记完成'
        ),
        i.status !== 'DONE'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeItem(i) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除未完成调查项「${PRE_ITEM_TYPE_MAP[i.itemType]}」？`
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage
    title="审前调查"
    desc="进场前对被审计单位基本情况、组织架构、业务收入、财务数据、内控现状、风险线索与信息系统的调查归集"
  >
    <AiAdvice :advice="c04Advice('project/pre-audit')" page-key="project/pre-audit" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="结论 / 调查人 / 资料来源"
          clearable
          style="width: 220px"
        />
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="调查类别"
          clearable
          :options="TYPE_OPTIONS"
          style="width: 160px"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="完成状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 130px"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!filtered.length" @click="exportCsv">导出 CSV</NButton>
      <NPopconfirm @positive-click="onBatchRemove">
        <template #trigger>
          <NButton
            size="small"
            type="error"
            :disabled="!batch.checkedKeys.value.length"
            :loading="batch.batchLoading.value"
          >
            批量删除<template v-if="batch.checkedKeys.value.length">（{{ batch.checkedKeys.value.length }}）</template>
          </NButton>
        </template>
        确认删除选中的 {{ batch.checkedKeys.value.length }} 项调查记录？仅未完成项可删除，已完成项保留作业轨迹。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新增调查项</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">
        <span>加载失败：{{ err }}</span>
        <NButton size="tiny" type="primary" @click="load">重试</NButton>
      </div>
      <NEmpty v-else-if="!project && !loading" description="未找到对应项目" size="small">
        <NButton size="small" type="primary" @click="go('/audit/project/list')">返回项目列表</NButton>
      </NEmpty>

      <template v-else-if="project">
        <div class="stats">
          <div class="stat-card">
            <span class="stat-num">{{ stats.total }}</span>
            <span class="stat-label">调查项总数</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.done }}</span>
            <span class="stat-label">已完成</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.doing }}</span>
            <span class="stat-label">进行中</span>
          </div>
        </div>

        <div class="card">
          <NDataTable
            class="dt"
            :columns="preColumns"
            :data="filtered"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: PreItem) => r.id"
            :checked-row-keys="batch.checkedKeys.value"
            @update:checked-row-keys="batch.onCheckedRowKeys"
          >
            <template #empty>
              <NEmpty description="暂无符合条件的调查项" size="small" />
            </template>
          </NDataTable>
        </div>
      </template>
    </NSpin>

    <!-- 新增调查项 -->
    <NModal v-model:show="modal.show" preset="card" title="新增调查项" style="width: 560px">
      <div class="form">
        <div class="f-row">
          <label>调查类别</label>
          <NSelect v-model:value="modal.form.itemType" size="small" :options="TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>资料来源</label>
          <NInput v-model:value="modal.form.source" size="small" placeholder="如：被审计单位报送资料" />
        </div>
        <div class="f-row">
          <label>调查人</label>
          <NInput v-model:value="modal.form.inspector" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            调查结论
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.conclusion" size="small" />
        </div>
        <div class="f-row span2">
          <label>结论说明</label>
          <NInput v-model:value="modal.form.conclusionText" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 编辑调查项 -->
    <NModal v-model:show="editModal.show" preset="card" title="编辑审前调查项" style="width: 560px">
      <div class="form">
        <div class="f-row">
          <label>资料来源</label>
          <NInput v-model:value="editModal.form.source" size="small" placeholder="如：被审计单位报送资料" />
        </div>
        <div class="f-row">
          <label>调查人</label>
          <NInput v-model:value="editModal.form.inspector" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            调查结论
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.conclusion" size="small" />
        </div>
        <div class="f-row span2">
          <label>结论说明</label>
          <NInput v-model:value="editModal.form.conclusionText" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ PRE_ITEM_TYPE_MAP[detail.item.itemType] }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ PRE_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>调查人：{{ detail.item.inspector }}</span>
            <span>附件 {{ detail.item.attachments }} 份</span>
          </div>
        </div>
        <div class="d-block">
          <label>资料来源</label>
          <p>{{ detail.item.source || '-' }}</p>
        </div>
        <div class="d-block">
          <label>调查结论</label>
          <p>{{ detail.item.conclusion }}</p>
        </div>
        <div class="d-block">
          <label>结论说明</label>
          <p>{{ detail.item.conclusionText || '-' }}</p>
        </div>
        <div class="m-foot">
          <NButton size="small" @click="detail.show = false">关闭</NButton>
          <NButton
            size="small"
            type="success"
            :disabled="detail.item.status === 'DONE'"
            @click="openComplete(detail.item)"
          >
            {{ detail.item.status === 'DONE' ? '已完成' : '补充结论并完成' }}
          </NButton>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 完成确认 -->
    <NModal v-model:show="completeModal.show" preset="card" title="完成审前调查项" style="width: 520px">
      <div class="form">
        <div class="f-row span2">
          <label>调查结论</label>
          <NInput v-model:value="completeModal.conclusion" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            结论说明
            <i>*</i>
          </label>
          <NInput
            v-model:value="completeModal.conclusionText"
            type="textarea"
            size="small"
            :rows="4"
            placeholder="填写调查过程、发现与结论依据，完成后留痕"
          />
        </div>
        <div class="f-row">
          <label>附件数</label>
          <NInputNumber
            v-model:value="completeModal.attachments"
            size="small"
            :min="0"
            :show-button="false"
            style="width: 160px"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="completeModal.show = false">取消</NButton>
          <NButton size="small" type="success" :loading="completeModal.saving" @click="submitComplete">
            确认完成
          </NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.err {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
  margin-bottom: 12px;
}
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
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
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
</style>
