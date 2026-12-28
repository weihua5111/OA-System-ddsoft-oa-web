<script setup lang="ts">
// 20261225-chenweihua：FE-W07-08 利益冲突申报。
// 左侧申报表单（岗位/关联企业/关系类型/金额/说明），右侧我的申报历史（年度/状态筛选）与审批流转；
// 申报提交、审批通过/驳回为内存操作。数据出口：fraudIntegrityApi.conflict。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import PanelCard from '../components/PanelCard.vue';
import { fraudIntegrityApi } from '../api/fraud-integrity-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { downloadCsv, fileStamp, removeSelectedRows } from '../demo/ext/depth-C07';
import type { ConflictApproveAction, ConflictDecl, ConflictStatus, RelationType } from '../demo/ext/fraud-integrity';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'FraudConflict' });

const loading = ref(false);
const err = ref('');
const rows = ref<ConflictDecl[]>([]);

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function nowText(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// 演示态审批轨迹（模块级响应式，会话内保留）
type TrailEntry = { at: string; action: string; operator: string; note?: string };
const trailMap = reactive<Record<string, TrailEntry[]>>({});
function ensureTrail(row: ConflictDecl): TrailEntry[] {
  if (!trailMap[row.id]) {
    trailMap[row.id] = [
      {
        at: row.applyDate,
        action: '申报提交',
        operator: row.applicant || '申报人',
        note: `${row.post} · ${row.relatedCompany}`
      },
      ...(row.status !== 'PENDING'
        ? [
            {
              at: row.applyDate,
              action: row.status === 'APPROVED' ? '审批通过（演示初始状态）' : '审批驳回（演示初始状态）',
              operator: row.approver || '审批人',
              note: row.flowNote
            }
          ]
        : [])
    ];
  }
  return trailMap[row.id];
}
function pushTrail(id: string, action: string, note?: string): void {
  trailMap[id] ||= [];
  trailMap[id].unshift({ at: nowText(), action, operator: '纪检监察部（演示）', note });
}

const historyModal = reactive({ show: false, item: null as ConflictDecl | null });
function openHistory(row: ConflictDecl): void {
  ensureTrail(row);
  historyModal.item = row;
  historyModal.show = true;
}

const form = reactive({
  editingId: null as string | null,
  post: '',
  relatedCompany: '',
  relationType: '配偶' as RelationType,
  amount: 0,
  note: ''
});

const query = reactive({ year: new Date().getFullYear() as number | null, status: null as ConflictStatus | null });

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
  form.editingId = null;
  form.post = '';
  form.relatedCompany = '';
  form.relationType = '配偶';
  form.amount = 0;
  form.note = '';
}

