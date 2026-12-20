<script setup lang="ts">
// F0-8：盘点任务面板（子任务 + 三类清单：完成比例 / 盘盈盘亏 / 位置异常 + 差异处理回写）。
// 依赖：@/service/api/asset、demo/index、demo/f0-map、demo/source、cell。被依赖：inventory.vue。
// 约束：一个计划拆多子任务（独立负责人/范围/方式）；差异确认后回写台账并留事件流水。
import { computed, onMounted, ref, watch } from 'vue';
import { type DataTableColumns, useMessage } from 'naive-ui';
import { getInventoryLists, getInventoryTaskPage } from '@/service/api/asset';
import type { InventoryDiffRowVO, InventoryLocationRowVO } from '@/types/api/asset';
import { db } from '../demo';
import { mapInventoryTaskVO } from '../demo/f0-map';
import { isBackendMode } from '../demo/source';
import type { InventoryTask } from '../demo/f0-types';
import AsKpi from './AsKpi.vue';
import AsPanel from './AsPanel.vue';
import AsTable from './AsTable.vue';
import InventoryDiffModal from './InventoryDiffModal.vue';
import { tagCell, toneFrom, twoLineCell } from './cell';

defineOptions({ name: 'InventoryTaskPanel' });

const message = useMessage();
const activeTab = ref('tasks');
const diffShow = ref(false);
const activeDiff = ref<{
  assetId: string;
  assetNo: string;
  assetName: string;
  diffType: string;
  planLocation?: string;
  actualLocation?: string;
} | null>(null);

const backendTasks = ref<InventoryTask[]>([]);
const backendDiffs = ref<InventoryDiffRowVO[]>([]);
const backendLocations = ref<InventoryLocationRowVO[]>([]);
const backendCompletion = ref({ total: 0, checked: 0, ratio: 0 });
const taskRows = computed(() => (isBackendMode() ? backendTasks.value : db.inventoryTasks));

const diffRows = computed(() => {
  if (isBackendMode()) return backendDiffs.value;
  return db.inventoryResults
    .filter(r => r.result !== '账实相符' && r.handleStatus === '待处理')
    .map(r => ({ assetId: r.id, assetNo: r.assetNo, assetName: r.assetName, diffType: r.result }));
});

const locationRows = computed(() => {
  if (isBackendMode()) return backendLocations.value;
  return db.inventoryResults
    .filter(r => r.result === '位置不符' && r.handleStatus === '待处理')
    .map(r => ({
      assetId: r.id,
      assetNo: r.assetNo,
      assetName: r.assetName,
      planLocation: r.baselineLocation,
      actualLocation: r.actualLocation
    }));
});

const completion = computed(() => {
  if (isBackendMode()) return backendCompletion.value;
  const total = taskRows.value.reduce((s, t) => s + t.assetCount, 0);
  const checked = taskRows.value.reduce((s, t) => s + t.doneCount, 0);
  return { total, checked, ratio: total ? (checked / total) * 100 : 0 };
});

async function loadAll(): Promise<void> {
  if (!isBackendMode()) return;
  try {
    const page = await getInventoryTaskPage({ pageNum: 1, pageSize: 200 });
    backendTasks.value = page.rows.map(mapInventoryTaskVO);
    if (page.rows[0]) {
      const lists = await getInventoryLists(page.rows[0].id);
      backendDiffs.value = lists.differences ?? [];
      backendLocations.value = lists.locationAbnormal ?? [];
      backendCompletion.value = {
        total: lists.completion?.total ?? 0,
        checked: lists.completion?.checked ?? 0,
        ratio: lists.completion?.ratio ?? 0
      };
    }
  } catch {
    // 请求层已原样弹出后端错误，此处只置空态
    backendTasks.value = [];
    backendDiffs.value = [];
    backendLocations.value = [];
  }
}

onMounted(loadAll);
watch(isBackendMode, loadAll);

function openTaskLists(task: InventoryTask): void {
  if (isBackendMode()) {
    getInventoryLists(task.id)
      .then(lists => {
        backendDiffs.value = lists.differences ?? [];
        backendLocations.value = lists.locationAbnormal ?? [];
        backendCompletion.value = {
          total: lists.completion?.total ?? 0,
          checked: lists.completion?.checked ?? 0,
          ratio: lists.completion?.ratio ?? 0
        };
      })
      .catch(() => {
        // 请求层已原样弹出后端错误
      });
  }
  activeTab.value = 'completion';
  message.info(`已切换到「${task.name}」的三类清单`);
}

const taskStatusTone: Record<string, 'default' | 'info' | 'success'> = {
  待开始: 'default',
  进行中: 'info',
  已完成: 'success'
};

