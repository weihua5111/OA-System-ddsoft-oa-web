<script setup lang="ts">
// 20261225-chenweihua：FE-W02-04 年度审计计划列表。
// 年度 / 状态筛选；计划条目数、预算工时、版本日期；进入编辑器、征求意见、提交审批、发布（确认弹窗后只读）、新建计划。
import { defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { planningApi } from '../api/planning-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AuditPlan, PlanStatus } from '../demo/ext/planning-ext';
import PageAiAdvice from '../components/PageAiAdvice.vue';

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
    toastOk('已提交审批，等待审批发布');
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

function requestOpinion(plan: AuditPlan): void {
  toastOk(`已向相关部门发起「${plan.title}」征求意见，意见汇总后回写计划`);
}

// ---------------- 新建计划 ----------------

const modal = reactive({ show: false, saving: false, form: { year: 2026, title: '', budgetHours: 700, remark: '' } });

function openCreate(): void {
  modal.form = { year: 2026, title: '', budgetHours: 700, remark: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.title.trim()) {
    toastError('请填写计划名称');
    return;
  }
  modal.saving = true;
  try {
    const id = await planningApi.plan.create({
      year: modal.form.year,
      title: modal.form.title.trim(),
      budgetHours: Number(modal.form.budgetHours) || 0,
      remark: modal.form.remark
    });
    toastOk('计划草稿已创建');
    modal.show = false;
    await load();
    router.push({ path: '/audit/plan/editor', query: { planId: id } });
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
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
        h(
          NButton,
          {
            text: true,
            type: 'warning',
            size: 'tiny',
            disabled: p.status !== 'DRAFT',
            onClick: () => submitReview(p)
          },
          () => '提交审批'
        )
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
      <div class="filters">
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
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建计划</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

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
        >
          <template #empty>
            <NEmpty description="暂无审计计划" size="small" />
          </template>
        </NDataTable>
      </div>
    </NSpin>

    <NModal v-model:show="modal.show" preset="card" title="新建年度审计计划" style="width: 520px">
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
          <NInput v-model:value="modal.form.budgetHours" size="small" placeholder="如：720" />
        </div>
        <div class="f-row span2">
          <label>说明</label>
          <NInput v-model:value="modal.form.remark" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">创建并编排</NButton>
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
</style>
