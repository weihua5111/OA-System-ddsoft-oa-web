<script setup lang="ts">
// 20261117-chenweihua：我的申请（P4 Task 3，FR-POR-01/02）。本人假勤申请列表+新建（消费 P1 request 口径：
// kind/时长/状态，抽屉模型适配复用 request/use-request-drawer，申请人选项锁定本人）+证明开具申请
// （拆至 my-request/cert-panel：在职证明模板导出，收入证明 SALARY_VIEW 授权预留，本页超 500 行拆分口径）。
// selfUserId 投影消费 P2 payslip.vue:31-34 口径（演示态 U1/后台态登录 userId，他人单据不进 DOM）。
// 提交送审 freezeLeave 冻结/撤销解冻 unfreezeLeave（账本净额幂等）；审批/生效是特权动作独立复核 canApprove。
// POR_VIEW 页面守卫；R31 写入口独立复核本人；R29 授权收回关抽屉；R32 状态门先于路由；R44 in-flight。
// 依赖：demo/store、demo/source、demo/doc-actions、demo/attendance-effects、core/perms、
// 共享组件与 attendance/request/use-request-drawer、my-request/cert-panel。被依赖：/hr/portal/my-request 路由。
import { computed, h, ref, watch } from 'vue';
import { NTag } from 'naive-ui';
import { useAuthStore } from '@/store/modules/auth';
import type { HrAttRequest, HrAttRequestKind } from '@/types/api/hr/attendance';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrDocDrawer from '../components/hr-doc-drawer.vue';
import HrStatusTag from '../components/hr-status-tag.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, localTimestamp, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { demoMode } from '../demo/mode';
import { applyDocAction } from '../demo/doc-actions';
import { docTransition } from '../demo/logic';
import {
  backendEffectAttRequest,
  dayKindOf,
  effectAttRequest,
  freezeLeave,
  normalizeDatetime,
  overtimeRateOf,
  requestHours,
  requestModelError,
  unfreezeLeave
} from '../demo/attendance-effects';
import { HR_PERMS, hrCan } from '../core/perms';
import { useRequestDrawer } from '../attendance/request/use-request-drawer';
import CertPanel from './my-request/cert-panel.vue';

type DocAction = 'submit' | 'approve' | 'reject' | 'cancel' | 'resubmit';
const KIND_META: Record<
  HrAttRequestKind,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  leave: { label: '请假', type: 'info' },
  businessTrip: { label: '出差', type: 'success' },
  outing: { label: '外出', type: 'default' },
  overtime: { label: '加班', type: 'warning' },
  punchFix: { label: '补卡', type: 'error' }
};
const STATUS_OPTIONS = [
  { label: '草稿', value: 'draft' },
  { label: '待审批', value: 'pending' },
  { label: '已通过', value: 'approved' },
  { label: '已驳回', value: 'rejected' },
  { label: '已撤销', value: 'cancelled' },
  { label: '已生效', value: 'effected' }
];
const canView = computed(() => hrCan(HR_PERMS.POR_VIEW));
const canRequest = computed(() => hrCan(HR_PERMS.ATT_REQUEST));
const canApprove = computed(() => hrCan(HR_PERMS.ATT_APPROVE));
const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));
// 本人 userId：演示态映射 U1；后台态取登录态（空串=未登录，本人列表为空不泄露任何单据）。
const selfUserId = computed(() => {
  if (demoMode.value) return 'U1';
  return String(useAuthStore().userInfo.user?.userId ?? '');
});
// find 未命中返回 undefined，CertPanel 的 employee prop 类型为 HrEmployee | null；
// 用 ?? null 归一以通过 vue-tsc strict null 检查（两者均为 falsy，行为语义不变）。
const selfEmp = computed(() => hdb.employees.find(e => e.id === selfUserId.value) ?? null);
const selfName = computed(() => (selfEmp.value ? `${selfEmp.value.name}（${selfEmp.value.employeeNo}）` : ''));
const kindOptions = (Object.keys(KIND_META) as HrAttRequestKind[]).map(k => ({ label: KIND_META[k].label, value: k }));

