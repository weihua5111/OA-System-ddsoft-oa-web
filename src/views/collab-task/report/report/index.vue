<script setup lang="ts">
/**
 * 任务报表（§6.6.1 → P2-10 真实度量）
 * 20261115-chenweihua：移除硬编码验收数字，接后端度量端点——
 * 燃尽（每日快照）、累积流、周期时间、逾期分布（按负责人/项目，可由 SQL 复算）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NCard, NEmpty, NGi, NGrid, NStatistic, NText, useMessage } from 'naive-ui';
import {
  fetchBurndown,
  fetchCumulativeFlow,
  fetchCycleTime,
  fetchOverdueDistribution,
  fetchStatistics
} from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { ECOption } from '@/hooks/common/echarts';
import type { TaskStatistics } from '@/types/api/collab-task';
import EChartBox from '@/views/collab-task/components/EChartBox.vue';

defineOptions({ name: 'CollabTaskReportReport' });

const store = useCollabTaskStore();
const message = useMessage();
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
const burndown = ref<{ date: string; remaining: number; remainingHours: number }[]>([]);
const flow = ref<{ date: string; done: number; inProgress: number; overdue: number; other: number }[]>([]);
const cycle = ref({ count: 0, avgDays: 0, maxDays: 0 });
const overdue = ref<{ total: number; byOwner: Record<string, number>; byProject: Record<string, number> }>({
  total: 0,
  byOwner: {},
  byProject: {}
});

async function load() {
  try {
    const [s, b, f, c, o] = await Promise.all([
      fetchStatistics('global', 30),
      fetchBurndown(undefined, 30),
      fetchCumulativeFlow(undefined, 30),
      fetchCycleTime(),
      fetchOverdueDistribution()
    ]);
    stats.value = s.data;
    burndown.value = b.data;
    flow.value = f.data;
    cycle.value = c.data;
    overdue.value = o.data;
  } catch (e) {
    message.error(e instanceof Error ? `报表加载失败：${e.message}` : '报表加载失败，请稍后重试');
  }
}
onMounted(load);
watch(() => store.version, load);

/** 完成率趋势（30 天） */
const trendOption = computed<ECOption>(() => ({
  tooltip: { trigger: 'axis' },
  grid: { left: 40, right: 20, top: 30, bottom: 30 },
  xAxis: { type: 'category', data: stats.value.trend.map(t => t.date.slice(5)) },
  yAxis: { type: 'value', minInterval: 1 },
  series: [{ name: '完成任务', type: 'bar', data: stats.value.trend.map(t => t.done), itemStyle: { color: '#18a058' } }]
}));

/** 燃尽：剩余任务数 + 剩余工时（P2-10，每日快照） */
const burndownOption = computed<ECOption>(() => ({
  tooltip: { trigger: 'axis' },
  legend: { data: ['剩余任务', '剩余工时'], top: 0 },
  grid: { left: 40, right: 40, top: 30, bottom: 30 },
  xAxis: { type: 'category', data: burndown.value.map(b => b.date.slice(5)) },
  yAxis: [
    { type: 'value', minInterval: 1 },
    { type: 'value', minInterval: 1 }
  ],
  series: [
    {
      name: '剩余任务',
      type: 'line',
      smooth: true,
      data: burndown.value.map(b => b.remaining),
      itemStyle: { color: '#2080f0' }
    },
    {
      name: '剩余工时',
      type: 'line',
      yAxisIndex: 1,
      smooth: true,
      data: burndown.value.map(b => b.remainingHours),
      itemStyle: { color: '#f0a020' }
    }
  ]
}));

