<script setup lang="ts">
// 20261115-chenweihua：合同管理（TC-CORE-26/27）。30 天到期预警横幅 + 仅看预警筛选；
// 续订链（parentId 关联/次数+1/原合同置 renewed）+ 两次固定期限合规提示（NDialog 确认后继续，不阻断）；
// 终止 NPopconfirm 原因必填并留痕；行点击开只读单据抽屉（附件名称列表 + 种子审批留痕回放）。
// 依赖：demo/store、demo/source、demo/logic、demo/contract-ops、demo/mode、core/perms、共享组件。
// 被依赖：/hr/core/contract 路由。
// 约束：R31 写入口独立复核 hrCan（contract-ops 顶部抛错，页面捕获提示）；R32 状态门先于后台路由；
// 后台态续订以创建新合同单请求代理事务（parentId 携带续订链，原合同置 renewed 由后端续订服务收敛）。
import { computed, h, ref, watch } from 'vue';
import { useDialog } from 'naive-ui';
import type { HrContract } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrDocDrawer from '../components/hr-doc-drawer.vue';
import HrStatusTag from '../components/hr-status-tag.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, localTimestamp, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { addMonths, contractAlertState } from '../demo/logic';
import { buildRenewal, renewContract, shouldOpenEnded, terminateContract } from '../demo/contract-ops';
import { demoMode } from '../demo/mode';
import { HR_PERMS, hrCan } from './perms';

const dialog = useDialog();
const canEdit = computed(() => hrCan(HR_PERMS.CONTRACT_EDIT));
const today = localTimestamp().slice(0, 10);

const LIVE_STATUSES: HrContract['contractStatus'][] = ['active', 'expiring', 'expired'];
function isLive(c: HrContract): boolean {
  return LIVE_STATUSES.includes(c.contractStatus);
}
function alertOf(c: HrContract): 'expired' | 'expiring' | 'normal' {
  return contractAlertState(c.endDate, today);
}
// 20261115-chenweihua：状态列实时推导——contractStatus 是签订时点快照，在役合同进入 30 天窗口/
// 越过止日应即时显示 expiring/expired，不依赖后台刷新；terminated/renewed 是历史事实原样展示。
function displayStatus(c: HrContract): string {
  if (!isLive(c)) return c.contractStatus;
  const s = alertOf(c);
  return s === 'normal' ? 'active' : s;
}
function empName(userId: string): string {
  return hdb.employees.find(e => e.id === userId)?.name ?? userId;
}

const alertOnly = ref(false);
const userFilter = ref<string | null>(null);
const userOptions = computed(() => {
  const ids = new Set(hdb.contracts.map(c => c.userId));
  return hdb.employees.filter(e => ids.has(e.id)).map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }));
});
const expiringCount = computed(() => hdb.contracts.filter(c => isLive(c) && alertOf(c) === 'expiring').length);
const expiredCount = computed(() => hdb.contracts.filter(c => isLive(c) && alertOf(c) === 'expired').length);
const filtered = computed(() =>
  hdb.contracts.filter(
    c =>
      (!userFilter.value || c.userId === userFilter.value) &&
      (!alertOnly.value || (isLive(c) && alertOf(c) !== 'normal'))
  )
);
// 20261115-chenweihua：计数统一消费引擎 filtered（含关键字过滤），小结果集分页条不渲染时页面自持（R23）。
const tableRef = ref<InstanceType<typeof HrCrudTable>>();
const visibleRows = computed(() => tableRef.value?.filtered ?? filtered.value);

const columns = [
  { key: 'userId', title: '员工', width: 100, render: (r: any) => empName(r.userId) },
  { key: 'type', title: '类型', width: 110 },
  { key: 'startDate', title: '开始日期', width: 110 },
  { key: 'endDate', title: '到期日', width: 110 },
  {
    key: 'signTimes',
    title: '签订次数',
    width: 170,
    render: (r: any) => (r.parentId ? `第 ${r.signTimes} 次 · 续订自 ${r.parentId}` : `第 ${r.signTimes} 次`)
  },
  { key: 'contractStatus', title: '状态', width: 100, render: (r: any) => h(HrStatusTag, { status: displayStatus(r) }) }
];

