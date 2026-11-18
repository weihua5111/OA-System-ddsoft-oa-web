<script setup lang="ts">
// 20261115-chenweihua：人事异动（需求 §6.1/§6.2）。组合异动单（部门/岗位/职级/薪资/兼岗）→模拟审批
// →生效逐字段更新档案并留痕前后值（effectTransfer 内存原子写入）。
// 未来生效日期不自动调度：演示态由行内「到期生效」手动触发（需求 §6.1，页面顶部注明口径）。
// 依赖：demo/store、demo/source、demo/doc-actions、demo/hr-effects、core/perms、共享组件。
// 被依赖：/hr/core/transfer 路由。
// 约束：types 由 before/after 差异自动推导（裁决 R36，与 effectTransfer 差异更新同口径），无手勾入口；
// 共享抽屉无扩展插槽（引擎只消费不改），前后对照 NTable 置于列表下方选中单据区，
// 抽屉只读态以「原值 → 新值」文本对照兜底（裁决 R38，引擎插槽扩展后回迁）。
import { computed, h, ref, watch } from 'vue';
import { NTag } from 'naive-ui';
import type { HrTransfer } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrDocDrawer from '../components/hr-doc-drawer.vue';
import HrStatusTag from '../components/hr-status-tag.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, localTimestamp, nextId, pushToast } from '../demo/store';
import { backendEffect, backendWrite } from '../demo/source';
import { applyDocAction } from '../demo/doc-actions';
import { effectTransfer } from '../demo/hr-effects';
import { demoMode } from '../demo/mode';
import { HR_PERMS, hrCan } from './perms';

type DocAction = 'submit' | 'approve' | 'reject' | 'cancel' | 'resubmit';
type TransferType = HrTransfer['types'][number];

const TYPE_LABELS: Record<TransferType, string> = {
  dept: '部门',
  post: '岗位',
  level: '职级',
  salary: '薪资',
  otherPost: '兼岗'
};
// 20261115-chenweihua：新值键带前缀，由模型适配器与 doc.after 互转，不污染单据行字段。
const AFTER_KEY = 'after_';

const canCreate = computed(() => hrCan(HR_PERMS.TRANSFER_CREATE));
const canApprove = computed(() => hrCan(HR_PERMS.DOC_APPROVE));
// 20261115-chenweihua：R49——薪资金额展示/拟定独立受 SALARY_VIEW 约束：
// deptManager 持 TRANSFER_CREATE 可办异动但未必可看薪，金额一律掩码或隐藏。
const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));
// 20261115-chenweihua：perms.ts 未设异动独立 effect 码，生效与创建同属域内写边界（与 hr-effects 复核同码）。
const canEffect = canCreate;

const show = ref(false);
const current = ref<HrTransfer | null>(null);
const editable = computed(() => current.value?.status === 'draft' || current.value?.status === 'rejected');

// R16/R27：日历日取本地时钟（toISOString 是 UTC，负偏移时区下会跨日）。
const today = localTimestamp().slice(0, 10);
function empOf(userId: string) {
  return hdb.employees.find(e => e.id === userId);
}
function deptName(id: string): string {
  return hdb.depts.find(d => d.id === id)?.name ?? '—';
}
function postName(id: string): string {
  return hdb.posts.find(p => p.id === id)?.name ?? '—';
}
function levelName(id: string): string {
  return hdb.levels.find(l => l.id === id)?.name ?? '—';
}
// 20261117-chenweihua：P3-T9 审查 C1（P3-R2 批准跨 phase 修复）——排除 sourceDoc='绩效建议'：
// 建议行只是建议投影非定薪真源，before.salary 预填以其为基数会把建议当既成定薪（生效时零差异
// 误判调薪），与 hr-effects.latestSalaryOf / talent-effects.latestSalary 同口径。
function latestSalary(userId: string): number {
  const last = hdb.salaryHistory
    .filter(s => s.userId === userId && s.sourceDoc !== '绩效建议')
    .sort((a, b) => a.effectDate.localeCompare(b.effectDate))
    .pop();
  return last?.salary ?? 0;
}
// YYYY-MM-DD 字典序即日期序；仅已审批通过且生效日在未来的单据标「待到期」。
function isFuture(doc: HrTransfer): boolean {
  return doc.status === 'approved' && Boolean(doc.effectDate) && doc.effectDate > today;
}
function renderEffectDate(doc: HrTransfer) {
  const text = doc.effectDate || '—';
  if (!isFuture(doc)) return text;
  return h('span', { style: 'display:inline-flex;align-items:center;gap:6px' }, [
    text,
    h(NTag, { size: 'small', type: 'warning', bordered: false }, () => '待到期')
  ]);
}

