<script setup lang="ts">
/**
 * 20261107-chenweihua-全局数据看板（已合并原「管理者工作台」§6.1.2 → 本页面）
 *
 * 全局指标区（§6.1.3）：任务总量 / 完成率趋势 / 类型分布饼图 / 平均完成周期 / 新增vs完成对比曲线
 * 管理区（原管理者工作台）：团队任务总览 / 项目进度总览 / 人力负载热力图 / 风险任务预警 / 待审批验收
 *
 * 数据来源：后端 /oa/task 统计与分页接口。项目进度与风险预警基于最近 200 条任务样本（界面已标注口径），
 * 按项目聚合的服务端统计端点见优化清单 P2-10。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NProgress,
  NStatistic,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import { fetchStatistics, fetchTaskPage, fetchTeamOverview, urgeTask } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { ECOption } from '@/hooks/common/echarts';
import type { Task, TaskStatistics } from '@/types/api/collab-task';
import EChartBox from '@/views/collab-task/components/EChartBox.vue';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';

defineOptions({ name: 'CollabTaskDashboardGlobal' });

const store = useCollabTaskStore();
const message = useMessage();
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
/** 团队口径统计：热力图取 memberLoad，与全局卡片的数据源分开 */
const teamStats = ref<TaskStatistics>({ ...stats.value });
const team = ref<{ name: string; total: number; done: number; doing: number; overdue: number }[]>([]);
const riskTasks = ref<Task[]>([]);
const auditTasks = ref<Task[]>([]);
/** 项目进度/风险预警的任务样本（最近 200 条，口径在界面标注） */
const sampleTasks = ref<Task[]>([]);

/** 任务详情统一在新窗口打开详情页 */
function openDetail(id: string) {
  window.open(`${window.location.origin}/collab-task/report/detail/${id}`, '_blank');
}

