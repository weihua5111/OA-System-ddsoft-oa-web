<script setup lang="ts">
// 20261127-chenweihua：待我审批 —— 工时提交（pmWorklogApi.approve）+ 变更待决（pmChangeApi.decide）。
// 后端约束：变更非 approved 决议必须填理由，故变更驳回理由必填；工时驳回理由选填。
import { computed, h, onMounted, ref } from 'vue';
import type { DataTableColumns, FormInst, FormRules } from 'naive-ui';
import { useMessage } from 'naive-ui';
import { pmChangeApi, pmMyApi, pmWorklogApi } from '@/service/api/pm';
import type { PmChange, PmWorklog } from '@/types/api/pm';
import { WORK_TYPE_LABEL, parseApprovals } from '@/views/pm/index/components/pmData';

const emit = defineEmits<{ (e: 'changed'): void }>();

defineOptions({ name: 'PmMyApprovalsTab' });

const message = useMessage();

const loading = ref(false);
const failed = ref(false);
const worklogs = ref<PmWorklog[]>([]);
const changes = ref<PmChange[]>([]);
const busyId = ref('');

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const data = await pmMyApi.approvals();
    if (!data) {
      failed.value = true;
      return;
    }
    const a = parseApprovals(data);
    worklogs.value = a.worklogs;
    changes.value = a.changes;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function afterAction(text: string) {
  message.success(text);
  await load();
  emit('changed');
}

async function approveWorklog(row: PmWorklog) {
  busyId.value = `w-${row.id}`;
  try {
    await pmWorklogApi.approve([String(row.id)], true);
    await afterAction('工时已通过');
  } catch {
    // 全局已提示
  } finally {
    busyId.value = '';
  }
}

async function approveChange(row: PmChange) {
  busyId.value = `c-${row.id}`;
  try {
    await pmChangeApi.decide(String(row.id), 'approved');
    await afterAction('变更已通过');
  } catch {
    // 全局已提示
  } finally {
    busyId.value = '';
  }
}

/* 驳回弹窗：kind 决定理由是否必填与提交端点 */
const rejectShow = ref(false);
const rejectSubmitting = ref(false);
const rejectTarget = ref<{ kind: 'worklog' | 'change'; id: string; title: string } | null>(null);
const rejectFormRef = ref<FormInst | null>(null);
const rejectModel = ref({ reason: '' });
const rejectRules = computed<FormRules>(() => ({
  reason:
    rejectTarget.value?.kind === 'change'
      ? [{ required: true, message: '变更驳回必须填写理由', trigger: ['input', 'blur'] }]
      : []
}));

function openReject(kind: 'worklog' | 'change', id: string, title: string) {
  rejectTarget.value = { kind, id, title };
  rejectModel.value = { reason: '' };
  rejectShow.value = true;
}

async function submitReject() {
  const target = rejectTarget.value;
  if (!target) return;
  try {
    await rejectFormRef.value?.validate();
  } catch {
    return;
  }
  rejectSubmitting.value = true;
  try {
    const reason = rejectModel.value.reason.trim() || undefined;
    if (target.kind === 'worklog') {
      await pmWorklogApi.approve([target.id], false, reason);
    } else {
      await pmChangeApi.decide(target.id, 'rejected', reason);
    }
    rejectShow.value = false;
    await afterAction('已驳回');
  } catch {
    // 全局已提示
  } finally {
    rejectSubmitting.value = false;
  }
}

function actionCell(opts: { kind: 'worklog' | 'change'; id: string; title: string; onApprove: () => void }) {
  const busy = busyId.value === `${opts.kind === 'worklog' ? 'w' : 'c'}-${opts.id}`;
  return h('div', { class: 'cell-actions' }, [
    h('button', { type: 'button', class: 'pv-link', disabled: busy, onClick: opts.onApprove }, '通过'),
    h(
      'button',
      {
        type: 'button',
        class: 'pv-link pv-link-danger',
        disabled: busy,
        onClick: () => openReject(opts.kind, opts.id, opts.title)
      },
      '驳回'
    )
  ]);
}

