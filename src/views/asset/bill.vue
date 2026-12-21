<script setup lang="ts">
// 20261219-chenweihua：单据中心（9 类生命周期单据 + 状态机 + 生效/冲销演示）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、demo/index、components/cell、vue-router。
// 被依赖：路由 /asset/bill。
// 约束：审批 ≠ 生效；已生效不可编辑只能冲销；在途单据同一资产唯一（02 册 R-BL-001/003/010）。
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import {
  addBill,
  approveBill,
  cancelBill,
  effectBill,
  getBill,
  getBillPage,
  reverseBill,
  submitBill
} from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import type { BillSaveDTO, BillVO } from '@/types/api/asset';
import AsBackendPending from './components/AsBackendPending.vue';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import BillCreateModal from './components/BillCreateModal.vue';
import { moneyCell, numCell, tagCell, toneFrom, twoLineCell } from './components/cell';
import { approveTone, billTypeLabel, db, effectTone, fmtMoney, kpi } from './demo';
import { mapBillVO } from './demo/m2-map';
import { blockDemoWrite, isBackendMode } from './demo/source';
import type { Bill, BillType } from './demo/types';
import { ASSET_M2_PERMS } from './perms';

defineOptions({ name: 'AssetBill' });

const route = useRoute();
const message = useMessage();
const dialog = useDialog();
// 20261220-chenweihua：写操作按钮按 perms.ts 权限码门控，读操作不门控。
const { hasAuth } = useAuth();

const activeType = ref<'ALL' | BillType>('ALL');
const detail = ref<Bill | null>(null);
const detailShow = computed({
  get: () => detail.value !== null,
  set: (v: boolean) => {
    if (!v) detail.value = null;
  }
});
const createShow = ref(false);
/** 后台态 db.bills 会被清空，用本地 ref 承接接口数据；演示态仍直接读 db.bills */
const backendBills = ref<Bill[]>([]);

async function loadBills(): Promise<void> {
  if (!isBackendMode()) return;
  try {
    const page = await getBillPage({ pageNum: 1, pageSize: 200 });
    backendBills.value = page.rows.map(mapBillVO);
  } catch {
    // 请求层已原样弹出后端错误，此处只置空态，不回退演示种子
    backendBills.value = [];
  }
}

onMounted(loadBills);
watch(isBackendMode, loadBills);

const allBills = computed(() => (isBackendMode() ? backendBills.value : db.bills));

const typeTabs = computed(() => [
  { label: '全部', value: 'ALL' as const, count: allBills.value.length },
  ...(['IN', 'RECV', 'RET', 'BORROW', 'RETURN', 'TRANSFER', 'CHANGE', 'SCRAP', 'DISPOSE', 'LOSS'] as BillType[]).map(
    t => ({
      label: billTypeLabel[t],
      value: t,
      count: allBills.value.filter(b => b.type === t).length
    })
  )
]);

const rows = computed(() => {
  const no = String(route.query.billNo ?? '');
  return allBills.value.filter(b => {
    if (no && b.billNo !== no) return false;
    if (activeType.value !== 'ALL' && b.type !== activeType.value) return false;
    return true;
  });
});

/** NTabs 回传类型较宽（string | number），收敛回单据页签的窄类型 */
function onTypeChange(value: string | number) {
  activeType.value = value as 'ALL' | BillType;
}

const columns: DataTableColumns<Bill> = [
  { title: '单据', key: 'billNo', width: 260, render: (r: Bill) => twoLineCell(r.title, r.billNo) },
  { title: '类型', key: 'type', width: 96, render: (r: Bill) => tagCell(billTypeLabel[r.type], 'info') },
  { title: '申请人', key: 'applicant', width: 132, render: (r: Bill) => twoLineCell(r.applicant, r.dept) },
  { title: '申请时间', key: 'applyTime', width: 148 },
  {
    title: '审批',
    key: 'approveStatus',
    width: 88,
    render: (r: Bill) => tagCell(r.approveStatus, approveTone[r.approveStatus])
  },
  {
    title: '生效',
    key: 'effectStatus',
    width: 96,
    render: (r: Bill) => tagCell(r.effectStatus, effectTone[r.effectStatus])
  },
  { title: '资产数', key: 'assetCount', width: 80, render: (r: Bill) => numCell(r.assetCount) },
  {
    title: '金额',
    key: 'amount',
    width: 110,
    render: (r: Bill) => (r.amount !== undefined ? moneyCell(fmtMoney(r.amount)) : '—')
  }
];

const itemStatusTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  已执行: 'success',
  执行失败: 'error',
  待执行: 'warning'
};

