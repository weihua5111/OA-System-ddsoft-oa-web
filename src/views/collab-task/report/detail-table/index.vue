<script setup lang="ts">
/**
 * 任务明细（§6.6.2 / §6.6.5）
 * 全字段明细表；多维度分组汇总；成本台账(人工/物资/外包)；关联图谱(迷你网络)；验收全轨迹；导出 Excel/PDF(CSV)
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NButton, NCard, NDataTable, NEmpty, NSelect, NSpace, NTag, NText, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchAcceptances, fetchCosts, fetchRelations, fetchTaskPage } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Acceptance, CostItem, Task, TaskRelation } from '@/types/api/collab-task';
import { PRIORITY_LABEL, RELATION_LABEL, TASK_STATUS_LABEL } from '@/types/api/collab-task';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';
import TaskPriorityTag from '@/views/collab-task/components/TaskPriorityTag.vue';
import { usePerms } from '@/views/collab-task/composables/usePerms';

defineOptions({ name: 'CollabTaskReportDetailTable' });

const store = useCollabTaskStore();
const message = useMessage();
const { can } = usePerms();
const tasks = ref<Task[]>([]);
const groupBy = ref<'none' | 'status' | 'priority' | 'type'>('none');
const detailTask = ref<Task | null>(null);
const costs = ref<CostItem[]>([]);
const relations = ref<TaskRelation[]>([]);
const acceptances = ref<Acceptance[]>([]);

async function load() {
  tasks.value = (await fetchTaskPage({ pageSize: 200 })).data.list;
}
onMounted(load);
watch(() => store.version, load);

/** 分组汇总（§6.6.2） */
const grouped = computed(() => {
  if (groupBy.value === 'none') return [];
  const keyFn = (t: Task) => {
    if (groupBy.value === 'status') return TASK_STATUS_LABEL[t.status];
    if (groupBy.value === 'priority') return PRIORITY_LABEL[t.priority];
    return t.type;
  };
  const map = new Map<string, Task[]>();
  tasks.value.forEach(t => map.set(keyFn(t), [...(map.get(keyFn(t)) || []), t]));
  return [...map.entries()].map(([k, list]) => ({
    key: k,
    count: list.length,
    done: list.filter(t => t.status === 'DONE').length,
    avgProgress: Math.round(list.reduce((s, t) => s + t.progress, 0) / list.length)
  }));
});

/** 展开某任务：加载成本/关联/验收全轨迹 */
async function showDetail(row: Task) {
  detailTask.value = row;
  costs.value = (await fetchCosts(row.id)).data;
  relations.value = (await fetchRelations(row.id)).data;
  acceptances.value = (await fetchAcceptances(row.id)).data;
}

const columns: DataTableColumns<Task> = [
  { title: '编号', key: 'code', width: 100 },
  {
    title: '标题',
    key: 'title',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: r => h('a', { style: 'cursor:pointer;color:#2080f0', onClick: () => showDetail(r) }, r.title)
  },
  { title: '状态', key: 'status', width: 100, render: r => h(TaskStatusTag, { status: r.status }) },
  { title: '优先级', key: 'priority', width: 90, render: r => h(TaskPriorityTag, { priority: r.priority }) },
  { title: '负责人', key: 'assigneeName', width: 90 },
  { title: '类型', key: 'type', width: 80 },
  { title: '项目', key: 'projectName', width: 110 },
  { title: '计划', key: 'planRange', width: 200, render: r => `${r.planStart || '-'} ~ ${r.planEnd || '-'}` },
  { title: '工时', key: 'hours', width: 90, render: r => `${r.actualHours ?? 0}/${r.estHours ?? 0}` },
  { title: '进度', key: 'progress', width: 80, render: r => `${r.progress}%` },
  { title: '创建时间', key: 'createTime', width: 140 }
];

