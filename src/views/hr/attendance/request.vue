<script setup lang="ts">
// 20261116-chenweihua：假勤单据中心（P1 Task 8，FR-ATT-07 / TC-ATT-04/05/06/07）。统一单据列表
// （kind 标签：请假/出差/外出/加班/补卡）+kind/员工/状态筛选；HrDocDrawer sections 按 kind 动态
// （抽屉模型适配拆至 request/use-request-drawer.ts，本页超 500 行拆分口径）。
// 联动：提交送审 freezeLeave 校验+冻结（TC-ATT-05 余额不足拒绝）；生效 effectAttRequest（请假扣减/
// 加班折算调休/补卡写 manual 打卡）；驳回/撤销 unfreezeLeave 解冻（账本净额幂等）。
// 并发口径（TC-ATT-06）：演示态顺序执行，冻结先占额度；后台态并发一致由后端乐观锁承担（effects 层注释）。
// datetime 口径：HrForm 无 datetime 类型且引擎零改动，text+YYYY-MM-DD HH:mm 校验（shift.vue 先例）。
// 限制（T4 审查 Minor-5，规则层冻结不改）：跨天班次（如通宵班 22:00~06:00）leaveHours 恒 0，
// 该类班次请假时长暂无法自动计算，须按当日区间拆分申请；演示态无法定节假日日历，holidays 缺省空。
// 依赖：demo/store、demo/source、demo/doc-actions、demo/attendance-effects、core/perms、共享组件。
// 被依赖：/hr/attendance/request 路由。
// 约束：R31 写入口独立复核 hrCan（ATT_REQUEST 创建/ATT_APPROVE 审批与生效）；R29 授权收回关编辑抽屉；
// R32 状态门先于 backendWrite；R44 异步写 in-flight 守卫（打卡/排班页先例）。
import { computed, h, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NTag } from 'naive-ui';
import type { HrAttRequest, HrAttRequestKind } from '@/types/api/hr/attendance';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrDocDrawer from '../components/hr-doc-drawer.vue';
import HrStatusTag from '../components/hr-status-tag.vue';
import { hdb, localTimestamp, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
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
import { useRequestDrawer } from './request/use-request-drawer';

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

const canRequest = computed(() => hrCan(HR_PERMS.ATT_REQUEST));
const canApprove = computed(() => hrCan(HR_PERMS.ATT_APPROVE));
const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
function nameOf(userId: string): string {
  const e = empMap.value.get(userId);
  return e ? `${e.name}（${e.employeeNo}）` : userId;
}
const kindOptions = (Object.keys(KIND_META) as HrAttRequestKind[]).map(k => ({ label: KIND_META[k].label, value: k }));

// 派生展示行（姓名/类型标签不落库），创建时间倒序最新在前。
const requestRows = computed(() =>
  hdb.attRequests
    .map(r => ({ ...r, userName: nameOf(r.userId), kindLabel: KIND_META[r.kind].label }))
    .sort((a, b) => b.createTime.localeCompare(a.createTime))
);
const filterKind = ref<string | null>(null);
const filterUserId = ref<string | null>(null);
const filterStatus = ref<string | null>(null);
const filteredRows = computed(() =>
  requestRows.value.filter(r => {
    if (filterKind.value && r.kind !== filterKind.value) return false;
    if (filterUserId.value && r.userId !== filterUserId.value) return false;
    if (filterStatus.value && r.status !== filterStatus.value) return false;
    return true;
  })
);
const columns = [
  { key: 'userName', title: '员工', width: 160 },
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
    width: 320,
    render: (r: any) => (r.kind === 'punchFix' ? r.startTime : `${r.startTime} ~ ${r.endTime}`)
  },
  { key: 'hours', title: '时长(小时)', width: 100 },
  { key: 'status', title: '状态', width: 90, render: (r: any) => h(HrStatusTag, { status: r.status }) }
];
const tableRef = ref<InstanceType<typeof HrCrudTable>>();
// 计数与引擎 filtered 同口径（含关键字过滤，R23）；引擎未挂载首帧兜底页面筛选集。
const visibleRows = computed(() => tableRef.value?.filtered ?? filteredRows.value);