const itemColumns: DataTableColumns<any> = [
  { title: '资产', key: 'assetNo', width: 200, render: (r: any) => twoLineCell(r.assetName, r.assetNo) },
  { title: '数量', key: 'quantity', width: 72, render: (r: any) => numCell(r.quantity) },
  { title: '变更前', key: 'before', minWidth: 180, ellipsis: { tooltip: true }, render: (r: any) => r.before ?? '—' },
  { title: '变更后', key: 'after', minWidth: 200, ellipsis: { tooltip: true }, render: (r: any) => r.after ?? '—' },
  {
    title: '行状态',
    key: 'itemStatus',
    width: 96,
    render: (r: any) => tagCell(r.itemStatus, toneFrom(itemStatusTone, r.itemStatus))
  }
];

/**
 * 审批与生效轨迹。
 * 20261220-chenweihua：后台态只用后端真实字段，不再推导审批环节与审批人——
 * 原实现把「部门负责人审批 / 资产管理员审批 李敏」和时间按申请时间推导出来，在后台态属于在真实单据上显示假记录。
 * 后端 BillVO 只有 approverId 没有姓名，审批人显示 ID；生效操作人后端未返回，显示「—」。
 */
const flowSteps = computed(() => {
  const b = detail.value;
  if (!b) return [];
  if (isBackendMode()) {
    return [
      { label: '提交申请', time: b.applyTime || '—', done: true, actor: b.applicant || '—' },
      {
        label: '审批',
        time: b.approveTime || '—',
        done: b.approveStatus === '已通过' || b.approveStatus === '已驳回',
        actor: b.approverId || '—'
      },
      { label: '执行生效', time: b.effectTime || '—', done: b.effectStatus === '已生效', actor: '—' }
    ];
  }
  const steps = [{ label: '提交申请', time: b.applyTime, done: true, actor: b.applicant }];
  steps.push({
    label: '部门负责人审批',
    time: b.approveStatus === '草稿' ? '—' : b.applyTime,
    done: b.approveStatus === '已通过' || b.approveStatus === '已驳回',
    actor: '部门负责人'
  });
  steps.push({
    label: '资产管理员审批',
    time: b.approveStatus === '已通过' ? b.applyTime : '—',
    done: b.approveStatus === '已通过',
    actor: '李敏'
  });
  steps.push({
    label: '执行生效',
    time: b.effectTime ?? '—',
    done: b.effectStatus === '已生效',
    actor: b.applicant
  });
  return steps;
});

type BillAction = 'submit' | 'approve' | 'effect' | 'reverse' | 'cancel';
const ACTION_LABEL: Record<BillAction, string> = {
  submit: '提交审批',
  approve: '审批通过',
  effect: '生效',
  reverse: '冲销',
  cancel: '作废'
};
const ACTION_API: Record<BillAction, (id: string) => Promise<BillVO>> = {
  submit: submitBill,
  approve: approveBill,
  effect: effectBill,
  reverse: reverseBill,
  cancel: cancelBill
};

async function openDetail(row: Bill): Promise<void> {
  detail.value = row;
  if (!isBackendMode()) return;
  // 列表接口只给摘要，明细必须走详情接口，否则抽屉里的 items 是空的
  try {
    detail.value = mapBillVO(await getBill(row.id));
  } catch {
    // 请求层已原样弹出后端错误，保留列表行避免抽屉完全空白
  }
}

/** 状态机动作统一二次确认，防止误点直接改变单据状态 */
function confirmAction(title: string, content: string, onConfirm: () => void): void {
  dialog.warning({ title, content, positiveText: '确认执行', negativeText: '取消', onPositiveClick: onConfirm });
}

/** 演示态本地推进状态机；后台态一律以接口返回值覆盖，绝不本地模拟成功后回写 */
function applyLocalAction(action: BillAction, bill: Bill): void {
  if (action === 'submit') bill.approveStatus = '审批中';
  else if (action === 'approve') bill.approveStatus = '已通过';
  else if (action === 'effect') {
    bill.effectStatus = '已生效';
    bill.effectTime = '2026-12-19 10:30';
    bill.items.forEach(item => {
      item.itemStatus = '已执行';
    });
  } else if (action === 'reverse') bill.effectStatus = '已作废';
  else bill.approveStatus = '已撤回';
}

function validateAction(action: BillAction, bill: Bill): string | null {
  if (action === 'effect' && bill.approveStatus !== '已通过') {
    return `审批状态为「${bill.approveStatus}」，只有已通过的单据可执行生效（02 册 R-BL-001）`;
  }
  if (action === 'effect' && bill.effectStatus === '已生效') return '该单据已生效，不可重复执行';
  if (action === 'reverse' && bill.effectStatus !== '已生效') return '只有已生效单据可冲销；未生效单据请用作废';
  if (action === 'cancel' && bill.approveStatus === '已通过') return '已通过单据不可作废，如需终止请先冲销';
  return null;
}

