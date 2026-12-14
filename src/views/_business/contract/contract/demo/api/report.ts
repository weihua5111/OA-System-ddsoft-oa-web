import dayjs from 'dayjs';
import { mockDb } from '../mock/db';
import { request } from '../utils/request';
import type { StatCardData } from '../types';

const TODAY = dayjs().format('YYYY-MM-DD');

/** 按周聚合签约/生效趋势（近 12 个月按月份） */
function monthTrend(field: 'signDate' | 'effectiveDate'): { months: string[]; values: number[]; amounts: number[] } {
  const months: string[] = [];
  const values: number[] = [];
  const amounts: number[] = [];
  for (let i = 11; i >= 0; i -= 1) {
    const m = dayjs(TODAY).subtract(i, 'month');
    const key = m.format('YYYY-MM');
    const label = m.format('YYYY年M月');
    const list = mockDb.contracts.filter(c => c[field].startsWith(key));
    months.push(label);
    values.push(list.length);
    amounts.push(list.reduce((s, c) => s + c.amount, 0));
  }
  return { months, values, amounts };
}

function typeDistribution(): { name: string; value: number; amount: number }[] {
  const map = new Map<string, { value: number; amount: number }>();
  mockDb.contracts.forEach(c => {
    const cur = map.get(c.type) ?? { value: 0, amount: 0 };
    cur.value += 1;
    cur.amount += c.amount;
    map.set(c.type, cur);
  });
  return Array.from(map.entries()).map(([name, v]) => ({ name, ...v }));
}

function deptDistribution(): { name: string; value: number; amount: number }[] {
  const map = new Map<string, { value: number; amount: number }>();
  mockDb.contracts.forEach(c => {
    const cur = map.get(c.ownerDept) ?? { value: 0, amount: 0 };
    cur.value += 1;
    cur.amount += c.amount;
    map.set(c.ownerDept, cur);
  });
  return Array.from(map.entries()).map(([name, v]) => ({ name, ...v }));
}

function statusDistribution(): { name: string; value: number; amount: number }[] {
  const map = new Map<string, { value: number; amount: number }>();
  mockDb.contracts.forEach(c => {
    const cur = map.get(c.status) ?? { value: 0, amount: 0 };
    cur.value += 1;
    cur.amount += c.amount;
    map.set(c.status, cur);
  });
  return Array.from(map.entries()).map(([name, v]) => ({ name, ...v }));
}

function expiryWarning(): { name: string; contractNo: string; expiryDate: string; daysLeft: number; amount: number }[] {
  return mockDb.contracts
    .filter(c => c.status === 'active')
    .map(c => ({
      name: c.name,
      contractNo: c.contractNo,
      expiryDate: c.expiryDate,
      daysLeft: dayjs(c.expiryDate).diff(dayjs(TODAY), 'day'),
      amount: c.amount
    }))
    .filter(x => x.daysLeft <= 90)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 12);
}

function overdueTasks(): { title: string; contractNo: string; dueDate: string; days: number; assignee: string }[] {
  return mockDb.tasks
    .filter(t => t.status === 'overdue' || (t.status !== 'done' && dayjs(t.dueDate).isBefore(dayjs(TODAY), 'day')))
    .map(t => {
      const c = mockDb.contracts.find(x => x.id === t.contractId);
      return {
        title: t.title,
        contractNo: c?.contractNo ?? '',
        dueDate: t.dueDate,
        days: dayjs(TODAY).diff(dayjs(t.dueDate), 'day'),
        assignee: t.assignee
      };
    })
    .sort((a, b) => b.days - a.days)
    .slice(0, 10);
}

