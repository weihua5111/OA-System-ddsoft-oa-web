<script setup lang="ts">
// 20261220-chenweihua：制造设备健康档案抽屉（台账属性 / 最新 OEE / 可靠性汇总 / 点检与维修记录 / 当前告警）。
// 依赖：naive-ui、cell.ts、mfg-demo。被依赖：mfg.vue。
// 约束：纯展示组件，不自行取数；档案缺省时展示「—」不编造，跳转页签通过 go-tab 交由页面处理。
import { computed } from 'vue';
import { type DataTableColumns } from 'naive-ui';
import {
  type EquipmentAlert,
  type EquipmentReliability,
  GRADE_TONE,
  type MfgEquipment,
  inspectNames,
  oeeGrade,
  pmDueState
} from '../demo/mfg-demo';
import type { Metric, OeeRecord, PmPlan } from '../demo/f1-types';
import { type TagTone, tagCell, twoLineCell } from './cell';

const props = defineProps<{
  show: boolean;
  equipment: MfgEquipment | null;
  oeeHistory: OeeRecord[];
  reliability: EquipmentReliability | null;
  metrics: Metric[];
  plans: PmPlan[];
  alerts: EquipmentAlert[];
  today: string;
}>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'goTab', tab: string): void;
}>();

const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});
const rowKeyId = (r: { id: string }): string => r.id;

const latest = computed<OeeRecord | null>(() => props.oeeHistory[0] ?? null);
const history = computed(() => props.oeeHistory.slice(0, 7));
const pct = (v: number): string => `${(v * 100).toFixed(1)}%`;

const oeeColumns: DataTableColumns<OeeRecord> = [
  { title: '日期', key: 'statDate', width: 94 },
  { title: '时间利用率', key: 'availability', width: 88, render: r => `${(r.availability * 100).toFixed(1)}%` },
  { title: '性能效率', key: 'performance', width: 80, render: r => `${(r.performance * 100).toFixed(1)}%` },
  { title: '合格率', key: 'quality', width: 74, render: r => `${(r.quality * 100).toFixed(1)}%` },
  {
    title: 'OEE',
    key: 'oee',
    width: 118,
    render: r => tagCell(`${(r.oee * 100).toFixed(1)}% · ${oeeGrade(r.oee)} 级`, GRADE_TONE[oeeGrade(r.oee)])
  }
];

const metricColumns: DataTableColumns<Metric> = [
  { title: '工单 / 时间', key: 'woId', width: 170, render: r => twoLineCell(r.woId, r.startTime) },
  { title: '故障类型', key: 'faultType', width: 120, render: r => r.faultType || '未分类' },
  {
    title: '维修类型',
    key: 'maintenanceType',
    width: 86,
    render: r => tagCell(r.maintenanceType ?? '—', r.maintenanceType === '预防维修' ? 'info' : 'default')
  },
  { title: '响应/修复(分)', key: 'responseMin', width: 104, render: r => `${r.responseMin} / ${r.repairMin}` },
  { title: '停机(分)', key: 'downtimeMin', width: 74 },
  { title: '换件', key: 'partsChanged', width: 54 },
  { title: '维修工', key: 'technician', width: 72, render: r => r.technician || '—' }
];

const planColumns: DataTableColumns<PmPlan> = [
  { title: '点检计划', key: 'planName', width: 180, render: r => twoLineCell(r.planName, r.planNo) },
  { title: '下次到期', key: 'nextDueDate', width: 96 },
  {
    title: '状态',
    key: 'status',
    width: 82,
    render: r => tagCell(pmDueState(r, props.today), pmDueTone(pmDueState(r, props.today)))
  },
  {
    title: '点检项',
    key: 'inspectItemIds',
    width: 180,
    ellipsis: { tooltip: true },
    render: r => inspectNames(r.inspectItemIds) || '—'
  }
];

function pmDueTone(state: string): TagTone {
  if (state === '逾期') return 'error';
  if (state === '临期') return 'warning';
  if (state === '停用') return 'default';
  return 'success';
}
function criticalityTone(c: string): TagTone {
  if (c === '关键') return 'error';
  return c === '重要' ? 'warning' : 'info';
}
function equipStatusTone(s: string): TagTone {
  if (s === '运行') return 'success';
  return s === '维修' ? 'error' : 'default';
}
</script>

