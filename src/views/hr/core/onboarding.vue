<script setup lang="ts">
// 20261115-chenweihua：入职管理（FR-CORE-09~12，需求 §6.2）。生命周期闭环第一节点：
// 登记单（草稿）→模拟审批→生效建档（员工+首份合同+定薪，effectOnboarding 内存原子写入）。
// 依赖：demo/store、demo/source、demo/doc-actions、demo/onboarding-effect、demo/logic、core/perms、共享组件。
// 被依赖：/hr/core/onboarding 路由。
// 约束：写入口独立复核 hrCan（R29，与 applyDocAction「权限由页面控制」同口径）；
// 抽屉无扩展插槽且 HrForm 无 checkbox 类型，清单经 sections 逐项 select（完成/未完成）勾选。
import { computed, h, ref, watch } from 'vue';
import type { HrOnboarding } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrDocDrawer from '../components/hr-doc-drawer.vue';
import HrStatusTag from '../components/hr-status-tag.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, localTimestamp, nextId, pushToast } from '../demo/store';
import { backendEffect, backendWrite } from '../demo/source';
import { applyDocAction } from '../demo/doc-actions';
import { effectOnboarding } from '../demo/onboarding-effect';
import { maskPhone } from '../demo/logic';
import { HR_PERMS, hrCan } from './perms';

type DocAction = 'submit' | 'approve' | 'reject' | 'cancel' | 'resubmit';
// 20261115-chenweihua：清单勾选键带索引前缀，由模型适配器与 doc.checklist[i].done 互转，
// 不污染单据行字段；select 用字符串值（NSelect 值类型不含 boolean）。
const CHECK_KEY = 'checklistDone_';
const CHECK_OPTIONS = [
  { label: '未完成', value: '0' },
  { label: '已完成', value: '1' }
];

const canCreate = computed(() => hrCan(HR_PERMS.ONBOARDING_CREATE));
const canApprove = computed(() => hrCan(HR_PERMS.DOC_APPROVE));
const canEffect = computed(() => hrCan(HR_PERMS.ONBOARDING_EFFECT));
// 20261115-chenweihua：R49——定薪金额独立受 SALARY_VIEW 约束，只读抽屉对无授权者掩码。
const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));

const show = ref(false);
const current = ref<HrOnboarding | null>(null);
const editable = computed(() => current.value?.status === 'draft' || current.value?.status === 'rejected');

const deptOptions = computed(() => hdb.depts.map(d => ({ label: d.name, value: d.id })));
const postOptions = computed(() => hdb.posts.map(p => ({ label: p.name, value: p.id })));
const levelOptions = computed(() => hdb.levels.map(l => ({ label: l.name, value: l.id })));

const sections = computed<HrSection[]>(() => {
  const list: HrSection[] = [
    {
      title: '基本信息',
      fields: [
        { key: 'name', label: '姓名', type: 'text', required: true },
        { key: 'phone', label: '手机号', type: 'text', required: true },
        { key: 'deptId', label: '部门', type: 'select', options: deptOptions.value },
        { key: 'postId', label: '岗位', type: 'select', options: postOptions.value },
        { key: 'levelId', label: '职级', type: 'select', options: levelOptions.value },
        { key: 'plannedEntryDate', label: '计划入职日', type: 'date', required: true },
        { key: 'probationMonths', label: '试用期月数', type: 'number' },
        // R49：无 SALARY_VIEW 时编辑态定薪字段整体隐藏（数据层 salary 保持原值）；
        // 只读态保留字段位，值由 drawerModel 以「授权可见」占位。
        ...(canSalary.value || !editable.value
          ? [{ key: 'salary', label: '定薪（元/月）', type: 'number' as const }]
          : [])
      ]
    },
    { title: '附件', fields: [{ key: 'attachments', label: '附件', type: 'attachment' }] }
  ];
  const doc = current.value;
  if (doc?.checklist.length) {
    list.push({
      title: '入职准备清单',
      fields: doc.checklist.map((c, i) => ({
        key: `${CHECK_KEY}${i}`,
        label: `${c.item}（${c.owner}）`,
        type: 'select' as const,
        options: CHECK_OPTIONS
      }))
    });
  }
  return list;
});