const show = ref(false);
const current = ref<HrContract | null>(null);
function openDetail(row: HrContract) {
  current.value = row;
  show.value = true;
}
const STATUS_LABEL: Record<string, string> = {
  active: '生效中',
  expiring: '即将到期',
  expired: '已到期',
  terminated: '已终止',
  renewed: '已续订'
};
const sections = computed<HrSection[]>(() => [
  {
    title: '合同信息',
    fields: [
      { key: 'userName', label: '员工', type: 'text' },
      { key: 'type', label: '合同类型', type: 'text' },
      { key: 'signDate', label: '签订日期', type: 'text' },
      { key: 'startDate', label: '开始日期', type: 'text' },
      { key: 'endDate', label: '到期日', type: 'text' },
      { key: 'signTimesText', label: '签订次数', type: 'text' },
      { key: 'statusText', label: '合同状态', type: 'text' },
      { key: 'parentText', label: '原合同', type: 'text' },
      { key: 'childText', label: '续订至', type: 'text' }
    ]
  },
  { title: '附件', fields: [{ key: 'attachments', label: '附件', type: 'attachment' }] }
]);
// 20261115-chenweihua：抽屉恒只读（合同均为 effected 历史单据），模型给展示值——
// 附件名称列表（空态给「—」不塌陷）、续订链两端 id，避免直渲 {name,url} JSON（R29 同口径）。
const drawerModel = computed<Record<string, any>>(() => {
  const c = current.value;
  if (!c) return {};
  const child = hdb.contracts.find(x => x.parentId === c.id);
  return {
    ...c,
    userName: empName(c.userId),
    signTimesText: `第 ${c.signTimes} 次`,
    statusText: STATUS_LABEL[displayStatus(c)] ?? displayStatus(c),
    parentText: c.parentId || '—',
    childText: child?.id ?? '—',
    attachments: c.attachments.map(a => a.name).join('、') || '—'
  };
});
// 20261115-chenweihua：合同状态变更只走续订/终止；后台态若返回非 effected 单据，
// 抽屉流程按钮的 emit 在此统一拦截，不接入单据状态机（合同无提交/审批流）。
function onDocFlow() {
  pushToast('info', '合同状态变更请走续订/终止操作');
}

const renewShow = ref(false);
const renewTarget = ref<HrContract | null>(null);
const newEnd = ref<string | null>(null);
// R29：编辑权收回即关闭残留续订弹窗（与单据页编辑抽屉兜底同口径）。
watch(canEdit, v => {
  if (!v) renewShow.value = false;
});
function openRenew(row: HrContract) {
  if (!canEdit.value) {
    pushToast('error', '无合同编辑权限');
    return;
  }
  renewTarget.value = row;
  // 默认建议顺延一年可改；到期日门校验兜底，过期合同须用户改期到未来。
  newEnd.value = addMonths(row.endDate, 12);
  renewShow.value = true;
}
function onRenewConfirm() {
  const old = renewTarget.value;
  const end = newEnd.value;
  if (!old) return;
  if (!end) {
    pushToast('error', '请选择新到期日');
    return;
  }
  if (end <= old.endDate) {
    pushToast('error', '新到期日须晚于原合同到期日');
    return;
  }
  // TC-CORE-27：连续两次固定期限→合规提示，不阻断，确认后继续。
  if (shouldOpenEnded(old.signTimes)) {
    dialog.warning({
      title: '无固定期限合同合规提示',
      content: '连续两次固定期限，建议签订无固定期限合同',
      positiveText: '继续续订',
      negativeText: '取消',
      onPositiveClick: () => doRenew(old, end)
    });
    return;
  }
  doRenew(old, end);
}
function doRenew(old: HrContract, end: string) {
  // R31：写入口独立复核权限，不信任按钮可见性；contract-ops 顶部还会再复核一次。
  if (!canEdit.value) {
    pushToast('error', '无合同编辑权限');
    return;
  }
  if (!demoMode.value) {
    // R32：状态门先于路由，历史态合同不发往后端。
    if (!isLive(old)) {
      pushToast('error', '当前合同状态不允许续订');
      return;
    }
    // 后台态以创建新合同单请求代理续订事务（parentId 携带续订链），原合同置 renewed 由后端
    // 续订服务收敛（离职生效单请求代理同口径）；失败提示由 backendWrite/全局请求层处理。
    backendWrite(hdb.contracts, 'create', buildRenewal(old, end)).catch(() => {});
    renewShow.value = false;
    pushToast('success', '续订请求已提交后台');
    return;
  }
  try {
    const next = renewContract(old, end);
    renewShow.value = false;
    pushToast('success', `续订成功：${next.id}（第 ${next.signTimes} 次签订）`);
  } catch (err) {
    pushToast('error', (err as Error).message);
  }
}

