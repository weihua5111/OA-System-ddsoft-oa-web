<script setup lang="ts">
/**
 * 工作量视图（P2-09）：成员 × 周容量 vs 已分配预估工时，过载高亮 + 改派再平衡。
 * 容量默认 40h/周（可在页面上调整）；数据来自任务分页（最近 500 条，口径已标注）。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NButton, NCard, NDataTable, NInputNumber, NSelect, NSpace, NTag, NText, useMessage } from 'naive-ui';
import { assignTask, fetchTaskPage, fetchUsers } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Task, UserInfo } from '@/types/api/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';

defineOptions({ name: 'CollabTaskWorkload' });

const store = useCollabTaskStore();
const message = useMessage();
const { can } = usePerms();
const tasks = ref<Task[]>([]);
const users = ref<UserInfo[]>([]);
const capacity = ref(40);
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    const [t, u] = await Promise.all([fetchTaskPage({ pageSize: 500 }), fetchUsers()]);
    tasks.value = t.data.list;
    users.value = u.data;
  } catch (e) {
    message.error(e instanceof Error ? `工作量加载失败：${e.message}` : '工作量加载失败，请稍后重试');
  } finally {
    loading.value = false;
  }
}
onMounted(load);
watch(() => store.version, load);

/** 周一为周起点 */
function weekStart(d: Date): string {
  const day = (d.getDay() + 6) % 7;
  const monday = new Date(d);
  monday.setDate(d.getDate() - day);
  return monday.toISOString().slice(0, 10);
}

const weeks = computed(() => {
  const set = new Set<string>();
  const now = new Date();
  for (let i = 0; i < 4; i += 1) {
    const d = new Date(now);
    d.setDate(now.getDate() + i * 7);
    set.add(weekStart(d));
  }
  return [...set].sort();
});

interface LoadRow {
  userId: string;
  name: string;
  hours: Record<string, number>;
  total: number;
  overloaded: boolean;
}

const rows = computed<LoadRow[]>(() => {
  const map = new Map<string, LoadRow>();
  users.value.forEach(u => {
    map.set(String(u.id), { userId: String(u.id), name: u.name, hours: {}, total: 0, overloaded: false });
  });
  tasks.value.forEach(t => {
    if (!t.assigneeId || !t.planStart || ['DONE', 'CANCELLED', 'VOID'].includes(t.status)) return;
    const row = map.get(t.assigneeId);
    if (!row) return;
    const wk = weekStart(new Date(t.planStart));
    const hours = Number(t.estHours) || 0;
    row.hours[wk] = (row.hours[wk] || 0) + hours;
    row.total += hours;
  });
  const list = [...map.values()].filter(r => r.total > 0);
  list.forEach(r => {
    r.overloaded = weeks.value.some(w => (r.hours[w] || 0) > capacity.value);
  });
  return list.sort((a, b) => b.total - a.total);
});

const columns = computed(() => [
  { title: '成员', key: 'name', width: 120 },
  ...weeks.value.map(w => ({
    title: `${w.slice(5)} 周`,
    key: w,
    width: 110,
    render: (r: LoadRow) => {
      const hours = r.hours[w] || 0;
      const over = hours > capacity.value;
      return hours
        ? h('span', { style: over ? 'color:#d03050;font-weight:600' : '' }, `${hours}h${over ? ' ⚠' : ''}`)
        : '-';
    }
  })),
  { title: '合计', key: 'total', width: 90, render: (r: LoadRow) => `${r.total}h` },
  {
    title: '状态',
    key: 'overloaded',
    width: 90,
    render: (r: LoadRow) =>
      r.overloaded
        ? h(NTag, { size: 'small', type: 'error', bordered: false }, { default: () => '过载' })
        : h(NTag, { size: 'small', type: 'success', bordered: false }, { default: () => '正常' })
  }
]);

/* 改派再平衡：选中成员的任务逐条改派 */
const reassignUser = ref<string>('');
const reassignTarget = ref<string | null>(null);

async function doReassign() {
  if (!reassignUser.value || !reassignTarget.value) {
    message.warning('请选择源成员与目标成员');
    return;
  }
  const mine = tasks.value.filter(t => t.assigneeId === reassignUser.value && !['DONE', 'CANCELLED', 'VOID'].includes(t.status));
  if (!mine.length) {
    message.info('该成员当前没有进行中任务');
    return;
  }
  const results = await Promise.allSettled(mine.map(t => assignTask(t.id, reassignTarget.value!, '工作量再平衡')));
  const ok = results.filter(r => r.status === 'fulfilled').length;
  message.success(`已改派 ${ok}/${mine.length} 个任务`);
  store.bump();
}

const userOptions = computed(() => users.value.map(u => ({ label: u.name, value: String(u.id) })));
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <NCard size="small" :bordered="true">
      <NSpace align="center" wrap>
        <NText>周容量标准</NText>
        <NInputNumber :value="capacity" :min="1" :max="168" size="small" style="width: 100px" @update:value="(v: number | null) => (capacity = v ?? 40)" />
        <NText depth="3" style="font-size: 12px">小时/周 · 口径：最近 500 条未完成任务的预估工时，按计划开始周归集</NText>
      </NSpace>
    </NCard>

    <NCard title="成员工作量（未来 4 周）" size="small" :bordered="true">
      <NDataTable :columns="columns" :data="rows" :loading="loading" :row-key="(r: LoadRow) => r.userId" :pagination="false" size="small" />
    </NCard>

    <NCard v-if="can('task:assign')" title="改派再平衡" size="small" :bordered="true">
      <NSpace align="center" wrap>
        <NSelect :value="reassignUser" :options="userOptions" placeholder="源成员" filterable style="width: 160px" @update:value="(v: string) => (reassignUser = v)" />
        <NText>→</NText>
        <NSelect :value="reassignTarget" :options="userOptions" placeholder="目标成员" filterable clearable style="width: 160px" @update:value="(v: string | null) => (reassignTarget = v)" />
        <NButton size="small" type="primary" secondary @click="doReassign">批量改派其未完成任务</NButton>
      </NSpace>
    </NCard>
  </div>
</template>