const empOptions = computed(() =>
  hdb.employees
    .filter(e => e.empStatus === 'regular' || e.empStatus === 'probation')
    .map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }))
);
const deptOptions = computed(() => hdb.depts.map(d => ({ label: d.name, value: d.id })));
const postOptions = computed(() => hdb.posts.map(p => ({ label: p.name, value: p.id })));
const levelOptions = computed(() => hdb.levels.map(l => ({ label: l.name, value: l.id })));

const sections = computed<HrSection[]>(() => {
  if (editable.value) {
    return [
      {
        title: '异动信息',
        fields: [
          { key: 'userId', label: '员工', type: 'select', required: true, options: empOptions.value },
          { key: 'effectDate', label: '生效日期', type: 'date', required: true },
          { key: 'reason', label: '异动原因', type: 'textarea', required: true }
        ]
      },
      {
        title: '异动后信息（选员工后自动带出当前值，类型按差异自动判定）',
        fields: [
          { key: `${AFTER_KEY}deptId`, label: '新部门', type: 'select', options: deptOptions.value },
          { key: `${AFTER_KEY}postId`, label: '新岗位', type: 'select', options: postOptions.value },
          { key: `${AFTER_KEY}levelId`, label: '新职级', type: 'select', options: levelOptions.value },
          // R49：无 SALARY_VIEW 时薪资拟定字段整体隐藏，数据层 after.salary 保持原值不受影响。
          ...(canSalary.value ? [{ key: `${AFTER_KEY}salary`, label: '新薪资（元/月）', type: 'number' as const }] : [])
        ]
      }
    ];
  }
  return [
    {
      title: '异动信息',
      fields: [
        { key: 'userId', label: '员工', type: 'text' },
        { key: 'types', label: '异动类型', type: 'text' },
        { key: 'effectDate', label: '生效日期', type: 'date' },
        { key: 'reason', label: '异动原因', type: 'textarea' }
      ]
    },
    {
      title: '前后对照',
      fields: [
        { key: 'cmpDept', label: '部门', type: 'text' },
        { key: 'cmpPost', label: '岗位', type: 'text' },
        { key: 'cmpLevel', label: '职级', type: 'text' },
        { key: 'cmpSalary', label: '薪资（元/月）', type: 'text' }
      ]
    }
  ];
});

function cmpText(before: string, after: string): string {
  return before === after ? before : `${before} → ${after}`;
}
// 20261115-chenweihua：编辑/只读共用 modelValue——编辑态给勾选键+新值键；只读态给展示值
// （员工/类型名称、前后对照文本），避免抽屉只读分支直渲 ID/勾选键（与入职页同口径）。
const drawerModel = computed<Record<string, any>>(() => {
  const doc = current.value;
  if (!doc) return {};
  const m: Record<string, any> = { ...doc };
  m[`${AFTER_KEY}deptId`] = doc.after.deptId;
  m[`${AFTER_KEY}postId`] = doc.after.postId;
  m[`${AFTER_KEY}levelId`] = doc.after.levelId;
  m[`${AFTER_KEY}salary`] = doc.after.salary;
  if (editable.value) {
    // R49：无 SALARY_VIEW 时薪资金额不进表单模型（字段已隐藏），防全量 emit 回流明文；
    // 解构剔除而非 delete 动态键（no-dynamic-delete，与 hr-form 错误清除同手法）。
    if (!canSalary.value) {
      const { [`${AFTER_KEY}salary`]: _omit, ...rest } = m;
      return rest;
    }
    return m;
  }
  m.userId = empOf(doc.userId)?.name ?? '—';
  m.types = doc.types.map(t => TYPE_LABELS[t]).join('、') || '—';
  m.cmpDept = cmpText(deptName(doc.before.deptId), deptName(doc.after.deptId));
  m.cmpPost = cmpText(postName(doc.before.postId), postName(doc.after.postId));
  m.cmpLevel = cmpText(levelName(doc.before.levelId), levelName(doc.after.levelId));
  // R49：无 SALARY_VIEW 时前后对照金额以「授权可见」占位，不泄露量级。
  m.cmpSalary = canSalary.value ? cmpText(String(doc.before.salary), String(doc.after.salary)) : '授权可见';
  return m;
});

// R36：types 由 before/after 差异逐项推导（与 effectTransfer 差异更新同口径），不设手勾入口；
// otherPost 无前后值字段可比对，按现状保留单据已有标注（种子/手造单据可能携带）。
function deriveTypes(doc: HrTransfer): TransferType[] {
  const types: TransferType[] = [];
  if (doc.after.deptId !== doc.before.deptId) types.push('dept');
  if (doc.after.postId !== doc.before.postId) types.push('post');
  if (doc.after.levelId !== doc.before.levelId) types.push('level');
  if (doc.after.salary !== doc.before.salary) types.push('salary');
  if (doc.types.includes('otherPost')) types.push('otherPost');
  return types;
}

