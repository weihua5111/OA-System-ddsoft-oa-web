<script setup lang="ts">
// 告警中心：告警工作台（确认 / 派单 / 关闭全闭环）+ 告警登记，全部读写真实后端 fe_dcim_alert_event。
// 依赖：@/service/api/asset（dcimAlert*）、use-dcim-data、DcimFormModal、AsKpi/AsPanel。
// 约束：没有采集器时不生成任何假告警；动环/监控告警由集成写入或人工登记，处理后只重载 monitor 域。
import { computed, h, reactive, ref } from 'vue';
import {
  type DataTableColumns,
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import { dcimAlertAssign, dcimAlertClose, dcimAlertConfirm, dcimAlertCreate } from '@/service/api/asset';
import type { DcimAlertEventVO } from '@/types/api/asset';
import AsChart from '../components/AsChart.vue';
import AsKpi from '../components/AsKpi.vue';
import AsPanel from '../components/AsPanel.vue';
import { useDcimAlertCharts } from './dcim-alert-charts';
import DcimFormModal from './DcimFormModal.vue';
import {
  ALERT_LEVEL_OPTIONS,
  ALERT_LEVEL_TONE,
  ALERT_STATUS_OPTIONS,
  ALERT_STATUS_TONE,
  type FormField,
  nowDateTime,
  shortText
} from './dcim-model';
import { blockDcimDemoWrite, dcimState, reloadScope } from './use-dcim-data';

// 定位载荷走集成方契约：{ tab, focus, severity }，由 index.vue 写入 URL query 并驱动 3D focusDevice。
const emit = defineEmits<{
  (e: 'go', payload: { tab: 'room3d'; focus?: string; severity?: string } | string): void;
}>();

defineOptions({ name: 'DcimAlerts' });

const message = useMessage();
const { trendOption, levelOption } = useDcimAlertCharts(computed(() => dcimState.alerts));

const filters = reactive({ keyword: '', status: '', level: '' });

/** 告警没有设备主键字段，按 pointId 关联监测点解析；解析不到不猜设备 */
function deviceIdOf(row: DcimAlertEventVO): string {
  const point = dcimState.monitorPoints.find(p => p.id === row.pointId);
  return point?.deviceId || '';
}

function locateAlert(row: DcimAlertEventVO): void {
  const focus = deviceIdOf(row);
  if (!focus) message.warning('该告警未关联具体设备，已切换 3D 机房，请按监测点名称人工定位');
  emit('go', { tab: 'room3d', focus: focus || undefined, severity: row.level || undefined });
}

/** 演示态写操作只本地提示，绝不伪装成真实下发 */
function demoGuard(action: string): boolean {
  return blockDcimDemoWrite(() => message.warning(`${action}：演示操作未下发真实设备（静态演示数据）`));
}

function pointName(pointId?: string): string {
  if (!pointId) return '—';
  return dcimState.monitorPoints.find(p => p.id === pointId)?.pointName || pointId;
}

const rows = computed(() => {
  const kw = filters.keyword.trim().toLowerCase();
  return dcimState.alerts.filter(a => {
    if (filters.status && a.status !== filters.status) return false;
    if (filters.level && a.level !== filters.level) return false;
    if (!kw) return true;
    return [a.alertNo, a.message, a.assignee, pointName(a.pointId)]
      .filter(Boolean)
      .some(v => String(v).toLowerCase().includes(kw));
  });
});

const stats = computed(() => {
  const list = dcimState.alerts;
  const active = list.filter(a => a.status !== '已关闭');
  return {
    active: active.length,
    unconfirmed: active.filter(a => !a.status || a.status === '未确认').length,
    handling: active.filter(a => a.status === '已确认' || a.status === '已派单').length,
    closed: list.filter(a => a.status === '已关闭').length
  };
});

function tag(text: string | undefined, tone: any): ReturnType<typeof h> {
  return h(NTag, { size: 'small', bordered: false, type: tone || 'default' }, { default: () => text || '—' });
}

async function confirmAlert(row: DcimAlertEventVO): Promise<void> {
  if (demoGuard('告警确认')) return;
  try {
    await dcimAlertConfirm(row.id || '');
    message.success('告警已确认');
    await reloadScope('monitor');
  } catch {
    // 请求层已提示
  }
}

const action = reactive<{
  show: boolean;
  kind: 'assign' | 'close';
  id: string;
  saving: boolean;
  model: Record<string, any>;
}>({
  show: false,
  kind: 'assign',
  id: '',
  saving: false,
  model: {}
});

const actionFields = computed<FormField[]>(() =>
  action.kind === 'assign'
    ? [{ key: 'assignee', label: '处理人', required: true, span: 2 }]
    : [
        {
          key: 'closeRemark',
          label: '关闭说明',
          type: 'textarea',
          required: true,
          span: 2,
          placeholder: '故障原因 / 处理过程 / 验证结果'
        }
      ]
);

function openAction(kind: 'assign' | 'close', row: DcimAlertEventVO): void {
  action.kind = kind;
  action.id = row.id || '';
  action.model = kind === 'assign' ? { assignee: row.assignee || '' } : { closeRemark: '' };
  action.show = true;
}

async function submitAction(payload: Record<string, any>): Promise<void> {
  if (demoGuard(action.kind === 'assign' ? '告警派单' : '告警关闭')) return;
  action.saving = true;
  try {
    if (action.kind === 'assign') await dcimAlertAssign(action.id, { assignee: payload.assignee });
    else await dcimAlertClose(action.id, { closeRemark: payload.closeRemark });
    message.success(action.kind === 'assign' ? '告警已派单' : '告警已关闭');
    action.show = false;
    await reloadScope('monitor');
  } catch {
    // 请求层已提示
  } finally {
    action.saving = false;
  }
}

const create = reactive({ show: false, saving: false });
const createModel = ref<Record<string, any>>({});
const createFields = computed<FormField[]>(() => [
  { key: 'alertNo', label: '告警编号', required: true, placeholder: '如：ALT-20261220-001' },
  { key: 'level', label: '告警级别', type: 'select', required: true, options: ALERT_LEVEL_OPTIONS },
  {
    key: 'pointId',
    label: '关联监测点',
    type: 'select',
    options: dcimState.monitorPoints.map(p => ({
      label: `${p.pointName || '监测点'}（${p.type || '—'}）`,
      value: p.id || ''
    }))
  },
  { key: 'triggerTime', label: '触发时间', type: 'datetime' },
  { key: 'message', label: '告警内容', type: 'textarea', required: true, span: 2 },
  { key: 'assignee', label: '处理人' }
]);

function openCreate(): void {
  createModel.value = {
    alertNo: '',
    level: '重要',
    pointId: null,
    triggerTime: nowDateTime(),
    message: '',
    assignee: ''
  };
  create.show = true;
}

async function submitCreate(payload: Record<string, any>): Promise<void> {
  if (demoGuard('告警登记')) return;
  create.saving = true;
  try {
    await dcimAlertCreate({
      alertNo: payload.alertNo,
      level: payload.level,
      pointId: payload.pointId || undefined,
      triggerTime: payload.triggerTime || nowDateTime(),
      message: payload.message,
      status: '未确认',
      assignee: payload.assignee || undefined
    });
    message.success('告警已登记');
    create.show = false;
    await reloadScope('monitor');
  } catch {
    // 请求层已提示
  } finally {
    create.saving = false;
  }
}

const columns: DataTableColumns<DcimAlertEventVO> = [
  { title: '告警编号', key: 'alertNo', width: 165, render: (r: DcimAlertEventVO) => r.alertNo || '—' },
  {
    title: '级别',
    key: 'level',
    width: 78,
    render: (r: DcimAlertEventVO) => tag(r.level || '—', ALERT_LEVEL_TONE[r.level || ''])
  },
  {
    title: '告警内容',
    key: 'message',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: (r: DcimAlertEventVO) => r.message || '—'
  },
  {
    title: '监测点',
    key: 'pointId',
    width: 140,
    ellipsis: { tooltip: true },
    render: (r: DcimAlertEventVO) => pointName(r.pointId)
  },
  { title: '触发时间', key: 'triggerTime', width: 165, render: (r: DcimAlertEventVO) => r.triggerTime || '—' },
  {
    title: '状态',
    key: 'status',
    width: 88,
    render: (r: DcimAlertEventVO) => tag(r.status || '未确认', ALERT_STATUS_TONE[r.status || ''])
  },
  { title: '处理人', key: 'assignee', width: 90, render: (r: DcimAlertEventVO) => r.assignee || '—' },
  {
    title: '关闭说明',
    key: 'closeRemark',
    width: 160,
    ellipsis: { tooltip: true },
    render: (r: DcimAlertEventVO) => shortText(r.closeRemark, 20)
  },
  {
    title: '操作',
    key: 'actions',
    width: 260,
    fixed: 'right',
    render: (r: DcimAlertEventVO) => {
      const buttons = [
        h(
          NButton,
          { size: 'tiny', quaternary: true, type: 'primary', onClick: () => locateAlert(r) },
          { default: () => '定位' }
        )
      ];
      if (r.status === '已关闭') return h(NSpace, { size: 4 }, { default: () => buttons });
      if (!r.status || r.status === '未确认') {
        buttons.push(
          h(
            NButton,
            { size: 'tiny', quaternary: true, type: 'primary', onClick: () => confirmAlert(r) },
            { default: () => '确认' }
          )
        );
      }
      if (r.status !== '已派单') {
        buttons.push(
          h(
            NButton,
            { size: 'tiny', quaternary: true, onClick: () => openAction('assign', r) },
            { default: () => '派单' }
          )
        );
      }
      buttons.push(
        h(
          NButton,
          { size: 'tiny', quaternary: true, type: 'error', onClick: () => openAction('close', r) },
          { default: () => '关闭' }
        )
      );
      return h(NSpace, { size: 4 }, { default: () => buttons });
    }
  }
];
</script>

<template>
  <div class="dcim-domain">
    <div class="kpi-row">
      <AsKpi
        label="活动告警"
        :value="stats.active"
        icon="mdi:alert-circle-outline"
        tone="danger"
        sub="未关闭告警总数"
      />
      <AsKpi
        label="待确认"
        :value="stats.unconfirmed"
        icon="mdi:bell-ring-outline"
        tone="warning"
        sub="未确认的新告警"
      />
      <AsKpi label="处理中" :value="stats.handling" icon="mdi:progress-wrench" tone="info" sub="已确认或已派单" />
      <AsKpi
        label="已关闭"
        :value="stats.closed"
        icon="mdi:check-decagram-outline"
        tone="success"
        sub="已填写关闭说明"
      />
    </div>

    <div class="pro-grid">
      <AsPanel title="告警趋势" extra="按触发日期聚合 · 登记口径">
        <AsChart v-if="dcimState.alerts.length" :option="trendOption" :height="220" />
        <NEmpty v-else size="small" description="暂无告警记录" />
      </AsPanel>
      <AsPanel title="告警级别分布" extra="全部告警 · 含已关闭">
        <AsChart v-if="dcimState.alerts.length" :option="levelOption" :height="220" />
        <NEmpty v-else size="small" description="暂无告警记录" />
      </AsPanel>
    </div>

    <AsPanel title="告警工作台" :extra="`当前筛选 ${rows.length} 条`">
      <template #extra>
        <div class="toolbar">
          <NInput
            v-model:value="filters.keyword"
            size="small"
            placeholder="搜索编号 / 内容 / 监测点"
            clearable
            class="dcim-w-230"
          />
          <NSelect
            v-model:value="filters.level"
            size="small"
            :options="ALERT_LEVEL_OPTIONS"
            placeholder="级别"
            clearable
            class="dcim-w-110"
          />
          <NSelect
            v-model:value="filters.status"
            size="small"
            :options="ALERT_STATUS_OPTIONS"
            placeholder="状态"
            clearable
            class="dcim-w-110"
          />
          <NButton size="small" type="primary" @click="openCreate">＋ 登记告警</NButton>
        </div>
      </template>
      <NDataTable
        v-if="rows.length"
        :columns="columns"
        :data="rows"
        :row-key="(r: DcimAlertEventVO) => r.id || ''"
        :pagination="{ pageSize: 10, showSizePicker: true, pageSizes: [10, 20, 50] }"
        :scroll-x="1300"
        size="small"
        striped
      />
      <NEmpty v-else description="当前没有符合条件的告警">
        <template #extra>
          <NButton size="small" @click="openCreate">登记一条告警</NButton>
        </template>
      </NEmpty>
    </AsPanel>

    <DcimFormModal
      v-model:show="create.show"
      title="登记告警"
      :fields="createFields"
      :model="createModel"
      :saving="create.saving"
      width="660px"
      @submit="submitCreate"
    />

    <DcimFormModal
      v-model:show="action.show"
      :title="action.kind === 'assign' ? '告警派单' : '关闭告警'"
      :fields="actionFields"
      :model="action.model"
      :saving="action.saving"
      width="520px"
      @submit="submitAction"
    />
  </div>
</template>

<style scoped>
.dcim-w-230 {
  width: 230px;
}
.dcim-w-110 {
  width: 110px;
}
.dcim-domain {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.kpi-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.pro-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
}

.done-text {
  font-size: 12px;
  color: var(--text-3);
}

@media (max-width: 1180px) {
  .kpi-row,
  .pro-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .kpi-row,
  .pro-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
