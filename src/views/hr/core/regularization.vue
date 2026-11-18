<script setup lang="ts">
// 20261115-chenweihua：转正管理（需求 §6.2）。试用期员工发起转正单→模拟审批→生效更新档案
// （empStatus/formalDate/职级/调薪版本，effectRegularization 内存原子写入）。
// 依赖：demo/store、demo/source、demo/doc-actions、demo/hr-effects、demo/logic、core/perms、共享组件。
// 被依赖：/hr/core/regularization 路由。
// 约束：R31 写入口独立复核 hrCan；R32 生效状态门先于 backendWrite 路由；
// 到期预警与提醒中心同口径（0≤距到期≤15 天，buildReminders regular 分支）。
import { computed, h, ref, watch } from 'vue';
import { NTag } from 'naive-ui';
import type { HrRegularization } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrDocDrawer from '../components/hr-doc-drawer.vue';
import HrStatusTag from '../components/hr-status-tag.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, localTimestamp, nextId, pushToast } from '../demo/store';
import { backendEffect, backendWrite } from '../demo/source';
import { applyDocAction } from '../demo/doc-actions';
import { effectRegularization } from '../demo/hr-effects';
import { addMonths } from '../demo/logic';
import { HR_PERMS, hrCan } from './perms';

type DocAction = 'submit' | 'approve' | 'reject' | 'cancel' | 'resubmit';

const canCreate = computed(() => hrCan(HR_PERMS.REGULAR_CREATE));
const canApprove = computed(() => hrCan(HR_PERMS.DOC_APPROVE));
// 20261115-chenweihua：R49——调薪金额独立受 SALARY_VIEW 约束：deptManager 可办转正但未必可看薪。
const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));
// 20261115-chenweihua：perms.ts 未设转正独立 effect 码，生效与创建同属域内写边界（与 hr-effects 复核同码）。
const canEffect = canCreate;

const show = ref(false);
const current = ref<HrRegularization | null>(null);
const editable = computed(() => current.value?.status === 'draft' || current.value?.status === 'rejected');

const showCreate = ref(false);
const createUserId = ref<string | null>(null);

// R16/R27：日历日取本地时钟（toISOString 是 UTC，负偏移时区下会跨日）。
const today = localTimestamp().slice(0, 10);
function empOf(userId: string) {
  return hdb.employees.find(e => e.id === userId);
}
function dueDateOf(userId: string): string {
  const emp = empOf(userId);
  if (!emp || !emp.entryDate) return '';
  // R34：到期日=入职日+试用期月数，经 addMonths 月末钳制，不字符串拼接年月日。
  return addMonths(emp.entryDate, emp.probationMonths || 3);
}
function daysLeft(due: string): number | null {
  if (!due) return null;
  // 两端都是 YYYY-MM-DD（UTC 午夜解析），差值即整日数，与 logic.dayDiff 同口径。
  return Math.round((new Date(due).getTime() - new Date(today).getTime()) / 86400000);
}
function renderDaysLeft(due: string) {
  const diff = daysLeft(due);
  if (diff === null) return '—';
  const text = `${diff} 天`;
  // 与提醒中心同口径：0≤距到期≤15 天预警，逾期/远期不标。
  if (diff >= 0 && diff <= 15) return h(NTag, { size: 'small', type: 'warning', bordered: false }, () => text);
  return text;
}

// 20261115-chenweihua：同一员工已有在途单不再进入候选——生效幂等按单据，跨单重复生效会二次覆盖档案；
// 驳回单可重新提交、仍属在途，一并排除（审查 R37）。
const OPEN_STATUSES = ['draft', 'pending', 'approved', 'rejected'];
const createOptions = computed(() =>
  hdb.employees
    .filter(
      e =>
        e.empStatus === 'probation' &&
        !hdb.regularizations.some(r => r.userId === e.id && OPEN_STATUSES.includes(r.status))
    )
    .map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }))
);
const levelOptions = computed(() => hdb.levels.map(l => ({ label: l.name, value: l.id })));

