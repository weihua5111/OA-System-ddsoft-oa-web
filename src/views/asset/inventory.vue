<script setup lang="ts">
// 20261219-chenweihua：盘点与稽核（计划 + 基线冻结 + 任务执行 + 差异闭环 + 报告）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、demo/index、components/cell。被依赖：路由 /asset/inventory。
// 约束：基线冻结后不可改；差异必须生成单据闭环；盘点人 ≠ 复核人 ≠ 保管人；抽样需记录随机种子（05 册）。
import { computed, ref } from 'vue';
import { type DataTableColumns, useMessage } from 'naive-ui';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import InventoryTaskPanel from './components/InventoryTaskPanel.vue';
import { moneyCell, numCell, tagCell, toneFrom, twoLineCell } from './components/cell';
import { db, fmtMoney, inventoryResultTone, kpi } from './demo';
import { blockDemoWrite } from './demo/source';
import type { InventoryPlan, InventoryResult } from './demo/types';

defineOptions({ name: 'AssetInventory' });

const message = useMessage();
const activeTab = ref('plan');
const detailPlan = ref<InventoryPlan | null>(null);
const detailShow = computed({
  get: () => detailPlan.value !== null,
  set: (v: boolean) => {
    if (!v) detailPlan.value = null;
  }
});

const planTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  已归档: 'success',
  已完成: 'success',
  进行中: 'info',
  已发布: 'default',
  草稿: 'default',
  已作废: 'default'
};
const handleTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  已处理: 'success',
  待处理: 'warning',
  已忽略: 'default'
};

const planColumns: DataTableColumns<InventoryPlan> = [
  {
    title: '计划',
    key: 'planNo',
    width: 260,
    render: (r: InventoryPlan) => twoLineCell(r.name, `${r.planNo} · ${r.type}`)
  },
  { title: '范围', key: 'scope', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '期间', key: 'startDate', width: 168, render: (r: InventoryPlan) => `${r.startDate} ~ ${r.endDate}` },
  { title: '负责人', key: 'owner', width: 88 },
  { title: '基线数', key: 'baselineCount', width: 88, render: (r: InventoryPlan) => numCell(r.baselineCount) },
  { title: '已盘', key: 'checkedCount', width: 80, render: (r: InventoryPlan) => numCell(r.checkedCount) },
  {
    title: '差异',
    key: 'diffCount',
    width: 80,
    render: (r: InventoryPlan) => tagCell(String(r.diffCount), r.diffCount > 0 ? 'warning' : 'success')
  },
  { title: '差异金额', key: 'diffValue', width: 120, render: (r: InventoryPlan) => moneyCell(fmtMoney(r.diffValue)) },
  {
    title: '冻结',
    key: 'freeze',
    width: 88,
    render: (r: InventoryPlan) => (r.freeze ? tagCell('严格冻结', 'info') : '宽松')
  },
  {
    title: '状态',
    key: 'status',
    width: 88,
    render: (r: InventoryPlan) => tagCell(r.status, toneFrom(planTone, r.status))
  }
];

const resultColumns: DataTableColumns<InventoryResult> = [
  { title: '资产', key: 'assetNo', width: 220, render: (r: InventoryResult) => twoLineCell(r.assetName, r.assetNo) },
  { title: '计划', key: 'planNo', width: 168 },
  {
    title: '结果',
    key: 'result',
    width: 110,
    render: (r: InventoryResult) => tagCell(r.result, inventoryResultTone[r.result])
  },
  { title: '基线位置', key: 'baselineLocation', width: 168, ellipsis: { tooltip: true } },
  {
    title: '实盘位置',
    key: 'actualLocation',
    width: 168,
    ellipsis: { tooltip: true },
    render: (r: InventoryResult) => r.actualLocation ?? '—'
  },
  {
    title: '原因',
    key: 'reason',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: (r: InventoryResult) => r.reason ?? '—'
  },
  {
    title: '处理',
    key: 'handleStatus',
    width: 88,
    render: (r: InventoryResult) => tagCell(r.handleStatus, toneFrom(handleTone, r.handleStatus))
  },
  {
    title: '结论',
    key: 'conclusion',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: (r: InventoryResult) => r.conclusion ?? '—'
  },
  { title: '关联单据', key: 'billNo', width: 168, render: (r: InventoryResult) => r.billNo ?? '—' },
  {
    title: '盘点人 / 时间',
    key: 'checker',
    width: 168,
    render: (r: InventoryResult) => twoLineCell(r.checker, r.checkTime)
  },
  { title: '复核人', key: 'reviewer', width: 88, render: (r: InventoryResult) => r.reviewer ?? '—' },
  { title: '照片', key: 'photo', width: 72, render: (r: InventoryResult) => (r.photo ? '有' : '无') }
];

