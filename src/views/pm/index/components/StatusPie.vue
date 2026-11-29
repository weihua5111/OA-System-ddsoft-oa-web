<script setup lang="ts">
// 20261127-chenweihua：项目状态分布饼图（数据源 = pmProjectApi.my 真实项目，视图只是投影）
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as echarts from '@/utils/echarts';
import type { PmProject } from '@/types/api/pm';
import { PROJECT_STATUS_LABEL } from './pmData';

const props = defineProps<{ projects: PmProject[]; loading: boolean }>();

const chartEl = ref<HTMLDivElement | null>(null);
let chart: echarts.ECharts | null = null;
let resizeOb: ResizeObserver | null = null;
let themeOb: MutationObserver | null = null;

/** 分类数据色仅用于图表扇区（Arco 规范 §3.5 白名单），主 UI 不走这些色 */
const STATUS_COLOR: Record<string, string> = {
  draft: '#E0A030',
  pending_review: '#2F6BFF',
  reviewing: '#B8418F',
  approved: '#1F7A6D',
  active: '#2FA36B',
  completed: '#C8912A',
  cancelled: '#D64545',
  rejected: '#D64545'
};

const total = computed(() => props.projects.length);

const dist = computed(() => {
  const count = new Map<string, number>();
  props.projects.forEach(p => {
    const key = p.status || 'unknown';
    count.set(key, (count.get(key) || 0) + 1);
  });
  return [...count.entries()].map(([status, value]) => ({
    name: PROJECT_STATUS_LABEL[status] || status,
    value,
    itemStyle: { color: STATUS_COLOR[status] || '#2F6BFF' }
  }));
});

function cssVar(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function render() {
  if (!chartEl.value) return;
  if (!chart) chart = echarts.init(chartEl.value);
  // 文字/描边颜色运行时取主题变量，暗色切换由 MutationObserver 触发重绘
  const text = cssVar('--text-2', 'rgb(102,102,102)');
  const border = cssVar('--surface-bg-color', 'rgb(255,255,255)');
  chart.setOption({
    tooltip: { trigger: 'item', formatter: '{b}: {c} 个（{d}%）' },
    title: {
      text: String(total.value),
      subtext: '项目总数',
      left: '50%',
      top: '32%',
      textAlign: 'center',
      textStyle: { color: cssVar('--text-1', 'rgb(17,17,17)'), fontSize: 26, fontWeight: 600 },
      subtextStyle: { color: text, fontSize: 12 }
    },
    legend: {
      bottom: 0,
      type: 'scroll',
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
      textStyle: { color: text, fontSize: 12 }
    },
    series: [
      {
        type: 'pie',
        radius: ['46%', '66%'],
        center: ['50%', '42%'],
        avoidLabelOverlap: true,
        itemStyle: { borderColor: border, borderWidth: 2 },
        label: { show: false },
        data: dist.value
      }
    ]
  });
}

onMounted(() => {
  render();
  if (chartEl.value) {
    resizeOb = new ResizeObserver(() => chart?.resize());
    resizeOb.observe(chartEl.value);
  }
  themeOb = new MutationObserver(() => render());
  themeOb.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });
});

watch([dist, total], () => render());

onBeforeUnmount(() => {
  resizeOb?.disconnect();
  themeOb?.disconnect();
  chart?.dispose();
  chart = null;
});
</script>

<template>
  <div class="pv-panel">
    <div class="pv-panel-head">
      <h3 class="pv-panel-title">项目状态分布</h3>
      <span class="pv-panel-extra">按我参与的项目计</span>
    </div>
    <NSpin :show="loading" size="small">
      <NEmpty v-if="!loading && !dist.length" description="暂无项目数据" />
      <div v-show="dist.length" ref="chartEl" class="pie-box" />
    </NSpin>
  </div>
</template>

<style scoped>
.pie-box {
  width: 100%;
  height: 208px;
}
</style>
