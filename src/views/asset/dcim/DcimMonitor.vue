<script setup lang="ts">
// 动环监控：动环监测点台账（温湿度/漏水/烟感/门禁/UPS/电池/空调/配电/PDU）CRUD，数值由采集接入或人工登记。
// 依赖：@/service/api/asset（dcimMonitor*）、use-dcim-data、DcimFormModal、AsKpi/AsPanel。
// 约束：无采集源的点位只显示登记值并标明来源，不伪造实时曲线；写操作后只重载 monitor 域。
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
  useDialog,
  useMessage
} from 'naive-ui';
import { dcimMonitorCreate, dcimMonitorRemove, dcimMonitorUpdate } from '@/service/api/asset';
import type { DcimMonitorPointVO } from '@/types/api/asset';
import AsChart from '../components/AsChart.vue';
import AsKpi from '../components/AsKpi.vue';
import AsPanel from '../components/AsPanel.vue';
import { useDcimMonitorCharts } from './dcim-monitor-charts';
import DcimFormModal from './DcimFormModal.vue';
import { type FormField, MONITOR_STATUS_OPTIONS, MONITOR_STATUS_TONE, MONITOR_TYPE_OPTIONS } from './dcim-model';
import { blockDcimDemoWrite, dcimState, deviceName, reloadScope } from './use-dcim-data';
import { exportCsv, exportStamp } from './dcim-export';

defineOptions({ name: 'DcimMonitor' });

const { statusOption, typeOption, valueOption } = useDcimMonitorCharts();

const message = useMessage();
const dialog = useDialog();

const filters = reactive({ keyword: '', type: '', status: '' });
const viewMode = ref<'table' | 'group'>('table');

const rows = computed(() => {
  const kw = filters.keyword.trim().toLowerCase();
  return dcimState.monitorPoints.filter(p => {
    if (filters.type && p.type !== filters.type) return false;
    if (filters.status && p.status !== filters.status) return false;
    if (!kw) return true;
    return [p.pointName, p.type, p.integrationSource, p.threshold, p.value, deviceName(p.deviceId)]
      .filter(Boolean)
      .some(v => String(v).toLowerCase().includes(kw));
  });
});

const stats = computed(() => {
  const list = dcimState.monitorPoints;
  return {
    total: list.length,
    normal: list.filter(p => p.status === '正常').length,
    alarm: list.filter(p => p.status === '告警').length,
    offline: list.filter(p => !p.status || p.status === '离线').length
  };
});

/** 三级告警概览：与告警中心同源，按等级聚合未关闭告警 */
const alertLevels = computed(() => {
  const open = dcimState.alerts.filter(a => a.status !== '已关闭' && a.status !== '已归档');
  const levelOf = (a: (typeof open)[number]): string => {
    const lv = String(a.level || '');
    if (/紧急|严重|critical/i.test(lv)) return '紧急';
    if (/重要|major|高/i.test(lv)) return '重要';
    return '一般';
  };
  return {
    critical: open.filter(a => levelOf(a) === '紧急').length,
    major: open.filter(a => levelOf(a) === '重要').length,
    minor: open.filter(a => levelOf(a) === '一般').length
  };
});

/** 按设备类型分组的点位分组（用于分组视图，覆盖 UPS/空调/温湿度/浸水/烟感/配电等） */
const typeGroups = computed(() => {
  const map = new Map<string, typeof dcimState.monitorPoints>();
  for (const p of dcimState.monitorPoints) {
    const key = p.type || '其他';
    map.set(key, [...(map.get(key) ?? []), p]);
  }
  return [...map.entries()]
    .map(([type, points]) => ({ type, points, alarm: points.filter(p => p.status === '告警').length }))
    .sort((a, b) => b.points.length - a.points.length);
});

