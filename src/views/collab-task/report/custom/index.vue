<script setup lang="ts">
/**
 * 自定义报表（§6.6.3）
 * 简易拖拽式配置器：选择图表类型 + 指标 → 即时渲染；报表订阅（定时发送邮箱，演示）
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NButton, NCard, NForm, NFormItem, NInput, NModal, NSelect, NSpace, NTag, useMessage } from 'naive-ui';
import { fetchStatistics } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { ECOption } from '@/hooks/common/echarts';
import type { TaskStatistics } from '@/types/api/collab-task';
import EChartBox from '@/views/collab-task/components/EChartBox.vue';

defineOptions({ name: 'CollabTaskReportCustom' });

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

/** 配置器状态 */
const chartType = ref<'bar' | 'pie' | 'line'>('bar');
const metric = ref<'byStatus' | 'byType' | 'memberLoad' | 'trend'>('byStatus');

async function load() {
  stats.value = (await fetchStatistics('global', 30)).data;
}
onMounted(load);
watch(() => store.version, load);

/** 指标选项 */
const metricOptions = [
  { label: '按状态分布', value: 'byStatus' },
  { label: '按类型分布', value: 'byType' },
  { label: '成员负载', value: 'memberLoad' },
  { label: '新增vs完成趋势', value: 'trend' }
];

/** 按配置生成图表 option */
const option = computed<ECOption>(() => {
  if (metric.value === 'byStatus') {
    const data = Object.entries(stats.value.byStatus).map(([name, value]) => ({ name, value }));
    return chartType.value === 'pie'
      ? {
          tooltip: { trigger: 'item' },
          legend: { bottom: 0 },
          series: [{ type: 'pie', radius: ['38%', '64%'], data, label: { fontSize: 11 } }]
        }
      : {
          tooltip: {},
          grid: { left: 40, right: 20, top: 20, bottom: 30 },
          xAxis: { type: 'category', data: data.map(d => d.name) },
          yAxis: { type: 'value', minInterval: 1 },
          series: [{ type: 'bar', data: data.map(d => d.value), itemStyle: { color: '#2080f0' } }]
        };
  }
  if (metric.value === 'byType') {
    const data = Object.entries(stats.value.byType).map(([name, value]) => ({ name, value }));
    return chartType.value === 'pie'
      ? {
          tooltip: { trigger: 'item' },
          legend: { bottom: 0 },
          series: [{ type: 'pie', radius: ['38%', '64%'], data, label: { fontSize: 11 } }]
        }
      : {
          tooltip: {},
          grid: { left: 40, right: 20, top: 20, bottom: 30 },
          xAxis: { type: 'category', data: data.map(d => d.name) },
          yAxis: { type: 'value', minInterval: 1 },
          series: [{ type: 'bar', data: data.map(d => d.value), itemStyle: { color: '#f0a020' } }]
        };
  }
  if (metric.value === 'memberLoad') {
    return chartType.value === 'pie'
      ? {
          tooltip: { trigger: 'item' },
          legend: { bottom: 0 },
          series: [
            {
              type: 'pie',
              radius: ['38%', '64%'],
              data: stats.value.memberLoad.map(m => ({ name: m.name, value: m.total })),
              label: { fontSize: 11 }
            }
          ]
        }
      : {
          tooltip: {},
          grid: { left: 40, right: 20, top: 20, bottom: 30 },
          xAxis: { type: 'category', data: stats.value.memberLoad.map(m => m.name) },
          yAxis: { type: 'value', minInterval: 1 },
          series: [{ type: 'bar', data: stats.value.memberLoad.map(m => m.total), itemStyle: { color: '#18a058' } }]
        };
  }
  // trend：折线（新增vs完成）
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['新增', '完成'], top: 0 },
    grid: { left: 40, right: 20, top: 32, bottom: 30 },
    xAxis: { type: 'category', data: stats.value.trend.map(t => t.date.slice(5)) },
    yAxis: { type: 'value', minInterval: 1 },
    series: [
      {
        name: '新增',
        type: 'line',
        smooth: true,
        data: stats.value.trend.map(t => t.created),
        itemStyle: { color: '#2080f0' }
      },
      {
        name: '完成',
        type: 'line',
        smooth: true,
        data: stats.value.trend.map(t => t.done),
        itemStyle: { color: '#18a058' }
      }
    ]
  };
});

/** 报表订阅（演示） */
const showSub = ref(false);
const subEmail = ref('');
const subFreq = ref('WEEKLY');
function subscribe() {
  if (!subEmail.value.includes('@')) return message.warning('请输入有效邮箱');
  showSub.value = false;
  message.success(`已订阅报表，每${subFreq.value === 'DAILY' ? '日' : '周'}发送至 ${subEmail.value}`);
}
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <NCard size="small" :bordered="true">
      <template #header>
        <NSpace align="center" justify="space-between" style="width: 100%">
          <span>自定义报表配置器</span>
          <NButton size="small" type="primary" secondary @click="showSub = true">报表订阅</NButton>
        </NSpace>
      </template>
      <NSpace align="center" wrap>
        <NSelect v-model:value="metric" :options="metricOptions" style="width: 180px" />
        <NSelect
          v-model:value="chartType"
          :options="[
            { label: '柱状图', value: 'bar' },
            { label: '饼图', value: 'pie' },
            { label: '折线图', value: 'line' }
          ]"
          style="width: 130px"
        />
        <NTag size="small" :bordered="false" :color="{ color: '#f0f0f0' }">
          拖拽式配置（选择指标与图表类型即时生效）
        </NTag>
      </NSpace>
    </NCard>

    <NCard size="small" :bordered="true">
      <EChartBox :option="option" height="360px" />
    </NCard>

    <!-- 订阅 -->
    <NModal v-model:show="showSub" preset="card" title="报表订阅（定时发送邮箱）" style="width: 440px">
      <NForm label-placement="left" label-width="90">
        <NFormItem label="接收邮箱">
          <NInput v-model:value="subEmail" placeholder="your@company.com" />
        </NFormItem>
        <NFormItem label="发送频率">
          <NSelect
            v-model:value="subFreq"
            :options="[
              { label: '每日', value: 'DAILY' },
              { label: '每周', value: 'WEEKLY' },
              { label: '每月', value: 'MONTHLY' }
            ]"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showSub = false">取消</NButton>
          <NButton type="primary" @click="subscribe">订阅</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>
