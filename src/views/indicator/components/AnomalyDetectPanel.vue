<script setup lang="ts">
/**
 * 指标在线动态监测 — 异常检测与归因面板（POST /api/analysis/anomaly）
 * 依赖：data/service（DS.detectAnomaly）、constants、ImState
 * 被依赖：monitor.vue、detail.vue
 * 约束：走 DS 统一 demo/api 双态；筛选为空时由后端按默认口径返回真实计算结果；
 *       只用 Naive UI 组件与模块主题变量，状态列中文映射。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NDescriptions, NDescriptionsItem, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import ImState from '@/views/indicator/components/ImState.vue';
import { DS } from '../data/service';
import type { AnomalyDetectResult, AnomalyFinding } from '../data/contract';
import { errText, fmtNum } from '../utils';

const props = defineProps<{ indicatorId?: string }>();

const selected = ref('');
const statYear = ref<number | null>(null);
const monthNo = ref<number | null>(null);
const threshold = ref<number | null>(null);
const indicatorOptions = ref<{ label: string; value: string }[]>([]);
const result = ref<AnomalyDetectResult | null>(null);
const loading = ref(false);
const error = ref('');

let seq = 0;

/** 异常类型中文映射 */
const KIND_META: Record<string, { label: string; type: 'error' | 'warning' | 'info' }> = {
  集体异常: { label: '集体异常', type: 'error' },
  上下文异常: { label: '上下文异常', type: 'warning' },
  点异常: { label: '点异常', type: 'info' }
};

/** 告警级别中文映射（禁枚举直出） */
const LEVEL_LABEL: Record<string, string> = {
  warn: '预警',
  watch: '关注',
  normal: '正常',
  good: '良好'
};

const summary = computed(() => {
  const r = result.value;
  if (!r) return '';
  return `扫描 ${r.totalRows} 条真实来源行 · 检出 ${r.anomalyCount} 条异常 · 阈值 ${fmtNum(r.threshold)}% · ${r.statYear} 年`;
});

const columns: DataTableColumns<AnomalyFinding> = [
  {
    type: 'expand',
    renderExpand: row =>
      h('div', { class: 'im-anom__detail' }, [
        h('div', { class: 'im-anom__reason' }, row.reason),
        h(
          NDescriptions,
          { size: 'small', bordered: false, column: 3 },
          {
            default: () => [
              h(
                NDescriptionsItem,
                { label: '来源行' },
                { default: () => (row.source.id != null ? `ind_series_value.id=${row.source.id}` : '演示序列') }
              ),
              h(NDescriptionsItem, { label: '组织' }, { default: () => row.orgId }),
              h(NDescriptionsItem, { label: '连续偏离' }, { default: () => `${row.streak} 个月` }),
              h(
                NDescriptionsItem,
                { label: '告警旁证' },
                {
                  default: () =>
                    row.alerts.length
                      ? row.alerts
                          .map(a => `${a.id}（${LEVEL_LABEL[a.level ?? ''] ?? a.level ?? '未分级'}）`)
                          .join('、')
                      : '无同期告警结果'
                }
              )
            ]
          }
        )
      ])
  },
  { title: '周期', key: 'cycle', width: 100 },
  { title: '指标', key: 'indicatorName', width: 130, ellipsis: { tooltip: true } },
  {
    title: '异常类型',
    key: 'kind',
    width: 100,
    render: row => {
      const meta = KIND_META[row.kind] ?? { label: row.kind, type: 'info' as const };
      return h(NTag, { size: 'small', type: meta.type, bordered: false }, { default: () => meta.label });
    }
  },
  {
    title: '最大偏差',
    key: 'score',
    width: 100,
    align: 'right',
    render: row => `${row.dir > 0 ? '+' : '-'}${fmtNum(row.score)}%`
  },
  {
    title: '同比/环比/计划',
    key: 'devs',
    width: 160,
    align: 'right',
    render: row =>
      `${row.yoyDev != null ? fmtNum(row.yoyDev) : '-'} / ${row.momDev != null ? fmtNum(row.momDev) : '-'} / ${row.planDev != null ? fmtNum(row.planDev) : '-'}%`
  },
  {
    title: '命中规则',
    key: 'rule',
    width: 160,
    ellipsis: { tooltip: true },
    render: row => row.rule.split(';').join('、')
  },
  { title: '归因与来源', key: 'reason', minWidth: 260, ellipsis: { tooltip: true } }
];