/** 累积流：各状态存量堆叠（P2-10） */
const flowOption = computed<ECOption>(() => ({
  tooltip: { trigger: 'axis' },
  legend: { data: ['已完成', '进行中', '逾期', '其他'], top: 0 },
  grid: { left: 40, right: 20, top: 30, bottom: 30 },
  xAxis: { type: 'category', data: flow.value.map(f => f.date.slice(5)) },
  yAxis: { type: 'value', minInterval: 1 },
  series: [
    {
      name: '已完成',
      type: 'line',
      stack: 'total',
      areaStyle: {},
      data: flow.value.map(f => f.done),
      itemStyle: { color: '#18a058' }
    },
    {
      name: '进行中',
      type: 'line',
      stack: 'total',
      areaStyle: {},
      data: flow.value.map(f => f.inProgress),
      itemStyle: { color: '#2080f0' }
    },
    {
      name: '逾期',
      type: 'line',
      stack: 'total',
      areaStyle: {},
      data: flow.value.map(f => f.overdue),
      itemStyle: { color: '#d03050' }
    },
    {
      name: '其他',
      type: 'line',
      stack: 'total',
      areaStyle: {},
      data: flow.value.map(f => f.other),
      itemStyle: { color: '#909399' }
    }
  ]
}));

/** 逾期分布：按负责人（P2-10） */
const overdueOption = computed<ECOption>(() => ({
  tooltip: {},
  grid: { left: 60, right: 20, top: 10, bottom: 30 },
  xAxis: { type: 'value', minInterval: 1 },
  yAxis: { type: 'category', data: Object.keys(overdue.value.byOwner) },
  series: [
    {
      type: 'bar',
      data: Object.values(overdue.value.byOwner),
      itemStyle: { color: '#d03050' },
      label: { show: true, position: 'right' }
    }
  ]
}));

/** 个人完成量（效率类） */
const memberOption = computed<ECOption>(() => ({
  tooltip: {},
  grid: { left: 50, right: 20, top: 10, bottom: 30 },
  xAxis: { type: 'category', data: stats.value.memberLoad.map(m => m.name) },
  yAxis: { type: 'value', minInterval: 1 },
  series: [
    {
      type: 'bar',
      data: stats.value.memberLoad.map(m => m.done),
      itemStyle: { color: '#2080f0' },
      label: { show: true, position: 'top' }
    }
  ]
}));
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <!-- 效率指标 -->
    <NGrid :cols="4" :x-gap="12">
      <NGi>
        <NCard size="small">
          <NStatistic label="平均完成周期" :value="cycle.avgDays"><template #suffix>天</template></NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small">
          <NStatistic label="最长完成周期" :value="cycle.maxDays"><template #suffix>天</template></NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small">
          <NStatistic label="按期完成率" :value="stats.doneRate"><template #suffix>%</template></NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small">
          <NStatistic label="当前逾期任务" :value="overdue.total"><template #suffix>项</template></NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <NGrid :cols="2" :x-gap="12" :y-gap="12">
      <NGi>
        <NCard title="燃尽图（近 30 天，每日快照）" size="small">
          <EChartBox v-if="burndown.length" :option="burndownOption" height="260px" />
          <NEmpty v-else description="暂无快照数据（每日 00:10 自动生成）" style="padding: 60px 0" />
        </NCard>
      </NGi>
      <NGi>
        <NCard title="累积流量图（近 30 天）" size="small">
          <EChartBox v-if="flow.length" :option="flowOption" height="260px" />
          <NEmpty v-else description="暂无快照数据（每日 00:10 自动生成）" style="padding: 60px 0" />
        </NCard>
      </NGi>
      <NGi>
        <NCard title="完成率趋势（近 30 天）" size="small">
          <EChartBox :option="trendOption" height="260px" />
        </NCard>
      </NGi>
      <NGi>
        <NCard title="逾期分布（按负责人）" size="small">
          <EChartBox v-if="overdue.total" :option="overdueOption" height="260px" />
          <NEmpty v-else description="当前无逾期任务" style="padding: 60px 0" />
        </NCard>
      </NGi>
      <NGi :span="2">
        <NCard title="个人任务完成量" size="small">
          <EChartBox :option="memberOption" height="240px" />
          <NText depth="3" style="font-size: 12px; display: block; text-align: center">
            周期时间口径：已完成任务 completeTime − createTime（{{ cycle.count }} 个样本）
          </NText>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>
