<script setup lang="ts">
// 20261219-chenweihua：维修工单（报修 → 受理 → 派工 → 处理 → 验收 → 关闭闭环）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、WorkOrder* 组件、demo/index。被依赖：路由 /asset/work-order。
// 约束：终态资产不可报修；停机时长必填时间；备件扣减不得为负；完工必须填故障原因与措施（04 册 R-OP-030/034/037）。
import { computed, reactive, ref } from 'vue';
import { type DataTableColumns, useMessage } from 'naive-ui';
import AsBackendPending from './components/AsBackendPending.vue';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import WorkOrderAcceptanceModal from './components/WorkOrderAcceptanceModal.vue';
import WorkOrderAssignModal from './components/WorkOrderAssignModal.vue';
import WorkOrderDetailDrawer from './components/WorkOrderDetailDrawer.vue';
import WorkOrderFinishModal from './components/WorkOrderFinishModal.vue';
import WorkOrderReportModal from './components/WorkOrderReportModal.vue';
import { moneyCell, numCell, tagCell, toneFrom, twoLineCell } from './components/cell';
import { criticalityLabel, criticalityTone, db, fmtMoney, kpi, woStatusTone } from './demo';
import { isBackendMode } from './demo/source';
import type { WorkOrder } from './demo/types';

defineOptions({ name: 'AssetWorkOrder' });

const BACKEND_PENDING_MSG = '工单写操作待后端批次 2 接入，暂不可用';
const message = useMessage();
const detail = ref<WorkOrder | null>(null);
const detailShow = computed({
  get: () => detail.value !== null,
  set: (v: boolean) => {
    if (!v) detail.value = null;
  }
});
const reportShow = ref(false);
const assignShow = ref(false);
const finishShow = ref(false);
const acceptanceShow = ref(false);

// 20261220-chenweihua：催办本地留痕（工单号 → 次数/最近时间），仅当前会话有效，不再假成功。
const reminds = reactive<Record<string, { count: number; lastTime: string }>>({});
const detailRemind = computed(() => (detail.value ? reminds[detail.value.orderNo] : undefined));

const rows = computed(() => db.workOrders);

const urgencyTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  特急: 'error',
  紧急: 'warning',
  普通: 'default'
};

const columns: DataTableColumns<WorkOrder> = [
  {
    title: '工单',
    key: 'orderNo',
    width: 240,
    render: (r: WorkOrder) => twoLineCell(r.faultName, `${r.orderNo} · ${r.source}`)
  },
  { title: '资产', key: 'assetNo', width: 220, render: (r: WorkOrder) => twoLineCell(r.assetName, r.assetNo) },
  {
    title: '关键度',
    key: 'criticality',
    width: 96,
    render: (r: WorkOrder) => tagCell(criticalityLabel[r.criticality], criticalityTone[r.criticality])
  },
  {
    title: '紧急度',
    key: 'urgency',
    width: 80,
    render: (r: WorkOrder) => tagCell(r.urgency, toneFrom(urgencyTone, r.urgency))
  },
  { title: '报修', key: 'reportTime', width: 168, render: (r: WorkOrder) => twoLineCell(r.reporter, r.reportTime) },
  { title: '处理人', key: 'assignee', width: 132, render: (r: WorkOrder) => r.assignee ?? '未派工' },
  { title: '状态', key: 'status', width: 96, render: (r: WorkOrder) => tagCell(r.status, woStatusTone[r.status]) },
  {
    title: '停机(h)',
    key: 'downtimeHours',
    width: 88,
    render: (r: WorkOrder) => (r.downtimeHours !== undefined ? numCell(r.downtimeHours) : '—')
  },
  {
    title: '费用',
    key: 'cost',
    width: 110,
    render: (r: WorkOrder) => moneyCell(fmtMoney(r.laborCost + r.spareCost + r.outsourceCost))
  }
];

