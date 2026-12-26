<script setup lang="ts">
// 20261114-chenweihua：商机推进里程碑面板——逾期=待完成且到期日已过，逾期天数取数据层派生，完成回写 doneAt。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NIcon, NTag, NTooltip } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { HelpCircleOutline } from '@vicons/ionicons5';
import {
  type Milestone,
  completeMilestone,
  isMilestoneOverdue,
  odb,
  oppOf,
  overdueDaysOf,
  overdueMilestones
} from '../demo/opportunity';
import { useFitPageSize } from './useFitPageSize';

const oppFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const statusOptions = [
  { label: '待完成', value: 'pending' },
  { label: '已完成', value: 'done' },
  { label: '已逾期', value: 'overdue' }
];
const oppOptions = computed(() => {
  const ids = [...new Set(odb.milestones.map(m => m.oppId))];
  return ids.map(id => ({ label: oppOf(id)?.title ?? id, value: id }));
});

const filtered = computed(() =>
  odb.milestones.filter(m => {
    if (oppFilter.value && m.oppId !== oppFilter.value) return false;
    if (statusFilter.value === 'overdue') return isMilestoneOverdue(m);
    if (statusFilter.value && m.status !== statusFilter.value) return false;
    return true;
  })
);

// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function showOverdue(): void {
  statusFilter.value = 'overdue';
  oppFilter.value = null;
}
function focusOpp(oppId: string): void {
  oppFilter.value = oppId;
  statusFilter.value = null;
}
defineExpose({ showOverdue, focusOpp });

function statusCell(m: Milestone) {
  if (m.status === 'done') return h(NTag, { size: 'small', type: 'success', bordered: false }, () => '已完成');
  if (isMilestoneOverdue(m)) return h(NTag, { size: 'small', type: 'error', bordered: false }, () => '已逾期');
  return h(NTag, { size: 'small', type: 'warning', bordered: false }, () => '待完成');
}

const columns: DataTableColumns<Milestone> = [
  {
    title: '商机',
    key: 'oppId',
    minWidth: 190,
    render: m => {
      const o = oppOf(m.oppId);
      return h('div', { class: 'p-name' }, [h('div', o?.title ?? '—'), h('div', { class: 'p-sub' }, o?.oppNo ?? '')]);
    }
  },
  { title: '里程碑', key: 'name', width: 120 },
  { title: '负责人', key: 'owner', width: 150 },
  { title: '到期日', key: 'dueAt', width: 105, render: m => h('span', { class: 'num' }, m.dueAt) },
  { title: '状态', key: 'status', width: 95, render: m => statusCell(m) },
  {
    title: '逾期天数',
    key: 'overdue',
    width: 90,
    render: m => {
      const d = overdueDaysOf(m);
      return d > 0 ? h('span', { class: 'danger num' }, `${d} 天`) : h('span', { class: 'muted' }, '—');
    }
  },
  { title: '完成时间', key: 'doneAt', width: 105, render: m => h('span', { class: 'num' }, m.doneAt ?? '—') },
  {
    title: '操作',
    key: 'op',
    width: 80,
    render: m =>
      m.status === 'pending'
        ? h(
            NButton,
            { size: 'tiny', type: 'primary', quaternary: true, onClick: () => completeMilestone(m.id) },
            { default: () => '完成' }
          )
        : h('span', { class: 'muted' }, '已归档')
  }
];
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明收成标题后的疑问号（与页头 desc 同款），筛选与标题同排靠右 -->
    <div class="p-head">
      <h3 class="p-title">推进里程碑（{{ filtered.length }} / {{ odb.milestones.length }} 项）</h3>
      <NTooltip trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '420px' }">
        <template #trigger>
          <NIcon class="p-help" :size="15" :component="HelpCircleOutline" />
        </template>
        里程碑绑定商机推进节奏，逾期 = 待完成且到期日已过；当前逾期 {{ overdueMilestones().length }} 项。
        完成后回写完成时间，逾期项保留留痕供复盘追溯。
      </NTooltip>
      <div class="toolbar">
        <NSelect
          :value="oppFilter"
          :options="oppOptions"
          placeholder="按商机筛选"
          clearable
          filterable
          class="sel-wide"
          @update:value="(v: string | null) => (oppFilter = v)"
        />
        <NSelect
          :value="statusFilter"
          :options="statusOptions"
          placeholder="状态"
          clearable
          class="sel"
          @update:value="(v: string | null) => (statusFilter = v)"
        />
        <NButton size="small" quaternary type="warning" @click="showOverdue">只看逾期</NButton>
      </div>
    </div>
    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      striped
      :columns="columns"
      :data="filtered"
      :row-key="(m: Milestone) => m.id"
      :pagination="pagination"
      :scroll-x="950"
      :max-height="420"
    />
  </section>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题行——标题 + 疑问号口径说明 + 筛选同排靠右；窄屏放不下时折行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.p-title {
  flex: 0 0 auto;
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.p-help {
  flex: 0 0 auto;
  color: var(--pv-faint);
  cursor: help;
  transition: color 0.15s;
}
.p-help:hover {
  color: var(--pv-primary);
}
.toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-left: auto;
}
.sel {
  width: 130px;
}
.sel-wide {
  width: 260px;
}
:deep(.p-name) {
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.p-sub) {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.danger) {
  color: var(--pv-error);
  font-weight: 600;
}
:deep(.muted) {
  color: var(--pv-faint);
}
</style>
