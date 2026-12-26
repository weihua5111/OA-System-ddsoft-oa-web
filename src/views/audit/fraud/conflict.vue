<script setup lang="ts">
// 20261225-chenweihua：FE-W07-08 利益冲突申报。
// 左侧申报表单（岗位/关联企业/关系类型/金额/说明），右侧我的申报历史（年度/状态筛选）与审批流转；
// 申报提交、审批通过/驳回为内存操作。数据出口：fraudIntegrityApi.conflict。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NSelect, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { fraudIntegrityApi } from '../api/fraud-integrity-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ConflictApproveAction, ConflictDecl, ConflictStatus, RelationType } from '../demo/ext/fraud-integrity';

defineOptions({ name: 'FraudConflict' });

const loading = ref(false);
const err = ref('');
const rows = ref<ConflictDecl[]>([]);

const form = reactive({ post: '', relatedCompany: '', relationType: '配偶' as RelationType, amount: 0, note: '' });

const query = reactive({ year: 2026 as number | null, status: null as ConflictStatus | null });

const STATUS_MAP: Record<ConflictStatus, { label: string; type: 'default' | 'warning' | 'success' | 'error' }> = {
  DRAFT: { label: '草稿', type: 'default' },
  PENDING: { label: '待审批', type: 'warning' },
  APPROVED: { label: '已批准', type: 'success' },
  REJECTED: { label: '已驳回', type: 'error' }
};
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as ConflictStatus[]).map(v => ({
  label: STATUS_MAP[v].label,
  value: v
}));
const RELATION_OPTIONS: RelationType[] = ['配偶', '父母', '子女', '兄弟姐妹', '本人', '其他亲属'];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await fraudIntegrityApi.conflict.page({
      year: query.year,
      status: query.status,
      pageNum: 1,
      pageSize: 50
    });
    rows.value = page.rows || [];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

function resetForm(): void {
  form.post = '';
  form.relatedCompany = '';
  form.relationType = '配偶';
  form.amount = 0;
  form.note = '';
}

