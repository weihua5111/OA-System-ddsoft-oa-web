<script setup lang="ts">
// 20261117-chenweihua：我的培训（P4 Task 4，FR-POR-01）。本人培训报名/记录/学分+自助报名入口：
// 学分合计消费 logic-talent.creditsSum（只计 completed）；报名数据门消费 P3 enrollment.vue resolveEnroll
// 口径——仅启用中计划/课程须属计划组合/员工在职/适用部门/同人同计划同课程去重（取消不占）/名额控制
// （DTO 冻结无名额字段，演示口径每计划每课程 10 人非取消计数，满员拒，真实名额待后端计划字段接入）；
// 取消仅本人 enrolled（释放名额）；签到/完成登记是 HR 维护特权走 /hr/training/enrollment 不在自助页承载。
// 本人隔离消费 P2 payslip.vue:31-34 selfUserId 投影口径（演示态 U1/后台态登录 userId，空串=未登录
// 本人集为空不泄露任何报名，服务端登录态是最终裁决）；报名 userId 恒本人不进表单（保存门再复核 R31）。
// POR_VIEW 页面守卫；R31 写入口独立复核；R29 授权收回关弹窗；R44 in-flight；syncFailed 数组身份判定；
// 草稿 id 打开弹窗一次生成挂模型，失败重试复用防重复落库（enrollment 先例）。
// 依赖：demo/store、demo/source、demo/mode、demo/logic-talent、core/perms、共享组件。被依赖：/hr/portal/my-training 路由。
import { computed, ref, watch } from 'vue';
import { hrTrainingEnrollmentCancel } from '@/service/api/hr-actions';
import { useAuthStore } from '@/store/modules/auth';
import type { HrTrainingEnrollment } from '@/types/api/hr/talent';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite, reloadDataset } from '../demo/source';
import { demoMode } from '../demo/mode';
import { creditsSum } from '../demo/logic-talent';
import { HR_PERMS, hrCan } from '../core/perms';

const canView = computed(() => hrCan(HR_PERMS.POR_VIEW));
// 本人 userId：演示态映射 U1；后台态取登录态（空串=未登录，本人列表为空不泄露任何报名）。
const selfUserId = computed(() => (demoMode.value ? 'U1' : String(useAuthStore().userInfo.user?.userId ?? '')));
const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const planMap = computed(() => new Map(hdb.trainingPlans.map(p => [p.id, p])));
const courseMap = computed(() => new Map(hdb.courses.map(c => [c.id, c])));
function courseName(id: string): string {
  return courseMap.value.get(id)?.name ?? id;
}
const STATUS_TEXT: Record<HrTrainingEnrollment['status'], string> = {
  enrolled: '已报名',
  attended: '已签到',
  completed: '已完成',
  cancelled: '已取消'
};
// 本人报名投影（userId 强制本人，他人报名不进 DOM）；派生展示字段不落库。
const myEnrollments = computed(() =>
  hdb.trainingEnrollments
    .filter(e => e.userId === selfUserId.value)
    .map(e => ({
      ...e,
      planName: planMap.value.get(e.planId)?.name ?? e.planId,
      courseName: courseName(e.courseId),
      statusText: STATUS_TEXT[e.status],
      certText: e.certificate.length ? `${e.certificate.length} 份` : '—'
    }))
);
// 学分合计消费 creditsSum（只计 completed，enrolled/attended/cancelled 携带学分也不计）。
const myCredits = computed(() => creditsSum(myEnrollments.value));
const columns = [
  { key: 'planName', title: '培训计划', width: 200 },
  { key: 'courseName', title: '课程', width: 160 },
  { key: 'statusText', title: '状态', width: 90 },
  { key: 'score', title: '成绩', width: 70, render: (r: any) => (r.status === 'completed' ? r.score : '—') },
  { key: 'credits', title: '学分', width: 70, render: (r: any) => (r.status === 'completed' ? r.credits : '—') },
  { key: 'certText', title: '证书', width: 80 }
];