function editRow(row: ConflictDecl): void {
  form.editingId = row.id;
  form.post = row.post;
  form.relatedCompany = row.relatedCompany;
  form.relationType = row.relationType;
  form.amount = row.amount;
  form.note = row.note;
  window.scrollTo({ top: 0, behavior: 'smooth' });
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
  const amount = Number(form.amount);
  if (!Number.isFinite(amount) || amount < 0) {
    toastError('涉及金额必须为不小于 0 的数字');
    return;
  }
  try {
    if (form.editingId) {
      await fraudIntegrityApi.conflict.update(form.editingId, {
        post: form.post,
        relatedCompany: form.relatedCompany,
        relationType: form.relationType,
        amount,
        note: form.note
      });
      pushTrail(form.editingId, '编辑申报内容', form.relatedCompany);
      toastOk('申报内容已更新（仍为草稿/退回状态，可提交审批）');
    } else {
      await fraudIntegrityApi.conflict.create({
        post: form.post,
        relatedCompany: form.relatedCompany,
        relationType: form.relationType,
        amount,
        note: form.note
      });
      toastOk('申报已提交审批');
    }
    resetForm();
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function submitRow(row: ConflictDecl): Promise<void> {
  try {
    await fraudIntegrityApi.conflict.submit(row.id);
    pushTrail(row.id, '提交审批', '草稿/退回件重新提交');
    toastOk('已提交审批');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function removeRow(row: ConflictDecl): Promise<void> {
  try {
    await fraudIntegrityApi.conflict.remove(row.id);
    toastOk('申报记录已删除（演示内存态，刷新后复位）');
    if (form.editingId === row.id) resetForm();
    await load();
  } catch (e) {
    toastError(e);
  }
}

const checkedRowKeys = ref<Array<string | number>>([]);
const batchRemoving = ref(false);

function onCheckChange(keys: Array<string | number>): void {
  checkedRowKeys.value = keys;
}

async function batchRemoveRows(): Promise<void> {
  if (!checkedRowKeys.value.length || batchRemoving.value) return;
  batchRemoving.value = true;
  const selectedIds = new Set(checkedRowKeys.value);
  // 仅 DRAFT/REJECTED 允许删除，PENDING/APPROVED 由数据层守卫拦截，批量时先剔除并提示
  const targets = rows.value.filter(r => selectedIds.has(r.id) && (r.status === 'DRAFT' || r.status === 'REJECTED'));
  const skipped = selectedIds.size - targets.length;
  try {
    const count = await removeSelectedRows({
      rows: targets,
      keys: targets.map(r => r.id),
      keyOf: r => r.id,
      remove: r => fraudIntegrityApi.conflict.remove(r.id)
    });
    checkedRowKeys.value = [];
    toastOk(
      `已批量删除 ${count} 条申报${skipped ? `，跳过 ${skipped} 条审批中/已批准记录` : ''}（演示内存态，刷新后复位）`
    );
    if (form.editingId && selectedIds.has(form.editingId)) resetForm();
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    batchRemoving.value = false;
  }
}

async function exportRows(): Promise<void> {
  try {
    const page = await fraudIntegrityApi.conflict.page({
      year: query.year,
      status: query.status,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选条件下没有可导出的申报记录');
      return;
    }
    downloadCsv(
      `利益冲突申报台账_${fileStamp()}.csv`,
      [
        '编号',
        '申报人',
        '年度',
        '岗位',
        '关联企业',
        '关系类型',
        '金额(万元)',
        '状态',
        '申报日期',
        '审批人',
        '审批意见',
        '情况说明'
      ],
      page.rows.map(c => [
        c.code,
        c.applicant,
        c.year,
        c.post,
        c.relatedCompany,
        c.relationType,
        c.amount,
        STATUS_MAP[c.status].label,
        c.applyDate,
        c.approver,
        c.flowNote,
        c.note
      ])
    );
    toastOk(`已导出 ${page.rows.length} 条申报记录（CSV）`);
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
  if (approveModal.action === 'REJECTED' && !approveModal.note.trim()) {
    toastError('驳回时必须填写审批意见（驳回理由）');
    return;
  }
  approveModal.saving = true;
  try {
    await fraudIntegrityApi.conflict.approve(approveModal.id, approveModal.action, approveModal.note);
    pushTrail(
      approveModal.id,
      approveModal.action === 'APPROVED' ? '审批通过' : '审批驳回',
      approveModal.note.trim() || (approveModal.action === 'APPROVED' ? '按申报内容执行回避' : '不予保留相关岗位')
    );
    toastOk(approveModal.action === 'APPROVED' ? '已批准申报，轨迹已记录' : '已驳回申报，轨迹已记录');
    approveModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    approveModal.saving = false;
  }
}

onMounted(load);

const yearOptions = computed(() => {
  const y = new Date().getFullYear();
  return [y, y - 1].map(v => ({ label: String(v), value: v }));
});

// ---------------- 申报历史表格列 ----------------

const conflictColumns: DataTableColumns<ConflictDecl> = [
  { type: 'selection' },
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
    width: 360,
    fixed: 'right',
    render: (c: ConflictDecl) => {
      const editable = c.status === 'DRAFT' || c.status === 'REJECTED';
      return h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openHistory(c) }, () => '轨迹'),
        editable
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => editRow(c) }, () => '编辑')
          : null,
        c.status === 'DRAFT'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => submitRow(c) },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '提交审批'),
                default: () => `确认提交申报「${c.code}」进入审批？`
              }
            )
          : null,
        c.status === 'PENDING'
          ? h('div', { class: 'ops-group' }, [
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
          : null,
        editable
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeRow(c) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除${c.status === 'REJECTED' ? '已驳回的' : '草稿'}申报「${c.code}」？`
              }
            )
          : null,
        !editable && c.status !== 'PENDING'
          ? h('span', { class: 'muted ellipsis', title: c.flowNote }, c.flowNote || '—')
          : null
      ]);
    }
  }
];
</script>

<template>
  <AuditPage title="利益冲突申报" desc="员工申报与本人岗位存在关联的亲属企业、兼职与投资关系，按制度回避并提交审批">
    <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
    <PageAiAdvice page-key="fraud/conflict" />
    <template #actions>
      <AuditFilterBar>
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
        <NButton size="small" @click="exportRows">导出 CSV</NButton>
        <NPopconfirm @positive-click="batchRemoveRows">
          <template #trigger>
            <NButton size="small" type="error" ghost :disabled="!checkedRowKeys.length" :loading="batchRemoving">
              批量删除
              <template v-if="checkedRowKeys.length">（{{ checkedRowKeys.length }}）</template>
            </NButton>
          </template>
          确认删除选中的 {{ checkedRowKeys.length }} 条申报？审批中/已批准记录将自动跳过。
        </NPopconfirm>
      </AuditFilterBar>
    </template>
    <div class="layout">
      <PanelCard :title="form.editingId ? `编辑申报 ${form.editingId}` : '填报利益冲突申报'">
        <div v-if="form.editingId" class="edit-tip">
          正在编辑草稿/退回申报，保存后仍需点击列表「提交审批」。
          <NButton size="tiny" text type="primary" @click="resetForm">取消编辑</NButton>
        </div>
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
            <NInput
              :value="inputText(form.amount)"
              size="small"
              :type="numberInputType"
              min="0"
              @update:value="(v: string) => setInputValue(form, 'amount', v)"
            />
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
          <NButton size="small" type="primary" :loading="loading" @click="submit">
            {{ form.editingId ? '保存修改' : '提交申报' }}
          </NButton>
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
          :checked-row-keys="checkedRowKeys"
          @update:checked-row-keys="onCheckChange"
        >
          <template #empty>
            <NEmpty description="当前筛选下暂无申报记录" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="resetForm">新增申报</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </PanelCard>
    </div>

    <!-- 审批 -->
    <NModal v-model:show="approveModal.show" preset="card" title="审批利益冲突申报" class="approve-modal">
      <div class="f-row span2">
        <label>
          审批意见
          <i v-if="approveModal.action === 'REJECTED'">*</i>
        </label>
        <NInput
          v-model:value="approveModal.note"
          type="textarea"
          size="small"
          :rows="3"
          maxlength="300"
          :placeholder="approveModal.action === 'REJECTED' ? '驳回必须填写理由' : '回避要求或审批意见（可选）'"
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

    <!-- 审批轨迹 -->
    <NModal v-model:show="historyModal.show" preset="card" title="申报审批轨迹" class="history-modal">
      <div v-if="historyModal.item" class="history-body">
        <div class="history-head">
          <span class="mono">{{ historyModal.item.code }}</span>
          <NTag size="small" :bordered="false" :type="STATUS_MAP[historyModal.item.status].type">
            {{ STATUS_MAP[historyModal.item.status].label }}
          </NTag>
        </div>
        <ul class="trail-list">
          <li v-for="(t, i) in trailMap[historyModal.item.id] || []" :key="i" class="trail-item">
            <span class="trail-dot" />
            <div class="trail-body">
              <div class="trail-head">
                <b>{{ t.action }}</b>
                <span class="mono">{{ t.at }}</span>
              </div>
              <div class="trail-meta">
                {{ t.operator }}
                <template v-if="t.note">· {{ t.note }}</template>
              </div>
            </div>
          </li>
        </ul>
      </div>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: 380px minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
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
.edit-tip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
  padding: 6px 10px;
  border: 1px solid var(--pv-primary);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
  font-size: 12px;
  color: var(--pv-text-2);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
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
.approve-modal {
  width: 560px;
  max-width: 92vw;
}
.history-modal {
  width: 560px;
  max-width: 92vw;
}
.history-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
  font-size: 12px;
}
.ops-group {
  display: inline-flex;
  gap: 8px;
}
.ellipsis {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 150px;
}
.trail-list {
  list-style: none;
  margin: 0;
  padding: 0 0 0 4px;
}
.trail-item {
  position: relative;
  display: flex;
  gap: 10px;
  padding: 0 0 14px 14px;
  border-left: 1px solid var(--pv-border-soft);
}
.trail-item:last-child {
  padding-bottom: 0;
}
.trail-dot {
  position: absolute;
  left: -4px;
  top: 3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.trail-body {
  min-width: 0;
}
.trail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text);
}
.trail-head .mono {
  font-size: 11px;
  color: var(--pv-muted);
}
.trail-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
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
