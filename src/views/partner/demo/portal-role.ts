// 20261209-chenweihua：伙伴角色工作台数据层（经销商 / 服务商 / 代理商）。
// 依赖：vue 无；demo/store（伙伴主档）、demo/portal（订单、询价、资质、培训、返利）、demo/portal-payment（账单与授信）、
//       demo/portal-aftersales（售后）、demo/service（工单与 SLA）、demo/authorization（授权）。
// 被依赖：views/partner/workbench/*、PvRole* 面板。
// 约束：工作台只做聚合与跳转，不新建任何业务口径——SLA、逾期、临期判定一律调用各域既有函数；
//       待办与指标必须与对应业务页同源，避免工作台与业务页数字打架。
import { db } from './store';
import type { Partner, RoleType } from './data';
import { type Authorization, adb } from './authorization';
import { openCasesOf } from './portal-aftersales';
import { BILL_TERMS_DAYS, billsOf, creditOf, isBillOverdue, unpaidAmount } from './portal-payment';
import {
  enrollmentsOf,
  inquiriesOf,
  isCertExpiringSoon,
  isConfirmOverdue,
  isQualExpiringSoon,
  isQuoteExpired,
  ordersOf,
  qualsOf,
  rebatePending
} from './portal';
import { type Ticket, isOpenStatus, isResolveOverdue, isResponseOverdue, svdb } from './service';

// 类型与角色字典

export type RoleKey = 'dealer' | 'service' | 'agent';

export interface RoleMeta {
  key: RoleKey;
  label: string;
  desc: string;
}

export const ROLE_KEYS: RoleKey[] = ['dealer', 'service', 'agent'];

export const roleMeta: Record<RoleKey, RoleMeta> = {
  dealer: { key: 'dealer', label: '经销商', desc: '提货、付款、库存与终端动销：关注授权额度、待付账单与订单履约' },
  service: { key: 'service', label: '服务商', desc: '交付与售后：关注工单 SLA、待评价工单与证书资质有效性' },
  agent: { key: 'agent', label: '代理商', desc: '区域代理与报备：关注授权期限、报价有效期与报备商机推进' }
};

/** 授权临期阈值：30 天内到期即提醒续签，与授权页续期口径一致 */
export const AUTH_EXPIRING_DAYS = 30;

export type TodoLevel = 'error' | 'warning' | 'info';

export interface RoleTodo {
  key: string;
  text: string;
  level: TodoLevel;
  /** 跳转目标：门户区块 id（#portal-xxx）或站内路由 */
  target: string;
}

export interface RoleStat {
  key: string;
  label: string;
  value: string | number;
  hint: string;
}

export interface RoleEntry {
  label: string;
  path: string;
  /** 图标名（wecom icons.ts 里的线性图标），与 /wecom/workbench「常用入口」同款宫格 */
  icon: string;
  /** 图标块底色（品牌色块衬白色图标，与 /wecom/workbench 同规则） */
  color: string;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}
function daysTo(date: string): number {
  return Math.round((new Date(date).getTime() - new Date(today()).getTime()) / 86400000);
}

// 伙伴与授权

/** 该角色下可进入工作台的伙伴：主档合格且角色在役 */
export function rolePartners(role: RoleKey): Partner[] {
  return db.partners.filter(
    p => p.status === 'qualified' && p.roles.some(r => (r.type as RoleType) === role && r.status === 'active')
  );
}

export function authsOf(partnerId: string): Authorization[] {
  return adb.auths.filter(a => a.partnerId === partnerId);
}

export function isAuthExpiringSoon(a: Authorization): boolean {
  return a.status === 'active' && daysTo(a.validTo) <= AUTH_EXPIRING_DAYS;
}

// 工单（服务域只读过滤，SLA 判定仍走 service 域）

export function ticketsOf(partnerId: string): Ticket[] {
  return svdb.tickets.filter(t => t.partnerId === partnerId);
}

export function pendingRateTickets(partnerId: string): Ticket[] {
  return ticketsOf(partnerId).filter(t => (t.status === 'resolved' || t.status === 'closed') && !t.satisfaction);
}

// 待办

