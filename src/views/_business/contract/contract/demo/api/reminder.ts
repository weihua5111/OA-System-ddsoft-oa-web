import dayjs from 'dayjs';
import { mockDb } from '../mock/db';
import { request } from '../utils/request';

export interface ReminderItem {
  id: string;
  category: 'contract' | 'payment' | 'task' | 'risk' | 'counterparty';
  level: 'high' | 'medium' | 'low';
  title: string;
  desc: string;
  date: string;
  refId: string;
  bizId: string;
  dismissed: boolean;
}

/** 汇总全局待办提醒（跨模块聚合，不依赖审批） */
export function getReminders(): Promise<ReminderItem[]> {
  return request(() => {
    const today = dayjs().format('YYYY-MM-DD');
    const soon = dayjs().add(30, 'day').format('YYYY-MM-DD');
    const items: ReminderItem[] = [];
    const dismissed = getDismissed();

    // 1. 合同到期预警
    mockDb.contracts.forEach(c => {
      if (c.status === 'active' && c.expiryDate >= today && c.expiryDate <= soon) {
        const days = dayjs(c.expiryDate).diff(today, 'day');
        items.push({
          id: `contract-${c.id}`,
          category: 'contract',
          level: days <= 30 ? 'medium' : 'low',
          title: `合同即将到期：${c.name}`,
          desc: `${c.contractNo} 将于 ${c.expiryDate} 到期，剩余 ${days} 天`,
          date: c.expiryDate,
          refId: c.id,
          bizId: c.id,
          dismissed: dismissed.has(`contract-${c.id}`)
        });
      }
    });
    // 2. 收付款逾期 / 临近
    mockDb.plans.forEach(p => {
      const c = mockDb.contracts.find(x => x.id === p.contractId);
      if (p.status === 'overdue' || (p.status === 'pending' && p.planDate < today)) {
        items.push({
          id: `plan-${p.id}`,
          category: 'payment',
          level: 'high',
          title: `收付款计划已逾期：${p.name}`,
          desc: `${c?.contractNo ?? ''} ${c?.name ?? ''} · 计划 ${p.planDate}（¥${p.amount.toLocaleString()}）`,
          date: p.planDate,
          refId: p.id,
          bizId: p.contractId,
          dismissed: dismissed.has(`plan-${p.id}`)
        });
      } else if (p.status === 'pending' && p.planDate >= today && p.planDate <= soon) {
        items.push({
          id: `plan-${p.id}`,
          category: 'payment',
          level: 'medium',
          title: `收付款计划临近：${p.name}`,
          desc: `${c?.contractNo ?? ''} · ${p.planDate}（¥${p.amount.toLocaleString()}）`,
          date: p.planDate,
          refId: p.id,
          bizId: p.contractId,
          dismissed: dismissed.has(`plan-${p.id}`)
        });
      }
    });
    // 3. 履约任务逾期 / 待办
    mockDb.tasks.forEach(t => {
      if (t.status === 'overdue' || (t.status === 'todo' && t.dueDate < today)) {
        items.push({
          id: `task-${t.id}`,
          category: 'task',
          level: 'high',
          title: `履约任务逾期：${t.title}`,
          desc: `责任人 ${t.assignee} · 截止 ${t.dueDate}`,
          date: t.dueDate,
          refId: t.id,
          bizId: t.contractId,
          dismissed: dismissed.has(`task-${t.id}`)
        });
      } else if (t.status === 'todo' && t.dueDate <= soon) {
        items.push({
          id: `task-${t.id}`,
          category: 'task',
          level: 'low',
          title: `履约任务待办：${t.title}`,
          desc: `责任人 ${t.assignee} · 截止 ${t.dueDate}`,
          date: t.dueDate,
          refId: t.id,
          bizId: t.contractId,
          dismissed: dismissed.has(`task-${t.id}`)
        });
      }
    });
    // 4. 未处置风险
    mockDb.risks
      .filter(r => r.status === 'open')
      .forEach(r => {
        const c = mockDb.contracts.find(x => x.id === r.contractId);
        items.push({
          id: `risk-${r.id}`,
          category: 'risk',
          level: r.level === 'high' ? 'high' : 'medium',
          title: `风险待处置：${r.title}`,
          desc: `${c?.contractNo ?? ''} ${c?.name ?? ''} · 责任人 ${r.owner}`,
          date: r.createdAt,
          refId: r.id,
          bizId: r.contractId,
          dismissed: dismissed.has(`risk-${r.id}`)
        });
      });
    // 5. 相对方黑名单/冻结
    mockDb.counterparties
      .filter(c => c.status === 'blacklist' || c.status === 'frozen')
      .forEach(c => {
        items.push({
          id: `cp-${c.id}`,
          category: 'counterparty',
          level: c.status === 'blacklist' ? 'high' : 'medium',
          title: `相对方状态预警：${c.name}`,
          desc: c.status === 'blacklist' ? '已列入黑名单，禁止新增合作' : '合作状态已冻结',
          date: today,
          refId: c.id,
          bizId: c.id,
          dismissed: dismissed.has(`cp-${c.id}`)
        });
      });

    items.sort((a, b) => a.date.localeCompare(b.date));
    return items;
  });
}

export function getReminderSummary(): Promise<{
  high: number;
  medium: number;
  low: number;
  open: number;
  total: number;
}> {
  return request(async () => {
    const list = await getReminders();
    const open = list.filter(i => !i.dismissed);
    return {
      high: open.filter(i => i.level === 'high').length,
      medium: open.filter(i => i.level === 'medium').length,
      low: open.filter(i => i.level === 'low').length,
      open: open.length,
      total: list.length
    };
  });
}

const DISMISS_KEY = 'contract-demo:dismissed-reminders';
function getDismissed(): Set<string> {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    return new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}
export function dismissReminder(id: string): Promise<boolean> {
  return request(() => {
    const s = getDismissed();
    s.add(id);
    localStorage.setItem(DISMISS_KEY, JSON.stringify(Array.from(s)));
    return true;
  });
}
export function resetReminders(): Promise<boolean> {
  return request(() => {
    localStorage.removeItem(DISMISS_KEY);
    return true;
  });
}
