<script setup lang="ts">
// 20261116-chenweihua：参保登记（P2 Task 5，FR-PAY-03 / TC-PAY-03）。参保列表（员工/方案/基数/起止月）+
// 登记（选员工+方案+基数→socialBaseClamp 钳位展示+写入，socialPersonal 个人月缴预估）+年度基数批量调整
// （选方案+新基数→在缴参保批量 update+逐笔留痕，已停缴不动；重试按 base!==目标值跳过已调记录不重复写）+
// 停缴（endMonth≥startMonth）。参保基数=定薪基本工资按方案上下限钳位的投影，属薪资敏感口径：
// 写入侧留痕一律 maskSalary（台账对 deptManager 可见，明文不得入留痕），展示侧 base 列按 SALARY_VIEW
// 掩码「授权可见」（T4 salary-profile 同口径）。批量逐笔写前按 id 重解析真源（R39），批中停缴/删除跳过。
// 依赖：demo/store、demo/source、demo/logic、demo/logic-payroll、core/perms、共享组件。被依赖：/hr/payroll/social-enrollment 路由。
// 约束：页面级 PAY_VIEW 守卫；R31 写入口独立复核 hrCan(PAY_EDIT)；R29 授权收回即关闭残留三弹窗；
// R44 写入口 in-flight 守卫；批量 update 逐笔 syncFailed 判定（leave-balance 先例），跨记录非事务，
// 整体原子性待后端批量端点，前端不承诺。
import { computed, ref, watch } from 'vue';
import type { HrSocialEnrollment, HrSocialScheme } from '@/types/api/hr/payroll';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, localTimestamp, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { demoMode } from '../demo/mode';
import { maskSalary } from '../demo/logic';
import { socialBaseClamp, socialPersonal } from '../demo/logic-payroll';
import { HR_PERMS, hrCan } from '../core/perms';

const canView = computed(() => hrCan(HR_PERMS.PAY_VIEW));
const canEdit = computed(() => hrCan(HR_PERMS.PAY_EDIT));
const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));
const THIS_MONTH = localTimestamp().slice(0, 7);

const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const schemeMap = computed(() => new Map(hdb.socialSchemes.map(s => [s.id, s])));
function schemeNameOf(schemeId: string): string {
  const s = schemeMap.value.get(schemeId);
  return s ? `${s.city} ${s.year}` : schemeId;
}
// 派生展示行（姓名/方案名/状态不落库）；停缴月空串=在缴。
const enrollmentRows = computed(() =>
  hdb.socialEnrollments.map(e => ({
    ...e,
    userName: empMap.value.get(e.userId)?.name ?? e.userId,
    employeeNo: empMap.value.get(e.userId)?.employeeNo ?? '',
    schemeName: schemeNameOf(e.schemeId),
    // 基数=定薪基本工资钳位投影，展示侧随 SALARY_VIEW 掩码（R49，T4 同口径）
    baseText: canSalary.value ? String(e.base) : '授权可见',
    statusText: e.endMonth ? '已停缴' : '在缴'
  }))
);
const columns = [
  { key: 'userName', title: '员工', width: 160, render: (r: any) => `${r.userName}（${r.employeeNo}）` },
  { key: 'schemeName', title: '社保方案', width: 120 },
  { key: 'baseText', title: '缴费基数', width: 100 },
  { key: 'startMonth', title: '起缴月', width: 90 },
  { key: 'endMonth', title: '停缴月', width: 90, render: (r: any) => r.endMonth || '—' },
  { key: 'statusText', title: '状态', width: 80 }
];