const show = ref(false);
const current = ref<HrAttRequest | null>(null);
const createKind = ref<HrAttRequestKind>('leave');
// 抽屉模型适配（sections/drawerModel/hours 预览/写回）拆至子组件目录 composable。
const { editable, employeeOptions, hoursPreview, sections, drawerModel, onModelUpdate } = useRequestDrawer(
  current,
  canRequest
);
function openDetail(row: HrAttRequest) {
  // 列表行是派生副本，按 id 重解析真源（R39 同口径），抽屉跟随真源刷新。
  current.value = hdb.attRequests.find(r => r.id === row.id) ?? null;
  show.value = true;
}
// R29：申请权收回即关闭残留编辑抽屉；只读详情不受影响（查看不构成写入）。
watch(canRequest, v => {
  if (!v && show.value && editable.value) show.value = false;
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
    userId: '',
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
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入（打卡页先例），finally 复位。
let writing = false;
async function onCreate() {
  if (writing) {
    pushToast('error', '单据写入进行中');
    return;
  }
  // R31：写入口独立复核权限，授权收回后残留调用路径一律拒写。
  if (!canRequest.value) {
    pushToast('error', '无假勤申请权限');
    return;
  }
  const row = blankRequest(createKind.value);
  writing = true;
  try {
    // 新建即存草稿（抽屉无独立保存按钮，提交送审即草稿→pending 入口）；后台态经 backendWrite 路由。
    if (await backendWrite(hdb.attRequests, 'create', row)) {
      // T10 审查 I1：后台态建档经 hrCreate+reloadDataset 回填，按 id 重解析真源再开抽屉（R39 先例），
      // 预设预填落在回填行上；create 失败被吞错/后端改写 id 致重解析落空则不开抽屉（避免孤儿草稿）。
      const created = hdb.attRequests.find(r => r.id === row.id);
      if (created) openDetail(created);
      return;
    }
    hdb.attRequests.push(row);
    openDetail(row);
  } finally {
    writing = false;
  }
}
// 提交前归一化：datetime 补秒、时长落账、加班倍率/调休资格同步、非请假清空类型残留。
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
async function onAction(action: DocAction) {
  const doc = current.value;
  if (!doc) return;
  if (writing) {
    pushToast('error', '单据写入进行中');
    return;
  }
  // R31：非审批动作（submit/cancel/resubmit）复核申请权；审批/驳回是特权动作独立复核（onboarding 先例）。
  if (action !== 'approve' && action !== 'reject' && !canRequest.value) {
    pushToast('error', '无假勤申请权限');
    return;
  }
  if ((action === 'approve' || action === 'reject') && !canApprove.value) {
    pushToast('error', '无审批权限');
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
  // 驳回/撤销解冻：仅 pending/approved 可能持有冻结；draft 无冻结、rejected 已解冻，直接走状态机。
  if ((action === 'reject' || action === 'cancel') && (doc.status === 'pending' || doc.status === 'approved')) {
    // 状态迁移预检先于解冻：approved+reject 非法，若先解冻再由 applyDocAction 抛错，
    // 会白白释放冻结且成 unhandled rejection——预检失败零写入直接提示。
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
    return;
  }
  writing = true;
  try {
    await applyDocAction(hdb.attRequests, doc, action);
  } finally {
    writing = false;
  }
}
async function effectDoc(row: HrAttRequest) {
  if (writing) {
    pushToast('error', '单据写入进行中');
    return;
  }
  // R31：生效是审批侧特权动作，独立复核，不信任抽屉/列表按钮可见性。
  if (!canApprove.value) {
    pushToast('error', '无审批权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源（R39 同口径），生效写回须落在 hdb 真源行。
  const doc = hdb.attRequests.find(r => r.id === row.id) ?? row;
  // R32：状态门先于路由——effected 幂等返回、非 approved 拒绝（onboarding 先例）。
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
    // 后台态生效对应后端单事务服务（余额扣减/调休入账/补卡），当前按状态更新路由；演示态走内存原子生效。
    // B4-T2：后台态改接 POST /hr/attRequest/{id}/effect（五类联动后端单事务），回填从属集合。
    if (await backendEffectAttRequest(doc.id)) return;
    const r = effectAttRequest(doc);
    pushToast(r.ok ? 'success' : 'error', r.msg);
  } finally {
    writing = false;
  }
}
async function onEffect() {
  if (current.value) await effectDoc(current.value);
}

// T9 交接（T10 携带）：异常页「去补卡」query 预设消费——kind=punchFix 时新建抽屉预设补卡，
// 并预填员工/日期（缺省 09:00 上班卡，申请人可改）；导航不构成写入，建档仍走 onCreate 的
// R31/R44 门，无申请权仅预设 kind 不建档；非法员工/日期不预填（提交时模型校验兜底）。
// T10 审查 I1：预设一次性消费——识别即 router.replace 清 query，F5/回退/离开再回不重复建档；
// 无申请权/写入被拒同样视为已消费（重复导航不反复尝试）。后台态取 onCreate 回填后按 id 重解析
// 的真源行（R39 先例，两态同能力）；重解析落空则不预填不开抽屉，草稿可在列表查看。
const route = useRoute();
const router = useRouter();
async function consumeQueryPreset() {
  const query = route.query ?? {};
  if (String(query.kind ?? '') !== 'punchFix') return;
  const userId = String(query.userId ?? '');
  const date = String(query.date ?? '');
  await router.replace({ query: {} });
  createKind.value = 'punchFix';
  if (!canRequest.value) return;
  await onCreate();
  const doc = current.value;
  if (!doc || doc.status !== 'draft' || doc.kind !== 'punchFix') return;
  if (userId && hdb.employees.some(e => e.id === userId)) doc.userId = userId;
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) doc.startTime = `${date} 09:00`;
}
consumeQueryPreset().catch(() => {});

defineExpose({
  requestRows,
  filteredRows,
  filterKind,
  filterUserId,
  filterStatus,
  createKind,
  current,
  show,
  sections,
  drawerModel,
  hoursPreview,
  onCreate,
  openDetail,
  onAction,
  effectDoc
});
</script>

<template>
  <HrPage title="假勤单据">
    <div class="hr-request__filters">
      <NSelect
        :value="filterKind"
        :options="kindOptions"
        placeholder="单据类型"
        clearable
        size="small"
        class="hr-request__filter"
        @update:value="(v: string | null) => (filterKind = v)"
      />
      <NSelect
        :value="filterUserId"
        :options="employeeOptions"
        placeholder="员工"
        filterable
        clearable
        size="small"
        class="hr-request__filter"
        @update:value="(v: string | null) => (filterUserId = v)"
      />
      <NSelect
        :value="filterStatus"
        :options="STATUS_OPTIONS"
        placeholder="状态"
        clearable
        size="small"
        class="hr-request__filter"
        @update:value="(v: string | null) => (filterStatus = v)"
      />
      <!-- 引擎分页条在结果 ≤pageSize 时不渲染，小结果集总数须页面自持（R23，打卡页同口径）。 -->
      <span class="hr-request__total">共 {{ visibleRows.length }} 条</span>
    </div>
    <HrCrudTable
      ref="tableRef"
      :rows="filteredRows"
      :columns="columns"
      :search-keys="['userName', 'reason', 'startTime']"
      @row-click="openDetail"
    >
      <template #toolbar>
        <div key="tools" class="hr-request__tools">
          <NSelect
            v-if="canRequest"
            :value="createKind"
            :options="kindOptions"
            size="small"
            class="hr-request__kind"
            @update:value="(v: HrAttRequestKind) => (createKind = v)"
          />
          <NButton v-if="canRequest" size="small" type="primary" @click="onCreate">新建单据</NButton>
        </div>
      </template>
      <template #actions="{ row }">
        <NButton text size="small" type="primary" @click="openDetail(row)">详情</NButton>
        <NButton
          v-if="row.status === 'approved' && canApprove"
          text
          size="small"
          type="success"
          @click="effectDoc(row)"
        >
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
      @update:show="v => (show = v)"
      @update:model-value="onModelUpdate"
      @action="onAction"
      @effect="onEffect"
    />
  </HrPage>
</template>

<style scoped>
.hr-request__filters {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.hr-request__filter {
  width: 160px;
}
.hr-request__total {
  font-size: 12px;
  opacity: 0.7;
}
.hr-request__tools {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.hr-request__kind {
  width: 120px;
}
</style>
