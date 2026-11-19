<script setup lang="ts">
// 20261116-chenweihua：Offer 管理（P3 Task 6，FR-REC-05）。Offer CRUD（候选人/职位/职级/薪资/入职日/
// 有效期 expireDate）+状态机 draft→pending→sent→accepted/rejected/expired：submit/accept/reject/expire
// 走 REC_EDIT，approve（审批通过即发放）/back（驳回退草稿）走 REC_APPROVE（审批预留，演示态 HR 直接
// 确认，将来 Flowable 回调替换此入口，demand.vue 先例）。expireDate 门：过期不可接受——accept 入口
// 拦下并自动标记过期+人才沉淀（状态与事实对齐）。接受→入职联动/拒绝过期→人才沉淀经 talent-effects
// （candidateId 真源幂等，Offer 侧为真源；后台态经 backendWrite 路由后不本地双写，联动属后台应用层
// 事务，effectOnboarding 先例）。岗位 postId 随职位关联需求真源推导，不另建第二份口径。
// 薪资属敏感口径（R49 双侧）：展示列按 SALARY_VIEW 掩码「授权可见」，留痕一律 maskSalary；编辑态
// 同口径闭合（posting.vue 先例）：无 SALARY_VIEW 字段整体隐藏、模型不拷明文（null 占位），保存保留
// 真源原值防 HrForm 全量 emit 回流破坏；新建无真源可保值且薪资必填，明确拒绝。仅草稿可编辑/可删除。
// 依赖：demo/store、demo/source、demo/logic、demo/talent-effects、core/perms、共享组件。
// 被依赖：/hr/recruit/offer 路由。
// 约束：页面级 REC_VIEW 守卫；R31 写入口独立复核 hrCan；R29 授权收回即关闭残留编辑弹窗；
// R44 写入口 in-flight 守卫；syncFailed 数组身份判定（leave-balance 先例）；草稿 id 打开弹窗一次生成
// 挂 editing 模型（HrForm 全量 emit 浅合并保 id），失败重试复用防重复落库。
import { computed, ref, watch } from 'vue';
import { hrAcceptOffer, hrDepositOffer, hrOfferAction } from '@/service/api/hr-actions';
import type { HrOffer } from '@/types/api/hr/talent';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, localTimestamp, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite, reloadDataset } from '../demo/source';
import { demoMode } from '../demo/mode';
import { maskSalary } from '../demo/logic';
import { acceptOffer, depositOfferTalent } from '../demo/talent-effects';
import { HR_PERMS, hrCan } from '../core/perms';

const canView = computed(() => hrCan(HR_PERMS.REC_VIEW));
const canEdit = computed(() => hrCan(HR_PERMS.REC_EDIT));
const canApprove = computed(() => hrCan(HR_PERMS.REC_APPROVE));
const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));

const candidateMap = computed(() => new Map(hdb.candidates.map(c => [c.id, c])));
const postingMap = computed(() => new Map(hdb.jobPostings.map(p => [p.id, p])));
const demandMap = computed(() => new Map(hdb.recruitDemands.map(d => [d.id, d])));
const postMap = computed(() => new Map(hdb.posts.map(p => [p.id, p])));
const levelMap = computed(() => new Map(hdb.levels.map(l => [l.id, l])));
const STATUS_TEXT: Record<HrOffer['status'], string> = {
  draft: '草稿',
  pending: '待审批',
  sent: '已发放',
  accepted: '已接受',
  rejected: '已拒绝',
  expired: '已过期'
};
// 页面状态门：accepted/rejected/expired 终态；审批驳回退回草稿（rejected 专指候选人拒绝 Offer）。
const OFFER_TRANSITIONS: Record<string, Partial<Record<string, HrOffer['status']>>> = {
  draft: { submit: 'pending' },
  pending: { approve: 'sent', back: 'draft' },
  sent: { accept: 'accepted', reject: 'rejected', expire: 'expired' },
  accepted: {},
  rejected: {},
  expired: {}
};
type OfferAction = 'submit' | 'approve' | 'back' | 'accept' | 'reject' | 'expire';
const ACTION_TOAST: Record<OfferAction, string> = {
  submit: 'Offer 已提交送审',
  approve: 'Offer 已审批通过并发放',
  back: 'Offer 已驳回退回草稿',
  accept: 'Offer 已接受',
  reject: 'Offer 已拒绝',
  expire: 'Offer 已标记过期'
};
function offerName(o: { candidateId: string }): string {
  return candidateMap.value.get(o.candidateId)?.name ?? o.candidateId;
}
// 派生展示行（候选人/岗位/职级名/薪资文案/状态文案不落库）；薪资随 SALARY_VIEW 掩码（R49）。
const offerRows = computed(() =>
  hdb.offers.map(o => ({
    ...o,
    candidateName: offerName(o),
    postName: postMap.value.get(o.postId)?.name ?? o.postId,
    levelName: levelMap.value.get(o.levelId)?.name ?? o.levelId,
    salaryText: canSalary.value ? String(o.salary) : '授权可见',
    statusText: STATUS_TEXT[o.status]
  }))
);
const columns = [
  { key: 'candidateName', title: '候选人', width: 110 },
  { key: 'postName', title: '岗位', width: 130 },
  { key: 'levelName', title: '职级', width: 100 },
  { key: 'salaryText', title: '薪资', width: 90 },
  { key: 'entryDate', title: '入职日', width: 110 },
  { key: 'expireDate', title: '有效期', width: 110 },
  { key: 'statusText', title: '状态', width: 90 }
];

