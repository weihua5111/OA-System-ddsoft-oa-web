<script setup lang="ts">
// 20261219-chenweihua：维保与巡检（维保计划 + 巡检任务 + 计量读数 + 故障码 + 知识库）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、demo/index、components/cell。被依赖：路由 /asset/maintenance。
// 约束：PM 到期自动生成工单；设备停用/维修中不触发；SOP 版本化且工单快照版本（04 册 R-OP-010/011/017）。
import { computed, onMounted, ref, watch } from 'vue';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import { addMaintPlan, getInspectionTaskPage, getMaintPlanPage, triggerMaintPlan } from '@/service/api/asset';
import type { MaintPlanSaveDTO } from '@/types/api/asset';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import InspectionExecuteModal from './components/InspectionExecuteModal.vue';
import KnowledgeEditModal from './components/KnowledgeEditModal.vue';
import MaintPlanModal from './components/MaintPlanModal.vue';
import { numCell, tagCell, toneFrom, twoLineCell } from './components/cell';
import { db, kpi } from './demo';
import { mapInspectionTaskVO } from './demo/f0-map';
import { mapMaintPlanVO } from './demo/m2-map';
import { blockDemoWrite, isBackendMode } from './demo/source';
import type { InspectionTask } from './demo/f0-types';
import type { MaintPlan } from './demo/types';

defineOptions({ name: 'AssetMaintenance' });

const message = useMessage();
const dialog = useDialog();
const activeTab = ref('plan');

const planShow = ref(false);
const inspectShow = ref(false);
const activeInspectTask = ref<InspectionTask | null>(null);
const kbShow = ref(false);
const kbMode = ref<'edit' | 'fromWo'>('fromWo');
const activeKbRow = ref<any>(null);

function openKbFromWo(): void {
  kbMode.value = 'fromWo';
  activeKbRow.value = null;
  kbShow.value = true;
}

function openKbEdit(row: any): void {
  kbMode.value = 'edit';
  activeKbRow.value = row;
  kbShow.value = true;
}
/** 后台态 db.maintPlans 被清空，用本地 ref 承接分页结果 */
const backendPlans = ref<MaintPlan[]>([]);
const backendInspectTasks = ref<InspectionTask[]>([]);
const planRows = computed(() => (isBackendMode() ? backendPlans.value : db.maintPlans));
const inspectTaskRows = computed(() => (isBackendMode() ? backendInspectTasks.value : db.inspectTasks));

function openInspect(task: InspectionTask): void {
  activeInspectTask.value = task;
  inspectShow.value = true;
}

function onInspectExecuted(abnormal: boolean): void {
  const task = activeInspectTask.value;
  if (!task) return;
  // 演示态行来自 db，直接改计数；后台态仅刷新分页，不拿本地种子冒充。
  if (!isBackendMode()) {
    task.doneCount += 1;
    if (abnormal) task.abnormalCount += 1;
  }
}

async function loadPlans(): Promise<void> {
  if (!isBackendMode()) return;
  try {
    const page = await getMaintPlanPage({ pageNum: 1, pageSize: 200 });
    backendPlans.value = page.rows.map(mapMaintPlanVO);
  } catch {
    // 请求层已原样弹出后端错误，此处只置空态
    backendPlans.value = [];
  }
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

onMounted(() => {
  loadPlans();
  loadInspectTasks();
});
watch(isBackendMode, () => {
  loadPlans();
  loadInspectTasks();
});

const TRIGGER_LABEL: Record<string, MaintPlan['type']> = {
  CALENDAR: '时间型',
  METER: '读数型',
  CONDITION: '条件型',
  COMBO: '组合'
};
const UNIT_LABEL: Record<string, string> = { DAY: '天', WEEK: '周', MONTH: '月', HOUR: '小时', KM: '公里' };

const planColumns: DataTableColumns<any> = [
  { title: '计划', key: 'planNo', width: 240, render: (r: any) => twoLineCell(r.name, `${r.planNo} · ${r.sop}`) },
  {
    title: '触发类型',
    key: 'type',
    width: 96,
    render: (r: any) => tagCell(r.type, r.type === '组合' ? 'info' : 'default')
  },
  { title: '范围', key: 'scope', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '周期', key: 'interval', width: 168, ellipsis: { tooltip: true } },
  { title: '提前天数', key: 'leadDays', width: 88, render: (r: any) => numCell(r.leadDays) },
  { title: '执行人', key: 'assignee', width: 132 },
  { title: '下次到期', key: 'nextDue', width: 116 },
  { title: '上次完成', key: 'lastDone', width: 116, render: (r: any) => r.lastDone ?? '—' },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: (r: any) => tagCell(r.status, r.status === '启用' ? 'success' : 'default')
  }
];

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

