<script setup lang="ts">
// 20261225-chenweihua：FE-G1-04 独立性声明。
// 成员声明事项（亲属关系 / 持股 / 任职 / 业务往来 / 其他）、利益冲突、复核状态；提交声明、复核通过、标记需回避 / 已回避。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import GapBCrudHost from '../components/gap/gapB-CrudHost.vue';
import GapBRowOps from '../components/gap/gapB-RowOps.vue';
import { type GapBField } from '../components/gap/gapB-kit';
import { projectApi } from '../api/project-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { DECLARE_MATTER_MAP, DECLARE_STATUS_MAP } from '../demo/ext/project-ext';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import type { AuditProject, Declaration, DeclareMatter, DeclareStatus } from '../demo/ext/project-ext';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditProjectIndependence' });

// B 批：行内编辑/删除宿主（列 render 先于下方逻辑定义，ref 提前声明）
const gapBHost = ref<InstanceType<typeof GapBCrudHost> | null>(null);

const route = useRoute();
const router = useRouter();
const pid = String(route.params.id || '');

const MATTER_OPTIONS = (Object.keys(DECLARE_MATTER_MAP) as DeclareMatter[]).map(k => ({
  label: DECLARE_MATTER_MAP[k],
  value: k
}));
const STATUS_OPTIONS = (Object.keys(DECLARE_STATUS_MAP) as DeclareStatus[]).map(k => ({
  label: DECLARE_STATUS_MAP[k],
  value: k
}));

// B 批：声明内存态编辑字段（删除由 GapBCrudHost 承载，刷新复位）
const gapBFields: GapBField[] = [
  { key: 'memberName', label: '成员姓名', required: true },
  { key: 'matter', label: '声明事项', type: 'select', options: MATTER_OPTIONS },
  {
    key: 'conflict',
    label: '利益冲突',
    type: 'select',
    options: [
      { label: '无利益冲突', value: 'NO' },
      { label: '存在利益冲突', value: 'YES' }
    ]
  },
  { key: 'declareDate', label: '声明日期', placeholder: 'YYYY-MM-DD' },
  { key: 'note', label: '说明', type: 'textarea', span: 2 }
];

function statusTagType(s: DeclareStatus): 'default' | 'warning' | 'success' | 'error' {
  if (s === 'PASSED') return 'success';
  if (s === 'AVOID_NEEDED') return 'warning';
  if (s === 'AVOIDED') return 'error';
  if (s === 'PENDING_REVIEW') return 'warning';
  return 'default';
}

const loading = ref(false);
const err = ref('');
const project = ref<AuditProject | null>(null);
const rows = ref<Declaration[]>([]);
const query = reactive({ keyword: '', matter: null as string | null, status: null as string | null });

const filtered = computed(() =>
  rows.value.filter(d => {
    if (query.matter && d.matter !== query.matter) return false;
    if (query.status && d.reviewStatus !== query.status) return false;
    if (query.keyword && !d.memberName.toLowerCase().includes(query.keyword.toLowerCase())) return false;
    return true;
  })
);

