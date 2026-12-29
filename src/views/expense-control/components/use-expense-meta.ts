// 20261229-chenweihua：费控传统页面共用基础数据（期间/部门/科目）加载与下拉选项。
// 统一走 adapter（Demo/Model 自动切换）；部门下拉排除树根节点（根节点为汇总口径，不单独编制预算）。
import { computed, ref } from 'vue';
import type { BudgetPeriod, DeptOption, ExpenseSubject } from '@/types/api/expense-control';
import { expenseDataSource } from '../adapter';
import { PERIOD_STATUS_LABEL } from './labels';

export function useExpenseMeta() {
  const periods = ref<BudgetPeriod[]>([]);
  const depts = ref<DeptOption[]>([]);
  const subjects = ref<ExpenseSubject[]>([]);
  const metaLoaded = ref(false);

  const periodOptions = computed(() =>
    periods.value.map(p => ({ label: `${p.name}（${PERIOD_STATUS_LABEL[p.status]}）`, value: p.id }))
  );
  const deptOptions = computed(() =>
    depts.value.filter(d => d.parentId !== null).map(d => ({ label: d.name, value: d.id }))
  );
  const subjectOptions = computed(() =>
    subjects.value.map(s => ({ label: s.parentId ? `\u3000${s.name}` : s.name, value: s.id }))
  );
  const periodNameMap = computed(() => new Map(periods.value.map(p => [p.id, p.name])));
  const deptNameMap = computed(() => new Map(depts.value.map(d => [d.id, d.name])));
  const subjectNameMap = computed(() => new Map(subjects.value.map(s => [s.id, s.name])));

  async function loadMeta(): Promise<void> {
    const [p, d, s] = await Promise.all([
      expenseDataSource.listPeriods(),
      expenseDataSource.listDepts(),
      expenseDataSource.listSubjects()
    ]);
    periods.value = p;
    depts.value = d;
    subjects.value = s;
    metaLoaded.value = true;
  }

  return {
    periods,
    depts,
    subjects,
    metaLoaded,
    periodOptions,
    deptOptions,
    subjectOptions,
    periodNameMap,
    deptNameMap,
    subjectNameMap,
    loadMeta
  };
}