export function roleTodos(partnerId: string, role: RoleKey): RoleTodo[] {
  const list: RoleTodo[] = [];
  const overdueBills = billsOf(partnerId).filter(isBillOverdue);
  if (overdueBills.length) {
    list.push({
      key: 'billOverdue',
      text: `账单逾期 ${overdueBills.length} 张（${overdueBills.map(b => b.billNo).join('、')}），请尽快付款`,
      level: 'error',
      target: '/partner/reconciliation'
    });
  }
  const unpaid = unpaidAmount(partnerId);
  if (unpaid > 0) {
    list.push({
      key: 'unpaid',
      text: `待付款 ${unpaid} 万元，账期 ${BILL_TERMS_DAYS} 天，逾期将影响授信额度`,
      level: 'warning',
      target: '/partner/reconciliation'
    });
  }
  const expiringAuths = authsOf(partnerId).filter(isAuthExpiringSoon);
  if (expiringAuths.length) {
    list.push({
      key: 'authExpiring',
      text: `授权 ${AUTH_EXPIRING_DAYS} 天内到期 ${expiringAuths.length} 份（${expiringAuths.map(a => a.authNo).join('、')}），请申请续签`,
      level: 'warning',
      target: '/partner/authorization'
    });
  }
  const confirmOverdue = ordersOf(partnerId).filter(isConfirmOverdue);
  if (confirmOverdue.length) {
    list.push({
      key: 'confirmOverdue',
      text: `订单确认超时 ${confirmOverdue.length} 单，请联系平台催办`,
      level: 'error',
      target: '/partner/orders'
    });
  }
  const expiredQuotes = inquiriesOf(partnerId).filter(isQuoteExpired);
  if (expiredQuotes.length) {
    list.push({
      key: 'quoteExpired',
      text: `报价过期 ${expiredQuotes.length} 单，不可下单，请重新询价`,
      level: 'warning',
      target: '/partner/pricebook'
    });
  }
  const openCases = openCasesOf(partnerId);
  if (openCases.length) {
    list.push({
      key: 'afterSales',
      text: `售后处理中 ${openCases.length} 单（${openCases.map(c => c.asNo).join('、')}）`,
      level: 'info',
      // 20261209-chenweihua：自助门户整页下线后没有伙伴侧售后办理页，
      // 售后单在平台侧渠道订单页跟单，待办只报状态不跳转到已删页面。
      target: '/partner/channel-orders'
    });
  }
  if (role === 'service') {
    const tickets = ticketsOf(partnerId);
    const respOverdue = tickets.filter(isResponseOverdue);
    if (respOverdue.length) {
      list.push({
        key: 'respOverdue',
        text: `工单响应超时 ${respOverdue.length} 单（${respOverdue.map(t => t.ticketNo).join('、')}）`,
        level: 'error',
        target: '/partner/tickets'
      });
    }
    const resolveOverdue = tickets.filter(t => isOpenStatus(t) && isResolveOverdue(t));
    if (resolveOverdue.length) {
      list.push({
        key: 'resolveOverdue',
        text: `工单解决超时 ${resolveOverdue.length} 单，需升级处理`,
        level: 'error',
        target: '/partner/tickets'
      });
    }
    const toRate = pendingRateTickets(partnerId);
    if (toRate.length) {
      list.push({
        key: 'toRate',
        text: `待评价工单 ${toRate.length} 单，评价后关闭服务闭环`,
        level: 'info',
        target: '/partner/tickets'
      });
    }
    const expiringCerts = enrollmentsOf(partnerId).filter(isCertExpiringSoon);
    if (expiringCerts.length) {
      list.push({
        key: 'certExpiring',
        text: `培训证书临期 ${expiringCerts.length} 张，请安排复训`,
        level: 'warning',
        target: '/partner/training'
      });
    }
    const expiringQuals = qualsOf(partnerId).filter(isQualExpiringSoon);
    if (expiringQuals.length) {
      list.push({
        key: 'qualExpiring',
        text: `资质临期 ${expiringQuals.length} 件，请提前续交`,
        level: 'warning',
        target: '/partner/qualification'
      });
    }
  }
  return list;
}

// 指标

export function roleStats(partnerId: string, role: RoleKey): RoleStat[] {
  const credit = creditOf(partnerId);
  const orders = ordersOf(partnerId);
  const stats: RoleStat[] = [
    {
      key: 'credit',
      label: '可用授信（万）',
      value: credit.available,
      hint: credit.hasAuth ? `额度 ${credit.limit} 万 · 已占用 ${credit.used} 万` : '无生效授权'
    },
    {
      key: 'unpaid',
      label: '待付款（万）',
      value: unpaidAmount(partnerId),
      hint: `账单 ${billsOf(partnerId).filter(b => b.status === 'unpaid').length} 张未付`
    },
    {
      key: 'orders',
      label: '进行中订单',
      value: orders.filter(o => ['submitted', 'confirmed', 'shipped'].includes(o.status)).length,
      hint: `共 ${orders.length} 单`
    }
  ];
  if (role === 'service') {
    const tickets = ticketsOf(partnerId);
    stats.push({
      key: 'tickets',
      label: '未完结工单',
      value: tickets.filter(isOpenStatus).length,
      hint: `待评价 ${pendingRateTickets(partnerId).length} 单`
    });
  } else {
    stats.push({
      key: 'rebate',
      label: '待兑付返利（万）',
      value: rebatePending(partnerId),
      hint: role === 'agent' ? '报备成交后计提' : '按周期计提'
    });
  }
  return stats;
}

// 快捷入口

export function roleEntries(role: RoleKey): RoleEntry[] {
  // 20261209-chenweihua：自助门户整页下线后，入口一律指向伙伴域现存的业务页，
  // 不再挂已删页面的锚点（挂过去就是死链）。
  const common: RoleEntry[] = [
    { label: '价格与政策', path: '/partner/pricebook', icon: 'package', color: '#1890FF' },
    { label: '采购订单履约', path: '/partner/orders', icon: 'clipboard-check', color: '#722ED1' },
    { label: '发票对账付款', path: '/partner/reconciliation', icon: 'credit-card', color: '#52C41A' },
    { label: '服务工单', path: '/partner/tickets', icon: 'tool', color: '#13C2C2' }
  ];
  if (role === 'dealer') {
    return [
      ...common,
      { label: '渠道库存与 POS', path: '/partner/channel-stock', icon: 'truck', color: '#2F54EB' },
      { label: '价格保护', path: '/partner/price-protection', icon: 'shield', color: '#EB2F96' }
    ];
  }
  if (role === 'service') {
    return [...common, { label: '培训与认证', path: '/partner/training', icon: 'book-open', color: '#F5222D' }];
  }
  return [
    ...common,
    { label: '联合营销报备', path: '/partner/marketing', icon: 'megaphone', color: '#FA541C' },
    { label: '联合商机', path: '/partner/joint-opportunity', icon: 'target', color: '#722ED1' }
  ];
}