const candidateOptions = computed(() => hdb.candidates.map(c => ({ label: `${c.name}（${c.id}）`, value: c.id })));
const postingOptions = computed(() => hdb.jobPostings.map(p => ({ label: `${p.title}（${p.id}）`, value: p.id })));
const levelOptions = computed(() => hdb.levels.map(l => ({ label: l.name, value: l.id })));
const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
const sections = computed<HrSection[]>(() => [
  {
    title: 'Offer 信息',
    fields: [
      { key: 'candidateId', label: '候选人', type: 'select', required: true, options: candidateOptions.value },
      { key: 'postingId', label: '关联职位', type: 'select', required: true, options: postingOptions.value },
      { key: 'levelId', label: '职级', type: 'select', required: true, options: levelOptions.value },
      // R49（posting.vue 先例）：无 SALARY_VIEW 时薪资字段整体隐藏，编辑弹窗不见明文；
      // 保存侧 resolveSalary 保留真源原值，隐藏不影响既有薪资。
      ...(canSalary.value ? [{ key: 'salary', label: 'Offer 薪资', type: 'number' as const, required: true }] : []),
      { key: 'entryDate', label: '入职日', type: 'date', required: true },
      { key: 'expireDate', label: '有效期（接受截止日）', type: 'date', required: true }
    ]
  }
]);

