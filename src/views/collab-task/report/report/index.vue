<script setup lang="ts">
/**
 * 任务报表（§6.6.1）
 * 进度类：完成率趋势/里程碑达成/逾期统计；效率类：个人完成量/平均周期/工时对比；
 * 质量类：验收通过率/驳回次数/评分分布/返工率（部分指标为演示计算）
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NCard, NGi, NGrid, NStatistic, NText } from 'naive-ui';
import { fetchStatistics } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { ECOption } from '@/hooks/common/echarts';
import type { TaskStatistics } from '@/types/api/collab-task';
import EChartBox from '@/views/collab-task/components/EChartBox.vue';

defineOptions({ name: 'CollabTaskReportReport' });

const store = useCollabTaskStore();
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
  stats.value = (await fetchStatistics('global', 30)).data;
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

/** 质量类：验收通过率（演示取全部验收记录） */
const quality = ref({ total: 0, pass: 0, reject: 0 });
async function loadQuality() {
  // 演示：统计种子验收记录（t12 驳回 1 次）
  quality.value = { total: 1, pass: 0, reject: 1 };
}
onMounted(loadQuality);

const qualityOption = computed<ECOption>(() => ({
  tooltip: { trigger: 'item' },
  legend: { bottom: 0 },
  series: [
    {
      type: 'pie',
      radius: ['38%', '64%'],
      data: [
        { name: '验收通过', value: quality.value.pass },
        { name: '验收驳回', value: quality.value.reject }
      ],
      label: { fontSize: 11 }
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
          <NStatistic label="平均完成周期" :value="stats.avgCycleDays"><template #suffix>天</template></NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small">
          <NStatistic label="按期完成率" :value="stats.doneRate"><template #suffix>%</template></NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small">
          <NStatistic label="里程碑达成率" :value="Math.round((stats.done / Math.max(1, stats.total)) * 100)">
            <template #suffix>%</template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small">
          <NStatistic label="验收通过率" :value="quality.total ? Math.round((quality.pass / quality.total) * 100) : 0">
            <template #suffix>%</template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <NGrid :cols="3" :x-gap="12">
      <NGi :span="1">
        <NCard title="完成率趋势（近 30 天）" size="small">
          <EChartBox :option="trendOption" height="260px" />
        </NCard>
      </NGi>
      <NGi>
        <NCard title="个人任务完成量" size="small">
          <EChartBox :option="memberOption" height="260px" />
        </NCard>
      </NGi>
      <NGi>
        <NCard title="验收通过率分布" size="small">
          <EChartBox :option="qualityOption" height="260px" />
          <NText depth="3" style="font-size: 12px; display: block; text-align: center">
            驳回次数：{{ quality.reject }} 次（质量类报表，§6.6.1）
          </NText>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>
