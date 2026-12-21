<script setup lang="ts">
// 20261219-chenweihua：维保与巡检（维保计划 + 点检执行 + 巡检计划 + 计量读数 + 故障码 + 知识库）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、demo/index、components/cell、Maint*/Meter* 面板。被依赖：路由 /asset/maintenance。
// 约束：PM 到期自动生成工单；设备停用/维修中不触发；后台态不调未提供端点，未接入区域显式提示。
import { computed, onMounted, ref, watch } from 'vue';
import { type DataTableColumns } from 'naive-ui';
import { getInspectionTaskPage } from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import AsBackendPending from './components/AsBackendPending.vue';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import InspectionExecuteModal from './components/InspectionExecuteModal.vue';
import MaintInspectPlanPanel from './components/MaintInspectPlanPanel.vue';
import MaintKnowledgePanel from './components/MaintKnowledgePanel.vue';
import MaintPlanPanel from './components/MaintPlanPanel.vue';
import MeterLogPanel from './components/MeterLogPanel.vue';
import { tagCell, toneFrom, twoLineCell } from './components/cell';
import { db, kpi } from './demo';
import { mapInspectionTaskVO } from './demo/f0-map';
import { isBackendMode } from './demo/source';
import type { InspectionTask } from './demo/f0-types';
import { ASSET_F0_PERMS, ASSET_M2_PERMS } from './perms';

defineOptions({ name: 'AssetMaintenance' });

// 20261220-chenweihua：写操作按钮按 perms.ts 权限码门控，读操作不门控。
const { hasAuth } = useAuth();
const activeTab = ref('plan');

const planPanelRef = ref<InstanceType<typeof MaintPlanPanel> | null>(null);
const planStats = ref({ enabled: 0, total: 0, dueSoon: 0 });

function openPlanCreate(): void {
  planPanelRef.value?.openCreate();
}

function scanDue(): void {
  planPanelRef.value?.scanDue();
}

function onPlanSummary(value: { enabled: number; total: number; dueSoon: number }): void {
  planStats.value = value;
}

// 20261220-chenweihua：点检执行行操作属写动作，无权限时不显示入口。
const inspectActions = computed((): ('view' | 'edit')[] =>
  hasAuth(ASSET_F0_PERMS.inspectionExecute.code) ? ['view'] : []
);

const inspectShow = ref(false);
const activeInspectTask = ref<InspectionTask | null>(null);
/** 后台态 db.inspectTasks 被清空，用本地 ref 承接分页结果 */
const backendInspectTasks = ref<InspectionTask[]>([]);
const inspectTaskRows = computed(() => (isBackendMode() ? backendInspectTasks.value : db.inspectTasks));

function openInspect(task: InspectionTask): void {
  activeInspectTask.value = task;
  inspectShow.value = true;
}

async function loadInspectTasks(): Promise<void> {
  if (!isBackendMode()) return;
  try {
    const page = await getInspectionTaskPage({ pageNum: 1, pageSize: 200 });
    backendInspectTasks.value = page.rows.map(mapInspectionTaskVO);
  } catch {
    // 请求层已原样弹出后端错误，此处只置空态
    backendInspectTasks.value = [];
  }
}

async function onInspectExecuted(abnormal: boolean): Promise<void> {
  const task = activeInspectTask.value;
  if (!task) return;
  // 演示态行来自 db，直接改计数；后台态重新拉取列表，不拿本地种子冒充。
  if (isBackendMode()) {
    await loadInspectTasks();
    return;
  }
  task.doneCount += 1;
  if (abnormal) task.abnormalCount += 1;
}

onMounted(() => {
  loadInspectTasks();
});
watch(isBackendMode, () => {
  loadInspectTasks();
});

const inspectTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  已提交: 'success',
  进行中: 'info',
  待开始: 'default'
};

const inspectColumns: DataTableColumns<any> = [
  { title: '任务', key: 'taskNo', width: 220, render: (r: any) => twoLineCell(r.plan, r.taskNo) },
  { title: '范围', key: 'scope', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '执行人', key: 'assignee', width: 96 },
  { title: '进度', key: 'doneCount', width: 110, render: (r: any) => `${r.doneCount} / ${r.assetCount}` },
  {
    title: '异常',
    key: 'abnormalCount',
    width: 80,
    render: (r: any) => tagCell(String(r.abnormalCount), r.abnormalCount > 0 ? 'error' : 'success')
  },
  { title: '截止', key: 'deadline', width: 148 },
  { title: '状态', key: 'status', width: 88, render: (r: any) => tagCell(r.status, toneFrom(inspectTone, r.status)) }
];