const sections = computed<HrSection[]>(() => {
  const fields: HrSection['fields'] = [];
  // 只读态补员工姓名展示位（编辑态员工由发起弹窗选定，不在表单内改）。
  if (!editable.value) fields.push({ key: 'userName', label: '员工', type: 'text' });
  fields.push(
    { key: 'regularDate', label: '转正日期', type: 'date', required: true },
    { key: 'newLevelId', label: '转正后职级', type: 'select', options: levelOptions.value }
  );
  // R49：无 SALARY_VIEW 时编辑态调薪字段整体隐藏（数据层 newSalary 保持原值）；
  // 只读态保留字段位，值由 drawerModel 以「授权可见」占位。
  if (canSalary.value || !editable.value) {
    fields.push({ key: 'newSalary', label: '转正调薪（元/月，0 为不调）', type: 'number' });
  }
  fields.push(
    { key: 'summary', label: '试用期总结', type: 'textarea' },
    { key: 'evaluation', label: '考核评价', type: 'textarea' }
  );
  return [{ title: '转正信息', fields }];
});

// 20261115-chenweihua：编辑/只读共用 modelValue——只读态给展示值（员工/职级名称），
// 避免抽屉只读分支直渲 ID（与入职页 drawerModel 同口径）。
const drawerModel = computed<Record<string, any>>(() => {
  const doc = current.value;
  if (!doc) return {};
  const m: Record<string, any> = { ...doc };
  if (editable.value) {
    // R49：无 SALARY_VIEW 时调薪不进表单模型（字段已隐藏），防全量 emit 回流明文。
    if (!canSalary.value) delete m.newSalary;
    return m;
  }
  m.userName = empOf(doc.userId)?.name ?? '—';
  m.newLevelId = hdb.levels.find(l => l.id === doc.newLevelId)?.name ?? '—';
  // R49：只读调薪无 SALARY_VIEW 以「授权可见」占位，不泄露量级。
  m.newSalary = canSalary.value ? doc.newSalary : '授权可见';
  return m;
});

function onModelUpdate(v: Record<string, any>) {
  const doc = current.value;
  // R29/R31：表单写回也是写入口，独立复核创建（编辑）权，不信任抽屉可编辑态。
  if (!doc || !editable.value || !canCreate.value) return;
  Object.keys(v).forEach(k => {
    // NInputNumber/NDatePicker 清空给 null：数值落 0、日期落空串，避免 null 流入生效与 DTO。
    let val = v[k];
    if (k === 'newSalary') val ??= 0;
    if (k === 'regularDate') val ??= '';
    (doc as Record<string, any>)[k] = val;
  });
}

function openDetail(row: HrRegularization) {
  current.value = row;
  show.value = true;
}
// R29：编辑权收回即关闭残留编辑抽屉（与入职页同口径）；只读详情不受影响。
watch(canCreate, v => {
  if (!v && show.value && editable.value) show.value = false;
});

function blankRegularization(userId: string): HrRegularization {
  const emp = empOf(userId);
  return {
    id: nextId('RG'),
    status: 'draft',
    processInstanceId: '',
    approvedBy: '',
    approvedTime: '',
    approvalComment: '',
    createBy: 'HR',
    createTime: localTimestamp().slice(0, 10),
    userId,
    // 默认转正日取试用到期日（addMonths 钳制），HR 可在抽屉内改。
    regularDate: dueDateOf(userId),
    newLevelId: emp?.levelId ?? '',
    newSalary: 0,
    summary: '',
    evaluation: ''
  };
}

async function onCreate() {
  // R29/R31：写入口独立复核权限，授权收回后残留调用路径一律拒写。
  if (!canCreate.value) {
    pushToast('error', '无转正单据操作权限');
    return;
  }
  if (!createUserId.value) return;
  const row = blankRegularization(createUserId.value);
  showCreate.value = false;
  createUserId.value = null;
  // 后台态经 backendWrite 路由，创建后由回填呈现，不开本地抽屉（与入职页同口径）。
  if (await backendWrite(hdb.regularizations, 'create', row)) return;
  hdb.regularizations.push(row);
  openDetail(row);
}