const planResults = computed(() =>
  detailPlan.value ? db.inventoryResults.filter(r => r.planNo === detailPlan.value!.planNo) : []
);

function publish(plan: InventoryPlan): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  if (plan.status !== '草稿' && plan.status !== '已发布') {
    message.warning(`计划状态为「${plan.status}」，不可重复发布`);
    return;
  }
  plan.status = '进行中';
  plan.baselineTime = '2026-12-19 09:00';
  message.success(`基线已冻结（${plan.baselineCount} 件 / ${fmtMoney(plan.baselineValue)}），盘点期间基线不随台账变化`);
}

function handleDiff(row: InventoryResult): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  if (row.handleStatus === '已处理') {
    message.info('该差异已闭环');
    return;
  }
  row.handleStatus = '已处理';
  row.conclusion = '已生成处理单据（演示）';
  row.billNo = `BL-20261219-${String(db.bills.length + 1).padStart(5, '0')}`;
  row.reviewer = '王建国';
  message.success(`差异已处理并生成单据 ${row.billNo}，台账不允许在盘点模块内直接修改`);
}

function recheck(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  message.info('复核抽盘：已按 5% 随机抽取已盘资产生成复盘任务（演示）');
}

function report(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  message.success('盘点报告已生成（PDF + Excel），数字可下钻到明细，归档后只读');
}

function demoNotice(text: string, ok = false): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;
  if (ok) message.success(text);
  else message.info(text);
}
</script>

