<script setup lang="ts">
/**
 * 全局数据看板（§6.1.3）
 * 任务总量 / 完成率趋势 / 类型分布饼图 / 平均完成周期 / 新增vs完成对比曲线
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NCard, NGi, NGrid, NStatistic, NText } from 'naive-ui';
import { fetchStatistics } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { ECOption } from '@/hooks/common/echarts';
import type { TaskStatistics } from '@/types/api/collab-task';
import EChartBox from '@/views/collab-task/components/EChartBox.vue';

defineOptions({ name: 'CollabTaskDashboardGlobal' });

const store = useCollabTaskStore();
const days = ref(14);
const stats = ref<TaskStatistics>({
  total: 0,
  doing: 0,
  done: 0,
  overdue: 0,
  doneRate: 0,
  avgCycleDays: 0,
  byStatus: {},
  byType: {},
  trend: [],
  memberLoad: []
});

async function load() {
  stats.value = (await fetchStatistics('global', days.value)).data;
}
onMounted(load);
watch(() => store.version, load);

/** 类型分布饼图 */
const pieOption = computed<ECOption>(() => ({
  tooltip: { trigger: 'item' },
  legend: { bottom: 0, textStyle: { fontSize: 11 } },
  series: [
    {
      type: 'pie',
      radius: ['38%', '64%'],
      data: Object.entries(stats.value.byType).map(([name, value]) => ({ name, value })),
      label: { fontSize: 11 }
    }
  ]
}));

/** 完成率趋势 + 新增vs完成对比曲线 */
const trendOption = computed<ECOption>(() => ({
  tooltip: { trigger: 'axis' },
  legend: { data: ['新增任务', '完成任务'], top: 0 },
  grid: { left: 40, right: 20, top: 32, bottom: 30 },
  xAxis: { type: 'category', data: stats.value.trend.map(t => t.date.slice(5)) },
  yAxis: { type: 'value', minInterval: 1 },
  series: [
    { name: '新增任务', type: 'bar', data: stats.value.trend.map(t => t.created), itemStyle: { color: '#2080f0' } },
    {
      name: '完成任务',
      type: 'line',
      smooth: true,
      data: stats.value.trend.map(t => t.done),
      itemStyle: { color: '#18a058' }
    }
  ]
}));
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <!-- 核心指标 -->
    <NGrid :cols="5" :x-gap="12">
      <NGi>
        <NCard size="small"><NStatistic label="任务总量" :value="stats.total" /></NCard>
      </NGi>
      <NGi>
        <NCard size="small">
          <NStatistic label="进行中" :value="stats.doing">
            <template #suffix><NText depth="3" style="font-size: 12px">项</NText></template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small"><NStatistic label="已完成" :value="stats.done" /></NCard>
      </NGi>
      <NGi>
        <NCard size="small">
          <NStatistic label="逾期" :value="stats.overdue">
            <template #prefix><span style="color: #d03050">!</span></template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small">
          <NStatistic label="完成率" :value="stats.doneRate"><template #suffix>%</template></NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <NGrid :cols="2" :x-gap="12" :y-gap="12">
      <NGi>
        <NCard title="新增 vs 完成 对比曲线（近 14 天）" size="small">
          <EChartBox :option="trendOption" height="280px" />
        </NCard>
      </NGi>
      <NGi>
        <NCard title="任务类型分布" size="small">
          <EChartBox :option="pieOption" height="280px" />
        </NCard>
      </NGi>
      <NGi :span="2">
        <NCard size="small">
          <div style="display: flex; gap: 32px; align-items: center; flex-wrap: wrap">
            <NStatistic label="平均完成周期" :value="stats.avgCycleDays"><template #suffix>天</template></NStatistic>
            <NStatistic label="任务总数" :value="stats.total" />
            <NStatistic label="待开始" :value="stats.byStatus['TODO'] || 0" />
            <NStatistic label="待验收" :value="stats.byStatus['AUDITING'] || 0" />
            <NStatistic label="已暂停" :value="stats.byStatus['PAUSED'] || 0" />
            <NText depth="3" style="font-size: 12px">数据来源：全部项目任务（Mock）</NText>
          </div>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>
