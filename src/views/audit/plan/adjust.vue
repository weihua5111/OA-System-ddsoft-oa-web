<script setup lang="ts">
// 20261225-chenweihua：FE-W02-06 计划调整。
// 调整申请列表 + 新建调整弹窗；审批同意 / 驳回均需填写意见；版本 diff 按字段对比调整前 / 后，变更字段高亮。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { planningApi } from '../api/planning-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import type { AuditPlan, PlanAdjust } from '../demo/ext/planning-ext';

defineOptions({ name: 'AuditPlanAdjust' });

const STATUS_MAP: Record<string, string> = { PENDING: '待审批', APPROVED: '已同意', REJECTED: '已驳回' };

function statusTagType(s: string): 'default' | 'success' | 'error' | 'warning' {
  if (s === 'APPROVED') return 'success';
  if (s === 'REJECTED') return 'error';
  return 'warning';
}

const loading = ref(false);
const err = ref('');
const rows = ref<PlanAdjust[]>([]);
const plans = ref<AuditPlan[]>([]);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [list, planPage] = await Promise.all([
      planningApi.adjust.list(),
      planningApi.plan.page({ pageNum: 1, pageSize: 50 })
    ]);
    rows.value = list;
    plans.value = planPage.rows || [];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 新建调整 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { planId: '', reason: '', field: '', before: '', after: '' }
});

const planOptions = computed(() => plans.value.map(p => ({ label: `${p.title}（V${p.versionNo}）`, value: p.id })));

