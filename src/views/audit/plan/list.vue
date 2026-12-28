<script setup lang="ts">
// 20261225-chenweihua：FE-W02-04 年度审计计划列表。
// 年度 / 状态筛选；计划条目数、预算工时、版本日期；进入编辑器、征求意见、提交审批、发布（确认弹窗后只读）、新建计划。
import { defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { planningApi } from '../api/planning-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AuditPlan, PlanStatus } from '../demo/ext/planning-ext';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { downloadCsv, useBatchDelete } from '../demo/ext/depth-C04';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditPlanList' });

const router = useRouter();

const STATUS_MAP: Record<PlanStatus, string> = { DRAFT: '草稿', REVIEWING: '送审中', PUBLISHED: '已发布' };

function statusTagType(s: PlanStatus): 'default' | 'warning' | 'success' {
  if (s === 'PUBLISHED') return 'success';
  if (s === 'REVIEWING') return 'warning';
  return 'default';
}

const loading = ref(false);
const err = ref('');
const rows = ref<AuditPlan[]>([]);
const query = reactive({ year: null as number | null, status: null as string | null });

const yearOptions = [
  { label: '2027 年度', value: 2027 },
  { label: '2026 年度', value: 2026 },
  { label: '2025 年度', value: 2025 }
];
const statusOptions = [
  { label: '草稿', value: 'DRAFT' },
  { label: '送审中', value: 'REVIEWING' },
  { label: '已发布', value: 'PUBLISHED' }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await planningApi.plan.page({
      year: query.year || undefined,
      status: query.status || undefined,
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

onMounted(load);

function goEditor(plan: AuditPlan): void {
  router.push({ path: '/audit/plan/editor', query: { planId: plan.id } });
}

async function submitReview(plan: AuditPlan): Promise<void> {
  try {
    await planningApi.plan.submitReview(plan.id);
    toastOk('已提交审批，提交记录已留痕');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function publish(plan: AuditPlan): Promise<void> {
  try {
    await planningApi.plan.publish(plan.id);
    toastOk('计划已发布，版本锁定只读');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 征求意见（演示态：会话级登记与历史，不做 toast 假动作） ----------------

interface OpinionEntry {
  time: string;
  depts: string;
  content: string;
  actor: string;
}

const opinionMap = reactive<Record<string, OpinionEntry[]>>({});

function nowText(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

const opinionModal = reactive({
  show: false,
  saving: false,
  planId: '',
  planTitle: '',
  depts: '',
  content: ''
});

function requestOpinion(plan: AuditPlan): void {
  opinionModal.planId = plan.id;
  opinionModal.planTitle = plan.title;
  opinionModal.depts = '';
  opinionModal.content = '';
  opinionModal.show = true;
}

async function submitOpinion(): Promise<void> {
  if (!opinionModal.depts.trim()) {
    toastError('请填写征求意见部门');
    return;
  }
  if (!opinionModal.content.trim()) {
    toastError('请填写征求意见说明');
    return;
  }
  opinionModal.saving = true;
  try {
    const entry: OpinionEntry = {
      time: nowText(),
      depts: opinionModal.depts.trim(),
      content: opinionModal.content.trim(),
      actor: '当前审计人员'
    };
    let list = opinionMap[opinionModal.planId];
    if (!list) {
      list = [];
      opinionMap[opinionModal.planId] = list;
    }
    list.unshift(entry);
    toastOk('征求意见已登记，可在本弹窗历史中查看（演示会话留痕）');
    opinionModal.depts = '';
    opinionModal.content = '';
  } finally {
    opinionModal.saving = false;
  }
}

// ---------------- 新建 / 编辑计划 ----------------

const modal = reactive({
  show: false,
  saving: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  form: { year: 2026, title: '', budgetHours: 700, remark: '' }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = { year: 2026, title: '', budgetHours: 700, remark: '' };
  modal.show = true;
}

function openEdit(plan: AuditPlan): void {
  modal.mode = 'edit';
  modal.id = plan.id;
  modal.form = { year: plan.year, title: plan.title, budgetHours: plan.budgetHours, remark: plan.remark };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.title.trim()) {
    toastError('请填写计划名称');
    return;
  }
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      const id = await planningApi.plan.create({
        year: modal.form.year,
        title: modal.form.title.trim(),
        budgetHours: modal.form.budgetHours || 0,
        remark: modal.form.remark
      });
      toastOk('计划草稿已创建');
      modal.show = false;
      await load();
      router.push({ path: '/audit/plan/editor', query: { planId: id } });
    } else {
      await planningApi.plan.update(modal.id, {
        year: modal.form.year,
        title: modal.form.title.trim(),
        budgetHours: modal.form.budgetHours || 0,
        remark: modal.form.remark
      });
      toastOk('计划信息已保存');
      modal.show = false;
      await load();
    }
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function removePlan(plan: AuditPlan): Promise<void> {
  try {
    await planningApi.plan.remove(plan.id);
    toastOk('草稿计划已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// r3：台账批量勾选删除（仅草稿，复用带守卫 plan.remove）
const batch = useBatchDelete<AuditPlan>(
  id => planningApi.plan.remove(id),
  () => rows.value,
  { reload: load, canRemove: p => p.status === 'DRAFT', nameOf: p => p.title }
);

async function onBatchRemove(): Promise<void> {
  const result = await batch.runBatchDelete();
  if (result.ok) toastOk(`已批量删除 ${result.ok} 条草稿计划`);
  if (result.failed.length) toastError(result.failed.join('；'));
}

async function exportCsv(): Promise<void> {
  try {
    const page = await planningApi.plan.page({
      year: query.year || undefined,
      status: query.status || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的计划');
      return;
    }
    downloadCsv(
      '年度审计计划导出.csv',
      ['计划编号', '计划名称', '年度', '版本', '状态', '条目数', '预算工时', '版本日期', '负责人', '说明'],
      list.map(p => [
        p.id,
        p.title,
        p.year,
        `V${p.versionNo}`,
        STATUS_MAP[p.status],
        p.entries.length,
        p.budgetHours,
        p.versionDate,
        p.owner,
        p.remark
      ])
    );
    toastOk(`已按当前筛选导出 ${list.length} 条计划（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

const columns = [
  { type: 'selection' as const, width: 40 },
  {
    title: '计划名称',
    key: 'title',
    minWidth: 220,
    render: (p: AuditPlan) =>
      h('div', [h('div', { class: 'plan-name' }, p.title), h('div', { class: 'sub-text' }, p.remark || '-')])
  },
  { title: '年度', key: 'year', width: 90 },
  {
    title: '版本',
    key: 'versionNo',
    width: 80,
    render: (p: AuditPlan) => h('span', { class: 'mono' }, `V${p.versionNo}`)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (p: AuditPlan) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(p.status) }, () => STATUS_MAP[p.status])
  },
  {
    title: '条目数',
    key: 'entryCount',
    width: 90,
    render: (p: AuditPlan) => h('span', { class: 'num' }, String(p.entries.length))
  },
  {
    title: '预算工时',
    key: 'budgetHours',
    width: 110,
    render: (p: AuditPlan) => h('span', { class: 'num' }, String(p.budgetHours))
  },
  { title: '版本日期', key: 'versionDate', width: 120 },
  {
    title: '操作',
    key: 'ops',
    width: 300,
    render: (p: AuditPlan) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => goEditor(p) }, () => '进入编辑器'),
        ...(p.status === 'DRAFT'
          ? [
              h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(p) }, () => '编辑'),
              h(
                NPopconfirm,
                { onPositiveClick: () => removePlan(p) },
                {
                  trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                  default: () => `确认删除草稿计划「${p.title}」？仅草稿可删除，删除后不可恢复。`
                }
              )
            ]
          : []),
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            disabled: p.status !== 'REVIEWING',
            onClick: () => requestOpinion(p)
          },
          () => '征求意见'
        ),
        p.status === 'DRAFT'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => submitReview(p) },
              {
                trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '提交审批'),
                default: () => `确认提交「${p.title}」进入审批？提交后草稿将锁定编辑。`
              }
            )
          : null
      ];
      if (p.status === 'REVIEWING') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => publish(p) },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '发布'),
              default: () => `确认发布「${p.title}」？发布后版本锁定只读。`
            }
          )
        );
      } else if (p.status === 'PUBLISHED') {
        btns.push(h(NTag, { size: 'tiny', bordered: false, type: 'success' }, () => '已锁定'));
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];
</script>

<template>
  <AuditPage title="年度审计计划" desc="年度内部审计计划的版本、审批与发布；已发布版本锁定只读，条目在计划编辑器中编排">
    <PageAiAdvice page-key="plan/list" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          style="width: 130px"
          @update:value="load"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="load"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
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
        确认删除选中的 {{ batch.checkedKeys.value.length }} 条计划？仅草稿可删除，送审/发布计划保留审批与版本轨迹。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新建计划</NButton>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <div class="card">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1200"
          :row-key="(r: AuditPlan) => r.id"
          :checked-row-keys="batch.checkedKeys.value"
          @update:checked-row-keys="batch.onCheckedRowKeys"
        >
          <template #empty>
            <NEmpty description="暂无审计计划" size="small" />
          </template>
        </NDataTable>
      </div>
    </NSpin>

    <NModal v-model:show="modal.show" preset="card" :title="modal.mode === 'create' ? '新建年度审计计划' : '编辑年度审计计划'" style="width: 520px">
      <div class="form">
        <div class="f-row">
          <label>计划年度</label>
          <NSelect v-model:value="modal.form.year" size="small" :options="yearOptions" />
        </div>
        <div class="f-row">
          <label>
            计划名称
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.title"
            size="small"
            maxlength="60"
            placeholder="如：2026 年度内部审计计划"
          />
        </div>
        <div class="f-row">
          <label>预算工时</label>
          <NInputNumber
            v-model:value="modal.form.budgetHours"
            size="small"
            :min="0"
            :step="10"
            :show-button="false"
            style="width: 100%"
          />
        </div>
        <div class="f-row span2">
          <label>说明</label>
          <NInput v-model:value="modal.form.remark" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">
            {{ modal.mode === 'create' ? '创建并编排' : '保存' }}
          </NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="opinionModal.show" preset="card" :title="`征求意见 · ${opinionModal.planTitle}`" style="width: 580px">
      <div class="form">
        <div class="f-row">
          <label>
            征求意见部门<i>*</i>
          </label>
          <NInput v-model:value="opinionModal.depts" size="small" placeholder="多个部门用顿号或逗号分隔" />
        </div>
        <div class="f-row span2">
          <label>
            征求意见说明<i>*</i>
          </label>
          <NInput
            v-model:value="opinionModal.content"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="说明征求意见范围、反馈时限与重点内容"
          />
        </div>
        <div v-if="opinionMap[opinionModal.planId] && opinionMap[opinionModal.planId].length" class="opinion-history">
          <div class="history-title">本次会话征求意见记录（{{ opinionMap[opinionModal.planId].length }}）</div>
          <ul>
            <li v-for="(o, i) in opinionMap[opinionModal.planId]" :key="i">
              <div class="history-head">
                <span class="mono">{{ o.time }}</span>
                <span>{{ o.depts }}</span>
                <span class="sub-text">{{ o.actor }}</span>
              </div>
              <p>{{ o.content }}</p>
            </li>
          </ul>
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="opinionModal.show = false">关闭</NButton>
          <NButton size="small" type="primary" :loading="opinionModal.saving" @click="submitOpinion">登记征求意见</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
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
.dt :deep(.plan-name),
.plan-name {
  color: var(--pv-text);
  font-weight: 500;
}
.dt :deep(.sub-text),
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.num),
.num {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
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
.opinion-history {
  border-top: 1px dashed var(--pv-border);
  padding-top: 10px;
}
.history-title {
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 6px;
}
.opinion-history ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 220px;
  overflow-y: auto;
}
.opinion-history li {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  padding: 8px 10px;
}
.history-head {
  display: flex;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
  flex-wrap: wrap;
}
.opinion-history p {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
