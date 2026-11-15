<script setup lang="ts">
/**
 * 指标在线动态监测 — 督办任务页签（FR-SUP-01~04）
 * 依赖：../../data/service、../../constants
 * 被依赖：../../ticket.vue
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NButton, NProgress, NTag, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { Supervision, SupervisionAction } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { useIndicatorStore } from '../../store';
import { LAMP_META, STATUS_TAG_TYPE } from '../../constants';
import { errText, fmtNum } from '../../utils';

const store = useIndicatorStore();
const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const list = ref<Supervision[]>([]);

const ACTION_LABEL: Record<SupervisionAction, string> = { urge: '催办', complete: '办结', delay: '申请延期' };

function actionLabel(r: Supervision, a: SupervisionAction) {
  if (a === 'urge') return `催办${r.urged ? `(${r.urged})` : ''}`;
  if (a === 'complete' && r.status === '申请办结') return '确认办结';
  return ACTION_LABEL[a];
}

const stats = computed(() => {
  const doing = list.value.filter(s => s.status === '办理中' || s.status === '逾期办理中').length;
  const done = list.value.filter(s => s.status === '已办结').length;
  const delay = list.value.filter(s => s.status === '申请延期').length;
  const overdue = list.value.filter(s => s.status === '逾期办理中').length;
  const rate = list.value.length ? (done / list.value.length) * 100 : 0;
  return [
    { label: '督办任务总数', value: String(list.value.length), extra: '年度重点 / 专项 / 整改', color: '' },
    {
      label: '办理中',
      value: String(doing),
      extra: `含逾期 ${overdue} 项`,
      color: doing ? LAMP_META.watch.color : LAMP_META.normal.color
    },
    { label: '已办结', value: String(done), extra: `办结率 ${fmtNum(rate, 1)}%`, color: LAMP_META.normal.color },
    {
      label: '申请延期',
      value: String(delay),
      extra: '需运监审核',
      color: delay ? LAMP_META.warn.color : LAMP_META.normal.color
    }
  ];
});

function unitName(id: string) {
  return store.flatOrgs.find(o => o.id === id)?.name ?? id;
}

function progressColor(row: Supervision) {
  if (row.progress >= 100) return LAMP_META.normal.color;
  if (row.status === '逾期办理中') return LAMP_META.warn.color;
  return row.progress >= 60 ? 'rgb(var(--primary-color))' : LAMP_META.watch.color;
}

function actionsOf(row: Supervision): SupervisionAction[] {
  if (row.status === '办理中' || row.status === '逾期办理中') return ['urge', 'complete', 'delay'];
  if (row.status === '申请延期') return ['urge', 'complete'];
  if (row.status === '申请办结') return ['complete'];
  return [];
}

async function run(row: Supervision, action: SupervisionAction) {
  try {
    await DS.mutate('supervisionAction', { id: row.id, action });
    message.success(
      action === 'urge' ? `已向「${row.content}」责任单位发送催办通知` : `督办任务已${ACTION_LABEL[action]}`
    );
    store.bump();
  } catch (err) {
    message.error(err instanceof Error ? err.message : '操作失败');
  }
}

function onAction(row: Supervision, action: SupervisionAction) {
  if (action === 'urge') {
    run(row, action);
    return;
  }
  dialog.warning({
    title: ACTION_LABEL[action],
    content: () =>
      h('p', { style: { margin: '0' } }, ['确定对「', h('b', null, row.content), `」执行${ACTION_LABEL[action]}？`]),
    positiveText: ACTION_LABEL[action],
    negativeText: '取消',
    onPositiveClick: () => run(row, action)
  });
}

const columns: DataTableColumns<Supervision> = [
  { title: '编号', key: 'id', width: 110 },
  { title: '任务内容', key: 'content', minWidth: 240, render: r => h('b', null, r.content) },
  {
    title: '类型',
    key: 'type',
    width: 110,
    render: r => h(NTag, { size: 'small', type: 'info', bordered: false }, { default: () => r.type })
  },
  { title: '责任部门', key: 'dept', width: 130 },
  { title: '责任单位', key: 'unitId', width: 130, render: r => unitName(r.unitId) },
  { title: '计划完成', key: 'planDate', width: 110 },
  {
    title: '进度',
    key: 'progress',
    width: 160,
    render: r =>
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
        h(NProgress, {
          type: 'line',
          percentage: r.progress,
          color: progressColor(r),
          showIndicator: false,
          height: 8,
          style: { flex: '1 1 auto' }
        }),
        h('b', { style: { fontSize: '12px', fontVariantNumeric: 'tabular-nums' } }, `${r.progress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 110,
    align: 'center',
    render: r =>
      h(
        NTag,
        { size: 'small', type: STATUS_TAG_TYPE[r.status] ?? 'default', bordered: false },
        { default: () => r.status }
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: r => {
      const acts = actionsOf(r);
      if (!acts.length) return '--';
      return h(
        'div',
        { style: { display: 'flex', gap: '12px' } },
        acts.map(a =>
          h(
            NButton,
            { text: true, type: 'primary', size: 'small', onClick: () => onAction(r, a) },
            { default: () => actionLabel(r, a) }
          )
        )
      );
    }
  }
];

const pagination = computed(() => ({ pageSize: 15, showSizePicker: true, pageSizes: [15, 30, 50] }));

async function load() {
  loading.value = true;
  try {
    if (!store.orgs.length) await store.loadOrgs();
    const res = await DS.get('supervision');
    list.value = res.list;
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
    store.touch();
  }
}

onMounted(load);
watch(() => store.version, load);
</script>

<template>
  <div class="im-sup">
    <div class="im-sup__stats">
      <NCard v-for="s in stats" :key="s.label" size="small" :bordered="false">
        <NStatistic :label="s.label" :value="s.value" tabular-nums>
          <template #default>
            <span :style="s.color ? { color: s.color } : undefined">{{ s.value }}</span>
          </template>
        </NStatistic>
        <div class="im-sup__extra">{{ s.extra }}</div>
      </NCard>
    </div>

    <NCard size="small" :bordered="false">
      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="list"
          :pagination="pagination"
          :scroll-x="1420"
          size="small"
          :row-key="(r: Supervision) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无督办任务" />
          </template>
        </NDataTable>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.im-sup {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-sup__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.im-sup__extra {
  margin-top: 8px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.65);
}

@media (width <= 1100px) {
  .im-sup__stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