// 20261115-chenweihua：抽屉编辑/只读共用 modelValue——编辑态给单据行字段+清单勾选键；
// 只读态给展示值（部门/岗位/职级名称、附件名称列表、清单完成文案、手机号掩码），
// 避免抽屉只读分支直渲 ID/JSON/明文（R29 附件只读名称列表口径）。
const drawerModel = computed<Record<string, any>>(() => {
  const doc = current.value;
  if (!doc) return {};
  const m: Record<string, any> = { ...doc };
  doc.checklist.forEach((c, i) => {
    m[`${CHECK_KEY}${i}`] = c.done ? '1' : '0';
  });
  if (editable.value) {
    // R49：无 SALARY_VIEW 时定薪不进表单模型（字段已隐藏），防全量 emit 回流明文。
    if (!canSalary.value) delete m.salary;
    return m;
  }
  m.deptId = hdb.depts.find(d => d.id === doc.deptId)?.name ?? '—';
  m.postId = hdb.posts.find(p => p.id === doc.postId)?.name ?? '—';
  m.levelId = hdb.levels.find(l => l.id === doc.levelId)?.name ?? '—';
  m.phone = maskPhone(doc.phone);
  // R49：只读定薪无 SALARY_VIEW 以「授权可见」占位，不泄露量级。
  m.salary = canSalary.value ? doc.salary : '授权可见';
  m.attachments = doc.attachments.map(a => a.name).join('、') || '—';
  doc.checklist.forEach((c, i) => {
    m[`${CHECK_KEY}${i}`] = c.done ? '已完成' : '未完成';
  });
  return m;
});

function onModelUpdate(v: Record<string, any>) {
  const doc = current.value;
  // 20261115-chenweihua：R29——表单写回也是写入口，独立复核创建（编辑）权，不信任抽屉可编辑态。
  if (!doc || !editable.value || !canCreate.value) return;
  doc.checklist.forEach((c, i) => {
    const key = `${CHECK_KEY}${i}`;
    if (key in v) c.done = v[key] === '1';
  });
  Object.keys(v).forEach(k => {
    if (k.startsWith(CHECK_KEY)) return;
    // 20261115-chenweihua：NInputNumber 清空给 null，数值字段落 0 避免 null 流入生效建档。
    const val = k === 'salary' || k === 'probationMonths' ? (v[k] ?? 0) : v[k];
    (doc as Record<string, any>)[k] = val;
  });
}

function openDetail(row: HrOnboarding) {
  current.value = row;
  show.value = true;
}
// 20261115-chenweihua：R29——编辑权收回即关闭残留编辑抽屉（与档案编辑模态兜底同口径）；
// 只读详情不受影响（查看不构成写入）。
watch(canCreate, v => {
  if (!v && show.value && editable.value) show.value = false;
});

function blankOnboarding(): HrOnboarding {
  return {
    id: nextId('OB'),
    status: 'draft',
    processInstanceId: '',
    approvedBy: '',
    approvedTime: '',
    approvalComment: '',
    createBy: 'HR',
    createTime: localTimestamp().slice(0, 10),
    candidateId: '',
    name: '',
    phone: '',
    deptId: '',
    postId: '',
    levelId: '',
    plannedEntryDate: '',
    employeeNo: '',
    probationMonths: 3,
    salary: 0,
    // 20261115-chenweihua：新建单据清单与种子同口径（IT/行政/部门负责人四项）；生效不依赖清单完成度。
    checklist: [
      { item: 'IT 账号开通', done: false, owner: 'IT' },
      { item: '工位安排', done: false, owner: '行政' },
      { item: '门禁办理', done: false, owner: '行政' },
      { item: '导师指定', done: false, owner: '部门负责人' }
    ],
    attachments: []
  };
}

