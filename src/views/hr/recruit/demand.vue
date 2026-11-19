<script setup lang="ts">
// 20261116-chenweihua：招聘需求（P3 Task 4，FR-REC-01 / TC-REC-03）。需求 CRUD（dept/post/headcount/
// deadline/reason）+编制余量校验消费 P0 headcountCheck/headcountUsage（只消费不改规则层）：超编时
// overReason 必填，余量内保存清空 overReason 防陈旧特批理由残留。状态机 draft→pending→recruiting→closed
// 为页面状态门（HrRecruitDemand 非 HrDocBase，docTransition 状态集不适用）：submit/close 走 REC_EDIT，
// approve/reject 走 REC_APPROVE（审批预留，演示态 HR 直接确认，将来 Flowable 回调替换此入口）；
// 仅草稿可编辑/可删除，被职位引用的需求禁删（删掉会让职位失去关联需求依据）。
// 依赖：demo/store、demo/source、demo/logic、core/perms、共享组件。被依赖：/hr/recruit/demand 路由。
// 约束：页面级 REC_VIEW 守卫；R31 写入口独立复核 hrCan；R29 授权收回即关闭残留编辑弹窗；
// R44 写入口 in-flight 守卫；syncFailed 数组身份判定（leave-balance 先例）；草稿 id 打开弹窗一次生成
// 挂 editing 模型（HrForm 全量 emit 浅合并保 id），失败重试复用防重复落库。
import { computed, ref, watch } from 'vue';
import type { HrRecruitDemand } from '@/types/api/hr/talent';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, localTimestamp, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { headcountCheck, headcountUsage } from '../demo/logic';
import { HR_PERMS, hrCan } from '../core/perms';

const canView = computed(() => hrCan(HR_PERMS.REC_VIEW));
const canEdit = computed(() => hrCan(HR_PERMS.REC_EDIT));
const canApprove = computed(() => hrCan(HR_PERMS.REC_APPROVE));

const deptMap = computed(() => new Map(hdb.depts.map(d => [d.id, d])));
const postMap = computed(() => new Map(hdb.posts.map(p => [p.id, p])));
const STATUS_TEXT: Record<HrRecruitDemand['status'], string> = {
  draft: '草稿',
  pending: '待审批',
  recruiting: '招聘中',
  closed: '已关闭'
};
// 页面状态门：closed 终态；驳回退回草稿（无 rejected 态，与 DTO 冻结状态集一致）。
const DEMAND_TRANSITIONS: Record<string, Partial<Record<string, HrRecruitDemand['status']>>> = {
  draft: { submit: 'pending' },
  pending: { approve: 'recruiting', reject: 'draft' },
  recruiting: { close: 'closed' },
  closed: {}
};
const ACTION_TOAST: Record<string, string> = {
  submit: '需求已提交送审',
  approve: '需求已审批通过，进入招聘中',
  reject: '需求已驳回退回草稿',
  close: '需求已关闭'
};
function demandName(d: { deptId: string; postId: string }): string {
  return `${deptMap.value.get(d.deptId)?.name ?? d.deptId}/${postMap.value.get(d.postId)?.name ?? d.postId}`;
}
// 派生展示行（部门/岗位名/状态文案不落库）；超编标记由 overReason 非空投影。
const demandRows = computed(() =>
  hdb.recruitDemands.map(d => ({
    ...d,
    deptName: deptMap.value.get(d.deptId)?.name ?? d.deptId,
    postName: postMap.value.get(d.postId)?.name ?? d.postId,
    overText: d.overReason ? '超编特批' : '—',
    statusText: STATUS_TEXT[d.status]
  }))
);
const columns = [
  { key: 'deptName', title: '部门', width: 140 },
  { key: 'postName', title: '岗位', width: 140 },
  { key: 'headcount', title: '需求人数', width: 90 },
  { key: 'deadline', title: '期望到岗日', width: 110 },
  { key: 'overText', title: '超编', width: 90 },
  { key: 'statusText', title: '状态', width: 90 }
];