// 20261220-chenweihua：工单暂无权限码（待补权限码），写操作不门控；后台态统一提示待接入且不发请求。
function guardWrite(): boolean {
  if (!isBackendMode()) return false;
  message.warning(BACKEND_PENDING_MSG);
  return true;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function fmtDateTime(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function openDetail(row: WorkOrder): void {
  detail.value = row;
}

function accept(): void {
  if (guardWrite()) return;
  const w = detail.value;
  if (!w || w.status !== '已报修') return;
  w.status = '已受理';
  message.success(`工单 ${w.orderNo} 已受理`);
}

function openAssign(): void {
  if (guardWrite()) return;
  if (detail.value?.status !== '已受理') return;
  assignShow.value = true;
}

function start(): void {
  if (guardWrite()) return;
  const w = detail.value;
  if (!w || w.status !== '已派工') return;
  const now = fmtDateTime(new Date());
  w.arriveTime = now;
  w.startTime = now;
  w.status = '处理中';
  message.success(`工单 ${w.orderNo} 已接单并开始处理`);
}

function openFinish(): void {
  if (guardWrite()) return;
  if (detail.value?.status !== '处理中') return;
  finishShow.value = true;
}

function openAcceptance(): void {
  if (guardWrite()) return;
  if (detail.value?.status !== '待验收') return;
  acceptanceShow.value = true;
}

function pause(): void {
  if (guardWrite()) return;
  const w = detail.value;
  if (!w || w.status !== '处理中') return;
  w.status = '已暂停';
  message.success(`工单 ${w.orderNo} 已暂停`);
}

function resume(): void {
  if (guardWrite()) return;
  const w = detail.value;
  if (!w || w.status !== '已暂停') return;
  w.status = '处理中';
  message.success(`工单 ${w.orderNo} 已恢复处理`);
}

function cancel(): void {
  if (guardWrite()) return;
  const w = detail.value;
  if (!w || w.status === '已关闭' || w.status === '已取消') return;
  w.status = '已取消';
  message.success(`工单 ${w.orderNo} 已取消`);
}

function remind(): void {
  if (guardWrite()) return;
  const w = detail.value;
  if (!w || w.status === '已关闭' || w.status === '已取消') return;
  const prev = reminds[w.orderNo];
  const count = (prev?.count ?? 0) + 1;
  const lastTime = fmtDateTime(new Date());
  reminds[w.orderNo] = { count, lastTime };
  message.success(`已催办工单 ${w.orderNo}：第 ${count} 次，最近 ${lastTime}`);
}

function openReport(): void {
  if (guardWrite()) return;
  reportShow.value = true;
}
</script>

<template>
  <AsPage
    title="维修工单"
    desc="闭环：报修 → 受理 → 派工 → 处理 → 验收 → 关闭；SLA 按关键度自动计算；维修费用与停机时长回写资产卡片。"
  >
    <template #actions>
      <NButton size="small" type="primary" @click="openReport">＋ 报修</NButton>
    </template>

    <AsBackendPending :keys="['workOrders', 'faultCodes']" label="维修工单" />

    <div class="kpi-grid">
      <AsKpi
        label="未关闭工单"
        :value="kpi.woOpen.value"
        sub="含待验收与处理中"
        icon="mdi:clipboard-text-clock-outline"
        tone="primary"
      />
      <AsKpi
        label="超 SLA"
        :value="kpi.woOverdue.value"
        sub="响应/修复时限按关键度"
        icon="mdi:timer-alert-outline"
        tone="danger"
      />
      <AsKpi
        label="工单费用合计"
        :value="fmtMoney(kpi.woTotalCost.value)"
        sub="人工 + 备件 + 委外"
        icon="mdi:cash-100"
        tone="warning"
      />
      <AsKpi
        label="累计停机"
        :value="`${kpi.downtimeTotal.value} 小时`"
        :sub="`MTTR ${kpi.mttr.value.toFixed(1)} 小时`"
        icon="mdi:timer-off-outline"
        tone="info"
      />
    </div>

    <AsPanel title="工单列表" :extra="`${rows.length} 单 · 「查看」看备件消耗、费用与 SLA`">
      <AsTable
        :rows="rows"
        :columns="columns"
        :search-keys="['orderNo', 'assetNo', 'assetName', 'faultName', 'assignee', 'reporter']"
        search-placeholder="搜索工单号 / 资产 / 故障 / 处理人"
        :filters="[
          {
            key: 'status',
            label: '状态',
            options: ['已报修', '已受理', '已派工', '处理中', '已暂停', '待验收', '已关闭', '已取消'].map(v => ({
              label: v,
              value: v
            }))
          },
          {
            key: 'type',
            label: '类型',
            options: [
              { label: 'PM 计划', value: 'PM' },
              { label: 'CM 故障', value: 'CM' },
              { label: '巡检异常', value: '巡检异常' },
              { label: '委外', value: '委外' }
            ]
          }
        ]"
        :actions="['view']"
        :page-size="10"
        @view="openDetail"
      />
    </AsPanel>

    <WorkOrderDetailDrawer
      v-model:show="detailShow"
      :work-order="detail"
      :remind="detailRemind"
      @accept="accept"
      @assign="openAssign"
      @start="start"
      @finish="openFinish"
      @acceptance="openAcceptance"
      @pause="pause"
      @resume="resume"
      @cancel="cancel"
      @remind="remind"
    />

    <WorkOrderReportModal v-model:show="reportShow" />
    <WorkOrderAssignModal v-model:show="assignShow" :work-order="detail" />
    <WorkOrderFinishModal v-model:show="finishShow" :work-order="detail" />
    <WorkOrderAcceptanceModal v-model:show="acceptanceShow" :work-order="detail" />
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
</style>