<template>
  <NDrawer v-model:show="showProxy" :width="780" placement="right">
    <NDrawerContent :title="`设备健康档案 · ${equipment?.assetName ?? ''}`" closable>
      <template v-if="equipment">
        <div class="eq-head">
          <div>
            <div class="eq-name">{{ equipment.assetName }}</div>
            <div class="eq-id">{{ equipment.assetId }} · {{ equipment.line }} · {{ equipment.process }}</div>
          </div>
          <div class="eq-tags">
            <NTag size="small" :bordered="false" :type="criticalityTone(equipment.criticality)">
              {{ equipment.criticality }}设备
            </NTag>
            <NTag size="small" :bordered="false" :type="equipStatusTone(equipment.status)">
              {{ equipment.status }}
            </NTag>
          </div>
        </div>

        <div class="eq-kpis">
          <div class="eq-kpi">
            <span>最新 OEE</span>
            <b>{{ latest ? pct(latest.oee) : '—' }}</b>
            <em v-if="latest">目标 {{ (0.85 * 100).toFixed(0) }}% · {{ latest.statDate }}</em>
            <em v-else>暂无记录</em>
          </div>
          <div class="eq-kpi">
            <span>MTBF</span>
            <b>{{ reliability && reliability.count ? `${reliability.mtbf.toFixed(1)} h` : '—' }}</b>
            <em>目标 ≥ 12 h</em>
          </div>
          <div class="eq-kpi">
            <span>MTTR</span>
            <b>{{ reliability && reliability.count ? `${reliability.mttr.toFixed(2)} h` : '—' }}</b>
            <em>目标 ≤ 1.50 h</em>
          </div>
          <div class="eq-kpi">
            <span>设备可用率</span>
            <b>{{ reliability ? pct(reliability.availability) : '—' }}</b>
            <em>目标 ≥ 95%</em>
          </div>
        </div>

        <div class="sub-section">台账属性</div>
        <NDescriptions :column="3" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="制造车间">{{ equipment.workshop }}</NDescriptionsItem>
          <NDescriptionsItem label="所属产线">{{ equipment.line }}</NDescriptionsItem>
          <NDescriptionsItem label="关键工序">{{ equipment.process }}</NDescriptionsItem>
          <NDescriptionsItem label="厂商">{{ equipment.vendor }}</NDescriptionsItem>
          <NDescriptionsItem label="型号">{{ equipment.model }}</NDescriptionsItem>
          <NDescriptionsItem label="额定产能">{{ equipment.ratedCph }} 件/h</NDescriptionsItem>
          <NDescriptionsItem label="设备负责人">{{ equipment.owner }}</NDescriptionsItem>
          <NDescriptionsItem label="点检班组">{{ equipment.team }}</NDescriptionsItem>
          <NDescriptionsItem label="投用日期">{{ equipment.commissionDate }}</NDescriptionsItem>
        </NDescriptions>

        <template v-if="alerts.length">
          <div class="sub-section">当前告警（{{ alerts.length }}）</div>
          <div class="alert-list">
            <div v-for="(a, i) in alerts" :key="i" class="alert-item" :class="`is-${a.level}`">
              <span class="alert-dot" />
              <span>{{ a.text }}</span>
            </div>
          </div>
        </template>

        <div class="sub-section">
          <span>OEE 历史（近 {{ history.length }} 条）</span>
          <NButton size="tiny" type="primary" secondary @click="emit('goTab', 'oee')">查看 OEE 分析</NButton>
        </div>
        <NDataTable
          v-if="history.length"
          size="small"
          :bordered="false"
          :columns="oeeColumns"
          :data="history"
          :row-key="rowKeyId"
          :max-height="220"
        />
        <NEmpty v-else size="small" description="该设备暂无 OEE 记录" class="pad-empty" />

        <div class="sub-section">
          <span>可靠性汇总</span>
          <span v-if="reliability && reliability.count" class="sub-note">
            故障单 {{ reliability.count }} 单 · 总停机 {{ reliability.downtime }} 分 · 更换备件
            {{ reliability.parts }} 件
          </span>
          <NButton size="tiny" type="primary" secondary @click="emit('goTab', 'reliability')">查看维修记录</NButton>
        </div>
        <NDataTable
          v-if="metrics.length"
          size="small"
          :bordered="false"
          :columns="metricColumns"
          :data="metrics"
          :row-key="rowKeyId"
          :max-height="240"
        />
        <NEmpty v-else size="small" description="该设备暂无维修工时记录" class="pad-empty" />

        <div class="sub-section">
          <span>点检定修计划（{{ plans.length }}）</span>
          <NButton size="tiny" type="primary" secondary @click="emit('goTab', 'pm')">查看点检定修</NButton>
        </div>
        <NDataTable
          v-if="plans.length"
          size="small"
          :bordered="false"
          :columns="planColumns"
          :data="plans"
          :row-key="rowKeyId"
          :max-height="200"
        />
        <NEmpty v-else size="small" description="该设备暂无点检计划" class="pad-empty" />
      </template>
      <NEmpty v-else size="small" description="未找到设备台账档案" class="pad-empty" />
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.eq-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}
.eq-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}
.eq-id {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.eq-tags {
  display: inline-flex;
  gap: 6px;
}
.eq-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 4px;
}
.eq-kpi {
  padding: 10px 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}
.eq-kpi span {
  display: block;
  font-size: 11px;
  color: var(--text-3);
}
.eq-kpi b {
  display: block;
  margin-top: 4px;
  font-size: 19px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.eq-kpi em {
  display: block;
  margin-top: 3px;
  font-size: 11px;
  font-style: normal;
  color: var(--text-3);
}
.sub-section {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 18px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
}
.sub-note {
  margin-right: auto;
  font-size: 12px;
  font-weight: 400;
  color: var(--text-3);
}
.alert-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.alert-item {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 7px 10px;
  font-size: 12.5px;
  color: var(--text-1);
  background: var(--hover-bg-color);
  border-left: 3px solid rgb(var(--info-color));
  border-radius: 4px;
}
.alert-item.is-error {
  border-left-color: rgb(var(--error-color));
}
.alert-item.is-warning {
  border-left-color: rgb(var(--warning-color));
}
.alert-dot {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  background: rgb(var(--info-color));
  border-radius: 50%;
}
.alert-item.is-error .alert-dot {
  background: rgb(var(--error-color));
}
.alert-item.is-warning .alert-dot {
  background: rgb(var(--warning-color));
}
.pad-empty {
  padding: 18px 0;
}
:deep(.n-data-table) {
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
}
:deep(.n-data-table .n-data-table-td) {
  white-space: nowrap;
}
:deep(.cell-two) {
  display: inline-flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
:deep(.cell-main) {
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
:deep(.cell-sub) {
  overflow: hidden;
  font-size: 11.5px;
  color: var(--text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}
@media (max-width: 900px) {
  .eq-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