const taskColumns: DataTableColumns<InventoryTask> = [
  {
    title: '子任务',
    key: 'taskNo',
    width: 220,
    render: (r: InventoryTask) => twoLineCell(r.name, `${r.taskNo} · ${r.method}`)
  },
  { title: '负责人', key: 'owner', width: 96 },
  { title: '范围', key: 'scope', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '进度', key: 'doneCount', width: 110, render: (r: InventoryTask) => `${r.doneCount} / ${r.assetCount}` },
  {
    title: '差异',
    key: 'diffCount',
    width: 80,
    render: (r: InventoryTask) => tagCell(String(r.diffCount), r.diffCount > 0 ? 'warning' : 'success')
  },
  {
    title: '状态',
    key: 'status',
    width: 88,
    render: (r: InventoryTask) => tagCell(r.status, toneFrom(taskStatusTone, r.status))
  },
  { title: '截止', key: 'deadline', width: 116 }
];

const diffColumns: DataTableColumns<any> = [
  { title: '资产', key: 'assetNo', width: 220, render: (r: any) => twoLineCell(r.assetName, r.assetNo) },
  { title: '差异类型', key: 'diffType', width: 110, render: (r: any) => tagCell(r.diffType, 'warning') }
];

const locationColumns: DataTableColumns<any> = [
  { title: '资产', key: 'assetNo', width: 220, render: (r: any) => twoLineCell(r.assetName, r.assetNo) },
  { title: '账载位置', key: 'planLocation', width: 180, ellipsis: { tooltip: true } },
  { title: '实盘位置', key: 'actualLocation', width: 180, ellipsis: { tooltip: true } }
];

function handleDiff(row: any): void {
  activeDiff.value = {
    assetId: row.assetId ?? row.id ?? '',
    assetNo: row.assetNo,
    assetName: row.assetName,
    diffType: row.diffType ?? '位置不符',
    planLocation: row.planLocation,
    actualLocation: row.actualLocation
  };
  diffShow.value = true;
}
</script>

<template>
  <div class="task-panel">
    <div class="kpi-grid">
      <AsKpi
        label="盘点子任务"
        :value="taskRows.length"
        sub="独立负责人/范围/方式"
        icon="mdi:clipboard-list-outline"
        tone="primary"
      />
      <AsKpi
        label="完成比例"
        :value="`${completion.ratio.toFixed(1)}%`"
        :sub="`${completion.checked} / ${completion.total}`"
        icon="mdi:progress-check"
        tone="success"
      />
      <AsKpi label="盘盈盘亏" :value="diffRows.length" sub="差异待处理" icon="mdi:scale-unbalanced" tone="warning" />
      <AsKpi
        label="位置异常"
        :value="locationRows.length"
        sub="确认后回写位置"
        icon="mdi:map-marker-alert-outline"
        tone="danger"
      />
    </div>

    <AsPanel title="盘点任务与三类清单">
      <template #extra>
        <NSpace :size="4">
          <NButton
            size="tiny"
            :type="activeTab === 'tasks' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'tasks'"
          >
            子任务
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'completion' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'completion'"
          >
            完成比例
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'diff' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'diff'"
          >
            盘盈盘亏
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'location' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'location'"
          >
            位置异常
          </NButton>
        </NSpace>
      </template>

      <AsTable
        v-if="activeTab === 'tasks'"
        :rows="taskRows"
        :columns="taskColumns"
        :search-keys="['taskNo', 'name', 'owner', 'scope']"
        search-placeholder="搜索任务 / 负责人 / 范围"
        :actions="['view']"
        :action-labels="{ view: '清单' }"
        :page-size="10"
        @view="openTaskLists"
      />
      <div v-else-if="activeTab === 'completion'" class="completion">
        <div class="completion-num">{{ completion.checked }} / {{ completion.total }}</div>
        <NProgress type="line" :percentage="Number(completion.ratio.toFixed(1))" :height="12" />
        <span class="completion-note">按已盘资产数 / 基线数计算；严格冻结模式下盘点期间基线不变。</span>
      </div>
      <AsTable
        v-else-if="activeTab === 'diff'"
        :rows="diffRows"
        :columns="diffColumns"
        :search-keys="['assetNo', 'assetName', 'diffType']"
        search-placeholder="搜索资产 / 差异类型"
        :actions="['edit']"
        :action-labels="{ edit: '处理' }"
        :page-size="10"
        @edit="handleDiff"
      />
      <AsTable
        v-else
        :rows="locationRows"
        :columns="locationColumns"
        :search-keys="['assetNo', 'assetName', 'planLocation', 'actualLocation']"
        search-placeholder="搜索资产 / 位置"
        :actions="['edit']"
        :action-labels="{ edit: '处理' }"
        :page-size="10"
        @edit="handleDiff"
      />
    </AsPanel>

    <InventoryDiffModal v-model:show="diffShow" :row="activeDiff" />
  </div>
</template>

<style scoped>
.task-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.completion {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
}
.completion-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.completion-note {
  font-size: 12px;
  color: var(--text-3);
}
</style>
