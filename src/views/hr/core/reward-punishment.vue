<script setup lang="ts">
// 20261115-chenweihua：奖惩管理（TC-CORE-28）。单据流：登记（草稿）→模拟审批→生效，
// 状态操作统一走 applyDocAction（3 参），生效仅置 effected 并留痕（奖惩本身即台账，无员工侧联动）。
// 依赖：demo/store、demo/source、demo/doc-actions、core/perms、共享组件。被依赖：/hr/core/reward-punishment 路由。
// 约束：R31 写入口独立复核 hrCan(RP_EDIT)，submit/cancel/resubmit 复核编辑权、approve/reject 复核审批权；
// R32 生效状态门先于 backendWrite；R29 授权收回即关闭残留编辑抽屉。
import { computed, h, ref, watch } from 'vue';
import type { HrRewardPunishment } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrDocDrawer from '../components/hr-doc-drawer.vue';
import HrStatusTag from '../components/hr-status-tag.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, localTimestamp, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { applyDocAction } from '../demo/doc-actions';
import { HR_PERMS, hrCan } from './perms';

type DocAction = 'submit' | 'approve' | 'reject' | 'cancel' | 'resubmit';
const KIND_LABEL: Record<HrRewardPunishment['kind'], string> = { reward: '奖励', punishment: '处分' };
const kindOptions = [
  { label: '奖励', value: 'reward' },
  { label: '处分', value: 'punishment' }
];

const canEdit = computed(() => hrCan(HR_PERMS.RP_EDIT));
const canApprove = computed(() => hrCan(HR_PERMS.DOC_APPROVE));

function empName(userId: string): string {
  return hdb.employees.find(e => e.id === userId)?.name ?? userId;
}
const kindFilter = ref<string | null>(null);
const filtered = computed(() => hdb.rewardPunishments.filter(r => !kindFilter.value || r.kind === kindFilter.value));

const show = ref(false);
const current = ref<HrRewardPunishment | null>(null);
const editable = computed(() => current.value?.status === 'draft' || current.value?.status === 'rejected');

const userOptions = computed(() => hdb.employees.map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id })));
const sections = computed<HrSection[]>(() => [
  {
    title: '奖惩信息',
    fields: [
      { key: 'userId', label: '员工', type: 'select', required: true, options: userOptions.value },
      { key: 'kind', label: '奖惩类别', type: 'select', required: true, options: kindOptions },
      { key: 'category', label: '奖惩种类', type: 'text', required: true },
      { key: 'amount', label: '金额（元）', type: 'number' },
      { key: 'level', label: '级别', type: 'text' },
      { key: 'reason', label: '事由', type: 'textarea', required: true },
      { key: 'effectDate', label: '生效日期', type: 'date', required: true },
      { key: 'attachments', label: '附件', type: 'attachment' }
    ]
  }
]);

// 20261115-chenweihua：抽屉编辑/只读共用 modelValue——编辑态给单据行字段；只读态给展示值
// （员工姓名/类别文案/金额单位/附件名称列表），避免直渲 ID/JSON（R29 附件只读名称列表口径）。
const drawerModel = computed<Record<string, any>>(() => {
  const doc = current.value;
  if (!doc) return {};
  const m: Record<string, any> = { ...doc };
  if (editable.value) return m;
  m.userId = empName(doc.userId);
  m.kind = KIND_LABEL[doc.kind];
  m.amount = `${doc.amount} 元`;
  m.level = doc.level || '—';
  m.attachments = doc.attachments.map(a => a.name).join('、') || '—';
  return m;
});
function onModelUpdate(v: Record<string, any>) {
  const doc = current.value;
  // R29/R31：表单写回也是写入口，独立复核编辑权，不信任抽屉可编辑态。
  if (!doc || !editable.value || !canEdit.value) return;
  Object.keys(v).forEach(k => {
    // NInputNumber 清空给 null，金额落 0 避免 null 流入台账。
    (doc as Record<string, any>)[k] = k === 'amount' ? (v[k] ?? 0) : v[k];
  });
}

function openDetail(row: HrRewardPunishment) {
  current.value = row;
  show.value = true;
}
// R29：编辑权收回即关闭残留编辑抽屉；只读详情不受影响（查看不构成写入）。
watch(canEdit, v => {
  if (!v && show.value && editable.value) show.value = false;
});