// 月份串门（YYYY-MM，月 01-12）；时间戳互转用本地 getters（UTC toISOString 在 UTC+8 会退一天，R16）。
function validMonth(v: any): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(v ?? ''));
}
function monthTsOf(v: any): number | null {
  if (!validMonth(v)) return null;
  return new Date(Number(String(v).slice(0, 4)), Number(String(v).slice(5, 7)) - 1, 1).getTime();
}
function monthStrOf(ts: number | null): string | null {
  if (ts === null) return null;
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
const schemeOptions = computed(() => hdb.socialSchemes.map(s => ({ label: `${s.city} ${s.year}`, value: s.id })));

const enrolling = ref<Record<string, any> | null>(null);
const adjusting = ref<Record<string, any> | null>(null);
const stopping = ref<Record<string, any> | null>(null);
const enrollFormRef = ref<InstanceType<typeof HrForm>>();
const adjustFormRef = ref<InstanceType<typeof HrForm>>();
// 登记对象仅限在职且无在缴参保者（停缴后可重新登记，历史参保保留）。
const enrollEmployeeOptions = computed(() => {
  const active = new Set(hdb.socialEnrollments.filter(e => e.endMonth === '').map(e => e.userId));
  return hdb.employees
    .filter(e => (e.empStatus === 'regular' || e.empStatus === 'probation') && !active.has(e.id))
    .map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }));
});
const enrollSections = computed<HrSection[]>(() => [
  {
    title: '参保信息',
    fields: [
      { key: 'userId', label: '员工', type: 'select', required: true, options: enrollEmployeeOptions.value },
      { key: 'schemeId', label: '社保方案', type: 'select', required: true, options: schemeOptions.value },
      { key: 'base', label: '缴费基数', type: 'number', required: true }
    ]
  }
]);
const adjustSections = computed<HrSection[]>(() => [
  {
    title: '年度基数调整',
    fields: [
      { key: 'schemeId', label: '社保方案', type: 'select', required: true, options: schemeOptions.value },
      { key: 'newBase', label: '新基数', type: 'number', required: true }
    ]
  }
]);
// 钳位展示（TC-PAY-03）：写入与展示同用 socialBaseClamp，个人月缴预估走 socialPersonal（只读不改规则层）。
const enrollPreview = computed(() => {
  // 守卫先行：m 为空时 scheme 必为 undefined，与原三元短路等价（TS18047 收窄不跨变量传播）。
  const m = enrolling.value;
  if (!m) return '';
  const scheme = schemeMap.value.get(m.schemeId);
  if (!scheme) return '';
  const clamped = socialBaseClamp(Number(m.base), scheme);
  const p = socialPersonal(clamped, scheme);
  return `基数按方案上下限钳位：${clamped}（下限 ${scheme.baseMin} / 上限 ${scheme.baseMax}）；个人月缴预估：社保 ${p.social} + 公积金 ${p.housingFund}`;
});
// 待调整口径：该方案在缴且基数≠钳位后目标值（同值幂等跳过，失败重试不重复写/不重复留痕）。
function adjustTargetsOf(schemeId: string, clamped: number): HrSocialEnrollment[] {
  return hdb.socialEnrollments.filter(e => e.schemeId === schemeId && e.endMonth === '' && e.base !== clamped);
}
const adjustPreview = computed(() => {
  // 守卫先行：m 为空时 scheme 必为 undefined，与原三元短路等价（TS18047 收窄不跨变量传播）。
  const m = adjusting.value;
  if (!m) return '';
  const scheme = schemeMap.value.get(m.schemeId);
  if (!scheme || !Number.isFinite(Number(m.newBase)) || m.newBase === null) return '';
  const clamped = socialBaseClamp(Number(m.newBase), scheme);
  const count = adjustTargetsOf(scheme.id, clamped).length;
  return `在缴 ${count} 人待调整，基数统一调整为 ${clamped}（下限 ${scheme.baseMin} / 上限 ${scheme.baseMax} 钳位）`;
});