// 本人单据投影（userId 强制本人，他人单据不进 DOM）；创建时间倒序最新在前。
const myRequests = computed(() =>
  hdb.attRequests
    .filter(r => r.userId === selfUserId.value)
    .map(r => ({ ...r, kindLabel: KIND_META[r.kind].label }))
    .sort((a, b) => b.createTime.localeCompare(a.createTime))
);
const filterKind = ref<string | null>(null);
const filterStatus = ref<string | null>(null);
const filteredRows = computed(() =>
  myRequests.value.filter(r => {
    if (filterKind.value && r.kind !== filterKind.value) return false;
    if (filterStatus.value && r.status !== filterStatus.value) return false;
    return true;
  })
);
const columns = [
  {
    key: 'kind',
    title: '类型',
    width: 90,
    render: (r: any) =>
      h(
        NTag,
        { size: 'small', type: KIND_META[r.kind as HrAttRequestKind].type, bordered: false },
        () => KIND_META[r.kind as HrAttRequestKind].label
      )
  },
  {
    key: 'startTime',
    title: '起止时间',
    width: 300,
    render: (r: any) => (r.kind === 'punchFix' ? r.startTime : `${r.startTime} ~ ${r.endTime}`)
  },
  { key: 'hours', title: '时长(小时)', width: 100 },
  { key: 'status', title: '状态', width: 90, render: (r: any) => h(HrStatusTag, { status: r.status }) },
  { key: 'createTime', title: '创建日期', width: 110 }
];
const tableRef = ref<InstanceType<typeof HrCrudTable>>();
// 计数与引擎 filtered 同口径（含关键字过滤，R23）；引擎未挂载首帧兜底页面筛选集。
const visibleRows = computed(() => tableRef.value?.filtered ?? filteredRows.value);

const show = ref(false);
const current = ref<HrAttRequest | null>(null);
const createKind = ref<HrAttRequestKind>('leave');
const drawer = useRequestDrawer(current, canRequest);
// 自助申请人锁定本人：员工下拉选项替换为仅本人（composable 全员选项是 HR 单据中心口径，此处收窄）。
const sections = computed<HrSection[]>(() =>
  drawer.sections.value.map(s => ({
    ...s,
    fields: s.fields.map(f =>
      f.key === 'userId' ? { ...f, options: [{ label: selfName.value, value: selfUserId.value }] } : f
    )
  }))
);
const drawerModel = drawer.drawerModel;
function onModelUpdate(v: Record<string, any>) {
  const doc = current.value;
  // R31：表单写回也是写入口——他人单据拒写；本人单据写回后申请人强制本人，不得改成他人。
  if (!doc || doc.userId !== selfUserId.value) return;
  drawer.onModelUpdate(v);
  doc.userId = selfUserId.value;
}
function openDetail(row: { id: string }) {
  // 列表行是派生副本，按 id 重解析真源（R39 同口径）；他人单据拒开并关残留抽屉。
  if (!canView.value) {
    pushToast('error', '无自助门户访问权限');
    show.value = false;
    return;
  }
  const doc = hdb.attRequests.find(r => r.id === row.id);
  if (!doc || doc.userId !== selfUserId.value) {
    pushToast('error', '无权查看他人申请');
    show.value = false;
    return;
  }
  current.value = doc;
  show.value = true;
}
// R29：申请权收回即关残留编辑抽屉（只读详情不收，request.vue 先例）；门户权收回的关闭见证明开具节。
watch(canRequest, v => {
  if (!v && show.value && drawer.editable.value) show.value = false;
});