/** 点表导出：全字段 + 来源标注列，明确真实采集/登记/演示，不伪造实时值 */
function exportPointTable(): void {
  if (!dcimState.monitorPoints.length) {
    message.warning('当前无可导出的监测点');
    return;
  }
  const headers = ['点位ID', '点位名称', '类型', '关联设备', '登记值', '阈值', '状态', '数据来源', '是否演示'];
  const exportRows = dcimState.monitorPoints.map(p => [
    p.id,
    p.pointName,
    p.type,
    deviceName(p.deviceId || ''),
    p.value,
    p.threshold,
    p.status,
    p.integrationSource || '未接入采集',
    p.isDemo ? '演示' : '真实'
  ]);
  exportCsv(exportStamp('DCIM动环点表'), headers, exportRows);
  message.success(`已导出 ${exportRows.length} 个监测点`);
}

function tag(text: string | undefined, tone: any): ReturnType<typeof h> {
  return h(NTag, { size: 'small', bordered: false, type: tone || 'default' }, { default: () => text || '—' });
}

const editor = reactive<{ show: boolean; mode: 'add' | 'edit'; saving: boolean; id: string }>({
  show: false,
  mode: 'add',
  saving: false,
  id: ''
});
const formModel = ref<Record<string, any>>({});

const fields = computed<FormField[]>(() => [
  { key: 'pointName', label: '监测点名称', required: true, placeholder: '如：A 区 1 排温度' },
  { key: 'type', label: '类型', type: 'select', required: true, options: MONITOR_TYPE_OPTIONS },
  { key: 'status', label: '状态', type: 'select', required: true, options: MONITOR_STATUS_OPTIONS },
  { key: 'value', label: '当前值', placeholder: '如：24.6 ℃' },
  { key: 'threshold', label: '阈值', placeholder: '如：18~27 ℃' },
  { key: 'integrationSource', label: '数据来源', placeholder: '采集器/网关名称，如：动环网关-01' },
  {
    key: 'deviceId',
    label: '关联设备',
    type: 'select',
    options: dcimState.devices.map(d => ({ label: `${d.name || '设备'}（${d.code || d.id}）`, value: d.id || '' }))
  }
]);

function openEditor(mode: 'add' | 'edit', row?: DcimMonitorPointVO): void {
  editor.mode = mode;
  editor.id = row?.id || '';
  formModel.value = {
    pointName: row?.pointName || '',
    type: row?.type || '温湿度',
    status: row?.status || '正常',
    value: row?.value || '',
    threshold: row?.threshold || '',
    integrationSource: row?.integrationSource || '',
    deviceId: row?.deviceId || null
  };
  editor.show = true;
}

async function submit(payload: Record<string, any>): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  editor.saving = true;
  try {
    const dto = {
      pointName: payload.pointName,
      type: payload.type,
      status: payload.status,
      value: payload.value || '',
      threshold: payload.threshold || '',
      integrationSource: payload.integrationSource || '',
      deviceId: payload.deviceId || undefined,
      isDemo: false
    };
    if (editor.mode === 'add') await dcimMonitorCreate(dto);
    else await dcimMonitorUpdate(editor.id, dto);
    message.success(editor.mode === 'add' ? '监测点已新增' : '监测点已保存');
    editor.show = false;
    await reloadScope('monitor');
  } catch {
    // 请求层已提示
  } finally {
    editor.saving = false;
  }
}

function confirmRemove(row: DcimMonitorPointVO): void {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  dialog.warning({
    title: '删除监测点',
    content: `确认删除监测点「${row.pointName}」？`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await dcimMonitorRemove(row.id || '');
        message.success('监测点已删除');
        await reloadScope('monitor');
      } catch {
        // 请求层已提示
      }
    }
  });
}