function runAction(action: BillAction): void {
  const bill = detail.value;
  if (!bill) return;
  const title = `${ACTION_LABEL[action]} · ${bill.billNo}`;
  const content = `确认对单据「${bill.title}」执行${ACTION_LABEL[action]}？生效/冲销/作废会同步改写台账与事件流水。`;
  confirmAction(title, content, async () => {
    if (!isBackendMode()) {
      const error = validateAction(action, bill);
      if (error) {
        message.warning(error);
        return;
      }
      applyLocalAction(action, bill);
      message.success(`${bill.billNo} 已${ACTION_LABEL[action]}（演示数据仅存于当前会话）`);
      return;
    }
    try {
      const vo = await ACTION_API[action](bill.id);
      const updated = mapBillVO(vo);
      detail.value = updated;
      const index = backendBills.value.findIndex(b => b.id === bill.id);
      if (index >= 0) backendBills.value[index] = updated;
      message.success(`${bill.billNo} 已${ACTION_LABEL[action]}（已同步后台）`);
    } catch {
      // 请求层已原样弹出后端错误（含状态机校验），本地状态保持不变
    }
  });
}

async function saveDraft(payload: BillSaveDTO): Promise<void> {
  if (isBackendMode()) {
    try {
      const vo = await addBill(payload);
      backendBills.value.unshift(mapBillVO(vo));
      createShow.value = false;
      message.success(`草稿已保存：${vo.billNo ?? '—'}（已同步后台）`);
    } catch {
      // 请求层已原样弹出后端错误，表单保持打开供修改
    }
    return;
  }
  const no = `BL-20261219-${String(db.bills.length + 1).padStart(5, '0')}`;
  db.bills.unshift({
    id: `B${Date.now()}`,
    billNo: no,
    type: payload.billType as Bill['type'],
    title: payload.title,
    applicant: payload.applicantName ?? '',
    dept: payload.deptName ?? '',
    applyTime: '2026-12-19 10:20',
    reason: payload.reason ?? '',
    approveStatus: '草稿',
    effectStatus: '未生效',
    assetCount: payload.items.length,
    amount: payload.items.reduce((sum, item) => sum + (item.quantity ?? 0) * (item.unitPrice ?? 0), 0),
    expectedDate: payload.expectedDate,
    items: payload.items.map(item => ({
      assetNo: item.assetNo ?? '',
      assetName: item.assetName ?? '',
      quantity: item.quantity ?? 1,
      before: item.beforeValue,
      after: item.afterValue,
      itemStatus: '待执行' as const
    }))
  });
  createShow.value = false;
  message.success(`草稿已保存：${no}（演示数据仅存于当前会话）`);
}

function demoNotice(text: string, ok = false): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;
  if (ok) message.success(text);
  else message.info(text);
}
</script>

