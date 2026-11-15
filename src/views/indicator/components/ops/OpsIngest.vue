<script setup lang="ts">
/**
 * 指标在线动态监测 — 数据接入页签（FR-OPS-02）
 * 依赖：../../data/service
 * 被依赖：../../ops.vue
 */
import { h, onMounted, ref, watch } from 'vue';
import { NProgress, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { OpsIngestRow } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { useIndicatorStore } from '../../store';
import { LAMP_META } from '../../constants';
import { errText, fmtNum } from '../../utils';

const store = useIndicatorStore();

const loading = ref(false);
const list = ref<OpsIngestRow[]>([]);

const message = useMessage();

const numStyle = { fontVariantNumeric: 'tabular-nums' };

function rateColor(rate: number) {
  if (rate >= 80) return LAMP_META.normal.color;
  return rate > 0 ? LAMP_META.watch.color : LAMP_META.none.color;
}

const columns: DataTableColumns<OpsIngestRow> = [
  { title: '源系统', key: 'system', minWidth: 180, render: r => h('b', null, r.system) },
  {
    title: '接入指标数',
    key: 'indicators',
    width: 120,
    align: 'right',
    render: r => h('span', { style: numStyle }, String(r.indicators))
  },
  {
    title: '接口直采数',
    key: 'direct',
    width: 120,
    align: 'right',
    render: r => h('span', { style: numStyle }, String(r.direct))
  },
  {
    title: '直采率',
    key: 'rate',
    width: 200,
    render: r =>
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
        h(NProgress, {
          type: 'line',
          percentage: r.rate,
          color: rateColor(r.rate),
          showIndicator: false,
          style: { flex: '1 1 auto' }
        }),
        h(
          'b',
          { style: { ...numStyle, color: rateColor(r.rate), flex: '0 0 52px', textAlign: 'right' } },
          `${fmtNum(r.rate, 1)}%`
        )
      ])
  },
  { title: '采集频率', key: 'freq', width: 120 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render: r =>
      h(NTag, { size: 'small', bordered: false, type: r.status === '正常' ? 'success' : 'error' }, () => r.status)
  }
];

async function load() {
  loading.value = true;
  try {
    list.value = await DS.get('opsIngest');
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
    <NAlert type="info" :bordered="false" class="im-ingest__hint">
      源系统接入台账：直采优先，人工填报兜底；接入状态异常将触发质量「及时性」亮灯
    </NAlert>
    <NDataTable
      :columns="columns"
      :data="list"
      size="small"
      :bordered="false"
      :row-key="(r: OpsIngestRow) => r.system"
    />
  </NSpin>
</template>

<style scoped>
.im-ingest__hint {
  margin-bottom: 12px;
}
</style>