const columns: DataTableColumns<DcimMonitorPointVO> = [
  {
    title: '监测点',
    key: 'pointName',
    minWidth: 180,
    render: (r: DcimMonitorPointVO) =>
      h('div', {}, [
        h('div', { class: 'cell-title' }, r.pointName || '未命名监测点'),
        h('div', { class: 'cell-sub' }, r.integrationSource ? `来源：${r.integrationSource}` : '来源：未接入采集')
      ])
  },
  { title: '类型', key: 'type', width: 100, render: (r: DcimMonitorPointVO) => r.type || '—' },
  {
    title: '关联设备',
    key: 'deviceId',
    width: 160,
    ellipsis: { tooltip: true },
    render: (r: DcimMonitorPointVO) => deviceName(r.deviceId)
  },
  { title: '当前值', key: 'value', width: 110, render: (r: DcimMonitorPointVO) => r.value || '—' },
  { title: '阈值', key: 'threshold', width: 120, render: (r: DcimMonitorPointVO) => r.threshold || '—' },
  {
    title: '状态',
    key: 'status',
    width: 88,
    render: (r: DcimMonitorPointVO) => tag(r.status || '离线', MONITOR_STATUS_TONE[r.status || ''])
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: (r: DcimMonitorPointVO) =>
      h(
        NSpace,
        { size: 4 },
        {
          default: () => [
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEditor('edit', r) },
              { default: () => '编辑' }
            ),
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'error', onClick: () => confirmRemove(r) },
              { default: () => '删除' }
            )
          ]
        }
      )
  }
];
</script>

<template>
  <div class="dcim-domain">
    <div class="kpi-row">
      <AsKpi label="监测点总数" :value="stats.total" icon="mdi:gauge" tone="primary" sub="动环/设备监测点" />
      <AsKpi label="正常" :value="stats.normal" icon="mdi:check-circle-outline" tone="success" sub="状态为正常" />
      <AsKpi label="告警" :value="stats.alarm" icon="mdi:alert-outline" tone="danger" sub="需在告警中心闭环" />
      <AsKpi
        label="离线 / 未接入"
        :value="stats.offline"
        icon="mdi:lan-disconnect"
        tone="default"
        sub="无有效采集状态"
      />
    </div>

    <div class="dcim-alert-levels">
      <span class="level-title">实时告警概览</span>
      <span class="level-item level-critical">
        紧急
        <b>{{ alertLevels.critical }}</b>
      </span>
      <span class="level-item level-major">
        重要
        <b>{{ alertLevels.major }}</b>
      </span>
      <span class="level-item level-minor">
        一般
        <b>{{ alertLevels.minor }}</b>
      </span>
      <span class="level-note">来源：告警中心未关闭告警 · 与点位台账同源</span>
    </div>

    <div class="pro-grid">
      <AsPanel title="点位状态分布" extra="正常 / 告警 / 离线">
        <AsChart v-if="dcimState.monitorPoints.length" :option="statusOption" :height="210" />
        <NEmpty v-else size="small" description="暂无监测点数据" />
      </AsPanel>
      <AsPanel title="监测类型分布" extra="按点位类型统计">
        <AsChart v-if="dcimState.monitorPoints.length" :option="typeOption" :height="210" />
        <NEmpty v-else size="small" description="暂无监测点数据" />
      </AsPanel>
      <AsPanel title="登记值快照" extra="名称含单位 · 不同单位不横向比较 · 非实时曲线">
        <AsChart v-if="dcimState.monitorPoints.some(p => p.value)" :option="valueOption" :height="210" />
        <NEmpty v-else size="small" description="暂无可解析的登记数值" />
      </AsPanel>
    </div>

    <AsPanel title="动环监测点" :extra="`共 ${rows.length} 个 · 数值来源：采集接入或人工登记`">
      <template #extra>
        <div class="toolbar">
          <NInput
            v-model:value="filters.keyword"
            size="small"
            placeholder="搜索名称 / 来源 / 设备"
            clearable
            class="dcim-w-220"
          />
          <NSelect
            v-model:value="filters.type"
            size="small"
            :options="MONITOR_TYPE_OPTIONS"
            placeholder="类型"
            clearable
            class="dcim-w-120"
          />
          <NSelect
            v-model:value="filters.status"
            size="small"
            :options="MONITOR_STATUS_OPTIONS"
            placeholder="状态"
            clearable
            class="dcim-w-110"
          />
          <NButton size="small" :type="viewMode === 'table' ? 'primary' : 'default'" @click="viewMode = 'table'">
            台账
          </NButton>
          <NButton size="small" :type="viewMode === 'group' ? 'primary' : 'default'" @click="viewMode = 'group'">
            按类型
          </NButton>
          <NButton size="small" @click="exportPointTable">导出点表</NButton>
          <NButton size="small" type="primary" @click="openEditor('add')">＋ 新增监测点</NButton>
        </div>
      </template>
      <NDataTable
        v-if="viewMode === 'table' && rows.length"
        :columns="columns"
        :data="rows"
        :row-key="(r: DcimMonitorPointVO) => r.id || ''"
        :pagination="{ pageSize: 10, showSizePicker: true, pageSizes: [10, 20, 50] }"
        :scroll-x="1050"
        size="small"
        striped
      />
      <div v-else-if="viewMode === 'group' && rows.length" class="monitor-groups">
        <div v-for="group in typeGroups" :key="group.type" class="monitor-group">
          <div class="monitor-group-head">
            <b>{{ group.type }}</b>
            <span>{{ group.points.length }} 点</span>
            <span v-if="group.alarm" class="group-alarm">{{ group.alarm }} 告警</span>
          </div>
          <div class="monitor-group-body">
            <div v-for="p in group.points" :key="p.id" class="monitor-point">
              <span class="point-name">{{ p.pointName || '未命名' }}</span>
              <span class="point-value">{{ p.value || '未采集' }}</span>
              <span class="point-status" :class="p.status === '告警' ? 'is-alarm' : ''">{{ p.status || '离线' }}</span>
            </div>
          </div>
        </div>
      </div>
      <NEmpty
        v-else-if="!rows.length"
        description="暂无监测点。接入动环采集后由采集器写入，或点击「新增监测点」初始登记"
      >
        <template #extra>
          <NButton size="small" type="primary" @click="openEditor('add')">新增监测点</NButton>
        </template>
      </NEmpty>
    </AsPanel>

    <DcimFormModal
      v-model:show="editor.show"
      :title="editor.mode === 'add' ? '新增监测点' : '编辑监测点'"
      :fields="fields"
      :model="formModel"
      :saving="editor.saving"
      width="700px"
      @submit="submit"
    />
  </div>