async function load() {
  try {
    // 5 个请求写入不同状态、彼此无依赖，并行发起；首屏从 5×RTT 降为 1×RTT
    const [statsRes, teamRes, teamStatsRes, sampleRes, auditRes] = await Promise.all([
      fetchStatistics('global', days.value),
      fetchTeamOverview(),
      fetchStatistics('team'),
      fetchTaskPage({ pageSize: 200 }),
      fetchTaskPage({ status: 'AUDITING', pageSize: 20 })
    ]);
    stats.value = statsRes.data;
    team.value = teamRes.data;
    teamStats.value = teamStatsRes.data;
    sampleTasks.value = sampleRes.data.list;
    auditTasks.value = auditRes.data.list;
    // 20261115-chenweihua riskOnly 参数目前被 API 层 toQuery 丢弃（P1-10 修复），
    // 这里先对样本按风险级过滤，保证「风险任务预警」展示的确实是风险任务而不是普通列表
    riskTasks.value = sampleTasks.value.filter(t => t.riskLevel === 'HIGH' || t.riskLevel === 'MID').slice(0, 20);
  } catch (e) {
    message.error(e instanceof Error ? `看板加载失败：${e.message}` : '看板加载失败，请稍后重试');
  }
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

/** 项目进度：按任务样本的主归属项目聚合完成率（20261115-chenweihua 替换原硬编码的三个假项目） */
const projectProgress = computed(() => {
  const map = new Map<string, { name: string; total: number; done: number }>();
  sampleTasks.value.forEach(t => {
    if (!t.projectId) return;
    const item = map.get(t.projectId) || { name: t.projectName || t.projectId, total: 0, done: 0 };
    item.total += 1;
    if (t.status === 'DONE') item.done += 1;
    map.set(t.projectId, item);
  });
  return [...map.values()].sort((a, b) => b.total - a.total).slice(0, 8);
});

const projectOption = computed<ECOption>(() => ({
  tooltip: {},
  grid: { left: 40, right: 44, top: 10, bottom: 30 },
  xAxis: { type: 'value', max: 100 },
  yAxis: { type: 'category', data: projectProgress.value.map(p => p.name) },
  series: [
    {
      type: 'bar',
      data: projectProgress.value.map(p => Math.round((p.done / p.total) * 100)),
      itemStyle: { color: '#2080f0' },
      label: { show: true, position: 'right', formatter: '{c}%' }
    }
  ]
}));

/** 人力负载热力图（成员 × 饱和度） */
const loadOption = computed<ECOption>(() => ({
  tooltip: {},
  grid: { left: 50, right: 20, top: 10, bottom: 40 },
  xAxis: { type: 'category', data: teamStats.value.memberLoad.map(m => m.name) },
  yAxis: { type: 'category', data: ['负载'] },
  visualMap: {
    min: 0,
    max: 3,
    orient: 'horizontal' as const,
    left: 'center',
    bottom: 0,
    inRange: { color: ['#e8f3ff', '#2080f0', '#d03050'] }
  },
  series: [
    {
      // 项目 ECOption 联合未纳入 heatmap 系列（按需注册），运行时 echarts 已支持；仅编译期断言
      type: 'heatmap' as any,
      data: teamStats.value.memberLoad.map((m, i) => [i, 0, m.workload]),
      label: { show: true, formatter: (p: any) => `${teamStats.value.memberLoad[p.data[0]].total} 项` }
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
            <NText depth="3" style="font-size: 12px">数据来源：后端任务统计接口</NText>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 管理区（原管理者工作台） -->
    <NGrid :cols="3" :x-gap="12" :y-gap="12">
      <NGi>
        <NCard title="团队任务总览" size="small">
          <NDataTable :columns="teamColumns" :data="team" :row-key="r => r.name" :pagination="false" size="small" />
        </NCard>
      </NGi>
      <NGi>
        <NCard title="项目进度总览" size="small">
          <EChartBox v-if="projectProgress.length" :option="projectOption" height="220px" />
          <NEmpty v-else description="暂无归属项目的任务" size="small" style="padding: 40px 0" />
          <NText depth="3" style="font-size: 12px; display: block; text-align: center">
            口径：最近 200 条任务 · 完成率 = 已完成 / 总数
          </NText>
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
            style="
              display: flex;
              align-items: center;
              gap: 8px;
              padding: 6px 0;
              border-bottom: 1px dashed var(--line-color, #f0f0f0);
            "
          >
            <NTag :type="t.riskLevel === 'HIGH' ? 'error' : 'warning'" size="small" :bordered="false">
              {{ t.riskLevel === 'HIGH' ? '高' : '中' }}
            </NTag>
            <NText depth="2" ellipsis style="max-width: 260px; cursor: pointer" @click="openDetail(t.id)">
              {{ t.title }}
            </NText>
            <NButton size="tiny" type="error" text style="margin-left: auto" @click="onUrge(t)">督办</NButton>
          </div>
          <NText v-if="!riskTasks.length" depth="3" style="font-size: 12px">暂无风险任务</NText>
          <NText depth="3" style="font-size: 12px; display: block; margin-top: 6px">
            口径：最近 200 条任务中的高/中风险
          </NText>
        </NCard>
      </NGi>
      <NGi>
        <NCard title="待审批 / 待验收" size="small">
          <div
            v-for="t in auditTasks"
            :key="t.id"
            style="
              display: flex;
              align-items: center;
              gap: 8px;
              padding: 6px 0;
              border-bottom: 1px dashed var(--line-color, #f0f0f0);
            "
          >
            <TaskStatusTag :status="t.status" />
            <NText depth="2" ellipsis style="max-width: 260px; cursor: pointer" @click="openDetail(t.id)">
              {{ t.title }}
            </NText>
            <NText depth="3" style="font-size: 12px; margin-left: auto">{{ t.assigneeName }}</NText>
          </div>
          <NText v-if="!auditTasks.length" depth="3" style="font-size: 12px">暂无待验收</NText>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>