const meterColumns: DataTableColumns<any> = [
  { title: '资产', key: 'assetNo', width: 220, render: (r: any) => twoLineCell(r.assetName, r.assetNo) },
  { title: '本次读数', key: 'value', width: 110, render: (r: any) => `${r.value} ${r.unit}` },
  { title: '上次读数', key: 'prevValue', width: 110, render: (r: any) => `${r.prevValue} ${r.unit}` },
  {
    title: '增量',
    key: 'delta',
    width: 96,
    render: (r: any) => tagCell(String(r.delta), r.delta < 0 ? 'error' : 'success')
  },
  { title: '抄表时间', key: 'readTime', width: 148 },
  { title: '抄表人', key: 'reader', width: 96 },
  { title: '异常', key: 'abnormal', width: 96, render: (r: any) => (r.abnormal ? tagCell('读数回退', 'error') : '—') }
];

const kbColumns: DataTableColumns<any> = [
  { title: '标题', key: 'title', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '故障码', key: 'faultCode', width: 116 },
  { title: '常见原因', key: 'cause', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '处理措施', key: 'action', minWidth: 240, ellipsis: { tooltip: true } },
  { title: '备件', key: 'spares', width: 168, ellipsis: { tooltip: true } },
  { title: '平均耗时', key: 'avgHours', width: 96, render: (r: any) => `${r.avgHours} 小时` },
  { title: '引用', key: 'uses', width: 80, render: (r: any) => numCell(r.uses) },
  { title: '评分', key: 'rating', width: 80, render: (r: any) => numCell(r.rating) },
  {
    title: '状态',
    key: 'status',
    width: 88,
    render: (r: any) => tagCell(r.status, r.status === '生效' ? 'success' : 'default')
  }
];

const faultRows = computed(() =>
  db.faultCodes.flatMap(g => [
    { code: g.code, name: g.name, type: g.type, causes: '—', actions: '—', level: '大类' },
    ...g.children.map(c => ({ ...c, type: g.type, level: '现象' }))
  ])
);

const faultColumns: DataTableColumns<any> = [
  { title: '故障码', key: 'code', width: 132 },
  { title: '名称', key: 'name', width: 200, render: (r: any) => twoLineCell(r.name, r.level) },
  { title: '类型', key: 'type', width: 88 },
  { title: '常见原因', key: 'causes', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '标准措施', key: 'actions', minWidth: 240, ellipsis: { tooltip: true } }
];

const enabledPlans = computed(() => planRows.value.filter(p => p.status === '启用').length);
const dueSoon = computed(() => planRows.value.filter(p => p.nextDue.startsWith('2026-12')).length);
const inspectAbnormal = computed(() => db.inspectTasks.reduce((s, t) => s + t.abnormalCount, 0));

/** 手动触发会生成工单，属于写操作，统一二次确认 */
function trigger(row: MaintPlan): void {
  dialog.warning({
    title: '手动触发维保计划',
    content: `确认触发「${row.name}」？将生成 PM 工单草稿并通知 ${row.assignee || '执行人'}。`,
    positiveText: '确认触发',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (!isBackendMode()) {
        message.success(`已手动触发「${row.name}」，生成 PM 工单草稿（演示数据仅存于当前会话）`);
        return;
      }
      try {
        await triggerMaintPlan(row.id);
        message.success(`「${row.name}」已触发，PM 工单已生成（已同步后台）`);
      } catch {
        // 请求层已原样弹出后端错误，不在本地造工单
      }
    }
  });
}

function demoNextDue(payload: MaintPlanSaveDTO): string {
  const days = payload.triggerType === 'CALENDAR' ? payload.intervalValue || 30 : 30;
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

async function submitPlan(payload: MaintPlanSaveDTO): Promise<void> {
  if (isBackendMode()) {
    try {
      const vo = await addMaintPlan(payload);
      backendPlans.value.unshift(mapMaintPlanVO(vo));
      planShow.value = false;
      message.success(`维保计划已创建：${vo.planNo ?? vo.name ?? ''}（已同步后台）`);
    } catch {
      // 请求层已原样弹出后端错误，表单保持打开供修改
    }
    return;
  }
  db.maintPlans.unshift({
    id: `MP${Date.now()}`,
    planNo: `PM-2026-${String(db.maintPlans.length + 1).padStart(4, '0')}`,
    name: payload.name,
    type: TRIGGER_LABEL[payload.triggerType] ?? '时间型',
    scope: payload.scopeText ?? '',
    interval: `${payload.intervalValue ?? 0} ${UNIT_LABEL[payload.intervalUnit ?? ''] ?? ''}`.trim(),
    leadDays: payload.leadDays ?? 0,
    assignee: payload.assigneeName ?? '—',
    nextDue: demoNextDue(payload),
    status: '启用',
    sop: payload.sopCode ?? ''
  });
  planShow.value = false;
  message.success('维保计划已创建（演示数据仅存于当前会话）');
}

function demoNotice(text: string, ok = false): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;
  if (ok) message.success(text);
  else message.info(text);
}
</script>