// 20261115-chenweihua：R49——薪资写回独立成函数：无 SALARY_VIEW 时薪资键不入表单，
// 保留数据层原值防缺键被 ?? 0 清零；同时收敛 onModelUpdate 圈复杂度。
function applySalary(model: Record<string, any>) {
  const doc = current.value;
  if (!doc || !canSalary.value) return;
  doc.after.salary = model[`${AFTER_KEY}salary`] ?? 0;
}

function onModelUpdate(v: Record<string, any>) {
  const doc = current.value;
  // R29/R31：表单写回也是写入口，独立复核创建（编辑）权，不信任抽屉可编辑态。
  if (!doc || !editable.value || !canCreate.value) return;
  let model = v;
  // 选择员工：自动带出 before 快照（部门/岗位/职级/最近薪资），after 重置为同值供编辑，
  // 保证未改字段生效时零差异零留痕。
  if ('userId' in v && (v.userId ?? '') !== doc.userId) {
    doc.userId = v.userId ?? '';
    const emp = empOf(doc.userId);
    doc.before = {
      deptId: emp?.deptId ?? '',
      postId: emp?.postId ?? '',
      levelId: emp?.levelId ?? '',
      salary: latestSalary(doc.userId)
    };
    doc.after = { ...doc.before };
    // R35：HrForm 全量 emit 携带变更前的 after_* 拟定值，换员工时以新 before 覆写 payload
    // 对应键再走其余写回，否则前一员工的拟定值会流入新单据 after。
    model = {
      ...v,
      [`${AFTER_KEY}deptId`]: doc.after.deptId,
      [`${AFTER_KEY}postId`]: doc.after.postId,
      [`${AFTER_KEY}levelId`]: doc.after.levelId,
      [`${AFTER_KEY}salary`]: doc.after.salary
    };
  }
  // NInputNumber/NDatePicker 清空给 null：数值落 0、其余落空串，避免 null 流入生效与 DTO。
  doc.after.deptId = model[`${AFTER_KEY}deptId`] ?? '';
  doc.after.postId = model[`${AFTER_KEY}postId`] ?? '';
  doc.after.levelId = model[`${AFTER_KEY}levelId`] ?? '';
  applySalary(model);
  // R36：after 写回后再推导，保证 types 与前后差异始终一致。
  doc.types = deriveTypes(doc);
  doc.effectDate = model.effectDate ?? '';
  doc.reason = model.reason ?? '';
}

// 20261115-chenweihua：前后对照 NTable（before/after 两列）——抽屉无插槽，功能等价落地（裁决 R38），
// 引擎插槽扩展后回迁；现置于列表下方随选中单据联动，抽屉只读态另有文本对照，两处同一数据源。
const compareRows = computed(() => {
  const doc = current.value;
  if (!doc) return [];
  return [
    { label: '部门', before: deptName(doc.before.deptId), after: deptName(doc.after.deptId) },
    { label: '岗位', before: postName(doc.before.postId), after: postName(doc.after.postId) },
    { label: '职级', before: levelName(doc.before.levelId), after: levelName(doc.after.levelId) },
    // R49：对照卡与抽屉只读对照同口径——无 SALARY_VIEW 金额以「授权可见」占位。
    {
      label: '薪资（元/月）',
      before: canSalary.value ? String(doc.before.salary) : '授权可见',
      after: canSalary.value ? String(doc.after.salary) : '授权可见'
    }
  ].map(r => ({ ...r, changed: r.before !== r.after }));
});

function openDetail(row: HrTransfer) {
  current.value = row;
  show.value = true;
}
// R29：编辑权收回即关闭残留编辑抽屉（与入职页同口径）；只读详情不受影响。
watch(canCreate, v => {
  if (!v && show.value && editable.value) show.value = false;
});

function blankTransfer(): HrTransfer {
  return {
    id: nextId('TR'),
    status: 'draft',
    processInstanceId: '',
    approvedBy: '',
    approvedTime: '',
    approvalComment: '',
    createBy: 'HR',
    createTime: localTimestamp().slice(0, 10),
    userId: '',
    types: [],
    before: { deptId: '', postId: '', levelId: '', salary: 0 },
    after: { deptId: '', postId: '', levelId: '', salary: 0 },
    effectDate: '',
    reason: ''
  };
}

async function onCreate() {
  // R29/R31：写入口独立复核权限，授权收回后残留调用路径一律拒写。
  if (!canCreate.value) return;
  const row = blankTransfer();
  // 后台态经 backendWrite 路由，创建后由回填呈现，不开本地抽屉（与入职页同口径）。
  if (await backendWrite(hdb.transfers, 'create', row)) return;
  hdb.transfers.push(row);
  openDetail(row);
}

