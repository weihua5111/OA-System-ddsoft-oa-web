<script setup lang="ts">
// 20261115-chenweihua：操作日志（审计留痕：谁/何时/做了什么/对象，筛选 + 导出 CSV）。
// 依赖：demo/store、types/api/exam、ExPage/ExBadge。
import { computed, h, ref } from 'vue';
import { type DataTableColumns, NDataTable } from 'naive-ui';
import type { AuditLog } from '@/types/api/exam';
import { EXAM_ROLE_LABEL } from '@/types/api/exam';
import { db, pushToast } from './demo/store';
import { C } from './demo/theme';
import ExPage from './components/ExPage.vue';
import ExBadge from './components/ExBadge.vue';

const keyword = ref('');
const roleFilter = ref<string | null>(null);
const page = ref(1);
const pageSize = 15;

const roleOptions = Object.keys(EXAM_ROLE_LABEL).map(r => ({
  label: EXAM_ROLE_LABEL[r as AuditLog['role']],
  value: r
}));
const roleColor: Record<string, string> = {
  admin: C.blue,
  author: C.teal,
  proctor: C.amber,
  grader: C.magenta,
  candidate: C.green
};

const filtered = computed(() =>
  db.auditLogs.filter(l => {
    if (roleFilter.value && l.role !== roleFilter.value) return false;
    if (keyword.value && !`${l.actor}${l.action}${l.target}${l.detail}`.includes(keyword.value)) return false;
    return true;
  })
);
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize));
const fmtTime = (t: number) => new Date(t).toLocaleString('zh-CN', { hour12: false });

const columns: DataTableColumns<AuditLog> = [
  { title: '时间', key: 'time', width: 170, render: row => h('span', { class: 'mono' }, fmtTime(row.time)) },
  { title: '操作人', key: 'actor', width: 100 },
  {
    title: '角色',
    key: 'role',
    width: 110,
    render: row => h(ExBadge, { text: EXAM_ROLE_LABEL[row.role], color: roleColor[row.role] })
  },
  { title: '动作', key: 'action', width: 120 },
  { title: '对象', key: 'target', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '详情', key: 'detail', minWidth: 200, ellipsis: { tooltip: true } }
];

// CSV 单元格转义：先中和公式注入前缀（= + - @ 及制表符/回车），再包裹双引号
function csvCell(value: unknown): string {
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
function exportCsv(): void {
  const header = '时间,操作人,角色,动作,对象,详情';
  const lines = filtered.value.map(l =>
    [fmtTime(l.time), l.actor, EXAM_ROLE_LABEL[l.role], l.action, l.target, l.detail].map(csvCell).join(',')
  );
  const blob = new Blob([`\uFEFF${header}\n${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '考试操作日志.csv';
  a.click();
  URL.revokeObjectURL(url);
  pushToast('success', `已导出 ${filtered.value.length} 条日志`);
}
</script>

<template>
  <ExPage title="操作日志" :desc="`共 ${db.auditLogs.length} 条 · 考试全流程审计留痕`">
    <template #actions>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
    </template>

    <div class="l-toolbar">
      <NInput
        :value="keyword"
        size="small"
        placeholder="搜索操作人 / 动作 / 对象"
        clearable
        class="tb-search"
        @update:value="(v: any) => (keyword = v)"
      />
      <NSelect
        :value="roleFilter"
        size="small"
        :options="roleOptions"
        placeholder="角色"
        clearable
        class="tb-select"
        @update:value="(v: any) => (roleFilter = v)"
      />
    </div>
    <NDataTable
      :columns="columns"
      :data="paged"
      :row-key="(r: AuditLog) => r.id"
      size="small"
      :bordered="false"
      :max-height="560"
      :pagination="{ page, pageSize, itemCount: filtered.length, onUpdatePage: (p: number) => (page = p) }"
    />
  </ExPage>
</template>

<style scoped>
.l-toolbar {
  display: flex;
  gap: 8px;
}
.tb-search {
  width: 280px;
}
.tb-select {
  width: 140px;
}
.mono {
  font-variant-numeric: tabular-nums;
  font-size: 12px;
}
</style>