function paymentAlerts(): {
  overduePlans: { name: string; contractNo: string; amount: number; planDate: string; direction: string }[];
  upcomingPlans: { name: string; contractNo: string; amount: number; planDate: string; direction: string }[];
} {
  const plans = mockDb.plans.map(p => {
    const c = mockDb.contracts.find(x => x.id === p.contractId);
    return { ...p, contractNo: c?.contractNo ?? '', contractName: c?.name ?? '' };
  });
  const overduePlans = plans
    .filter(p => p.status === 'overdue' || (p.status === 'pending' && dayjs(p.planDate).isBefore(dayjs(TODAY), 'day')))
    .map(p => ({
      name: `${p.contractName}·${p.name}`,
      contractNo: p.contractNo,
      amount: p.amount,
      planDate: p.planDate,
      direction: p.direction
    }))
    .sort((a, b) => a.planDate.localeCompare(b.planDate))
    .slice(0, 10);
  const upcomingPlans = plans
    .filter(
      p =>
        p.status === 'pending' &&
        dayjs(p.planDate).isAfter(dayjs(TODAY).subtract(1, 'day'), 'day') &&
        dayjs(p.planDate).isBefore(dayjs(TODAY).add(30, 'day'), 'day')
    )
    .map(p => ({
      name: `${p.contractName}·${p.name}`,
      contractNo: p.contractNo,
      amount: p.amount,
      planDate: p.planDate,
      direction: p.direction
    }))
    .sort((a, b) => a.planDate.localeCompare(b.planDate))
    .slice(0, 10);
  return { overduePlans, upcomingPlans };
}

export function getDashboard() {
  return request(() => {
    const contracts = mockDb.contracts;
    const total = contracts.length;
    const active = contracts.filter(c => c.status === 'active').length;
    const totalAmount = contracts.reduce((s, c) => s + c.amount, 0);
    const monthKey = TODAY.slice(0, 7);
    const monthSigned = contracts.filter(c => c.signDate.startsWith(monthKey));
    const monthSignedAmount = monthSigned.reduce((s, c) => s + c.amount, 0);

    const receiveTotal = mockDb.plans
      .filter(p => p.direction === 'receive' && p.status !== 'settled')
      .reduce((s, p) => s + (p.amount - p.paidAmount), 0);
    const payTotal = mockDb.plans
      .filter(p => p.direction === 'pay' && p.status !== 'settled')
      .reduce((s, p) => s + (p.amount - p.paidAmount), 0);

    const statCards: StatCardData[] = [
      { key: 'total', label: '合同总数', value: total, suffix: '份', color: '#2563eb' },
      { key: 'totalAmount', label: '合同总金额', value: totalAmount, prefix: '¥', color: '#0ea5e9' },
      { key: 'active', label: '履行中合同', value: active, suffix: '份', color: '#22c55e' },
      { key: 'monthSigned', label: '本月新签', value: monthSigned.length, suffix: '份', color: '#f59e0b' },
      { key: 'monthSignedAmount', label: '本月新签金额', value: monthSignedAmount, prefix: '¥', color: '#8b5cf6' },
      { key: 'receiveTotal', label: '待收金额', value: receiveTotal, prefix: '¥', color: '#10b981' },
      { key: 'payTotal', label: '待付金额', value: payTotal, prefix: '¥', color: '#ef4444' },
      {
        key: 'risk',
        label: '高风险合同',
        value: contracts.filter(c => c.riskLevel === 'high' && ['active', 'pending'].includes(c.status)).length,
        suffix: '份',
        color: '#f43f5e'
      }
    ];

    return {
      statCards,
      signTrend: monthTrend('signDate'),
      effectiveTrend: monthTrend('effectiveDate'),
      typeDistribution: typeDistribution(),
      deptDistribution: deptDistribution(),
      statusDistribution: statusDistribution(),
      expiryWarning: expiryWarning(),
      overdueContracts: contracts.filter(
        c => c.status === 'active' && dayjs(c.expiryDate).isBefore(dayjs(TODAY), 'day')
      ).length,
      expiring30: contracts.filter(
        c =>
          c.status === 'active' &&
          dayjs(c.expiryDate).diff(dayjs(TODAY), 'day') >= 0 &&
          dayjs(c.expiryDate).diff(dayjs(TODAY), 'day') <= 30
      ).length,
      expiring90: contracts.filter(
        c =>
          c.status === 'active' &&
          dayjs(c.expiryDate).diff(dayjs(TODAY), 'day') >= 0 &&
          dayjs(c.expiryDate).diff(dayjs(TODAY), 'day') <= 90
      ).length,
      overdueTasks: overdueTasks(),
      paymentAlerts: paymentAlerts()
    };
  });
}

