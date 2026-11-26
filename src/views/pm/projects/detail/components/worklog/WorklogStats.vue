<script setup lang="ts">
// 20261127-chenweihua：工时统计——/pm/worklog/stats 按人/按类型汇总（仅 approved，含红冲负数），
// 日期区间可选；两张柱状图并排，数据同源不造假。
import { computed, ref } from 'vue';
import { RefreshOutline } from '@vicons/ionicons5';
import { pmWorklogApi } from '@/service/api/pm';
import { pmSettle } from '../../../components/pm-data';
import WorklogBarChart from './WorklogBarChart.vue';
import { parseWorklogStats, workTypeName } from './worklogShared';
import type { WorklogStats } from './worklogShared';

const props = defineProps<{ projectId: string }>();

const loading = ref(false);
const loadFailed = ref(false);
const range = ref<[string, string] | null>(null);
const stats = ref<WorklogStats | null>(null);

const hasData = computed(() => Boolean(stats.value && (stats.value.byUser.length || stats.value.byType.length)));

async function load() {
  loading.value = true;
  loadFailed.value = false;
  const res = await pmSettle(() =>
    pmWorklogApi.stats({
      projectId: props.projectId,
      dateFrom: range.value?.[0] || undefined,
      dateTo: range.value?.[1] || undefined
    })
  );
  loading.value = false;
  if (!res.ok) {
    loadFailed.value = true;
    return;
  }
  stats.value = parseWorklogStats(res.data);
}

defineExpose({ load });
load();
</script>

<template>
  <div class="wl-stats">
    <div class="toolbar">
      <NDatePicker
        v-model:formatted-value="range"
        type="daterange"
        value-format="yyyy-MM-dd"
        clearable
        class="range-picker"
        @update:formatted-value="load"
      />
      <span class="toolbar-hint">口径：已通过工时（含红冲负数冲销）</span>
      <NButton size="small" quaternary :loading="loading" @click="load">
        <template #icon>
          <NIcon><RefreshOutline /></NIcon>
        </template>
        刷新
      </NButton>
    </div>

    <NSpin :show="loading">
      <div class="stats-body">
        <NResult v-if="loadFailed" status="error" title="统计加载失败" description="网络或服务异常，请重试">
          <template #footer>
            <NButton @click="load">重试</NButton>
          </template>
        </NResult>
        <template v-else-if="stats">
          <div class="pv-panel stat-total">
            <span class="stat-label">已通过总工时</span>
            <span class="stat-value">{{ stats.totalHours.toLocaleString('zh-CN') }} h</span>
            <span class="stat-sub">按人 {{ stats.byUser.length }} 人 · 按类型 {{ stats.byType.length }} 类</span>
          </div>
          <NEmpty v-if="!hasData" description="所选范围内暂无已通过工时" class="stats-empty" />
          <div v-else class="charts-grid">
            <div class="pv-panel chart-block">
              <h3 class="block-title">按人员</h3>
              <WorklogBarChart :names="stats.byUser.map(u => u.userName)" :values="stats.byUser.map(u => u.hours)" />
            </div>
            <div class="pv-panel chart-block">
              <h3 class="block-title">按工作类型</h3>
              <WorklogBarChart
                :names="stats.byType.map(t => workTypeName(t.workType))"
                :values="stats.byType.map(t => t.hours)"
                color-var="--info-color"
              />
            </div>
          </div>
        </template>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.range-picker {
  width: 280px;
}
.toolbar-hint {
  flex: 1;
  font-size: 12px;
  color: var(--text-3);
  text-align: right;
}
.stats-body {
  min-height: 200px;
}
/* 20261127-chenweihua：兜底面板外观——.pv-panel 实际作用域在 .pm-page/.pv-app 下，详情外壳未必带该祖先 */
.wl-stats .pv-panel {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: 6px;
  min-width: 0;
}
.stat-total {
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding: 14px 16px;
  margin-bottom: 12px;
}
.stat-label {
  font-size: 12px;
  color: var(--text-2);
}
.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
}
.stat-sub {
  font-size: 12px;
  color: var(--text-3);
}
.stats-empty {
  padding: 32px 0;
}
.charts-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.chart-block {
  padding: 14px 16px;
}
.block-title {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
@media (max-width: 900px) {
  .charts-grid {
    grid-template-columns: 1fr;
  }
}
</style>