<template>
  <AsPage
    title="单据中心"
    desc="资产状态只能由单据生效改变；审批通过 ≠ 生效；已生效单据不可编辑，只能冲销；同一资产同一类型只能有一张在途单据。"
  >
    <template #actions>
      <NButton v-if="hasAuth(ASSET_M2_PERMS.billAdd.code)" size="small" type="primary" @click="createShow = true">
        ＋ 新建单据
      </NButton>
    </template>

    <AsBackendPending :keys="['bills']" label="单据中心" />

    <div class="kpi-grid">
      <AsKpi
        label="在途单据"
        :value="kpi.billInflight.value"
        sub="审批中 + 已通过未生效"
        icon="mdi:file-clock-outline"
        tone="primary"
      />
      <AsKpi
        label="超期未完成"
        :value="kpi.billOverdue.value"
        sub="超过期望完成日期"
        icon="mdi:timer-alert-outline"
        tone="warning"
      />
      <AsKpi
        label="已驳回"
        :value="kpi.billRejected.value"
        sub="需修改后重新提交"
        icon="mdi:file-cancel-outline"
        tone="danger"
      />
      <AsKpi
        label="本月已生效"
        :value="allBills.filter(b => b.effectStatus === '已生效').length"
        sub="生效后写入台账与事件流水"
        icon="mdi:check-decagram-outline"
        tone="success"
      />
    </div>

    <AsPanel title="单据列表" :extra="`${rows.length} 张 · 「查看」看明细与审批轨迹`">
      <template #extra>
        <NTabs :value="activeType" type="line" size="small" @update:value="onTypeChange">
          <NTab v-for="t in typeTabs" :key="t.value" :name="t.value">{{ t.label }}（{{ t.count }}）</NTab>
        </NTabs>
      </template>

      <AsTable
        :rows="rows"
        :columns="columns"
        :search-keys="['billNo', 'title', 'applicant', 'dept', 'reason']"
        search-placeholder="搜索单据号 / 标题 / 申请人"
        :filters="[
          {
            key: 'approveStatus',
            label: '审批状态',
            options: ['草稿', '审批中', '已通过', '已驳回', '已撤回'].map(v => ({ label: v, value: v }))
          },
          {
            key: 'effectStatus',
            label: '生效状态',
            options: ['未生效', '已生效', '部分生效', '已作废'].map(v => ({ label: v, value: v }))
          }
        ]"
        :actions="['view']"
        :page-size="10"
        @view="openDetail"
      />
    </AsPanel>

    <NDrawer v-model:show="detailShow" :width="900" placement="right">
      <NDrawerContent v-if="detail" :title="`${detail.title}`" closable>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="单据号">{{ detail.billNo }}</NDescriptionsItem>
          <NDescriptionsItem label="类型">{{ billTypeLabel[detail.type] }}</NDescriptionsItem>
          <NDescriptionsItem label="申请人 / 部门">{{ detail.applicant }} / {{ detail.dept }}</NDescriptionsItem>
          <NDescriptionsItem label="申请时间">{{ detail.applyTime }}</NDescriptionsItem>
          <NDescriptionsItem label="审批状态">
            <NTag size="small" :bordered="false" :type="approveTone[detail.approveStatus]">
              {{ detail.approveStatus }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="生效状态">
            <NTag size="small" :bordered="false" :type="effectTone[detail.effectStatus]">
              {{ detail.effectStatus }}
            </NTag>
            <span v-if="detail.effectTime" class="inline-note">{{ detail.effectTime }}</span>
          </NDescriptionsItem>
          <NDescriptionsItem label="流程实例">{{ detail.flowInstanceId ?? '未启动（草稿）' }}</NDescriptionsItem>
          <NDescriptionsItem label="期望完成">{{ detail.expectedDate ?? '—' }}</NDescriptionsItem>
          <NDescriptionsItem label="申请原因" :span="2">{{ detail.reason }}</NDescriptionsItem>
        </NDescriptions>

        <div class="block-title">审批与生效轨迹</div>
        <div class="flow">
          <div v-for="(s, i) in flowSteps" :key="i" class="flow-step" :class="{ 'is-done': s.done }">
            <span class="flow-dot" />
            <span class="flow-main">
              <strong>{{ s.label }}</strong>
              <span>{{ s.actor }} · {{ s.time }}</span>
            </span>
          </div>
        </div>

        <div class="block-title">单据明细（{{ detail.items.length }} 行）</div>
        <NDataTable
          size="small"
          :bordered="false"
          :columns="itemColumns"
          :data="detail.items"
          :row-key="(r: any) => r.assetNo"
        />

        <div class="rule-note">
          规则：草稿可删除，非草稿一律不可删除；已生效单据只能冲销（生成反向单据）；冲销前必须校验资产当前值与源单据生效后一致。
        </div>

        <template #footer>
          <NSpace>
            <NButton v-if="hasAuth(ASSET_M2_PERMS.billEdit.code)" size="small" @click="runAction('submit')">
              提交审批
            </NButton>
            <NButton v-if="hasAuth(ASSET_M2_PERMS.billApprove.code)" size="small" @click="runAction('approve')">
              审批通过
            </NButton>
            <NButton
              v-if="hasAuth(ASSET_M2_PERMS.billEffect.code)"
              size="small"
              type="primary"
              @click="runAction('effect')"
            >
              执行生效
            </NButton>
            <NButton v-if="hasAuth(ASSET_M2_PERMS.billReverse.code)" size="small" @click="runAction('reverse')">
              冲销
            </NButton>
            <NButton v-if="hasAuth(ASSET_M2_PERMS.billEdit.code)" size="small" @click="runAction('cancel')">
              作废
            </NButton>
            <NButton size="small" @click="demoNotice('已生成审批待办（演示）')">催办</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <BillCreateModal v-model:show="createShow" @save="saveDraft" />
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.inline-note {
  margin-left: 8px;
  font-size: 12px;
  color: var(--text-3);
}

.block-title {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.flow {
  display: flex;
  flex-direction: column;
}

.flow-step {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 8px 6px;
  border-bottom: 1px solid var(--line-color);
}

.flow-step:last-child {
  border-bottom: 0;
}

.flow-dot {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  margin-top: 6px;
  background: var(--text-4);
  border-radius: 50%;
}

.flow-step.is-done .flow-dot {
  background: rgb(var(--primary-color));
}

.flow-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.flow-main strong {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.flow-main span {
  font-size: 12px;
  color: var(--text-3);
}

.rule-note {
  margin-top: 16px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-2);
}
</style>