/** 导出 CSV（Excel/PDF 演示统一走 CSV） */
function exportCsv() {
  const header = ['编号', '标题', '状态', '优先级', '负责人', '类型', '项目', '计划开始', '计划截止', '工时', '进度'];
  const rows = tasks.value.map(t => [
    t.code,
    t.title,
    TASK_STATUS_LABEL[t.status],
    PRIORITY_LABEL[t.priority],
    t.assigneeName || '',
    t.type,
    t.projectName || '',
    t.planStart || '',
    t.planEnd || '',
    `${t.actualHours ?? 0}/${t.estHours ?? 0}`,
    `${t.progress}%`
  ]);
  const csv = `\uFEFF${[header, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n')}`;
  const a = document.createElement('a');
  a.download = `task-detail-${Date.now()}.csv`;
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.click();
  message.success('已导出明细');
}
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <NCard size="small" :bordered="true">
      <NSpace align="center" wrap>
        <span>任务明细（全字段）</span>
        <NSelect
          v-model:value="groupBy"
          style="width: 140px"
          :options="[
            { label: '不分组', value: 'none' },
            { label: '按状态', value: 'status' },
            { label: '按优先级', value: 'priority' },
            { label: '按类型', value: 'type' }
          ]"
        />
        <NButton v-if="can('task:export')" size="small" secondary @click="exportCsv">导出当前页 (CSV)</NButton>
        <NTag size="small" :bordered="false">共 {{ tasks.length }} 条</NTag>
      </NSpace>
    </NCard>

    <!-- 分组汇总 -->
    <NCard v-if="grouped.length" size="small" :bordered="true" title="多维度分组汇总">
      <div style="display: flex; gap: 12px; flex-wrap: wrap">
        <div
          v-for="g in grouped"
          :key="g.key"
          style="
            flex: 1;
            min-width: 160px;
            border: 1px solid var(--line-color, #f0f0f0);
            border-radius: 8px;
            padding: 10px;
            text-align: center;
          "
        >
          <div style="font-weight: 600">{{ g.key }}</div>
          <div style="font-size: 12px; color: #999">
            共 {{ g.count }} 项｜完成 {{ g.done }}｜均进度 {{ g.avgProgress }}%
          </div>
        </div>
      </div>
    </NCard>

    <NCard size="small" :bordered="true">
      <NDataTable :columns="columns" :data="tasks" :row-key="r => r.id" :pagination="{ pageSize: 15 }" size="small" />
    </NCard>

    <!-- 任务维度明细：成本台账 / 关联图谱 / 验收全轨迹 -->
    <NCard v-if="detailTask" size="small" :bordered="true" :title="`任务维度明细：${detailTask.title}`">
      <NSpace vertical :size="12">
        <!-- 成本台账 -->
        <div>
          <NText strong>成本台账</NText>
          <div v-for="c in costs" :key="c.id" style="font-size: 13px; padding: 4px 0">
            <NTag size="small" :bordered="false">
              {{ { LABOR: '人工', MATERIAL: '物资', OUTSOURCE: '外包' }[c.type] }}
            </NTag>
            <span style="margin-left: 8px">{{ c.name }}</span>
            <NText depth="3" style="margin-left: 12px">预估 ¥{{ c.estCost }} → 实际 ¥{{ c.actualCost }}</NText>
            <NTag v-if="c.actualCost > c.estCost" size="tiny" type="error" :bordered="false" style="margin-left: 8px">
              超支
            </NTag>
          </div>
          <NEmpty v-if="!costs.length" description="无成本记录" size="small" />
        </div>
        <!-- 关联关系（迷你图谱） -->
        <div>
          <NText strong>关联关系</NText>
          <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 6px">
            <NTag v-for="r in relations" :key="r.id" size="small" :bordered="false" type="info">
              {{ RELATION_LABEL[r.type] }}{{ r.targetId ? ` → ${r.targetId}` : ''
              }}{{ r.refNo ? `｜${r.refType} #${r.refNo}` : '' }}
            </NTag>
          </div>
          <NEmpty v-if="!relations.length" description="无关联" size="small" />
        </div>
        <!-- 验收全轨迹 -->
        <div>
          <NText strong>验收全轨迹</NText>
          <div
            v-for="a in acceptances"
            :key="a.id"
            style="font-size: 13px; padding: 6px 0; border-bottom: 1px dashed var(--line-color, #f0f0f0)"
          >
            <NTag
              size="small"
              :type="a.result === 'PASS' ? 'success' : a.result === 'REJECT' ? 'error' : 'warning'"
              :bordered="false"
            >
              {{ a.result === 'PASS' ? '通过' : a.result === 'REJECT' ? '驳回' : '待验收' }}
            </NTag>
            <span style="margin-left: 8px">{{ a.acceptorName }} {{ a.acceptTime }}</span>
            <NText v-if="a.rejectReason" depth="3" style="margin-left: 12px">原因：{{ a.rejectReason }}</NText>
            <NText depth="3" style="margin-left: 12px">综合分 {{ a.scores.total }}</NText>
          </div>
          <NEmpty v-if="!acceptances.length" description="无验收记录" size="small" />
        </div>
      </NSpace>
    </NCard>
  </div>
</template>
