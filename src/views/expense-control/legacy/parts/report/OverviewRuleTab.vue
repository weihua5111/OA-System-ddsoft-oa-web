<script setup lang="ts">
// 20261229-chenweihua：报表中心 · 科目 / 控制规则一览（RPT-07）：两张只读清单 + 导出 + 跳转维护页。
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NSpin } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { ControlRule, ExpenseSubject } from '@/types/api/expense-control';
import ExpBadge from '../../../components/ExpBadge.vue';
import {
  CONTROL_MODE_LABEL,
  CONTROL_MODE_TONE,
  REQUIREMENT_LABEL,
  SCOPE_TYPE_LABEL,
  fmtDate
} from '../../../components/labels';
import { type CsvColumn, downloadCsv, fileStamp } from '../../../components/csv';
import { errorMessageOf, expenseDataSource } from '../../../adapter';
import { EXPENSE_ROUTES, controlModeDescription } from '../../../ai-native/semantic';

const router = useRouter();
const loading = ref(true);
const error = ref('');
const subjects = ref<ExpenseSubject[]>([]);
const rules = ref<ControlRule[]>([]);
const depts = ref<Array<{ id: string; name: string }>>([]);

const subjectNameById = computed(() => new Map(subjects.value.map(s => [s.id, s.name])));
const deptNameById = computed(() => new Map(depts.value.map(d => [d.id, d.name])));

function scopeText(rule: ControlRule): string {
  if (rule.scopeType === 'GLOBAL') return '全局默认规则';
  if (rule.scopeType === 'DEPT') {
    const dept = rule.deptName || deptNameById.value.get(rule.deptId ?? '') || rule.deptId || '—';
    if (rule.subjectId || rule.subjectName) {
      const subject = rule.subjectName || subjectNameById.value.get(rule.subjectId ?? '') || rule.subjectId;
      return `${dept} / ${subject}（部门 + 科目）`;
    }
    return `${dept}（部门全部科目）`;
  }
  return `${rule.subjectName || subjectNameById.value.get(rule.subjectId ?? '') || rule.subjectId || '—'}（全部部门）`;
}

const subjectColumns: DataTableColumns<ExpenseSubject> = [
  { title: '科目编码', key: 'code', width: 100 },
  { title: '科目名称', key: 'name', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '上级科目',
    key: 'parentId',
    width: 150,
    render: row => (row.parentId ? (subjectNameById.value.get(row.parentId) ?? '—') : '顶级')
  },
  {
    title: '是否控预算',
    key: 'controlBudget',
    width: 96,
    render: row =>
      h(ExpBadge, { text: row.controlBudget ? '是' : '否', tone: row.controlBudget ? 'primary' : 'default' })
  },
  {
    title: '默认控制方式',
    key: 'defaultControlMode',
    width: 150,
    render: row =>
      h(ExpBadge, { text: CONTROL_MODE_LABEL[row.defaultControlMode], tone: CONTROL_MODE_TONE[row.defaultControlMode] })
  },
  { title: '排序', key: 'sort', width: 70 },
  {
    title: '状态',
    key: 'enabled',
    width: 84,
    render: row => h(ExpBadge, { text: row.enabled ? '启用' : '停用', tone: row.enabled ? 'success' : 'default' })
  },
  { title: '更新时间', key: 'updatedAt', width: 130, render: row => fmtDate(row.updatedAt) }
];

const ruleColumns: DataTableColumns<ControlRule> = [
  {
    title: '适用范围',
    key: 'scope',
    minWidth: 200,
    render: row =>
      h('div', { class: 'scope-cell' }, [
        h(ExpBadge, { text: SCOPE_TYPE_LABEL[row.scopeType], tone: row.scopeType === 'GLOBAL' ? 'info' : 'primary' }),
        h('span', { class: 'scope-text' }, scopeText(row))
      ])
  },
  {
    title: '控制方式',
    key: 'mode',
    width: 110,
    render: row => h(ExpBadge, { text: CONTROL_MODE_LABEL[row.mode], tone: CONTROL_MODE_TONE[row.mode] })
  },
  {
    title: '预警 / 超限阈值',
    key: 'threshold',
    width: 130,
    align: 'right',
    render: row => `${row.warnThreshold}% / ${row.overThreshold}%`
  },
  {
    title: '允许预算外 / 要求',
    key: 'outOfBudget',
    minWidth: 190,
    render: row => (row.allowOutOfBudget ? `允许 · ${REQUIREMENT_LABEL[row.outOfBudgetRequirement]}` : '不允许')
  },
  {
    title: '状态',
    key: 'enabled',
    width: 80,
    render: row => h(ExpBadge, { text: row.enabled ? '启用' : '停用', tone: row.enabled ? 'success' : 'default' })
  },
  { title: '最近更新', key: 'updatedAt', width: 140, render: row => fmtDate(row.updatedAt) }
];