<template>
  <AsPage
    title="维保与巡检"
    desc="PM 触发：时间型 / 读数型 / 条件型 / 组合；关键度决定 SLA 与是否强制 PM；设备停用或维修中不触发工单。"
  >
    <template #actions>
      <NButton size="small" @click="planShow = true">＋ 新建计划</NButton>
      <NButton size="small" type="primary" @click="demoNotice('已扫描到期计划并生成 PM 工单（演示）', true)">
        扫描到期
      </NButton>
    </template>

    <div class="kpi-grid">
      <AsKpi
        label="启用中计划"
        :value="enabledPlans"
        :sub="`共 ${planRows.length} 个计划`"
        icon="mdi:calendar-check-outline"
        tone="primary"
      />
      <AsKpi
        label="本月到期"
        :value="dueSoon"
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
        <NSpace :size="4">
          <NButton
            size="tiny"
            :type="activeTab === 'plan' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'plan'"
          >
            维保计划
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'inspect' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'inspect'"
          >
            点检执行
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'meter' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'meter'"
          >
            计量读数
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'fault' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'fault'"
          >
            故障码
          </NButton>
          <NButton size="tiny" :type="activeTab === 'kb' ? 'primary' : 'default'" quaternary @click="activeTab = 'kb'">
            知识库
          </NButton>
        </NSpace>
      </template>

      <AsTable
        v-if="activeTab === 'plan'"
        :rows="planRows"
        :columns="planColumns"
        :search-keys="['planNo', 'name', 'scope', 'assignee', 'sop']"
        search-placeholder="搜索计划 / 范围 / 执行人"
        :filters="[
          {
            key: 'type',
            label: '触发类型',
            options: ['时间型', '读数型', '条件型', '组合'].map(v => ({ label: v, value: v }))
          },
          {
            key: 'status',
            label: '状态',
            options: [
              { label: '启用', value: '启用' },
              { label: '停用', value: '停用' }
            ]
          }
        ]"
        :actions="['view']"
        :action-labels="{ view: '触发' }"
        :page-size="10"
        @view="trigger"
      />
      <AsTable
        v-else-if="activeTab === 'inspect'"
        :rows="inspectTaskRows"
        :columns="inspectColumns"
        :search-keys="['taskNo', 'plan', 'scope', 'assignee']"
        search-placeholder="搜索任务 / 范围 / 执行人"
        :actions="['view']"
        :action-labels="{ view: '执行' }"
        :page-size="10"
        @view="openInspect"
      />
      <AsTable
        v-else-if="activeTab === 'meter'"
        :rows="db.meterLogs"
        :columns="meterColumns"
        :search-keys="['assetNo', 'assetName', 'reader']"
        search-placeholder="搜索资产 / 抄表人"
        :actions="[]"
        :page-size="10"
      />
      <AsTable
        v-else-if="activeTab === 'fault'"
        :rows="faultRows"
        :columns="faultColumns"
        row-key="code"
        :search-keys="['code', 'name', 'causes', 'actions']"
        search-placeholder="搜索故障码 / 名称 / 原因"
        :actions="[]"
        :page-size="12"
      />
      <AsTable
        v-else
        :rows="db.knowledgeBase"
        :columns="kbColumns"
        :search-keys="['title', 'faultCode', 'cause', 'action']"
        search-placeholder="搜索知识条目"
        :filters="[
          {
            key: 'status',
            label: '状态',
            options: [
              { label: '生效', value: '生效' },
              { label: '已失效', value: '已失效' }
            ]
          }
        ]"
        :actions="['edit']"
        :action-labels="{ edit: '编辑' }"
        :page-size="10"
        @edit="openKbEdit"
      >
        <template #toolbar>
          <NButton size="small" type="primary" @click="openKbFromWo">从工单转入</NButton>
        </template>
      </AsTable>
    </AsPanel>

    <MaintPlanModal v-model:show="planShow" @save="submitPlan" />
    <InspectionExecuteModal v-model:show="inspectShow" :task="activeInspectTask" @executed="onInspectExecuted" />
    <KnowledgeEditModal v-model:show="kbShow" :mode="kbMode" :record="activeKbRow" />
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
</style>
