<script setup lang="ts">
// F1-MFG：OEE / 可靠性 / 点检定修 / 预算四页签。四条效率值由引擎落库，前端只展示与录入原始量。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、demo/index、demo/f1-map、demo/source、service/api/asset、cell、各弹框。
// 被依赖：路由 /asset/mfg。
// 约束：执行定修与预算占用属破坏操作，必须二次确认；后台态失败只置空，不拿演示种子冒充后台数据。
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import {
  executePm,
  getBudgetItems,
  getBudgetPage,
  getMetricPage,
  getOeePage,
  getOeeSummary,
  getPmPage,
  getReliability,
  removeOeeRecord
} from '@/service/api/asset';
import type { OeeSummaryVO, ReliabilityVO } from '@/types/api/asset';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import BudgetItemModal from './components/BudgetItemModal.vue';
import BudgetModal from './components/BudgetModal.vue';
import MetricModal from './components/MetricModal.vue';
import OeeModal from './components/OeeModal.vue';
import PmModal from './components/PmModal.vue';
import { type TagTone, moneyCell, numCell, tagCell, twoLineCell } from './components/cell';
import { db, fmtMoney } from './demo';
import { mapBudgetItemVO, mapBudgetVO, mapMetricVO, mapOeeRecordVO, mapPmPlanVO } from './demo/f1-map';
import { isBackendMode } from './demo/source';
import type { Budget, BudgetItem, Metric, OeeRecord, PmPlan } from './demo/f1-types';

defineOptions({ name: 'AssetMfg' });

const message = useMessage();
const dialog = useDialog();
const activeTab = ref('oee');

interface ReliabilityRow {
  assetId: string;
  assetName: string;
  mtbf: number;
  mttr: number;
  availability: number;
}

const backendOee = ref<OeeRecord[]>([]);
const backendMetrics = ref<Metric[]>([]);
const backendPm = ref<PmPlan[]>([]);
const backendBudgets = ref<Budget[]>([]);
const backendSummary = ref<OeeSummaryVO[]>([]);
const backendReliability = ref<ReliabilityVO[]>([]);
const backendItems = ref<BudgetItem[]>([]);

const oeeRows = computed(() => (isBackendMode() ? backendOee.value : db.oeeRecords));
const metricRows = computed(() => (isBackendMode() ? backendMetrics.value : db.metrics));
const pmRows = computed(() => (isBackendMode() ? backendPm.value : db.pmPlans));
const budgetRows = computed(() => (isBackendMode() ? backendBudgets.value : db.budgets));

const editor = reactive({
  oee: { show: false, mode: 'add' as 'add' | 'edit', row: null as OeeRecord | null },
  metric: { show: false },
  pm: { show: false, mode: 'add' as 'add' | 'edit', row: null as PmPlan | null },
  budget: { show: false, mode: 'add' as 'add' | 'edit', row: null as Budget | null },
  item: { show: false, budgetId: '' }
});

async function loadAll(): Promise<void> {
  if (!isBackendMode()) return;
  const [oee, summary, metrics, reliability, pm, budgets] = await Promise.allSettled([
    getOeePage({ pageNum: 1, pageSize: 200 }),
    getOeeSummary(),
    getMetricPage({ pageNum: 1, pageSize: 200 }),
    getReliability(),
    getPmPage({ pageNum: 1, pageSize: 200 }),
    getBudgetPage({ pageNum: 1, pageSize: 200 })
  ]);
  backendOee.value = oee.status === 'fulfilled' ? oee.value.rows.map(mapOeeRecordVO) : [];
  backendSummary.value = summary.status === 'fulfilled' ? summary.value : [];
  backendMetrics.value = metrics.status === 'fulfilled' ? metrics.value.rows.map(mapMetricVO) : [];
  backendReliability.value = reliability.status === 'fulfilled' ? reliability.value : [];
  backendPm.value = pm.status === 'fulfilled' ? pm.value.rows.map(mapPmPlanVO) : [];
  backendBudgets.value = budgets.status === 'fulfilled' ? budgets.value.rows.map(mapBudgetVO) : [];
}

onMounted(loadAll);
watch(isBackendMode, loadAll);

