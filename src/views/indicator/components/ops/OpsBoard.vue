<script setup lang="ts">
/**
 * 指标在线动态监测 — 运营看板页签（FR-OPS-01）
 * 依赖：../../data/service、../../charts
 * 被依赖：../../ops.vue
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { MetaLog, OpsIngestRow } from '@/types/api/indicator';
import type { HealthInfo } from '../../data/service';
import ImChart from '../ImChart.vue';
import { DS } from '../../data/service';
import { useIndicatorStore } from '../../store';
import { LAMP_META } from '../../constants';
import { hbarOption } from '../../charts';
import { errText, fmtNum } from '../../utils';

const store = useIndicatorStore();

const loading = ref(false);
const ingest = ref<OpsIngestRow[]>([]);
const health = ref<HealthInfo | null>(null);
const logs = ref<MetaLog[]>([]);

const message = useMessage();

const round = (v: number, digits: number) => Number(v.toFixed(digits));

const totalInd = computed(() => ingest.value.reduce((s, r) => s + r.indicators, 0));
const totalDirect = computed(() => ingest.value.reduce((s, r) => s + r.direct, 0));
const avgRate = computed(() => (totalInd.value ? round((totalDirect.value / totalInd.value) * 100, 1) : 0));

function healthLabel(info: HealthInfo | null) {
  if (!info) return '未知';
  return info.ok ? '正常' : '异常';
}

const stats = computed(() => [
  { label: '接入源系统', value: String(ingest.value.length), extra: '含人工填报平台', color: '' },
  { label: '接入指标数', value: String(totalInd.value), extra: '字典样例口径', color: '' },
  {
    label: '接口直采数',
    value: String(totalDirect.value),
    extra: `直采率 ${fmtNum(avgRate.value, 1)}%`,
    color: LAMP_META.normal.color
  },
  {
    label: '平台健康',
    value: healthLabel(health.value),
    extra: health.value?.service ?? '',
    color: health.value?.ok ? LAMP_META.normal.color : LAMP_META.warn.color
  }
]);

function rateColor(rate: number) {
  if (rate >= 80) return LAMP_META.normal.color;
  return rate > 0 ? LAMP_META.watch.color : LAMP_META.none.color;
}

const rateOption = computed(() =>
  hbarOption(ingest.value.map(r => ({ label: r.system, value: r.rate, color: rateColor(r.rate), digits: 1 })))
);

const rateHeight = computed(() => `${Math.max(1, ingest.value.length) * 34 + 16}px`);

const logColumns: DataTableColumns<MetaLog> = [
  {
    title: '时间',
    key: 'time',
    width: 150,
    render: r => h('span', { style: { fontVariantNumeric: 'tabular-nums' } }, r.time)
  },
  { title: '用户', key: 'user', width: 90 },
  { title: '操作', key: 'action' }
];

const recentLogs = computed(() => logs.value.slice(0, 6));

async function load() {
  loading.value = true;
  try {
    const [a, b, c] = await Promise.all([DS.get('opsIngest'), DS.get('health'), DS.get('logs')]);
    ingest.value = a;
    health.value = b;
    logs.value = c;
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch(() => store.version, load);
</script>

<template>
  <NSpin :show="loading">
    <div class="im-ops">
      <div class="im-ops__stats">
        <NCard v-for="s in stats" :key="s.label" size="small" :bordered="false">
          <NStatistic :label="s.label" :value="s.value" tabular-nums>
            <template #default>
              <span :style="s.color ? { color: s.color } : undefined">{{ s.value }}</span>
            </template>
          </NStatistic>
          <div class="im-ops__extra">{{ s.extra }}</div>
        </NCard>
      </div>

      <div class="im-ops__bottom">
        <NCard title="各源系统直采率" size="small" :bordered="false">
          <ImChart :option="rateOption" :height="rateHeight" />
          <p class="im-ops__note">人工填报平台直采率为 0 属正常口径；直采率＝接口直采指标数 / 接入指标数。</p>
        </NCard>
        <NCard title="最近操作日志" size="small" :bordered="false">
          <NDataTable
            :columns="logColumns"
            :data="recentLogs"
            size="small"
            :bordered="false"
            :row-key="(r: MetaLog) => `${r.time}-${r.user}`"
          />
        </NCard>
      </div>
    </div>
  </NSpin>
</template>

<style scoped>
.im-ops__stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.im-ops__extra {
  margin-top: 4px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-ops__bottom {
  display: grid;
  grid-template-columns: 7fr 5fr;
  gap: 12px;
  margin-top: 12px;
}

.im-ops__note {
  margin: 6px 0 0;
  font-size: 11px;
  line-height: 1.7;
  color: rgb(var(--base-text-color) / 0.55);
}

@media (max-width: 1400px) {
  .im-ops__stats {
    grid-template-columns: repeat(2, 1fr);
  }

  .im-ops__bottom {
    grid-template-columns: 1fr;
  }
}
</style>