const worklogColumns = computed<DataTableColumns<PmWorklog>>(() => [
  { title: '提交人', key: 'userName', width: 110, ellipsis: { tooltip: true }, render: r => r.userName || '—' },
  { title: '日期', key: 'workDate', width: 110 },
  { title: '时长', key: 'hours', width: 80, render: r => `${Number(r.hours)}h` },
  {
    title: '类型',
    key: 'workType',
    width: 80,
    render: r => WORK_TYPE_LABEL[r.workType || ''] || r.workType || '—'
  },
  { title: '说明', key: 'remark', minWidth: 132, ellipsis: { tooltip: true }, render: r => r.remark || '—' },
  {
    title: '操作',
    key: 'actions',
    width: 110,
    render: r =>
      actionCell({
        kind: 'worklog',
        id: String(r.id),
        title: `${r.userName || ''} ${r.workDate} ${Number(r.hours)}h`,
        onApprove: () => approveWorklog(r)
      })
  }
]);

const changeColumns = computed<DataTableColumns<PmChange>>(() => [
  { title: '编号', key: 'changeCode', width: 120, ellipsis: { tooltip: true }, render: r => r.changeCode || '—' },
  { title: '标题', key: 'title', minWidth: 132, ellipsis: { tooltip: true } },
  {
    title: '影响',
    key: 'impact',
    width: 150,
    render: r => `${Number(r.impactDays ?? 0)} 天 / ¥${Number(r.impactCost ?? 0)}`
  },
  { title: '原因', key: 'reason', minWidth: 132, ellipsis: { tooltip: true }, render: r => r.reason || '—' },
  {
    title: '操作',
    key: 'actions',
    width: 110,
    render: r => actionCell({ kind: 'change', id: String(r.id), title: r.title, onApprove: () => approveChange(r) })
  }
]);

onMounted(load);
const modalStyle = { width: '760px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <div class="approvals-tab">
    <NAlert v-if="failed" type="error" title="审批队列加载失败">
      <button type="button" class="pv-link" @click="load">重试</button>
    </NAlert>
    <template v-else>
      <div class="pv-panel">
        <div class="pv-panel-head">
          <h3 class="pv-panel-title">工时提交</h3>
          <span class="pv-panel-extra">待审批 {{ worklogs.length }} 条</span>
        </div>
        <NSpin :show="loading" size="small">
          <NEmpty v-if="!loading && !worklogs.length" description="没有待审批的工时" />
          <NDataTable
            v-else
            class="pv-table"
            size="small"
            :bordered="false"
            :columns="worklogColumns"
            :data="worklogs"
            :max-height="360"
          />
        </NSpin>
      </div>

      <div class="pv-panel">
        <div class="pv-panel-head">
          <h3 class="pv-panel-title">变更待决</h3>
          <span class="pv-panel-extra">待决议 {{ changes.length }} 条</span>
        </div>
        <NSpin :show="loading" size="small">
          <NEmpty v-if="!loading && !changes.length" description="没有待决议的变更" />
          <NDataTable
            v-else
            class="pv-table"
            size="small"
            :bordered="false"
            :columns="changeColumns"
            :data="changes"
            :max-height="360"
          />
        </NSpin>
      </div>
    </template>

    <NModal
      v-model:show="rejectShow"
      preset="card"
      :style="modalStyle"
      title="驳回"
      class="my-approvals-tab-modal"
      :mask-closable="false"
      :bordered="false"
    >
      <p class="reject-target">{{ rejectTarget?.title }}</p>
      <NForm ref="rejectFormRef" :model="rejectModel" :rules="rejectRules" label-placement="top">
        <NFormItem label="驳回理由" path="reason" :required="rejectTarget?.kind === 'change'">
          <NInput
            v-model:value="rejectModel.reason"
            type="textarea"
            :rows="3"
            maxlength="500"
            show-count
            placeholder="说明驳回原因，将通知提交人"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="reject-footer">
          <NButton size="small" @click="rejectShow = false">取消</NButton>
          <NButton size="small" type="error" :loading="rejectSubmitting" @click="submitReject">确认驳回</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.my-approvals-tab-modal {
  width: 440px;
}
.approvals-tab {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.approvals-tab :deep(.cell-actions) {
  display: flex;
  gap: 12px;
}
.reject-target {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--pv-text-2);
}
.reject-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