const deptOptions = computed(() => hdb.depts.map(d => ({ label: d.name, value: d.id })));
const postOptions = computed(() => hdb.posts.map(p => ({ label: p.name, value: p.id })));
const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
const sections = computed<HrSection[]>(() => [
  {
    title: '需求信息',
    fields: [
      { key: 'deptId', label: '部门', type: 'select', required: true, options: deptOptions.value },
      { key: 'postId', label: '岗位', type: 'select', required: true, options: postOptions.value },
      { key: 'headcount', label: '需求人数', type: 'number', required: true },
      { key: 'deadline', label: '期望到岗日', type: 'date', required: true },
      { key: 'reason', label: '需求原因', type: 'textarea', required: true },
      { key: 'overReason', label: '超编理由（超出编制余量时必填）', type: 'textarea' }
    ]
  }
]);
// 编制余量预览：与保存门同用 headcountUsage/headcountCheck（口径唯一）；未设编制按无编制口径放行。
const demandPreview = computed(() => {
  const m = editing.value;
  if (!m || !deptMap.value.get(m.deptId) || !postMap.value.get(m.postId)) return '';
  const adding = Number(m.headcount);
  if (!Number.isFinite(adding)) return '';
  const usage = headcountUsage(hdb.headcounts, hdb.employees, { deptId: m.deptId, postId: m.postId });
  if (usage.count <= 0) return '该部门岗位未设编制，按无编制口径放行';
  const check = headcountCheck(usage.count, usage.onboard, adding);
  return check.reasonRequired
    ? `编制 ${usage.count} / 在职 ${usage.onboard}，本次超编 ${check.over} 人，须填写超编理由`
    : `编制 ${usage.count} / 在职 ${usage.onboard}，本次后余量 ${usage.count - usage.onboard - adding} 人`;
});