// 演示态可靠性按同一口径从工时与 OEE 汇总；后台态直接使用聚合接口结果。
const reliabilityRows = computed<ReliabilityRow[]>(() => {
  if (isBackendMode()) {
    return backendReliability.value.map(r => ({
      assetId: r.assetId ?? '',
      assetName: r.assetName ?? r.assetId ?? '',
      mtbf: Number(r.mtbf ?? 0),
      mttr: Number(r.mttr ?? 0),
      availability: Number(r.availability ?? 0)
    }));
  }
  const grouped = new Map<string, { name: string; downtime: number; repair: number; count: number; plan: number }>();
  db.metrics.forEach(m => {
    const cur = grouped.get(m.assetId) ?? { name: m.assetName, downtime: 0, repair: 0, count: 0, plan: 0 };
    cur.downtime += m.downtimeMin;
    cur.repair += m.repairMin;
    cur.count += 1;
    cur.plan += db.oeeRecords.filter(o => o.assetId === m.assetId).reduce((s, o) => s + o.planMinutes, 0);
    grouped.set(m.assetId, cur);
  });
  return [...grouped.entries()].map(([assetId, v]) => ({
    assetId,
    assetName: v.name,
    mtbf: v.count ? Math.max(0, (v.plan - v.downtime) / 60 / v.count) : 0,
    mttr: v.count ? v.repair / v.count / 60 : 0,
    availability: v.plan ? Math.max(0, 1 - v.downtime / v.plan) : 0
  }));
});

function openOee(mode: 'add' | 'edit', row?: OeeRecord): void {
  editor.oee.mode = mode;
  editor.oee.row = row ?? null;
  editor.oee.show = true;
}
function openPm(mode: 'add' | 'edit', row?: PmPlan): void {
  editor.pm.mode = mode;
  editor.pm.row = row ?? null;
  editor.pm.show = true;
}
function openBudget(mode: 'add' | 'edit', row?: Budget): void {
  editor.budget.mode = mode;
  editor.budget.row = row ?? null;
  editor.budget.show = true;
}