async function onAction(action: DocAction) {
  const doc = current.value;
  if (!doc) return;
  // R31：非审批动作（submit/cancel/resubmit）是单据写操作，复核创建（编辑）权；
  // 抽屉按钮未按权限隐藏，残留调用路径一律拒写。
  if (action !== 'approve' && action !== 'reject' && !canCreate.value) {
    pushToast('error', '无转正单据操作权限');
    return;
  }
  // R29：审批是特权动作，canApprove 已隐藏按钮仍独立复核；意见由抽屉写回单据行（R3）。
  if ((action === 'approve' || action === 'reject') && !canApprove.value) {
    pushToast('error', '无审批权限');
    return;
  }
  await applyDocAction(hdb.regularizations, doc, action);
}

async function effectDoc(doc: HrRegularization) {
  // R31：生效写入口独立复核权限，不信任抽屉/列表按钮可见性。
  if (!canEffect.value) {
    pushToast('error', '无转正生效权限');
    return;
  }
  // R32：状态门先于路由——effected 幂等返回、非 approved 拒绝，避免后台态把非法状态发往后端。
  if (doc.status === 'effected') {
    pushToast('success', '已生效');
    return;
  }
  if (doc.status !== 'approved') {
    pushToast('error', '仅已审批通过的转正单可生效');
    return;
  }
  // B4-T2：后台态改接 POST /hr/regularization/{id}/effect（状态/正式日期/职级/调薪+留痕后端单事务）。
  if (await backendEffect('regularization', doc.id, ['employee', 'salaryHistory', 'changeLog'])) return;
  const r = effectRegularization(doc);
  pushToast(r.ok ? 'success' : 'error', r.msg);
}
async function onEffect() {
  if (current.value) await effectDoc(current.value);
}

const columns = [
  { key: 'userId', title: '员工姓名', width: 110, render: (r: any) => empOf(r.userId)?.name ?? r.userId },
  { key: 'entryDate', title: '入职日期', width: 110, render: (r: any) => empOf(r.userId)?.entryDate ?? '—' },
  { key: 'dueDate', title: '转正到期日', width: 110, render: (r: any) => dueDateOf(r.userId) || '—' },
  { key: 'daysLeft', title: '距到期天数', width: 110, render: (r: any) => renderDaysLeft(dueDateOf(r.userId)) },
  { key: 'status', title: '状态', width: 90, render: (r: any) => h(HrStatusTag, { status: r.status }) }
];

defineExpose({ openDetail, effectDoc, onCreate });
</script>

<template>
  <HrPage title="转正管理">
    <HrCrudTable
      :rows="hdb.regularizations"
      :columns="columns"
      :search-keys="['userId', 'regularDate']"
      @row-click="openDetail"
    >
      <template #toolbar>
        <NButton v-if="canCreate" size="small" type="primary" @click="showCreate = true">发起转正</NButton>
      </template>
      <template #actions="{ row }">
        <NButton text size="small" type="primary" @click="openDetail(row)">详情</NButton>
        <NButton v-if="row.status === 'approved' && canEffect" text size="small" type="success" @click="effectDoc(row)">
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
      effect-label="生效转正"
      @update:show="v => (show = v)"
      @update:model-value="onModelUpdate"
      @action="onAction"
      @effect="onEffect"
    />
    <NModal :show="showCreate" preset="card" title="发起转正" style="width: 420px" @update:show="v => (showCreate = v)">
      <NSpace vertical :size="12">
        <NSelect
          :value="createUserId"
          :options="createOptions"
          filterable
          clearable
          placeholder="选择试用期员工（已有在途转正单的不列入）"
          @update:value="(v: any) => (createUserId = v)"
        />
        <NButton type="primary" :disabled="!createUserId" @click="onCreate">生成转正草稿单</NButton>
      </NSpace>
    </NModal>
  </HrPage>
</template>