/** 统计报表：按期汇总 */
export function getReportData(year = dayjs(TODAY).year()) {
  return request(() => {
    const start = `${year}-01-01`;
    const end = `${year}-12-31`;
    const yc = mockDb.contracts.filter(c => c.signDate >= start && c.signDate <= end);

    const byMonth: { month: string; count: number; amount: number }[] = [];
    for (let m = 1; m <= 12; m += 1) {
      const key = `${year}-${String(m).padStart(2, '0')}`;
      const list = yc.filter(c => c.signDate.startsWith(key));
      byMonth.push({ month: `${m}月`, count: list.length, amount: list.reduce((s, c) => s + c.amount, 0) });
    }

    const byType = typeDistribution();
    const byDept = deptDistribution();
    const byStatus = statusDistribution();
    const byCounterparty = new Map<string, { count: number; amount: number }>();
    mockDb.contracts.forEach(c => {
      const name = c.partyA.includes('思软') ? c.partyB : c.partyA;
      const cur = byCounterparty.get(name) ?? { count: 0, amount: 0 };
      cur.count += 1;
      cur.amount += c.amount;
      byCounterparty.set(name, cur);
    });
    const topCounterparties = Array.from(byCounterparty.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 12);

    return {
      year,
      byMonth,
      byType,
      byDept,
      byStatus,
      topCounterparties,
      summary: {
        count: yc.length,
        amount: yc.reduce((s, c) => s + c.amount, 0),
        avg: yc.length ? Math.round(yc.reduce((s, c) => s + c.amount, 0) / yc.length) : 0,
        max: yc.length ? Math.max(...yc.map(c => c.amount)) : 0
      }
    };
  });
}

/** 相对方画像（报价汇总） */
export function getCounterpartyStats() {
  return request(() => {
    return mockDb.counterparties.map(cp => {
      const list = mockDb.contracts.filter(c => c.partyA.includes(cp.name) || c.partyB.includes(cp.name));
      return {
        id: cp.id,
        name: cp.name,
        shortName: cp.shortName,
        type: cp.type,
        creditLevel: cp.creditLevel,
        status: cp.status,
        count: list.length,
        amount: list.reduce((s, c) => s + c.amount, 0),
        activeCount: list.filter(c => c.status === 'active').length,
        riskFlag: cp.riskFlag
      };
    });
  });
}

export function getRiskCenter() {
  return request(() => {
    const rows = mockDb.risks.map(r => {
      const c = mockDb.contracts.find(x => x.id === r.contractId);
      return { ...r, contractNo: c?.contractNo ?? '', contractName: c?.name ?? '', amount: c?.amount ?? 0 };
    });
    return {
      open: rows.filter(r => r.status === 'open'),
      processing: rows.filter(r => r.status === 'processing'),
      closed: rows.filter(r => r.status === 'closed'),
      all: rows,
      summary: {
        open: rows.filter(r => r.status === 'open').length,
        processing: rows.filter(r => r.status === 'processing').length,
        closed: rows.filter(r => r.status === 'closed').length
      }
    };
  });
}

/** 工作台代办聚合 */
export function getWorkbench() {
  return request(() => {
    const { overduePlans, upcomingPlans } = paymentAlerts();
    return {
      expiring30: expiryWarning().filter(x => x.daysLeft >= 0 && x.daysLeft <= 30),
      overdueContracts: mockDb.contracts.filter(
        c => c.status === 'active' && dayjs(c.expiryDate).isBefore(dayjs(TODAY), 'day')
      ).length,
      myTasks: overdueTasks().slice(0, 5),
      overduePlans,
      upcomingPlans,
      openRisks: mockDb.risks.filter(r => r.status !== 'closed').length
    };
  });
}

export function getTrendData(field: 'signDate' | 'effectiveDate') {
  return request(() => monthTrend(field));
}

export function getTypeDistribution() {
  return request(() => typeDistribution());
}

export function getDeptDistribution() {
  return request(() => deptDistribution());
}
