<script setup lang="ts">
// 20261220-chenweihua：巡检计划页签（计划列表 / 新建计划 / 按计划生成点检任务）。
// 依赖：@/service/api/asset、demo/index、demo/source、AsTable、InspectionPlanModal。
// 约束：后台走 getInspectionPlanPage/addInspectionPlan/generateInspectionTasks；演示态写 db 种子。
import { computed, onMounted, ref, watch } from 'vue';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import { addInspectionPlan, generateInspectionTasks, getInspectionPlanPage } from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import type { InspectionPlanSaveDTO, InspectionPlanVO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import { ASSET_F0_PERMS } from '../perms';
import AsTable from './AsTable.vue';
import InspectionPlanModal from './InspectionPlanModal.vue';
import { tagCell, twoLineCell } from './cell';

interface InspectionPlanBackendVO extends InspectionPlanVO {
  assetIds?: string;
  cycleValue?: number;
  cycleUnit?: string;
  nextDue?: string;
}

interface InspectPlanRow {
  id: string;
  planNo: string;
  name: string;
  scopeText: string;
  cycle: string;
  assignee: string;
  nextDue: string;
  status: string;
  assetIds?: string;
}

type PlanCreatePayload = InspectionPlanSaveDTO & {
  assetIds: string;
  cycleValue: number;
  cycleUnit: string;
  nextDue?: string;
  remark?: string;
};

const emit = defineEmits<{ (e: 'generated'): void }>();

defineOptions({ name: 'MaintInspectPlanPanel' });

const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();

const backendPlans = ref<InspectPlanRow[]>([]);
const planShow = ref(false);

const CYCLE_UNIT: Record<string, string> = { DAY: '天', WEEK: '周', MONTH: '月' };

function countAssetIds(json?: string): number {
  return (json ?? '').match(/\d+/g)?.length ?? 0;
}

function backendPlanStatus(status?: string): string {
  if (status === 'ACTIVE') return '启用';
  if (status === 'INACTIVE') return '停用';
  return status ?? '';
}

function mapBackendPlan(vo: InspectionPlanBackendVO): InspectPlanRow {
  const cycle = vo.cycleValue
    ? `${vo.cycleValue} ${CYCLE_UNIT[vo.cycleUnit ?? ''] ?? vo.cycleUnit ?? ''}`.trim()
    : (vo.cycle ?? '');
  const scope = vo.scopeText || (vo.assetIds ? `资产 ${countAssetIds(vo.assetIds)} 项` : '—');
  return {
    id: vo.id,
    planNo: vo.planNo ?? '',
    name: vo.name ?? '',
    scopeText: scope,
    cycle,
    assignee: vo.assigneeName ?? '',
    nextDue: vo.nextDue ?? '',
    status: backendPlanStatus(vo.status),
    assetIds: vo.assetIds
  };
}

const planRows = computed(() => {
  if (isBackendMode()) return backendPlans.value;
  return db.inspectionPlans.map(p => ({
    id: p.id,
    planNo: p.planNo,
    name: p.name,
    scopeText: p.scopeText,
    cycle: p.cycle,
    assignee: p.assignee,
    nextDue: '',
    status: p.status,
    assetIds: ''
  }));
});

const planActions = computed((): ('view' | 'edit')[] => (hasAuth(ASSET_F0_PERMS.inspectionEdit.code) ? ['view'] : []));

const planColumns: DataTableColumns<InspectPlanRow> = [
  { title: '计划', key: 'name', width: 220, render: (r: InspectPlanRow) => twoLineCell(r.name, r.planNo) },
  { title: '范围', key: 'scopeText', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '周期', key: 'cycle', width: 110 },
  { title: '执行人', key: 'assignee', width: 96 },
  { title: '下次到期', key: 'nextDue', width: 116, render: (r: InspectPlanRow) => r.nextDue || '—' },
  {
    title: '状态',
    key: 'status',
    width: 84,
    render: (r: InspectPlanRow) => tagCell(r.status, r.status === '启用' ? 'success' : 'default')
  }
];

async function loadPlans(): Promise<void> {
  if (!isBackendMode()) return;
  try {
    const page = await getInspectionPlanPage({ pageNum: 1, pageSize: 200 });
    backendPlans.value = page.rows.map(mapBackendPlan);
  } catch {
    // 请求层已原样弹出后端错误，此处只置空态
    backendPlans.value = [];
  }
}

async function submitPlan(payload: PlanCreatePayload): Promise<void> {
  if (isBackendMode()) {
    try {
      const vo = await addInspectionPlan(payload);
      planShow.value = false;
      message.success(`巡检计划已创建：${vo.planNo ?? vo.name ?? ''}（已同步后台）`);
      await loadPlans();
    } catch {
      // 请求层已原样弹出后端错误，表单保持打开供修改
    }
    return;
  }
  const assetCount = countAssetIds(payload.assetIds);
  db.inspectionPlans.unshift({
    id: `IP${Date.now()}`,
    planNo: `INSP-PLAN-${String(db.inspectionPlans.length + 1).padStart(3, '0')}`,
    name: payload.name,
    scopeText: `资产 ${assetCount} 项`,
    itemCount: assetCount,
    cycle: payload.cycle,
    assignee: payload.assigneeName ?? '—',
    status: '启用'
  });
  planShow.value = false;
  message.success('巡检计划已创建（演示数据仅存于当前会话）');
}

function countGenerated(res: unknown): number {
  return typeof res === 'number' ? res : 0;
}

function demoGenerateTasks(plan: InspectPlanRow): number {
  const seq = db.inspectTasks.length + 1;
  db.inspectTasks.unshift({
    id: `IT${Date.now()}`,
    taskNo: `INSP-20261220-${String(seq).padStart(3, '0')}`,
    plan: plan.name,
    scope: plan.scopeText,
    assignee: plan.assignee || '—',
    assetCount: Math.max(1, countAssetIds(plan.assetIds)),
    doneCount: 0,
    abnormalCount: 0,
    deadline: plan.nextDue ? `${plan.nextDue} 18:00` : '2026-12-27 18:00',
    status: '待开始'
  });
  return 1;
}

/** 生成点检任务属写操作，统一二次确认 */
function generateTasks(row: InspectPlanRow): void {
  dialog.warning({
    title: '生成点检任务',
    content: `确认按巡检计划「${row.name}」生成点检任务？`,
    positiveText: '生成任务',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (isBackendMode()) {
        try {
          const res = await generateInspectionTasks(row.id);
          const count = countGenerated(res);
          message.success(`已生成 ${count} 条点检任务（已同步后台）`);
          await loadPlans();
          emit('generated');
        } catch {
          // 请求层已原样弹出后端错误
        }
        return;
      }
      const count = demoGenerateTasks(row);
      message.success(`已生成 ${count} 条点检任务（演示数据仅存于当前会话）`);
      emit('generated');
    }
  });
}

onMounted(() => {
  loadPlans();
});
watch(isBackendMode, () => {
  loadPlans();
});
</script>

<template>
  <div>
    <AsTable
      :rows="planRows"
      :columns="planColumns"
      :search-keys="['planNo', 'name', 'scopeText', 'assignee']"
      search-placeholder="搜索巡检计划"
      :actions="planActions"
      :action-labels="{ view: '生成任务' }"
      :page-size="10"
      empty-text="暂无巡检计划"
      @view="generateTasks"
    >
      <template #toolbar>
        <NButton v-if="hasAuth(ASSET_F0_PERMS.inspectionAdd.code)" size="small" type="primary" @click="planShow = true">
          ＋ 新建巡检计划
        </NButton>
      </template>
    </AsTable>
    <InspectionPlanModal v-model:show="planShow" @save="submitPlan" />
  </div>
</template>
