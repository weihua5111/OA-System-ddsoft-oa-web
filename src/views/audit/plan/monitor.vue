<script setup lang="ts">
// 20261225-chenweihua：FE-W02-07 计划执行监控。
// 完成率 / 工时偏差 KPI，条目进度条、计划 vs 实际工时与偏差率，红 / 黄分级预警清单。
import { defineOptions, h, onMounted, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import GapBReadonlyBadge from '../components/gap/gapB-ReadonlyBadge.vue';
import { planningApi } from '../api/planning-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import type { MonitorRow, MonitorSummary } from '../demo/ext/planning-ext';

defineOptions({ name: 'AuditPlanMonitor' });

const STATUS_MAP: Record<string, string> = { NOT_STARTED: '未启动', IN_PROGRESS: '进行中', DONE: '已完成' };
const LEVEL_MAP: Record<string, string> = { RED: '红色预警', YELLOW: '黄色预警', OK: '正常' };

function levelTagType(l: string): 'error' | 'warning' | 'success' {
  if (l === 'RED') return 'error';
  if (l === 'YELLOW') return 'warning';
  return 'success';
}

const loading = ref(false);
const err = ref('');
const rows = ref<MonitorRow[]>([]);
const summary = ref<MonitorSummary>({
  total: 0,
  done: 0,
  inProgress: 0,
  completionRate: 0,
  planHours: 0,
  actualHours: 0,
  warn: 0,
  red: 0
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [r, s] = await Promise.all([planningApi.monitor.rows(), planningApi.monitor.summary()]);
    rows.value = r;
    summary.value = s;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function exportCsv(): void {
  if (!rows.value.length) {
    toastError('暂无监控数据可导出');
    return;
  }
  downloadCsv(
    '计划执行监控导出.csv',
    [
      '所属计划',
      '审计对象',
      '项目类型',
      '进度(%)',
      '计划工时',
      '实际工时',
      '偏差工时',
      '偏差率(%)',
      '状态',
      '预警级别'
    ],
    rows.value.map(r => [
      r.planName,
      r.objectName,
      r.projectType,
      r.progress,
      r.planHours,
      r.actualHours,
      r.deviationHours,
      r.deviationRate,
      STATUS_MAP[r.status] || r.status,
      LEVEL_MAP[r.level] || r.level
    ])
  );
  toastOk(`已导出 ${rows.value.length} 条监控明细（CSV）`);
}

const columns = [
  {
    title: '所属计划',
    key: 'planName',
    width: 220,
    render: (r: MonitorRow) => h('span', { class: 'plan-name' }, r.planName)
  },
  { title: '审计对象', key: 'objectName', minWidth: 140 },
  { title: '项目类型', key: 'projectType', width: 100 },
  {
    title: '进度',
    key: 'progress',
    width: 150,
    render: (r: MonitorRow) =>
      h('div', { class: 'progress' }, [
        h('span', { class: 'progress-track' }, [
          h('span', { class: 'progress-fill', style: { width: `${r.progress}%` } })
        ]),
        h('span', { class: 'progress-val' }, `${r.progress}%`)
      ])
  },
  {
    title: '计划工时',
    key: 'planHours',
    width: 90,
    render: (r: MonitorRow) => h('span', { class: 'num' }, String(r.planHours))
  },
  {
    title: '实际工时',
    key: 'actualHours',
    width: 90,
    render: (r: MonitorRow) => h('span', { class: 'num' }, String(r.actualHours))
  },
  {
    title: '偏差工时',
    key: 'deviationHours',
    width: 100,
    render: (r: MonitorRow) =>
      h(
        'span',
        { class: ['num', { over: r.deviationHours > 0 }] },
        r.deviationHours > 0 ? `+${r.deviationHours}` : String(r.deviationHours)
      )
  },
  {
    title: '偏差率',
    key: 'deviationRate',
    width: 90,
    render: (r: MonitorRow) => h('span', { class: ['num', { over: r.deviationRate >= 20 }] }, `${r.deviationRate}%`)
  },
  { title: '状态', key: 'status', width: 100, render: (r: MonitorRow) => STATUS_MAP[r.status] || r.status },
  {
    title: '级别',
    key: 'level',
    width: 100,
    render: (r: MonitorRow) =>
      h(NTag, { size: 'tiny', bordered: false, type: levelTagType(r.level) }, () => LEVEL_MAP[r.level])
  }
];
</script>

<template>
  <AuditPage
    title="计划执行监控"
    desc="年度计划条目进度、工时偏差与红 / 黄预警；完成率与偏差口径取监控接口，与计划条目一致"
  >
    <AiAdvice :advice="c04Advice('plan/monitor')" page-key="plan/monitor" />
    <template #actions>
      <GapBReadonlyBadge
        reason="计划执行监控为只读分析视图，KPI、进度偏差与红黄灯预警均来自监控接口，本页仅支持刷新与 CSV 导出；计划条目维护请前往审计计划台账，不提供新增、编辑、删除与状态变更操作。"
      />
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!rows.length" @click="exportCsv">导出 CSV</NButton>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <section class="kpi-row">
        <div class="kpi">
          <div class="kpi-label">计划完成率</div>
          <div class="kpi-value">
            {{ summary.completionRate }}
            <small>%</small>
          </div>
          <div class="kpi-sub">已完成 {{ summary.done }} / {{ summary.total }} 项</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">进行中条目</div>
          <div class="kpi-value">{{ summary.inProgress }}</div>
          <div class="kpi-sub">未启动与已完成见清单</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">计划 / 实际工时</div>
          <div class="kpi-value">
            {{ summary.actualHours }}
            <small>/ {{ summary.planHours }}</small>
          </div>
          <div class="kpi-sub">单位：工时</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">预警条目</div>
          <div class="kpi-value warn-num">{{ summary.red + summary.warn }}</div>
          <div class="kpi-sub">红色 {{ summary.red }} · 黄色 {{ summary.warn }}</div>
        </div>
      </section>

      <PanelCard title="执行进度与偏差" :extra="`红色 ${summary.red} 项 · 黄色 ${summary.warn} 项`">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1180"
          :row-key="(r: MonitorRow) => r.id"
          :row-class-name="(r: MonitorRow) => (r.level === 'RED' ? 'bad' : r.level === 'YELLOW' ? 'warn' : '')"
        >
          <template #empty>
            <NEmpty description="暂无执行条目" size="small" />
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  min-width: 0;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-value {
  margin-top: 6px;
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-value small {
  font-size: 14px;
  font-weight: 500;
  color: var(--pv-muted);
}
.warn-num {
  color: var(--pv-error);
}
.kpi-sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.n-data-table-tr.bad .n-data-table-td) {
  background: rgb(var(--error-color) / 0.06);
}
.dt :deep(.n-data-table-tr.warn .n-data-table-td) {
  background: rgb(var(--warning-color) / 0.06);
}
.dt :deep(.plan-name),
.plan-name {
  color: var(--pv-text);
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.progress) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.progress-track) {
  flex: 1 1 auto;
  min-width: 60px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.progress-fill) {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color));
}
.dt :deep(.progress-val) {
  flex: 0 0 40px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.dt :deep(.num),
.num {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.over),
.over {
  color: var(--pv-error);
  font-weight: 600;
}
.err {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
</style>
