<script setup lang="ts">
/**
 * 管理者工作台（§6.1.2）
 * 团队任务总览（成员维度）/ 项目进度总览（条形）/ 风险任务预警 / 待审批验收 / 人力负载热力图
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NButton, NCard, NDataTable, NGi, NGrid, NProgress, NSpace, NTag, NText, useMessage } from 'naive-ui';
import { fetchStatistics, fetchTaskPage, fetchTeamOverview, urgeTask } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { ECOption } from '@/hooks/common/echarts';
import type { Task, TaskStatistics } from '@/types/api/collab-task';
import EChartBox from '@/views/collab-task/components/EChartBox.vue';
import TaskDetailDrawer from '@/views/collab-task/components/TaskDetailDrawer.vue';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';

defineOptions({ name: 'CollabTaskDashboardManager' });

const store = useCollabTaskStore();
const message = useMessage();
const team = ref<{ name: string; total: number; done: number; doing: number; overdue: number }[]>([]);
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
const riskTasks = ref<Task[]>([]);
const auditTasks = ref<Task[]>([]);
const detailId = ref('');
const showDetail = ref(false);

async function load() {
  team.value = (await fetchTeamOverview()).data;
  stats.value = (await fetchStatistics('team')).data;
  riskTasks.value = (await fetchTaskPage({ riskOnly: true, pageSize: 20 })).data.list;
  auditTasks.value = (await fetchTaskPage({ status: 'AUDITING', pageSize: 20 })).data.list;
}
onMounted(load);
watch(() => store.version, load);

/** 团队任务总览表列 */
const teamColumns = [
  { title: '成员', key: 'name', width: 90 },
  { title: '任务数', key: 'total', width: 80 },
  {
    title: '完成率',
    key: 'doneRate',
    render: (r: { total: number; done: number }) =>
      h(NProgress, {
        type: 'line',
        percentage: r.total ? Math.round((r.done / r.total) * 100) : 0,
        height: 10,
        showIndicator: false
      })
  },
  {
    title: '逾期',
    key: 'overdue',
    render: (r: { overdue: number }) =>
      h('span', { style: `color:${r.overdue ? '#d03050' : '#18a058'}` }, `${r.overdue}`)
  }
];

/** 项目进度条形图 */
const projectOption = computed<ECOption>(() => ({
  tooltip: {},
  grid: { left: 40, right: 20, top: 10, bottom: 30 },
  xAxis: { type: 'value', max: 100 },
  yAxis: { type: 'category', data: ['企业微信 AI 项目', '协同任务系统', '官网改版'] },
  series: [
    {
      type: 'bar',
      data: [45, 35, 60],
      itemStyle: { color: '#2080f0' },
      label: { show: true, position: 'right', formatter: '{c}%' }
    }
  ]
}));

/** 人力负载热力图（成员 × 饱和度） */
const loadOption = computed<ECOption>(() => ({
  tooltip: {},
  grid: { left: 50, right: 20, top: 10, bottom: 40 },
  xAxis: { type: 'category', data: stats.value.memberLoad.map(m => m.name) },
  yAxis: { type: 'category', data: ['负载'] },
  visualMap: {
    min: 0,
    max: 3,
    orient: 'horizontal',
    left: 'center',
    bottom: 0,
    inRange: { color: ['#e8f3ff', '#2080f0', '#d03050'] }
  },
  series: [
    {
      type: 'heatmap',
      data: stats.value.memberLoad.map((m, i) => [i, 0, m.workload]),
      label: { show: true, formatter: (p: any) => `${stats.value.memberLoad[p.data[0]].total} 项` }
    }
  ]
}));

async function onUrge(t: Task) {
  await urgeTask(t.id);
  message.success(`已督办「${t.title}」`);
}
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <NGrid :cols="3" :x-gap="12" :y-gap="12">
      <NGi>
        <NCard title="团队任务总览" size="small">
          <NDataTable :columns="teamColumns" :data="team" :row-key="r => r.name" :pagination="false" size="small" />
        </NCard>
      </NGi>
      <NGi>
        <NCard title="项目进度总览" size="small">
          <EChartBox :option="projectOption" height="220px" />
        </NCard>
      </NGi>
      <NGi>
        <NCard title="人力负载热力图" size="small">
          <EChartBox :option="loadOption" height="220px" />
        </NCard>
      </NGi>
    </NGrid>

    <NGrid :cols="2" :x-gap="12">
      <NGi>
        <NCard title="风险任务预警" size="small">
          <div
            v-for="t in riskTasks"
            :key="t.id"
            style="display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px dashed #f0f0f0"
          >
            <NTag :type="t.riskLevel === 'HIGH' ? 'error' : 'warning'" size="small" :bordered="false">
              {{ t.riskLevel === 'HIGH' ? '高' : '中' }}
            </NTag>
            <NText
              depth="2"
              ellipsis
              style="max-width: 260px; cursor: pointer"
              @click="
                detailId = t.id;
                showDetail = true;
              "
            >
              {{ t.title }}
            </NText>
            <NButton size="tiny" type="error" text style="margin-left: auto" @click="onUrge(t)">督办</NButton>
          </div>
          <NText v-if="!riskTasks.length" depth="3" style="font-size: 12px">暂无风险任务</NText>
        </NCard>
      </NGi>
      <NGi>
        <NCard title="待审批 / 待验收" size="small">
          <div
            v-for="t in auditTasks"
            :key="t.id"
            style="display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px dashed #f0f0f0"
          >
            <TaskStatusTag :status="t.status" />
            <NText
              depth="2"
              ellipsis
              style="max-width: 260px; cursor: pointer"
              @click="
                detailId = t.id;
                showDetail = true;
              "
            >
              {{ t.title }}
            </NText>
            <NText depth="3" style="font-size: 12px; margin-left: auto">{{ t.assigneeName }}</NText>
          </div>
          <NText v-if="!auditTasks.length" depth="3" style="font-size: 12px">暂无待验收</NText>
        </NCard>
      </NGi>
    </NGrid>

    <TaskDetailDrawer v-model:show="showDetail" :task-id="detailId" @changed="store.bump()" />
  </div>
</template>