async function loadOptions() {
  try {
    const page = await DS.get('indicators', { page: 1, pageSize: 200 });
    indicatorOptions.value = [
      { label: '全部在用指标', value: '' },
      ...page.list.map(ind => ({ label: `${ind.name}（${ind.code}）`, value: ind.id }))
    ];
  } catch {
    indicatorOptions.value = [{ label: '全部在用指标', value: '' }];
  }
}

async function run() {
  loading.value = true;
  error.value = '';
  seq += 1;
  const current = seq;
  try {
    const params: Parameters<typeof DS.detectAnomaly>[0] = {
      indicatorId: selected.value || undefined,
      statYear: statYear.value ?? undefined,
      monthNo: monthNo.value ?? undefined,
      threshold: threshold.value ?? undefined
    };
    const data = await DS.detectAnomaly(params);
    if (current !== seq) return;
    result.value = data;
  } catch (err) {
    if (current !== seq) return;
    error.value = errText(err);
  } finally {
    if (current === seq) loading.value = false;
  }
}

onMounted(() => {
  selected.value = props.indicatorId ?? '';
  loadOptions();
  run();
});

watch(
  () => props.indicatorId,
  value => {
    selected.value = value ?? '';
    run();
  }
);
</script>

<template>
  <div class="im-anom">
    <div class="im-anom__filter">
      <NSelect
        v-if="indicatorOptions.length > 1"
        :value="selected"
        :options="indicatorOptions"
        size="small"
        filterable
        class="im-anom__ind"
        @update:value="selected = $event"
      />
      <NInputNumber
        :value="statYear"
        :min="1900"
        :max="2999"
        size="small"
        placeholder="年度（默认）"
        class="im-anom__num"
        @update:value="statYear = $event"
      />
      <NInputNumber
        :value="monthNo"
        :min="1"
        :max="12"
        size="small"
        placeholder="月份（默认全年）"
        class="im-anom__num"
        @update:value="monthNo = $event"
      />
      <NInputNumber
        :value="threshold"
        :min="0.1"
        :max="1000"
        :step="1"
        size="small"
        placeholder="阈值%（默认 10）"
        class="im-anom__num"
        @update:value="threshold = $event"
      />
      <span class="im-anom__spacer" />
      <NButton size="small" type="primary" :loading="loading" @click="run">执行检测</NButton>
    </div>

    <div v-if="summary" class="im-anom__summary">
      {{ summary }}（来源：ind_indicator / ind_series_value / ind_alert_result）
    </div>

    <NSpin :show="loading">
      <ImState v-if="error" status="error" text="异常检测失败" :hint="error" />
      <NDataTable
        v-else
        :columns="columns"
        :data="result?.items ?? []"
        :bordered="false"
        size="small"
        :max-height="420"
        :scroll-x="1050"
      >
        <template #empty>
          <ImState status="empty" text="当前条件下未检出异常" hint="可调低偏差率阈值或切换月份后重新检测" />
        </template>
      </NDataTable>
    </NSpin>
  </div>
</template>

<style scoped>
.im-anom {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-anom__filter {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.im-anom__ind {
  width: 220px;
}

.im-anom__num {
  width: 140px;
}

.im-anom__spacer {
  flex: 1 1 auto;
}

.im-anom__summary {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.6);
}

.im-anom__detail {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 4px 8px;
}

.im-anom__reason {
  font-size: 12px;
  line-height: 1.6;
  color: rgb(var(--base-text-color) / 0.85);
}
</style>