function deleteOee(row: OeeRecord): void {
  dialog.warning({
    title: '删除确认',
    content: `确认删除 ${row.assetName} 在 ${row.statDate} 的 OEE 记录？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (isBackendMode()) {
        try {
          await removeOeeRecord(row.id);
        } catch {
          return;
        }
      } else {
        const index = db.oeeRecords.findIndex(o => o.id === row.id);
        if (index >= 0) db.oeeRecords.splice(index, 1);
      }
      message.success(isBackendMode() ? 'OEE 记录已删除（已同步后台）' : 'OEE 记录已删除（演示数据仅存于当前会话）');
      await loadAll();
    }
  });
}

function execute(row: PmPlan): void {
  dialog.warning({
    title: '执行定修计划',
    content: `确认执行「${row.planName}」？将生成定修工单并推进下次到期日，不可撤销。`,
    positiveText: '确认执行',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (isBackendMode()) {
        try {
          await executePm(row.id);
          message.success('定修工单已生成（已同步后台）');
        } catch {
          return;
        }
      } else {
        const plan = db.pmPlans.find(p => p.id === row.id);
        if (plan) {
          const next = new Date(plan.nextDueDate || Date.now());
          next.setDate(next.getDate() + plan.cycleDays);
          plan.nextDueDate = next.toISOString().slice(0, 10);
          plan.status = '启用';
        }
        message.success('定修工单已生成（演示数据仅存于当前会话）');
      }
      await loadAll();
    }
  });
}

const activeBudget = ref<Budget | null>(null);
const itemShow = ref(false);
const itemRows = computed(() =>
  isBackendMode() ? backendItems.value : db.budgetItems.filter(i => i.budgetId === activeBudget.value?.id)
);

async function openItems(row: Budget): Promise<void> {
  activeBudget.value = row;
  if (isBackendMode()) {
    try {
      backendItems.value = (await getBudgetItems(row.id)).map(mapBudgetItemVO);
    } catch {
      backendItems.value = [];
    }
  }
  itemShow.value = true;
}

async function reloadItems(): Promise<void> {
  if (!activeBudget.value) return;
  await openItems(activeBudget.value);
  await loadAll();
}

const stateTone: Record<string, TagTone> = {
  启用: 'success',
  停用: 'default',
  执行中: 'info',
  已关闭: 'default'
};

const oeeColumns: DataTableColumns<OeeRecord> = [
  { title: '设备', key: 'assetId', width: 190, render: (r: OeeRecord) => twoLineCell(r.assetName, r.assetId) },
  { title: '统计日期', key: 'statDate', width: 112 },
  { title: '计划/运行', key: 'planMinutes', width: 110, render: (r: OeeRecord) => `${r.planMinutes}/${r.runMinutes}` },
  { title: '产出/不良', key: 'outputQty', width: 110, render: (r: OeeRecord) => `${r.outputQty}/${r.defectQty}` },
  {
    title: '时间利用率',
    key: 'availability',
    width: 104,
    render: (r: OeeRecord) => numCell(`${(r.availability * 100).toFixed(1)}%`)
  },
  {
    title: '性能效率',
    key: 'performance',
    width: 100,
    render: (r: OeeRecord) => numCell(`${(r.performance * 100).toFixed(1)}%`)
  },
  {
    title: '质量合格率',
    key: 'quality',
    width: 104,
    render: (r: OeeRecord) => numCell(`${(r.quality * 100).toFixed(1)}%`)
  },
  { title: 'OEE', key: 'oee', width: 86, render: (r: OeeRecord) => numCell(`${(r.oee * 100).toFixed(1)}%`) }
];
const reliabilityColumns: DataTableColumns<ReliabilityRow> = [
  { title: '设备', key: 'assetId', width: 190, render: (r: ReliabilityRow) => twoLineCell(r.assetName, r.assetId) },
  { title: 'MTBF(h)', key: 'mtbf', width: 110, render: (r: ReliabilityRow) => numCell(r.mtbf.toFixed(1)) },
  { title: 'MTTR(h)', key: 'mttr', width: 110, render: (r: ReliabilityRow) => numCell(r.mttr.toFixed(2)) },
  {
    title: '完好率',
    key: 'availability',
    width: 100,
    render: (r: ReliabilityRow) => numCell(`${(r.availability * 100).toFixed(1)}%`)
  }
];
const metricColumns: DataTableColumns<Metric> = [
  { title: '工单号', key: 'woId', width: 170 },
  { title: '设备', key: 'assetId', width: 190, render: (r: Metric) => twoLineCell(r.assetName, r.assetId) },
  { title: '响应(分)', key: 'responseMin', width: 90, render: (r: Metric) => numCell(r.responseMin) },
  { title: '维修(分)', key: 'repairMin', width: 90, render: (r: Metric) => numCell(r.repairMin) },
  { title: '停机(分)', key: 'downtimeMin', width: 90, render: (r: Metric) => numCell(r.downtimeMin) },
  { title: '挂起(分)', key: 'hangMin', width: 90, render: (r: Metric) => numCell(r.hangMin) },
  { title: '配件', key: 'partsChanged', width: 70, render: (r: Metric) => numCell(r.partsChanged) },
  { title: '开始', key: 'startTime', width: 150 },
  { title: '完成', key: 'finishTime', width: 150 }
];
const pmColumns: DataTableColumns<PmPlan> = [
  { title: '计划号', key: 'planNo', width: 150, render: (r: PmPlan) => twoLineCell(r.planName, r.planNo) },
  { title: '设备', key: 'assetId', width: 180, render: (r: PmPlan) => r.assetName },
  { title: '周期(天)', key: 'cycleDays', width: 90, render: (r: PmPlan) => numCell(r.cycleDays) },
  { title: '下次到期', key: 'nextDueDate', width: 116 },
  { title: '点检项', key: 'inspectItemIds', width: 150, ellipsis: { tooltip: true } },
  { title: '状态', key: 'status', width: 90, render: (r: PmPlan) => tagCell(r.status, toneFrom(stateTone, r.status)) }
];
const budgetColumns: DataTableColumns<Budget> = [
  { title: '预算编号', key: 'budgetCode', width: 160, render: (r: Budget) => twoLineCell(r.budgetName, r.budgetCode) },
  { title: '年度', key: 'fiscalYear', width: 80 },
  { title: '总额', key: 'totalAmount', width: 130, render: (r: Budget) => moneyCell(fmtMoney(r.totalAmount)) },
  { title: '已占用', key: 'usedAmount', width: 130, render: (r: Budget) => moneyCell(fmtMoney(r.usedAmount)) },
  {
    title: '执行率',
    key: 'rate',
    width: 90,
    render: (r: Budget) => numCell(`${r.totalAmount ? ((r.usedAmount / r.totalAmount) * 100).toFixed(1) : '0.0'}%`)
  },
  { title: '状态', key: 'status', width: 90, render: (r: Budget) => tagCell(r.status, toneFrom(stateTone, r.status)) }
];
const itemColumns: DataTableColumns<BudgetItem> = [
  { title: '业务类型', key: 'bizType', width: 100, render: (r: BudgetItem) => tagCell(r.bizType) },
  { title: '业务 ID', key: 'bizId', width: 150 },
  { title: '业务名称', key: 'bizName', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '金额', key: 'amount', width: 130, render: (r: BudgetItem) => moneyCell(fmtMoney(r.amount)) },
  { title: '备注', key: 'remark', width: 140 }
];

const avgOee = computed(() =>
  oeeRows.value.length ? oeeRows.value.reduce((s, r) => s + r.oee, 0) / oeeRows.value.length : 0
);
const totalBudget = computed(() => budgetRows.value.reduce((s, b) => s + b.totalAmount, 0));
const usedBudget = computed(() => budgetRows.value.reduce((s, b) => s + b.usedAmount, 0));
const openPmCount = computed(() => pmRows.value.filter(p => p.status === '启用').length);

function addCurrent(): void {
  if (activeTab.value === 'oee') openOee('add');
  else if (activeTab.value === 'metric') editor.metric.show = true;
  else if (activeTab.value === 'pm') openPm('add');
  else openBudget('add');
}
</script>

<template>
  <AsPage
    title="制造效能管理"
    desc="OEE 综合效率 / MTBF-MTTR 可靠性 / 点检定修计划 / 预算一体化占用；效率值由引擎计算，预算占用不可超总额。"
  >
    <template #actions>
      <NButton size="small" type="primary" @click="addCurrent">＋ 新增</NButton>
    </template>

    <div class="kpi-grid">
      <AsKpi
        label="平均 OEE"
        :value="(avgOee * 100).toFixed(1)"
        unit="%"
        sub="按记录算术平均"
        icon="mdi:gauge"
        tone="primary"
      />
      <AsKpi label="OEE 记录" :value="oeeRows.length" sub="按设备/日期归档" icon="mdi:chart-line" tone="info" />
      <AsKpi label="启用定修计划" :value="openPmCount" sub="可按周期执行" icon="mdi:wrench-clock" tone="warning" />
      <AsKpi
        label="预算执行率"
        :value="totalBudget ? ((usedBudget / totalBudget) * 100).toFixed(1) : '0.0'"
        unit="%"
        :sub="`已占用 ${fmtMoney(usedBudget)} 元`"
        icon="mdi:cash"
        tone="success"
      />
    </div>

    <AsPanel
      title="制造效能数据"
      :extra="`OEE ${oeeRows.length} · 工时 ${metricRows.length} · 定修 ${pmRows.length} · 预算 ${budgetRows.length}`"
    >
      <NTabs v-model:value="activeTab" type="line" size="small">
        <NTabPane name="oee" tab="OEE">
          <AsTable
            :rows="oeeRows"
            :columns="oeeColumns"
            :search-keys="['assetId', 'assetName', 'statDate']"
            search-placeholder="搜索设备 / 日期"
            :actions="['view', 'edit']"
            :action-labels="{ view: '编辑', edit: '删除' }"
            :page-size="10"
            @view="openOee('edit', $event)"
            @edit="deleteOee"
          >
            <template #toolbar><NButton size="small" @click="openOee('add')">＋ 录入 OEE</NButton></template>
          </AsTable>
        </NTabPane>

        <NTabPane name="reliability" tab="可靠性">
          <div class="sub-section">MTBF / MTTR / 完好率</div>
          <NDataTable
            size="small"
            :bordered="false"
            :columns="reliabilityColumns"
            :data="reliabilityRows"
            row-key="assetId"
          />
          <NEmpty v-if="!reliabilityRows.length" description="暂无可靠性汇总" size="small" />
          <div class="sub-section">工单工时指标</div>
          <AsTable
            :rows="metricRows"
            :columns="metricColumns"
            :search-keys="['woId', 'assetId', 'assetName']"
            search-placeholder="搜索工单 / 设备"
            :actions="[]"
            :page-size="10"
          >
            <template #toolbar><NButton size="small" @click="editor.metric.show = true">＋ 录入工时</NButton></template>
          </AsTable>
        </NTabPane>

        <NTabPane name="pm" tab="点检定修">
          <AsTable
            :rows="pmRows"
            :columns="pmColumns"
            :search-keys="['planNo', 'planName', 'assetId', 'assetName']"
            search-placeholder="搜索计划 / 设备"
            :filters="[{ key: 'status', label: '状态', options: ['启用', '停用'].map(v => ({ label: v, value: v })) }]"
            :actions="['view', 'edit']"
            :action-labels="{ view: '编辑', edit: '执行' }"
            :page-size="10"
            @view="openPm('edit', $event)"
            @edit="execute"
          >
            <template #toolbar><NButton size="small" @click="openPm('add')">＋ 定修计划</NButton></template>
          </AsTable>
        </NTabPane>

        <NTabPane name="budget" tab="预算">
          <AsTable
            :rows="budgetRows"
            :columns="budgetColumns"
            :search-keys="['budgetCode', 'budgetName', 'fiscalYear']"
            search-placeholder="搜索预算编号 / 名称"
            :actions="['view']"
            :action-labels="{ view: '明细' }"
            :page-size="10"
            @view="openItems"
          >
            <template #toolbar><NButton size="small" @click="openBudget('add')">＋ 预算</NButton></template>
          </AsTable>
        </NTabPane>
      </NTabs>
    </AsPanel>

    <OeeModal v-model:show="editor.oee.show" :mode="editor.oee.mode" :record="editor.oee.row" @saved="loadAll" />
    <MetricModal v-model:show="editor.metric.show" @saved="loadAll" />
    <PmModal v-model:show="editor.pm.show" :mode="editor.pm.mode" :record="editor.pm.row" @saved="loadAll" />
    <BudgetModal
      v-model:show="editor.budget.show"
      :mode="editor.budget.mode"
      :record="editor.budget.row"
      @saved="loadAll"
    />
    <BudgetItemModal
      v-model:show="editor.item.show"
      :budgets="budgetRows"
      :default-budget-id="editor.item.budgetId"
      @saved="reloadItems"
    />

    <NDrawer v-model:show="itemShow" :width="720" placement="right">
      <NDrawerContent :title="`预算明细 · ${activeBudget?.budgetName ?? ''}`" closable>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="预算编号">{{ activeBudget?.budgetCode }}</NDescriptionsItem>
          <NDescriptionsItem label="年度">{{ activeBudget?.fiscalYear }}</NDescriptionsItem>
          <NDescriptionsItem label="总额">{{ fmtMoney(activeBudget?.totalAmount) }}</NDescriptionsItem>
          <NDescriptionsItem label="已占用">{{ fmtMoney(activeBudget?.usedAmount) }}</NDescriptionsItem>
        </NDescriptions>
        <div class="sub-section">占用明细（{{ itemRows.length }}）</div>
        <NDataTable size="small" :bordered="false" :columns="itemColumns" :data="itemRows" row-key="id" />
        <NEmpty v-if="!itemRows.length" description="暂无预算占用明细" size="small" />
        <template #footer>
          <NButton
            size="small"
            type="primary"
            @click="
              editor.item.budgetId = activeBudget?.id ?? '';
              editor.item.show = true;
            "
          >
            ＋ 追加占用
          </NButton>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.sub-section {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
}
</style>