// R29：编辑权收回即关闭残留登记/调整/停缴弹窗（列表查看属 PAY_VIEW，不收）。
watch(canEdit, v => {
  if (!v) {
    enrolling.value = null;
    adjusting.value = null;
    stopping.value = null;
  }
});
function openEnroll() {
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  adjusting.value = null;
  stopping.value = null;
  enrolling.value = { userId: null, schemeId: null, base: null, startMonth: THIS_MONTH };
}
function openAdjust() {
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  enrolling.value = null;
  stopping.value = null;
  adjusting.value = { schemeId: null, newBase: null };
}
function openStop(row: { id: string }) {
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源（R39 同口径）。
  const en = hdb.socialEnrollments.find(e => e.id === row.id);
  if (!en) return;
  enrolling.value = null;
  adjusting.value = null;
  stopping.value = { id: en.id, endMonth: THIS_MONTH };
}
// 批量写入逐笔成功判定（leave-balance 先例）：以回填数组身份判定，未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
// 登记写前数据门：在职/方案存在/基数有效数字（NaN/null 先拦，越界交给钳位）/起缴月格式/无在缴重复。
// 通过返回 payload，拒绝返回提示文案（调用方弹错中止）。
function resolveEnroll(model: Record<string, any>): HrSocialEnrollment | string {
  const emp = empMap.value.get(model.userId);
  if (!emp || (emp.empStatus !== 'regular' && emp.empStatus !== 'probation')) return '仅在职员工可参保';
  const scheme = schemeMap.value.get(model.schemeId);
  if (!scheme) return '社保方案不存在';
  const base = model.base === null || model.base === undefined ? Number.NaN : Number(model.base);
  if (!Number.isFinite(base)) return '基数须为有效数字';
  if (!validMonth(model.startMonth)) return '月份须为有效年月（YYYY-MM）';
  if (hdb.socialEnrollments.some(e => e.userId === emp.id && e.endMonth === ''))
    return '该员工已有在缴参保记录，请先停缴';
  return {
    id: nextId('SE'),
    userId: emp.id,
    schemeId: scheme.id,
    base: socialBaseClamp(base, scheme),
    startMonth: String(model.startMonth),
    endMonth: ''
  };
}
// 调整写前数据门+目标集解析：方案存在/新基数有效数字/存在待调整在缴记录。每次保存现算（重试只补剩余）。
function resolveAdjust(
  model: Record<string, any>
): { scheme: HrSocialScheme; clamped: number; targets: HrSocialEnrollment[] } | string {
  const scheme = schemeMap.value.get(model.schemeId);
  if (!scheme) return '社保方案不存在';
  const raw = model.newBase === null || model.newBase === undefined ? Number.NaN : Number(model.newBase);
  if (!Number.isFinite(raw)) return '基数须为有效数字';
  const clamped = socialBaseClamp(raw, scheme);
  const targets = adjustTargetsOf(scheme.id, clamped);
  if (!targets.length) return '该方案无在缴参保记录可调整';
  return { scheme, clamped, targets };
}
// 演示态逐笔落库+留痕（后台态由 backendWrite 回填，不本地双写）；目标中途被删则跳过。
function applyLocalBase(enId: string, clamped: number, scheme: HrSocialScheme): void {
  const target = hdb.socialEnrollments.find(e => e.id === enId);
  if (!target) return;
  const before = `基数${maskSalary(target.base)}`;
  target.base = clamped;
  logChange({
    entity: 'socialEnrollment',
    entityId: target.id,
    entityName: `${empMap.value.get(target.userId)?.name ?? target.userId} ${scheme.city} ${scheme.year}`,
    field: '基数调整',
    before,
    after: `基数${maskSalary(clamped)}`
  });
}
// R44：后台态写是异步的，in-flight 期间登记/调整/停缴入口不得并发进入，finally 复位。
let writing = false;
async function saveEnroll() {
  if (writing) {
    pushToast('error', '参保写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  const model = enrolling.value;
  if (!model || !enrollFormRef.value?.validate()) return;
  const draft = resolveEnroll(model);
  if (typeof draft === 'string') {
    pushToast('error', draft);
    return;
  }
  writing = true;
  try {
    const beforeEnrollments = hdb.socialEnrollments;
    const handled = await backendWrite(hdb.socialEnrollments, 'create', draft);
    if (syncFailed(handled, beforeEnrollments, hdb.socialEnrollments)) return;
    if (!handled) {
      hdb.socialEnrollments.push(draft);
      logChange({
        entity: 'socialEnrollment',
        entityId: draft.id,
        entityName: `${empMap.value.get(draft.userId)?.name ?? draft.userId} ${schemeNameOf(draft.schemeId)}`,
        field: '参保登记',
        before: '',
        after: `基数${maskSalary(draft.base)} 起缴${draft.startMonth}`
      });
      pushToast('success', '参保登记已保存');
    }
    enrolling.value = null;
  } finally {
    writing = false;
  }
}
async function saveAdjust() {
  if (writing) {
    pushToast('error', '参保写入进行中');
    return;
  }
  // R31：批量调整也是写入口，独立复核。
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  const model = adjusting.value;
  if (!model || !adjustFormRef.value?.validate()) return;
  const draft = resolveAdjust(model);
  if (typeof draft === 'string') {
    pushToast('error', draft);
    return;
  }
  writing = true;
  try {
    let adjusted = 0;
    for (const en of draft.targets) {
      // R39：targets 是解析期快照，逐笔写前按 id 重解析当前真源——批中被停缴/删除/已调同值的跳过，
      // 防陈旧快照的 endMonth:'' 把已停缴记录写回在缴。
      const current = hdb.socialEnrollments.find(e => e.id === en.id);
      if (current && current.endMonth === '' && current.base !== draft.clamped) {
        const beforeEnrollments = hdb.socialEnrollments;
        // eslint-disable-next-line no-await-in-loop -- 批量调整须逐笔串行：后台态逐笔同步后才写下一笔
        const handled = await backendWrite(hdb.socialEnrollments, 'update', { ...current, base: draft.clamped });
        if (syncFailed(handled, beforeEnrollments, hdb.socialEnrollments)) return;
        if (!handled) applyLocalBase(en.id, draft.clamped, draft.scheme);
        adjusted += 1;
      }
    }
    if (demoMode.value) pushToast('success', `基数调整完成：${adjusted} 人`);
    adjusting.value = null;
  } finally {
    writing = false;
  }
}
const stopTarget = computed(() => {
  // 先取局部快照：ref 的判空收窄不穿透 find 回调闭包（TS18047），快照后语义不变。
  const model = stopping.value;
  const en = model ? hdb.socialEnrollments.find(e => e.id === model.id) : undefined;
  return en ? `${empMap.value.get(en.userId)?.name ?? en.userId} · ${schemeNameOf(en.schemeId)}` : '';
});
async function saveStop() {
  if (writing) {
    pushToast('error', '参保写入进行中');
    return;
  }
  // R31：停缴也是写入口，独立复核。
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  const model = stopping.value;
  if (!model) return;
  const en = hdb.socialEnrollments.find(e => e.id === model.id);
  if (!en) return;
  if (en.endMonth) {
    pushToast('error', '该参保已停缴');
    return;
  }
  if (!validMonth(model.endMonth)) {
    pushToast('error', '月份须为有效年月（YYYY-MM）');
    return;
  }
  if (String(model.endMonth) < en.startMonth) {
    pushToast('error', '停缴月不得早于起缴月');
    return;
  }
  writing = true;
  try {
    const beforeEnrollments = hdb.socialEnrollments;
    const handled = await backendWrite(hdb.socialEnrollments, 'update', { ...en, endMonth: model.endMonth });
    if (syncFailed(handled, beforeEnrollments, hdb.socialEnrollments)) return;
    if (!handled) {
      en.endMonth = String(model.endMonth);
      logChange({
        entity: 'socialEnrollment',
        entityId: en.id,
        entityName: `${empMap.value.get(en.userId)?.name ?? en.userId} ${schemeNameOf(en.schemeId)}`,
        field: '停缴',
        before: '在缴',
        after: `停缴月${en.endMonth}`
      });
      pushToast('success', '停缴已登记');
    }
    stopping.value = null;
  } finally {
    writing = false;
  }
}

defineExpose({
  enrollmentRows,
  canSalary,
  enrolling,
  adjusting,
  stopping,
  enrollPreview,
  adjustPreview,
  openEnroll,
  openAdjust,
  openStop,
  saveEnroll,
  saveAdjust,
  saveStop
});
</script>

<template>
  <HrPage title="参保登记">
    <template v-if="canView">
      <HrCrudTable :rows="enrollmentRows" :columns="columns" :search-keys="['userName', 'employeeNo', 'schemeName']">
        <template #toolbar>
          <div key="tools" class="hr-enroll__tools">
            <NButton v-if="canEdit" size="small" type="primary" @click="openEnroll">参保登记</NButton>
            <NButton v-if="canEdit" size="small" @click="openAdjust">年度基数调整</NButton>
          </div>
        </template>
        <template v-if="canEdit" #actions="{ row }">
          <NButton v-if="!row.endMonth" text size="small" type="error" @click="openStop(row)">停缴</NButton>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!enrolling"
        preset="card"
        title="参保登记"
        class="hr-enroll__modal"
        @update:show="
          (v: boolean) => {
            if (!v) enrolling = null;
          }
        "
      >
        <template v-if="enrolling">
          <HrForm ref="enrollFormRef" v-model="enrolling" :sections="enrollSections" />
          <div class="hr-enroll__month">
            <span class="hr-enroll__month-label">起缴月</span>
            <NDatePicker
              type="month"
              :value="monthTsOf(enrolling.startMonth)"
              class="hr-enroll__month-picker"
              @update:value="(v: number | null) => (enrolling!.startMonth = monthStrOf(v))"
            />
          </div>
          <div class="hr-enroll__preview">{{ enrollPreview }}</div>
          <NButton type="primary" block class="hr-enroll__save" @click="saveEnroll">保存</NButton>
        </template>
      </NModal>
      <NModal
        :show="!!adjusting"
        preset="card"
        title="年度基数调整"
        class="hr-enroll__modal"
        @update:show="
          (v: boolean) => {
            if (!v) adjusting = null;
          }
        "
      >
        <template v-if="adjusting">
          <HrForm ref="adjustFormRef" v-model="adjusting" :sections="adjustSections" />
          <div class="hr-enroll__preview">{{ adjustPreview }}</div>
          <NButton type="primary" block class="hr-enroll__save" @click="saveAdjust">保存</NButton>
        </template>
      </NModal>
      <NModal
        :show="!!stopping"
        preset="card"
        title="停缴"
        class="hr-enroll__modal"
        @update:show="
          (v: boolean) => {
            if (!v) stopping = null;
          }
        "
      >
        <template v-if="stopping">
          <div class="hr-enroll__target">{{ stopTarget }}</div>
          <div class="hr-enroll__month">
            <span class="hr-enroll__month-label">停缴月</span>
            <NDatePicker
              type="month"
              :value="monthTsOf(stopping.endMonth)"
              class="hr-enroll__month-picker"
              @update:value="(v: number | null) => (stopping!.endMonth = monthStrOf(v))"
            />
          </div>
          <NButton type="primary" block class="hr-enroll__save" @click="saveStop">保存</NButton>
        </template>
      </NModal>
    </template>
    <div v-else class="hr-enroll__denied">
      <NEmpty description="无薪酬查看权限（hr:pay:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
.hr-enroll__tools {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-enroll__modal) {
  width: 640px;
}
.hr-enroll__month {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}
.hr-enroll__month-label {
  font-size: 13px;
}
.hr-enroll__month-picker {
  width: 200px;
}
.hr-enroll__target {
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
}
.hr-enroll__preview {
  margin-top: 8px;
  font-size: 13px;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
}
.hr-enroll__save {
  margin-top: 12px;
}
.hr-enroll__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