function openCreate(): void {
  createModal.form = { planId: plans.value[0]?.id || '', reason: '', field: '', before: '', after: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.planId) {
    toastError('请选择关联计划');
    return;
  }
  if (!createModal.form.reason.trim()) {
    toastError('请填写调整理由');
    return;
  }
  const hasDiffInput = Boolean(
    createModal.form.field.trim() || createModal.form.before.trim() || createModal.form.after.trim()
  );
  if (hasDiffInput && (!createModal.form.field.trim() || !createModal.form.after.trim())) {
    toastError('填写版本差异时，变更字段与变更后内容均为必填');
    return;
  }
  createModal.saving = true;
  try {
    await planningApi.adjust.create({
      planId: createModal.form.planId,
      reason: createModal.form.reason.trim(),
      diffs:
        createModal.form.field.trim() && createModal.form.after.trim()
          ? [
              {
                field: createModal.form.field.trim(),
                before: createModal.form.before.trim() || '—',
                after: createModal.form.after.trim()
              }
            ]
          : []
    });
    toastOk('调整申请已提交审批');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 审批 ----------------

const auditModal = reactive({
  show: false,
  saving: false,
  row: null as PlanAdjust | null,
  opinion: '',
  action: 'APPROVE' as 'APPROVE' | 'REJECT'
});

function openAudit(row: PlanAdjust, action: 'APPROVE' | 'REJECT'): void {
  auditModal.row = row;
  auditModal.action = action;
  auditModal.opinion = '';
  auditModal.show = true;
}

async function submitAudit(): Promise<void> {
  if (!auditModal.row) return;
  if (!auditModal.opinion.trim()) {
    toastError('请填写审批意见');
    return;
  }
  auditModal.saving = true;
  try {
    if (auditModal.action === 'APPROVE') {
      await planningApi.adjust.approve(auditModal.row.id, auditModal.opinion.trim());
      toastOk('已同意调整申请，审批意见已留痕');
    } else {
      await planningApi.adjust.reject(auditModal.row.id, auditModal.opinion.trim());
      toastOk('已驳回调整申请，驳回意见已留痕');
    }
    auditModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    auditModal.saving = false;
  }
}

async function removeAdjust(row: PlanAdjust): Promise<void> {
  try {
    await planningApi.adjust.remove(row.id);
    toastOk('待审批调整申请已撤回删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(): void {
  if (!rows.value.length) {
    toastError('暂无调整申请可导出');
    return;
  }
  downloadCsv(
    '计划调整申请导出.csv',
    ['申请编号', '关联计划', '申请人', '调整理由', '差异字段', '调整前', '调整后', '状态', '审批意见', '申请时间'],
    rows.value.map(r => [
      r.id,
      r.planName,
      r.applicant,
      r.reason,
      r.diffs.map(d => d.field).join('；'),
      r.diffs.map(d => d.before).join('；'),
      r.diffs.map(d => d.after).join('；'),
      STATUS_MAP[r.status],
      r.opinion || '',
      r.createdAt
    ])
  );
  toastOk(`已导出 ${rows.value.length} 条调整申请（CSV）`);
}

const columns = [
  { title: '申请编号', key: 'id', width: 130, render: (r: PlanAdjust) => h('span', { class: 'mono' }, r.id) },
  { title: '关联计划', key: 'planName', minWidth: 160 },
  { title: '申请人', key: 'applicant', width: 100 },
  {
    title: '调整理由',
    key: 'reason',
    minWidth: 200,
    render: (r: PlanAdjust) =>
      h('div', [
        h('div', { class: 'reason' }, r.reason),
        r.opinion ? h('div', { class: 'opinion' }, `审批意见：${r.opinion}`) : null
      ])
  },
  {
    title: '版本差异（前 → 后）',
    key: 'diffs',
    width: 200,
    render: (r: PlanAdjust) =>
      r.diffs.length
        ? h(
            'div',
            r.diffs.map(d =>
              h('div', { class: 'diff-row' }, [
                h('span', { class: 'diff-field' }, d.field),
                h('span', { class: 'diff-before' }, d.before),
                h('span', { class: 'diff-arrow' }, '→'),
                h('span', { class: 'diff-after' }, d.after)
              ])
            )
          )
        : h('div', { class: 'empty-inline' }, '未登记字段差异')
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: PlanAdjust) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (r: PlanAdjust) => {
      if (r.status !== 'PENDING') return h('span', { class: 'empty-inline' }, '已办结');
      return h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openAudit(r, 'APPROVE') }, () => '同意'),
        h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => openAudit(r, 'REJECT') }, () => '驳回'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeAdjust(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认撤回删除待审批调整单「${r.id}」？已办结单据保留审批轨迹，不可删除。`
          }
        )
      ]);
    }
  }
];
</script>

<template>
  <AuditPage title="计划调整" desc="计划执行过程中的条目、工时、档期或审计组调整申请；审批留痕并对比调整前后差异">
    <AiAdvice :advice="c04Advice('plan/adjust')" page-key="plan/adjust" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!rows.length" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建调整申请</NButton>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <PanelCard title="调整申请清单" :extra="`共 ${rows.length} 项`">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: PlanAdjust) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无调整申请" size="small" />
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>

    <NModal v-model:show="createModal.show" preset="card" title="新建计划调整申请" style="width: 560px">
      <div class="form">
        <div class="f-row">
          <label>关联计划</label>
          <NSelect v-model:value="createModal.form.planId" size="small" :options="planOptions" />
        </div>
        <div class="f-row span2">
          <label>
            调整理由
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.reason" type="textarea" size="small" :rows="3" />
        </div>
        <div class="f-row">
          <label>变更字段</label>
          <NInput v-model:value="createModal.form.field" size="small" placeholder="如：启动日期 / 计划工时" />
        </div>
        <div class="f-row">
          <label>调整前</label>
          <NInput v-model:value="createModal.form.before" size="small" />
        </div>
        <div class="f-row">
          <label>调整后</label>
          <NInput v-model:value="createModal.form.after" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">提交申请</NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="auditModal.show"
      preset="card"
      :title="auditModal.action === 'APPROVE' ? '同意调整申请' : '驳回调整申请'"
      style="width: 520px"
    >
      <div class="form">
        <div v-if="auditModal.row" class="audit-reason">
          <div class="audit-plan">{{ auditModal.row.planName }}</div>
          <div class="audit-reason-text">{{ auditModal.row.reason }}</div>
        </div>
        <div class="f-row span2">
          <label>
            审批意见
            <i>*</i>
          </label>
          <NInput
            v-model:value="auditModal.opinion"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="同意 / 驳回的依据，必填留痕"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="auditModal.show = false">取消</NButton>
          <NButton size="small" :type="auditModal.action === 'APPROVE' ? 'success' : 'error'" :loading="auditModal.saving" @click="submitAudit">
            {{ auditModal.action === 'APPROVE' ? '确认同意' : '确认驳回' }}
          </NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.reason) {
  color: var(--pv-text);
}
.dt :deep(.opinion) {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.diff-row) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  margin-bottom: 4px;
}
.dt :deep(.diff-field) {
  color: var(--pv-muted);
  flex: 0 0 72px;
}
.dt :deep(.diff-before) {
  color: var(--pv-muted);
}
.dt :deep(.diff-arrow) {
  color: var(--pv-muted);
}
.dt :deep(.diff-after) {
  color: var(--pv-text);
  font-weight: 600;
  background: rgb(var(--warning-color) / 0.14);
  padding: 2px 6px;
  border-radius: var(--pv-radius-sm);
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.empty-inline),
.empty-inline {
  font-size: 11px;
  color: var(--pv-muted);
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
.audit-reason {
  padding: 12px 16px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.audit-plan {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 4px;
}
.audit-reason-text {
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
</style>
