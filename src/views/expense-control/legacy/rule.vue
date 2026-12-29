<script setup lang="ts">
// 20261229-chenweihua：费用控制规则页（规则列表、大白话配置、匹配顺序说明、启用/停用）。
// 匹配顺序：部门+科目 → 科目 → 部门 → 全局 → 默认柔性（80% / 100%），与 semantic/rules 的 matchControlRule 一致。
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NPopconfirm, NSpin } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { ControlRule, ExpenseControlMode, RuleScopeType } from '@/types/api/expense-control';
import ExpPage from '../components/ExpPage.vue';
import ExpBadge from '../components/ExpBadge.vue';
import {
  CONTROL_MODE_LABEL,
  CONTROL_MODE_TONE,
  REQUIREMENT_LABEL,
  SCOPE_TYPE_LABEL,
  fmtDate
} from '../components/labels';
import { type CsvColumn, downloadCsv, fileStamp } from '../components/csv';
import { useExpenseMeta } from '../components/use-expense-meta';
import { errorMessageOf, expenseDataSource } from '../adapter';
import { EXPENSE_ROUTES, buildExpensePageTask, controlModeDescription } from '../ai-native/semantic';
import RuleEditModal from './parts/RuleEditModal.vue';

const router = useRouter();
const { depts, subjects, loadMeta } = useExpenseMeta();

const loading = ref(true);
const error = ref('');
const rules = ref<ControlRule[]>([]);
const showModal = ref(false);
const editing = ref<ControlRule | null>(null);

const MODE_DESC = {
  NONE: controlModeDescription('NONE'),
  SOFT: controlModeDescription('SOFT'),
  RIGID: controlModeDescription('RIGID')
} as Record<ExpenseControlMode, string>;

const SCOPE_ORDER: Record<RuleScopeType, number> = { DEPT: 0, SUBJECT: 1, GLOBAL: 2 };
const stats = computed(() => ({
  total: rules.value.length,
  enabled: rules.value.filter(r => r.enabled).length,
  rigid: rules.value.filter(r => r.mode === 'RIGID').length,
  soft: rules.value.filter(r => r.mode === 'SOFT').length,
  none: rules.value.filter(r => r.mode === 'NONE').length
}));

function scopeText(rule: ControlRule): string {
  if (rule.scopeType === 'GLOBAL') return '全局默认规则';
  if (rule.scopeType === 'DEPT') {
    const dept = rule.deptName || depts.value.find(d => d.id === rule.deptId)?.name || rule.deptId || '未选择部门';
    if (rule.subjectId || rule.subjectName) {
      const subject = rule.subjectName || subjects.value.find(s => s.id === rule.subjectId)?.name || rule.subjectId;
      return `${dept} / ${subject}（部门 + 科目）`;
    }
    return `${dept}（部门全部科目）`;
  }
  const subject =
    rule.subjectName || subjects.value.find(s => s.id === rule.subjectId)?.name || rule.subjectId || '未选择科目';
  return `${subject}（全部部门）`;
}