function blankRequest(kind: HrAttRequestKind): HrAttRequest {
  return {
    id: nextId('AR'),
    status: 'draft',
    processInstanceId: '',
    approvedBy: '',
    approvedTime: '',
    approvalComment: '',
    createBy: 'HR',
    createTime: localTimestamp().slice(0, 10),
    kind,
    userId: selfUserId.value,
    leaveTypeId: '',
    startTime: '',
    endTime: '',
    hours: 0,
    reason: '',
    agentId: '',
    overtimeRate: 0,
    compensatory: false,
    attachments: []
  };
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
async function onCreate() {
  if (writing) {
    pushToast('error', '单据写入进行中');
    return;
  }
  // R31：写入口独立复核权限，授权收回后残留调用路径一律拒写。
  if (!canView.value || !canRequest.value) {
    pushToast('error', '无假勤申请权限');
    return;
  }
  if (!selfEmp.value) {
    pushToast('error', '暂无本人档案（未登录或后台未就绪）');
    return;
  }
  const row = blankRequest(createKind.value);
  writing = true;
  try {
    // 新建即存草稿；后台态经 hrCreate+reloadDataset 回填，按 id 重解析真源再开抽屉（R39，request.vue 先例），
    // 重解析落空则不开抽屉（避免孤儿草稿）。
    if (await backendWrite(hdb.attRequests, 'create', row)) {
      const created = hdb.attRequests.find(r => r.id === row.id);
      if (created && created.userId === selfUserId.value) {
        current.value = created;
        show.value = true;
      }
      return;
    }
    hdb.attRequests.push(row);
    current.value = row;
    show.value = true;
  } finally {
    writing = false;
  }
}
// 提交前归一化：datetime 补秒、时长落账、加班倍率/调休资格同步、非请假清空类型残留（request.vue 同口径）。
function normalizeDoc(doc: HrAttRequest) {
  doc.startTime = normalizeDatetime(doc.startTime);
  doc.endTime = doc.kind === 'punchFix' ? doc.startTime : normalizeDatetime(doc.endTime);
  doc.hours = requestHours(doc);
  if (doc.kind === 'overtime') {
    const dk = dayKindOf(doc.startTime.slice(0, 10));
    doc.overtimeRate = overtimeRateOf(dk);
    doc.compensatory &&= dk === 'restday';
  }
  if (doc.kind !== 'leave') doc.leaveTypeId = '';
}
// 驳回/撤销解冻分支体（onAction 复杂度上限拆出，行为不变）：状态迁移预检先于解冻——
// approved+reject 非法，若先解冻再由 applyDocAction 抛错会白白释放冻结（attendance/request.vue:238 先例）。
async function unfreezeThenApply(doc: HrAttRequest, action: DocAction) {
  try {
    docTransition(doc.status, action);
  } catch (e) {
    pushToast('error', (e as Error).message);
    return;
  }
  writing = true;
  try {
    const r = await unfreezeLeave(doc);
    if (!r.ok) {
      pushToast('error', r.msg);
      return;
    }
    await applyDocAction(hdb.attRequests, doc, action);
  } finally {
    writing = false;
  }
}
async function onAction(action: DocAction) {
  const doc = current.value;
  if (!doc) return;
  if (writing) {
    pushToast('error', '单据写入进行中');
    return;
  }
  // R31：非审批动作复核申请权+门户权；审批/驳回是特权动作独立复核（自助页默认不承载，仅授权 HR 可达）。
  if (action !== 'approve' && action !== 'reject' && (!canView.value || !canRequest.value)) {
    pushToast('error', '无假勤申请权限');
    return;
  }
  if ((action === 'approve' || action === 'reject') && !canApprove.value) {
    pushToast('error', '无审批权限');
    return;
  }
  // 本人强制：他人单据任何动作零写入（TC-SEC-01）。
  if (doc.userId !== selfUserId.value) {
    pushToast('error', '无权操作他人申请');
    return;
  }
  if (action === 'submit') {
    // R32：状态门先于路由——仅草稿可送审，避免后台态把非法状态发往后端。
    if (doc.status !== 'draft') {
      pushToast('error', '仅草稿可提交送审');
      return;
    }
    const err = requestModelError(doc);
    if (err) {
      pushToast('error', err);
      return;
    }
    normalizeDoc(doc);
    writing = true;
    try {
      // 余额联动：deductBalance 校验+冻结先于状态流转，不足拒绝提交（TC-ATT-05）。
      const r = await freezeLeave(doc);
      if (!r.ok) {
        pushToast('error', r.msg);
        return;
      }
      await applyDocAction(hdb.attRequests, doc, 'submit');
    } finally {
      writing = false;
    }
    return;
  }
  // 驳回/撤销解冻：仅 pending/approved 可能持有冻结；状态迁移预检先于解冻
  // （attendance/request.vue:237 先例，reject||cancel 双覆盖——P4-T3 审查 I2 修复前仅 cancel 会漏驳回解冻）。
  if ((action === 'reject' || action === 'cancel') && (doc.status === 'pending' || doc.status === 'approved')) {
    await unfreezeThenApply(doc, action);
    return;
  }
  writing = true;
  try {
    await applyDocAction(hdb.attRequests, doc, action);
  } finally {
    writing = false;
  }
}
// 生效是审批侧特权动作（R31 独立复核 canApprove）；employee 直调一律拒，HR 演示态可生效本人单据。
async function onEffect() {
  const doc = current.value;
  if (!doc) return;
  if (writing) {
    pushToast('error', '单据写入进行中');
    return;
  }
  if (!canApprove.value) {
    pushToast('error', '无审批权限');
    return;
  }
  if (doc.userId !== selfUserId.value) {
    pushToast('error', '无权操作他人申请');
    return;
  }
  // R32：状态门先于路由——effected 幂等返回、非 approved 拒绝。
  if (doc.status === 'effected') {
    pushToast('success', '已生效');
    return;
  }
  if (doc.status !== 'approved') {
    pushToast('error', '仅已审批通过的假勤单据可生效');
    return;
  }
  writing = true;
  try {
    // B4-T2：后台态改接 POST /hr/attRequest/{id}/effect（五类联动后端单事务），回填从属集合。
    if (await backendEffectAttRequest(doc.id)) return;
    const r = effectAttRequest(doc);
    pushToast(r.ok ? 'success' : 'error', r.msg);
  } finally {
    writing = false;
  }
}

// ===== 证明开具（FR-POR-02，逻辑拆至 cert-panel 子组件）=====
const certRef = ref<InstanceType<typeof CertPanel>>();
function openCert() {
  certRef.value?.open();
}
// R29：门户查看权收回即关残留单据抽屉（证明弹窗由 cert-panel 自收）。
watch(canView, v => {
  if (!v) show.value = false;
});

defineExpose({
  canView,
  canRequest,
  canApprove,
  canSalary,
  selfUserId,
  myRequests,
  filteredRows,
  filterKind,
  filterStatus,
  createKind,
  current,
  show,
  sections,
  drawerModel,
  onCreate,
  openDetail,
  onAction,
  onEffect,
  onModelUpdate,
  openCert
});
</script>

<template>
  <HrPage title="我的申请">
    <template v-if="canView">
      <div class="my-req__filters">
        <NSelect
          :value="filterKind"
          :options="kindOptions"
          placeholder="单据类型"
          clearable
          size="small"
          class="my-req__filter"
          @update:value="(v: string | null) => (filterKind = v)"
        />
        <NSelect
          :value="filterStatus"
          :options="STATUS_OPTIONS"
          placeholder="状态"
          clearable
          size="small"
          class="my-req__filter"
          @update:value="(v: string | null) => (filterStatus = v)"
        />
        <!-- 引擎分页条在结果 ≤pageSize 时不渲染，小结果集总数须页面自持（R23）。 -->
        <span class="my-req__total">共 {{ visibleRows.length }} 条</span>
      </div>
      <HrCrudTable
        ref="tableRef"
        :rows="filteredRows"
        :columns="columns"
        :search-keys="['kindLabel', 'reason', 'startTime']"
        @row-click="openDetail"
      >
        <template #toolbar>
          <div key="tools" class="my-req__tools">
            <NSelect
              v-if="canRequest"
              :value="createKind"
              :options="kindOptions"
              size="small"
              class="my-req__kind"
              @update:value="(v: HrAttRequestKind) => (createKind = v)"
            />
            <NButton v-if="canRequest" size="small" type="primary" @click="onCreate">新建申请</NButton>
            <NButton size="small" @click="openCert">证明开具</NButton>
          </div>
        </template>
        <template #actions="{ row }">
          <NButton text size="small" type="primary" @click="openDetail(row)">详情</NButton>
        </template>
      </HrCrudTable>
      <HrDocDrawer
        :show="show"
        :doc="current"
        :sections="sections"
        :model-value="drawerModel"
        :can-approve="canApprove"
        @update:show="v => (show = v)"
        @update:model-value="onModelUpdate"
        @action="onAction"
        @effect="onEffect"
      />
      <CertPanel ref="certRef" :employee="selfEmp" :can-view="canView" :can-salary="canSalary" />
    </template>
    <div v-else class="my-req__empty">
      <NEmpty description="无自助门户访问权限（hr:por:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
.my-req__filters {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.my-req__filter {
  width: 160px;
}
.my-req__total {
  font-size: 12px;
  opacity: 0.7;
}
.my-req__tools {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.my-req__kind {
  width: 120px;
}
.my-req__empty {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