async function onAction(action: DocAction) {
  const doc = current.value;
  if (!doc) return;
  // R31：非审批动作（submit/cancel/resubmit）是单据写操作，复核创建（编辑）权；
  // 抽屉按钮未按权限隐藏，残留调用路径一律拒写。
  if (action !== 'approve' && action !== 'reject' && !canCreate.value) {
    pushToast('error', '无异动单据操作权限');
    return;
  }
  // R29：审批是特权动作，canApprove 已隐藏按钮仍独立复核；意见由抽屉写回单据行（R3）。
  if ((action === 'approve' || action === 'reject') && !canApprove.value) {
    pushToast('error', '无审批权限');
    return;
  }
  await applyDocAction(hdb.transfers, doc, action);
}

async function effectDoc(doc: HrTransfer) {
  // R31：生效写入口独立复核权限，不信任抽屉/列表按钮可见性。
  if (!canEffect.value) {
    pushToast('error', '无人事异动生效权限');
    return;
  }
  // R32：状态门先于路由——effected 幂等返回、非 approved 拒绝，避免后台态把非法状态发往后端。
  if (doc.status === 'effected') {
    pushToast('success', '已生效');
    return;
  }
  if (doc.status !== 'approved') {
    pushToast('error', '仅已审批通过的异动单可生效');
    return;
  }
  // B4-T2：后台态改接 POST /hr/transfer/{id}/effect（三键/调薪/留痕后端单事务）。
  // 「到期生效」与「生效」同一入口：演示态手动模拟到期，不做日期调度（需求 §6.1）。
  if (await backendEffect('transfer', doc.id, ['employee', 'salaryHistory', 'changeLog'])) return;
  const r = effectTransfer(doc);
  pushToast(r.ok ? 'success' : 'error', r.msg);
}
async function onEffect() {
  if (current.value) await effectDoc(current.value);
}

const columns = [
  { key: 'userId', title: '员工', width: 110, render: (r: any) => empOf(r.userId)?.name ?? r.userId },
  {
    key: 'types',
    title: '异动类型',
    width: 150,
    render: (r: any) => r.types.map((t: TransferType) => TYPE_LABELS[t]).join('、') || '—'
  },
  { key: 'effectDate', title: '生效日期', width: 160, render: (r: any) => renderEffectDate(r) },
  { key: 'status', title: '状态', width: 90, render: (r: any) => h(HrStatusTag, { status: r.status }) }
];

defineExpose({ openDetail, effectDoc, onCreate });
</script>

<template>
  <HrPage title="人事异动">
    <NAlert v-if="demoMode" type="info" :bordered="false" class="hr-transfer__note">
      演示口径：未来生效日期的异动单不自动调度，列表标「待到期」，由行内「到期生效」按钮手动触发生效。
    </NAlert>
    <HrCrudTable :rows="hdb.transfers" :columns="columns" :search-keys="['userId', 'reason']" @row-click="openDetail">
      <template #toolbar>
        <NButton v-if="canCreate" size="small" type="primary" @click="onCreate">新建异动单</NButton>
      </template>
      <template #actions="{ row }">
        <NButton text size="small" type="primary" @click="openDetail(row)">详情</NButton>
        <NButton v-if="row.status === 'approved' && canEffect" text size="small" type="success" @click="effectDoc(row)">
          {{ isFuture(row) ? '到期生效' : '生效' }}
        </NButton>
      </template>
    </HrCrudTable>
    <NCard v-if="current" size="small" :title="`前后对照（${current.id}）`" class="hr-transfer__cmp">
      <NTable size="small" :bordered="false">
        <thead>
          <tr>
            <th>字段</th>
            <th>异动前</th>
            <th>异动后</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in compareRows" :key="row.label">
            <td>{{ row.label }}</td>
            <td>{{ row.before }}</td>
            <td :class="{ 'hr-transfer__changed': row.changed }">{{ row.after }}</td>
          </tr>
        </tbody>
      </NTable>
    </NCard>
    <HrDocDrawer
      :show="show"
      :doc="current"
      :sections="sections"
      :model-value="drawerModel"
      :can-approve="canApprove"
      effect-label="生效异动"
      @update:show="v => (show = v)"
      @update:model-value="onModelUpdate"
      @action="onAction"
      @effect="onEffect"
    />
  </HrPage>
</template>

<style scoped>
.hr-transfer__note {
  margin-bottom: 10px;
}
.hr-transfer__cmp {
  margin-top: 10px;
}
.hr-transfer__changed {
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（Minor-5） */
  color: rgb(var(--primary-color));
  font-weight: 600;
}
</style>