const columns: DataTableColumns<ControlRule> = [
  {
    title: '匹配优先级',
    key: 'priority',
    width: 96,
    render: row => {
      let label = '4 · 全局';
      if (row.scopeType === 'DEPT' && row.subjectId) label = '1 · 部门+科目';
      else if (row.scopeType === 'SUBJECT') label = '2 · 科目';
      else if (row.scopeType === 'DEPT') label = '3 · 部门';
      return h(ExpBadge, { text: label, tone: row.scopeType === 'GLOBAL' ? 'info' : 'primary' });
    }
  },
  {
    title: '适用范围',
    key: 'scope',
    minWidth: 210,
    render: row =>
      h('div', { class: 'scope-cell' }, [
        h(ExpBadge, { text: SCOPE_TYPE_LABEL[row.scopeType], tone: row.scopeType === 'GLOBAL' ? 'info' : 'primary' }),
        h('span', { class: 'scope-text' }, scopeText(row))
      ])
  },
  {
    title: '控制方式（说明）',
    key: 'mode',
    minWidth: 260,
    render: row =>
      h('div', { class: 'mode-cell' }, [
        h(ExpBadge, { text: CONTROL_MODE_LABEL[row.mode], tone: CONTROL_MODE_TONE[row.mode] }),
        h('span', { class: 'mode-desc' }, MODE_DESC[row.mode])
      ])
  },
  {
    title: '预警阈值',
    key: 'warnThreshold',
    width: 96,
    align: 'right',
    render: row => h('span', { class: 'ec-num' }, `${row.warnThreshold}%`)
  },
  {
    title: '超限阈值',
    key: 'overThreshold',
    width: 96,
    align: 'right',
    render: row => h('span', { class: 'ec-num' }, `${row.overThreshold}%`)
  },
  {
    title: '允许预算外',
    key: 'allowOutOfBudget',
    width: 96,
    render: row =>
      h(ExpBadge, { text: row.allowOutOfBudget ? '允许' : '不允许', tone: row.allowOutOfBudget ? 'success' : 'error' })
  },
  {
    title: '预算外要求',
    key: 'outOfBudgetRequirement',
    width: 108,
    render: row => (row.allowOutOfBudget ? REQUIREMENT_LABEL[row.outOfBudgetRequirement] : '—')
  },
  {
    title: '状态',
    key: 'enabled',
    width: 80,
    render: row => h(ExpBadge, { text: row.enabled ? '启用' : '停用', tone: row.enabled ? 'success' : 'default' })
  },
  {
    title: '最近更新',
    key: 'updatedAt',
    width: 150,
    render: row =>
      h('div', { class: 'updated-cell' }, [
        h('span', { class: 'ec-num' }, fmtDate(row.updatedAt)),
        h('span', { class: 'ec-muted' }, row.updatedBy || '—')
      ])
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: row =>
      h('div', { class: 'ec-row-actions' }, [
        h(
          NButton,
          { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(row) },
          { default: () => '编辑' }
        ),
        row.enabled
          ? h(
              NPopconfirm,
              { positiveText: '确认停用', negativeText: '取消', onPositiveClick: () => toggleEnabled(row) },
              {
                trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, { default: () => '停用' }),
                default: () =>
                  '停用后该规则不再参与匹配，相关费用将按更宽泛的规则或默认柔性规则（80%/100%）判定，确认停用？'
              }
            )
          : h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'success', onClick: () => toggleEnabled(row) },
              { default: () => '启用' }
            )
      ])
  }
];

const exportColumns: CsvColumn<ControlRule>[] = [
  { label: '匹配优先级', format: row => String(SCOPE_ORDER[row.scopeType] + 1) },
  { label: '范围类型', format: row => SCOPE_TYPE_LABEL[row.scopeType] },
  { label: '适用范围', format: row => scopeText(row) },
  { label: '控制方式', format: row => CONTROL_MODE_LABEL[row.mode] },
  { label: '控制方式说明', format: row => MODE_DESC[row.mode] },
  { label: '预警阈值(%)', format: row => String(row.warnThreshold) },
  { label: '超限阈值(%)', format: row => String(row.overThreshold) },
  { label: '允许预算外', format: row => (row.allowOutOfBudget ? '是' : '否') },
  { label: '预算外要求', format: row => (row.allowOutOfBudget ? REQUIREMENT_LABEL[row.outOfBudgetRequirement] : '') },
  { label: '状态', format: row => (row.enabled ? '启用' : '停用') },
  { key: 'updatedAt', label: '最近更新' },
  { key: 'updatedBy', label: '更新人' }
];

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    rules.value = await expenseDataSource.listRules();
  } catch (err) {
    error.value = errorMessageOf(err, '加载控制规则失败');
    rules.value = [];
  } finally {
    loading.value = false;
  }
}

function openCreate(): void {
  editing.value = null;
  showModal.value = true;
}
function openEdit(row: ControlRule): void {
  editing.value = row;
  showModal.value = true;
}

async function toggleEnabled(row: ControlRule): Promise<void> {
  error.value = '';
  try {
    await expenseDataSource.saveRule({
      id: row.id,
      scopeType: row.scopeType,
      deptId: row.deptId ?? null,
      subjectId: row.subjectId ?? null,
      mode: row.mode,
      warnThreshold: row.warnThreshold,
      overThreshold: row.overThreshold,
      allowOutOfBudget: row.allowOutOfBudget,
      outOfBudgetRequirement: row.outOfBudgetRequirement,
      enabled: !row.enabled
    });
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '更新规则状态失败');
  }
}

function exportCsv(): void {
  downloadCsv(`控制规则-${fileStamp()}.csv`, exportColumns, rules.value);
}
function goAi(): void {
  router
    .push({
      path: EXPENSE_ROUTES.workspace,
      query: { task: buildExpensePageTask('解读', EXPENSE_ROUTES.rule), from: EXPENSE_ROUTES.rule }
    })
    .catch(() => undefined);
}

