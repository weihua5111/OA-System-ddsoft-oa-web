<script setup lang="ts">
/**
 * 指标在线动态监测 — 首页督查督办任务
 * 依赖：@/types/api/indicator
 * 被依赖：home.vue
 */
import { computed, h } from 'vue';
import { useRouter } from 'vue-router';
import type { DataTableColumns } from 'naive-ui';
import { NTag } from 'naive-ui';
import type { Supervision } from '@/types/api/indicator';
import { LAMP_META } from '../../constants';

const props = defineProps<{ list: Supervision[] }>();

const router = useRouter();

const stat = computed(() => {
  const count = (status: string) => props.list.filter(s => s.status === status).length;
  const total = props.list.length;
  const done = count('已办结');
  return {
    total,
    done,
    rate: total ? Math.round((done / total) * 100) : 0,
    doing: count('办理中'),
    applyDone: count('申请办结'),
    delay: count('申请延期'),
    overdue: count('逾期办理中'),
    cancel: count('已取消')
  };
});

const cells = computed(() => [
  { label: '全年任务总数', value: stat.value.total, color: '' },
  { label: '累计办结', value: stat.value.done, color: LAMP_META.normal.color },
  { label: '累计完成率', value: `${stat.value.rate}%`, color: 'rgb(var(--primary-color))' },
  { label: '正常办理中', value: stat.value.doing, color: '' },
  { label: '申请办结', value: stat.value.applyDone, color: LAMP_META.watch.color },
  { label: '申请延期', value: stat.value.delay, color: LAMP_META.watch.color },
  { label: '逾期办理中', value: stat.value.overdue, color: LAMP_META.warn.color },
  { label: '已取消', value: stat.value.cancel, color: 'rgb(var(--base-text-color) / 0.45)' }
]);

function tagType(status: string): 'default' | 'info' | 'success' | 'warning' | 'error' {
  if (status === '已办结') return 'success';
  if (status === '逾期办理中') return 'error';
  if (status === '办理中') return 'info';
  return 'warning';
}

const columns: DataTableColumns<Supervision> = [
  {
    title: '任务',
    key: 'content',
    ellipsis: { tooltip: true },
    render: row => (row.content.length > 12 ? `${row.content.slice(0, 12)}…` : row.content)
  },
  { title: '责任部门', key: 'dept', width: 120 },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: row => h(NTag, { size: 'small', type: tagType(row.status), bordered: false }, { default: () => row.status })
  }
];

const rows = computed(() => props.list.slice(0, 4));

function goBoard() {
  router.push('/indicator/ticket');
}
</script>

<template>
  <NCard title="督查督办任务" size="small" :bordered="false" class="im-sup">
    <template #header-extra>
      <NButton text size="tiny" type="primary" @click="goBoard">督办看板 →</NButton>
    </template>

    <div class="im-sup__stats">
      <div v-for="c in cells" :key="c.label" class="im-sup__stat">
        <b :style="{ color: c.color || 'rgb(var(--base-text-color))' }">{{ c.value }}</b>
        <span>{{ c.label }}</span>
      </div>
    </div>

    <NDataTable
      size="small"
      :columns="columns"
      :data="rows"
      :bordered="false"
      :single-line="false"
      class="im-sup__table"
    />
  </NCard>
</template>

<style scoped>
/* 20261115-chenweihua：8 项统计整体居中排列，数字与标签在各自格内水平居中 */
.im-sup__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 12px;
  text-align: center;
}

.im-sup__stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.im-sup__stat b {
  font-size: 18px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.im-sup__stat span {
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.55);
}
</style>