async function onCreate() {
  // 20261115-chenweihua：R29——写入口独立复核权限，授权收回后残留调用路径一律拒写。
  if (!canCreate.value) return;
  const row = blankOnboarding();
  // 20261115-chenweihua：新建即存草稿（抽屉无独立保存按钮，提交送审即草稿→pending 入口，撤销经状态机作废）；
  // 后台态经 backendWrite 路由，创建后由回填呈现，不开本地抽屉。
  if (await backendWrite(hdb.onboardings, 'create', row)) return;
  hdb.onboardings.push(row);
  openDetail(row);
}

async function onAction(action: DocAction) {
  const doc = current.value;
  if (!doc) return;
  // 20261115-chenweihua：R31——非审批动作（submit/cancel/resubmit）是单据写操作，复核创建（编辑）权；
  // 抽屉按钮未按权限隐藏，残留调用路径一律拒写（与 R29 写边界同口径）。
  if (action !== 'approve' && action !== 'reject' && !canCreate.value) {
    pushToast('error', '无入职单据操作权限');
    return;
  }
  // 20261115-chenweihua：R29——审批是特权动作，canApprove 已隐藏按钮仍独立复核；
  // 审批意见由抽屉写回单据行（R3），applyDocAction 读 doc.approvalComment。
  if ((action === 'approve' || action === 'reject') && !canApprove.value) {
    pushToast('error', '无审批权限');
    return;
  }
  await applyDocAction(hdb.onboardings, doc, action);
}

async function effectDoc(doc: HrOnboarding) {
  // 20261115-chenweihua：R29——生效写入口独立复核权限，不信任抽屉/列表按钮可见性。
  if (!canEffect.value) {
    pushToast('error', '无入职生效权限');
    return;
  }
  // 20261115-chenweihua：R32——状态门先于路由（与 applyDocAction「先校验再路由」同口径）：
  // effected 幂等返回、非 approved 拒绝，避免后台态把非法状态发往后端。
  if (doc.status === 'effected') {
    pushToast('success', '已生效');
    return;
  }
  if (doc.status !== 'approved') {
    pushToast('error', '仅已审批通过的入职单可生效');
    return;
  }
  // B4-T2：后台态改接 POST /hr/onboarding/{id}/effect（建档+合同+定薪+留痕后端单事务），
  // 回填员工/合同/薪资沿革/台账从属集合；演示态走内存原子生效。
  if (await backendEffect('onboarding', doc.id, ['employee', 'contract', 'salaryHistory', 'changeLog'])) return;
  const r = effectOnboarding(doc);
  pushToast(r.ok ? 'success' : 'error', r.msg);
}
async function onEffect() {
  if (current.value) await effectDoc(current.value);
}

const columns = [
  { key: 'name', title: '姓名', width: 100 },
  { key: 'phone', title: '手机号', width: 140, render: (r: any) => maskPhone(r.phone) },
  { key: 'deptId', title: '部门', width: 120, render: (r: any) => hdb.depts.find(d => d.id === r.deptId)?.name ?? '' },
  { key: 'postId', title: '岗位', width: 120, render: (r: any) => hdb.posts.find(p => p.id === r.postId)?.name ?? '' },
  { key: 'plannedEntryDate', title: '计划入职日', width: 120 },
  { key: 'status', title: '状态', width: 90, render: (r: any) => h(HrStatusTag, { status: r.status }) }
];

defineExpose({ openDetail, effectDoc, onCreate });
</script>

<template>
  <HrPage title="入职管理">
    <HrCrudTable :rows="hdb.onboardings" :columns="columns" :search-keys="['name', 'phone']" @row-click="openDetail">
      <template #toolbar>
        <NButton v-if="canCreate" size="small" type="primary" @click="onCreate">新建入职单</NButton>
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
      effect-label="生效建档"
      @update:show="v => (show = v)"
      @update:model-value="onModelUpdate"
      @action="onAction"
      @effect="onEffect"
    />
  </HrPage>
</template>