onMounted(async () => {
  try {
    await loadMeta();
  } catch {
    // 规则页无部门/科目名称时退化为 ID 展示，不阻塞规则加载
  }
  await load();
});
</script>

<template>
  <ExpPage
    title="控制规则"
    desc="配置费用控制方式与预算外要求。匹配顺序：部门 + 科目 → 科目 → 部门 → 全局 → 默认柔性规则（预警 80%、超限 100%）；同范围只允许一条规则。"
  >
    <template #actions>
      <NButton size="small" @click="goAi">AI 本页解读</NButton>
      <NButton size="small" class="no-print" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" class="no-print" @click="openCreate">＋ 新增规则</NButton>
    </template>

    <div class="ec-summary-row no-print">
      <span>
        规则总数：
        <b>{{ stats.total }}</b>
      </span>
      <span>
        启用中：
        <b>{{ stats.enabled }}</b>
      </span>
      <span>
        刚性控制：
        <b>{{ stats.rigid }}</b>
      </span>
      <span>
        柔性控制：
        <b>{{ stats.soft }}</b>
      </span>
      <span>
        不控制：
        <b>{{ stats.none }}</b>
      </span>
    </div>

    <section class="ec-panel explain-panel">
      <div class="ec-panel-head">
        <h3 class="ec-panel-title">规则怎么匹配（大白话）</h3>
        <span class="ec-panel-extra">保存后立即用于预算试算与费用提交判定</span>
      </div>
      <ol class="order-list">
        <li>
          <b>1. 部门 + 科目</b>
          ：最具体，优先命中。
        </li>
        <li>
          <b>2. 科目</b>
          ：对所有部门的该科目生效。
        </li>
        <li>
          <b>3. 部门</b>
          ：对该部门全部科目生效。
        </li>
        <li>
          <b>4. 全局</b>
          ：兜底规则，其他规则都没命中的部门/科目按它执行。
        </li>
        <li>
          <b>5. 默认规则</b>
          ：没有配置任何规则时，按柔性控制（预警 80%、超限 100%、允许预算外但需填写原因）判定。
        </li>
      </ol>
      <div class="mode-legend">
        <span>
          <ExpBadge text="不控制" tone="default" />
          不看预算余额，费用直接通过
        </span>
        <span>
          <ExpBadge text="柔性控制" tone="warning" />
          超预算放行，但必须填写原因并标记超预算
        </span>
        <span>
          <ExpBadge text="刚性控制" tone="error" />
          超预算直接拦截，需要发起预算调整并审批通过后解除
        </span>
      </div>
    </section>

    <div v-if="error" class="ec-panel ec-state ec-error no-print" role="alert">
      <p>{{ error }}</p>
      <NButton size="small" @click="load">重试</NButton>
    </div>
    <div v-else-if="loading" class="ec-panel ec-state no-print">
      <NSpin size="small" description="正在加载控制规则…" />
    </div>
    <template v-else>
      <div v-if="!rules.length" class="ec-panel ec-state">
        <NEmpty description="尚未配置控制规则，费用将按默认柔性规则（80% / 100%）判定；可点击「新增规则」配置。" />
      </div>
      <NDataTable
        v-else
        :columns="columns"
        :data="rules"
        :row-key="(row: ControlRule) => row.id"
        :pagination="false"
        :scroll-x="1460"
        size="small"
      />
    </template>

    <RuleEditModal v-model:show="showModal" :rule="editing" :depts="depts" :subjects="subjects" @saved="load" />
  </ExpPage>
</template>

<style scoped>
.ec-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 160px;
}
.ec-error p {
  margin: 0;
  color: var(--ec-error);
  font-size: 13px;
}
.order-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 6px 20px;
  margin: 0 0 10px;
  padding-left: 0;
  list-style: none;
  font-size: 12px;
  line-height: 1.7;
  color: var(--ec-text-2);
}
.order-list b {
  color: var(--ec-text);
}
.mode-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  padding-top: 10px;
  border-top: 1px solid var(--ec-border-soft);
  font-size: 12px;
  color: var(--ec-text-2);
}
.mode-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
:deep(.scope-cell),
:deep(.mode-cell),
:deep(.updated-cell) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
:deep(.scope-text),
:deep(.mode-desc) {
  color: var(--ec-text-2);
  font-size: 12px;
}
:deep(.updated-cell) {
  flex-direction: column;
  align-items: flex-start;
  gap: 0;
}
:deep(.ec-row-actions) {
  display: flex;
  flex-wrap: nowrap;
  gap: 2px;
  align-items: center;
}
</style>