async function submit(): Promise<void> {
  if (!form.post.trim()) {
    toastError('请填写当前岗位');
    return;
  }
  if (!form.relatedCompany.trim()) {
    toastError('请填写关联企业名称');
    return;
  }
  try {
    await fraudIntegrityApi.conflict.create({
      post: form.post,
      relatedCompany: form.relatedCompany,
      relationType: form.relationType,
      amount: Number(form.amount) || 0,
      note: form.note
    });
    toastOk('申报已提交审批');
    resetForm();
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 审批 ----------------

const approveModal = reactive({
  show: false,
  saving: false,
  id: '',
  action: 'APPROVED' as ConflictApproveAction,
  note: ''
});

function openApprove(row: ConflictDecl, action: ConflictApproveAction): void {
  approveModal.id = row.id;
  approveModal.action = action;
  approveModal.note = '';
  approveModal.show = true;
}

async function submitApprove(): Promise<void> {
  approveModal.saving = true;
  try {
    await fraudIntegrityApi.conflict.approve(approveModal.id, approveModal.action, approveModal.note);
    toastOk(approveModal.action === 'APPROVED' ? '已批准申报' : '已驳回申报');
    approveModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    approveModal.saving = false;
  }
}

onMounted(load);

const yearOptions = computed(() => [2026, 2025].map(y => ({ label: String(y), value: y })));

// ---------------- 申报历史表格列 ----------------

const conflictColumns = [
  { title: '编号', key: 'code', width: 100, render: (c: ConflictDecl) => h('span', { class: 'mono' }, c.code) },
  {
    title: '岗位 / 关联企业',
    key: 'company',
    render: (c: ConflictDecl) =>
      h('div', {}, [h('div', { class: 'cell-main' }, c.relatedCompany), h('div', { class: 'cell-sub' }, c.post)])
  },
  { title: '关系类型', key: 'relationType', width: 90, render: (c: ConflictDecl) => c.relationType },
  {
    title: '金额(万元)',
    key: 'amount',
    width: 100,
    render: (c: ConflictDecl) => h('span', { class: 'num' }, c.amount)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (c: ConflictDecl) =>
      h(NTag, { size: 'tiny', bordered: false, type: STATUS_MAP[c.status].type }, () => STATUS_MAP[c.status].label)
  },
  {
    title: '申报日期',
    key: 'applyDate',
    width: 110,
    render: (c: ConflictDecl) => h('span', { class: 'num' }, c.applyDate)
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (c: ConflictDecl) =>
      c.status === 'PENDING'
        ? h('div', { class: 'ops' }, [
            h(
              NButton,
              { text: true, type: 'success', size: 'tiny', onClick: () => openApprove(c, 'APPROVED') },
              () => '批准'
            ),
            h(
              NButton,
              { text: true, type: 'error', size: 'tiny', onClick: () => openApprove(c, 'REJECTED') },
              () => '驳回'
            )
          ])
        : h('span', { class: 'muted' }, c.flowNote)
  }
];
</script>

<template>
  <AuditPage title="利益冲突申报" desc="员工申报与本人岗位存在关联的亲属企业、兼职与投资关系，按制度回避并提交审批">
    <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
    <template #actions>
      <div class="filters">
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          style="width: 110px"
          @update:value="load"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="load"
        />
      </div>
    </template>
    <div class="layout">
      <PanelCard title="填报利益冲突申报">
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              当前岗位
              <i>*</i>
            </label>
            <NInput v-model:value="form.post" size="small" placeholder="如：总部财务部 · 资金主管" />
          </div>
          <div class="f-row span2">
            <label>
              关联企业
              <i>*</i>
            </label>
            <NInput v-model:value="form.relatedCompany" size="small" placeholder="关联企业名称" />
          </div>
          <div class="f-row">
            <label>关系类型</label>
            <NSelect
              v-model:value="form.relationType"
              size="small"
              :options="RELATION_OPTIONS.map(r => ({ label: r, value: r }))"
            />
          </div>
          <div class="f-row">
            <label>涉及金额（万元）</label>
            <NInput v-model:value="form.amount" size="small" type="number" min="0" />
          </div>
          <div class="f-row span2">
            <label>情况说明</label>
            <NInput
              v-model:value="form.note"
              type="textarea"
              size="small"
              :rows="3"
              maxlength="300"
              placeholder="说明关联关系、业务往来情况与拟回避事项"
            />
          </div>
        </div>
        <div class="form-foot">
          <NButton size="small" type="primary" :loading="loading" @click="submit">提交申报</NButton>
          <NButton size="small" @click="resetForm">清空</NButton>
        </div>
      </PanelCard>

      <PanelCard title="我的申报历史" extra="年度 / 状态筛选">
        <div v-if="err" class="err">加载失败：{{ err }}</div>

        <NDataTable
          class="dt"
          :columns="conflictColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无申报记录" size="small" />
          </template>
        </NDataTable>
      </PanelCard>
    </div>

    <!-- 审批 -->
    <NModal v-model:show="approveModal.show" preset="card" title="审批利益冲突申报" style="width: 560px">
      <div class="f-row span2">
        <label>审批意见</label>
        <NInput
          v-model:value="approveModal.note"
          type="textarea"
          size="small"
          :rows="3"
          maxlength="300"
          placeholder="回避要求或驳回理由（可选）"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="approveModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="approveModal.saving" @click="submitApprove">
            {{ approveModal.action === 'APPROVED' ? '确认批准' : '确认驳回' }}
          </NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: 380px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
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
.form-foot {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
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
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.cell-main) {
  color: var(--pv-text);
}
.dt :deep(.cell-sub) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.muted) {
  font-size: 11px;
  color: var(--pv-muted);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: 1fr;
  }
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
