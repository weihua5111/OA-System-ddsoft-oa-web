<script setup lang="ts">
// 20261220-chenweihua：维保计划页签（列表 / 新建 / 编辑 / 启停 / 触发 / 扫描到期）。
// 依赖：@/service/api/asset、demo/index、demo/m2-map、AsTable、MaintPlanModal。
// 约束：后台走真接口并重载列表；演示态真实生成 PM 工单并联动 lastDone/nextDue。
import { computed, onMounted, ref, watch } from 'vue';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import {
  addMaintPlan,
  getMaintPlanPage,
  setMaintPlanStatus,
  triggerMaintPlan,
  updateMaintPlan
} from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import type { MaintPlanSaveDTO, MaintPlanVO } from '@/types/api/asset';
import { db } from '../demo';
import { mapMaintPlanVO } from '../demo/m2-map';
import { isBackendMode } from '../demo/source';
import type { Asset, MaintPlan } from '../demo/types';
import { ASSET_M2_PERMS } from '../perms';
import AsTable from './AsTable.vue';
import MaintPlanModal from './MaintPlanModal.vue';
import { numCell, tagCell, twoLineCell } from './cell';

interface PlanFormSeed {
  id: string;
  name: string;
  triggerType: string;
  intervalValue?: number;
  intervalUnit?: string;
  basis?: string;
  scopeText?: string;
  assetIds?: string;
  leadDays?: number;
  assigneeName?: string;
  sopCode?: string;
  sopVersion?: string;
  remark?: string;
  status?: '启用' | '停用';
}

interface PlanSummary {
  enabled: number;
  total: number;
  dueSoon: number;
}

const props = defineProps<{ active: boolean }>();
const emit = defineEmits<{ (e: 'summary', value: PlanSummary): void }>();

defineOptions({ name: 'MaintPlanPanel' });

const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();

const planShow = ref(false);
const planSeed = ref<PlanFormSeed | null>(null);
const backendPlanVos = ref<MaintPlanVO[]>([]);
const planRows = computed(() => (isBackendMode() ? backendPlanVos.value.map(mapMaintPlanVO) : db.maintPlans));

const summary = computed<PlanSummary>(() => ({
  enabled: planRows.value.filter(p => p.status === '启用').length,
  total: planRows.value.length,
  dueSoon: planRows.value.filter(p => p.nextDue.startsWith('2026-12')).length
}));
watch(summary, v => emit('summary', v), { immediate: true });

const planActions = computed((): ('view' | 'edit')[] => {
  const actions: ('view' | 'edit')[] = [];
  if (hasAuth(ASSET_M2_PERMS.maintPlanTrigger.code)) actions.push('view');
  if (hasAuth(ASSET_M2_PERMS.maintPlanEdit.code)) actions.push('edit');
  return actions;
});

const TRIGGER_LABEL: Record<string, MaintPlan['type']> = {
  CALENDAR: '时间型',
  METER: '读数型',
  CONDITION: '条件型',
  COMBO: '组合'
};
const UNIT_LABEL: Record<string, string> = { DAY: '天', WEEK: '周', MONTH: '月', HOUR: '小时', KM: '公里' };
const TYPE_TO_TRIGGER: Record<MaintPlan['type'], string> = {
  时间型: 'CALENDAR',
  读数型: 'METER',
  条件型: 'CONDITION',
  组合: 'COMBO'
};
const UNIT_TO_CODE: Record<string, string> = { 天: 'DAY', 周: 'WEEK', 月: 'MONTH', 小时: 'HOUR', 公里: 'KM' };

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

async function loadPlans(): Promise<void> {
  if (!isBackendMode()) return;
  try {
    const page = await getMaintPlanPage({ pageNum: 1, pageSize: 200 });
    backendPlanVos.value = page.rows;
  } catch {
    // 请求层已原样弹出后端错误，此处只置空态
    backendPlanVos.value = [];
  }
}

onMounted(() => {
  loadPlans();
});
watch(isBackendMode, () => {
  loadPlans();
});

function openCreate(): void {
  planSeed.value = null;
  planShow.value = true;
}

function voToPlanSeed(id: string): PlanFormSeed | null {
  const vo = backendPlanVos.value.find(v => v.id === id);
  if (!vo) return null;
  return {
    id: vo.id,
    name: vo.name ?? '',
    triggerType: vo.triggerType ?? 'CALENDAR',
    intervalValue: vo.intervalValue,
    intervalUnit: vo.intervalUnit ?? 'DAY',
    basis: vo.basis ?? 'REGULATION',
    scopeText: vo.scopeText ?? '',
    assetIds: vo.assetIds ?? '',
    leadDays: vo.leadDays ?? 0,
    assigneeName: vo.assigneeName ?? '',
    sopCode: vo.sopCode ?? '',
    sopVersion: vo.sopVersion ?? '',
    remark: vo.remark ?? '',
    status: mapMaintPlanVO(vo).status
  };
}