function blankRp(): HrRewardPunishment {
  return {
    id: nextId('RP'),
    status: 'draft',
    processInstanceId: '',
    approvedBy: '',
    approvedTime: '',
    approvalComment: '',
    createBy: 'HR',
    // R16/R27/R33：创建日期取本地时钟（toISOString 是 UTC，与本地差时区偏移）。
    createTime: localTimestamp().slice(0, 10),
    userId: '',
    kind: 'reward',
    category: '',
    amount: 0,
    level: '',
    reason: '',
    effectDate: '',
    attachments: []
  };
}
async function onCreate() {
  // R31：写入口独立复核权限，授权收回后残留调用路径一律拒写。
  if (!canEdit.value) {
    pushToast('error', '无奖惩编辑权限');
    return;
  }
  const row = blankRp();
  // 新建即存草稿（提交送审即草稿→pending 入口）；后台态经 backendWrite 路由，创建后由回填呈现。
  if (await backendWrite(hdb.rewardPunishments, 'create', row)) return;
  hdb.rewardPunishments.push(row);
  openDetail(row);
}

async function onAction(action: DocAction) {
  const doc = current.value;
  if (!doc) return;
  // R31：非审批动作（submit/cancel/resubmit）是单据写操作，复核编辑权；抽屉按钮未按权限隐藏，
  // 残留调用路径一律拒写（与入职页同口径）。
  if (action !== 'approve' && action !== 'reject' && !canEdit.value) {
    pushToast('error', '无奖惩单据操作权限');
    return;
  }
  // R29：审批是特权动作，canApprove 已隐藏按钮仍独立复核；意见由抽屉写回单据行（R3）。
  if ((action === 'approve' || action === 'reject') && !canApprove.value) {
    pushToast('error', '无审批权限');
    return;
  }
  await applyDocAction(hdb.rewardPunishments, doc, action);
}

async function effectDoc(doc: HrRewardPunishment) {
  // R31：生效写入口独立复核权限，不信任抽屉/列表按钮可见性。
  if (!canEdit.value) {
    pushToast('error', '无奖惩生效权限');
    return;
  }
  // R32：状态门先于路由——effected 幂等返回、非 approved 拒绝，避免后台态把非法状态发往后端。
  if (doc.status === 'effected') {
    pushToast('success', '已生效');
    return;
  }
  if (doc.status !== 'approved') {
    pushToast('error', '仅已审批通过的奖惩单可生效');
    return;
  }
  // 后台态生效按状态更新路由（与 applyDocAction 同口径）；演示态内存置位并留痕。
  if (await backendWrite(hdb.rewardPunishments, 'update', { ...doc, status: 'effected' })) return;
  doc.status = 'effected';
  logChange({
    entity: 'doc',
    entityId: doc.id,
    entityName: doc.id,
    field: 'status',
    before: 'approved',
    after: 'effected',
    sourceDoc: doc.reason
  });
  pushToast('success', `奖惩单 ${doc.id} 已生效`);
}
async function onEffect() {
  if (current.value) await effectDoc(current.value);
}

const columns = [
  { key: 'userId', title: '员工', width: 100, render: (r: any) => empName(r.userId) },
  { key: 'kind', title: '类别', width: 80, render: (r: any) => KIND_LABEL[r.kind as HrRewardPunishment['kind']] },
  { key: 'category', title: '种类', width: 120 },
  { key: 'amount', title: '金额', width: 100, render: (r: any) => (r.amount > 0 ? `${r.amount} 元` : '—') },
  { key: 'level', title: '级别', width: 90, render: (r: any) => r.level || '—' },
  { key: 'effectDate', title: '生效日期', width: 110 },
  { key: 'status', title: '状态', width: 90, render: (r: any) => h(HrStatusTag, { status: r.status }) }
];

defineExpose({ openDetail, onCreate, onAction, effectDoc });
</script>

<template>
  <HrPage title="奖惩管理">
    <HrCrudTable
      :rows="filtered"
      :columns="columns"
      :search-keys="['userId', 'category', 'reason', 'effectDate']"
      @row-click="openDetail"
    >
      <template #toolbar>
        <NSelect
          :value="kindFilter"
          :options="kindOptions"
          placeholder="类别"
          clearable
          size="small"
          class="hr-rp__kind"
          @update:value="(v: string | null) => (kindFilter = v)"
        />
        <NButton v-if="canEdit" size="small" type="primary" @click="onCreate">新建奖惩单</NButton>
      </template>
      <template #actions="{ row }">
        <NButton text size="small" type="primary" @click="openDetail(row)">详情</NButton>
        <NButton v-if="row.status === 'approved' && canEdit" text size="small" type="success" @click="effectDoc(row)">
          生效
        </NButton>
      </template>
    </HrCrudTable>
    <HrDocDrawer
      :show="show"
      :doc="current"
      :sections="sections"
      :model-value="drawerModel"
      :can-approve="canApprove"
      effect-label="生效"
      @update:show="v => (show = v)"
      @update:model-value="onModelUpdate"
      @action="onAction"
      @effect="onEffect"
    />
  </HrPage>
</template>

<style scoped>
.hr-rp__kind {
  width: 120px;
}
</style>