// 名额演示口径（P3 enrollment.vue 冻结）：每计划每课程 10 人，非取消报名计数；取消即释放。
const COURSE_CAPACITY = 10;
function occupiedOf(planId: string, courseId: string): number {
  return hdb.trainingEnrollments.filter(e => e.planId === planId && e.courseId === courseId && e.status !== 'cancelled')
    .length;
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
// 自助报名 userId 恒本人不进表单（保存门再复核，R31）。
const sections = computed<HrSection[]>(() => [
  {
    title: '报名信息',
    fields: [
      { key: 'planId', label: '培训计划（启用中）', type: 'select', required: true, options: planOptions.value },
      { key: 'courseId', label: '课程', type: 'select', required: true, options: courseOptions.value }
    ]
  }
]);
function openEnroll() {
  if (!canView.value) {
    pushToast('error', '无培训报名权限');
    return;
  }
  // 草稿 id 打开弹窗时一次生成挂模型，失败重试复用防重复落库。
  enrolling.value = { id: nextId('TE'), planId: null, courseId: null, userId: selfUserId.value };
}
// R29：门户查看权收回即关闭残留报名弹窗。
watch(canView, v => {
  if (!v) enrolling.value = null;
});
// 写入逐笔成功判定（enrollment 先例）：backendWrite 返回 true 仅表示已路由，成功回填必整体替换数组，
// 故以回填数组身份判定：未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
// 写前数据门（R32 先于 backendWrite，P3 resolveEnroll 同口径）：计划启用/课程归属/在职/适用部门/去重/名额。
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
function logEnroll(e: HrTrainingEnrollment, patch: { field: string; before: string; after: string }) {
  logChange({
    entity: 'trainingEnrollment',
    entityId: e.id,
    entityName: `${empMap.value.get(e.userId)?.name ?? e.userId} ${courseName(e.courseId)}`,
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
    pushToast('error', '无培训报名权限');
    return;
  }
  const model = enrolling.value;
  if (!model || !formRef.value?.validate()) return;
  // 残留无 id 模型在此补一次（草稿 id 一次生成口径）。
  if (!model.id) model.id = nextId('TE');
  // 本人门先于数据门：自助报名不得替他人占名额（残留模型篡改 userId 亦拒）。
  if (model.userId !== selfUserId.value) {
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
async function cancelEnroll(row: { id: string }) {
  if (writing) {
    pushToast('error', '报名写入进行中');
    return;
  }
  // R31：取消仅本人单（自助释放名额）；列表行是派生副本，按 id 重解析真源（R39）。
  if (!canView.value) {
    pushToast('error', '无培训报名权限');
    return;
  }
  const src = hdb.trainingEnrollments.find(e => e.id === row.id);
  if (!src) return;
  if (src.userId !== selfUserId.value) {
    pushToast('error', '无权操作他人报名');
    return;
  }
  // 状态门先于 backendWrite（R32）：仅已报名可取消。
  if (src.status !== 'enrolled') {
    pushToast('error', '仅已报名状态可取消');
    return;
  }
  writing = true;
  try {
    // B4-T2 R1：后台态自助取消改接专用端点（hr:trn:view+服务层本人/维护权校验，B3 专为自助设）——
    // 通用 PUT /hr/trainingEnrollment 需 hr:trn:edit，employee 仅 trn:view 必 403。成功后回填
    // 本体+changeLog（后端单事务写留痕）；失败不本地改状态不本地留痕，后端 msg 由全局请求层弹出。
    if (!demoMode.value) {
      try {
        await hrTrainingEnrollmentCancel(src.id);
        await Promise.all([reloadDataset('trainingEnrollment'), reloadDataset('changeLog')]);
        pushToast('success', '报名已取消，名额已释放');
      } catch {
        // 后端 msg 全局弹出，零本地写（不静默回退演示态本地取消）
      }
      return;
    }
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

defineExpose({
  canView,
  selfUserId,
  myEnrollments,
  myCredits,
  enrolling,
  openEnroll,
  saveEnroll,
  cancelEnroll,
  occupiedOf
});
</script>

<template>
  <HrPage title="我的培训">
    <template v-if="canView">
      <div class="hr-my-trn__credits">累计学分 {{ myCredits }}（只计已完成培训）</div>
      <HrCrudTable :rows="myEnrollments" :columns="columns" :search-keys="['planName', 'courseName', 'statusText']">
        <template #toolbar>
          <NButton size="small" type="primary" @click="openEnroll">我要报名</NButton>
        </template>
        <template #actions="{ row }">
          <NPopconfirm
            v-if="row.status === 'enrolled'"
            positive-text="取消报名"
            @positive-click="() => cancelEnroll(row)"
          >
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
        title="我要报名"
        class="hr-my-trn__modal"
        @update:show="
          (v: boolean) => {
            if (!v) enrolling = null;
          }
        "
      >
        <template v-if="enrolling">
          <HrForm ref="formRef" v-model="enrolling" :sections="sections" />
          <NButton type="primary" block class="hr-my-trn__save" @click="saveEnroll">提交报名</NButton>
        </template>
      </NModal>
    </template>
    <div v-else class="hr-my-trn__denied">
      <NEmpty description="无自助门户访问权限（hr:por:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
.hr-my-trn__credits {
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
}
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-my-trn__modal) {
  width: 640px;
}
.hr-my-trn__save {
  margin-top: 12px;
}
.hr-my-trn__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