const terminateReason = ref('');
function onTerminateShow(v: boolean) {
  // 多行共用一个原因输入：打开即清空，避免上一行的原因串到下一行。
  if (v) terminateReason.value = '';
}
function onTerminate(row: HrContract): boolean {
  const reason = terminateReason.value.trim();
  // 返回 false 让 NPopconfirm 保持打开，补填原因后再确认。
  if (!reason) {
    pushToast('error', '请填写终止原因');
    return false;
  }
  if (!canEdit.value) {
    pushToast('error', '无合同编辑权限');
    return true;
  }
  if (!demoMode.value) {
    if (!isLive(row)) {
      pushToast('error', '当前合同状态不允许终止');
      return true;
    }
    // 终止原因以 approvalComment 随 payload 携带（HrContract 无独立原因字段），后端阶段由
    // 终止服务落库留痕；演示态经 terminateContract 写 changeLogs.sourceDoc。
    backendWrite(hdb.contracts, 'update', { ...row, contractStatus: 'terminated', approvalComment: reason }).catch(
      () => {}
    );
    pushToast('success', '终止请求已提交后台');
    return true;
  }
  try {
    terminateContract(row, reason);
    pushToast('success', `合同 ${row.id} 已终止`);
  } catch (err) {
    pushToast('error', (err as Error).message);
  }
  return true;
}

defineExpose({ alertOnly, userFilter, terminateReason, openDetail, openRenew, onRenewConfirm, onTerminate });
</script>

<template>
  <HrPage title="合同管理">
    <NAlert v-if="expiringCount || expiredCount" type="warning" :bordered="false" class="hr-contract__banner">
      30 天内到期 {{ expiringCount }} 份
      <template v-if="expiredCount">，已到期 {{ expiredCount }} 份</template>
      ，请及时续订或终止。
      <NButton text type="primary" size="small" @click="alertOnly = true">仅看预警</NButton>
    </NAlert>
    <div class="hr-contract__filters">
      <NSelect
        :value="userFilter"
        :options="userOptions"
        placeholder="员工"
        filterable
        clearable
        size="small"
        class="hr-contract__user"
        @update:value="(v: string | null) => (userFilter = v)"
      />
      <span class="hr-contract__total">共 {{ visibleRows.length }} 条</span>
    </div>
    <HrCrudTable
      ref="tableRef"
      :rows="filtered"
      :columns="columns"
      :search-keys="['userId', 'type', 'endDate']"
      @row-click="openDetail"
    >
      <template #toolbar>
        <NCheckbox :checked="alertOnly" @update:checked="(v: boolean) => (alertOnly = v)">仅看预警</NCheckbox>
      </template>
      <template #actions="{ row }">
        <NButton text size="small" type="primary" @click="openDetail(row)">详情</NButton>
        <template v-if="canEdit && isLive(row)">
          <NButton text size="small" type="warning" @click="openRenew(row)">续订</NButton>
          <NPopconfirm @positive-click="() => onTerminate(row)" @update:show="onTerminateShow">
            <template #trigger>
              <NButton text size="small" type="error">终止</NButton>
            </template>
            <div class="hr-contract__terminate">
              <div class="hr-contract__terminate-label">终止原因（必填，写入变更留痕）</div>
              <NInput
                :value="terminateReason"
                size="small"
                placeholder="如：协商解除"
                @update:value="(v: string) => (terminateReason = v)"
              />
            </div>
          </NPopconfirm>
        </template>
      </template>
    </HrCrudTable>
    <HrDocDrawer
      :show="show"
      :doc="current"
      :sections="sections"
      :model-value="drawerModel"
      :can-approve="false"
      @update:show="v => (show = v)"
      @action="onDocFlow"
      @effect="onDocFlow"
    />
    <NModal
      :show="renewShow"
      preset="card"
      title="合同续订"
      class="hr-contract__renew"
      @update:show="v => (renewShow = v)"
    >
      <NSpace vertical :size="12">
        <div class="hr-contract__renew-meta">
          员工：{{ renewTarget ? empName(renewTarget.userId) : '' }} · 原到期日：{{ renewTarget?.endDate ?? '' }} ·
          已签订 {{ renewTarget?.signTimes ?? 0 }} 次
        </div>
        <NDatePicker
          :formatted-value="newEnd"
          value-format="yyyy-MM-dd"
          type="date"
          clearable
          class="hr-contract__renew-date"
          @update:formatted-value="(v: string | null) => (newEnd = v)"
        />
        <NAlert v-if="renewTarget && shouldOpenEnded(renewTarget.signTimes)" type="warning" :bordered="false">
          连续两次固定期限，建议签订无固定期限合同（仅提示，不阻断）。
        </NAlert>
        <NButton type="primary" block @click="onRenewConfirm">确认续订</NButton>
      </NSpace>
    </NModal>
  </HrPage>
</template>

<style scoped>
.hr-contract__banner {
  margin-bottom: 10px;
}
.hr-contract__filters {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.hr-contract__user {
  width: 220px;
}
.hr-contract__total {
  font-size: 12px;
  opacity: 0.7;
}
.hr-contract__terminate {
  width: 240px;
}
.hr-contract__terminate-label {
  margin-bottom: 6px;
  font-size: 12px;
  opacity: 0.75;
}
.hr-contract__renew {
  width: 460px;
}
.hr-contract__renew-meta {
  font-size: 13px;
}
.hr-contract__renew-date {
  width: 100%;
}
</style>