function demoToPlanSeed(row: MaintPlan): PlanFormSeed {
  const match = row.interval.match(/(\d+)\s*(天|周|月|小时|公里)/);
  return {
    id: row.id,
    name: row.name,
    triggerType: TYPE_TO_TRIGGER[row.type] ?? 'CALENDAR',
    intervalValue: match ? Number(match[1]) : 30,
    intervalUnit: match ? (UNIT_TO_CODE[match[2]] ?? 'DAY') : 'DAY',
    basis: 'REGULATION',
    scopeText: row.scope,
    leadDays: row.leadDays,
    assigneeName: row.assignee === '—' ? '' : row.assignee,
    sopCode: row.sop,
    sopVersion: '',
    status: row.status
  };
}

function openPlanEdit(row: MaintPlan): void {
  planSeed.value = isBackendMode() ? voToPlanSeed(row.id) : demoToPlanSeed(row);
  planShow.value = true;
}

function todayText(): string {
  return new Date().toISOString().slice(0, 10);
}

function demoNextDue(payload: MaintPlanSaveDTO): string {
  const days = payload.triggerType === 'CALENDAR' ? payload.intervalValue || 30 : 30;
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

async function submitBackendPlan(
  payload: MaintPlanSaveDTO,
  meta: { id?: string; status?: '启用' | '停用' }
): Promise<void> {
  try {
    if (meta.id) {
      await updateMaintPlan(meta.id, payload);
      if (meta.status) {
        await setMaintPlanStatus(meta.id, { status: meta.status === '启用' ? 'ACTIVE' : 'INACTIVE' });
      }
      message.success(`维保计划已更新${meta.status ? `并${meta.status}` : ''}（已同步后台）`);
    } else {
      const vo = await addMaintPlan(payload);
      message.success(`维保计划已创建：${vo.planNo ?? vo.name ?? ''}（已同步后台）`);
    }
    planShow.value = false;
    await loadPlans();
  } catch {
    // 请求层已原样弹出后端错误，表单保持打开供修改
  }
}

function applyDemoPlanUpdate(payload: MaintPlanSaveDTO, meta: { id?: string; status?: '启用' | '停用' }): void {
  if (!meta.id) return;
  const plan = db.maintPlans.find(p => p.id === meta.id);
  if (!plan) return;
  plan.name = payload.name;
  plan.type = TRIGGER_LABEL[payload.triggerType] ?? plan.type;
  plan.scope = payload.scopeText ?? '';
  plan.interval = `${payload.intervalValue ?? 0} ${UNIT_LABEL[payload.intervalUnit ?? ''] ?? ''}`.trim();
  plan.leadDays = payload.leadDays ?? 0;
  plan.assignee = payload.assigneeName ?? '—';
  plan.sop = payload.sopCode ?? '';
  if (meta.status) plan.status = meta.status;
}

async function submitPlan(
  payload: MaintPlanSaveDTO,
  meta: { id?: string; status?: '启用' | '停用' } = {}
): Promise<void> {
  if (isBackendMode()) {
    await submitBackendPlan(payload, meta);
    return;
  }
  if (meta.id) {
    applyDemoPlanUpdate(payload, meta);
    planShow.value = false;
    message.success('维保计划已更新（演示数据仅存于当前会话）');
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

function parseIntervalDays(text: string): number {
  const match = text.match(/(\d+)\s*(天|日|周|月|小时)/);
  if (!match) return 30;
  const value = Number(match[1]);
  if (match[2] === '周') return value * 7;
  if (match[2] === '月') return value * 30;
  if (match[2] === '小时') return Math.max(1, Math.round(value / 24));
  return value;
}

function nextDueText(plan: MaintPlan): string {
  if (plan.type === '读数型') {
    const current = Number(plan.nextDue.match(/\d+/)?.[0] ?? 0);
    const step = Number(plan.interval.match(/\d+/)?.[0] ?? 0) || 1000;
    const unit = plan.nextDue.replace(/[\d\s]+/g, '') || plan.interval.replace(/.*\d+\s*/, '');
    return `${current + step} ${unit}`.trim();
  }
  return new Date(Date.now() + parseIntervalDays(plan.interval) * 86400000).toISOString().slice(0, 10);
}

function isPlanDue(plan: MaintPlan): boolean {
  if (plan.status !== '启用' || plan.type === '读数型') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(plan.nextDue)) return false;
  const limit = new Date(Date.now() + plan.leadDays * 86400000).toISOString().slice(0, 10);
  return plan.nextDue <= limit;
}

const EXCLUDED_ASSET_STATUS: string[] = ['MAINT', 'SCRAPPED', 'DISPOSED', 'LOST'];

function demoAssetFor(plan: MaintPlan): Asset | null {
  const usable = db.assets.filter(a => a.useStatus !== '停用' && !EXCLUDED_ASSET_STATUS.includes(a.status));
  const words = plan.scope.split(/[\s/、,，]+/).filter(w => w.length >= 2);
  const hit = usable.find(a => words.some(w => a.name.includes(w) || w.includes(a.name)) || plan.name.includes(a.name));
  return hit ?? usable[0] ?? null;
}

function createPmWorkOrder(plan: MaintPlan, asset: Asset): void {
  const seq = db.workOrders.length + 1;
  db.workOrders.unshift({
    id: `W${Date.now()}${seq}`,
    orderNo: `WO-20261220-${String(seq).padStart(5, '0')}`,
    type: 'PM',
    source: '计划',
    assetNo: asset.assetNo,
    assetName: asset.name,
    location: asset.locationPath,
    criticality: asset.criticality,
    reporter: '系统任务',
    reportTime: `${todayText()} 03:00`,
    faultCode: '—',
    faultName: plan.name,
    urgency: '普通',
    assignee: plan.assignee,
    status: '已报修',
    laborCost: 0,
    spareCost: 0,
    outsourceCost: 0,
    spares: [],
    reworkCount: 0
  });
}

/** 20261220-chenweihua：演示态真实生成 PM 工单并顺延计划，不再只弹成功提示 */
function generateDemoPm(plans: MaintPlan[]): number {
  let created = 0;
  plans.forEach(plan => {
    const asset = demoAssetFor(plan);
    if (!asset) return;
    createPmWorkOrder(plan, asset);
    const target = db.maintPlans.find(p => p.id === plan.id) ?? plan;
    target.lastDone = todayText();
    target.nextDue = nextDueText(target);
    created += 1;
  });
  return created;
}

function countTriggeredWorkOrders(res: unknown): number {
  if (res && typeof res === 'object' && 'workOrderNos' in res) {
    const list = (res as { workOrderNos?: unknown }).workOrderNos;
    if (Array.isArray(list)) return list.length;
  }
  return 0;
}

/** 手动触发会生成工单，属于写操作，统一二次确认 */
function trigger(row: MaintPlan): void {
  dialog.warning({
    title: '手动触发维保计划',
    content: `确认触发「${row.name}」？将生成 PM 工单草稿并通知 ${row.assignee || '执行人'}。`,
    positiveText: '确认触发',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (!isBackendMode()) {
        const plan = db.maintPlans.find(p => p.id === row.id);
        if (!plan || plan.status !== '启用') {
          message.warning('仅启用中的维保计划可以触发');
          return;
        }
        const created = generateDemoPm([plan]);
        if (!created) {
          message.warning('未匹配到可用资产（停用/维修中不触发），未生成工单');
          return;
        }
        message.success(`已触发「${row.name}」，生成 ${created} 条 PM 工单（演示数据仅存于当前会话）`);
        return;
      }
      try {
        const res = await triggerMaintPlan(row.id);
        const count = countTriggeredWorkOrders(res);
        message.success(`「${row.name}」已触发，PM 工单已生成${count ? ` ${count} 条` : ''}（已同步后台）`);
        await loadPlans();
      } catch {
        // 请求层已原样弹出后端错误，不在本地造工单
      }
    }
  });
}

/** 20261220-chenweihua：扫描到期后台端点未提供，演示态真实生成 PM 工单并返回条数 */
function scanDue(): void {
  if (isBackendMode()) {
    message.warning('扫描到期待后端批次 2 接入，当前请逐条手动触发');
    return;
  }
  const duePlans = db.maintPlans.filter(isPlanDue);
  if (!duePlans.length) {
    message.info('未发现到期计划（演示数据）');
    return;
  }
  const created = generateDemoPm(duePlans);
  if (!created) {
    message.warning('到期计划未匹配到可用资产（停用/维修中不触发），未生成工单');
    return;
  }
  message.success(`已扫描到期计划，生成 ${created} 条 PM 工单（演示数据仅存于当前会话）`);
}

defineExpose({ openCreate, scanDue });
</script>

<template>
  <div>
    <AsTable
      v-if="props.active"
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
      :actions="planActions"
      :action-labels="{ view: '触发', edit: '编辑' }"
      :page-size="10"
      empty-text="暂无维保计划"
      @view="trigger"
      @edit="openPlanEdit"
    />
    <MaintPlanModal v-model:show="planShow" :record="planSeed" @save="submitPlan" />
  </div>
</template>
