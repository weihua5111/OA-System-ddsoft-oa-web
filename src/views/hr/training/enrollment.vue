<script setup lang="ts">
// 20261116-chenweihua：培训报名（P3 Task 10，FR-TRN-03 / TC-TRN-01/02）。报名（员工自助/HR 指派）：
// 仅启用中计划可报名、课程须属计划组合、员工在职且落在计划适用部门、同人同计划同课程去重（取消不占）、
// 名额控制——DTO 冻结（Task 1）无名额字段，演示口径每计划每课程 10 人（非取消报名计数），满员拒，
// 真实名额待后端计划字段接入；签到 enrolled→attended；完成登记 attended→completed（成绩/学分/证书
// 附件，enrollment/complete-modal 子组件）→档案时间线沉淀（changeLogs entity=employee，candidate
// 沉淀口径；后台态联动属后台应用层事务不本地双写，calibration 先例）；取消仅 enrolled（释放名额）。
// 本人隔离（payslip/task.vue 先例）：演示 employee/deptManager 映射 U1；后台 selfUserId 取登录态
// （空串=未登录，本人列表为空不泄露任何报名）。employee 仅本人报名（TRN_VIEW+userId，不放开 EDIT）；
// 签到/完成登记/他人取消走收窄后的维护权（I1，indicator.vue 先例：演示态 hrAdmin，后台态 TRN_EDIT）。
// 依赖：demo/store、demo/source、core/perms、共享组件与 enrollment/ 子组件。被依赖：/hr/training/enrollment。
// 约束：TRN_VIEW 守卫；R31 写入口独立复核；R29 授权收回关弹窗；R44 in-flight；syncFailed 数组身份判定；
// 草稿 id 打开弹窗一次生成挂模型，失败重试复用防重复落库；报名/签到/完成均 update 既有或 create 单笔。
import { computed, ref, watch } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import type { HrTrainingEnrollment } from '@/types/api/hr/talent';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrField, HrSection } from '../components/hr-form.vue';
import { hdb, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { demoMode, demoRole } from '../demo/mode';
import { HR_PERMS, hrCan } from '../core/perms';
import CompleteModal from './enrollment/complete-modal.vue';

const canView = computed(() => hrCan(HR_PERMS.TRN_VIEW));
// I1（indicator.vue 先例）：培训执行管理是全局动作——演示态收窄 hrAdmin，后台态按 TRN_EDIT 码走。
function canMaintainLibrary(): boolean {
  return demoMode.value ? demoRole.value === 'hrAdmin' : hrCan(HR_PERMS.TRN_EDIT);
}
const canMaintain = computed(canMaintainLibrary);
// 本人 userId：演示态映射 U1；后台态取登录态（空串=未登录，本人列表为空不泄露任何报名）。
const selfUserId = computed(() => (demoMode.value ? 'U1' : String(useAuthStore().userInfo.user?.userId ?? '')));
// 可见性：维护权全量；演示 deptManager 只读全量（培训无部门编辑范围，perms.ts 口径）；其余仅本人。
const canSeeAll = computed(() => canMaintain.value || (demoMode.value && demoRole.value === 'deptManager'));

const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const planMap = computed(() => new Map(hdb.trainingPlans.map(p => [p.id, p])));
const courseMap = computed(() => new Map(hdb.courses.map(c => [c.id, c])));
const deptMap = computed(() => new Map(hdb.depts.map(d => [d.id, d.name])));
function nameOf(userId: string): string {
  return empMap.value.get(userId)?.name ?? userId;
}
function courseName(id: string): string {
  return courseMap.value.get(id)?.name ?? id;
}
const STATUS_TEXT: Record<HrTrainingEnrollment['status'], string> = {
  enrolled: '已报名',
  attended: '已签到',
  completed: '已完成',
  cancelled: '已取消'
};
// 名额演示口径（DTO 无名额字段，Task 1 冻结）：每计划每课程 10 人，非取消报名计数；取消即释放。
const COURSE_CAPACITY = 10;
function occupiedOf(planId: string, courseId: string): number {
  return hdb.trainingEnrollments.filter(e => e.planId === planId && e.courseId === courseId && e.status !== 'cancelled')
    .length;
}
const enrollRows = computed(() =>
  hdb.trainingEnrollments
    .filter(e => canSeeAll.value || e.userId === selfUserId.value)
    .map(e => ({
      ...e,
      userName: nameOf(e.userId),
      deptName: deptMap.value.get(empMap.value.get(e.userId)?.deptId ?? '') ?? '',
      planName: planMap.value.get(e.planId)?.name ?? e.planId,
      courseName: courseName(e.courseId),
      statusText: STATUS_TEXT[e.status],
      certText: e.certificate.length ? `${e.certificate.length} 份` : '—'
    }))
);
// I1：列定义随收窄写权重投影（indicator.vue 先例）：借读 canMaintain 驱动引擎重算，防降权后残留。
const columns = computed(() => {
  // eslint-disable-next-line no-void -- 仅借读建立响应式依赖驱动列重投影，不取副作用
  void canMaintain.value;
  return [
    { key: 'userName', title: '员工', width: 110 },
    { key: 'deptName', title: '部门', width: 110 },
    { key: 'planName', title: '培训计划', width: 190 },
    { key: 'courseName', title: '课程', width: 150 },
    { key: 'statusText', title: '状态', width: 80 },
    { key: 'score', title: '成绩', width: 60, render: (r: any) => (r.status === 'completed' ? r.score : '—') },
    { key: 'credits', title: '学分', width: 60, render: (r: any) => (r.status === 'completed' ? r.credits : '—') },
    { key: 'certText', title: '证书', width: 70 }
  ];
});
// 行内动作可见性（写门仍由 R31 独立复核）：签到/完成登记走维护权；取消=维护权或本人已报名单。
function canAttend(row: { status: string }): boolean {
  return canMaintain.value && row.status === 'enrolled';
}
function canComplete(row: { status: string }): boolean {
  return canMaintain.value && row.status === 'attended';
}
function canCancel(row: { status: string; userId: string }): boolean {
  return row.status === 'enrolled' && (canMaintain.value || row.userId === selfUserId.value);
}

const formRef = ref<InstanceType<typeof HrForm>>();
const enrolling = ref<Record<string, any> | null>(null);
const planOptions = computed(() =>
  hdb.trainingPlans.filter(p => p.status === 'active').map(p => ({ label: p.name, value: p.id }))
);
// 课程选项随所选计划收窄（组合外课程在保存门再复核，R32）。
const courseOptions = computed(() => {
  const plan = planMap.value.get(enrolling.value?.planId ?? '');
  return (plan?.courseIds ?? []).map(id => ({ label: courseName(id), value: id }));
});
const employeeOptions = computed(() =>
  hdb.employees
    .filter(e => e.empStatus === 'regular' || e.empStatus === 'probation')
    .map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }))
);
// HR 指派可选员工；自助报名 userId 恒本人不进表单（保存门再复核，R31）。
const sections = computed<HrSection[]>(() => {
  const fields: HrField[] = [
    { key: 'planId', label: '培训计划（启用中）', type: 'select', required: true, options: planOptions.value },
    { key: 'courseId', label: '课程', type: 'select', required: true, options: courseOptions.value }
  ];
  if (canMaintain.value) {
    fields.push({ key: 'userId', label: '员工', type: 'select', required: true, options: employeeOptions.value });
  }
  return [{ title: '报名信息', fields }];
});
function openEnroll() {
  if (!canView.value) {
    pushToast('error', '无培训查看权限');
    return;
  }
  // 草稿 id 打开弹窗时一次生成挂模型，失败重试复用防重复落库。
  enrolling.value = {
    id: nextId('TE'),
    planId: null,
    courseId: null,
    userId: canMaintain.value ? null : selfUserId.value
  };
}
// 写入逐笔成功判定（leave-balance 先例）：backendWrite 返回 true 仅表示已路由不代表成功，
// 成功回填必整体替换数组（reloadDataset），故以回填数组身份判定：未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
// 写前数据门（R32 先于 backendWrite）：计划启用/课程归属/员工在职/适用部门/去重/名额逐门校验。
function resolveEnroll(model: Record<string, any>): HrTrainingEnrollment | string {
  const plan = planMap.value.get(model.planId);
  if (!plan || plan.status !== 'active') return '仅启用中计划可报名';
  if (!plan.courseIds.includes(model.courseId)) return '课程不在计划课程组合内';
  const emp = empMap.value.get(model.userId);
  if (!emp || (emp.empStatus !== 'regular' && emp.empStatus !== 'probation')) return '员工不存在或不在职';
  if (!plan.scopeDeptIds.includes(emp.deptId)) return '员工不在计划适用部门范围';
  const dup = hdb.trainingEnrollments.some(
    e => e.planId === plan.id && e.courseId === model.courseId && e.userId === emp.id && e.status !== 'cancelled'
  );
  if (dup) return '该员工已报名此课程，请勿重复报名';
  if (occupiedOf(plan.id, model.courseId) >= COURSE_CAPACITY) {
    return `课程名额已满（${COURSE_CAPACITY} 人），无法报名`;
  }
  return {
    id: model.id,
    planId: plan.id,
    courseId: model.courseId,
    userId: emp.id,
    status: 'enrolled',
    score: 0,
    credits: 0,
    certificate: []
  };
}
// 报名留痕统一口径（entityName=姓名+课程）；patch 收对象守住 max-params≤3。
function logEnroll(
  e: HrTrainingEnrollment,
  patch: { field: string; before: string; after: string; sourceDoc?: string }
) {
  logChange({
    entity: 'trainingEnrollment',
    entityId: e.id,
    entityName: `${nameOf(e.userId)} ${courseName(e.courseId)}`,
    ...patch
  });
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
async function saveEnroll() {
  if (writing) {
    pushToast('error', '报名写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canView.value) {
    pushToast('error', '无培训查看权限');
    return;
  }
  const model = enrolling.value;
  if (!model || !formRef.value?.validate()) return;
  // 残留无 id 模型在此补一次（草稿 id 一次生成口径）。
  if (!model.id) model.id = nextId('TE');
  // 本人门先于数据门：自助报名不得替他人占名额（残留模型篡改 userId 亦拒）。
  if (!canMaintain.value && model.userId !== selfUserId.value) {
    pushToast('error', '仅可报名本人');
    return;
  }
  const draft = resolveEnroll(model);
  if (typeof draft === 'string') {
    pushToast('error', draft);
    return;
  }
  writing = true;
  try {
    const beforeRows = hdb.trainingEnrollments;
    const handled = await backendWrite(hdb.trainingEnrollments, 'create', draft);
    if (syncFailed(handled, beforeRows, hdb.trainingEnrollments)) return;
    if (!handled) {
      hdb.trainingEnrollments.push(draft);
      logEnroll(draft, { field: '新增', before: '', after: `已报名/${planMap.value.get(draft.planId)?.name ?? ''}` });
      pushToast('success', '报名成功');
    }
    enrolling.value = null;
  } finally {
    writing = false;
  }
}
async function attend(row: { id: string }) {
  if (writing) {
    pushToast('error', '报名写入进行中');
    return;
  }
  // R31：签到是维护动作，独立复核收窄后的维护权。
  if (!canMaintain.value) {
    pushToast('error', '无培训编辑权限');
    return;
  }
  const src = hdb.trainingEnrollments.find(e => e.id === row.id);
  if (!src) return;
  // 状态门先于 backendWrite（R32）。
  if (src.status !== 'enrolled') {
    pushToast('error', '仅已报名状态可签到');
    return;
  }
  writing = true;
  try {
    const beforeRows = hdb.trainingEnrollments;
    const handled = await backendWrite(hdb.trainingEnrollments, 'update', { ...src, status: 'attended' });
    if (syncFailed(handled, beforeRows, hdb.trainingEnrollments)) return;
    if (!handled) {
      src.status = 'attended';
      logEnroll(src, { field: '签到', before: '已报名', after: '已签到' });
      pushToast('success', '签到成功');
    }
  } finally {
    writing = false;
  }
}

// 完成登记弹窗模型（enrollment/complete-modal 子组件渲染）：学分预填课程学分可改，证书必传。
const completing = ref<Record<string, any> | null>(null);
function openComplete(row: { id: string }) {
  if (!canMaintain.value) {
    pushToast('error', '无培训编辑权限');
    return;
  }
  const src = hdb.trainingEnrollments.find(e => e.id === row.id);
  if (!src) return;
  if (src.status !== 'attended') {
    pushToast('error', '仅已签到状态可完成登记');
    return;
  }
  completing.value = {
    id: src.id,
    score: null,
    credits: courseMap.value.get(src.courseId)?.credits ?? 0,
    certificate: []
  };
}
// 数据门：null 先拦防 Number(null)=0 伪装合法（task.vue numOrNaN 先例）。
function numOrNaN(v: any): number {
  return v === null || v === undefined ? Number.NaN : Number(v);
}
function completeError(model: Record<string, any>): string {
  const score = numOrNaN(model.score);
  if (!Number.isFinite(score) || score < 0 || score > 100) return '成绩须为 0~100 的有效数字';
  const credits = numOrNaN(model.credits);
  if (!Number.isFinite(credits) || credits < 0) return '学分须为非负有效数字';
  if (!model.certificate?.length) return '证书附件必传';
  return '';
}
async function saveComplete() {
  if (writing) {
    pushToast('error', '报名写入进行中');
    return;
  }
  // R31：完成登记是维护动作，独立复核；权限门先于数据门。
  if (!canMaintain.value) {
    pushToast('error', '无培训编辑权限');
    return;
  }
  const model = completing.value;
  if (!model) return;
  const err = completeError(model);
  if (err) {
    pushToast('error', err);
    return;
  }
  const src = hdb.trainingEnrollments.find(e => e.id === model.id);
  if (!src) {
    pushToast('error', '报名记录不存在或已被删除');
    return;
  }
  // 状态门复核（R32）：弹窗存续期状态可能被他人推进。
  if (src.status !== 'attended') {
    pushToast('error', '仅已签到状态可完成登记');
    return;
  }
  const emp = empMap.value.get(src.userId);
  if (!emp) {
    pushToast('error', '员工不存在，无法沉淀档案');
    return;
  }
  const payload: HrTrainingEnrollment = {
    ...src,
    status: 'completed',
    score: Number(model.score),
    credits: Number(model.credits),
    certificate: (model.certificate ?? []).map((f: any) => ({ name: f.name, url: f.url }))
  };
  writing = true;
  try {
    const beforeRows = hdb.trainingEnrollments;
    const handled = await backendWrite(hdb.trainingEnrollments, 'update', payload);
    if (syncFailed(handled, beforeRows, hdb.trainingEnrollments)) return;
    if (!handled) {
      Object.assign(src, payload);
      logEnroll(src, { field: '完成登记', before: '已签到', after: `成绩${src.score}/学分${src.credits}` });
      // 档案时间线沉淀（candidate 沉淀口径）：entity=employee 进档案时间线，sourceDoc 溯源报名单；
      // 后台态上面已经 backendWrite 路由返回，沉淀属后台应用层事务（calibration 先例），不本地双写。
      logChange({
        entity: 'employee',
        entityId: emp.id,
        entityName: emp.name,
        field: '培训完成',
        before: '',
        after: `${courseName(src.courseId)}/成绩${src.score}/学分${src.credits}`,
        sourceDoc: src.id
      });
      pushToast('success', '完成登记已保存，已沉淀档案时间线');
    }
    completing.value = null;
  } finally {
    writing = false;
  }
}
async function cancelEnroll(row: { id: string }) {
  if (writing) {
    pushToast('error', '报名写入进行中');
    return;
  }
  const src = hdb.trainingEnrollments.find(e => e.id === row.id);
  if (!src) return;
  // R31：取消=维护权或本人已报名单（自助释放名额），他人单拒。
  if (!canMaintain.value && !(canView.value && src.userId === selfUserId.value)) {
    pushToast('error', '无培训编辑权限');
    return;
  }
  if (src.status !== 'enrolled') {
    pushToast('error', '仅已报名状态可取消');
    return;
  }
  writing = true;
  try {
    const beforeRows = hdb.trainingEnrollments;
    const handled = await backendWrite(hdb.trainingEnrollments, 'update', { ...src, status: 'cancelled' });
    if (syncFailed(handled, beforeRows, hdb.trainingEnrollments)) return;
    if (!handled) {
      src.status = 'cancelled';
      logEnroll(src, { field: '取消报名', before: '已报名', after: '已取消' });
      pushToast('success', '报名已取消，名额已释放');
    }
  } finally {
    writing = false;
  }
}
// R29：授权收回即关闭残留弹窗——查看权失守全收；维护权失守收完成登记弹窗，报名弹窗仅本人模型可留。
watch([canView, canMaintain], () => {
  if (!canView.value) {
    enrolling.value = null;
    completing.value = null;
    return;
  }
  if (!canMaintain.value) {
    completing.value = null;
    if (enrolling.value && enrolling.value.userId !== selfUserId.value) enrolling.value = null;
  }
});

defineExpose({
  enrollRows,
  enrolling,
  openEnroll,
  saveEnroll,
  attend,
  completing,
  openComplete,
  saveComplete,
  cancelEnroll
});
</script>

<template>
  <HrPage title="培训报名">
    <template v-if="canView">
      <HrCrudTable
        :rows="enrollRows"
        :columns="columns"
        :search-keys="['userName', 'deptName', 'planName', 'courseName', 'statusText']"
      >
        <template #toolbar>
          <NButton size="small" type="primary" @click="openEnroll">{{ canMaintain ? '新增报名' : '我要报名' }}</NButton>
        </template>
        <template #actions="{ row }">
          <NButton v-if="canAttend(row)" text size="small" type="primary" @click="attend(row)">签到</NButton>
          <NButton v-if="canComplete(row)" text size="small" type="primary" @click="openComplete(row)">
            完成登记
          </NButton>
          <NPopconfirm v-if="canCancel(row)" positive-text="取消报名" @positive-click="() => cancelEnroll(row)">
            <template #trigger>
              <NButton text size="small" type="warning">取消</NButton>
            </template>
            取消「{{ row.courseName }}」报名？取消后名额即释放。
          </NPopconfirm>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!enrolling"
        preset="card"
        :title="canMaintain ? '新增报名（HR 指派）' : '我要报名'"
        class="hr-trn-enroll__modal"
        @update:show="
          (v: boolean) => {
            if (!v) enrolling = null;
          }
        "
      >
        <template v-if="enrolling">
          <HrForm ref="formRef" v-model="enrolling" :sections="sections" />
          <NButton type="primary" block class="hr-trn-enroll__save" @click="saveEnroll">提交报名</NButton>
        </template>
      </NModal>
      <CompleteModal v-model="completing" @save="saveComplete" @close="completing = null" />
    </template>
    <div v-else class="hr-trn-enroll__denied">
      <NEmpty description="无培训查看权限（hr:trn:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-trn-enroll__modal) {
  width: 640px;
}
.hr-trn-enroll__save {
  margin-top: 12px;
}
.hr-trn-enroll__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