</template>

<style scoped>
.dcim-w-220 {
  width: 220px;
}
.dcim-w-120 {
  width: 120px;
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
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
}

:deep(.cell-title) {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

:deep(.cell-sub) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--text-3);
}

.dcim-alert-levels {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  padding: 12px 16px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
  background: var(--surface-bg-color);
}
.level-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.level-item {
  font-size: 12px;
  color: var(--text-2);
}
.level-item b {
  margin-left: 4px;
  font-size: 15px;
}
.level-critical b {
  color: rgb(var(--error-color));
}
.level-major b {
  color: rgb(var(--warning-color));
}
.level-minor b {
  color: rgb(var(--info-color));
}
.level-note {
  margin-left: auto;
  font-size: 11px;
  color: var(--text-3);
}
.monitor-groups {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
}
.monitor-group {
  border: 1px solid var(--line-color);
  border-radius: 6px;
  overflow: hidden;
}
.monitor-group-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--fill-1);
  font-size: 13px;
  color: var(--text-1);
}
.monitor-group-head span {
  font-size: 11px;
  color: var(--text-3);
}
.group-alarm {
  margin-left: auto;
  color: rgb(var(--error-color)) !important;
}
.monitor-group-body {
  padding: 4px 12px 10px;
}
.monitor-point {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  font-size: 12px;
  border-bottom: 1px solid var(--line-color);
}
.monitor-point:last-child {
  border-bottom: none;
}
.point-name {
  flex: 1;
  color: var(--text-2);
}
.point-value {
  color: var(--text-1);
  font-weight: 500;
}
.point-status {
  min-width: 40px;
  text-align: right;
  color: var(--text-3);
}
.point-status.is-alarm {
  color: rgb(var(--error-color));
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