const stats = computed(() => ({
  pending: rows.value.filter(d => d.reviewStatus === 'PENDING_REVIEW' || d.reviewStatus === 'PENDING_DECLARE').length,
  passed: rows.value.filter(d => d.reviewStatus === 'PASSED').length,
  avoid: rows.value.filter(d => d.reviewStatus === 'AVOID_NEEDED' || d.reviewStatus === 'AVOIDED').length
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    project.value = await projectApi.project.get(pid);
    rows.value = await projectApi.declaration.list(pid);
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

// ---------------- 新增声明 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { memberName: '', matter: 'RELATION' as DeclareMatter, conflict: 'NO' as 'YES' | 'NO', note: '' }
});

function openCreate(): void {
  createModal.form = { memberName: '', matter: 'RELATION', conflict: 'NO', note: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.memberName.trim()) {
    toastError('请填写成员姓名');
    return;
  }
  createModal.saving = true;
  try {
    await projectApi.declaration.create({ projectId: pid, ...createModal.form });
    toastOk('声明已提交，等待复核');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 复核 ----------------

const reviewModal = reactive({
  show: false,
  saving: false,
  id: '',
  action: 'PASSED' as 'PASSED' | 'AVOID_NEEDED' | 'AVOIDED',
  opinion: ''
});

function openReview(d: Declaration, action: 'PASSED' | 'AVOID_NEEDED' | 'AVOIDED'): void {
  reviewModal.id = d.id;
  reviewModal.action = action;
  reviewModal.opinion = '';
  reviewModal.show = true;
}

async function submitReview(): Promise<void> {
  if (!reviewModal.opinion.trim()) {
    toastError('请填写复核意见');
    return;
  }
  reviewModal.saving = true;
  try {
    await projectApi.declaration.review(reviewModal.id, reviewModal.action, reviewModal.opinion.trim());
    toastOk('复核已完成，结论与意见已留痕');
    reviewModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    reviewModal.saving = false;
  }
}

async function submitDeclaration(d: Declaration): Promise<void> {
  try {
    await projectApi.declaration.submit(d.id);
    toastOk('声明已提交');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选条件下没有可导出的声明记录');
    return;
  }
  downloadCsv(
    `独立性声明_${project.value?.code || pid}.csv`,
    ['成员', '声明事项', '利益冲突', '声明日期', '复核状态', '复核人', '复核意见/说明'],
    filtered.value.map(d => [
      d.memberName,
      DECLARE_MATTER_MAP[d.matter],
      d.conflict === 'YES' ? '存在' : '无',
      d.declareDate,
      DECLARE_STATUS_MAP[d.reviewStatus],
      d.reviewer || '',
      d.note || ''
    ])
  );
  toastOk(`已导出 ${filtered.value.length} 条声明记录（CSV）`);
}

const declarationColumns = [
  { title: '成员', key: 'memberName', width: 100 },
  { title: '声明事项', key: 'matter', width: 120, render: (d: Declaration) => DECLARE_MATTER_MAP[d.matter] },
  {
    title: '利益冲突',
    key: 'conflict',
    width: 110,
    render: (d: Declaration) =>
      h(NTag, { size: 'small', bordered: false, type: d.conflict === 'YES' ? 'error' : 'success' }, () =>
        d.conflict === 'YES' ? '存在' : '无'
      )
  },
  {
    title: '声明日期',
    key: 'declareDate',
    width: 120,
    render: (d: Declaration) => h('span', { class: 'cell-mono' }, d.declareDate)
  },
  {
    title: '复核状态',
    key: 'reviewStatus',
    width: 110,
    render: (d: Declaration) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: statusTagType(d.reviewStatus) },
        () => DECLARE_STATUS_MAP[d.reviewStatus]
      )
  },
  {
    title: '复核人 / 意见',
    key: 'review',
    minWidth: 200,
    render: (d: Declaration) =>
      h('div', { class: 'cell-stack' }, [
        d.reviewStatus === 'PENDING_REVIEW' || d.reviewStatus === 'PENDING_DECLARE'
          ? h('div', { class: 'cell-text' }, `声明说明：${d.note || '无'}`)
          : h('div', { class: 'cell-text' }, `复核意见：${d.note || '-'}`),
        h('div', { class: 'cell-sub' }, d.reviewer ? `复核人：${d.reviewer}` : '待复核')
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 300,
    render: (d: Declaration) => {
      const btns = [];
      if (d.reviewStatus === 'PENDING_DECLARE') {
        btns.push(
          h(
            NButton,
            { text: true, type: 'primary', size: 'tiny', onClick: () => submitDeclaration(d) },
            () => '提交声明'
          )
        );
      }
      if (d.reviewStatus === 'PENDING_REVIEW') {
        btns.push(
          h(
            NButton,
            { text: true, type: 'success', size: 'tiny', onClick: () => openReview(d, 'PASSED') },
            () => '通过'
          ),
          h(
            NButton,
            { text: true, type: 'warning', size: 'tiny', onClick: () => openReview(d, 'AVOID_NEEDED') },
            () => '需回避'
          )
        );
      }
      if (d.reviewStatus === 'AVOID_NEEDED') {
        btns.push(
          h(
            NButton,
            { text: true, type: 'error', size: 'tiny', onClick: () => openReview(d, 'AVOIDED') },
            () => '已回避'
          )
        );
      }
      btns.push(
        h(GapBRowOps, {
          row: d,
          editText: '编辑',
          deleteText: '删除',
          confirmTitle: `确认删除成员「${d.memberName}」的独立性声明？删除仅作用于当前页面内存态，刷新后复位。`,
          onEdit: (x: Declaration) => gapBHost.value?.openEdit(x),
          onDelete: (x: Declaration) => gapBHost.value?.remove(x)
        })
      );
      return h('div', { class: 'ops gapb-ops-cell' }, btns);
    }
  }
];
</script>

<template>
  <AuditPage
    title="独立性声明"
    desc="项目组成员独立性与利益冲突申报、复核与回避记录；存在利益冲突的成员按复核结论回避相关程序"
  >
    <AiAdvice :advice="c04Advice('project/independence')" page-key="project/independence" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput v-model:value="query.keyword" size="small" placeholder="成员姓名" clearable style="width: 160px" />
        <NSelect
          v-model:value="query.matter"
          size="small"
          placeholder="声明事项"
          clearable
          :options="MATTER_OPTIONS"
          style="width: 150px"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="复核状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 140px"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!filtered.length" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增声明</NButton>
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
            <span class="stat-num">{{ stats.pending }}</span>
            <span class="stat-label">待复核</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.passed }}</span>
            <span class="stat-label">已通过</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.avoid }}</span>
            <span class="stat-label">需回避 / 已回避</span>
          </div>
        </div>

        <div class="card">
          <NDataTable
            class="dt"
            :columns="declarationColumns"
            :data="filtered"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: Declaration) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无符合条件的声明" size="small" />
            </template>
          </NDataTable>
        </div>
      </template>
    </NSpin>

    <!-- 新增声明 -->
    <NModal v-model:show="createModal.show" preset="card" title="新增独立性声明" style="width: 520px">
      <div class="form">
        <div class="f-row">
          <label>
            成员姓名
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.memberName" size="small" />
        </div>
        <div class="f-row">
          <label>声明事项</label>
          <NSelect v-model:value="createModal.form.matter" size="small" :options="MATTER_OPTIONS" />
        </div>
        <div class="f-row">
          <label>是否冲突</label>
          <NSelect
            v-model:value="createModal.form.conflict"
            size="small"
            :options="[
              { label: '无利益冲突', value: 'NO' },
              { label: '存在利益冲突', value: 'YES' }
            ]"
          />
        </div>
        <div class="f-row span2">
          <label>说明</label>
          <NInput
            v-model:value="createModal.form.note"
            type="textarea"
            size="small"
            :rows="2"
            placeholder="如存在亲属、持股、任职或业务往来，请简要说明"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">提交声明</NButton>
        </div>
      </template>
    </NModal>

    <!-- 复核弹窗 -->
    <NModal v-model:show="reviewModal.show" preset="card" title="独立性复核" style="width: 520px">
      <div class="form">
        <div class="f-row">
          <label>复核结论</label>
          <NSelect
            v-model:value="reviewModal.action"
            size="small"
            :options="[
              { label: '通过', value: 'PASSED' },
              { label: '需回避', value: 'AVOID_NEEDED' },
              { label: '已回避', value: 'AVOIDED' }
            ]"
          />
        </div>
        <div class="f-row span2">
          <label>
            复核意见
            <i>*</i>
          </label>
          <NInput v-model:value="reviewModal.opinion" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="reviewModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="reviewModal.saving" @click="submitReview">确认复核</NButton>
        </div>
      </template>
    </NModal>

    <!-- B 批：编辑 / 删除独立性声明（内存态） -->
    <GapBCrudHost
      ref="gapBHost"
      v-model:rows="rows"
      :fields="gapBFields"
      id-prefix="DECL"
      title="独立性声明"
      edit-title="编辑独立性声明（演示）"
    />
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
.dt :deep(.cell-mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.cell-text) {
  color: var(--pv-text);
}
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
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
.gapb-ops-cell {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