// R29：编辑权收回即关闭残留编辑弹窗（列表查看属 REC_VIEW，不收）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  editingId.value = null;
  // 草稿 id 打开弹窗时一次生成挂模型，失败重试复用防重复落库。
  editing.value = {
    id: nextId('RD'),
    deptId: null,
    postId: null,
    headcount: null,
    deadline: '',
    reason: '',
    overReason: ''
  };
}
function openEdit(row: { id: string }) {
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源再取工作副本（R39 同口径）；仅草稿可编辑。
  const src = hdb.recruitDemands.find(d => d.id === row.id);
  if (!src) return;
  if (src.status !== 'draft') {
    pushToast('error', '仅草稿状态可编辑');
    return;
  }
  editingId.value = src.id;
  editing.value = {
    deptId: src.deptId,
    postId: src.postId,
    headcount: src.headcount,
    deadline: src.deadline,
    reason: src.reason,
    overReason: src.overReason
  };
}
// 写入逐笔成功判定（leave-balance 先例）：backendWrite 返回 true 仅表示已路由不代表成功，
// 成功回填必整体替换数组（reloadDataset），故以回填数组身份判定：未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
// 日历日格式门（YYYY-MM-DD，月 01-12 日 01-31）；picker 产出合法日，此门拦残留模型直调的坏串。
function validDate(v: any): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(v ?? ''));
}
function demandSnapshot(
  d: Pick<HrRecruitDemand, 'deptId' | 'postId' | 'headcount' | 'deadline' | 'overReason'>
): string {
  return `${demandName(d)}/${d.headcount}人/${d.deadline}${d.overReason ? '/超编特批' : ''}`;
}
// 基础字段门独立成函数（complexity≤20）：部门/岗位存在、人数正整数、到岗日格式。
// Number(null)=0/Number(undefined)=NaN 均被正整数门拦下，无需另行判空。
function demandFieldsError(model: Record<string, any>): string {
  if (!deptMap.value.get(model.deptId)) return '部门不存在';
  if (!postMap.value.get(model.postId)) return '岗位不存在';
  const headcount = Number(model.headcount);
  if (!Number.isInteger(headcount) || headcount < 1) return '人数须为正整数';
  if (!validDate(model.deadline)) return '期望到岗日须为有效日期';
  return '';
}
// 写前数据门：基础字段门+编制余量校验（TC-REC-03）。通过返回 payload，拒绝返回提示文案
// （调用方弹错中止）；编辑按 id 重解析真源并复核草稿状态门。
function resolveDemand(model: Record<string, any>): HrRecruitDemand | string {
  const err = demandFieldsError(model);
  if (err) return err;
  const headcount = Number(model.headcount);
  const usage = headcountUsage(hdb.headcounts, hdb.employees, { deptId: model.deptId, postId: model.postId });
  const check = headcountCheck(usage.count, usage.onboard, headcount);
  const overReason = String(model.overReason ?? '').trim();
  if (check.reasonRequired && !overReason) return `本次超编 ${check.over} 人，须填写超编理由`;
  const src = editingId.value ? hdb.recruitDemands.find(d => d.id === editingId.value) : undefined;
  if (editingId.value && !src) return '需求不存在或已被删除';
  if (src && src.status !== 'draft') return '仅草稿状态可编辑';
  return {
    id: editingId.value ?? model.id,
    deptId: model.deptId,
    postId: model.postId,
    headcount,
    deadline: String(model.deadline),
    reason: String(model.reason ?? '').trim(),
    // 余量内保存清空超编理由：人数调回余量内后陈旧特批理由不得残留。
    overReason: check.reasonRequired ? overReason : '',
    status: 'draft',
    processInstanceId: src?.processInstanceId ?? '',
    createBy: src?.createBy ?? 'HR',
    createTime: src?.createTime ?? localTimestamp()
  };
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
async function saveDemand() {
  if (writing) {
    pushToast('error', '需求写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  const model = editing.value;
  if (!model || !formRef.value?.validate()) return;
  // 残留无 id 模型在此补一次（草稿 id 一次生成口径）。
  if (!editingId.value && !model.id) model.id = nextId('RD');
  const draft = resolveDemand(model);
  if (typeof draft === 'string') {
    pushToast('error', draft);
    return;
  }
  const isEdit = editingId.value !== null;
  const src = isEdit ? hdb.recruitDemands.find(d => d.id === draft.id) : undefined;
  const before = src ? demandSnapshot(src) : '';
  writing = true;
  try {
    const beforeDemands = hdb.recruitDemands;
    const handled = await backendWrite(hdb.recruitDemands, isEdit ? 'update' : 'create', draft);
    if (syncFailed(handled, beforeDemands, hdb.recruitDemands)) return;
    if (!handled) {
      if (src) Object.assign(src, draft);
      else hdb.recruitDemands.push(draft);
      logChange({
        entity: 'recruitDemand',
        entityId: draft.id,
        entityName: demandName(draft),
        field: isEdit ? '编辑' : '新增',
        before,
        after: demandSnapshot(draft)
      });
      pushToast('success', isEdit ? '招聘需求已更新' : '招聘需求已保存（草稿）');
    }
    editing.value = null;
    editingId.value = null;
  } finally {
    writing = false;
  }
}
async function removeDemand(row: { id: string }) {
  if (writing) {
    pushToast('error', '需求写入进行中');
    return;
  }
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  const src = hdb.recruitDemands.find(d => d.id === row.id);
  if (!src) return;
  if (src.status !== 'draft') {
    pushToast('error', '仅草稿状态可删除');
    return;
  }
  // 引用禁删先于 backendWrite：被职位引用的需求删掉会让职位失去关联需求依据。
  const refs = hdb.jobPostings.filter(p => p.demandId === src.id).length;
  if (refs) {
    pushToast('error', `需求被 ${refs} 个职位引用，禁止删除`);
    return;
  }
  writing = true;
  try {
    const beforeDemands = hdb.recruitDemands;
    const handled = await backendWrite(hdb.recruitDemands, 'remove', { ids: [src.id] });
    if (syncFailed(handled, beforeDemands, hdb.recruitDemands)) return;
    if (handled) return;
    const idx = hdb.recruitDemands.findIndex(d => d.id === src.id);
    if (idx < 0) return;
    const [removed] = hdb.recruitDemands.splice(idx, 1);
    const snapshot = demandSnapshot(removed);
    logChange({
      entity: 'recruitDemand',
      entityId: removed.id,
      entityName: demandName(removed),
      field: '删除',
      before: snapshot,
      after: ''
    });
    pushToast('success', `已删除招聘需求 ${demandName(removed)}`, () => {
      // R42：撤销也是写入口——toast 存续期角色切换后点击须复核编辑权；插入点按当前列表状态定位。
      if (!hrCan(HR_PERMS.REC_EDIT)) return;
      hdb.recruitDemands.splice(Math.min(idx, hdb.recruitDemands.length), 0, removed);
      logChange({
        entity: 'recruitDemand',
        entityId: removed.id,
        entityName: demandName(removed),
        field: '撤销删除',
        before: '',
        after: snapshot
      });
    });
  } finally {
    writing = false;
  }
}
// 状态流转统一入口：approve/reject 走 REC_APPROVE（审批预留），submit/close 走 REC_EDIT；
// 状态门先于 backendWrite（R32），非法迁移不改任何状态。
async function demandAction(row: { id: string }, action: 'submit' | 'approve' | 'reject' | 'close') {
  if (writing) {
    pushToast('error', '需求写入进行中');
    return;
  }
  const needApprove = action === 'approve' || action === 'reject';
  if (needApprove ? !canApprove.value : !canEdit.value) {
    pushToast('error', needApprove ? '无招聘审批权限' : '无招聘编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源（R39 同口径）。
  const src = hdb.recruitDemands.find(d => d.id === row.id);
  if (!src) return;
  const next = DEMAND_TRANSITIONS[src.status]?.[action];
  if (!next) {
    pushToast('error', `需求状态「${STATUS_TEXT[src.status]}」不允许该操作`);
    return;
  }
  writing = true;
  try {
    const beforeDemands = hdb.recruitDemands;
    const handled = await backendWrite(hdb.recruitDemands, 'update', { ...src, status: next });
    if (syncFailed(handled, beforeDemands, hdb.recruitDemands)) return;
    if (!handled) {
      const before = src.status;
      src.status = next;
      logChange({
        entity: 'recruitDemand',
        entityId: src.id,
        entityName: demandName(src),
        field: '状态',
        before,
        after: next
      });
      pushToast('success', ACTION_TOAST[action]);
    }
  } finally {
    writing = false;
  }
}

defineExpose({
  demandRows,
  editing,
  editingId,
  demandPreview,
  openCreate,
  openEdit,
  saveDemand,
  removeDemand,
  demandAction
});
</script>

<template>
  <HrPage title="招聘需求">
    <template v-if="canView">
      <HrCrudTable :rows="demandRows" :columns="columns" :search-keys="['deptName', 'postName', 'reason']">
        <template #toolbar>
          <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新建需求</NButton>
        </template>
        <template v-if="canEdit" #actions="{ row }">
          <NButton v-if="row.status === 'draft'" text size="small" type="primary" @click="openEdit(row)">编辑</NButton>
          <NButton v-if="row.status === 'draft'" text size="small" @click="demandAction(row, 'submit')">
            提交送审
          </NButton>
          <NButton
            v-if="row.status === 'pending' && canApprove"
            text
            size="small"
            type="primary"
            @click="demandAction(row, 'approve')"
          >
            审批通过
          </NButton>
          <NButton v-if="row.status === 'pending' && canApprove" text size="small" @click="demandAction(row, 'reject')">
            驳回
          </NButton>
          <NButton
            v-if="row.status === 'recruiting'"
            text
            size="small"
            type="warning"
            @click="demandAction(row, 'close')"
          >
            关闭
          </NButton>
          <NPopconfirm v-if="row.status === 'draft'" positive-text="删除" @positive-click="() => removeDemand(row)">
            <template #trigger>
              <NButton text size="small" type="error">删除</NButton>
            </template>
            删除招聘需求「{{ row.deptName }}/{{ row.postName }}」？删除后可在提示内撤销。
          </NPopconfirm>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!editing"
        preset="card"
        :title="editingId ? '编辑需求' : '新建需求'"
        class="hr-demand__modal"
        @update:show="
          (v: boolean) => {
            if (!v) editing = null;
          }
        "
      >
        <template v-if="editing">
          <HrForm ref="formRef" v-model="editing" :sections="sections" />
          <div class="hr-demand__preview">{{ demandPreview }}</div>
          <NButton type="primary" block class="hr-demand__save" @click="saveDemand">保存</NButton>
        </template>
      </NModal>
    </template>
    <div v-else class="hr-demand__denied">
      <NEmpty description="无招聘查看权限（hr:rec:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-demand__modal) {
  width: 640px;
}
.hr-demand__preview {
  margin-top: 8px;
  font-size: 13px;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
}
.hr-demand__save {
  margin-top: 12px;
}
.hr-demand__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