const subjectExportColumns: CsvColumn<ExpenseSubject>[] = [
  { key: 'code', label: '科目编码' },
  { key: 'name', label: '科目名称' },
  { label: '上级科目', format: row => (row.parentId ? (subjectNameById.value.get(row.parentId) ?? '') : '') },
  { label: '是否控预算', format: row => (row.controlBudget ? '是' : '否') },
  { label: '默认控制方式', format: row => CONTROL_MODE_LABEL[row.defaultControlMode] },
  { label: '默认方式说明', format: row => controlModeDescription(row.defaultControlMode) },
  { key: 'sort', label: '排序' },
  { label: '状态', format: row => (row.enabled ? '启用' : '停用') }
];
const ruleExportColumns: CsvColumn<ControlRule>[] = [
  { label: '范围类型', format: row => SCOPE_TYPE_LABEL[row.scopeType] },
  { label: '适用范围', format: row => scopeText(row) },
  { label: '控制方式', format: row => CONTROL_MODE_LABEL[row.mode] },
  { label: '预警阈值(%)', format: row => String(row.warnThreshold) },
  { label: '超限阈值(%)', format: row => String(row.overThreshold) },
  { label: '允许预算外', format: row => (row.allowOutOfBudget ? '是' : '否') },
  { label: '预算外要求', format: row => (row.allowOutOfBudget ? REQUIREMENT_LABEL[row.outOfBudgetRequirement] : '') },
  { label: '状态', format: row => (row.enabled ? '启用' : '停用') }
];

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    const [subjectList, ruleList, deptList] = await Promise.all([
      expenseDataSource.listSubjects(),
      expenseDataSource.listRules(),
      expenseDataSource.listDepts()
    ]);
    subjects.value = subjectList;
    rules.value = ruleList;
    depts.value = deptList.map(d => ({ id: d.id, name: d.name }));
  } catch (err) {
    error.value = errorMessageOf(err, '加载科目与规则一览失败');
  } finally {
    loading.value = false;
  }
}

function exportSubjects(): void {
  downloadCsv(`费用科目一览-RPT-07-${fileStamp()}.csv`, subjectExportColumns, subjects.value);
}
function exportRules(): void {
  downloadCsv(`控制规则一览-RPT-07-${fileStamp()}.csv`, ruleExportColumns, rules.value);
}
function doPrint(): void {
  window.print();
}
function go(path: string): void {
  router.push(path).catch(() => undefined);
}

onMounted(() => {
  load().catch(() => undefined);
});
</script>

<template>
  <div class="tab-body">
    <div class="tab-bar no-print">
      <div class="ec-muted">只读一览：科目清单与控制规则清单；维护请前往对应页面。</div>
      <div class="tab-actions no-print">
        <NButton size="small" @click="go(EXPENSE_ROUTES.subject)">维护科目</NButton>
        <NButton size="small" @click="go(EXPENSE_ROUTES.rule)">维护规则</NButton>
        <NButton size="small" @click="exportSubjects">导出科目 CSV</NButton>
        <NButton size="small" @click="exportRules">导出规则 CSV</NButton>
        <NButton size="small" @click="doPrint">打印</NButton>
      </div>
    </div>

    <div v-if="loading" class="state no-print"><NSpin size="small" description="正在加载科目与规则…" /></div>
    <div v-else-if="error" class="state err no-print" role="alert">
      <p>{{ error }}</p>
      <NButton size="small" @click="load">重试</NButton>
    </div>
    <template v-else>
      <section class="block">
        <h4 class="block-title">费用科目清单（{{ subjects.length }}）</h4>
        <NEmpty v-if="!subjects.length" description="暂无费用科目" size="small" />
        <NDataTable
          v-else
          :columns="subjectColumns"
          :data="subjects"
          :row-key="(row: ExpenseSubject) => row.id"
          :pagination="{ pageSize: 10 }"
          :scroll-x="1000"
          size="small"
        />
      </section>
      <section class="block">
        <h4 class="block-title">控制规则清单（{{ rules.length }}）</h4>
        <NEmpty v-if="!rules.length" description="暂无控制规则（将按默认柔性规则 80% / 100% 判定）" size="small" />
        <NDataTable
          v-else
          :columns="ruleColumns"
          :data="rules"
          :row-key="(row: ControlRule) => row.id"
          :pagination="{ pageSize: 10 }"
          :scroll-x="1040"
          size="small"
        />
      </section>
    </template>
  </div>
</template>

<style scoped>
.tab-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.tab-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.tab-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 160px;
}
.err p {
  margin: 0;
  color: var(--ec-error);
  font-size: 13px;
}
.block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.block-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--ec-text);
}
:deep(.scope-cell) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
:deep(.scope-text) {
  color: var(--ec-text-2);
  font-size: 12px;
}
</style>
