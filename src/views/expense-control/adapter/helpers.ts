// 20261229-chenweihua：费控适配层共享纯函数（部门/科目树展开、名称解析、默认期间）。
import type { BudgetPeriod, DeptOption, ExpenseSubject } from '@/types/api/expense-control';

export function collectDeptIds(depts: DeptOption[], rootId?: string | null): string[] {
  if (!rootId) return depts.map(d => d.id);
  const result = new Set<string>([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const dept of depts) {
      if (dept.parentId && result.has(dept.parentId) && !result.has(dept.id)) {
        result.add(dept.id);
        grew = true;
      }
    }
  }
  return Array.from(result);
}

export function collectSubjectIds(subjects: ExpenseSubject[], rootId?: string | null): string[] {
  if (!rootId) return subjects.map(s => s.id);
  const result = new Set<string>([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const subject of subjects) {
      if (subject.parentId && result.has(subject.parentId) && !result.has(subject.id)) {
        result.add(subject.id);
        grew = true;
      }
    }
  }
  return Array.from(result);
}

export function pickDefaultPeriodId(periods: BudgetPeriod[]): string {
  const active = periods.find(p => p.status === 'ACTIVE');
  if (active) return active.id;
  const draft = periods.find(p => p.status === 'DRAFT');
  return draft?.id ?? periods[0]?.id ?? '';
}

export function periodYearOf(periods: BudgetPeriod[], periodId: string): number {
  return periods.find(p => p.id === periodId)?.year ?? new Date().getFullYear();
}

export function normalizeText(value: string): string {
  return (value || '').toLowerCase().replace(/\s+/g, '').replace(/（/g, '(').replace(/）/g, ')');
}

export function shortNameOf(name: string): string {
  return (name || '').replace(/（.*?）/g, '').replace(/\(.*?\)/g, '');
}

export function findDept(depts: DeptOption[], key: string | null | undefined): DeptOption | undefined {
  if (!key) return undefined;
  const raw = String(key).trim();
  if (!raw) return undefined;
  const normalized = normalizeText(raw);
  return (
    depts.find(d => d.id === raw) ||
    depts.find(d => d.code === raw) ||
    depts.find(d => normalizeText(d.name) === normalized) ||
    depts.find(d => normalizeText(shortNameOf(d.name)) === normalized) ||
    depts.find(d => normalizeText(d.name).includes(normalized)) ||
    undefined
  );
}

export function findSubject(subjects: ExpenseSubject[], key: string | null | undefined): ExpenseSubject | undefined {
  if (!key) return undefined;
  const raw = String(key).trim();
  if (!raw) return undefined;
  const normalized = normalizeText(raw);
  const leafIds = new Set(subjects.filter(s => !subjects.some(child => child.parentId === s.id)).map(s => s.id));
  const leafFirst = (list: ExpenseSubject[]) =>
    [...list].sort((a, b) => Number(leafIds.has(b.id)) - Number(leafIds.has(a.id)));
  return (
    subjects.find(s => s.id === raw) ||
    subjects.find(s => s.code === raw) ||
    leafFirst(subjects.filter(s => normalizeText(s.name) === normalized))[0] ||
    leafFirst(subjects.filter(s => normalizeText(shortNameOf(s.name)) === normalized))[0] ||
    leafFirst(subjects.filter(s => normalizeText(s.name).includes(normalized)))[0] ||
    leafFirst(subjects.filter(s => normalized.includes(normalizeText(shortNameOf(s.name)))))[0] ||
    undefined
  );
}

export function rootSubjectOf(subjects: ExpenseSubject[], subjectId: string): ExpenseSubject | undefined {
  const map = new Map(subjects.map(s => [s.id, s]));
  let current = map.get(subjectId);
  const guard = new Set<string>();
  while (current && current.parentId && !guard.has(current.id)) {
    guard.add(current.id);
    const parent = map.get(current.parentId);
    if (!parent) break;
    current = parent;
  }
  return current;
}