// R29：编辑权收回即关闭残留编辑弹窗（列表查看属 REC_VIEW，不收）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
// R49：弹窗存续期 SALARY_VIEW 收回即清模型明文（字段随 sections 隐藏），防残留明文经
// HrForm 全量 emit 回流；重新授权按 id 从真源补回（新建草稿无真源保持 null）。
watch(canSalary, v => {
  if (!editing.value) return;
  const src = editingId.value ? hdb.offers.find(o => o.id === editingId.value) : undefined;
  editing.value.salary = v ? (src?.salary ?? null) : null;
});
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  editingId.value = null;
  // 草稿 id 打开弹窗时一次生成挂模型，失败重试复用防重复落库。
  editing.value = {
    id: nextId('OFR'),
    candidateId: null,
    postingId: null,
    levelId: null,
    salary: null,
    entryDate: '',
    expireDate: ''
  };
}
function openEdit(row: { id: string }) {
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源再取工作副本（R39 同口径）；仅草稿可编辑。
  const src = hdb.offers.find(o => o.id === row.id);
  if (!src) return;
  if (src.status !== 'draft') {
    pushToast('error', '仅草稿状态可编辑');
    return;
  }
  editingId.value = src.id;
  editing.value = {
    candidateId: src.candidateId,
    postingId: src.postingId,
    levelId: src.levelId,
    // R49：无 SALARY_VIEW 不拷明文入模型（字段已隐藏），null 占位；保存保留真源原值。
    salary: canSalary.value ? src.salary : null,
    entryDate: src.entryDate,
    expireDate: src.expireDate
  };
}
// 写入逐笔成功判定（leave-balance 先例）：以回填数组身份判定，未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
// 留痕快照薪资一律 maskSalary（R49 写入侧）：台账对 deptManager 可见，明文不得入留痕。
function offerSnapshot(
  o: Pick<HrOffer, 'candidateId' | 'postId' | 'levelId' | 'salary' | 'entryDate' | 'expireDate'>
): string {
  const post = postMap.value.get(o.postId)?.name ?? o.postId;
  const level = levelMap.value.get(o.levelId)?.name ?? o.levelId;
  return `${offerName(o)}/${post}/${level}/薪资${maskSalary(o.salary)}/入职${o.entryDate}/有效期至${o.expireDate}`;
}
// 日历日格式门（YYYY-MM-DD，月 01-12 日 01-31）；picker 产出合法日，此门拦残留模型直调的坏串。
function validDate(v: any): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(v ?? ''));
}
// 基础字段门独立成函数（complexity≤20）：引用存在性+日期格式+有效期不得晚于入职日（接受须先于入职）。
function offerFieldsError(model: Record<string, any>): string {
  if (!candidateMap.value.get(model.candidateId)) return '候选人不存在';
  if (!postingMap.value.get(model.postingId)) return '职位不存在';
  if (!levelMap.value.get(model.levelId)) return '职级不存在';
  if (!validDate(model.entryDate)) return '入职日须为有效日期';
  if (!validDate(model.expireDate)) return '有效期须为有效日期';
  if (String(model.expireDate) > String(model.entryDate)) return '有效期不得晚于入职日';
  return '';
}
// R49 编辑态闭合（posting 先例）：无 SALARY_VIEW 时薪资字段隐藏、模型仅 null 占位——编辑保留
// 真源原值（防 HrForm 全量 emit 浅合并把占位 null 回流覆盖明文）；新建无真源可保值且薪资必填，
// 明确拒绝。有授权走非负有效数字门（NaN/null 先拦，Number(null)=0 会伪装成合法薪资）。
function resolveSalary(model: Record<string, any>, src?: HrOffer): number | string {
  if (!canSalary.value) {
    if (!src) return '无薪资查看权限，不能新建 Offer（薪资必填）';
    return src.salary;
  }
  const v = model.salary === null || model.salary === undefined ? Number.NaN : Number(model.salary);
  if (!Number.isFinite(v) || v < 0) return '薪资须为非负有效数字';
  return v;
}
// 写前数据门：字段门+薪资门+岗位真源推导。通过返回 payload，拒绝返回提示文案（调用方弹错中止）；
// 编辑按 id 重解析真源并复核草稿状态门。
function resolveOffer(model: Record<string, any>): HrOffer | string {
  const err = offerFieldsError(model);
  if (err) return err;
  const posting = postingMap.value.get(model.postingId)!;
  const demand = demandMap.value.get(posting.demandId);
  if (!demand) return '职位关联需求不存在';
  const src = editingId.value ? hdb.offers.find(o => o.id === editingId.value) : undefined;
  if (editingId.value && !src) return 'Offer 不存在或已被删除';
  if (src && src.status !== 'draft') return '仅草稿状态可编辑';
  const salary = resolveSalary(model, src);
  if (typeof salary === 'string') return salary;
  return {
    id: editingId.value ?? model.id,
    candidateId: model.candidateId,
    postingId: posting.id,
    postId: demand.postId,
    levelId: model.levelId,
    salary,
    entryDate: String(model.entryDate),
    expireDate: String(model.expireDate),
    status: src?.status ?? 'draft',
    processInstanceId: src?.processInstanceId ?? ''
  };
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
async function saveOffer() {
  if (writing) {
    pushToast('error', 'Offer 写入进行中');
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
  if (!editingId.value && !model.id) model.id = nextId('OFR');
  const draft = resolveOffer(model);
  if (typeof draft === 'string') {
    pushToast('error', draft);
    return;
  }
  const isEdit = editingId.value !== null;
  const src = isEdit ? hdb.offers.find(o => o.id === draft.id) : undefined;
  const before = src ? offerSnapshot(src) : '';
  writing = true;
  try {
    const beforeOffers = hdb.offers;
    const handled = await backendWrite(hdb.offers, isEdit ? 'update' : 'create', draft);
    if (syncFailed(handled, beforeOffers, hdb.offers)) return;
    if (!handled) {
      if (src) Object.assign(src, draft);
      else hdb.offers.push(draft);
      logChange({
        entity: 'offer',
        entityId: draft.id,
        entityName: offerName(draft),
        field: isEdit ? '编辑' : '新增',
        before,
        after: offerSnapshot(draft)
      });
      pushToast('success', isEdit ? 'Offer 已更新' : 'Offer 已保存（草稿）');
    }
    editing.value = null;
    editingId.value = null;
  } finally {
    writing = false;
  }
}
async function removeOffer(row: { id: string }) {
  if (writing) {
    pushToast('error', 'Offer 写入进行中');
    return;
  }
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  const src = hdb.offers.find(o => o.id === row.id);
  if (!src) return;
  if (src.status !== 'draft') {
    pushToast('error', '仅草稿状态可删除');
    return;
  }
  writing = true;
  try {
    const beforeOffers = hdb.offers;
    const handled = await backendWrite(hdb.offers, 'remove', { ids: [src.id] });
    if (syncFailed(handled, beforeOffers, hdb.offers)) return;
    if (handled) return;
    const idx = hdb.offers.findIndex(o => o.id === src.id);
    if (idx < 0) return;
    const [removed] = hdb.offers.splice(idx, 1);
    const snapshot = offerSnapshot(removed);
    logChange({
      entity: 'offer',
      entityId: removed.id,
      entityName: offerName(removed),
      field: '删除',
      before: snapshot,
      after: ''
    });
    pushToast('success', `已删除 ${offerName(removed)} 的 Offer`, () => {
      // R42：撤销也是写入口——toast 存续期角色切换后点击须复核编辑权；插入点按当前列表状态定位。
      if (!hrCan(HR_PERMS.REC_EDIT)) return;
      hdb.offers.splice(Math.min(idx, hdb.offers.length), 0, removed);
      logChange({
        entity: 'offer',
        entityId: removed.id,
        entityName: offerName(removed),
        field: '撤销删除',
        before: '',
        after: snapshot
      });
    });
  } finally {
    writing = false;
  }
}
// 权限门独立成函数（complexity≤20）：approve/back 审批预留走 REC_APPROVE，其余走 REC_EDIT。
function actionDenied(action: OfferAction): boolean {
  const needApprove = action === 'approve' || action === 'back';
  if (needApprove ? !canApprove.value : !canEdit.value) {
    pushToast('error', needApprove ? '无招聘审批权限' : '无招聘编辑权限');
    return true;
  }
  return false;
}
// 联动前置数据门（R32 先于 backendWrite）：接受/拒绝/过期都要候选人真源在案，接受另需职位需求
// 可解析——前置不满足即拒绝迁移，避免状态已流转而联动半截失败。
function linkagePrecheck(src: HrOffer, next: HrOffer['status']): string {
  if (next !== 'accepted' && next !== 'rejected' && next !== 'expired') return '';
  if (!candidateMap.value.get(src.candidateId)) return '候选人不存在，无法流转 Offer';
  if (next === 'accepted') {
    const posting = postingMap.value.get(src.postingId);
    if (!posting || !demandMap.value.get(posting.demandId)) return 'Offer 关联职位或需求不存在，无法生成待入职';
  }
  return '';
}
// B4-T2：后台态专用端点分支——accept 带入职投影、reject/expire 带人才沉淀（后端单事务），
// submit/approve/back 非联动段走 /action；成功后回填本体与从属集合，不本地双写。
// 失败由全局请求层原样冒后端 msg；零本地写（拆出独立函数控制 offerAction 圈复杂度）。
async function offerActionBackend(src: HrOffer, action: OfferAction, next: HrOffer['status']) {
  const expiredByGate = action === 'accept' && next === 'expired';
  try {
    if (next === 'accepted') {
      const r = await hrAcceptOffer(src.id);
      await Promise.all(['offer', 'onboarding', 'candidate', 'changeLog'].map(x => reloadDataset(x)));
      pushToast('success', String(r?.message || ACTION_TOAST[action]));
    } else if (next === 'rejected' || next === 'expired') {
      await hrDepositOffer(src.id, next);
      await Promise.all(['offer', 'talent', 'candidate', 'changeLog'].map(x => reloadDataset(x)));
      if (expiredByGate) pushToast('warning', 'Offer 已过有效期，不可接受，已标记过期并沉淀人才库');
      else pushToast('success', ACTION_TOAST[action]);
    } else {
      await hrOfferAction(src.id, action);
      await Promise.all(['offer', 'changeLog'].map(x => reloadDataset(x)));
      pushToast('success', ACTION_TOAST[action]);
    }
  } catch {
    // 失败提示由全局请求层原样冒后端 msg；零本地写
  }
}
// 状态流转统一入口：状态门先于 backendWrite（R32），非法迁移不改任何状态。expireDate 门：
// 过期不可接受——accept 拦下并自动转 expired（状态与事实对齐）+人才沉淀。
async function offerAction(row: { id: string }, action: OfferAction) {
  if (writing) {
    pushToast('error', 'Offer 写入进行中');
    return;
  }
  // R31：状态流转也是写入口，独立复核。
  if (actionDenied(action)) return;
  // 列表行是派生副本，按 id 重解析真源（R39 同口径）。
  const src = hdb.offers.find(o => o.id === row.id);
  if (!src) return;
  let next = OFFER_TRANSITIONS[src.status]?.[action];
  if (!next) {
    pushToast('error', `Offer 状态「${STATUS_TEXT[src.status]}」不允许该操作`);
    return;
  }
  const expiredByGate = action === 'accept' && src.expireDate < localTimestamp().slice(0, 10);
  if (expiredByGate) next = 'expired';
  const preErr = linkagePrecheck(src, next);
  if (preErr) {
    pushToast('error', preErr);
    return;
  }
  writing = true;
  try {
    if (!demoMode.value) {
      // B4-T2：改接专用端点（offerActionBackend），不本地双写。
      await offerActionBackend(src, action, next);
      return;
    }
    const beforeOffers = hdb.offers;
    const handled = await backendWrite(hdb.offers, 'update', { ...src, status: next });
    if (syncFailed(handled, beforeOffers, hdb.offers)) return;
    if (!handled) {
      const before = src.status;
      src.status = next;
      logChange({
        entity: 'offer',
        entityId: src.id,
        entityName: offerName(src),
        field: '状态',
        before,
        after: next
      });
      if (expiredByGate) pushToast('warning', 'Offer 已过有效期，不可接受，已标记过期并沉淀人才库');
      else pushToast('success', ACTION_TOAST[action]);
      // 演示态联动（内存原子）；后台态上面已经 backendWrite 路由返回，联动属后台应用层事务。
      if (next === 'accepted') {
        const r = acceptOffer(src.id);
        pushToast(r.ok ? 'success' : 'error', r.msg);
      } else if (next === 'rejected' || next === 'expired') {
        const r = depositOfferTalent(src.id, next);
        pushToast(r.ok ? 'success' : 'error', r.msg);
      }
    }
  } finally {
    writing = false;
  }
}

defineExpose({
  offerRows,
  canSalary,
  editing,
  editingId,
  openCreate,
  openEdit,
  saveOffer,
  removeOffer,
  offerAction
});
</script>

<template>
  <HrPage title="Offer管理">
    <template v-if="canView">
      <HrCrudTable :rows="offerRows" :columns="columns" :search-keys="['candidateName', 'postName', 'levelName']">
        <template #toolbar>
          <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新建 Offer</NButton>
        </template>
        <template v-if="canEdit" #actions="{ row }">
          <NButton v-if="row.status === 'draft'" text size="small" type="primary" @click="openEdit(row)">编辑</NButton>
          <NButton v-if="row.status === 'draft'" text size="small" @click="offerAction(row, 'submit')">
            提交送审
          </NButton>
          <NButton
            v-if="row.status === 'pending' && canApprove"
            text
            size="small"
            type="primary"
            @click="offerAction(row, 'approve')"
          >
            审批发放
          </NButton>
          <NButton v-if="row.status === 'pending' && canApprove" text size="small" @click="offerAction(row, 'back')">
            驳回
          </NButton>
          <NButton v-if="row.status === 'sent'" text size="small" type="primary" @click="offerAction(row, 'accept')">
            接受
          </NButton>
          <NButton v-if="row.status === 'sent'" text size="small" @click="offerAction(row, 'reject')">拒绝</NButton>
          <NButton v-if="row.status === 'sent'" text size="small" type="warning" @click="offerAction(row, 'expire')">
            标记过期
          </NButton>
          <NPopconfirm v-if="row.status === 'draft'" positive-text="删除" @positive-click="() => removeOffer(row)">
            <template #trigger>
              <NButton text size="small" type="error">删除</NButton>
            </template>
            删除「{{ row.candidateName }}」的 Offer？删除后可在提示内撤销。
          </NPopconfirm>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!editing"
        preset="card"
        :title="editingId ? '编辑 Offer' : '新建 Offer'"
        class="hr-offer__modal"
        @update:show="
          (v: boolean) => {
            if (!v) editing = null;
          }
        "
      >
        <template v-if="editing">
          <HrForm ref="formRef" v-model="editing" :sections="sections" />
          <NButton type="primary" block class="hr-offer__save" @click="saveOffer">保存</NButton>
        </template>
      </NModal>
    </template>
    <div v-else class="hr-offer__denied">
      <NEmpty description="无招聘查看权限（hr:rec:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-offer__modal) {
  width: 640px;
}
.hr-offer__save {
  margin-top: 12px;
}
.hr-offer__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