<template>
  <AsPage
    title="盘点与稽核"
    desc="基线冻结后不可修改；差异必须生成单据闭环（2 个工作日内）；职责分离：盘点人 ≠ 复核人 ≠ 保管人；抽盘记录随机种子可复现。"
  >
    <template #actions>
      <NButton size="small" @click="recheck">复核抽盘</NButton>
      <NButton size="small" @click="report">生成报告</NButton>
      <NButton size="small" type="primary" @click="demoNotice('新建盘点计划需确定范围、容差与是否冻结（演示）')">
        ＋ 新建计划
      </NButton>
    </template>

    <div class="kpi-grid">
      <AsKpi
        label="进行中计划"
        :value="kpi.invRunning.value"
        sub="严格冻结模式下相关单据挂起"
        icon="mdi:clipboard-list-outline"
        tone="primary"
      />
      <AsKpi
        label="差异待处理"
        :value="kpi.invDiffPending.value"
        sub="超 2 个工作日将升级预警"
        icon="mdi:alert-outline"
        tone="warning"
      />
      <AsKpi
        label="账实一致率"
        :value="`${kpi.matchRate.value.toFixed(1)}%`"
        sub="账实相符 / 盘点基线数"
        icon="mdi:check-circle-outline"
        tone="success"
      />
      <AsKpi
        label="差异率"
        :value="`${kpi.diffRate.value.toFixed(1)}%`"
        sub="容差阈值 2%，超差需上级复核"
        icon="mdi:chart-donut"
        tone="danger"
      />
    </div>

    <AsPanel title="盘点数据">
      <template #extra>
        <NSpace :size="4">
          <NButton
            size="tiny"
            :type="activeTab === 'plan' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'plan'"
          >
            盘点计划
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'diff' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'diff'"
          >
            盘点结果与差异
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'task' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'task'"
          >
            盘点任务
          </NButton>
        </NSpace>
      </template>

      <InventoryTaskPanel v-if="activeTab === 'task'" />

      <AsTable
        v-else-if="activeTab === 'plan'"
        :rows="db.inventoryPlans"
        :columns="planColumns"
        :search-keys="['planNo', 'name', 'scope', 'owner']"
        search-placeholder="搜索计划 / 范围 / 负责人"
        :filters="[
          {
            key: 'type',
            label: '类型',
            options: ['全域盘点', '滚动盘点', '抽盘', '专项盘点', '交接盘点'].map(v => ({ label: v, value: v }))
          },
          {
            key: 'status',
            label: '状态',
            options: ['草稿', '已发布', '进行中', '已完成', '已归档', '已作废'].map(v => ({ label: v, value: v }))
          }
        ]"
        :actions="['view', 'edit']"
        :page-size="10"
        @view="(r: any) => (detailPlan = r)"
        @edit="publish"
      />
      <AsTable
        v-else
        :rows="db.inventoryResults"
        :columns="resultColumns"
        :search-keys="['assetNo', 'assetName', 'planNo', 'reason', 'checker']"
        search-placeholder="搜索资产 / 计划 / 原因 / 盘点人"
        :filters="[
          {
            key: 'result',
            label: '差异类型',
            options: ['账实相符', '盘亏', '盘盈', '位置不符', '状态不符', '责任人不符', '损毁'].map(v => ({
              label: v,
              value: v
            }))
          },
          {
            key: 'handleStatus',
            label: '处理状态',
            options: ['待处理', '已处理', '已忽略'].map(v => ({ label: v, value: v }))
          }
        ]"
        :actions="['edit']"
        :page-size="10"
        @edit="handleDiff"
      />
    </AsPanel>

    <NDrawer v-model:show="detailShow" :width="900" placement="right">
      <NDrawerContent v-if="detailPlan" :title="`${detailPlan.name} · ${detailPlan.planNo}`" closable>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="类型">{{ detailPlan.type }}</NDescriptionsItem>
          <NDescriptionsItem label="状态">{{ detailPlan.status }}</NDescriptionsItem>
          <NDescriptionsItem label="范围" :span="2">{{ detailPlan.scope }}</NDescriptionsItem>
          <NDescriptionsItem label="期间">{{ detailPlan.startDate }} ~ {{ detailPlan.endDate }}</NDescriptionsItem>
          <NDescriptionsItem label="负责人">{{ detailPlan.owner }}</NDescriptionsItem>
          <NDescriptionsItem label="基线冻结时间">{{ detailPlan.baselineTime ?? '未冻结' }}</NDescriptionsItem>
          <NDescriptionsItem label="基线规模">
            {{ detailPlan.baselineCount }} 件 / {{ fmtMoney(detailPlan.baselineValue) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="已盘 / 相符 / 差异">
            {{ detailPlan.checkedCount }} / {{ detailPlan.matchCount }} / {{ detailPlan.diffCount }}
          </NDescriptionsItem>
          <NDescriptionsItem label="差异金额 / 容差">
            {{ fmtMoney(detailPlan.diffValue) }} / {{ detailPlan.toleranceRate }}%
          </NDescriptionsItem>
          <NDescriptionsItem label="冻结策略">
            {{ detailPlan.freeze ? '严格：盘点期间相关单据挂起' : '宽松：允许变动，差异需结合变动单据解释' }}
          </NDescriptionsItem>
        </NDescriptions>

        <div class="block-title">本计划盘点结果（{{ planResults.length }}）</div>
        <NDataTable
          size="small"
          :bordered="false"
          :columns="resultColumns"
          :data="planResults"
          :row-key="(r: any) => r.id"
          :max-height="420"
        />
        <NEmpty v-if="!planResults.length" description="该计划暂无盘点结果" size="small" />

        <div class="rule-note">
          内控：盘点人不得复核自己的差异；复核人不得是资产保管人；系统检测「单条盘点耗时过短」并预警，辅助识别走过场；差异率超容差需上级复核。
        </div>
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

.block-title {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.rule-note {
  margin-top: 16px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-2);
}
</style>