const faultRows = computed(() =>
  isBackendMode()
    ? []
    : db.faultCodes.flatMap(g => [
        { code: g.code, name: g.name, type: g.type, causes: '—', actions: '—', level: '大类' },
        ...g.children.map(c => ({ ...c, type: g.type, level: '现象' }))
      ])
);
const faultEmptyText = computed(() =>
  isBackendMode() ? '故障码接口待后端批次 2 接入，当前不展示模拟数据' : '暂无故障码'
);

const faultColumns: DataTableColumns<any> = [
  { title: '故障码', key: 'code', width: 132 },
  { title: '名称', key: 'name', width: 200, render: (r: any) => twoLineCell(r.name, r.level) },
  { title: '类型', key: 'type', width: 88 },
  { title: '常见原因', key: 'causes', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '标准措施', key: 'actions', minWidth: 240, ellipsis: { tooltip: true } }
];

const inspectAbnormal = computed(() => inspectTaskRows.value.reduce((s, t) => s + t.abnormalCount, 0));
</script>

<template>
  <AsPage
    title="维保与巡检"
    desc="PM 触发：时间型 / 读数型 / 条件型 / 组合；关键度决定 SLA 与是否强制 PM；设备停用或维修中不触发工单。"
  >
    <template #actions>
      <NButton v-if="hasAuth(ASSET_M2_PERMS.maintPlanAdd.code)" size="small" @click="openPlanCreate">
        ＋ 新建计划
      </NButton>
      <NButton v-if="hasAuth(ASSET_M2_PERMS.maintPlanTrigger.code)" size="small" type="primary" @click="scanDue">
        扫描到期
      </NButton>
    </template>

    <AsBackendPending :keys="['faultCodes', 'meterLogs', 'workOrders']" label="维保与巡检" />

    <div class="kpi-grid">
      <AsKpi
        label="启用中计划"
        :value="planStats.enabled"
        :sub="`共 ${planStats.total} 个计划`"
        icon="mdi:calendar-check-outline"
        tone="primary"
      />
      <AsKpi
        label="本月到期"
        :value="planStats.dueSoon"
        sub="到期前按提前天数生成工单"
        icon="mdi:calendar-clock-outline"
        tone="warning"
      />
      <AsKpi
        label="巡检异常项"
        :value="inspectAbnormal"
        sub="异常自动转报修工单"
        icon="mdi:magnify-scan"
        tone="danger"
      />
      <AsKpi
        label="未关闭工单"
        :value="kpi.woOpen.value"
        :sub="`超 SLA ${kpi.woOverdue.value} 单`"
        icon="mdi:wrench-clock-outline"
        tone="info"
      />
    </div>

    <AsPanel title="运维基础数据">
      <template #extra>
        <NTabs v-model:value="activeTab" type="line" size="small">
          <NTab name="plan">维保计划</NTab>
          <NTab name="inspect">点检执行</NTab>
          <NTab name="inspectPlan">巡检计划</NTab>
          <NTab name="meter">计量读数</NTab>
          <NTab name="fault">故障码</NTab>
          <NTab name="kb">知识库</NTab>
        </NTabs>
      </template>

      <MaintPlanPanel ref="planPanelRef" :active="activeTab === 'plan'" @summary="onPlanSummary" />
      <AsTable
        v-if="activeTab === 'inspect'"
        :rows="inspectTaskRows"
        :columns="inspectColumns"
        :search-keys="['taskNo', 'plan', 'scope', 'assignee']"
        search-placeholder="搜索任务 / 范围 / 执行人"
        :actions="inspectActions"
        :action-labels="{ view: '执行' }"
        :page-size="10"
        @view="openInspect"
      />
      <MaintInspectPlanPanel v-else-if="activeTab === 'inspectPlan'" @generated="loadInspectTasks" />
      <MeterLogPanel v-else-if="activeTab === 'meter'" />
      <AsTable
        v-else-if="activeTab === 'fault'"
        :rows="faultRows"
        :columns="faultColumns"
        row-key="code"
        :search-keys="['code', 'name', 'causes', 'actions']"
        search-placeholder="搜索故障码 / 名称 / 原因"
        :actions="[]"
        :page-size="12"
        :empty-text="faultEmptyText"
      />
      <MaintKnowledgePanel v-else-if="activeTab === 'kb'" />
    </AsPanel>

    <InspectionExecuteModal v-model:show="inspectShow" :task="activeInspectTask" @executed="onInspectExecuted" />
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
</style>
